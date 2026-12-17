const {test}=require('node:test'),assert=require('node:assert/strict');
const {start,startupDecision,checkUpdateBeforeApproval}=require('../public/js/settings/device-access-startup');
const fs=require('node:fs');
test('loads update code before the approval gate and checks only once',()=>{
 const html=fs.readFileSync('public/index.html','utf8');
 const update=html.indexOf('<script src="js/settings/app-updates.js"></script>');
 assert.ok(update>=0&&update<html.indexOf('<template id="app-startup-scripts">'));
 assert.equal(html.indexOf('<script src="js/settings/app-updates.js"></script>',update+1),-1);
});
test('waits for update offer to close before checking approval',async()=>{
 let finishOffer;const events=[];
 const message={textContent:''},form={hidden:true};
 const gate={innerHTML:'',className:'',querySelector:s=>s.includes('message')?message:form,remove(){events.push('gate-removed');}};
 const win={document:{getElementById:()=>({content:{querySelectorAll:()=>[]}}),createElement:()=>gate,body:{append(){}}},
  Capacitor:{isNativePlatform:()=>true},navigator:{onLine:true},clearTimeout(){},
  BearAppUpdates:{prepareStartup:async()=>{events.push('update-check');},waitForStartupOffer:()=>new Promise(resolve=>{events.push('offer-open');finishOffer=resolve;})},
  BearDeviceEnrollment:{create:()=>({native:true,read:()=>({ownerName:'test',deviceName:'test'}),send:async()=>{events.push('approval-check');return 'approved';}})}};
 const running=start(win);await new Promise(setImmediate);
 assert.deepEqual(events,['update-check','offer-open']);
 finishOffer();await running;
 assert.deepEqual(events,['update-check','offer-open','approval-check','gate-removed']);
});
test('failed or unavailable updater does not block approval',async()=>{
 await assert.doesNotReject(checkUpdateBeforeApproval({prepareStartup:async()=>{throw new Error('offline');}}));
 await assert.doesNotReject(checkUpdateBeforeApproval(undefined));
});
test('startup checks current server state and allows only approval',async()=>{
 let calls=0,status='disabled';const client={native:true,read:()=>({status:'approved',ownerName:'담당자',deviceName:'기기'}),send:async()=>{calls++;return status;}};
 assert.equal((await startupDecision(client,true)).allowed,false);status='approved';assert.equal((await startupDecision(client,true)).allowed,true);assert.equal(calls,2);
});
test('offline access requires prior approval and server errors do not bypass checks',async()=>{
 let saved={status:'approved',ownerName:'담당자',deviceName:'기기'},calls=0;
 const client={native:true,read:()=>saved,send:async()=>{calls++;throw Object.assign(new Error('offline'),{network:true});}};
 assert.equal((await startupDecision(client,false)).allowed,true);assert.equal(calls,0);
 assert.equal((await startupDecision(client,true)).allowed,true);
 saved={...saved,status:'pending'};assert.equal((await startupDecision(client,false)).allowed,false);assert.equal((await startupDecision(client,true)).allowed,false);
 saved={...saved,status:'approved'};client.send=async()=>{throw new Error('인증 오류');};assert.equal((await startupDecision(client,true)).allowed,false);
});
test('unregistered devices cannot start and web access is unaffected',async()=>{
 assert.equal((await startupDecision({native:true,read:()=>null},true)).allowed,false);
 assert.equal((await startupDecision({native:false},true)).allowed,true);
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {startupDecision}=require('../public/js/settings/device-access-startup');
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

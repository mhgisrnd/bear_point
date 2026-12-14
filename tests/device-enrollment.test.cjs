const {test}=require('node:test'),assert=require('node:assert/strict');
const {create,endpoint}=require('../public/js/settings/device-enrollment');
test('device application and status send signed requests and retain input',async()=>{
 const saved=new Map(),calls=[];
 const win={BEAR_API_BASE:'https://example.test/api/realtime',localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
  Capacitor:{isNativePlatform:()=>true,Plugins:{DeviceEnrollment:{signedRequest:async input=>({...input,installationId:'id',signature:'signature'})}}},
  fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({ok:true,status:'pending'})};}};
 const client=create(win);assert.equal(await client.send('apply',' 신청자 ',' 현장 1 ','gurye','구례팀'),'pending');
 assert.deepEqual(client.read(),{ownerName:'신청자',deviceName:'현장 1',teamId:'gurye',teamName:'구례팀',status:'pending'});
 assert.equal(await client.send('status','신청자','현장 1','gurye','구례팀'),'pending');
 assert.equal(calls[0].url,'https://example.test/api/realtime/device-access/apply');assert.equal(calls[1].body.action,'status');
 assert.equal(calls[0].body.teamName,'구례팀');
 await assert.rejects(client.send('apply','a\nb','d'),/확인/);
 await assert.rejects(client.send('apply','신청자','기기'),/팀/);
 assert.throws(()=>endpoint({BEAR_API_BASE:'http://example.test/api/realtime'}),/주소/);
});
test('reapplication keeps rejected local details until server confirms new applicant',async()=>{
 const saved=new Map([['bearpoint.device-enrollment.v1',JSON.stringify({ownerName:'이전',deviceName:'기기',teamId:'gurye',teamName:'구례팀',status:'rejected'})]]);
 let accepted=false;
 const win={BEAR_API_BASE:'https://example.test/api/realtime',localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
  Capacitor:{isNativePlatform:()=>true,Plugins:{DeviceEnrollment:{signedRequest:async input=>input}}},
  fetch:async()=>({ok:true,json:async()=>accepted?{ok:true,status:'pending',owner_name:'신청자',device_name:'기기',team_id:'namwon',team_name:'남원팀'}:{ok:true,status:'rejected'}})};
 const client=create(win);
 await assert.rejects(client.send('reapply','신청자','기기','namwon','남원팀'),/접수되지 않았습니다/);
 assert.equal(client.read().ownerName,'이전');
 accepted=true;assert.equal(await client.send('reapply','신청자','기기','namwon','남원팀'),'pending');
 assert.equal(client.read().ownerName,'신청자');assert.equal(client.read().teamName,'남원팀');
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {installGateBackHandler}=require('../public/js/settings/device-access-startup');
test('approval screen back gives a hint then exits on a second press and listener can be removed',async()=>{
 let callback,hints=0,exits=0,removed=0;
 const app={addListener:async(name,fn)=>{assert.equal(name,'backButton');callback=fn;return {remove:async()=>removed++};},exitApp:()=>{exits++;}};
 const listener=await installGateBackHandler({Capacitor:{Plugins:{App:app}}},()=>hints++);
 callback();assert.equal(hints,1);assert.equal(exits,0);callback();assert.equal(exits,1);
 await listener.remove();assert.equal(removed,1);
});
test('missing native plugin does not register a handler',async()=>{
 assert.equal(await installGateBackHandler({},()=>{}),null);
});

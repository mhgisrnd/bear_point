const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../public/js/map/tile-recovery');
function fixture(){
 const win=new EventTarget();win.navigator={onLine:false};const timers=[];win.setTimeout=(fn,delay)=>timers.push({fn,delay});
 function layer(){const listeners={};const source={count:0,on:(name,fn)=>listeners[name]=fn,refresh(){this.count++;},fail(){listeners.tileloaderror();}};return {getSource:()=>source,source};}
 const korean=layer(),satellite=layer(),offline=layer();const recovery=create(win,{korean,satellite});return {win,timers,korean,satellite,offline,recovery};
}
test('online retries previously failed online map layers only',()=>{
 const f=fixture();f.korean.source.fail();f.satellite.source.fail();f.recovery.retryLayer(f.korean);assert.equal(f.korean.source.count,0);
 f.win.navigator.onLine=true;f.win.dispatchEvent(new Event('online'));
 assert.equal(f.korean.source.count,1);assert.equal(f.satellite.source.count,1);assert.equal(f.offline.source.count,0);
 assert.deepEqual(f.timers.map(t=>t.delay),[1500,5000]);f.timers[0].fn();assert.equal(f.korean.source.count,1);
 f.korean.source.fail();f.timers[1].fn();assert.equal(f.korean.source.count,2);
});
test('switching to an online layer retries its failed tiles without touching other maps',()=>{
 const f=fixture();f.win.navigator.onLine=true;f.korean.source.fail();f.satellite.source.fail();f.recovery.retryLayer(f.korean);
 assert.equal(f.korean.source.count,1);assert.equal(f.satellite.source.count,0);f.recovery.retryLayer(f.korean);assert.equal(f.korean.source.count,1);
});

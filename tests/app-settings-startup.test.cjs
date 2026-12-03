const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('public/js/settings/app-settings-ui.js','utf8');
const start=source.indexOf('  async function initialize()'),end=source.indexOf('\n  form.addEventListener("change"',start);
function fixture(profile) {
 let opens=[];
 const state={profile,items:[{id:'team',name:'team'}]},dialog={hidden:true,dataset:{}};
 const context={store:{load:async()=>{},snapshot:()=>state},loaded:false,required:true,trigger:{dataset:{}},dialog,
  refreshButton:{},saveButton:{},window:{dispatchEvent(){},BearStartupReady:Promise.resolve()},Event:class{},CustomEvent:class{},
  startupCheckStarted:false,startupConfirmation:false,deferred:false,paintTracking(){},paintDirection(){},paintDisplaySize(){},paintCloseButtons(){},paintTeams(){},
  async open(options){opens.push(options);dialog.hidden=false;},refresh:async()=>{},
  setStartupConfirmation(){},selectCategory(){},categories:[{}],tabs:[{}],form:{elements:{owner:{}}}};
 vm.createContext(context);vm.runInContext(source.slice(start,end),context);return {context,dialog,opens};
}
test('startup asks for confirmation once when a saved profile exists',async()=>{
 const f=fixture({owner:'담당자',team_id:'team',team_name:'team'});
 await f.context.initialize();assert.equal(f.opens.length,1);assert.equal(f.opens[0].startup,true);
 f.dialog.hidden=true;await f.context.initialize();assert.equal(f.opens.length,1);
});
test('startup also opens the first setup when no profile exists',async()=>{
 const f=fixture(null);await f.context.initialize();assert.equal(f.opens.length,1);assert.equal(f.opens[0].startup,true);assert.equal(f.context.required,true);
});
test('closing a startup check requires explicit confirmation of the saved profile',async()=>{
 const begin=source.indexOf('  async function close()'),finish=source.indexOf('  async function open(',begin);
 let accepted=false, hidden=false;
 const context=vm.createContext({saving:false,closing:false,dialog:{hidden:false},required:false,startupConfirmation:true,
  store:{snapshot:()=>({profile:{owner:'Kim',team_name:'Team'}}),identity:async()=>({})},
  window:{__bpShowConfirmDialog:async()=>accepted},setStartupConfirmation(){},hideSettings(){hidden=true;},trigger:{focus(){}}});
 vm.runInContext(source.slice(begin,finish),context);
 assert.equal(await context.close(),false);assert.equal(hidden,false);
 accepted=true;assert.equal(await context.close(),true);assert.equal(hidden,true);
});

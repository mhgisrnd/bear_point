const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('public/js/obs/obsRegister.js','utf8');
const code=source.slice(source.indexOf('  async function confirmBearCode('),source.indexOf('  // 제출 버튼 진입점'));

function setup(fetchResult,cached=[]){
  const prompts=[];
  const context={fetch:fetchResult,getBearEntityApiUrl:()=>'/entities',bearEntityItems:cached,
    normalizeBearEntities:items=>items,setBearEntityItems(){},setTimeout,clearTimeout,AbortController,
    window:{__bpShowConfirmDialog:async options=>{prompts.push(options);return false;}}};
  vm.createContext(context);vm.runInContext(code,context);return {context,prompts};
}
test('known codes proceed and unknown codes require confirmation',async()=>{
  const e=setup(async()=>({ok:true,json:async()=>({ok:true,items:[{bearCode:'MH-001'}]})}));
  assert.equal(await e.context.confirmBearCode('MH-001'),true);
  assert.equal(await e.context.confirmBearCode('NEW-1'),false);
  assert.match(e.prompts[0].title,/등록되지 않은/);
});
test('offline codes not in cache are described as unverified, not unregistered',async()=>{
  const e=setup(async()=>{throw new Error('offline');},[{bearCode:'MH-001'}]);
  assert.equal(await e.context.confirmBearCode('MH-001'),true);
  assert.equal(await e.context.confirmBearCode('NEW-1'),false);
  assert.match(e.prompts[0].title,/확인 불가/);
});

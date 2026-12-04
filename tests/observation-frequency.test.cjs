const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/js/obs/obsRegister.js','utf8');
const code = source.slice(source.indexOf('  function frequencyValue('), source.indexOf('  async function loadBearEntityCatalog('));
test('frequency options follow the selected animal and retain a received frequency', () => {
 const select={value:'',options:[],replaceChildren(){this.options=[];this.value='';},appendChild(item){this.options.push(item);}};
 const ctx={regFrequencyEl:select,frequencyNoticeEl:{},strengthNoticeEl:{},detectorStrengthEl:{value:'기존 감도'},regBearEl:{value:'KF-34'},frequencyCode:'',bearEntityItems:[{bearCode:'KF-34',frequencies:[{slot:'A',hz:150123000},{slot:'B',hz:151234000}]},{bearCode:'KF-58',frequencies:[{slot:'C',hz:152345000}]}],document:{createElement:()=>({})},window:{BearSdrAnimals:{formatHz:hz=>(hz/1e6).toFixed(3)}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 ctx.refreshFrequencyOptions(false);assert.equal(select.options.length,3);assert.match(select.options[2].textContent,/B · 151.234/);assert.equal(ctx.detectorStrengthEl.disabled,true);assert.equal(ctx.strengthNoticeEl.hidden,false);
 select.value=ctx.frequencyValue(151234000,'B');ctx.refreshFrequencyOptions(true);assert.equal(ctx.readFrequency().slot,'B');assert.equal(ctx.detectorStrengthEl.disabled,false);assert.equal(ctx.strengthNoticeEl.hidden,true);assert.equal(ctx.detectorStrengthEl.value,'기존 감도');
 ctx.regBearEl.value='KF-58';ctx.refreshFrequencyOptions(true);assert.equal(select.value,'');assert.match(select.options[1].textContent,/C · 152.345/);
 ctx.refreshFrequencyOptions(false,{hz:153456000,slot:null});assert.equal(ctx.readFrequency().hz,153456000);assert.match(select.options[1].textContent,/수신 · 153.456/);
 ctx.regBearEl.value='';ctx.refreshFrequencyOptions(false);assert.equal(select.disabled,true);assert.equal(ctx.frequencyNoticeEl.hidden,false);assert.equal(ctx.detectorStrengthEl.disabled,true);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('public/js/obs/obsRegister.js','utf8');
function fixture(detectors, value) {
 const context=vm.createContext({originalDetectors:detectors,detectorStrengthEl:{value}});
 const start=source.indexOf('  function collectDetectorRows('),end=source.indexOf('\n  }',start)+4;
 vm.runInContext(source.slice(start,end),context); return context;
}
test('a new observation records one optional strength without a name',()=>{
 const c=fixture([],'P2');assert.equal(JSON.stringify(c.collectDetectorRows()),JSON.stringify([{detectorName:'',signalStrength:'P2'}]));
 c.detectorStrengthEl.value='';assert.equal(JSON.stringify(c.collectDetectorRows()),'[]');
});
test('editing preserves existing names and additional detectors',()=>{
 const records=[{detectorName:'A',signalStrength:'P1'},{detectorName:'B',signalStrength:'P2'}];
 const c=fixture(records,'P1');assert.equal(JSON.stringify(c.collectDetectorRows()),JSON.stringify(records));
 c.detectorStrengthEl.value='P3';assert.equal(JSON.stringify(c.collectDetectorRows()),JSON.stringify([{detectorName:'A',signalStrength:'P3'},records[1]]));
 assert.equal(records[0].signalStrength,'P1');
});

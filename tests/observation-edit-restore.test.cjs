const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/js/obs/obsRegister.js', 'utf8');
const code = source.slice(source.indexOf('  function captureEditValues()'), source.indexOf('  function clearManualPreview()'));
function fixture() {
  let rows = [{ detectorName: '발신기', signalStrength: 'P1' }], preview;
  const c = {
    formMode:'edit', editBaseline:null, editingObservationId:'1', isRestoringEdit:false, isSubmitting:false,
    btnRegisterRestore:{}, regPlaceEl:{value:'관측점'}, regAdminRegionEl:{value:'원래 위치'}, regBearEl:{value:'KF-34'},
    regCoordEl:{value:'35.30000, 127.80000'}, regHeadingEl:{value:'30'}, regFrequencyEl:{value:'{"hz":150123000,"slot":"B"}'}, chkRegHeadingLock:{},
    latestLive:{lat:35.3,lng:127.8,heading:30,isGpsActive:false}, isHeadingLocked:false, lockedHeadingDeg:null,
    detListEl:{querySelectorAll:()=>rows.map(row=>({querySelector:s=>({value:s==='.det-name-input'?row.detectorName:row.signalStrength})}))},
    regionField:{reset(value){c.regAdminRegionEl.value=value;}}, setDetectorRows(values){rows=values.map(v=>({...v}));}, collectDetectorRows(){return rows.map(v=>({...v}));}, refreshFrequencyOptions(preserve, selected){c.regFrequencyEl.value=selected?JSON.stringify(selected):'';},
    clearAllValidationErrors(){},clearDetectorRowErrors(){},renderLiveFields(){},refreshEditorHistory(){},emitManualPreview(options){preview={...options,lat:c.latestLive.lat,heading:c.latestLive.heading};},
    statusEl:{},highlightStatusOnce(){},isRegisterPopupVisible:()=>true,
    onGpsToggle:async()=>{c.latestLive.isGpsActive=false;}
  };
  vm.createContext(c); vm.runInContext(code,c); c.editBaseline=c.captureEditValues(); c.syncEditRestoreButton();
  return {c,getRows:()=>rows,getPreview:()=>preview};
}
test('restore returns edited fields, GPS and map preview to the opening state',async()=>{
 const {c,getRows,getPreview}=fixture(); assert.equal(c.btnRegisterRestore.disabled,true);
 c.regPlaceEl.value='변경'; c.regAdminRegionEl.value='변경 위치'; c.regCoordEl.value='36, 128'; c.regHeadingEl.value='80';
 c.regFrequencyEl.value='';
 c.latestLive.lat=36; c.latestLive.lng=128; c.latestLive.heading=80; c.latestLive.isGpsActive=true;
 c.setDetectorRows([{detectorName:'다른 감지기',signalStrength:'P2'}]); c.syncEditRestoreButton();
 assert.equal(c.btnRegisterRestore.disabled,false); await c.restoreEditValues();
 assert.equal(c.regPlaceEl.value,'관측점'); assert.equal(c.regAdminRegionEl.value,'원래 위치');
 assert.equal(c.regFrequencyEl.value,'{"hz":150123000,"slot":"B"}');
 assert.equal(c.latestLive.lat,35.3); assert.equal(c.latestLive.heading,30); assert.equal(c.latestLive.isGpsActive,false);
 assert.equal(getRows()[0].detectorName,'발신기'); assert.deepEqual(getPreview(),{shouldFocus:true,lat:35.3,heading:30});
 assert.equal(c.btnRegisterRestore.disabled,true);
});
test('restore is hidden outside edit mode',()=>{const {c}=fixture();c.formMode='create';c.syncEditRestoreButton();assert.equal(c.btnRegisterRestore.hidden,true);});

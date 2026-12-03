const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
function fixture(){const values=new Map();const window={localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}};vm.runInNewContext(fs.readFileSync('public/js/sdr/animal-catalog.js','utf8'),{window});return {api:window.BearSdrAnimals,values};}
test('restore requires the same receiver, code, slot, catalog frequency and actual frequency',()=>{
 const {api}=fixture();const items=[{code:'KF-1',frequencies:[{slot:'A',hz:150123000}]},{code:'KF-2',frequencies:[{slot:'A',hz:150123000}]}];
 api.rememberSelection('usb','KF-1','A',150123000);
 assert.equal(api.restoreSelection('usb',items,150123000).code,'KF-1');
 assert.equal(api.restoreSelection('bluetooth',items,150123000),null);
 assert.equal(api.restoreSelection('usb',items,150123001),null);
 assert.equal(api.restoreSelection('usb',[items[1]],150123000),null);
 assert.equal(api.restoreSelection('usb',[{code:'KF-1',frequencies:[{slot:'B',hz:150123000}]}],150123000),null);
 api.clearSelection('usb');assert.equal(api.restoreSelection('usb',items,150123000),null);
});
test('broken or unavailable stored data cannot break reception',()=>{
 const {api,values}=fixture();values.set('bearpoint.sdrSelection.v1.bluetooth','{');assert.equal(api.restoreSelection('bluetooth',[],150123000),null);
});

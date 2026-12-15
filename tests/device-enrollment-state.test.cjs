const {test}=require('node:test'),assert=require('node:assert/strict');
const {formState}=require('../public/js/settings/device-enrollment');
test('pending request locks applicant, team and device while keeping status check available',()=>{
 const pending=formState('pending',true);
 assert.equal(pending.fieldsDisabled,true);assert.equal(pending.applyDisabled,true);assert.equal(pending.checkDisabled,false);assert.notEqual(pending.applyLabel,formState('unregistered',true).applyLabel);
});
test('rejected and disabled requests can be edited and reapplied',()=>{
 for(const status of ['rejected','disabled']){const state=formState(status,true);assert.equal(state.fieldsDisabled,false);assert.equal(state.applyDisabled,false);assert.equal(state.checkDisabled,false);}
 assert.equal(formState('pending',true,true).checkDisabled,true);
});

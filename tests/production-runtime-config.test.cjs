const {test}=require('node:test'),assert=require('node:assert/strict');
const {getRuntimeConfig,validateProductionAppConfig}=require('../src/config/runtime-config');
function validate(env){const c=getRuntimeConfig(env);validateProductionAppConfig(env,c);return c;}
test('production requires an explicit externally reachable HTTPS server',()=>{
 assert.throws(()=>validate({APP_API_ENV:'prod',REALTIME_API_BASE:'https://dev.example/api/realtime'}),/REALTIME_API_BASE_PROD/);
 for(const value of ['http://dmz.example','https://localhost','https://127.0.0.1','https://name:pass@dmz.example'])assert.throws(()=>validate({APP_API_ENV:'prod',REALTIME_API_BASE_PROD:value}));
 assert.throws(()=>validate({APP_API_ENV:'production'}),/APP_API_ENV/);
 assert.throws(()=>validate({APP_API_ENV:'prod',REALTIME_API_BASE_PROD:'https://dmz.example',MOVEMENT_API_URL:'http://internal.example/movement'}));
});
test('production proxy prefix flows into all derived endpoints',()=>{
 const c=validate({APP_API_ENV:'prod',REALTIME_API_BASE_PROD:'https://dmz.example/bear'});
 assert.equal(c.realtimeApiBase,'https://dmz.example/bear/api/realtime');
 assert.equal(c.movementApiUrl,'https://dmz.example/bear/api/realtime/movement-tracks');
 assert.equal(c.webTeamsApiUrl,'https://dmz.example/bear/api/teams');
});

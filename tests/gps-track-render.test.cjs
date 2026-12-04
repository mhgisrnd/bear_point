const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('the existing summary shows selection guidance until a route is chosen',()=>{
  const context=vm.createContext({root:{},active:null,displayed:null,busy:false,initial:false,native:false,
    button:{classList:{toggle(){}},setAttribute(){}},start:{},stop:{},pause:{setAttribute(){}},interruptedActions:{},resumeInterrupted:{},deleteInterrupted:{},refreshButton:{},summary:{hidden:true,dataset:{}},
    panel:{hidden:false},teamSelect:{},search:{elements:Object.fromEntries(['period','day','month','year','rangeStart','rangeEnd'].map(name=>[name,{}]))},
    paintMine(){},paintFilterState(){},place(){},elapsed:()=> '85분',km:()=> '7.98km',date:()=> '11. 12.'});
  context.paintSummary=track=>{context.summary.textContent=track?'selected':'목록에서 기록을 선택하면 지도에 이동 경로가 표시됩니다.';};
  const code=fs.readFileSync('public/js/tracking/gps-track-ui.js','utf8');
  vm.runInContext(code.slice(code.indexOf('    function paint() {'),code.indexOf('    let pendingHistoryRow')),context);
  context.paint();assert.equal(context.summary.hidden,false);assert.equal(context.summary.dataset.state,'guide');
  assert.equal(context.summary.textContent,'목록에서 기록을 선택하면 지도에 이동 경로가 표시됩니다.');
  context.displayed={id:'one',started_at:1,status:'saved'};context.paint();
  assert.equal(context.summary.dataset.state,'selected');
  assert.equal(context.summary.textContent,'selected');
  context.displayed=null;context.paint();assert.match(context.summary.textContent,/목록에서 기록을 선택/);
});
test('selected track summary separates start, end, duration and distance',()=>{
  function element(){return {children:[],append(...nodes){this.children.push(...nodes);},appendChild(node){this.children.push(node);},replaceChildren(){this.children=[];}};}
  const code=fs.readFileSync('public/js/tracking/gps-track-ui.js','utf8');
  const summary=element(),context={summary,document:{createElement:element},date:value=>'date '+value,elapsed:()=> '30분',km:()=> '1.00 km'};
  vm.createContext(context);vm.runInContext(code.slice(code.indexOf('    function paintSummary('),code.indexOf('    function place()')),context);
  context.paintSummary({started_at:1,ended_at:2,status:'saved'});
  assert.deepEqual(summary.children.map(field=>field.children.map(node=>node.textContent)),[['시작','date 1'],['종료','date 2'],['시간','30분'],['거리','1.00 km']]);
  context.paintSummary({started_at:1,status:'recording'});assert.equal(summary.children[1].children[1].textContent,'기록 중');
});

test('history renders newest first across loaded pages and refresh resets previous rows',async()=>{
  function element(){return {dataset:{},children:[],classList:{toggle(){}},style:{},append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},prepend(){},setAttribute(){},addEventListener(){}};}
  const history=element(),requests=[],frame={scrollTop:0};
  let response={items:[{id:'old',started_at:100},{id:'new',started_at:300}],total:4};
  const context={root:{},history,panel:{querySelector:()=>frame},historyVersion:0,historyOffset:0,historyLoaded:false,more:{},count:{},appliedQuery:{},displayed:null,
    filters:require('../public/js/tracking/gps-track-filters'),document:{createElement:element},date:String,elapsed:()=>'',paintTeams(){},place(){},pendingHistoryRow:null,
    syncClient:{list:async query=>{requests.push(query.offset);return response;}}};
  vm.createContext(context);
  const code=fs.readFileSync('public/js/tracking/gps-track-ui.js','utf8');
  vm.runInContext(code.slice(code.indexOf('    let historyRows='),code.indexOf('    async function action(')),context);
  await context.loadHistory();
  assert.deepEqual(history.children.map(row=>row.dataset.trackId),['new','old']);
  response={items:[{id:'middle',started_at:200},{id:'old',started_at:100}],total:4};
  await context.loadHistory(false);
  assert.deepEqual(history.children.map(row=>row.dataset.trackId),['new','middle','old']);
  assert.deepEqual(requests,[0,2]);
  response={items:[{id:'latest',started_at:400}],total:1};
  frame.scrollTop=150;
  await context.loadHistory();
  assert.equal(frame.scrollTop,150);
  assert.deepEqual(history.children.map(row=>row.dataset.trackId),['latest']);
  assert.equal(context.more.hidden,true);
  context.appliedQuery={owner:'changed'};
  await context.loadHistory();
  assert.equal(frame.scrollTop,0);
});
test('stationary records show one location marker; actual movement shows line and two endpoints',async()=>{
  const [Feature,Point,LineString,Vector,Style,Text,Fill,Stroke,Circle]=await Promise.all([
    'ol/Feature.js','ol/geom/Point.js','ol/geom/LineString.js','ol/source/Vector.js',
    'ol/style/Style.js','ol/style/Text.js','ol/style/Fill.js','ol/style/Stroke.js','ol/style/Circle.js'
  ].map(path=>import(path).then(module=>module.default)));
  const code=fs.readFileSync('public/js/tracking/gps-track-ui.js','utf8'),source=new Vector();
  const teams=[{id:'gurye',color:'#16A34A'}];
  const context=vm.createContext({root:{BearAppSettings:{store:{snapshot:()=>({items:teams})}}},ol:{Feature,geom:{Point,LineString},style:{Style,Text,Fill,Stroke,Circle}},source,
    history:{querySelectorAll:()=>[]},project:(lat,lng)=>[lng,lat],paint(){},revealHistoryRow(){},displayed:null,map:{getView:()=>({fit(){}})}});
  vm.runInContext(code.slice(code.indexOf('    function draw(track,fit) {'),code.indexOf('    async function show(')),context);
  const point={lat:35,lng:127};context.draw({id:'stationary',status:'saved',color:'#9333EA',points:[point]},true);
  assert.equal(source.getFeatures().length,1);assert.equal(source.getFeatures()[0].getGeometry().getType(),'Point');
  assert.equal(source.getFeatures()[0].getStyle().getText().getText(),'기록 위치');
  const route={id:'moved',status:'saved',team_id:'gurye',team_color:'#000000',color:'#FF0000',points:[point,{lat:35.001,lng:127.001}]};
  context.draw(route,false);
  assert.equal(source.getFeatures().length,3);assert.equal(source.getFeatures()[0].getGeometry().getType(),'LineString');
  assert.equal(source.getFeatures()[0].getStyle()[1].getStroke().getColor(),'#16A34A');
  teams[0].color='#123456';context.draw(route,false);
  assert.equal(source.getFeatures()[0].getStyle()[1].getStroke().getColor(),'#123456');
  context.draw({...route,points:[point,{lat:35.001,lng:127.001},{lat:45,lng:128,segment_start:true},{lat:45.001,lng:128.001}]},false);
  const lines=source.getFeatures().filter(feature=>feature.getGeometry().getType()==='LineString');
  assert.equal(lines.length,3);
  assert.deepEqual(Array.from(lines[0].getStyle().getStroke().getLineDash()),[4,6]);
  assert.equal(lines[1].getGeometry().getCoordinates().length,2);assert.equal(lines[2].getGeometry().getCoordinates().length,2);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('public/js/client-ol.js','utf8');
const code=source.slice(source.indexOf('  function setEditorHistoryNotice('),source.indexOf('  function collapseBearEstimatePanel('));
function setup(fetchHistory){
  let visible=true, rendered=0;
  const ctx={editorHistoryVersion:0,editorHistoryAbort:null,editorHistoryRows:[],editorHistoryAllRows:[],editorHistoryResolution:null,editorHistoryActive:false,editorHistoryBearVisible:null,editorHistoryKnownCode:'',editorHistoryButton:{setAttribute(name,value){this[name]=value;}},
    editorHistoryFilterButton:null,editorHistoryFilterPanel:null,editorHistoryPeriod:null,editorHistoryRange:null,editorHistoryStart:null,editorHistoryEnd:null,editorHistoryError:null,editorHistoryFilterCode:'',editorHistoryFilter:{period:'all'},editorHistoryFilterLabel:'',editorHistoryOffline:false,document:{getElementById:()=>null},
    editorHistorySource:{clear(){}},editorHistoryStyles:new Map(),editorHistoryPanel:{hidden:true},editorHistoryNotice:{},editorHistoryFit:{},
    bearMarkerLayer:{getVisible:()=>visible,setVisible:value=>{visible=value;}},observationMarkerLayer:{changed(){}},updateEditingDirection(){},
    localEstimateStore:{list:async()=>[]},realtimeListModule:{fetchHistory},
    unifiedBearStore:{merge:rows=>rows},renderEditorHistory(){rendered++;},
    window:{BearEstimateStore:{merge:(_local,remote)=>remote},BearEstimateHistoryModel:{normalize:rows=>rows,filter:require('../public/js/realtime/estimate-history-model').filter},BearObservationFilters:require('../public/js/obs/observation-filters')},AbortController};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  return {ctx,visible:()=>visible,rendered:()=>rendered};
}
test('history toggling restores previous marker visibility and distinguishes empty results',async()=>{
  const e=setup(async()=>[]);
  await e.ctx.changeEditorHistory('MH-001',true);
  assert.equal(e.visible(),true);assert.equal(e.ctx.editorHistoryButton.disabled,true);assert.equal(e.ctx.editorHistoryButton['aria-pressed'],'false');assert.match(e.ctx.editorHistoryNotice.textContent,/이력이 없습니다/);
  e.ctx.closeEditorHistory();assert.equal(e.visible(),true);assert.equal(e.ctx.editorHistoryNotice.hidden,true);
  e.ctx.bearMarkerLayer.setVisible(false);await e.ctx.changeEditorHistory('MH-001',true);e.ctx.closeEditorHistory();assert.equal(e.visible(),false);
});
test('history with records enables the button and toggling it restores the original markers',async()=>{
  const e=setup(async()=>[{id:'1'}]);await e.ctx.changeEditorHistory('MH-001',true);
  assert.equal(e.visible(),false);assert.equal(e.ctx.editorHistoryButton.disabled,false);assert.equal(e.ctx.editorHistoryButton['aria-pressed'],'true');
  await e.ctx.changeEditorHistory('MH-001',false);assert.equal(e.visible(),true);assert.equal(e.ctx.editorHistoryButton.disabled,false);assert.equal(e.ctx.editorHistoryButton['aria-pressed'],'false');
});
test('period filtering can show no points without disabling the history switch',async()=>{
  const e=setup(async()=>[{id:'1',iso:'2026-11-01T00:00:00Z'}]);await e.ctx.changeEditorHistory('MH-001',true);
  e.ctx.applyEditorHistoryFilter({period:'range',start:'2026-12-01',end:'2026-12-04'},'직접 선택');
  assert.equal(e.ctx.editorHistoryRows.length,0);assert.equal(e.ctx.editorHistoryButton.disabled,false);assert.equal(e.ctx.editorHistoryFit.disabled,true);
  assert.match(e.ctx.editorHistoryNotice.textContent,/선택한 기간에 이력이 없습니다/);
  e.ctx.applyEditorHistoryFilter({period:'all'},'');assert.equal(e.ctx.editorHistoryRows.length,1);assert.equal(e.ctx.editorHistoryFit.disabled,false);
});
test('a late result after closing or changing code cannot restore stale markers',async()=>{
  let resolve;const e=setup(()=>new Promise(done=>resolve=done));
  const pending=e.ctx.changeEditorHistory('MH-001',true);await new Promise(setImmediate);
  e.ctx.closeEditorHistory();resolve([{id:'old'}]);await pending;
  assert.equal(e.rendered(),0);assert.equal(e.visible(),true);
});
test('offline failure reports that cached results may be incomplete',async()=>{
  const e=setup(async()=>{throw new Error('offline');});await e.ctx.changeEditorHistory('MH-001',true);
  assert.match(e.ctx.editorHistoryNotice.textContent,/서버 이력을 불러오지 못했/);
});
test('nearby histories use numbered grouped markers and split at a smaller distance',()=>{
  const renderCode=source.slice(source.indexOf('  function renderEditorHistory()'),source.indexOf("  map.on('moveend', function () { if (editorHistoryActive"));
  const features=[];
  class Feature{constructor(values){this.values=values;}setStyle(style){this.style=style;}}
  class Point{constructor(coordinate){this.coordinate=coordinate;}}
  class Style{constructor(options){this.options=options;}}
  class Icon{constructor(options){this.options=options;}}
  const context={editorHistorySource:{clear(){features.length=0;},addFeature(feature){features.push(feature);}},editorHistoryActive:true,
    editorHistoryRows:[{lat:0,lng:0},{lat:0,lng:15},{lat:0,lng:45}],editorHistoryResolution:null,editorHistoryStyles:new Map(),
    view:{getResolution:()=>1,getZoom:()=>10,getMaxZoom:()=>18},mapCoordFromWgs84:(lat,lng)=>[lng,lat],
    window:{BearEstimateHistoryModel:require('../public/js/realtime/estimate-history-model'),BearEstimateHistoryMarkers:require('../public/js/realtime/estimate-history-markers')},
    ol:{Feature,geom:{Point},style:{Style,Icon}},encodeURIComponent};
  vm.createContext(context);vm.runInContext(renderCode,context);context.renderEditorHistory();
  assert.equal(features.length,2);
  const group=features.find(feature=>feature.values.historyRecords.length===2);
  const svg=decodeURIComponent(group.style.options.image.options.src);
  assert.match(svg,/>1<\/text>/);assert.match(svg,/>2<\/text>/);
  const single=features.find(feature=>feature.values.historyRecords.length===1);
  assert.match(decodeURIComponent(single.style.options.image.options.src),/>3<\/text>/);
});
test('maximum zoom shows every coincident record at the original coordinate without guide lines',()=>{
  const renderCode=source.slice(source.indexOf('  function renderEditorHistory()'),source.indexOf("  map.on('moveend', function () { if (editorHistoryActive"));
  const features=[];
  class Feature{constructor(values){this.values=values;}setStyle(style){this.style=style;}}
  class Geometry{constructor(coordinate){this.coordinate=coordinate;}}
  class Style{constructor(options){this.options=options;}}
  const context={editorHistorySource:{clear(){features.length=0;},addFeature(feature){features.push(feature);}},editorHistoryActive:true,
    editorHistoryRows:Array.from({length:12},(_,id)=>({id,lat:35,lng:127})),editorHistoryResolution:null,editorHistoryStyles:new Map(),
    view:{getResolution:()=>1,getMinResolution:()=>1,getZoom:()=>17,getMaxZoom:()=>18},mapCoordFromWgs84:(lat,lng)=>[lng,lat],
    window:{BearEstimateHistoryModel:require('../public/js/realtime/estimate-history-model'),BearEstimateHistoryMarkers:require('../public/js/realtime/estimate-history-markers')},
    ol:{Feature,geom:{Point:Geometry,LineString:Geometry},style:{Style,Icon:Style,Circle:Style,Fill:Style,Stroke:Style}},encodeURIComponent};
  vm.createContext(context);vm.runInContext(renderCode,context);context.renderEditorHistory();
  const markers=features.filter(feature=>feature.values.historyRecords);
  assert.equal(markers.length,1);assert.equal(features.length,1);
  assert.deepEqual(Array.from(markers[0].values.geometry.coordinate),[127,35]);
  assert.equal(markers[0].values.historyRecords.length,12);
  const svg=decodeURIComponent(markers[0].style.options.image.options.src);
  for(let number=1;number<=12;number++)assert.match(svg,new RegExp('>'+number+'</text>'));
  assert.doesNotMatch(svg,/>\+\d+</);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {parse,HTMLElement}=require('node-html-parser');
const events=new WeakMap();
const tokens=Object.getPrototypeOf(parse('<div></div>').firstChild.classList);
tokens.toggle=function(name,force){const value=arguments.length===1?!this.contains(name):force;value?this.add(name):this.remove(name);return value;};
Object.assign(HTMLElement.prototype,{
  addEventListener(type,fn){const listeners=events.get(this)||{};(listeners[type]??=[]).push(fn);events.set(this,listeners);},
  fire(type,values={}){for(const fn of events.get(this)?.[type]||[])fn({target:this,preventDefault(){},...values});},
  append(...nodes){nodes.forEach(node=>this.appendChild(node));},
  replaceChildren(...nodes){this.childNodes.slice().forEach(node=>node.remove());this.append(...nodes);},
  showModal(){this.setAttribute('open','');},close(){this.removeAttribute('open');},
  scrollIntoView(){this.scrolledIntoView=true;},focus(){this.receivedFocus=true;}
});
Object.defineProperties(HTMLElement.prototype,{
  className:{get(){return this.getAttribute('class')||'';},set(value){this.setAttribute('class',value);}},
  hidden:{get(){return this.hasAttribute('hidden');},set(value){value?this.setAttribute('hidden',''):this.removeAttribute('hidden');}},
  open:{get(){return this.hasAttribute('open');}},
  elements:{get(){return new Proxy({},{get:(_,key)=>this.querySelector('[name="'+key+'"]')});}},
  value:{get(){return this.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){this.setAttribute('value',value);}},
  dataset:{get(){return new Proxy({},{get:(_,key)=>this.getAttribute('data-'+key),set:(_,key,value)=>{this.setAttribute('data-'+key,value);return true;}});}}
});
async function setup(loadItems,baseLayers=[],onExport){
  const modules=await Promise.all(['ol/Feature.js','ol/geom/Point.js','ol/geom/LineString.js','ol/source/Vector.js','ol/style/Style.js','ol/style/Stroke.js','ol/style/Fill.js','ol/style/Circle.js','ol/style/RegularShape.js','ol/style/Text.js'].map(path=>import(path).then(module=>module.default)));
  const [Feature,Point,LineString,Vector,Style,Stroke,Fill,Circle,RegularShape,Text]=modules;
  const XYZ=(await import('ol/source/XYZ.js')).default;
  let instance,unregistered=0,back;
  class MapMock{
    constructor(options){this.options=options;this.handlers={};instance=this;}
    getView(){return {fit(){},animate:options=>{this.lastMove=options;this.sizeAtMove=this.sizeUpdates;},getZoom:()=>this.zoom??10,getMaxZoom:()=>18,getResolution:()=>this.resolution||.0001};}updateSize(){this.sizeUpdates=(this.sizeUpdates||0)+1;}setTarget(value){this.target=value;}dispose(){this.disposed=true;}
    on(type,fn){this.handlers[type]=fn;}
    forEachFeatureAtPixel(_pixel,callback){for(const feature of this.hitFeatures||[this.hitFeature]){if(feature)callback(feature);}}
    getPixelFromCoordinate(){return [100,100];}
  }
  class Layer{constructor(options){this.source=options.source;}setSource(value){this.source=value;}getSource(){return this.source;}}
  class Icon{constructor(options){this.options=options;}getSrc(){return this.options.src;}}
  const body=parse('<body></body>').firstChild;
  const documentEvents={},frames=new Map();let frameId=0;
  const motion={matches:false,addEventListener(type,fn){this.change=fn;}};
  const document={body,hidden:false,createElement:tag=>parse('<'+tag+'></'+tag+'>').firstChild,activeElement:null,addEventListener(type,fn){documentEvents[type]=fn;}};
  const root={BearObservationFilters:require('../public/js/obs/observation-filters'),BearEstimateHistoryModel:require('../public/js/realtime/estimate-history-model'),
    BearEstimateHistoryMarkers:require('../public/js/realtime/estimate-history-markers'),
    BearEstimateHistoryTiles:require('../public/js/realtime/estimate-history-tiles'),
    matchMedia:query=>query.includes('reduced-motion')?motion:{matches:false},addEventListener(){},
    requestAnimationFrame(fn){if(fn.name==='animateHistory'){frames.set(++frameId,fn);return frameId;}fn();return 0;},cancelAnimationFrame:id=>frames.delete(id)};
  vm.runInNewContext(fs.readFileSync('public/js/realtime/estimate-history-ui.js','utf8'),{window:root,document,AbortController,Date});
  const api=root.createEstimateHistoryUi({ol:{Map:MapMock,View:class{constructor(options){Object.assign(this,options);}},Feature,geom:{Point,LineString},source:{Vector,XYZ},layer:{Tile:Layer,Vector:Layer},
    proj:{transform:coords=>coords},style:{Style,Stroke,Fill,Circle,RegularShape,Text,Icon},control:{defaults:{defaults:()=>[]}}},
    projection:'EPSG:4326',getBaseLayers:()=>baseLayers,loadItems,onExport,registerBack(_dialog,fn){back=fn;return()=>unregistered++;}});
  return {api,body,dialog:body.querySelector('dialog'),map:()=>instance,back:()=>back(),unregistered:()=>unregistered,document,documentEvents,motion,frames,
    frame(timestamp){const next=frames.entries().next().value;if(next){frames.delete(next[0]);next[1](timestamp);}}};
}
const row=(id,day)=>({id,bear_code:'MH-001',lat:35,lng:127+day/100,created_at:`2026-11-${String(day).padStart(2,'0')} 12:00:00`,estimation_method:'intersection'});
test('history export includes all period results beyond lazy rows and blocks duplicate previews',async()=>{
  const rows=Array.from({length:75},(_,i)=>({...row(String(i),1),created_at:new Date(Date.UTC(2026,10,1)+i*60000).toISOString()}));
  let loaded,finish,calls=[];
  const e=await setup(()=>new Promise(resolve=>loaded=resolve),[],(items,options)=>{
    calls.push({items,options});return new Promise(resolve=>finish=resolve);
  });
  const opening=e.api.open(rows.at(-1)),button=e.dialog.querySelector('[data-export]');
  assert.equal(button.disabled,true);button.fire('click');assert.equal(calls.length,0);
  loaded({items:rows});await opening;
  assert.equal(button.disabled,false);assert.equal(e.dialog.querySelectorAll('[data-record]').length,30);
  button.fire('click');button.fire('click');
  assert.equal(calls.length,1);assert.equal(calls[0].items.length,75);
  assert.equal(calls[0].items[0].id,'74');assert.equal(calls[0].options.host,e.dialog);
  assert.equal(button.disabled,true);finish();await new Promise(setImmediate);
  assert.equal(button.disabled,false);
  const form=e.dialog.querySelector('form');form.elements.period.value='day';form.elements.day.value='2026-11-02';form.fire('change');
  assert.equal(button.disabled,true);
  form.elements.day.value='2026-11-01';form.fire('change');button.fire('click');
  assert.equal(calls.length,2);assert.equal(calls[1].items.length,75);finish();await new Promise(setImmediate);
  e.api.close();
});

test('each history row and selected card show that record’s WGS 84 latitude and longitude',async()=>{
  const current={...row('current',10),lat:35.12345678,lng:127.98765432};
  const old={...row('old',9),lat:'36.234567',lng:'128.345678'};
  const e=await setup(async()=>({items:[old,current]}));await e.api.open(current);
  const label=selector=>e.dialog.querySelector(selector+' .estimate-history-coordinates').textContent;
  assert.equal(label('[data-record="current"]'),'위도 35.123457 · 경도 127.987654');
  assert.equal(label('[data-record="old"]'),'위도 36.234567 · 경도 128.345678');
  assert.equal(label('[data-card]'),label('[data-record="current"]'));
  e.dialog.querySelector('[data-record="old"]').fire('click');
  assert.equal(label('[data-card]'),label('[data-record="old"]'));
  e.api.close();
});

test('history starts with the clicked point selected, filters dates, expands its list and closes cleanly',async()=>{
  const seed=row('current',10),old=row('old',9);
  const e=await setup(async()=>({items:[seed,old]}));await e.api.open(seed);
  assert.equal(e.api.isOpen(),true);
  assert.deepEqual(Array.from(e.map().options.view.center),[seed.lng,seed.lat]);
  assert.equal(e.dialog.querySelector('h2').textContent,'MH-001');
  assert.equal(e.dialog.querySelector('[data-record="current"]').getAttribute('data-current'),'true');
  assert.equal(e.dialog.querySelector('[data-record="current"] .estimate-history-current').textContent,'현재');
  assert.equal(e.dialog.querySelector('[data-record="old"] .estimate-history-current'),null);
  assert.equal(e.dialog.querySelector('[data-close]'),null);
  assert.equal(e.dialog.querySelector('form').elements.period.value,'all');
  assert.equal(e.dialog.querySelector('[data-reset]').disabled,true);
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,2);
  assert.match(e.dialog.querySelector('[data-card]').textContent,/2026/);
  assert.equal(e.dialog.querySelector('[data-record="current"]').getAttribute('aria-pressed'),'true');
  e.dialog.querySelector('[data-toggle]').fire('click');assert.equal(e.dialog.querySelector('.estimate-history-list').hidden,false);
  const form=e.dialog.querySelector('form');form.elements.period.value='day';form.elements.day.value='2026-11-09';form.fire('change');
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,1);
  assert.match(e.dialog.querySelector('[data-count]').textContent,/1건.*전체 2건/);
  assert.ok(e.dialog.querySelector('[data-record="old"]'));
  assert.equal(e.dialog.querySelector('[data-reset]').disabled,false);
  const historicalPoint=e.map().options.layers.at(-1).source.getFeatures().find(feature=>feature.get('recordIds'));
  assert.equal(historicalPoint.getStyle()().length,1);
  e.dialog.querySelector('[data-reset]').fire('click');
  assert.equal(form.elements.period.value,'all');assert.equal(e.dialog.querySelectorAll('[data-record]').length,2);
  assert.equal(e.dialog.querySelector('[data-reset]').disabled,true);
  const map=e.map();e.back();assert.equal(e.api.isOpen(),false);assert.equal(map.disposed,true);assert.equal(e.unregistered(),1);
});
test('closing history while loading prevents a late response from reopening or replacing it',async()=>{
  let resolve;
  const e=await setup(()=>new Promise(done=>resolve=done));
  const pending=e.api.open(row('current',10));e.api.close();
  resolve({items:[row('late',11)]});await pending;
  assert.equal(e.api.isOpen(),false);assert.equal(e.dialog.querySelector('[data-record="late"]'),null);
});

test('overlapping latest and older points show a count and expose every record in a focused list',async()=>{
  const old=row('old',9),current={...row('current',11),lng:old.lng},middle=row('middle',10);
  const e=await setup(async()=>({items:[old,middle,current]}));await e.api.open(current);
  const map=e.map(),source=map.options.layers.at(-1).source;
  const grouped=source.getFeatures().find(feature=>feature.get('recordIds')?.length===2);
  assert.ok(grouped);
  const styles=grouped.getStyle()();
  const badge=decodeURIComponent(styles[0].getImage().getSrc());
  assert.match(badge,/>1<\/text>/);assert.match(badge,/>3<\/text>/);
  assert.equal(styles[1].getText().getText(),'현재');
  map.hitFeature=grouped;map.handlers.singleclick({pixel:[100,100]});
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,2);
  assert.match(e.dialog.querySelector('[data-count]').textContent,/겹친 이력 2건/);
  assert.equal(e.dialog.querySelector('[data-record="middle"]'),null);
  e.dialog.querySelector('[data-record="old"]').fire('click');
  assert.equal(e.dialog.querySelector('[data-record="old"]').getAttribute('aria-pressed'),'true');
  e.dialog.querySelector('[data-clear-group]').fire('click');
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,3);
  map.resolution=1;map.handlers.moveend();
  assert.equal(source.getFeatures().filter(feature=>feature.get('recordIds')).length,1);
  e.api.close();
});

test('maximum zoom separates nearby coordinates and opens a list when their markers overlap',async()=>{
  const old=row('old',9),same={...row('same',10),lng:old.lng},near={...row('near',11),lng:old.lng+0.000001};
  const e=await setup(async()=>({items:[old,same,near]}));await e.api.open(near);
  const map=e.map(),source=map.options.layers.at(-1).source;
  map.zoom=18;map.resolution=0.00001;map.handlers.movestart();map.handlers.moveend();
  const markers=source.getFeatures().filter(feature=>feature.get('recordIds'));
  assert.equal(markers.length,2);
  assert.deepEqual(markers.map(feature=>feature.get('recordIds').length).sort(),[1,2]);
  map.hitFeatures=markers;map.handlers.singleclick({pixel:[100,100]});
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,3);
  assert.match(e.dialog.querySelector('[data-count]').textContent,/겹친 이력 3건/);
  const before=source.getFeatures().filter(feature=>feature.get('recordIds'));
  map.handlers.movestart();map.handlers.moveend();
  assert.equal(source.getFeatures().filter(feature=>feature.get('recordIds'))[0],before[0]);
  e.api.close();
});

test('the list uses the shared chevron and loads further records by scrolling without a More button',async()=>{
  const rows=Array.from({length:75},(_,index)=>({...row(String(index),1),created_at:new Date(Date.UTC(2026,10,1)+index*60000).toISOString()}));
  const e=await setup(async()=>({items:rows}));await e.api.open(rows.at(-1));
  const toggle=e.dialog.querySelector('[data-toggle]');
  assert.ok(toggle.querySelector('svg'));assert.equal(e.dialog.querySelectorAll('[data-record]').length,30);
  toggle.fire('click');assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.ok(toggle.querySelector('svg'));
  const list=e.dialog.querySelector('.estimate-history-list');
  list.clientHeight=200;list.scrollHeight=1200;list.scrollTop=1000;list.fire('scroll');
  assert.equal(e.dialog.querySelectorAll('[data-record]').length,60);assert.equal(list.scrollTop,1000);
  assert.doesNotMatch(list.textContent,/더 보기/);e.api.close();
});

test('tapping an individual numbered circle selects and scrolls to that exact list row',async()=>{
  const old=row('old',9),middle={...row('middle',10),lng:old.lng},current={...row('current',11),lng:old.lng};
  const e=await setup(async()=>({items:[old,middle,current]}));await e.api.open(current);
  const map=e.map(),feature=map.options.layers.at(-1).source.getFeatures().find(feature=>feature.get('recordIds'));
  feature.getStyle()();map.hitFeature=feature;
  const badge=feature.get('historyBadge');
  for(const [position,id]of ['old','middle','current'].entries()){
    const beforeResize=map.sizeUpdates;
    map.handlers.singleclick({pixel:[100-badge.width/2+18+position*32,100-badge.height+20]});
    const selected=e.dialog.querySelector('[data-record="'+id+'"]');
    assert.equal(selected.getAttribute('aria-pressed'),'true');
    assert.equal(selected.scrolledIntoView,true);assert.equal(selected.receivedFocus,true);
    assert.equal(e.dialog.querySelector('.estimate-history-list').hidden,false);
    assert.equal(e.dialog.querySelectorAll('[data-record]').length,3);
    const point={old,middle,current}[id];
    assert.deepEqual(Array.from(map.lastMove.center),[point.lng,point.lat]);
    assert.ok(map.sizeAtMove>beforeResize);
    assert.equal(map.lastMove.zoom,undefined);
  }
  e.api.close();
});

test('route dashes and current ring animate, pause in the background, and stop on close or reduced motion',async()=>{
  const old=row('old',9),current=row('current',11);
  const e=await setup(async()=>({items:[old,current]}));await e.api.open(current);
  const features=e.map().options.layers.at(-1).source.getFeatures();
  const line=features.find(feature=>feature.getGeometry().getType()==='LineString');
  const marker=features.find(feature=>feature.get('recordIds')?.includes('current'));
  const styles=marker.getStyle()(),ring=styles.at(-1).getImage();
  assert.equal(e.frames.size,1);e.frame(100);e.frame(500);
  assert.notEqual(line.getStyle().getStroke().getLineDashOffset(),0);assert.ok(ring.getRadius()>13);
  e.document.hidden=true;e.documentEvents.visibilitychange();assert.equal(e.frames.size,0);
  e.document.hidden=false;e.documentEvents.visibilitychange();assert.equal(e.frames.size,1);
  e.motion.matches=true;e.motion.change();assert.equal(e.frames.size,0);assert.equal(ring.getRadius(),13);
  e.motion.matches=false;e.motion.change();assert.equal(e.frames.size,1);
  e.api.close();assert.equal(e.frames.size,0);
});

test('history tiles use an isolated source and late failures after closing do not warn on the main map',async()=>{
  const XYZ=(await import('ol/source/XYZ.js')).default,Tile=(await import('ol/layer/Tile.js')).default;
  const original=new XYZ({url:'https://tiles.example/{z}/{x}/{y}.png'});
  let warnings=0;original.on('tileloaderror',()=>warnings++);
  const current=row('current',11);
  const e=await setup(async()=>({items:[current]}),[new Tile({source:original})]);await e.api.open(current);
  const copy=e.map().options.layers[0].getSource();assert.notEqual(copy,original);
  copy.dispatchEvent('tileloaderror');assert.equal(warnings,0);
  assert.match(e.dialog.querySelector('.estimate-history-notice').textContent,/이력 지도/);
  e.api.close();const notice=e.dialog.querySelector('.estimate-history-notice').textContent;
  copy.dispatchEvent('tileloaderror');assert.equal(warnings,0);
  assert.equal(e.dialog.querySelector('.estimate-history-notice').textContent,notice);
  assert.equal(copy.disposed,true);assert.equal(original.disposed,false);original.dispose();
});

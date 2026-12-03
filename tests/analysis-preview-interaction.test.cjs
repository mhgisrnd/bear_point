const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

test('each successive declination preview updates the ray and fits immediately',async()=>{
  const [Feature,Point,LineString,Circle,Vector]=await Promise.all([
    'ol/Feature.js','ol/geom/Point.js','ol/geom/LineString.js','ol/geom/Circle.js','ol/source/Vector.js'
  ].map(path=>import(path).then(module=>module.default)));
  const source=fs.readFileSync('public/js/client-ol.js','utf8'),fits=[];
  const analysisPreviewSource=new Vector();
  const viewport={window:{}};
  vm.runInNewContext(fs.readFileSync('public/js/analysis/analysis-viewport.js','utf8'),viewport);
  const context=vm.createContext({
    window:{BearAnalysisViewport:viewport.window.BearAnalysisViewport,addEventListener(){},requestAnimationFrame(){}},
    ol:{Feature,geom:{Point,LineString,Circle}},analysisPreviewSource,previewRayAnimationActive:false,
    analysisDistanceOrigin:null,analysisDistanceHandle:null,analysisDistanceAngle:0,analysisSinglePointHandle:null,analysisSinglePointDirection:null,
    currentEditingObservationId:null,mapGestureMode:null,obsListModule:null,map:{on(){}},
    mapCoordFromWgs84:(lat,lng)=>[lng,lat],parseHeadingDegForPreview:Number,lineIntersection:()=>null,
    view:{cancelAnimations(){},fit(extent,options){fits.push({extent,options});}},
    startAnalysisVisualAnimation(){},stopAnalysisVisualAnimation(){},analysisGuideSource:{getFeatures:()=>[]}
  });
  vm.runInContext(source.slice(source.indexOf('  function clearAnalysisInputPreview('),source.indexOf('  function lineIntersection(p1')),context);
  const angles=[-7,-6,-5],ends=[];
  for(const declinationDeg of angles){
    context.renderAnalysisInputPreview({distanceLimitM:8000,declinationDeg,sourceObservations:[{lat:0,lng:0,heading:90}]});
    ends.push(analysisPreviewSource.getFeatures().find(feature=>feature.get('kind')==='preview-single-point').getGeometry().getCoordinates());
    assert.equal(fits.length,ends.length);
    assert.equal(fits.at(-1).options.duration,0);
  }
  assert.notDeepEqual(ends[0],ends[1]);assert.notDeepEqual(ends[1],ends[2]);
  context.renderAnalysisInputPreview({distanceLimitM:8000,declinationDeg:0,sourceObservations:[{lat:0,lng:0,heading:90},{lat:100,lng:100,heading:0}]});
  assert.equal(analysisPreviewSource.getFeatures().filter(feature=>feature.get('kind')==='preview-arrow').length,2);
  assert.equal(analysisPreviewSource.getFeatures().filter(feature=>feature.get('kind')==='preview-single-point').length,0);
});

test('single-point dragging adjusts distance along the observation direction',()=>{
  const source=fs.readFileSync('public/js/client-ol.js','utf8');
  const start=source.indexOf('  function analysisSinglePointDistance('),end=source.indexOf('\n  }',start)+4;
  const context=vm.createContext({});vm.runInContext(source.slice(start,end),context);
  assert.equal(context.analysisSinglePointDistance([10,20],[110,80],[1,0]),100);
  assert.equal(context.analysisSinglePointDistance([10,20],[60,220],[0,1]),200);
  assert.equal(context.analysisSinglePointDistance([10,20],[0,20],[1,0]),-10);
});

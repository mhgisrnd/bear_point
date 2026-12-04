const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('public/js/analysis/bear-position-analysis.js', 'utf8'), context);
const analyze = context.window.BearPositionAnalysis.analyzePosition;
const observation = { id: 'a', bearCode: 'B1', lat: 37, lng: 127, heading: 7 };

test('single observation applies distance and declination without creating intersections', () => {
  const { ok, result } = analyze([observation], { distanceLimitM: 1000, declinationDeg: -7 });
  assert.equal(ok, true);
  assert.ok(Math.abs(result.lat - (37 + 1000 / 6378137 * 180 / Math.PI)) < 1e-9);
  assert.ok(Math.abs(result.lng - 127) < 1e-9);
  assert.equal(result.options.estimationMethod, 'single');
  assert.equal(result.intersectionsCount, 0);
  assert.equal(result.analysisDetails.intersections.length, 0);
  assert.equal(result.spreadM, null);
});

test('single observation requires a positive finite distance and valid input', () => {
  for (const distanceLimitM of [undefined, 0, -1, Infinity, NaN]) {
    assert.equal(analyze([observation], { distanceLimitM }).code, 'DISTANCE_REQUIRED');
  }
  assert.equal(analyze([], {}).ok, false);
  assert.equal(analyze([{ ...observation, heading: '' }], { distanceLimitM: 1000 }).ok, false);
});

test('two bearings retain intersection analysis and range rejection', () => {
  const observations = [
    { ...observation, lat: 37, lng: 127, heading: 0 },
    { ...observation, id: 'b', lat: 37.01, lng: 126.99, heading: 90 }
  ];
  const result = analyze(observations, { distanceLimitM: 3000 });
  assert.equal(result.ok, true);
  assert.equal(result.result.options.estimationMethod, 'intersection');
  assert.equal(result.result.intersectionsCount, 1);
  assert.ok(Math.abs(result.result.lat - 37.01) < 1e-9);
  assert.ok(Math.abs(result.result.lng - 127) < 1e-9);
  assert.equal(analyze(observations, { distanceLimitM: 100 }).ok, false);
});

test('near-parallel Bluetooth observations cannot create a misleading average', () => {
  const rows = [
    ['2', 35.2580246, 127.6056904, 143], ['3', 35.2571473, 127.6012516, 105],
    ['4', 35.2534248, 127.598141, 66], ['5', 35.2463741, 127.5900576, 64]
  ].map(([id, lat, lng, heading]) => ({ id, lat, lng, heading, bearCode: 'MH-001' }));
  const result = analyze(rows, { distanceLimitM: 10000, declinationDeg: -7 });
  assert.equal(result.code, 'UNRELIABLE_INTERSECTIONS');
  assert.ok(result.diagnostics.spreadM > 5000);
  const pair = result.diagnostics.pairs.find(p => p.ids.join('-') === '4-5');
  assert.equal(pair.kind, 'nearParallel');
  assert.ok(Math.abs(pair.angleDeg - 2) < 1e-9);
});

test('failure diagnostics identify each problematic pair and its cause', () => {
  const rows = [
    { ...observation, id: 'a', heading: 0 },
    { ...observation, id: 'b', lat: 37.01, lng: 126.99, heading: 90 },
    { ...observation, id: 'c', lat: 37.02, lng: 127.01, heading: 0 }
  ];
  const result = analyze(rows, { distanceLimitM: 3000, declinationDeg: -7 });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.pairs.length, 3);
  assert.equal(result.diagnostics.pairs.find(p => p.ids.join('-') === 'a-c').kind, 'parallel');
});

test('spatially distinct intersection clusters expose independent groups', () => {
  function ray(id, north, east, heading) {
    return { id, bearCode: 'B1', lat: 37 + north / 111319.49, lng: 127 + east / (111319.49 * Math.cos(37 * Math.PI / 180)), heading };
  }
  const rows = [ray('a', -100, 0, 0), ray('b', 0, -100, 90), ray('c', -100, -100, 45),
    ray('d', 2900, 6500, 0), ray('e', 3000, 6400, 90), ray('f', 2900, 6400, 45), ray('g', 3100, 6400, 135)];
  const result = analyze(rows, { distanceLimitM: 10000 });
  assert.equal(result.ok, false);
  const groups = result.diagnostics.groups.map(g => [...g.ids].sort().join('')).sort();
  assert.deepEqual([...groups], ['abc', 'defg']);
});

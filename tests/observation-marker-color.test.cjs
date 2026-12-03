const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('observation marker and label use each saved team color, retaining selection and edit indicators', () => {
  const source = fs.readFileSync('public/js/client-ol.js', 'utf8');
  function Options(options) { Object.assign(this, options); }
  const context = vm.createContext({
    ol: { style: { Style: Options, Icon: Options, Text: Options, Fill: Options, Stroke: Options, Circle: Options } },
    getObservationMarkerText: item => item.place, getObservationHeadingDeg: () => 37, getObservationMapHeading: value => value,
    createHeadingIconDataUri: (_, color) => 'icon:' + color, OBSERVATION_HEADING_ICON_SIZE: 40,
    observationHeadingIconSrc: 'unassigned', observationHeadingEditIconSrc: 'editing',
    OBSERVATION_NO_TEAM_COLOR: '#7e90a2',
    document: {
      createElement(tag) {
        assert.equal(tag, 'canvas');
        const operations = { arcs: [] };
        const drawing = {
          scale() {}, beginPath() {}, moveTo() {}, closePath() {},
          arcTo(...args) { operations.arcs.push(args); },
          measureText: text => ({width:text.length*6}),
          fill() { operations.background=this.fillStyle; },
          stroke() { operations.borderWidth=this.lineWidth; },
          fillText(text) { operations.text=text; }
        };
        return { getContext: () => drawing, operations };
      }
    },
    OBS_SAVE_FLASH_DURATION_MS: 4600, currentEditingObservationId: null, focusedObservationId: null, editOriginFeature: null,
    clamp01: value => Math.max(0, Math.min(1, value))
  });
  const start = source.indexOf('  function getObservationTeamColor(');
  const end = source.indexOf('  const observationPopupEl', start);
  vm.runInContext(source.slice(start, end), context);
  for (const color of ['#16A34A', '#2563EB', '#EA580C', '#9333EA']) {
    const data = { id: 'one', place: 'test', team_color: color };
    const style = context.createObservationStyleFromMarker({ obsData: data });
    assert.equal(style()[0].image.src, 'icon:' + color);
    const label = style()[1];
    assert.equal(label.image.img.operations.background, color + 'c7');
    assert.equal(label.image.img.operations.text,'test');
    assert.equal(label.image.displacement[1],-29);
    assert.equal(label.image.img.operations.arcs.length,4);
    assert.ok(label.image.img.operations.arcs.every(arc=>arc[4]===9));
    assert.equal(style()[1],label,'map redraws reuse the label');
    data.isSelected = true;
    const selected = style();
    assert.equal(selected.length, 3);
    assert.equal(selected[2].image.img.operations.background, color + 'e6');
  }
  for (const color of [null, '', 'red', '#fff;bad']) {
    const styles = context.createObservationStyleFromMarker({ obsData: { place: 'old', team_color: color } })();
    assert.equal(styles[0].image.src, 'unassigned');
    assert.equal(styles[1].image.img.operations.background, '#7e90a2c7');
  }
  const selectedWithoutLabel = context.createObservationStyleFromMarker({ obsData: { place:'test', bearCode:'KM-127', isSelected:true, showLabel:false } })();
  assert.equal(selectedWithoutLabel.find(style => style.text)?.text.text, 'KM-127');
  context.currentEditingObservationId = 'one';
  const editing = context.createObservationStyleFromMarker({ obsData: { id: 'one', place: 'edit', team_color: '#9333EA' } })();
  assert.equal(editing[1].image.src, 'editing');

  context.currentEditingObservationId = null;
  let now = 1300;
  context.Date = { now: () => now };
  const highlight = context.createObservationStyleFromMarker({
    obsData: { id: 'yellow', place: 'yellow team', team_color: '#FFFF00' },
    _feature: { get: key => ({ saveFlashUntil: 2200, saveFlashDurationMs: 1200 })[key] }
  });
  const first = highlight();
  assert.equal(first.length, 4);
  assert.match(first[0].image.stroke.color, /^rgba\(15,23,42,/);
  assert.match(first[1].image.stroke.color, /^rgba\(255,255,255,/);
  assert.equal(first[0].image.fill, undefined);
  assert.equal(first[2].image.src, 'icon:#FFFF00');
  assert.equal(first[2].image.opacity, 1);
  now = 1400;
  assert.ok(highlight()[0].image.radius > first[0].image.radius);
  now = 2201;
  assert.equal(highlight().length, 2);
  assert.equal(highlight()[0].image.src, 'icon:#FFFF00');
  context.focusedObservationId = 'yellow';
  const focused = highlight();
  assert.equal(focused.length, 4);
  assert.equal(focused[0].image.radius, 17);
  assert.equal(focused[1].image.stroke.color, '#ffffff');
  assert.equal(focused[3].image.img.operations.borderWidth, 2.5);
  context.focusedObservationId = 'other';
  assert.equal(highlight().length, 2);
  context.focusedObservationId = null;
  assert.equal(highlight().length, 2);
  const hidden=context.createObservationStyleFromMarker({obsData:{id:'hidden',place:'name',showLabel:false,team_color:'#9333EA',isSelected:true}})();
  assert.equal(hidden.at(-1).image.src,'icon:#9333EA');
  assert.equal(hidden.length,2,'selection highlight remains when labels are hidden');
  let catalog=[{id:'gurye',name:'Updated team',color:'#123456'}];
  const {resolve}=require('../public/js/settings/team-display');
  context.window={BearTeamDisplay:{resolve:item=>resolve(item,catalog)}};
  const recorded={id:'existing',place:'existing',team_id:'gurye',team_color:'#16A34A'};
  const latest=context.createObservationStyleFromMarker({obsData:recorded})();
  assert.equal(latest[0].image.src,'icon:#123456');
  assert.equal(latest[1].image.img.operations.background,'#123456c7');
  catalog=[{id:'gurye',name:'Changed again',color:'#ABCDEF'}];
  assert.equal(context.createObservationStyleFromMarker({obsData:recorded})()[0].image.src,'icon:#ABCDEF');
  assert.equal(recorded.team_color,'#16A34A');
});

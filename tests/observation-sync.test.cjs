const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const express = require("express");
const { createObservationRouter } = require("../src/routes/observationRoutes");
const { normalize } = require("../src/services/observationStore");
const source = fs.readFileSync(path.join(__dirname, "../public/js/obs/observation-sync.js"), "utf8");

function fixture(native = false) {
  const storage = new Map();
  const db = new Database(":memory:");
  db.exec("CREATE TABLE observations(id TEXT PRIMARY KEY,bear_code TEXT,owner TEXT,place TEXT,admin_region TEXT,lat REAL,lng REAL,heading REAL,detectors_json TEXT,created_at TEXT,updated_at TEXT)");
  const config = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../public/js/db/sqlite-migrations.js"), "utf8"), { window: config });
  config.BearSQLiteConfig.migrations[14].forEach(sql => db.exec(sql));
  config.BearSQLiteConfig.migrations[16].forEach(sql => db.exec(sql));
  // Older rows keep null team values when upgrading.
  config.BearSQLiteConfig.migrations[18].filter(sql => sql.startsWith("ALTER TABLE observations ")).forEach(sql => db.exec(sql));
  config.BearSQLiteConfig.migrations[21].forEach(sql => db.exec(sql));
  let transport = async () => { throw new Error("offline"); };
  function boot(runtimeConfig = {}, cleanup) {
    const window = { Capacitor: { isNativePlatform: () => native, Plugins: { CapacitorSQLite: {
      run: async options => ({ changes: { changes: db.prepare(options.statement).run(...options.values).changes } }),
      query: async options => ({ values: db.prepare(options.statement).all(...options.values) })
    } } }, BearSQLite: { initialize: async () => ({ ready: true }) },
    BEAR_RUNTIME_CONFIG: { realtimeApiBase: "https://example.test/api/realtime", ...runtimeConfig }, BearStorageCleanup: cleanup,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } };
    vm.runInNewContext(source, { window, setTimeout, clearTimeout, AbortController, fetch: (...args) => transport(...args) });
    return window.BearObservationSync;
  }
  return { db, boot, setTransport: fn => { transport = fn; } };
}
const draft = (id = "obs-test") => ({ id, bearCode: "bear", owner: "owner", place: "original", adminRegion: "region", lat: 35, lng: 127, heading: 90 });
function remote(overrides = {}) {
  return { id: "obs-test", bear_code: "bear", owner: "owner", place: "original", admin_region: "region", lat: 35, lng: 127, heading: 90,
    detectors_json: [], created_at: "2026-10-28T01:00:00Z", updated_at: "2026-10-28T01:00:00Z", uploaded_at: "2026-10-28T01:00:00Z", server_version: 1, deleted: false, ...overrides };
}
const response = result => ({ ok: true, json: async () => ({ ok: true, ...result }) });

for (const native of [false, true]) test(`merged observations stay newest first after refresh (${native ? 'native' : 'web'})`, async () => {
  const f = fixture(native);
  try {
    const sync = f.boot();
    await sync.saveDraft(draft('local-new'), []);
    f.setTransport(async () => response({ items: [
      remote({id:'server-old',created_at:'2020-01-01T00:00:00Z'}),
      remote({id:'server-newer',created_at:'2020-01-01T10:00:00+09:00'})
    ], next:null }));
    await sync.pull();
    assert.deepEqual(Array.from(await sync.all(), row=>row.id), ['local-new','server-newer','server-old']);
    await sync.pull();
    assert.deepEqual(Array.from(await sync.all(), row=>row.id), ['local-new','server-newer','server-old']);
  } finally { f.db.close(); }
});

test('cleanup deletes expired shared observations, preserves drafts/backups/recent shares, and restores server-only rows',async()=>{
  const f=fixture(true),policy={older:stamp=>String(stamp).startsWith('2020'),register(){}};
  try{
    const api=f.boot({},policy);
    for(const id of ['deleted','backup','current','recent']){
      await api.saveDraft(draft(id),[]);
      f.setTransport(async()=>response({item:remote({id})}));assert.equal((await api.upload(id)).ok,true);
    }
    await api.saveDraft(draft('unsent'),[]);
    f.db.prepare("UPDATE observations SET shared_at='2020-01-01T00:00:00Z' WHERE id!='recent'").run();
    f.db.prepare("UPDATE observations SET unshared_backup='important offline draft' WHERE id='backup'").run();
    f.setTransport(async()=>response({items:['deleted','backup','current','recent'].map(id=>remote({id,deleted:['deleted','backup'].includes(id),server_version:2,uploaded_at:'2020-01-01T00:00:00Z',updated_at:'2020-01-01T00:00:00Z'})),next:null}));
    assert.equal((await api.cleanup(Date.now())).observations,2);
    assert.equal(await api.find('deleted'),undefined);
    assert.ok(await api.find('current'));assert.ok(await api.find('unsent'));
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM observations WHERE id='current'").get().n,0);
    assert.ok(f.db.prepare("SELECT id FROM observations WHERE id='recent'").get(),'recent successful share must get its own full 7 days');
    assert.equal((await api.find('backup')).unshared_backup,'important offline draft');
    const reopened=f.boot({},policy);
    assert.equal(await reopened.find('current'),undefined,'expired copy is absent offline after restart');
    await reopened.pull();assert.ok(await reopened.find('current'));
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM observations WHERE id='current'").get().n,0,'server query must not recreate expired disk copy');
    await reopened.saveDraft({...draft('current'),place:'new offline edit'},[],true);
    assert.equal((await reopened.find('current')).share_state,'local');
    assert.ok(f.db.prepare("SELECT id FROM observations WHERE id='current'").get(),'editing server-only data must first create a durable draft');
    assert.equal(await reopened.find('deleted'),undefined,'old tombstone must not repopulate storage');
  }finally{f.db.close();}
});

test('web server-only observations are not recached; editing makes a durable unsent draft',async()=>{
  const f=fixture(false),policy={older:stamp=>String(stamp).startsWith('2020'),register(){}};
  try{
    f.setTransport(async()=>response({items:[remote({uploaded_at:'2020-01-01T00:00:00Z'})],next:null}));
    const api=f.boot({},policy);await api.pull();assert.ok(await api.find('obs-test'));
    const offline=f.boot({},policy);assert.equal(await offline.find('obs-test'),undefined);
    await api.saveDraft({...draft(),place:'unsent edited place'},[],true);
    const restarted=f.boot({},policy);assert.equal((await restarted.find('obs-test')).place,'unsent edited place');
    assert.equal((await restarted.find('obs-test')).share_state,'local');
  }finally{f.db.close();}
});

test("web observations stay on the current server while native uses the remote API", async () => {
  for (const native of [false, true]) {
    const f = fixture(native);
    let requested;
    f.setTransport(async url => { requested = url; return response({ items: [], next: null }); });
    try {
      const sync = f.boot({ realtimeApiBase: "https://example.test/base/api/realtime" });
      await sync.pull();
      assert.equal(requested, native ? "https://example.test/base/api/observations?limit=200&after=" : "api/observations?limit=200&after=");
    } finally { f.db.close(); }
  }
});

test("a dedicated observation API override remains supported", async () => {
  const f = fixture(false); let requested;
  f.setTransport(async url => { requested = url; return response({ items: [], next: null }); });
  try {
    await f.boot({ observationsApiBase: "https://example.test/custom/" }).pull();
    assert.equal(requested, "https://example.test/custom?limit=200&after=");
  } finally { f.db.close(); }
});

for (const native of [false, true]) {
  test(`${native ? "SQLite" : "web"}: reconnect uploads offline observations once after restart`, async () => {
    const f = fixture(native);
    try {
      const first = f.boot();
      await first.saveDraft(draft(), []);
      assert.equal((await first.upload("obs-test")).ok, false);
      assert.equal((await first.find("obs-test")).share_state, "failed");
      const restarted = f.boot();
      let posts = 0;
      f.setTransport(async (_url, options) => {
        posts++;
        assert.equal(options.method, "POST");
        assert.equal(JSON.parse(options.body).id, "obs-test");
        return response({ item: remote() });
      });
      await Promise.all([restarted.retryPending(), restarted.retryPending()]);
      assert.equal((await restarted.find("obs-test")).share_state, "shared");
      await restarted.retryPending();
      assert.equal(posts, 1);
    } finally { f.db.close(); }
  });

  test(`${native ? "SQLite" : "web"}: shared editing preserves offline drafts, resolves conflicts explicitly and respects deletion`, async () => {
    const f = fixture(native); let sync = f.boot();
    try {
      await sync.saveDraft(draft(), []);
      assert.equal((await sync.upload("obs-test")).ok, false);
      sync = f.boot();
      assert.equal((await sync.find("obs-test")).share_state, "failed");
      await sync.saveDraft({ ...draft(), place: "offline-edit" }, [], true);
      // A stale server list must not replace unsent edits.
      f.setTransport(async () => response({ items: [remote()], next: null }));
      await sync.pull();
      assert.equal((await sync.find("obs-test")).place, "offline-edit");
      // A lost initial receipt with later edits must be compared, never overwritten.
      f.setTransport(async () => response({ item: remote(), alreadyExists: true }));
      const retry = await sync.upload("obs-test");
      assert.equal(retry.ok, false); assert.equal(retry.conflict, true);
      assert.equal((await sync.find("obs-test")).place, "offline-edit");
      let row = await sync.find("obs-test");
      await sync.resolveConflict("obs-test", "server", 1, row.sync_mutation_id);
      assert.equal((await sync.find("obs-test")).place, "original");
      assert.equal((await sync.all()).length, 1, "a shared observation replaces its local row instead of appearing twice");
      assert.equal(JSON.parse((await sync.find("obs-test")).unshared_backup).place, "offline-edit");
      await sync.saveDraft({ ...draft(), place: "app-edit" }, [], true);
      assert.equal((await sync.find("obs-test")).server_version, 1);
      await assert.rejects(() => sync.removeDraft("obs-test"), /관리자/);
      f.setTransport(async () => response({ items: [remote({ place: "admin-edit", server_version: 2 })], next: null }));
      await sync.pull();
      row = await sync.find("obs-test");
      assert.equal(row.place, "app-edit");
      assert.equal(row.share_state, "conflict");
      assert.equal((await sync.upload(row.id)).conflict, true);
      f.setTransport(async (url, options) => {
        assert.match(url, /obs-test\/revisions$/);
        const body = JSON.parse(options.body);
        assert.equal(body.server_version, 2);
        assert.equal(body.place, "app-edit");
        return response({ item: remote({ place: body.place, server_version: 3, sync_mutation_id: body.mutation_id }) });
      });
      assert.equal((await sync.resolveConflict(row.id, "local", 2, row.sync_mutation_id)).ok, true);
      assert.equal((await sync.find(row.id)).share_state, "shared");
      await sync.saveDraft({ ...draft(), place: "offline-again" }, [], true);
      f.setTransport(async () => response({ items: [remote({ deleted: true, server_version: 4 })], next: null }));
      await sync.pull();
      row = await sync.find("obs-test");
      assert.equal(row.place, "offline-again");
      assert.equal(row.share_state, "conflict");
      await assert.rejects(() => sync.resolveConflict(row.id, "local", 4, row.sync_mutation_id), /삭제/);
      await sync.resolveConflict(row.id, "server", 4, row.sync_mutation_id);
      assert.equal((await sync.find("obs-test")).server_deleted, 1);
      // Older snapshots cannot resurrect a deleted observation.
      f.setTransport(async () => response({ items: [remote()], next: null }));
      await sync.pull();
      assert.equal((await sync.find("obs-test")).server_deleted, 1);
    } finally { f.db.close(); }
  });
}

test("in-flight uploads lock editing and duplicate submissions; restart leaves a retryable failure", async () => {
  const f = fixture(true); let complete;
  f.setTransport(() => new Promise(resolve => { complete = resolve; }));
  const sync = f.boot();
  try {
    await sync.saveDraft(draft(), []);
    const upload = sync.upload("obs-test");
    while (!complete) await new Promise(resolve => setImmediate(resolve));
    await assert.rejects(() => sync.assertEditable("obs-test"), /전송 중/);
    assert.equal((await sync.upload("obs-test")).ok, false);
    complete(response({ item: remote(), alreadyExists: false }));
    await upload;
    f.db.prepare("UPDATE observations SET share_state='sending'").run();
    const restarted = f.boot(); await restarted.init();
    assert.equal((await restarted.find("obs-test")).share_state, "failed");
  } finally { f.db.close(); }
});

test("input validation rejects missing coordinates and out-of-range heading", () => {
  const data = { bear_code: "bear", owner: "owner", place: "place", lat: 35, lng: 127, heading: 90 };
  for (const patch of [{ lat: "" }, { lng: null }, { lat: 91 }, { heading: 360 }, { detectors: [{}, {}, {}, {}] }]) {
    assert.throws(() => normalize({ ...data, ...patch }));
  }
});

for (const native of [false, true]) {
  test(`${native ? 'SQLite' : 'web'}: shared deletion keeps data on failure, checks reviewed versions and acknowledges server tombstones`, async () => {
    const f = fixture(native);
    try {
      f.setTransport(async () => response({ items: [remote()], next: null }));
      const sync = f.boot(); await sync.pull();
      f.setTransport(async () => { throw new Error('offline'); });
      await assert.rejects(() => sync.remove('obs-test', 1), /기기에 유지/);
      assert.equal((await sync.find('obs-test')).share_state, 'shared');
      assert.equal((await sync.find('obs-test')).server_deleted, 0);
      f.setTransport(async () => ({ ok: false, status: 409, json: async () => ({ ok: false, message: '다른 수정 확인 필요', item: remote({ place: 'latest', server_version: 2 }) }) }));
      await assert.rejects(() => sync.remove('obs-test', 1), /다른 수정/);
      assert.equal((await sync.find('obs-test')).place, 'latest');
      await assert.rejects(() => sync.remove('obs-test', 1), /최신 내용/);
      f.setTransport(async (url, options) => {
        assert.match(url, /\/removal$/);
        assert.equal(JSON.parse(options.body).server_version, 2);
        return response({ item: remote({ deleted: true, server_version: 3 }) });
      });
      await sync.remove('obs-test', 2);
      assert.equal((await sync.find('obs-test')).server_deleted, 1);
      await sync.saveDraft(draft('local-only'), []);
      f.setTransport(async () => { throw new Error('must not send a local deletion'); });
      await sync.remove('local-only', 0);
      assert.equal(await sync.find('local-only'), undefined);
    } finally { f.db.close(); }
  });
  test(`${native ? 'SQLite' : 'web'}: lost update replies retain a stable mutation ID across restart and acknowledge once`, async () => {
    const f = fixture(native);
    try {
      let server = remote();
      f.setTransport(async () => response({ items: [server], next: null }));
      let sync = f.boot(); await sync.pull();
      await sync.saveDraft({ ...draft(), place: 'new-value' }, [], true);
      let firstBody;
      f.setTransport(async (_, options) => {
        firstBody = JSON.parse(options.body);
        server = remote({ place: firstBody.place, server_version: 2, sync_mutation_id: firstBody.mutation_id });
        throw new Error('reply lost');
      });
      assert.equal((await sync.upload('obs-test')).ok, false);
      sync = f.boot();
      f.setTransport(async (_, options) => {
        assert.equal(JSON.parse(options.body).mutation_id, firstBody.mutation_id);
        assert.equal(JSON.parse(options.body).server_version, 1);
        return response({ item: server, alreadyExists: true });
      });
      assert.equal((await sync.upload('obs-test')).ok, true);
      assert.equal((await sync.find('obs-test')).server_version, 2);
      assert.equal((await sync.find('obs-test')).place, 'new-value');
    } finally { f.db.close(); }
  });
  test(`${native ? 'SQLite' : 'web'}: a stale form or stale comparison cannot overwrite newer work`, async () => {
    const f = fixture(native);
    try {
      let server = remote();
      f.setTransport(async () => response({ items: [server], next: null }));
      const sync = f.boot(); await sync.pull();
      const token = sync.revision(await sync.find('obs-test'));
      server = remote({ place: 'other-user', server_version: 2 }); await sync.pull();
      await assert.rejects(() => sync.saveDraft({ ...draft(), place: 'stale', editRevision: token }, [], true), /수정 중/);
      assert.equal((await sync.find('obs-test')).place, 'other-user');
      await sync.saveDraft({ ...draft(), place: 'mine' }, [], true);
      server = remote({ place: 'new-server-value', server_version: 3 }); await sync.pull();
      const oldComparison = await sync.find('obs-test');
      await sync.saveDraft({ ...draft(), place: 'my-newer-value' }, [], true);
      await assert.rejects(() => sync.resolveConflict('obs-test', 'server', 3, oldComparison.sync_mutation_id), /비교 중/);
      assert.equal((await sync.find('obs-test')).place, 'my-newer-value');
    } finally { f.db.close(); }
  });
}

test("administrator PATCH/DELETE remain protected; app revisions use their own versioned endpoint", async () => {
  const calls = [];
  const store = { list: async () => ({ items: [], next: null }), insert: async () => ({ item: remote() }),
    update: async (...args) => { calls.push(args); return remote(); }, remove: async () => remote(),
    revise: async (id, body) => {
      if (body.server_version !== 1) throw Object.assign(new Error("conflict"), { statusCode: 409, item: remote({ server_version: 2 }) });
      return { item: remote({ server_version: 2 }) };
    } };
  const app = express(); app.use(express.json());
  app.use((req, res, next) => { if (req.get("X-Test-Admin") === "true") req.adminSession = { adminAccount: { userId: "admin-test" } }; next(); });
  app.use("/api/observations", createObservationRouter(store));
  const server = app.listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/observations/obs-test`;
  try {
    for (const method of ["PATCH", "DELETE"]) assert.equal((await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: "{}" })).status, 401);
    assert.equal(calls.length, 0);
    assert.equal((await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json", "X-Test-Admin": "true" }, body: "{}" })).status, 200);
    assert.equal(calls[0][2], "admin-test");
    assert.equal((await fetch(url, { method: "DELETE", headers: { "Content-Type": "application/json", "X-Test-Admin": "true", "Sec-Fetch-Site": "cross-site" }, body: "{}" })).status, 403);
    assert.equal((await fetch(url + "/revisions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ server_version: 1 }) })).status, 200);
    const conflict = await fetch(url + "/revisions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ server_version: 0 }) });
    assert.equal(conflict.status, 409);
    assert.equal((await conflict.json()).item.server_version, 2);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
for (const native of [false, true]) test(`observation frequency survives local save and server acknowledgement (${native ? 'SQLite' : 'web'})`, async () => {
  const f = fixture(native), api = f.boot();
  const item = { ...draft(), frequencyHz: 150123000, frequencySlot: 'B' };
  await api.saveDraft(item, []);
  let row = await api.find(item.id);
  assert.equal(row.frequency_hz, 150123000); assert.equal(row.frequency_slot, 'B');
  f.setTransport(async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.frequency_hz, 150123000); assert.equal(body.frequency_slot, 'B');
    return response({ item: remote({ frequency_hz: '150123000', frequency_slot: 'B' }) });
  });
  assert.equal((await api.upload(item.id)).ok, true);
  row = await api.find(item.id);
  assert.equal(row.frequency_hz, 150123000); assert.equal(row.frequency_slot, 'B');
});

test('older server acknowledgement cannot discard a locally recorded frequency', async () => {
  const f = fixture(false), api = f.boot();
  await api.saveDraft({...draft(),frequencyHz:150123000,frequencySlot:'A'}, []);
  f.setTransport(async () => response({item:remote()}));
  const result = await api.upload('obs-test');
  assert.equal(result.ok, false);
  assert.match(result.message, /주파수 저장/);
  assert.equal((await api.find('obs-test')).frequency_hz, 150123000);
});

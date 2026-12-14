const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),Database=require('better-sqlite3');

test('expired interrupted tracks and points are removed together; other tracks remain',()=>{
  const source=fs.readFileSync('android/app/src/main/java/com/bearpoint/app/GpsTrackStore.java','utf8');
  const sql=[...source.matchAll(/db\.execSQL\("(DELETE FROM (?:points|tracks) WHERE (?:track_id IN \(SELECT id FROM tracks WHERE )?status='interrupted' AND interrupted_at>0 AND interrupted_at<=\?\)?)",new Object\[\]\{cutoff\}\)/g)].map(match=>match[1]);
  assert.equal(sql.length,2);
  const db=new Database(':memory:');
  try {
    db.exec('CREATE TABLE tracks (id TEXT, status TEXT, interrupted_at INTEGER); CREATE TABLE points (track_id TEXT)');
    const insert=db.prepare('INSERT INTO tracks VALUES (?,?,?)');
    for(const row of [['old','interrupted',100],['boundary','interrupted',200],['new','interrupted',201],['active','recording',100],['saved','saved',100],['unknown','interrupted',null]]){
      insert.run(...row);db.prepare('INSERT INTO points VALUES (?)').run(row[0]);
    }
    db.transaction(()=>{for(const statement of sql)db.prepare(statement).run(200);})();
    assert.deepEqual(db.prepare('SELECT id FROM tracks ORDER BY id').all().map(row=>row.id),['active','new','saved','unknown']);
    assert.deepEqual(db.prepare('SELECT track_id FROM points ORDER BY track_id').all().map(row=>row.track_id),['active','new','saved','unknown']);
  } finally { db.close(); }
});

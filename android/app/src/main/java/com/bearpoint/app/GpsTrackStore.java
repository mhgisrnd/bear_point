package com.bearpoint.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.location.Location;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.UUID;

/** Owned by the native recorder, independent of the WebView/Capacitor connection. */
final class GpsTrackStore extends SQLiteOpenHelper {
    private static GpsTrackStore instance;
    static synchronized GpsTrackStore get(Context context) {
        if (instance == null) instance = new GpsTrackStore(context.getApplicationContext());
        return instance;
    }
    private long lastInterruptedCleanup;
    private GpsTrackStore(Context context) { super(context, "GpsTracks.db", null, 5); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE tracks (id TEXT PRIMARY KEY, owner TEXT NOT NULL, team_id TEXT, team_name TEXT, team_color TEXT, color TEXT NOT NULL, interval_seconds INTEGER NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, status TEXT NOT NULL, distance REAL NOT NULL DEFAULT 0, point_count INTEGER NOT NULL DEFAULT 0, error TEXT)");
        db.execSQL("CREATE TABLE points (track_id TEXT NOT NULL, seq INTEGER NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, recorded_at INTEGER NOT NULL, accuracy REAL NOT NULL, PRIMARY KEY(track_id,seq))");
        db.execSQL("ALTER TABLE tracks ADD COLUMN local_archived INTEGER NOT NULL DEFAULT 0");
        addPauseColumns(db);
        db.execSQL("ALTER TABLE tracks ADD COLUMN interrupted_at INTEGER");
        indexes(db);
    }
    private void indexes(SQLiteDatabase db) {
        db.execSQL("CREATE INDEX IF NOT EXISTS tracks_started_idx ON tracks(started_at DESC)");
        db.execSQL("CREATE INDEX IF NOT EXISTS tracks_team_started_idx ON tracks(team_id,started_at DESC)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        if(oldVersion<2)indexes(db);
        if(oldVersion<3)db.execSQL("ALTER TABLE tracks ADD COLUMN local_archived INTEGER NOT NULL DEFAULT 0");
        if(oldVersion<4)addPauseColumns(db);
        if(oldVersion<5) {
            db.execSQL("ALTER TABLE tracks ADD COLUMN interrupted_at INTEGER");
            db.execSQL("UPDATE tracks SET interrupted_at=? WHERE status='interrupted'", new Object[]{System.currentTimeMillis()});
        }
    }
    private void addPauseColumns(SQLiteDatabase db) {
        db.execSQL("ALTER TABLE tracks ADD COLUMN paused_at INTEGER");
        db.execSQL("ALTER TABLE tracks ADD COLUMN paused_ms INTEGER NOT NULL DEFAULT 0");
        db.execSQL("ALTER TABLE tracks ADD COLUMN segment_next INTEGER NOT NULL DEFAULT 0");
        db.execSQL("ALTER TABLE tracks ADD COLUMN resumed_at INTEGER");
        db.execSQL("ALTER TABLE points ADD COLUMN segment_start INTEGER NOT NULL DEFAULT 0");
    }
    synchronized JSObject pause(String id) throws Exception {
        getWritableDatabase().execSQL("UPDATE tracks SET paused_at=? WHERE id=? AND status='recording' AND paused_at IS NULL",new Object[]{System.currentTimeMillis(),id});
        return detail(id,false);
    }
    synchronized JSObject resume(String id) throws Exception {
        SQLiteDatabase db=getWritableDatabase();
        if(active()!=null && !id.equals(active().getString("id"))) throw new IllegalStateException("다른 이동 기록이 진행 중입니다.");
        JSObject record=detail(id,false); String status=record.getString("status");
        if(!"interrupted".equals(status) && !("recording".equals(status) && !record.isNull("paused_at"))) throw new IllegalStateException("재개할 수 없는 기록입니다.");
        long now=System.currentTimeMillis();
        long pausedAt=record.isNull("paused_at") ? record.optLong("ended_at",now) : record.getLong("paused_at");
        db.execSQL("UPDATE tracks SET status='recording', ended_at=NULL, interrupted_at=NULL, error=NULL, paused_ms=paused_ms+?, paused_at=NULL, segment_next=1,resumed_at=? WHERE id=?",new Object[]{Math.max(0,now-pausedAt),now,id});
        return detail(id,false);
    }
    synchronized void deleteInterrupted(String id) throws Exception {
        SQLiteDatabase db=getWritableDatabase();db.beginTransaction();
        try { if(!"interrupted".equals(detail(id,false).getString("status"))) throw new IllegalStateException("중단된 기록만 삭제할 수 있습니다.");
            db.delete("points","track_id=?",new String[]{id});db.delete("tracks","id=?",new String[]{id});db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    /** Delete the complete device copy only after verifying a fresh full server detail. */
    synchronized int archiveShared(JSObject remote, long cutoff) throws Exception {
        String id = remote.getString("id", "");
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            JSObject local = detail(id, true);
            String status = local.getString("status", "");
            if (!GpsArchivePolicy.eligible(status,false,local.optLong("ended_at",0),cutoff)
                || remote.optBoolean("deleted", false)
                || !id.equals(remote.getString("id")) || !status.equals(remote.getString("status"))) return -1;
            for (String field : new String[]{"started_at", "ended_at", "point_count"})
                if (local.getLong(field) != remote.getLong(field)) return -1;
            for (String field : new String[]{"owner", "team_id"})
                if (!java.util.Objects.equals(local.optString(field, ""), remote.optString(field, ""))) return -1;
            org.json.JSONArray localPoints = local.getJSONArray("points"), serverPoints = remote.getJSONArray("points");
            // A server copy must retain the pause duration used to display elapsed time.
            if (!GpsArchivePolicy.samePause(local.optLong("paused_ms", 0), serverPoints.length() == 0
                ? -1 : serverPoints.getJSONObject(0).optLong("paused_ms", -1))) return -1;
            boolean previouslyVerified = local.optInt("local_archived",0)==1 && localPoints.length()==0;
            if (serverPoints.length()!=local.getInt("point_count") || serverPoints.length()==0
                || (!previouslyVerified && localPoints.length()!=serverPoints.length())) return -1;
            for (int i = 0; i < localPoints.length(); i++) {
                org.json.JSONObject a = localPoints.getJSONObject(i), b = serverPoints.getJSONObject(i);
                if (a.optBoolean("segment_start",false) != b.optBoolean("segment_start",false)) return -1;
                if (!GpsArchivePolicy.samePoint(a.getDouble("lat"),a.getDouble("lng"),a.getDouble("accuracy"),a.getLong("recorded_at"),
                    b.getDouble("lat"),b.getDouble("lng"),b.getDouble("accuracy"),b.getLong("recorded_at"))) return -1;
            }
            int removed = db.delete("points", "track_id=?", new String[]{id});
            db.delete("tracks", "id=?", new String[]{id});
            db.setTransactionSuccessful();
            return removed;
        } finally { db.endTransaction(); }
    }
    synchronized JSObject create(JSObject options) throws Exception {
        if (active() != null) throw new IllegalStateException("이미 이동 기록이 진행 중입니다.");
        String id = UUID.randomUUID().toString();
        ContentValues values = new ContentValues();
        for (String key : new String[]{"owner", "team_id", "team_name", "team_color", "color"}) values.put(key, options.getString(key));
        values.put("id", id); values.put("interval_seconds", options.getInt("interval_seconds"));
        values.put("started_at", System.currentTimeMillis()); values.put("status", "recording");
        getWritableDatabase().insertOrThrow("tracks", null, values); return detail(id, false);
    }
    synchronized JSObject updateInterval(String id, int interval) throws Exception {
        if (!(interval==5 || interval==10 || interval==30 || interval==60)) throw new IllegalArgumentException("기록 간격을 확인해주세요.");
        getWritableDatabase().execSQL("UPDATE tracks SET interval_seconds=? WHERE id=? AND status='recording'", new Object[]{interval,id});
        return detail(id,false);
    }
    synchronized void finish(String id, String status, String error) {
        getWritableDatabase().execSQL("UPDATE tracks SET paused_ms=paused_ms+MAX(0,?-paused_at),paused_at=NULL WHERE id=? AND paused_at IS NOT NULL AND status='recording'",new Object[]{System.currentTimeMillis(),id});
        if ("discarded".equals(status)) {
            SQLiteDatabase db = getWritableDatabase();
            db.beginTransaction();
            try {
                db.execSQL("DELETE FROM points WHERE track_id=? AND EXISTS (SELECT 1 FROM tracks WHERE id=? AND status='recording')", new Object[]{id,id});
                db.execSQL("UPDATE tracks SET status='discarded',point_count=0,distance=0,ended_at=?,error=? WHERE id=? AND status='recording'", new Object[]{System.currentTimeMillis(),error,id});
                db.setTransactionSuccessful();
            } finally { db.endTransaction(); }
            return;
        }
        String emptyError=(error==null?"":error+" ")+"GPS 위치가 수신되지 않아 기록을 저장하지 않았습니다.";
        long now=System.currentTimeMillis();
        getWritableDatabase().execSQL("UPDATE tracks SET status=CASE WHEN point_count=0 THEN 'discarded' ELSE ? END,ended_at=?,interrupted_at=CASE WHEN point_count>0 AND ?='interrupted' THEN ? ELSE NULL END,error=CASE WHEN point_count=0 THEN ? ELSE ? END WHERE id=? AND status='recording'",new Object[]{status,now,status,now,emptyError,error,id});
    }
    synchronized void recover() {
        if (GpsTrackService.running()) return;
        getWritableDatabase().execSQL("UPDATE tracks SET status=CASE WHEN point_count=0 THEN 'discarded' ELSE 'interrupted' END,ended_at=COALESCE((SELECT MAX(recorded_at) FROM points WHERE track_id=tracks.id),started_at),interrupted_at=CASE WHEN point_count>0 THEN ? ELSE NULL END,error=CASE WHEN point_count=0 THEN 'GPS 위치가 수신되지 않아 기록을 저장하지 않았습니다.' ELSE '기록 서비스가 중단되었습니다. 저장된 경로는 유지됩니다.' END WHERE status='recording'",new Object[]{System.currentTimeMillis()});
    }
    synchronized void cleanupInterrupted() {
        long elapsed=android.os.SystemClock.elapsedRealtime();
        if(lastInterruptedCleanup!=0 && elapsed-lastInterruptedCleanup<3600000L)return;
        long cutoff=System.currentTimeMillis()-7L*86400000L;
        SQLiteDatabase db=getWritableDatabase();db.beginTransaction();
        try {
            db.execSQL("DELETE FROM points WHERE track_id IN (SELECT id FROM tracks WHERE status='interrupted' AND interrupted_at>0 AND interrupted_at<=?)",new Object[]{cutoff});
            db.execSQL("DELETE FROM tracks WHERE status='interrupted' AND interrupted_at>0 AND interrupted_at<=?",new Object[]{cutoff});
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        lastInterruptedCleanup=elapsed;
    }
    synchronized JSObject active() throws Exception {
        try (Cursor cursor = getReadableDatabase().rawQuery("SELECT id FROM tracks WHERE status='recording' LIMIT 1", null)) {
            return cursor.moveToFirst() ? detail(cursor.getString(0), false) : null;
        }
    }
    synchronized JSObject list(int offset, String owner, String team, Long from, Long to) throws Exception {
        java.util.ArrayList<String> clauses=new java.util.ArrayList<>(),args=new java.util.ArrayList<>();
        clauses.add("point_count>0 AND status!='discarded'");
        if(!owner.isEmpty()){clauses.add("instr(lower(owner),lower(?))>0");args.add(owner);}
        if("__unassigned__".equals(team))clauses.add("(team_id IS NULL OR team_id='')");
        else if(!team.isEmpty()){clauses.add("team_id=?");args.add(team);}
        if(from!=null){clauses.add("started_at>=?");args.add(String.valueOf(from));}
        if(to!=null){clauses.add("started_at<?");args.add(String.valueOf(to));}
        String where=clauses.isEmpty()?"":" WHERE "+android.text.TextUtils.join(" AND ",clauses);
        long total;
        try(Cursor cursor=getReadableDatabase().rawQuery("SELECT COUNT(*) FROM tracks"+where,args.toArray(new String[0]))){cursor.moveToFirst();total=cursor.getLong(0);}
        args.add(String.valueOf(offset));JSArray rows = new JSArray();
        try (Cursor cursor = getReadableDatabase().rawQuery("SELECT * FROM tracks"+where+" ORDER BY started_at DESC,id DESC LIMIT 30 OFFSET ?", args.toArray(new String[0]))) {
            while (cursor.moveToNext()) rows.put(row(cursor));
        }
        JSArray teams=new JSArray();java.util.HashSet<String> ids=new java.util.HashSet<>();
        try(Cursor cursor=getReadableDatabase().rawQuery("SELECT team_id,team_name,team_color FROM tracks WHERE point_count>0 AND status!='discarded' ORDER BY started_at DESC,id DESC",null)){
            while(cursor.moveToNext()){
                String id=cursor.isNull(0)||cursor.getString(0).isEmpty()?"__unassigned__":cursor.getString(0);
                if(ids.add(id))teams.put(new JSObject().put("id",id).put("name",cursor.isNull(1)?"미지정":cursor.getString(1)).put("color",cursor.isNull(2)?"#7e90a2":cursor.getString(2)));
            }
        }
        return new JSObject().put("items",rows).put("total",total).put("teams",teams);
    }
    private JSObject row(Cursor cursor) throws Exception {
        JSObject result = new JSObject();
        for (int i = 0; i < cursor.getColumnCount(); i++) {
            if (cursor.isNull(i)) result.put(cursor.getColumnName(i), org.json.JSONObject.NULL);
            else if (cursor.getType(i) == Cursor.FIELD_TYPE_INTEGER) result.put(cursor.getColumnName(i), cursor.getLong(i));
            else if (cursor.getType(i) == Cursor.FIELD_TYPE_FLOAT) result.put(cursor.getColumnName(i), cursor.getDouble(i));
            else result.put(cursor.getColumnName(i), cursor.getString(i));
        }
        return result;
    }
    synchronized JSObject detail(String id, boolean points) throws Exception {
        JSObject result;
        try (Cursor cursor = getReadableDatabase().rawQuery("SELECT * FROM tracks WHERE id=?", new String[]{id})) {
            if (!cursor.moveToFirst()) throw new IllegalArgumentException("기록을 찾을 수 없습니다.");
            result = row(cursor);
        }
        if (points) {
            JSArray coordinates = new JSArray();
            try (Cursor cursor = getReadableDatabase().rawQuery("SELECT lat,lng,recorded_at,accuracy,segment_start FROM points WHERE track_id=? ORDER BY seq", new String[]{id})) {
                while (cursor.moveToNext()) coordinates.put(new JSObject().put("lat",cursor.getDouble(0)).put("lng",cursor.getDouble(1)).put("recorded_at",cursor.getLong(2)).put("accuracy",cursor.getDouble(3)).put("segment_start",cursor.getInt(4)==1));
            }
            result.put("points", coordinates);
        }
        return result;
    }
    synchronized String append(String id, Location location) throws Exception {
        if (!location.hasAccuracy() || location.getAccuracy() > GpsTrackConfig.MAX_ACCURACY_METERS || location.getAccuracy() < 0) return "accuracy";
        if (!Double.isFinite(location.getLatitude()) || !Double.isFinite(location.getLongitude()) || Math.abs(location.getLatitude()) > 90 || Math.abs(location.getLongitude()) > 180) return "coordinates";
        if (Math.abs(System.currentTimeMillis() - location.getTime()) > GpsTrackConfig.MAX_LOCATION_AGE_MS) return "stale";
        JSObject track = detail(id, false);
        if (!"recording".equals(track.getString("status")) || !track.isNull("paused_at")) return "inactive";
        if (track.optInt("segment_next",0)==1 && location.getTime()<track.optLong("resumed_at",0)) return "stale";
        int count = track.getInt("point_count"); double distance = 0;
        try (Cursor last = getReadableDatabase().rawQuery("SELECT lat,lng,recorded_at,accuracy FROM points WHERE track_id=? ORDER BY seq DESC LIMIT 1", new String[]{id})) {
            if (last.moveToFirst()) {
                long delta = location.getTime() - last.getLong(2);
                if (delta<=0) return "stale";
                if (track.optInt("segment_next",0)==0) {
                if (delta < track.getInt("interval_seconds") * 1000L) return "interval";
                float[] measured = new float[1]; Location.distanceBetween(last.getDouble(0), last.getDouble(1), location.getLatitude(), location.getLongitude(), measured);
                if (measured[0] / (delta / 1000.0) > GpsTrackConfig.MAX_SPEED_METERS_PER_SECOND) return "speed";
                if (measured[0] < GpsTrackConfig.MIN_DISTANCE_METERS) return "stationary";
                distance = measured[0];
                }
            }
        }
        SQLiteDatabase db = getWritableDatabase(); db.beginTransaction();
        try {
            ContentValues point = new ContentValues(); point.put("track_id",id); point.put("seq",count);
            point.put("lat",location.getLatitude()); point.put("lng",location.getLongitude());
            point.put("recorded_at",location.getTime()); point.put("accuracy",location.getAccuracy());
            point.put("segment_start",track.optInt("segment_next",0));
            db.insertOrThrow("points",null,point);
            db.execSQL("UPDATE tracks SET distance=distance+?, point_count=point_count+1,segment_next=0 WHERE id=?", new Object[]{distance,id});
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        return "saved";
    }
}

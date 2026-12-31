import { lifeStore } from './living.mjs';
import { journey } from './journey.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { profile, starter, CAP, center } from '../shared/city.js';
import { check, number, validate } from './rules.mjs';
// One writer process. Revisions are immutable snapshots; undo updates only the active pointer.
export function store(path, stage = 0, strict = false, starterCredits = 1) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS resident(room TEXT,id INTEGER,subject TEXT NOT NULL,look TEXT NOT NULL,version INTEGER DEFAULT 0,cursor INTEGER DEFAULT 0,banned INTEGER DEFAULT 0,PRIMARY KEY(room,id), UNIQUE(room,subject));
 CREATE TABLE IF NOT EXISTS design(room TEXT,id INTEGER,step INTEGER,body TEXT NOT NULL,PRIMARY KEY(room,id,step));
 CREATE TABLE IF NOT EXISTS reactions(room TEXT,viewer INTEGER,target INTEGER,kind TEXT,PRIMARY KEY(room,viewer,target,kind));
 CREATE INDEX IF NOT EXISTS audience ON reactions(room,target,kind);
 CREATE TABLE IF NOT EXISTS flags(room TEXT,author INTEGER,target INTEGER,reason INTEGER,created INTEGER);
 CREATE TABLE IF NOT EXISTS policy(room TEXT PRIMARY KEY,locked INTEGER DEFAULT 0);`);
  const queries = new Map();
  function q(sql) {
    if (!queries.has(sql)) queries.set(sql, db.prepare(sql));
    return queries.get(sql);
  }
  function tx(cb) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const r = cb();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  const jobs = new Map();
  const epoch = (r) => jobs.get(r) || 1,
    bump = (r) => jobs.set(r, epoch(r) + 1);
  const row = (r, id) => q('SELECT * FROM resident WHERE room=? AND id=?').get(r, id);
  function read(r, id, step) {
    const a = q('SELECT body FROM design WHERE room=? AND id=? AND step=?').get(r, id, step);
    check(a, 'این مرحله در تاریخچه نیست.');
    return JSON.parse(a.body);
  }
  function put(r, id, step, body) {
    q('INSERT INTO design VALUES(?,?,?,?)').run(r, id, step, JSON.stringify(validate(body)));
  }
  function join(room, subject) {
    let u = q('SELECT * FROM resident WHERE room=? AND subject=?').get(room, subject);
    if (!u) {
      const id = q('SELECT COALESCE(MAX(id),0)+1 AS next FROM resident WHERE room=?').get(room).next;
      check(id <= CAP, 'ظرفیت این شهر آزمایشی پر شده است.', 409);
      tx(() => {
        q('INSERT INTO resident(room,id,subject,look) VALUES(?,?,?,?)').run(
          room,
          id,
          subject,
          JSON.stringify(profile(id)),
        );
        put(room, id, 0, starter(id));
      });
      bump(room);
      u = row(room, id);
    }
    check(!u.banned, 'دسترسی به این شهر متوقف شده است.', 403);
    return u;
  }
  function mine(r, id) {
    const a = row(r, id);
    const { low, high } = q('SELECT MIN(step) low, MAX(step) high FROM design WHERE room=? AND id=?').get(
      r,
      id,
    );
    return {
      id,
      version: a.version,
      profile: { ...JSON.parse(a.look), ...life?.motors?.active(r, id) },
      bp: read(r, id, a.cursor),
      undo: low < a.cursor,
      redo: high > a.cursor,
    };
  }
  function publish(r, id, version, what, body) {
    const u = row(r, id);
    check(u.version === version, 'زمین تغییر کرده. دوباره پیش‌نمایش بگیر.', 409);
    const next = u.cursor + (what === 'undo' ? -1 : 1);
    tx(() => {
      if (what === 'commit') {
        q('DELETE FROM design WHERE room=? AND id=? AND (step>? OR step<?)').run(r, id, u.cursor, next - 20);
        put(r, id, next, body);
      } else read(r, id, next);
      const result = q(
        'UPDATE resident SET cursor=?,version=version+1 WHERE room=? AND id=? AND version=?',
      ).run(next, r, id, version);
      check(result.changes === 1, 'نسخهٔ زمین عوض شد.', 409);
    });
    bump(r);
    return mine(r, id);
  }
  const lock = (r) => !!q('SELECT locked FROM policy WHERE room=?').get(r)?.locked;
  function relation(r, viewer, kind) {
    return q('SELECT target FROM reactions WHERE room=? AND viewer=? AND kind=?')
      .all(r, viewer, kind)
      .map((x) => x.target);
  }
  function blocks(r, viewer) {
    return new Set([
      ...relation(r, viewer, 'block'),
      ...q("SELECT viewer FROM reactions WHERE room=? AND target=? AND kind='block'")
        .all(r, viewer)
        .map((x) => x.viewer),
    ]);
  }
  function atlas(r, viewer) {
    const wheels = life?.motors?.all(r);
    const all = q(
      `SELECT id, look, version, (SELECT EXISTS(SELECT 1 FROM design d,json_each(d.body,'$.items') it WHERE d.room=p.room AND d.id=p.id AND d.step=p.cursor AND json_extract(it.value,'$.kind') IN ('star','gate','target'))) AS playable, (SELECT count(*) FROM reactions a WHERE a.room=p.room AND a.target=p.id AND a.kind='like') AS likes FROM resident p WHERE room=? AND banned=0 ORDER BY id`,
    ).all(r);
    return {
      lots: all.map((p) => ({
        id: p.id,
        profile: { ...JSON.parse(p.look), ...wheels?.get(p.id) },
        version: p.version,
        playable: !!p.playable,
        likes: p.likes,
      })),
      liked: relation(r, viewer, 'like'),
      muted: relation(r, viewer, 'block'),
      locked: lock(r),
    };
  }
  function react(r, id, target, kind, on, reason) {
    number(target, 1, CAP);
    check(target !== id && row(r, target), 'بازیکن پیدا نشد.');
    check(['like', 'block', 'flag'].includes(kind) && typeof on === 'boolean');
    if (kind === 'flag') {
      number(reason, 0, 2);
      q('INSERT INTO flags VALUES(?,?,?,?,?)').run(r, id, target, reason, Date.now());
      kind = 'block';
      on = true;
    }
    if (on) q('INSERT OR IGNORE INTO reactions VALUES(?,?,?,?)').run(r, id, target, kind);
    else
      q('DELETE FROM reactions WHERE room=? AND viewer=? AND target=? AND kind=?').run(r, id, target, kind);
    bump(r);
  }
  function dress(r, id, look) {
    tx(() => {
      if (life?.motors) life.motors.set(r, id, look.car, look.paint);
      const old = JSON.parse(row(r, id).look);
      const car = ['sedan', 'sport', 'suv'].includes(look.car) ? look.car : old.car;
      q('UPDATE resident SET look=? WHERE room=? AND id=?').run(JSON.stringify({ ...look, car }), r, id);
    });
    bump(r);
  }
  function admin(r, { action, id, on }) {
    if (action === 'reports')
      return q(
        'SELECT author,target,reason,created FROM flags WHERE room=? ORDER BY created DESC LIMIT 100',
      ).all(r);
    if (action === 'lock') {
      check(typeof on === 'boolean');
      q('INSERT OR REPLACE INTO policy VALUES(?,?)').run(r, +on);
    } else {
      number(id, 1, CAP);
      const u = row(r, id);
      check(u);
      if (action === 'ban') {
        check(typeof on === 'boolean');
        q('UPDATE resident SET banned=? WHERE room=? AND id=?').run(+on, r, id);
      } else if (action === 'rollback') publish(r, id, u.version, 'undo');
      else if (action === 'reset') publish(r, id, u.version, 'commit', starter(id));
      else check(false);
    }
    bump(r);
    return { ok: true };
  }
  const life = stage
    ? lifeStore({ db, q, tx, bump, mine, row, blocks, lock }, stage, Date.now, strict, starterCredits)
    : null;
  return {
    journey: journey(db),
    life,
    row,
    mine,
    join,
    publish,
    blocks,
    react,
    dress,
    admin,
    atlas,
    epoch,
    lock,
    close: () => db.close(),
  };
}

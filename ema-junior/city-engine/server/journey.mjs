import { trails, seals, festivalAt, inRange, blankLog } from '../shared/trails.js';
import { check, number, shape } from './rules.mjs';
// Personal exploration only; this tracker is not a competitive or monetary ledger.
export function journey(db) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS junior_journey(room TEXT NOT NULL,id INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(room,id))`,
  );
  const get = db.prepare('SELECT body FROM junior_journey WHERE room=? AND id=?'),
    put = db.prepare(
      'INSERT INTO junior_journey(room,id,body) VALUES(?,?,?) ON CONFLICT(room,id) DO UPDATE SET body=excluded.body',
    );
  function read(s) {
    const row = get.get(s.room, s.id);
    return row ? JSON.parse(row.body) : blankLog();
  }
  const save = (s, data) => put.run(s.room, s.id, JSON.stringify(data));
  function act(s, b, now = Date.now()) {
    shape(b, ['action', 'id', 'step', 'pos']);
    const book = read(s);
    const index = (n) => number(b.id, 0, n - 1);
    if (b.action === 'start') {
      const tr = trails[index(trails.length)];
      check(inRange(s.pos, tr.pts[0], 4.5), 'به نشان شروع نزدیک‌تر شو.');
      s.race = { id: tr.id, next: 1, start: now, last: now, until: now + tr.seconds * 1000 };
      return { run: { ...s.race } };
    }
    if (b.action === 'stop') {
      if (!s.race || b.step === undefined || (s.race.id === b.id && s.race.start === b.step)) s.race = null;
      return { ok: true };
    }
    if (b.action === 'gate') {
      const r = s.race;
      check(r && r.id === b.id, 'مسیر را از ابتدا شروع کن.', 409);
      if (b.step < r.next && Number.isInteger(b.step)) return { run: { ...r } };
      check(now <= r.until && b.step === r.next, 'زمان یا ترتیب مسیر تغییر کرده است.', 409);
      const tr = trails[r.id],
        point = tr.pts[r.next];
      check(inRange(point, s.pos, 3.75), 'به حلقه نزدیک‌تر شو.');
      check(!tr.mode || s.pos.car === (tr.mode === 'car'), 'وسیلهٔ مناسب را انتخاب کن.');
      check(now - r.last >= 140, 'کمی صبر کن.', 429);
      r.last = now;
      r.next++;
      if (r.next < tr.pts.length) return { run: { ...r } };
      const elapsed = now - r.start,
        first = !book.scores[r.id],
        reward = first ? tr.reward : 10;
      book.scores[r.id] = Math.min(book.scores[r.id] ?? Infinity, elapsed);
      book.points += reward;
      save(s, book);
      s.race = null;
      return { book, reward, elapsed };
    }
    if (b.action === 'seal') {
      const id = index(seals.length),
        event = festivalAt(now);
      check(inRange(seals[id], s.pos, 4.8), 'به ستون نور نزدیک شو.');
      let reward = 0;
      if (!book.seals.includes(id)) {
        book.seals.push(id);
        reward += 25;
      }
      if (event.site === id && book.event !== event.epoch) {
        reward += 40;
        book.event = event.epoch;
        book.stars++;
      }
      book.points += reward;
      if (reward) save(s, book);
      return { book, reward };
    }
    check(false);
  }
  return { read, act };
}

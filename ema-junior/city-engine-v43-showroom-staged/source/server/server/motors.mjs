import { check, shape } from './rules.mjs';
import { freeCars, model, finishes } from '../shared/fleet.js';
import { colors } from '../shared/city.js';
// The old resident.look always contains a legacy vehicle so a code rollback is safe.
export function motorStore({ db, q, tx, context, once, bump, lock, row }) {
  tx(() =>
    db.exec(`
 CREATE TABLE IF NOT EXISTS motor_title(
   room TEXT NOT NULL,uid INTEGER NOT NULL,car TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),
   ref TEXT NOT NULL UNIQUE,at INTEGER NOT NULL,PRIMARY KEY(room,uid,car));
 CREATE TABLE IF NOT EXISTS motor_active(
   room TEXT NOT NULL,uid INTEGER NOT NULL,car TEXT NOT NULL,paint TEXT NOT NULL, PRIMARY KEY(room,uid));
 CREATE TRIGGER IF NOT EXISTS motor_title_keep BEFORE DELETE ON motor_title BEGIN SELECT RAISE(ABORT,'immutable'); END;
 CREATE TRIGGER IF NOT EXISTS motor_title_hold BEFORE UPDATE ON motor_title BEGIN SELECT RAISE(ABORT,'immutable'); END;
 `),
  );
  const active = (r, id) => q('SELECT car,paint FROM motor_active WHERE room=? AND uid=?').get(r, id);
  const all = (r) =>
    new Map(
      q('SELECT uid,car,paint FROM motor_active WHERE room=?')
        .all(r)
        .map(({ uid, ...v }) => [uid, v]),
    );
  function canUse(r, id, car) {
    return (
      freeCars.includes(car) ||
      !!q('SELECT 1 FROM motor_title WHERE room=? AND uid=? AND car=?').get(r, id, car)
    );
  }
  function set(r, id, car, paint) {
    check(
      model(car) &&
        typeof paint === 'string' &&
        Object.hasOwn(colors, paint) &&
        Object.hasOwn(finishes, paint),
      'مدل یا رنگ معتبر نیست.',
    );
    check(canUse(r, id, car), 'این ماشین در گاراژ تو نیست.', 403);
    q(
      'INSERT INTO motor_active VALUES(?,?,?,?) ON CONFLICT(room,uid) DO UPDATE SET car=excluded.car,paint=excluded.paint',
    ).run(r, id, car, paint);
  }
  function read(r, id) {
    const titles = q('SELECT car,cost,at,ref FROM motor_title WHERE room=? AND uid=? ORDER BY at').all(r, id);
    const { car, paint } = active(r, id) || JSON.parse(row(r, id).look);
    return {
      titles,
      owned: [...freeCars, ...titles.map((t) => t.car)],
      car,
      paint,
      pocket: q('SELECT pocket FROM life_user WHERE r=? AND uid=?').get(r, id).pocket,
    };
  }
  function act(s, b) {
    const { room: r, id } = s;
    if (b.action === 'state') {
      shape(b, ['action']);
      return read(r, id);
    }
    shape(b, ['action', 'key', 'car', 'paint', 'price']);
    const receipt = tx(() => {
      const c = context(s);
      return once(c, 'garage:' + id, b, () => {
        const m = model(b.car);
        check(m && ['buy', 'select'].includes(b.action), 'مدل یا درخواست نامعتبر است.');
        if (b.action === 'buy') {
          check(s.build && !lock(r), 'خرید در این حساب یا شهر فعال نیست.', 403);
          check(m.price > 0 && b.price === m.price, 'قیمت را دوباره بررسی کن.', 409);
          check(!canUse(r, id, m.id), 'این خودرو قبلاً در گاراژت ثبت شده است.', 409);
          c.post('motor:' + m.id, -m.price);
          q('INSERT INTO motor_title VALUES(?,?,?,?,?,?)').run(r, id, m.id, m.price, c.ref, c.now);
        } else check(b.price === undefined, 'برای انتخاب خودرو مبلغ نفرست.');
        set(r, id, m.id, b.paint);
      });
    });
    if (!receipt.duplicate) bump(r);
    return { ...read(r, id), ...receipt };
  }
  return { active, all, read, set, act };
}

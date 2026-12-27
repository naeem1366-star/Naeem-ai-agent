import { randomBytes, createHash } from 'node:crypto';
import { check, shape } from './rules.mjs';
import { dayOf } from '../shared/life.js';
import { ideas } from './curriculum.mjs';
import { normalizedPhoto } from './evidence.mjs';
const token = () => randomBytes(32).toString('base64url');
const hash = (x) => createHash('sha256').update(x).digest('hex');
export function deskRouter({ env, school, onlyApp, gate, safeKey, code, cleanSession }) {
  const sessions = new Map(),
    passes = new Map(),
    busy = new Set(),
    rates = new Map();
  const configured = !!(env.IMA_TOPIC_URL && env.IMA_TOPIC_KEY && env.IMA_TOPIC_MODEL);
  function clean() {
    for (const m of [sessions, passes, rates])
      for (const [k, x] of m) if (x.expires <= Date.now()) m.delete(k);
    school.clean();
  }
  clean();
  async function generate(r, permitted) {
    const d = dayOf(Date.now()) + 1;
    if (school.load(r, d, true).length) return { ready: true };
    check(configured && !busy.has(r), 'سرویس پیشنهاد آماده نیست.');
    gate(rates, 'model:' + r, 3, 3600000);
    busy.add(r);
    try {
      let rows;
      try {
        rows = await ideas(d, env);
      } catch {
        check(false, 'پیشنهاد معتبری دریافت نشد؛ موضوع‌های داخلی برقرارند.', 502);
      }
      check(permitted(), 'نشست منقضی شده است.', 401);
      return school.proposals(r, d, rows);
    } finally {
      busy.delete(r);
    }
  }
  async function manage(path, b, auth) {
    check(onlyApp, 'فقط از اپ میزبان.', 403);
    if (path === '/suggest') {
      check(safeKey(auth, env.IMA_TOPIC_JOB_KEY), 'مجوز زمان‌بندی لازم است.', 403);
      shape(b, ['room']);
      check(code(b.room));
      gate(rates, 'suggest', 5);
      return generate('app_' + b.room, () => true);
    }
    if (path === '/settle') {
      check(safeKey(auth, env.IMA_SETTLEMENT_KEY), 'مجوز ثبت خرید لازم است.', 403);
      shape(b, ['member', 'room', 'receipt', 'sku']);
      check(
        code(b.member) &&
          code(b.room) &&
          code(b.receipt) &&
          b.receipt.length >= 16 &&
          ['small', 'medium', 'large'].includes(b.sku),
      );
      gate(rates, 'settle', 90);
      return school.purchase('app_' + b.room, hash(b.room + '|' + b.member), hash(b.receipt), b.sku);
    }
    if (path === '/desk-launch') {
      check(safeKey(auth, env.IMA_REVIEW_KEY), 'فقط سرور مدیریت.', 403);
      shape(b, ['room', 'owner']);
      check(code(b.room) && code(b.owner) && b.owner === env.IMA_OWNER_ID, 'حساب مدیر نیست.', 403);
      gate(rates, 'launch', 40);
      const ticket = token();
      passes.set(ticket, { room: 'app_' + b.room, actor: hash(b.owner), expires: Date.now() + 60000 });
      return { ticket, expiresIn: 60 };
    }
    if (b.action === 'open') {
      shape(b, ['action', 'ticket']);
      check(code(b.ticket));
      const who = passes.get(b.ticket);
      passes.delete(b.ticket);
      check(who?.expires > Date.now(), 'پیوند مدیریت معتبر نیست.', 401);
      const key = token();
      sessions.set(key, { ...who, expires: Date.now() + 900000 });
      return { token: key, ai: configured };
    }
    const who = sessions.get(auth);
    check(who?.expires > Date.now(), 'از حساب مدیر دوباره وارد شوید.', 401);
    if (b.action === 'logout') {
      sessions.delete(auth);
      return { ok: true };
    }
    gate(rates, 'owner', 120);
    if (b.action === 'generate') {
      shape(b, ['action']);
      return generate(who.room, () => sessions.get(auth) === who && who.expires > Date.now());
    }
    return school.desk(who, b);
  }
  async function child(s, b) {
    gate(rates, 'school:' + s.room + '#' + s.id, 60);
    if (b.action === 'state') return school.child(s, b);
    check(onlyApp && s.canResearch, 'فقط در ورود مجاز کودک.', 403);
    let photo;
    if (b.data?.photo !== undefined) {
      check(b.action === 'send' && s.canPhoto, 'عکس مجاز نیست.', 403);
      gate(rates, 'picture:' + s.room + '#' + s.id, 6);
      photo = await normalizedPhoto(b.data.photo);
      cleanSession(s);
    }
    return school.child(s, b, photo);
  }
  return { clean, manage, child };
}

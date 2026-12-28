import { randomUUID } from 'node:crypto';
import { EDGE, LIMIT, catalog, colors, size, make, challenges, fa, specs } from '../shared/city.js';
export class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function check(ok, msg = 'درخواست معتبر نیست.', status) {
  if (!ok) throw new Problem(msg, status);
}
export const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export function shape(o, allowed) {
  check(
    o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every((k) => allowed.includes(k)),
    'این گزینه در شهر مجاز نیست.',
  );
  return o;
}
export function number(v, a, b) {
  check(Number.isFinite(v) && v >= a && v <= b && Number.isInteger(v), 'عدد خارج از محدوده است.');
  return v;
}
// Studio 4.4 appearance is a profile extension, never a wallet item.
const studioSlots = { hair: 20, tee: 20, sweat: 15, coat: 15, leg: 20, feet: 20, hat: 15, lens: 20, extra: 20 };
function studioItem(value, slot) {
  if (value === null) return ['hat','lens','extra'].includes(slot);
  if (typeof value !== 'string' || !value.startsWith(slot)) return false;
  const i = Number(value.slice(slot.length));
  return Number.isInteger(i) && i >= 0 && i < studioSlots[slot];
}
export function validStudioCharacter(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false;
  const keys = ['v','face','body','skin','pigment','iris','freckles','top','leg','feet','hat','lens','extra','hair','dye'];
  if (Object.keys(a).length !== keys.length || keys.some(k => !Object.hasOwn(a,k)) || a.v !== 1) return false;
  const vector = (v,n,min=-100,max=100) => Array.isArray(v) && v.length===n && v.every(x=>Number.isInteger(x)&&x>=min&&x<=max);
  return vector(a.face,34) && vector(a.body,8) && vector(a.dye,6,0,11) &&
    Number.isInteger(a.skin)&&a.skin>=0&&a.skin<=6 && Number.isInteger(a.pigment)&&a.pigment>=0&&a.pigment<=7 &&
    Number.isInteger(a.iris)&&a.iris>=0&&a.iris<=4 && Number.isInteger(a.freckles)&&a.freckles>=0&&a.freckles<=2 &&
    (['tee','sweat','coat'].some(k=>studioItem(a.top,k))) && studioItem(a.leg,'leg') && studioItem(a.feet,'feet') &&
    studioItem(a.hat,'hat') && studioItem(a.lens,'lens') && studioItem(a.extra,'extra') && studioItem(a.hair,'hair');
}
export function looks(current, update) {
  shape(update, Object.keys(specs));
  for (const k of Object.keys(update)) {
    if (k === 'alias') {
      const value = String(update[k] ?? '').normalize('NFC').trim();
      check([...value].length >= 2 && [...value].length <= 18 && /^[\\p{L}\\p{M}][\\p{L}\\p{M}\\s‌-]*$/u.test(value), 'نام شخصیت باید ۲ تا ۱۸ حرف باشد.', 400);
      update[k] = value;
    } else if (k === 'character') {
      check(update[k] === null || validStudioCharacter(update[k]), 'تنظیمات شخصیت معتبر نیست.', 400);
    } else check(specs[k].includes(update[k]));
  }
  return { ...current, ...update };
}
export function anchor(p) {
  shape(p, ['x', 'z']);
  for (const k of ['x', 'z']) number(p[k] * 2, -EDGE * 2, EDGE * 2);
  return p;
}
export function fits(o, items) {
  const [w, d] = size(o);
  return (
    Math.abs(o.x) + w <= EDGE &&
    Math.abs(o.z) + d <= EDGE &&
    !items.some((q) => {
      const [a, b] = size(q);
      return Math.abs(o.x - q.x) < w + a - 0.03 && Math.abs(o.z - q.z) < b + d - 0.03;
    })
  );
}
const styles = ['gable', 'flat', 'dome'];
export function validate(bp) {
  shape(bp, ['items', 'rule']);
  shape(bp.rule, ['seconds', 'ordered']);
  number(bp.rule.seconds, 15, 600);
  check(typeof bp.rule.ordered === 'boolean');
  check(Array.isArray(bp.items) && bp.items.length <= LIMIT, 'ظرفیت زمین پر است. چند وسیله را بردار.');
  const done = [];
  let cost = 0;
  for (const o of bp.items) {
    shape(o, ['id', 'x', 'z', 'kind', 'color', 'roof', 'levels', 'scale', 'turn', 'style']);
    check(own(catalog, o.kind) && own(colors, o.color) && own(colors, o.roof) && styles.includes(o.style));
    check(typeof o.id === 'string' && /^[0-9a-z-]{1,40}$/.test(o.id) && !done.some((q) => q.id === o.id));
    anchor({ x: o.x, z: o.z });
    number(o.turn, 0, 3);
    check([0.5, 0.75, 1, 1.25].includes(o.scale));
    number(o.levels, 1, catalog[o.kind][4] ? 5 : 1);
    check(fits(o, done), 'این‌جا جا نیست یا از مرز زمین بیرون می‌رود. نقطهٔ دیگری انتخاب کن.');
    done.push(o);
    cost += catalog[o.kind][4] ? 4 + o.levels * 2 : o.kind === 'car' ? 10 : 1;
  }
  check(cost <= 128, 'این زمین بیش از حد سنگین می‌شود. اول چند طبقه یا سازه را کم کن.');
  return bp;
}
// Search is strictly bounded. Only the secondary pieces of a compound design auto-pack.
function place(o, items, exact) {
  if (fits(o, items)) return o;
  if (!exact) {
    const { x, z } = o;
    for (let r = 1; r <= 60; r++)
      for (let a = -r; a <= r; a++)
        for (let sign of [-1, 1])
          for (let swap of [false, true]) {
            o.x = x + (swap ? a : sign * r) / 2;
            o.z = z + (swap ? sign * r : a) / 2;
            if (fits(o, items)) return o;
          }
  }
  throw new Problem(
    exact
      ? 'این‌جا جا نیست. روی قسمت خالی چمن بزن یا اندازه را کوچک‌تر کن.'
      : 'جای کافی نیست. تعداد یا اندازه را کم کن.',
  );
}
const choiceKeys = ['color', 'roof', 'style', 'levels', 'scale', 'turn'];
function paint(op) {
  const opts = {};
  for (const k of choiceKeys) {
    if (op[k] === undefined) continue;
    const v = op[k];
    if (['roof', 'color'].includes(k)) check(own(colors, v));
    if (k === 'style') check(styles.includes(v));
    if (k === 'levels') number(v, 1, 5);
    if (k === 'scale') check([0.5, 0.75, 1, 1.25].includes(v));
    if (k === 'turn') number(v, 0, 3);
    opts[k] = v;
  }
  return opts;
}
export function transform(before, plan, point, selected, strict = true) {
  anchor(point);
  shape(plan, ['parts', 'action', 'rule', 'arrange']);
  const { action, parts = [], rule, arrange = 'cluster' } = plan;
  check(['add', 'edit', 'remove', 'move', 'rotate', 'rules'].includes(action));
  check(['cluster', 'ring', 'row', 'trail'].includes(arrange));
  check(Array.isArray(parts) && parts.length <= 10);
  const bp = structuredClone(before),
    changed = [];
  let shifted = false;
  if (rule) {
    shape(rule, ['ordered', 'seconds']);
    Object.assign(bp.rule, rule);
  }
  if (action === 'add') {
    check(parts.length > 0);
    let total = 0;
    for (const p of parts) {
      shape(p, ['kind', 'n', 'dx', 'dz', ...choiceKeys]);
      check(own(catalog, p.kind));
      total += number(p.n ?? 1, 1, 12);
    }
    check(
      total <= 14 && total + bp.items.length <= LIMIT,
      'در هر نوبت تا ۱۴ قطعه و در هر زمین تا ۵۲ قطعه جا می‌گیرد.',
    );
    let i = 0;
    for (const p of parts) {
      for (let j = 0; j < (p.n || 1); j++, i++) {
        const theta = (2 * Math.PI * i) / total,
          step = arrange === 'ring' ? Math.min(10, total * 1.12) : 0;
        const dx =
          number(p.dx ?? 0, -24, 24) +
          (arrange === 'row'
            ? i * 3
            : arrange === 'trail'
              ? ((i % 3) - 1) * 6
              : Math.round(Math.cos(theta) * step));
        const dz =
          number(p.dz ?? 0, -24, 24) +
          (arrange === 'trail' ? Math.floor(i / 3) * 5 - 6 : Math.round(Math.sin(theta) * step));
        const obj = make(p.kind, point.x + dx, point.z + dz, { ...paint(p), id: randomUUID() });
        place(obj, bp.items, strict && i === 0 && dx === 0 && dz === 0);
        shifted ||= obj.x !== point.x + dx || obj.z !== point.z + dz;
        changed.push(obj.id);
        bp.items.push(obj);
      }
    }
  } else if (action !== 'rules') {
    const obj = bp.items.find((q) => q.id === selected);
    check(obj, 'اول روی سازهٔ خودت بزن تا انتخاب شود.');
    changed.push(obj.id);
    if (action === 'remove') bp.items = bp.items.filter((q) => q.id !== obj.id);
    if (action === 'rotate') obj.turn = (obj.turn + 1) % 4;
    if (action === 'move') Object.assign(obj, point);
    if (action === 'edit') {
      check(parts.length === 1);
      shape(parts[0], choiceKeys);
      Object.assign(obj, paint(parts[0]));
    }
  }
  if (action === 'rules')
    check(rule && bp.items.some((o) => challenges.includes(o.kind)), 'اول یک چالش بساز.');
  validate(bp);
  check(JSON.stringify(before) !== JSON.stringify(bp), 'این ویژگی از قبل روی زمینت هست.');
  return { bp, action, changed, shifted };
}

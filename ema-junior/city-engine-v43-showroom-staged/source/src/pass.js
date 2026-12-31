import { phone } from './phone.js';
import { wayfinder } from './errands.js';
import { fa, name, center, distance } from '../shared/city.js';
import { site, byKey, stopAt, centers, sites } from '../shared/district.js';
import { tasks, replies, reports, guide, groups, icons, dayOf } from '../shared/life.js';
import { T, Form, group, bright, PI } from './core.js';
import { btn, add, $ } from './forms.js';
import { pages } from './pages.js';
import { shops } from './shops.js';
import { strings } from './strings.js';
const key = () =>
  globalThis.crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) => n.toString(16).padStart(2, '0')).join('');

function select(parent, opts, selected = 0) {
  const s = add(parent, 'select');
  for (const [i, value] of Object.entries(opts)) s.add(new Option(value, i));
  s.value = String(selected);
  if (!s.value) s.selectedIndex = 0;
  return s;
}
function tools(root) {
  const box = (el = root, cls = 'lifeBox') => add(el, 'div', cls),
    h = (text, el = root) => add(el, 'h3', '', text),
    p = (text, el = root) => add(el, 'p', '', text),
    label = (text, el = root) => add(el, 'b', '', text),
    sub = (text, el = root) => add(el, 'small', '', text),
    action = (text, fn, el = root, cls = 'cta') => btn(el, text, fn, cls),
    line = (el = root) => box(el, 'lrow'),
    row = (title, detail, el = root, icon = null) => {
      const r = line(el);
      if (icon) add(r, 'i', 'badge', icon);
      const body = box(r, 'word');
      label(title, body);
      if (detail) sub(detail, body);
      return r;
    };
  return { root, box, h, p, label, sub, action, line, row, select };
}
export function pass(w, link, { host, open, close, toast, travel, allowTravel, confetti }) {
  const S = w.S,
    stage = link.perm.life,
    id = link.me.id,
    tab = $('pass'),
    hud = $('shift'),
    pop = $('popup');
  const title = strings('fa').title;
  let v,
    active = false,
    pending = false,
    screen = 'hub',
    details,
    cleanup,
    turn = 0,
    slot = 0,
    request = null;
  const ping = () => link.call('life', { action: 'state' });
  const go = (page, arg) => {
    screen = page;
    details = arg;
    draw();
  };
  const show = (arg) => {
    active = true;
    screen = arg?.page || arg || 'hub';
    details = arg?.value;
    refresh();
  };
  const leave = () => {
    active = false;
    turn++;
    cleanup?.();
    cleanup = null;
  };
  const update = (data) => {
    v = data;
    $('credits').textContent = fa(v.pocket);
    if ($('walletCount')) $('walletCount').textContent = fa(v.pocket);
    tab.title = 'زندگی در شهر · ' + fa(v.pocket) + ' کردیت';
    tab.classList.toggle('newPass', !v.profile.intro);
  };
  async function refresh() {
    const n = ++turn;
    host.replaceChildren();
    add(host, 'p', 'info', 'در حال گرفتن اطلاعات شهر…');
    try {
      const data = await ping();
      if (n === turn && active) {
        update(data);
        draw();
      }
    } catch (e) {
      if (n === turn && active) {
        host.replaceChildren();
        btn(host, 'اتصال دوباره', refresh, 'primary');
        toast(e.message);
      }
    }
  }
  async function send(action, data = {}, after = null) {
    if (pending) return;
    pending = true;
    const seq = turn;
    const b = { action, data, key: key() };
    if (request && JSON.stringify([action, data]) === JSON.stringify([request.action, request.data]))
      b.key = request.key;
    request = b;
    pop.classList.add('sending');
    try {
      const result = await link.call('life', b);
      request = null;
      update(result);
      if (seq !== turn) return;
      if (active) draw();
      if (after) after(result);
    } catch (e) {
      if (e.status) request = null;
      if (active && seq === turn && e.status === 409) refresh();
      toast(e.status ? e.message : 'پاسخ نرسید؛ برای پیگیری همان گزینه را دوباره بزن.');
    } finally {
      pending = false;
      pop.classList.remove('sending');
    }
  }
  const approve = (message, fn) => go('confirm', { message, fn, screen, details });
  const nav = (where) => {
    if (where === 'motors') return open('motors');
    if (where === 'walk') {
      close();
      return;
    }
    if (where === 'visit' || where === 'build') return travel(id, where === 'build');
    if (['friends', 'journey', 'map', 'avatar'].includes(where)) return open(where);
    go(where);
  };
  function draw() {
    if (!active || !v) return;
    cleanup?.();
    cleanup = null;
    host.replaceChildren();
    pop.scrollTop = 0;
    const root = add(host, 'div', 'life'),
      t = tools(root),
      { box, h, label, sub, p, action, line, row } = t;
    $('topic').textContent = title[screen] || 'زندگی در شهر';
    const bar = box(root, 'lifeNav');
    action(
      screen === 'hub' ? 'برگشت به بازی' : 'خانهٔ من و شهر',
      () => (screen === 'hub' ? close() : go('hub')),
      bar,
      'back',
    );
    action('↻  تازه‌سازی', refresh, bar, 'back');
    action(fa(v.pocket) + ' کردیت', () => go('bank'), bar, 'credit');
    const nick = (user) => {
      const q = link.atlas.lots.find((a) => a.id === user);
      return q ? name(q) : user ? 'شهروند ' + fa(user) : 'شهرداری';
    };
    const ctx = {
      ...t,
      v,
      profile: v.profile,
      id,
      stage,
      link,
      details,
      toast,
      go,
      travel,
      send,
      nav,
      approve,
      nick,
      close,
      confetti,
      allowTravel,
      dispose: (fn) => (cleanup = fn),
      slot,
      setSlot: (k) => {
        slot = k;
        draw();
      },
    };
    if (screen === 'confirm') {
      const d = details;
      h('یک بار دیگر بررسی کن');
      p(d.message);
      const r = line();
      action(
        'تأیید می‌کنم',
        () => {
          go(d.screen, d.details);
          d.fn();
        },
        r,
      );
      action('نه، برگرد', () => go(d.screen, d.details), r, 'soft');
      return;
    }
    if (v.strict && ['daily', 'phone', 'shelf', 'motion', 'notebook'].includes(screen)) {
      $('topic').textContent = 'گوشی پژوهشگر';
      phone(ctx, screen, refresh);
      return;
    }
    if (['estate', 'deed', 'shop', 'bank', 'visitShop', 'orders'].includes(screen)) shops(screen, ctx);
    else pages(screen, ctx);
  }
  async function init() {
    tab.hidden = false;
    hud.onclick = () => open('life', 'jobs');
    try {
      const data = await ping();
      if (link.perm.academy) tab.querySelector('span').textContent = 'گوشی و شهر';
      if (active) return;
      update(data);
      const first = !v.profile.intro;
      if (!link.perm.academy && first) tab.querySelector('span').textContent = 'شروع کن';
      const k = 'ema.intro.' + id;
      let shown = false;
      try {
        shown = sessionStorage.getItem(k) === String(v.day);
        sessionStorage.setItem(k, String(v.day));
      } catch {}
      if (!shown && v.profile.notify && !S.build && !pop.open)
        toast(
          link.perm.academy
            ? 'از «گوشی و شهر» یک پژوهش انتخاب کن.'
            : first
              ? 'سلام قهرمان! دستهٔ چپ را بکش و بعد «شروع کن» را بزن.'
              : 'خوش آمدی! کارهای امروز در بخش «زندگی» منتظر توست.',
        );
    } catch {}
  }
  const pointAt = wayfinder(S, hud, link.perm.academy);
  const marker = group(S.world);
  marker.visible = false;
  const mat = new T.MeshBasicMaterial({ color: 0x2affe0, side: T.DoubleSide });
  const ring = new T.Mesh(new T.RingGeometry(1.21, 1.47, 30).rotateX(-PI / 2), mat);
  marker.add(ring);
  const beacon = new Form()
    .gem(0, 0, 0, 0.56, 0x40ffde)
    .tube(0, -0.99, 0, 0.23, 0, 0.43, 6, 0xffcb3f)
    .make(marker, 0, 2.31, 0, bright);
  // Search every resident parcel around the player, not only S.place.
  // S.place can be zero or a neighbouring parcel while standing at a building entrance.
  const nearestHouse = () => {
    let nearest = null;
    let best = Infinity;
    const kinds = ['house', 'villa', 'castle', 'tower', 'shop', 'cafe', 'school', 'library', 'hospital', 'gym'];
    for (const parcel of link.atlas.lots) {
      const bp = parcel.id === id ? link.me.bp : link.designs.get(parcel.id)?.bp;
      if (!bp?.items?.length) continue;
      const origin = center(parcel.id);
      for (const item of bp.items) {
        if (!kinds.includes(item.kind)) continue;
        const d = Math.hypot(origin.x + item.x - S.pos.x, origin.z + item.z - S.pos.z);
        const reach = Math.max(10, 10 * (Number(item.scale) || 1));
        if (d < reach && d < best) {
          best = d;
          nearest = { id: parcel.id, item, distance: d };
        }
      }
    }
    return nearest;
  };
  function options() {
    if (S.build || S.onRoute || w.game.goal() || S.pos.car || S.rideStart || S.rest) return null;
    const wip = stage >= 2 && v?.profile.work,
      here = site(S.place);
    if (wip && wip.step < 3 && distance(stopAt(wip.job, wip.step), S.pos) < 2.48) return 'checkpoint';
    if (wip?.step === 3 && here?.key === wip.job) return 'answer';
    if (here?.key === 'bank' && Math.hypot(S.pos.x - here.x * 46 - 10.4, S.pos.z - here.z * 46 - 2.26) < 3.9)
      return 'place';
    if (here && Math.hypot(S.pos.x - here.x * 46, S.pos.z - here.z * 46 - 10) < 10) return 'place';
    if (nearestHouse()) return 'room';
    return null;
  }
  function interact() {
    const op = options();
    if (!op) return false;
    if (op === 'room') {
      const house = nearestHouse();
      if (!house) return false;
      open('life', { page: 'building', value: house });
      return true;
    }
    if (op === 'place') {
      const here = site(S.place);
      if (here.key === 'motors') {
        open('motors');
        return true;
      }
      if (link.perm.academy && here.key === 'university') {
        open('life', 'shelf');
        return true;
      }
      open(
        'life',
        here.pid
          ? { page: 'deed', value: here.pid }
          : here.key === 'bank'
            ? 'bank'
            : { page: 'site', value: here.key },
      );
      return true;
    }
    if (op === 'answer') {
      open('life', 'jobs');
      return true;
    }
    send('checkpoint', { step: v.profile.work.step, x: S.pos.x, z: S.pos.z }, (res) => {
      const step = res.profile.work.step;
      if (step === 3) open('life', 'jobs');
      else toast('آفرین! حالا ' + byKey(res.profile.work.job).steps[step]);
    });
    return true;
  }
  function tick(t, goal) {
    const job = stage >= 2 && v?.profile?.work,
      show = job && !S.build && !goal && !S.onRoute && !w.game.goal();
    hud.hidden = !show;
    marker.visible = !!show && job.step < 3;
    let point;
    if (show) {
      const duty = byKey(job.job);
      point = job.step < 3 ? stopAt(job.job, job.step) : null;
      if (point) {
        marker.position.set(point.x, 0.19, point.z);
        beacon.rotation.y = t * 2;
        beacon.position.y = 3.14 + 0.24 * Math.sin(2 * t);
        beacon.scale.setScalar(0.52);
      }
      pointAt(duty, job, point, t, point ? distance(point, S.pos) : 0);
    } else pointAt(null);
    const op = options();
    if (op)
      $('interact').querySelector('span').textContent = {
        place: 'ورود',
        room: 'خانه',
        checkpoint: 'انجام',
        answer: 'پاسخ',
      }[op];
    if (!link.perm.academy && v?.profile.intro && tab.querySelector('span').textContent !== 'زندگی')
      tab.querySelector('span').textContent = 'زندگی';
    return point;
  }
  return { init, show, leave, tick, interact, balance: () => v?.pocket ?? null };
}

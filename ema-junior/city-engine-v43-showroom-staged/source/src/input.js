// Pointer ownership is per finger, never a single shared 'pressed' switch.
export function stickAxis(dx, dy, radius, gain = 1) {
  const length = Math.hypot(dx, dy),
    f = Math.min(length / radius, 1),
    dead = 0.105;
  const force = Math.min(1, Math.pow(Math.max(0, (f - dead) / (1 - dead)), 1.23) * gain);
  const x = dx / (length || 1),
    y = dy / (length || 1);
  return { x: x * force, y: -y * force, px: x * f * radius, py: y * f * radius, force };
}
export function canvasPoint(e, rect) {
  return {
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
  };
}
// Input coordinates are always CSS pixels, independent of the GL backing resolution.
import { fa } from '../shared/city.js';
const $ = (id) => document.getElementById(id);
const cap = (x, min, max) => Math.max(min, Math.min(max, x));
export const defaults = {
  gain: 100,
  look: 100,
  scale: 100,
  lift: 0,
  inset: 0,
  layout: 'left',
  render: 'auto',
  clock: 'cycle',
  weather: 'auto',
  pad: 'analog',
  sprint: 'hold',
  diagnostic: 'off',
};
const options = {
  sprint: { hold: 'نگه داشتن', toggle: 'ضربه برای تغییر' },
  diagnostic: { off: 'خاموش', on: 'روشن' },
  layout: { left: 'جوی‌استیک چپ', right: 'جوی‌استیک راست', solo: 'تک‌دست چپ', soloR: 'تک‌دست راست' },
  pad: { analog: 'آنالوگ', arrows: 'کلیدهای جهت' },
  render: { auto: 'خودکار', light: 'سبک', high: 'پر‌جزئیات' },
  clock: { cycle: 'چرخهٔ ۱۲ دقیقه‌ای', sunrise: 'طلوع', day: 'روز', sunset: 'غروب', night: 'شب' },
  weather: { auto: 'متغیر', clear: 'صاف', rain: 'باران', snow: 'برف', fog: 'مه', storm: 'طوفان' },
};
const ranges = {
  gain: ['حساسیت حرکت', 55, 180],
  look: ['حساسیت دوربین', 35, 190],
  scale: ['اندازهٔ کنترل‌ها', 85, 125],
  lift: ['ارتفاع از پایین', 0, 70],
  inset: ['فاصله از لبه', 0, 40],
};
export function axis(x, y, r, gain = 100) {
  const n = Math.hypot(x, y),
    v = cap((((n / r - 0.11) / 0.89) * gain) / 100, 0, 1);
  return n > 0 && v ? { x: (v * x) / n, y: (-v * y) / n } : { x: 0, y: 0 };
}
export function prefs() {
  let p = { ...defaults };
  try {
    let a = JSON.parse(localStorage.getItem('ima.controls.4') || 'null');
    if (!a) {
      const old = JSON.parse(localStorage.getItem('ima.control.4') || 'null');
      a = old
        ? {
            gain: old.gain,
            look: old.camera,
            scale: old.scale,
            lift: cap(old.height, 0, 70),
            inset: cap(old.inset, 0, 40),
            layout: { oneL: 'solo', oneR: 'soloR', dual: 'left', reverse: 'right' }[old.layout],
            render: { rich: 'high', eco: 'light', auto: 'auto' }[old.quality],
            clock: old.hour === 'auto' ? 'cycle' : old.hour,
            weather: old.weather,
            sprint: 'toggle',
            diagnostic: old.meter === 'yes' ? 'on' : 'off',
          }
        : {};
    }
    // One-time safety migration: 4.6 previously persisted its automatic default as high.
    if (localStorage.getItem('ima.graphics.safe-default.46') !== '1') {
      if (a?.render === 'high') a.render = 'auto';
      localStorage.setItem?.('ima.graphics.safe-default.46', '1');
    }
    for (let k in p)
      if (
        options[k]
          ? Object.hasOwn(options[k], a[k])
          : Number.isFinite(a[k]) && a[k] >= ranges[k][1] && a[k] <= ranges[k][2]
      )
        p[k] = a[k];
  } catch {}
  return p;
}
export function apply(p) {
  const root = document.body;
  root.dataset.layout = p.layout;
  root.dataset.pad = p.pad;
  root.dataset.render = p.render;
  root.dataset.diag = p.diagnostic;
  for (const k of ['scale', 'lift', 'inset'])
    root.style.setProperty('--' + k, k === 'scale' ? p[k] / 100 : p[k] + 'px');
  try {
    localStorage.setItem('ima.controls.4', JSON.stringify(p));
  } catch {}
}
export function settings(host, p, close) {
  function el(t, parent, txt) {
    const x = document.createElement(t);
    if (txt) x.textContent = txt;
    parent.append(x);
    return x;
  }
  const box = el('div', host);
  box.className = 'settings';
  function section(text) {
    el('h3', box, text);
  }
  function choice(k, name) {
    const label = el('label', box, name),
      select = el('select', label);
    select.id = 'set-' + k;
    for (let [v, title] of Object.entries(options[k])) select.add(new Option(title, v));
    select.value = p[k];
    select.onchange = () => {
      p[k] = select.value;
      apply(p);
    };
  }
  section('فرمان و حرکت');
  choice('layout', 'چیدمان');
  choice('pad', 'نوع کنترل');
  choice('sprint', 'دویدن');
  choice('diagnostic', 'آزمون لمس زنده');
  for (let [k, [title, min, max]] of Object.entries(ranges)) {
    const row = el('label', box, title),
      value = el('b', row),
      input = el('input', row);
    Object.assign(input, { type: 'range', id: 'set-' + k, min, max, step: 5, value: p[k], dir: 'ltr' });
    const paint = () => (value.textContent = fa(p[k]) + (['lift', 'inset'].includes(k) ? ' px' : '٪'));
    input.oninput = () => {
      p[k] = Number(input.value);
      paint();
      apply(p);
    };
    paint();
  }
  el(
    'p',
    box,
    'در حالت تک‌دست جوی‌استیک تا آخر مسیر، دویدن را فعال می‌کند. دکمه‌ها بالای همان دست می‌آیند و دوربین هنگام حرکت همراهت می‌چرخد. برای دیدن اطراف، بخش خالی تصویر را بکش.',
  );
  section('آسمان و گرافیک');
  choice('render', 'کیفیت');
  choice('clock', 'زمان');
  choice('weather', 'هوا');
  el('p', box, 'این تنظیمات روی همین دستگاه می‌مانند. اگر حرکت کند است حالت سبک را انتخاب کن.');
  const reset = el('button', box, 'بازگردانی پیش‌فرض');
  reset.className = 'secondary';
  reset.onclick = () => {
    Object.assign(p, defaults);
    apply(p);
    host.replaceChildren();
    settings(host, p, close);
  };
  const done = el('button', box, 'برگشت به شهر');
  done.className = 'primary';
  done.onclick = close;
}
// Keyboard and pointer owners must not release one another's actions.
const codes = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyQ: 'ccw',
  KeyE: 'cw',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Space: 'action',
};
export function controls(S, keys, game, ui, choose) {
  const world = $('world'),
    stick = $('stick'),
    knob = $('knob'),
    owner = new Map(),
    keyboard = new Map(),
    touch = new Map();
  const p = S.prefs;
  apply(p);
  let dragging = false,
    latched = false;
  function sprint(enabled) {
    latched = enabled;
    $('run').classList.toggle('latched', enabled);
    $('run').setAttribute('aria-pressed', String(enabled));
    if (enabled) keys.add('run');
    else release('run');
  }
  const blocked = () => $('popup').open || document.hidden || !$('splash').hidden;
  function clearStick() {
    S.axis = { x: 0, y: 0 };
    if (!S.pos.car && !['up', 'down', 'left', 'right'].some((k) => keys.has(k))) S.pos.speed = 0;
    knob.style.transform = '';
    stick.classList.remove('held');
  }
  function updateStick(x, y) {
    const r = stick.getBoundingClientRect(),
      dx = x - r.left - r.width / 2,
      dy = y - r.top - r.height / 2,
      rad = Math.max(1, r.width * 0.35),
      m = Math.min(1, rad / (Math.hypot(dx, dy) || 1));
    S.axis = axis(dx, dy, rad, p.gain);
    knob.style.transform = `translate3d(${dx * m}px,${dy * m}px,0)`;
    stick.classList.add('held');
  }
  function down(key) {
    keys.add(key);
    if (key === 'action') keys.add('hop');
  }
  function release(key) {
    if (key === 'run' && latched) return;
    if (![...keyboard.values()].includes(key) && ![...touch.values()].includes(key)) keys.delete(key);
  }
  function finish(id, cancel, e) {
    const o = owner.get(id);
    if (!o) return;
    owner.delete(id);
    if (o.el === world) {
      dragging = false;
      S.looking = false;
      if (!cancel && !blocked() && o.travel < 7 && Math.hypot(o.sx - e.clientX, o.sy - e.clientY) < 7) {
        if (S.build) choose(e.clientX, e.clientY);
        else game.tools();
      }
    } else if (o.el === stick) clearStick();
    else {
      o.el.classList.remove('down');
      if (o.key) {
        touch.delete(id);
        release(o.key);
      }
    }
    if (typeof id === 'number')
      try {
        if (o.el.hasPointerCapture?.(id)) o.el.releasePointerCapture(id);
      } catch {}
  }
  function reset() {
    for (let id of [...owner.keys()]) finish(id, true);
    keyboard.clear();
    touch.clear();
    sprint(false);
    keys.clear();
    clearStick();
    S.pos.speed = 0;
    S.looking = false;
    dragging = false;
  }
  function begin(el, id, e) {
    if (blocked() || owner.has(id) || [...owner.values()].some((o) => o.el === el)) return;
    const o = {
      el,
      key: el.dataset.key,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      travel: 0,
    };
    owner.set(id, o);
    if (typeof id === 'number')
      try {
        el.setPointerCapture(id);
      } catch {}
    if (el === world) {
      dragging = true;
      S.looking = true;
      world.focus({ preventScroll: true });
    } else if (el === stick) updateStick(o.x, o.y);
    else {
      el.classList.add('down');
      if (o.key === 'run' && p.sprint === 'toggle') {
        sprint(!latched);
        o.key = null;
      } else if (o.key) {
        touch.set(id, o.key);
        down(o.key);
      } else if (el.id === 'drive') {
        sprint(false);
        game.drive();
      } else if (el.id === 'tool') game.tools();
      else if (el.id === 'interact') ui.interact();
    }
  }
  function move(id, e) {
    const o = owner.get(id);
    if (!o) return;
    if (o.el === stick) return updateStick(e.clientX, e.clientY);
    if (o.el === world) {
      const dx = e.clientX - o.x,
        dy = e.clientY - o.y;
      o.travel += Math.hypot(dx, dy);
      o.x = e.clientX;
      o.y = e.clientY;
      S.yaw -= (dx * 0.007 * p.look) / 100;
      S.pitch = cap(S.pitch + (dy * 0.005 * p.look) / 100, S.build ? 0.21 : 0.049, S.build ? 1.49 : 0.93);
    }
  }
  const nodes = [world, stick, ...document.querySelectorAll('#walkActions button,.dpad button')];
  for (let el of nodes) {
    el.oncontextmenu = (e) => e.preventDefault();
    if (window.PointerEvent) {
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        begin(el, e.pointerId, e);
      });
      el.addEventListener('lostpointercapture', (e) => {
        if (owner.get(e.pointerId)?.el === el) finish(e.pointerId, true);
      });
    } else {
      for (let type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
        el.addEventListener(
          type,
          (e) => {
            e.preventDefault();
            for (let t of e.changedTouches) {
              let id = 't' + t.identifier;
              if (type === 'touchstart') begin(el, id, t);
              else if (type === 'touchmove') move(id, t);
              else finish(id, type === 'touchcancel', t);
            }
          },
          { passive: false },
        );
    }
    if (el.tagName === 'BUTTON')
      el.onclick = (e) => {
        if (e.detail === 0 && !blocked()) {
          begin(el, 'keyboard-click', e);
          finish('keyboard-click', false, e);
        }
      };
  }
  // Capture at window also handles WebViews where native pointer capture is unavailable.
  window.addEventListener('pointermove', (e) => move(e.pointerId, e), true);
  for (const k of ['pointerup', 'pointercancel'])
    window.addEventListener(k, (e) => finish(e.pointerId, k === 'pointercancel', e), true);
  window.addEventListener('keydown', (e) => {
    if (blocked() || e.target.matches?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey)
      return;
    const a = e.code,
      action = {
        Escape: ui.escape,
        Enter: ui.interact,
        NumpadEnter: ui.interact,
        KeyM: () => ui.open('map'),
        KeyC: () => ui.open('avatar'),
        KeyB: ui.toggle,
        KeyT: () => ui.open('talk'),
        KeyF: game.drive,
        KeyR: game.tools,
        KeyX: ui.interact,
        KeyG: ui.interact,
        KeyP: () => ui.open('controls'),
        KeyJ: () => ui.open('journey'),
        KeyO: () => ui.open('controls'),
      }[a];
    if (action) {
      if (!e.repeat) action();
      return;
    }
    if (!codes[a] || (S.build && !['KeyQ', 'KeyE'].includes(a))) return;
    e.preventDefault();
    if (!e.repeat) {
      keyboard.set(a, codes[a]);
      down(codes[a]);
    }
  });
  window.addEventListener('keyup', (e) => {
    keyboard.delete(e.code);
    release(codes[e.code]);
  });
  for (const evt of ['blur', 'pagehide', 'orientationchange', 'resize']) window.addEventListener(evt, reset);
  document.addEventListener('visibilitychange', reset);
  $('popup').addEventListener('close', () => {
    if (!owner.size) reset();
  });
  let stamp = performance.now(),
    frames = 0;
  const diagnostic = (t) => {
    if (p.diagnostic === 'off' || S.build) return;
    frames++;
    if (t - stamp > 350) {
      const rate = Math.round((1000 * frames) / (t - stamp));
      stamp = t;
      frames = 0;
      $('diagnostic').textContent = fa(
        'لمس: ' +
          owner.size +
          '  |  سرعت: ' +
          Math.abs(S.pos.speed).toFixed(1) +
          '  |  فریم: ' +
          rate +
          '\nمحور: ' +
          Math.round(S.axis.x * 100) +
          ' ، ' +
          Math.round(S.axis.y * 100) +
          '  |  جایگاه: ' +
          S.pos.x.toFixed(1) +
          ' ، ' +
          S.pos.z.toFixed(1),
      );
    }
  };
  clearStick();
  return { reset, diagnostic, active: () => dragging || !!owner.size };
}

import { T, PI, Form, group, bright, clear, clamp } from './core.js';
import { btn, add } from './forms.js';
import { makeMotor } from './motor.js';
import { kmh } from '../shared/fleet.js';
import { fa } from '../shared/city.js';
import { motorRenderer } from './turntable.js';
// Isolated 300 m handling course: no mutation or transmission of the city avatar.
export function trial(host, m, color, exit) {
  const renderer = motorRenderer(),
    el = renderer.domElement;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(55, 1, 0.1, 225);
  scene.background = new T.Color(0x93dcfa);
  scene.fog = new T.Fog(0xcef2ff, 31, 151);
  const road = group(scene),
    b = new Form(),
    car = makeMotor(scene, m.id, color, true);
  car.rotation.y = PI;
  scene.add(new T.HemisphereLight(0xf4faff, 0x8fa1c7, 1.71));
  const sun = new T.DirectionalLight(0xfff4dd, 2);
  sun.position.set(-12, 24, 8);
  scene.add(sun);
  const lanes = [0, -3.2, 2.8, -2.4, 0, 3.3, -2.7, 3.1, 0],
    targets = [];
  b.box(0, -0.43, -160, 250, 0.75, 400, 0x65c391).box(0, -0.14, -165, 14, 0.28, 400, 0x515974);
  for (let i = 0; i < 96; i++) {
    const z = 17 - 4 * i;
    if (i % 2 === 0) b.box(0, 0.013, z, 0.12, 0.015, 2.74, 0xc3cddd);
    for (const s of [-1, 1]) {
      b.box(s * 6.5, 0.012, z, 1, 0.072, 4, i % 2 ? 0xff6650 : 0xf6f8fc).box(
        s * 7.45,
        0.34,
        z,
        0.391,
        0.64,
        4,
        i % 4 ? 0x243a63 : 0x33c1ba,
      );
      if (i % 4 === 0)
        b.box(s * 8.2, 2.52, z, 0.081, 5.05, 0.081, 0x17344a).box(
          s * 8.2,
          4.17,
          z - 0.94,
          0.088,
          1.27,
          1.81,
          i % 8 ? 0xffc136 : 0x465bcb,
        );
      if (i % 3 === 0) b.tube(s * (12 + (i % 5)), 2.71, z, 0.07, 1.92, 5.1, 9, i % 2 ? 0x04a28b : 0x1c8b6f);
      if (i % 6 === 0)
        b.box(s * (34 + (i % 7)), 2, z, 12, 11 + ((i * 19) % 25), 12, i % 4 ? 0xcaf5ff : 0x96aec9);
    }
  }
  for (let i = 0; i < 28; i++)
    for (let j = 0; j < 3; j++)
      b.box(-6.75 + i * 0.5, 0.025, -300 - j * 0.5, 0.5, 0.04, 0.5, (i + j) % 2 ? 0x131c3b : 0xffffff);
  for (const s of [-1, 1]) b.box(s * 6.36, 2.91, -300, 0.54, 5.85, 0.66, 0x252c60);
  b.box(0, 5.9, -300, 13.3, 0.756, 0.68, 0xfeb934);
  b.make(road);
  lanes.forEach((x, i) => {
    const dist = 30 + i * 30;
    const gate = group(road, x, 0, -dist);
    const a = new Form();
    for (const s of [-1, 1])
      a.box(s * 2.29, 1.73, 0, 0.13, 3.43, 0.17, 0x19ffde).box(
        s * 2.28,
        0.36,
        0,
        0.314,
        0.73,
        0.34,
        0x10617a,
      );
    a.box(0, 3.44, 0, 4.71, 0.18, 0.17, 0x00edbe).box(0, 0.019, 0, 4.53, 0.03, 0.3, 0x19dcda);
    a.make(gate, 0, 0, 0, bright);
    targets.push({ gate, x, dist });
  });
  host.replaceChildren();
  const wrapper = add(host, 'div', 'mRoad'),
    window3d = add(wrapper, 'div', 'mView');
  window3d.append(el);
  el.style.touchAction = 'none';
  el.ariaLabel = 'پیست آزمایشی';
  const bar = add(wrapper, 'div', 'trialTop');
  btn(bar, 'بازگشت به نمایشگاه', exit, 'toStore');
  add(bar, 'b', '', m.name);
  const clock = add(bar, 'span', '');
  const guide = add(wrapper, 'div', 'trialInfo', 'گاز را نگه دار و از دروازه‌های سبز رد شو.');
  const row = add(wrapper, 'div', 'trialButtons');
  row.dir = 'ltr';
  const touches = new Map(),
    keyboard = new Set();
  for (const [text, code, label] of [
    ['‹', 'ArrowLeft', 'چپ'],
    ['›', 'ArrowRight', 'راست'],
    ['ترمز', 'ArrowDown', 'ترمز'],
    ['گاز', 'ArrowUp', 'گاز'],
  ]) {
    const n = btn(row, text, () => {}, 'pedal');
    n.dataset.pedal = code;
    n.ariaLabel = label;
    n.onpointerdown = (e) => {
      e.preventDefault();
      n.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, code);
    };
    if (!window.PointerEvent) {
      const respond = (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (e.type === 'touchstart') touches.set(t.identifier, code);
          else touches.delete(t.identifier);
        }
      };
      for (const type of ['touchstart', 'touchcancel', 'touchend'])
        n.addEventListener(type, respond, { passive: false });
    }
    n.onpointerup = n.onpointercancel = n.onlostpointercapture = (e) => touches.delete(e.pointerId);
  }
  const down = (e) => {
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      keyboard.add(e.key);
    }
  };
  const up = (e) => keyboard.delete(e.key);
  const stop = () => {
    touches.clear();
    keyboard.clear();
    speed = 0;
    angle = 0;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  let speed = 0,
    pos = 0,
    x = 0,
    angle = 0,
    score = 0,
    prev = 0,
    frame;
  function step(now) {
    const dt = Math.min(0.14, (now - (prev || now)) / 1000);
    prev = now;
    const keys = new Set([...keyboard, ...touches.values()]);
    const go = keys.has('ArrowUp'),
      brake = keys.has('ArrowDown'),
      turn = +keys.has('ArrowRight') - Number(keys.has('ArrowLeft'));
    speed = clamp(speed + (brake ? -m.brake : go ? m.accel : -6) * dt, 0, m.top);
    angle += (-turn * 0.311 * m.steer - angle) * clamp(dt * 6, 0, 1);
    x = clamp(x - Math.sin(angle) * speed * dt, -5.22, 5.22);
    pos = Math.min(300, pos + speed * dt * Math.cos(angle));
    road.position.z = pos;
    car.position.x = x;
    car.rotation.y = PI + angle;
    car.userData.animate(dt, speed, -turn, brake);
    for (const h of targets)
      if (pos >= h.dist && h.gate.visible) {
        if (Math.abs(x - h.x) < 2.28) score++;
        h.gate.visible = false;
      }
    guide.hidden = pos > 2;
    clock.textContent =
      '\u2066' +
      fa(kmh(speed)) +
      ' km/h\u2069   ·   ' +
      fa(Math.floor(pos)) +
      ' متر   ·   ' +
      fa(score) +
      ' از ۹';
    const W = window3d.clientWidth,
      H = window3d.clientHeight;
    const redraw =
      pos !== step.pos || step.angle !== angle || step.brake !== brake || step.w !== W || step.h !== H;
    if (redraw && W && H) {
      Object.assign(step, { pos, angle, brake, w: W, h: H });
      cam.aspect = W / H;
      cam.fov = W / H < 1 ? 64 : 52;
      if (el.width !== W || el.height !== H) renderer.setSize(W, H, false);
      cam.updateProjectionMatrix();
      cam.position.set(x * 0.848, 3.03, W / H < 1 ? 7.86 : 7.38);
      cam.lookAt(x * 0.51, 1.12, -7.7);
      renderer.render(scene, cam);
    }
    if (pos >= 300) {
      stop();
      guide.hidden = false;
      guide.textContent = 'پایان تست · ' + fa(score) + ' از ۹ دروازه';
      btn(
        guide,
        'تکرار',
        () => {
          guide.textContent = 'گاز را نگه دار و از دروازه‌ها رد شو.';
          x = pos = score = 0;
          for (const t of targets) t.gate.visible = true;
          prev = 0;
          frame = requestAnimationFrame(step);
        },
        'toStore',
      );
      return;
    }
    frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', stop);
    document.removeEventListener('visibilitychange', stop);
    el.remove();
    clear(scene);
    renderer.renderLists.dispose();
  };
}

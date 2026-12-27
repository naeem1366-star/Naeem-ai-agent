import { T, Form, group, clear, PI } from './core.js';
// A cutaway interior uses a paused, separate, reusable renderer so the world remains intact.
let renderer;
const oat = 0xffe7cb,
  wood = 0xbd7043,
  dark = 0x302b55,
  pink = 0xfa6c74,
  white = 0xfffaf1,
  blue = 0x55b9f6,
  yellow = 0xffca43;
function plant(b, x, z, s = 1) {
  b.tube(x, 0.44 * s, z, 0.64 * s, 0.48 * s, 0.92 * s, 12, 0xe17e4d).tube(
    x,
    0.9 * s,
    z,
    0.7 * s,
    0.7 * s,
    0.2 * s,
    12,
    oat,
  );
  for (let i = 0; i < 9; i++)
    b.ball(
      x + Math.sin(i * 2) * 0.41 * s,
      (1.49 + i * 0.108) * s,
      z + Math.cos(i * 2) * 0.37 * s,
      0.25 * s,
      0.94 * s,
      0.214 * s,
      [0x4ab353, 0x91d843, 0x078c72][i % 3],
      0,
      i,
      i * 0.15 - 0.7,
    );
}
function piece(b, n) {
  if (n === 0) {
    b.soft(0, 0.68, 0, 2.52, 1, 1.61, pink).soft(0, 1.32, -0.6, 2.55, 1.36, 0.39, pink);
    for (let i of [-1, 1])
      b.soft(0.51 * i, 1.09, 0.1, 0.98, 0.33, 1.22, 0xffaea0)
        .soft(1.16 * i, 1.13, 0.04, 0.33, 0.77, 1.6, pink)
        .soft(0.64 * i, 1.5, -0.23, 0.68, 0.7, 0.3, i > 0 ? yellow : white, -0.25, 0, 0.26 * i);
  }
  if (n === 1) plant(b, 0, 0);
  if (n === 2) {
    b.box(0, 1.28, 0, 2.53, 0.2, 1.43, wood)
      .box(0, 1.8, -0.22, 0.2, 1, 0.19, dark)
      .soft(0, 2.2, -0.24, 1.59, 0.99, 0.13, dark)
      .box(0, 2.2, -0.16, 1.41, 0.8, 0.04, blue)
      .box(0, 1.43, 0.24, 1, 0.12, 0.35, white);
    for (let x of [-1, 1]) for (let z of [-0.5, 0.5]) b.box(x, 0.65, z, 0.11, 1.3, 0.11, wood);
  }
  if (n === 3)
    b.tube(0, 0.1, 0, 0.51, 0.6, 0.2, 12, dark)
      .tube(0, 1.4, 0, 0.06, 0.06, 2.7, 8, wood)
      .tube(0, 2.68, 0, 0.54, 0.84, 0.98, 12, yellow)
      .ball(0, 2.33, 0, 0.48, 0.42, 0.48, white);
  if (n === 4) {
    b.box(0, 1.28, 0, 2.26, 2.56, 0.67, wood);
    for (let j = 0; j < 3; j++) {
      b.box(0, 0.13 + j * 0.82, 0.37, 2.16, 0.18, 0.42, oat);
      for (let i = 0; i < 7; i++)
        b.box(
          (i - 3) * 0.28,
          0.49 + j * 0.82,
          0.33,
          0.23,
          0.55 + (i % 3) * 0.07,
          0.36,
          [blue, white, yellow, pink][(i + j) % 4],
        );
    }
  }
  if (n === 5)
    b.box(0, 1.33, 0.09, 0.19, 2.69, 0.19, wood)
      .box(0, 1.9, 0.21, 2, 1.81, 0.2, dark)
      .box(0, 1.9, 0.33, 1.82, 1.61, 0.11, oat)
      .star(0, 1.9, 0.4, 0.65, 0.1, pink);
}
export function roomPreview(host, p, active, pick) {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(780, 460, false);
  }
  const el = renderer.domElement;
  host.append(el);
  el.ariaLabel = 'نمای سه‌بعدی اتاق؛ روی وسیله بزن یا برای چرخاندن بکش';
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-9.7, 9.7, 5.72, -5.72, 0.01, 90),
    root = group(scene),
    sun = new T.DirectionalLight(0xfff2d6, 2.02);
  sun.position.set(6, 10, 8);
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xffd5cf, 2));
  const b = new Form(),
    wall = [0x78bbff, 0xab95f7, 0x61cda6, 0xff9974][p.theme];
  b.soft(0, -0.5, 0, 10.9, 1, 7.9, dark);
  for (let j = 0; j < 12; j++) b.box(0, 0, (j - 5.5) * 0.63, 10.52, 0.1, 0.62, j % 2 ? 0xffd5a5 : 0xfac694);
  b.box(0, 2.14, -3.77, 10.85, 4.66, 0.36, wall)
    .box(-5.21, 2.14, 0, 0.37, 4.66, 7.9, wall)
    .box(0, 4.53, -3.77, 10.86, 0.19, 0.43, white)
    .box(-5.21, 4.53, 0, 0.44, 0.19, 7.96, white);
  b.box(1, 2.63, -3.53, 4.64, 2.85, 0.18, white)
    .box(1, 2.63, -3.38, 4.27, 2.5, 0.15, 0x3c478f)
    .box(1, 2.63, -3.22, 0.11, 2.57, 0.14, white)
    .box(1, 1.23, -3.19, 5, 0.17, 0.7, oat)
    .ball(2.26, 3.32, -3.22, 0.38, 0.38, 0.1, yellow);
  for (let j = 0; j < 10; j++)
    b.star(-0.89 + j * 0.4, 3.22 + 0.37 * Math.cos(4 * j), -3.25, 0.082, 0.027, white);
  for (let i of [-1, 1])
    b.box(1 + i * 2.25, 2.61, -3.17, 0.63, 3, 0.29, pink).box(
      1 + i * 2.25,
      2.47,
      -3.01,
      0.71,
      0.22,
      0.26,
      yellow,
    );
  for (let j = 0; j < 3; j++)
    b.box(-4.94, 2.74, (j - 1) * 1.73, 0.17, 1.68, 1.28, white).box(
      -4.8,
      2.74,
      (j - 1) * 1.73,
      0.14,
      1.43,
      1.04,
      [pink, yellow, blue][j],
    );
  b.tube(0, 0.055, 0.37, 2.8, 2.8, 0.045, 32, 0xad72db).tube(0, 0.09, 0.37, 2.53, 2.53, 0.039, 32, 0xca9ced);
  b.make(root);
  const picks = [];
  for (let i = 0; i < 6; i++) {
    const item = new Form(),
      enabled = i <= p.rank;
    if (p.slots[i] != null) piece(item, p.slots[i]);
    if (i === active || p.slots[i] == null)
      item.tube(0, 0.082, 0, 1.12, 1.12, 0.042, 24, i === active ? yellow : enabled ? 0xfeede5 : 0xcfada3);
    if (enabled && p.slots[i] == null)
      item.box(0, 0.15, 0, 0.18, 0.09, 0.78, wood).box(0, 0.15, 0, 0.78, 0.09, 0.18, wood);
    const m = item.make(root, ((i % 3) - 1) * 3.08, 0.11, i < 3 ? -1.72 : 1.68);
    m.userData.slot = i;
    if (enabled) picks.push(m);
  }
  let angle = 0.63,
    start;
  const draw = () => {
    cam.position.set(Math.sin(angle) * 15, 10, Math.cos(angle) * 15);
    cam.lookAt(0, 1.64, 0);
    renderer.render(scene, cam);
  };
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    start = [e.clientX, angle, e.pointerId];
  };
  el.onpointermove = (e) => {
    if (start && start[2] === e.pointerId) {
      angle = Math.max(-0.09, Math.min(1.43, start[1] + (start[0] - e.clientX) * 0.011));
      draw();
    }
  };
  el.onpointerup = (e) => {
    if (start && Math.abs(start[0] - e.clientX) < 5) {
      const r = el.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
        cam,
      );
      const hit = ray.intersectObjects(picks)[0];
      if (hit) pick(hit.object.userData.slot);
    }
    start = null;
  };
  el.onpointercancel = () => (start = null);
  draw();
  return () => {
    el.onpointercancel = el.onpointerdown = el.onpointerup = el.onpointermove = null;
    clear(root);
    el.remove();
  };
}

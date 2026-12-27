import { T, Form, group, bright, TAU, random, PI } from './core.js';
import { pine, palm } from './trees.js';
import { inlet } from './atmosphere.js';
import { make } from '../shared/city.js';
// All additions occupy public parcels outside the 360 numbered v3 plots.
export function destination(id, root, b) {
  const glow = new Form(),
    sprites = [],
    wood = 0xa2684b,
    white = 0xfff6e8,
    sea = 0x163c75;
  let items = [];
  id += 5;
  const rnd = random(77 - id);
  if (id === -5) {
    b.box(0, 0.08, -4, 29, 0.18, 20, 0x0ac5d2);
    const water = inlet(root);
    for (let i = -9; i <= 9; i++) b.box(i * 1.56, 0.22, 8, 1.515, 0.45, 5.3, i % 2 ? 0xcc9061 : 0xe7a66f);
    for (let i = -4; i <= 4; i++)
      b.tube(i * 3.1, 0.49, 5.99, 0.135, 0.162, 1.8, 8, wood).tube(
        i * 3.1,
        1.45,
        5.99,
        0.18,
        0.18,
        0.18,
        8,
        white,
      );
    for (let j of [-1, 1]) {
      palm(b, j * 13, 12, 7, j);
      palm(b, j * 12, 13, 5, -j);
    }
    for (let i = 0; i < 3; i++) {
      const ship = group(root, -8 + i * 8, 0, i === 1 ? -7 : -1);
      ship.rotation.y = i * 0.67 - 0.8;
      const hue = [0xeb4d60, 0x5052be, 0xff982f][i];
      new Form()
        .box(0, 0.42, 0, 4.9, 0.72, 1.81, hue)
        .box(0, 0.85, 0, 5.15, 0.19, 2.1, white)
        .tube(0, 3.17, 0, 0.052, 0.089, 4.6, 6, wood)
        .poly(white, [0.1, 1.28, 0], [0.1, 5.46, 0], [2.33, 1.28, 0.23])
        .poly(hue, [-0.1, 1.22, 0], [-0.1, 4.93, 0], [-2.21, 1.22, -0.19])
        .poly(hue, [0, 5.33, 0], [0, 5.98, 0], [1.1, 5.65, 0])
        .make(ship);
      sprites.push((t) => {
        ship.position.y = 0.19 + 0.1 * Math.sin(t * 1.61 + i);
        ship.rotation.x = 0.04 * Math.sin(t * 1.24 + i);
        water.visible = !!root.parent?.parent?.userData.reflect;
      });
    }
    b.tube(-12, 5, -14, 1.43, 2.05, 10, 12, white)
      .tube(-12, 5.8, -14, 1.71, 1.86, 2, 12, 0xfb5960)
      .tube(-12, 10.1, -14, 2.1, 1.82, 0.55, 12, sea)
      .tube(-12, 12.81, -14, 0.12, 2.2, 1.41, 10, 0xf94354);
    glow.tube(-12, 11.24, -14, 1.26, 1.26, 1.78, 8, 0xffe096);
  } else if (id === -6) {
    b.box(0, 0.012, 0, 31.1, 0.05, 31.1, 0xb8e6fa);
    for (let j = 0; j < 9; j++) {
      let a = (j * TAU) / 9 + 0.2,
        x = 12 * Math.cos(a),
        z = 12 * Math.sin(a);
      if (Math.abs(x) < 3 && z > 0) continue;
      for (let k = 0; k < 3; k++) {
        const h = rnd() * 6 + 2;
        const dx = x + rnd() * 3 - 1.5,
          dz = z + rnd() * 3 - 1.5;
        b.tube(dx, h / 2, dz, 0.86, 1.17, h, 6, [0x36c2f2, 0x8d86fc, 0x359bff][k]).tube(
          dx,
          h + 0.875,
          dz,
          0,
          0.86,
          1.75,
          6,
          [0x77f0fd, 0xc7acfd, 0xb4f7ff][k],
        );
        glow.tube(dx, h - 0.33, dz, 0.89, 0.92, 0.091, 6, 0xedfdff);
      }
    }
    items = [
      make('pad', 0, 5),
      make('star', 0, -5),
      make('gate', 6, 3),
      make('target', -6, 2),
      make('star', 0, 11),
    ];
  } else if (id === -7) {
    for (let i = 0; i < 14; i++) {
      let a = i * 0.448;
      let x = 13 * Math.cos(a),
        z = 13 * Math.sin(a);
      if (Math.abs(x) > 3 || z < 0) pine(b, x, z, 5 + 5 * rnd());
    }
    for (let k = -1; k <= 1; k++) {
      for (let j of [-1, 1]) b.tube(j * 9, 2.9, k * 9, 0.11, 0.184, 5.8, 7, wood);
      const point = (i) => [i * 1.5, 4.58 + i * i * 0.034, k * 9];
      for (let i = -6; i < 6; i++) {
        const [x, y, z] = point(i);
        b.bar(point(i), point(i + 1), 0.03, sea);
        glow.tube(x, y - 0.38, z, 0.293, 0.248, 0.668, 8, [0xffc03d, 0xff8a79, 0xffdf7c][(i + 6) % 3]);
        b.box(x, y - 0.69, z, 0.456, 0.056, 0.456, wood);
      }
    }
    items = [
      make('tent', -5, -4),
      make('tent', 6, -6),
      make('mill', 1, -9),
      make('pond', -4, 5),
      make('bench', 3, 7),
    ];
  } else {
    b.box(0, 0.01, 0, 31, 0.05, 31, 0x48506f).box(0, 0.048, 0, 13, 0.07, 13, 0x1bbf9c);
    for (let side of [-1, 1])
      for (let i = -7; i < 8; i++) {
        b.box(i * 2, 0.23, side * 15, 1.97, 0.4, 0.53, i % 2 ? white : 0xe94843).box(
          side * 15,
          0.23,
          i * 2,
          0.53,
          0.4,
          1.97,
          i % 2 ? white : 0xe94843,
        );
        if (i > -4 && i < 4)
          b.box(i * 2, 0.25, side * 6.58, 1.986, 0.4, 0.53, i % 2 ? white : 0xffb627).box(
            side * 6.58,
            0.25,
            i * 2,
            0.53,
            0.4,
            1.98,
            i % 2 ? white : 0xffb627,
          );
      }
    for (let i = -6; i <= 6; i++)
      for (let j = 0; j < 3; j++)
        b.box(0.24 + j * 0.449, 0.06, 10.68 + i * 0.47, 0.43, 0.04, 0.46, (i + j) % 2 ? white : 0x202752);
    items = [
      make('flag', -3, 2),
      make('flag', 3, 2),
      make('car', 0, -1, { color: 'red' }),
      make('boost', 9, 5),
      make('boost', -10, -4),
    ];
  }
  if (glow.p.length) glow.make(root, 0, 0, 0, bright);
  return { items, spin: (t) => sprites.forEach((fn) => fn(t)) };
}
export function streets(b, i, j) {
  const rnd = random(i * 49761 + j * 1217 + 9876);
  const season = Math.abs(i * 3 + j * 7) % 4;
  for (let k = 0; k < 64; k++) {
    const a = rnd() * 29 - 14.5,
      z = (k % 2 ? 1 : -1) * (14.8 + rnd() * 0.6),
      d = 0.14 + rnd() * 0.3;
    b.surface = 4;
    b.poly(k % 2 ? 0x64af44 : 0x45a550, [a, 0, z], [a + 0.095, d, z + 0.13], [a + 0.2, 0, z]);
    if (k % 6 === 0)
      b.stone(a + 0.08, d, z + 0.05, 0.077, 0.08, 0.08, [0xff75aa, 0xffffdf, 0xffca37, 0x9485ff][season]);
    b.surface = 0;
  }
}

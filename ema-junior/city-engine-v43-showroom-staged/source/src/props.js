import { water } from './climate.js';
import { T, Form, PI, TAU, put, group, tint, mix, bright } from './core.js';
import { building, enamel, wood, ink } from './homes.js';
import { colors, catalog } from '../shared/city.js';
import { palm } from './trees.js';
import { auto } from './vehicle.js';
export const col = (c) => new T.Color(colors[c] || c).getHex();
export function broad(b, x, z, h, c = 0x7fbf39) {
  const original = b.surface;
  b.surface = 4;
  let k = h / 5.6;
  b.tube(x, h * 0.31, z, 0.142 * k, 0.3 * k, h * 0.62, 7, 0x884433);
  for (const i of [-1, 1])
    b.bar([x, 1.48 * k, z], [x + i * 0.93 * k, 2.92 * k, z + 0.21 * k], 0.18 * k, wood, 6, 0.085 * k);
  for (const [a, y, d, r, l] of [
    [-0.86, 3.238, 0.477, 0.974, 0.87],
    [0.81, 3.215, 0.164, 1.157, 0.95],
    [-0.445, 3.364, -0.764, 1.263, 0.79],
    [0.02, 4.237, 0.021, 1.442, 1.22],
    [-0.52, 3.644, 0.862, 0.806, 1.1],
    [0.73, 2.82, -0.71, 0.72, 0.82],
    [-0.92, 4.08, -0.28, 0.71, 0.91],
    [0.19, 3.02, 0.91, 0.76, 1.04],
  ])
    b.ball(x + a * k, y * k, z + d * k, r * k, r * k * 1.102, r * k, tint(c, l), a, y, d);
  b.surface = original;
}
export function fence(b, x, z, dir, w, color = enamel) {
  let n = Math.ceil(w / 1.09);
  const box = (dx, h, y, ww, hh, d) =>
    b.box(x + (dir ? y : dx), h, z + (dir ? dx : y), dir ? d : ww, hh, dir ? ww : d, color);
  for (let j = 0; j <= n; j++) box((j / n - 0.5) * w, 0.525, 0, 0.245, 1.111, 0.243);
  for (const a of [0.38, 0.864]) box(0, a, 0.04, w, 0.155, 0.159);
}
export function lamp(b, x, z, c = 0xffc75a) {
  b.tube(x, 1.716, z, 0.064, 0.12, 3.426, 7, ink)
    .tube(x, 0.22, z, 0.179, 0.306, 0.5, 8, ink)
    .tube(x, 3.673, z, 0.303, 0.19, 0.612, 6, c)
    .tube(x, 4.093, z, 0.081, 0.41, 0.309, 6, ink)
    .ball(x, 4.272, z, 0.09, 0.103, 0.088, ink)
    .tube(x, 3.358, z, 0.251, 0.247, 0.163, 6, ink);
}
export function flowers(b, x, z, c = 0xff6257) {
  b.box(x, 0.277, z, 3.122, 0.551, 1.443, 0xc46b42)
    .box(x, 0.535, z, 3.297, 0.162, 1.633, 0xf9b274)
    .box(x, 0.631, z, 3, 0.087, 1.393, 0x784530);
  for (let i = -2; i <= 2; i++)
    for (let j of [-1, 1]) {
      const dx = x + i * 0.567,
        dz = z + j * 0.286;
      b.stone(dx, 0.768, dz, 0.339, 0.327, 0.367, (i + j) % 2 ? 0x80bf38 : 0x379447)
        .ball(dx, 1.022 + 0.084 * Math.sin(i), dz, 0.22, 0.178, 0.202, (i + j) % 3 ? c : 0xffe36c)
        .ball(dx, 1.161, dz, 0.091, 0.086, 0.085, 0xffefa8);
    }
}
export function fountain(b, c = 0x3ac3e9) {
  b.tube(0, 0.29, 0, 2.58, 2.615, 0.576, 20, enamel);
  b.surface = 3;
  b.tube(0, 0.612, 0, 2.325, 2.382, 0.118, 20, c);
  b.surface = 0;
  b.tube(0, 1.062, 0, 0.283, 0.56, 1.077, 10, 0xf5e1d8).tube(0, 1.751, 0, 1.144, 0.252, 0.52, 16, enamel);
  b.surface = 3;
  b.tube(0, 2.027, 0, 1.102, 1.115, 0.084, 16, c);
  b.surface = 0;
  b.tube(0, 2.346, 0, 0.091, 0.282, 0.518, 10, enamel).ball(0, 2.674, 0, 0.271, 0.276, 0.278, 0xffbf44);
  for (let i = 0; i < 8; i++) {
    let a = (TAU * i) / 8,
      X = Math.cos(a),
      Z = Math.sin(a);
    for (let j = 1; j < 7; j++) {
      const p = (t) => [X * (0.93 + t * 1.11), 2.015 + 0.721 * t - 2.088 * t * t, Z * (0.93 + t * 1.11)];
      b.bar(p((j - 1) / 6), p(j / 6), 0.063, j % 2 ? 0xe6fdff : 0x9bfbff);
    }
  }
}
export function bench(b, x, z, c = wood) {
  for (let i = -1; i <= 1; i++) b.box(x, 0.588, z + 0.31 * i, 3.14, 0.167, 0.283, c);
  for (let i of [-1, 1])
    b.box(x, 0.977 + i * 0.17, z - 0.444, 3.14, 0.29, 0.16, c, 0.084)
      .box(x + i * 1.208, 0.33, z, 0.175, 0.647, 0.634, ink)
      .box(x + i * 1.208, 0.766, z - 0.452, 0.127, 1.24, 0.167, ink, 0.115);
}
function prop(b, k, c, r, id) {
  switch (k) {
    case 'tree':
    case 'blossom':
      broad(b, 0, 0, 5.76, c);
      break;
    case 'pine':
      b.tube(0, 0.758, 0, 0.181, 0.261, 1.56, 7, wood);
      for (let i = 0; i < 3; i++)
        b.tube(0, 2.381 + i * 1.22, 0, 0.036, 1.549 - i * 0.289, 2.846, 8, tint(c, 0.71 + i * 0.235), 0, i);
      break;
    case 'palm':
      palm(b, 0, 0, 6);
      break;
    case 'bush':
      b.stone(0, 0.555, 0, 0.976, 0.924, 0.941, c);
      break;
    case 'flower':
      flowers(b, 0, 0, c);
      break;
    case 'lamp':
      lamp(b, 0, 0, c);
      break;
    case 'bench':
      bench(b, 0, 0, c);
      break;
    case 'fence':
      fence(b, 0, 0, 0, 2.78, c);
      break;
    case 'path':
      b.box(0, 0.042, 0, 1.859, 0.121, 1.851, c).box(0, 0.11, 0, 1.692, 0.036, 1.71, tint(c, 0.939));
      break;
    case 'fountain':
      fountain(b, c);
      break;
    case 'pond':
      b.tube(0, 0.135, 0, 2.843, 2.834, 0.249, 17, 0xc6ac83);
      b.surface = 3;
      b.tube(0, 0.259, 0, 2.63, 2.66, 0.087, 17, c);
      b.surface = 0;
      for (let j = 0; j < 6; j++)
        b.tube(Math.sin(j * 4) * 2, 0.328, Math.cos(j * 4) * 2, 0.326, 0.372, 0.047, 9, 0x51aa6a);
      break;
    case 'pool':
      b.box(0, 0.163, 0, 8.12, 0.333, 5.68, enamel).box(0, 0.341, 0, 7.37, 0.176, 5.074, 0x5cfcfa);
      b.surface = 3;
      b.box(0, 0.412, 0, 7.047, 0.08, 4.878, mix(c, 0x49e8ed, 0.55));
      b.surface = 0;
      for (let i = 0; i < 13; i++)
        b.box(Math.sin(i * 4) * 2.415, 0.458, i * 0.335 - 2, 0.846, 0.016, 0.04, 0xc8f5ff);
      for (const i of [-1, 1])
        b.tube(i * 0.548, 0.788, 2.348, 0.048, 0.048, 1, 7, enamel).bar(
          [i * 0.548, 1.288, 2.348],
          [i * 0.548, 1.28, 2.783],
          0.061,
          ink,
        );
      break;
    case 'flag':
      b.tube(0, 2.2, 0, 0.053, 0.076, 4.4, 7, ink)
        .box(0.496, 3.842, 0, 0.96, 0.876, 0.086, c)
        .ball(0, 4.464, 0, 0.138, 0.136, 0.13, 0xffbc26);
      break;
    case 'swing':
      for (let s of [-1, 1]) {
        for (let t of [-1, 1]) b.bar([s * 2.1, 0, t * 1.25], [s * 2.1, 3.173, 0], 0.13, c);
        b.box(s * 0.93, 0.826, 0, 1.358, 0.188, 0.842, r);
        for (let t of [-1, 1])
          b.bar([s * 0.937 + t * 0.594, 0.88, 0], [s * 0.937 + t * 0.594, 3.187, 0], 0.041, ink);
      }
      b.box(0, 3.19, 0, 4.661, 0.222, 0.224, c);
      break;
    case 'slide':
      b.box(0.125, 1.33, 0, 5.257, 0.22, 1.88, c, 0, 0, -0.491);
      for (let s of [-1, 1])
        b.box(0.12, 1.554, s * 0.931, 5.298, 0.34, 0.153, 0xffcc47, 0, 0, -0.491).box(
          -2.316,
          1.27,
          s,
          0.163,
          2.53,
          0.163,
          ink,
        );
      for (let j = 1; j <= 6; j++) b.box(-2.441, j * 0.418, 0, 0.356, 0.128, 2, 0xffca3c);
      break;
    case 'court':
      b.box(0, 0.074, 0, 11.818, 0.142, 8.212, c).box(0, 0.153, 0, 0.11, 0.04, 7.563, enamel);
      for (let j of [-1, 1]) {
        b.box(0, 0.15, j * 3.776, 11.117, 0.06, 0.114, enamel)
          .box(j * 5.51, 0.155, 0, 0.115, 0.051, 7.644, enamel)
          .box(j * 5.51, 1.961, 0, 0.191, 0.179, 3.279, enamel);
        for (let v of [-1, 1]) b.box(j * 5.51, 0.98, v * 1.548, 0.17, 1.968, 0.184, enamel);
      }
      if (id !== 'civic0') b.ball(0, 0.623, 0, 0.447, 0.447, 0.447, 0xfff4d2);
      break;
    case 'cube':
      b.box(0, 1.5, 0, 3, 3, 3, c);
      break;
    case 'pyramid':
      b.tube(0, 1.8, 0, 0, 2.1, 3.6, 4, c, 0, PI * 0.25);
      break;
    case 'orb':
      b.ball(0, 1.5, 0, 1.5, 1.5, 1.5, c);
      break;
    case 'drum':
      b.tube(0, 1.5, 0, 1.5, 1.5, 3, 16, c);
      break;
    case 'arch':
    case 'gate':
      for (let s of [-1, 1])
        b.box(s * 1.894, 1.742, 0, 0.478, 3.484, 0.617, c).box(s * 1.894, 0.316, 0, 0.571, 0.628, 0.737, ink);
      b.box(0, 3.347, 0, 4.254, 0.641, 0.627, c);
      if (k === 'gate')
        for (let i = 0; i < 14; i++)
          b.box((i - 6.5) * 0.29, 3.2 + 0.289 * (i % 2), 0, 0.293, 0.291, 0.65, enamel);
      break;
    case 'star':
      b.tube(0, 0.083, 0, 0.745, 0.745, 0.164, 12, ink)
        .tube(0, 0.163, 0, 0.591, 0.657, 0.04, 12, c)
        .star(0, 1.458, -0.162, 0.785, 0.318, c);
      break;
    case 'target':
      b.tube(0, 0.891, 0, 0.083, 0.138, 1.821, 8, ink);
      for (let i = 0; i < 5; i++)
        b.tube(0, 1.862, 0, 1 - i * 0.19, 1 - i * 0.19, 0.288 + i * 0.028, 24, i % 2 ? enamel : c, PI / 2);
      break;
    case 'pad':
    case 'boost':
      b.tube(0, 0.116, 0, 1.37, 1.393, 0.259, 14, ink).tube(0, 0.249, 0, 1.239, 1.252, 0.133, 14, c);
      for (let i of [-1, 1]) b.box(i * 0.29, 0.328, 0, 0.237, 0.06, 1.149, enamel, 0, i * 0.628);
      break;
    case 'mill':
      b.tube(0, 3, 0, 1.504, 2.422, 6, 12, c)
        .tube(0, 7, 0, 0, 2.13, 2.735, 12, r)
        .box(0, 1.12, 2.181, 1.339, 2.23, 0.379, wood);
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2 + 0.637;
        b.box(Math.sin(a) * 1.897, 5.234 + Math.cos(a) * 1.897, 2.381, 0.716, 3.213, 0.197, enamel, 0, 0, -a);
      }
      b.ball(0, 5.234, 2.451, 0.413, 0.413, 0.424, wood);
      break;
    case 'tent':
      b.tube(0, 1.5, 0, 0, 3.249, 3.311, 4, c, 0, PI * 0.25).poly(
        ink,
        [0, 2.5, 0.994],
        [-1, 0, 2.372],
        [1, 0, 2.372],
      );
      break;
    case 'rocket':
      b.tube(0, 4.012, 0, 1.28, 1.226, 5.8, 14, c)
        .tube(0, 8, 0, 0, 1.317, 2.235, 14, r)
        .tube(0, 4.618, 1.237, 0.68, 0.69, 0.184, 15, ink, PI / 2)
        .tube(0, 4.618, 1.33, 0.467, 0.469, 0.19, 15, 0x4ac6ff, PI / 2);
      for (const i of [-1, 1]) b.box(1.429 * i, 1.667, 0, 0.916, 3.346, 1.108, r, 0, 0, 0.241 * i);
      b.tube(0, 0.824, 0, 0.831, 1.1, 1.238, 11, ink);
      break;
  }
}
export function object(parent, o, rich = true) {
  let g = group(parent, o.x, 0, o.z);
  g.scale.setScalar(o.scale);
  g.rotation.y = o.turn * PI * 0.5;
  g.userData.key = o.id;
  if (o.kind === 'car') auto(g, 'sport', o.color, rich);
  else {
    let b = new Form();
    if (catalog[o.kind][4]) building(b, o, rich);
    else {
      if (['tree', 'pine', 'palm', 'blossom', 'flower', 'bush'].includes(o.kind)) b.surface = 4;
      if (o.kind === 'lamp') b.surface = 0;
      prop(b, o.kind, col(o.color), col(o.roof), o.id);
    }
    if (b.p.length) b.make(g);
    if (rich && ['pool', 'pond', 'fountain'].includes(o.kind)) water(g, o.kind);
    if (['tree', 'pine', 'palm', 'blossom', 'flower', 'bush'].includes(o.kind)) g.userData.plant = true;
  }
  return g;
}

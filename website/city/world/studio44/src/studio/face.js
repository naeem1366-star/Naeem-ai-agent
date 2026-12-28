import { baked, prefetchFace } from './surface.js';
import * as T from 'three';
import {
  Batch,
  sin,
  cos,
  TAU,
  PI,
  mix,
  clamp,
  smooth,
  abs,
  max,
  min,
  sqrt,
  rgb,
  tint,
  shade,
} from './mesh.js';
import { skin, iris, pigments, morphs } from '../../shared/wardrobe.js';
const G = (x, s) => Math.exp(-(x * x) / (s * s)),
  P = [
    [-12, 0.05, 0.1, 5.9],
    [-11.5, 2.8, 2.8, 4.1],
    [-10, 5.3, 5.7, 1.9],
    [-8.3, 7.3, 7.1, 0.9],
    [-6.1, 8.6, 8.4, 0.12],
    [-3, 9.55, 9.6, -0.42],
    [-1, 9.9, 10, -0.75],
    [2, 9.98, 10.7, -1],
    [5, 10, 10.9, -1.3],
    [8, 9.55, 10.1, -1.4],
    [11, 8, 8.5, -1.5],
    [13.2, 5.1, 5.5, -1.6],
    [14.4, 0.01, 0.01, -1.6],
  ];
export function profile(y) {
  let i = 1;
  while (i < P.length - 1 && P[i][0] < y) i++;
  let b = P[i],
    a = P[i - 1],
    l = P[max(0, i - 2)],
    r = P[min(i + 1, P.length - 1)],
    t = clamp((y - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map(
    (k) =>
      mix(a[k], b[k], smooth(t)) +
      (b[0] - a[0]) *
        t *
        (1 - t) *
        (((1 - t) * (b[k] - l[k])) / (b[0] - l[0]) - (t * (r[k] - a[k])) / (r[0] - a[0])),
  );
}
function sculpt(x, y) {
  x = abs(x);
  return (
    0.68 * G(x - 5.1, 2.7) * G(y + 2.15, 2.2) -
    0.88 * G(x - 4.02, 2.58) * G(y - 0.38, 1.63) +
    0.38 * G(x - 4, 3) * G(y - 2.45, 0.94) +
    0.61 * G(x, 3.8) * G(y + 6.55, 1.75) +
    0.41 * G(x, 2.5) * G(y + 10.1, 1.3) +
    1.04 * G(x, 0.95) * G(y + 1.3, 3.16) +
    1.67 * G(x, 1.23) * G(y + 3.52, 1.18) +
    0.69 * G(x - 1.31, 0.71) * G(y + 3.89, 0.71) -
    0.16 * G(x, 0.35) * G(y + 5.31, 0.88)
  );
}
function Z(x, y) {
  const [w, d, z] = profile(y);
  return z + d * max(0, 1 - (x / w) ** 2) ** 0.38 + sculpt(x, y);
}
export function face(a, low) {
  const b = new Batch(low),
    s = rgb(skin[a.skin]),
    lip = tint(s, 0x9f3543, 0.49),
    crease = shade(lip, 0.32),
    brow = shade(pigments[a.pigment], 0.54),
    eye = iris[a.iris],
    ink = 0x22151e;
  const n = low ? 42 : 112,
    m = low ? 33 : 92;
  b.tag = 'head';
  b.grid(
    n,
    m,
    (u, v) => {
      let y = mix(-12, 14.4, v),
        [w, d, z] = profile(y),
        al = TAU * (u - 0.5),
        x = w * sin(al),
        f = smooth(cos(al) * 2.15);
      let dZ = z + d * Math.sign(cos(al)) * abs(cos(al)) ** (cos(al) > 0 ? 0.76 : 1) + sculpt(x, y) * f;
      let c = tint(s, 0xcc5348, 0.21 * f * G(abs(x) - 5.8, 2.32) * G(y + 2.55, 1.68));
      c.multiplyScalar(
        1 - 0.23 * f * G(abs(x) - 4, 2.74) * G(y - 1, 1.58) - 0.16 * G(y + 11, 2) - 0.16 * G(y - 8, 3),
      );
      return [x, y, dZ, c];
    },
    s,
  );
  for (let h of [-1, 1]) {
    b.tag = 'ear';
    b.orb(h * 9.6, -1, -0.54, 1.96, 3.24, 1.21, s, -h * 0.2, 18);
    b.orb(h * 9.93, -0.8, 0.53, 1.05, 1.96, 0.43, shade(lip, 0.8), -h * 0.2, 14);
    b.tube(
      [
        [h * 9.64, -2.7, 0.98],
        [h * 10.76, -1.77, 0.96],
        [h * 11.31, 1, 0.43],
        [h * 10.48, 1.63, 0.61],
        [h * 9.59, 0.84, 1.11],
      ],
      0.35,
      s,
      8,
      14,
    );
    b.tube(
      [
        [h * 10.2, -1.4, 1],
        [h * 10.48, -0.17, 1.08],
        [h * 9.8, 0.46, 1.07],
      ],
      0.22,
      s,
      7,
      7,
    );
    b.tag = 'nose';
    b.orb(h * 1.2, -4.34, Z(h * 1.2, -4.34) + 0.01, 0.48, 0.19, 0.16, shade(crease, 0.53), -h * 0.15, 14);
    b.tag = 'eye';
    const x0 = h * 4.01,
      y0 = 0.31;
    const Y = (u, up) => y0 + 0.23 * u + (up ? 1.17 : -0.93) * max(0, 1 - u * u) ** 0.76;
    const dome = (u, y) => Z(x0 + u * h * 2.48, y) + 0.16 + 0.86 * max(0, 1 - u * u) * G(y - 0.42, 1.09);
    b.grid(
      low ? 10 : 27,
      low ? 5 : 12,
      (t, v) => {
        let u = t * 2 - 1,
          y = mix(Y(u, false), Y(u, true), v);
        return [
          x0 + h * u * 2.48,
          y,
          dome(u, y),
          shade(0xfff7ed, 0.97 - 0.29 * G(v - 1, 0.25) - 0.28 * u ** 4),
        ];
      },
      s,
      false,
      h < 0,
    );
    // Cornea, limbal ring and pupil lie on the curved sclera; two catchlights.
    for (const [r, e, c] of [
      [1.01, 0.032, 0x251e26],
      [0.88, 0.059, eye],
      [0.47, 0.084, 0x11111b],
    ])
      b.grid(
        low ? 14 : 36,
        4,
        (u, v) => {
          const t = u * TAU,
            dx = sin(t) * v * r,
            y = y0 + 0.091 + cos(t) * v * r;
          return [
            x0 + dx,
            y,
            dome((dx * h) / 2.48, y) + e,
            shade(c, 1 + (0.43 - v * 0.42) - cos(t) * 0.34 + 0.1 * sin(31 * t)),
          ];
        },
        c,
        true,
        false,
      );
    for (const [dx, dy, r] of [
      [-0.34, 0.49, 0.219],
      [0.39, -0.22, 0.092],
    ])
      b.orb(x0 + dx, y0 + dy, dome((dx * h) / 2.48, y0 + dy) + 0.14, r, r, 0.055, 0xffffff, 0, 9);
    for (let top of [true, false]) {
      const points = Array.from({ length: low ? 11 : 24 }, (_, i, all) => i);
      const line = points.map((i) => {
        let t = (2 * i) / (points.length - 1) - 1,
          y = Y(t, top);
        return [x0 + h * t * 2.48, y, dome(t, y) + 0.09];
      });
      b.tube(line, (t) => (top ? 0.123 : 0.066) * (0.18 + sin(t * PI) ** 0.55), top ? ink : shade(lip, 0.89));
      if (top)
        b.tube(
          line.map(([x, y]) => [x, y + 0.36, Z(x, y + 0.36) + 0.126]),
          (t) => 0.071 * sin(t * PI),
          shade(s, 0.52),
        );
    }
    b.tag = 'brow';
    const arch = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15,
        x = h * (1.51 + 5.5 * t),
        y = 2.87 + 0.83 * sin(t * PI * 0.97) - 0.21 * t;
      return [x, y, Z(x, y) + 0.17];
    });
    b.tube(arch, (t) => 0.043 + 0.31 * (1 - t ** 2) * clamp(t * 13 + 0.64), brow, 10, 0, 0.62);
    if (!low)
      for (let i = 1; i < 14; i++) {
        const [x, y, z] = arch[i];
        b.tube(
          [
            [x, y - 0.27, z + 0.135],
            [x + h * 0.41, y + 0.23, z + 0.15],
          ],
          (t) => 0.055 * (1 - t),
          shade(brow, 1.43),
          4,
        );
      }
    if (a.freckles) {
      b.tag = 'head';
      for (let j = 0; j < a.freckles * 8; j++) {
        const x = h * (2.6 + 4.8 * (0.5 + 0.5 * sin(11 * j + h))),
          y = -2.09 + 0.69 * sin(4.37 * j + h);
        b.orb(x, y, Z(x, y) + 0.03, 0.057 + 0.041 * cos(j), 0.09, 0.049, shade(s, 0.58), 0, 7);
      }
    }
  }
  const line = (t) => -6.94 + 0.43 * t * t + 0.073 * G(t, 0.19);
  for (const upper of [false, true]) {
    b.tag = upper ? 'upper' : 'lower';
    b.grid(
      low ? 16 : 34,
      7,
      (u, v) => {
        let t = u * 2 - 1,
          x = t * 3.47,
          y = line(t) + (upper ? 0.58 + 0.25 * G(abs(t) - 0.28, 0.22) : -0.87) * v * (1 - t * t);
        return [
          x,
          y,
          Z(x, y) + 0.055 + (1 - t * t) * (0.26 * (1 - v) + 0.31 * sin(v * PI)),
          shade(lip, (upper ? 0.71 : 0.98) + 0.12 * sin(v * PI)),
        ];
      },
      lip,
      false,
      !upper,
    );
  }
  b.tag = 'mouth';
  b.tube(
    Array.from({ length: 25 }, (_, i) => {
      const t = i / 12 - 1,
        x = 3.47 * t,
        y = line(t);
      return [x, y, Z(x, y) + 0.1 + 0.27 * (1 - t * t)];
    }),
    (t) => 0.079 * sin(PI * t) ** 0.56,
    crease,
  );
  const g = b.geom();
  g.morphTargetsRelative = true;
  if (!low) {
    const pack = baked(a.freckles);
    if (pack && pack[0].count === b.tags.length) {
      g.morphAttributes.position = pack;
      return g;
    }
    prefetchFace(a.freckles, b.tags.length);
  }
  const attrs = morphs.map((key) => {
    const out = new T.Float32BufferAttribute(new Float32Array(b.xyz.length), 3);
    out.name = key;
    return out;
  });
  b.tags.forEach((tag, i) => {
    const x = b.xyz[i * 3],
      y = b.xyz[i * 3 + 1],
      z = b.xyz[i * 3 + 2],
      X = abs(x),
      h = Math.sign(x),
      f = smooth(z / 5),
      j = smooth((-y - 2) / 5),
      eye = tag === 'eye',
      brow = tag === 'brow',
      ear = tag === 'ear',
      mouth = ['mouth', 'lower', 'upper'].includes(tag),
      nose = tag === 'nose',
      hull = tag === 'head';
    const set = (k, a = 0, c = 0, d = 0) => {
      if (k >= 11 && (eye || brow || mouth)) d += Z(x + a, y + c) - Z(x, y);
      attrs[k].setXYZ(i, a, c, d);
    };
    set(0, x * 0.089 * smooth((9 - y) / 6));
    set(1, 0, y * 0.084 * smooth((10 - y) / 4));
    if (hull) {
      set(2, x * j * 0.154);
      set(3, 0, -1.31 * G(y + 7.7, 2.7) * smooth((X - 3) / 4));
      set(4, x * 0.23 * smooth((-y - 8) / 3));
      set(5, 0, -1.32 * smooth((-y - 8) / 3));
      set(6, 0, 0, 1.18 * G(y + 10.3, 1.61) * f);
      set(7, x * 0.086 * G(y + 2.71, 2.51));
      set(8, 0, 0, 0.77 * f * G(y + 2.78, 1.52) * G(X - 5.76, 2.3));
      set(9, x * 0.048 * G(y - 5.7, 2.8));
      set(10, 0, 0, 0.85 * G(y - 5.68, 1.96) * f);
    }
    if (eye) {
      set(11, (x - h * 4.01) * 0.2, (y - 0.3) * 0.12);
      set(12, h * 0.56);
      set(13, 0, (y - 0.31) * 0.22);
      set(14, 0, (X - 4.01) * 0.167);
      set(15, 0, 0.57);
    }
    if (brow) {
      set(16, 0, (y - 2.87 - 0.83 * sin(((X - 1.51) / 5.5) * PI * 0.97) + (0.21 * (X - 1.51)) / 5.5) * 0.52);
      set(17, 0, 0.73);
      set(18, 0, 0.65 * sin(((X - 1.51) * PI) / 5.5));
      set(19, (x - h * 4.18) * 0.19);
    }
    if (hull || nose) {
      let tip = f * G(x, 2.2) * G(y + 3.84, 1.49),
        bridge = G(x, 1.5) * G(y + 0.68, 2.4) * f;
      set(20, x * 0.37 * tip);
      set(21, 0, -0.78 * tip);
      set(22, 0, 0, tip);
      set(23, x * 0.48 * bridge);
      set(24, 0, 0, 0.76 * bridge);
      set(25, 0, 0.49 * tip * (z - 10.2));
    }
    if (mouth) {
      set(26, x * 0.18);
      set(27, 0, tag === 'upper' ? 0.38 * (y - line(x / 3.47)) : 0);
      set(28, 0, tag === 'lower' ? 0.42 * (y - line(x / 3.47)) : 0);
      set(29, 0, 0.62 * (x / 3.47) ** 2);
      set(30, 0, 0.66);
    }
    if (ear) {
      set(31, (x - h * 9.6) * 0.26, (y + 1) * 0.31);
      set(32, (x - h * 9) * 0.32, 0, (X - 9) * 0.51);
      set(33, 0, 1.15);
    }
  });
  g.morphAttributes.position = attrs;
  return g;
}
// Bake relative blend shapes into one buffer for WebGL (no texture-array allocation per citizen).
export function blend(g, values, preserve = false) {
  const pos = g.attributes.position;
  const src = pos.array;
  const out = preserve ? src.slice() : src;
  values.forEach((n, k) => {
    if (!n) return;
    let d = g.morphAttributes.position[k].array;
    for (let i = 0; i < out.length; i++) out[i] += (d[i] * n) / 100;
  });
  if (!preserve) {
    g.morphAttributes = {};
    g.computeVertexNormals();
    return g;
  }
  return out;
}

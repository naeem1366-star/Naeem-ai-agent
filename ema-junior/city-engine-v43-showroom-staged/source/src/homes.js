import { T, PI, TAU, Form, group, tint, mix } from './core.js';
import { colors, catalog } from '../shared/city.js';
export const enamel = 0xfff7de,
  glass = 0x285578,
  wood = 0xb7683e,
  ink = 0x37465d;
const pitch = 3.15;
export function shopfront(b, x, y, z, w, h, side = false, pot = false) {
  const box = (X, Y, Z, W, H, D, c) =>
    side ? b.box(x + Z, y + Y, z + X, D, H, W, c) : b.box(x + X, y + Y, z + Z, W, H, D, c);
  box(0, 0, 0.043, w + 0.22, h + 0.27, 0.169, enamel);
  box(0, 0, 0.151, w, h, 0.094, 0x324566);
  box(0, 0, 0.214, w - 0.13, h - 0.13, 0.067, 0x388bb4);
  box(0, -h * 0.2, 0.25, w - 0.155, h * 0.45, 0.02, glass);
  box(0, h * 0.39, 0.26, w - 0.139, 0.14, 0.015, 0x8ce5f6);
  box(0, 0, 0.284, 0.074, h, 0.068, enamel);
  box(0, 0.21, 0.283, w, 0.085, 0.069, enamel);
  box(0, -h * 0.5 - 0.107, 0.153, w + 0.45, 0.18, 0.51, enamel);
  if (pot) {
    box(0, -h * 0.5 - 0.124, 0.299, w + 0.063, 0.341, 0.451, 0xc56b45);
    box(0, -h * 0.5 + 0.088, 0.285, w + 0.11, 0.128, 0.493, 0xeb9e5a);
    for (let i = -2; i <= 2; i++) {
      const a = i * w * 0.188;
      const leaf = side ? [x + 0.3, y - h * 0.5 + 0.16, z + a] : [x + a, y - h * 0.5 + 0.16, z + 0.3];
      b.stone(...leaf, 0.24, 0.211, 0.22, i % 2 ? 0x45a04a : 0x94bf3d);
      b.ball(leaf[0], leaf[1] + 0.15, leaf[2] + 0.09, 0.141, 0.149, 0.14, i % 2 ? 0xff6884 : 0xffdc34);
    }
  }
}
function roof(b, x, y, z, w, d, c, detail) {
  const a = 0.51,
    r = w * 0.5 * Math.tan(a),
    span = (w * 0.5 + 0.42) / Math.cos(a);
  for (let s of [1, -1]) {
    b.poly(
      enamel,
      [x - w * 0.5, y, z + s * d * 0.5],
      [x + w * 0.5, y, z + s * d * 0.5],
      [x, y + r, z + s * d * 0.5],
    );
    b.box(x + s * (w * 0.25 + 0.21), y + r * 0.5 - 0.074, z, span, 0.41, d + 0.961, c, 0, 0, -a * s);
    for (let k of [-1, 1])
      b.box(
        x + s * (w * 0.25 + 0.21),
        y + r * 0.5 - 0.084,
        z + k * (d * 0.5 + 0.463),
        span + 0.093,
        0.43,
        0.186,
        enamel,
        0,
        0,
        -a * s,
      );
    b.box(x + s * (w * 0.5 + 0.352), y - 0.296, z, 0.291, 0.28, d + 1.147, tint(c, 0.65));
    if (detail)
      for (let j = 0; j < 7; j++) {
        const v = (w * 0.5 * (j + 0.54)) / 7;
        b.box(
          x + s * v,
          y + r - v * Math.tan(a) + 0.205,
          z,
          0.119,
          0.099,
          d + 0.838,
          mix(c, 0xffc688, 0.17),
          0,
          0,
          -a * s,
        );
      }
  }
  b.tube(x, y + r + 0.159, z, 0.258, 0.258, d + 1.014, 9, tint(c, 0.95), PI * 0.5);
  const h = y + r * 0.392;
  b.tube(x, h, z + d * 0.5 + 0.023, 0.586, 0.586, 0.214, 18, wood, PI / 2)
    .tube(x, h, z + d * 0.5 + 0.143, 0.474, 0.474, 0.11, 18, glass, PI / 2)
    .box(x, h, z + d * 0.5 + 0.219, 0.079, 0.94, 0.048, enamel)
    .box(x, h, z + d * 0.5 + 0.22, 0.941, 0.078, 0.069, enamel);
  b.box(x + w * 0.287, y + r * 0.77, z - d * 0.21, 0.93, r * 0.855, 1, 0xaf503a)
    .box(x + w * 0.287, y + r * 1.16, z - d * 0.21, 1.136, 0.24, 1.195, 0xf7bb86)
    .box(x + w * 0.287, y + r * 1.221, z - d * 0.21, 0.827, 0.21, 0.879, ink);
}
export function building(b, o, rich = true) {
  const { kind: k, levels: n } = o,
    W = catalog[k][1] * 2 - 1.56,
    D = catalog[k][2] * 2 - 1.47,
    C = new T.Color(colors[o.color]).getHex(),
    R = new T.Color(colors[o.roof]).getHex(),
    B = mix(C, 0xfffcf8, 0.32),
    h = n * pitch,
    shop = ['shop', 'cafe'].includes(k);
  b.box(0, 0.21, 0, W + 0.61, 0.41, D + 0.521, 0xc9afa2).box(0, h * 0.5 + 0.129, 0, W, h, D, C);
  for (let v of [-1, 1])
    for (let s of [-1, 1]) {
      b.box(v * (W * 0.5 - 0.101), h * 0.5, s * (D * 0.5 - 0.101), 0.316, h, 0.316, enamel);
      if (rich)
        for (let i = 0; i < 4; i++)
          b.box(v * (W * 0.5 - 0.211), 0.35 + i * 0.383, s * (D * 0.5 - 0.029), 0.595, 0.25, 0.222, B);
    }
  for (let i = 0; i < n; i++) {
    const Y = i * pitch + 1.726;
    b.box(0, Y + 1.377, 0, W + 0.312, 0.213, D + 0.29, enamel);
    for (const s of [-1, 1]) {
      shopfront(b, W * 0.326 * s, Y, D * 0.5, W * 0.207, 1.66, false, rich && i === 1);
      if (rich) shopfront(b, W * 0.326 * s, Y, -D * 0.5 - 0.34, W * 0.204, 1.68);
      shopfront(b, W * 0.5, Y, D * 0.257 * s, D * 0.255, 1.66, true);
      if (rich) shopfront(b, -W * 0.5 - 0.337, Y, D * 0.257 * s, D * 0.228, 1.66, true);
    }
    if (i > 0) {
      shopfront(b, 0, Y, D * 0.5, W * 0.211, 1.781);
      if (['tower', 'villa'].includes(k)) {
        b.box(0, Y - 1.306, D * 0.5 + 0.361, W * 0.75, 0.225, 0.823, enamel)
          .box(0, Y - 0.729, D * 0.5 + 0.705, W * 0.75, 0.63, 0.126, 0x53cbd9)
          .box(0, Y - 0.422, D * 0.5 + 0.705, W * 0.75, 0.089, 0.136, enamel);
      }
    }
  }
  const z = D / 2;
  b.box(0, 1.307, z + 0.042, 1.844, 2.544, 0.27, enamel)
    .box(0, 1.32, z + 0.2, 1.49, 2.42, 0.107, k === 'hospital' ? 0xee494b : glass)
    .box(0, 1.252, z + 0.27, 1.27, 2.24, 0.07, k === 'house' ? 0x168699 : R)
    .box(0, 1.836, z + 0.322, 0.956, 0.794, 0.02, 0x233d59)
    .box(0, 1.952, z + 0.347, 0.958, 0.087, 0.021, 0x70c4d9)
    .ball(0.487, 1.187, z + 0.342, 0.128, 0.123, 0.105, 0xffb841);
  b.box(0, 0.118, z + 0.511, 2.75, 0.243, 1.115, 0xe8c6a9).box(
    0,
    0.262,
    z + 0.426,
    2.398,
    0.193,
    0.887,
    enamel,
  );
  if (shop) {
    for (let j = 0; j < 11; j++)
      b.box(((j - 5) * W) / 11, 2.67, z + 0.37, W / 11 + 0.005, 0.186, 1.172, j % 2 ? enamel : R, 0.339).box(
        ((j - 5) * W) / 11,
        2.294,
        z + 0.89,
        W / 11,
        0.48,
        0.163,
        j % 2 ? enamel : R,
      );
  } else {
    b.box(0, 2.721, z + 0.362, 2.786, 0.22, 1.067, R, 0.169);
    for (const s of [-1, 1])
      b.box(s * 1.113, 1.977, z + 0.185, 0.198, 0.438, 0.264, 0xffc953).box(
        s * 1.113,
        2.213,
        z + 0.187,
        0.307,
        0.157,
        0.38,
        ink,
      );
  }
  if (k === 'castle') {
    for (const x of [-1, 1])
      for (const v of [-1, 1]) {
        const a = x * W * 0.45,
          g = v * D * 0.45;
        b.tube(a, h * 0.57, g, 1.18, 1.25, h * 1.14, 10, B)
          .tube(a, h * 1.14, g, 1.38, 1.28, 0.625, 10, enamel)
          .tube(a, h * 1.14 + 1.782, g, 0, 1.498, 3.3, 10, R)
          .ball(a, h * 1.14 + 3.51, g, 0.237, 0.24, 0.24, 0xffc748);
      }
    for (let j = -3; j <= 3; j++) b.box(j * 1.21, h + 0.52, D * 0.5, 0.695, 0.842, 0.387, B);
  } else if (o.style === 'gable') roof(b, 0, h + 0.124, 0, W, D, R, rich);
  else {
    b.box(0, h + 0.247, 0, W + 0.676, 0.487, D + 0.692, R).box(
      0,
      h + 0.532,
      0,
      W + 0.239,
      0.214,
      D + 0.264,
      enamel,
    );
    if (o.style === 'dome')
      b.ball(0, h + 0.38, 0, W * 0.474, W * 0.35, D * 0.473, R)
        .tube(0, h + W * 0.402, 0, 0.086, 0.132, 1.72, 8, 0xffbf28)
        .ball(0, h + W * 0.402 + 0.766, 0, 0.24, 0.232, 0.228, 0xffb526);
    else {
      b.box(-W * 0.17, h + 0.843, -0.87, 2.654, 0.857, 1.372, 0xcecbd0).box(
        -W * 0.17,
        h + 1.28,
        -0.87,
        2.762,
        0.147,
        1.536,
        ink,
      );
      if (k === 'villa') b.box(W * 0.287, h + 0.721, 0, W * 0.289, 0.214, D * 0.813, 0x29bddb);
    }
  }
  if (k === 'hospital')
    b.box(0, h + 1, z, 2.11, 0.732, 0.495, 0xff3444).box(0, h + 1, z, 0.732, 2.11, 0.495, 0xff3444);
  else if (k === 'gym') {
    // Distinct gym identity: illuminated sign and dumbbell silhouette.
    b.box(0, h + 1.12, z + 0.22, 3.2, 1.02, 0.36, 0x173b58)
      .box(0, h + 1.12, z + 0.42, 2.94, 0.78, 0.08, 0x35d5c6)
      .box(-0.88, h + 1.12, z + 0.49, 0.22, 0.78, 0.15, 0xf8ffff)
      .box(0.88, h + 1.12, z + 0.49, 0.22, 0.78, 0.15, 0xf8ffff)
      .box(0, h + 1.12, z + 0.49, 1.62, 0.16, 0.15, 0xf8ffff);
    for (const s of [-1, 1])
      b.box(s * 0.67, h + 1.12, z + 0.53, 0.18, 0.66, 0.16, 0xf8ffff);
  } else if (k === 'cafe') {
    b.box(0, h + 1.05, z + 0.19, 2.6, 0.92, 0.28, 0x8b3d72)
      .box(0, h + 1.05, z + 0.36, 2.34, 0.67, 0.08, 0xffd18a)
      .tube(0, h + 1.06, z + 0.48, 0.42, 0.42, 0.09, 14, 0x8b3d72);
  } else if (k === 'shop') {
    b.box(0, h + 1.05, z + 0.19, 2.7, 0.82, 0.28, 0x8c5c18)
      .box(0, h + 1.05, z + 0.36, 2.44, 0.58, 0.08, 0xffd75a)
      .box(0, h + 1.05, z + 0.43, 0.16, 0.4, 0.06, 0x8c5c18);
  }
  if (k === 'school' || k === 'library')
    b.tube(0, h + 0.915, z, 0.954, 0.954, 0.286, 14, ink, PI / 2)
      .tube(0, h + 0.915, z + 0.162, 0.815, 0.815, 0.136, 14, enamel, PI / 2)
      .box(0, h + 1.152, z + 0.251, 0.073, 0.576, 0.069, ink)
      .box(0.209, h + 0.898, z + 0.286, 0.472, 0.089, 0.057, ink, 0.1, 0, -0.294);
  // Architectural details make the remaining public and residential types readable at a glance.
  if (k === 'school') {
    b.box(0, h + 1.18, z + 0.19, 3.35, 0.94, 0.29, 0x285b91)
      .box(0, h + 1.18, z + 0.37, 3.08, 0.68, 0.08, 0x65b9ed)
      .box(-0.43, h + 1.13, z + 0.46, 0.72, 0.48, 0.08, 0xfff6df, 0, 0, -0.2)
      .box(0.43, h + 1.13, z + 0.46, 0.72, 0.48, 0.08, 0xfff6df, 0, 0, 0.2)
      .box(0, h + 0.66, z + 0.42, 3.72, 0.12, 0.54, 0xf3b84e);
    for (const x of [-W * 0.31, W * 0.31])
      b.box(x, 2.6, z + 0.08, 0.17, 1.9, 0.19, 0xffd26a);
  } else if (k === 'library') {
    b.box(0, h + 1.18, z + 0.19, 3.25, 0.94, 0.29, 0x493b71)
      .box(0, h + 1.18, z + 0.37, 2.98, 0.68, 0.08, 0xb59ae8)
      .box(-0.48, h + 1.18, z + 0.46, 0.25, 0.52, 0.1, 0xffe6a8)
      .box(-0.12, h + 1.18, z + 0.46, 0.25, 0.52, 0.1, 0x5a9ac9)
      .box(0.24, h + 1.18, z + 0.46, 0.25, 0.52, 0.1, 0xe87589)
      .box(0.59, h + 1.18, z + 0.46, 0.25, 0.52, 0.1, 0xffe6a8);
    for (let i=0;i<5;i++) b.box((i-2)*0.63, 2.3, z+0.12, 0.42, 0.92, 0.18, [0x5688bd,0xd18c52,0x68a88c,0xa27bce,0xe06f83][i]);
  } else if (k === 'tower') {
    for (let level=0;level<n;level++) {
      const yy=level*pitch+0.44;
      b.box(0,yy,z+0.05,W+0.28,0.12,0.22,0x8fe2ed)
        .box(-W*0.28,yy+0.66,z+0.06,0.11,0.92,0.12,0xe9fbff)
        .box(W*0.28,yy+0.66,z+0.06,0.11,0.92,0.12,0xe9fbff);
    }
    b.box(0,h+0.96,z+0.12,W*0.72,0.16,0.28,0x37c6cf);
  } else if (k === 'villa') {
    b.box(0,2.96,z+0.25,W*0.78,0.18,0.82,0xf5dfb9)
      .box(0,2.48,z+0.58,W*0.78,0.12,0.12,0xfff5df);
    for (let x=-2.2;x<=2.21;x+=0.55) b.box(x,2.7,z+0.69,0.08,0.52,0.08,0xfff5df);
    b.box(-W*0.33,h+0.9,z+0.12,0.55,0.5,0.55,0x4aa7a0);
  } else if (k === 'house') {
    b.box(-W*0.35,h+0.78,z+0.12,0.72,1.3,0.52,0x9a5945)
      .box(-W*0.35,h+1.48,z+0.12,0.91,0.16,0.66,0xffd6a0);
    for (const x of [-W*0.31,W*0.31]) {
      b.box(x,2.85,z+0.18,1.02,1.08,0.18,0x2d5872)
        .box(x,2.85,z+0.3,0.12,1.08,0.08,0xe8f4f6)
        .box(x,2.85,z+0.3,1.02,0.12,0.08,0xe8f4f6);
    }
  } else if (k === 'castle') {
    for (const x of [-W*0.38,W*0.38]) {
      b.box(x,h+1.6,z+0.14,0.18,2.5,0.18,0xf4e4c7)
        .box(x,h+2.86,z+0.14,0.72,0.15,0.72,0xf4e4c7)
        .box(x,h+3.45,z+0.14,0.08,1.15,0.08,0x7d4c99)
        .box(x+0.34,h+3.65,z+0.14,0.68,0.38,0.06,0xe4b84e);
    }
  }
  return b;
}

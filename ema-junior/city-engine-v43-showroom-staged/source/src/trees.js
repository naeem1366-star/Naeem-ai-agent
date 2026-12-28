import { T, Form, group, TAU, PI, texture, put, tint, vec, bright, random } from './core.js';
export const S = 54,
  edge = 8.5;
export function palm(b, x, z, h, v = 0) {
  const previous = b.surface;
  b.surface = 4;
  b.at(x, 0, z);
  let a = Math.cos(v) * 0.66;
  b.bar([0, -0.05, 0], [a * 0.7, h * 0.52, 0], 0.204, 0x684548, 7, 0.139).bar(
    [a * 0.7, h * 0.52, 0],
    [a, h, 0],
    0.143,
    0x81514a,
    7,
    0.111,
  );
  for (let k = 0; k < 12; k++) {
    const r = (TAU * k) / 12 + v,
      dx = Math.sin(r),
      dz = Math.cos(r),
      len = 2.83 + 0.28 * Math.sin(v + k),
      u = k % 2;
    const tone = [0x52a83b, 0x2e8b46, 0x208540, 0x93bd27][k % 4],
      p = (f, y, g = 0) => [a + len * f * dx + dz * g, h + y, len * f * dz - dx * g];
    const pt = [
      p(0, 0),
      p(0.26, 0.64 - u * 0.39),
      p(0.51, 0.81 - u * 0.82),
      p(0.79, 0.67 - u * 1.29),
      p(0.99, 0.168 - u * 1.66),
    ];
    for (let j = 0; j < 4; j++)
      for (let k of [-1, 1]) {
        const w = [0, 0.251, 0.388, 0.253, 0],
          w1 = w[j] * k,
          w2 = w[j + 1] * k,
          t = pt[j],
          e = pt[j + 1];
        b.poly(
          k === -1 ? tone : tint(tone, 0.76),
          t,
          e,
          [e[0] + dz * w2, e[1] - 0.12, e[2] - dx * w2],
          [t[0] + dz * w1, t[1] - 0.15, t[2] - dx * w1],
        );
      }
    b.bar(pt[0], pt[4], 0.018, tint(tone, 1.28), 5, 0.011);
  }
  b.at();
  b.surface = previous;
}
export function pine(b, x, z, h) {
  const previous = b.surface;
  b.surface = 4;
  b.at(x, 0, z);
  b.tube(0, 0.27 * h, 0, 0.104, 0.159, h * 0.55, 6, 0x57403e);
  for (let i = 0; i < 3; i++)
    b.tube(
      0,
      h * (0.42 + 0.178 * i),
      0,
      0.011,
      h * (0.267 - 0.041 * i),
      h * 0.514,
      7,
      [0x08785b, 0x139361, 0x3cb760][i],
      0,
      i,
    );
  b.at();
  b.surface = previous;
}

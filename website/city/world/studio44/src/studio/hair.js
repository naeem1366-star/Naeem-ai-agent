import { profile } from './face.js';
import { PI, TAU, sin, cos, max, min, abs, shade, smooth } from './mesh.js';
// Clumped guide strands follow hand-authored trajectories, not image cutouts.
export function haircut(b, k, color, hat) {
  const short = [0, 1, 9, 13, 17].includes(k),
    cap = hat != null && ![9, 14].includes(hat),
    c = shade(color, 0.81),
    capY = cap ? 9 : 15.43;
  const lock = (p, r, n = 15, thick = 0.66) => {
    const L = (t) => r * (0.29 + 0.76 * sin(PI * t) ** 0.58) * (1 - 0.49 * t);
    b.tube(p, L, color, 10, n, thick);
    if (!b.low) {
      for (let j = -1; j < 2; j++) {
        const q = p.map(([x, y, z], i) => {
          const s = L(i / (p.length - 1));
          return [x + j * s * 0.37, y + (y > 11 ? s * 0.58 : 0), z + Math.sign(z + 1) * s * thick * 0.85];
        });
        b.tube(q, (t) => r * 0.069 * sin(PI * t) ** 0.56, shade(color, 1.21 + j * 0.16), 5, n);
      }
    }
  };
  const curl = (x, y, z, r) => {
    b.orb(x, y, z, r, r * 0.96, r, shade(color, 1 + 0.17 * sin(x + y)), 0, 10);
    if (!b.low) {
      let t = Math.atan2(x, z);
      b.tube(
        Array.from({ length: 12 }, (_, j) => {
          let a = j * 0.55;
          return [
            x + r * (0.65 * cos(a) * cos(t) + 0.81 * sin(t)),
            y + r * 0.67 * sin(a),
            z + r * (0.8 * cos(t) - 0.65 * cos(a) * sin(t)),
          ];
        }),
        0.17,
        shade(color, 1.37),
        5,
      );
    }
  };
  const base = (t) => {
    const front = smooth((cos(t) - 0.35) / 0.33);
    return (short ? -4.6 : -7.8) + front * (short ? 11.66 : 14.92) + 1.61 * sin(t) ** 2 + 0.24 * sin(t * 9);
  };
  b.grid(
    b.low ? 24 : 60,
    14,
    (u, v) => {
      const t = TAU * u,
        Y = base(t),
        q = 1.535 * v,
        y = Y + (capY - Y) * sin(q);
      const [w, d, z] = profile(y * 0.939),
        R = 1.072 + 0.025 * sin(t * 27 + 3 * v);
      return [
        w * sin(t) * R,
        y,
        z + Math.sign(cos(t)) * d * abs(cos(t)) ** (cos(t) > 0 ? 0.76 : 1) * R,
        shade(c, 0.8 + 0.32 * v + 0.16 * cos(t * 28)),
      ];
    },
    color,
  );
  if (!cap) {
    b.orb(0, 11.1, -1.6, 8.62, 4.51, 9.6, c);
    if (k === 3 || k === 16) {
      let N = k === 16 ? 94 : 68;
      for (let j = 0; j < N; j++) {
        let u = j / N,
          A = j * 2.4,
          R = Math.sqrt(1 - u * u),
          x = sin(A) * R * 10,
          z = cos(A) * R * 11;
        curl(x, 5 + 10 * u + 0.21 * cos(j), z - 1.1, (k === 3 ? 1.85 : 3.42) + 0.4 * sin(7 * j));
      }
    } else if (k === 13) {
      for (let j = 0; j < 26; j++) {
        const a = j * 2.4,
          r = 8 * Math.sqrt(j / 26),
          x = r * sin(a),
          z = r * cos(a);
        lock(
          [
            [x, 9, z],
            [x, 14, z],
            [x * 0.8 + 1.5, 16 + 3 * sin(j), z - 4],
          ],
          2.9,
          7,
        );
      }
    } else if (k !== 0) {
      for (let j = -6; j <= 6; j++) {
        const s = j / 6,
          h = s < 0 ? -1 : 1,
          x = s * 8.3,
          A = abs(s);
        if (k === 2 || k === 10) {
          lock(
            [
              [x * 0.48, 13, -2],
              [x, 13 - A, 6],
              [x, 9 - A, 9.7 - 3 * A * A],
              [x * 1.1, 4.35 + sin(j) * 0.52, 10 - 4 * A * A],
            ],
            2.12,
          );
        } else if ([1, 17, 9].includes(k)) {
          const q = k === 9 ? 3.8 : k === 17 ? -1 : 1;
          lock(
            [
              [x * 0.61, 11, -5],
              [x * 0.94 - 2, 14.9 + q - A * 3, 1],
              [x + 1.31, 11.67 + q - A * 3, 8 - 3 * A],
              [x * 0.63 + 4.7, 7.93 + q - s * 2.6, 9.24 - 3 * s],
            ],
            2.94,
            16,
          );
        } else if ([4, 5, 8, 15, 18].includes(k))
          lock(
            [
              [x, 7.01 - A, 9.08 - 3 * A * A],
              [x * 1.15, 12 - 3 * A, 6],
              [x * 0.8, 15.27 - A * 2, -2],
              [x * 0.48, 10, -10],
            ],
            1.66,
          );
        else
          lock(
            [
              [x * 0.19, 14.22, 3],
              [h * (2.8 + 4 * A), 12.06 + A, 9.7 - A * 6],
              [h * (7.15 + 3 * A), 7.6, 8.85 - A * 6],
              [h * (8.71 + 1.77 * A), 1 - A * 5, 6 - A * 6],
            ],
            2.73,
          );
      }
    }
  }
  const braid = (x, y, z, h) => {
    for (let i = 0; i < 10; i++) {
      const r = 2.54 - i * 0.128;
      b.orb(
        x + h * i * 0.24 + cos(i * PI) * 0.74,
        y - 2.39 * i,
        z + 0.41 * sin(i),
        r,
        2.6,
        r,
        color,
        h * 0.6 * (i % 2 ? 1 : -1),
        12,
      );
    }
    b.orb(x + h * 2.4, y - 23, z, 1.56, 0.78, 1.85, 0xe99645);
    lock(
      [
        [x + h * 2.4, y - 23, z],
        [x + h * 2.8, y - 25, z],
        [x + h * 1.51, y - 28, z],
      ],
      1.92,
    );
  };
  if ([4, 12].includes(k)) {
    b.orb(0, 8, -11, 4, 3, 3.7, 0xe19d31);
    for (let j = -3; j <= 3; j++)
      lock(
        [
          [0, 9, -12],
          [j * 1.31, 7, -16.5],
          [j * 1.45, -5, -16],
          [j * 1.8, -22 + abs(j), -12],
        ],
        3.16,
      );
  }
  if ([5, 15].includes(k) && !cap)
    for (let h of k === 5 ? [-1, 1] : [0]) {
      b.orb(9 * h, 15 - abs(h) * 3, -4, 5.5, 5.42, 5.2, color);
      for (let i = -2; i <= 2; i++)
        b.orb(
          9 * h + i * 1.8,
          15 - abs(h) * 3,
          -4,
          1.94,
          5.57 - abs(i) * 0.57,
          5.45 - abs(i) * 0.67,
          shade(color, 1 + 0.1 * i),
          -0.46,
          14,
        );
    }
  if (k === 8) for (let h of [-1, 1]) braid(8.65 * h, -2, -5.4, h);
  if (k === 18) braid(0, -1, -11.4, 0);
  if ([6, 7, 10, 11, 12, 14, 19].includes(k)) {
    const length = { 6: 23, 7: 32, 10: 11, 11: 28, 12: 19, 14: 15, 19: 35 }[k];
    for (let j = -9; j <= 9; j++) {
      const t = (j * 1.99) / 9,
        x = sin(t) * 10.28,
        z = -cos(t) * 11.16 - 1.9,
        p = [];
      for (let l = 0; l < 8; l++) {
        let u = l / 7,
          wave = [6, 11, 19].includes(k)
            ? sin(l * (k === 11 ? 3 : 1.75) + j * 0.36) * (k === 19 ? 2.71 : 1.53)
            : 0;
        p.push([
          x * (1.02 + u * 0.18) + wave,
          7 - u * (length + 7) + 0.69 * sin(j * 12) * u,
          z - 2 * u + wave * 0.43 + (abs(j) > 7 ? u * 5 : 0),
        ]);
      }
      lock(p, k === 11 ? 2.05 : 2.62, 22, 0.85);
      if (k === 11) for (let r = 2; r < 8; r++) curl(...p[r], 1.68);
    }
  }
}

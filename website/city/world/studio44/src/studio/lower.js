import { sin, cos, PI, smooth, shade, tint, max, mix } from './mesh.js';
// Hem, ankle/knee/thigh ease, and cut details in centimetres.
const cuts = [
  [11, 5.8, 6.5, 8, 'welt'],
  [10, 4.4, 7, 8.4, 'rib'],
  [11, 6.3, 7.11, 8.61, 'cargo'],
  [9, 6.5, 6.7, 7.61, 'crease'],
  [18, 5.7, 6.6, 8, 'roll'],
  [12, 6.9, 7.4, 8.7, 'pad'],
  [9, 7.87, 8, 9.33, 'wide'],
  [9, 4.35, 5.98, 7.4, 'stirrup'],
  [8, 9.44, 5.9, 7.61, 'flare'],
  [20, 9.61, 9.41, 8.48, 'pleat'],
  [12, 6.24, 6.52, 8.33, 'tool'],
  [13, 7.27, 7.38, 8.3, 'pleat'],
  [12, 4.24, 6.2, 7.99, 'boot'],
  [10, 5.43, 6.6, 7.84, 'tape'],
  [16, 6.75, 7.34, 8.24, 'roll'],
  [40, 7.3, 7.59, 8.32, 'bermuda'],
  [11, 5.41, 6.41, 7.9, 'racing'],
  [19, 5.9, 7.08, 8.6, 'cargo'],
  [10, 4.56, 6.04, 9.5, 'rider'],
  [12, 5.89, 7.02, 8.65, 'belt'],
];
const styles = [
  [6, 16, 2.5, 4, 'court'],
  [6.4, 20, 3.6, 5, 'high'],
  [5.8, 14, 3.3, 4, 'runner'],
  [6, 13, 2.6, 0, 'loafer'],
  [6.15, 24, 2.8, 6, 'canvas'],
  [6.59, 15, 3.75, 3, 'skate'],
  [6.52, 21, 3.8, 5, 'trek'],
  [6.71, 33, 3.1, 0, 'rain'],
  [5.72, 13, 1.9, 4, 'stud'],
  [6.44, 15, 2.97, 4, 'tennis'],
  [6.87, 29, 4, 8, 'trek'],
  [6.1, 15, 3, 2, 'strap'],
  [5.57, 13, 2.87, 3, 'mesh'],
  [5.9, 14, 2.8, 0, 'buckle'],
  [6, 14, 2.85, 3, 'oxford'],
  [6.7, 26, 4, 6, 'combat'],
  [5.8, 15, 2.01, 4, 'indoor'],
  [5.72, 22, 3.2, 0, 'knit'],
  [6.54, 17, 5.51, 3, 'platform'],
  [6, 17, 3.41, 5, 'wing'],
];
const ivory = 0xf6f0db,
  ink = 0x232c44;
export function trousers(b, S, i, c) {
  const [hem, ankle, knee, thigh, style] = cuts[i],
    dim = shade(c, 0.58),
    bright = tint(c, ivory, 0.31),
    T = S.thigh,
    L = S.leg;
  b.part = 0;
  b.loft(
    [
      [-11, 13.5, 9.6],
      [-6, 16.1, 10.06],
      [1, 15.47, 9.36],
      [7, 14.87, 9.52],
    ].map(([y, w, d]) => [S.hip + y, w * T, d * T]),
    c,
    24,
  );
  b.loft(
    [
      [S.hip, 15.8 * T, 9.8 * T],
      [S.hip + 4, 15.25 * T, 9.83 * T],
    ],
    dim,
    22,
  );
  for (const h of [-1, 1]) {
    b.part = S.lower(h);
    const x = S.lx * h,
      Y = (y) => 8 + (y - 8) * L;
    const row = (y, r, q) => [Y(y), r * T, r * 1.12 * T, x, 0, q ?? c];
    const rows = [
      row(hem, ankle),
      row(hem + 1.7, ankle + 0.23),
      row(hem + 3, ankle - 0.1),
      row(hem + 4.12, ankle + 0.31),
    ];
    if (hem < 32) rows.push(row(30, (ankle + knee) * 0.5 + 0.58), row(39, knee + 0.15), row(41, knee - 0.25));
    rows.push(
      row(45, knee + 0.26),
      row(48, knee),
      row(52, knee + 0.68),
      row(66, thigh),
      row(75, thigh + 0.11),
      row(82, thigh),
    );
    b.loft(rows, c, 22, 0.95, (X, y, Z, C, t) => {
      let f = style === 'pleat' ? 1 + 0.058 * sin(t * 7) : 1;
      return [x + (X - x) * f, y, Z * f, C];
    });
    if (['rib', 'roll', 'boot', 'cargo', 'bermuda'].includes(style))
      b.loft([row(hem, ankle + 0.42, dim), row(hem + 4, ankle + 0.68, bright)], c, 20);
    if (['pad', 'boot', 'racing', 'rider'].includes(style)) {
      b.orb(x, Y(44), knee * T, 5.21, 7.16, 2.12, dim, 0, 16, 0.53);
      for (let n = -1; n <= 1; n++) b.orb(x, Y(44) + n * 2.45, knee * T + 2, 4.51, 0.43, 0.32, bright);
    }
    if (['tool', 'cargo', 'belt', 'rider'].includes(style)) {
      let X = x + h * thigh * T;
      b.orb(X, Y(63), 0, 2.41, 6.91, 6.3, dim, 0, 16, 0.28);
      b.orb(X + h, Y(68), 0, 2.21, 2, 6.9, bright, 0, 12, 0.46);
      b.orb(X + 3 * h, Y(67), 0, 0.69, 0.75, 0.75, ivory);
    }
    if (['stirrup', 'tape', 'racing', 'welt', 'crease', 'tool'].includes(style))
      for (let m of style === 'tape' ? [-1, 1] : [0])
        b.tube(
          rows.map(([y, w, d]) => (style === 'crease' ? [x, y, d] : [x + h * w, y, m * 1.24])),
          style === 'tape' ? 0.67 : 0.43,
          ['tape', 'racing'].includes(style) ? ivory : bright,
        );
    if (hem >= 16)
      b.loft(
        [
          row(7, 3.9, ivory),
          row(25, 4.91, ivory),
          row(26, 5, ink),
          row(27.6, 5, ivory),
          row(45, 5.32, ivory),
        ],
        ivory,
      );
  }
}
export function shoes(b, S, i, c) {
  const [w, H, d, n, type] = styles[i],
    dim = shade(c, 0.52),
    top = tint(c, ivory, 0.43),
    sole = ['trek', 'combat', 'loafer', 'oxford'].includes(type) ? ink : ivory;
  for (const h of [-1, 1]) {
    b.part = S.foot(h);
    let x = h * S.lx;
    const row = (y, r, z, a, col) => [y, w * r, z, x, a, col];
    b.loft(
      [
        row(0.04, 0.9, 11.8, 4, ink),
        row(0.59, 1.03, 12.8, 4, ink),
        row(d - 0.46, 1.053, 12.78, 4, sole),
        row(d, 1.05, 12.48, 4, sole),
      ],
      sole,
      24,
      0.68,
    );
    b.loft(
      [
        row(d, 1.04, 12.49, 4),
        row(d + 2, 0.999, 12.16, 4),
        row(d + 4.1, 0.97, 11.84, 4),
        row(d + 5.7, 0.94, 10.54, 2.94),
        row(d + 8, 0.91, 7.31, 0.29),
        row(H, 0.91, 6.72, -0.55),
        row(H + 0.5, 0.65, 5.4, -0.56),
      ],
      c,
      24,
      0.73,
    );
    b.loft(
      [row(H - 1.68, 0.941, 7.34, -0.51), row(H, 0.977, 7.41, -0.55), row(H + 0.59, 0.658, 5.4, -0.57)],
      dim,
      24,
      0.78,
    );
    b.orb(x, d + 3.85, 13.38, w * 0.86, 1.48, 3.55, type === 'canvas' ? ivory : top, 0, 14, 0.65);
    for (let j = 0; j < n; j++) {
      let y = d + 6.24 + j * 1.04,
        z = max(6.54, 12.51 - j * 1.74);
      b.tube(
        [
          [x - 3.51, y - 0.41, z - 0.64],
          [x, y, z],
          [x + 3.51, y + 0.33, z - 0.64],
        ],
        type === 'strap' ? 1 : 0.36,
        type === 'oxford' ? dim : ivory,
        6,
        5,
      );
    }
    if (type === 'buckle' || type === 'loafer')
      b.orb(x, 9.73, 10, 4.82, 1.41, 1.71, type === 'buckle' ? 0xefac4b : dim);
    if (['runner', 'high', 'wing', 'trek', 'mesh'].includes(type))
      for (let j = 0; j < (type === 'wing' ? 3 : 2); j++)
        b.tube(
          [
            [x + h * w, d + 2, 7 - 3 * j],
            [x + h * w, d + 3.5, 4 - j * 3],
            [x + h * w, d + 6, 2 - j * 3],
          ],
          0.79,
          ivory,
        );
    if (['stud', 'trek', 'combat'].includes(type))
      for (let j = -1; j < 4; j++) b.orb(x, 0.59, j * 4, w + 0.5, 0.69, 1.13, ink, 0, 10, 0.4);
  }
}

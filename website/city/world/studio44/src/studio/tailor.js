import { PI, TAU, cos, sin, smooth, mix, min, max, abs, shade, tint } from './mesh.js';
// Each pattern: hem elevation, sleeve length, ease, collar, structural trim.
const patterns = {
  tee: [
    [82, 18, 0, 'round', 'patch'],
    [85, 16, 0, 'v', 'chevron'],
    [83, 21, 0.6, 'polo', 'placket'],
    [81, 27, 1, 'round', 'raglan'],
    [84, 23, 0.4, 'v', 'buttons'],
    [80, 51, 0.2, 'turtle', 'rib'],
    [82, 30, 1.5, 'boat', 'stripes'],
    [83, 52, 0.15, 'round', 'twin'],
    [79, 50, 0.6, 'polo', 'buttons'],
    [78, 17, 1.3, 'boat', 'flare'],
    [85, 24, 0.1, 'polo', 'tie'],
    [72, 45, 1.5, 'stand', 'placket'],
    [83, 9, 1, 'v', 'vest'],
    [82, 18, 1.6, 'sail', 'tie'],
    [86, 15, 0.3, 'polo', 'rib'],
    [81, 25, 1.5, 'round', 'double'],
    [77, 32, 2.3, 'boat', 'patch'],
    [83, 42, 0.4, 'stand', 'zip'],
    [81, 33, 1, 'stand', 'twin'],
    [81, 49, 0.4, 'polo', 'bow'],
  ],
  sweat: [
    [81, 52, 1.8, 'hood', 'chevron'],
    [82, 50, 1.6, 'round', 'varsity'],
    [85, 48, 0.85, 'stand', 'raglan'],
    [81, 51, 1.33, 'turtle', 'zip'],
    [78, 53, 2.13, 'hood', 'pouch'],
    [80, 49, 2.44, 'boat', 'puff'],
    [84, 40, 0.82, 'turtle', 'twin'],
    [80, 51, 1.44, 'hood', 'zip'],
    [83, 50, 1.12, 'sail', 'placket'],
    [79, 34, 1.98, 'hood', 'double'],
    [82, 51, 2.28, 'hood', 'puff'],
    [76, 47, 1.77, 'stand', 'cargo'],
    [78, 50, 1.45, 'hood', 'toggle'],
    [72, 53, 2.21, 'hood', 'buttons'],
    [80, 46, 1.94, 'turtle', 'stripes'],
  ],
  coat: [
    [80, 50, 2, 'stand', 'varsity'],
    [82, 48, 1.54, 'polo', 'twin'],
    [83, 51, 2.3, 'fur', 'zip'],
    [62, 52, 2.8, 'lapel', 'belt'],
    [81, 10, 2.3, 'stand', 'cargo'],
    [78, 49, 1.03, 'lapel', 'buttons'],
    [76, 50, 1.66, 'hood', 'twin'],
    [77, 51, 2.65, 'stand', 'puffer'],
    [74, 52, 2.17, 'lapel', 'doubleRow'],
    [82, 47, 1.43, 'stand', 'diagonal'],
    [57, 51, 2.36, 'fur', 'doubleRow'],
    [73, 48, 1.9, 'polo', 'cargo'],
    [68, 24, 3.18, 'stand', 'flare'],
    [67, 53, 3, 'hood', 'puffer'],
    [65, 49, 1.84, 'lapel', 'toggle'],
  ],
};
const cream = 0xf3ede0,
  ink = 0x1d263e,
  gold = 0xffbd54;
export function upper(b, S, slot, i, c) {
  const [hem, len, e, neck, detail] = patterns[slot][i],
    coat = slot === 'coat',
    sweat = slot === 'sweat',
    dim = shade(c, 0.62),
    trim = tint(c, cream, 0.71),
    s = S.s,
    tor = S.t,
    wide = S.w,
    arm = S.arm;
  const Y = (y) => S.hip + (y - 86) * tor,
    shoulder = S.shoulder,
    hood = neck === 'hood',
    long = hem < 73;
  const W = (y) => {
    let w =
      y > 126
        ? mix(18 * s, 7, (y - 126) / 10)
        : y > 112
          ? mix(16 * wide, 18 * s, (y - 112) / 14)
          : y > 96
            ? mix(13.8 * wide, 16 * wide, (y - 96) / 16)
            : 14.4 * wide + max(0, 96 - y) * (long ? 0.26 : 0.088);
    return w + e + (detail === 'flare' ? 8 * smooth((105 - y) / 28) : 0);
  };
  const D = (y) =>
    (y > 126
      ? mix(10, 6, (y - 126) / 10)
      : y > 115
        ? 10
        : y > 98
          ? 9 + (y - 98) / 17
          : 9.8 + (long ? 0.16 : 0.053) * (98 - y)) *
      wide +
    e * 0.66;
  const panel = (x, y, w, h, z, col, r = 0) => b.orb(x, Y(y), z, w, h * tor, 0.53, col, r, 14, 0.24);
  const front = (x, y) => D(y) * Math.sqrt(max(0, 1 - (x / W(y)) ** 2)) + 0.5;
  function shell(a, end, steps, col, expand = 0) {
    let rows = [];
    for (let j = 0; j <= steps; j++) {
      let y = mix(a, end, j / steps),
        fold = 0.26 * sin(y * 2) * smooth((106 - y) / 15);
      if (detail === 'puffer') fold += 1.71 * abs(sin((PI * (y - a)) / 8));
      rows.push([Y(y), W(y) + expand + fold, D(y) + expand + fold, 0, 0]);
    }
    b.loft(rows, col, 32, 0.95, (x, y, z, C, t, j) => {
      let h = mix(a, end, j / steps),
        A = abs(Math.atan2(x, z));
      let stripe = detail === 'stripes' && j % 6 < 2;
      return [
        x,
        y,
        z + 0.23 * sin(t * 8 + y * 0.18) * smooth((122 - h) / 18),
        stripe ? cream : coat && A < 0.16 ? ink : C,
      ];
    });
  }
  b.part = (x, y) =>
    long && y < S.hip ? [0, x < 0 ? 3 : 9, smooth((S.hip - y) / 31) * 0.64] : S.trunk(x, y);
  shell(hem, 136, detail === 'puffer' ? 48 : b.low ? 12 : 28, c);
  shell(hem - 0.15, hem + 2.51, 2, sweat ? dim : trim, 0.39);
  if (detail === 'chevron')
    for (const h of [-1, 1])
      for (const [width, color, offset] of [
        [2.04, cream, 0],
        [0.54, dim, -3.78],
      ])
        b.grid(
          17,
          1,
          (u, v) => {
            const x = h * 14 * u,
              y = 109 + 7 * u + width * (v * 2 - 1) + offset;
            return [x, Y(y), front(x, y) + 0.32];
          },
          color,
          false,
          h < 0,
        );
  const C = neck === 'round' ? dim : trim;
  b.loft(
    [
      [Y(131), 12, 8.6, 0, 0, c],
      [Y(135.7), 7.28 + e, 6.99 + e * 0.62, 0, 0, c],
      [Y(136.2), 5.72, 5.13],
    ],
    c,
    28,
  );
  if (['stand', 'turtle', 'fur'].includes(neck))
    b.loft(
      [
        [Y(133), 9.32, 9],
        [Y(136), 8.58, 8.61],
        [Y(neck === 'turtle' ? 140 : 138.5), 7.78, 7.49],
        [Y(neck === 'turtle' ? 140.1 : 138.58), 5.52, 5.51],
      ],
      neck === 'fur' ? cream : dim,
      26,
    );
  else
    b.loft(
      [
        [Y(135.2), neck === 'boat' ? 11 : 8.5, 8.3],
        [Y(136.5), 7.89, 7.46],
        [Y(136.7), 5.26, 5.23],
      ],
      C,
      30,
    );
  if (hood) {
    b.orb(0, Y(130), -8.44, 16.5, 10.93, 8.12, dim, 0, 20);
    b.orb(0, Y(136), -7, 14.91, 7.21, 7.5, c, 0, 20);
  }
  if (coat || ['buttons', 'zip', 'placket', 'diagonal'].includes(detail)) {
    let lower = coat || detail === 'buttons' ? hem + 1 : 109,
      off = detail === 'diagonal' ? 7 : 0;
    b.tube(
      Array.from({ length: 14 }, (_, j) => {
        let y = mix(lower, 135, j / 13);
        return [(off * j) / 13, Y(y), front((off * j) / 13, y) + 0.23];
      }),
      coat ? 0.61 : 0.4,
      detail === 'zip' ? cream : dim,
    );
    if (detail === 'placket' || detail === 'buttons')
      for (let y = lower + 4; y < 130; y += 8) b.orb(0, Y(y), front(0, y) + 1, 0.73, 0.73, 0.4, cream);
  }
  if (detail === 'pouch' || (sweat && hood)) {
    panel(0, 94, 11.13, 5.71, D(94) + 0.49, dim);
    panel(0, 97, 8.76, 4.61, D(96) + 0.54, c);
  }
  if (detail === 'belt') shell(92, 96, 3, dim, 1.01);
  if (detail === 'puffer') for (let y = hem + 8; y < 132; y += 8) shell(y - 0.13, y + 0.13, 1, dim, 0.28);
  for (const h of [-1, 1]) {
    b.part = S.trunk;
    if (hood) {
      b.tube(
        [
          [h * 9, Y(137), -5],
          [h * 10, Y(135), 5],
          [h * 5, Y(131), 10],
          [h * 2, Y(130), 10.6],
        ],
        2.8,
        c,
        10,
        12,
      );
      b.tube(
        [
          [h * 4, Y(131), 12],
          [h * 4.13, Y(123), D(123) + 1.69],
          [h * 4.54, Y(116 + h), D(116) + 1],
        ],
        0.29,
        cream,
        7,
        10,
      );
      b.orb(h * 4.54, Y(116 + h), D(116) + 1, 0.46, 0.97, 0.39, gold);
    }
    if (['lapel', 'polo', 'v', 'sail'].includes(neck)) {
      let lap = neck === 'lapel',
        end = lap ? 109 : neck === 'polo' ? 127 : 121;
      b.tube(
        [
          [h * 6, Y(135), 7],
          [h * (lap ? 9 : 6), Y(130), 9.65],
          [0, Y(end), D(end) + 1.15],
        ],
        lap ? 1.98 : neck === 'v' ? 0.79 : 1.45,
        neck === 'v' ? dim : trim,
        8,
        6,
        0.52,
      );
      if (lap || neck === 'polo') panel(h * 5.4, 130, 2.92, 5.65, D(130) + 0.65, trim, h * 0.52);
    }
    if (detail === 'doubleRow' || detail === 'toggle')
      for (let y = 90; y <= 122; y += 10)
        b.orb(h * 5, Y(y), front(5, y) + 0.41, detail === 'toggle' ? 2.4 : 1, 0.92, 0.8, gold, 0, 10, 0.44);
    if (detail === 'tie' || detail === 'bow')
      b.orb(h * 1.47, Y(128), D(128) + 1.15, 2.56, 1.85, 1, 0x983153, -h * 0.57);
    if (detail === 'tie') panel(0, 117, 1.85, 10.2, D(117) + 1.1, 0xa12f52);
    if ((detail === 'patch' && h === 1) || ['twin', 'cargo', 'varsity'].includes(detail)) {
      let x = h * 7.3;
      panel(x, 115, 4.21, 4.178, front(x, 115), dim);
      panel(x, 118, 4.4, 1.38, front(x, 115) + 0.39, trim);
      b.orb(x, Y(117.8), front(x, 115) + 1, 0.48, 0.48, 0.39, gold);
    }
    if (coat || detail === 'cargo' || detail === 'raglan')
      panel(h * 10, 96, 1.37, 5.36, front(10, 96) + 0.54, trim, -h * 0.45);
    // Sleeves and their bindings follow the upper/lower arm weights at the elbow.
    b.part = S.upper(h);
    const A = shoulder,
      style = detail === 'varsity' || detail === 'raglan' ? cream : c;
    function sleeve(distance, w) {
      let y = A - distance * arm;
      return [y, w * S.thick, w * 1.09 * S.thick, S.ax(h, y), 0.4];
    }
    const R = 5.95 + e * 0.6,
      L = detail === 'puff' ? 1.8 : 1;
    const rows = [
      sleeve(len, (len > 40 ? 4.09 : 5.71) + e * 0.6),
      sleeve(len - 2, (len > 40 ? 4.45 : 5.81) + e * 0.61),
      sleeve(len - 4, (len > 40 ? 5.14 : 5.9) * L + e * 0.63),
    ];
    if (len > 32) rows.push(sleeve(29, 5.62 + e * 0.6), sleeve(27, 5.32 + e * 0.5), sleeve(25, R));
    if (len > 15) rows.push(sleeve(10, R));
    rows.push(sleeve(2, R), sleeve(-2, R * 0.91), sleeve(-4.81, R * 0.64), sleeve(-6.11, 0.05));
    b.loft(rows, style, 20);
    const end = (len > 40 ? 4.41 : 5.97) + e * 0.63;
    b.loft([sleeve(len + 0.29, end), sleeve(len - 2.19, end + 0.34)], detail === 'varsity' ? dim : trim, 20);
    if (['rib', 'varsity', 'puffer', 'double'].includes(detail))
      b.loft([sleeve(len - 3.11, end + 0.84), sleeve(len - 4.39, end + 0.85)], ink);
    if (detail === 'double' || detail === 'vest')
      b.loft([sleeve(52, 3.79), sleeve(38, 4.78), sleeve(27, 5.04), sleeve(len - 2, 5.6)], cream);
  }
}

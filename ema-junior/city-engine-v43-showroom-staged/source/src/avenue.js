import { plaza } from './dealership.js';
import { T, Form, bright, group, texture, PI, TAU } from './core.js';
import { palm, pine } from './trees.js';
import { bench, broad, flowers, lamp } from './props.js';
import { site } from '../shared/district.js';
import { fa } from '../shared/city.js';
const cream = 0xfff7e6,
  navy = 0x242848,
  blue = 0x388bb4,
  leaf = 0x41983f,
  gold = 0xffc540,
  teal = 0x0fbda0;
function signage(g, text, x, y, z, w) {
  if (!globalThis.document?.fonts) return;
  const tex = texture(640, 128, (ctx, a, b) => {
    ctx.fillStyle = '#202548';
    ctx.fillRect(0, 0, a, b);
    ctx.fillStyle = '#fff9e9';
    ctx.font = '850 73px Vazirmatn, sans-serif';
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, a / 2, 70, 605);
  });
  const tag = new T.Mesh(new T.PlaneGeometry(w, w / 5), new T.MeshBasicMaterial({ map: tex }));
  tag.position.set(x, y, z);
  g.add(tag);
}
function emblem(b, k, c) {
  if (k === 'university') {
    b.ball(0, 0, 0, 1.12, 1.12, 1.12, 0x64ebc0);
    for (let j = 0; j < 24; j++) {
      const a = (j * TAU) / 24,
        d = ((j + 1) * TAU) / 24;
      b.bar(
        [1.97 * Math.cos(a), 0.76 * Math.cos(a), 1.76 * Math.sin(a)],
        [1.97 * Math.cos(d), 0.76 * Math.cos(d), 1.76 * Math.sin(d)],
        0.095,
        gold,
      );
    }
    b.star(1.65, 1.95, 0, 0.49, 0.15, cream);
  } else if (k === 'bank') {
    b.tube(0, 0, 0, 1.57, 1.57, 0.5, 24, gold, PI / 2)
      .tube(0, 0, 0.29, 1.23, 1.23, 0.16, 22, 0xef8d13, PI / 2)
      .star(0, 0, 0.4, 0.96, 0.18, cream);
  } else if (k === 'clinic' || k === 'fire') {
    b.tube(0, 0, 0, 1.57, 1.57, 0.45, 24, cream, PI / 2)
      .soft(0, 0, 0.36, 2.21, 0.73, 0.19, c)
      .soft(0, 0, 0.36, 0.73, 2.21, 0.2, c);
  } else if (k === 'garden' || k === 'hall') {
    b.bar([0, -1, 0], [0, 1, 0], 0.14, leaf);
    for (let i of [-1, 1])
      b.ball(0.76 * i, 0.5 * i + 0.46, 0, 0.92, 0.46, 0.46, i > 0 ? 0x9cdd45 : 0x0fb575, 0, 0, i * 0.68);
    b.tube(0, -0.83, 0, 0.87, 0.63, 0.8, 12, 0xed7156);
  } else if (k === 'cafe') {
    b.tube(0, -0.07, 0, 1.25, 0.82, 1.52, 14, cream)
      .tube(0, 0.7, 0, 1.1, 1.1, 0.1, 14, 0x733423)
      .tube(0, -0.9, 0, 1.61, 1.47, 0.2, 16, gold);
    b.tube(1.16, -0.11, 0, 0.63, 0.63, 0.28, 16, cream, PI / 2).tube(
      1.16,
      -0.11,
      0.04,
      0.33,
      0.33,
      0.29,
      14,
      c,
      PI / 2,
    );
  } else if (k === 'lab') {
    b.soft(0, 0, 0, 3.3, 2.17, 1.29, cream).soft(0, 0, 0.48, 2.82, 1.69, 0.64, navy);
    for (let i of [-1, 1])
      b.soft(i * 0.61, 0.12, 0.84, 0.35, 0.66, 0.23, 0x4cffe2).box(i * 1.7, 0, 0, 0.31, 0.8, 0.73, gold);
    b.tube(0, 1.48, 0, 0.08, 0.09, 0.89, 8, navy).ball(0, 1.9, 0, 0.26, 0.26, 0.26, gold);
  } else if (k === 'post') {
    b.soft(0, 0, 0, 3.51, 2.35, 0.44, cream);
    for (let i of [-1, 1]) b.bar([0, -0.26, 0.25], [1.54 * i, 0.87, 0.25], 0.085, 0xec6450);
    b.ball(0, -0.22, 0.32, 0.31, 0.31, 0.15, 0xec6450);
  } else if (k === 'library' || k === 'school') {
    for (let i = -2; i <= 2; i++) {
      const h = 2.3 + 0.48 * Math.cos(3 * i);
      b.box(i * 0.65, h * 0.5 - 1, 0, 0.62, h, 0.88, [gold, teal, 0xe85161, cream, 0x8d67ff][i + 2]).box(
        i * 0.65,
        -0.6,
        0.46,
        0.62,
        0.12,
        0.1,
        cream,
      );
    }
  } else if (k === 'sports') {
    b.ball(0, 0, 0, 1.33, 1.33, 1.33, 0xff8c2a);
    for (let i = 0; i < 3; i++)
      b.tube(0, 0, 0, 1.35, 1.35, 0.07, 24, navy, i === 0 ? PI / 2 : 0, 0, i === 1 ? PI / 2 : 0);
  } else if (k === 'shop') {
    b.soft(0, 0, 0, 2.8, 2, 0.9, 0xfa6472);
    for (let i of [-1, 1]) b.bar([i * 0.71, 0.6, 0.46], [0, 1.8, 0.46], 0.13, gold);
    b.star(0, 0, 0.5, 0.63, 0.14, cream);
  } else if (k === 'art') {
    b.ball(0, 0, 0, 1.75, 1.34, 0.24, cream, 0, 0, 0.6);
    for (let i = 0; i < 5; i++)
      b.ball(
        1.09 * Math.cos(i * 1.23),
        0.84 * Math.sin(i * 1.23),
        0.24,
        0.3,
        0.31,
        0.14,
        [gold, c, teal, 0x685bea, 0xee5532][i],
      );
  } else if (k === 'garage') {
    b.tube(0, 0, 0, 1.51, 1.51, 0.6, 16, navy, PI / 2)
      .tube(0, 0, 0.4, 0.96, 0.96, 0.3, 10, cream, PI / 2)
      .tube(0, 0, 0.65, 0.39, 0.39, 0.17, 7, gold, PI / 2);
  } else b.star(0, 0, 0, 1.52, 0.54, gold);
}
export function civic(id, g, b, rich, rank = 1, gardens = 0) {
  const { key: k, color: c, label, pid } = site(id),
    bank = k === 'bank' || k === 'hall' || k === 'university',
    canopy = ['cafe', 'shop', 'art'].includes(k);
  if (k === 'motors') return plaza(g, b, rich, signage);
  const floors = pid
    ? rank
    : k === 'university'
      ? 2
      : k === 'hotel'
        ? 4
        : ['school', 'clinic', 'post'].includes(k)
          ? 2
          : 1;
  const h = 6.2 + (floors - 1) * 3.42;
  b.box(0, 0.02, 8, 10, 0.075, 19, 0xfcdda9).box(0, 0.04, 10, 3, 0.08, 15, cream);
  for (let i of [-1, 1]) {
    b.box(6 * i, 0.03, 8.6, 2.8, 0.08, 7, 0xf9c77a);
    if (pid || bank) palm(b, 12.4 * i, 8.1, 6.1, i);
    else broad(b, 12.5 * i, 9.6, 6.2, i === 1 ? 0x95d633 : 0x3ab871);
    if (rich) {
      bench(b, 10.4 * i, 6.9);
      flowers(b, 10.66 * i, 11.4, i > 0 ? gold : c);
      lamp(b, 4.4 * i, 13.3);
      pine(b, 12.9 * i, -12, 6);
    }
  }
  b.box(0, 0.3, -4, 19, 0.56, 11.2, cream).box(
    0,
    h / 2 + 0.26,
    -4.6,
    17.8,
    h,
    9.3,
    k === 'garden' ? 0x53baad : cream,
  );
  for (let i of [-1, 1]) {
    b.box(i * 7.96, h * 0.5, -4.56, 2.3, h + 0.2, 9.61, c)
      .box(i * 4.7, 2.46, 0.08, 3.59, 3.85, 0.43, navy)
      .box(i * 4.7, 2.53, 0.32, 3.19, 3.46, 0.13, blue);
    for (let j = -1; j <= 1; j++) b.box(i * 4.7 + j * 0.91, 2.51, 0.41, 0.086, 3.56, 0.11, cream);
    for (let j = 0; j < floors; j++) b.box(i * 9.21, j * 3.4 + 2.63, -4.52, 0.22, 1.97, 7.8, blue);
  }
  for (let j = 1; j < floors; j++) {
    b.box(0, 4.84 + j * 3.42, 0.07, 17.9, 0.24, 0.56, c);
    for (let x = -3; x <= 3; x++)
      b.box(x * 2.19, 3 + j * 3.42, 0.21, 1.81, 2.21, 0.36, navy).box(
        x * 2.19,
        3.12 + j * 3.42,
        0.41,
        1.48,
        1.78,
        0.12,
        blue,
      );
  }
  b.box(0, 2.43, 0.28, 4.47, 4.15, 0.52, navy)
    .box(0, 2.29, 0.66, 3.55, 3.95, 0.31, blue)
    .box(0, 2.25, 0.85, 0.16, 4.34, 0.19, cream);
  for (let i = 0; i < 3; i++) b.box(0, 0.46 - i * 0.16, 1.38 + i * 0.52, 6 + i, 0.25, 1.24, cream);
  b.box(0, h + 0.38, -4.25, 19.5, 0.73, 11.67, c).box(0, h + 0.8, -4.25, 19.66, 0.17, 11.9, cream);
  if (bank) {
    for (let j of [-8, -4, 4, 8])
      b.tube(j, 2.95, 1.1, 0.48, 0.64, 5.12, 12, cream)
        .box(j, 0.61, 1.1, 1.53, 0.51, 1.5, c)
        .box(j, 5.13, 1.1, 1.42, 0.41, 1.5, gold);
    b.poly(c, [-9.7, h + 0.87, 1.44], [0, h + 3.23, 1.44], [9.7, h + 0.87, 1.44]);
    for (let i of [-1, 1]) b.bar([0, h + 3.23, 1.49], [9.8 * i, h + 0.86, 1.49], 0.18, cream);
    if (k === 'bank')
      b.box(10.4, 1.63, 1.1, 2.42, 3.3, 2.2, c)
        .box(10.4, 2.03, 2.24, 1.68, 1.31, 0.2, navy)
        .box(10.4, 1.1, 2.26, 1.46, 0.18, 0.21, gold);
  } else if (canopy) {
    for (let i = -9; i <= 9; i++) {
      const shade = i % 2 ? cream : c;
      b.box(i, 4.38, 1.21, 1.02, 0.35, 2.85, shade, 0.29).tube(
        i,
        3.91,
        2.54,
        0.27,
        0.27,
        1,
        8,
        shade,
        0,
        0,
        PI / 2,
      );
    }
  } else if (k === 'garden') {
    for (let i = 0; i < 5; i++) b.ball((i - 2) * 3.7, 6.66, -4.42, 1.95, 2.14, 4.91, 0x78dce2);
    for (let x of [-1, 1])
      for (let j = 0; j < 4; j++) flowers(b, x * 10.69, 4 - j * 2.6, j % 2 ? gold : 0xf85594);
  } else if (k === 'fire' || k === 'post') {
    b.box(8, h + 1, -6, 3.5, 4.2, 4.9, c)
      .box(8, h + 3, -6, 3.8, 0.37, 5.3, cream)
      .box(8, h + 1, -3.48, 2.75, 1.6, 0.3, navy);
  }
  if (k === 'university') {
    b.tube(0, h + 1.45, -5.05, 4.85, 5.45, 1.12, 20, navy).ball(0, h + 1.7, -5, 4.73, 4.73, 4.73, 0x378ec6);
    b.tube(0, h + 1.77, -5, 4.87, 4.87, 0.24, 20, gold);
    for (let n = 0; n < 8; n++) {
      const t = (n * TAU) / 8;
      for (let i = 0; i < 6; i++) {
        const edge = (j) => [
          4.77 * Math.cos(t) * Math.cos((j * PI) / 12),
          h + 1.7 + 4.78 * Math.sin((j * PI) / 12),
          -5 + 4.77 * Math.sin(t) * Math.cos((j * PI) / 12),
        ];
        b.bar(edge(i), edge(i + 1), 0.09, navy);
      }
    }
    b.bar([0, h + 4.93, -4], [5, h + 8.1, -2], 0.78, cream)
      .bar([4.7, h + 7.91, -2.09], [5.4, h + 8.36, -1.84], 1.05, gold)
      .bar([5.4, h + 8.36, -1.84], [5.52, h + 8.44, -1.8], 0.88, navy);
    for (let i of [-1, 1]) {
      b.tube(9.38 * i, 1.06, 10.9, 1.03, 1.3, 2, 10, c).ball(9.38 * i, 2.64, 10.9, 0.98, 0.98, 0.98, gold);
    }
  }
  if (k === 'hall')
    for (let j = 0; j < gardens; j++)
      for (const side of [-1, 1]) {
        broad(b, side * 14.9, 4 - j * 4, 4.1 + j * 0.76, [0xf785b5, 0x70ba42, 0xff9a48, 0x9877dd][j]);
        flowers(b, side * 8.26, 12.2 - j * 1.8);
      }
  b.box(0, 5.71, 1.54, 8.23, 1.85, 0.51, gold).box(0, 5.71, 1.84, 7.99, 1.64, 0.2, navy);
  if (rich) signage(g, label, 0, 5.71, 1.96, 7.79);
  const crest = group(g, 0, h + 2.16, 1.85);
  const logo = new Form();
  emblem(logo, k, c);
  logo.make(crest, 0, 0, 0, bright);
  if (rich)
    for (let i of [-1, 1])
      b.bar([i * 2.2, 0.08, 14.5], [i * 2.2, 1.35, 14.5], 0.13, c).ball(
        i * 2.2,
        1.49,
        14.5,
        0.35,
        0.35,
        0.35,
        gold,
      );
  return {
    items: [],
    spin: (t) => {
      crest.rotation.y = 0.29 * Math.sin(t * 1.45);
      crest.position.y = h + 2.16 + 0.17 * Math.cos(t * 1.87);
    },
  };
}
export function upgradeTrim(b, rank) {
  for (let i of [-1, 1]) {
    b.box(4.42 * i, 1.46, 15.35, 0.76, 2.93, 0.72, 0x5644b3).box(4.42 * i, 3, 15.35, 0.84, 0.24, 0.8, gold);
    if (rank >= 4) b.ball(4.42 * i, 3.44, 15.35, 0.45, 0.46, 0.45, cream);
  }
  b.box(0, 2.83, 15.35, 8.94, 0.42, 0.62, 0x613ada);
  for (let i = 0; i < rank; i++) b.star((i - (rank - 1) / 2) * 0.96, 2.88, 15.72, 0.42, 0.12, gold);
  if (rank >= 5) for (let i of [-1, 1]) flowers(b, 6.64 * i, 14.36, 0xff67a2);
}

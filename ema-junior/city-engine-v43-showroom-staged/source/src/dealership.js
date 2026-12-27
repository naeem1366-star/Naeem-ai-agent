import { T, Form, group, PI, TAU } from './core.js';
import { palm } from './trees.js';
import { makeMotor } from './motor.js';
// Auto plaza, west district. The central path and previous parcel entrances stay clear.
export function plaza(g, b, rich, sign) {
  const ink = 0x13233c,
    blue = 0x2153ad,
    snow = 0xe8f0fa,
    cyan = 0x41e3dc,
    orange = 0xff863b;
  b.box(0, 0.032, -0.44, 29, 0.096, 29, 0x8c9aae).box(0, 0.072, 6, 7, 0.074, 19, 0xd4e5f0);
  b.box(0, 2.7, -4.62, 18.32, 5.4, 9.61, ink).box(0, 2.57, 0.236, 17.58, 4.76, 0.18, 0x26507d);
  for (let j = -7; j <= 7; j++) b.box(j * 1.14, 2.74, 0.35, 0.075, 4.95, 0.17, j % 3 ? ink : cyan);
  b.box(0, 4.98, -3.19, 20.06, 0.66, 13.85, blue).box(0, 5.44, -3.19, 20.1, 0.29, 13.89, ink);
  b.box(0, 4.83, 3.76, 20.05, 0.143, 0.17, cyan).box(0, 5.68, -3.19, 20.1, 0.2, 13.82, snow);
  for (const i of [-1, 1]) {
    b.box(i * 9, 2.39, 2, 1.12, 4.84, 1.21, snow).box(i * 9, 1.78, 2.615, 0.374, 3.48, 0.193, blue);
    b.box(i * 1.23, 2.24, 0.525, 2.29, 4.4, 0.223, 0x388bb4).box(
      i * 1.23,
      2.24,
      0.65,
      2.31,
      0.076,
      0.054,
      cyan,
    );
    b.box(i * 2.63, 2.26, 0.47, 0.174, 4.49, 0.68, cyan);
    b.box(i * 4, 0.093, 10, 0.14, 0.051, 9, ink);
    for (let j = 0; j < 5; j++)
      b.box(i * (5.8 + 0.61 * j), 5.08, 3.8, 0.32, 0.52, 0.077, j % 2 ? snow : orange, 0, 0, -0.39);
    const x = i * 6.96;
    b.tube(x, 0.21, 6.04, 2.87, 3, 0.4, 40, ink)
      .tube(x, 0.435, 6.04, 2.83, 2.87, 0.064, 40, cyan)
      .tube(x, 0.526, 6.04, 2.777, 2.86, 0.134, 40, snow);
    if (rich) {
      const car = makeMotor(g, i === 1 ? 'viper' : 'muscle', i === 1 ? 'orange' : 'gold', false);
      car.position.set(x, 0.597, 6.04);
      car.rotation.y = -i * 0.83;
    }
    palm(b, 12.75 * i, 1.22, 6.84, i);
    b.box(i * 10.85, 1.58, 10.93, 0.23, 3, 0.24, ink);
    for (let n = 0; n < 6; n++)
      for (let v = 0; v < 4; v++)
        b.box(
          i * (10.85 - (n + 0.5) * 0.27),
          3 - v * 0.27,
          10.9,
          0.271,
          0.271,
          0.09,
          (n + v) % 2 ? snow : ink,
        );
  }
  for (let i = 0; i < 4; i++) b.box(0, 0.129, 13.08 - 2 * i, 0.11, 0.02, 1.12, 0xffae26);
  if (rich) sign(g, 'نمایشگاه شتاب', 0, 5.31, 3.89, 8.98);
  const crest = group(g, 0, 7.684, 0.4);
  const logo = new Form();
  for (let i = 0; i < 20; i++) {
    const p = (j) => [Math.sin((j * TAU) / 20) * 1.51, Math.cos((j * TAU) / 20) * 1.51, 0];
    logo.bar(p(i), p(i + 1), 0.294, ink, 9);
    if (i % 4 === 0) logo.bar([0, 0, 0], p(i), 0.15, snow);
  }
  logo.tube(0, 0, 0, 0.43, 0.43, 0.67, 12, orange, PI / 2);
  logo.make(crest);
  return {
    items: [],
    spin: (t) => {
      crest.rotation.z = t * 0.35;
    },
  };
}

import { T, Form, group, PI, TAU, tint, mix, shadow, bright } from './core.js';
import { colors } from '../shared/city.js';
const rubber = 0x12141f,
  trim = 0x252837,
  glass = 0x253448,
  metal = 0xa8bac6;
// A detailed street coupe, saloon or SUV. Local +Z points toward the bonnet.
export function auto(parent, kind, hue, full = true, taxi = false) {
  const g = group(parent),
    b = new Form(),
    l = new Form(),
    sport = kind === 'sport',
    suv = kind === 'suv';
  const paint = new T.Color(colors[hue] || hue).getHex(),
    low = tint(paint, 0.46),
    hi = mix(paint, 0xc3ebff, 0.15),
    roof = suv ? 1.786 : sport ? 1.254 : 1.482,
    base = suv ? 1 : sport ? 0.77 : 0.834;
  const front = suv ? 0.587 : sport ? 0.221 : 0.403,
    back = suv ? -1.778 : sport ? -0.878 : -1.167,
    R = suv ? 0.416 : 0.351;
  const outline = [
    [-2.19, 0.88, base - 0.052],
    [-1.954, 1.027, base + 0.029],
    [-1.442, 1.052, base + 0.072],
    [0.879, 0.99, base + 0.041],
    [1.468, 1.03, base],
    [2.074, 0.943, base - 0.133],
    [2.213, 0.789, base - 0.209],
  ];
  for (let j = 1; j < outline.length; j++) {
    const [z0, w0, y0] = outline[j - 1],
      [z1, w1, y1] = outline[j];
    b.poly(paint, [-w0 * 0.905, y0, z0], [-w0 * 0.905, y1, z1], [w1 * 0.905, y1, z1], [w0 * 0.905, y0, z0]);
    for (const i of [-1, 1]) {
      b.poly(
        hi,
        [w0 * 0.905 * i, y0, z0],
        [w1 * 0.905 * i, y1, z1],
        [w1 * i, y1 - 0.089, z1],
        [w0 * i, y0 - 0.089, z0],
      );
      b.poly(
        paint,
        [w0 * i, y0 - 0.089, z0],
        [w1 * i, y1 - 0.089, z1],
        [w1 * i, 0.405, z1],
        [w0 * i, 0.405, z0],
      );
      b.poly(
        low,
        [w0 * i, 0.41, z0],
        [w1 * i, 0.41, z1],
        [w1 * 0.961 * i, 0.192, z1],
        [w0 * 0.961 * i, 0.192, z0],
      );
    }
  }
  b.box(0, 0.29, 0, 1.885, 0.16, 4.259, low)
    .box(0, 0.381, 2.088, 1.757, 0.362, 0.266, paint)
    .box(0, base * 0.591, -2.14, 1.814, base * 0.663, 0.165, paint)
    .box(0, 0.196, 2.199, 1.793, 0.075, 0.19, rubber)
    .box(0, 0.359, 2.229, 0.823, 0.209, 0.061, rubber)
    .box(0, 0.373, 2.263, 0.552, 0.102, 0.017, metal)
    .box(0, base - 0.196, -2.245, 1.724, 0.164, 0.062, rubber)
    .box(0, 0.251, -2.224, 1.646, 0.179, 0.077, rubber)
    .box(0, 0.418, -2.28, 0.431, 0.135, 0.021, 0xffcf53)
    .box(0, roof, (back + front) / 2, 1.546, 0.074, front - back + 0.047, paint);
  const bottom = base + 0.032;
  b.poly(glass, [-0.927, bottom, 1.025], [0.927, bottom, 1.025], [0.76, roof, front], [-0.76, roof, front]);
  b.poly(
    0x546179,
    [-0.76, roof, front + 0.009],
    [0.76, roof, front + 0.009],
    [0.828, roof * 0.65 + bottom * 0.35, front * 0.65 + 0.37],
    [-0.809, roof * 0.73 + bottom * 0.27, front * 0.73 + 0.29],
  );
  b.poly(
    glass,
    [-0.769, roof, back],
    [0.769, roof, back],
    [0.903, base + 0.083, -1.89],
    [-0.903, base + 0.083, -1.89],
  );
  for (const i of [-1, 1]) {
    b.poly(
      glass,
      [i * 0.943, bottom, 0.95],
      [i * 0.913, bottom + 0.042, -1.798],
      [i * 0.753, roof, back],
      [i * 0.756, roof, front],
    );
    b.poly(
      paint,
      [i * 0.91, bottom + 0.016, -1.87],
      [i * 0.926, bottom + 0.017, back + 0.148],
      [i * 0.771, roof, back + 0.18],
      [i * 0.77, roof, back],
    );
    b.bar([i * 0.956, bottom, 0.995], [i * 0.761, roof, front], 0.047, paint, 5)
      .bar([i * 0.918, base + 0.088, -1.899], [i * 0.759, roof, back], 0.073, paint, 5)
      .bar([i * 0.933, bottom + 0.02, -0.381], [i * 0.778, roof, -0.406], 0.03, rubber, 4)
      .bar([i * 0.99, base - 0.037, 0.96], [i * 1.04, base, -1.641], 0.016, hi, 4)
      .box(i * 1.013, 0.29, 0, 0.051, 0.096, 2.11, trim)
      .box(i * 1.028, base - 0.126, -0.436, 0.034, 0.033, 0.193, trim)
      .box(i * 1.048, base + 0.086, 0.715, 0.234, 0.104, 0.184, paint, 0, 0.153 * i)
      .box(i * 1.052, base + 0.092, 0.62, 0.181, 0.07, 0.017, metal)
      .box(i * 0.623, 0.522, 2.184, 0.509, 0.143, 0.102, rubber)
      .box(i * 0.653, 0.314, 2.227, 0.282, 0.088, 0.017, rubber);
    l.box(i * 0.622, 0.538, 2.243, 0.47, 0.088, 0.018, 0xfff8d4).box(
      0.846 * i,
      0.54,
      2.247,
      0.046,
      0.09,
      0.019,
      0xffa442,
    );
    l.box(0.563 * i, base - 0.184, -2.284, 0.538, 0.097, 0.022, 0xf42837).box(
      0.551 * i,
      base - 0.184,
      -2.299,
      0.401,
      0.034,
      0.009,
      0xff9484,
    );
    b.tube(0.637 * i, 0.236, -2.29, 0.068, 0.068, 0.177, 8, metal, PI / 2).tube(
      0.637 * i,
      0.236,
      -2.38,
      0.047,
      0.047,
      0.021,
      8,
      rubber,
      PI / 2,
    );
    if (sport) {
      b.box(0.643 * i, 0.902, -1.938, 0.053, 0.291, 0.168, trim, -0.22);
      b.box(0.521 * i, base - 0.024, 1.557, 0.161, 0.026, 0.477, trim, 0.165);
    }
    for (const j of [-1, 1]) {
      const z = j * 1.418;
      b.tube(0.99 * i, R, z, R, R, 0.244, full ? 20 : 10, rubber, 0, 0, PI / 2)
        .tube(i * 1.119, R, z, R * 0.738, R * 0.738, 0.036, full ? 18 : 8, metal, 0, 0, PI / 2)
        .tube(i * 1.138, R, z, R * 0.661, R * 0.661, 0.026, 14, trim, 0, 0, PI / 2);
      if (full) {
        for (let k = 0; k < 8; k++) {
          let a = (TAU * k) / 8;
          b.box(
            i * 1.157,
            R + Math.sin(a) * 0.128,
            z + Math.cos(a) * 0.128,
            0.018,
            0.052,
            R * 0.569,
            metal,
            -a,
          );
        }
        b.tube(i * 1.174, R, z, 0.074, 0.074, 0.034, 10, rubber, 0, 0, PI / 2).tube(
          i * 1.196,
          R,
          z,
          0.038,
          0.038,
          0.018,
          9,
          paint,
          0,
          0,
          PI / 2,
        );
      }
    }
  }
  if (sport) b.box(0, 1.024, -1.997, 1.987, 0.084, 0.325, trim, 0.07);
  if (taxi)
    b.box(0, roof + 0.139, 0, 0.674, 0.229, 0.276, 0xffb429).box(
      0,
      roof + 0.14,
      0.147,
      0.477,
      0.094,
      0.018,
      trim,
    );
  b.make(g);
  l.make(g, 0, 0, 0, bright);
  shadow(g, 3.98, 7.292);
  g.userData = { kind, hue, taxi };
  return g;
}

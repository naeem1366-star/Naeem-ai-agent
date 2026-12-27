import { T, PI, TAU, group, put, shadow, clamp } from './core.js';
import {
  Coach,
  enamel,
  PAINT as P,
  WINDOW as G,
  ALLOY as A,
  LAMP as L,
  STOP as S,
  BLACK as B,
  CHROME as C,
  TRIM as D,
} from './coachwork.js';
import { finishes } from '../shared/fleet.js';
import { shell, styleOf } from './chassis.js';
const ice = 0xe8faff,
  red = 0xec0717,
  black = 0x080d19,
  white = 0xffffff;
function rim(d, hi) {
  const { r, sp, off, k, race } = d,
    b = new Coach(),
    width = off ? 0.174 : race ? 0.158 : 0.131,
    lip = r * (off ? 0.612 : race ? 0.797 : 0.707),
    segments = hi ? 52 : 18;
  const metal = k === 'rally' ? 0xf6aa48 : k === 'nova' || k === 'box' ? 0x657281 : 0xc1ced8;
  const circle = (a, r, x) => [x, r * Math.sin(a), r * Math.cos(a)];
  const band = (x1, h1, x2, h2, c, t = 0) =>
    b.patch(t, c, segments, 1, (u, v) => circle(TAU * u, h1 + (h2 - h1) * v, x1 + (x2 - x1) * v));
  // Concave brake barrel, bevelled sidewall and a tyre with two tread bands.
  band(-width, r * 0.83, -width + 0.026, r, B);
  band(-width + 0.026, r, width - 0.038, r, 0x232632);
  band(width - 0.038, r, width, r * 0.929, 0x1a1c25);
  band(width, r * 0.929, width + 0.003, lip, B);
  band(width + 0.002, lip, width + 0.009, lip * 0.976, metal, A);
  band(width + 0.009, lip * 0.976, width + 0.006, lip * 0.934, metal, A);
  band(width + 0.006, lip * 0.934, width - 0.056, lip * 0.93, D, A);
  band(width - 0.056, lip * 0.93, width - 0.052, 0, 0x151923);
  if (hi) {
    for (const x of [-0.055, 0.04]) band(x, r + 0.0015, x + 0.006, r + 0.0015, B);
    band(width + 0.004, r * 0.899, width + 0.004, r * 0.881, 0x353949);
    if (off)
      for (let i = 0; i < 30; i++) {
        const a = (TAU * i) / 30;
        for (const sign of [-1, 1])
          b.box(0, D, ...circle(a, r - 0.008, sign * 0.1), 0.129, 0.051, 0.031, -a, 0.09 * sign);
      }
    band(width - 0.041, 0.75 * lip, width - 0.042, 0.523 * lip, 0x656c76, A);
    for (let i = 0; i < 18; i++) {
      const a = (TAU * i) / 18;
      b.box(0, B, ...circle(a, 0.658 * lip, width - 0.04), 0.007, 0.014, 0.012, -a);
    }
  }
  function spoke(a, z, fork) {
    const pt = (len, delta, v) => circle(a + delta + z * len, len * lip, width + v);
    const start = fork ? 0.43 : 0.127,
      span = sp < 7 ? 0.108 : 0.081;
    b.quad(
      A,
      metal,
      pt(start, -0.27, 0.019),
      pt(start, 0.16, 0.019),
      pt(0.965, span, 0.007),
      pt(0.965, -span, 0.006),
    );
    b.quad(
      0,
      D,
      pt(start, -0.27, 0.019),
      pt(0.965, -span, 0.006),
      pt(0.965, -span, -0.02),
      pt(start, -0.27, -0.012),
    );
  }
  for (let i = 0; i < sp; i++) {
    const a = (TAU * i) / sp;
    spoke(a, k === 'volt' ? 0.39 : 0.124, false);
    if (hi && ['nova', 'viper', 'suv', 'box', 'sport'].includes(k)) spoke(a, -0.16, true);
  }
  b.rod(A, metal, [width - 0.016, 0, 0], [width + 0.024, 0, 0], lip * 0.27, 16);
  b.rod(0, B, [width + 0.023, 0, 0], [width + 0.03, 0, 0], lip * 0.165, 12);
  b.rod(P, white, [width + 0.031, 0, 0], [width + 0.035, 0, 0], lip * 0.099, 8);
  if (hi)
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      b.rod(0, B, circle(a, 0.215 * lip, width + 0.023), circle(a, 0.215 * lip, width + 0.03), 0.008, 5);
    }
  return b.bake();
}
function details(b, d, hi) {
  const { k, l, w, h, r, y, rt, rb, ft, fb, off, race, exotic, square, classic, height, top, width, base } =
    d;
  const z = l + 0.01,
    W = width(l),
    f = height(l),
    tail = -l - 0.01,
    H = height(-l),
    back = H - 0.122;
  const pit = (c, x, y, width, height, depth = 0.023, material = 0) =>
    b.box(material, c, x, y, z, width, height, depth);
  const disk = (x, y, r, dir = 1, trim = C, lit = ice) => {
    const piece = (rad, a, b2, t, c) =>
      b.rod(t, c, [x, y, dir * (l + a)], [x, y, dir * (l + b2)], rad, hi ? 28 : 12);
    piece(r, 0, 0.063, A, trim);
    piece(0.86 * r, 0.062, 0.072, 0, B);
    piece(0.734 * r, 0.071, 0.076, dir > 0 ? L : S, lit);
    piece(0.558 * r, 0.077, 0.079, G, D);
    piece(0.312 * r, 0.078, 0.081, dir > 0 ? L : S, lit);
  };
  if (k === 'mini' || k === 'box') {
    pit(B, 0, f - 0.21, k === 'mini' ? 0.978 : 1.54, 0.349, 0.039);
    for (let i = -3; i <= 3; i++) {
      if (k === 'mini') pit(C, 0, f - 0.21 + i * 0.044, 0.874, 0.017, 0.069, A);
      else pit(C, i * 0.118, f - 0.22, 0.027, 0.307, 0.07, A);
    }
    b.rod(A, C, [0, f - 0.21, z + 0.03], [0, f - 0.21, z + 0.063], 0.097, 16);
    pit(k === 'mini' ? C : D, 0, base + 0.101, 1.81 * w, 0.153, 0.137, A);
    for (const s of [-1, 1]) {
      disk(s * W * 0.762, f - 0.163, k === 'mini' ? 0.143 : 0.16);
      pit(0xff8319, s * W * 0.794, f - 0.405, 0.136, 0.057, 0.054, L);
    }
  } else {
    const mouth = (wide, upper, lower, scale) =>
      b.quad(
        0,
        black,
        [-wide, upper, z],
        [wide, upper, z],
        [wide * scale, lower, z],
        [-wide * scale, lower, z],
      );
    const hiY = f - (exotic ? 0.193 : 0.228);
    mouth(
      W * (k === 'muscle' ? 0.94 : exotic ? 0.315 : off ? 0.643 : 0.49),
      hiY,
      base + 0.052,
      exotic ? 1.35 : 0.844,
    );
    if (!exotic && k !== 'volt') {
      pit(
        k === 'muscle' ? black : D,
        0,
        f - 0.146,
        k === 'muscle' ? 1.795 : off ? 0.957 : 0.652,
        0.159,
        0.044,
      );
      for (let j = -2; j <= 2; j++)
        pit(k === 'pickup' ? C : 0x454f61, 0, f - 0.151 + j * 0.027, off ? 0.892 : 0.561, 0.011, 0.054, A);
    }
    if (hi)
      for (let i = 0; i < 4; i++)
        pit(
          0x293343,
          0,
          base + 0.073 + ((hiY - base - 0.098) * i) / 3,
          W * (exotic ? 0.571 : 0.752),
          0.009,
          0.016,
        );
    for (const s of [-1, 1]) {
      if (k === 'retro') {
        const x = W * 0.737;
        b.oval(P, white, x, f - 0.004, l - 0.074, 0.212, 0.208, 0.154);
        disk(x, f + 0.019, 0.136, 1, D);
      } else if (k === 'muscle') {
        disk(s * W * 0.677, f - 0.152, 0.112, 1, D);
        disk(s * W * 0.861, f - 0.151, 0.087, 1, D);
      } else if (exotic) {
        const lens = (x, u) => [s * x * width(u * l), top(x, u * l) + 0.008, u * l];
        b.patch(0, B, 6, 10, (u, v) =>
          lens(0.388 + 0.41 * u + v * (0.385 - 0.24 * u), 0.994 - v * (0.187 + 0.094 * u)),
        );
        for (const delta of [0, 0.086]) {
          const pts = Array.from({ length: 8 }, (_, i) => {
            const t = i / 7,
              a = lens(0.485 + 0.336 * t + delta, 0.989 - t * 0.209);
            a[1] += 0.014;
            return a;
          });
          b.path(L, ice, pts, 0.012);
        }
        b.rod(L, ice, [s * 0.462, 0.41, z + 0.021], [s * 0.732, 0.479, z + 0.017], 0.016);
      } else {
        const lamp = (x0, x1, y0, y1, height, c, t, depth) =>
          b.quad(
            t,
            c,
            [s * x0, y0, z + depth],
            [s * x1, y1, z + depth],
            [s * x1, y1 + height, z + depth],
            [s * (x0 + 0.086), y0 + height, z + depth],
          );
        lamp(W * 0.35, W * 0.957, f - 0.206, f - 0.174, 0.124, B, 0, 0.019);
        lamp(W * 0.405, W * 0.898, f - 0.167, f - 0.134, 0.049, k === 'volt' ? 0x8afaff : ice, L, 0.025);
        if (hi)
          for (let i = 0; i < 3; i++)
            b.rod(
              L,
              ice,
              [s * W * (0.569 + i * 0.089), f - 0.181, z + 0.03],
              [s * W * (0.603 + i * 0.089), f - 0.124, z + 0.03],
              0.012,
            );
      }
      b.quad(
        0,
        black,
        [s * W * 0.52, base + 0.059, z + 0.009],
        [s * W * 0.932, base + 0.051, z + 0.009],
        [s * W * 0.847, hiY + 0.035, z + 0.009],
        [s * W * (exotic ? 0.372 : 0.664), hiY - 0.016, z + 0.009],
      );
      if (hi)
        for (let i = 0; i < 3; i++)
          b.rod(
            A,
            D,
            [s * W * (0.638 + i * 0.076), base + 0.06, z + 0.016],
            [s * W * (0.665 + i * 0.079), hiY - 0.029, z + 0.016],
            0.012,
          );
      if (k === 'rally') for (const t of [0.14, 0.402]) disk(t * s, f - 0.181, 0.121, 1, D, 0xffda54);
    }
    if (!exotic && k !== 'retro' && k !== 'rally')
      for (const s of [-1, 1]) {
        b.rod(L, ice, [s * W * 0.887, f - 0.13, l + 0.019], [s * W * 0.97, f - 0.096, l - 0.02], 0.017);
        b.rod(
          L,
          0xffad38,
          [s * W * 0.97, f - 0.096, l - 0.02],
          [s * (W + 0.106), f - 0.057, l - 0.153],
          0.018,
        );
      }
    if (k === 'volt') pit(ice, 0, f - 0.116, 1.18, 0.027, 0.073, L);
    if (k === 'pickup')
      for (const s of [-1, 1])
        b.path(
          A,
          D,
          [
            [s * 0.517, base, z + 0.105],
            [s * 0.449, f - 0.123, z + 0.11],
            [0, f - 0.123, z + 0.11],
          ],
          0.054,
        );
  }
  // Winged EMA badge, front lip, rear diffuser and lamps.
  for (const s of [-1, 1]) {
    b.rod(A, C, [0, f - 0.089, z + 0.072], [s * 0.109, f - 0.047, z + 0.072], 0.015);
    b.rod(A, C, [0, f - 0.05, z + 0.073], [s * 0.078, f - 0.028, z + 0.073], 0.01);
    b.rod(0, B, [s * W * 0.959, base - 0.011, l + 0.056], [s * w * 0.967, base + 0.006, l - 0.427], 0.043);
  }
  b.box(0, B, 0, back, tail, 1.87 * W, 0.149, 0.036);
  for (const s of [-1, 1]) {
    if (k === 'drift') for (const x of [0.535, 0.76]) disk(x * s, back, 0.108, -1, D, red);
    else if (k === 'muscle')
      for (let i = 0; i < 3; i++)
        b.box(S, red, s * (W * 0.812 - i * 0.108), back, tail - 0.034, 0.071, 0.195, 0.034, 0, 0, 0.15 * s);
    else if (k === 'box' || k === 'pickup' || k === 'mini')
      b.box(S, red, s * W * 0.833, back - 0.046, tail - 0.036, 0.12, 0.262, 0.024);
    else {
      b.rod(
        S,
        red,
        [s * 0.292, back - 0.012, tail - 0.023],
        [s * W * 0.901, back + 0.043, tail - 0.023],
        0.026,
      );
      b.rod(
        S,
        red,
        [s * W * 0.763, back - 0.051, tail - 0.023],
        [s * W * 0.901, back + 0.043, tail - 0.023],
        0.019,
      );
      if (exotic || k === 'volt' || k === 'retro')
        b.rod(S, red, [0, back - 0.011, tail - 0.023], [s * 0.326, back - 0.011, tail - 0.023], 0.013);
    }
    if (k !== 'volt' && k !== 'box') {
      const yy = base + 0.095;
      for (const a of race ? [0.61, 0.758] : [0.649]) {
        b.rod(A, C, [s * a, yy, tail], [s * a, yy, tail - 0.104], 0.069, 12);
        b.rod(0, black, [s * a, yy, tail - 0.105], [s * a, yy, tail - 0.107], 0.052, 12);
      }
    }
  }
  b.box(0, D, 0, base + 0.064, tail, 1.76 * W, 0.149, 0.077);
  if (race)
    for (let i = -2; i <= 2; i++) b.box(0, B, 0.17 * i, base + 0.039, tail, 0.03, 0.157, 0.235, 0.083);
  b.box(A, 0xffb832, 0, back - 0.178, tail - 0.021, 0.373, 0.102, 0.028);
  for (let i = -2; i <= 2; i++) b.box(0, B, 0.045 * i, back - 0.18, tail - 0.036, 0.026, 0.052, 0.004);
  if (['drift', 'rally', 'nova', 'sport', 'muscle'].includes(k)) {
    const tall = k === 'nova' || k === 'drift' || k === 'rally',
      height2 = k === 'rally' ? y + 0.018 : h + (tall ? 0.362 : 0.058),
      z2 = -l + 0.082;
    for (const s of [-1, 1]) {
      b.box(0, D, s * 0.604, (H + height2) * 0.5, z2, 0.046, height2 - H + 0.075, 0.197, -0.136);
      b.box(
        k === 'rally' ? P : 0,
        k === 'rally' ? white : D,
        s * w * 0.485,
        height2,
        z2,
        0.971 * w,
        0.053,
        0.282,
        -0.072,
        0,
        s * (k === 'nova' ? 0.052 : 0),
      );
      if (tall) b.box(P, white, s * w * 0.968, height2, z2, 0.034, 0.182, 0.367, -0.11);
    }
  }
  if (hi) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        b.box(A, 0x343849, 0.548 * s, back - 0.129 - i * 0.031, tail, 0.311, 0.019, 0.021);
      if (race) b.box(0, B, s * W * 0.816, base + 0.204, tail, 0.166, 0.051, 0.017);
    }
  }
  if (k === 'pickup') {
    b.box(0, D, 0, h + 0.05, -1.593, 1.696, 0.094, 1.443);
    for (let i = -5; i <= 5; i++) b.box(0, B, i * 0.141, h + 0.102, -1.59, 0.038, 0.028, 1.303);
    for (const s of [-1, 1]) {
      b.box(P, white, s * 0.861, h + 0.118, -1.618, 0.121, 0.194, 1.452);
      b.path(
        A,
        B,
        [
          [s * 0.734, h + 0.195, -1.66],
          [s * 0.707, y - 0.121, -1.148],
          [0, y - 0.121, -1.148],
        ],
        0.061,
      );
    }
    b.box(P, white, 0, h + 0.097, -l + 0.106, 1.842, 0.197, 0.175);
  }
}
export function makeMotor(parent, id, hue, hi = true, studio = false) {
  const d = styleOf(id),
    { w, r, axle, k, off } = d;
  const b = new Coach(),
    g = group(parent),
    car = group(g),
    wheels = [];
  shell(b, d, hi);
  details(b, d, hi);
  // Round the outer corners across the entire front fascia including trim.
  const wrap = d.off ? 0.064 : d.classic ? 0.129 : d.exotic ? 0.204 : 0.152;
  for (let i = 2; i < b.p.length; i += 3) {
    const x = b.p[i - 2],
      z = b.p[i];
    const mask = clamp((Math.abs(z) - d.l + 0.293) / 0.272, 0, 1);
    b.p[i] -= Math.sign(z) * wrap * (z < 0 ? 0.42 : 1) * Math.pow(x / d.w, 2) * mask * mask * (3 - 2 * mask);
  }
  const material = enamel(finishes[hue] || finishes.blue, studio);
  const paint = new T.Mesh(b.bake(), material);
  car.add(paint);
  const geometry = rim(d, hi);
  for (const s of [-1, 1])
    for (const j of [-1, 1]) {
      const pivot = group(g, s * (w - (off ? 0.121 : 0.109)), r, j * axle);
      const wheel = new T.Mesh(geometry, material);
      wheel.scale.x = s;
      pivot.add(wheel);
      wheels.push({ pivot, wheel, front: j > 0 });
    }
  if (k === 'box') {
    const spare = put(car, new T.Mesh(geometry, material), 0, 1.018, -d.l - 0.148);
    spare.rotation.y = PI / 2;
  }
  if (!studio) shadow(g, 4.07, d.l * 3.27);
  let previous = 0;
  g.userData = {
    kind: k,
    hue,
    wheels,
    car,
    material,
    finish(color) {
      material.uniforms.lacquer.value.set(finishes[color]);
      g.userData.hue = color;
    },
    animate(dt, speed, steer = 0, brake = false, dark = 0) {
      const t = clamp(10 * dt, 0, 1);
      material.uniforms.day.value = 1 - 0.83 * dark;
      material.uniforms.brake.value = brake ? 1 : 0;
      for (const { pivot, wheel, front } of wheels) {
        wheel.rotation.x = (wheel.rotation.x + (dt * speed) / r) % TAU;
        if (front) pivot.rotation.y += (steer * 0.36 - pivot.rotation.y) * t;
      }
      car.rotation.z += (-steer * clamp(speed / 17, -1, 1) * 0.049 - car.rotation.z) * t;
      car.rotation.x +=
        (clamp(((previous - speed) * 0.009) / Math.max(0.1, dt * 9), -0.024, 0.031) - car.rotation.x) * t;
      previous = speed;
    },
  };
  return g;
}

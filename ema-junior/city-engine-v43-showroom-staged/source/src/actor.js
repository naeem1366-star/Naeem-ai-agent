import { T, Form, group, PI, TAU, tint, mix, shadow } from './core.js';
import { colors } from '../shared/city.js';
export const skins = [0xffcea5, 0xd78f62, 0xb96d49, 0x85482f];
const ink = 0x171926,
  sole = 0xede8d9,
  gold = 0xfcc46e;
function head(h, c, skin, female) {
  const arad = c.actor === 'arad',
    kian = c.actor === 'kian',
    nika = c.actor === 'nika',
    haircut = c.accessory !== 'cap';
  const hair = new T.Color(colors[c.hairColor]).getHex();
  const lips = female ? 0xb94145 : 0x744037;
  const stubble = mix(skin, hair, 0.34),
    light = tint(skin, 1.08);
  h.loft(
    skin,
    [
      [-0.156, 0.059, 0.067, 0.039],
      [-0.117, female ? 0.085 : 0.109, 0.105, 0.017],
      [-0.023, 0.132, 0.137, 0.004],
      [0.065, 0.129, 0.135],
      [0.128, 0.104, 0.11],
      [0.16, 0.06, 0.07],
    ],
    14,
    0.76,
  );
  h.loft(
    light,
    [
      [-0.058, 0.026, 0.018, 0.14],
      [-0.04, 0.018, 0.029, 0.143],
      [0.034, 0.012, 0.014, 0.132],
    ],
    6,
  );
  h.box(0, -0.094, 0.139, 0.064, 0.008, 0.006, lips).box(
    0.002,
    -0.1,
    0.139,
    0.043,
    0.005,
    0.006,
    tint(lips, 1.21),
  );
  for (let i of [-1, 1]) {
    h.ball(i * 0.131, -0.016, -0.016, 0.025, 0.048, 0.03, skin);
    if (female) h.ball(i * 0.146, -0.054, -0.002, 0.013, 0.017, 0.013, gold);
    h.box(0.059 * i, 0.046, 0.128, 0.081, 0.014, 0.018, hair, 0, i * 0.264, 0.134 * i);
    h.ball(0.056 * i, 0.011, 0.133, 0.052, 0.031, 0.018, 0xfff4df, 0, i * 0.233);
    h.ball(0.054 * i, 0.012, 0.148, 0.018, 0.022, 0.009, ink, 0, i * 0.233);
    h.ball(0.05 * i, 0.02, 0.156, 0.007, 0.008, 0.004, 0xffffff);
    h.box(0.06 * i, 0.023, 0.136, 0.066, 0.006, 0.007, hair, 0, i * 0.234, 0.06 * i);
    h.box(0.13 * i, 0.041, -0.015, 0.018, 0.091, 0.092, hair);
  }
  h.loft(
    hair,
    [
      [0.068, 0.139, 0.145, -0.009],
      [0.136, 0.14, 0.146, -0.01],
      [0.186, 0.097, 0.107, -0.015],
      [0.201, 0.055, 0.077, -0.012],
    ],
    13,
    0.79,
  );
  h.ball(0, 0.044, -0.086, 0.141, 0.15, 0.091, hair);
  if (c.hair === 'swept' && haircut) {
    for (let j = 0; j < 5; j++)
      h.stone(
        -0.093 + 0.044 * j,
        0.142 + (4 - j) * 0.006,
        0.052,
        0.059,
        0.065,
        0.132,
        j % 2 ? hair : tint(hair, 0.77),
        0.252,
        -0.19,
        -0.463,
      );
    h.stone(-0.068, 0.122, 0.123, 0.082, 0.048, 0.043, hair, 0, 0.4, 0.32);
  } else if (c.hair === 'curls' && haircut) {
    for (let j = 0; j < 16; j++)
      h.stone(
        0.119 * Math.sin((j * PI) / 8),
        0.146 + (j % 3) * 0.008,
        0.124 * Math.cos((j * PI) / 8),
        0.048,
        0.062,
        0.047,
        j % 2 ? hair : tint(hair, 1.22),
      );
  } else if (c.hair === 'buns') {
    for (const i of [-1, 1]) h.ball(0.127 * i, 0.161, -0.073, 0.103, 0.105, 0.108, hair);
  } else if (c.hair === 'long' || c.hair === 'pony') {
    if (c.hair === 'long') {
      for (let i = -1; i <= 1; i++)
        h.stone(
          0.124 * i,
          -0.027,
          -0.123,
          0.067,
          0.234,
          0.079,
          i ? hair : tint(hair, 1.12),
          0.24,
          0,
          0.18 * i,
        );
    } else {
      h.ball(0.008, 0.123, -0.168, 0.097, 0.096, 0.09, hair);
      h.loft(
        hair,
        [
          [-0.179, 0.036, 0.047, -0.252],
          [0.011, 0.068, 0.071, -0.22],
          [0.126, 0.065, 0.069, -0.195],
        ],
        8,
      );
    }
    for (let i of [-1, 1]) {
      h.stone(i * 0.13, 0.056, 0.046, 0.036, 0.118, 0.074, hair, -0.36, 0, 0.01);
      if (haircut)
        h.ball(
          0.06 * i,
          0.119,
          0.086,
          0.093,
          0.069,
          0.085,
          i === 1 ? tint(hair, 1.31) : hair,
          0,
          0,
          -0.411 * i,
        );
    }
  }
  if (c.accessory === 'shades') {
    for (let i of [-1, 1]) {
      h.soft(0.068 * i, 0.006, 0.151, 0.117, 0.081, 0.026, ink, 0, i * 0.24, i * 0.053)
        .soft(0.069 * i, 0.004, 0.157, 0.102, 0.069, 0.026, 0x1e293c, 0, i * 0.24, i * 0.063)
        .box(0.069 * i, 0.023, 0.171, 0.087, 0.009, 0.003, 0x735154, 0, i * 0.24, 0.08 * i)
        .box(0.132 * i, 0.021, 0.063, 0.014, 0.017, 0.165, ink, 0, -i * 0.125)
        .box(i * 0.116, 0.024, 0.149, 0.01, 0.007, 0.01, gold);
    }
    h.box(0, 0.018, 0.156, 0.041, 0.013, 0.016, ink);
  }
  if (c.accessory === 'cap') {
    h.loft(
      ink,
      [
        [0.061, 0.152, 0.162],
        [0.144, 0.146, 0.148],
        [0.192, 0.101, 0.117],
        [0.209, 0.057, 0.086],
      ],
      12,
    )
      .soft(0, 0.064, 0.158, 0.25, 0.021, 0.214, ink, 0.096)
      .box(0, 0.121, 0.155, 0.05, 0.05, 0.011, sole, 0, 0, 0.728);
  }
  if (c.accessory === 'headset') {
    for (const i of [-1, 1])
      h.tube(i * 0.157, 0, -0.012, 0.077, 0.077, 0.061, 10, ink, 0, 0, 1.571)
        .tube(i * 0.19, 0, -0.012, 0.053, 0.053, 0.018, 10, gold, 0, 0, 1.571)
        .bar([i * 0.165, 0.014, -0.018], [i * 0.131, 0.199, -0.018], 0.02, ink);
    h.bar([-0.138, 0.192, -0.018], [0.138, 0.192, -0.018], 0.022, ink);
  }
}
export function human(parent, c) {
  const g = group(parent),
    body = group(g, 0, 0.91, 0),
    chest = group(body, 0, 0.48, 0),
    neck = group(chest, 0, 0.281, 0.015);
  const female = ['raha', 'nika'].includes(c.actor),
    slim = female ? 0.86 : 1,
    skin = skins[c.skin],
    C = new T.Color(colors[c.tint]).getHex(),
    L = tint(C, 1.25),
    D = tint(C, 0.49),
    pants = c.actor === 'kian' ? 0x615245 : c.actor === 'raha' ? 0x364660 : 0x282938;
  const jacket = c.outfit === 'racer',
    hood = c.outfit === 'hood',
    tee = c.outfit === 'tee',
    H = new Form(),
    B = new Form();
  // Junior compass stitched on a miniature day pack.
  if (!jacket || c.accessory !== 'none') {
    B.soft(0, -0.225, -0.179, 0.338, 0.378, 0.153, D)
      .soft(0, -0.283, -0.259, 0.303, 0.163, 0.05, C)
      .box(0, -0.218, -0.286, 0.266, 0.018, 0.02, 0xffeab7)
      .star(0, -0.116, -0.273, 0.076, 0.021, 0xffca3a);
    for (const sign of [-1, 1]) B.soft(sign * 0.147, -0.028, -0.077, 0.05, 0.142, 0.191, D);
  }
  head(H, c, skin, female);
  H.make(neck).scale.setScalar(1.26);
  neck.rotation.y = 0.23;
  B.tube(0, 0.113, 0.009, 0.072, 0.089, 0.211, 11, skin);
  B.loft(
    C,
    [
      [-0.48, 0.204, 0.132],
      [-0.39, 0.213, 0.141],
      [-0.278, female ? 0.182 : 0.217, 0.137],
      [-0.123, 0.246, 0.161, 0.006],
      [-0.03, 0.256, 0.14],
      [0.019, 0.228, 0.121],
      [0.065, 0.105, 0.105],
    ],
    12,
    0.65,
  );
  B.loft(
    jacket ? ink : D,
    [
      [-0.505, 0.201, 0.135],
      [-0.456, 0.213, 0.146],
    ],
    12,
    0.73,
  );
  if (jacket) {
    const center = [
      [-0.489, 0.067, 0.153],
      [-0.374, 0.069, 0.156],
      [-0.192, 0.079, 0.173],
      [-0.064, 0.111, 0.184],
      [0.012, 0.094, 0.154],
      [0.057, 0.073, 0.118],
    ];
    for (let j = 1; j < center.length; j++) {
      let [a, b, d] = center[j - 1],
        [e, f, g] = center[j];
      B.poly(ink, [-b, a, d], [b, a, d], [f, e, g], [-f, e, g]);
    }
    for (let i of [-1, 1]) {
      B.poly(
        D,
        [i * 0.069, -0.267, 0.176],
        [i * 0.069, -0.049, 0.183],
        [i * 0.099, 0.066, 0.109],
        [i * 0.173, -0.042, 0.149],
      );
      B.bar([0.076 * i, -0.47, 0.15], [0.079 * i, -0.13, 0.181], 0.006, 0xbabcc6, 5);
      B.box(i * 0.165, -0.336, 0.126, 0.101, 0.018, 0.019, ink, 0, 0.27 * i, 0.292 * i);
      B.box(i * 0.16, -0.116, 0.165, 0.099, 0.039, 0.013, sole, 0, 0.206 * i).box(
        i * 0.16,
        -0.117,
        0.174,
        0.059,
        0.014,
        0.008,
        i > 0 ? C : ink,
        0,
        0.2 * i,
      );
      B.poly(
        sole,
        [0.091 * i, -0.042, 0.179],
        [0.226 * i, -0.043, 0.119],
        [0.235 * i, -0.077, 0.118],
        [0.09 * i, -0.077, 0.18],
      );
    }
    B.box(0, -0.156, -0.165, 0.176, 0.045, 0.02, ink, 0, 0, 0.35).box(
      0,
      -0.214,
      -0.158,
      0.183,
      0.027,
      0.02,
      sole,
      0,
      0,
      0.35,
    );
  } else if (hood) {
    B.ball(0, 0.019, -0.082, 0.202, 0.123, 0.164, D).ball(0, -0.026, -0.143, 0.169, 0.145, 0.12, C);
    for (let i of [-1, 1]) B.bar([i * 0.054, 0.048, 0.112], [i * 0.068, -0.179, 0.179], 0.006, sole, 6);
    B.soft(0, -0.361, 0.116, 0.277, 0.139, 0.073, D);
  } else if (tee) {
    B.box(0, -0.145, 0.166, 0.14, 0.032, 0.011, ink, 0, 0, 0.5).box(
      0.029,
      -0.18,
      0.165,
      0.066,
      0.013,
      0.009,
      sole,
      0,
      0,
      0.5,
    );
  } else {
    for (let i of [-1, 1])
      B.poly(
        L,
        [i * 0.076, 0.067, 0.098],
        [i * 0.129, 0.015, 0.141],
        [i * 0.067, -0.095, 0.185],
        [0, 0.01, 0.14],
      );
    for (let i = 0; i < 5; i++) B.ball(0, -0.06 - i * 0.084, 0.17 - 0.007 * i, 0.01, 0.01, 0.009, sole);
  }
  B.make(chest).scale.x = slim;
  const pelvis = new Form().loft(
    pants,
    [
      [-0.103, 0.174, 0.121],
      [-0.02, 0.207, 0.142],
      [0.048, 0.194, 0.134],
    ],
    10,
    0.74,
  );
  pelvis.make(body);
  const legs = [],
    arms = [];
  for (let i of [-1, 1]) {
    const hip = group(body, i * 0.104, -0.041, 0),
      knee = group(hip, 0, -0.418, 0),
      shoulder = group(chest, i * 0.256 * slim, -0.045, 0),
      elbow = group(shoulder, 0, -0.29, 0);
    legs.push({ hip, knee, i });
    arms.push({ shoulder, elbow, i });
    new Form()
      .loft(
        pants,
        [
          [-0.43, 0.083, 0.086],
          [-0.324, 0.093, 0.103],
          [-0.152, 0.107, 0.116],
          [-0.03, 0.112, 0.12],
          [0.037, 0.09, 0.093],
        ],
        9,
        0.83,
      )
      .box(i * 0.101, -0.203, 0.017, 0.03, 0.146, 0.144, tint(pants, 0.797))
      .make(hip);
    new Form()
      .loft(
        pants,
        [
          [-0.364, 0.069, 0.071],
          [-0.318, 0.086, 0.081],
          [-0.152, 0.087, 0.091],
          [-0.043, 0.081, 0.085],
          [0.036, 0.082, 0.086],
        ],
        9,
      )
      .soft(0, -0.401, 0.062, 0.154, 0.084, 0.307, ink)
      .soft(0, -0.431, 0.063, 0.161, 0.041, 0.319, sole)
      .box(i * 0.076, -0.39, 0.066, 0.014, 0.035, 0.134, L, -0.064, 0, 0)
      .make(knee);
    const A = new Form().loft(
      C,
      [
        [tee ? -0.19 : -0.294, 0.078, 0.083],
        [-0.148, 0.091, 0.096],
        [-0.058, 0.097, 0.101],
        [0.041, 0.084, 0.084],
        [0.063, 0.052, 0.061],
      ],
      9,
    );
    if (tee) A.tube(0, -0.24, 0, 0.074, 0.061, 0.14, 9, skin);
    if (jacket)
      A.tube(0, -0.095, 0, 0.1, 0.102, 0.061, 9, sole).tube(0, -0.151, 0, 0.097, 0.097, 0.017, 9, ink);
    A.make(shoulder);
    new Form()
      .loft(
        tee ? skin : C,
        [
          [-0.267, 0.052, 0.053],
          [-0.2, 0.068, 0.069],
          [-0.069, 0.079, 0.081],
          [0.037, 0.071, 0.074],
        ],
        9,
      )
      .tube(0, -0.24, 0, 0.067, 0.057, 0.053, 9, tee ? (i === 1 ? ink : skin) : D)
      .loft(
        skin,
        [
          [-0.404, 0.031, 0.047, 0.021],
          [-0.369, 0.045, 0.059, 0.013],
          [-0.307, 0.043, 0.063, 0.004],
          [-0.25, 0.04, 0.046],
        ],
        8,
      )
      .ball(-i * 0.032, -0.329, 0.05, 0.022, 0.049, 0.026, skin)
      .make(elbow);
  }
  g.scale.setScalar(female ? 0.963 : 1);
  shadow(g, 1.38, 0.857);
  function pose(t = 0, speed = 0, air = false, ready = false, fall = false, land = 0, reach = false) {
    const stride = Math.sin(t),
      run = Math.min(1, speed / 6),
      power = Math.min(1, speed * 0.46);
    body.position.y = 0.91 + power * 0.047 * Math.abs(stride) - 0.014 * power;
    body.position.y += 0.013 * Math.sin(t * 1.42) * (1 - power) - land * 0.118;
    chest.rotation.x = air ? (fall ? -0.06 : 0.25) : 0.165 * run + land * 0.27 + (reach ? 0.13 : 0);
    chest.rotation.z = power * 0.047 * Math.cos(t);
    chest.rotation.y = ready ? -0.14 : 0.115 * stride * power;
    neck.rotation.y = ready ? -0.16 : 0.035 * Math.cos(t * 0.55);
    neck.rotation.x = ready ? 0.023 : -0.118 * run;
    for (const { hip, knee, i } of legs) {
      const gait = t + (i > 0 ? Math.PI : 0);
      const swingLift = Math.pow(Math.max(0, Math.sin(gait)), 1.45) * power * 0.105;
      knee.position.y = -0.418 + (air ? 0 : swingLift);
      knee.rotation.z = air ? 0 : -i * Math.max(0, -Math.sin(gait)) * power * 0.028;
      hip.rotation.z = i * (ready ? 0.112 : 0.041);
      hip.rotation.x = air ? (i > 0 ? -0.92 : 0.12) : -0.085 + power * (stride * i * (0.43 + 0.392 * run));
      knee.rotation.x = air
        ? fall
          ? 0.32
          : 0.81
        : 0.108 + land * 0.68 + Math.max(0, Math.cos(t) * i) * power * (0.56 + 0.86 * run);
    }
    for (const { shoulder, elbow, i } of arms) {
      shoulder.rotation.z = i * (air ? (fall ? 1.23 : 0.68) : 0.156);
      shoulder.rotation.x = ready ? 0.125 : 0.143 + 0.394 * run - stride * i * power * 0.74;
      elbow.rotation.x = ready ? -0.337 : -0.251 - 0.971 * run;
    }
  }
  g.userData.wave = (time) => {
    arms[1].shoulder.rotation.z = 2.4 + Math.sin(time * 12) * 0.39;
    arms[1].elbow.rotation.x = -0.16;
  };
  g.userData.rest = () => {
    body.position.y = 0.554;
    chest.rotation.x = 0.056;
    for (const { hip, knee } of legs) {
      hip.rotation.x = -1.43;
      knee.position.y = -0.418;
      knee.rotation.z = 0;
      knee.rotation.x = 1.33;
    }
    for (const { shoulder, elbow } of arms) {
      shoulder.rotation.x = -0.49;
      elbow.rotation.x = -0.74;
    }
  };
  g.userData.pose = pose;
  pose(0, 0, false, true);
  return g;
}

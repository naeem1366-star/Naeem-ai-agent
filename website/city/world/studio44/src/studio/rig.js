import * as T from 'three';
import { shade, cos, sin, clamp, smooth, max, min, mix } from './mesh.js';
// Bind-space is derived from the same measurements as our patterns. Bone IDs are stable across all sizes.
export function rig(body) {
  const [tall, broad, length, radius, spine, waist, legs, mass] = body.map((x) => x / 100);
  const scale = 1 + tall * 0.097,
    leg = 1 + legs * 0.096,
    s = 1 + broad * 0.116,
    t = 1 + spine * 0.073,
    w = 1 + waist * 0.114,
    arm = 1 + length * 0.098,
    thick = 1 + radius * 0.13,
    thigh = 1 + mass * 0.095;
  const hip = 8 + 78 * leg,
    shoulder = hip + 42 * t,
    faceY = shoulder + 23.51,
    lx = 8.13 * thigh,
    ax = (h, y) => h * (18.52 * s + max(0, shoulder - y) * 0.085),
    bones = [];
  function joint(name, p, x, y, z = 0) {
    const a = new T.Bone();
    a.name = name;
    a.position.set(x, y, z);
    if (p) p.add(a);
    bones.push(a);
    return a;
  }
  const pelvis = joint('Pelvis', null, 0, hip),
    chest = joint('Chest', pelvis, 0, 12 * t),
    head = joint('Head', chest, 0, faceY - hip - 12 * t),
    limbs = [];
  for (const h of [-1, 1]) {
    let side = h === 1 ? 'Left' : 'Right';
    const femur = joint(side + 'Hip', pelvis, h * lx, 0),
      knee = joint(side + 'Knee', femur, 0, -39 * leg),
      ankle = joint(side + 'Foot', knee, 0, -39 * leg),
      upper = joint(side + 'Shoulder', chest, ax(h, shoulder), 30 * t),
      elbow = joint(side + 'Elbow', upper, h * 2.295 * arm, -27 * arm),
      wrist = joint(side + 'Hand', elbow, h * 2.21 * arm, -26 * arm);
    limbs.push({ h, femur, knee, ankle, upper, elbow, wrist });
  }
  const id = (h) => (h === 1 ? 9 : 3);
  function pose(
    time = 0,
    speed = 0,
    air = false,
    ready = false,
    fall = false,
    land = 0,
    reach = false,
    turn = 0,
  ) {
    const f = clamp(speed * 0.46),
      run = clamp((speed - 2.3) / 4.2),
      step = sin(time),
      breath = sin(time * 1.32) * (1 - f),
      bob = -1.14 - 2.36 * f * step ** 2 - 11 * land;
    pelvis.position.y = hip + bob;
    pelvis.rotation.y = -0.082 * f * step;
    chest.rotation.set(
      0.048 * f + run * 0.17 + 0.014 * breath + land * 0.24 + (reach ? 0.15 : 0),
      0.194 * f * step + turn * 0.14,
      0.033 * f * cos(time) + 0.016 * breath,
    );
    head.rotation.set(
      -0.12 * run + 0.018 * cos(time * 0.82),
      0.065 * sin(time * 0.55) + turn * 0.25 - 0.077 * f * step,
      -0.018 * breath,
    );
    for (const { h, femur, knee, ankle, upper, elbow, wrist } of limbs) {
      const forward = step * h,
        flying = max(0, cos(time) * h),
        L = 39 * leg;
      let z = forward * (18 + run * 12) * f,
        y = hip + bob - 8 - f * (8 + run * 17) * flying ** 2;
      // Two-link sagittal IK with a planted contact phase and ankle counter-rotation.
      const bend = Math.acos(clamp(Math.hypot(y, z) / (2 * L)));
      let a = -Math.atan2(z, y) - bend;
      femur.rotation.set(air ? (h === 1 ? -0.97 : 0.07) : a, 0, h * 0.012);
      knee.rotation.x = air ? 0.92 : bend * 2;
      ankle.rotation.set(air ? 0.28 : -a - bend * 2 + 0.19 * f * flying, 0, -h * 0.012);
      upper.rotation.set(
        0.15 + 0.29 * run + forward * f * 0.69,
        0,
        h * (air ? (fall ? 1.44 : 0.84) : 0.034 + 0.021 * breath + 0.038 * run),
      );
      elbow.rotation.x = -0.23 - 0.11 * f - 0.91 * run;
      wrist.rotation.x = -0.11;
    }
  }
  const wave = (t) => {
    limbs[1].upper.rotation.z = 2.39 + 0.28 * sin(t * 10);
    limbs[1].elbow.rotation.x = -0.51;
  };
  const rest = () => {
    pelvis.position.y = hip - 34;
    for (const v of limbs) {
      v.femur.rotation.x = -1.49;
      v.knee.rotation.x = 1.46;
      v.ankle.rotation.x = 0;
      v.upper.rotation.x = -0.51;
      v.elbow.rotation.x = -0.72;
    }
  };
  return {
    scale,
    leg,
    s,
    t,
    w,
    arm,
    thick,
    thigh,
    hip,
    shoulder,
    faceY,
    lx,
    ax,
    bones,
    pelvis,
    head,
    pose,
    wave,
    rest,
    trunk: (x, y) => [0, 1, smooth((y - hip) / 24)],
    lower: (h) => (x, y) => [id(h), id(h) + 1, smooth((8 + 39 * leg + 6 - y) / 12)],
    foot: (h) => id(h) + 2,
    upper: (h) => (x, y) => {
      let d = (shoulder - y) / arm,
        j = id(h);
      return d > 44 ? [j + 4, j + 5, smooth((d - 49) / 6)] : [j + 3, j + 4, smooth((d - 22) / 10)];
    },
  };
}
export function limbs(b, S, c) {
  const { shoulder: A, arm, ax, thick } = S;
  b.part = 1;
  b.loft(
    [
      [A - 2, 7.45, 6.7],
      [A + 6, 5.71, 5.83],
      [A + 14, 5.65, 5.86],
      [A + 20, 5.9, 5.91],
    ],
    c,
    22,
  );
  for (const h of [-1, 1]) {
    b.part = S.upper(h);
    const row = (d, r) => [A - d * arm, r * thick, r * thick * 1.12, ax(h, A - d * arm), 0.47];
    b.loft(
      [
        [54, 2.96],
        [49, 3.09],
        [38, 4.02],
        [32, 4.42],
        [27, 4.1],
        [22, 4.55],
        [15, 4.82],
        [8, 5.05],
        [3, 5.38],
        [-2, 4.41],
      ].map((a) => row(...a)),
      c,
      20,
    );
    let y = A - 53 * arm,
      x = ax(h, y);
    b.loft(
      [
        [-8, 2.14, 3.11, x, 1.27],
        [-5, 2.73, 4.29, x, 1],
        [-1, 2.82, 3.71, x, 0.62],
        [2, 2.99, 3.34, x, 0.44],
      ].map(([d, ...r]) => [y + d, ...r]),
      c,
      18,
      0.78,
    );
    for (let i = 0; i < 4; i++) {
      let z = 3.96 - 1.84 * i,
        len = [6.27, 7.51, 6.99, 5.47][i];
      let end = [x - 1.49 * h, y - 6.32 - len, z + 0.21];
      b.tube(
        [[x, y - 6.38, z], [x - 0.27 * h, y - 7.2 - len * 0.49, z + 0.17], end],
        (t) => 1 - 0.24 * t,
        c,
        8,
        5,
      );
      b.orb(...end, 0.74, 0.93, 0.78, c, 0, 9);
    }
    b.tube(
      [
        [x - h, y - 2, 3.26],
        [x - 1.42 * h, y - 3.91, 5.18],
        [x - 2.07 * h, y - 6.5, 5.76],
      ],
      (t) => 1.54 - 0.58 * t,
      c,
      9,
      7,
    );
    b.orb(x - 2.07 * h, y - 6.5, 5.76, 0.95, 1.18, 1, c);
  }
}

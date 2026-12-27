import {
  Coach,
  PAINT as P,
  WINDOW as G,
  ALLOY as A,
  LAMP as L,
  STOP as S,
  BLACK as B,
  CHROME as C,
  TRIM as D,
} from './coachwork.js';
import { TAU, PI, clamp, ease } from './core.js';
// Half-length, half-width, wheel radius, beltline, roof, rear/base, rear/top, front/top, front/base, muzzle drop, axle, rim design.
const forms = {
  hatch: [1.94, 0.88, 0.323, 0.931, 1.504, -0.927, -0.711, 0.128, 0.61, 0.19, 0.65, 6],
  sedan: [2.26, 0.934, 0.347, 0.97, 1.47, -0.76, -0.407, 0.146, 0.505, 0.145, 0.644, 8],
  suv: [2.17, 0.976, 0.401, 1.073, 1.786, -0.942, -0.808, 0.22, 0.579, 0.12, 0.646, 5],
  sport: [2.207, 0.977, 0.362, 0.891, 1.32, -0.841, -0.372, 0.133, 0.527, 0.248, 0.616, 5],
  mini: [1.735, 0.842, 0.314, 0.94, 1.48, -0.953, -0.84, 0.221, 0.423, 0.035, 0.695, 8],
  rally: [2.058, 0.99, 0.37, 0.994, 1.461, -0.925, -0.64, 0.118, 0.521, 0.176, 0.649, 11],
  pickup: [2.46, 1.04, 0.439, 1.156, 1.816, -0.333, -0.304, 0.211, 0.529, 0.069, 0.636, 6],
  muscle: [2.383, 1.007, 0.383, 0.962, 1.39, -0.823, -0.394, 0.091, 0.447, 0.136, 0.635, 5],
  box: [2.103, 1.005, 0.437, 1.105, 1.95, -0.966, -0.922, 0.281, 0.417, 0.014, 0.633, 7],
  retro: [2.176, 0.986, 0.369, 0.89, 1.353, -0.91, -0.323, 0.096, 0.501, 0.253, 0.588, 5],
  drift: [2.327, 0.998, 0.379, 0.967, 1.357, -0.75, -0.377, 0.109, 0.469, 0.14, 0.646, 6],
  volt: [2.312, 0.997, 0.391, 0.967, 1.443, -0.863, -0.358, 0.119, 0.604, 0.266, 0.662, 10],
  viper: [2.323, 1.065, 0.398, 0.928, 1.177, -0.816, -0.386, 0.112, 0.642, 0.388, 0.632, 5],
  nova: [2.384, 1.084, 0.402, 0.925, 1.204, -0.79, -0.35, 0.17, 0.68, 0.355, 0.649, 7],
};
export const ids = Object.keys(forms);
export function styleOf(k) {
  const [l, w, r, h, y, rb, rt, ft, fb, drop, ax, sp] = forms[k] || forms.sport,
    off = ['suv', 'pickup', 'box'].includes(k),
    exotic = ['viper', 'nova'].includes(k),
    square = off || ['mini', 'muscle', 'drift'].includes(k),
    race = exotic || ['rally', 'drift', 'muscle', 'sport'].includes(k),
    classic = ['mini', 'retro', 'box'].includes(k);
  const axle = l * ax,
    arch = r * 1.108,
    base = off ? 0.272 : exotic ? 0.118 : 0.174;
  const width = (z) => {
    const a = z / l;
    return (
      w *
      (0.952 +
        (square ? 0.013 : 0.05) * Math.exp(-Math.pow((Math.abs(z) - axle) / 0.504, 2)) -
        (square ? 0.04 : 0.104) * Math.pow(Math.abs(a), 8))
    );
  };
  const height = (z) => {
    const a = z / l;
    return (
      h -
      drop * Math.pow(Math.max(0, (a - 0.38) / 0.62), 1.72) -
      (square ? 0.015 : k === 'retro' ? 0.184 : 0.079) * Math.pow(Math.max(0, -a), 6)
    );
  };
  const top = (u, z) => {
    const hump = Math.exp(-Math.pow((Math.abs(z) - axle) / 0.518, 2));
    const x = Math.abs(u);
    return (
      height(z) +
      0.028 * (1 - x * x) +
      (k === 'retro' ? 0.133 : exotic ? 0.118 : race ? 0.072 : 0.04) * Math.pow(x, 2) * hump -
      0.091 * Math.pow(x, 12) +
      0.022 * Math.exp(-Math.pow((x - 0.695) / 0.084, 2))
    );
  };
  const side = (z, t) => width(z) + 0.016 * Math.sin(t * PI * 2) - 0.052 * t * t;
  return {
    k,
    l,
    w,
    r,
    h,
    y,
    rb,
    rt,
    ft,
    fb,
    drop,
    sp,
    off,
    exotic,
    square,
    race,
    classic,
    axle,
    arch,
    base,
    width,
    height,
    top,
    side,
  };
}
const white = 0xffffff;
export function shell(b, d, hi) {
  const {
    k,
    l,
    w,
    r,
    h,
    y,
    rb,
    rt,
    ft,
    fb,
    sp,
    off,
    exotic,
    square,
    race,
    classic,
    axle,
    arch,
    base,
    width,
    top,
    side,
  } = d;
  const count = hi ? 52 : 26,
    stripe = k === 'muscle' || k === 'rally';
  // Crown of the bonnet and both fenders, interrupted by real wheel openings.
  const cover = (u, z, delta = 0) => [u * width(z), top(u, z) + delta, z];
  b.patch(P, white, hi ? 48 : 20, count, (u, v) => cover(u * 2 - 1, l * (2 * v - 1)));
  if (stripe)
    for (const s of [-1, 1])
      b.patch(0, B, 3, 32, (u, v) => cover(s * (0.034 + 0.145 * u), l * (v * 2 - 1), 0.005));
  b.box(0, B, 0, base + 0.035, 0, w * 1.53, 0.094, l * 1.94);
  for (const s of [-1, 1]) {
    const lower = (z) => {
      const v = Math.abs(Math.abs(z) - axle);
      return v < arch ? r + Math.sqrt(Math.max(0, arch * arch - v * v)) : base;
    };
    const flank = (z, t) => [s * side(z, t), ease(top(1, z), lower(z), t), z];
    const cuts = [-l, -axle - arch, -axle + arch, axle - arch, axle + arch, l];
    for (let a = 1; a < cuts.length; a++) {
      const around = a === 2 || a === 4;
      const zAt = (u) => ease(cuts[a - 1], cuts[a], around ? (1 - Math.cos(PI * u)) / 2 : u);
      b.patch(P, white, around ? (hi ? 24 : 13) : hi ? 16 : 8, 5, (u, v) => {
        let z = zAt(u);
        return [s * side(z, v), ease(top(1, z), around ? r + arch * Math.sin(PI * u) : base, v), z];
      });
    }
    for (const j of [-1, 1]) {
      const curve = (u, v, inset = 0) => {
        const z = j * axle + (arch + v) * Math.cos(u * PI);
        return [
          s * (width(z) + 0.026 + 0.015 * (1 - v / 0.055) - inset),
          r + (arch + v) * Math.sin(u * PI),
          z,
        ];
      };
      const steps = hi ? 32 : 16;
      b.patch(off ? 0 : P, off ? D : white, steps, 2, (u, v) => curve(u, v * (off ? 0.087 : 0.049)));
      b.patch(0, B, steps, 1, (u, v) => curve(u, 0, 0.33 * v));
      b.patch(off ? 0 : P, off ? D : white, steps, 1, (u, v) => curve(u, off ? 0.087 : 0.049, 0.081 * v));
      for (const i of [-1, 1]) {
        const z = axle * j + arch * i;
        b.box(
          off ? 0 : P,
          off ? D : white,
          s * (width(z) - 0.025),
          (base + r) / 2,
          z + 0.024 * i,
          0.129,
          r - base + 0.017,
          off ? 0.09 : 0.05,
        );
      }
    }
    const sill = axle - arch;
    b.box(0, B, s * (w * 0.948), base + 0.03, 0, 0.124, 0.105, sill * 2 + 0.012);
    b.box(
      exotic ? A : P,
      exotic ? C : white,
      s * (w * 0.983),
      base + 0.088,
      -0.02,
      0.046,
      0.047,
      2 * sill - 0.098,
    );
    if (off) {
      b.box(A, D, s * w, base, -0.01, 0.234, 0.084, 2 * sill);
      b.box(A, C, s * (w + 0.11), base + 0.011, 0, 0.02, 0.03, sill * 1.89);
    }
    if (exotic) {
      const X = s * (w * 0.982);
      b.quad(0, B, [X, 0.255, -0.76], [X, 0.276, -0.31], [X, 0.786, -0.575], [X, 0.819, -1.07]);
      b.rod(P, white, [X, 0.25, -0.27], [X, 0.81, -0.58], 0.041);
      b.rod(0, D, [X, 0.27, -0.55], [X, 0.78, -0.82], 0.022);
    } else if (hi) {
      for (const z of race || k === 'retro' || k === 'mini' ? [-0.61] : [-0.825, 0.006, 0.797]) {
        if (Math.abs(z) > sill - 0.005) continue;
        b.patch(0, 0x313742, 1, 6, (u, v) => {
          const p = flank(z + u * 0.008, 0.04 + 0.91 * v);
          p[0] += s * 0.003;
          return p;
        });
      }
      for (const z of race || k === 'retro' || k === 'mini' ? [-0.53] : [-0.697, 0.12])
        b.rod(
          A,
          classic ? C : D,
          [s * (width(z) + 0.019), h - 0.166, z - 0.092],
          [s * (width(z) + 0.019), h - 0.166, z + 0.086],
          0.019,
        );
    }
    if ((exotic || race) && k !== 'rally')
      b.patch(0, B, 3, 7, (u, v) => cover(s * (0.44 + 0.11 * u - 0.08 * v), l * (0.58 + 0.204 * v), 0.008));
  }
  // Nose and tail end caps.
  for (const j of [-1, 1]) {
    b.patch(P, white, 22, 6, (u, v) => {
      const a = 2 * u - 1;
      return [a * side(j * l, v), ease(top(a, j * l), base, v), j * l];
    });
    b.box(0, B, 0, base + 0.015, j * (l - 0.03), width(j * l) * 2 + 0.03, 0.079, 0.194);
  }
  canopy(b, d, hi, stripe);
}
function canopy(b, d, hi, stripe) {
  const { k, w, h, l, y, square, exotic, rb, rt, ft, fb, off, classic } = d;
  const W = w * (square ? 0.912 : exotic ? 0.828 : 0.899),
    narrow = square ? 0.922 : exotic ? 0.784 : 0.84;
  const camber = square ? 0.042 : k === 'retro' ? 0.116 : 0.084;
  const sill = (u) => h + 0.038 + 0.009 * (1 - u) - (exotic ? 0.056 : 0.013) * u,
    roof = (u) => y + camber * Math.sin(PI * u);
  const edge = (s, u, v) => [
    s * W * (1 - (1 - narrow) * v + 0.018 * Math.sin(v * PI)),
    ease(sill(u), roof(u), v),
    l * ease(ease(rb, fb, u), ease(rt, ft, u), v),
  ];
  for (const s of [-1, 1]) {
    b.patch(G, white, 12, 6, (u, v) => edge(s, u, v));
    b.patch(P, white, 12, 1, (u, v) => {
      let [x, a, z] = edge(s, u, 0);
      return [x, a - 0.175 * v, z];
    });
    const cwidth = off ? 0.125 : exotic ? 0.16 : 0.091;
    b.patch(P, white, 4, 6, (u, v) => {
      const p = edge(s, u * cwidth, v);
      p[0] += 0.009 * s;
      return p;
    });
    for (const [u, t, c, r] of [
      [0, P, white, 0.045],
      [1, P, white, 0.038],
      ...(exotic || k === 'retro' ? [] : [[0.44, 0, B, square ? 0.044 : 0.027]]),
    ]) {
      b.path(
        t,
        c,
        Array.from({ length: 7 }, (_, i) => edge(s, u, i / 6)),
        r,
        7,
      );
    }
    for (const v of [0, 1])
      b.path(
        v ? P : classic ? A : 0,
        v ? white : classic ? C : B,
        Array.from({ length: 13 }, (_, j) => edge(s, j / 12, v)),
        v ? 0.031 : 0.018,
        6,
      );
    const p = edge(s, 0.87, 0.121),
      mx = (w + 0.077) * s,
      mz = p[2] - 0.03;
    b.rod(0, B, p, [mx, p[1] + 0.045, mz], 0.033);
    b.oval(P, white, mx, p[1] + 0.06, mz, 0.144, 0.069, 0.096, 0, -s * 0.19);
    if (hi) b.oval(A, 0x9fb4c7, mx, p[1] + 0.06, mz - 0.072, 0.102, 0.043, 0.023);
  }
  for (const u of [0, 1]) {
    const sign = 2 * u - 1,
      glass = (a, v) => {
        let [x, z0, z] = edge(1, u, v);
        return [
          x * a,
          z0 + ((u === 1 && exotic ? -0.025 : 0.026) + 0.026 * v) * (1 - a * a),
          z + sign * (1 - a * a) * ((square ? 0.043 : 0.143) * Math.sin(PI * v) + 0.04 * v),
        ];
      };
    b.patch(G, white, 16, 8, (a, v) => glass(2 * a - 1, v));
    b.patch(P, white, 16, 1, (a, v) => {
      let p = glass(2 * a - 1, 0);
      p[1] = ease(p[1], d.top(p[0] / d.width(p[2]), p[2]) - 0.035, v);
      return p;
    });
    for (const v of [0, 1])
      b.path(
        v ? P : 0,
        v ? white : B,
        Array.from({ length: 17 }, (_, i) => glass(i / 8 - 1, v)),
        v ? 0.03 : 0.017,
        5,
      );
    if (hi && u)
      for (const i of [-0.5, 0.38]) b.rod(0, B, glass(i - 0.28, 0.067), glass(i + 0.29, 0.106), 0.011);
  }
  if (k === 'suv' || k === 'box' || k === 'pickup')
    for (const s of [-1, 1]) {
      for (const v of [0.24, 0.64])
        if (k !== 'pickup')
          b.path(
            0,
            D,
            Array.from({ length: 7 }, (_, i) => edge(s, v, i / 6)),
            0.022,
          );
    }
  const lid = (a, u, up = 0) => [
    a * W * narrow,
    roof(u) + 0.057 * (1 - a * a) + up,
    l * ease(rt, ft, u) + 0.04 * (2 * u - 1) * (1 - a * a),
  ];
  const roofKind = k === 'volt' || k === 'nova' ? G : k === 'box' || k === 'suv' ? 0 : k === 'mini' ? A : P;
  b.patch(roofKind, k === 'box' || k === 'suv' ? D : white, 14, 12, (a, u) => lid(a * 2 - 1, u));
  if (stripe) for (const s of [-1, 1]) b.patch(0, B, 2, 16, (u, v) => lid(s * (0.047 + u * 0.196), v, 0.006));
  if (k === 'box' || k === 'suv')
    for (const s of [-1, 1]) {
      const xx = s * 0.71;
      b.rod(A, C, lid(xx, 0.09, 0.099), lid(xx, 0.91, 0.099), 0.032);
      for (const u of [0.1, 0.9]) b.rod(0, B, lid(xx, u), lid(xx, u, 0.11), 0.048);
    }
}

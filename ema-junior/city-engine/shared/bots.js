// A shared clock keeps these public, fictional guides on the same routes on every device.
import { profile, center, STEP } from './city.js';
export const botNames = [
  'رها',
  'آراد',
  'نیما',
  'درسا',
  'پویا',
  'آوا',
  'پارسا',
  'ترانه',
  'سام',
  'نگین',
  'بهراد',
  'بهار',
  'مانی',
  'هستی',
  'کیان',
  'غزل',
  'امیر',
  'یلدا',
  'سینا',
  'روژان',
];
export const botLines = [
  'باغ رو دیدی؟ 🌳',
  'بریم یه دور بزنیم؟',
  'با هم یه شهر بسازیم!',
  'وقت یه پرش بلند!',
  'سقف رنگی رو امتحان کن!',
  'من ستاره پیدا کردم!',
  'بریم میدان شادی؟',
  'چه روز قشنگی!',
  'وقت مسابقه‌ست!',
  'یه درخت بکاریم؟',
];
const routes = [
  [
    [-29, 10],
    [-37, 13],
    [-48, 11],
    [-51, -13],
    [-36, -8],
    [-29, -4],
  ],
  [
    [-24.8, 70.8],
    [70.8, 70.8],
    [70.8, -24.8],
    [-24.8, -24.8],
  ],
  [
    [-13, 61],
    [-1, 59],
    [3, 55],
    [15.8, 55],
    [15.8, 61],
    [1, 62],
  ],
  [
    [-16, 38],
    [-16, 61],
    [-8, 62],
    [-16, 61],
  ],
  [
    [-21.2, 21.2],
    [21.2, 21.2],
    [21.2, 66.8],
    [-21.2, 66.8],
  ],
  [
    [-17, 17],
    [2, 16],
    [15, 12],
    [16, 3],
    [12, 15],
    [0, 17],
  ],
  [
    [29, 12],
    [42, 10],
    [59, 11],
    [58, 1],
    [38, -2],
  ],
  [
    [-12, -31],
    [11, -31],
    [13, -40],
    [4, -37],
  ],
  [
    [-70.8, -70.8],
    [24.8, -70.8],
    [24.8, 24.8],
    [-70.8, 24.8],
  ],
  [
    [29, 61],
    [47, 62],
    [62, 60],
    [62, 33],
    [62, 59],
  ],
  [
    [-18, -12],
    [-17, 14],
    [-6, 16],
    [-16, 15],
  ],
  [
    [-63, 60],
    [-40, 63],
    [-29, 59],
    [-29, 37],
    [-29, 55],
  ],
  [
    [-70.8, 67],
    [-70.8, -21.2],
    [67, -21.2],
    [67, 67],
  ],
  [
    [-17, 31],
    [-1, 30],
    [17, 30],
    [17, 47],
    [17, 31],
  ],
  [
    [-62, -61],
    [-31, -61],
    [-31, -48],
    [-31, -61],
  ],
  [
    [29, -33],
    [62, -30],
    [62, -39],
    [62, -30],
  ],
  [
    [-21.2, 24.8],
    [70.8, 24.8],
    [70.8, -70.8],
    [-21.2, -70.8],
  ],
  [
    [16, 18],
    [-15, 18],
    [-15, 11],
    [0, 17],
  ],
  [
    [-63, 15],
    [-31, 17],
    [-30, 9],
    [-31, 17],
  ],
  [
    [31, -15],
    [30, 13],
    [42, 16],
    [31, 13],
  ],
];
export const bots = routes.map((r, i) => {
  const car = [1, 4, 8, 12, 16].includes(i),
    female = [0, 3, 5, 7, 9, 11, 13, 15, 17, 19].includes(i);
  const data = profile(female ? (i % 3 ? 4 : 2) : i % 3 ? 1 : 3);
  Object.assign(data, {
    hair: female ? ['long', 'pony', 'buns'][i % 3] : i % 3 ? 'swept' : 'curls',
    hairColor: ['black', 'brown', 'gold', 'brown'][i % 4],
    tint: ['pink', 'purple', 'gold', 'purple', 'red', 'blue', 'orange', 'mint'][i % 8],
    outfit: ['hood', 'racer', 'tee', 'classic'][i % 4],
    accessory: ['none', 'shades', 'cap', 'headset', 'none'][i % 5],
    paint: ['teal', 'red', 'blue', 'pink', 'gold'][i % 5],
    car: ['sport', 'suv', 'sedan'][i % 3],
  });
  const speed = car ? 6 + (i % 5) : 1.5 + 0.21 * (i % 4);
  let total = 0;
  const parts = r.map(([x, z], j) => {
    const [a, b] = r[(j + 1) % r.length],
      dt = Math.hypot(a - x, b - z) / speed,
      start = total;
    total += dt + (car ? 0 : 2.8);
    return { x, z, a, b, start, dt, end: total };
  });
  return {
    i,
    alias: botNames[i],
    car,
    profile: data,
    pose(t) {
      const k = (t + i * 7.4) % total,
        p = parts.find((q) => q.end > k) || parts[0],
        ratio = Math.min(1, (k - p.start) / p.dt),
        waiting = ratio === 1;
      return {
        x: p.x + (p.a - p.x) * ratio,
        z: p.z + (p.b - p.z) * ratio,
        y: car ? -0.2 : waiting && i % 3 === 0 ? Math.max(0, Math.sin((k - p.start - p.dt) * 5)) * 0.66 : 0,
        a: Math.atan2(p.a - p.x, p.b - p.z),
        speed: waiting ? 0 : speed,
        wave: waiting,
        car,
        line: waiting && i % 2 === 0 ? botLines[i % 10] : '',
      };
    },
  };
});

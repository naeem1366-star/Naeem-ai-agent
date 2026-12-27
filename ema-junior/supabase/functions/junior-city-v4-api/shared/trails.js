import { center, landmarks, distance } from './city.js';
// Fixed public checkpoints. Never use a resident id or a private object as a waypoint.
const at = (id, x, z) => ({ id, x: center(id).x + x, z: center(id).z + z });
export const seals = [
  at(-1, -2.25, 12.65),
  at(-2, -4, 7),
  at(-3, 6, 13),
  at(-4, 2, 7),
  at(-5, 0, 9),
  at(-6, 0, 13),
  at(-7, 1, 6),
  at(-8, -3, 10),
  at(-9, 5, 11),
  at(-10, 0, 8),
  at(-11, 4, 6),
  at(-12, 1, 6),
  at(-13, 10, 12),
];
const main = [
  at(-1, 0, 16),
  at(-1, -22, 18),
  at(-1, -22, -21),
  at(-4, -21, -20),
  at(-4, 22, -20),
  at(-1, 22, -21),
  at(-1, 22, 21),
  at(-1, 0, 16),
];
const harbor = [
  at(-10, 0, 17),
  at(-10, 21, 21),
  at(-11, -4, 21),
  at(-11, -1, 10),
  at(-11, 5, 8),
  at(-11, 0, 16),
  at(-11, -21, 21),
  at(-10, 0, 12),
];
const circuit = [
  at(-13, 0, 14),
  at(-13, 10, 10),
  at(-13, 10, -10),
  at(-13, -10, -10),
  at(-13, -10, 10),
  at(-13, 0, 11),
];
const woods = [
  at(-12, 0, 15),
  at(-12, 5, 10),
  at(-12, 7, 2),
  at(-12, 1, -1),
  at(-12, -6, 2),
  at(-12, -5, 9),
  at(-12, 0, 15),
];
const park = [
  at(-2, 0, 16),
  at(-2, 6, 9),
  at(-2, 5, 0),
  at(-2, 4, -6),
  at(-2, -4, -5),
  at(-2, -4, 5),
  at(-2, 0, 15),
];
const express = [
  at(-1, 0, 16),
  at(-1, -22, 21),
  at(-2, 0, 21),
  at(-2, -21, 20),
  at(-2, -21, -22),
  at(-1, -22, -22),
  at(-1, 0, -22),
  at(-1, 21, -22),
  at(-3, 0, -22),
  at(-3, 20, -21),
  at(-3, 21, 21),
  at(-3, 0, 21),
  at(-1, 21, 21),
  at(-1, 0, 16),
];
const coastRoad = [
  at(-5, 0, 16),
  at(-5, 21, 21),
  at(-6, 0, 21),
  at(-6, 21, 21),
  at(-7, 0, 21),
  at(-7, 21, 21),
  at(-8, 0, 21),
  at(-8, 21, 21),
  at(-9, 0, 21),
  at(-9, 21, 21),
  at(-10, 0, 21),
  at(-10, 0, 15),
];
const bazaar = [
  at(-6, 0, 16),
  at(-6, 3, 9),
  at(-6, -3, 5),
  at(-6, 2, 0),
  at(-6, -3, -5),
  at(-6, 0, -12),
  at(-6, 1, 0),
  at(-6, 0, 16),
];
const moon = [
  at(-8, 0, 16),
  at(-8, 7, 10),
  at(-8, 10, 1),
  at(-8, 10, -14),
  at(-8, 0, -17),
  at(-8, -10, -14),
  at(-8, -10, 0),
  at(-8, -7, 9),
  at(-8, 0, 16),
];
export const trails = [
  ['پستچیِ میدان', 'بسته را از هفت حلقهٔ طلایی عبور بده و به میدان برگرد.', main, 85, 80],
  ['رالی آذرخش', 'با ماشین از حلقه‌های پیست به‌ترتیب عبور کن.', circuit, 48, 110, 'car'],
  ['پیام فانوس‌ها', 'پیاده زیر فانوس‌ها برو و مسیر مخفی را کامل کن.', woods, 32, 65, 'foot'],
  ['بلورهای گمشده', 'از بندر نیلی تا باغ یخی بدو و از حلقه‌ها عبور کن.', harbor, 72, 100, 'foot'],
  ['باغبان باد', 'مسیر دور برکه را با پای پیاده تمام کن.', park, 35, 65, 'foot'],
  ['جام بزرگ ایما', 'یک تور سرعتی با ماشین در سه محله.', express, 98, 200, 'car'],
  ['دو فانوس دریایی', 'از مرجان تا نیلی در امتداد جادهٔ ساحلی بران.', coastRoad, 65, 160, 'car'],
  ['پیک بازار', 'بین غرفه‌ها زیگزاگ بدو و به ورودی برگرد.', bazaar, 38, 75, 'foot'],
  ['مدار ماه', 'پیاده یک دور رصدخانه را کامل کن.', moon, 50, 85, 'foot'],
].map(([title, about, pts, seconds, reward, mode], id) => ({ id, title, about, pts, seconds, reward, mode }));
export const festivals = [0, 1, 4, 6, 2, 5, 3, 7, 11, 9, 12, 8, 10];
export const festivalAt = (ms) => {
  const epoch = Math.floor(ms / 300000);
  return { epoch, site: festivals[epoch % festivals.length], until: (epoch + 1) * 300000 };
};
export const inRange = (a, b, rad = 3.25) => distance(a, b) <= rad;
export const siteName = (id) => landmarks[-id - 1].label;
export function blankLog() {
  return { seals: [], scores: {}, points: 0, event: -1, stars: 0 };
}

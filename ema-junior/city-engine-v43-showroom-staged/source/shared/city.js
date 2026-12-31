import { carNames } from './fleet.js';
export const TITLE = 'ایما جونیور';
export const fa = (x) => String(x).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
export const STEP = 46,
  EDGE = 15,
  LIMIT = 52,
  CAP = 360;
// Half extents in local metres, default paint, default floor count (0 = not a building).
export const catalog = {
  house: ['خانه', 5.4, 4.6, 'blue', 2],
  villa: ['ویلا', 5.7, 4.7, 'cream', 2],
  tower: ['برج', 4.3, 4.3, 'teal', 4],
  cafe: ['کافه', 4.3, 3.6, 'pink', 1],
  shop: ['فروشگاه', 4.3, 3.6, 'gold', 1],
  school: ['مدرسه', 5.1, 4, 'orange', 2],
  library: ['کتابخانه', 4.8, 3.9, 'purple', 2],
  hospital: ['درمانگاه', 5, 4, 'white', 2],
  gym: ['باشگاه بدنسازی', 5.2, 4.4, 'teal', 2],
  castle: ['قلعه', 5.7, 5.7, 'purple', 2],
  mill: ['آسیاب بادی', 3.6, 3, 'cream'],
  rocket: ['موشک', 2.4, 2.4, 'white'],
  tent: ['چادر', 2.5, 2.4, 'orange'],
  tree: ['درخت', 1.9, 1.9, 'mint'],
  pine: ['کاج', 1.6, 1.6, 'green'],
  palm: ['نخل', 2.4, 2.4, 'mint'],
  blossom: ['شکوفه', 2, 2, 'pink'],
  flower: ['باغچه', 1.65, 0.85, 'red'],
  bush: ['بوته', 1, 1, 'mint'],
  fountain: ['آبنما', 2.65, 2.65, 'teal'],
  pool: ['استخر', 4.1, 2.9, 'blue'],
  pond: ['برکه', 2.95, 2.95, 'teal'],
  path: ['سنگ‌فرش', 0.95, 0.95, 'cream'],
  fence: ['حصار', 1.52, 0.35, 'cream'],
  bench: ['نیمکت', 1.7, 0.8, 'orange'],
  lamp: ['چراغ', 0.65, 0.65, 'gold'],
  flag: ['پرچم', 1, 1, 'purple'],
  swing: ['تاب', 2.4, 1.4, 'gold'],
  slide: ['سرسره', 2.85, 1.5, 'red'],
  court: ['فوتبال', 6, 4.2, 'green'],
  car: ['ماشین', 1.35, 2.4, 'red'],
  cube: ['مکعب', 1.5, 1.5, 'blue'],
  orb: ['کره', 1.5, 1.5, 'pink'],
  pyramid: ['هرم', 1.55, 1.55, 'gold'],
  drum: ['استوانه', 1.5, 1.5, 'purple'],
  arch: ['طاق', 2.25, 0.66, 'orange'],
  pad: ['سکوی پرش', 1.4, 1.4, 'purple'],
  boost: ['شتاب‌دهنده', 1.45, 1.45, 'teal'],
  star: ['ستاره', 0.83, 0.83, 'gold'],
  gate: ['دروازه', 2.15, 0.6, 'pink'],
  target: ['سیبل', 1.1, 0.5, 'red'],
};
export const challenges = ['star', 'gate', 'target'];
export const colors = {
  blue: '#418cfe',
  teal: '#06c9cb',
  mint: '#69c846',
  green: '#229762',
  red: '#f44848',
  orange: '#ff8434',
  gold: '#ffbe26',
  pink: '#ff76b4',
  purple: '#9160fa',
  navy: '#224481',
  white: '#fffefa',
  cream: '#ffe6b5',
  brown: '#ae643e',
  black: '#34334b',
  gray: '#8293ab',
};
export const hues = [
  'آبی',
  'فیروزه‌ای',
  'سبز روشن',
  'سبز',
  'قرمز',
  'نارنجی',
  'زرد',
  'صورتی',
  'بنفش',
  'سرمه‌ای',
  'سفید',
  'کرم',
  'قهوه‌ای',
  'مشکی',
  'طوسی',
];
export const colorName = (k) => hues[Object.keys(colors).indexOf(k)];
export const roles = {
  architect: 'معمار',
  pilot: 'خلبان',
  gardener: 'باغبان',
  driver: 'راننده',
  engineer: 'مهندس',
  explorer: 'کاوشگر',
  artist: 'هنرمند',
  athlete: 'ورزشکار',
};
export const aliases = [
  'آذرخش',
  'مهتاب',
  'ستاره',
  'فندق',
  'فرفره',
  'راکت',
  'آفتاب',
  'پیکسل',
  'باران',
  'پاندا',
  'شاهین',
  'شهاب',
  'سپیده',
  'ابرک',
  'ماهک',
  'آذر',
  'فانوس',
  'شکوفه',
  'کاج',
  'پرستو',
  'نیلوفر',
  'آوا',
  'تندر',
  'آبی',
];
export const phrases = [
  'سلام! 👋',
  'بیا با هم بسازیم!',
  'خونه‌ات قشنگه!',
  'بیا توی زمین من',
  'یه ایده دارم 💡',
  'بریم میدان شهر؟',
  'با هم مسابقه بدیم؟',
  'آفرین! ⭐',
  'کمک می‌خوای؟',
  'دعوت به چالش!',
  'بزن قدش! 🙌',
  'ممنونم!',
  'آره!',
  'نه، ممنون',
  'یه کم صبر کن',
  'خداحافظ!',
];
export const outfits = { racer: 'کاپشن', hood: 'هودی', tee: 'تی‌شرت', classic: 'پیراهن' },
  extras = { none: 'بدون وسیله', cap: 'کلاه', shades: 'عینک', headset: 'هدفون' },
  haircuts = { swept: 'کوتاه', curls: 'فر', long: 'بلند', pony: 'دم‌اسبی', buns: 'دو گوجه‌ای' },
  toys = { bubble: 'حباب‌ساز', splash: 'آب‌پاش', paint: 'رنگ‌پاش' },
  cars = carNames;
export const actors = ['arad', 'raha', 'kian', 'nika'];
export const specs = {
  alias: aliases,
  role: Object.keys(roles),
  actor: actors,
  hair: Object.keys(haircuts),
  hairColor: ['black', 'brown', 'gold', 'red', 'purple', 'pink', 'blue'],
  skin: [0, 1, 2, 3],
  tint: Object.keys(colors),
  outfit: Object.keys(outfits),
  accessory: Object.keys(extras),
  toy: Object.keys(toys),
  car: Object.keys(cars),
  paint: Object.keys(colors),
};
export function profile(n) {
  const i = (n - 1) % 4;
  return {
    alias: aliases[(n - 1) % aliases.length],
    actor: actors[i],
    role: Object.keys(roles)[i],
    skin: [1, 0, 3, 2][i],
    hair: ['swept', 'pony', 'curls', 'long'][i],
    hairColor: ['black', 'brown', 'black', 'brown'][i],
    accessory: ['shades', 'headset', 'none', 'none'][i],
    outfit: ['racer', 'hood', 'tee', 'classic'][i],
    tint: ['red', 'gold', 'mint', 'purple'][i],
    car: 'sport',
    paint: 'blue',
    toy: 'bubble',
  };
}
export function name(p, identity = null) {
  const first = String(identity?.firstName || identity?.first_name || p?.firstName || p?.first_name || '').trim();
  const last = String(identity?.lastName || identity?.last_name || p?.lastName || p?.last_name || '').trim();
  const registered = [first, last].filter(Boolean).join(' ').replace(/\s+/g, ' ');
  if (registered) return registered;
  const savedName = String(p?.name || '').trim();
  if (savedName) return savedName;
  const alias = String(p?.profile?.alias || p?.alias || '').trim();
  return alias || 'شهروند';
}
// A deterministic outward spiral, with reserved civic parcels. Land never gets renumbered.
export const landmarks = [
  { x: 0, z: 0, label: 'میدان شادی', symbol: '🎡' },
  { x: -1, z: 0, label: 'باغ رنگین‌کمان', symbol: '🌳' },
  { x: 1, z: 0, label: 'باشگاه ستاره', symbol: '🏆' },
  { x: 0, z: -1, label: 'پایگاه فضا', symbol: '🚀' },
  { x: -2, z: -10, label: 'بندر مرجان', symbol: '⛵' },
  { x: -1, z: -10, label: 'بازار فانوس', symbol: '🏮' },
  { x: 0, z: -10, label: 'درهٔ بلور', symbol: '💎' },
  { x: 1, z: -10, label: 'رصدخانهٔ ماه', symbol: '🔭' },
  { x: 2, z: -10, label: 'پیست شفق', symbol: '🏁' },
  { x: 3, z: -10, label: 'بندر نیلی', symbol: '⚓' },
  { x: 4, z: -10, label: 'باغ یخی', symbol: '❄️' },
  { x: 5, z: -10, label: 'جنگل فانوس', symbol: '🏕️' },
  { x: 6, z: -10, label: 'پیست آذرخش', symbol: '🏎️' },
];
const reserved = (x, z) => landmarks.some((p) => p.x === x && p.z === z);
export const grid = [{ x: 0, z: 0 }];
for (let r = 1; grid.length <= CAP; r++) {
  const push = (x, z) => {
    if (!reserved(x, z)) grid.push({ x, z });
  };
  for (let j = 0; j <= r; j++) push(j, r);
  for (let j = r - 1; j >= -r; j--) push(r, j);
  for (let j = r - 1; j >= -r; j--) push(j, -r);
  for (let j = 1 - r; j <= r; j++) push(-r, j);
  for (let j = 1 - r; j < 0; j++) push(j, r);
}
export function center(id) {
  const a = id < 0 ? landmarks[-id - 1] : grid[id];
  return { x: a.x * STEP, z: a.z * STEP };
}
export function size(o) {
  const [, w, d] = catalog[o.kind],
    k = o.scale;
  return o.turn % 2 ? [d * k, w * k] : [w * k, d * k];
}
export function make(kind, x, z, options = {}) {
  return {
    kind,
    x,
    z,
    color: catalog[kind][3],
    roof: 'orange',
    levels: catalog[kind][4] || 1,
    scale: 1,
    turn: 0,
    style: kind === 'house' ? 'gable' : 'flat',
    ...options,
  };
}
export function starter(id) {
  const mod = (id - 1) % 4;
  const a = [
    make('house', -6, -4, {
      color: ['cream', 'blue', 'pink', 'mint'][mod],
      roof: ['red', 'navy', 'purple', 'orange'][mod],
    }),
    make('tree', -12, 5),
    make('blossom', 12, -10),
    make('pine', -12, -11),
    make('pine', -8, -12, { scale: 0.75 }),
    make('flower', -10, 2, { color: 'pink' }),
    make('flower', -2, 2, { color: 'gold' }),
    make('bush', -13, 1),
    make('bush', -13, -1.5),
    make('bench', 7, -11, { turn: 0 }),
    make('lamp', -8, 9),
    make('lamp', 11, 10),
    make('tree', 3, -11),
    make('bush', 12, 8),
    make('flower', 7, 11.5, { color: 'pink' }),
    ...[2, 4, 6, 8, 10, 12, 14].map((z) => make('path', -6, z)),
  ];
  return { items: a.map((o, i) => ({ ...o, id: 's' + i })), rule: { seconds: 90, ordered: false } };
}
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

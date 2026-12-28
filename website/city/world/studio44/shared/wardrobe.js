// Index order and identifiers are part of the v1 save format, never recycle them.
export const slots = {
  hair: 'مو',
  tee: 'پیراهن',
  sweat: 'هودی',
  coat: 'کت',
  leg: 'شلوار',
  feet: 'کفش',
  hat: 'کلاه',
  lens: 'عینک',
  extra: 'لوازم',
};
const names = {
  hair: 'سایه کوتاه|کج کلاسیک|چتری صاف|فر ریز|دم‌اسبی|دو گوجه|موج ساحل|بلند صاف|بافت دوطرفه|کاکل بلند|باب کوتاه|حلقه بلند|نیمه‌باز|مدرن تیغی|فرق وسط|گوجه بالا|فر ابری|پیکسی|بافت پشت|آبشاری',
  tee: 'یقه گرد|هفت ورزشی|پولوی کلاسیک|رگلان|بیسبال|یقه ایستاده|راه‌راه بندری|آستین بلند|دکمه‌دار|چین‌دار|مدرسه|پیراهن بلند|جلیقه بافت|ملوان|تنیس|دو لایه|اورسایز|زیپ کوتاه|کوهنورد|مجلسی',
  sweat:
    'اسکیت|دانشگاه|تمرین|نیم‌زیپ|کانگورو|فانوس|دوچرخه|بادگیر|سرمه|دورنگ|آستین پفی|کوهنوردی|دکمه چوبی|بارانی|شفق',
  coat: 'دانشجویی|کت جین|خلبانی|بارانی بلند|جلیقه سفر|کت رسمی|شهرگرد|پافر|یقه دوبل|موتوری|پالتو|صحرایی|کیپ|زمستان|تئاتر',
  leg: 'جین راسته|اسلش|کارگو|پارچه‌ای|هفت‌هشتم|کارگاهی|بگی|رکابی ورزشی|زنگوله‌ای|دامن‌شلواری|مکانیک|پلیسه|چکمه‌ای|راه‌راه|تاخورده|برمودا|رالی|کوه‌پیمایی|سوارکاری|کمربندی',
  feet: 'کتانی|بسکتبال|دوندگی|کالج|ساق‌دار|اسکیت|کوهنورد|چکمه بارانی|فوتبال|تنیس|کوهستان|چسبی|دویدن سبک|رسمی|آکسفورد|پوتین|فوتسال|جورابی|سکویی|سرعت',
  hat: 'کپ شهری|بافت|لبه پهن|بره|ماهیگیری|پوم‌پوم|لبه تخت|کابوی|گوش‌دار|آفتاب‌گیر|ملوان|کلاسیک|کپ برعکس|کوهنوردی|تاج',
  lens: 'گرد|کتابی|خلبانی|گربه‌ای|شش‌گوش|بیضی|کلاب|ورزشی|هشت‌ضلعی|پروانه|پل دوبل|اسکی|قلب|چهارگوش|الماسی|رترو|ردیف بالا|نیم‌فریم|ستاره|فضایی',
  extra:
    'هدفون|کوله‌پشتی|شال|ساعت|پاپیون|کیف پست|مدال|مچ‌بند|تل|گوش‌گیر|کوله سفر|دستکش|گردنبند|دستبند مهره|دستمال گردن|دوربین|بازوبند|کیف کمری|کیف نقاشی|شنل قهرمان',
};
export const catalog = Object.entries(names).flatMap(([slot, row]) =>
  row
    .split('|')
    .map((name, i) => ({
      id: slot + i,
      slot,
      i,
      name,
      price: 0,
    })),
);
export const item = (id) => catalog.find((x) => x.id === id);
export const textures = [
  '#324562',
  '#e45f38',
  '#f5bf3d',
  '#248990',
  '#834ace',
  '#edd6ae',
  '#b33764',
  '#e9f5fa',
  '#1f2938',
  '#3a63cb',
  '#85c783',
  '#864538',
];
export const pigments = [
  '#39231e',
  '#1e1b25',
  '#71371e',
  '#ab572a',
  '#cc9c64',
  '#4c3358',
  '#ac3547',
  '#36536f',
];
export const skin = ['#ffddc1', '#efb696', '#d9966b', '#b76e4b', '#915339', '#693e32', '#482c26'];
export const iris = ['#74432c', '#385163', '#347261', '#b58541', '#30242a'];
export const zones = [
  [
    'فرم صورت',
    'پهنای صورت',
    'بلندی صورت',
    'پهنای فک',
    'زاویه فک',
    'پهنای چانه',
    'قد چانه',
    'جلوآمدگی چانه',
    'پهنای گونه',
    'برجستگی گونه',
    'عرض پیشانی',
    'انحنای پیشانی',
  ],
  [
    'چشم و ابرو',
    'اندازه چشم',
    'فاصله چشم‌ها',
    'بازشدگی پلک',
    'شیب چشم',
    'ارتفاع چشم',
    'ضخامت ابرو',
    'ارتفاع ابرو',
    'قوس ابرو',
    'درازای ابرو',
  ],
  ['بینی', 'پهنای بینی', 'درازای بینی', 'برجستگی نوک', 'پهنای پل', 'ارتفاع پل', 'زاویه نوک'],
  [
    'لب و گوش',
    'پهنای دهان',
    'حجم لب بالا',
    'حجم لب پایین',
    'انحنای لب',
    'جای دهان',
    'اندازه گوش',
    'زاویه گوش',
    'ارتفاع گوش',
  ],
];
export const morphs =
  'faceWidth faceHeight jawWidth jawAngle chinWidth chinLength chinDepth cheekWidth cheekDepth temple forehead eyeWidth spacing lid tilt eyeY browDepth browY browArch browSpan noseWidth noseLength tipDepth bridgeWidth bridgeDepth tipTilt mouthWidth upperLip lowerLip smile mouthY earSize earOut earY'.split(
    ' ',
  );
export const sizes = [
  'قد',
  'پهنای شانه',
  'طول بازو',
  'حجم بازو',
  'طول بالاتنه',
  'عرض بالاتنه',
  'طول پا',
  'حجم پا',
];
export function blank() {
  return {
    v: 1,
    face: morphs.map(() => 0),
    body: sizes.map(() => 0),
    skin: 1,
    pigment: 0,
    iris: 0,
    freckles: 1,
    top: 'sweat0',
    leg: 'leg0',
    feet: 'feet0',
    hat: null,
    lens: null,
    extra: null,
    hair: 'hair1',
    dye: [1, 0, 7, 2, 8, 3],
  };
}
export const channels = ['top', 'leg', 'feet', 'hat', 'lens', 'extra'];
export const channel = (k) => (['coat', 'tee', 'sweat'].includes(k) ? 'top' : k);
export function valid(a) {
  const keys = Object.keys(blank()),
    int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max,
    vec = (x, l, m = -100, M = 100) => Array.isArray(x) && x.length === l && x.every((v) => int(v, m, M));
  return (
    a &&
    typeof a === 'object' &&
    !Array.isArray(a) &&
    Object.keys(a).length === keys.length &&
    keys.every((k) => Object.hasOwn(a, k)) &&
    a.v === 1 &&
    vec(a.face, morphs.length) &&
    vec(a.body, sizes.length) &&
    vec(a.dye, 6, 0, textures.length - 1) &&
    int(a.skin, 0, skin.length - 1) &&
    int(a.pigment, 0, pigments.length - 1) &&
    int(a.iris, 0, iris.length - 1) &&
    int(a.freckles, 0, 2) &&
    [...channels, 'hair'].every((k) =>
      a[k] === null ? ['hat', 'lens', 'extra'].includes(k) : channel(item(a[k])?.slot) === k,
    )
  );
}

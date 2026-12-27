export const fields = ['کیهان', 'گیاهان', 'زمین', 'دانش و فن', 'فرهنگ و هنر', 'تحرک'];
export const badges = ['✦', '❧', '◈', '⚙', '✎', '◎'];
export const feedback = [
  'آفرین! پاسخ روشنی نوشتی.',
  'مثال بیشتری از مشاهدهٔ خودت بیاور.',
  'با زبان خودت توضیح بده چه فهمیدی.',
  'یک منبع مناسب هم معرفی کن.',
  'اطلاعات شخصی را حذف کن.',
  'موضوع یا تصویر با گزارش هماهنگ نیست.',
  'تمرینت را دقیق‌تر توضیح بده.',
  'پژوهش قبلاً ثبت شده است.',
];
export const states = {
  draft: 'یادداشت باز',
  pending: 'در صف مدیر',
  yes: 'تأیید شد',
  no: 'نیاز به بازنگری',
  expired: 'مهلت بررسی تمام شد',
  cancel: 'پس گرفته شد',
};
export const sources = [
  'کتاب یا دانشنامه',
  'مشاهدهٔ خودم',
  'گفت‌وگو با بزرگ‌تر',
  'منبع آموزشی معتبر',
  'تجربهٔ تمرین',
];
export const cost = { home: [0, 0, 10, 20, 30], estate: 12, block: 5 };
export const university = {
  key: 'university',
  label: 'دانشگاه ستاره',
  symbol: '🔭',
  color: 0x3049bb,
  id: -42,
  x: -10,
  z: -8,
  page: 'shelf',
};
export const dayLabel = (d) =>
  new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(d * 86400000);

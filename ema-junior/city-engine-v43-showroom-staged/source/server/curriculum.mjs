import { fields } from '../shared/academy.js';
import { check } from './rules.mjs';
const catalogue = [
  'ستارهٔ قطبی|ماه|سیارهٔ زحل|سحابی جبار|کهکشان راه شیری|ستارهٔ شباهنگ|مریخ|شهاب‌سنگ|هلال ماه|دنباله‌دار هالی|ایستگاه فضایی|خوشهٔ پروین|تلسکوپ فضایی|خورشیدگرفتگی|فضاپیما|مشتری|ستارهٔ سهیل|قمر اروپا|حلقه‌های زحل|کوتولهٔ سفید',
  'گل آفتابگردان|کاکتوس|درخت چنار|گل لاله|سرخس|درخت سرو|گل بنفشه|گیاه نعناع|گل نرگس|درخت انار|گیاه ریحان|درخت نخل|نیلوفر آبی|بذر لوبیا|گل محمدی|درخت بلوط|گیاه بامبو|گل زعفران|گیاه پیچک|درخت کاج',
  'سنگ گرانیت|سنگ مرمر|سنگ پا|بلور نمک|سنگ آهک|سنگ‌های رودخانه|شن ساحل|بلور کوارتز|سنگ فیروزه|خاک رس|سنگ بازالت|سنگ لوح|سنگ ماسه‌ای|سنگ گچ|کانی میکا|سنگ عقیق|سنگ‌های آتشفشانی|سنگ تراورتن|بلور یخ|سنگ چخماق',
  'چرخ دوچرخه|بادبادک|پل معلق|توربین بادی|قطب‌نما|ساعت شنی|دوچرخهٔ برقی|آینه|دوربین عکاسی|قایق بادبانی|چرخ‌دنده|پنل خورشیدی|ذره‌بین|آسانسور|چتر نجات|هواپیما|ربات جاروبرقی|قطار سریع‌السیر|میکروفون|قایق پارویی',
  'کاشی‌کاری|شاهنامه|نوروز|بادگیرهای یزد|گلیم|باغ ایرانی|خط نستعلیق|سفال لالجین|پل خواجو|مینیاتور|شب یلدا|ارگ بم|گنبد سلطانیه|خاتم‌کاری|تالار آینه|قنات|گنبد قابوس|فرش ایرانی|نقالی|نقش جهان',
].map((x) => x.split('|'));
const angles = [
  ['از کجا می‌شناسیم؟', 'دو ویژگی پیدا کن و بگو کدام سرنخ به شناخت آن کمک می‌کند.'],
  ['یک پرسش تازه', 'یک سؤال «چرا» بنویس؛ جوابش را پیدا کن و با یک مثال توضیح بده.'],
  ['زیر ذره‌بین', 'یک جزئیات جالب را نقاشی کن و با کلمات خودت توضیح بده چه چیزی کشف کردی.'],
  ['دو شباهت، یک تفاوت', 'یک نمونهٔ مشابه را پیدا کن. دو شباهت و یک تفاوت را با زبان خودت بگو.'],
  ['کلاس کوچک من', 'اگر معلم بودی این موضوع را چطور با مثالی ساده به یک دوست یاد می‌دادی؟'],
  ['باور یا واقعیت؟', 'قبل از تحقیق چه فکر می‌کردی؟ حالا چه چیزی را با دلیل می‌دانی؟'],
  ['راهنمای نمایشگاه', 'برای بازدیدکنندهٔ موزه یک توضیح کوتاه بنویس و دو نکتهٔ جالب را بگو.'],
  ['دو منبع', 'از دو منبع آموزشی کمک بگیر. کدام نکته مشترک بود؟ چه چیز تازه‌ای پیدا کردی؟'],
  ['سه سرنخ', 'سه نشانه پیدا کن و با آن‌ها یک معما بنویس. جواب را هم توضیح بده.'],
  ['از نگاه یک پژوهشگر', 'یک نکتهٔ شگفت‌آور و یک سؤال که هنوز داری را بنویس.'],
];
const move = [
  ['قدم‌های آرام', 10, 'در یک فضای امن با همراهی بزرگ‌تر آرام قدم بزن. چه صداهایی شنیدی؟'],
  ['کشش نشسته', 3, 'روی صندلی ثابت، دست‌ها را آرام باز و بسته کن و استراحت بده. چه چیزی برایت راحت‌تر بود؟'],
  ['توپ سبک', 5, 'یک توپ نرم را در فضای باز و امن با یک همراه قل بده. چطور جهت آن را کنترل کردی؟'],
  ['حرکت با ریتم', 4, 'نشسته یا ایستاده با ضرب‌آهنگ دلخواه دست بزن و آرام حرکت کن. چه الگویی ساختی؟'],
  ['قدم و مکث', 5, 'در خانه با همراهی بزرگ‌تر چند قدم آرام راه برو و گاهی مکث کن. تجربه‌ات را توصیف کن.'],
  [
    'حرکت انگشت‌ها',
    3,
    'نشسته با انگشت‌هایت شکل بساز. استراحت کن و شکل بعدی را امتحان کن. چه شکل‌هایی ساختی؟',
  ],
];
export function board(day, overrides = []) {
  const list = [];
  for (let n = 0; n < 20; n++) {
    const group = n % 5,
      j = Math.floor(n / 5),
      subject = catalogue[group][(day * 4 + j + group * 3) % 20];
    const [angle, prompt] = angles[(Math.floor(day / 5) + j + group) % angles.length];
    const extra = overrides.find((t) => t.slot === n);
    const tier = [0, 1, 0, 2][j];
    list.push({
      slot: n,
      group,
      title: extra?.title || subject + '؛ ' + angle,
      prompt: extra?.prompt || prompt,
      photo: group === 1 || group === 2,
      minutes: [8, 12, 18][tier],
      pay: [10, 20, 30][tier],
      custom: !!extra,
    });
  }
  for (let i = 0; i < 3; i++) {
    const [title, minutes, prompt] = move[(day * 3 + i) % move.length];
    list.push({ slot: 20 + i, title, minutes, prompt, group: 5, pay: minutes >= 10 ? 20 : 10, photo: false });
  }
  return list;
}
export function safeCopy(s, min, max) {
  check(typeof s === 'string', 'نوشته را بررسی کن.');
  const text = s.normalize('NFKC').trim().replace(/\s+/g, ' ');
  check(text.length >= min && text.length <= max && /\p{L}/u.test(text), 'طول یا محتوای نوشته مناسب نیست.');
  check(
    !/[<>@\u0000-\u001f\u007f\u200b\u200d-\u200f\u202a-\u202e\u2066-\u2069]|https?:|www\.|[a-z]\.[a-z]|شماره.?تماس|تلفن|آدرس|اسم من|نام خانوادگی|محل زندگی|کد ملی|مدرسهٔ من|تلگرام|واتساپ|اینستاگرام/iu.test(
      text,
    ) && !/\d{7}/.test(text.replace(/\p{N}/gu, '1').replace(/[^1]/g, '')),
    'نام، نشانی، شماره، لینک و اطلاعات شخصی ننویس.',
  );
  return text;
}
// No student data. Suggestions never enter the daily board without a manual decision.
export async function ideas(day, env, send = fetch) {
  const url = new URL(env.IMA_TOPIC_URL);
  check(url.protocol === 'https:' && !url.username && !url.password, 'از نشانی امن استفاده کنید.');
  const message = `برای روز ${day} دقیقاً ۲۰ سؤال پژوهشی کوتاه، امن، تازه و فارسی برای کودکان ۱۰ تا ۱۵ ساله بساز. فقط تحقیق کتابخانه‌ای. بدون لینک، اطلاعات شخصی، دستور آزمایش، کار خطرناک یا عکس. دسته‌ها به ترتیب ${fields.slice(0, 5).join('، ')}؛ همین ترتیب چهار بار. خروجی JSON با کلید items شامل ۲۰ شیء title و prompt؛ طول عنوان ۵ تا ۵۰ و متن راهنما ۲۵ تا ۱۸۰ نویسه. بدون پاسخ.`;
  const response = await send(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(24000),
    headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + env.IMA_TOPIC_KEY },
    body: JSON.stringify({
      model: env.IMA_TOPIC_MODEL,
      messages: [{ role: 'user', content: message }],
      max_tokens: 3600,
    }),
  });
  check(response.ok, 'سرویس پیشنهاد در دسترس نیست.');
  let raw = '';
  const dec = new TextDecoder();
  for await (const part of response.body) {
    raw += dec.decode(part, { stream: true });
    check(raw.length < 54000);
  }
  raw += dec.decode();
  const messageText = JSON.parse(raw).choices[0].message.content;
  const { items } = JSON.parse(messageText.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  check(Array.isArray(items) && items.length === 20);
  const out = items.map(({ title, prompt }, slot) => ({
    slot,
    title: safeCopy(title, 5, 50),
    prompt: safeCopy(prompt, 25, 180),
  }));
  check(new Set(out.map((i) => i.title)).size === 20);
  return out;
}

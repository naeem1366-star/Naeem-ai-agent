import { botNames, bots, botLines } from '../shared/bots.js';
import { mapDraw, placeName } from './map.js';
import { fa, name, phrases, roles, grid, landmarks, LIMIT, challenges } from '../shared/city.js';
import { add, btn, $ } from './forms.js';
export function social(host, link, actions) {
  const current = () => ($('popup').open ? $('popup').dataset.id : '');
  function talk() {
    $('talkTab').querySelector('u').hidden = true;
    if (!link.perm.chat) {
      add(host, 'p', 'info', 'گفت‌وگو برای این حساب فعال نیست.');
      return;
    }
    add(
      host,
      'p',
      'info',
      'یکی از جمله‌ها را بفرست؛ همهٔ بازیکن‌های آنلاین شهر آن را می‌بینند. نام واقعی یا شماره لازم نیست.',
    );
    add(host, 'div').id = 'lines';
    lines();
    const options = add(host, 'div', 'phrases');
    phrases.forEach((s, line) => {
      btn(
        options,
        s,
        async () => {
          await actions.say(line);
        },
        '',
      ).dataset.line = line;
    });
    add(
      host,
      'p',
      'muted',
      'با روشن کردن صدا، در صورت پشتیبانی مرورگر از صدای فارسی، پیام‌ها خوانده می‌شوند. اینجا میکروفون و چت آزاد نداریم.',
    );
  }
  function lines() {
    const box = $('lines');
    if (!box) return;
    box.replaceChildren();
    if (!link.chat.length) add(box, 'small', '', 'هنوز پیامی نیست. تو سلام کن!');
    for (const m of link.chat.slice(-15)) {
      const p = link.atlas.lots.find((o) => o.id === m.id);
      if (!p || link.atlas.muted.includes(m.id)) continue;
      let row = add(box);
      add(row, 'b', '', name(p) + ' : ');
      row.append(phrases[m.line]);
    }
    box.scrollTop = box.scrollHeight;
  }
  function rowFor(p, justTravel = false) {
    const me = p.id === link.me.id,
      muted = link.atlas.muted.includes(p.id),
      isHere = me || link.players.some((v) => v.id === p.id),
      fav = link.atlas.liked.includes(p.id);
    const row = add(host, 'div', 'row');
    row.dataset.lot = p.id;
    let img = add(row, 'img');
    img.alt = '';
    img.src = PORTRAITS[p.profile.actor];
    const title = add(row, 'b', '', name(p) + (me ? ' · تو' : ''));
    add(title, 'small', '', roles[p.profile.role] + (isHere ? ' · آنلاین' : '') + ' · ' + fa(p.likes) + ' ♥');
    btn(row, me ? 'خانه' : 'بازدید', () => actions.travel(p.id), 'visit');
    if (me || justTravel) return;
    if (link.perm.life >= 2 && !muted)
      btn(row, 'ویترین', () => actions.open('life', { page: 'visitShop', value: p.id }), 'visit');
    if (p.playable && link.perm.build && !muted) {
      const copy = btn(row, 'کپی چالش', () => actions.remix(p.id), 'copy');
      copy.title = 'نسخه‌ای برای زمین خودت بساز';
    }
    btn(row, fav ? '♥' : '♡', () => actions.react('like', p.id, !fav), 'like').title = 'پسندیدن زمین';
    btn(row, muted ? 'رفع مسدودی' : 'مسدود', () => actions.react('block', p.id, !muted), 'mute');
    btn(row, 'گزارش', () => actions.open('flag', p), 'flag');
  }
  function flag(p) {
    add(
      host,
      'p',
      'info',
      'دربارهٔ ' + name(p) + ' چه چیزی را گزارش می‌کنی؟ با ثبت گزارش، ارتباط این بازیکن با تو هم بسته می‌شود.',
    );
    const list = add(host, 'div', 'choices');
    ['رفتار آزاردهنده', 'ساخت نامناسب', 'مزاحمت در گفت‌وگو'].forEach((v, i) =>
      btn(list, v, () => actions.react('flag', p.id, true, i), 'danger'),
    );
  }
  function friends() {
    const n = link.atlas.lots.length;
    add(
      host,
      'p',
      'info',
      `${fa(n)} زمین شخصی · ${fa(link.players.length + 1)} بازیکن آنلاین · ${fa(botNames.length)} بات. بات‌ها شخصیت‌های کامپیوتری‌اند و به زمین‌ها دست نمی‌زنند.`,
    );
    if (link.atlas.lots.some((p) => p.id !== link.me.id && p.playable) && link.perm.build)
      add(
        host,
        'p',
        'muted',
        'کپی چالش، هدف‌های دوستت را به زمین خودت اضافه می‌کند. زمان و ترتیب چالش او برای همهٔ هدف‌های زمینت پیشنهاد می‌شود. قبل از ثبت طرح را بررسی کن.',
      );
    for (let p of link.atlas.lots) rowFor(p);
    add(host, 'h3', '', 'بات‌های ایما جونیور');
    const list = add(host, 'div', 'choices');
    for (const b of bots) btn(list, (b.car ? '🚗 ' : '👋 ') + b.alias + ' · بات', () => actions.bot(b));
    add(
      host,
      'p',
      'muted',
      'روی اسم بات بزن تا نزدیک مسیرش بروی. بات‌ها با زمان سرور حرکت می‌کنند و از جمله‌های آماده استفاده می‌کنند.',
    );
  }
  function map() {
    const canvas = add(host, 'canvas');
    canvas.id = 'atlas';
    canvas.width = canvas.height = 820;
    const locate = mapDraw(canvas, link, actions.world().S, actions.world().game.goal());
    canvas.onclick = (e) => {
      const place = locate(e);
      if (place) actions.travel(place);
      else actions.toast('روی یک زمین شماره‌دار یا مرکز تفریحی بزن.');
    };
    add(
      host,
      'p',
      'info',
      'برای سفر روی نقشه بزن. بنفش: تو، صورتی: بازیکن‌ها، نقطه‌های تیره: بات‌ها. زمین‌های سبز مال شهروندان است.',
    );
    const links = add(host, 'div', 'tiles');
    landmarks.forEach((l, i) => {
      let n = btn(links, '', () => actions.travel(-i - 1), '');
      n.dataset.landmark = i;
      add(n, 'i', '', l.symbol);
      add(n, 'span', '', l.label);
    });
    add(host, 'h3', '', 'زمین‌های شهر');
    for (let p of link.atlas.lots) rowFor(p, true);
  }
  function help() {
    const a = link.mode === 'demo';
    add(
      host,
      'p',
      'info',
      a
        ? 'این نسخهٔ آزمایشی است. هر زبانهٔ تازه می‌تواند یک شهروند مهمان باشد. برای تست دونفره لینک را در دو مرورگر باز کن.'
        : 'با عضویت برنامه وارد شده‌ای. زمین و تاریخچه‌ات برای همین حساب و شهر هستند.',
    );
    const guide = [
      [
        'سفرها و نشان‌ها',
        'در میدان وارد گشت می‌شوی. دکمهٔ قطب‌نما یا J دفتر سفر را باز می‌کند. در هر مقصد کنار ستاره، تعامل یا X را بزن. جایزهٔ ویژه هر پنج دقیقه جابه‌جا می‌شود. برای تنظیم جوی‌استیک، آسمان و کیفیت روی تنظیمات یا O بزن.',
      ],
      [
        'تعامل',
        'برای فوتبال به چمن پشت باشگاه ستاره برو. نزدیک توپ دوربین را رو به دروازه بچرخان و شوت کن. کنار چرخ‌وفلک میدان سوار شو، کنار موشک پرتاب را ببین یا کنار آب موج بساز. نزدیک نیمکتِ زمین‌ها استراحت کن. در سفر زمان‌دار از حلقه‌های طلایی به‌ترتیب رد شو.',
      ],
      [
        'یک نقطه انتخاب کن',
        'در حالت ساخت روی چمن زمینت بزن. دکمهٔ + فهرست قطعه‌ها را باز می‌کند. برای چرخش، تصویر را بکش؛ با چرخ ماوس یا دکمه‌های کنار صفحه نزدیک شو.',
      ],
      [
        'سازندهٔ شهر',
        link.perm.ai
          ? 'متن ایده و نوع قطعه به مدل متصل فرستاده می‌شود. فقط ایدهٔ بازی بنویس و هیچ اطلاعات شخصی وارد نکن. اگر مدل جواب ندهد، مفسر محلی امتحان می‌شود.'
          : 'مفسر محلی، واژه‌ها و عددهای فارسی را به قطعه‌های قابل ساخت تبدیل می‌کند. مدل بیرونی برای این ورود روشن نیست.',
      ],
      [
        'ایده‌ها',
        '«یک خونه آبی با سقف قرمز و ۲ درخت بساز» یا «یه پارک بساز». اول پیش‌نمایش را ببین. تا وقتی تأیید نکنی، کسی تغییری نمی‌بیند. هر زمین تا ' +
          fa(LIMIT) +
          ' قطعه و سقف پیچیدگی جداگانه دارد.',
      ],
      [
        'ویرایش و بازگشت',
        'روی ساختمان بزن. مثلاً بنویس «سقفش رو بنفش کن» یا رنگ و اندازه را از ویرایش عوض کن. جابه‌جایی را بزن و بعد نقطهٔ جدید را انتخاب کن. با دو فلش می‌توانی تا ۲۰ تغییر اخیرت را برگردانی و دوباره انجام بدهی.',
      ],
      [
        'یک بازی برای همه بساز',
        'ستاره، دروازه، سیبل، سکوی پرش و شتاب‌دهنده را ترکیب کن. مثلاً «۴ ستاره و ۳ سیبل به ترتیب در ۹۰ ثانیه». سپس وارد گشت شو. هرکس در بازدید از زمینت می‌تواند همین چالش را جداگانه بازی کند. برای تمرین، «مسابقه با بات» را بزن. یک حریف تمرینی از همان هدف‌ها مسیر پیدا می‌کند. تا می‌توانی زودتر از او تمام کن. سیبل‌ها را با ابزار و از فاصلهٔ نزدیک بزن. امتیازها برای همین نوبت‌اند.',
      ],
      [
        'گشت و سفر',
        'با WASD یا جهت‌ها حرکت کن. با کشیدن تصویر یا Q و E بپیچ. Shift دویدن، فاصله پرش یا ترمز، F ماشین شخصی، R ابزار، M نقشه، C شخصیت، T پیام و B ساخت یا گشت. برای حرکت جوی‌استیک را از مرکز به هر سمت بکش. با انگشت دوم صفحه را بچرخان یا دویدن را نگه دار.',
      ],
      [
        'همکاری بدون خرابکاری',
        'در شهروندان، کنار زمین‌هایی که بازی دارند «کپی چالش» را بزن. تا ۱۰ هدف را می‌توانی نگه داری، عوض کنی یا به آن‌ها قطعهٔ تازه اضافه کنی. این تغییر، زمین سازندهٔ اول را عوض نمی‌کند.',
      ],
      [
        'امنیت و گفت‌وگو',
        'نام و پیام را از گزینه‌ها انتخاب کن. به جای معرفی خودت، نقش دلخواهت را نشان بده. برای گزارش یا قطع ارتباط، فهرست شهروندان را باز کن. هیچ بات یا بازیکنی نمی‌تواند زمینت را ویرایش کند.',
      ],
    ];
    for (let [title, text] of guide) {
      add(host, 'h3', '', title);
      add(host, 'p', '', text);
    }
    if (!a) btn(host, 'خروج از شهر', actions.logout, 'secondary');
  }
  return { map, talk, lines, flag, friends, help, current };
}

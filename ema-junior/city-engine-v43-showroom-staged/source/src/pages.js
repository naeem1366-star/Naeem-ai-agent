import { dealer } from '../shared/fleet.js';
import { university, cost } from '../shared/academy.js';
import { LIMIT, catalog } from '../shared/city.js';
import { add } from './forms.js';
import { buildingRoomPreview, roomPreview } from './room.js';
import { fa, center } from '../shared/city.js';
import { byKey, centers, sites, productOf, offerValue } from '../shared/district.js';
import {
  icons,
  groups,
  guide,
  tasks,
  levels,
  decor,
  themes,
  teams,
  jobPay,
  medalNames,
  milestones,
  stageOf,
  reports,
  replies,
  seasons,
} from '../shared/life.js';
const sum = (a) => a.reduce((s, v) => s + v, 0);
const status = {
  yes: 'تأیید شد',
  no: 'تأیید نشد',
  pending: 'منتظر خانواده',
  practice: 'تمرین مهمان',
  cancelled: 'لغو شد',
};
const timing = (v, date) => fa(Math.ceil((date - v.now) / 60000)) + ' دقیقه';
const worth = (v, id) =>
  v.deals.filter((d) => d.owner === id).reduce((s, x) => s + offerValue(x), 0) +
  (v.building ? 30 * v.profile.rank : 10);
const formattedDate = (day) =>
  new Intl.DateTimeFormat('fa-IR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    timeZone: 'Asia/Tehran',
  }).format(new Date(day * 86400000));
export function pages(screen, c) {
  const {
    v,
    stage,
    root,
    id,
    profile: u,
    box,
    h,
    p,
    action,
    label,
    sub,
    line,
    row,
    select,
    go,
    nav,
    send,
    link,
    details,
    allowTravel,
    travel,
    confetti,
    toast,
    approve,
  } = c;
  const answered = [...v.rows.filter((x) => x.decision === 'yes'), ...v.studyWeek],
    today = v.rows.filter((q) => q.day === v.day),
    real = sum(u.real),
    skill = sum(Object.values(u.skills)),
    w = u.work;
  const dailyEarn = sum(answered.filter((a) => a.day === v.day).map((x) => x.pay));
  const next = v.list.map((i) => tasks[i]).find((t) => !today.some((a) => a.task === t.id));
  function card(parent, icon, title, detail, where) {
    const a = action('', () => nav(where), parent, 'destination');
    add(a, 'i', 'badge', icon);
    const body = box(a, 'word');
    label(title, body);
    sub(detail, body);
    a.dataset.page = where;
    return a;
  }
  function hint(text) {
    return add(root, 'p', 'tip', text);
  }
  function jobCard(j) {
    const n = u.skills[j.key] || 0,
      work = u.lastDay === v.day ? u.shifts : 0;
    const b = box();
    label(j.job + ' · مهارت ' + fa(1 + Math.floor(n / 2)), b);
    sub('ابزار: ' + j.tool + ' · ' + j.steps.join('، '), b);
    sub(
      v.strict
        ? 'با تمرین یک ' + decor[productOf(j.key)] + ' و مهارت می‌گیری؛ این کار درآمد نقدی ندارد.'
        : 'دستمزد پایه: ' +
            fa(jobPay(n, u.helper)) +
            ' کردیت و یک ' +
            decor[productOf(j.key)] +
            ' · پاداش ملک جداست.',
      b,
    );
    if (w) action('ادامهٔ کار فعلی', () => go('jobs'), b);
    else if (work >= 3) sub('سه کار امروز انجام شد. حالا وقت استراحت است.', b);
    else if (link.perm.build)
      action(
        'شروع کار در ' + j.label,
        () => {
          if (allowTravel())
            send('begin', { job: j.key }, () => {
              travel(j.id);
              toast('پیاده به نشان فیروزه‌ای برو و «انجام» را بزن.');
            });
        },
        b,
      );
  }
  if (screen === 'hub') {
    const hero = box(root, 'passHero');
    sub(formattedDate(v.day) + (stage >= 4 ? ' · فصل ' + seasons[v.cycle % 4] : ''), hero);
    label('سلام، ' + link.me.profile.alias + '!', hero);
    sub('سطح خانه ' + fa(v.building ? u.rank : 1) + '  ·  ' + fa(real) + ' کار واقعی تأییدشده', hero);
    const art = box(hero, 'sprouts');
    art.ariaHidden = 'true';
    for (let j = 0; j < 3; j++) add(art, 'i');
    add(art, 'em', '', '★');
    if (u.intro < guide.length)
      action(
        (!u.intro ? 'از اینجا شروع کن' : 'ادامهٔ راهنما') + ' · ' + guide[u.intro][0],
        () => go('guide'),
        hero,
        'startTour',
      );
    if (stage >= 2 && w) {
      let r = row(
        'کار ناتمام: ' + byKey(w.job).job,
        w.step === 3 ? 'به پرسش آخر جواب بده.' : byKey(w.job).steps[w.step],
        root,
        '🧭',
      );
      action('ادامه', () => go('jobs'), r);
    }
    if (v.strict) {
      const a = action('', () => go('daily'), root, 'toSchool');
      a.dataset.page = 'daily';
      const icon = add(a, 'i', '', '✦');
      const word = box(a, 'word');
      label('گوشی پژوهشگر', word);
      sub('۲۰ پژوهش تازه، ورزش و یادداشت‌های من', word);
      add(a, 'span', '', '←');
    }
    if (!v.strict && next && today.length < 3) {
      const r = row(
        'پیشنهاد امروز: ' + next.title,
        fa(next.min) + ' دقیقه · ' + fa(next.pay) + ' کردیت با تأیید خانواده',
        root,
        icons[next.group],
      );
      action('ببین', () => go('daily'), r, 'soft');
    }
    const list = box(root, 'passGrid');
    if (v.strict) {
      card(list, '🔭', 'دانشگاه', 'خواندن پژوهش‌ها', 'shelf');
      card(list, '🏃', 'ورزش', 'بدون عکس و ویدیو', 'motion');
    } else card(list, '🌤️', 'امروز', fa(dailyEarn) + ' کردیت گرفته‌ای', 'daily');
    card(list, '🏎️', 'نمایشگاه شتاب', 'خرید و گاراژ من', 'motors');
    card(list, '🏡', 'خانهٔ من', u.finish ? 'در حال ارتقا' : levels[v.building ? u.rank : 1], 'home');
    card(list, '🏦', 'بانک', fa(v.vault) + ' پس‌انداز', 'bank');
    card(list, '🗺️', 'محله‌ها', stage > 1 ? 'خیابان سپیدار' : 'بانک سپیدار', 'places');
    if (stage >= 2) {
      card(list, '🧰', 'شغل‌ها', fa(centers.length - 1) + ' کار مختلف', 'jobs');
      card(list, '🛍️', 'بازارچه', 'کوله و فروشگاه', 'shop');
      card(list, '🔑', 'املاک', v.strict ? 'خرید و ارتقا' : 'خرید، اجاره، معاوضه', 'estate');
    }
    if (!v.strict && stage >= 2 && u.trade && link.perm.build)
      card(list, '📦', 'سفارش‌ها', fa(v.orders.length) + ' درخواست باز', 'orders');
    if (stage >= 3) card(list, '🌳', 'باغ همگانی', fa(v.garden) + ' بذر کاشته شد', 'team');
    card(list, '🏅', 'پیشرفت', 'هفته و نشان‌ها', 'progress');
    card(list, '📖', 'راهنما', 'قدم‌به‌قدم', 'guide');
    if (!v.strict && link.mode === 'demo')
      hint(
        'مهمان آزمایشی هستی. در این ورود، اعتبار مجازی است و گزارش‌ها برای خانواده فرستاده نمی‌شوند. برای بازگشت دائمی باید از اپ وارد شوی.',
      );
  } else if (screen === 'daily') {
    const top = box(root, 'dayHero');
    label('امروز بیرون از بازی چه کنیم؟', top);
    sub('حداکثر سه گزارش در روز · ' + fa(dailyEarn) + ' کردیت امروز · بدون جریمهٔ غیبت', top);
    if (!v.linked)
      hint(
        link.mode === 'demo'
          ? 'در حالت مهمان فقط مراحل گزارش را تمرین می‌کنی. تأیید و پاداش واقعی نیاز به ورود از اپ خانواده دارد.'
          : 'برای ثبت گزارش باید اپ، حسابت را به بزرگ‌ترت متصل کند.',
      );
    for (const task of v.list.map((i) => tasks[i])) {
      const item = today.find((x) => x.task === task.id),
        b = box();
      const r = row(
        task.title,
        groups[task.group] + ' · ' + fa(task.min) + ' دقیقه · ' + fa(task.age) + ' تا ۱۵ سال',
        b,
        icons[task.group],
      );
      add(r, 'span', 'price', fa(task.pay) + ' کردیت');
      p(task.about, b);
      if (item) {
        label(status[item.decision], b);
        if (item.reply != null) sub('پاسخ خانواده: ' + replies[item.reply], b);
      } else if (today.length < 3 && (v.linked || link.mode === 'demo'))
        action(
          'گزارش انجام کار · ' + { 10: 'آسان', 20: 'متوسط', 30: 'ویژه' }[task.pay],
          () => go('report', task.id),
          b,
          'soft',
        );
      else sub('می‌توانی بدون ثبت گزارش هم امتحانش کنی.', b);
    }
    action('تاریخچه و پیشرفت هفتگی', () => go('progress'));
  } else if (screen === 'report') {
    const task = tasks[details];
    h(task.title);
    p(task.about);
    hint('اگر انجامش دادی، جملهٔ مناسب را انتخاب کن. هیچ عکسی از تو نمی‌خواهیم.');
    const s = select(root, reports);
    s.ariaLabel = 'گزارش من';
    action(v.linked ? 'ارسال برای بزرگ‌ترم' : 'ثبت تمرینی بدون جایزه', () =>
      send('report', { day: v.day, task: task.id, report: +s.value }, () => go('daily')),
    );
    action('بعداً انجام می‌دهم', () => go('daily'), root, 'soft');
  } else if (screen === 'progress') {
    const xp = real * 25 + skill * 8 + u.help * 10 + (u.rank - 2) * 15;
    h('سطح ' + fa(1 + Math.floor(xp / 80)) + ' · ' + fa(xp) + ' تجربه');
    const last = answered.filter((a) => a.day > v.day - 7);
    sub(fa(last.length) + ' تأیید در هفت روز اخیر · ' + fa(sum(last.map((a) => a.pay))) + ' کردیت');
    const week = box(root, 'week');
    for (let i = 6; i >= 0; i--) {
      const n = last.filter((a) => a.day === v.day - i).length;
      const d = box(week, 'day');
      label(fa(n), d);
      add(d, 'i').style.height = 6 + n * 12 + 'px';
      sub(
        i === 0
          ? 'امروز'
          : formattedDate(v.day - i)
              .split(' ')[0]
              .slice(0, 2),
        d,
      );
    }
    row('شهرت اجتماعی', fa(real * 2 + u.help * 3) + ' · فقط کارهای واقعی و همکاری عمومی');
    row(
      'مهارت و کیفیت کسب‌وکار',
      fa(skill) +
        ' کار · ' +
        fa(u.sales) +
        ' فروش · کیفیت ' +
        fa(Math.min(5, 1 + Math.floor(u.sales / 3))) +
        ' از ۵',
    );
    row('مشارکت و دارایی', fa(u.help) + ' بذر عمومی · ارزش تخمینی املاک ' + fa(worth(v, id)) + ' کردیت');
    h('نشان‌ها');
    const badges = [
      u.real[0],
      u.real[4],
      u.real[3],
      u.rank >= 3 && skill >= 1,
      u.real[1],
      u.sales >= 3,
      u.help && u.real[2],
    ];
    const bar = box(root, 'choicesLife');
    medalNames.forEach((name, i) =>
      add(bar, 'span', badges[i] ? 'won' : 'locked', (badges[i] ? '★ ' : '○ ') + name),
    );
    if (stage >= 4) {
      h('پیشنهادها');
      sub('دوست داری کدام کار را زودتر ببینی؟');
      const r = box(root, 'choicesLife');
      groups.forEach((g, i) =>
        action(g, () => send('interest', { group: i }), r, u.interest === i ? 'cta' : 'soft'),
      );
    }
    action(
      (u.notify ? 'خاموش' : 'روشن') + ' کردن خوشامد روزانه',
      () => send('notify', { on: !u.notify }),
      root,
      'soft',
    );
    if (v.strict) action('پژوهش‌ها و گزارش‌های ورزشی من', () => go('notebook'));
    h(v.strict ? 'گزارش‌های خانوادگی قبلی' : '۳۰ گزارش اخیر');
    if (!v.rows.length) p('هنوز گزارشی ثبت نکرده‌ای.');
    for (const a of v.rows)
      row(
        tasks[a.task].title,
        formattedDate(a.day) +
          ' · ' +
          status[a.decision] +
          (a.decision === 'yes' ? ' · ' + fa(a.pay) + ' کردیت' : '') +
          (a.reply != null ? ' · ' + replies[a.reply] : ''),
      );
  } else if (screen === 'building') {
    const kind = details?.item?.kind || 'house';
    const title = catalog[kind]?.[0] || 'ساختمان';
    h(title + ' · فضای داخلی');
    sub('چیدمان اختصاصی، بخش کاری و کارکنان این ساختمان');
    const room = box(root, 'room3d');
    c.dispose(buildingRoomPreview(room, kind));
    p('برای دیدن بخش‌های مختلف، نمای سه‌بعدی را با انگشت بچرخان.');
    action('بازگشت به شهر', () => c.close(), root, 'back');
  } else if (screen === 'home') {
    const address = center(id);
    sub('سند پایهٔ ' + fa(id) + ' · ' + fa(address.x) + '، ' + fa(address.z) + ' · غیرقابل فروش');
    h(levels[v.building ? u.rank : 1] + ' · سطح ' + fa(v.building ? u.rank : 1) + ' از ۵');
    const room = box(root, 'room3d');
    c.dispose(roomPreview(room, u, c.slot, c.setSlot));
    sub('نمای اتاق را بکش تا بچرخد. روی وسیله یا جای خالی بزن.');
    if (!link.perm.build) {
      action('رفتن به زمینم', () => nav('visit'));
      return;
    }
    const theme = box(root, 'choicesLife');
    themes.forEach((color, i) =>
      action(color, () => send('theme', { color: i }), theme, i === u.theme ? 'cta' : 'soft'),
    );
    if (stage > 1) {
      const slots = box(root, 'choicesLife');
      u.slots
        .slice(0, u.rank + 1)
        .forEach((i, n) =>
          action(
            fa(n + 1) + ' · ' + (decor[i] || 'خالی'),
            () => c.setSlot(n),
            slots,
            n === c.slot ? 'cta' : 'soft',
          ),
        );
      const was = u.slots[c.slot],
        options = box(root, 'choicesLife');
      if (was != null)
        action('بردار', () => send('place', { slot: c.slot, sku: null, was }), options, 'soft');
      decor.forEach((v, i) => {
        if (u.bag[i])
          action('بگذار: ' + v, () => send('place', { slot: c.slot, sku: i, was }), options, 'cta');
      });
      if (u.showRoom) action('خصوصی کردن اتاق', () => send('hideRoom'), options, 'soft');
      else if (u.trade && link.perm.build)
        action(
          'نمایش اتاق به همسایه‌ها',
          () =>
            approve('فقط رنگ و چیدمان اتاق به همسایه‌های مجاز نشان داده می‌شود. موافقی؟', () =>
              send('shareRoom'),
            ),
          options,
          'soft',
        );
      action('خرید وسایل از بازارچه', () => go('shop'), options, 'soft');
    }
    const r = line();
    if (link.perm.build) action('ساخت و نمای بیرونی', () => nav('build'), r);
    action('رفتن به زمینم', () => nav('visit'), r, 'soft');
    if (v.strict && link.perm.build) {
      h('فضای ساخت · ' + fa(u.capacity) + ' قطعه');
      if (u.capacity < LIMIT)
        action(
          'افزایش به ' + fa(Math.min(LIMIT, u.capacity + 4)) + ' قطعه · ۵ کردیت',
          () =>
            approve('برای ساخت‌وساز بیشتر ۵ کردیت از کیف کم شود؟', () =>
              send('expand', { capacity: u.capacity }),
            ),
          root,
          'soft',
        );
    }
    if (u.rank >= 5 || !v.building || !link.perm.build) return;
    h('ارتقا به سطح ' + fa(u.rank + 1));
    if (u.finish) {
      const ready = u.finish <= v.now;
      p(
        ready
          ? 'ساخت کامل شد.'
          : 'تا تحویل رایگان حدود ' + timing(v, u.finish) + ' مانده. می‌توانی از بازی خارج شوی.',
      );
      if (ready) action('تحویل رایگان', () => send('collect', { rank: u.rank }, confetti));
      else
        action(
          'تکمیل زودتر · ۱۰ کردیت',
          () =>
            approve('۱۰ کردیت هزینه دارد. می‌توانی بدون هزینه صبر کنی.', () =>
              send('speed', { rank: u.rank }, confetti),
            ),
          root,
          'soft',
        );
    } else {
      const req = [0, 0, 0, 1, 3][u.rank];
      sub('یک جای تازه برای وسیله و یک هدیه.');
      if (req > real) {
        hint('برای این مرحله ' + fa(req - real) + ' کار واقعی دیگر باید تأیید شود.');
        action('کارهای امروز', () => go('daily'));
      } else {
        if (v.strict) {
          const n = fa(cost.home[u.rank]);
          const start = (useBrick) =>
            approve('ارتقا با ' + n + ' کردیت' + (useBrick ? ' و یک بسته مصالح' : '') + ' شروع شود؟', () =>
              send('upgrade', { rank: u.rank, useBrick }),
            );
          action('شروع ارتقا · ' + n + ' کردیت · ۲۴ ساعت', () => start(false));
          if (u.bag[6]) action('با مصالح · ' + n + ' کردیت · ۱۲ ساعت', () => start(true), root, 'soft');
          return;
        }
        action('شروع رایگان · ۲۴ ساعت', () => send('upgrade', { rank: u.rank }));
        if (u.bag[6])
          action(
            'استفاده از یک بسته مصالح · ۱۲ ساعت',
            () => send('upgrade', { rank: u.rank, useBrick: true }),
            root,
            'soft',
          );
      }
    }
  } else if (screen === 'places') {
    const hero = box(root, 'dayHero');
    label('خیابان سپیدار', hero);
    sub('لبهٔ غربی شهر · به یک ایستگاه برو و جلوی ساختمان «ورود» را بزن.', hero);
    for (const j of [dealer, ...(v.strict ? [university] : []), ...(v.strict ? centers : centers.slice(0, stage === 1 ? 1 : centers.length))]) {
      const r = row(
        j.label,
        j.job
          ? j.job + ' · ' + j.tool
          : j.key === 'motors'
            ? 'نمایشگاه خودرو و گاراژ'
            : j.key === 'university'
              ? 'پژوهش‌های خواندنی'
              : 'حساب و صورت‌حساب',
        root,
        j.symbol,
      );
      action('برو', () => travel(j.id), r).dataset.site = j.key;
    }
    if (stage >= 2) action('شرق شهر · کوی خانه‌ها', () => go('estate'));
    action('نقشهٔ کامل', () => nav('map'), root, 'soft');
  } else if (screen === 'site') {
    const j = byKey(details);
    h(j.symbol + ' ' + j.label);
    if (v.strict && j.key === 'school') action('گوشی پژوهشگر · ۲۰ موضوع امروز', () => go('daily'));
    sub('ورود به ایستگاه خدمات شهر');
    const names = {
      shop: 'خرید و فروش در بازارچه',
      estate: 'بازار املاک',
      daily: 'مطالعه و یادگیری',
      team: 'باغ همگانی',
      journey: 'فوتبال و مسابقات',
      home: 'طراحی خانه',
    };
    if (names[j.page] && (j.page !== 'team' || stage >= 3)) action(names[j.page], () => nav(j.page));
    if (j.job) jobCard(j);
    action('دیدن همهٔ ایستگاه‌ها', () => go('places'), root, 'soft');
  } else if (screen === 'jobs') {
    if (w) {
      const j = byKey(w.job);
      h(j.symbol + ' ' + j.label + ' · ' + j.job);
      if (w.step === 3) {
        p(j.question);
        const options = box(root, 'choicesLife');
        j.answers.forEach((a, i) =>
          action(
            a,
            () =>
              send('answer', { answer: i }, () => {
                confetti();
                if (v.strict) {
                  go('shop');
                  toast('مهارت و یک وسیله گرفتی.');
                  return;
                }
                go('bank');
                toast('دستمزد در صورت‌حساب ثبت شد.');
              }),
            options,
            'soft',
          ),
        );
      } else {
        const b = box(root, 'dayHero');
        label('نوبت ' + fa(w.step + 1) + ' از ۳ · ' + j.steps[w.step], b);
        sub('با جوی‌استیک داخل حلقهٔ فیروزه‌ای برو و «انجام» را بزن. کار بدون محدودیت زمان ذخیره می‌شود.', b);
        j.steps.forEach((step, i) =>
          row(
            step,
            i < w.step ? 'انجام شد' : i === w.step ? 'الان' : 'بعدی',
            root,
            i < w.step ? '✓' : fa(i + 1),
          ),
        );
        action('رفتن به ' + j.label, () => travel(j.id));
        action('برگشت به بازی', c.close, root, 'soft');
      }
      action(
        'لغو این کار',
        () => approve('پیشرفت همین کار از ابتدا خواهد شد. ادامه می‌دهی؟', () => send('quit')),
        root,
        'soft',
      );
      return;
    }
    hint(
      v.strict
        ? 'هر تمرین سه مرحله و یک معما دارد. جایزهٔ آن مهارت و وسیله است.'
        : 'در هر کار سه مرحلهٔ حضوری و یک معما داری. روزی سه کار دستمزد می‌گیرند. لازم نیست امروز همه را انجام بدهی.',
    );
    for (const j of centers.filter((a) => a.job)) jobCard(j);
  } else if (screen === 'team') {
    const n = stageOf(v.garden);
    const b = box(root, 'dayHero');
    label('پارک شهر با دست‌های ما', b);
    sub('مرحلهٔ ' + fa(n) + ' از ۴ · ' + fa(v.garden) + ' بذر ' + (stage >= 4 ? 'در این فصل' : ''), b);
    sub(
      n < 4
        ? fa(milestones[n] - v.garden) + ' بذر تا رویش ردیف تازهٔ درخت‌ها'
        : 'تمام ردیف‌های این باغ شکوفا شده‌اند.',
      b,
    );
    h('انجمنت را برای کاشت امروز انتخاب کن');
    teams.forEach((title, i) => {
      const l = row(
        title,
        fa(v.board.find((q) => q.team === i)?.n || 0) + ' بذر',
        root,
        ['🌷', '🪵', '📗'][i],
      );
      if (!v.planted && u.bag[7] && link.perm.build)
        action(
          'کاشت',
          () =>
            approve('یک بذر از کوله برداشته می‌شود و به پروژهٔ مشترک اضافه می‌شود.', () =>
              send('plant', { team: i }, confetti),
            ),
          l,
          'soft',
        );
    });
    if (v.planted) hint('امروز یک بذر کاشتی؛ ممنون از همراهی‌ات!');
    else if (!u.bag[7]) action('تهیهٔ بذر از بازارچه', () => go('shop'));
    action('دیدن پارک شهرداری', () => travel(byKey('hall').id));
  } else if (screen === 'guide') {
    const lessons = guide.filter(
      ([, , route]) =>
        !(stage < 2 && ['jobs', 'estate'].includes(route)) && (link.perm.build || route !== 'build'),
    );
    const i = Number.isInteger(details) ? details : Math.min(u.intro, lessons.length - 1);
    const [name, about, route] = lessons[i];
    const b = box(root, 'dayHero');
    sub('بلدِ شهر · قدم ' + fa(i + 1) + ' از ' + fa(lessons.length), b);
    label(name, b);
    p(
      v.strict && route === 'daily'
        ? 'در گوشی پژوهشگر، یک فعالیت انتخاب کن. گزارش را با زبان خودت بنویس. فقط مدیر می‌تواند پاداش بدهد.'
        : v.strict && route === 'estate'
          ? 'می‌توانی از شهرداری ملک بخری و آن را ارتقا بدهی.'
          : about,
      b,
    );
    const l = line();
    action('امتحان کن', () => send('intro', { step: Math.max(u.intro, i + 1) }, () => nav(route)), l);
    action(
      i === lessons.length - 1 ? 'تمام' : 'قدم بعد',
      () =>
        send('intro', { step: i === lessons.length - 1 ? guide.length : Math.max(u.intro, i + 1) }, () =>
          i === lessons.length - 1 ? go('hub') : go('guide', i + 1),
        ),
      l,
      'soft',
    );
    const r = box(root, 'choicesLife');
    lessons.forEach((a, n) =>
      action(fa(n + 1) + ' · ' + a[0], () => go('guide', n), r, n === i ? 'cta' : 'soft'),
    );
  }
}

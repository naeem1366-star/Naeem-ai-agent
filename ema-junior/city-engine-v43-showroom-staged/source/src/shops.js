import { model } from '../shared/fleet.js';
import { roomPreview } from './room.js';
import { fa } from '../shared/city.js';
import { productNames, kinds } from '../shared/life.js';
import { centers, properties, offerValue, byKey, productOf } from '../shared/district.js';
import { add } from './forms.js';
function number(parent, title, min, max, value = min) {
  const field = add(parent, 'label', 'field', title),
    i = add(field, 'input');
  Object.assign(i, { type: 'number', min, max, step: 1, value, inputMode: 'numeric', dir: 'ltr' });
  return i;
}
export function shops(screen, c) {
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
    travel,
    approve,
    nick,
    confetti,
    toast,
  } = c;
  const ready = link.perm.build,
    trade = !v.strict && ready && u.trade,
    other = screen === 'visitShop' ? details : null;
  const price = (n) => fa(n) + ' کردیت';
  const ask = (title, cmd, d, after) => approve(title, () => send(cmd, d, after));
  const place = (pid) => properties[pid - 1];
  function orders(items) {
    if (!items.length) sub('هنوز کالایی در این ویترین نیست.');
    for (const o of items) {
      const r = row(
        productNames[o.sku] + ' · ' + nick(o.uid),
        price(o.price) + ' برای هر کدام · ' + fa(o.qty) + ' عدد',
      );
      if (o.uid === id && ready)
        action('پس بگیر', () => send('offer', { price: o.price, sku: o.sku, qty: 0, rev: o.rev }), r, 'soft');
      else if (trade && o.uid !== id)
        action(
          'خرید',
          () =>
            ask(
              'یک ' + productNames[o.sku] + ' از ' + nick(o.uid) + ' به قیمت ' + price(o.price) + ' می‌خری؟',
              'buy',
              { seller: o.uid, sku: o.sku, price: o.price, rev: o.rev },
            ),
          r,
        );
    }
  }
  if (screen === 'orders') {
    h('سفارش ساخت برای همسایه');
    sub(
      'هر نفر یک سفارش باز دارد. هزینه فقط هنگام تحویل موفق کسر می‌شود. پولی کنار گذاشته نمی‌شود. برای انجام سفارش باید مهارت و محصول آن را داشته باشی.',
    );
    if (!v.orders.some((o) => o.customer === id) && trade) {
      const choice = select(
        root,
        Object.fromEntries(
          centers.filter((o) => o.job).map((j) => [j.key, j.job + ' · ' + productNames[productOf(j.key)]]),
        ),
      );
      choice.ariaLabel = 'خدمت موردنیاز';
      const r = line(),
        n = number(r, 'دستمزد پیشنهادی', 1, 20, 8);
      action(
        'سفارش می‌دهم',
        () =>
          ask(
            'یک ' +
              productNames[productOf(choice.value)] +
              ' از ' +
              byKey(choice.value).job +
              ' در برابر ' +
              price(n.value) +
              ' سفارش می‌دهی؟',
            'request',
            { job: choice.value, fee: +n.value },
          ),
        r,
      );
    }
    h('درخواست‌های باز');
    if (!v.orders.length) p('هنوز سفارشی ثبت نشده است.');
    for (const o of v.orders) {
      const j = byKey(o.job),
        sku = productOf(o.job);
      const r = row(j.job + ' · ' + productNames[sku], nick(o.customer) + ' · ' + price(o.fee));
      if (o.customer === id) action('لغو', () => send('withdrawOrder', { rev: o.rev }), r, 'soft');
      else if (trade && u.skills[o.job] && u.bag[sku])
        action(
          'تحویل',
          () =>
            ask(
              'یک ' + productNames[sku] + ' از کوله برداشته شود و ' + price(o.fee) + ' بگیری؟',
              'fulfill',
              o,
            ),
          r,
        );
      else action('تمرین شغل', () => go('site', o.job), r, 'soft');
    }
    action('بازارچهٔ محله', () => go('shop'), root, 'soft');
  } else if (screen === 'bank') {
    const b = box(root, 'passHero');
    sub('موجودی قابل خرج · کردیت شهر', b);
    label(fa(v.pocket) + ' کردیت', b);
    sub('پس‌انداز ' + fa(v.vault) + '  ·  مجموع خریداری‌شده ' + fa(v.bought), b);
    const stat = line();
    label('دریافت: ' + fa(v.totals.income), stat);
    label('هزینه: ' + fa(v.totals.cost), stat);
    label('خالص: ' + fa(v.totals.income - v.totals.cost), stat);
    if (v.strict) {
      sub('کردیت فقط با تأیید مدیر یا خرید تأییدشدهٔ بزرگ‌تر در اپ اضافه می‌شود.');
      action('فعالیت‌های مدرسه', () => go('daily'));
    } else sub('این اعتبار پول واقعی نیست. دریافتی شامل هدیهٔ ورود هم می‌شود.');
    h('جابه‌جایی بین حساب‌های خودم');
    const r = line(),
      n = number(r, 'مبلغ', 1, 10000, 10);
    action('پس‌انداز', () => send('save', { amount: +n.value }), r);
    action('برداشت', () => send('take', { amount: +n.value }), r, 'soft');
    if (stage >= 2 && trade && v.eligible.length) {
      h('هدیه به همسایه');
      sub('حداکثر ۱۵ در هر هدیه و ۳۰ در روز.');
      const t = line(),
        s = select(t, Object.fromEntries(v.eligible.map((k) => [k, nick(k)])));
      s.ariaLabel = 'گیرنده';
      const a = number(t, 'کردیت', 1, 15, 5);
      action(
        'انتقال',
        () =>
          ask(price(+a.value) + ' به ' + nick(+s.value) + ' هدیه می‌دهی؟ این هدیه برگشت‌پذیر نیست.', 'gift', {
            amount: +a.value,
            to: +s.value,
          }),
        t,
      );
    } else if (!v.strict && stage >= 2) sub('هدیه فقط بین دو حساب دارای مجوز مبادله در یک شهر فعال می‌شود.');
    action('دیدن ساختمان بانک', () => travel(byKey('bank').id), root, 'soft');
    h('صورت‌حساب · ۵۰ ثبت آخر');
    for (const e of v.ledger) {
      const r = row(
        (e.kind.startsWith('motor:')
          ? 'خرید خودرو · ' + model(e.kind.slice(6)).name
          : kinds[e.kind] || 'گردش حساب') + (e.peer ? ' · ' + nick(e.peer) : ''),
        new Date(e.at).toLocaleString('fa-IR', {
          timeZone: 'Asia/Tehran',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }) +
          ' · مانده ' +
          fa(e.balance),
      );
      add(r, 'span', e.amount > 0 ? 'gain' : 'cost', (e.amount > 0 ? '+' : '−') + fa(Math.abs(e.amount)));
      const d = add(r, 'details', 'receipt');
      add(d, 'summary', '', 'رسید');
      add(d, 'code', '', e.ref);
    }
  } else if (screen === 'estate') {
    h('کوی خانه‌ها · شرق ایما');
    sub(
      v.strict
        ? 'خانهٔ اول همیشه برای تو می‌ماند. اینجا زمین‌های شهرداری را می‌خری و ارتقا می‌دهی.'
        : 'زمین اول تو برای همیشه محفوظ است. اینجا ۱۲ ملک مستقل برای کل محله داریم. هر سطح ملک فعال، یک کردیت به دستمزد اضافه می‌کند؛ فقط بالاترین سطح حساب می‌شود.',
    );
    const sorted = [...v.deals].sort((a, b) => Number(b.owner === id) - Number(a.owner === id));
    for (const d of sorted) {
      const r = row(
        place(d.pid).label + ' · سطح ' + fa(d.rank),
        (d.owner === id ? 'ملک تو' : nick(d.owner)) +
          ' · ' +
          (d.until > v.now
            ? 'در اجاره'
            : d.mode === 'swap'
              ? 'معاوضه'
              : d.mode === 'rent'
                ? 'اجاره ' + price(d.price)
                : d.mode === 'sale'
                  ? 'فروش ' + price(d.price)
                  : 'بدون آگهی'),
        root,
        d.owner === id ? '🔑' : '🏘️',
      );
      action('سند', () => go('deed', d.pid), r, 'soft');
    }
    h('۳۰ تغییر مالکیت و اجارهٔ اخیر من');
    if (!v.history.length) sub('هنوز قراردادی نداری.');
    for (const x of v.history)
      row(
        place(x.pid).label + ' · ' + kinds[x.kind],
        nick(x.seller) +
          ' به ' +
          nick(x.buyer) +
          ' · ' +
          price(x.amount) +
          ' · ' +
          new Date(x.at).toLocaleDateString('fa-IR'),
      );
  } else if (screen === 'deed') {
    const d = v.deals.find((x) => x.pid === details);
    if (!d) return go('estate');
    const item = place(d.pid),
      base = { pid: d.pid, rev: d.rev },
      owner = d.owner === id,
      active = d.until > v.now;
    const b = box(root, 'dayHero');
    label(item.label + ' · سند ' + fa(d.pid), b);
    sub('مالک: ' + nick(d.owner) + ' · سطح ' + fa(d.rank) + ' · ارزش تخمینی ' + price(offerValue(d)), b);
    sub('مختصات قطعه: ' + fa(item.x) + ' ، ' + fa(item.z) + ' · نسخهٔ ' + fa(d.rev), b);
    if (active)
      p(
        'در اجارهٔ ' +
          nick(d.tenant) +
          ' تا ' +
          new Date(d.until).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' }),
      );
    else if (d.mode) {
      const description =
        d.mode === 'swap'
          ? 'معاوضه با ' + place(d.want).label
          : (d.mode === 'rent' ? 'اجارهٔ ۲۴ ساعته · ' : 'فروش · ') + price(d.price);
      h(description);
      if (owner && ready) action('حذف آگهی', () => send('list', { ...base, mode: '' }));
      else if (d.allowed && ready && (trade || !d.owner)) {
        if (d.mode === 'swap') {
          const my = v.deals.find((x) => x.pid === d.want);
          if (my.owner === id && !my.mode && !my.finish && my.until <= v.now)
            action('پذیرش معاوضه', () =>
              ask(
                'ملک «' + place(my.pid).label + '» را در برابر «' + item.label + '» واگذار می‌کنی؟',
                'swap',
                { ...base, otherRev: my.rev },
                confetti,
              ),
            );
          else sub('فقط مالک سند درخواستی، در صورت آزاد بودن ملک، می‌تواند بپذیرد.');
        } else
          action(d.mode === 'rent' ? 'اجاره کن' : 'خرید ملک', () =>
            ask(
              item.label + ' · ' + description + '؛ از موجودی تو کم شود؟',
              'buyProperty',
              { ...base, mode: d.mode, price: d.price },
              confetti,
            ),
          );
      } else if (!owner) sub('برای این قرارداد به دسترسی مبادله با مالک نیاز داری.');
    } else if (owner && ready) {
      if (d.finish) {
        if (d.finish <= v.now) action('تحویل ارتقا', () => send('completeProperty', base, confetti));
        else p('پایان ارتقا: ' + new Date(d.finish).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' }));
      } else {
        if (d.rank < 5)
          action(
            v.strict ? 'ارتقای ملک · ۱۲ کردیت، مصالح و ۲۴ ساعت' : 'ارتقای ملک · یک بسته مصالح و ۲۴ ساعت',
            () =>
              ask(
                v.strict
                  ? '۱۲ کردیت و یک بسته مصالح مصرف شود؟'
                  : 'در زمان ارتقا ملک قابل معامله نیست. یک بسته مصرف شود؟',
                'develop',
                base,
              ),
            root,
            'soft',
          );
        if (trade) {
          h('قیمت پیشنهادی');
          const r = line(),
            input = number(r, 'کردیت', 1, offerValue(d) * 2, 15);
          for (const mode of ['sale', 'rent'])
            action(
              mode === 'sale' ? 'فروش' : 'اجاره',
              () =>
                ask(
                  'ثبت عمومی آگهی ' +
                    (mode === 'sale' ? 'فروش' : 'اجاره برای ۲۴ ساعت') +
                    ' با مبلغ ' +
                    price(+input.value) +
                    '؟',
                  'list',
                  { ...base, mode, price: +input.value },
                ),
              r,
            );
          sub('حداکثر فروش دو برابر ارزش؛ اجاره حداکثر ۲۵ کردیت.');
          const others = v.deals.filter(
            (x) => x.owner && x.owner !== id && x.allowed && !x.finish && x.until <= v.now,
          );
          if (others.length) {
            const r = line(),
              target = select(r, Object.fromEntries(others.map((x) => [x.pid, place(x.pid).label])));
            target.ariaLabel = 'ملک درخواستی';
            action(
              'پیشنهاد معاوضه',
              () =>
                ask('این ملک را برای معاوضه با ' + place(+target.value).label + ' عرضه کنی؟', 'list', {
                  ...base,
                  mode: 'swap',
                  want: +target.value,
                }),
              r,
              'soft',
            );
          }
        }
      }
    }
    action('بازدید سه‌بعدی', () => travel(item.id));
    action('همهٔ سندها', () => go('estate'), root, 'soft');
  } else if (other) {
    const room = v.neighbors.find((a) => a.uid === other);
    if (room) {
      h('اتاق ' + nick(other));
      const view = box(root, 'room3d');
      c.dispose(roomPreview(view, room, -1, () => {}));
      sub('اتاق همسایه را می‌توانی بچرخانی؛ فقط خودش می‌تواند آن را تغییر دهد.');
    }
    h('ویترین ' + nick(other));
    orders(v.offers.filter((x) => x.uid === other));
    action('شهروندان و گزارش', () => nav('friends'), root, 'soft');
  } else {
    const top = box(root, 'dayHero');
    label('کوله و فروشگاه من', top);
    sub(
      'سطح ' + fa(u.shop) + ' · حداکثر ' + fa(u.shop * 2) + ' عدد از هر کالا · ' + fa(u.sales) + ' فروش',
      top,
    );
    if (trade) action('سفارش خدمات همسایه‌ها', () => go('orders'));
    const bag = box(root, 'inventory');
    productNames.forEach((item, i) => {
      const b = box(bag, 'supply');
      label(['🛋️', '🪴', '🪑', '💡', '📚', '🖼️', '🧱', '🌱'][i] + ' ' + item, b);
      sub(fa(u.bag[i]) + ' در کوله', b);
      if (ready)
        action(
          'خرید · ' + fa(v.priceList[i]),
          () =>
            ask('یک ' + item + ' به قیمت ' + price(v.priceList[i]) + ' بخری؟', 'supply', {
              sku: i,
              price: v.priceList[i],
            }),
          b,
          'soft',
        );
    });
    action('چیدن وسایل در خانه', () => go('home'));
    if (stage >= 3) action('کاشت در باغ شهر', () => go('team'), root, 'soft');
    if (trade) {
      h('فروش به همسایه‌ها');
      const available = Object.fromEntries(
        productNames
          .map((title, i) => [i, title])
          .filter(([sku]) => u.bag[sku] && !v.offers.some((o) => o.sku === sku && o.uid === id)),
      );
      if (Object.keys(available).length) {
        const s = select(root, available);
        s.ariaLabel = 'کالای من';
        const r = line(),
          n = number(r, 'تعداد', 1, 2 * u.shop),
          priceBox = number(r, 'هر عدد', 1, 30, 5);
        action(
          'ثبت کالا',
          () =>
            ask(
              'عرضهٔ ' +
                fa(n.value) +
                ' ' +
                productNames[s.value] +
                ' به قیمت هر عدد ' +
                price(priceBox.value) +
                '؟ کالاها از کوله به ویترین می‌روند.',
              'offer',
              { price: +priceBox.value, qty: +n.value, sku: +s.value },
            ),
          r,
        );
      } else sub('ابتدا در یک کار شرکت کن یا از بازار کالا بخر.');
      if (u.shop < u.rank)
        action(
          'گسترش فروشگاه · ' + price(12 * u.shop),
          () =>
            ask('ظرفیت هر کالا دو عدد بیشتر می‌شود. هزینه ' + price(12 * u.shop) + ' است.', 'grow', {
              rank: u.shop,
            }),
          root,
          'soft',
        );
      if (!u.helper && u.shop > 1)
        action(
          'دستیار فروش · ۱۸ کردیت',
          () => ask('دستیار ۴ کردیت به دستمزد هر کار اضافه می‌کند. استخدام شود؟', 'helper', { rank: u.shop }),
          root,
          'soft',
        );
    }
    if (v.strict) sub('معاملهٔ پولی بین همسایه‌ها در حالت آموزشی متوقف است.');
    h('ویترین‌های محله');
    orders(v.offers);
  }
}

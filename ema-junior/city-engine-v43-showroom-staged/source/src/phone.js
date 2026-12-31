import { add, btn, $ } from './forms.js';
import { fa } from '../shared/city.js';
import { tasks } from '../shared/life.js';
import { byKey } from '../shared/district.js';
import { dayLabel, university, feedback, states, sources, fields, badges } from '../shared/academy.js';
export const requestKey = () =>
  globalThis.crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) => n.toString(16).padStart(2, '0')).join('');
export function planet(root) {
  const art = add(root, 'div', 'schoolArt');
  art.ariaHidden = 'true';
  add(art, 'i', 'schoolRoof');
  const building = add(art, 'span', 'schoolBuilding');
  for (let i = 0; i < 3; i++) add(building, 'i', 'schoolWindow');
  add(building, 'b', 'schoolDoor');
  add(art, 'em', 'schoolFlag', '✦');
}
export function toggle(parent, text) {
  const el = add(parent, 'label', 'acCheck'),
    input = add(el, 'input');
  input.type = 'checkbox';
  add(el, 'span', '', text);
  return input;
}
async function compress(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 6500000)
    throw Error('یک عکس معمولی و کوچک‌تر از ۶ مگابایت انتخاب کن.');
  const picture = await createImageBitmap(file);
  try {
    const cv = document.createElement('canvas');
    const factor = Math.min(1, 680 / Math.max(picture.width, picture.height));
    cv.width = Math.round(picture.width * factor);
    cv.height = Math.round(picture.height * factor);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(picture, 0, 0, cv.width, cv.height);
    for (const q of [0.78, 0.6, 0.42]) {
      const data = cv.toDataURL('image/jpeg', q).split(',')[1];
      if (data.length < 260000) return data;
    }
    throw Error('عکس را کوچک‌تر کن.');
  } finally {
    picture.close();
  }
}
function select(parent, options, selected = 0) {
  const el = add(parent, 'select');
  options.forEach((value, i) => el.add(new Option(value, String(i))));
  el.value = String(selected);
  return el;
}
const tabs = { daily: 'پژوهش', motion: 'ورزش', notebook: 'دفتر من', shelf: 'دانشگاه' };
export function phone(c, initial, refresh) {
  const { root, link, toast, travel, dispose } = c;
  const app = add(root, 'section', 'scholar');
  let tab = initial,
    filter = -1,
    v,
    selected = null,
    loading = false,
    alive = true,
    interval,
    received,
    notice = '',
    article = null,
    manager = false;
  const text = (host, s) => add(host, 'p', '', s),
    tiny = (host, s) => add(host, 'small', '', s),
    title = (host, s) => add(host, 'b', '', s),
    button = (host, s, fn, cls = 'acBtn') => btn(host, s, fn, cls);
  dispose(() => {
    alive = false;
    clearInterval(interval);
  });
  const clear = () => {
    clearInterval(interval);
    app.replaceChildren();
    $('popup').scrollTop = 0;
  };
  function show(where) {
    tab = where;
    filter = -1;
    selected = article = null;
    render();
  }
  async function run(action = 'state', data, next) {
    if (loading || !alive) return;
    loading = true;
    app.inert = true;
    try {
      v = await link.call('academy', action === 'state' ? { action } : { action, data, key: requestKey() });
      if (action === 'state') {
        try { manager = !!(await link.call('academy', { action: 'managerState' })).admin; } catch { manager = false; }
      }
      received = Date.now();
      if (!alive) return;
      next?.();
      render();
    } catch (err) {
      if (!alive) return;
      if (!v) {
        clear();
        text(app, 'دفتر باز نشد. اتصال را بررسی کن.');
        button(app, 'دوباره تلاش کن', () => run());
      } else toast(err.status ? err.message : 'ارتباط قطع شد. پیش از ارسال دوباره دفتر را بررسی کن.');
    } finally {
      app.inert = false;
      loading = false;
    }
  }
  function header() {
    const top = add(app, 'div', 'device');
    add(top, 'span', '', dayLabel(v.day));
    add(top, 'i');
    add(top, 'span', '', fa(v.used) + ' از ۳ ارسال');
    const sky = add(app, 'div', 'acSky');
    planet(sky);
    const copy = add(sky, 'div', 'acCopy');
    tiny(copy, tab === 'shelf' ? 'دانشگاه ستاره' : 'مدرسهٔ دانا');
    title(
      copy,
      {
        daily: 'امروز چه کشف می‌کنی؟',
        motion: 'وقت حرکت است!',
        notebook: 'ردپای کشف‌هایم',
        shelf: 'کشف‌های بچه‌های شهر',
      }[tab],
    );
    tiny(
      copy,
      {
        daily: '۲۰ موضوع تازه، انتخاب با تو',
        motion: 'بدون دوربین و موقعیت مکانی',
        notebook: 'یادداشت‌ها و پاسخ مدیر',
        shelf: 'فقط متن، بدون نام و عکس',
      }[tab],
    );
    const nav = add(app, 'nav', 'acTabs');
    for (const [id, label] of Object.entries(tabs)) {
      const n = button(nav, label, () => show(id), tab === id ? 'on' : '');
      n.dataset.tab = id;
      n.ariaPressed = String(tab === id);
    }
    if (manager) button(nav, 'میز مدیر', () => { location.hash = 'desk=1'; location.reload(); }, 'acLink');
  }
  function categories() {
    const row = add(app, 'div', 'acFilters');
    ['همه', ...fields.slice(0, 5)].forEach((s, i) =>
      button(
        row,
        s,
        () => {
          filter = i - 1;
          render();
        },
        i - 1 === filter ? 'selected' : '',
      ),
    );
  }
  function render() {
    if (!alive) return;
    clear();
    header();
    if (notice) {
      add(app, 'div', 'acInfo', notice);
      notice = '';
    }
    if (selected) return form(selected);
    if (tab === 'shelf') return shelf();
    if (tab === 'notebook') return notes();
    if (tab === 'daily') categories();
    else
      add(
        app,
        'div',
        'acInfo',
        'در جای امن و فقط به اندازهٔ توانت تمرین کن. اگر ناراحت شدی متوقف شو. نیازی به عکس یا ثبت موقعیت نیست.',
      );
    if (!v.write)
      tiny(
        app,
        link.mode === 'demo'
          ? 'پیش‌نمایش مهمان · فقط برای تمرین؛ چیزی ارسال نمی‌شود.'
          : 'برای ثبت گزارش با حساب ایما جونیور وارد شو.',
      );
    const group = add(app, 'div', 'acList');
    const topics = v.items.filter((t) =>
      tab === 'motion' ? t.group === 5 : t.group !== 5 && (filter < 0 || t.group === filter),
    );
    if (tab === 'daily' && filter === -1 && c.profile.interest === 1)
      topics.sort((a, b) => Number([1, 2].includes(b.group)) - Number([1, 2].includes(a.group)));
    for (const t of topics) {
      const a = v.mine.find((x) => x.day === v.day && x.slot === t.slot);
      const r = button(
        group,
        '',
        () => {
          selected = a || { ...t, grp: t.group };
          render();
        },
        'acTopic',
      );
      r.dataset.slot = t.slot;
      add(r, 'i', 'acBadge g' + t.group, badges[t.group]);
      const info = add(r, 'div', 'acTopicText');
      title(info, t.title);
      tiny(
        info,
        a
          ? states[a.state]
          : fields[t.group] + ' · ' + fa(t.minutes) + ' دقیقه' + (t.photo ? ' · عکس اختیاری' : ''),
      );
    }
    tiny(app, 'انتخاب موضوع و ارسال گزارش اختیاری است. هر روز می‌توانی حداکثر سه گزارش برای بررسی ثبت کنی.');
    if (tab === 'motion') {
      const extra = add(app, 'details', 'acPaper');
      add(extra, 'summary', '', 'فعالیت‌های آزاد امروز · بدون کردیت');
      for (const i of c.v.list) {
        const task = tasks[i];
        title(extra, task.title + ' · ' + fa(task.min) + ' دقیقه');
        text(extra, task.about);
      }
    }
    button(app, 'رفتن به مدرسهٔ دانا', () => travel(byKey('school').id), 'acLink');
  }
  function notes() {
    if (!v.mine.length) text(app, 'هنوز چیزی در دفتر نیست. یک موضوع از بخش پژوهش یا ورزش انتخاب کن.');
    const rows = add(app, 'div', 'acList');
    for (const a of v.mine) {
      const row = button(
        rows,
        '',
        () => {
          selected = a;
          render();
        },
        'acTopic',
      );
      add(row, 'i', 'acBadge g' + a.grp, badges[a.grp]);
      const copy = add(row, 'div', 'acTopicText');
      title(copy, a.title);
      tiny(copy, dayLabel(a.day) + ' · ' + states[a.state] + (a.published ? ' · در دانشگاه' : ''));
      add(row, 'span', a.state === 'yes' ? 'good' : '', '←');
    }
    button(app, 'تازه‌سازی دفتر', () => run('state'), 'acLink');
  }
  function shelf() {
    if (article) {
      let a = article;
      const r = add(app, 'article', 'acPaper');
      tiny(r, fields[a.grp] + ' · پژوهش یک هم‌شهری');
      title(r, a.title);
      text(r, a.excerpt);
      button(app, 'برگشت به قفسه', () => show('shelf'), 'acLink');
      return;
    }
    categories();
    const matches = v.library.filter((a) => filter < 0 || a.grp === filter);
    if (!matches.length) {
      const e = add(app, 'section', 'acPaper');
      title(e, 'اینجا منتظر یک کشف تازه‌ایم.');
      text(
        e,
        'وقتی نویسنده اجازه بدهد، مدیر می‌تواند نسخهٔ بی‌نام پژوهش را پس از بازبینی اینجا بگذارد. عکس‌ها به قفسه نمی‌آیند.',
      );
      button(e, 'انتخاب پژوهش', () => show('daily'));
    }
    for (const a of matches) {
      const r = button(
        app,
        '',
        () => {
          article = a;
          render();
        },
        'acBook',
      );
      tiny(r, fields[a.grp] + ' · بخوان ←');
      title(r, a.title);
      text(r, a.excerpt.slice(0, 80) + '…');
    }
    button(app, 'رفتن به دانشگاه ستاره', () => travel(university.id), 'acLink');
  }
  function form(a) {
    const motion = a.grp === 5;
    const card = add(app, 'section', 'acPaper');
    tiny(card, fields[a.grp] + ' · ' + fa(a.minutes) + ' دقیقه · بررسی توسط مدیر');
    title(card, a.title);
    text(card, a.prompt);
    if (a.id && a.state !== 'draft') {
      title(card, states[a.state]);
      if (a.reply != null) text(card, feedback[a.reply]);
      if (a.state === 'pending') text(card, 'مدیر گزارش را می‌خواند. نیازی نیست در بازی بمانی.');
      if (a.state === 'yes')
        text(card, 'پژوهش تأیید شد.' + (a.published ? ' نسخهٔ بی‌نام در دانشگاه است.' : ''));
      if (a.state === 'pending' || (a.state === 'yes' && a.opt)) cancel(a);
      return;
    }
    if (!a.id && v.write) {
      text(
        app,
        motion
          ? 'با شروع، زمان روی سرور ثبت می‌شود. گوشی را کنار بگذار و بعداً از «دفتر من» برگرد. تمرین باید راحت و امن باشد.'
          : 'از کتاب، مشاهدهٔ امن یا راهنمایی یک بزرگ‌تر کمک بگیر. با شروع، موضوع هفت روز در دفترت می‌ماند؛ می‌توانی از بازی خارج شوی.',
      );
      button(app, motion ? 'شروع زمان تمرین' : 'شروع پژوهش', () =>
        run('start', { day: v.day, slot: a.slot }, () => {
          selected = v.mine.find((i) => i.slot === a.slot && i.day === v.day);
          notice = 'در دفتر تو ذخیره شد.';
        }),
      );
      return;
    }
    let remaining = 0;
    if (motion && a.id) {
      const clock = add(app, 'div', 'acInfo');
      const tick = () => {
        remaining = Math.max(
          0,
          Math.ceil((a.opened + a.minutes * 60000 - v.now - (Date.now() - received)) / 1000),
        );
        clock.textContent = remaining
          ? 'زمان باقی‌مانده: ' +
            fa(Math.floor(remaining / 60)) +
            ':' +
            fa(String(remaining % 60).padStart(2, '0')) +
            ' · می‌توانی بازی را ببندی.'
          : 'وقت نوشتن تجربه‌ات است. لازم نیست از خودت عکس بگیری.';
      };
      tick();
      interval = setInterval(tick, 1000);
    }
    const min = motion ? 24 : 60;
    const note = add(app, 'textarea', 'acText');
    note.value = a.note || '';
    note.maxLength = 1200;
    note.rows = 5;
    note.ariaLabel = 'نوشتهٔ من';
    note.placeholder = motion
      ? 'چه تمرینی کردی و چه حسی داشتی؟'
      : 'با زبان خودت بنویس؛ چه چیزی فهمیدی و چطور به آن رسیدی؟';
    const help = tiny(app, '');
    note.oninput = () =>
      (help.textContent =
        fa(note.value.length) + ' نویسه · حداقل ' + fa(min) + ' · نام، نشانی و شماره ننویس.');
    note.oninput();
    if (!v.write) {
      text(app, 'این صفحه فقط برای تمرین خواندن و نوشتن است. متن ذخیره یا فرستاده نمی‌شود.');
      button(app, 'برگشت', () => show(tab), 'acLink');
      return;
    }
    let source,
      opt,
      photo,
      consent,
      processing = false;
    if (!motion) {
      const l = add(app, 'label', 'acControl', 'از کجا یاد گرفتی؟');
      source = select(l, sources.slice(0, 4));
      if (v.photo && [1, 2].includes(a.grp)) {
        const box = add(app, 'section', 'acPaper');
        title(box, 'عکس اختیاری، فقط برای مدیر');
        tiny(
          box,
          'فقط تصویر خود گیاه یا سنگ؛ بدون آدم، چهره، پلاک، نوشته و نشانهٔ محل. پس از تصمیم مدیر یا حداکثر ۴۸ ساعت از دسترس خارج می‌شود.',
        );
        const file = add(box, 'input', 'acFile');
        file.type = 'file';
        file.hidden = true;
        const pick = button(box, 'انتخاب عکس از گالری', () => file.click(), 'acSoft');
        file.accept = 'image/png,image/jpeg,image/webp';
        file.ariaLabel = 'انتخاب عکس از گالری';
        const preview = add(box, 'div');
        file.onchange = async () => {
          preview.replaceChildren();
          photo = undefined;
          pick.disabled = file.disabled = true;
          processing = true;
          try {
            if (!file.files[0]) return;
            photo = await compress(file.files[0]);
            const img = add(preview, 'img', 'acPhoto');
            img.src = 'data:image/jpeg;base64,' + photo;
            img.alt = 'پیش‌نمایش عکس خصوصی';
            consent = toggle(preview, 'عکس را بررسی کردم؛ شخص یا اطلاعات خصوصی در آن نیست.');
            button(
              preview,
              'حذف عکس',
              () => {
                photo = undefined;
                file.value = '';
                preview.replaceChildren();
              },
              'acLink',
            );
          } catch {
            file.value = '';
            toast('عکس معتبر و کوچک‌تر از ۶ مگابایت انتخاب کن.');
          } finally {
            pick.disabled = file.disabled = false;
            processing = false;
          }
        };
      }
      if (v.publish)
        opt = toggle(
          app,
          'اجازه می‌دهم مدیر نسخهٔ بی‌نام و ویرایش‌شده را در دانشگاه منتشر کند. این انتخاب روی نتیجهٔ بررسی اثری ندارد.',
        );
    }
    tiny(
      app,
      motion
        ? 'گزارش فقط برای مدیر مدرسه خواندنی است.'
        : 'نوشته برای مدیر است. فقط متن پیش‌نویس ذخیره می‌شود.',
    );
    const actions = add(app, 'div', 'acActions');
    button(actions, 'ارسال برای مدیر', () => {
      if (processing) return toast('عکس در حال آماده‌سازی است.');
      if (remaining) return toast('زمان تمرین هنوز تمام نشده.');
      if (photo && !consent.checked) return toast('پیش از ارسال، خصوصی بودن تصویر را بررسی کن.');
      if (note.value.trim().length < min) return toast('کمی بیشتر توضیح بده.');
      run(
        'send',
        {
          id: a.id,
          body: note.value,
          source: motion ? 4 : +source.value,
          opt: !!opt?.checked,
          ...(photo ? { photo } : {}),
        },
        () => {
          selected = v.mine.find((x) => x.id === a.id);
          notice = 'گزارش رسید. واریز فقط بعد از بررسی مدیر است.';
        },
      );
    });
    button(
      actions,
      'ذخیرهٔ متن',
      () =>
        run('save', { id: a.id, body: note.value }, () => {
          selected = null;
          tab = 'notebook';
          notice = 'متن در دفتر ذخیره شد.';
        }),
      'acSoft',
    );
    cancel(a);
  }
  function cancel(a) {
    const box = add(app, 'div');
    button(
      box,
      a.state === 'yes' ? 'لغو اجازهٔ انتشار' : 'پس گرفتن یادداشت',
      () => {
        box.replaceChildren();
        tiny(box, 'نوشته حذف می‌شود. این کار برگشت‌پذیر نیست.');
        button(
          box,
          'بله، پس می‌گیرم',
          () =>
            run('withdraw', { id: a.id }, () => {
              selected = null;
              tab = 'notebook';
            }),
          'acSoft',
        );
        button(box, 'نه', render, 'acLink');
      },
      'acLink',
    );
  }
  text(app, 'در حال باز کردن دفتر…');
  run();
}

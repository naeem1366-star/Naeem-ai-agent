import { add, btn } from './forms.js';
import { fa } from '../shared/city.js';
import { feedback, sources, fields, dayLabel, states } from '../shared/academy.js';
import { toggle, requestKey, planet } from './phone.js';
export async function editorDesk(ticket) {
  history.replaceState(null, '', location.pathname);
  document.title = 'ایما جونیور | میز بررسی';
  document.body.className = 'officePage';
  const main = document.createElement('section');
  main.className = 'acOffice';
  document.body.replaceChildren(main);
  const bar = add(main, 'div', 'acSky');
  planet(bar);
  const copy = add(bar, 'div', 'acCopy');
  add(copy, 'small', '', 'ایما جونیور  /  مدیریت آموزش');
  add(copy, 'b', '', 'میز بررسی مدرسه');
  const status = add(main, 'p', 'deskMsg');
  status.role = 'status';
  const panel = add(main, 'section');
  let token = '',
    filter = 'pending',
    offset = 0,
    loading = false,
    ai = false,
    timeout,
    ended = false;
  const button = (host, label, fn, cls = 'acBtn') => btn(host, label, fn, cls);
  const end = () => {
    ended = true;
    clearTimeout(timeout);
    token = '';
    panel.replaceChildren();
    status.textContent = 'جلسه بسته شد. برای ادامه از حساب مدیر وارد شوید.';
  };
  window.addEventListener('pagehide', end, { once: true });
  async function call(data, fn) {
    if (loading || ended) return;
    loading = true;
    panel.inert = true;
    status.textContent = '';
    try {
      const res = await fetch('/v1/desk', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: 'Bearer ' + token } : {}),
        },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      if (res.status === 401) return end();
      if (!res.ok) throw Error(body.error);
      loading = false;
      if (!ended) fn(body);
    } catch (e) {
      status.textContent = e.message || 'ارتباط برقرار نشد.';
      status.scrollIntoView({ block: 'nearest' });
      loading = false;
    } finally {
      panel.inert = loading;
    }
  }
  function list(msg = '') {
    call({ action: 'list', filter: filter === 'ideas' ? 'pending' : filter, offset }, (v) => {
      panel.replaceChildren();
      document.body.scrollTop = 0;
      status.textContent = msg;
      const nav = add(panel, 'div', 'acActions');
      button(nav, 'تازه‌سازی', () => list(), 'acSoft');
      button(nav, 'خروج امن', () => call({ action: 'logout' }, end), 'acLink');
      const tabs = add(panel, 'nav', 'acTabs');
      for (const [id, label] of Object.entries({
        pending: 'صف بررسی',
        yes: 'تأییدشده',
        no: 'ردشده',
        live: 'دانشگاه',
        ideas: 'فردا',
      }))
        button(
          tabs,
          label,
          () => {
            offset = 0;
            filter = id;
            list();
          },
          id === filter ? 'on' : '',
        );
      if (filter === 'ideas') return topics(v);
      add(panel, 'h3', '', fa(v.total) + ' مورد · ' + dayLabel(v.day));
      if (!v.items.length) add(panel, 'p', 'acInfo', 'موردی در این بخش نیست.');
      const rows = add(panel, 'div', 'acList');
      for (const a of v.items) {
        const row = button(rows, '', () => read(a.id), 'acTopic');
        const text = add(row, 'div', 'acTopicText');
        add(text, 'b', '', a.title);
        add(
          text,
          'small',
          '',
          'عضو ' +
            fa(a.uid) +
            ' · ' +
            fields[a.grp] +
            ' · ' +
            dayLabel(a.day) +
            (a.photo ? ' · عکس خصوصی' : '') +
            (a.witnessed ? ' · گواهی خانواده' : '') +
            (a.opt ? ' · داوطلب انتشار' : ''),
        );
        add(row, 'span', 'acReward', fa(a.pay) + ' کردیت');
      }
      const nums = add(panel, 'div', 'acActions');
      if (offset > 0)
        button(
          nums,
          'قبلی',
          () => {
            offset -= 20;
            list();
          },
          'acLink',
        );
      if (offset + 20 < v.total)
        button(
          nums,
          'بعدی',
          () => {
            offset += 20;
            list();
          },
          'acLink',
        );
    });
  }
  function read(id, msg = '') {
    call({ action: 'read', id }, ({ item: a, witnessed, hasPhoto, live }) => {
      panel.replaceChildren();
      document.body.scrollTop = 0;
      status.textContent = msg;
      const back = add(panel, 'div', 'acActions');
      button(back, '→  برگشت به فهرست', () => list(), 'acLink');
      button(back, 'خروج امن', () => call({ action: 'logout' }, end), 'acLink');
      const card = add(panel, 'article', 'acPaper');
      add(
        card,
        'small',
        '',
        states[a.state] + ' · عضو ' + fa(a.uid) + ' · ' + fields[a.grp] + ' · ' + fa(a.pay) + ' کردیت',
      );
      add(card, 'b', '', a.title);
      add(card, 'p', '', a.prompt);
      add(
        card,
        'small',
        '',
        sources[a.source] +
          (a.grp === 5 ? (witnessed ? ' · گواهی خانواده ثبت شد' : ' · بدون گواهی خانواده') : ''),
      );
      add(card, 'p', 'acResponse', a.body || live || 'متن خصوصی دیگر نگه‌داری نمی‌شود.');
      if (hasPhoto) {
        const slot = add(card, 'div');
        button(
          slot,
          'مشاهدهٔ عکس خصوصی',
          () =>
            call({ action: 'photo', id }, (v) => {
              slot.replaceChildren();
              const img = add(slot, 'img', 'acPhoto');
              img.src = 'data:image/jpeg;base64,' + v.jpeg;
              img.alt = 'مدرک خصوصی؛ منتشر نشود';
              button(slot, 'بستن تصویر', () => read(id), 'acLink');
            }),
          'acSoft',
        );
      }
      if (a.state === 'pending') {
        add(
          panel,
          'p',
          'acInfo',
          a.grp === 5
            ? 'زمان سپری‌شده نشانهٔ قطعی انجام ورزش نیست. گزارش و گواهی اختیاری را خودتان بررسی کنید.'
            : 'تأیید فقط برای پرداخت است. انتشار متن یک تصمیم جداگانه است.',
        );
        const approveCheck = toggle(panel, 'گزارش را خودم خواندم و پاداش را تأیید می‌کنم.');
        const pay = button(panel, 'تأیید و واریز ' + fa(a.pay) + ' کردیت', () => {
          if (!approveCheck.checked) return;
          call({ action: 'review', id, approve: true, reply: 0, key: requestKey() }, () =>
            read(id, 'پاداش در کیف ثبت شد.'),
          );
        });
        pay.disabled = true;
        approveCheck.onchange = () => (pay.disabled = !approveCheck.checked);
        const reject = add(panel, 'details', 'acPaper');
        add(reject, 'summary', '', 'رد بدون واریز');
        const sel = add(reject, 'select');
        sel.ariaLabel = 'علت رد';
        feedback.slice(1).forEach((s, i) => sel.add(new Option(s, i + 1)));
        button(
          reject,
          'ثبت رد و ارسال بازخورد',
          () =>
            call({ action: 'review', id, approve: false, reply: +sel.value, key: requestKey() }, () =>
              list('درخواست رد شد.'),
            ),
          'acDanger',
        );
      } else if (live) {
        add(panel, 'h3', '', 'نسخهٔ منتشرشده');
        add(panel, 'p', 'acResponse', live);
        button(
          panel,
          'حذف از دانشگاه',
          () => call({ action: 'remove', id, key: requestKey() }, () => list('مطلب برداشته شد.')),
          'acDanger',
        );
      } else if (a.state === 'yes' && a.opt && a.body) {
        add(panel, 'h3', '', 'ویرایش برای دانشگاه');
        add(
          panel,
          'p',
          '',
          'نام، مدرسه، محل زندگی، شماره، نشانی و جزئیات شناسایی را حذف و درستی علمی را بررسی کنید.',
        );
        const note = add(panel, 'textarea', 'acText');
        note.rows = 6;
        note.maxLength = 900;
        note.ariaLabel = 'متن بی‌نام';
        note.value = a.body.slice(0, 900);
        const ok = toggle(panel, 'این نسخه را بررسی کردم و برای خواندن کودکان ایمن است.');
        const pub = button(panel, 'انتشار متن بی‌نام', () => {
          if (ok.checked)
            call({ action: 'publish', id, excerpt: note.value, key: requestKey(), checked: true }, () =>
              read(id, 'متن به دانشگاه افزوده شد.'),
            );
        });
        pub.disabled = true;
        ok.onchange = () => (pub.disabled = !ok.checked);
        note.oninput = () => {
          ok.checked = false;
          pub.disabled = true;
        };
      } else
        add(
          panel,
          'p',
          'acInfo',
          a.state === 'no' ? feedback[a.reply] : 'این گزارش برای انتشار در دسترس نیست.',
        );
    });
  }
  function topics(v) {
    add(panel, 'h3', '', 'موضوع‌های ' + dayLabel(v.day + 1));
    add(
      panel,
      'p',
      'acInfo',
      'فهرست داخلی هر روز خودکار تغییر می‌کند. فقط پیشنهادهایی که برای سن ۱۰ تا ۱۵ سال مناسب، دقیق و ایمن هستند تأیید کنید. موضوع‌های تأییدنشده جایگزین نمی‌شوند.',
    );
    if (!v.ideas.length) {
      if (ai) button(panel, 'دریافت ۲۰ پیشنهاد برای فردا', () => call({ action: 'generate' }, () => list()));
      else add(panel, 'p', '', 'سرویس پیشنهاد متصل نیست؛ فهرست داخلی فعال است.');
    }
    add(
      panel,
      'p',
      '',
      'برای هر موضوع، پاداش را قبل از آغاز روز تعیین کنید. مبلغ فعالیت‌های شروع‌شده تغییر نمی‌کند.',
    );

    for (const t of v.tomorrow) {
      const a = v.ideas.find((x) => x.slot === t.slot);
      const r = add(panel, 'section', 'acPaper');
      add(r, 'small', '', fields[t.group] + ' · ' + fa(t.minutes) + ' دقیقه');
      add(r, 'b', '', t.title);
      add(r, 'p', '', t.prompt);
      const line = add(r, 'div', 'priceLine');
      const val = add(line, 'select');
      val.ariaLabel = 'کردیت ' + t.title;
      for (const credit of [10, 20, 30, 40, 50]) val.add(new Option(fa(credit) + ' کردیت', credit));
      val.value = String(t.pay);
      const save = button(
        line,
        'ثبت پاداش',
        () => {
          call({ action: 'reward', day: v.day + 1, slot: t.slot, pay: +val.value }, () => {
            t.pay = +val.value;
            save.disabled = true;
            save.textContent = 'ثبت شد ✓';
          });
        },
        'acSoft',
      );
      save.disabled = true;
      val.onchange = () => {
        save.disabled = +val.value === t.pay;
        save.textContent = 'ثبت پاداش';
      };
      if (a) {
        if (!a.accepted) {
          add(r, 'small', '', 'پیشنهاد هوش مصنوعی');
          add(r, 'b', '', a.title);
          add(r, 'p', '', a.prompt);
        }
        button(
          r,
          a.accepted ? 'برداشتن تأیید پیشنهاد' : 'جایگزینی با پیشنهاد بالا',
          () => call({ action: 'topic', day: v.day + 1, slot: a.slot, accept: !a.accepted }, () => list()),
          a.accepted ? 'acSoft' : 'acBtn',
        );
      }
    }
  }
  call({ action: 'open', ticket }, (v) => {
    ticket = null;
    token = v.token;
    ai = v.ai;
    timeout = setTimeout(end, 899000);
    list();
  });
}

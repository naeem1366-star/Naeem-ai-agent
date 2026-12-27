import { add, btn } from './forms.js';
import { fa } from '../shared/city.js';
import { feedback, sources, fields, dayLabel, states } from '../shared/academy.js';
import { toggle, requestKey, planet } from './phone.js';
import { connect } from './link.js';
export async function editorDesk() {
  history.replaceState(null, '', location.pathname);
  document.title = 'ایما جونیور | میز بررسی';
  document.body.className = 'officePage';
  const main = document.createElement('section'); main.className = 'acOffice'; document.body.replaceChildren(main);
  const bar = add(main, 'div', 'acSky'); planet(bar);
  const copy = add(bar, 'div', 'acCopy');
  add(copy, 'small', '', 'ایما جونیور / مدیریت آموزش'); add(copy, 'b', '', 'میز بررسی مدرسه');
  const status = add(main, 'p', 'deskMsg'); status.role = 'status';
  const panel = add(main, 'section');
  let link, filter = 'pending', offset = 0, loading = false;
  const button = (host, label, fn, cls = 'acBtn') => btn(host, label, fn, cls);
  async function call(data, done) {
    if (loading) return;
    loading = true; panel.inert = true; status.textContent = '';
    try {
      const result = await link.call('academy', data);
      loading = false; panel.inert = false; done(result);
    } catch (e) {
      status.textContent = e.message || 'ارتباط برقرار نشد.';
      status.scrollIntoView({ block: 'nearest' });
      loading = false; panel.inert = false;
    }
  }
  function list(msg = '') {
    call({ action: 'list', filter: filter === 'ideas' ? 'pending' : filter, offset }, (v) => {
      panel.replaceChildren(); document.body.scrollTop = 0; status.textContent = msg;
      const nav = add(panel, 'div', 'acActions');
      button(nav, 'تازه‌سازی', () => list(), 'acSoft'); button(nav, 'بازگشت به شهر', () => location.reload(), 'acLink');
      const tabs = add(panel, 'nav', 'acTabs');
      for (const [id, label] of Object.entries({ pending: 'صف بررسی', yes: 'تأییدشده', no: 'بازنگری', live: 'دانشگاه', ideas: 'موضوع‌های فردا' }))
        button(tabs, label, () => { offset = 0; filter = id; list(); }, id === filter ? 'on' : '');
      if (filter === 'ideas') return topics(v);
      add(panel, 'h3', '', fa(v.total) + ' گزارش · ' + dayLabel(v.day));
      if (!v.items.length) add(panel, 'p', 'acInfo', 'گزارشی در این بخش نیست.');
      const rows = add(panel, 'div', 'acList');
      for (const a of v.items) {
        const row = button(rows, '', () => read(a.id), 'acTopic');
        const text = add(row, 'div', 'acTopicText');
        add(text, 'b', '', a.title);
        add(text, 'small', '', fields[a.grp] + ' · ' + dayLabel(a.day) + (a.opt ? ' · داوطلب انتشار' : ''));
        add(row, 'span', 'acReward', states[a.state]);
      }
      const nums = add(panel, 'div', 'acActions');
      if (offset > 0) button(nums, 'قبلی', () => { offset -= 20; list(); }, 'acLink');
      if (offset + 20 < v.total) button(nums, 'بعدی', () => { offset += 20; list(); }, 'acLink');
    });
  }
  function read(id, msg = '') {
    call({ action: 'read', id }, ({ item: a, live }) => {
      panel.replaceChildren(); document.body.scrollTop = 0; status.textContent = msg;
      const back = add(panel, 'div', 'acActions');
      button(back, '→ برگشت به فهرست', () => list(), 'acLink'); button(back, 'بازگشت به شهر', () => location.reload(), 'acLink');
      const card = add(panel, 'article', 'acPaper');
      add(card, 'small', '', states[a.state] + ' · ' + fields[a.grp] + ' · ' + dayLabel(a.day));
      add(card, 'b', '', a.title); add(card, 'p', '', a.prompt);
      add(card, 'small', '', sources[a.source] || 'منبع ثبت نشده');
      add(card, 'p', 'acResponse', a.body || live || 'متن خصوصی دیگر نگه‌داری نمی‌شود.');
      if (a.state === 'pending') {
        add(panel, 'p', 'acInfo', 'گزارش را با دقت بررسی کنید. تأیید فقط وضعیت پژوهش را ثبت می‌کند و پاداش اعتباری ندارد.');
        const approveCheck = toggle(panel, 'گزارش را خودم خواندم و تأیید می‌کنم.');
        const approve = button(panel, 'تأیید گزارش', () => {
          if (approveCheck.checked) call({ action: 'review', id, approve: true, reply: 0, key: requestKey() }, () => read(id, 'گزارش تأیید شد.'));
        });
        approve.disabled = true; approveCheck.onchange = () => (approve.disabled = !approveCheck.checked);
        const reject = add(panel, 'details', 'acPaper'); add(reject, 'summary', '', 'نیاز به بازنگری');
        const sel = add(reject, 'select'); sel.ariaLabel = 'بازخورد';
        feedback.slice(1).forEach((s, i) => sel.add(new Option(s, i + 1)));
        button(reject, 'ثبت بازخورد', () => call({ action: 'review', id, approve: false, reply: +sel.value, key: requestKey() }, () => list('بازخورد ثبت شد.')), 'acDanger');
      } else if (a.state === 'yes' && a.opt && a.body) {
        add(panel, 'h3', '', 'انتشار در دانشگاه');
        add(panel, 'p', '', 'نام، مدرسه، محل زندگی، شماره، نشانی و جزئیات شناسایی را حذف و درستی علمی را بررسی کنید.');
        const note = add(panel, 'textarea', 'acText'); note.rows = 6; note.maxLength = 900; note.ariaLabel = 'متن بی‌نام'; note.value = a.body.slice(0, 900);
        const ok = toggle(panel, 'این نسخه را بررسی کردم و برای کودکان ایمن است.');
        const pub = button(panel, 'انتشار متن بی‌نام', () => { if (ok.checked) call({ action: 'publish', id, excerpt: note.value, checked: true, key: requestKey() }, () => read(id, 'متن به دانشگاه افزوده شد.')); });
        pub.disabled = true; ok.onchange = () => (pub.disabled = !ok.checked); note.oninput = () => { ok.checked = false; pub.disabled = true; };
      } else if (live) {
        add(panel, 'h3', '', 'نسخهٔ منتشرشده'); add(panel, 'p', 'acResponse', live);
        button(panel, 'حذف از دانشگاه', () => call({ action: 'remove', id, key: requestKey() }, () => list('مطلب برداشته شد.')), 'acDanger');
      } else add(panel, 'p', 'acInfo', a.state === 'no' ? feedback[a.reply] : 'این گزارش برای انتشار در دسترس نیست.');
    });
  }
  function topics(v) {
    add(panel, 'h3', '', 'موضوع‌های ' + dayLabel(v.day + 1));
    add(panel, 'p', 'acInfo', 'فهرست داخلی هر روز تغییر می‌کند. فقط موضوع‌های دقیق و ایمن برای سن ۱۰ تا ۱۵ سال را نگه دارید. این بخش پاداش اعتباری ندارد.');
    for (const t of v.tomorrow) {
      const proposal = v.ideas.find((x) => x.slot === t.slot);
      const r = add(panel, 'section', 'acPaper');
      add(r, 'small', '', fields[t.group] + ' · ' + fa(t.minutes) + ' دقیقه');
      add(r, 'b', '', t.title); add(r, 'p', '', t.prompt);
      if (proposal) {
        if (!proposal.accepted) { add(r, 'small', '', 'پیشنهاد جایگزین'); add(r, 'b', '', proposal.title); add(r, 'p', '', proposal.prompt); }
        button(r, 'تأیید پیشنهاد', () => call({ action: 'topic', day: v.day + 1, slot: proposal.slot, accept: true }, () => list()), 'acBtn');
      }
    }
  }
  try {
    link = await connect();
    const state = await link.call('academy', { action: 'managerState' });
    if (!state.admin) { status.textContent = 'این حساب دسترسی میز بررسی را ندارد.'; return; }
    list();
  } catch (e) { status.textContent = e.message || 'برای ورود به میز بررسی، ابتدا در شهر ایما جونیور وارد شوید.'; }
}

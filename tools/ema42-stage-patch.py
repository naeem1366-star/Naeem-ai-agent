from pathlib import Path
import sys
root = Path(sys.argv[1])
def read(p): return (root / p).read_text(encoding="utf-8")
def write(p, s): (root / p).write_text(s, encoding="utf-8")
def rep(p, old, new, label):
    s = read(p); n = s.count(old)
    if n != 1: raise RuntimeError(f"{label}: expected one match, got {n}")
    write(p, s.replace(old, new, 1))

rep("src/ui.js", "import { pass, familyPortal } from './pass.js';", "import { pass } from './pass.js';", "family import")
rep("src/ui.js", "import { sites } from '../shared/district.js';", "import { sites, site } from '../shared/district.js';\nimport { academy as createAcademy } from './academy.js';", "academy imports")
rep("src/ui.js", "  const guardian = new URLSearchParams(location.hash.slice(1)).get('family');\n  if (guardian) return familyPortal(guardian);\n", "", "family route")
rep("src/ui.js", "  if (link.perm.life)\n    landmarks.push(\n      ...(link.perm.life === 1 ? sites.slice(0, 1) : link.perm.academy ? sites : sites.slice(0, -1)),\n    );", "  if (link.perm.life && !link.perm.academy)\n    landmarks.push(...(link.perm.life === 1 ? sites.slice(0, 1) : sites.slice(0, -1)));\n  if (link.perm.academy) landmarks.push(...sites);", "landmarks")
rep("src/ui.js", "    life: 'زندگی در شهر',", "    life: 'زندگی در شهر',\n    academy: 'گوشی پژوهشگر',", "academy title")
rep("src/ui.js", "    if (id === 'life') {\n      life?.show(arg);\n      resetForm = () => life?.leave();\n    }", "    if (id === 'life') {\n      life?.show(arg);\n      resetForm = () => life?.leave();\n    }\n    if (id === 'academy') {\n      const panel = createAcademy(host, link, { toast, travel });\n      panel.open(arg || 'daily');\n      resetForm = () => panel.leave();\n    }", "academy modal")
rep("src/ui.js", "    interact() {\n      if (!life?.interact()) journey?.interact();\n    },", "    interact() {\n      const here = site(w.S.place);\n      if (link.perm.academy && here && ['school', 'university'].includes(here.key)) {\n        open('academy', here.key === 'university' ? 'shelf' : 'daily');\n        return;\n      }\n      if (!life?.interact()) journey?.interact();\n    },", "academy building interaction")
rep("src/ui.js", "  if (link.perm.life) life = pass(w, link, { host, open, close, toast, travel, allowTravel, confetti });", "  if (link.perm.life && !link.perm.academy)\n    life = pass(w, link, { host, open, close, toast, travel, allowTravel, confetti });", "disable legacy life wallet")
rep("src/ui.js", "  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => open(b.dataset.open);", "  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => open(b.dataset.open);\n  if (link.perm.academy) {\n    $('academyTab').hidden = false;\n    $('academyTab').onclick = () => open('academy', 'daily');\n  }", "academy button")
rep("src/ui.js", "  if (link.perm.academy && openSchool) open('life', 'daily');", "  if (link.perm.academy && openSchool) open('academy', 'daily');", "academy deep link")

write("src/academy.js", """import { phone } from './phone.js';
export function academy(root, link, { toast, travel }) {
  let cleanup = () => {};
  return {
    open(tab = 'daily') {
      cleanup(); root.replaceChildren();
      const context = {
        root, link, toast, travel,
        profile: { interest: 0 }, v: { list: [] },
        dispose(fn) { cleanup = fn; },
      };
      phone(context, tab, () => {});
    },
    leave() { cleanup(); cleanup = () => {}; root.replaceChildren(); },
  };
}
""")

rep("src/index.html", '        ><button data-open="map" class="railBtn">{i:map}<span>نقشه</span></button', '        ><button hidden id="academyTab" class="railBtn">{i:book-open}<span>پژوهش</span></button\n        ><button data-open="map" class="railBtn">{i:map}<span>نقشه</span></button', "academy rail button")

rep("src/link.js", """  let snapshot;
  try {
    snapshot = await call('join', ticket ? { ticket } : {});
  } catch (e) {
    if (!ticket && token && e.status === 401) {
      token = '';
      snapshot = await call('join');
    } else throw e;
  }""", """  let snapshot;
  if (ticket) {
    token = '';
    snapshot = await call('join', { ticket });
  } else if (token) {
    snapshot = await call('resume');
  } else {
    snapshot = await call('join');
  }""", "session resume")

rep("src/phone.js", "const tabs = { daily: 'پژوهش', motion: 'ورزش', notebook: 'دفتر من', shelf: 'دانشگاه' };", """function select(parent, options, selected = 0) {
  const el = add(parent, 'select');
  options.forEach((value, i) => el.add(new Option(value, String(i))));
  el.value = String(selected);
  return el;
}
const tabs = { daily: 'پژوهش', motion: 'ورزش', notebook: 'دفتر من', shelf: 'دانشگاه' };""", "select helper")
rep("src/phone.js", "  const { root, link, toast, travel, dispose, select } = c;", "  const { root, link, toast, travel, dispose } = c;", "select shadow")
rep("src/phone.js", "    notice = '',\n    article = null;", "    notice = '',\n    article = null,\n    manager = false;", "manager state")
rep("src/phone.js", "      v = await link.call('academy', action === 'state' ? { action } : { action, data, key: requestKey() });\n      received = Date.now();", "      v = await link.call('academy', action === 'state' ? { action } : { action, data, key: requestKey() });\n      if (action === 'state') {\n        try { manager = !!(await link.call('academy', { action: 'managerState' })).admin; } catch { manager = false; }\n      }\n      received = Date.now();", "manager detection")
rep("src/phone.js", "    for (const [id, label] of Object.entries(tabs)) {\n      const n = button(nav, label, () => show(id), tab === id ? 'on' : '');\n      n.dataset.tab = id;\n      n.ariaPressed = String(tab === id);\n    }", "    for (const [id, label] of Object.entries(tabs)) {\n      const n = button(nav, label, () => show(id), tab === id ? 'on' : '');\n      n.dataset.tab = id;\n      n.ariaPressed = String(tab === id);\n    }\n    if (manager) button(nav, 'میز مدیر', () => { location.hash = 'desk=1'; location.reload(); }, 'acLink');", "manager link")
rep("src/phone.js", "با اجازهٔ بزرگ‌تر در جای امن و فقط به اندازهٔ توانت تمرین کن. اگر ناراحت شدی متوقف شو. نیازی به عکس نیست.", "در جای امن و فقط به اندازهٔ توانت تمرین کن. اگر ناراحت شدی متوقف شو. نیازی به عکس یا ثبت موقعیت نیست.", "remove adult approval wording")
rep("src/phone.js", "برای ارسال با اجازهٔ خانواده از اپ وارد شو.", "برای ثبت گزارش با حساب ایما جونیور وارد شو.", "remove family gate")
rep("src/phone.js", "      add(r, 'span', 'acReward', fa(t.pay) + ' کردیت');\n", "", "remove topic credit")
rep("src/phone.js", "انتخاب اختیاری است. فقط گزارش تأییدشدهٔ مدیر پاداش دارد. هر روز می‌توانی تا سه گزارش بفرستی.", "انتخاب موضوع و ارسال گزارش اختیاری است. هر روز می‌توانی حداکثر سه گزارش برای بررسی ثبت کنی.", "remove credit promise")
rep("src/phone.js", "    button(app, 'تازه‌سازی و دیدن موجودی', refresh, 'acLink');", "    button(app, 'تازه‌سازی دفتر', () => run('state'), 'acLink');", "refresh notebook")
rep("src/phone.js", "tiny(card, fields[a.grp] + ' · ' + fa(a.minutes) + ' دقیقه · ' + fa(a.pay) + ' کردیت با تأیید مدیر');", "tiny(card, fields[a.grp] + ' · ' + fa(a.minutes) + ' دقیقه · بررسی توسط مدیر');", "remove credit detail")
rep("src/phone.js", "text(card, 'پاداش به بانک رفت.' + (a.published ? ' نسخهٔ بی‌نام در دانشگاه است.' : ''));", "text(card, 'پژوهش تأیید شد.' + (a.published ? ' نسخهٔ بی‌نام در دانشگاه است.' : ''));", "remove bank payout")
rep("src/phone.js", "اجازه می‌دهم مدیر نسخهٔ بی‌نام و ویرایش‌شده را در دانشگاه بگذارد. این انتخاب روی پاداش اثری ندارد.", "اجازه می‌دهم مدیر نسخهٔ بی‌نام و ویرایش‌شده را در دانشگاه منتشر کند. این انتخاب روی نتیجهٔ بررسی اثری ندارد.", "publication wording")
rep("src/phone.js", "وقتی نویسنده و خانواده اجازه بدهند، مدیر می‌تواند نسخهٔ بی‌نام پژوهش را پس از بازبینی اینجا بگذارد. عکس‌ها هرگز به قفسه نمی‌آیند.", "وقتی نویسنده اجازه بدهد، مدیر می‌تواند نسخهٔ بی‌نام پژوهش را پس از بازبینی اینجا بگذارد. عکس‌ها به قفسه نمی‌آیند.", "remove family publication")
rep("src/phone.js", """      if (a.state === 'pending')
        text(
          card,
          'مدیر گزارش را می‌خواند. نیازی نیست در بازی بمانی.' +
            (motion && v.linked
              ? a.witnessed
                ? ' خانواده هم گواهی داده است.'
                : ' اگر بزرگ‌ترت تمرین را دیده، می‌تواند از بخش خانواده گواهی بدهد.'
              : ''),
        );""", "      if (a.state === 'pending') text(card, 'مدیر گزارش را می‌خواند. نیازی نیست در بازی بمانی.');", "remove family witness")
rep("src/phone.js", "نوشته و عکس حذف می‌شوند. این کار برگشت‌پذیر نیست.", "نوشته حذف می‌شود. این کار برگشت‌پذیر نیست.", "remove photo wording")
rep("src/phone.js", "گزارش برای مدیر و خانوادهٔ متصل خواندنی است.", "گزارش فقط برای مدیر مدرسه خواندنی است.", "remove family visibility")
rep("src/expedition.js", "let book = link.book || bookDefault,\n    run = null,", "let book = link.book || bookDefault,\n    run = link.run || null,", "resume in-progress journey")

write("src/editor.js", """import { add, btn } from './forms.js';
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
""")

p = read("src/pass.js")
at = p.find("export async function familyPortal(ticket)")
if at < 0: raise RuntimeError("family portal export not found")
write("src/pass.js", p[:at].rstrip() + "\n")
print("EMA 4.2 Academy staging patch applied.")

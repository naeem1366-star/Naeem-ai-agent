import { showroom } from './showroom.js';
import { kmh, model } from '../shared/fleet.js';
import { editorDesk } from './editor.js';
import { pass } from './pass.js';
import { landmarks } from '../shared/city.js';
import { sites, site } from '../shared/district.js';
import { dealer } from '../shared/fleet.js';
import { academy as createAcademy } from './academy.js';
import { expedition, confetti } from './expedition.js';
import { settings } from './input.js';
import { connect } from './link.js';
import { startWorld } from './world.js';
import { sound } from './audio.js';
import { social } from './social.js';
import {
  fa,
  center,
  name,
  roles,
  phrases,
  catalog,
  make,
  colorName,
  toys,
  STEP,
  grid,
  size,
} from '../shared/city.js';
import { placeName, mapDraw } from './map.js';
import { add, btn, $, avatarForm, customize, choosePart } from './forms.js';
const modal = $('popup'),
  host = $('content'),
  input = $('prompt'),
  audio = sound();
let timer;
function toast(s) {
  clearTimeout(timer);
  let n = $('notice');
  if (modal.open) modal.append(n);
  else $('studio').append(n);
  n.hidden = false;
  n.textContent = s;
  timer = setTimeout(() => (n.hidden = true), 3600);
}
function error(e) {
  console.warn(e.message);
  toast(e.status ? e.message : 'به سرور دسترسی ندارم؛ کمی بعد دوباره امتحان کن.');
}
function cover(t) {
  $('splash').hidden = false;
  $('splashText').textContent = t;
  $('retry').hidden = false;
  $('retry').onclick = () => location.reload();
}
async function main() {
  const desk = new URLSearchParams(location.hash.slice(1)).get('desk');
  if (desk) return editorDesk(desk);
  const motorFirst = new URLSearchParams(location.search).has('motors');
  const openSchool = new URLSearchParams(location.search).has('school');
  const link = await connect();
  landmarks.push(dealer);
  if (link.perm.life)
    landmarks.push(
      ...(link.perm.life === 1 ? sites.slice(0, 1) : link.perm.academy ? sites.slice(0, -1) : sites.slice(0, -2)),
    );
  let life;
  let w,
    journey,
    move = false,
    busy = false,
    resetForm = null,
    soundOn = false,
    lastDraw = 0,
    selectedVersion = 0,
    totalPoints = 0,
    lastName = '';
  const mine = () => link.me;
  const soc = social(host, link, {
    say,
    react,
    open,
    travel,
    toast,
    remix,
    bot: visitBot,
    world: () => w,
    logout: async () => {
      await link.call('logout');
      sessionStorage.removeItem('ima.session');
      location.replace('/');
    },
  });
  const locationInfo = (id) => {
    let p = link.atlas.lots.find((q) => q.id === id);
    $('location').textContent = placeName(link, id);
    $('love').hidden = !p;
    $('love').classList.toggle('liked', link.atlas.liked.includes(id));
    $('love').querySelector('span').textContent = fa(p?.likes || 0);
    $('love').title = id === mine().id ? 'پسندهای زمین من' : 'پسندیدن زمین';
  };
  function updateProfile() {
    const p = mine();
    $('face').src = PORTRAITS[p.profile.actor];
    $('username').textContent = name(p, link.identity);
    $('role').textContent = roles[p.profile.role] + (totalPoints ? ' · ' + fa(totalPoints) + ' ⭐' : '');
    $('talkTab').disabled = !link.perm.chat;
    $('buildTab').disabled = !link.perm.build;
    $('tool').querySelector('span').textContent = toys[p.profile.toy];
    $('population').title = 'حضور در شهر';
    $('total').textContent = fa(1 + link.players.length) + ' آنلاین · ۲۰ بات';
  }
  function reflect() {
    const S = w.S,
      a = S.draft,
      selection = mine().bp.items.find((v) => v.id === S.selected);
    $('idea').hidden = !!a;
    $('suggest').hidden = !!a || !!selection;
    $('editing').hidden = !selection || !!a;
    $('kit').hidden = !!a;
    $('confirm').hidden = !a;
    $('history')?.classList.toggle('pending', !!a);
    $('heading').textContent = a
      ? {
          remove: 'حذف شود؟',
          edit: 'پیش‌نمایش ویرایش',
          move: 'جای جدید',
          rotate: 'چرخش',
          rules: 'قانون جدید',
          add: 'پیش‌نمایش ساخت',
          replace: 'این طرح جایگزین کل زمین می‌شود',
        }[a.action]
      : selection
        ? catalog[selection.kind][0] + ' انتخاب شد'
        : 'چی بسازیم؟';
    $('engine').textContent = a
      ? {
          ai: 'مدل متصل',
          local: 'سازندهٔ محلی',
          manual: 'قطعه‌چین',
          remix: 'کپی چالش',
          license: 'مجوز بازارچه',
          licensedPiece: 'قطعهٔ خریداری‌شده',
          backup: 'بایگانی من',
          fallback: 'جایگزین محلی',
        }[a.engine]
      : move
        ? 'جای جدید را بزن'
        : link.perm.ai
          ? 'مدل متصل'
          : 'سازندهٔ محلی';
    $('plan').disabled = busy || !input.value.trim();
    $('plan').querySelector('span').textContent = busy ? 'کمی صبر کن…' : 'پیش‌نمایش';
    input.readOnly = busy;
    $('commit').disabled = $('cancel').disabled = busy;
    $('undo').disabled = busy || !mine().undo || !!a;
    $('redo').disabled = busy || !mine().redo || !!a;
    if (a) {
      const list = a.bp.items.filter((o) => a.changed.includes(o.id)),
        counts = {};
      for (let o of list) counts[o.kind] = (counts[o.kind] || 0) + 1;
      const names = Object.entries(counts)
        .map(([k, v]) => fa(v) + ' ' + catalog[k][0])
        .join('، ');
      let text = a.action === 'remove' ? 'فقط همین قطعه از زمینت برداشته می‌شود.' : names;
      if (list.length === 1) {
        const o = list[0];
        text =
          catalog[o.kind][0] +
          ' ' +
          colorName(o.color) +
          (catalog[o.kind][4] ? '، ' + fa(o.levels) + ' طبقه، سقف ' + colorName(o.roof) : '');
      }
      if (a.engine === 'remix') text += ' · اعمال قوانین جدید روی کل زمین';
      if (a.shifted) text += ' · چیدمان نزدیک‌ترین جای خالی';
      if (a.action === 'rules' || list.some((o) => ['star', 'gate', 'target'].includes(o.kind)))
        text += ' · ' + fa(a.bp.rule.seconds) + ' ثانیه · ' + (a.bp.rule.ordered ? 'به‌ترتیب' : 'آزاد');
      $('summary').textContent =
        a.action === 'replace'
          ? 'با تأیید، همهٔ قطعات فعلی با اثر خریداری‌شده جایگزین می‌شوند. برگشت با فلش undo ممکن است.'
          : text;
      $('commit').lastChild.textContent =
        a.action === 'remove' ? 'تأیید حذف' : a.action === 'add' ? 'تأیید و ساخت' : 'ثبت تغییر';
    }
  }
  const base = () => ({ plot: mine().id, version: mine().version });
  function nextMarker() {
    const items = mine().bp.items;
    function room(x, z) {
      let score = Math.min(15 - Math.abs(x), 15 - Math.abs(z));
      for (const o of items) {
        let [a, b] = size(o);
        score = Math.min(score, Math.max(Math.abs(x - o.x) - a, Math.abs(z - o.z) - b));
      }
      return score;
    }
    let best = 1;
    if (room(w.S.point.x, w.S.point.z) > 1.2) return;
    for (let z = -13; z <= 13; z += 1)
      for (let x = -13; x <= 13; x++) {
        const v = room(x, z);
        if (v > best) {
          w.S.point = { x, z };
          best = v;
        }
      }
  }
  function deselect() {
    w.S.selected = null;
    nextMarker();
    move = false;
    input.value = '';
    input.placeholder = 'مثلاً اینجا یه خونهٔ آبی بساز…';
    w.point();
    reflect();
  }
  function remix(id) {
    if (!allowTravel()) return;
    travel(mine().id, true);
    plan(null, false, id);
  }
  async function plan(op, strict = false, remixId = 0, license = null, backup = null) {
    if (busy || !link.perm.build || !w.S.build || w.S.draft) return;
    busy = true;
    move = false;
    reflect();
    input.blur();
    const v = mine().version;
    try {
      const draft = await link.call(
        'plan',
        backup
          ? { ...base(), backup }
          : license
            ? { ...base(), license }
            : remixId
              ? { ...base(), remix: remixId }
              : {
                  ...base(),
                  point: w.S.point,
                  selected: w.S.selected,
                  ...(op ? { op } : { text: input.value.trim() }),
                  strict,
                },
      );
      if (v !== mine().version || !w.S.build) return;
      selectedVersion = v;
      w.S.draft = draft;
      w.sync();
      if (draft.engine === 'fallback') toast('مدل پاسخ معتبر نداد؛ این طرح محلی است.');
    } catch (e) {
      error(e);
    } finally {
      busy = false;
      reflect();
    }
  }
  function cancel() {
    if (busy) return;
    w.S.draft = null;
    w.sync();
    reflect();
  }
  async function save(path) {
    if (busy) return;
    busy = true;
    reflect();
    try {
      const changes = path === 'commit' ? { ticket: w.S.draft.ticket } : {};
      const saved = await link.change(path, { ...base(), ...changes });
      w.S.draft = null;
      deselect();
      w.sync();
      audio.tone('win');
      toast(
        saved.usageWarning
          ? 'زمین ذخیره شد اما ثبت استفاده در بازارچه نیاز به بررسی دارد.'
          : path === 'commit'
            ? 'ثبت شد و در شهر قرار گرفت!'
            : path === 'undo'
              ? 'تغییر قبلی برگشت.'
              : 'تغییر دوباره ثبت شد.',
      );
    } catch (e) {
      error(e);
      if (e.status === 409) {
        w.S.draft = null;
        w.sync();
      }
    } finally {
      busy = false;
      reflect();
    }
  }
  function select(key) {
    if (busy) return;
    if (move && !key) {
      move = false;
      plan({ action: 'move' }, true);
      return;
    }
    w.S.selected = key;
    if (key) {
      input.value = '';
      input.placeholder = 'مثلاً رنگش رو آبی کن…';
      audio.tone('click');
    } else {
      input.placeholder = 'اینجا چی بسازیم؟';
      audio.tone('click');
    }
    reflect();
  }
  function escape() {
    if (w.S.draft) cancel();
    else if (w.S.selected) deselect();
    else open('help');
  }
  function allowTravel() {
    if (busy || w.S.draft) {
      toast('اول پیش‌نمایش را تأیید یا لغو کن.');
      return false;
    }
    return true;
  }
  function travel(id, build = false) {
    if (!allowTravel()) return;
    close();
    if (w.S.selected) deselect();
    journey?.stop();
    w.visit(id, build);
    reflect();
  }
  function visitBot(b) {
    if (!allowTravel()) return;
    const p = b.pose((link.now() / 1000) % 86400);
    travel(mine().id);
    const pos = w.S.pos;
    pos.x = p.x - Math.sin(p.a) * 4;
    pos.z = p.z - Math.cos(p.a) * 4;
    w.S.yaw = p.a - Math.PI;
    w.sync();
    toast(b.alias + ' · بات شهر');
  }
  function toggle() {
    if (w.S.build) travel(mine().id);
    else if (link.perm.build) travel(mine().id, true);
  }
  async function react(kind, target, on, reason) {
    try {
      await link.change('reaction', { kind, target, on, reason });
      if (kind === 'flag') {
        close();
        toast('گزارش ثبت شد؛ ارتباط با این کاربر بسته شد.');
      } else if (soc.current() === 'friends') open('friends');
    } catch (e) {
      error(e);
    }
  }
  function speak(line) {
    if (!soundOn || !window.speechSynthesis) return;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('fa') && v.localService);
    if (!voice) return;
    const m = new SpeechSynthesisUtterance(phrases[line].replace(/[^آ-ی ؟!]/g, ''));
    m.lang = 'fa-IR';
    m.voice = voice;
    if (!speechSynthesis.speaking) speechSynthesis.speak(m);
  }
  async function say(line) {
    try {
      const { speech } = await link.call('say', { line });
      link.chat.push({ id: mine().id, ...speech });
      w.people.say(speech);
      speak(line);
      close();
    } catch (e) {
      error(e);
    }
  }
  const titles = {
    life: 'زندگی در شهر',
    academy: 'گوشی پژوهشگر',
    journey: 'سفرهای ایما',
    controls: 'کنترل و آسمان',
    motors: 'نمایشگاه شتاب',
    avatar: 'شخصیت من',
    profile: 'پروفایل من',
    wallet: 'کیف پول و کردیت',
    help: 'راهنمای ایما جونیور',
    map: 'نقشهٔ ایما جونیور',
    talk: 'گفت‌وگوی شهر',
    friends: 'شهروندان',
    flag: 'ثبت گزارش',
    catalog: 'قطعه‌چین',
    edit: 'ویرایش قطعه',
    part: 'قطعهٔ تازه',
  };
  function close() {
    if (modal.open) modal.close();
    resetForm?.();
    resetForm = null;
  }
  function open(id, arg) {
    if (id === 'missions') id = 'journey';
    if (!w || busy || (id === 'talk' && !link.perm.chat)) return;
    if (id === 'catalog' && w.S.draft) return;
    resetForm?.();
    resetForm = null;
    w.stop();
    host.replaceChildren();
    $('topic').textContent = titles[id];
    modal.dataset.id = id;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    if (['friends', 'flag', 'map', 'talk', 'help'].includes(id)) soc[id](arg);
    if (id === 'motors') {
      resetForm = showroom(
        host,
        link,
        { open, close, travel, w, toast, allowTravel, confetti },
        arg === true,
      );
      return;
    }
    if (id === 'life') {
      life?.show(arg);
      resetForm = () => life?.leave();
    }
    if (id === 'academy') {
      const panel = createAcademy(host, link, { toast, travel });
      panel.open(arg || 'daily');
      resetForm = () => panel.leave();
    }
    if (life && id === 'help')
      btn(host, 'راهنمای قدم‌به‌قدم زندگی در شهر', () => open('life', 'guide'), 'primary');
    if (id === 'map')
      btn(host, 'نمایشگاه شتاب · خرید و گاراژ من', () => open('motors'), 'primary');
    if (life && id === 'map')
      btn(host, 'محله‌های تازه و کارهای شهر', () => open('life', 'places'), 'primary');
    if (id === 'journey') journey.panel(host);
    if (id === 'controls') settings(host, w.S.prefs, close);
    if (id === 'journey') {
      add(host, 'h3', '', 'چالش‌های محله · ' + fa(totalPoints) + ' ستارهٔ تمرینی');
      add(
        host,
        'p',
        'info',
        'بازی‌های شهر را امتحان کن. ستاره‌های مسابقه فقط امتیاز بازی هستند و به پول تبدیل نمی‌شوند.',
      );
      for (const [key, label] of [
        [-3, 'باشگاه ستاره'],
        [-6, 'بازار فانوس'],
        [-7, 'درهٔ بلور'],
        [-8, 'رصدخانهٔ ماه'],
        [-9, 'پیست شفق'],
        [-11, 'باغ یخی'],
      ]) {
        const row = add(host, 'div', 'row');
        add(row, 'b', '', label);
        btn(
          row,
          'تکی',
          () => {
            if (!allowTravel()) return;
            travel(key);
            w.game.tryTask(key);
          },
          'visit',
        );
        btn(
          row,
          'با بات',
          () => {
            if (!allowTravel()) return;
            travel(key);
            w.game.tryTask(key, true);
          },
          'visit',
        );
      }
    }
    if (id === 'catalog') choosePart(host, (k) => open('part', k));
    if (id === 'edit' || id === 'part') {
      const editing = id === 'edit',
        o = editing ? mine().bp.items.find((o) => o.id === w.S.selected) : make(arg, 0, 0);
      if (!o) {
        close();
        return;
      }
      $('topic').textContent = (editing ? 'ویرایش ' : 'ساخت ') + catalog[o.kind][0];
      customize(host, o, editing, mine().bp.rule, (op) => {
        close();
        plan(op);
      });
    }
    if (id === 'profile') {
      const p = mine(), identity = link.identity || {};
      add(host, 'h3', '', name(p, identity));
      add(host, 'p', 'info', 'پروفایل بازیکن و اطلاعات شخصیت');
      add(host, 'div', 'row', 'نقش شهروندی: ' + (roles[p.profile.role] || 'بازیکن'));
      add(host, 'div', 'row', 'نام نمایشی: ' + name(p, identity));
      add(host, 'div', 'row', 'کردیت بازی: ' + fa(life?.balance?.() ?? 0));
      btn(host, 'ویرایش ظاهر شخصیت', () => open('avatar'), 'primary');
      btn(host, 'مشاهدهٔ کیف پول و کردیت', () => open('wallet'), 'secondary');
      return;
    }
    if (id === 'wallet') {
      add(host, 'p', 'info', 'در حال دریافت موجودی ثبت‌شده در سرور…');
      link.call('economy', { action: 'state' }).then((data) => {
        if (!modal.open || modal.dataset.id !== 'wallet') return;
        host.replaceChildren();
        const m = data?.me;
        if (!m) throw Error('Wallet state is unavailable');
        add(host, 'p', 'info', 'کیف پول آزمایشی · موجودی از سرور خوانده شده است؛ این اعداد پول نقد یا موجودی بانکی نیستند.');
        for (const [label, value] of [
          ['کردیت شهر', life?.balance?.() ?? m.gc ?? 0],
          ['کردیت کیف اقتصادی', m.gc ?? 0],
          ['کردیت درآمدی', m.ec ?? 0],
          ['کل کردیت کسب‌شده', m.earned ?? 0],
          ['توکن ایما', m.ima ?? 0],
        ]) {
          const card = add(host, 'div', 'row');
          add(card, 'b', '', label);
          add(card, 'strong', '', fa(value));
        }
        add(host, 'h3', '', 'آخرین تراکنش‌ها');
        if (!data.tx?.length) add(host, 'p', 'muted', 'هنوز تراکنشی ثبت نشده است.');
        for (const tx of (data.tx || []).slice(0, 6)) {
          const row = add(host, 'div', 'row');
          add(row, 'b', '', String(tx.kind || 'تراکنش'));
          add(row, 'small', '', 'کردیت بازی: ' + fa(tx.gc || 0) + ' · کردیت درآمدی: ' + fa(tx.ec || 0));
        }
        $('walletCount').textContent = fa(life?.balance?.() ?? m.gc ?? 0);
      }).catch(() => {
        if (!modal.open || modal.dataset.id !== 'wallet') return;
        host.replaceChildren();
        const balance = life?.balance?.();
        if (balance != null) {
          add(host, 'p', 'info', 'موجودی کردیت داخل شهر');
          const card = add(host, 'div', 'row');
          add(card, 'b', '', 'کردیت بازی');
          add(card, 'strong', '', fa(balance));
          add(host, 'p', 'muted', 'این موجودی برای بازی شهر است؛ روش‌های کسب کردیت بعداً جداگانه اضافه می‌شوند.');
        } else {
          add(host, 'p', 'info', 'کیف پول هنوز به سرویس اقتصادی سرور متصل نیست. برای جلوگیری از نمایش موجودی ساختگی، فعلاً عددی نشان نمی‌دهم.');
        }
        btn(host, 'تلاش دوباره', () => open('wallet'), 'primary');
      });
      return;
    }
    if (id === 'avatar') {
      let cancel = false,
        release;
      resetForm = () => {
        cancel = true;
        release?.();
      };
      const display = (owned) => {
        if (cancel) return;
        host.replaceChildren();
        if (owned) btn(host, 'نمایشگاه شتاب و گاراژ من', () => open('motors'), 'primary');
        release = avatarForm(
          host,
          mine(),
          async (data) => {
            try {
              await link.change('profile', { profile: data });
              close();
              toast('شخصیت ذخیره شد.');
            } catch (e) {
              error(e);
            }
          },
          owned,
        );
      };
      if (link.perm.life >= 2 || link.perm.academy) {
        add(host, 'p', 'info', 'در حال باز کردن گاراژ…');
        link
          .call('garage', { action: 'state' })
          .then((v) => display(v.garage.owned))
          .catch(() => display([...new Set(['hatch', 'sport', 'sedan', 'suv', mine().profile.car])]));
      } else display();
    }
  }
  const ui = {
    open,
    toast,
    toggle,
    interact() {
      const here = site(w.S.place);
      if (link.perm.academy) {
        let school = null;
        for (const lot of link.atlas.lots) {
          const design = lot.id === link.me.id ? link.me.bp : link.designs.get(lot.id)?.bp;
          if (!design?.items) continue;
          const origin = center(lot.id);
          for (const item of design.items) {
            if (item.kind !== 'school') continue;
            const d = Math.hypot(origin.x + item.x - w.S.pos.x, origin.z + item.z - w.S.pos.z);
            if (d < Math.max(10, 10 * (Number(item.scale) || 1)) && (!school || d < school.distance)) school = { distance: d };
          }
        }
        if (school) { open('academy', 'daily'); return; }
        if (here && ['school', 'university'].includes(here.key)) {
          open('academy', here.key === 'university' ? 'shelf' : 'daily');
          return;
        }
      }
      if (!life?.interact()) journey?.interact();
    },
    moving: () => move,
    escape,
    select,
    location: locationInfo,
    mode(build) {
      document.body.dataset.view = build ? 'build' : 'walk';
      $('fly').hidden = build;
      $('fly').querySelector('span').textContent = 'پرواز';
      $('fly').setAttribute('aria-pressed', 'false');
      $('fly').classList.remove('active');
    },
    vehicle(car) {
      $('drive').querySelector('span').textContent = car ? 'پیاده شو' : 'ماشین';
      $('tool').hidden = car;
      $('jump').querySelector('span').textContent = car ? 'ترمز' : 'پرش';
      document.querySelector('[data-key=run]').style.visibility = car ? 'hidden' : 'visible';
      if (!car) audio.rpm(null);
    },
    offer(id) {
      $('competition').hidden = !id;
      $('challenge').onclick = () => w.game.tryTask(id);
      $('raceBot').onclick = () => w.game.tryTask(id, true);
    },
    task(v) {
      $('quest').hidden = !v;
      if (v) {
        $('competition').hidden = true;
        const text =
          `${v.action} · ${fa(v.near)} متر · ${fa(v.done)} از ${fa(v.total)} · ${fa(v.time)} ثانیه` +
          (v.rival ? ` · ${v.rival.bot.alias} (بات): ${fa(v.rival.done)}` : '');
        if ($('targetInfo').textContent !== text) $('targetInfo').textContent = text;
      }
    },
    reward(v) {
      confetti();
      totalPoints += v;
      $('role').textContent = roles[mine().profile.role] + ' · ' + fa(totalPoints) + ' ⭐';
    },
    frame(s, goal, t) {
      const meter = $('motorHUD');
      meter.hidden = link.perm.life < 2 || !s.pos.car || s.build;
      if (!meter.hidden) {
        const value =
          model(link.me.profile.car).name +
          '   ·   ' +
          fa(kmh(s.pos.speed)) +
          ' کیلومتر بر ساعت' +
          (s.pos.speed < 0 ? ' · عقب' : '');
        if (meter.textContent !== value) meter.textContent = value;
      }
      if (!s.build) $('night').classList.toggle('on', s.sunlight > 0.5);
      journey.frame(t, goal);
      goal = goal || journey.goal() || null;
      const cityGoal = life?.tick(t, goal);
      if (!goal) goal = cityGoal;
      if (!s.build && t - lastDraw > 0.127) {
        lastDraw = t;
        mapDraw($('mini'), link, s, goal, true);
      }
    },
  };
  updateProfile();
  link.call('economy', { action: 'state' }).then((data) => {
    if (data?.me && $('walletCount')) $('walletCount').textContent = fa(data.me.gc ?? 0);
  }).catch(() => {});
  w = startWorld(link, ui, audio);
  $('fly').onclick = () => {
    const enabled = w.flight();
    $('fly').querySelector('span').textContent = enabled ? 'فرود' : 'پرواز';
    $('fly').setAttribute('aria-pressed', String(enabled));
    $('fly').classList.toggle('active', enabled);
    toast(enabled ? 'نمای پرواز میان ابرها فعال شد.' : 'به نمای زمینی برگشتی.');
  };
  journey = expedition(w, link, audio, { travel, open, toast, canTravel: allowTravel });
  if (link.perm.life && !link.perm.academy)
    life = pass(w, link, { host, open, close, toast, travel, allowTravel, confetti });
  $('stopRoute').onclick = () => {
    journey.stop();
    toast('مسیر متوقف شد.');
  };
  reflect();
  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => open(b.dataset.open);
  if (link.perm.academy) {
    $('academyTab').hidden = false;
    $('academyTab').onclick = () => open('academy', 'daily');
  }
  $('pointer').onclick = () => open('catalog');
  $('retry').onclick = () => location.reload();
  $('zoomIn').onclick = () => w.zoom(-0.095);
  $('zoomOut').onclick = () => w.zoom(0.095);
  $('resetCam').onclick = () => w.zoom(0);
  $('topDown').onclick = () => (w.S.pitch = w.S.pitch > 1.25 ? 0.47 : 1.453);
  $('close').onclick = close;
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  // Pointer-down on an interaction button can open the dialog before a mobile click is synthesized.
  // Only close on a real backdrop gesture that began there.
  let backdrop = false;
  modal.onpointerdown = (e) => {
    backdrop = e.target === modal;
  };
  modal.onpointercancel = () => (backdrop = false);
  modal.onclick = (e) => {
    const began = backdrop;
    backdrop = false;
    if (e.target === modal && began) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }
  };
  $('night').onclick = () => {
    w.night(w.S.sunlight < 0.5);
    $('night').classList.toggle('on', w.S.prefs.clock === 'night');
  };
  $('audio').onclick = () => {
    soundOn = audio.toggle();
    $('audio').classList.toggle('on', soundOn);
    if (!soundOn) window.speechSynthesis?.cancel();
    else window.speechSynthesis?.getVoices();
  };
  $('buildTab').onclick = () => {
    if (w.S.build) open('catalog');
    else travel(mine().id, true);
  };
  $('walkTab').onclick = () => {
    if (w.S.build) toggle();
    else open('map');
  };
  $('idea').onsubmit = (e) => {
    e.preventDefault();
    plan();
  };
  input.oninput = () => {
    $('plan').disabled = !input.value.trim() || busy;
  };
  $('move').onclick = () => {
    move = true;
    reflect();
    toast('نقطهٔ جدید را روی زمین خودت بزن.');
  };
  $('rotate').onclick = () => plan({ action: 'rotate' });
  $('remove').onclick = () => plan({ action: 'remove' });
  $('deselect').onclick = deselect;
  $('cancel').onclick = cancel;
  $('undo').onclick = () => save('undo');
  $('redo').onclick = () => save('redo');
  $('commit').onclick = () => save('commit');
  $('love').onclick = () => {
    const id = w.S.place;
    if (id === mine().id) return toast('اینجا تعداد پسندهای زمینت را می‌بینی.');
    if (id > 0) react('like', id, !link.atlas.liked.includes(id));
  };

  $('stopQuest').onclick = () => w.game.end('چالش متوقف شد.');
  for (let b of document.querySelectorAll('[data-idea]'))
    b.onclick = () => {
      if (!busy) {
        input.value = b.dataset.idea;
        plan();
      }
    };
  const ideas = [
    'یک قلعه بنفش با سقف طلایی و دو کاج بساز',
    'یک استخر بزرگ و دو نخل بساز',
    'یه کافه زرد و ۳ درخت بکار',
    'پنج ستاره به ترتیب در ۴۵ ثانیه',
    '۳ دروازه با یک سکوی پرش و یک شتاب دهنده در ۹۰ ثانیه',
    'یک مغازه و ۲ نیمکت بساز',
    'یه موشک و دو تا سیبل و سه ستاره بساز',
    'چهار تا مکعب صورتی به شکل حلقه بساز',
  ];
  let j = 0;
  $('shuffle').onclick = () => {
    if (busy) return;
    input.value = ideas[j++ % ideas.length];
    reflect();
  };
  link.onChange = (changed, lines) => {
    if (changed) {
      if (w.S.draft && mine().version !== selectedVersion) {
        w.S.draft = null;
      }
      if (!link.perm.build && w.S.build) w.visit(mine().id, false);
      updateProfile();
      w.sync();
      reflect();
    }
    const total = fa(1 + link.players.length) + ' آنلاین · ۲۰ بات';
    if ($('total').textContent !== total) $('total').textContent = total;
    if (lines.length) {
      if (soc.current() === 'talk') soc.lines();
      else $('talkTab').querySelector('u').hidden = false;
      speak(lines.at(-1).line);
    }
  };
  link.start(w.position, (ok, e) => {
    document.body.classList.toggle('offline', !ok);
    if (!ok && [401, 403].includes(e?.status)) {
      w.stop();
      cover(e.message);
    } else toast(ok ? 'دوباره وصل شدی.' : 'اتصال قطع شد. در حال تلاش دوباره…');
  });
  $('splash').hidden = true;
  life?.init();
  if (motorFirst) open('motors', true);
  else if (link.perm.academy && openSchool) open('academy', 'daily');
  if (link.perm.economy) {
    $('myWallet').hidden = false;
    $('myWallet').onclick = () => {
      if (allowTravel()) location.assign('/wallet');
    };
    const license = new URLSearchParams(location.search).get('license');
    const backup = new URLSearchParams(location.search).get('backup');
    if ((license || backup) && link.perm.build) {
      history.replaceState(null, '', '/');
      travel(mine().id, true);
      plan(null, false, 0, license, backup);
    }
    link
      .call('economy', { action: 'state' })
      .then(({ perks, plans }) => {
        const premium = plans.some((p) => Date.parse(p.expires) > Date.now());
        if (premium || perks.some((p) => p.sku === 'frame')) $('avatar').classList.add('goldFrame');
        if (premium || perks.some((p) => p.sku === 'nightpack')) document.body.classList.add('aurora');
        if (plans.some((p) => p.plan === 'studio' && Date.parse(p.expires) > Date.now()))
          $('avatar').classList.add('studioFrame');
      })
      .catch(() => {});
  }
}
main().catch((e) => {
  console.error(e);
  cover(
    e.status ? e.message : 'ارتباط با شهر یا اجرای سه‌بعدی ممکن نشد. سرور و پشتیبانی WebGL 2 را بررسی کن.',
  );
});

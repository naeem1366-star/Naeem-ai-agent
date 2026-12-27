import { fleet, model, finishes, dealer, kmh } from '../shared/fleet.js';
import { fa, colorName } from '../shared/city.js';
import { stageView } from './turntable.js';
import { trial } from './trial.js';
import { btn, add, $ } from './forms.js';
import { requestKey } from './phone.js';
const badges = { all: 'همه', free: 'رایگان', paid: 'ویژه', mine: 'گاراژ من' };
const tools = {
  front: ['روبه‌رو', 0],
  side: ['پهلو', Math.PI / 2],
  rear: ['عقب', 2.94],
  angle: ['سه‌رخ', 0.828],
};
export function showroom(
  host,
  link,
  { open, close, travel, w, toast, allowTravel, confetti },
  featured = false,
) {
  let current,
    paint,
    data,
    stage,
    release,
    alive = true,
    pending = false,
    mode = 'all',
    key = null,
    previous = '',
    wallet,
    body,
    dash,
    list,
    back,
    tip,
    actions,
    view,
    meta,
    toolsHost;
  const dialog = $('popup'),
    top = dialog.querySelector('.popTop');
  const palette = [
    'red',
    'orange',
    'gold',
    'mint',
    'green',
    'teal',
    'blue',
    'navy',
    'purple',
    'pink',
    'cream',
    'white',
    'gray',
    'brown',
    'black',
  ];
  const dismiss = () => {
    stage?.dispose();
    stage = null;
    release?.();
    release = null;
  };
  function money() {
    wallet.textContent = fa(data.pocket) + ' کردیت';
    $('credits').textContent = fa(data.pocket);
  }
  function change(next) {
    current = next;
    paint = current.id === data.car ? data.paint : current.paint;
    draw();
    mark();
  }
  const owns = (m) => data.owned.includes(m.id),
    rows = () =>
      fleet.filter(
        (m) =>
          mode === 'all' ||
          (mode === 'free' && !m.price) ||
          (mode === 'paid' && m.price) ||
          (mode === 'mine' && owns(m)),
      );
  function mark() {
    const entry = list.querySelector(`[data-model="${current.id}"]`);
    for (const n of list.children) n.setAttribute('aria-pressed', String(n === entry));
    if (entry) {
      if (list.scrollWidth > list.clientWidth + 3) {
        list.scrollLeft +=
          entry.getBoundingClientRect().left -
          list.getBoundingClientRect().left -
          (list.clientWidth - entry.clientWidth) / 2;
      } else if (
        entry.offsetTop < list.scrollTop ||
        entry.offsetTop + entry.offsetHeight > list.scrollTop + list.clientHeight
      )
        list.scrollTop = entry.offsetTop - list.clientHeight * 0.32;
    }
  }
  function catalogue() {
    list.replaceChildren();
    for (const m of rows()) {
      const item = btn(list, '', () => change(m), 'motorItem');
      item.dataset.model = m.id;
      const img = add(item, 'i', 'motorPic');
      img.style.backgroundPosition = `center ${(100 * fleet.indexOf(m)) / (fleet.length - 1)}%`;
      const label = add(item, 'div');
      add(label, 'b', '', m.name);
      add(
        label,
        'span',
        owns(m) ? 'has' : '',
        m.id === data.car
          ? 'در حال استفاده'
          : m.price
            ? owns(m)
              ? 'در گاراژ'
              : fa(m.price) + ' کردیت'
            : 'رایگان',
      );
    }
    mark();
  }
  function choose(modeId) {
    mode = modeId;
    for (const t of dash.children) t.setAttribute('aria-pressed', String(t.dataset.filter === mode));
    catalogue();
    if (!rows().includes(current)) change(rows()[0]);
    mark();
  }
  function next(n) {
    const a = rows(),
      k = a.indexOf(current);
    change(a[(k + n + a.length) % a.length]);
  }
  function preview() {
    dismiss();
    host.replaceChildren();
    top.hidden = true;
    dialog.scrollTop = 0;
    release = trial(host, current, paint, () => {
      top.hidden = false;
      layout();
    });
  }
  function layout() {
    dialog.scrollTop = 0;
    dismiss();
    host.replaceChildren();
    top.hidden = false;
    const main = add(host, 'div', 'motorLayout');
    body = add(main, 'div', 'motorBody');
    const shelf = add(main, 'div', 'motorShelf');
    dash = add(shelf, 'div', 'motorFilters');
    for (const [k, v] of Object.entries(badges)) {
      const a = btn(dash, v, () => choose(k), '');
      a.dataset.filter = k;
    }
    list = add(shelf, 'div', 'motorList');
    list.ariaLabel = 'فهرست ماشین‌ها';
    const sky = add(body, 'div', 'motorStage');
    view = add(sky, 'div', 'motorCanvas');
    stage = stageView(view);
    meta = add(sky, 'div', 'motorMeta');
    const rotate = add(sky, 'div', 'mZoom');
    for (const [name, value, label] of [
      ['+', 1.14, 'بزرگ‌نمایی'],
      ['−', 0.87, 'کوچک‌نمایی'],
    ])
      btn(rotate, name, () => stage.zoom(value), '').ariaLabel = label;
    for (const [dir, text, label] of [
      [1, '‹', 'مدل بعدی'],
      [-1, '›', 'مدل قبلی'],
    ]) {
      const n = btn(sky, text, () => next(dir), 'mArrow ' + (dir === 1 ? 'mNext' : 'mPrev'));
      n.ariaLabel = label;
      n.dir = 'ltr';
    }
    toolsHost = add(sky, 'div', 'mAngles');
    for (const [k, [label, angle]] of Object.entries(tools))
      btn(
        toolsHost,
        label,
        () => {
          stage.reset(angle, k === 'angle' ? 0.225 : 0.144);
          for (const n of toolsHost.children) n.classList.toggle('on', n.dataset.view === k);
        },
        '',
      ).dataset.view = k;
    view.addEventListener('pointerdown', () => {
      for (const n of toolsHost.children) n.classList.remove('on');
    });
    const below = add(body, 'div', 'motorBelow');
    back = add(below, 'div', 'motorSpec');
    tip = add(below, 'div', 'motorTip');
    tip.role = 'status';
    actions = add(below, 'div', 'motorBuy');
    const foot = add(shelf, 'div', 'motorFoot');
    if (link.perm.academy) btn(foot, 'رفتن به ساختمان نمایشگاه', () => travel(dealer.id), 'toPlaza');
    else btn(foot, 'برگشت به شهر', close, 'toPlaza');
    draw();
    choose(mode);
    money();
  }
  function draw() {
    stage.reset();
    stage.display(current.id, paint);
    for (const n of toolsHost.children) n.classList.toggle('on', n.dataset.view === 'angle');
    meta.replaceChildren();
    const name = add(meta, 'div');
    add(
      name,
      'span',
      '',
      current.style + '   /   ' + fa(String(fleet.indexOf(current) + 1).padStart(2, '0')),
    );
    add(name, 'b', '', current.name);
    const own = owns(current);
    add(
      meta,
      'div',
      'priceTag ' + (own ? 'mine' : ''),
      !current.price ? 'رایگان' : own ? 'در گاراژ' : fa(current.price) + ' کردیت',
    );
    back.replaceChildren();
    const stats = add(back, 'div', 'motorStats');
    for (const [label, v, normalized] of [
      ['سرعت نهایی', fa(kmh(current.top)) + ' km/h', current.top / 32],
      ['شتاب', fa(Math.round((100 * current.accel) / 22)) + ' از ۱۰۰', current.accel / 22],
      ['فرمان‌پذیری', fa(Math.round((100 * current.steer) / 2.18)) + ' از ۱۰۰', current.steer / 2.18],
    ]) {
      const cell = add(stats, 'div');
      add(cell, 'span', '', label);
      add(cell, 'b', '', v);
      const track = add(cell, 'i');
      track.style.setProperty('--bar', 100 * normalized + '%');
    }
    const colors = add(back, 'div', 'motorPaint');
    const nameTag = add(colors, 'b', '');
    const chips = add(colors, 'div');
    function tune() {
      nameTag.textContent = colorName(paint);
      for (const el of chips.children) el.setAttribute('aria-pressed', String(el.dataset.hue === paint));
      stage.finish(paint);
      options();
    }
    for (const id of palette) {
      const chip = btn(
        chips,
        '',
        () => {
          paint = id;
          tune();
        },
        '',
      );
      chip.style.setProperty('--hue', finishes[id]);
      chip.dataset.hue = id;
      chip.ariaLabel = chip.title = colorName(id);
    }
    tune();
  }
  function options() {
    actions.replaceChildren();
    tip.className = 'motorTip';
    const have = owns(current),
      eligible = link.perm.build && !link.atlas.locked,
      canBuy = eligible && data.pocket >= current.price;
    const txt = current.about;
    tip.textContent = txt;
    btn(actions, 'تست در پیست', preview, 'mTrial');
    if (have) {
      const n = btn(
        actions,
        w.S.pos.car ? 'انتخاب و ادامهٔ رانندگی' : 'انتخاب و رانندگی',
        () => save(false, true),
        'mUse',
      );
      n.id = 'driveChosen';
    } else if (canBuy) {
      btn(actions, 'خرید با ' + fa(current.price) + ' کردیت', ask, 'mUse').id = 'buyCar';
    } else {
      const need = current.price - data.pocket;
      if (eligible && link.perm.academy)
        btn(actions, 'پژوهش برای کردیت', () => open('life', 'daily'), 'mSchool');
      else btn(actions, 'دیدن بانک', () => open('life', 'bank'), 'mSchool');
      tip.textContent = eligible
        ? fa(need) + ' کردیت دیگر لازم داری. تست در پیست رایگان است.'
        : 'خرید در این حساب بسته است. می‌توانی رایگان تست کنی.';
    }
  }
  function ask() {
    actions.replaceChildren();
    tip.className = 'motorTip check';
    tip.textContent = `${current.name} · ${colorName(paint)} را بخری؟ مانده بعد از خرید: ${fa(data.pocket - current.price)} کردیت.`;
    btn(actions, 'برگشت', options, 'mTrial mBack');
    btn(actions, 'تأیید خرید · ' + fa(current.price) + ' کردیت', () => save(true, false), 'mUse').id =
      'confirmCar';
  }
  async function save(buy, andDrive) {
    if (pending || !alive || !allowTravel()) return;
    pending = true;
    host.inert = true;
    const req = {
      action: buy ? 'buy' : 'select',
      car: current.id,
      paint,
      ...(buy ? { price: current.price } : {}),
    };
    const encoded = JSON.stringify(req);
    if (previous !== encoded || !key) key = requestKey();
    previous = encoded;
    tip.textContent = 'در حال ثبت در گاراژ…';
    try {
      const { garage } = await link.change('garage', { ...req, key });
      key = null;
      if (!alive) return;
      data = garage;
      money();
      if (buy) {
        catalogue();
        options();
        const tag = meta.querySelector('.priceTag');
        tag.textContent = 'در گاراژ';
        tag.classList.add('mine');
        tip.className = 'motorTip check';
        tip.textContent = current.name + ' به گاراژت اضافه شد. رسید در بانک ثبت شد.';
        confetti();
        return;
      }
      if (andDrive) {
        if (w.S.build || w.S.rideStart) {
          travel(link.perm.academy ? dealer.id : -1);
        } else close();
        if (!w.S.pos.car) {
          const xy = w.S.pos;
          if (!w.S.onRoute && !w.game.goal() && Math.abs(xy.z - 16.75) < 0.15 && Math.abs(xy.x) < 0.12) {
            xy.x = 0;
            xy.z = 21.47;
            w.S.yaw = -Math.PI / 2;
            w.S.pitch = 0.234;
          }
          w.game.drive();
        }

        if (w.S.pos.car) toast('پشت فرمان ' + current.name + ' هستی.');
      }
    } catch (e) {
      if (alive) {
        if (e.status) key = null;
        options();
        tip.textContent = e.status ? e.message : 'پاسخ نرسید. گاراژ را دوباره بررسی کن.';
      }
    } finally {
      pending = false;
      host.inert = false;
    }
  }
  async function init() {
    add(host, 'div', 'mWait', 'در حال باز کردن گاراژ…');
    try {
      const res = await link.call('garage', { action: 'state' });
      if (!alive) return;
      data = res.garage;
      current = model(featured ? 'viper' : data.car);
      paint = featured ? current.paint : data.paint;
      wallet = add(top, 'button', 'motorWallet');
      wallet.onclick = () => open('life', 'bank');
      wallet.ariaLabel = 'بانک و کیف پول';
      layout();
    } catch (e) {
      if (!alive) return;
      console.warn(e.message);
      dismiss();
      host.replaceChildren();
      add(
        host,
        'div',
        'mWait',
        e.status ? e.message : 'نمایشگاه باز نشد. اتصال و پشتیبانی سه‌بعدی را بررسی کن.',
      );
      btn(host, 'تلاش دوباره', () => open('motors'), 'mTrial');
    }
  }
  init();
  return () => {
    alive = false;
    top.hidden = false;
    wallet?.remove();
    dismiss();
    host.inert = false;
  };
}

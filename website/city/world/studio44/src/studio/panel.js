import { add, btn, $ } from '../forms.js';
import { requestKey } from '../phone.js';
import { fa } from '../../shared/city.js';
import {
  item,
  slots,
  catalog,
  channel,
  channels,
  blank,
  sizes,
  zones,
  skin,
  iris,
  pigments,
  textures,
} from '../../shared/wardrobe.js';
import { fitting } from './stage.js';
const clone = (a) => JSON.parse(JSON.stringify(a)),
  tabs = { look: 'چهره', body: 'اندام', hair: 'مو', clothes: 'لباس', kit: 'لوازم' };
export function studio(host, link, { open, close, toast }) {
  const top = $('popup').querySelector('.popTop');
  let active = true,
    data,
    a,
    stage,
    drawer,
    panel,
    bar,
    wallet,
    show,
    save,
    msg,
    ask,
    menu,
    camera,
    group = 'look',
    slot = 'tee',
    zone = 0,
    lens = 'full',
    busy = false,
    view = 'all',
    pending,
    last,
    key,
    raf = 0;
  const action = (parent, t, fn, cls = '') => btn(parent, t, fn, cls);
  function announce(t) {
    msg.textContent = t;
  }
  function switcher(parent, list, onchange, current, k) {
    for (const [id, label] of Object.entries(list)) {
      const el = action(parent, label, () => {
        onchange(id);
        for (const n of parent.children) n.setAttribute('aria-pressed', String(n === el));
      });
      el.dataset[k] = id;
      el.setAttribute('aria-pressed', String(id === current));
    }
  }
  const own = (m) => !m?.price || data.owned.includes(m.id);
  let rebuild = false;
  function refresh(faceOnly = false) {
    rebuild ||= !faceOnly;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (active) stage.change(a, !rebuild);
      rebuild = false;
    });
    bottom();
  }
  function frame(k) {
    stage.focus(k);
    lens = k;
    for (let b of camera.children) b.setAttribute('aria-pressed', String(b.dataset.frame === k));
  }
  function palette(parent, title, list, index, change) {
    const row = add(parent, 'div', 'fitPalette');
    add(row, 'b', '', title);
    const strip = add(row, 'div');
    list.forEach((c, i) => {
      const b = action(strip, '', () => {
        change(i);
        for (const n of strip.children) n.setAttribute('aria-pressed', String(n === b));
        refresh();
      });
      b.ariaLabel = title + ' ' + fa(i + 1);
      b.style.setProperty('--paint', c);
      b.setAttribute('aria-pressed', String(index === i));
    });
  }
  function sliders(parent, names, offset, part) {
    names.forEach((name, i) => {
      i += offset;
      const label = add(parent, 'label', 'fitSlider');
      add(label, 'span', '', name);
      const value = add(label, 'b', '', fa(a[part][i])),
        s = add(label, 'input');
      s.type = 'range';
      s.dir = 'ltr';
      s.min = -100;
      s.max = 100;
      s.step = 1;
      s.dataset[part] = i;
      s.value = a[part][i];
      s.oninput = () => {
        a[part][i] = Number(s.value);
        value.textContent = fa(s.value);
        refresh(part === 'face');
      };
      s.ondblclick = () => {
        s.value = 0;
        s.oninput();
      };
    });
  }
  function subsection(names, chosen, fn, k) {
    const nav = add(panel, 'div', 'fitStrip');
    switcher(nav, names, fn, chosen, k);
    const b = nav.querySelector('[aria-pressed=true]');
    if (b) nav.scrollLeft += b.getBoundingClientRect().right - nav.getBoundingClientRect().right + 8;
    return nav;
  }
  function render() {
    panel.replaceChildren();
    for (let n of menu.children) n.setAttribute('aria-pressed', String(n.dataset.mode === group));
    if (group === 'look')
      subsection(
        Object.fromEntries(zones.map(([t], i) => [i, t])),
        String(zone),
        (i) => {
          zone = Number(i);
          frame('face');
          render();
        },
        'zone',
      );
    if (group === 'clothes' || group === 'kit') {
      const keys = group === 'kit' ? ['hat', 'lens', 'extra'] : ['tee', 'sweat', 'coat', 'leg', 'feet'];
      subsection(
        Object.fromEntries(keys.map((k) => [k, slots[k]])),
        slot,
        (x) => {
          slot = x;
          view = 'all';
          frame(
            x === 'feet' ? 'shoes' : x === 'leg' ? 'full' : ['hat', 'lens'].includes(x) ? 'face' : 'chest',
          );
          render();
        },
        'slot',
      );
    }
    drawer = add(panel, 'div', 'fitScroll');
    if (group === 'look') {
      if (!zone) {
        palette(drawer, 'پوست', skin, a.skin, (i) => (a.skin = i));
        palette(drawer, 'عنبیه', iris, a.iris, (i) => (a.iris = i));
        const freckles = add(drawer, 'div', 'fitDetail');
        add(freckles, 'b', '', 'کک‌ومک');
        switcher(
          add(freckles),
          { 0: 'بدون', 1: 'ملایم', 2: 'زیاد' },
          (v) => {
            a.freckles = +v;
            refresh();
          },
          String(a.freckles),
          'spots',
        );
      }
      sliders(
        drawer,
        zones[zone].slice(1),
        zones.slice(0, zone).reduce((s, v) => s + v.length - 1, 0),
        'face',
      );
    } else if (group === 'body') sliders(drawer, sizes, 0, 'body');
    else {
      const ch = channel(slot),
        ix = channels.indexOf(ch);
      if (slot === 'hair') palette(drawer, 'رنگ مو', pigments, a.pigment, (v) => (a.pigment = v));
      else palette(drawer, 'رنگ', textures, a.dye[ix], (v) => (a.dye[ix] = v));
      const line = add(drawer, 'div', 'fitFilter');
      if (slot === 'hair')
        add(line, 'b', '', a.hat ? 'با تغییر مو، کلاه برداشته می‌شود.' : '۲۰ مدل مو · رایگان');
      else
        switcher(
          add(line),
          { all: 'همه', my: 'کمد من', paid: 'ویژه' },
          (k) => {
            view = k;
            render();
          },
          view,
          'filter',
        );
      if (['hat', 'lens', 'extra'].includes(ch))
        action(
          line,
          'برداشتن',
          () => {
            a[ch] = null;
            refresh();
            render();
          },
          'fitRemove',
        );
      const grid = add(drawer, 'div', 'fitTiles');
      for (let [i, m] of catalog.entries()) {
        if (m.slot !== slot || (view === 'my' && !own(m)) || (view === 'paid' && !m.price)) continue;
        const b = action(grid, '', () => {
          if (ch === 'hair' && a.hat) a.hat = null;
          a[ch] = m.id;
          for (const x of grid.children) x.setAttribute('aria-pressed', String(x === b));
          refresh();
          if (!pending) announce(m.name + ' · در کمد تو');
        });
        b.setAttribute('aria-pressed', String(a[ch] === m.id));
        b.dataset.wear = m.id;
        const pic = add(b, 'i');
        pic.style.backgroundPosition = `${(i % 11) * 10}% ${(Math.floor(i / 11) * 100) / 14}%`;
        add(b, 'b', '', m.name);
        add(
          b,
          'span',
          own(m) ? 'included' : '',
          !m.price ? 'رایگان' : own(m) ? 'خریداری شد' : fa(m.price) + ' کردیت',
        );
      }
    }
    bottom();
  }
  function bottom(note = '') {
    wallet.textContent = fa(data.pocket) + ' کردیت';
    const todo = channels.map((k) => item(a[k])).filter((m) => !own(m));
    pending = todo.find((m) => m.slot === slot) || todo[0];
    const need = pending && pending.price > data.pocket;
    save.disabled = !!pending && (need || !link.perm.build || link.atlas.locked);
    save.textContent = pending ? 'خرید ' + pending.name + ' · ' + fa(pending.price) : 'ذخیره و ورود به شهر';
    announce(
      note ||
        (need
          ? 'برای خرید ' + fa(pending.price - data.pocket) + ' کردیت کم داری.'
          : pending
            ? 'فقط برای پرو · ' + fa(todo.length) + ' مورد نخریده'
            : data.character
              ? 'ویرایش ظاهر ذخیره‌شده'
              : 'تا زمان ذخیره، ظاهر شهر تغییر نمی‌کند.'),
    );
  }
  function confirm() {
    if (!pending) return submit({ action: 'save', character: clone(a) });
    const m = pending;
    modal(
      'خرید ' + m.name + '؟',
      fa(m.price) + ' کردیت از کیف پول کم می‌شود. مانده: ' + fa(data.pocket - m.price) + ' کردیت.',
      'تأیید خرید',
      () => submit({ action: 'buy', sku: m.id, price: m.price, confirm: true }),
    );
  }
  function modal(title, body, label, ok) {
    ask.hidden = false;
    bar.inert = show.inert = true;
    ask.replaceChildren();
    const box = add(ask, 'div');
    add(box, 'strong', '', title);
    add(box, 'p', '', body);
    const row = add(box, 'div');
    action(row, 'انصراف', () => {
      bar.inert = show.inert = false;
      ask.hidden = true;
      save.focus();
    }).focus();
    action(
      row,
      label,
      () => {
        ask.hidden = true;
        ok();
      },
      'fitDo',
    ).id = 'confirmLook';
  }
  async function submit(payload) {
    if (busy) return;
    busy = true;
    show.inert = bar.inert = true;
    const input = { ...payload, rev: data.rev };
    const raw = JSON.stringify(input);
    if (raw !== last || !key) key = requestKey();
    last = raw;
    announce('در حال ثبت…');
    try {
      const r = await link.change('studio', { ...input, key });
      if (!active) return;
      key = null;
      data = r.studio;
      if ($('credits')) $('credits').textContent = fa(data.pocket);
      const queued = data.cloud === 'queued';
      if (payload.action === 'save') {
        close();
        toast(queued ? 'ذخیره شد؛ همگام‌سازی ابری در صف است.' : 'شخصیتت در شهر ذخیره شد.');
        return;
      }
      render();
      bottom(
        queued ? 'خرید ثبت شد؛ همگام‌سازی در صف است.' : 'رسید در بانک ثبت شد. برای پوشیدن در شهر ذخیره کن.',
      );
    } catch (e) {
      if (active) {
        if (e.status) key = null;
        bottom(e.status ? e.message : 'پاسخ نرسید؛ وضعیت کمد را دوباره بررسی کن.');
      }
    } finally {
      busy = false;
      show.inert = bar.inert = false;
    }
  }
  function layout() {
    host.replaceChildren();
    wallet = add(top, 'b', 'fitWallet');
    show = add(host, 'div', 'fitShow');
    const screen = add(show, 'div', 'fitScreen');
    stage = fitting(screen);
    camera = add(screen, 'div', 'fitCam');
    switcher(camera, { full: 'کامل', face: 'چهره', chest: 'بالاتنه', shoes: 'پاها' }, frame, lens, 'frame');
    const zoom = add(screen, 'div', 'fitZoom');
    for (const [t, z, txt] of [
      ['+', 1.17, 'بزرگ‌نمایی'],
      ['−', 0.86, 'کوچک‌نمایی'],
    ])
      action(zoom, t, () => stage.magnify(z)).ariaLabel = txt;
    const pose = add(screen, 'div', 'fitPose');
    switcher(
      pose,
      { idle: 'ایستادن', walk: 'قدم', run: 'دویدن', turn: 'چرخش' },
      stage.animate,
      'idle',
      'motion',
    );
    const controls = add(show, 'div', 'fitControls');
    menu = add(controls, 'div', 'fitTabs');
    switcher(
      menu,
      tabs,
      (k) => {
        group = k;
        view = 'all';
        slot = k === 'hair' ? 'hair' : k === 'kit' ? 'hat' : k === 'clothes' ? item(a.top).slot : 'tee';
        frame(k === 'look' || k === 'hair' || k === 'kit' ? 'face' : k === 'body' ? 'full' : 'chest');
        render();
      },
      group,
      'mode',
    );
    panel = add(controls, 'div', 'fitBody');
    bar = add(host, 'div', 'fitActions');
    save = action(bar, '', confirm, 'fitDo');
    save.id = 'saveLook';
    msg = add(bar, 'span');
    msg.role = 'status';
    action(
      bar,
      'بازنشانی',
      () => {
        a = clone(data.character || blank());
        frame('full');
        render();
        refresh();
        announce('آخرین ظاهر ذخیره‌شده برگشت.');
      },
      'fitUndo',
    );
    if (data.character)
      action(
        bar,
        'کلاسیک',
        () =>
          modal(
            'بازگشت به شخصیت کلاسیک؟',
            'ظاهر استودیو جایگزین می‌شود. خریدها باقی می‌مانند.',
            'بازگشت به کلاسیک',
            () => submit({ action: 'save', character: null }),
          ),
        'fitUndo',
      );
    ask = add(host, 'div', 'fitAsk');
    ask.hidden = true;
    ask.role = 'alertdialog';
    render();
    stage.change(a);
  }
  add(host, 'div', 'fitWait', 'در حال آماده‌سازی کمد…');
  link
    .call('studio', { action: 'state' })
    .then((r) => {
      if (!active) return;
      data = r.studio;
      a = clone(data.character || blank());
      layout();
    })
    .catch((e) => {
      if (!active) return;
      console.error(e.message);
      host.replaceChildren();
      add(host, 'div', 'fitWait', 'کمد باز نشد. اتصال و پشتیبانی سه‌بعدی را بررسی کن.');
      action(host, 'تلاش دوباره', () => open('studio'), 'fitOpen');
    });
  return () => {
    active = false;
    cancelAnimationFrame(raf);
    stage?.dispose();
    wallet?.remove();
  };
}

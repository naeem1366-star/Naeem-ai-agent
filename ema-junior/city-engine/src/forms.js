import { T, clear, vec } from './core.js';
import { human, skins } from './actor.js';
import {
  colors,
  colorName,
  actors,
  cars,
  roles,
  specs,
  outfits,
  extras,
  haircuts,
  toys,
  fa,
  catalog,
  challenges,
} from '../shared/city.js';
export const $ = (id) => document.getElementById(id);
export function add(host, tag = 'div', cls = '', text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  host.append(el);
  return el;
}
export function btn(host, title, action, cls = 'opt') {
  const el = add(host, 'button', cls, title);
  el.onclick = action;
  return el;
}
function select(host, label, id, data, value, change) {
  const l = add(host, 'label', '', label),
    s = add(l, 'select');
  s.id = 'f-' + id;
  for (const [k, v] of Object.entries(data)) s.add(new Option(v, k));
  s.value = String(value);
  s.onchange = () => change(s.value);
  return s;
}
function swatches(host, label, data, key, change, skin = false) {
  add(host, 'label', 'kitLabel', label);
  const box = add(host, 'div', 'colors');
  for (let k of data) {
    let b = btn(
      box,
      '',
      () => {
        box.querySelectorAll('button').forEach((v) => v.classList.toggle('chosen', v === b));
        change(k);
      },
      k === key ? 'chosen' : '',
    );
    b.title = skin ? ['روشن', 'گندمی', 'برنزه', 'تیره'][k] : colorName(k);
    b.ariaLabel = label + ' ' + b.title;
    b.dataset.color = k;
    b.style.background = skin ? '#' + skins[k].toString(16) : colors[k];
  }
}
let smallRenderer;
export function avatarForm(host, me, save) {
  const data = { ...me.profile },
    box = add(host, 'div', 'avatarBox'),
    preview = add(box, 'div', 'previewBox'),
    options = add(box, 'div');
  if (!smallRenderer) {
    smallRenderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    smallRenderer.setSize(400, 528, false);
  }
  const canvas = smallRenderer.domElement;
  preview.append(canvas);
  add(preview, 'small', '', 'برای چرخش روی تصویر بکش');
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(40, 400 / 528, 0.05, 10);
  cam.position.set(0, 1.19, 3.184);
  cam.lookAt(0, 0.975, 0);
  const sun = new T.DirectionalLight(0xffefd2, 2.14);
  sun.position.set(-3, 5, 4);
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xe6e1ff, 2.04));
  let actor,
    angle = 0.28,
    x = null;
  function draw() {
    actor.rotation.y = angle;
    smallRenderer.render(scene, cam);
  }
  function update() {
    if (actor) clear(actor);
    actor = human(scene, data);
    draw();
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    x = e.clientX;
  };
  canvas.onpointermove = (e) => {
    if (x !== null) {
      angle += (e.clientX - x) * 0.019;
      x = e.clientX;
      draw();
    }
  };
  canvas.onlostpointercapture = () => (x = null);
  const foot = add(preview, 'div', 'charFoot');
  for (const k of [1, -1])
    btn(foot, k > 0 ? '↻' : '↺', () => {
      angle += k * 0.6;
      draw();
    });
  const faces = add(options, 'div', 'tiles');
  for (const k of actors) {
    const b = btn(
      faces,
      '',
      () => {
        data.actor = k;
        for (const s of faces.children) s.classList.toggle('chosen', s === b);
        update();
      },
      data.actor === k ? 'chosen' : '',
    );
    b.dataset.actor = k;
    b.ariaLabel = 'چهره ' + fa(actors.indexOf(k) + 1);
    const i = add(b, 'img');
    i.src = PORTRAITS[k];
    i.alt = '';
  }
  const fields = add(options, 'div', 'fields');
  const nameLabel = add(fields, 'label', '', 'نام بازیکن');
  const nameInput = add(nameLabel, 'input');
  nameInput.type = 'text';
  nameInput.id = 'f-alias';
  nameInput.value = data.alias || '';
  nameInput.placeholder = 'مثلاً نیک یا آریا';
  nameInput.maxLength = 18;
  nameInput.minLength = 2;
  nameInput.autocomplete = 'nickname';
  nameInput.setAttribute('aria-label', 'نام بازیکن');
  nameInput.oninput = () => (data.alias = nameInput.value);
  add(options, 'p', 'muted', 'یک نام دلخواه انتخاب کن؛ نام خانوادگی، شماره تلفن یا نشانی ننویس.');
  for (const [id, label, values] of [
    ['role', 'نقش شهر', roles],
    ['hair', 'مدل مو', haircuts],
    ['accessory', 'وسیله', extras],
    ['outfit', 'لباس', outfits],
    ['toy', 'ابزار بازی', toys],
    ['car', 'خودرو', cars],
    ['paint', 'رنگ خودرو', Object.fromEntries(Object.keys(colors).map((k) => [k, colorName(k)]))],
  ]) {
    select(fields, label, id, values, data[id], (v) => {
      data[id] = v;
      if (id === 'hair' && data.accessory === 'cap') {
        $('f-accessory').value = data.accessory = 'none';
      }
      update();
    });
  }
  for (const [id, title] of [
    ['tint', 'رنگ لباس'],
    ['hairColor', 'رنگ مو'],
    ['skin', 'رنگ پوست'],
  ])
    swatches(
      options,
      title,
      specs[id],
      data[id],
      (v) => {
        data[id] = v;
        update();
      },
      id === 'skin',
    );
  btn(add(host, 'div', 'sticky'), 'ذخیرهٔ شخصیت', () => save(data), 'primary').id = 'saveAvatar';
  update();
  return () => {
    clear(actor);
    smallRenderer.renderLists.dispose();
  };
}
const glyphs =
  '🏠 🏡 🏢 ☕ 🏪 🏫 📚 🏥 🏰 🌬️ 🚀 ⛺ 🌳 🌲 🌴 🌸 🌷 🌿 ⛲ 🏊 🦆 🟫 🪵 🪑 💡 🚩 🎠 🛝 ⚽ 🚙 🧊 🟣 🔺 🛢️ 🌈 🦘 ⚡ ⭐ 🏁 🎯'.split(
    ' ',
  );
export function choosePart(host, fn) {
  add(host, 'p', 'info', 'اول جای ساخت را روی چمن انتخاب کن، بعد قطعه‌ها را به سلیقهٔ خودت بچین.');
  const keys = Object.keys(catalog);
  for (const [title, list] of [
    ['چالش و بازی', keys.slice(35)],
    ['ساختمان', keys.slice(0, 12)],
    ['طبیعت و وسایل شهر', keys.slice(12, 30)],
    ['شکل‌های پایه', keys.slice(30, 35)],
  ]) {
    add(host, 'h3', '', title);
    const group = add(host, 'div', 'tiles');
    for (const k of list) {
      const b = btn(group, '', () => fn(k), '');
      b.dataset.part = k;
      add(b, 'i', '', glyphs[keys.indexOf(k)]);
      add(b, 'span', '', catalog[k][0]);
    }
  }
}
export function customize(host, original, edit, rule, preview) {
  const k = original.kind,
    building = !!catalog[k][4],
    game = challenges.includes(k),
    options = { color: original.color, scale: original.scale, turn: original.turn };
  let count = 1,
    arrange = 'cluster';
  add(
    host,
    'p',
    'info',
    edit
      ? 'برای جابه‌جایی از دکمهٔ «جابه‌جایی» در کارگاه استفاده کن.'
      : 'اگر قطعهٔ اول در نقطهٔ انتخابی جا نشود، سیستم نزدیک‌ترین جای خالی را پیشنهاد می‌دهد.',
  );
  swatches(host, 'رنگ اصلی', Object.keys(colors), options.color, (v) => (options.color = v));
  const f = add(host, 'div', 'fields');
  if (!edit) {
    select(
      f,
      'تعداد',
      'count',
      Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, fa(i + 1)])),
      count,
      (v) => (count = Number(v)),
    );
    select(
      f,
      'چیدمان',
      'spread',
      { cluster: 'کنار هم', row: 'ردیف', ring: 'حلقه', trail: 'مسیر بازی' },
      arrange,
      (v) => (arrange = v),
    );
  }
  select(
    f,
    'اندازه',
    'size',
    { '.5': 'ریز', 0.75: 'کوچک', 1: 'معمولی', 1.25: 'بزرگ' },
    options.scale === 0.5 ? '.5' : options.scale,
    (v) => (options.scale = Number(v)),
  );
  select(f, 'جهت', 'turn', ['جنوب', 'شرق', 'شمال', 'غرب'], options.turn, (v) => (options.turn = Number(v)));
  if (building) {
    Object.assign(options, { levels: original.levels, style: original.style, roof: original.roof });
    select(
      f,
      'طبقه‌ها',
      'floors',
      { 1: '۱', 2: '۲', 3: '۳', 4: '۴', 5: '۵' },
      options.levels,
      (v) => (options.levels = Number(v)),
    );
    if (k !== 'castle')
      select(
        f,
        'نوع سقف',
        'style',
        { gable: 'شیروانی', flat: 'تخت', dome: 'گنبدی' },
        options.style,
        (v) => (options.style = v),
      );
    swatches(host, 'رنگ سقف', Object.keys(colors), options.roof, (v) => (options.roof = v));
  }
  const r = { ...rule };
  if (game) {
    add(host, 'h3', '', 'قانون چالش زمین');
    add(
      host,
      'p',
      '',
      'هر ستاره را بگیر، از دروازه‌ها بگذر و با ابزار به سیبل‌ها بزن. بازدیدکننده‌ها هم می‌توانند رکورد خودشان را بگیرند.',
    );
    const g = add(host, 'div', 'fields');
    select(
      g,
      'زمان',
      'seconds',
      Object.fromEntries(
        [...new Set([30, 45, 60, 90, 120, 180, 300, 600, r.seconds])].map((n) => [n, fa(n) + ' ثانیه']),
      ),
      r.seconds,
      (v) => (r.seconds = +v),
    );
    select(
      g,
      'ترتیب هدف‌ها',
      'order',
      { no: 'آزاد', yes: 'به‌ترتیب ساخت' },
      r.ordered ? 'yes' : 'no',
      (v) => (r.ordered = v === 'yes'),
    );
  }
  btn(
    host,
    'دیدن پیش‌نمایش',
    () =>
      preview({
        action: edit ? 'edit' : 'add',
        parts: [edit ? options : { kind: k, ...options, n: count }],
        arrange,
        ...(game ? { rule: r } : {}),
      }),
    'primary',
  ).id = 'showPart';
}

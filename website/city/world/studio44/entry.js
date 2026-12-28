// EMA Junior Studio 4.4 free character creator entry.
import * as T from 'three';
import { clear } from './src/core.js';
import { avatar } from './src/studio/avatar.js';
import { fitting } from './src/studio/stage.js';
import { blank, catalog, slots, zones, sizes, skin, iris, pigments, textures, channels, channel } from './shared/wardrobe.js';

const clone = value => JSON.parse(JSON.stringify(value));
const fa = value => String(value).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const el = (parent, tag, cls, value) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  parent.append(node);
  return node;
};
const button = (parent, value, fn, cls = '') => {
  const node = el(parent, 'button', cls, value);
  node.type = 'button';
  node.addEventListener('click', fn);
  return node;
};
const groups = { face:'چهره', body:'اندام', hair:'مو', clothes:'لباس', kit:'لوازم' };
const colorSets = { skin, iris, pigments, textures };

export function mount(host, me, save) {
  host.replaceChildren();
  const profile = { ...(me?.profile || {}) };
  let a = clone(profile.character || blank());
  let group = 'face', zone = 0, slot = 'tee', dead = false;
  const root = el(host, 'section', 'ema44');
  const top = el(root, 'header', 'ema44Top');
  el(top, 'div', 'ema44Heading', 'شخصیت‌ساز سه‌بعدی');
  el(top, 'p', 'ema44Sub', 'همهٔ چهره‌ها، موها، لباس‌ها و لوازم برایت رایگان‌اند.');
  const nameLabel = el(top, 'label', 'ema44Name');
  el(nameLabel, 'span', '', 'نام شخصیت');
  const name = el(nameLabel, 'input');
  name.maxLength = 18;
  name.value = profile.alias || '';
  name.placeholder = 'نام دلخواهت';
  const workspace = el(root, 'div', 'ema44Workspace');
  const preview = el(workspace, 'div', 'ema44Preview');
  const screen = el(preview, 'div', 'ema44Screen');
  const stage = fitting(screen);
  stage.change(a);
  const camera = el(preview, 'div', 'ema44Camera');
  for (const [label, mode] of [['تمام‌قد','full'],['چهره','face'],['بالاتنه','chest'],['پاها','shoes']]) {
    button(camera, label, () => stage.focus(mode));
  }
  const motion = el(preview, 'div', 'ema44Motion');
  for (const [label, mode] of [['ایستادن','idle'],['قدم‌زدن','walk'],['دویدن','run'],['چرخش','turn']]) {
    button(motion, label, () => stage.animate(mode));
  }
  const editor = el(workspace, 'div', 'ema44Editor');
  const tabs = el(editor, 'nav', 'ema44Tabs');
  const panel = el(editor, 'div', 'ema44Panel');
  const footer = el(root, 'footer', 'ema44Footer');
  const note = el(footer, 'span', 'ema44Note', 'تغییرات تا زمان ذخیره فقط پیش‌نمایش هستند.');
  const saveButton = button(footer, 'ذخیرهٔ شخصیت', async () => {
    if (dead || saveButton.disabled) return;
    saveButton.disabled = true;
    note.textContent = 'در حال ذخیرهٔ شخصیت…';
    try {
      await save({ ...profile, alias: name.value.trim() || profile.alias || 'شهروند', character: clone(a) });
      note.textContent = 'شخصیت ذخیره شد.';
    } catch (error) {
      note.textContent = error?.message || 'ذخیره انجام نشد؛ دوباره تلاش کن.';
      saveButton.disabled = false;
    }
  }, 'ema44Save');
  function refresh(faceOnly = false) {
    if (!dead) stage.change(a, faceOnly);
  }
  function palette(parent, title, values, selected, change) {
    const row = el(parent, 'div', 'ema44Palette');
    el(row, 'strong', '', title);
    const swatches = el(row, 'div', 'ema44Swatches');
    values.forEach((value, i) => {
      const b = button(swatches, '', () => {
        change(i);
        [...swatches.children].forEach(n => n.classList.toggle('chosen', n === b));
        refresh();
      }, 'ema44Swatch' + (i === selected ? ' chosen' : ''));
      b.style.setProperty('--swatch', value);
      b.title = title + ' ' + fa(i + 1);
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(i === selected));
    });
  }
  function sliders(parent, labels, part, offset = 0) {
    labels.forEach((label, index) => {
      const i = index + offset;
      const row = el(parent, 'label', 'ema44Slider');
      el(row, 'span', '', label);
      const value = el(row, 'b', '', fa(a[part][i]));
      const input = el(row, 'input');
      input.type = 'range'; input.min = '-100'; input.max = '100'; input.step = '1';
      input.value = a[part][i]; input.dir = 'ltr';
      input.addEventListener('input', () => {
        a[part][i] = Number(input.value);
        value.textContent = fa(input.value);
        refresh(part === 'face');
      });
      input.addEventListener('dblclick', () => { input.value = '0'; input.dispatchEvent(new Event('input')); });
    });
  }
  function choices(parent, list, selected, change) {
    const grid = el(parent, 'div', 'ema44Choices');
    list.forEach(item => {
      const b = button(grid, item.name, () => {
        change(item.id);
        [...grid.children].forEach(n => n.classList.toggle('chosen', n === b));
        refresh();
      }, 'ema44Choice' + (item.id === selected ? ' chosen' : ''));
      b.setAttribute('aria-pressed', String(item.id === selected));
      el(b, 'small', '', 'رایگان');
    });
  }
  function render() {
    tabs.replaceChildren(); panel.replaceChildren();
    for (const [key, label] of Object.entries(groups)) {
      button(tabs, label, () => { group = key; render(); }, 'ema44Tab' + (group === key ? ' active' : ''));
    }
    if (group === 'face') {
      const nav = el(panel, 'nav', 'ema44Subtabs');
      zones.forEach(([label], i) => button(nav, label, () => { zone = i; render(); stage.focus('face'); }, 'ema44Subtab' + (zone === i ? ' active' : '')));
      if (zone === 0) {
        palette(panel, 'رنگ پوست', skin, a.skin, i => a.skin = i);
        palette(panel, 'رنگ چشم', iris, a.iris, i => a.iris = i);
        const row = el(panel, 'div', 'ema44Subtabs');
        el(row, 'strong', '', 'کک‌ومک');
        [0,1,2].forEach(i => button(row, ['بدون','ملایم','زیاد'][i], () => { a.freckles=i; refresh(); render(); }, 'ema44Subtab' + (a.freckles===i?' active':'')));
      }
      const offset = zones.slice(0, zone).reduce((sum, item) => sum + item.length - 1, 0);
      sliders(panel, zones[zone].slice(1), 'face', offset);
    } else if (group === 'body') {
      sliders(panel, sizes, 'body');
    } else {
      const available = group === 'hair' ? ['hair'] : group === 'kit' ? ['hat','lens','extra'] : ['tee','sweat','coat','leg','feet'];
      if (!available.includes(slot)) slot = available[0];
      const nav = el(panel, 'nav', 'ema44Subtabs');
      available.forEach(key => button(nav, slots[key], () => { slot=key; render(); stage.focus(key==='feet'?'shoes':key==='leg'?'full':key==='hat'||key==='lens'||key==='hair'?'face':'chest'); }, 'ema44Subtab'+(slot===key?' active':'')));
      if (slot === 'hair') palette(panel, 'رنگ مو', pigments, a.pigment, i => a.pigment=i);
      else {
        const ch = channel(slot), index = channels.indexOf(ch);
        palette(panel, 'رنگ', textures, a.dye[index], i => a.dye[index]=i);
      }
      const property = slot === 'tee' || slot === 'sweat' || slot === 'coat' ? 'top' : slot;
      const current = a[property];
      const list = catalog.filter(item => item.slot === slot);
      choices(panel, list, current, id => {
        if (slot === 'hair' && a.hat) a.hat = null;
        a[property] = id;
      });
      if (['hat','lens','extra'].includes(slot)) button(panel, 'برداشتن', () => { a[slot]=null; refresh(); render(); }, 'ema44Remove');
    }
  }
  render();
  return () => {
    dead = true;
    stage.dispose();
    root.remove();
  };
}


export function makeAvatar(character, options = {}) {
  return avatar(character, options);
}

const portraitCache = new Map();
let portraitRenderer;
export function portrait(character) {
  const key = JSON.stringify(character);
  if (portraitCache.has(key)) return portraitCache.get(key);
  if (!portraitRenderer) {
    portraitRenderer = new T.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    portraitRenderer.setSize(128, 128, false);
  }
  const scene = new T.Scene();
  scene.background = new T.Color(0xdcebf7);
  const model = avatar(character, { low: true }).root;
  scene.add(model, new T.HemisphereLight(0xfff8f3, 0xe4dbeb, 1.72));
  const sun = new T.DirectionalLight(0xffefd5, 2);
  sun.position.set(-4, 4, 3.2);
  scene.add(sun);
  const camera = new T.PerspectiveCamera(24, 1, 0.03, 6);
  const y = model.userData.headY - 0.03;
  camera.position.set(-0.19, y, 1.11);
  camera.lookAt(0, y, 0);
  portraitRenderer.render(scene, camera);
  const src = portraitRenderer.domElement.toDataURL('image/webp', 0.84);
  clear(scene);
  portraitRenderer.renderLists.dispose();
  portraitCache.set(key, src);
  if (portraitCache.size > 64) portraitCache.delete(portraitCache.keys().next().value);
  return src;
}

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const source = process.env.STUDIO44_SOURCE;
if (!source || !fs.existsSync(path.join(source, 'src/studio/panel.js'))) {
  throw new Error('Verified Studio 4.4 source directory is required.');
}
const web = path.resolve('website/city/world');
const runtime = path.join(web, '_studio44');
fs.rmSync(runtime, { recursive: true, force: true });
fs.mkdirSync(runtime, { recursive: true });
fs.cpSync(path.join(source, 'src'), path.join(runtime, 'src'), { recursive: true });
fs.cpSync(path.join(source, 'shared'), path.join(runtime, 'shared'), { recursive: true });

const wardrobePath = path.join(runtime, 'shared/wardrobe.js');
let wardrobe = fs.readFileSync(wardrobePath, 'utf8');
const priceRule = "price: slot === 'hair' || i < 3 ? 0 : 5 * (1 + Math.floor(i / 3) + (slot === 'coat' ? 2 : 0)),";
if (!wardrobe.includes(priceRule)) throw new Error('Studio catalog price rule changed; refusing partial free conversion.');
wardrobe = wardrobe.replace(priceRule, 'price: 0,');
fs.writeFileSync(wardrobePath, wardrobe);

const adapter = `export const $ = (id) => document.getElementById(id);
export function add(host, tag = 'div', cls = '', text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  host.append(el);
  return el;
}
export function btn(host, title, action, cls = 'opt') {
  const el = add(host, 'button', cls, title);
  el.type = 'button';
  el.onclick = action;
  return el;
}
`;
fs.writeFileSync(path.join(runtime, 'src/studio-adapter.js'), adapter);

const panelPath = path.join(runtime, 'src/studio/panel.js');
let panel = fs.readFileSync(panelPath, 'utf8');
const importEdits = [
  ["import { add, btn, $ } from '../forms.js';", "import { add, btn, $ } from '../studio-adapter.js';"],
  ["import { requestKey } from '../phone.js';", "const requestKey = () => crypto.randomUUID();"],
  ["const own = (m) => !m?.price || data.owned.includes(m.id);", "const own = () => true;"],
  ["!m.price ? 'رایگان' : own(m) ? 'خریداری شد' : fa(m.price) + ' کردیت'", "'رایگان'"],
];
for (const [before, after] of importEdits) {
  if (!panel.includes(before)) throw new Error('Studio panel patch anchor missing: ' + before.slice(0, 80));
  panel = panel.replace(before, after);
}
const submitStart = panel.indexOf('  async function submit(payload) {');
const layoutStart = panel.indexOf('\n  function layout() {', submitStart);
if (submitStart < 0 || layoutStart < 0) throw new Error('Studio save function boundaries changed.');
const submit = `  async function submit(payload) {
    if (busy) return;
    busy = true;
    show.inert = bar.inert = true;
    announce('در حال ذخیرهٔ شخصیت…');
    try {
      await link.change('profile', { profile: { character: clone(payload.character) } });
      if (!active) return;
      data.character = clone(payload.character);
      close();
      toast('شخصیتت در شهر ذخیره شد.');
    } catch (e) {
      if (active) bottom(e.status ? e.message : 'ذخیره انجام نشد؛ اتصال شهر را بررسی کن.');
    } finally {
      busy = false;
      if (active) show.inert = bar.inert = false;
    }
  }`;
panel = panel.slice(0, submitStart) + submit + panel.slice(layoutStart);
const stateStart = panel.indexOf("  link\n    .call('studio', { action: 'state' })");
const returnStart = panel.indexOf('\n  return () => {', stateStart);
if (stateStart < 0 || returnStart < 0) throw new Error('Studio initial state boundary changed.');
const state = `  data = { character: link.me?.profile?.character || null, owned: [], pocket: 0, rev: 0 };
  a = clone(data.character || blank());
  layout();`;
panel = panel.slice(0, stateStart) + state + panel.slice(returnStart);
panel = panel.replace("wallet = add(top, 'b', 'fitWallet');", "wallet = add(top, 'b', 'fitWallet'); wallet.hidden = true;");
panel = panel.replace("wallet.textContent = fa(data.pocket) + ' کردیت';", "wallet.hidden = true;");
panel = panel.replace("if (data.character)\n      action(", "if (false && data.character)\n      action(");
fs.writeFileSync(panelPath, panel);

const surfacePath = path.join(runtime, 'src/studio/surface.js');
let surface = fs.readFileSync(surfacePath, 'utf8');
for (const [before, after] of [
  ["fetch('/' + key + '.ktx2')", "fetch('/city/world/studio44/' + key + '.ktx2')"],
  ["fetch(`/face${k}.meshopt`)", "fetch(`/city/world/studio44/face${k}.meshopt`)"],
]) {
  if (!surface.includes(before)) throw new Error('Studio surface path patch anchor missing: ' + before);
  surface = surface.replace(before, after);
}
fs.writeFileSync(surfacePath, surface);

const assets = path.join(web, 'studio44');
fs.mkdirSync(assets, { recursive: true });
for (const file of ['skin.ktx2', 'fabric.ktx2', 'face0.meshopt', 'face1.meshopt', 'face2.meshopt', 'closet.webp']) {
  fs.copyFileSync(path.join(source, 'assets', file), path.join(assets, file));
}
let css = fs.readFileSync(path.join(source, 'src/studio/studio.css'), 'utf8');
css = css.replaceAll("data-id='studio'", "data-id='avatar'");
css = css.replaceAll('url(/closet.webp)', 'url(/city/world/studio44/closet.webp)');
fs.writeFileSync(path.join(web, 'studio44.css'), css);

const cityPath = path.join(web, 'city-v51.js');
let city = fs.readFileSync(cityPath, 'utf8');
if (!city.includes('r=Tv(n,Z,ro)')) throw new Error('City link exposure anchor changed; refusing unsafe injection.');
city = city.replace('r=Tv(n,Z,ro)', 'window.__emaJuniorLink=n,r=Tv(n,Z,ro)');
fs.writeFileSync(cityPath, city);

const esbuildPath = path.join(source, 'node_modules/esbuild/lib/main.js');
const { build } = await import(pathToFileURL(esbuildPath).href);
await build({
  entryPoints: [path.join(web, 'studio44-entry.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'EMAStudio44Bundle',
  platform: 'browser',
  target: 'es2022',
  nodePaths: [path.join(source, 'node_modules')],
  outfile: path.join(web, 'studio44.js'),
});
fs.rmSync(runtime, { recursive: true, force: true });
console.log('Studio 4.4 editor bundled; all 165 catalog items are free and saved through the existing resident profile API.');

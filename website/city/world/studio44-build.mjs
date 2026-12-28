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

const panelPath = path.join(runtime, 'src/studio/panel.js');
let panel = fs.readFileSync(panelPath, 'utf8');
const edits = [
  ["import { requestKey } from '../phone.js';", "const requestKey = () => crypto.randomUUID();"],
  ["const own = (m) => !m?.price || data.owned.includes(m.id);", "const own = () => true;"],
  ["!m.price ? 'رایگان' : own(m) ? 'خریداری شد' : fa(m.price) + ' کردیت'", "'رایگان'"],
  ["wallet = add(top, 'b', 'fitWallet');", "wallet = add(top, 'b', 'fitWallet'); wallet.hidden = true;"],
  ["wallet.textContent = fa(data.pocket) + ' کردیت';", "wallet.hidden = true;"],
  ["if ($('credits')) $('credits').textContent = fa(data.pocket);", ""],
  ["if (data.character)\n      action(", "if (false && data.character)\n      action("],
  ["{ all: 'همه', my: 'کمد من', paid: 'ویژه' }", "{ all: 'همه', my: 'کمد من' }"],
  [" || (view === 'paid' && !m.price)", ""],
];
for (const [before, after] of edits) {
  if (!panel.includes(before)) throw new Error('Studio panel patch anchor missing: ' + before.slice(0, 80));
  panel = panel.replace(before, after);
}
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
for (const file of ['skin.ktx2', 'fabric.ktx2', 'face0.meshopt', 'face1.meshopt', 'face2.meshopt']) {
  fs.copyFileSync(path.join(source, 'assets', file), path.join(assets, file));
}
fs.copyFileSync(path.join(source, 'src/studio/studio.css'), path.join(web, 'studio44.css'));

const esbuildPath = path.join(source, 'node_modules/esbuild/lib/main.js');
const { build } = await import(pathToFileURL(esbuildPath).href);
await build({
  entryPoints: [path.join(web, 'studio44-entry.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'EMAStudio44',
  platform: 'browser',
  target: 'es2022',
  nodePaths: [path.join(source, 'node_modules')],
  outfile: path.join(web, 'studio44.js'),
});
fs.rmSync(runtime, { recursive: true, force: true });
console.log('Studio 4.4 free editor bundle built.');

import { build } from 'esbuild';
import fs from 'node:fs';
const text = (n) => fs.readFileSync(n, 'utf8'),
  data = (n) => fs.readFileSync('assets/' + n).toString('base64');
const people = Object.fromEntries(
  ['arad', 'raha', 'kian', 'nika'].map((k) => [k, 'data:image/webp;base64,' + data(k + '.webp')]),
);
const symbols = (html) =>
  html.replace(/\{i:([a-z0-9-]+)\}/g, (_, n) =>
    text('node_modules/lucide-static/icons/' + n + '.svg')
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim()
      .replace('<svg', '<svg aria-hidden="true"'),
  );
fs.mkdirSync('public', { recursive: true });
const licenses = ['font', 'icons', 'three'].map((n) => text('assets/' + n + '-LICENSE.txt')).join('\n');
await build({
  entryPoints: ['src/ui.js'],
  bundle: true,
  minify: true,
  charset: 'utf8',
  target: 'es2022',
  define: { PORTRAITS: JSON.stringify(people) },
  legalComments: 'inline',
  outfile: 'public/city.js',
});
fs.copyFileSync('assets/motors.webp', 'public/motors.webp');
fs.copyFileSync('assets/vazirmatn.woff2', 'public/font.woff2');
fs.writeFileSync(
  'public/skin.css',
  text('src/skin.css') +
    '\n' +
    text('src/panels.css') +
    '\n' +
    text('src/plus.css') +
    '\n' +
    text('src/life.css') +
    '\n' +
    text('src/academy.css') +
    '\n' +
    text('src/motors.css') +
    '\n/*' +
    licenses +
    '*/',
);
fs.writeFileSync('public/index.html', symbols(text('src/index.html')));
console.log('Ima Junior browser build ready');

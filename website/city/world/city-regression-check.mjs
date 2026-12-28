import fs from 'node:fs';

const html = fs.readFileSync('website/city/world/index.html', 'utf8');
const js = fs.readFileSync('website/city/world/city-v51.js', 'utf8');

if (!html.includes('id="characterTab"') || !html.includes('data-open="avatar"')) {
  throw new Error('Character shortcut is missing');
}
if (!html.includes('data-open="friends"') || !html.includes('data-open="talk"')) {
  throw new Error('Existing citizen/chat shortcuts must be preserved');
}
if (html.includes('data-open="map" class="railBtn"')) {
  throw new Error('Redundant map rail shortcut remains');
}
if (!js.includes('برای تعامل، به یک ساختمان یا وسیله نزدیک‌تر شو.')) {
  throw new Error('Safe interaction fallback is missing');
}
if (js.includes('i("journey")}function V(Z)')) {
  throw new Error('Generic interaction still opens the journey panel');
}

console.log('EMA Junior city interaction and toolbar checks passed.');

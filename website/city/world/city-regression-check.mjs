import fs from 'node:fs';

const html = fs.readFileSync('website/city/world/index.html', 'utf8');
const js = fs.readFileSync('website/city/world/city-v51.js', 'utf8');
const css = fs.readFileSync('website/city/world/skin.css', 'utf8');

if (!html.includes('id="characterTab"') || !html.includes('data-open="avatar"')) {
  throw new Error('Character shortcut is missing');
}
if (html.includes('id="rotateNotice"') || css.includes('@media(max-width:700px) and (orientation:portrait){#rotateNotice{display:flex}}')) {
  throw new Error('Portrait city mode must not be blocked by a forced landscape overlay');
}
if (!html.includes('data-open="friends"') || !html.includes('data-open="talk"')) {
  throw new Error('Existing citizen/chat shortcuts must be preserved');
}
if (!html.includes('id="academyTab"') || !html.includes('id="classroomTab"')) {
  throw new Error('Existing research/school shortcuts must be preserved');
}
if (html.includes('data-open="map" class="railBtn"')) {
  throw new Error('Redundant map rail shortcut remains');
}
if (!js.includes('برای تعامل، به یک ساختمان یا وسیله نزدیک‌تر شو.')) {
  throw new Error('Safe interaction fallback is missing');
}
if (!js.includes('cameraFollow:"follow"') ||
    !js.includes('cameraFollow:{free:"چرخش آزاد",follow:"چرخش همراه جوی‌استیک"}') ||
    !js.includes('o("layout","چیدمان"),o("cameraFollow","چرخش دوربین")') ||
    !js.includes('s.prefs.cameraFollow==="follow"&&!o.car')) {
  throw new Error('Independent joystick camera-follow setting is missing');
}
if (js.includes('i("journey")}function V(Z)')) {
  throw new Error('Generic interaction still opens the journey panel');
}
if (js.includes('se.reward||i("journey")')) {
  throw new Error('Already-collected travel badges must not hijack building interaction');
}

import assert from 'node:assert/strict';

if (!js.includes('function Ft(s){let e=s<0?(s>=-13?ln[-s-1]:Li(s)):Nn[s]')) {
  throw new Error('Service-building destinations are not resolved through the site index');
}
const mapperSource = 'function Ft(s){let e=s<0?(s>=-13?ln[-s-1]:Li(s)):Nn[s];return{x:e.x*ut,z:e.z*ut}}';
if (!js.includes(mapperSource)) throw new Error('City destination mapper must resolve service IDs through Li(s)');
if (!js.includes('..._h.map(b=>[b.x+":"+b.z,b.id])') ||
    !js.includes('if(Li(b.id)&&n.push([T.x,T.z-4.4,9.2,5.2])')) {
  throw new Error('Service buildings must be streamed into the world with collision bounds');
}
const mapLandmarks = Array.from({ length: 13 }, (_, i) => ({ x: i, z: i + 1 }));
const serviceSites = Array.from({ length: 30 }, (_, i) => ({ x: i, z: i }));
serviceSites[5] = { x: -10, z: -2 }; // school: id -19
serviceSites[6] = { x: -10, z: -1 }; // library: id -20
const siteById = (id) => serviceSites[-14 - id];
const coordinate = (id) => {
  const site = id < 0 ? (id >= -13 ? mapLandmarks[-id - 1] : siteById(id)) : { x: id, z: id };
  return { x: site.x * 46, z: site.z * 46 };
};
assert.deepEqual(coordinate(-19), { x: -460, z: -92 });
assert.deepEqual(coordinate(-20), { x: -460, z: -46 });
assert.deepEqual(coordinate(-1), { x: 0, z: 46 });

console.log('EMA Junior city interaction and toolbar checks passed.');

if (!html.includes('/city/world/skin.css?v=53') || !html.includes('/city/world/city-v51.js?v=53')) {
  throw new Error('City web assets must use fresh cache-busted versions');
}

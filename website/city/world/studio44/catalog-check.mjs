import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = fs.readFileSync('website/city/world/studio44/catalog.js', 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const studio = context.window.EMAJuniorStudio44;
assert.ok(studio, 'Studio 4.4 catalogue must be available before city startup');
assert.equal(studio.items.length, 165);
assert.equal(studio.morphs.length, 34);
assert.equal(studio.bodyMeasurements.length, 8);
assert.equal(studio.items.filter(x => x.free && x.price === 0).length, 165);
assert.equal(studio.items.some(x => !x.free || x.price !== 0), false);
for (const [slot, count] of Object.entries({
  hair:20, tee:20, sweat:15, coat:15, leg:20, feet:20,
  hat:15, lens:20, extra:20
})) {
  assert.equal(studio.slots[slot], count, 'slot count mismatch: ' + slot);
}
const html = fs.readFileSync('website/city/world/index.html', 'utf8');
assert.ok(html.indexOf('studio44/catalog.js') < html.indexOf('city-v51.js'),
  'free catalogue must load before the city bundle');
console.log('Studio 4.4 catalogue: 165/165 free items, 34 face morphs, 8 body measurements. PASS');

const city = fs.readFileSync('website/city/world/city-v51.js', 'utf8');
for (const marker of [
  'studio44-editor',
  'فرم چهره · ۳۴ تنظیم دقیق',
  'اندازه‌های بدن · ۸ تنظیم',
  'مو، لباس و اکسسوری · ۱۶۵ انتخاب',
  'i.character=ch',
  'ch={v:1,face:Array(34).fill(0),body:Array(8).fill(0)',
  'ch[slot]??""',
  'makeRange(faceBox',
  'makeRange(bodyBox'
]) {
  assert.ok(city.includes(marker), 'avatar modal integration missing: ' + marker);
}
assert.ok(city.includes('n.change("profile",{profile:q})'),
  'Studio appearance must use the existing profile save API');
console.log('Studio 4.4 avatar modal integration markers: PASS');

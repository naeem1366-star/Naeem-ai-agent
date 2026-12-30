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
assert.ok(city.includes('studioReady=window.EMAJuniorStudio44,studioRenderer=window.EMAJuniorStudio44Renderer;if(!studioReady||studioReady.items?.length!==165||!studioRenderer?.create)'), 'missing Studio 4.4 fail-closed guard; legacy editor must never be shown as fallback');
assert.ok(city.includes('return m(),()=>{f&&Zt(f),Aa?.renderLists?.dispose()}'), 'the preview cleanup must tolerate devices without WebGL');
assert.ok(city.includes('studio44-preview-fallback') && city.includes('if(!Aa)return'), 'Studio 4.4 stages and save controls must remain available when the 3D preview cannot initialize');
for (const marker of [
  'studio44-editor',
  'فرم چهره · ۳۴ تنظیم دقیق',
  'اندازه‌های بدن · ۸ تنظیم',
  'مو، لباس و اکسسوری · ۱۶۵ انتخاب',
  'i.character=ch',
  'ch={v:1,face:Array(34).fill(0),body:Array(8).fill(0)',
  'studio44-choice-grid',
  'button.classList.toggle("selected",ch[slot]===item.id)',
  'makeRange(faceBox',
  'makeRange(bodyBox'
]) {
  assert.ok(city.includes(marker), 'avatar modal integration missing: ' + marker);
}
assert.ok(city.includes('delete save.onboardingRequired;await n.change("profile",{profile:save})'),
  'Studio appearance must save only the avatar profile and must not rewrite the registered account name');
assert.ok(city.includes('if(g().profile.character){X(on,"p","info","نام و نام خانوادگی ثبت‌شده قابل تغییر نیست.")'), 'registered character name must be read-only after first save');
assert.ok(city.includes('EMAJuniorStudio44Renderer.create(i.character)'), 'city preview must render the Studio 4.4 model');
assert.ok(city.includes('portrait(H.profile.character)'), 'HUD portrait must use the saved Studio appearance');
assert.ok(city.includes('portrait(u.profile.character)'), 'social player portraits must use the saved Studio appearance');
assert.ok(city.includes('let playerProfile=g()?.profile;window.__emaJuniorCharacterReady=!!playerProfile&&(!!playerProfile.character||playerProfile.onboardingRequired!==true)'), 'existing profiles without the new-player marker must bypass first-entry onboarding, while a missing profile stays gated');
const shared = fs.readFileSync('supabase/functions/junior-city-v4-api/shared/city.js', 'utf8');
assert.ok(shared.includes('onboardingRequired: true'), 'only newly created residents must receive the first-entry marker');
const api = fs.readFileSync('supabase/functions/junior-city-v4-api/index.ts', 'utf8');
assert.ok(api.includes('if (p.character) delete p.onboardingRequired;'), 'successful character save must permanently clear the new-player marker');
assert.ok(city.includes('if(!window.__emaJuniorCharacterReady&&!["avatar","name"].includes(H))H=n.identity?.firstName&&n.identity?.lastName?"avatar":"name"'), 'new players may enter name and avatar setup only until character save');
assert.ok(city.includes('if(!window.__emaJuniorCharacterReady){pn('), 'the avatar dialog cannot be dismissed before save');
assert.ok(city.includes('(!n.identity?.firstName||!n.identity?.lastName)?(window.__imaNamePrompt=true,J("name")):!window.__emaJuniorCharacterReady?J("avatar")'), 'new players must enter name first, then character creation');
assert.ok(city.includes('i.alias=i.alias||[e.identity?.firstName,e.identity?.lastName].filter(Boolean).join(" ")||"شهروند"'), 'creator must preserve the registered name as the avatar alias');
assert.ok(city.includes('Fresh responsive Studio 4.4 layout: one continuous editor, no legacy wizard or page tabs'), 'the old two-stage wizard and category tabs must be removed');
assert.ok(city.includes('group.open=true')&&city.includes('group.classList.add("studio44-redesign-group")'), 'all creator sections must be expanded in one continuous page');
assert.ok(city.includes('studio44-redesign-save')&&city.includes('✓ ذخیرهٔ شخصیت و ورود به شهر')&&city.includes('r.insertBefore(saveCharacter,o)'), 'save action must appear before the 3D preview');
assert.ok(city.includes('()=>t(i)'), 'save action must persist the configured character directly');
assert.ok(city.includes('We(wrap,"رد کردن آموزش",()=>finish(),"soft")'), 'tutorial skip button must close the tutorial');
assert.ok(city.includes('رد کردن آموزش')&&city.includes('دیگر این آموزش را نمایش نده')&&city.includes('J("tutorial")')&&city.includes('ema.junior.city.tutorial.v2'), 'new-player city tour must be optional, skippable, and dismissible permanently');
const page = fs.readFileSync('website/city/world/index.html', 'utf8');
assert.ok(/studio44\/renderer\.js\?v=\d+/.test(page), 'Studio 4.4 renderer bundle must load before the city runtime with a cache-busted version');
const rendererPath = 'website/city/world/studio44/renderer.js';
const renderer = fs.readFileSync(rendererPath, 'utf8');
assert.ok(renderer.includes('EMAJuniorStudio44Renderer'), 'compiled Studio 4.4 renderer bundle must exist');
assert.ok(renderer.includes('WebGLRenderer'), 'compiled Studio 4.4 bundle must include WebGL renderer');
assert.ok(html.indexOf('studio44/renderer.js') < html.indexOf('city-v51.js'),
  'renderer must load before the city runtime');
assert.ok(city.includes('distance=focus==="face"?1.65:focus==="feet"?1.78:(w>z?2.55:2.8)'), 'preview camera must compute dimensions before zoom and frame the full character');
const style = fs.readFileSync('website/city/world/skin.css', 'utf8');
assert.ok(style.includes('.avatarBox.studio44-redesign') && style.includes('overflow-y:auto!important'), 'redesigned editor must provide a dedicated scrollable responsive layout');
assert.ok(style.includes('@media(max-width:760px)') && style.includes('grid-template-rows:auto minmax(190px,30dvh) minmax(0,1fr)'), 'mobile layout must stack save, preview and scrollable controls');
for (const label of ['فرم چهره · ۳۴ تنظیم دقیق','مو، لباس و اکسسوری · ۱۶۵ انتخاب','اندازه‌های بدن · ۸ تنظیم','رنگ پوست، چشم و جزئیات']) assert.ok(city.includes(label), 'missing redesigned creator section: '+label);
console.log('Studio 4.4 avatar modal integration markers: PASS');

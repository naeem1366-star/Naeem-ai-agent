import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('website/city/world/index.html', 'utf8');
const js = fs.readFileSync('website/city/world/city-v51.js', 'utf8');
const css = fs.readFileSync('website/city/world/skin.css', 'utf8');

const api = fs.readFileSync("supabase/functions/junior-city-v4-api/index.ts", "utf8");
const store = fs.readFileSync('website/city/world/home-store.js', 'utf8');
const storeCss = fs.readFileSync('website/city/world/home-store.css', 'utf8');
const homeMigration = fs.readFileSync('supabase/migrations/20261231175518_junior_home_store_inventory_and_upgrades.sql', 'utf8');
const lifeSim = fs.readFileSync('website/city/world/life-sim.js', 'utf8');
const lifeSimCss = fs.readFileSync('website/city/world/life-sim.css', 'utf8');
const lifeSimMigration = fs.readFileSync('supabase/migrations/20261231193000_junior_life_simulation_core.sql', 'utf8');
const lifeSimFixMigration = fs.readFileSync('supabase/migrations/20261231194500_junior_life_simulation_function_fixes.sql', 'utf8');

new vm.Script(lifeSim, { filename: 'life-sim.js' });
if (!html.includes('./life-sim.css?v=1') || !html.includes('./life-sim.js?v=1') ||
    !html.includes('data-open="lifeSimulation"') || !js.includes('window.emaJuniorLifeSimulationScene')) {
  throw new Error('Life simulation HUD is not wired into the city');
}
for (const action of ['simState','simAction','simRelationship','simFamilyCreate','simFamilyInvite','simFamilyAccept','simFamilyDecline']) {
  if (!api.includes(action)) throw new Error('Missing life simulation API action: ' + action);
}
for (const table of ['city_sim_states','city_sim_actions','city_sim_relationships','city_sim_families','city_sim_family_members','city_sim_family_invites']) {
  if (!lifeSimMigration.includes('create table if not exists public.' + table)) throw new Error('Missing persistent life simulation table: ' + table);
}
if (!lifeSimFixMigration.includes('greatest(s.hunger,s.energy,s.social,s.hygiene,s.fun)') ||
    !lifeSimFixMigration.includes('p_career_key is null')) {
  throw new Error('Life simulation SQL function corrections are missing');
}
for (const fn of ['junior_sim_tick','junior_sim_action','junior_sim_relationship']) {
  if (!lifeSimMigration.includes('function public.' + fn)) throw new Error('Missing transactional life simulation function: ' + fn);
}
for (const feature of ['hunger','energy','hygiene','social','fun','career_key','sim_minutes','money']) {
  if (!lifeSimMigration.includes(feature)) throw new Error('Missing life simulation state field: ' + feature);
}
if (!lifeSim.includes('نیازهای شخصیت') || !lifeSim.includes('شغل و درآمد') ||
    !lifeSim.includes('روابط و خانواده') || !lifeSimCss.includes('.emaLifeMeterTrack')) {
  throw new Error('Life simulation needs, career, relationship and family HUD is incomplete');
}

new vm.Script(store, { filename: 'home-store.js' });
if (!html.includes('./home-store.css?v=3') || !html.includes('./home-store.js?v=4') ||
    !html.includes('data-open="homeInterior"') ||
    !js.includes('window.emaJuniorFurnitureStoreScene') || !js.includes('autoEntryKey') || !js.includes('e.atlas?.lots') || !js.includes('designs.get(id)') || js.includes('c.land?.forEach') || !js.includes('doorPoint(item,id)') || !js.includes('front=depth-.69') || !js.includes('roomDoorPoint=best.door') || !js.includes('distance<=12.5') || !js.includes('distance=Math.hypot(roomDoorPoint.x-c.pos.x,roomDoorPoint.z-c.pos.z)') || !js.includes('if(!roomTarget||!roomDoorPoint||c.build') || !js.includes('e.load(missing)') || !js.includes('async function G(){if(!h)return;f.hidden=!1,d.onclick=') || !js.includes('i=Fx(r,n,{host:on') || !js.includes('lowPowerDevice?1.25:safeRender?1.5:2') || !js.includes('lowPowerDevice') || !js.includes('navigator.deviceMemory') || !js.includes('powerPreference:mobileDevice?"low-power":"high-performance"') ||
    !js.includes('action.hidden=true') || !js.includes('n("furnitureStore",') ||
    !store.includes('function roomShell(size)') || !store.includes('function roomDetails(size)') ||
    !store.includes('window opening') || !store.includes('front entry opening') ||
    !store.includes('emaHomeStoreDetails')) {
  throw new Error('Door interaction button and the furniture showroom are not wired into the city');
}
for (const action of ['homeStoreCatalog','homeStoreState','homeStoreBuy','homeUpgrade','homePlace','homeRemove']) {
  if (!api.includes(action)) throw new Error('Missing secure home store API action: ' + action);
}
for (const table of ['junior_home_catalog','junior_home_inventory','junior_home_state','junior_home_placements','junior_home_purchases']) {
  if (!homeMigration.includes('create table if not exists public.' + table)) throw new Error('Missing home persistence table: ' + table);
}
if (!homeMigration.includes('junior_home_store_purchase') || !homeMigration.includes('junior_home_upgrade') ||
    !homeMigration.includes('junior_home_place_item') || !homeMigration.includes('revoke all on function')) {
  throw new Error('Home purchases, upgrades and placement must be atomic server-side operations');
}
if (!storeCss.includes('.emaHomeStoreStage') || !store.includes('new T.WebGLRenderer') ||
    !store.includes('وسایل خریداری‌شده') || !store.includes('homePlace')) {
  throw new Error('3D showroom or purchased inventory UI is incomplete');
}

if (!html.includes('./city-ambience.js?v=5') || !js.includes('n.call("life",{action:"wallet"})') ||
    !api.includes("economy:life?.enabled===true")) {
  throw new Error("City ambience and enabled live wallet permission must load in production");
}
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

if (!js.includes('localStorage.getItem("ima.session")') ||
    !js.includes('localStorage.setItem("ima.session",t)') ||
    !js.includes('localStorage.removeItem("ima.session")')) {
  throw new Error('City login session must survive orientation-driven WebView recreation and clear on logout');
}

const mapperSource = 'function Ft(s){let e=s<0?(s>=-13?ln[-s-1]:Li(s)):Nn[s];return{x:e.x*ut,z:e.z*ut}}';
if (!js.includes(mapperSource)) throw new Error('City destination mapper is missing');
if (!js.includes('siteIndexById=new Map(_h.map(e=>[e.id,e])),Li=s=>siteIndexById.get(s)')) {
  throw new Error('City destinations must be resolved by their explicit stable IDs');
}
if (!js.includes('let Se=_h.find(be=>be.x===pe&&be.z===xe);if(ae=Se?.id||g.plotIds.get(pe+":"+xe)||0')) {
  throw new Error('Fixed service locations must take priority over overlapping player plots');
}
if (!js.includes('function pi(s){return String(s.name||s.profile?.alias||"شهروند").normalize("NFC").trim()||"شهروند"}')) {
  throw new Error('Character labels must prefer the registered display name over numeric resident IDs');
}
const ambience = fs.readFileSync('website/city/world/city-ambience.js', 'utf8');
new vm.Script(ambience, { filename: 'city-ambience.js' });
for (const marker of ['function birdSong()', 'function rustle()', 'function distantTraffic()', 'function waterBabble()', 'function crickets()', 'function softChime()', 'isNight', 'سلام! به شهر ایما جونیور خوش اومدی.']) {
  if (!ambience.includes(marker)) throw new Error('Missing ambient sound layer: ' + marker);
}
if (!js.includes('..._h.map(b=>[b.x+":"+b.z,b.id])') ||
    !js.includes('if(Li(b.id)&&n.push([T.x,T.z-4.4,9.2,5.2])')) {
  throw new Error('Service buildings must be streamed into the world with collision bounds');
}

// Read the actual service catalog embedded in the production city bundle.
// This deliberately avoids fabricated fixture coordinates.
const match = js.match(/var Ii=(\[\[.*?\]\])\.map\(\(\[s,e,t,n,i,r,o,a,l,c,h\],u\)=>/s);
if (!match) throw new Error('Could not read the real city service catalog');
const rawServices = vm.runInNewContext(match[1]);
const services = rawServices.map(([key, label], index) => ({
  id: -14 - index, key, label, x: -10, z: index - 7
}));
const sitesById = new Map(services.map(site => [site.id, site]));
const coordinate = id => {
  const site = sitesById.get(id);
  if (!site) throw new Error('Unknown service destination ID: ' + id);
  return { x: site.x * 46, z: site.z * 46 };
};
for (const [index, [key, label]] of rawServices.entries()) {
  const id = -14 - index;
  assert.equal(sitesById.get(id)?.key, key, 'service key mismatch for ' + label);
  assert.equal(sitesById.get(id)?.label, label, 'service label mismatch for ' + key);
  assert.deepEqual(coordinate(id), { x: -460, z: (index - 7) * 46 });
}
assert.equal(rawServices.findIndex(([key]) => key === 'clinic'), 4);
assert.equal(rawServices.findIndex(([key]) => key === 'fire'), 12);
assert.equal(rawServices.findIndex(([key]) => key === 'school'), 5);


// Door interaction button (no auto-entry), themed interiors, character applied in-game.
if (js.includes('autoEntryKey=key;if(!H())')) {
  throw new Error('Buildings must not auto-enter; the interact button is required');
}
for (const marker of ['action.dataset.context="door"', 'ورود به کافه', 'ورود به کتابخانه', 'ورود به بیمارستان',
                      '["shop","cafe","library","hospital","school","bank","pharmacy","gym","municipality","market","garage","icecream"].includes(kind)',
                      'emaJuniorFurnitureStoreScene(on,n,{close:V,toast:pn},H,te)']) {
  if (!js.includes(marker)) throw new Error('Missing door/interior wiring: ' + marker);
}
for (const marker of ['const VENUES=', 'function buildVenue()', 'کافهٔ شهر', 'کتابخانهٔ شهر', 'بیمارستان شهر',
                      'entrance path', 'const palette=']) {
  if (!store.includes(marker)) throw new Error('Missing themed interior: ' + marker);
}
for (const marker of ['window.EMAJuniorStudio44Renderer.create(e.character)',
                      'ema.junior.character.v1',
                      'localStorage.setItem("ema.junior.character.v1"',
                      'localStorage.getItem("ema.junior.character.v1")']) {
  if (!js.includes(marker)) throw new Error('Created character is not applied/persisted: ' + marker);
}
if (!css.includes('#interact[data-context="door"]')) {
  throw new Error('Door interact button styling is missing');
}

console.log('EMA Junior city toolbar and real service destination checks passed.');

if (!/\.\/skin\.css\?v=\d+/.test(html) || !/\.\/city-v51\.js\?v=\d+/.test(html) ||
    !/\.\/studio44\/catalog\.js\?v=\d+/.test(html) || !/\.\/studio44\/renderer\.js\?v=\d+/.test(html) ||
    css.includes('/city/world/font.woff2') || css.includes('/city/world/motors.webp')) {
  throw new Error('City web assets must use project-relative paths and fresh cache-busted versions');
}

const quests = fs.readFileSync('website/city/world/city-quests.js', 'utf8');
const questsCss = fs.readFileSync('website/city/world/city-quests.css', 'utf8');
new vm.Script(quests, { filename: 'city-quests.js' });
if (!html.includes('./city-quests.css?v=2') || !html.includes('./city-quests.js?v=3') ||
    !quests.includes('هدف‌های امروز') || !quests.includes('دنیای واقعی') ||
    !quests.includes('برای بزرگ‌تر شدن در دنیای مجازی، باید در دنیای واقعی رشد کنی') ||
    !quests.includes('بازی برای زندگی، نه زندگی برای بازی') ||
    !quests.includes('لازم نیست پول واقعی بدهی') ||
    !questsCss.includes('#dailyQuest')) {
  throw new Error('Daily goals card is not wired into the city');
}
if ((html.match(/<\/html>/g) || []).length !== 1 || (html.match(/<\/body>/g) || []).length !== 1) {
  throw new Error('City page must have exactly one closing body/html pair');
}

const greet = fs.readFileSync('website/city/world/city-greet.js', 'utf8');
const greetCss = fs.readFileSync('website/city/world/city-greet.css', 'utf8');
new vm.Script(greet, { filename: 'city-greet.js' });
if (!html.includes('./city-greet.css?v=2') || !html.includes('./city-greet.js?v=2') ||
    !greet.includes('سلام کن') ||
    !greet.includes('ema-junior-chat') ||
    !greet.includes('dataset.worldX') ||
    !greet.includes('prefers-reduced-motion') && !greetCss.includes('prefers-reduced-motion') ||
    !greetCss.includes('#greetCard')) {
  throw new Error('Neighbour greeting card is not wired into the city');
}

// Guest mode: the city must never stay stuck on the splash without a session.
for (const marker of ['function makeGuest()', 'function guestCall(M,b={})', 'guest=true;t="";r=makeGuest()',
    'ema.junior.guest.v1', 'mode:"demo"', 'این بخش نیاز به ورود به حساب دارد']) {
  if (!js.includes(marker)) throw new Error('Guest mode fallback is missing: ' + marker);
}
if (js.includes('location.replace("/city#login")') || js.includes('برای ورود به شهر ابتدا وارد حساب شو')) {
  throw new Error('City boot must not redirect/throw when there is no session; guest mode must open');
}

// Door button must not be overridden by the site frame, splash must not hang,
// and graphics quality values must stay at the restored high-quality settings.
if (!js.includes('button.dataset.context!=="door"') || !js.includes('window.__emaJuniorCity') ||
    !html.includes('شهر دیر باز شد') || !html.includes('city-v51.js?v=126') ||
    !js.includes('HemisphereLight(16777211,16769003,1.85)') ||
    !js.includes('DirectionalLight(16774108,2.28)') ||
    !js.includes('FogExp2(12118271,.0018)') ||
    !js.includes('toneMappingExposure=1.18') ||
    !js.includes('antialias:!0') ||
    !js.includes('r.anisotropy=8') ||
    !js.includes('e.setAttribute("uv"')) {
  throw new Error('Door/splash/graphics regression guards are missing');
}

// Blue-screen guard: devices without half-float render targets must not get an
// incomplete EffectComposer framebuffer (uniform blue page, UI only). The city
// must fall back to byte targets + direct rendering, simplify the physical
// material on shader errors, and recover from WebGL context loss.
for (const marker of ['EXT_color_buffer_half_float', 'EXT_float_blend',
    'type:halfFloatOK?$.HalfFloatType:$.UnsignedByteType',
    'safeRender||g.prefs.render!=="high"?o.render(i,r):a.render()',
    'o.debug.onShaderError', 'webglcontextlost', 'webglcontextrestored',
    'loseCtx.restoreContext()', 'ema.ctxReload', 'lowPowerDevice?1.25:safeRender?1.5:2']) {
  if (!js.includes(marker)) throw new Error('Blue-screen render fallback is missing: ' + marker);
}

// Sims redesign: fullscreen cutaway home, buildable walls, furniture shop,
// needs/family, plan+third cameras, analog joystick, small fast speech
// bubbles, and daily goals paying local credit then leaving the screen.
const sims = fs.readFileSync('website/city/world/city-sims.js', 'utf8');
const simsCss = fs.readFileSync('website/city/world/city-sims.css', 'utf8');
new vm.Script(sims, { filename: 'city-sims.js' });
if (!html.includes('./city-sims.css?v=11') || !html.includes('./city-sims.js?v=18') ||
    !sims.includes('window.emaJuniorFurnitureStoreScene = function') ||
    !sims.includes('ema.sims.home.v2') || !sims.includes('emaJunior.localCredits.v1') ||
    !sims.includes('window.emaJuniorLocalCredits') ||
    !sims.includes('"fridge"') || !sims.includes('"stove"') || !sims.includes('"rug_persian"') ||
    !sims.includes('"samovar"') || !sims.includes('مامان سارا') || !sims.includes('plumbob') ||
    !sims.includes('حالت ساختن') || !sims.includes('دیوار تازه') ||
    !sims.includes('simsStick') || !sims.includes('simsCamToggle') ||
    !simsCss.includes('.simsRoot') || !simsCss.includes('100dvh') ||
    !simsCss.includes('.nametag em') || !simsCss.includes('#stick > i') ||
    !js.includes('m-l.speech.time<2600') || js.includes('m-l.speech.time<6200') ||
    js.includes('s.yaw-=L*B*1.78') ||
    !js.includes('scene:()=>r.S.world') ||
    !js.includes('lowPowerDevice=mobileDevice&&') ||
    !quests.includes('emaJuniorLocalCredits') || !quests.includes('REWARD') ||
    !quests.includes('dailyQuestCredit') || !quests.includes('root.hidden = true') ||
    quests.includes('ستاره‌های اینجا فقط برای تشویق‌اند')) {
  throw new Error('Sims home / joystick / bubble / quest-credit redesign is not wired');
}

// Sims 3 clean 3D style, detailed home/street/furniture, plan-default home
// entry, Create-a-Sim traits, and the age/growth system.
const ageJs = fs.readFileSync('website/city/world/city-age.js', 'utf8');
const ageCss = fs.readFileSync('website/city/world/city-age.css', 'utf8');
new vm.Script(ageJs, { filename: 'city-age.js' });
if (!html.includes('./city-v51.js?v=126') ||
    !html.includes('./city-age.css?v=1') || !html.includes('./city-age.js?v=1') ||
    !ageJs.includes('ema.junior.age.v1') || !ageJs.includes('emaAgePicker') ||
    !ageJs.includes('emaAgeBadge') || !ageJs.includes('window.emaJuniorAge') ||
    !ageJs.includes('ema-junior-age') || !ageJs.includes('نوجوان شهر') ||
    !ageCss.includes('#emaAgePicker') ||
    !sims.includes('let cameraMode = "plan"') || !sims.includes('setCamera("plan")') ||
    !sims.includes('detailModel') || !sims.includes('"calligraphy"') ||
    !sims.includes('ema.junior.character.v1') || !sims.includes('ema.junior.age.v1') ||
    !sims.includes('ema-junior-age') ||
    !js.includes('ویژگی‌های شخصیتی') || !js.includes('traits')) {
  throw new Error('Sims 3 style / age system is not wired');
}

// In-home options really work + zoom (buttons, wheel, pinch, full view).
if (!sims.includes('simsZoom') || !sims.includes('zoomInBtn') ||
    !sims.includes('zoomOutBtn') || !sims.includes('resetView') ||
    !sims.includes('activePointers') || !sims.includes('pinch') ||
    !sims.includes('Math.exp(-e.deltaY') ||
    !sims.includes('energy: ["energy", 34') ||
    !sims.includes('سرعت: توقف') ||
    !simsCss.includes('.simsZoomBtn')) {
  throw new Error('Sims home zoom / working options are not wired');
}

// Model shop per type, swap, house expansion, build pause, school/research credit.
if (!sims.includes('VARIANTS') || !sims.includes('variantsOfType') ||
    !sims.includes('openTypeShop') || !sims.includes('swapItem') ||
    !sims.includes('expandHome') || !sims.includes('buildAnnex') ||
    !sims.includes('speedBeforeBuild') ||
    !sims.includes('earnCredit') || !sims.includes('installSchoolCredit') ||
    !sims.includes('"research"') ||
    !simsCss.includes('.simsSwatch')) {
  throw new Error('Sims model shop / expansion / credit sources are not wired');
}

// Modern minimal interior: chic neutral palette, modern/minimal models first,
// traditional pieces only as a shop choice, default home without them.
if (!sims.includes('VARIANT_FORMS = ["مدرن", "مینیمال", "کلاسیک", "سنتی ایرانی"]') ||
    !sims.includes('"rug_modern"') || !sims.includes('"sofa_l"') ||
    !sims.includes('place("rug_modern"') || !sims.includes('place("sofa_l"') ||
    sims.includes('place("samovar"') || sims.includes('place("rug_persian"') ||
    !sims.includes('TRADITIONAL') || !sims.includes('matte handleless') ||
    !sims.includes('oak-slat accent wall') || !sims.includes('round mirror') ||
    !sims.includes('upholstered headboard') ||
    !simsCss.includes('modern minimal interior UI')) {
  throw new Error('Modern minimal interior redesign is not wired');
}

// Small greet toast, hollow ring joystick, no arrows, life pill clear of stick.
const greetJs2 = fs.readFileSync('website/city/world/city-greet.js', 'utf8');
const greetCss2 = fs.readFileSync('website/city/world/city-greet.css', 'utf8');
new vm.Script(greetJs2, { filename: 'city-greet.js' });
if (!html.includes('./city-greet.css?v=2') || !html.includes('./city-greet.js?v=2') ||
    !greetJs2.includes('SHOW_GAP') || !greetJs2.includes('AUTO_HIDE') ||
    greetJs2.includes('greetWave') ||
    !greetCss2.includes('max-width: min(86vw, 340px)') ||
    !simsCss.includes('.dpad { display: none !important; }') ||
    !simsCss.includes('hollow ring joystick') ||
    !simsCss.includes('#knob svg { display: none !important; }') ||
    !simsCss.includes('#pass:not([hidden])')) {
  throw new Error('Greet toast / hollow joystick / pass pill fixes are not wired');
}

// "گوشی و شهر" (life) must never land on a raw error page: state is
// normalized (missing studyWeek/rows/etc. cannot crash the hub render),
// failures show a friendly Persian panel with retry + back to city.
if (!js.includes('m.studyWeek=Array.isArray(m.studyWeek)?m.studyWeek:[]') ||
    !js.includes('گوشی و شهر فعلاً باز نشد') ||
    !js.includes('برگشت به شهر') ||
    !js.includes('function A2(){') ||
    !html.includes('./city-v51.js?v=126') || !html.includes('./city-sims.js?v=18')) {
  throw new Error('Life (گوشی و شهر) error resilience is not wired');
}

// Cinematic natural graphics: procedural grain + aggregate asphalt,
// grass blades, stucco walls, sun sparkle, environment reflection,
// warm grade; home interior gets the same light/reflection treatment.
if (!js.includes('gNoise(gUv*14.)') || !js.includes('agg=gHash(floor(vWorld.xz*22.))') ||
    !js.includes('blade=gNoise(vWorld.xz*30.)') ||
    !js.includes('EquirectangularReflectionMapping') ||
    !js.includes('environmentIntensity=.55') ||
    !js.includes('Sa.bumpMap=gt') ||
    !sims.includes('envMapIntensity: .5') ||
    !sims.includes('scene.environmentIntensity = .5')) {
  throw new Error('Cinematic natural graphics upgrade is not wired');
}

// Fine Sims-3 city life: detailed cars, police/ambulance, motorcycle,
// citizen+dog, ice-cream cart, mechanic, mailboxes/flowers/varied fronts;
// central park decluttered and floating stars removed/shrunk.
const details = fs.readFileSync('website/city/world/city-details.js', 'utf8');
new vm.Script(details, { filename: 'city-details.js' });
if (!html.includes('./city-details.js?v=7') ||
    !details.includes('police: true') || !details.includes('ambulance: true') ||
    details.includes('broken: true') || details.includes('گاری بستنی') ||
    !details.includes('mailbox') ||
    !details.includes('function dog()') || !details.includes('clearcoat') ||
    js.includes('else if(s===-1){$x(t)') ||
    !js.includes('star(0,.62,-.1,.34,.14,t)')) {
  throw new Error('Fine city-life details / park declutter are not wired');
}

// Life mode vs buy mode: tapping items/needs does actions (food menu,
// seated eating, shower), shop only from the top button in build mode
// with the game paused; shop cards show a real render of each model.
if (!sims.includes('openFoodMenu') || !sims.includes('چلوکباب') ||
    !sims.includes('lifeAction(placement)') ||
    sims.includes('if (placement) { openTypeShop(placement.key, placement.id); return; }') ||
    !sims.includes('if (!isVenue) setBuild(true);           // خرید') ||
    !sims.includes('previewFor(item.item_key)') || !sims.includes('simsCardPreview') ||
    !sims.includes('"dishwasher"') || !sims.includes('"coffee_maker"') ||
    !sims.includes('tickActivity(now)') ||
    !html.includes('./city-sims.js?v=18')) {
  throw new Error('Life-mode actions / shop previews are not wired');
}

// Every building has its own interior and correct destination:
// bank ATM, pharmacy, gym with lifting athletes, municipality, school,
// market, garage, ice-cream; door routing sends each kind to its venue.
for (const kind of ['bank','pharmacy','gym','municipality','market','garage','icecream']) {
  if (!js.includes(kind + ':[') || !sims.includes(kind + ': { title:')) {
    throw new Error('Building kind missing: ' + kind);
  }
}
if (!js.includes('"bank","pharmacy","gym","municipality","market","garage","icecream"') ||
    !js.includes('["shop","cafe","library","hospital","school","bank","pharmacy","gym","municipality","market","garage","icecream"]') ||
    !sims.includes('card slot') || !sims.includes('dumbbell curls') ||
    !sims.includes('bench press') || !sims.includes('blackboard')) {
  throw new Error('Building interiors / destinations are not wired');
}

// No Iranian flag anywhere in city, park, school or town map.
if (sims.includes('Iranian tricolour') || sims.includes('0x239f40') ||
    sims.includes('0xda0000') ||
    fs.readFileSync('website/city/world/city-map.js', 'utf8').includes('flagPole')) {
  throw new Error('Iranian flag still present in city/park/school/map');
}

// Modern minimal redesign, simple playground park without flag,
// interactive school lessons, citizens talking to each other.
if (!js.includes('if(n==="bank")') || !js.includes('if(n==="gym")') ||
    !js.includes('if(n==="pharmacy")') || js.includes('i=Yw(e,-1,-4.74)') ||
    !details.includes('simple park: only') || !details.includes('citizenTick') ||
    !details.includes('emaCitizenBubble') || details.includes('box(school, .95, .55') ||
    !sims.includes('openLesson') || !sims.includes('LESSONS')) {
  throw new Error('Redesign / park / lessons / citizen chat not wired');
}

// Sims-like flow: start at home, family builder, friends/visits,
// free classes and a daily no-repeat lesson engine.
if (!details.includes('__emaStartedAtHome') || !details.includes('emaHomeBtn') ||
    !sims.includes('openFamilyBuilder') || !sims.includes('openFriends') ||
    !sims.includes('openClasses') || !sims.includes('dailyLesson') ||
    !sims.includes('lessonsDone') || !sims.includes('رفتن به شهر')) {
  throw new Error('Home-first flow / family / friends / lessons not wired');
}

// Real scale + roomy house: adult ~1.70 m (shorter than door/fridge),
// 20.8 x 15.6 m plan, personal-space separation, de-overlapped name tags.
if (!sims.includes('const PERSON_SCALE = .8') ||
    !sims.includes('const HOME_SCALE = 1.3') ||
    !sims.includes('worldGroup.scale.set(HS, 1, HS)') ||
    !sims.includes('mesh.scale.set(1.18 / HS, 1.06, 1.18 / HS)') ||
    !sims.includes('function separatePeople()') ||
    !sims.includes('function deoverlapNameTags()') ||
    !sims.includes('planDist: 22.5') ||
    !sims.includes('personHeight: 2.13 * PERSON_SCALE')) {
  throw new Error('Real person scale / roomy house not wired');
}

// Blue home store, green action menu, garden and delicate icon UI:
// reference-style categories/cards with quality stars, ready rooms,
// move & sell, per-item green actions, seed packets with age locks,
// watering/harvest credit, tiny mode-only icon buttons.
for (const marker of ['اتاق خواب', 'حمام', 'غذاخوری', 'تزئینات', 'فرش', 'الکترونیک',
                      'حیوانات', 'سرگرمی و شغل', 'حیاط و باغچه', 'اتاق‌ها',
                      'جابه‌جایی و فروش', 'وسایل من', 'qualityStars', 'starsText',
                      'shopCatOf', 'ROOM_PACKS', 'buyRoomPack', 'sellPlacement',
                      '"canopy_bed"', '"kitchen_island"', '"guitar"', '"football"',
                      '"easel"', '"camera_item"', '"dog_bed"', '"rabbit"',
                      '"seed_tomato"', '"seed_sunflower"', '"garden_tools"',
                      '"wheelbarrow"', '"water_tank"', '"garden_shed"', '"market_stall"',
                      'ACTION_MENUS', 'openActionMenu', 'simsActionMenu',
                      'ema.sims.garden.v1', 'CROPS', 'plantSeed', 'waterPlot',
                      'harvestPlot', 'simsSeedBar', 'unlockAge', 'dataset.garden',
                      'simsDock', 'simsIconBtn', 'simsMoreMenu', 'simsAvatarBadge',
                      'dataset.ui = "delicate"', 'focusGarden']) {
  if (!sims.includes(marker)) throw new Error('Blue shop / action menu / garden / delicate UI missing: ' + marker);
}
for (const marker of ['.simsShopBlue', '.simsStars', '.simsPrice', '.simsActionMenu',
                      '.simsActionItem', '.simsSeedBar', '.simsSeedPacket',
                      '.simsDock', '.simsIconBtn', '.simsAvatarBadge',
                      ".simsRoot[data-mode='build'] .simsNeeds"]) {
  if (!simsCss.includes(marker)) throw new Error('Blue shop / garden / delicate UI CSS missing: ' + marker);
}
if (sims.includes('openTypeShop(placement.key, placement.id); return;')) {
  throw new Error('Tapping an item in life mode must open its green action menu, never the shop');
}
for (const marker of ['notifySims', '__emaSimsNotify', 'simsNotifyStack', 'notifyQueue',
                      'آمادهٔ برداشت است', 'پیام داد', 'تولدت مبارک', 'درس تمام شد',
                      'کم شده!', 'کردیت محلی گرفتی']) {
  if (!sims.includes(marker)) throw new Error('Delicate notification system missing: ' + marker);
}
for (const marker of ['.simsNotifyStack', '.simsNotify-credit', '.simsNotify-garden',
                      '.simsNotify-warn', 'prefers-reduced-motion']) {
  if (!simsCss.includes(marker)) throw new Error('Notification CSS missing: ' + marker);
}

// Real 3D town map (flat SVG map rejected by the user): Three.js isometric
// scene, modelled buildings, pins projected onto them, tap pin/building.
const townMap = fs.readFileSync('website/city/world/city-map.js', 'utf8');
const townMapCss = fs.readFileSync('website/city/world/city-map.css', 'utf8');
new vm.Script(townMap, { filename: 'city-map.js' });
if (!html.includes('./city-map.css?v=5') || !html.includes('./city-map.js?v=8') || !html.includes('./city-v5.js?v=2')) {
  throw new Error('3D town map assets not versioned in index.html');
}
for (const marker of ['WebGLRenderer', 'OrthographicCamera', 'PCFSoftShadowMap',
                      'venueBuilding', 'houseBuilding', 'emptyLot', 'hipRoof',
                      'windowUnit', 'doorUnit', 'signBand', 'flowerBed', 'stall(',
                      'ray.intersectObjects(clickables', 'userData.mapItem',
                      'webgl-3d', '__emaTownMap3d', 'pinH', 'activate(it)']) {
  if (!townMap.includes(marker)) throw new Error('3D town map missing: ' + marker);
}
if (townMap.includes('<svg') || townMap.includes('tmSvg') || townMapCss.includes('.tmSvg')) {
  throw new Error('Flat SVG town map must stay removed');
}
for (const marker of ['.tmCanvas', '.tmPin', '.tmZoom', 'tmBob']) {
  if (!townMapCss.includes(marker)) throw new Error('3D town map CSS missing: ' + marker);
}
// Interiors read as real 3D: Sims-like plan elevation + taller cutaway walls.
if (!sims.includes('d * .74') || !sims.includes('d * .68') ||
    !sims.includes('? 3.1 : 1.18') || !sims.includes('frontTarget = cameraMode === "plan" ? .52') || !sims.includes('emaRoofCutaway')) {
  throw new Error('Interior 3D camera/wall depth not wired');
}

// Cinematic graphics spec layers: weather/golden hour/rain/puddles, birds,
// butterflies, contact shadows, PBR bump, quality profiles + adaptive,
// interior day/night cycle and softer character pose.
for (const marker of ['cycleWeather', 'WEATHER_LOOK', 'puddleGroup', 'birds.push',
                      'butterflies.push', 'contactMat', 'bumpMap', 'QUALITY',
                      'ema.junior.quality.v1', 'dataset.adaptive', 'mergeStatic']) {
  if (!townMap.includes(marker)) throw new Error('Graphics spec layer missing in map: ' + marker);
}
for (const marker of ['updateDayNight', 'roomLights', 'dataset.daynight', 'QUALITY',
                      'ema.junior.quality.v1', 'forward lean', 'contact shadow']) {
  if (!sims.includes(marker)) throw new Error('Graphics spec layer missing in interiors: ' + marker);
}

// User rejection fix (1 Jan 2027): every venue door in the city is
// enterable, no street stalls, park simple, garden plots are built by
// the child (not pre-placed), detailed police/ambulance cars.
if (!js.includes('"house","villa","castle","tower","shop","cafe","school","library","hospital","bank","pharmacy","gym","municipality","market","garage","icecream"]') ||
    !js.includes('ورود به تعمیرگاه') || !js.includes('ورود به داروخانه') ||
    !js.includes('distance<14') || !js.includes('distance<=12.5')) {
  throw new Error('All venue doors must be enterable from the city');
}
if (!sims.includes('function buildPlot') || !sims.includes('unbuilt') ||
    !sims.includes('if (!garden.built[i]) { buildPlot(i); return; }')) {
  throw new Error('Garden plots must be built by the child, not pre-placed');
}
if (details.includes('broken: true') || !details.includes('simple park: only')) {
  throw new Error('Street stalls must stay removed and park simple');
}

// EMA V5: pilot district street details, fountain, wind trees, lit windows,
// graphics settings panel, frame meter, WebGPU probe, seasons.
for (const marker of ['dataset.v5 = "pilot"', 'streetDetails', 'animatedTrees', 'fountain', 'litWindows']) {
  if (!townMap.includes(marker)) throw new Error('V5 pilot marker missing in map: ' + marker);
}
const v5 = fs.readFileSync('website/city/world/city-v5.js', 'utf8');
new vm.Script(v5, { filename: 'city-v5.js' });
for (const marker of ['__emaV5', 'summarize', 'frameMeter', 'probeWebGPU', 'ema-v5-quality', 'ema-v5-season', 'ema.junior.quality.v1']) {
  if (!v5.includes(marker)) throw new Error('V5 module marker missing: ' + marker);
}

// EMA V5+: layered facades + balconies, full street furniture (incl. outer
// map roads), procedural PBR textures, wind trees, real seasons on every
// scene, and city-v5 graphics quality applied to city + map + home.
const v5plus = fs.readFileSync('website/city/world/city-v5plus.js', 'utf8');
new vm.Script(v5plus, { filename: 'city-v5plus.js' });
if (!html.includes('./city-v5plus.js?v=3')) {
  throw new Error('V5+ graphics layer not versioned in index.html');
}
for (const marker of ['__emaV5Plus', 'dressFacade', 'balcony(', 'windowUnit(',
                      'gutterRun', 'entrance(', 'پلاک', 'streetSign(', 'trafficLight(',
                      'خیابان ایما', 'ایستگاه اتوبوس', 'pbrSet', 'bumpMap',
                      'MeshPhysicalMaterial', 'SEASON_LOOK', 'ema-v5-season',
                      'ema-v5-quality', 'ema-v5-scale', 'tintSceneSeason',
                      'makeParticles', 'makeGroundCover', 'crowns.push',
                      'applyQualityToScenes', 'setRender', 'outer roads']) {
  if (!v5plus.includes(marker)) throw new Error('V5+ marker missing: ' + marker);
}
for (const season of ['spring', 'summer', 'autumn', 'winter']) {
  if (!v5plus.includes(season + ':')) throw new Error('V5+ season missing: ' + season);
}
// quality wiring inside each scene module, not only the panel
if (!townMap.includes('ema-v5-quality') || !townMap.includes('emaV5Scale') ||
    !sims.includes('ema-v5-quality') || !sims.includes('emaV5Scale') ||
    !sims.includes('scene: () => scene') ||
    !js.includes('setRender:(v)=>r.setRender(v)') ||
    !js.includes('renderer:()=>r.renderer')) {
  throw new Error('V5 graphics quality is not wired into city/map/home scenes');
}
console.log('EMA Junior V5+ graphics checks passed.');

// Reference UI + real walls (user screenshots, 1 Jan 2027): ring joystick
// bottom-left, friends circle + six green need squares beside it, five
// coloured dock squares, no arrow pad, no button over the joystick,
// segment collision + A* door routing for player/family/citizens,
// clear door-entry pill for every venue, readable watering panel.
for (const marker of ['simsMissionBtn', 'simsLeftRail', 'NEED_ICONS', '"bladder"',
                      'pointBlocked', 'segmentBlocked', 'resolveMove', 'findPath',
                      'setAvatarTarget', 'simsAvatarBadge']) {
  if (!sims.includes(marker)) throw new Error('Sims reference-UI/collision marker missing: ' + marker);
}
for (const marker of ['.simsNeeds', 'grid-template-columns: 42px repeat(3, 34px) !important',
                      '.simsDockBuild', '.simsSeedNote', 'left: 99px !important',
                      'delicate UI pass', '#studio .railBtn']) {
  if (!simsCss.includes(marker)) throw new Error('Sims reference-UI CSS missing: ' + marker);
}
for (const marker of ['emaCityNeeds', 'emaCityFriends', 'emaHomeBtn', 'dataset.pad = "analog"']) {
  if (!details.includes(marker)) throw new Error('City HUD marker missing: ' + marker);
}
for (const marker of ['#emaCityNeeds', '#emaHomeBtn', '.dpad { display: none !important; }',
                      '#interact[data-context="door"]']) {
  if (!css.includes(marker)) throw new Error('City HUD CSS missing: ' + marker);
}
if (!js.includes('s.pad="analog"') || js.includes('o("pad"')) {
  throw new Error('Square arrow pad must be removed; analog ring stick only');
}
for (const kind of ['cafe','library','hospital','bank','pharmacy','gym','municipality',
                    'school','market','garage','icecream','shop']) {
  if (!js.includes('"' + kind + '"') || !sims.includes(kind + ':')) {
    throw new Error('Venue interior/entry missing: ' + kind);
  }
}
console.log('EMA Junior reference UI + wall collision checks passed.');

// Sims-clean pass: roof cutaway, icon-only garden, no scene sentences
for (const [file, needle] of [
  ["city-sims.js", "emaRoofCutaway"],
  ["city-sims.js", "one tap does it"],
  ["city-sims.js", "simsSeedChip"],
  ["city-sims.js", "IcosahedronGeometry"],
  ["city-sims.css", ".simsGardenTag"],
  ["city-v5plus.js", "IcosahedronGeometry"],
]) {
  const src = fs.readFileSync("website/city/world/" + file, "utf8");
  if (!src.includes(needle)) throw new Error(`missing ${needle} in ${file}`);
}
{
  const src = fs.readFileSync("website/city/world/city-sims.js", "utf8");
  if (src.includes("محدودهٔ باغچه — بزن")) throw new Error("big garden sentence still present");
  if (src.includes('el("span", "simsRoomTag", label)')) throw new Error("room sentence tag still present");
}
console.log("EMA Junior Sims-clean home/garden checks passed.");

// Delicate UI + orientation guard (user, 1-2 Jan 2027): slim top toolbar,
// every key finer, portrait overlay, landscape lock, no reset on rotation.
{
  const simsCss2 = fs.readFileSync('website/city/world/city-sims.css', 'utf8');
  const v5js = fs.readFileSync('website/city/world/city-v5.js', 'utf8');
  const manifest = fs.readFileSync('ema-junior/src/main/AndroidManifest.xml', 'utf8');
  const activity = fs.readFileSync('ema-junior/src/main/java/com/naeem/ai/junior/MainActivity.java', 'utf8');
  for (const marker of ['delicate UI pass', 'orientation guard', '#portraitPrompt',
                        'grid-template-columns: 42px repeat(3, 34px) !important']) {
    if (!simsCss2.includes(marker)) throw new Error('Delicate/orientation CSS missing: ' + marker);
  }
  if (!v5js.includes('orientationchange') || !v5js.includes("lock('landscape')")) {
    throw new Error('Orientation guard JS missing');
  }
  if (!manifest.includes('sensorLandscape') || !manifest.includes('screenLayout') ||
      !activity.includes('SCREEN_ORIENTATION_SENSOR_LANDSCAPE') ||
      !activity.includes('onConfigurationChanged')) {
    throw new Error('APK landscape lock missing');
  }
}
console.log('EMA Junior delicate UI + orientation lock checks passed.');

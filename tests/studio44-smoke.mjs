import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve('website');
const smoke = path.join(root, 'city/world/studio44/.smoke.html');
fs.writeFileSync(smoke, `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/city/world/studio44/studio44.css"></head><body style="background:#101827"><div id="host"></div><script src="/city/world/studio44/studio44.js"></script><script>
window.savedProfile = null;
window.cleanupStudio = EMA44Studio.mount(document.getElementById('host'), {profile:{alias:'آزمایشی'}}, async profile => { window.savedProfile = profile; });
</script></body></html>`);

const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.ktx2':'application/octet-stream', '.meshopt':'application/octet-stream' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const target = path.resolve(root, '.' + pathname);
  if (!target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(target, (error, data) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(target)] || 'application/octet-stream', 'access-control-allow-origin':'*' });
    res.end(data);
  });
});
await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({ headless:true, args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/city/world/studio44/.smoke.html');
  await page.waitForSelector('.ema44Workspace', { timeout:30000 });
  const geometry = await page.evaluate(() => {
    const rect = selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
    };
    return { canvas:rect('.fitCanvas'), editor:rect('.ema44Editor'), tab:rect('.ema44Tab') };
  });
  console.log('Studio 4.4 layout geometry:', JSON.stringify(geometry));
  const overlap = geometry.canvas.left < geometry.editor.right && geometry.canvas.right > geometry.editor.left &&
    geometry.canvas.top < geometry.editor.bottom && geometry.canvas.bottom > geometry.editor.top;
  assert.equal(overlap, false, 'Preview canvas must not cover the editor controls');
  await page.locator('.ema44Tabs').getByRole('button', { name:'چهره' }).click();
  let faceControls = await page.locator('.ema44Slider').count();
  for (const zone of ['چشم و ابرو','بینی','لب و گوش']) {
    await page.locator('.ema44Subtabs').getByRole('button', { name:zone }).click();
    faceControls += await page.locator('.ema44Slider').count();
  }
  assert.equal(faceControls, 34, 'All 34 face morph controls must render');
  await page.getByRole('button', { name:'اندام' }).click();
  assert.equal(await page.locator('.ema44Slider').count(), 8, 'All 8 body controls must render');
  await page.getByRole('button', { name:'مو' }).click();
  assert.equal(await page.locator('.ema44Choice').count(), 20, 'All 20 hairstyles must render');
  await page.locator('.ema44Choice').first().click();
  await page.getByRole('button', { name:'ذخیرهٔ شخصیت' }).click();
  await page.waitForFunction(() => window.savedProfile?.character?.face?.length === 34);
  const saved = await page.evaluate(() => window.savedProfile);
  assert.equal(saved.character.body.length, 8);
  assert.equal(saved.character.hair, 'hair0');
  assert.equal(saved.alias, 'آزمایشی');
  assert.deepEqual(errors, [], 'Studio 4.4 editor must not throw browser errors');

  const mobile = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
  await mobile.goto('http://127.0.0.1:4173/city/world/studio44/.smoke.html');
  await mobile.waitForSelector('.ema44Workspace', { timeout:30000 });
  const mobileLayout = await mobile.evaluate(() => {
    const screen = document.querySelector('.ema44Screen').getBoundingClientRect();
    const editor = document.querySelector('.ema44Editor').getBoundingClientRect();
    return { screen:{top:screen.top,bottom:screen.bottom,height:screen.height}, editor:{top:editor.top,bottom:editor.bottom}, width:document.documentElement.scrollWidth, viewport:innerWidth };
  });
  console.log('Studio 4.4 mobile layout geometry:', JSON.stringify(mobileLayout));
  assert.ok(mobileLayout.editor.top >= mobileLayout.screen.bottom - 1, 'On mobile, editor controls must sit below the 3D preview');
  assert.ok(mobileLayout.width <= mobileLayout.viewport + 1, 'Studio 4.4 must not cause horizontal overflow on mobile');
  assert.ok(mobileLayout.screen.height >= 300, 'Mobile 3D preview must remain large enough to use');
  await mobile.locator('.ema44Tabs').getByRole('button', { name:'اندام' }).click();
  assert.equal(await mobile.locator('.ema44Slider').count(), 8, 'Mobile body controls must be reachable');
  await mobile.getByRole('button', { name:'ذخیرهٔ شخصیت' }).click();
  await mobile.waitForFunction(() => window.savedProfile?.character?.face?.length === 34);
  await mobile.close();
  console.log('Studio 4.4 browser smoke test passed: 34 face morphs, 8 body controls, 20 hairstyles, save flow and mobile layout.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(smoke, { force:true });
}

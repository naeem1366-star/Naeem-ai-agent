import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const source = process.env.STUDIO44_SOURCE;
if (!source) throw new Error('STUDIO44_SOURCE is required');
const { chromium } = await import(pathToFileURL(path.join(source, 'node_modules/playwright/index.mjs')).href);
const root = path.resolve('website');
const mime = { '.js':'text/javascript', '.css':'text/css', '.ktx2':'application/octet-stream', '.meshopt':'application/octet-stream', '.woff2':'font/woff2' };
const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/city/world/studio44.css"></head><body style="margin:0;height:100vh;background:#17243d"><dialog id="popup" data-id="studio"><div class="popTop"><strong id="topic">شخصیت من</strong><button id="close" type="button">×</button></div><div id="content"></div></dialog><div id="credits"></div><script src="/city/world/studio44.js"></script><script>
document.getElementById('popup').showModal();
window.savedProfile = null;
window.studioCleanup = EMAStudio44.mount(
 document.getElementById('content'),
 { alias:'آزمایش', role:'explorer', character:null },
 async value => { window.savedProfile = structuredClone(value); },
 () => {},
 () => {}
);
</script></body></html>`;
const server = http.createServer((req,res)=>{
  const pathname = new URL(req.url,'http://127.0.0.1').pathname;
  if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return;}
  const file = path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${address.port}/`,{waitUntil:'networkidle'});
  await page.locator('#saveLook').waitFor({timeout:30000});
  await page.locator('.fitCanvas').waitFor({timeout:30000});

  let faceCount=0;
  for(let z=0;z<4;z++){
    await page.locator(`[data-zone="${z}"]`).click();
    faceCount += await page.locator('input[data-face]').count();
  }
  assert.equal(faceCount,34,'all 34 face morph controls should be reachable');
  await page.locator('[data-mode="body"]').click();
  assert.equal(await page.locator('input[data-body]').count(),8,'all 8 body measurements should be reachable');

  await page.locator('[data-mode="hair"]').click();
  assert.equal(await page.locator('button[data-wear]').count(),20,'all 20 hairstyles should be selectable');
  await page.locator('[data-wear="hair19"]').click();

  await page.locator('[data-mode="clothes"]').click();
  let wearableCount=0;
  for(const [slot,count] of [['tee',20],['sweat',15],['coat',15],['leg',20],['feet',20]]){
    await page.locator(`[data-slot="${slot}"]`).click();
    const actual=await page.locator('button[data-wear]').count();
    assert.equal(actual,count,`catalog slot ${slot}`);
    const labels=await page.locator('button[data-wear] span').allTextContents();
    assert.ok(labels.every(x=>x.trim()==='رایگان'),`all ${slot} items must be free`);
    wearableCount+=actual;
    if(slot==='tee') await page.locator('[data-wear="tee19"]').click();
    if(slot==='leg') await page.locator('[data-wear="leg19"]').click();
    if(slot==='feet') await page.locator('[data-wear="feet19"]').click();
    if(slot==='sweat') await page.locator('[data-wear="sweat14"]').click();
    if(slot==='coat') await page.locator('[data-wear="coat14"]').click();
  }

  await page.locator('[data-slot="tee"]').click();
  await page.locator('[data-wear="tee19"]').click();

  await page.locator('[data-mode="kit"]').click();
  for(const [slot,count,id] of [['hat',15,'hat14'],['lens',20,'lens19'],['extra',20,'extra19']]){
    await page.locator(`[data-slot="${slot}"]`).click();
    const actual=await page.locator('button[data-wear]').count();
    assert.equal(actual,count,`catalog slot ${slot}`);
    const labels=await page.locator('button[data-wear] span').allTextContents();
    assert.ok(labels.every(x=>x.trim()==='رایگان'),`all ${slot} items must be free`);
    wearableCount+=actual;
    await page.locator(`[data-wear="${id}"]`).click();
  }
  assert.equal(wearableCount,145,'all 145 wearables should be available without payment');

  await page.locator('#saveLook').click();
  await page.waitForFunction(()=>window.savedProfile?.character?.face?.length===34,null,{timeout:30000});
  const saved=await page.evaluate(()=>window.savedProfile.character);
  assert.equal(saved.body.length,8);
  assert.equal(saved.hair,'hair19');
  assert.equal(saved.top,'tee19');
  assert.equal(saved.leg,'leg19');
  assert.equal(saved.feet,'feet19');
  assert.equal(saved.hat,'hat14');
  assert.equal(saved.lens,'lens19');
  assert.equal(saved.extra,'extra19');
  assert.equal(saved.coins,undefined,'character appearance must not carry a wallet');
  assert.deepEqual(errors,[],'no uncaught browser errors');
  console.log('Studio 4.4 browser smoke passed: 34 face controls, 8 body controls, 20 hairstyles, 145 free wearables, profile save.');
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}

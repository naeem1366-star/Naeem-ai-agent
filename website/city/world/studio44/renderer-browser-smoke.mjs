import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import path from 'node:path';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader'] });
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.addScriptTag({ path: path.resolve('website/city/world/studio44/renderer.js') });
  const result = await page.evaluate(() => {
    const api = window.EMAJuniorStudio44Renderer;
    const character = {
      v:1, face:Array(34).fill(0), body:Array(8).fill(0), skin:1, pigment:0,
      iris:0, freckles:1, top:'sweat0', leg:'leg0', feet:'feet0',
      hat:null, lens:null, extra:null, hair:'hair1', dye:[1,0,7,2,8,3]
    };
    const root = api.create(character);
    const counts = { meshes:0, skinned:0 };
    root.traverse(o=>{if(o.isMesh)counts.meshes++;if(o.isSkinnedMesh)counts.skinned++});
    const portrait = api.portrait(character);
    root.userData.release?.();
    root.traverse(o=>{
      o.geometry?.dispose?.();
      const materials=Array.isArray(o.material)?o.material:[o.material];
      for(const material of materials)material?.dispose?.();
    });
    return { portrait, ...counts };
  });
  assert.ok(result.portrait?.startsWith('data:image/png;base64,'),'Studio portrait must render through WebGL to a PNG data URL');
  assert.ok(result.meshes>=3 && result.skinned>=1,'real avatar meshes and rig must be present in browser');
  console.log('Studio 4.4 Chromium WebGL smoke: portrait rendered; '+result.meshes+' meshes, '+result.skinned+' skinned mesh. PASS');
} finally { await browser.close(); }

import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader'] });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.resolve('website/city/world/index.html')).href);
  await page.addScriptTag({ path: path.resolve('website/city/world/studio44/renderer.js') });
  const result = await page.evaluate(() => {
    const api = window.EMAJuniorStudio44Renderer;
    const character = {
      v:1, face:Array(34).fill(0), body:Array(8).fill(0), skin:1, pigment:0,
      iris:0, freckles:1, top:'sweat0', leg:'leg0', feet:'feet0',
      hat:null, lens:null, extra:null, hair:'hair1', dye:[1,0,7,2,8,3]
    };
    const root = api.create(character);
    const scene = new THREE.Scene();
    scene.add(root, new THREE.HemisphereLight(0xffffff,0x554455,2));
    const light = new THREE.DirectionalLight(0xffffff,2);
    light.position.set(-3,5,4); scene.add(light);
    const camera = new THREE.PerspectiveCamera(40,1,0.05,10);
    camera.position.set(0,1.19,3.184); camera.lookAt(0,.975,0);
    const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(256,256); renderer.render(scene,camera);
    const pixels = new Uint8Array(4*256*256);
    renderer.readRenderTargetPixels?.(null,0,0,256,256,pixels);
    const portrait = api.portrait(character);
    const answer = { canvas:renderer.domElement.toDataURL('image/png'), portrait, meshes:0, skinned:0 };
    root.traverse(o=>{if(o.isMesh)answer.meshes++;if(o.isSkinnedMesh)answer.skinned++});
    renderer.dispose(); root.userData.release?.();
    return answer;
  });
  assert.ok(result.canvas.startsWith('data:image/png;base64,'),'WebGL scene must produce a rendered PNG canvas');
  assert.ok(result.portrait?.startsWith('data:image/png;base64,'),'Studio portrait must render to a PNG data URL');
  assert.ok(result.meshes>=3 && result.skinned>=1,'real avatar meshes and rig must be present in browser');
  console.log('Studio 4.4 Chromium WebGL smoke: rendered avatar and portrait; '+result.meshes+' meshes, '+result.skinned+' skinned mesh. PASS');
} finally { await browser.close(); }

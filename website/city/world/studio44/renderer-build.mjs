import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(process.env.STUDIO44_SOURCE || '');
if (!fs.existsSync(path.join(root, 'src/studio/avatar.js'))) throw new Error('Studio 4.4 source archive missing.');
const require = createRequire(path.join(root, 'package.json'));
const { build } = require('esbuild');
const entry = path.join(root, '.ema-junior-city-entry.mjs');
const output = path.resolve('website/city/world/studio44/renderer.js');
const source = `
import * as T from 'three';
import { avatar } from './src/studio/avatar.js';
const cache = new Map();
function dispose(root, scene) {
  root.userData.release?.();
  scene.traverse((o) => {
    o.geometry?.dispose?.();
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of materials) m?.dispose?.();
  });
}
let portraitRenderer;
function portrait(character) {
  if (!character) return null;
  const key = JSON.stringify(character);
  if (cache.has(key)) return cache.get(key);
  let model, scene;
  try {
    model = avatar(character, { low: true }).root;
    scene = new T.Scene();
    scene.add(model, new T.HemisphereLight(0xfff8f3, 0xe4dbeb, 1.72));
    const sun = new T.DirectionalLight(0xffefd5, 2);
    sun.position.set(-4, 4, 3.2);
    scene.add(sun);
    if (!portraitRenderer) portraitRenderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    portraitRenderer.setSize(128, 128, false);
    const y = model.userData.headY - 0.03;
    const camera = new T.PerspectiveCamera(24, 1, 0.03, 6);
    camera.position.set(-0.19, y, 1.11);
    camera.lookAt(0, y, 0);
    portraitRenderer.render(scene, camera);
    const url = portraitRenderer.domElement.toDataURL('image/png');
    cache.set(key, url);
    if (cache.size > 32) cache.delete(cache.keys().next().value);
    return url;
  } catch (error) {
    console.warn('Studio portrait unavailable', error);
    return null;
  } finally {
    if (model && scene) {
      dispose(model, scene);
      portraitRenderer?.renderLists.dispose();
      scene.clear();
    }
  }
}
window.EMAJuniorStudio44Renderer = {
  create(character) { return avatar(character, { low: false }).root; },
  portrait
};
`;
try {
  fs.writeFileSync(entry, source);
  await build({ entryPoints: [entry], bundle: true, format: 'iife', platform: 'browser', target: ['es2020'], outfile: output, minify: true, legalComments: 'none', sourcemap: false });
  console.log('Studio 4.4 renderer bundle built:', fs.statSync(output).size, 'bytes');
} finally { fs.rmSync(entry, { force: true }); }

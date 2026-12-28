// Lazy portraits use the same mesh and the game's shared secondary WebGL context.
import { T, clear } from '../core.js';
import { avatar } from './avatar.js';
const cache = new Map();
let work = null;
const pending = new Map();
function paint() {
  work = null;
  for (const [img, job] of pending) {
    pending.delete(img);
    if (!img.isConnected || !img.getClientRects().length) continue;
    const rect = img.getBoundingClientRect();
    if (rect.top > innerHeight + 100 || rect.bottom < 0) continue;
    const { character, key, renderer } = job;
    if (cache.has(key)) {
      img.src = cache.get(key);
      continue;
    }
    const model = avatar(character, { low: true }).root,
      scene = new T.Scene();
    scene.background = new T.Color(0xdcebf7);
    scene.add(model, new T.HemisphereLight(0xfff8f3, 0xe4dbeb, 1.72));
    const sun = new T.DirectionalLight(0xffefd5, 2);
    sun.position.set(-4, 4, 3.2);
    scene.add(sun);
    const cam = new T.PerspectiveCamera(24, 1, 0.03, 6),
      y = model.userData.headY - 0.03;
    cam.position.set(-0.19, y, 1.11);
    cam.lookAt(0, y, 0);
    const cv = renderer.domElement;
    if (!cv.isConnected) {
      const old = renderer.getSize(new T.Vector2());
      renderer.setSize(128, 128, false);
      renderer.render(scene, cam);
      const src = cv.toDataURL();
      img.src = src;
      cache.set(key, src);
      if (cache.size > 32) cache.delete(cache.keys().next().value);
      renderer.setSize(old.x, old.y, false);
    }
    clear(scene);
    renderer.renderLists.dispose();
    break;
  }
  if (pending.size) work = requestAnimationFrame(paint);
}
export function portrait(img, character, renderer) {
  pending.delete(img);
  if (!character) return;
  const key = JSON.stringify(character);
  if (cache.has(key)) {
    img.src = cache.get(key);
    return;
  }
  pending.set(img, { character, key, renderer });
  if (work == null) work = requestAnimationFrame(paint);
}

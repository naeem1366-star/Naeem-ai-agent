import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
globalThis.window = globalThis;
await import(pathToFileURL(path.resolve('website/city/world/studio44/renderer.js')).href);
const api = globalThis.EMAJuniorStudio44Renderer;
assert.equal(typeof api?.create, 'function', 'Studio renderer API must be exposed');
assert.equal(typeof api?.portrait, 'function', 'Studio portrait renderer must be exposed');
const character = {
  v: 1, face: Array(34).fill(0), body: Array(8).fill(0),
  skin: 1, pigment: 0, iris: 0, freckles: 1,
  top: 'sweat0', leg: 'leg0', feet: 'feet0',
  hat: null, lens: null, extra: null, hair: 'hair1',
  dye: [1, 0, 7, 2, 8, 3]
};
const root = api.create(character);
assert.equal(root.isObject3D, true, 'Studio avatar must be a Three.js Object3D');
assert.ok(root.getObjectByName('Face'), 'Studio avatar must contain its generated face mesh');
let meshes = 0, skinned = 0;
root.traverse((object) => { if (object.isMesh) meshes++; if (object.isSkinnedMesh) skinned++; });
assert.ok(meshes >= 3, 'Studio avatar must include body, face, and wearable geometry');
assert.ok(skinned >= 1, 'Studio avatar must include the Studio rigged body');
assert.ok(root.userData.headY > 0, 'Studio avatar must expose portrait framing metadata');
root.userData.release?.();
root.traverse((object) => {
  object.geometry?.dispose?.();
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of materials) material?.dispose?.();
});
console.log(`Studio 4.4 renderer smoke: ${meshes} meshes, ${skinned} skinned mesh, 34 face morphs. PASS`);

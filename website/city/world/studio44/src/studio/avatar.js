import * as T from 'three';
import { Batch } from './mesh.js';
import { face, blend } from './face.js';
import { rig, limbs } from './rig.js';
import { haircut } from './hair.js';
import { headwear, frames, extras } from './extras.js';
import { upper } from './tailor.js';
import { trousers, shoes } from './lower.js';
import { item, textures, pigments, skin } from '../../shared/wardrobe.js';
import { detail, baked } from './surface.js';
export function geometry(b, S, m, c, hat) {
  switch (m.slot) {
    case 'hair':
      haircut(b, m.i, c, hat);
      break;
    case 'hat':
      headwear(b, m.i, c);
      break;
    case 'lens':
      frames(b, m.i, c);
      break;
    case 'extra':
      extras(b, m.i, c, S);
      break;
    case 'leg':
      trousers(b, S, m.i, c);
      break;
    case 'feet':
      shoes(b, S, m.i, c);
      break;
    default:
      upper(b, S, m.slot, m.i, c);
  }
}
// Two bounded base meshes avoid rebuilding face topology when only clothes/body changed.
// Only neutral attributes are cached. Never retain a skeleton, a GPU buffer or a member ID.
const neutral = new Map();
function sculpt(a, low) {
  if (typeof document === 'undefined') return face(a, low);
  const key = [low, a.freckles, a.skin, a.pigment, a.iris].join(':');
  let base = neutral.get(key);
  if (!base) {
    base = face(a, low);
    const morph = base.morphAttributes;
    base.morphAttributes = {};
    neutral.set(key, { base, morph });
    if (neutral.size > 2) neutral.delete(neutral.keys().next().value);
  }
  const ref = neutral.get(key);
  const g = ref.base.clone();
  g.morphTargetsRelative = true;
  const packed = low ? null : baked(a.freckles);
  g.morphAttributes = packed ? { position: packed } : ref.morph;
  return g;
}
const mat = (rough, metal = 0) =>
  new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: T.DoubleSide });
function surface(g, m, low, key) {
  if (!low) detail(g, m, key);
  return m;
}
export function avatar(a, { low = false, edit = false, exporting = false, only = null } = {}) {
  const root = new T.Group(),
    S = rig(a.body),
    model = new T.Group();
  root.name = 'EMA';
  root.add(model);
  root.scale.setScalar(0.01 * S.scale);
  model.add(S.pelvis);
  function bind(g, m, name) {
    const o = new T.SkinnedMesh(g, m);
    o.name = name;
    model.add(o);
    o.frustumCulled = false;
    return o;
  }
  function attach(g, m, name) {
    const o = new T.Mesh(g, m);
    o.name = name;
    S.head.add(o);
    return o;
  }
  let faceUpdate;
  if (!only) {
    const b = new Batch(low);
    limbs(b, S, skin[a.skin]);
    bind(b.geom(true), mat(0.64), 'Arms');
    const g = sculpt(a, low);
    let data;
    if (edit) {
      data = g.attributes.position.array.slice();
      faceUpdate = (v) => {
        let buf = g.attributes.position;
        buf.array = data;
        const values = blend(g, v, true);
        buf.array = values;
        buf.needsUpdate = true;
        g.computeVertexNormals();
      };
      faceUpdate(a.face);
    } else if (!exporting) blend(g, a.face);
    const material = low
      ? mat(0.66)
      : new T.MeshPhysicalMaterial({
          roughness: 0.62,
          vertexColors: true,
          side: T.DoubleSide,
          sheen: 0.16,
          sheenColor: 0xffc9ac,
          specularIntensity: 0.47,
        });
    const head = attach(g, exporting ? material : surface(g, material, low, 'skin'), 'Face');
    if (edit) {
      const morph = g.morphAttributes;
      g.morphAttributes = {};
      delete head.morphTargetInfluences;
      delete head.morphTargetDictionary;
      const change = faceUpdate;
      faceUpdate = (v) => {
        g.morphAttributes = morph;
        change(v);
        g.morphAttributes = {};
      };
    }
    if (exporting) head.morphTargetInfluences = a.face.map((n) => n / 100);
  }
  const cloth = new Batch(low),
    cap = new Batch(low);
  for (const [idx, key] of ['top', 'leg', 'feet', 'hat', 'lens', 'extra', 'hair'].entries()) {
    const m = item(a[key]);
    if (!m || (only && m.id !== only)) continue;
    const head = ['hat', 'hair', 'lens'].includes(m.slot) || (m.slot === 'extra' && [0, 8, 9].includes(m.i)),
      b = head ? cap : cloth;
    geometry(b, S, m, key === 'hair' ? pigments[a.pigment] : textures[a.dye[idx]], item(a.hat)?.i);
  }
  if (cloth.xyz.length) {
    const g = cloth.geom(true),
      m = mat(0.78, 0.015);
    bind(g, exporting ? m : surface(g, m, low, 'fabric'), only || 'Outfit');
  }
  if (cap.xyz.length) {
    const hair = attach(cap.geom(), mat(0.54, 0.025), only || 'HairAndFrames');
    const fit = (v) => {
      hair.scale.x = 1 + (v[0] * 0.00061 + v[9] * 0.00028);
      hair.scale.z = 1 + v[10] * 0.00025;
    };
    fit(a.face);
    if (edit) {
      const change = faceUpdate;
      faceUpdate = (v) => {
        change(v);
        fit(v);
      };
    }
  }
  // Bind in centimetre model space before applying world scale.
  model.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(S.bones);
  model.traverse((o) => {
    if (o.isSkinnedMesh) o.bind(skeleton, new T.Matrix4());
  });
  if (!exporting) {
    root.userData = {
      pose: S.pose,
      wave: S.wave,
      rest: S.rest,
      faceUpdate,
      release: () => skeleton.dispose(),
      headY: S.faceY * 0.01 * S.scale,
      scale: S.scale,
    };
    S.pose();
  }
  return { root, S, skeleton };
}

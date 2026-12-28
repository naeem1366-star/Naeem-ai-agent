import {
  DataTexture,
  RedFormat,
  RepeatWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  Float32BufferAttribute,
} from 'three';
import { read } from 'ktx-parse';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder_reference.js';
import { morphs } from '../../shared/wardrobe.js';
const cache = new Map(),
  loaded = new Map();
async function load(key) {
  const r = await fetch('/city/world/studio44/assets/' + key + '.ktx2');
  if (!r.ok) throw Error('Detail map');
  const { levels, pixelWidth: w, pixelHeight: h } = read(new Uint8Array(await r.arrayBuffer()));
  return { data: levels[0].levelData, w, h };
}
export function detail(g, m, key) {
  if (typeof document === 'undefined') return;
  if (!cache.has(key)) cache.set(key, load(key));
  let dead = false;
  g.addEventListener('dispose', () => {
    dead = true;
    m.bumpMap?.dispose();
  });
  cache
    .get(key)
    .then(({ data, w, h }) => {
      if (dead) return;
      const t = new DataTexture(data, w, h, RedFormat);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      m.bumpScale = key === 'fabric' ? 0.12 : 0.012;
      m.bumpMap = t;
      m.needsUpdate = true;
    })
    .catch(() => cache.delete(key));
}
export function prefetchFace(k, N) {
  if (typeof document === 'undefined' || loaded.has(k)) return;
  loaded.set(k, null);
  fetch(`/city/world/studio44/assets/face${k}.meshopt`)
    .then((r) => r.arrayBuffer())
    .then((src) => {
      const raw = new Int16Array(morphs.length * N * 4);
      MeshoptDecoder.decodeVertexBuffer(
        new Uint8Array(raw.buffer),
        N * morphs.length,
        8,
        new Uint8Array(src),
      );
      const out = morphs.map((name, i) => {
        const a = new Float32BufferAttribute(new Float32Array(N * 3), 3);
        a.name = name;
        for (let j = 0; j < N; j++) {
          const o = (i * N + j) * 4;
          a.setXYZ(j, raw[o] / 10000, raw[o + 1] / 10000, raw[o + 2] / 10000);
        }
        return a;
      });
      loaded.set(k, out);
    })
    .catch(() => loaded.delete(k));
}
export const baked = (k) => loaded.get(k);

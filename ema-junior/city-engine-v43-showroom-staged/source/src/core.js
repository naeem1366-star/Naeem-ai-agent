import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { T };
export const PI = Math.PI,
  TAU = 2 * PI,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const forms = new Map();
function get(id, fn) {
  if (!forms.has(id)) {
    let g = fn();
    if (g.index) {
      const next = g.toNonIndexed();
      g.dispose();
      g = next;
    }
    forms.set(id, g.getAttribute('position').array);
  }
  return forms.get(id);
}
const v = new T.Vector3(),
  m = new T.Matrix4(),
  rot = new T.Euler(),
  col = new T.Color();
// One vertex-coloured geometry for each prop; no texture downloads or per-face draw calls.
// Per-vertex surface tags: no dynamic palette matching in every GPU frame.
const surfaces = new Map([
  [0x285578, 1],
  [0x388bb4, 1],
  [0x253448, 1],
  [0x546179, 1],
  [0x517998, 1],
  [0xffc75a, 2],
  [0xfff8d4, 2],
  [0xa8bac6, 5],
  [0x41e3dc, 3],
  [0x3ac3e9, 3],
  [0x66d9fc, 3],
  [0x0ac5d2, 3],
]);
export class Sculpt {
  constructor() {
    this.p = [];
    this.tags = [];
    this.surface = 0;
    this.c = [];
    this.offset = [0, 0, 0];
  }
  at(x = 0, y = 0, z = 0) {
    this.offset = [x, y, z];
    return this;
  }
  part(a, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    m.makeRotationFromEuler(rot.set(rx, ry, rz, 'YXZ'));
    col.set(color);
    const tag = this.surface || surfaces.get(color) || 0;
    const [ax, ay, az] = this.offset;
    for (let i = 0; i < a.length; i += 3) {
      v.set(a[i] * w, a[i + 1] * h, a[i + 2] * d).applyMatrix4(m);
      this.p.push(v.x + x + ax, v.y + y + ay, v.z + z + az);
      this.c.push(col.r, col.g, col.b);
      this.tags.push(tag);
    }
    return this;
  }
  box(x, y, z, w, h, d, color, ...r) {
    return this.part(
      get('box', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.028)),
      x,
      y,
      z,
      w,
      h,
      d,
      color,
      ...r,
    );
  }
  soft(x, y, z, w, h, d, color, ...r) {
    return this.part(
      get('soft', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.16)),
      x,
      y,
      z,
      w,
      h,
      d,
      color,
      ...r,
    );
  }
  stone(x, y, z, w, h, d, color, ...r) {
    return this.part(
      get('rock', () => new T.DodecahedronGeometry(1)),
      x,
      y,
      z,
      w,
      h,
      d,
      color,
      ...r,
    );
  }
  ball(x, y, z, w, h, d, color, ...r) {
    return this.part(
      get('orb', () => new T.IcosahedronGeometry(1, 1)),
      x,
      y,
      z,
      w,
      h,
      d,
      color,
      ...r,
    );
  }
  tube(x, y, z, rt, rb, h, n, color, ...r) {
    let max = Math.max(rt, rb),
      a = +(rt / max).toFixed(3),
      b = +(rb / max).toFixed(3);
    return this.part(
      get('cy' + n + ':' + a + ':' + b, () => new T.CylinderGeometry(a, b, 1, n)),
      x,
      y,
      z,
      max,
      h,
      max,
      color,
      ...r,
    );
  }
  gem(x, y, z, n, color, ...r) {
    return this.part(
      get('gem', () => new T.OctahedronGeometry(1)),
      x,
      y,
      z,
      n,
      n * 1.45,
      n,
      color,
      ...r,
    );
  }
  star(x, y, z, size, depth, color, ...r) {
    return this.part(
      get('star', () => {
        const s = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i * PI) / 5,
            l = i % 2 ? 0.52 : 1;
          s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * l, Math.cos(a) * l);
        }
        s.closePath();
        return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      }),
      x,
      y,
      z,
      size,
      size,
      depth,
      color,
      ...r,
    );
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('surfaceId', new T.Uint8BufferAttribute(this.tags, 1));
    g.setAttribute('sway', new T.Float32BufferAttribute(this.tags.map((tag, index) => (tag === 4 && this.p[index * 3 + 1] > 1.35 ? 1 : 0)), 1));
    g.computeVertexNormals();
    return g;
  }
}
export const vec = (...a) => new T.Vector3(...a);
export function mix(a, b, f) {
  return new T.Color(a).lerp(new T.Color(b), f).getHex();
}
export function tint(a, f) {
  return new T.Color(a).multiplyScalar(f).getHex();
}
export function put(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
export const group = (parent, ...xyz) => put(parent, new T.Group(), ...xyz);
export const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.76, metalness: 0.055, envMapIntensity: 0.82 });
export const bright = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
export class Form extends Sculpt {
  poly(c, ...verts) {
    const [x, y, z] = this.offset;
    col.set(c);
    const tag = this.surface || surfaces.get(c) || 0;
    for (let i = 1; i < verts.length - 1; i++)
      for (let p of [verts[0], verts[i], verts[i + 1]]) {
        this.p.push(x + p[0], y + p[1], z + p[2]);
        this.c.push(col.r, col.g, col.b);
        this.tags.push(tag);
      }
    return this;
  }
  bar(a, b, w, c, n = 6, r = w) {
    const va = vec(...a),
      vb = vec(...b),
      dir = vb.clone().sub(va),
      mid = va.add(vb).multiplyScalar(0.5),
      len = dir.length();
    const angle = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir.normalize()),
      'YXZ',
    );
    return this.tube(...mid.toArray(), r, w, len, n, c, angle.x, angle.y, angle.z);
  }
  loft(c, sections, n = 10, pow = 1) {
    const f = (t) => Math.sign(t) * Math.pow(Math.abs(t), pow);
    const layers = sections.map(([y, w, d, z = 0, x = 0]) =>
      Array.from({ length: n }, (_, i) => [
        x + w * f(Math.sin((i * TAU) / n)),
        y,
        z + d * f(Math.cos((i * TAU) / n)),
      ]),
    );
    for (let i = 1; i < layers.length; i++)
      for (let j = 0; j < n; j++) {
        const a = layers[i - 1],
          b = layers[i],
          k = (j + 1) % n;
        this.poly(c, a[j], a[k], b[k], b[j]);
      }
    this.poly(c, ...layers.at(-1));
    this.poly(c, ...layers[0].reverse());
    return this;
  }
  make(parent, x = 0, y = 0, z = 0, mat = material) {
    return put(parent, new T.Mesh(this.geometry(), mat), x, y, z);
  }
}
export function clear(root) {
  const resources = new Set();
  root.traverse((o) => {
    o.userData.release?.();
    if (o.geometry) resources.add(o.geometry);
    const m = o.material;
    if (m && m !== material && m !== bright && m !== shade) {
      resources.add(m);
      if (m.map) resources.add(m.map);
    }
  });
  resources.forEach((o) => o.dispose());
  root.removeFromParent();
  root.clear();
}
export function texture(w, h, paint) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
let shade;
export function shadow(parent, w, d, x = 0, z = 0, y = 0.026) {
  if (!shade)
    shade = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      map: texture(96, 96, (g) => {
        const f = g.createRadialGradient(48, 48, 3, 48, 48, 47);
        f.addColorStop(0, '#080c1aef');
        f.addColorStop(0.58, '#0809189e');
        f.addColorStop(1, '#0c091800');
        g.fillStyle = f;
        g.fillRect(0, 0, 96, 96);
      }),
    });
  return put(parent, new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), shade), x, y, z);
}
export function ease(a, b, k) {
  return a + (b - a) * k;
}
export function turn(a, b, k) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
}

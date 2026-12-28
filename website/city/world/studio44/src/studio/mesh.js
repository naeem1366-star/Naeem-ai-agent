import * as T from 'three';
export const { PI, sin, cos, pow, abs, sqrt, max, min } = Math,
  TAU = 2 * PI,
  clamp = (x, l = 0, h = 1) => max(l, min(h, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  mix = (a, b, t) => a + (b - a) * t,
  signPow = (x, p) => Math.sign(x) * abs(x) ** p;
export const rgb = (c) => (c?.isColor ? c : new T.Color(c)),
  shade = (c, f) => rgb(c).clone().multiplyScalar(f),
  tint = (a, b, t) => rgb(a).clone().lerp(rgb(b), t);
const V = (a) => new T.Vector3(...a);
// Parametric authoring surface. Units: cm, +Z forward. Rings share seam vertices.
export class Batch {
  constructor(low = false) {
    this.low = low;
    this.xyz = [];
    this.color = [];
    this.uv = [];
    this.tri = [];
    this.joints = [];
    this.weights = [];
    this.tags = [];
    this.tag = '';
    this.part = 0;
    this.transform = null;
  }
  grid(n, m, fn, col, wrap = true, flip = false) {
    let start = this.xyz.length / 3,
      w = n + (wrap ? 0 : 1);
    const color = rgb(col);
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < w; i++) {
        const u = i / n,
          v = j / m;
        let [x, y, z, c] = fn(u, v, i, j);
        if (this.transform) [x, y, z] = this.transform(x, y, z);
        const C = c == null ? color : rgb(c);
        this.xyz.push(x, y, z);
        this.color.push(C.r, C.g, C.b);
        this.tags.push(this.tag);
        this.uv.push((x + 0.49 * z) / 24, (y + 0.31 * z) / 24);
        let [a, b, t] = typeof this.part === 'function' ? this.part(x, y, z) : [this.part, 0, 0];
        this.joints.push(t === 1 ? 0 : a, t === 0 ? 0 : b, 0, 0);
        this.weights.push(1 - t, t, 0, 0);
        if (j < m && i < n) {
          const A = start + j * w + i,
            B = start + j * w + ((i + 1) % w);
          if (flip) this.tri.push(A, A + w, B, B, A + w, B + w);
          else this.tri.push(A, B, A + w, B, B + w, A + w);
        }
      }
    return this;
  }
  loft(rows, col, N = 18, p = 1, detail) {
    const n = this.low ? max(6, Math.ceil(N * 0.5)) : N;
    return this.grid(
      n,
      rows.length - 1,
      (u, v, i, j) => {
        let [y, w, d, x = 0, z = 0, c] = rows[j];
        let a = TAU * u,
          X = x + w * signPow(sin(a), p),
          Z = z + d * signPow(cos(a), p);
        return detail ? detail(X, y, Z, c ?? col, a, j) : [X, y, Z, c];
      },
      col,
    );
  }
  orb(x, y, z, w, h, d, c, angle = 0, N = 12, p = 1) {
    const n = this.low ? max(6, N >> 1) : N,
      ca = cos(angle),
      sa = sin(angle);
    return this.grid(
      n,
      max(4, n >> 1),
      (u, v) => {
        const a = u * TAU,
          b = (v - 0.5) * PI,
          X = w * signPow(sin(a) * cos(b), p),
          Y = h * signPow(sin(b), p);
        return [x + X * ca - Y * sa, y + X * sa + Y * ca, z + d * signPow(cos(a) * cos(b), p)];
      },
      c,
    );
  }
  // Parallel transport frame for tapered curves, closed contours and braided locks.
  tube(path, r, c, N = 7, steps = 0, squash = 1) {
    const n = this.low ? max(4, N >> 1) : N;
    const pts = steps
      ? new T.CatmullRomCurve3(path.map(V)).getPoints(this.low ? max(3, steps >> 1) : steps)
      : path.map(V);
    const m = pts.length - 1;
    let f;
    let rings = pts.map((p, j) => {
      const dir = pts[min(m, j + 1)]
        .clone()
        .sub(pts[max(0, j - 1)])
        .normalize();
      f = f || (abs(dir.z) < 0.87 ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0));
      const a = new T.Vector3().crossVectors(f, dir).normalize();
      f = new T.Vector3().crossVectors(dir, a).normalize();
      return [p, a, f];
    });
    return this.grid(
      n,
      m,
      (u, v, i, j) => {
        const [p, a, b] = rings[j],
          R = typeof r === 'function' ? r(v) : r;
        const pt = p
          .clone()
          .addScaledVector(a, R * cos(u * TAU))
          .addScaledVector(b, R * sin(u * TAU) * squash);
        return [pt.x, pt.y, pt.z];
      },
      c,
    );
  }
  geom(skin = false) {
    const g = new T.BufferGeometry(),
      att = (k, v, w) => g.setAttribute(k, new T.Float32BufferAttribute(v, w));
    att('position', this.xyz, 3);
    att('color', this.color, 3);
    att('uv', this.uv, 2);
    g.setIndex(this.tri);
    g.computeVertexNormals();
    if (skin) {
      att('skinWeight', this.weights, 4);
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.joints, 4));
    }
    return g;
  }
}

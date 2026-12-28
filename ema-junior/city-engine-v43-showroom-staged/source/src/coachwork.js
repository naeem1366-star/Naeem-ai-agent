import { T, PI, TAU } from './core.js';
// One batch for the shell + a shared wheel batch. Materials are labelled per vertex.
export const PAINT = 1,
  WINDOW = 2,
  ALLOY = 3,
  LAMP = 4,
  STOP = 5,
  BLACK = 0x101621,
  RUBBER = 0x161c28,
  CHROME = 0xb9c9d8,
  TRIM = 0x252d3b;
const V = (a) => new T.Vector3(...a);
const templates = new Map();
function raw(k, build) {
  if (!templates.has(k)) {
    const g = build();
    templates.set(k, g);
  }
  return templates.get(k);
}
export class Coach {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
    this.m = [];
  }
  vertex(x, y, z, n, c, t) {
    this.p.push(x, y, z);
    this.n.push(n.x, n.y, n.z);
    this.c.push(c.r, c.g, c.b);
    this.m.push(t);
  }
  // Use parametrized patches rather than a stack of boxes for the panels.
  patch(t, c, nu, nv, fn) {
    const start = this.p.length / 3,
      col = new T.Color(c),
      p = [];
    for (let j = 0; j <= nv; j++) {
      let line = [];
      for (let i = 0; i <= nu; i++) line.push(V(fn(i / nu, j / nv)));
      p.push(line);
    }
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        let n = new T.Vector3()
          .subVectors(p[j][Math.min(i + 1, nu)], p[j][Math.max(i - 1, 0)])
          .cross(new T.Vector3().subVectors(p[Math.min(j + 1, nv)][i], p[Math.max(j - 1, 0)][i]))
          .normalize();
        if (n.lengthSq() < 0.001) n.set(0, 1, 0);
        const a = p[j][i];
        this.vertex(a.x, a.y, a.z, n, col, t);
        if (j < nv && i < nu) {
          const b = start + j * (nu + 1) + i;
          this.i.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1);
        }
      }
    return this;
  }
  quad(t, c, a, b, d, e) {
    return this.patch(t, c, 1, 1, (u, v) =>
      a.map((_, i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (e[i] * (1 - u) + d[i] * u) * v),
    );
  }
  mesh(g, t, c, x, y, z, w, h, d, rot) {
    const a = g.attributes.position,
      n = g.attributes.normal,
      col = new T.Color(c),
      o = this.p.length / 3,
      pt = new T.Vector3(),
      nm = pt.clone();
    for (let i = 0; i < a.count; i++) {
      pt.set(a.getX(i) * w, a.getY(i) * h, a.getZ(i) * d);
      nm.set(n.getX(i) / w, n.getY(i) / h, n.getZ(i) / d).normalize();
      if (rot) {
        pt.applyQuaternion(rot);
        nm.applyQuaternion(rot);
      }
      this.vertex(pt.x + x, pt.y + y, pt.z + z, nm, col, t);
    }
    if (g.index) {
      for (const ix of g.index.array) this.i.push(o + ix);
    } else for (let i = 0; i < a.count; i++) this.i.push(o + i);
    return this;
  }
  box(t, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    return this.mesh(
      raw('b', () => new T.BoxGeometry()),
      t,
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
    );
  }
  oval(t, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    return this.mesh(
      raw('o', () => new T.SphereGeometry(1, 16, 9)),
      t,
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
    );
  }
  rod(t, c, a, b, r, n = 6, r2 = r) {
    let dir = V(b).sub(V(a)),
      len = dir.length();
    if (len < 0.0001) return this;
    const ratio = r2 / r;
    return this.mesh(
      raw('r' + n + '-' + ratio, () => new T.CylinderGeometry(ratio, 1, 1, n)),
      t,
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      len,
      r,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
    );
  }
  path(t, c, pts, r, n = 6) {
    for (let i = 1; i < pts.length; i++) this.rod(t, c, pts[i - 1], pts[i], r, n);
    return this;
  }
  bake() {
    const g = new T.BufferGeometry();
    for (const [name, val, k] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['finish', this.m, 1],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(val, k));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
// Analytic clear coat: two long studio softboxes and a skyline/horizon reflected in paint and glass.
export function enamel(hue, studio) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      lacquer: { value: new T.Color(hue) },
      brake: { value: 0 },
      day: { value: 1 },
      stage: { value: studio ? 1 : 0 },
    },
    vertexShader: `attribute float finish;attribute vec3 color;varying vec3 vN,vP,vC;varying float tag;
 void main(){vec4 pos=modelMatrix*vec4(position,1.);vP=pos.xyz;vN=mat3(modelMatrix)*normal;vC=color;tag=finish;gl_Position=projectionMatrix*viewMatrix*pos;}`,
    fragmentShader: `uniform vec3 lacquer;uniform float day,brake,stage; varying vec3 vN,vP,vC;varying float tag;
 float band(float x,float a,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x-a));}
 void main(){vec3 V=normalize(cameraPosition-vP);vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;
 vec3 R=reflect(-V,n);float fres=pow(1.-max(0.,dot(n,V)),3.);float up=n.y*.5+.5;
 float key=max(0.,dot(n,normalize(vec3(3.,6.,4.))));float rim=max(0.,dot(n,normalize(vec3(-3.,3.,-2.))));
 float g=R.y+.09*R.z;vec3 env=mix(vec3(.06,.09,.15),vec3(.68,.84,1.),smoothstep(-.12,.09,g));
 env*=1.-.55*smoothstep(.05,.64,g);env+=vec3(.24,.25,.3)*band(g,-.32,.065,.025);
 float strip=band(g,.42,.045,.033)*smoothstep(.2,.55,abs(R.x)) + .8*band(R.x+.18*R.z,-.52,.065,.04)*smoothstep(.32,.64,g)+.7*band(R.z-.41*R.x,.4,.05,.04)*smoothstep(.64,.9,R.y);
 float hotspot=pow(max(0.,dot(R,normalize(vec3(3.,5.,4.)))),95.);
 float clearcoat=pow(max(0.,dot(R,normalize(vec3(-2.5,7.,4.5)))),168.);
 vec3 spec=(env+vec3(strip*1.3+hotspot*2.));vec3 base=vC;float lit=.25+.52*key+.27*rim+.28*up;
 vec3 outcol=base*lit+vec3(.007*up+.012*key+.008*fres);
 if(tag>.5&&tag<1.5){base*=lacquer;outcol=base*(.36+key*.67+rim*.47+R.y*.24)+base*env*.4+spec*(.045+.21*fres)+vec3(.23*strip+.48*hotspot+clearcoat*(.16+.42*fres));}
 if(tag>1.5&&tag<2.5){outcol=vec3(.008,.021,.044)+vec3(.36,.58,.77)*env*(.14+.23*fres)+vec3(.12*strip+.25*hotspot);}
 if(tag>2.5&&tag<3.5)outcol=base*(.23+spec*1.05+key*.27)+vec3(.2*strip);
 outcol*=.46+.54*smoothstep(.0,.75,vP.y);outcol*=mix(vec3(.28,.35,.53),vec3(1.),day);
 if(tag>3.5&&tag<4.5)outcol=base*1.8;
 if(tag>4.5)outcol=mix(base,vec3(1.,.13,.04),brake);
 if(stage<.5)outcol=mix(outcol,vec3(.54,.72,.92),smoothstep(50.,125.,length(cameraPosition-vP))*.68);
 gl_FragColor=vec4(outcol,1.);
 #include <colorspace_fragment>
 }`,
  });
}

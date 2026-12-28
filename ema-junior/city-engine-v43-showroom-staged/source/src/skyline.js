import { climate } from './atmosphere.js';
import { cinematicEnvironment } from './environment.js';
import { T, Form, put, PI, TAU, group, random, tint, bright, vec } from './core.js';
// Layered, camera-centred day/night sky with low-poly scenery, star points and striped balloons.
export function skyline(scene) {
  const lights = new T.HemisphereLight(0xfffffb, 0xffdfeb, 1.975),
    sun = new T.DirectionalLight(0xfff3dc, 2.04),
    edge = new T.DirectionalLight(0xcfe9ff, 0.52);
  edge.position.set(3, 4, -4);
  scene.add(lights, sun, sun.target, edge);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 0.2, far: 170 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00036;
  sun.shadow.normalBias = 0.027;
  sun.shadow.radius = 2;
  const background = group(scene);
  const cinematic = cinematicEnvironment(scene, background);
  scene.fog = new T.Fog(0xb8e8ff, 46, 198);
  const sky = new T.Mesh(
    new T.SphereGeometry(540, 48, 28),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: {
        sunDir: { value: vec() },
        zen: { value: new T.Color(0x328af6) },
        line: { value: new T.Color(0xc0f1ff) },
      },
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform vec3 zen, line,sunDir;varying vec3 v;void main(){vec3 rd=normalize(v);float y=rd.y;float horizon=exp(-abs(y)*8.5);float mie=pow(max(0.,dot(rd,normalize(sunDir))),7.);float shafts=pow(max(0.,dot(rd,normalize(sunDir))),28.)*smoothstep(-.04,.34,y);float rayleigh=.55+.45*pow(max(0.,1.-abs(y)),2.);vec3 c=mix(line,zen,smoothstep(-.17,.49,y));vec3 scatter=mix(vec3(.20,.42,.78),vec3(1.,.47,.24),clamp(1.-sunDir.y,0.,1.)*.82);c=mix(c,scatter,horizon*.48);c+=scatter*(mie*.72+horizon*.14)*rayleigh;c+=scatter*shafts*.075;float disc=pow(max(0.,dot(rd,normalize(sunDir))),420.);c+=vec3(1.,.78,.52)*disc*1.8;gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -10;
  background.add(sky);
  const random0 = random(9117),
    hills = new Form(),
    cloud = new Form(),
    dots = new Form(),
    range = new Form();
  for (let i = 0; i < 61; i++) {
    let a = (i / 61) * TAU,
      r = 233 + random0() * 22,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = 12 + random0() * 39;
    hills.tube(x, -9, z, 2, 43 + random0() * 40, h * 2, 7, [0x80bce1, 0x88c5e3, 0x9dd9ed][i % 3], 0, a);
  }
  for (let i = 0; i < 32; i++) {
    const a = i * 2.399,
      r = 110 + 30 * random0(),
      y = 14 + random0() * 36,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    for (let j = -2; j <= 2; j++)
      cloud.ball(
        x + Math.sin(a) * j * 4,
        y + 0.37 * (3 - Math.abs(j)),
        z + Math.cos(a) * j * 4,
        6,
        2 + (2.6 - Math.abs(j)) * 1.34,
        4.2,
        0xffffff,
      );
  }
  for (let i = 0; i < 500; i++) {
    const a = i * 2.399,
      r = 164;
    dots.stone(Math.sin(a) * r, random0() * 107, Math.cos(a) * r, 0.23, 0.23, 0.23, 0xfffbdd);
  }
  const clouds = cloud.make(background),
    mountains = hills.make(background),
    stars = dots.make(background, 0, 0, 0, bright);
  clouds.visible = false;
  mountains.visible = false;
  for (const m of [clouds, mountains])
    m.material = new T.MeshBasicMaterial({ fog: false, vertexColors: true, side: T.DoubleSide });
  stars.visible = false;
  for (let j = 0; j < 108; j++) {
    const a = (j / 108) * TAU,
      r = 119 + random0() * 32,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = 5 + Math.pow(random0(), 1.7) * 31,
      w = 5 + random0() * 10;
    range.box(x, h * 0.5 - 5, z, w, h + 5, 9, [0x99afda, 0x71aed6, 0xb7bfd9, 0x8b9ed4, 0x7ec8d2][j % 5]);
    if (h > 19)
      range
        .box(x, h - 0.618, z, w * 0.75, 2.08, 7.43, 0x86a4bc)
        .tube(x, h + 1.795, z, 0.058, 0.176, 4, 6, 0x598198);
    for (let k = 2; k < h - 2; k += 2.445) range.box(x, k - 2.871, z, w + 0.159, 0.717, 9.12, 0x658bbc);
  }
  range.make(background);
  const balloons = [];
  for (let j = 0; j < 5; j++) {
    let b = new Form(),
      k = group(background);
    const n = 16,
      shades = [0xff5c59, 0x935aed, 0xff8938, 0xfc5a93, 0x56a2ff];
    const layers = [
      [1.46, 0.85],
      [3.45, 2.29],
      [5.526, 3.422],
      [7.664, 3.792],
      [9.364, 3.018],
      [10.446, 1.615],
      [10.689, 0.02],
    ];
    for (let i = 0; i < n; i++) {
      const at = (a, [y, r]) => [Math.sin((a * TAU) / n) * r, y, Math.cos((a * TAU) / n) * r];
      for (let t = 1; t < layers.length; t++)
        b.poly(
          i % 2 ? 0xfff0c1 : shades[j],
          at(i, layers[t - 1]),
          at(i, layers[t]),
          at(i + 1, layers[t]),
          at(i + 1, layers[t - 1]),
        );
    }
    b.box(0, 0.413, 0, 1.69, 0.817, 1.624, 0xb86543);
    for (let s of [-1, 1]) b.bar([0.73 * s, 0.59, 0], [s, 2.13, 0], 0.076, 0x683e2f);
    b.make(k);
    balloons.push(k);
  }
  stars.material = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  const weather = climate(scene, background, sky, sun, edge, lights, stars, clouds, mountains);
  return {
    move(x, z, t, S, time) {
      background.position.set(x, 0, z);
      sun.target.position.set(x, 0, z);
      weather.update(t, S.prefs, S, time);
      cinematic.update(t, S.cam, sky.material.uniforms.sunDir.value, sky.material.uniforms.zen.value, sky.material.uniforms.line.value, S.prefs.render === 'light' ? 0.6 : S.prefs.render === 'high' ? 1 : 0.9);
      balloons.forEach((k, i) => {
        const a = i * 1.256 - 1.81,
          r = 78 + i * 4;
        k.position.set(r * Math.cos(a), 10 + Math.sin(t * 0.45 + i) * 1.5 + i * 2, r * Math.sin(a));
        k.rotation.y = t * 0.062 + i;
      });
    },
  };
}

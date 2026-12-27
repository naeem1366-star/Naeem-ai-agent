import { climate as coastUniforms } from './climate.js';
import { T, clamp, random, vec, material, TAU, Form, group } from './core.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
// Reusable shader uniforms. One draw call per merged prop, even with lit windows.
const uniforms = {
  uHour: { value: 0 },
  uWind: { value: 0 },
  uDark: { value: 0 },
  uSky: { value: new T.Color() },
  uSun: { value: vec() },
  uRain: { value: 0 },
  uFeet: { value: vec() },
};
function decorate() {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const both = `uniform float uHour, uWind, uDark, uRain;uniform vec3 uSky, uSun, uFeet; varying vec3 vWorld;varying float vMaterial;\n`;
    shader.vertexShader =
      'attribute float surfaceId;\n' +
      both +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vWorld=(modelMatrix*vec4(transformed,1.)).xyz;vMaterial=surfaceId;
 if(vMaterial==4.&&position.y>.12){
 float sway=sin(uHour*1.9+vWorld.z*.72+vWorld.x*.39)+.33*sin(4.*uHour+vWorld.x);
 transformed.x+=uWind*sway*min(1.,position.y*.13);}
 if(abs(vMaterial-3.)<.01) transformed.y+=.026*sin(vWorld.x*3.+uHour*1.8)*cos(vWorld.z*2.1+uHour);`,
      );
    shader.fragmentShader =
      both +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 vec3 eye=normalize(vWorld-cameraPosition);
 vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));
 if(abs(vMaterial-1.)<.01||abs(vMaterial-5.)<.01){
 vec3 ray=reflect(eye,wn);float stripe=smoothstep(.01,.1,ray.y+.22)*(.65+.35*cos(ray.x*14.+ray.z*2.));
 vec3 reflection=mix(vec3(.06,.12,.19),uSky,stripe);
 outgoingLight=mix(outgoingLight,reflection,abs(vMaterial-1.)<.01?.4:.27)+vec3(1.,.83,.56)*pow(max(0.,dot(ray,uSun)),39.)*.95;
 if(abs(vMaterial-1.)<.01)outgoingLight+=vec3(1.,.50,.18)*uDark*(.35+.65*step(.1,sin(floor(vWorld.x/2.)*3.+floor(vWorld.y/3.)*5.+floor(vWorld.z/2.))));}
 if(abs(vMaterial-2.)<.01)outgoingLight+=uDark*vec3(1.4,.76,.29);
 if(abs(vMaterial-3.)<.01){
 float d=length(vWorld.xz-uFeet.xz);float ripple=sin(10.*d-uHour*6.)*exp(-d*.57)*uFeet.y;
 float wave=(sin(vWorld.x*1.7+uHour*2.1+sin(vWorld.z*1.52))+cos(vWorld.z*2.2+uHour)+2.*ripple)*(1.-smoothstep(19.,89.,length(vWorld-cameraPosition)));
 vec3 ray=reflect(eye,normalize(wn+vec3(wave*.14,0.,sin(vWorld.x+uHour)*.17)));
 outgoingLight=mix(outgoingLight,uSky,.31+.16*sin(wave))+vec3(.74,.92,1.)*(.24*smoothstep(1.78,2.2,wave)+0.38*pow(max(0.,dot(ray,uSun)),25.));}
 if(uRain>0.&&vWorld.y<0.01&&wn.y>.8){float wet=pow(1.-abs(eye.y),3.);outgoingLight=mix(outgoingLight*.83,uSky,wet*.36*uRain);}
 #include <opaque_fragment>`,
      );
  };
  material.needsUpdate = true;
}
export function climate(scene, background, sky, sun, edge, lights, stars, clouds, mountains) {
  decorate();
  const disc = new T.Mesh(
    new T.SphereGeometry(8.5, 20, 12),
    new T.MeshBasicMaterial({ color: 0xffefa1, fog: false }),
  );
  background.add(disc);
  const fog = scene.fog;
  const rnd = random(317),
    seeds = Array.from({ length: 880 }, () => [
      rnd() * 50 - 25,
      rnd() * 26,
      rnd() * 50 - 25,
      0.7 + rnd() * 0.5,
    ]);
  const drops = new T.BufferGeometry(),
    flakes = new T.BufferGeometry();
  const streak = new T.BufferAttribute(new Float32Array(seeds.length * 6), 3),
    snow = new T.BufferAttribute(new Float32Array(seeds.length * 3), 3);
  drops.setAttribute('position', streak);
  flakes.setAttribute('position', snow);
  const rain = new T.LineSegments(
    drops,
    new T.LineBasicMaterial({ transparent: true, opacity: 0.49, depthWrite: false, color: 0xc2e8ff }),
  );
  const flurry = new T.Points(
    flakes,
    new T.PointsMaterial({
      size: 0.127,
      color: 0xfcfdff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  scene.add(rain, flurry);
  rain.frustumCulled = flurry.frustumCulled = false;
  const glow = new T.Color(),
    zen = sky.material.uniforms.zen.value,
    horizon = sky.material.uniforms.line.value;

  function update(t, p, S, time) {
    const kind =
      p.weather === 'auto'
        ? ['clear', 'clear', 'rain', 'clear', 'fog', 'snow', 'clear', 'storm'][Math.floor(time / 110000) % 8]
        : p.weather;
    const hour = { sunrise: 6.45, day: 12, sunset: 17.65, night: 23 }[p.clock] ?? (time / 30000 + 8) % 24;
    const angle = ((hour - 6) / 24) * TAU,
      alt = Math.sin(angle),
      dawn = clamp(1 - Math.abs(alt) * 3.05, 0, 1),
      dark = clamp((0.15 - alt) * 3, 0, 1);
    const storm = kind === 'storm',
      wet = storm || kind === 'rain',
      mist = kind === 'fog',
      white = kind === 'snow',
      over = wet || white || mist;
    const light = storm ? 0.46 : over ? 0.7 : 1;
    const flash =
      storm && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? Math.pow(Math.max(0, Math.cos(t * 0.78)), 48) * 0.4
        : 0;
    const day = new T.Color(0x48b7ff);
    zen
      .copy(day)
      .lerp(glow.set(0x162050), dark)
      .lerp(glow.set(0x6d57bc), dawn * 0.73);
    horizon.set(0xc7ebff).lerp(glow.set(0x514b9b), dark).lerp(glow.set(0xff9060), dawn);
    if (over) {
      zen.lerp(glow.set(storm ? 0x3e5275 : 0x94acc7), 0.75);
      horizon.lerp(glow.set(white ? 0xe8faff : 0x93a8c0), 0.62);
    }
    zen.multiplyScalar(1 + flash);
    horizon.multiplyScalar(1 + flash);
    fog.color.copy(horizon);
    fog.near = mist ? 6 : over ? 24 : 46;
    fog.far = mist ? 68 : storm ? 101 : over ? 142 : 215;
    lights.color.set(0xfffaff).lerp(glow.set(0x7994ff), dark);
    lights.groundColor.set(0xffdfda).lerp(glow.set(0x8575c0), dark);
    lights.intensity = 1.84 - dark * 0.72 + flash;
    sun.intensity = light * (2.03 - 1.51 * dark - 0.44 * dawn);
    sun.color
      .set(0xfff1d4)
      .lerp(glow.set(0xa1bafa), dark)
      .lerp(glow.set(0xff974a), dawn * 0.9);
    edge.intensity = 0.46 + 0.27 * dark;
    edge.color.set(0xd8eaff).lerp(glow.set(0xa494ff), dark);
    const dir = uniforms.uSun.value
      .set(-0.4 - Math.cos(angle), Math.abs(alt) * 0.97 + 0.22, 0.37 - 0.96 * Math.abs(Math.cos(angle)))
      .normalize();
    sun.position.copy(sun.target.position).addScaledVector(dir, 72);
    disc.position.copy(dir).multiplyScalar(190);
    sky.material.uniforms.sunDir.value.copy(over ? vec(0, -1, 0) : dir);
    disc.visible = !over;
    disc.scale.setScalar(dark > 0.7 ? 0.7 : 1.15);
    disc.material.color.set(dark > 0.7 ? 0xfff9cf : 0xffed93);
    stars.visible = dark > 0.45;
    stars.material.color.setScalar(dark);
    clouds.rotation.y = t * (storm ? 0.027 : 0.006);
    clouds.material.color
      .set(over ? 0xb3c0d4 : 0xffffff)
      .lerp(glow.set(0x494c91), dark * 0.91)
      .lerp(glow.set(0xffc798), dawn * 0.76);
    mountains.material.color.copy(horizon);
    uniforms.uSky.value.copy(horizon);
    uniforms.uRain.value = wet ? 1 : 0;
    uniforms.uWind.value = storm ? 0.39 : 0.103;
    uniforms.uHour.value = t;
    uniforms.uDark.value = dark;
    uniforms.uFeet.value.set(S.pos.x, Math.min(1, Math.abs(S.pos.speed) / 3), S.pos.z);
    rain.visible = wet;
    flurry.visible = white;
    if (wet || white) {
      const count = p.render === 'light' ? 220 : storm ? 880 : 540;
      const x = S.cam.position.x,
        z = S.cam.position.z;
      const mesh = white ? flurry : rain;
      mesh.position.set(x, 0, z);
      mesh.geometry.setDrawRange(0, count * (white ? 1 : 2));
      for (let i = 0; i < count; i++) {
        const [u, h, v, s] = seeds[i];
        const y = 26 - ((h + t * s * (white ? 2 : storm ? 24 : 17)) % 26);
        const a = u + (white ? Math.sin(t + u) * 1.29 : y * (storm ? 0.49 : 0.13));
        if (white) snow.setXYZ(i, a, y, v);
        else {
          streak.setXYZ(i * 2, a, y, v);
          streak.setXYZ(i * 2 + 1, a + (storm ? 0.28 : 0.07), y + 0.55, v);
        }
      }
      (white ? snow : streak).needsUpdate = true;
    }
    coastUniforms.uTime.value = t;
    coastUniforms.uDay.value = 1 - dark;
    coastUniforms.uSun.value.copy(dir);
    coastUniforms.uTop.value.copy(zen);
    coastUniforms.uHorizon.value.copy(horizon);
    coastUniforms.uFoot.value.copy(uniforms.uFeet.value);
    coastUniforms.uWet.value = wet ? 1 : 0;
    S.hour = hour;
    S.weather = kind;
    S.sunlight = dark;
  }
  return { update };
}
// Single planar reflection at the harbor. Cheaper approximation elsewhere.
export function inlet(parent) {
  const plane = new Reflector(new T.PlaneGeometry(28, 19, 32, 24), {
    color: 0x49cbef,
    textureWidth: 384,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.003,
  });
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(0, 0.21, -4);
  parent.add(plane);
  const mat = plane.material;
  mat.uniforms.waterTime = uniforms.uHour;
  mat.uniforms.feet = uniforms.uFeet;
  mat.vertexShader =
    'uniform float waterTime; varying vec2 shores;\n' +
    mat.vertexShader
      .replace('vUv = textureMatrix', 'shores=position.xy; vUv = textureMatrix')
      .replace(
        'gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );',
        'gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,.052*sin(position.x*2.+waterTime)*cos(position.y+waterTime),1.);',
      );
  mat.fragmentShader =
    'uniform float waterTime; uniform vec3 feet; varying vec2 shores;\n' +
    mat.fragmentShader
      .replace(
        'vec4 base = texture2DProj( tDiffuse, vUv );',
        `vec4 q=vUv; float d=length(shores-vec2(feet.x-138.,-feet.z-464.));float coast=max(abs(shores.x)/14.,abs(shores.y)/9.5);float k=sin(shores.x*3.+waterTime*1.3)+cos(shores.y*5.+waterTime*1.66)+sin(10.*d-waterTime*6.)*exp(-d*.55)*feet.y*2.+smoothstep(.87,1.,coast)*1.12;q.xy+=vec2(.003,.007)*q.w*k;vec4 base=texture2DProj(tDiffuse,q);`,
      )
      .replace('blendOverlay( base.rgb, color )', 'mix(base.rgb,color,.49)+vec3(.22)*smoothstep(1.66,2.,k)');
  plane.userData.water = true;
  const draw = plane.onBeforeRender;
  plane.onBeforeRender = function (r, s, c) {
    if (r.capabilities.isWebGL2 && s.userData.reflect && r.extensions.has('EXT_color_buffer_float'))
      draw.call(plane, r, s, c);
  };
  plane.userData.release = () => plane.dispose();
  return plane;
}

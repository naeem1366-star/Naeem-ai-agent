import { effects } from './fx.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { controls, prefs, apply, canvasPoint } from './input.js';
import { T, Form, group, clear, clamp, PI, bright, vec, put, turn } from './core.js';
import { skyline } from './skyline.js';
import { terrain } from './terrain.js';
import { crowd } from './crowd.js';
import { play } from './play.js';
import { configureRenderer, pixelRatioFor, adaptiveScaleFor } from './graphics.js';
import { center, grid, landmarks, EDGE, STEP, size, distance } from '../shared/city.js';
const $ = (s) => document.getElementById(s);
export function startWorld(link, ui, audio) {
  const el = $('world'),
    world = new T.Scene(),
    cam = new T.PerspectiveCamera(44, 1, 0.12, 670),
    renderer = new T.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
  configureRenderer(renderer);
  renderer.shadowMap.autoUpdate = false;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(world, cam));
  const motionBlur = new AfterimagePass();
  composer.addPass(motionBlur);
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, saturation: { value: 1.055 }, warmth: { value: 0.012 }, contrast: { value: 1.04 }, resolution: { value: new T.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float saturation,warmth,contrast;uniform vec2 resolution;varying vec2 vUv;
      void main(){vec4 src=texture2D(tDiffuse,vUv);vec3 c=(src.rgb-.5)*contrast+.5;
      vec2 px=1.35/max(resolution,vec2(1.));vec3 glow=vec3(0.);
      vec3 a=texture2D(tDiffuse,vUv+vec2(px.x,0.)).rgb;vec3 b=texture2D(tDiffuse,vUv-vec2(px.x,0.)).rgb;
      vec3 d=texture2D(tDiffuse,vUv+vec2(0.,px.y)).rgb;vec3 e=texture2D(tDiffuse,vUv-vec2(0.,px.y)).rgb;
      glow=(max(a-vec3(.78),0.)+max(b-vec3(.78),0.)+max(d-vec3(.78),0.)+max(e-vec3(.78),0.))*.25;
      c+=glow*.12;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,saturation);
      c.r+=warmth;c.b-=warmth*.55;float v=1.-smoothstep(.28,1.42,length((vUv-.5)*vec2(1.02,1.)));
      c*=mix(.96,1.,v);gl_FragColor=vec4(c,src.a);}`,
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  const sky = skyline(world),
    land = terrain(world, () => link.city),
    people = crowd(world, link),
    keys = new Set(),
    pos = { x: 0, z: 0, y: 0, a: 0, car: false, speed: 0 };
  const S = {
    world,
    prefs: prefs(),
    cam,
    land,
    build: true,
    place: link.me.id,
    pos,
    w: 0,
    h: 0,
    yaw: 0.42,
    pitch: 0.47,
    zoom: 1,
    limit: 90,
    point: { x: 6, z: 0 },
    selected: null,
    draft: null,
    avatar: null,
    flight: false,
  };
  const fx = effects(S),
    game = play(S, link, ui, audio),
    marker = group(world),
    arrow = group(world),
    ray = new T.Raycaster(),
    plane = new T.Plane(vec(0, 1, 0), 0);
  let arrowMat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const cursor = new Form(),
    ghost = new Form();
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      cursor
        .box(i * 0.754, 0.07, j, 0.528, 0.076, 0.041, 0xfaffff)
        .box(i, 0.07, j * 0.75, 0.033, 0.077, 0.514, 0xf4fff7);
      ghost
        .box(i * 0.742, 0.046, j, 0.561, 0.062, 0.097, 0x42ce9a)
        .box(i, 0.046, j * 0.751, 0.089, 0.062, 0.578, 0x4dc990);
    }
  cursor.make(marker, 0, 0, 0, bright);
  ghost.make(marker, 0, 0, 0, bright);
  const mark = put(
    marker,
    new T.Mesh(
      new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
      new T.MeshBasicMaterial({
        color: 0x25ffc5,
        transparent: true,
        opacity: 0.287,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
    0,
    0.037,
    0,
  );
  const pick = $('pointer');
  function point() {
    const me = link.me,
      p = center(me.id);
    const design = S.draft?.bp || me.bp;
    const selected = design.items.find((o) => o.id === (S.draft?.changed[0] || S.selected));
    marker.visible = S.build && link.perm.build;
    if (!marker.visible || selected || S.draft) pick.hidden = true;
    const o = selected || S.point;
    const [w, d] = selected ? size(selected) : [2.62, 2.62];
    marker.position.set(p.x + o.x, 0, p.z + o.z);
    marker.scale.set(w + 0.17, 1, d + 0.17);
    mark.material.color.set(S.draft ? 0xffce29 : 0x01ffc7);
  }
  let needsShadow = true,
    lastShadow = 0,
    cx = 0,
    cz = 0;
  function sync(force = true) {
    const slots = link.atlas.lots;
    // The v3 grid fits within this bound; recompute only on an atlas change.
    if (S.slots !== slots) {
      S.slots = slots;
      S.limit =
        Math.max(10, ...slots.flatMap((q) => [Math.abs(grid[q.id].x), Math.abs(grid[q.id].z)])) * STEP + 24;
      S.plotIds = new Map(slots.map(({ id }) => [grid[id].x + ':' + grid[id].z, id]));
    }
    const p = S.build ? center(link.me.id) : pos;
    const need = land.update(p.x, p.z, slots, link.designs, link.me.id, S.draft, force);
    if (need !== false) {
      needsShadow = true;
      if (need.length) link.load(need);
    }
    let current = S.build ? link.me.id : 0;
    if (!S.build) {
      const x = Math.round(pos.x / STEP),
        z = Math.round(pos.z / STEP);
      current = S.plotIds.get(x + ':' + z) || 0;
      if (!current) {
        let i = landmarks.findIndex((l) => l.x === x && l.z === z);
        if (i >= 0) current = -i - 1;
      }
    }
    if (S.place !== current || force) {
      S.place = current;
      ui.location(current);
    }
    if (force) point();
  }
  function visit(id, build = false) {
    S.build = build;
    S.flight = false;
    audio.rpm(null);
    game.reset();
    input.reset();
    const p = center(id);
    Object.assign(pos, {
      x: p.x + (build ? -0.82 : 0),
      z: p.z + (build ? 5.18 : 16.75),
      a: build ? 0.362 : PI,
      y: 0,
    });
    S.yaw = build ? 0.398 : 0;
    S.pitch = build ? 0.47 : id <= -14 ? 0.121 : 0.207;
    S.zoom = 1;
    S.place = id;
    if (!build) {
      S.draft = null;
      S.selected = null;
      ui.offer(0);
    }
    sync(true);
    ui.mode(build);
    requestAnimationFrame(resize);
  }
  function see(dt, t) {
    const a = S.yaw,
      aspect = S.w / S.h;
    cam.aspect = aspect;
    const mine = center(link.me.id);
    if (S.rideStart) {
      const phase = Math.max(0, (1000 * t - S.rideStart) / 1000) * 0.39;
      cam.fov = 63;
      cam.position.set(-1 + Math.sin(phase) * 8.85, 12.4 - Math.cos(phase) * 9.1, -2.7);
      cam.lookAt(
        cam.position.x + Math.sin(a) * 16,
        cam.position.y - 3.4 + Math.sin(S.pitch - 0.2) * 11,
        cam.position.z + Math.cos(a) * 16,
      );
      if (phase >= Math.PI * 2) {
        S.rideStart = 0;
        ui.toast('یک دور کامل!');
      }
    } else if (S.flight && !S.build) {
      cam.fov = 72;
      const altitude = 78 + Math.sin(t * 0.34) * 7;
      cam.position.set(pos.x - Math.sin(a) * 8, altitude, pos.z - Math.cos(a) * 8);
      cam.lookAt(pos.x + Math.sin(a) * 34, altitude - 12 + Math.sin(S.pitch) * 5, pos.z + Math.cos(a) * 34);
    } else if (S.build) {
      const phone = aspect < 0.89,
        ratio = clamp(0.96 / aspect, 1, 2.55),
        r = S.zoom * (phone ? 40 : 38.94) * ratio * 0.999;
      const fov = phone ? 39.5 : 43;
      cam.fov = fov;
      const h = phone ? -0.031 * r : 1.137;
      const X = mine.x - 0.79,
        Z = mine.z + 1.22;
      const px = X + r * Math.cos(S.pitch) * Math.sin(a),
        pz = Z + r * Math.cos(S.pitch) * Math.cos(a);
      cam.position.set(px, h + r * Math.sin(S.pitch), pz);
      cam.lookAt(X, h, Z);
    } else {
      cam.fov = pos.car ? 62 : 57;
      const extra = clamp(1 - aspect, 0, 1),
        len = (pos.car ? 7.6 : 7.65) * S.zoom * (1 + extra * 0.62);
      let r = len;
      for (let d = 0.53; d < len; d += 0.348) {
        const x = pos.x + Math.sin(a) * d,
          z = pos.z + Math.cos(a) * d;
        if (land.solid.some(([X, Z, w, h]) => Math.abs(x - X) < w + 0.36 && Math.abs(z - Z) < h + 0.36)) {
          r = Math.max(0.655, d - 0.257);
          break;
        }
      }
      const h = pos.y * 0.82 + 1.29;
      cam.position.set(pos.x + Math.sin(a) * r, h + Math.sin(S.pitch) * r + 0.461, pos.z + Math.cos(a) * r);
      cam.lookAt(pos.x - Math.sin(a) * 1.153, h + 0.195, pos.z - Math.cos(a) * 1.153);
    }
    land.hideObstructions(cam.position, S.build && distance(cam.position, mine) > 29, link.me.id);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    sky.move(S.build ? mine.x : pos.x, S.build ? mine.z : pos.z, t, S, link.now());
    if (marker.visible && !S.selected && !S.draft) {
      const clip = marker.position
        .clone()
        .add(vec(0, 1.56, 0))
        .project(cam);
      pick.hidden = Math.abs(clip.x) > 0.9 || Math.abs(clip.y) > 0.9;
      pick.style.left = (clip.x + 1) * 0.5 * S.w + 'px';
      pick.style.top = (1 - clip.y) * 0.5 * S.h + 'px';
    } else pick.hidden = true;
  }
  function choose(x, y) {
    if (!S.build || S.draft || !link.perm.build) return;
    ray.setFromCamera(canvasPoint({ clientX: x, clientY: y }, el.getBoundingClientRect()), cam);
    let me = land.get(link.me.id),
      hit = ray.intersectObjects(me.builds.children, true)[0];
    if (hit && !ui.moving()) {
      let g = hit.object;
      while (g && !g.userData.key) g = g.parent;
      if (g) {
        S.selected = g.userData.key;
        ui.select(S.selected);
        point();
        return;
      }
    }
    const at = ray.ray.intersectPlane(plane, vec());
    if (!at) return;
    at.sub(me.root.position);
    if (Math.abs(at.x) > EDGE || Math.abs(at.z) > EDGE) {
      ui.toast('فقط داخل حصار زمین خودت را انتخاب کن.');
      return;
    }
    S.point = { x: Math.round(at.x * 2) / 2, z: Math.round(at.z * 2) / 2 };
    if (!ui.moving()) S.selected = null;
    ui.select(null);
    point();
  }
  const input = controls(S, keys, game, ui, choose);
  function zoom(change) {
    S.zoom = change ? clamp(S.zoom + change, 0.57, 1.55) : 1;
    if (!change) {
      S.pitch = S.build ? 0.47 : 0.247;
      S.yaw = S.build ? 0.398 : 0;
    }
  }
  el.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.sign(e.deltaY) * 0.094);
  };
  el.oncontextmenu = (e) => e.preventDefault();
  let lastDraw = 0,
    slow = 0,
    quality = 1,
    adaptiveScale = 1,
    frameBudget = 0,
    frameSamples = 0,
    previousView = '',
    lowPower = false,
    dirty = true;
  // When a frame takes a long time, keep the editor responsive between visual updates.
  const poke = () => {
    dirty = true;
  };
  for (const e of ['pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel'])
    window.addEventListener(e, poke, true);

  function resize() {
    if (!el.clientWidth || !el.clientHeight) return;
    if (
      S.w === el.clientWidth &&
      S.h === el.clientHeight &&
      renderer.domElement.dataset.quality === quality + ':' + adaptiveScale.toFixed(3)
    )
      return;
    el.dataset.quality = quality + ':' + adaptiveScale.toFixed(3);
    S.w = el.clientWidth;
    S.h = el.clientHeight;
    const ratio = pixelRatioFor(devicePixelRatio || 1, S.w, S.h, S.prefs.render, adaptiveScale) * quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(S.w, S.h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(S.w, S.h);
    grade.uniforms.resolution.value.set(S.w * ratio, S.h * ratio);
    needsShadow = true;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!S.w || !S.h || document.hidden || $('popup').open || !$('splash').hidden) {
      lastDraw = 0;
      return;
    }
    const sceneKey = [
      S.build,
      S.yaw,
      S.pitch,
      S.zoom,
      S.point.x,
      S.point.z,
      S.selected,
      S.draft?.ticket,
      link.me.version,
      link.players.length,
    ].join('/');
    const active =
      S.rideStart ||
      S.flight ||
      S.onRoute ||
      input.active() ||
      keys.size ||
      needsShadow ||
      dirty ||
      sceneKey !== previousView;
    if (!active && now - lastDraw < (S.build ? (lowPower ? 210 : 40) : lowPower && !pos.speed ? 60 : 16))
      return;
    if (lastDraw > 0 && now - lastDraw > 400 && !lowPower && now - lastDraw < 21000 && !active)
      lowPower = true;
    dirty = false;
    previousView = sceneKey;
    const elapsed = lastDraw ? (now - lastDraw) / 1000 : 0.016,
      dt = clamp(elapsed, 0.001, 0.142);
    lastDraw = now;
    if (elapsed < 0.05 && (active || !S.build)) {
      frameBudget += elapsed * 1000;
      frameSamples++;
    }
    if (frameSamples >= 24) {
      const nextScale = adaptiveScaleFor(frameBudget / frameSamples, adaptiveScale, S.prefs.render);
      frameBudget = 0;
      frameSamples = 0;
      if (Math.abs(nextScale - adaptiveScale) > 0.02) {
        adaptiveScale = nextScale;
        resize();
      }
    }
    if (!S.build && elapsed > 0.074) slow++;
    else slow = Math.max(slow - 1, 0);
    if (slow > 7) lowPower = true;
    const q =
      S.prefs.render === 'light'
        ? 0.6
        : S.prefs.render === 'high'
          ? 1
          : S.build
            ? 0.97
            : lowPower
              ? 0.86
              : 0.95;
    if (quality !== q) {
      quality = q;
      resize();
    }
    if (
      renderer.shadowMap.enabled !== (S.prefs.render !== 'light')
    ) {
      renderer.shadowMap.enabled = S.prefs.render !== 'light';
      needsShadow = true;
    }
    const t = now / 1000;
    if (keys.has('ccw') || keys.has('cw')) S.yaw += dt * (keys.has('ccw') ? 1 : -1) * 1.95;
    game.update(dt, keys);
    sync(false);
    land.step(t);
    see(dt, t);
    fx(t);
    people.step(S, dt, t);
    world.userData.reflect =
      renderer.extensions.has('EXT_color_buffer_float') &&
      S.prefs.render !== 'light' &&
      (!lowPower || S.prefs.render === 'high');
    if (
      needsShadow ||
      (renderer.shadowMap.enabled &&
        now - lastShadow > (S.prefs.render === 'high' ? 75 : lowPower ? 920 : 240)) ||
      (!S.build && Math.hypot(pos.x - cx, pos.z - cz) > 2.5)
    ) {
      lastShadow = now;
      renderer.shadowMap.needsUpdate = true;
      needsShadow = false;
      cx = pos.x;
      cz = pos.z;
    }
    input.diagnostic(now);
    ui.frame(S, game.goal(), t);
    motionBlur.uniforms.damp.value = S.flight ? 0.92 : pos.car && Math.abs(pos.speed) > 2.2 ? 0.94 : 0;
    composer.render();
  }
  link.onLand = () => sync();
  new ResizeObserver(resize).observe(el);
  resize();
  const editor = link.perm.build && new URLSearchParams(location.search).get('mode') === 'build';
  visit(editor ? link.me.id : -1, editor);
  requestAnimationFrame(frame);
  return {
    S,
    game,
    sync,
    zoom,
    visit,
    flight(on) {
      S.flight = typeof on === 'boolean' ? on : !S.flight;
      if (S.build) S.flight = false;
      input.reset();
      return S.flight;
    },
    point,
    people,
    night(on) {
      S.prefs.clock = on ? 'night' : 'day';
      apply(S.prefs);
    },
    position: () =>
      Object.fromEntries(Object.entries(pos).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])),
    stop() {
      input.reset();
      pos.speed = 0;
      audio.rpm(null);
    },
  };
}

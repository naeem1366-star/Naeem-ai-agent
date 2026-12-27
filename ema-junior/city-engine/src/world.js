import { T, Form, group, clear, clamp, PI, bright, vec, put, turn } from './core.js';
import { skyline } from './skyline.js';
import { terrain } from './terrain.js';
import { crowd } from './crowd.js';
import { play } from './play.js';
import { center, grid, landmarks, EDGE, STEP, size, distance } from '../shared/city.js';
const $ = (s) => document.getElementById(s);
const mapKeys = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyQ: 'ccw',
  KeyE: 'cw',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Space: 'action',
};
export function startWorld(link, ui, audio) {
  const el = $('world'),
    mobile = matchMedia('(max-width: 700px)').matches || (navigator.maxTouchPoints || 0) > 0,
    world = new T.Scene(),
    cam = new T.PerspectiveCamera(44, 1, 0.12, 670),
    renderer = new T.WebGLRenderer({
      canvas: el,
      antialias: !mobile,
      powerPreference: mobile ? 'low-power' : 'high-performance',
      alpha: false,
      stencil: false,
    });
  // Avoid expensive MSAA and shadow-map allocation on phones; keep the full desktop look.
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  window.__IMA_CITY_STATUS__ = { state: 'initializing', mobile };
  const sky = skyline(world),
    land = terrain(world),
    people = crowd(world, link),
    keys = new Set(),
    pos = { x: 0, z: 0, y: 0, a: 0, car: false, speed: 0 };
  const S = {
    world,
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
  };
  const game = play(S, link, ui, audio),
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
    cx = 0,
    cz = 0;
  function sync(force = true) {
    const slots = link.atlas.lots;
    S.limit =
      Math.max(1, ...slots.flatMap((q) => [Math.abs(grid[q.id].x), Math.abs(grid[q.id].z)])) * STEP + 24;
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
      current = slots.find((v) => grid[v.id].x === x && grid[v.id].z === z)?.id || 0;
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
    audio.rpm(null);
    game.reset();
    keys.clear();
    const p = center(id);
    Object.assign(pos, {
      x: p.x + (build ? -0.82 : 0),
      z: p.z + (build ? 5.18 : 16.75),
      a: build ? 0.362 : PI,
      y: 0,
    });
    S.yaw = build ? 0.398 : 0;
    S.pitch = build ? 0.47 : 0.247;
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
    if (S.build) {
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
        len = (pos.car ? 8.83 : 5.71) * S.zoom * (1 + extra * 0.62);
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
    sky.move(S.build ? mine.x : pos.x, S.build ? mine.z : pos.z, t);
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
    ray.setFromCamera({ x: (2 * x) / S.w - 1, y: 1 - (2 * y) / S.h }, cam);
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
  let drag = null;
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, e.clientX, e.clientY];
    el.focus({ preventScroll: true });
  };
  el.onpointermove = (e) => {
    if (!drag) return;
    let [x, y] = drag;
    S.yaw -= (e.clientX - x) * 0.007;
    S.pitch = clamp(S.pitch + (e.clientY - y) * 0.005, S.build ? 0.21 : 0.049, S.build ? 1.49 : 0.93);
    drag[0] = e.clientX;
    drag[1] = e.clientY;
  };
  el.onpointerup = (e) => {
    if (drag && Math.hypot(drag[2] - e.clientX, drag[3] - e.clientY) < 6) {
      if (S.build) choose(e.clientX, e.clientY);
      else game.tools();
    }
    drag = null;
  };
  el.onlostpointercapture = () => (drag = null);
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
  function press(k) {
    keys.add(k);
    if (k === 'action') keys.add('hop');
  }
  window.addEventListener('keydown', (e) => {
    if ($('popup').open || e.target.matches('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey)
      return;
    const a = e.code;
    if (a === 'Escape' && !e.repeat) {
      ui.escape();
      return;
    }
    if (!e.repeat) {
      if (a === 'KeyM') ui.open('map');
      if (a === 'KeyC') ui.open('avatar');
      if (a === 'KeyB') ui.toggle();
      if (a === 'KeyT') ui.open('talk');
      if (a === 'KeyF') game.drive();
      if (a === 'KeyR') game.tools();
    }
    if (!mapKeys[a]) return;
    if (S.build && !['KeyQ', 'KeyE'].includes(a)) return;
    e.preventDefault();
    if (!e.repeat) press(mapKeys[a]);
  });
  window.addEventListener('keyup', (e) => keys.delete(mapKeys[e.code]));
  window.addEventListener('blur', () => keys.clear());
  for (const b of document.querySelectorAll('[data-key]')) {
    const key = b.dataset.key;
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(key);
      b.classList.add('down');
    };
    b.onpointerup =
      b.onlostpointercapture =
      b.onpointercancel =
        () => {
          keys.delete(key);
          b.classList.remove('down');
        };
    b.oncontextmenu = (e) => e.preventDefault();
  }
  let lastDraw = 0,
    slow = 0,
    quality = 1,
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
    if (
      S.w === el.clientWidth &&
      S.h === el.clientHeight &&
      renderer.domElement.dataset.quality === String(quality)
    )
      return;
    el.dataset.quality = String(quality);
    S.w = el.clientWidth;
    S.h = el.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.15 : 1.65, 1710 / S.w, 1580 / S.h) * quality);
    renderer.setSize(S.w, S.h, false);
    needsShadow = true;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || $('popup').open) {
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
    const active = drag || keys.size || needsShadow || dirty || sceneKey !== previousView;
    if (!active && now - lastDraw < (S.build ? (lowPower ? 4700 : 68) : lowPower && !pos.speed ? 1700 : 16))
      return;
    if (lastDraw > 0 && now - lastDraw > 400 && !lowPower && now - lastDraw < 21000 && !active)
      lowPower = true;
    dirty = false;
    previousView = sceneKey;
    const elapsed = (now - lastDraw) / 1000,
      dt = clamp(elapsed, 0.001, 0.142);
    lastDraw = now;
    if (!S.build && elapsed > 0.074) slow++;
    else slow = Math.max(slow - 1, 0);
    if ((lowPower || slow > 7) && !S.build && quality > 0.69) {
      quality = lowPower ? 0.61 : 0.68;
      resize();
      slow = 0;
    }
    if (S.build && quality < 1) {
      quality = 1;
      resize();
    }
    const t = now / 1000;
    if (keys.has('ccw') || keys.has('cw')) S.yaw += dt * (keys.has('ccw') ? 1 : -1) * 1.95;
    game.update(dt, keys);
    sync(false);
    land.step(t);
    see(dt, t);
    people.step(S, dt, t);
    if (needsShadow || (!S.build && Math.hypot(pos.x - cx, pos.z - cz) > 3)) {
      renderer.shadowMap.needsUpdate = true;
      needsShadow = false;
      cx = pos.x;
      cz = pos.z;
    }
    ui.frame(S, game.goal(), t);
    try {
      renderer.render(world, cam);
      if (!window.__IMA_CITY_FIRST_FRAME__) {
        window.__IMA_CITY_FIRST_FRAME__ = true;
        window.__IMA_CITY_STATUS__ = { state: 'ready', mobile, width: S.w, height: S.h, time: performance.now() };
        document.documentElement.dataset.imaCityState = 'ready';
        window.dispatchEvent(new CustomEvent('ima-city-ready', { detail: window.__IMA_CITY_STATUS__ }));
      }
    } catch (error) {
      window.__IMA_CITY_STATUS__ = { state: 'render-error', message: String(error?.message || error).slice(0, 240), mobile };
      window.dispatchEvent(new CustomEvent('ima-city-render-error', { detail: window.__IMA_CITY_STATUS__ }));
      console.error('IMA city render failed', error);
    }
  }
  link.onLand = () => sync();
  new ResizeObserver(resize).observe(el);
  resize();
  visit(link.me.id, link.perm.build);
  requestAnimationFrame(frame);
  return {
    S,
    game,
    sync,
    zoom,
    visit,
    point,
    people,
    night: sky.night,
    position: () =>
      Object.fromEntries(Object.entries(pos).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])),
    stop() {
      keys.clear();
      pos.speed = 0;
      audio.rpm(null);
    },
  };
}

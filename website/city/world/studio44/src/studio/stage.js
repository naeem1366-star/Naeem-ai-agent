import { T, clear, shadow } from '../core.js';
import { avatar } from './avatar.js';
import { baked } from './surface.js';
import { clamp } from './mesh.js';
let renderer;
export function fitting(host) {
  if (!renderer)
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  const canvas = renderer.domElement,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(24, 1, 0.015, 30);
  canvas.className = 'fitCanvas';
  canvas.ariaLabel = 'پیش‌نمایش سه‌بعدی؛ برای چرخش بکش';
  host.prepend(canvas);
  const key = (x, y, z, c, p) => {
    const l = new T.DirectionalLight(c, p);
    l.position.set(x, y, z);
    scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xfff8fa, 0xffdece, 1.61));
  key(-4, 6, 5, 0xfff2e5, 2.03);
  key(4, 1, 3, 0xc4dcff, 0.81);
  key(3, 5, -4, 0xe6faff, 3.69);
  let current,
    actor,
    yaw = -0.17,
    zoom = 1,
    pitch = 0.021,
    mode = 'full',
    anim = 'idle',
    frame = 0,
    prev = 0,
    slow = 0,
    ratio = Math.min(devicePixelRatio, 1.65),
    age = 0,
    dirty = true,
    dead = false,
    stats = [];
  shadow(scene, 1.33, 0.81, 0, 0.035, 0);
  function paint(t) {
    if (dead) return;
    frame = requestAnimationFrame(paint);
    if (!actor || document.hidden) return;
    const idle = anim === 'idle';
    if (!dirty && idle && t - prev < 80) return;
    const W = host.clientWidth,
      H = host.clientHeight;
    if (!W || !H) return;
    if (!dirty && prev && t - prev > (idle ? 205 : 44) && ++slow >= 6) {
      ratio = Math.max(idle ? 1 : 0.72, ratio * 0.79);
      slow = 0;
    }
    const dt = Math.min(0.12, (t - prev || 16) / 1000);
    age += dt;
    prev = t;
    dirty = false;
    if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
    }
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    let head = actor.userData.headY,
      scale = actor.userData.scale;
    const [center, span, width] = {
      full: [head * 0.55, head * (H < 430 ? 1.58 : 1.45), 0.99],
      face: [head + 0.012, 0.48 * scale, 0.46],
      chest: [head * 0.827, 1.01 * scale, 0.94],
      shoes: [0.273, 0.77, 0.69],
    }[mode];
    const reach = Math.max(span, width / cam.aspect) / (2 * Math.tan(Math.PI / 15)) / zoom;
    cam.position.set(0, center + reach * Math.sin(pitch), reach * Math.cos(pitch));
    cam.lookAt(0, center, 0);
    const turn = anim === 'turn';
    if (turn) yaw += dt * 0.91;
    actor.rotation.y = yaw;
    actor.userData.pose(
      age * (idle ? 1.36 : anim === 'run' ? 10 : 6.46),
      idle ? 0 : anim === 'run' ? 6 : turn ? 1.1 : 2.67,
      false,
      false,
      false,
      0,
      false,
      turn ? 0.88 : 0,
    );
    renderer.render(scene, cam);
    canvas.dataset.pack = String(!!baked(current.freckles));
    stats.push(t);
    if (stats.length > 45) stats.shift();
    canvas.dataset.fps = stats.length > 1 ? (((stats.length - 1) * 1000) / (t - stats[0])).toFixed(1) : '0';
    canvas.dataset.draws = renderer.info.render.calls;
    canvas.dataset.faces = renderer.info.render.triangles;
    canvas.dataset.maps = renderer.info.memory.textures;
  }
  canvas.tabIndex = 0;
  canvas.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      yaw += e.key === 'ArrowLeft' ? -0.29 : 0.29;
      dirty = true;
    }
  };
  const pointers = new Map();
  let pinch = 0;
  const magnify = (f) => {
    zoom = clamp(zoom * f, 0.68, 2.26);
    dirty = true;
  };
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    pinch = 0;
  };
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.set(e.pointerId, e);
    dirty = true;
    if (pointers.size > 1) {
      const [l, r] = pointers.values(),
        d = Math.hypot(l.clientX - r.clientX, l.clientY - r.clientY);
      if (pinch) magnify(d / pinch);
      pinch = d;
    } else {
      yaw += (e.clientX - p.clientX) * 0.015;
      pitch = clamp(pitch + (e.clientY - p.clientY) * 0.005, -0.29, 0.41);
    }
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(e.deltaY > 0 ? 0.91 : 1.09);
  };
  frame = requestAnimationFrame(paint);
  return {
    change(a, faceOnly = false) {
      current = a;
      if (faceOnly && actor) actor.userData.faceUpdate(a.face);
      else {
        if (actor) clear(actor);
        actor = avatar(a, { edit: true }).root;
        scene.add(actor);
      }
      dirty = true;
    },
    focus(k) {
      mode = k;
      yaw = k === 'face' ? 0 : -0.17;
      zoom = 1;
      pitch = k === 'shoes' ? 0.23 : 0.021;
      dirty = true;
    },
    animate(k) {
      anim = k;
      age = 0;
      stats = [];
      if (k === 'idle') yaw = -0.17;
      dirty = true;
    },
    magnify,
    rotate(n) {
      yaw += n;
      dirty = true;
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onpointermove =
        canvas.onwheel =
        canvas.onkeydown =
          null;
      canvas.remove();
      clear(scene);
      renderer.renderLists.dispose();
    },
  };
}

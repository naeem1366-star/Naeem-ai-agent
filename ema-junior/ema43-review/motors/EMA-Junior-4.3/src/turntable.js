import { T, PI, TAU, clear, shadow, put, clamp } from './core.js';
import { makeMotor } from './motor.js';
import { styleOf } from './chassis.js';
// Keep a single supplementary WebGL context. Draw only when the camera or car changes.
let renderer;
export function stageView(host, thumb = false) {
  if (!renderer)
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
  const el = renderer.domElement,
    world = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.1, 60);
  host.append(el);
  el.className = 'turntable';
  el.ariaLabel = 'مدل سه‌بعدی خودرو؛ با کشیدن بچرخان و با دو انگشت اندازه را تغییر بده';
  el.tabIndex = 0;
  let obj,
    reflection,
    angle = 0.828,
    tilt = 0.225,
    zoom = 1,
    height = 0.7,
    frame,
    dead = false,
    tall = false;
  const pad = new T.Group();
  world.add(pad);
  if (!thumb) {
    const ring = (r, w, c, opacity) => {
      const o = new T.Mesh(
        new T.RingGeometry(r - w, r, 128).rotateX(-PI / 2),
        new T.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false }),
      );
      o.renderOrder = -5;
      pad.add(o);
    };
    ring(3.14, 0.011, 0xffffff, 0.95);
    ring(3.2, 0.021, 0xffffff, 0.68);
    for (let k = 0; k < 64; k++) {
      const a = (TAU * k) / 64;
      const tick = put(
        pad,
        new T.Mesh(
          new T.PlaneGeometry(0.014, k % 8 ? 0.042 : 0.102).rotateX(-PI / 2),
          new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false }),
        ),
        3.27 * Math.sin(a),
        0,
        3.27 * Math.cos(a),
      );
      tick.rotation.y = a;
      tick.renderOrder = -5;
    }
  }
  const dark = shadow(pad, 4.59, 7.46);
  dark.renderOrder = 0;
  const tight = shadow(pad, 3.12, 6.31, 0, 0, 0.03);
  tight.renderOrder = 1;
  const feet = [];
  for (let j = 0; j < 4; j++) {
    const foot = shadow(pad, 0.936, 1.44);
    foot.renderOrder = 2;
    feet.push(foot);
  }
  function draw() {
    if (dead || !obj) return;
    cancelAnimationFrame(frame);
    frame = 0;
    const W = host.clientWidth || 500,
      H = host.clientHeight || 240,
      ratio = thumb ? 1 : Math.min(2, Math.max(1.45, devicePixelRatio || 1), 1450 / W, 970 / H);
    const tw = Math.floor(W * ratio),
      th = Math.floor(H * ratio);
    if (el.width !== tw || el.height !== th) renderer.setSize(tw, th, false);
    camera.aspect = W / H;
    const viewHeight = Math.max(thumb ? 2.31 : tall ? 3.68 : 3.19, (thumb ? 5.43 : 6.37) / camera.aspect);
    const dist = viewHeight / (2 * Math.tan((camera.fov * PI) / 360)) / zoom;
    camera.position.set(
      dist * Math.sin(angle) * Math.cos(tilt),
      height + dist * Math.sin(tilt),
      dist * Math.cos(angle) * Math.cos(tilt),
    );
    camera.lookAt(0, height, 0);
    camera.updateProjectionMatrix();
    renderer.render(world, camera);
  }
  const request = () => {
    if (!frame && !dead) frame = requestAnimationFrame(draw);
  };
  function display(id, color) {
    if (obj) clear(obj);
    if (reflection) clear(reflection);
    const d = styleOf(id);
    height = d.y * 0.475;
    tall = d.y > 1.6;
    obj = makeMotor(world, id, color, !thumb, true);
    obj.userData.wheels.forEach(({ pivot }, i) => {
      feet[i].position.x = pivot.position.x;
      feet[i].position.z = pivot.position.z;
    });
    if (!thumb) {
      const mat = obj.userData.material.clone();
      mat.transparent = true;
      mat.depthWrite = true;
      mat.fragmentShader = mat.fragmentShader.replace(
        'vec4(outcol,1.)',
        'vec4(outcol,.17*(1.-smoothstep(.0,.73,-vP.y)))',
      );
      reflection = new T.Group();
      reflection.scale.y = -1;
      world.add(reflection);
      obj.updateMatrixWorld(true);
      obj.traverse((o) => {
        if (o.isMesh) {
          const piece = new T.Mesh(o.geometry, mat);
          piece.matrixAutoUpdate = false;
          piece.matrix.copy(o.matrixWorld);
          piece.renderOrder = -2;
          reflection.add(piece);
        }
      });
    }
    draw();
  }
  function finish(color) {
    obj.userData.finish(color);
    if (reflection)
      reflection.children[0].material.uniforms.lacquer.value.copy(
        obj.userData.material.uniforms.lacquer.value,
      );
    request();
  }
  function reset(a = 0.828, t = 0.225) {
    angle = a;
    tilt = t;
    zoom = 1;
    request();
  }
  const points = new Map();
  let pinch = 0;
  const dist = () => {
    const [a, b] = [...points.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 2) pinch = dist();
  };
  el.onpointermove = (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (points.size === 2) {
      const next = dist();
      zoom = clamp((zoom * next) / Math.max(1, pinch), 0.79, 1.48);
      pinch = next;
    } else {
      angle -= dx * 0.011;
      tilt = clamp(tilt + dy * 0.006, 0.059, 1.04);
    }
    request();
  };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => points.delete(e.pointerId);
  el.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      angle += e.key === 'ArrowRight' ? 0.38 : -0.38;
      e.preventDefault();
      request();
    }
  };
  const observer = thumb ? null : new ResizeObserver(request);
  observer?.observe(host);
  return {
    display,
    finish,
    draw,
    el,
    reset,
    rotate(delta) {
      angle += delta;
      request();
    },
    zoom(mult) {
      zoom = clamp(zoom * mult, 0.79, 1.48);
      request();
    },
    dispose() {
      dead = true;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      el.remove();
      for (const prop of [
        'onpointerdown',
        'onpointermove',
        'onpointerup',
        'onpointercancel',
        'onlostpointercapture',
        'onkeydown',
      ])
        el[prop] = null;
      clear(world);
      renderer.renderLists.dispose();
    },
  };
}
export function motorRenderer() {
  return renderer;
}

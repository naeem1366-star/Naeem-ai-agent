import { T, Form, group, clear, PI } from './core.js';
// A cutaway interior uses a paused, separate, reusable renderer so the world remains intact.
let renderer;
const oat = 0xffe7cb,
  wood = 0xbd7043,
  dark = 0x302b55,
  pink = 0xfa6c74,
  white = 0xfffaf1,
  blue = 0x55b9f6,
  yellow = 0xffca43;
function plant(b, x, z, s = 1) {
  b.tube(x, 0.44 * s, z, 0.64 * s, 0.48 * s, 0.92 * s, 12, 0xe17e4d).tube(
    x,
    0.9 * s,
    z,
    0.7 * s,
    0.7 * s,
    0.2 * s,
    12,
    oat,
  );
  for (let i = 0; i < 9; i++)
    b.ball(
      x + Math.sin(i * 2) * 0.41 * s,
      (1.49 + i * 0.108) * s,
      z + Math.cos(i * 2) * 0.37 * s,
      0.25 * s,
      0.94 * s,
      0.214 * s,
      [0x4ab353, 0x91d843, 0x078c72][i % 3],
      0,
      i,
      i * 0.15 - 0.7,
    );
}
function piece(b, n) {
  if (n === 0) {
    b.soft(0, 0.68, 0, 2.52, 1, 1.61, pink).soft(0, 1.32, -0.6, 2.55, 1.36, 0.39, pink);
    for (let i of [-1, 1])
      b.soft(0.51 * i, 1.09, 0.1, 0.98, 0.33, 1.22, 0xffaea0)
        .soft(1.16 * i, 1.13, 0.04, 0.33, 0.77, 1.6, pink)
        .soft(0.64 * i, 1.5, -0.23, 0.68, 0.7, 0.3, i > 0 ? yellow : white, -0.25, 0, 0.26 * i);
  }
  if (n === 1) plant(b, 0, 0);
  if (n === 2) {
    b.box(0, 1.28, 0, 2.53, 0.2, 1.43, wood)
      .box(0, 1.8, -0.22, 0.2, 1, 0.19, dark)
      .soft(0, 2.2, -0.24, 1.59, 0.99, 0.13, dark)
      .box(0, 2.2, -0.16, 1.41, 0.8, 0.04, blue)
      .box(0, 1.43, 0.24, 1, 0.12, 0.35, white);
    for (let x of [-1, 1]) for (let z of [-0.5, 0.5]) b.box(x, 0.65, z, 0.11, 1.3, 0.11, wood);
  }
  if (n === 3)
    b.tube(0, 0.1, 0, 0.51, 0.6, 0.2, 12, dark)
      .tube(0, 1.4, 0, 0.06, 0.06, 2.7, 8, wood)
      .tube(0, 2.68, 0, 0.54, 0.84, 0.98, 12, yellow)
      .ball(0, 2.33, 0, 0.48, 0.42, 0.48, white);
  if (n === 4) {
    b.box(0, 1.28, 0, 2.26, 2.56, 0.67, wood);
    for (let j = 0; j < 3; j++) {
      b.box(0, 0.13 + j * 0.82, 0.37, 2.16, 0.18, 0.42, oat);
      for (let i = 0; i < 7; i++)
        b.box(
          (i - 3) * 0.28,
          0.49 + j * 0.82,
          0.33,
          0.23,
          0.55 + (i % 3) * 0.07,
          0.36,
          [blue, white, yellow, pink][(i + j) % 4],
        );
    }
  }
  if (n === 5)
    b.box(0, 1.33, 0.09, 0.19, 2.69, 0.19, wood)
      .box(0, 1.9, 0.21, 2, 1.81, 0.2, dark)
      .box(0, 1.9, 0.33, 1.82, 1.61, 0.11, oat)
      .star(0, 1.9, 0.4, 0.65, 0.1, pink);
}
export function roomPreview(host, p, active, pick) {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(780, 460, false);
  }
  const el = renderer.domElement;
  host.append(el);
  el.ariaLabel = 'نمای سه‌بعدی اتاق؛ روی وسیله بزن یا برای چرخاندن بکش';
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-9.7, 9.7, 5.72, -5.72, 0.01, 90),
    root = group(scene),
    sun = new T.DirectionalLight(0xfff2d6, 2.02);
  sun.position.set(6, 10, 8);
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xffd5cf, 2));
  const b = new Form(),
    wall = [0x78bbff, 0xab95f7, 0x61cda6, 0xff9974][p.theme];
  b.soft(0, -0.5, 0, 10.9, 1, 7.9, dark);
  for (let j = 0; j < 12; j++) b.box(0, 0, (j - 5.5) * 0.63, 10.52, 0.1, 0.62, j % 2 ? 0xffd5a5 : 0xfac694);
  b.box(0, 2.14, -3.77, 10.85, 4.66, 0.36, wall)
    .box(-5.21, 2.14, 0, 0.37, 4.66, 7.9, wall)
    .box(0, 4.53, -3.77, 10.86, 0.19, 0.43, white)
    .box(-5.21, 4.53, 0, 0.44, 0.19, 7.96, white);
  b.box(1, 2.63, -3.53, 4.64, 2.85, 0.18, white)
    .box(1, 2.63, -3.38, 4.27, 2.5, 0.15, 0x3c478f)
    .box(1, 2.63, -3.22, 0.11, 2.57, 0.14, white)
    .box(1, 1.23, -3.19, 5, 0.17, 0.7, oat)
    .ball(2.26, 3.32, -3.22, 0.38, 0.38, 0.1, yellow);
  for (let j = 0; j < 10; j++)
    b.star(-0.89 + j * 0.4, 3.22 + 0.37 * Math.cos(4 * j), -3.25, 0.082, 0.027, white);
  for (let i of [-1, 1])
    b.box(1 + i * 2.25, 2.61, -3.17, 0.63, 3, 0.29, pink).box(
      1 + i * 2.25,
      2.47,
      -3.01,
      0.71,
      0.22,
      0.26,
      yellow,
    );
  for (let j = 0; j < 3; j++)
    b.box(-4.94, 2.74, (j - 1) * 1.73, 0.17, 1.68, 1.28, white).box(
      -4.8,
      2.74,
      (j - 1) * 1.73,
      0.14,
      1.43,
      1.04,
      [pink, yellow, blue][j],
    );
  b.tube(0, 0.055, 0.37, 2.8, 2.8, 0.045, 32, 0xad72db).tube(0, 0.09, 0.37, 2.53, 2.53, 0.039, 32, 0xca9ced);
  b.make(root);
  const picks = [];
  for (let i = 0; i < 6; i++) {
    const item = new Form(),
      enabled = i <= p.rank;
    if (p.slots[i] != null) piece(item, p.slots[i]);
    if (i === active || p.slots[i] == null)
      item.tube(0, 0.082, 0, 1.12, 1.12, 0.042, 24, i === active ? yellow : enabled ? 0xfeede5 : 0xcfada3);
    if (enabled && p.slots[i] == null)
      item.box(0, 0.15, 0, 0.18, 0.09, 0.78, wood).box(0, 0.15, 0, 0.78, 0.09, 0.18, wood);
    const m = item.make(root, ((i % 3) - 1) * 3.08, 0.11, i < 3 ? -1.72 : 1.68);
    m.userData.slot = i;
    if (enabled) picks.push(m);
  }
  let angle = 0.63,
    start;
  const draw = () => {
    cam.position.set(Math.sin(angle) * 15, 10, Math.cos(angle) * 15);
    cam.lookAt(0, 1.64, 0);
    renderer.render(scene, cam);
  };
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    start = [e.clientX, angle, e.pointerId];
  };
  el.onpointermove = (e) => {
    if (start && start[2] === e.pointerId) {
      angle = Math.max(-0.09, Math.min(1.43, start[1] + (start[0] - e.clientX) * 0.011));
      draw();
    }
  };
  el.onpointerup = (e) => {
    if (start && Math.abs(start[0] - e.clientX) < 5) {
      const r = el.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
        cam,
      );
      const hit = ray.intersectObjects(picks)[0];
      if (hit) pick(hit.object.userData.slot);
    }
    start = null;
  };
  el.onpointercancel = () => (start = null);
  draw();
  return () => {
    el.onpointercancel = el.onpointerdown = el.onpointerup = el.onpointermove = null;
    clear(root);
    el.remove();
  };
}


// Purpose-built interiors for public and commercial buildings.
// Each room has a distinct floor plan, equipment set and staffed work area.
export function buildingRoomPreview(host, kind = 'house') {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  }
  const el = renderer.domElement;
  host.append(el);
  el.style.width = '100%';
  el.style.height = '100%';
  el.ariaLabel = 'نمای سه‌بعدی فضای داخلی ساختمان';
  const scene = new T.Scene();
  scene.background = new T.Color(0xe9f1f8);
  const cam = new T.PerspectiveCamera(39, 1, 0.1, 100);
  const root = group(scene);
  scene.add(new T.HemisphereLight(0xffffff, 0x9aabc0, 2.15));
  const sun = new T.DirectionalLight(0xffe6c6, 2.3);
  sun.position.set(7, 12, 8);
  scene.add(sun);
  const b = new Form();
  const floorColors = { house:0xc99a72, villa:0xd9c7a8, tower:0x9eb9ca, cafe:0x80563e, shop:0xd9c48e, school:0xd7b77b, library:0x7d654f, hospital:0xdce9ef, gym:0x4c6477, castle:0x8272a2 };
  const accent = { house:0x4b8fc4, villa:0xc89b54, tower:0x36b6c1, cafe:0xd8799a, shop:0xf1bd47, school:0xefa34a, library:0x9a7ce0, hospital:0xe75d68, gym:0x36c8b7, castle:0xa88be8 };
  const floor = floorColors[kind] || 0xc99a72, trim = accent[kind] || 0x4b8fc4;
  b.box(0,-0.28,0,12,0.42,9,floor)
    .box(0,2.1,-4.35,12,4.7,0.28,0xf2f5f8)
    .box(-5.85,2.1,0,0.28,4.7,8.7,0xe7edf3)
    .box(5.85,2.1,0,0.28,4.7,8.7,0xe7edf3)
    .box(0,4.48,0,12,0.18,9,0xffffff);
  // Large front windows, entrance and warm ceiling lights.
  for (const x of [-4.2,0,4.2]) {
    b.box(x,2.45,-4.16,2.65,2.45,0.07,0x8bc8e8)
      .box(x,2.45,-4.1,0.12,2.55,0.08,0xffffff)
      .box(x,2.45,-4.1,2.7,0.12,0.08,0xffffff)
      .ball(x,4.13,-1.7,0.24,0.12,0.24,0xffd36b);
  }
  b.box(0,0.04,4.22,2.05,0.12,0.28,0xffffff);
  // Reception / central work counter.
  const counter = (x,z,w=3.1,c=trim) => b.box(x,0.62,z,w,1.15,0.86,c)
    .box(x,1.23,z,w+0.12,0.13,0.98,0xf7f4ed)
    .box(x,1.02,z+0.46,w*0.68,0.34,0.045,0x253f58);
  const desk = (x,z,c=0x9b704d) => b.box(x,0.8,z,1.5,0.16,0.82,c)
    .box(x-0.58,0.39,z,0.12,0.78,0.12,c).box(x+0.58,0.39,z,0.12,0.78,0.12,c);
  if (kind === 'gym') {
    // Training floor: cardio machines, free weights, mats and a staffed desk.
    counter(-3.65,-2.5,2.6,trim);
    for (let i=0;i<3;i++) {
      const x=-2.7+i*2.35;
      b.box(x,0.12,0.2,1.55,0.18,2.25,0x263c51)
        .box(x,0.72,-0.42,0.12,1.15,0.12,0x9caebd)
        .box(x,1.26,-0.42,1.25,0.12,0.12,0x273b4d)
        .tube(x,0.28,1.05,0.46,0.46,0.13,18,0x303d4a);
    }
    for (let i=0;i<4;i++) {
      const x=-3.4+i*2.2;
      b.box(x,0.04,2.85,1.45,0.1,1.05,[0x39bdb0,0x6a8fe0,0xe18c8c,0x9c80d5][i]);
      b.tube(x,0.72,2.85,0.13,0.13,1.7,10,0x34495a);
      b.box(x,0.72,2.85,1.2,0.15,0.15,0xb7c5d0);
    }
  } else if (kind === 'cafe') {
    counter(0,-2.8,4.4,0x8b4e62);
    for (const x of [-3.6,0,3.6]) {
      b.tube(x,0.12,1.2,0.86,0.86,0.16,24,0x70472f);
      for (const z of [-0.9,0.9]) b.tube(x,0.48,1.2+z,0.12,0.12,0.8,10,0x68462f);
      b.tube(x,0.76,1.2,0.25,0.25,0.12,16,0xf6e8d8);
    }
    b.box(4.5,1.65,-2.4,1.2,2.8,1.2,0x604536).box(4.5,3.2,-2.4,1.3,0.18,1.3,0xe9b45e);
  } else if (kind === 'shop') {
    counter(0,-3,5,0xe2ad46);
    for (const x of [-3.6,-1.8,1.8,3.6]) {
      b.box(x,1.55,0.1,1.3,2.75,0.55,0x9b704d);
      for(let j=0;j<3;j++) b.box(x,0.62+j*0.8,0.43,1.18,0.12,0.18,[0xe66f62,0x55a9d2,0x70b878][j]);
    }
    b.box(0,2.8,-3.9,3.7,0.5,0.12,trim);
  } else if (kind === 'school' || kind === 'library') {
    b.box(0,1.65,-3.9,5.1,2.55,0.18,kind==='school'?0x397dba:0x3e4c66)
      .box(0,1.65,-3.78,4.7,2.15,0.06,kind==='school'?0x3f8fca:0xeee2c9);
    for (let row=0;row<2;row++) for(let col=0;col<3;col++) {
      const x=-3.6+col*3.6,z=0.1+row*2.0;
      desk(x,z,kind==='school'?0xb97b4e:0x795b43);
      b.box(x,0.46,z-0.65,0.95,0.78,0.12,0x4c6f91);
    }
    if(kind==='library') for(let x of [-4.4,4.4]) {
      b.box(x,1.7,0,0.9,3.3,6.2,0x805c43);
      for(let j=0;j<4;j++) b.box(x,0.35+j*0.8,0.48,0.83,0.12,5.9,0xd4b78d);
      for(let j=0;j<12;j++) b.box(x+(j%2?0.12:-0.12),0.7+Math.floor(j/3)*0.8,-2.3+(j%3)*1.8,0.18,0.55,0.7,[0x4778a8,0x9a6d9d,0xc58a4d,0x4b8b72][j%4]);
    }
  } else if (kind === 'hospital') {
    counter(-3.6,-2.7,2.5,0xe76b76);
    for(let i=0;i<3;i++) {
      const z=-2.2+i*2.7;
      b.box(1.7,0.62,z,3.15,0.28,1.25,0xffffff)
        .box(0.35,1.04,z,0.18,0.72,1.25,0xd4e6f0)
        .box(2.6,1.25,z,1.1,0.14,0.85,0x8dc6df)
        .box(1.7,1.48,z,3.2,0.1,1.3,0xeff6fa);
    }
    b.box(4.4,2.4,-3.9,1.3,1.6,0.12,0xe65b66).box(4.4,2.4,-3.78,0.22,1.3,0.1,0xffffff).box(4.4,2.4,-3.76,1.05,0.22,0.1,0xffffff);
  } else if (kind === 'house') {
    // Family home: lounge, media console and a small dining nook.
    b.box(0,0.62,-2.8,4.2,1.12,1.1,0x9d704d).box(0,1.25,-2.8,4.35,0.14,1.2,0xe6c79c);
    b.box(0,1.38,-3.65,2.7,1.55,0.18,0x344c66).box(0,1.38,-3.52,2.3,1.2,0x172b42);
    b.box(3.75,0.62,-2.6,1.55,1.15,0x8b6549).box(3.75,1.25,-2.6,1.7,0.14,0xe6c79c);
    b.tube(-3.35,0.15,1.8,0.72,0.72,0.18,18,0x8f6c55);
    for(let x of [-4.2,4.2]) b.box(x,1.25,0,0.75,2.4,0.75,0x6e9b79);
  } else if (kind === 'villa') {
    // Villa: generous lounge, dining table and a feature fireplace.
    b.box(0,0.62,-2.65,4.8,1.12,1.2,0x9d704d).box(0,1.25,-2.65,4.95,0.14,1.3,0xe6c79c);
    b.box(-3.9,1.45,-3.95,1.45,2.55,0x9d704d).box(-3.9,1.6,-3.82,0.42,1.2,0xffd18a);
    b.tube(1.7,0.13,1.45,1.25,1.25,0.18,24,0x8f6c55);
    for(let x of [-4.2,4.2]) b.box(x,1.25,0,0.75,2.4,0.75,0x6e9b79);
    for(let x of [-1.4,0,1.4]) b.ball(x,3.75,-1.7,0.22,0.22,0.22,0xffd36b);
  } else if (kind === 'tower') {
    // Office tower: reception desk, workstations and a meeting table.
    counter(-3.55,-2.55,2.8,trim);
    for(let x of [-2.4,0,2.4]) {
      desk(x,-0.25,0x7d8fa3);
      b.box(x,1.2,-0.25,1.2,0.72,0.08,0x1b344c).box(x,1.2,-0.14,0.98,0.52,0.05,0x72b9d8);
    }
    b.box(0,0.62,2.7,4.6,0.18,1.3,0x7d8fa3);
    for(let x of [-1.7,1.7]) b.box(x,0.42,2.7,0.12,0.7,0.12,0x536b83);
  } else {
    // Castle hall and civic buildings.
    b.box(0,0.75,-2.5,4.5,1.3,1.2,0x9278b7).box(0,1.5,-2.5,4.8,0.18,1.4,0xf0d9ae);
    for(let x of [-4.2,4.2]) b.tube(x,1.6,-2.7,0.72,0.72,2.7,12,trim);
    b.box(0,2.4,-3.8,3.6,1.1,0.16,trim);
  }
  // Distinctive wall trim, lamps and potted plants.
  b.box(0,0.12,-4.02,11.2,0.18,0.14,trim);
  for(const x of [-5,5]) {
    b.tube(x,0.36,-3.45,0.34,0.34,0.62,14,0x9b6845);
    b.ball(x,1.12,-3.45,0.66,0.9,0.62,0x58a968);
  }
  // Staff figures with role-specific uniforms; arranged at workstations.
  const staff = kind==='gym'?3:kind==='school'||kind==='library'?3:kind==='hospital'?4:kind==='cafe'||kind==='shop'?3:2;
  const staffActors = [];
  for(let i=0;i<staff;i++) {
    const x=-3.3+i*2.2, z=kind==='gym'?1.65:kind==='hospital'?2.9:kind==='school'||kind==='library'? -1.0: -1.65;
    const shirt=kind==='hospital'?0xffffff:kind==='gym'?0x2caa9d:kind==='school'?0x4c83b6:kind==='cafe'?0x7f3f5b:trim;
    const worker=new Form();
    worker.tube(0,0.48,0,0.23,0.23,0.58,12,0x35485a)
      .box(0,1.12,0,0.68,0.88,0.42,shirt)
      .ball(0,1.86,0,0.42,0.48,0.4,0xe2b18a)
      .ball(0,2.12,-0.03,0.43,0.2,0.4,0x47372e)
      .box(-0.4,1.14,0,0.16,0.74,0.18,shirt)
      .box(0.4,1.14,0,0.16,0.74,0.18,shirt);
    staffActors.push({ actor: worker.make(root,x,0.08,z), x });
  }
  let angle=0.58, dragging=null;
  function draw() {
    const width=Math.max(280,host.clientWidth||640),height=Math.max(220,host.clientHeight||340);
    renderer.setSize(width,height,false);
    cam.aspect=width/height;cam.updateProjectionMatrix();
    cam.position.set(Math.sin(angle)*16,11,Math.cos(angle)*16);
    cam.lookAt(0,1.55,0);
    renderer.render(scene,cam);
  }
  const resize=()=>draw();
  el.onpointerdown=e=>{dragging=[e.clientX,angle];el.setPointerCapture(e.pointerId)};
  el.onpointermove=e=>{if(dragging){angle=Math.max(-0.6,Math.min(1.65,dragging[1]+(dragging[0]-e.clientX)*0.009));draw()}};
  el.onpointerup=()=>{dragging=null};
  el.onpointercancel=()=>{dragging=null};
  let frame = 0;
  const animate = () => {
    const t = performance.now() * 0.001;
    staffActors.forEach(({ actor, x }, i) => {
      actor.position.x = x + Math.sin(t * 0.72 + i * 1.7) * 0.12;
      actor.position.y = 0.08 + Math.sin(t * 1.65 + i * 1.7) * 0.045;
      actor.rotation.y = Math.sin(t * 0.62 + i * 2.1) * 0.2;
    });
    draw();
    frame = requestAnimationFrame(animate);
  };
  animate();
  return ()=>{cancelAnimationFrame(frame);el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null;clear(root);el.remove()};
}

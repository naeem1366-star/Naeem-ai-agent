/* EMA Junior — real 3D isometric town map.
   A dedicated Three.js scene (same __EMA_THREE__ as the city): Sims-style
   elevated camera, modelled buildings with roofs/windows/doors/yards,
   roads, park pond, river + bridge, soft shadows and living details.
   Circular pins float over the 3D buildings and track the camera;
   tapping a pin or the building itself enters the real place through
   window.__emaJuniorCity.open, exactly like the city itself:
     home    -> open("homeInterior")
     venue   -> open("furnitureStore", { kind })
     friend  -> open("furnitureStore", { visit: friend })
   Friend data mirrors FRIENDS in city-sims.js (same names/levels/looks). */
(() => {
  "use strict";
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");

  const FRIENDS = [
    { name: "آوا", level: "big", desc: "خانهٔ بزرگ و پرتجهیزات با پیانو و آکواریوم", look: { scarf: 0xe85d75, top: 0xb84a5e, pants: 0x4a3b52 } },
    { name: "کیان", level: "medium", desc: "خانهٔ متوسط و مرتب", look: { top: 0x2e6da8, pants: 0x3c4652 } },
    { name: "مهتاب", level: "small", desc: "خانهٔ کوچک و ساده و صمیمی", look: { scarf: 0x2e9db8, top: 0x2e7d74, pants: 0x5b7d99 } },
    { name: "پارسا", level: "big", desc: "خانهٔ بزرگ با کتابخانه و کامپیوتر", look: { top: 0xe8734a, pants: 0x2b2f36 } },
    { name: "ترانه", level: "small", desc: "خانهٔ کم‌تجهیزات ولی پر از گل", look: { scarf: 0xf2b134, top: 0xd95f76, pants: 0x5b7d99 } },
  ];
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  const stars = (level) => (level === "big" ? "★★★" : level === "medium" ? "★★" : "★");
  const shade = (c, f) => {
    const n = parseInt(c.slice(1), 16);
    const r = Math.min(255, Math.round((n >> 16) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
    return `rgb(${r},${g},${b})`;
  };

  /* town layout: 8 plot columns x 3 rows, roads between block pairs */
  const PX = [-59.5, -42.5, -25.5, -8.5, 8.5, 25.5, 42.5, 59.5];
  const PZ = [-20, 0, 20];
  const VENUE_STYLE = {
    municipality: { icon: "🏛️", label: "شهرداری", wall: 0xf3ead2, roof: 0x8a6a3a, sign: "#8a6a3a", h: 7.2, cols: 1, dome: 1 },
    library:      { icon: "📚", label: "کتابخانه", wall: 0xeef0ea, roof: 0x54758b, sign: "#54758b", h: 6.2, gable: 1 },
    school:       { icon: "🏫", label: "مدرسهٔ دانا", wall: 0xfdf0d5, roof: 0xe8734a, sign: "#d95f36", h: 6.4, tower: 1 },
    hospital:     { icon: "🏥", label: "بیمارستان", wall: 0xf4f8f6, roof: 0x3d9e8a, sign: "#2e9e7b", h: 7.6, cross: 0xd64545 },
    bank:         { icon: "🏦", label: "بانک", wall: 0xe8f2ef, roof: 0x147d74, sign: "#147d74", h: 6.8, cols: 1 },
    pharmacy:     { icon: "💊", label: "داروخانه", wall: 0xeef7ee, roof: 0x2e9e5b, sign: "#2e9e5b", h: 5.6, cross: 0x2e9e5b, awning: "#2e9e5b" },
    cafe:         { icon: "☕", label: "کافه", wall: 0xf7ecdc, roof: 0x8a4b2a, sign: "#8a4b2a", h: 5.4, awning: "#c96f4a", terrace: 1 },
    market:       { icon: "🧺", label: "بازارچه", wall: 0xfbf0da, roof: 0xc96f2e, sign: "#c96f2e", h: 5.2, stall: 1 },
    gym:          { icon: "💪", label: "باشگاه", wall: 0xf2eee6, roof: 0xd95f36, sign: "#d95f36", h: 6.0, glassFront: 1 },
    garage:       { icon: "🔧", label: "تعمیرگاه", wall: 0xe8edf1, roof: 0x3c5a78, sign: "#3c5a78", h: 5.2, roller: 1 },
    icecream:     { icon: "🍦", label: "بستنی‌فروشی", wall: 0xfff2f5, roof: 0xe85d75, sign: "#e85d75", h: 5.4, awning: "#e85d75", cone: 1 },
    shop:         { icon: "🛍️", label: "فروشگاه", wall: 0xeef3f6, roof: 0x246a83, sign: "#246a83", h: 6.6, awning: "#3d9db8", glassFront: 1 },
  };
  const HOUSE_STYLE = [
    { wall: 0xfdf6e3, roof: 0xb8402f }, { wall: 0xe8f2fb, roof: 0x2e6da8 },
    { wall: 0xfdf0ec, roof: 0x8a4b2a }, { wall: 0xeef7e8, roof: 0x3d7d49 },
    { wall: 0xf6ecfb, roof: 0x6c4a9e }, { wall: 0xfff7e0, roof: 0xd98a1f },
  ];
  const BLOCKS = [
    [["venue", "municipality"], ["venue", "library"]],
    [["venue", "school"], ["venue", "hospital"]],
    [["venue", "bank"], ["venue", "pharmacy"]],
    [["locked"], ["empty"]],
    [["venue", "cafe"], ["venue", "market"]],
    [["home"], ["friend", 0]],
    [["friend", 1], ["friend", 2]],
    [["venue", "gym"], ["venue", "garage"]],
    null, // park (spans two plots)
    [["friend", 3], ["friend", 4]],
    [["venue", "icecream"], ["venue", "shop"]],
    [["empty"], ["locked"]],
  ];
  const items = [];
  BLOCKS.forEach((block, bi) => {
    if (!block) return;
    const row = Math.floor(bi / 4), col = bi % 4;
    block.forEach(([kind, arg], i) => {
      items.push({ kind, arg, x: PX[col * 2 + i], z: PZ[row], n: items.length, pinH: 11 });
    });
  });

  /* ---------- DOM shell (delicate icon UI, unchanged behaviour) ---------- */
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const fab = el("button", "", "🗺️");
  fab.id = "emaTownMapBtn"; fab.type = "button";
  fab.title = "نقشهٔ شهر"; fab.setAttribute("aria-label", "نقشهٔ شهر");
  fab.dataset.pin = "open-map"; fab.hidden = true;

  const root = el("section", "");
  root.id = "emaTownMap"; root.hidden = true;
  root.dataset.map = "ema-junior-town-3d"; root.dataset.open = "0";
  root.dataset.renderer = "pending"; root.dataset.pins = String(items.length);
  root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "نقشهٔ سه‌بعدی شهر ایما جونیور");

  const canvas = el("canvas", "tmCanvas");
  canvas.setAttribute("aria-label", "نمای سه‌بعدی شهر؛ بکش تا بچرخد، روی ساختمان یا پین بزن تا وارد شوی");
  const loading = el("div", "tmLoading", "🌳 شهر سه‌بعدی در حال ساخته‌شدن است…");
  loading.hidden = true;

  const top = el("div", "tmTop");
  const credits = el("span", "tmCredits");
  credits.innerHTML = "<i>🪙</i><b>…</b>";
  const closeX = el("button", "tmClose", "✕");
  closeX.type = "button"; closeX.title = "بستن نقشه"; closeX.setAttribute("aria-label", "بستن نقشه");
  closeX.dataset.pin = "close";
  const level = el("span", "tmLevel", "⭐");
  level.title = "شهر ایما جونیور";
  top.append(el("span", "tmTitle", "🗺️ نقشهٔ شهر"), level, credits, closeX);

  const toastEl = el("div", "tmToast");
  toastEl.setAttribute("role", "status");
  const toastQueue = [];
  let toastBusy = false;
  const toast = (msg) => {
    if (toastQueue[toastQueue.length - 1] !== msg) toastQueue.push(msg);
    if (toastBusy) return;
    toastBusy = true;
    const next = () => {
      const m = toastQueue.shift();
      if (!m) { toastBusy = false; return; }
      toastEl.textContent = m;
      toastEl.classList.remove("show"); void toastEl.offsetWidth;
      toastEl.classList.add("show");
      setTimeout(() => { toastEl.classList.remove("show"); setTimeout(next, 260); }, 2600);
    };
    next();
  };

  const bar = el("nav", "tmBar");
  bar.setAttribute("aria-label", "دکمه‌های نقشه");
  const barBtn = (cls, icon, label, fn) => {
    const b = el("button", cls, icon);
    b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
    b.dataset.pin = cls.slice(1).toLowerCase();
    b.onclick = fn; bar.append(b); return b;
  };
  const zoomBar = el("div", "tmZoom");
  const zoomBtn = (icon, label, fn) => {
    const b = el("button", "", icon);
    b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
    b.onclick = fn; zoomBar.append(b); return b;
  };

  const friendsRow = el("div", "tmFriends");
  friendsRow.hidden = true;

  function refreshCredits() {
    const w = window.emaJuniorLocalCredits;
    credits.querySelector("b").textContent = w?.get ? fa(w.get()) : "—";
    credits.title = "کردیت محلی";
  }
  function closeMap() {
    root.hidden = true; root.dataset.open = "0";
    friendsRow.hidden = true; stopLoop(); syncFab();
  }
  function openMap() {
    refreshCredits();
    root.hidden = false; root.dataset.open = "1";
    syncFab();
    ensureScene();
  }
  function go(openArgs) {
    closeMap();
    const city = window.__emaJuniorCity;
    if (city?.open) city.open(...openArgs);
    else toast("شهر هنوز آماده نیست؛ چند لحظه بعد دوباره امتحان کن 🌟");
  }
  const goHome = () => go(["homeInterior"]);
  const goVenue = (kind) => go(["furnitureStore", { kind }]);
  const goFriend = (f) => {
    try {
      const known = JSON.parse(localStorage.getItem("ema.junior.friends.v1") || "[]");
      if (!known.includes(f.name)) {
        known.push(f.name);
        localStorage.setItem("ema.junior.friends.v1", JSON.stringify(known));
      }
    } catch { /* private mode */ }
    go(["furnitureStore", { visit: f }]);
  };
  const activate = (it) => {
    if (it.kind === "home") goHome();
    else if (it.kind === "friend") goFriend(FRIENDS[it.arg]);
    else if (it.kind === "venue") goVenue(it.arg);
    else if (it.kind === "empty") toast("زمین خالی 🌱 با کردیت و رشد در شهر باز می‌شود");
    else toast("این زمین قفل است 🔒 با رشد در شهر باز می‌شود");
  };

  for (const it of items) {
    const pin = el("button", "tmPin");
    pin.type = "button";
    pin.dataset.kind = it.kind;
    const bubble = el("span", "tmBubble");
    bubble.style.animationDelay = (it.n * .13) + "s";
    const label = el("span", "tmLabel");
    if (it.kind === "home") {
      pin.dataset.pin = "home"; bubble.textContent = "🏠"; label.textContent = "خانهٔ من";
      bubble.append(el("span", "tmStar", "★"));
      pin.setAttribute("aria-label", "خانهٔ من");
    } else if (it.kind === "friend") {
      const f = FRIENDS[it.arg];
      pin.dataset.pin = "friend-" + f.name; pin.dataset.friend = f.name; pin.dataset.level = f.level;
      bubble.textContent = f.name[0];
      bubble.style.background = `radial-gradient(circle at 35% 30%, ${shade(hex(f.look.top), 1.35)}, ${hex(f.look.top)})`;
      bubble.append(el("span", "tmStar", stars(f.level)));
      label.textContent = "خانهٔ " + f.name;
      pin.title = f.desc;
      pin.setAttribute("aria-label", "سر زدن به خانهٔ " + f.name);
    } else if (it.kind === "venue") {
      const st = VENUE_STYLE[it.arg];
      pin.dataset.pin = "venue-" + it.arg; pin.dataset.venue = it.arg;
      bubble.textContent = st.icon; label.textContent = st.label;
      pin.setAttribute("aria-label", "رفتن به " + st.label);
    } else if (it.kind === "empty") {
      pin.dataset.pin = "empty-" + it.n;
      bubble.textContent = "+🏠"; label.textContent = "زمین خالی";
      pin.setAttribute("aria-label", "زمین خالی");
    } else {
      pin.dataset.pin = "locked-" + it.n;
      bubble.textContent = "🔒"; label.textContent = "قفل";
      pin.setAttribute("aria-label", "زمین قفل");
    }
    pin.onclick = () => activate(it);
    pin.append(bubble, label);
    it.pinEl = pin;
    root.append(pin);
  }

  for (const f of FRIENDS) {
    const b = el("button", "", "🏠 " + f.name);
    b.type = "button";
    b.style.background = hex(f.look.top);
    b.dataset.pin = "friend-chip-" + f.name;
    b.onclick = () => goFriend(f);
    friendsRow.append(b);
  }
  barBtn("bHome", "🏠", "خانهٔ من", goHome);
  barBtn("bFriends", "👥", "دوستان", () => {
    friendsRow.hidden = !friendsRow.hidden;
    if (!friendsRow.hidden) {
      root.querySelectorAll('.tmPin[data-kind="friend"]').forEach((p) => {
        p.classList.remove("tmPulse"); void p.offsetWidth; p.classList.add("tmPulse");
      });
      toast("روی پین خانهٔ دوستت بزن تا بهش سر بزنی 👥");
    }
  });
  barBtn("bShop", "🛒", "فروشگاه", () => goVenue("shop"));
  barBtn("bClose", "✕", "بستن نقشه و برگشت به شهر", closeMap);
  zoomBtn("＋", "نزدیک‌تر", () => setZoom(zoomTarget * 1.3));
  zoomBtn("－", "دورتر", () => setZoom(zoomTarget / 1.3));
  zoomBtn("⌂", "نمای کامل شهر", () => { setZoom(1); target.set(0, 0, 1); });
  const weatherBtn = zoomBtn("🌤️", "آب‌وهوای شهر", () => cycleWeather());
  weatherBtn.dataset.pin = "weather";
  closeX.onclick = closeMap;
  fab.onclick = openMap;
  root.prepend(canvas, loading);
  root.append(top, toastEl, friendsRow, bar, zoomBar);
  document.body.append(fab, root);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) closeMap(); });

  /* FAB only in the city: hidden while a Sims scene / dialog is open */
  function syncFab() {
    const busy = !root.hidden || document.querySelector(".simsRoot") ||
      document.getElementById("popup")?.open;
    if (fab.hidden !== !!busy) fab.hidden = !!busy;
  }
  new MutationObserver(syncFab).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });
  setInterval(syncFab, 900);
  syncFab();
  try { window.emaJuniorLocalCredits?.onChange?.(refreshCredits); } catch { /* wallet absent */ }

  /* ================= 3D town scene ================= */
  let T = null, renderer = null, scene = null, camera = null, ray = null;
  let raf = 0, lastT = 0, building = false, meshCount = 0, resizeScene = null;
  let frameAcc = 0, frameCount = 0;
  const clickables = [], movers = [], clouds = [];
  let waterTex = null, updateNature = null, setWeatherFn = null, weatherMode = "sunny";
  const WEATHERS = ["sunny", "golden", "cloudy", "rain"];
  const WEATHER_FA = { sunny: "☀️ هوای آفتابی شهر", golden: "🌇 ساعت طلایی شهر",
                       cloudy: "☁️ هوای ابری شهر", rain: "🌧️ باران در شهر؛ جاده‌ها خیس شدند" };
  function cycleWeather() {
    weatherMode = WEATHERS[(WEATHERS.indexOf(weatherMode) + 1) % WEATHERS.length];
    root.dataset.weather = weatherMode;
    setWeatherFn?.(weatherMode);
    toast(WEATHER_FA[weatherMode]);
  }
  /* quality profiles: low / medium / high / ultra, adaptive on slow frames */
  const QUALITY = {
    low:    { pixelRatio: 1,    shadow: 1024 },
    medium: { pixelRatio: 1.35, shadow: 1536 },
    high:   { pixelRatio: 1.6,  shadow: 2048 },
    ultra:  { pixelRatio: 2,    shadow: 2048 },
  };
  function qualityProfile() {
    try {
      const saved = localStorage.getItem("ema.junior.quality.v1");
      if (QUALITY[saved]) return saved;
    } catch { /* private mode */ }
    const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    if (weak) return "low";
    return /Android|iPhone|iPad/i.test(navigator.userAgent) ? "medium" : "high";
  }
  let quality = qualityProfile();
  root.dataset.quality = quality;
  root.dataset.weather = weatherMode;
  const target = { x: 0, y: 0, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  let zoomTarget = 1, zoomNow = 1;
  const VIEW_H = 76; // ortho frustum height in world units at zoom 1
  function setZoom(z) { zoomTarget = Math.max(.72, Math.min(2.8, z)); }

  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  function ensureScene() {
    if (renderer) { resizeScene?.(); startLoop(); return; }
    if (building) return;
    building = true;
    loading.hidden = false;
    let tries = 0;
    const attempt = () => {
      if (root.hidden) { building = false; loading.hidden = true; return; }
      T = window.__EMA_THREE__;
      if (!T?.WebGLRenderer) {
        if (++tries < 60) { setTimeout(attempt, 150); return; }
        building = false;
        loading.textContent = "گرافیک سه‌بعدی هنوز آماده نیست؛ یک بار شهر را باز کن و دوباره بیا 🌟";
        root.dataset.renderer = "unavailable";
        return;
      }
      try {
        buildScene();
        root.dataset.renderer = "webgl-3d";
        loading.hidden = true;
        resizeScene?.(); startLoop();
      } catch (err) {
        console.error("town map 3d", err);
        root.dataset.renderer = "error";
        loading.textContent = "نقشهٔ سه‌بعدی روی این گوشی باز نشد؛ صفحه را در Chrome باز کن 🌟";
      }
      building = false;
    };
    attempt();
  }

  function buildScene() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(); stopLoop();
      root.dataset.renderer = "context-lost";
      loading.hidden = false;
      loading.textContent = "گرافیک شهر یک لحظه قطع شد؛ در حال برگشتن… 🌟";
    });
    canvas.addEventListener("webglcontextrestored", () => {
      root.dataset.renderer = "webgl-3d"; loading.hidden = true;
      if (!root.hidden) { resizeScene?.(); startLoop(); }
    });

    scene = new T.Scene();
    scene.background = new T.Color(0x9fd3ee);
    scene.fog = new T.Fog(0xbfe2f2, 235, 430);
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 420);
    ray = new T.Raycaster();

    const hemi = new T.HemisphereLight(0xeaf6ff, 0x7fae5f, 1.05); scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff0d0, 2.5);
    sun.position.set(-55, 85, 45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
    sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
    sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = .06;
    scene.add(sun);
    const fill = new T.DirectionalLight(0xd6ecff, .5);
    fill.position.set(60, 40, -50); scene.add(fill);

    /* ----- shared materials / geometries ----- */
    const matCache = new Map(), geoCache = new Map();
    const M = (c, r = .85, extra = {}) => {
      const k = c + "|" + r + "|" + (extra.flatShading ? 1 : 0) + "|" + (extra.emissive || 0);
      if (!matCache.has(k)) matCache.set(k, new T.MeshStandardMaterial({ color: c, roughness: r, ...extra }));
      return matCache.get(k);
    };
    const boxGeo = (w, h, d) => {
      const k = `b${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)}`;
      if (!geoCache.has(k)) geoCache.set(k, new T.BoxGeometry(w, h, d));
      return geoCache.get(k);
    };
    const sphGeo = (r) => {
      const k = "s" + r.toFixed(2);
      if (!geoCache.has(k)) geoCache.set(k, new T.IcosahedronGeometry(r, 1));
      return geoCache.get(k);
    };
    function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
      const o = new T.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = cast; o.receiveShadow = true;
      parent.add(o); meshCount++;
      return o;
    }
    const box = (p, w, h, d, m, x, y, z, cast = true) => add(p, boxGeo(w, h, d), m, x, y, z, cast);
    const sph = (p, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const o = add(p, sphGeo(r), m, x, y, z); o.scale.set(sx, sy, sz); return o;
    };
    const cyl = (p, rt, rb, h, m, x, y, z, seg = 14) =>
      add(p, new T.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
    const cone = (p, r, h, m, x, y, z, seg = 12) =>
      add(p, new T.ConeGeometry(r, h, seg), m, x, y, z);

    /* ----- procedural canvas textures ----- */
    function canvasTex(w, h, draw, rx = 1, ry = 1) {
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      draw(cv.getContext("2d"), w, h);
      const t = new T.CanvasTexture(cv);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry);
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      return t;
    }
    const grassTex = canvasTex(256, 256, (c) => {
      c.fillStyle = "#79b84f"; c.fillRect(0, 0, 256, 256);
      c.fillStyle = "rgba(255,255,255,.06)"; c.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = ["#6cab45", "#8ac963", "#5f9e3e", "#97d171"][i % 4];
        c.fillRect(rnd() * 256, rnd() * 256, 2, 3 + rnd() * 4);
      }
    }, 30, 20);
    const lawnTex = canvasTex(256, 256, (c) => {
      c.fillStyle = "#86c45a"; c.fillRect(0, 0, 256, 256);
      c.fillStyle = "rgba(255,255,255,.09)";
      for (let i = 0; i < 4; i += 2) c.fillRect(i * 64, 0, 64, 256);
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = ["#76b34c", "#95d16a", "#6aa844"][i % 3];
        c.fillRect(rnd() * 256, rnd() * 256, 2, 3 + rnd() * 3);
      }
    }, 2, 2);
    const asphaltTex = canvasTex(256, 128, (c) => {
      c.fillStyle = "#4c5157"; c.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 1600; i++) {
        c.fillStyle = ["#565c63", "#43484e", "#5f666e"][i % 3];
        c.fillRect(rnd() * 256, rnd() * 128, 2, 2);
      }
      c.fillStyle = "#f4f4ee"; c.fillRect(0, 5, 256, 4); c.fillRect(0, 119, 256, 4);
      c.fillStyle = "#f2c94c"; c.fillRect(14, 61, 62, 6); c.fillRect(142, 61, 62, 6);
    }, 10, 1);
    const walkTex = canvasTex(128, 128, (c) => {
      c.fillStyle = "#d9d4c6"; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = "#b9b2a0"; c.lineWidth = 3;
      c.strokeRect(0, 0, 64, 64); c.strokeRect(64, 0, 64, 64);
      c.strokeRect(0, 64, 64, 64); c.strokeRect(64, 64, 64, 64);
      for (let i = 0; i < 500; i++) { c.fillStyle = "rgba(120,110,90,.18)"; c.fillRect(rnd() * 128, rnd() * 128, 2, 2); }
    }, 16, 1);
    const shingleTex = canvasTex(128, 128, (c) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = "rgba(0,0,0,.20)"; c.lineWidth = 3;
      for (let y = 0; y <= 128; y += 21) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); }
      for (let r = 0; r < 6; r++) for (let x = (r % 2) * 16; x <= 128; x += 32) {
        c.beginPath(); c.moveTo(x, r * 21); c.lineTo(x, r * 21 + 21); c.stroke();
      }
    }, 3, 2);
    const stuccoTex = canvasTex(128, 128, (c) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) { c.fillStyle = "rgba(90,80,60,.07)"; c.fillRect(rnd() * 128, rnd() * 128, 2, 2); }
    }, 2, 1);
    waterTex = canvasTex(256, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#57bde6"); g.addColorStop(1, "#2e8fc4");
      c.fillStyle = g; c.fillRect(0, 0, 256, 128);
      c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2.4;
      for (let i = 0; i < 26; i++) {
        const y = rnd() * 128, x = rnd() * 220;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 4, x + 30, y); c.stroke();
      }
    }, 8, 1);
    const texMat = (tex, r = .95) => new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: .35, roughness: r });
    const wallMat = (c) => new T.MeshStandardMaterial({ color: c, map: stuccoTex, bumpMap: stuccoTex, bumpScale: .18, roughness: .92 });
    const roofMat = (c) => new T.MeshStandardMaterial({ color: c, map: shingleTex, bumpMap: shingleTex, bumpScale: .4, roughness: .88 });
    const glassMat = new T.MeshPhysicalMaterial({ color: 0xa8d8ee, roughness: .08, metalness: .1, envMapIntensity: 1.2 });
    const glassWarm = new T.MeshStandardMaterial({ color: 0xffe2a0, roughness: .3, emissive: 0xffc46b, emissiveIntensity: .35 });
    const signMat = (text, bg) => {
      const tex = canvasTex(512, 112, (c) => {
        c.fillStyle = bg; c.fillRect(0, 0, 512, 112);
        c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 5; c.strokeRect(8, 8, 496, 96);
        c.fillStyle = "#ffffff"; c.font = "800 52px Vazirmatn, Tahoma, sans-serif";
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(text, 256, 60);
      });
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      return new T.MeshStandardMaterial({ map: tex, roughness: .6 });
    };
    const stripeMat = (color) => {
      const tex = canvasTex(128, 64, (c) => {
        for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#ffffff" : color; c.fillRect(i * 16, 0, 16, 64); }
      }, 2, 1);
      return new T.MeshStandardMaterial({ map: tex, roughness: .8, side: T.DoubleSide });
    };

    const world = new T.Group(); scene.add(world);

    /* ----- ground, roads, sidewalks ----- */
    const ground = add(world, new T.PlaneGeometry(260, 190), texMat(grassTex, 1), 0, -.05, 2, false);
    ground.rotation.x = -Math.PI / 2;
    const roadMats = [];
    const roadH = (z) => {
      const rm = texMat(asphaltTex, .96); roadMats.push(rm);
      const r = add(world, new T.PlaneGeometry(176, 7), rm, 0, .02, z, false);
      r.rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) {
        const w = add(world, new T.PlaneGeometry(176, 1.7), texMat(walkTex, .95), 0, .045, z + s * 4.35, false);
        w.rotation.x = -Math.PI / 2;
      }
    };
    const roadV = (x) => {
      const tex = asphaltTex.clone(); tex.needsUpdate = true; tex.repeat.set(5, 1);
      const rm = texMat(tex, .96); roadMats.push(rm);
      const r = add(world, new T.PlaneGeometry(76, 7), rm, x, .025, 0, false);
      r.rotation.x = -Math.PI / 2; r.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        const w = add(world, new T.PlaneGeometry(76, 1.7), texMat(walkTex, .95), x + s * 4.35, .05, 0, false);
        w.rotation.x = -Math.PI / 2; w.rotation.z = Math.PI / 2;
      }
    };
    roadH(-10); roadH(10); roadH(-30.5);
    roadV(-34); roadV(0); roadV(34); roadV(-72.5); roadV(72.5);
    // crosswalks
    const zebra = M(0xf6f6f0, .9);
    for (const x of [-34, 0, 34]) for (const z of [-10, 10]) {
      for (let i = 0; i < 5; i++) {
        box(world, 3.4, .03, .62, zebra, x - 5.6, .06, z - 2.4 + i * 1.2, false);
        box(world, 3.4, .03, .62, zebra, x + 5.6, .06, z - 2.4 + i * 1.2, false);
        box(world, .62, .03, 3.4, zebra, x - 2.4 + i * 1.2, .06, z - 5.6, false);
        box(world, .62, .03, 3.4, zebra, x - 2.4 + i * 1.2, .06, z + 5.6, false);
      }
    }

    /* ----- nature helpers ----- */
    const contactTex = canvasTex(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, "rgba(20,40,20,.55)"); g.addColorStop(.65, "rgba(20,40,20,.28)");
      g.addColorStop(1, "rgba(20,40,20,0)");
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    });
    contactTex.wrapS = contactTex.wrapT = T.ClampToEdgeWrapping;
    const contactMat = new T.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false });
    function contact(parent, x, z, w, d, y = .37) {
      const o = add(parent, new T.PlaneGeometry(w, d), contactMat, x, y, z, false);
      o.rotation.x = -Math.PI / 2; o.receiveShadow = false; o.renderOrder = 1;
      return o;
    }
    const trunkM = M(0x6b4a2f, .95);
    const leafM = [M(0x4c9a52, .95, { flatShading: true }), M(0x3d8a45, .95, { flatShading: true }),
                   M(0x5cab60, .95, { flatShading: true }), M(0x2e7d4f, .95, { flatShading: true })];
    const blossomM = M(0xf2aec4, .95, { flatShading: true });
    const autumnM = [M(0xe08a3c, .95, { flatShading: true }), M(0xd96f2e, .95, { flatShading: true })];
    function tree(parent, x, z, s = 1, kind = "round") {
      const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
      contact(g, 0, 0, 4.6, 4.6, .36);
      if (kind === "pine") {
        cyl(g, .16, .24, 1.6, trunkM, 0, .8, 0, 8);
        cone(g, 1.5, 3.2, leafM[3], 0, 3.1, 0, 10);
        cone(g, 1.1, 2.6, leafM[1], 0, 4.7, 0, 10);
        cone(g, .7, 1.9, leafM[0], 0, 6.1, 0, 10);
      } else if (kind === "palm") {
        const trunk = cyl(g, .14, .2, 4.6, M(0x9a7a52, .95), 0, 2.3, 0, 8);
        trunk.rotation.z = .1;
        for (let i = 0; i < 7; i++) {
          const leaf = sph(g, 1, leafM[0], Math.cos(i * .9) * 1.5, 4.9 - Math.abs(Math.sin(i)) * .3, Math.sin(i * .9) * 1.5, 1.7, .16, .42);
          leaf.rotation.y = -i * .9; leaf.rotation.z = -.35;
        }
        sph(g, .32, M(0x8a6a45, .9), .2, 4.55, 0);
      } else {
        cyl(g, .17, .27, 2.1, trunkM, 0, 1.05, 0, 8);
        const cols = kind === "blossom" ? [blossomM, blossomM, M(0xf8cdd9, .95, { flatShading: true })]
          : kind === "autumn" ? [autumnM[0], autumnM[1], M(0xeaa84f, .95, { flatShading: true })] : leafM;
        sph(g, 1.65, cols[0], 0, 3.6, 0, 1, .92, 1);
        sph(g, 1.15, cols[1], -1.05, 2.9, .35);
        sph(g, 1.05, cols[2 % cols.length], 1.05, 3.0, -.3);
        sph(g, .9, cols[1], .25, 4.55, .45);
        if (kind === "round" && rnd() > .55) // fruit dots
          for (let i = 0; i < 5; i++)
            sph(g, .14, M(0xe8862e, .6), (rnd() - .5) * 2.6, 3 + rnd() * 1.6, 1.1 + rnd() * .5);
      }
      return g;
    }
    const flowerCols = [0xe85d75, 0xf2c94c, 0xffffff, 0xb45ce0, 0xf28c28];
    function flowerBed(parent, x, z, w, alongX = true) {
      box(parent, alongX ? w : .9, .34, alongX ? .9 : w, M(0x5b4632, 1), x, .17, z);
      const n = Math.max(3, Math.floor(w / 1.25));
      for (let i = 0; i < n; i++) {
        const t = -w / 2 + (i + .5) * (w / n);
        const fx = alongX ? x + t : x + (rnd() - .5) * .4;
        const fz = alongX ? z + (rnd() - .5) * .4 : z + t;
        sph(parent, .3, leafM[i % 4], fx, .48, fz, 1, .72, 1);
        sph(parent, .15, M(flowerCols[i % flowerCols.length], .7), fx + .1, .74, fz + .08);
      }
    }
    function hedge(parent, x, z, w, alongX = true) {
      const h = box(parent, alongX ? w : .8, .95, alongX ? .8 : w, leafM[3], x, .48, z);
      sph(parent, .5, leafM[1], x + (alongX ? -w / 2 + .4 : 0), .95, z + (alongX ? 0 : -w / 2 + .4), 1, .7, 1);
      sph(parent, .5, leafM[0], x + (alongX ? w / 2 - .4 : 0), .95, z + (alongX ? 0 : w / 2 - .4), 1, .7, 1);
      return h;
    }
    function lamp(parent, x, z) {
      cyl(parent, .07, .1, 3.6, M(0x37424a, .6), x, 1.8, z, 8);
      sph(parent, .24, new T.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffd98a, emissiveIntensity: .55, roughness: .4 }), x, 3.75, z);
      cone(parent, .42, .34, M(0x37424a, .6), x, 4.05, z, 10);
    }
    function bench(parent, x, z, ry = 0) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
      const wood = M(0xa8733f, .85);
      for (const dz of [-.28, 0, .28]) box(g, 2.2, .09, .24, wood, 0, .58, dz);
      for (const dy of [.95, 1.25]) box(g, 2.2, .2, .07, wood, 0, dy, -.42);
      for (const s of [-1, 1]) { box(g, .12, .58, .8, M(0x37424a, .6), s * .95, .29, 0); box(g, .12, 1.35, .1, M(0x37424a, .6), s * .95, .67, -.42); }
      return g;
    }

    /* ----- building parts ----- */
    function prism(parent, w, h, d, m, x, y, z) {
      const shape = new T.Shape();
      shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
      geo.translate(0, 0, -d / 2);
      return add(parent, geo, m, x, y, z);
    }
    function hipRoof(parent, w, h, d, m, x, y, z) {
      const s = Math.max(w, d);
      const roof = add(parent, new T.ConeGeometry(s / Math.SQRT2, h, 4), m, x, y + h / 2, z);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / s, 1, d / s);
      box(parent, w + .5, .32, d + .5, m, x, y + .05, z); // eaves slab
      return roof;
    }
    function windowUnit(parent, x, y, z, ry = 0, w = 1.15, h = 1.5, warm = false) {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
      box(g, w + .18, h + .18, .1, M(0xffffff, .7), 0, 0, 0);
      box(g, w, h, .13, warm ? glassWarm : glassMat, 0, 0, .015, false);
      box(g, .07, h, .15, M(0xffffff, .7), 0, 0, .02, false);
      box(g, w + .34, .12, .3, M(0xf0ead8, .8), 0, -h / 2 - .12, .06);
      return g;
    }
    function doorUnit(parent, x, z, color, w = 1.5, h = 2.7) {
      const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
      box(g, w + .3, h + .22, .16, M(0xffffff, .75), 0, (h + .22) / 2, 0);
      box(g, w, h, .2, M(color, .65), 0, h / 2, .03);
      box(g, w * .62, h * .34, .22, glassMat, 0, h * .72, .05, false);
      sph(g, .09, M(0xf2c94c, .35, { metalness: .7 }), w / 2 - .22, h * .46, .18);
      box(g, w + .9, .18, .8, M(0xd9d4c6, .9), 0, .09, .45);
      box(g, w + 1.5, .12, 1.15, M(0xe4ddcb, .9), 0, .03, .62, false);
      return g;
    }
    function awning(parent, x, y, z, w, color) {
      const a = box(parent, w, .09, 1.9, stripeMat(color), x, y, z);
      a.rotation.x = .42;
      const edge = box(parent, w, .42, .07, stripeMat(color), x, y - .42, z + .88);
      return a;
    }
    function signBand(parent, x, y, z, w, text, bg) {
      box(parent, w, 1.05, .34, M(0xffffff, .7), x, y, z);
      const face = add(parent, new T.PlaneGeometry(w - .25, .88), signMat(text, bg), x, y, z + .19, false);
      return face;
    }
    function car(parent, x, z, color, ry = 0, opts = {}) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
      contact(g, 0, 0, 3.4, 5.8, .09);
      const paint = new T.MeshPhysicalMaterial({ color, roughness: .25, metalness: .08, clearcoat: .8, clearcoatRoughness: .2 });
      box(g, 1.85, .58, 4.3, paint, 0, .58, 0);
      sph(g, 1, paint, 0, .6, 2.0, .9, .36, .55);
      sph(g, 1, paint, 0, .64, -2.0, .92, .4, .52);
      const cabin = sph(g, 1, glassMat, 0, 1.06, -.2, .8, .5, 1.3); cabin.castShadow = false;
      sph(g, 1, paint, 0, 1.38, -.24, .78, .17, 1.05);
      for (const s of [-1, 1]) {
        box(g, .07, .5, .1, paint, s * .8, 1.05, .82);
        box(g, .07, .5, .1, paint, s * .8, 1.05, -1.18);
        sph(g, .14, new T.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffdf8a, emissiveIntensity: .8, roughness: .2 }),
          s * .6, .7, 2.42, 1.3, .75, .5);
        box(g, .44, .12, .06, M(0xc22e35, .3, { emissive: 0x8f1016, emissiveIntensity: .6 }), s * .57, .78, -2.42);
        box(g, .22, .14, .07, paint, s * 1.02, 1.1, .9);
        for (const zz of [1.45, -1.45]) {
          const wheel = cyl(g, .37, .37, .26, M(0x1c1e22, .92), s * .88, .37, zz, 18);
          wheel.rotation.z = Math.PI / 2;
          const hub = cyl(g, .19, .19, .28, M(0xd7dde2, .25, { metalness: .8 }), s * .88, .37, zz, 14);
          hub.rotation.z = Math.PI / 2;
        }
      }
      box(g, .66, .18, .04, M(0xffffff, .6), 0, .44, 2.5, false);
      if (opts.police) {
        box(g, 1.9, .3, 4.34, M(0xffffff, .5), 0, .82, 0);
        box(g, .52, .16, .34, M(0xff2a2a, .3, { emissive: 0xff0000, emissiveIntensity: 1.6 }), -.3, 1.62, -.24);
        box(g, .52, .16, .34, M(0x2266ff, .3, { emissive: 0x0044ff, emissiveIntensity: 1.6 }), .3, 1.62, -.24);
      }
      if (opts.ambulance) {
        box(g, 1.92, 1.15, 2.7, M(0xffffff, .5), 0, 1.12, -1.05);
        box(g, 1.94, .24, 4.34, M(0xd63a3a, .45), 0, .64, 0);
        for (const s of [-1, 1]) {
          box(g, .05, .72, .24, M(0xd63a3a, .45), s * .98, 1.2, -1.05);
          box(g, .05, .24, .72, M(0xd63a3a, .45), s * .98, 1.2, -1.05);
        }
      }
      return g;
    }
    function person(parent, x, z, shirt, pants, ry = 0, s = 1) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
      sph(g, .3, M(shirt, .85), 0, 1.05, 0, .8, 1.18, .56);
      sph(g, .21, M(0xe8b48c, .7), 0, 1.64, 0);
      sph(g, .215, M(0x3a2a1c, .95), 0, 1.72, -.03, 1, .72, 1);
      for (const sd of [-1, 1]) {
        cyl(g, .07, .06, .62, M(shirt, .85), sd * .32, 1.02, 0, 8);
        cyl(g, .09, .075, .74, M(pants, .9), sd * .13, .4, 0, 8);
        box(g, .14, .08, .3, M(0xffffff, .7), sd * .13, .04, .06);
      }
      return g;
    }
    function stall(parent, x, z, canopyColor) {
      const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
      box(g, 3.4, 1.05, 1.5, M(0x8a5a33, .9), 0, .55, 0);
      box(g, 3.6, .12, 1.7, M(0xa8733f, .85), 0, 1.13, 0);
      const fruit = [0xe8452e, 0xf28c28, 0x7ac74f, 0xe85d75, 0xf2c94c];
      for (let i = 0; i < 5; i++) {
        box(g, .58, .3, .9, M(0xb98a4f, .9), -1.3 + i * .65, 1.32, .18);
        for (let j = 0; j < 4; j++)
          sph(g, .15, M(fruit[(i + j) % 5], .55), -1.45 + i * .65 + (j % 2) * .3, 1.55, .02 + Math.floor(j / 2) * .32);
      }
      for (const sx of [-1.65, 1.65]) for (const sz of [-.8, .8])
        cyl(g, .06, .06, 2.9, trunkM, sx, 1.45, sz, 8);
      const roof = prism(g, 4.1, 1.0, 2.3, stripeMat(canopyColor), 0, 2.85, 0);
      roof.rotation.y = Math.PI / 2;
      person(g, .7, -1.35, 0xffffff, 0xc23b4e, 0, .95);
      return g;
    }

    /* ----- plots + buildings ----- */
    function plotBase(it, tint = 0xffffff) {
      const g = new T.Group(); g.position.set(it.x, 0, it.z); world.add(g);
      const lawn = box(g, 15.8, .34, 17.4, new T.MeshStandardMaterial({ map: lawnTex, color: tint, roughness: 1 }), 0, .17, 0, false);
      box(g, 16.3, .2, 17.9, M(0xd9d4c6, .95), 0, .05, 0, false); // stone border
      return g;
    }
    function yardDress(g, it, opts = {}) {
      // front path + hedges + flowers + tree(s), varied per plot
      const path = box(g, 2.1, .09, 6.4, texMat(walkTex, .95), opts.pathX || 0, .38, 5.6, false);
      hedge(g, -4.6, 8.15, 6.2); hedge(g, 4.6, 8.15, 6.2);
      flowerBed(g, -4.4, 7.2, 5.6); flowerBed(g, 4.4, 7.2, 5.6);
      const kinds = ["round", "blossom", "pine", "autumn", "round", "palm"];
      tree(g, -6.4, 5.4, .92, kinds[it.n % kinds.length]);
      if (it.n % 2 === 0) tree(g, 6.5, 4.6, .8, kinds[(it.n + 3) % kinds.length]);
      if (opts.mailbox) {
        cyl(g, .06, .06, 1.05, trunkM, 1.9, .85, 7.9, 8);
        box(g, .72, .4, .46, M(0x2e7d74, .65), 1.9, 1.55, 7.9);
        const top = cyl(g, .23, .23, .72, M(0x35907f, .65), 1.9, 1.75, 7.9, 12);
        top.rotation.z = Math.PI / 2;
        box(g, .06, .34, .06, M(0xc23b4e, .6), 2.32, 1.8, 7.9);
      }
      lamp(g, -7.1, 8.2);
      return path;
    }
    function houseBuilding(it, st, big) {
      const g = plotBase(it);
      const w = big ? 10.6 : 9.2, d = 8.4, h = big ? 6.4 : 4.6, bz = -2.2;
      contact(g, 0, bz, w + 4.5, d + 4.5);
      box(g, w + .7, .5, d + .7, M(0xd9d4c6, .95), 0, .55, bz, false); // foundation
      box(g, w, h, d, wallMat(st.wall), 0, .8 + h / 2, bz);
      // corner quoins + floor band
      for (const sx of [-1, 1]) box(g, .5, h, .5, M(0xffffff, .85), sx * (w / 2 - .1), .8 + h / 2, bz + d / 2 - .1);
      if (big) box(g, w + .24, .34, d + .24, M(0xffffff, .85), 0, .8 + h / 2, bz);
      prism(g, w + 1.3, big ? 3.1 : 2.7, d + 1.2, roofMat(st.roof), 0, .8 + h, bz);
      box(g, w + 1.5, .3, .5, roofMat(st.roof), 0, .8 + h + (big ? 3.05 : 2.65), bz); // ridge
      box(g, .85, 2.0, .85, M(0x9a8a7a, .9), w * .28, .8 + h + 2.2, bz - .8); // chimney
      box(g, 1.05, .3, 1.05, M(0x7d6f5e, .9), w * .28, .8 + h + 3.25, bz - .8);
      const front = bz + d / 2;
      doorUnit(g, 0, front + .05, st.roof);
      const porch = box(g, 4.6, .16, 2.0, roofMat(st.roof), 0, 3.55, front + 1.0);
      porch.rotation.x = .18;
      for (const s of [-1, 1]) cyl(g, .11, .13, 3.3, M(0xffffff, .8), s * 2.05, 1.95, front + 1.75, 10);
      windowUnit(g, -w * .32, 2.6, front + .06, 0, 1.3, 1.6, it.n % 3 === 0);
      windowUnit(g, w * .32, 2.6, front + .06, 0, 1.3, 1.6);
      if (big) {
        windowUnit(g, -w * .32, 5.6, front + .06);
        windowUnit(g, 0, 5.6, front + .06, 0, 1.3, 1.5, true);
        windowUnit(g, w * .32, 5.6, front + .06);
      }
      windowUnit(g, w / 2 + .06, 2.6, bz + 1.6, Math.PI / 2);
      windowUnit(g, w / 2 + .06, 2.6, bz - 1.8, Math.PI / 2, 1.15, 1.5, true);
      windowUnit(g, -w / 2 - .06, 2.6, bz + .4, -Math.PI / 2);
      // garage / driveway for some houses
      if (it.n % 2 === 1) {
        const gx = -6.1;
        box(g, 3.6, .09, 8.6, M(0xcac2ae, .95), gx, .38, 3.4, false);
        box(g, 4.0, 3.0, 4.6, wallMat(st.wall), gx, 2.1, -3.4);
        hipRoof(g, 4.7, 1.5, 5.3, roofMat(st.roof), gx, 3.6, -3.4);
        box(g, 3.0, 2.4, .16, M(0xe8e2d2, .8), gx, 1.75, -1.05);
        for (let i = 0; i < 4; i++) box(g, 3.0, .07, .2, M(0xb9b2a0, .8), gx, .95 + i * .55, -1.02, false);
        car(g, gx, 3.6, [0xd64545, 0x2e6da8, 0x7ac74f, 0xf2b134][it.n % 4], 0);
      }
      yardDress(g, it, { mailbox: true });
      it.pinH = .8 + h + (big ? 3.4 : 3.0) + .7;
      return g;
    }
    function venueBuilding(it, st) {
      const g = plotBase(it);
      const w = 11.4, d = 8.8, h = st.h, bz = -2.4, front = bz + d / 2;
      contact(g, 0, bz, w + 5, d + 5);
      box(g, w + 1.6, .5, d + 2.6, texMat(walkTex, .95), 0, .5, bz + .6, false); // plaza
      box(g, w, h, d, wallMat(st.wall), 0, .75 + h / 2, bz);
      for (const sx of [-1, 1]) box(g, .55, h, .55, M(0xffffff, .85), sx * (w / 2 - .12), .75 + h / 2, front - .12);
      box(g, w + .3, .4, d + .3, M(0xffffff, .85), 0, .75 + h - .2, bz); // cornice
      if (st.gable) prism(g, w + 1.4, 3.0, d + 1.3, roofMat(st.roof), 0, .75 + h, bz);
      else hipRoof(g, w + 1.5, 2.7, d + 1.4, roofMat(st.roof), 0, .75 + h, bz);
      signBand(g, 0, .75 + h - 1.15, front + .12, Math.min(8.6, 2.2 + st.label.length * .62), st.label, st.sign);
      if (st.dome) {
        cyl(g, 2.5, 2.8, 1.1, M(0xffffff, .8), 0, .75 + h + 2.2, bz, 20);
        const dome = sph(g, 2.45, M(0x2e9db8, .45, { metalness: .25 }), 0, .75 + h + 2.7, bz, 1, .82, 1);
        cone(g, .5, 1.7, M(0xf2c94c, .4, { metalness: .6 }), 0, .75 + h + 5.2, bz, 12);
        sph(g, .3, M(0xf2c94c, .4, { metalness: .6 }), 0, .75 + h + 6.15, bz);
      }
      if (st.tower) {
        box(g, 2.3, 4.6, 2.3, wallMat(st.wall), -w / 2 + 1.2, .75 + h + 1.6, front - 1.2);
        cone(g, 2.0, 2.2, roofMat(st.roof), -w / 2 + 1.2, .75 + h + 5.0, front - 1.2, 4).rotation.y = Math.PI / 4;
        const clock = cyl(g, .78, .78, .16, M(0xffffff, .6), -w / 2 + 1.2, .75 + h + 2.9, front - .02, 24);
        clock.rotation.x = Math.PI / 2;
        box(g, .09, .58, .06, M(0x2b2f36, .6), -w / 2 + 1.2, .75 + h + 3.05, front + .09, false);
        const hand = box(g, .5, .09, .06, M(0x2b2f36, .6), -w / 2 + 1.42, .75 + h + 2.9, front + .09, false);
      }
      if (st.cross) {
        const cy = .75 + h + 1.5;
        box(g, .62, 2.1, .4, M(st.cross, .55), w / 2 - 1.5, cy, front - .6);
        box(g, 1.6, .62, .4, M(st.cross, .55), w / 2 - 1.5, cy + .25, front - .6);
      }
      if (st.cols) {
        for (const dx of [-4.4, -2.2, 2.2, 4.4]) {
          cyl(g, .34, .4, h - 1.6, M(0xffffff, .75), dx, .75 + (h - 1.6) / 2, front + 1.15, 14);
          box(g, .95, .32, .95, M(0xffffff, .75), dx, .75 + h - 1.45, front + 1.15);
          box(g, .95, .3, .95, M(0xf0ead8, .8), dx, .9, front + 1.15);
        }
        prism(g, w + .6, 1.5, 2.2, roofMat(st.roof), 0, .75 + h - 1.3, front + 1.15);
        box(g, w + .8, .34, 2.5, M(0xffffff, .8), 0, .75 + h - 1.45, front + 1.15);
      }
      if (st.glassFront) {
        box(g, w - 2.2, 3.1, .18, glassMat, 0, 2.45, front + .1, false);
        for (let i = 0; i < 6; i++) box(g, .14, 3.1, .22, M(0x2b2f36, .55), -w / 2 + 1.6 + i * ((w - 3.2) / 5), 2.45, front + .12, false);
        box(g, w - 2.2, .16, .22, M(0x2b2f36, .55), 0, 4.05, front + .12, false);
      }
      if (st.roller) {
        box(g, 4.6, 3.4, .2, M(0x9fb4c4, .55, { metalness: .35 }), -2.2, 2.45, front + .08);
        for (let i = 0; i < 6; i++) box(g, 4.6, .09, .24, M(0x7d95a8, .55), -2.2, 1.05 + i * .56, front + .1, false);
        for (let i = 0; i < 3; i++) {
          const tyre = add(g, new T.TorusGeometry(.52, .22, 10, 20), M(0x1c1e22, .92), 5.6, .55 + i * .48, 3.4);
          tyre.rotation.x = Math.PI / 2;
        }
        const broken = car(g, 3.4, 4.6, 0xb84a5e, .5);
        const hood = box(broken, 1.5, .07, 1.1, M(0xb84a5e, .5), 0, 1.15, 1.75);
        hood.rotation.x = -.7;
        person(g, 5.2, 5.6, 0x2e6da8, 0x3c4652, -.6);
      }
      // windows: two rows unless glass front
      const rows = h > 6.2 ? [2.7, 5.1] : [2.8];
      for (const wy of rows) for (const dx of [-4.3, -2.5, 2.5, 4.3]) {
        if (st.glassFront && wy < 4) continue;
        if (st.roller && wy < 4 && dx < 0) continue;
        windowUnit(g, dx, wy, front + .06, 0, 1.15, 1.45, (dx + wy) % 3 < 1);
      }
      windowUnit(g, w / 2 + .06, 3.0, bz + 1.8, Math.PI / 2);
      windowUnit(g, w / 2 + .06, 3.0, bz - 1.9, Math.PI / 2, 1.15, 1.45, true);
      windowUnit(g, -w / 2 - .06, 3.0, bz + .2, -Math.PI / 2);
      if (!st.glassFront) doorUnit(g, st.roller ? 3.4 : 0, front + .05, st.roof, 1.7, 3.0);
      else doorUnit(g, 0, front + .16, 0x2b2f36, 1.8, 3.1);
      if (st.awning) awning(g, 0, 4.35, front + .95, 6.4, st.awning);
      if (st.terrace) {
        for (const dx of [-4.2, 4.2]) {
          cyl(g, .09, .09, 2.5, trunkM, dx, 1.6, 5.6, 8);
          cone(g, 1.75, .8, stripeMat("#c96f4a"), dx, 3.05, 5.6, 12);
          cyl(g, .85, .85, .1, M(0xffffff, .7), dx, 1.25, 5.6, 18);
          cyl(g, .07, .07, .9, M(0x37424a, .6), dx, .8, 5.6, 8);
          bench(g, dx - 1.35, 5.6, Math.PI / 2); bench(g, dx + 1.35, 5.6, -Math.PI / 2);
        }
        person(g, -4.2, 6.9, 0xe85d75, 0x4a3b52, Math.PI, .92);
      }
      if (st.stall) { stall(g, -4.3, 5.2, "#37424a"); stall(g, 4.3, 5.2, "#c96f2e"); }
      if (st.cone) {
        const g2 = new T.Group(); g2.position.set(5.9, 0, 4.6); g.add(g2);
        cyl(g2, .09, .11, 1.1, trunkM, 0, .55, 0, 8);
        const wafer = cone(g2, .62, 1.7, M(0xd9a05b, .8), 0, 1.95, 0, 14);
        wafer.rotation.x = Math.PI;
        sph(g2, .72, M(0xf7a8b8, .6), 0, 3.05, 0);
        sph(g2, .2, M(0xc22e35, .5), 0, 3.75, 0);
      }
      if (it.arg === "hospital") car(g, 4.6, 5.4, 0xffffff, Math.PI / 2, { ambulance: 1 });
      if (it.arg === "bank") {
        box(g, 1.1, 2.1, .8, M(0x147d74, .55), 6.2, 1.4, 3.2);
        box(g, .8, .7, .1, glassMat, 6.2, 1.95, 3.65, false);
        sph(g, .55, M(0xf2c94c, .35, { metalness: .65 }), -6.2, 2.6, 3.4, 1, 1, .28);
        cyl(g, .08, .08, 2.2, trunkM, -6.2, 1.1, 3.4, 8);
      }
      if (it.arg === "school") { // little playground
        const slide = box(g, .9, .14, 3.4, M(0xe85d75, .55), 6.0, 1.35, 4.4);
        slide.rotation.x = .62;
        box(g, .9, 2.3, .16, M(0xf2c94c, .6), 6.0, 1.5, 3.0);
        for (let i = 0; i < 4; i++) box(g, .8, .09, .3, M(0x2e6da8, .6), 6.0, .6 + i * .55, 2.85, false);
        person(g, -5.6, 5.8, 0xf2b134, 0x2e6da8, .4, .78);
        person(g, -4.4, 6.4, 0x2e9db8, 0x4a3b52, -.5, .78);
      }
      if (it.arg === "library") {
        box(g, 1.7, 2.3, .24, M(0x8a5a33, .85), -6.3, 1.5, 3.6);
        const cols = [0xd64545, 0x2e6da8, 0x7ac74f, 0xf2c94c, 0xb45ce0];
        for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++)
          box(g, .24, .58, .3, M(cols[(r + i) % 5], .7), -6.85 + i * .28, .95 + r * .68, 3.72, false);
      }
      if (it.arg === "gym") {
        for (const dx of [-5.9, 5.9]) {
          cyl(g, .07, .07, 1.5, M(0x2b2f36, .55), dx, .95, 4.8, 8).rotation.z = Math.PI / 2;
          for (const s of [-1, 1]) cyl(g, .42, .42, .22, M(0x2b2f36, .7), dx + s * .72, .95, 4.8, 18).rotation.z = Math.PI / 2;
        }
        person(g, 0, 6.2, 0xe8734a, 0x2b2f36, Math.PI, 1.02);
      }
      yardDress(g, it, {});
      it.pinH = .75 + h + (st.dome ? 6.6 : st.tower ? 6.4 : 3.4) + .6;
      return g;
    }
    function emptyLot(it, locked) {
      const g = plotBase(it, locked ? 0xb9c9a8 : 0xffffff);
      tree(g, -4.6, -3.4, 1.05, locked ? "pine" : "autumn");
      tree(g, 4.8, -4.2, .9, locked ? "round" : "blossom");
      tree(g, 5.6, 3.8, .78, "round");
      flowerBed(g, -3.4, 6.8, 6.4);
      if (locked) {
        // neat wooden fence all round
        const fm = M(0x9a7a52, .9);
        for (const [x, z, w, alongX] of [[0, 8.3, 15.4, 1], [0, -8.3, 15.4, 1], [-7.7, 0, 16.6, 0], [7.7, 0, 16.6, 0]]) {
          box(g, alongX ? w : .16, .16, alongX ? .16 : w, fm, x, 1.25, z);
          box(g, alongX ? w : .16, .16, alongX ? .16 : w, fm, x, .65, z);
          const n = Math.floor(w / 1.9);
          for (let i = 0; i <= n; i++) {
            const t = -w / 2 + i * (w / n);
            box(g, .2, 1.55, .2, fm, alongX ? x + t : x, .78, alongX ? z : z + t);
          }
        }
        sph(g, 1.15, leafM[3], -1.5, .8, 1.5, 1.3, .75, 1.1);
        sph(g, .95, leafM[1], 2.2, .7, -1.2, 1.2, .7, 1);
      } else {
        cyl(g, .09, .11, 2.6, trunkM, 0, 1.3, 1.6, 8);
        box(g, 3.6, 2.0, .18, M(0xfff7e0, .8), 0, 3.1, 1.6);
        const face = add(g, new T.PlaneGeometry(3.3, 1.7), signMat("زمین خالی", "#c96f2e"), 0, 3.1, 1.71, false);
        hedge(g, -4.6, 8.15, 6.2); hedge(g, 4.6, 8.15, 6.2);
      }
      it.pinH = 5.4;
      return g;
    }
    for (const it of items) {
      let g;
      if (it.kind === "venue") g = venueBuilding(it, VENUE_STYLE[it.arg]);
      else if (it.kind === "home") g = houseBuilding(it, HOUSE_STYLE[1], true);
      else if (it.kind === "friend") g = houseBuilding(it, HOUSE_STYLE[it.n % HOUSE_STYLE.length], FRIENDS[it.arg].level === "big");
      else g = emptyLot(it, it.kind === "locked");
      g.traverse((o) => { o.userData.mapItem = it; });
      clickables.push(g);
    }

    /* ----- park + garden (block col 0, row 2) ----- */
    {
      const g = new T.Group(); g.position.set(-51, 0, 20); world.add(g);
      box(g, 33.4, .34, 17.4, new T.MeshStandardMaterial({ map: lawnTex, roughness: 1 }), 0, .17, 0, false);
      box(g, 33.9, .2, 17.9, M(0xd9d4c6, .95), 0, .05, 0, false);
      // pond: overlapping discs + sandy rim
      const rim = add(g, new T.CircleGeometry(6.4, 36), M(0xe8d9ae, 1), -8.5, .37, 1.5, false);
      rim.rotation.x = -Math.PI / 2; rim.scale.set(1.25, .82, 1);
      const pond = add(g, new T.CircleGeometry(5.9, 36), texMat(waterTex, .25), -8.5, .42, 1.5, false);
      pond.rotation.x = -Math.PI / 2; pond.scale.set(1.25, .82, 1);
      for (const [x, z, r] of [[-11, .2, 1.1], [-6.2, 3.1, .8], [-8.8, 2.6, .6]]) {
        const lily = add(g, new T.CircleGeometry(r, 18), M(0x3d9e5b, .8), x, .46, z, false);
        lily.rotation.x = -Math.PI / 2;
        sph(g, .17, M(0xf2a0b0, .6), x + .3, .56, z);
      }
      // arched wooden bridge over the pond
      for (let i = 0; i < 7; i++) {
        const t = i / 6, x = -13.4 + t * 9.8, y = .55 + Math.sin(t * Math.PI) * 1.15;
        const plank = box(g, 1.55, .16, 2.2, M(0xa8733f, .85), x, y, 1.5);
        plank.rotation.z = Math.cos(t * Math.PI) * .42;
        for (const s of [-1, 1]) cyl(g, .06, .06, .95, trunkM, x, y + .5, 1.5 + s * 1.02, 8);
      }
      // winding paths
      for (const [x, z, w, d, ry] of [[-1, 6.6, 15, 2.0, .12], [3.5, 1.5, 2.0, 12, -.1], [-8.5, -4.6, 13, 2.0, -.06]]) {
        const p = box(g, w, .08, d, texMat(walkTex, .95), x, .38, z, false);
        p.rotation.y = ry;
      }
      bench(g, -3.4, 5.2, .3); bench(g, -13.6, -2.6, 2.6); bench(g, 2.2, -3.4, -.4);
      tree(g, -15, -6.4, 1.05, "blossom"); tree(g, -2.2, -6.8, .95, "autumn");
      tree(g, -15.2, 6.6, .9, "round"); tree(g, 7.8, 7.0, .85, "pine");
      flowerBed(g, -8.5, 7.6, 9); flowerBed(g, 12.8, -6.9, 7);
      lamp(g, -4.6, 6.4); lamp(g, 4.8, -4.4);
      person(g, -4.9, 4.6, 0x2e9db8, 0x4a3b52, 2.4, .9);
      // dog beside the path
      const dog = new T.Group(); dog.position.set(-3.9, .35, 5.4); dog.rotation.y = 2.2; g.add(dog);
      sph(dog, .34, M(0xc98d54, .95), 0, .42, 0, .75, .72, 1.25);
      sph(dog, .24, M(0xdba96b, .95), 0, .62, .48);
      cone(dog, .1, .26, M(0xa8733f, .95), -.14, .86, .42, 8);
      cone(dog, .1, .26, M(0xa8733f, .95), .14, .86, .42, 8);
      const tail = cyl(dog, .045, .06, .5, M(0xc98d54, .95), 0, .62, -.52, 8); tail.rotation.x = -.8;
      for (const sx of [-1, 1]) for (const zz of [.28, -.3]) cyl(dog, .06, .05, .4, M(0xb98a4f, .95), sx * .16, .2, zz, 8);
      // garden beds + barn + water tanks (east half)
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        const bx = 9.6 + c * 4.6, bz = -3.4 + r * 3.6;
        box(g, 3.9, .55, 2.9, M(0x8a6238, .95), bx, .62, bz);
        box(g, 3.6, .2, 2.6, M(0x4a3520, 1), bx, .92, bz, false);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
          sph(g, .3, leafM[(i + j) % 4], bx - 1.35 + i * .9, 1.22, bz - .8 + j * .8, 1, .8, 1);
          if ((i + j + r) % 3 === 0) sph(g, .13, M(0xe8452e, .55), bx - 1.2 + i * .9, 1.42, bz - .65 + j * .8);
        }
      }
      const barn = new T.Group(); barn.position.set(12.6, 0, -6.2); g.add(barn);
      box(barn, 5.6, 3.6, 4.4, wallMat(0xb03a30), 0, 2.1, 0);
      prism(barn, 6.4, 2.0, 5.2, roofMat(0x4a4f57), 0, 3.9, 0);
      box(barn, 2.2, 2.7, .16, M(0x8e2f27, .85), -1.1, 1.65, 2.26);
      const brace1 = box(barn, 3.0, .22, .1, M(0xf5f0e2, .8), -1.1, 1.65, 2.36, false); brace1.rotation.z = .88;
      const brace2 = box(barn, 3.0, .22, .1, M(0xf5f0e2, .8), -1.1, 1.65, 2.36, false); brace2.rotation.z = -.88;
      windowUnit(barn, 1.7, 2.7, 2.26, 0, 1.0, 1.0, true);
      for (const dx of [7.6, 10.4]) {
        cyl(g, 1.25, 1.25, 2.7, M(0x2e7d5b, .7), dx, 1.7, -6.6, 20);
        const cap = sph(g, 1.25, M(0xe8f0e8, .7), dx, 3.05, -6.6, 1, .34, 1);
        for (const dy of [1.1, 2.0, 2.9]) {
          const band = add(g, new T.TorusGeometry(1.27, .05, 8, 28), M(0xd7dde2, .4, { metalness: .6 }), dx, dy, -6.6);
          band.rotation.x = Math.PI / 2;
        }
      }
      stall(g, 13.8, 5.6, "#2e7d5b");
    }

    /* ----- river + bridge (south), hills (north), street life ----- */
    {
      const sand = add(world, new T.PlaneGeometry(220, 4.5), M(0xe8d9ae, 1), 0, .01, 33.4, false);
      sand.rotation.x = -Math.PI / 2;
      const river = add(world, new T.PlaneGeometry(240, 11), texMat(waterTex, .22), 0, .06, 40.5, false);
      river.rotation.x = -Math.PI / 2;
      const sand2 = add(world, new T.PlaneGeometry(220, 4), M(0xe8d9ae, 1), 0, .01, 47.6, false);
      sand2.rotation.x = -Math.PI / 2;
      // red arch bridge at x = 34 (vertical road continues south)
      const bridge = new T.Group(); bridge.position.set(34, 0, 40.5); world.add(bridge);
      for (let i = 0; i < 9; i++) {
        const t = i / 8, z = -7.6 + t * 15.2, y = .5 + Math.sin(t * Math.PI) * 2.0;
        const deck = box(bridge, 6.4, .42, 2.1, M(0xa8402f, .8), 0, y, z);
        deck.rotation.x = -Math.cos(t * Math.PI) * .38;
        for (const s of [-1, 1]) {
          cyl(bridge, .09, .09, 1.25, M(0x7a3a24, .8), s * 3.0, y + .75, z, 8);
          const rail = box(bridge, .14, .14, 2.1, M(0x7a3a24, .8), s * 3.0, y + 1.35, z);
          rail.rotation.x = -Math.cos(t * Math.PI) * .38;
        }
      }
      for (const s of [-1, 1]) box(bridge, 1.1, 3.4, 1.1, M(0x9a8a7a, .9), s * 2.6, 1.2, 0);
      // hills + pine forest backdrop
      for (const [x, z, r, c] of [[-78, -46, 30, 0x5f9e4a], [-34, -52, 38, 0x6cab52], [14, -50, 34, 0x5f9e4a],
                                  [62, -46, 30, 0x6cab52], [96, -34, 26, 0x5f9e4a], [-102, -26, 26, 0x6cab52]]) {
        const hill = sph(world, r, M(c, 1, { flatShading: true }), x, -r * .62, z, 1.25, .62, .8);
        hill.castShadow = false;
      }
      for (let i = 0; i < 26; i++) {
        const x = -92 + rnd() * 184, z = -40 - rnd() * 7;
        if (Math.abs(x) < 76 && z > -42) continue;
        tree(world, x, z, .9 + rnd() * .7, rnd() > .35 ? "pine" : "round");
      }
      for (const [x, z, k] of [[-80, 24, "palm"], [80, 18, "palm"], [-80, -16, "round"], [80, -20, "blossom"],
                               [-80, 34, "autumn"], [82, 32, "round"], [-46, 31.5, "blossom"], [58, 31.5, "autumn"]])
        tree(world, x, z, 1.05, k);
      // street trees + lamps along the two main roads
      for (const z of [-10, 10]) for (let x = -64; x <= 64; x += 16) {
        if ([-34, 0, 34].some((rx) => Math.abs(x - rx) < 7)) continue;
        tree(world, x + 4, z - 5.6, .72, ["round", "blossom", "autumn"][(x / 16 + 9) % 3]);
        lamp(world, x - 4, z + 5.6);
      }
      // moving traffic
      const traffic = [
        { z: -11.7, dir: 1, speed: 7.5, x: -50, c: 0xd64545, opts: {} },
        { z: -8.3, dir: -1, speed: 6.5, x: 30, c: 0x2e6da8, opts: {} },
        { z: 8.3, dir: 1, speed: 6.8, x: 55, c: 0xf2b134, opts: {} },
        { z: 11.7, dir: -1, speed: 8.2, x: -15, c: 0xffffff, opts: { police: 1 } },
        { z: -28.8, dir: 1, speed: 7.2, x: 10, c: 0x7ac74f, opts: {} },
      ];
      for (const t of traffic) {
        const g = car(world, t.x, t.z, t.c, t.dir > 0 ? Math.PI / 2 : -Math.PI / 2, t.opts);
        g.userData.dynamic = true;
        movers.push({ g, ...t });
      }
      // soft clouds at the edges
      for (const [x, y, z, s] of [[-72, 30, -34, 1.3], [66, 34, -40, 1.6], [-30, 36, -52, 1.1], [88, 28, 6, 1.0]]) {
        const cl = new T.Group(); cl.position.set(x, y, z); world.add(cl);
        const cm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .92 });
        sph(cl, 3.2 * s, cm, 0, 0, 0, 1.5, .55, 1).castShadow = false;
        sph(cl, 2.3 * s, cm, 3.4 * s, -.3, .6, 1.3, .5, 1).castShadow = false;
        sph(cl, 2.0 * s, cm, -3.2 * s, -.4, -.4, 1.25, .48, 1).castShadow = false;
        cl.userData.dynamic = true;
        clouds.push(cl);
      }
    }


    /* ----- living nature: birds, butterflies, rain, puddles, weather ----- */
    const birds = [], butterflies = [];
    {
      const birdMat = M(0x37424a, .8), bellyMat = M(0xf5f0e2, .85);
      for (let i = 0; i < 6; i++) {
        const b = new T.Group();
        sph(b, .32, birdMat, 0, 0, 0, .8, .75, 1.5);
        sph(b, .24, bellyMat, 0, -.12, .18, .7, .6, 1.1);
        sph(b, .2, birdMat, 0, .16, .48);
        cone(b, .09, .34, M(0xf2b134, .6), 0, .13, .78, 8).rotation.x = Math.PI / 2;
        const wings = [];
        for (const s of [-1, 1]) {
          const pivot = new T.Group(); pivot.position.set(s * .18, .14, 0); b.add(pivot);
          const wing = sph(pivot, .5, birdMat, s * .62, 0, -.05, 1.5, .12, .62);
          wings.push({ pivot, s });
        }
        b.userData.dynamic = true;
        world.add(b);
        birds.push({ g: b, wings, cx: -30 + i * 13, cz: -14 + (i % 3) * 13,
                     r: 17 + i * 3.5, h: 21 + (i % 3) * 3.4, sp: .11 + i * .014, ph: i * 1.7 });
      }
      const wingCols = [0xf28c28, 0xb45ce0, 0x3d9db8, 0xe85d75, 0xf2c94c, 0x7ac74f];
      const spots = [[-52, 24], [-46, 15], [8, 6], [26, -14], [-25, -6], [44, 14]];
      for (let i = 0; i < 6; i++) {
        const bf = new T.Group();
        sph(bf, .09, M(0x2b2f36, .8), 0, 0, 0, .7, .7, 1.7);
        const wings = [];
        for (const s of [-1, 1]) {
          const pivot = new T.Group(); bf.add(pivot);
          const wing = add(pivot, new T.CircleGeometry(.3, 12),
            new T.MeshStandardMaterial({ color: wingCols[i], roughness: .7, side: T.DoubleSide }),
            s * .3, 0, 0, false);
          wing.rotation.x = -Math.PI / 2; wing.scale.set(1, .72, 1);
          wings.push({ pivot, s });
        }
        bf.userData.dynamic = true;
        world.add(bf);
        butterflies.push({ g: bf, wings, x: spots[i][0], z: spots[i][1], ph: i * 2.3 });
      }
    }
    const puddleGroup = new T.Group(); puddleGroup.userData.dynamic = true; world.add(puddleGroup);
    {
      const puddleMat = new T.MeshPhysicalMaterial({ color: 0x4a7d9e, roughness: .05, metalness: .15,
        transparent: true, opacity: .62, envMapIntensity: 1.6 });
      for (let i = 0; i < 16; i++) {
        const onH = i % 2 === 0;
        const px = onH ? -70 + rnd() * 140 : [-34, 0, 34][i % 3] + (rnd() - .5) * 3.4;
        const pz = onH ? [-10, 10][i % 2] + (rnd() - .5) * 3.6 : -26 + rnd() * 52;
        const puddle = add(puddleGroup, new T.CircleGeometry(.9 + rnd() * 1.5, 22), puddleMat, px, .075, pz, false);
        puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.5, .8, 1);
        puddle.receiveShadow = false;
      }
      puddleGroup.visible = false;
    }
    let rain = null, rainPos = null;
    {
      const N = quality === "low" ? 380 : 750;
      rainPos = new Float32Array(N * 6);
      for (let i = 0; i < N; i++) {
        const x = -85 + rnd() * 170, y = rnd() * 46, z = -38 + rnd() * 86;
        rainPos.set([x, y, z, x + .35, y - 1.7, z], i * 6);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(rainPos, 3));
      rain = new T.LineSegments(geo, new T.LineBasicMaterial({
        color: 0xcfe8f7, transparent: true, opacity: .5 }));
      rain.userData.dynamic = true; rain.visible = false; rain.frustumCulled = false;
      world.add(rain);
    }
    const WEATHER_LOOK = {
      sunny:  { bg: 0x9fd3ee, fog: 0xbfe2f2, fogNear: 235, fogFar: 430, sun: 0xfff0d0, sunI: 2.5,
                sunPos: [-55, 85, 45], hemiI: 1.05, fillI: .5, wet: .96, puddles: false, rain: false, expo: 1.12 },
      golden: { bg: 0xf6c98f, fog: 0xf2cf9f, fogNear: 215, fogFar: 390, sun: 0xffb45e, sunI: 2.7,
                sunPos: [-85, 30, 38], hemiI: .8, fillI: .3, wet: .96, puddles: false, rain: false, expo: 1.16 },
      cloudy: { bg: 0xb9c9d4, fog: 0xc4d2da, fogNear: 195, fogFar: 345, sun: 0xe8eef2, sunI: 1.45,
                sunPos: [-40, 80, 30], hemiI: .95, fillI: .55, wet: .7, puddles: true, rain: false, expo: 1.04 },
      rain:   { bg: 0x8fa8ba, fog: 0x9db4c4, fogNear: 180, fogFar: 305, sun: 0xd8e4ec, sunI: 1.05,
                sunPos: [-35, 75, 25], hemiI: .8, fillI: .5, wet: .32, puddles: true, rain: true, expo: 1.0 },
    };
    setWeatherFn = (mode) => {
      const look = WEATHER_LOOK[mode] || WEATHER_LOOK.sunny;
      scene.background.set(look.bg);
      scene.fog.color.set(look.fog); scene.fog.near = look.fogNear; scene.fog.far = look.fogFar;
      sun.color.set(look.sun); sun.intensity = look.sunI;
      sun.position.set(...look.sunPos);
      hemi.intensity = look.hemiI; fill.intensity = look.fillI;
      renderer.toneMappingExposure = look.expo;
      for (const rm of roadMats) rm.roughness = look.wet;
      puddleGroup.visible = look.puddles;
      rain.visible = look.rain;
    };
    setWeatherFn(weatherMode);
    updateNature = (dt, now) => {
      const t = now / 1000;
      for (const b of birds) {
        const a = t * b.sp + b.ph;
        b.g.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * .9 + b.ph) * 1.1, b.cz + Math.sin(a) * b.r * .62);
        b.g.rotation.y = -a - Math.PI / 2 + (b.sp > 0 ? Math.PI : 0);
        const flap = Math.sin(t * 9 + b.ph * 3) * .75;
        for (const w of b.wings) w.pivot.rotation.z = w.s * flap;
      }
      for (const bf of butterflies) {
        bf.g.position.set(bf.x + Math.sin(t * .55 + bf.ph) * 3.2,
          1.7 + Math.sin(t * 2.1 + bf.ph) * .45,
          bf.z + Math.cos(t * .42 + bf.ph) * 2.6);
        bf.g.rotation.y = Math.cos(t * .55 + bf.ph) * 1.2;
        const flap = Math.sin(t * 16 + bf.ph) * .95;
        for (const w of bf.wings) w.pivot.rotation.z = w.s * flap;
      }
      if (rain.visible) {
        for (let i = 0; i < rainPos.length; i += 6) {
          rainPos[i + 1] -= dt * 42; rainPos[i + 4] -= dt * 42;
          rainPos[i] += dt * 6; rainPos[i + 3] += dt * 6;
          if (rainPos[i + 1] < 0) {
            const x = -85 + Math.random() * 170, z = -38 + Math.random() * 86;
            rainPos.set([x, 44 + Math.random() * 4, z, x + .35, 42.3 + Math.random() * 4, z], i);
          }
        }
        rain.geometry.attributes.position.needsUpdate = true;
      }
    };

    /* ----- merge static geometry by material (mobile draw calls) ----- */
    function mergeStatic(rootGroup) {
      rootGroup.updateMatrixWorld(true);
      const buckets = new Map(), remove = [];
      const isDynamic = (o) => { for (let n = o; n; n = n.parent) if (n.userData?.dynamic) return true; return false; };
      rootGroup.traverse((o) => {
        if (!o.isMesh || isDynamic(o) || !o.geometry?.attributes?.position) return;
        const key = o.material.uuid + "|" + (o.castShadow ? 1 : 0) + "|" + (o.receiveShadow ? 1 : 0);
        if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        buckets.get(key).geos.push(geo);
        remove.push(o);
      });
      for (const o of remove) o.parent?.remove(o);
      let merged = 0;
      for (const b of buckets.values()) {
        let vcount = 0;
        for (const g of b.geos) vcount += g.attributes.position.count;
        const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), uv = new Float32Array(vcount * 2);
        let off = 0;
        for (const g of b.geos) {
          const n = g.attributes.position.count;
          pos.set(g.attributes.position.array, off * 3);
          if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3);
          if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
          off += n;
          g.dispose();
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.BufferAttribute(pos, 3));
        geo.setAttribute("normal", new T.BufferAttribute(nor, 3));
        geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
        geo.computeBoundingSphere();
        const mesh = new T.Mesh(geo, b.mat);
        mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
        mesh.matrixAutoUpdate = false;
        rootGroup.add(mesh);
        merged++;
      }
      return merged;
    }
    // invisible click proxies keep building taps exact after merging
    clickables.length = 0;
    for (const it of items) {
      const proxy = new T.Mesh(new T.BoxGeometry(15.5, Math.max(6, it.pinH - 1), 16.5),
        new T.MeshBasicMaterial({ visible: false }));
      proxy.position.set(it.x, Math.max(6, it.pinH - 1) / 2, it.z);
      proxy.userData.mapItem = it;
      proxy.userData.dynamic = true;
      world.add(proxy);
      clickables.push(proxy);
    }
    const mergedCount = mergeStatic(world);
    root.dataset.merged = String(mergedCount);
    root.dataset.meshes = String(meshCount);

    /* ----- camera, pins, input ----- */
    const camDir = new T.Vector3(-.34, .98, .92).normalize();
    function placeCamera() {
      camera.position.set(target.x + camDir.x * 170, target.y + camDir.y * 170, target.z + camDir.z * 170);
      camera.lookAt(target.x, target.y, target.z);
      camera.zoom = zoomNow;
      camera.updateProjectionMatrix();
    }
    const projV = new T.Vector3();
    function placePins() {
      const w = root.clientWidth, h = root.clientHeight;
      for (const it of items) {
        projV.set(it.x, it.pinH, it.z).project(camera);
        const x = (projV.x + 1) / 2 * w, y = (-projV.y + 1) / 2 * h;
        it.pinEl.style.left = x + "px";
        it.pinEl.style.top = y + "px";
        const off = x < -50 || x > w + 50 || y < -70 || y > h + 30;
        it.pinEl.style.visibility = off ? "hidden" : "visible";
      }
    }
    function resize() {
      if (!renderer) return;
      const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUALITY[quality].pixelRatio));
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const fitH = aspect >= 1.6 ? VIEW_H : VIEW_H * Math.min(1.7, 1.6 / Math.max(.5, aspect));
      camera.top = fitH / 2; camera.bottom = -fitH / 2;
      camera.left = -fitH * aspect / 2; camera.right = fitH * aspect / 2;
      placeCamera(); placePins();
    }
    resizeScene = resize;
    new ResizeObserver(resize).observe(root);

    const pointers = new Map();
    let drag = null, pinch = null;
    canvas.addEventListener("pointerdown", (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: zoomTarget };
        drag = null;
        return;
      }
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        setZoom(pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.dist));
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.moved < 4) return;
      const s = (camera.top - camera.bottom) / Math.max(200, root.clientHeight) / zoomNow;
      // ground-plane axes matching the fixed isometric camera
      const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      right.y = 0; right.normalize();
      const fwd = new T.Vector3(target.x - camera.position.x, 0, target.z - camera.position.z).normalize();
      target.x = Math.max(-52, Math.min(52, target.x - right.x * dx * s + fwd.x * dy * s));
      target.z = Math.max(-26, Math.min(28, target.z - right.z * dx * s + fwd.z * dy * s));
    });
    const endPointer = (e) => {
      const wasDrag = drag && drag.moved >= 6;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (drag && !wasDrag && e.type === "pointerup") {
        const r = canvas.getBoundingClientRect();
        const ndc = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1,
          -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(clickables, true)
          .find((h2) => h2.object.userData.mapItem);
        if (hit) activate(hit.object.userData.mapItem);
      }
      drag = null;
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      setZoom(zoomTarget * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
    }, { passive: false });

    placeCamera();
    window.__emaTownMap3d = { scene, camera, renderer, items, setZoom, cycleWeather,
      state: () => ({ renderer: root.dataset.renderer, pins: items.length, meshes: meshCount,
                      zoom: +zoomNow.toFixed(2), weather: weatherMode, quality, target: { x: +target.x.toFixed(1), z: +target.z.toFixed(1) } }) };
  }

  function startLoop() {
    if (raf || !renderer) return;
    lastT = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      zoomNow += (zoomTarget - zoomNow) * Math.min(1, dt * 8 + .06);
      if (Math.abs(zoomTarget - zoomNow) < .001) zoomNow = zoomTarget;
      for (const m of movers) {
        m.x += m.dir * m.speed * dt;
        if (m.x > 86) m.x = -86;
        if (m.x < -86) m.x = 86;
        m.g.position.x = m.x;
      }
      for (const cl of clouds) {
        cl.position.x += dt * .55;
        if (cl.position.x > 115) cl.position.x = -115;
      }
      if (waterTex) waterTex.offset.x = (waterTex.offset.x + dt * .012) % 1;
      updateNature?.(dt, now);
      // adaptive quality: step pixel ratio down if frames stay slow
      frameAcc += dt; frameCount++;
      if (frameCount >= 240) {
        const avg = frameAcc / frameCount;
        frameAcc = 0; frameCount = 0;
        const pr = renderer.getPixelRatio();
        if (avg > .045 && pr > 1) {
          renderer.setPixelRatio(Math.max(1, pr - .25));
          root.dataset.adaptive = renderer.getPixelRatio().toFixed(2);
          resizeScene?.();
        }
      }
      // camera + pins follow every frame so pins sit on the buildings
      const camDir = new T.Vector3(-.34, .98, .92).normalize();
      camera.position.set(target.x + camDir.x * 170, target.y + camDir.y * 170, target.z + camDir.z * 170);
      camera.lookAt(target.x, target.y, target.z);
      camera.zoom = zoomNow;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const w = root.clientWidth, h = root.clientHeight, v = new T.Vector3();
      for (const it of items) {
        v.set(it.x, it.pinH, it.z).project(camera);
        const x = (v.x + 1) / 2 * w, y = (-v.y + 1) / 2 * h;
        it.pinEl.style.left = x + "px";
        it.pinEl.style.top = y + "px";
        it.pinEl.style.visibility = (x < -50 || x > w + 50 || y < -80 || y > h + 30) ? "hidden" : "visible";
      }
    };
    raf = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  window.__emaTownMap = { open: openMap, close: closeMap, root, fab,
    state: () => window.__emaTownMap3d?.state() || { renderer: root.dataset.renderer, pins: items.length } };
})();

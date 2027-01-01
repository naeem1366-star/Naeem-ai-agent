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

  /* town layout: 8 plot columns x 3 rows. Every building owns a real
     15x15 lot with its own yard/parking; roads (7 wide + sidewalks) run
     between block pairs and rows, clear of every lot edge. */
  const PX = [-67.8, -52.2, -27.8, -12.2, 12.2, 27.8, 52.2, 67.8];
  const PZ = [-25, 0, 25];
  const VENUE_STYLE = {
    municipality: { icon: "🏛️", label: "شهرداری", wall: 0xf3ead2, roof: 0x8a6a3a, sign: "#8a6a3a", h: 9.2, tex: "stone" },
    library:      { icon: "📚", label: "کتابخانه", wall: 0xdfe8ee, roof: 0x54758b, sign: "#54758b", h: 8.2, gable: 1, tex: "brick" },
    school:       { icon: "🏫", label: "مدرسهٔ دانا", wall: 0xfdf0d5, roof: 0xe8734a, sign: "#d95f36", h: 8.4 },
    hospital:     { icon: "🏥", label: "بیمارستان", wall: 0xf4f8f6, roof: 0x3d9e8a, sign: "#2e9e7b", h: 9.6 },
    bank:         { icon: "🏦", label: "بانک", wall: 0xe8f2ef, roof: 0x147d74, sign: "#147d74", h: 8.8, tex: "stone" },
    pharmacy:     { icon: "💊", label: "داروخانه", wall: 0xeef7ee, roof: 0x2e9e5b, sign: "#2e9e5b", h: 7.6 },
    cafe:         { icon: "☕", label: "کافه", wall: 0xf7ecdc, roof: 0x8a4b2a, sign: "#8a4b2a", h: 7.8, gable: 1, tex: "brick" },
    market:       { icon: "🧺", label: "بازارچه", wall: 0xfbf0da, roof: 0xc96f2e, sign: "#c96f2e", h: 8.2, gable: 1 },
    gym:          { icon: "💪", label: "باشگاه", wall: 0xf2eee6, roof: 0xd95f36, sign: "#d95f36", h: 8.4, tex: "brick" },
    garage:       { icon: "🔧", label: "تعمیرگاه", wall: 0xdfe7ee, roof: 0x3c5a78, sign: "#3c5a78", h: 8.6, tex: "brick" },
    icecream:     { icon: "🍦", label: "بستنی‌فروشی", wall: 0xfff2f5, roof: 0xe85d75, sign: "#e85d75", h: 7.8, gable: 1 },
    shop:         { icon: "🛍️", label: "فروشگاه", wall: 0xeef3f6, roof: 0x246a83, sign: "#246a83", h: 8.4 },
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
  root.dataset.v5 = "pilot"; root.dataset.streetDetails = "0";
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
    const dlg = document.getElementById("popup");
    if (dlg?.open) document.getElementById("close")?.click();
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
  zoomBtn("⌂", "نمای کامل شهر", () => { setZoom(1); target.set(0, 0, 2); });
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
  const target = { x: 0, y: 0, z: 2, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  let zoomTarget = 1, zoomNow = 1;
  const VIEW_H = 96; // ortho frustum height in world units at zoom 1
  function setZoom(z) { zoomTarget = Math.max(.6, Math.min(3.4, z)); }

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
    scene.fog = new T.Fog(0xbfe2f2, 260, 480);
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 420);
    ray = new T.Raycaster();

    const hemi = new T.HemisphereLight(0xeaf6ff, 0x7fae5f, 1.05); scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff0d0, 2.5);
    sun.position.set(-62, 92, 52);
    sun.castShadow = true;
    sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
    sun.shadow.camera.left = -112; sun.shadow.camera.right = 112;
    sun.shadow.camera.top = 92; sun.shadow.camera.bottom = -92;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 300;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = .06;
    scene.add(sun);
    const fill = new T.DirectionalLight(0xd6ecff, .5);
    fill.position.set(60, 40, -50); scene.add(fill);

    /* ----- shared materials / geometries ----- */
    const matCache = new Map(), geoCache = new Map();
    const M = (c, r = .85, extra = {}) => {
      const k = c + "|" + r + "|" + JSON.stringify(extra);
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
      if (!geoCache.has(k)) geoCache.set(k, new T.IcosahedronGeometry(r, r < .38 ? 0 : 1));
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
      add(p, new T.CylinderGeometry(rt, rb, h, Math.max(rt, rb) < .16 ? Math.min(seg, 8) : seg), m, x, y, z);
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
    const brickTex = canvasTex(256, 256, (c) => {
      c.fillStyle = "#f3ede2"; c.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
        const x = i * 86 + (r % 2) * 43, y = r * 32;
        c.fillStyle = ["#e8dcc8", "#e2d2ba", "#ead9c2"][((r + i) % 3 + 3) % 3];
        c.fillRect(x + 3, y + 3, 80, 26);
        c.fillStyle = "rgba(120,95,70,.16)"; c.fillRect(x + 3, y + 23, 80, 6);
      }
    }, 3, 2);
    const stoneTex = canvasTex(256, 128, (c) => {
      c.fillStyle = "#cfc6b2"; c.fillRect(0, 0, 256, 128);
      for (let r = 0; r < 3; r++) for (let i = -1; i < 3; i++) {
        const x = i * 128 + (r % 2) * 64, y = r * 43;
        c.fillStyle = ["#ddd4c0", "#d2c7ae", "#e4dbc8"][((r + i) % 3 + 3) % 3];
        c.beginPath(); if (c.roundRect) c.roundRect(x + 4, y + 4, 120, 35, 9); else c.rect(x + 4, y + 4, 120, 35); c.fill();
      }
    }, 4, 1);
    const woodTex = canvasTex(256, 128, (c) => {
      c.fillStyle = "#a8733f"; c.fillRect(0, 0, 256, 128);
      for (let r = 0; r < 4; r++) {
        c.fillStyle = ["#b3804a", "#9c6c38", "#ac7a44"][r % 3];
        c.fillRect(0, r * 32 + 2, 256, 28);
        c.strokeStyle = "rgba(80,50,25,.35)"; c.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) {
          c.beginPath(); c.moveTo(0, r * 32 + 7 + i * 5);
          c.bezierCurveTo(70, r * 32 + 4 + i * 5, 180, r * 32 + 10 + i * 5, 256, r * 32 + 6 + i * 5); c.stroke();
        }
      }
    }, 2, 1);
    const texMatCache = new Map();
    const texMat = (tex, r = .95) => {
      const k = tex.uuid + "|" + r;
      if (!texMatCache.has(k))
        texMatCache.set(k, new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: .35, roughness: r }));
      return texMatCache.get(k);
    };
    const wallMatCache = new Map();
    const wallMat = (c, kind) => {
      const k = c + "|" + (kind || "");
      if (!wallMatCache.has(k)) {
        const tex = kind === "brick" ? brickTex : kind === "stone" ? stoneTex : stuccoTex;
        wallMatCache.set(k, new T.MeshStandardMaterial({ color: c, map: tex, bumpMap: tex, bumpScale: .22, roughness: .92 }));
      }
      return wallMatCache.get(k);
    };
    const roofMatCache = new Map();
    const roofMat = (c) => {
      if (!roofMatCache.has(c))
        roofMatCache.set(c, new T.MeshStandardMaterial({ color: c, map: shingleTex, bumpMap: shingleTex, bumpScale: .45, roughness: .86 }));
      return roofMatCache.get(c);
    };
    const glassMat = new T.MeshPhysicalMaterial({ color: 0x9fd2ec, roughness: .06, metalness: .12, envMapIntensity: 1.5 });
    const glassShop = new T.MeshPhysicalMaterial({ color: 0xbfe4f2, roughness: .05, metalness: .1,
      transparent: true, opacity: .3, envMapIntensity: 1.6 });
    const plateMat = (() => {
      const tex = canvasTex(256, 80, (c) => {
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 256, 80);
        c.fillStyle = "#1d4e89"; c.fillRect(0, 0, 52, 80);
        c.strokeStyle = "#23262b"; c.lineWidth = 5; c.strokeRect(3, 3, 250, 74);
        c.fillStyle = "#23262b"; c.font = "800 44px Vazirmatn, Tahoma, sans-serif";
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText("ایما ۱۲۳", 154, 44);
      });
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      return new T.MeshStandardMaterial({ map: tex, roughness: .55 });
    })();
    /* sky-gradient environment so glass and car paint really reflect */
    {
      const envTex = canvasTex(256, 128, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, "#7ec3ee"); g.addColorStop(.48, "#cfeaf8");
        g.addColorStop(.55, "#f6ecd2"); g.addColorStop(1, "#6f9e52");
        c.fillStyle = g; c.fillRect(0, 0, 256, 128);
        const sunSpot = c.createRadialGradient(70, 34, 2, 70, 34, 42);
        sunSpot.addColorStop(0, "rgba(255,246,214,1)"); sunSpot.addColorStop(1, "rgba(255,246,214,0)");
        c.fillStyle = sunSpot; c.fillRect(0, 0, 256, 128);
      });
      envTex.mapping = T.EquirectangularReflectionMapping;
      scene.environment = envTex;
      if ("environmentIntensity" in scene) scene.environmentIntensity = .55;
    }
    const glassWarm = new T.MeshStandardMaterial({ color: 0xffe2a0, roughness: .3, emissive: 0xffc46b, emissiveIntensity: .35 });
    const lawnMatCache = new Map();
    const lawnMat = (tint = 0xffffff) => {
      if (!lawnMatCache.has(tint))
        lawnMatCache.set(tint, new T.MeshStandardMaterial({ map: lawnTex, color: tint, roughness: 1 }));
      return lawnMatCache.get(tint);
    };
    const smokeMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .7 });
    const signMat = (text, bg) => {
      const tex = canvasTex(512, 112, (c) => {
        c.fillStyle = bg; c.fillRect(0, 0, 512, 112);
        c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 5; c.strokeRect(8, 8, 496, 96);
        c.fillStyle = "#ffffff"; c.textAlign = "center"; c.textBaseline = "middle";
        let size = 58;
        c.font = `800 ${size}px Vazirmatn, Tahoma, sans-serif`;
        while (c.measureText(text).width > 452 && size > 26) {
          size -= 4; c.font = `800 ${size}px Vazirmatn, Tahoma, sans-serif`;
        }
        c.fillText(text, 256, 60);
      });
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      return new T.MeshStandardMaterial({ map: tex, roughness: .6 });
    };
    const stripeCache = new Map();
    const stripeMat = (color) => {
      if (!stripeCache.has(color)) {
        const tex = canvasTex(128, 64, (c) => {
          for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#ffffff" : color; c.fillRect(i * 16, 0, 16, 64); }
        }, 2, 1);
        stripeCache.set(color, new T.MeshStandardMaterial({ map: tex, roughness: .8, side: T.DoubleSide }));
      }
      return stripeCache.get(color);
    };

    /* ----- V5 pilot: shared animated materials + counters -----
       Static detail still merges by material; only crowns, the fountain
       jet/droplets stay dynamic. Lit windows and lamp halos are emissive
       material changes (no extra real lights), driven by the weather. */
    const v5 = { streetDetails: 0, crowns: [], fountain: null };
    let windowSeq = 0;
    const nightGlassMat = new T.MeshStandardMaterial({ color: 0x9fd2ec, roughness: .14,
      metalness: .1, emissive: 0xffc46b, emissiveIntensity: .04 });
    const lampBulbMat = M(0xfff2cf, .4, { emissive: 0xffd98a, emissiveIntensity: .55 });
    const lampHaloMat = new T.MeshStandardMaterial({ color: 0xffd98a, roughness: 1,
      emissive: 0xffc46b, emissiveIntensity: 1.35, transparent: true, opacity: 0, depthWrite: false });
    lampHaloMat.visible = false;
    const trafficMats = {
      red:    new T.MeshStandardMaterial({ color: 0x7a1f1f, roughness: .35, emissive: 0xff2a2a, emissiveIntensity: .08 }),
      yellow: new T.MeshStandardMaterial({ color: 0x8a6a1a, roughness: .35, emissive: 0xffc21a, emissiveIntensity: .08 }),
      green:  new T.MeshStandardMaterial({ color: 0x1e7d46, roughness: .35, emissive: 0x2ee66b, emissiveIntensity: 2.1 }),
    };
    const world = new T.Group(); scene.add(world);

    /* ----- ground, roads, sidewalks ----- */
    const ground = add(world, new T.PlaneGeometry(320, 230), texMat(grassTex, 1), 0, -.05, 4, false);
    ground.rotation.x = -Math.PI / 2;
    const roadMats = [];
    const roadH = (z) => {
      const rm = texMat(asphaltTex, .96); roadMats.push(rm);
      const r = add(world, new T.PlaneGeometry(186, 7), rm, 0, .02, z, false);
      r.rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) {
        const w = add(world, new T.PlaneGeometry(186, 1.35), texMat(walkTex, .95), 0, .045, z + s * 4.18, false);
        w.rotation.x = -Math.PI / 2;
        box(world, 186, .14, .3, M(0xd9d4c6, .92), 0, .07, z + s * 3.62, false); // kerb
      }
    };
    const roadV = (x) => {
      const tex = asphaltTex.clone(); tex.needsUpdate = true; tex.repeat.set(6, 1);
      const rm = texMat(tex, .96); roadMats.push(rm);
      const r = add(world, new T.PlaneGeometry(92, 7), rm, x, .025, 0, false);
      r.rotation.x = -Math.PI / 2; r.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        const w = add(world, new T.PlaneGeometry(92, 1.35), texMat(walkTex, .95), x + s * 4.18, .05, 0, false);
        w.rotation.x = -Math.PI / 2; w.rotation.z = Math.PI / 2;
        box(world, .3, .14, 92, M(0xd9d4c6, .92), x + s * 3.62, .07, 0, false);
      }
    };
    roadH(-37.5); roadH(-12.5); roadH(12.5); roadH(37.5);
    roadV(-80); roadV(-40); roadV(0); roadV(40); roadV(80);
    // crosswalks
    const zebra = M(0xf6f6f0, .9);
    for (const x of [-40, 0, 40]) for (const z of [-12.5, 12.5]) {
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
    function tree(parent, x, z, s = 1, kind = "round", y = 0, sway = false) {
      const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
      contact(g, 0, 0, 4.6, 4.6, .06);
      /* multi-layer crown on its own pivot: trunk/root stay fixed while a
         stable subset of pilot-area crowns sways gently in the wind */
      const crown = new T.Group();
      crown.position.y = kind === "pine" ? 1.5 : kind === "palm" ? 4.55 : 2.15;
      g.add(crown);
      const cy = crown.position.y;
      if (kind === "pine") {
        cyl(g, .16, .24, 1.6, trunkM, 0, .8, 0, 8);
        cone(crown, 1.5, 3.2, leafM[3], 0, 3.1 - cy, 0, 10);
        cone(crown, 1.1, 2.6, leafM[1], 0, 4.7 - cy, 0, 10);
        cone(crown, .7, 1.9, leafM[0], 0, 6.1 - cy, 0, 10);
      } else if (kind === "palm") {
        const trunk = cyl(g, .14, .2, 4.6, M(0x9a7a52, .95), 0, 2.3, 0, 8);
        trunk.rotation.z = .1;
        for (let i = 0; i < 7; i++) {
          const leaf = sph(crown, 1, leafM[0], Math.cos(i * .9) * 1.5, 4.9 - Math.abs(Math.sin(i)) * .3 - cy, Math.sin(i * .9) * 1.5, 1.7, .16, .42);
          leaf.rotation.y = -i * .9; leaf.rotation.z = -.35;
        }
        sph(crown, .32, M(0x8a6a45, .9), .2, 4.55 - cy, 0);
      } else {
        cyl(g, .17, .27, 2.1, trunkM, 0, 1.05, 0, 8);
        const cols = kind === "blossom" ? [blossomM, blossomM, M(0xf8cdd9, .95, { flatShading: true })]
          : kind === "autumn" ? [autumnM[0], autumnM[1], M(0xeaa84f, .95, { flatShading: true })] : leafM;
        sph(crown, 1.65, cols[0], 0, 3.6 - cy, 0, 1, .92, 1);
        sph(crown, 1.15, cols[1], -1.05, 2.9 - cy, .35);
        sph(crown, 1.05, cols[2 % cols.length], 1.05, 3.0 - cy, -.3);
        sph(crown, .9, cols[1], .25, 4.55 - cy, .45);
        if (kind === "round" && rnd() > .55) // fruit dots
          for (let i = 0; i < 5; i++)
            sph(crown, .14, M(0xe8862e, .6), (rnd() - .5) * 2.6, 3 + rnd() * 1.6 - cy, 1.1 + rnd() * .5);
      }
      const wx = (parent.position?.x || 0) + x, wz = (parent.position?.z || 0) + z;
      const inPilot = Math.abs(wx) <= 72 && Math.abs(wz) <= 33 &&
        ((Math.round(wx * 2) + Math.round(wz * 3)) % 3 === 0);
      if ((sway || inPilot) && v5.crowns.length < 26) {
        crown.userData.dynamic = true; // keep out of the static merge
        v5.crowns.push({ g: crown, ph: wx * .37 + wz * .53 });
      }
      return g;
    }
    const flowerCols = [0xe85d75, 0xf2c94c, 0xffffff, 0xb45ce0, 0xf28c28];
    function flowerBed(parent, x, z, w, alongX = true) {
      box(parent, alongX ? w : .9, .34, alongX ? .9 : w, M(0x5b4632, 1), x, .59, z);
      const n = Math.max(3, Math.floor(w / 1.25));
      for (let i = 0; i < n; i++) {
        const t = -w / 2 + (i + .5) * (w / n);
        const fx = alongX ? x + t : x + (rnd() - .5) * .4;
        const fz = alongX ? z + (rnd() - .5) * .4 : z + t;
        sph(parent, .3, leafM[i % 4], fx, .9, fz, 1, .72, 1);
        sph(parent, .15, M(flowerCols[i % flowerCols.length], .7), fx + .1, 1.16, fz + .08);
      }
    }
    function hedge(parent, x, z, w, alongX = true) {
      const h = box(parent, alongX ? w : .85, .95, alongX ? .85 : w, leafM[3], x, .72, z);
      const n = Math.max(2, Math.round(w / 1.15));
      for (let i = 0; i < n; i++) {
        const t = -w / 2 + (i + .5) * (w / n);
        sph(parent, .52, leafM[i % 3], x + (alongX ? t : 0), 1.18, z + (alongX ? 0 : t), 1.05, .72, 1.05);
      }
      return h;
    }
    function lamp(parent, x, z, y = 0) {
      cyl(parent, .07, .1, 3.6, M(0x37424a, .6), x, y + 1.8, z, 8);
      sph(parent, .24, lampBulbMat, x, y + 3.75, z);
      const halo = sph(parent, .58, lampHaloMat, x, y + 3.75, z); // emissive halo, no real light
      halo.castShadow = false; halo.receiveShadow = false;
      cone(parent, .42, .34, M(0x37424a, .6), x, y + 4.05, z, 10);
    }
    function bench(parent, x, z, ry = 0) {
      const g = new T.Group(); g.position.set(x, .42, z); g.rotation.y = ry; parent.add(g);
      const wood = M(0xa8733f, .85);
      for (const dz of [-.28, 0, .28]) box(g, 2.2, .09, .24, wood, 0, .58, dz);
      for (const dy of [.95, 1.25]) box(g, 2.2, .2, .07, wood, 0, dy, -.42);
      for (const s of [-1, 1]) { box(g, .12, .58, .8, M(0x37424a, .6), s * .95, .29, 0); box(g, .12, 1.35, .1, M(0x37424a, .6), s * .95, .67, -.42); }
      return g;
    }

    /* ----- building parts: soft Sims-like architecture ----- */
    function prism(parent, w, h, d, m, x, y, z, opts = {}) {
      const shape = new T.Shape();
      shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
      geo.translate(0, 0, -d / 2);
      const roof = add(parent, geo, m, x, y, z);
      if (opts.plain) return roof;
      // bargeboards on the front gable + ridge cap + gutters
      const slope = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
      for (const s of [-1, 1]) {
        const b = box(parent, slope + .25, .3, .14, M(0xffffff, .8), x + s * w / 4, y + h / 2, z + d / 2 + .04);
        b.rotation.z = -s * ang;
      }
      const ridge = cyl(parent, .17, .17, d + .3, m, x, y + h + .05, z, 10);
      ridge.rotation.x = Math.PI / 2;
      gutter(parent, w, d, x, y + .02, z);
      return roof;
    }
    function gutter(parent, w, d, x, y, z) {
      const gm = M(0xf4f1e8, .55, { metalness: .25 });
      for (const s of [-1, 1]) {
        const front = cyl(parent, .13, .13, w + .5, gm, x, y, z + s * (d / 2 + .18), 10);
        front.rotation.z = Math.PI / 2;
        const side = cyl(parent, .13, .13, d + .5, gm, x + s * (w / 2 + .18), y, z, 10);
        side.rotation.x = Math.PI / 2;
        cyl(parent, .075, .075, Math.max(1.2, y - .4), gm, x + s * (w / 2 - .95), y / 2 + .25, z + d / 2 - .5, 8);
      }
    }
    function hipRoof(parent, w, h, d, m, x, y, z) {
      const s = Math.max(w, d);
      const roof = add(parent, new T.ConeGeometry(s / Math.SQRT2, h, 4), m, x, y + h / 2, z);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / s, 1, d / s);
      box(parent, w + .55, .34, d + .55, M(0xffffff, .82), x, y + .02, z); // fascia / eaves slab
      box(parent, Math.max(1.6, w - d + 1.2), .3, .55, m, x, y + h - .04, z); // ridge cap
      sph(parent, .24, m, x, y + h + .22, z);
      gutter(parent, w + .3, d + .3, x, y - .12, z);
      return roof;
    }
    function windowUnit(parent, x, y, z, ry = 0, w = 1.25, h = 1.6, warm = false, opts = {}) {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
      const frame = M(opts.frame || 0xffffff, .68);
      /* stable pattern: ~40% of plain windows light up at dusk/rain */
      const seq = windowSeq++;
      const glassMaterial = warm ? glassWarm : ((seq * 37) % 10 < 4 ? nightGlassMat : glassMat);
      box(g, w + .34, .2, .34, frame, 0, h / 2 + .16, .03); // header
      box(g, w + .3, h + .3, .14, frame, 0, 0, 0);
      const glass = box(g, w, h, .16, glassMaterial, 0, 0, .02, false);
      glass.castShadow = false;
      box(g, .08, h, .18, frame, 0, 0, .04, false); // muntins
      box(g, w, .08, .18, frame, 0, h * .08, .04, false);
      box(g, w + .46, .14, .42, M(0xf0ead8, .8), 0, -h / 2 - .2, .1); // sill
      if (opts.arch) {
        const arch = add(g, new T.CircleGeometry(w / 2 + .15, 20, 0, Math.PI), frame, 0, h / 2 + .12, .02, false);
        const archGlass = add(g, new T.CircleGeometry(w / 2, 20, 0, Math.PI), glassMaterial, 0, h / 2 + .12, .05, false);
        archGlass.castShadow = false;
      }
      if (opts.shutters) {
        const sm = M(opts.shutters, .75);
        for (const s of [-1, 1]) {
          box(g, .52, h + .1, .09, sm, s * (w / 2 + .44), 0, .02);
          for (let i = 0; i < 4; i++)
            box(g, .44, .06, .11, sm, s * (w / 2 + .44), -h / 2 + .3 + i * (h / 4), .04, false);
        }
      }
      if (opts.flowerBox) {
        box(g, w + .3, .34, .44, M(0x8a5a33, .9), 0, -h / 2 - .42, .22);
        const n = Math.max(3, Math.floor(w / .42));
        for (let i = 0; i < n; i++) {
          const fx = -w / 2 + (i + .5) * (w / n);
          sph(g, .21, leafM[i % 4], fx, -h / 2 - .16, .24, 1, .75, 1);
          sph(g, .12, M(flowerCols[(i + 1) % flowerCols.length], .65), fx + .08, -h / 2 + .02, .3);
        }
      }
      return g;
    }
    function doorUnit(parent, x, z, color, w = 1.6, h = 2.9, opts = {}) {
      const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
      const base = opts.base ?? .42;
      box(g, w + .85, .2, 1.5, M(0xe4ddcb, .92), 0, .32, .62, false); // steps
      box(g, w + .45, .2, 1.05, M(0xd9d4c6, .92), 0, .5, .42, false);
      box(g, w + .42, h + .34, .2, M(0xffffff, .72), 0, base + (h + .34) / 2, 0); // surround
      if (opts.double) {
        for (const s of [-1, 1]) {
          box(g, w / 2 - .05, h, .22, M(color, .55), s * w / 4, base + h / 2, .05);
          box(g, w / 2 - .42, h * .52, .25, glassMat, s * w / 4, base + h * .68, .07, false);
          sph(g, .085, M(0xf2c94c, .3, { metalness: .75 }), s * .16, base + h * .46, .22);
        }
      } else {
        box(g, w, h, .22, M(color, .58), 0, base + h / 2, .05);
        box(g, w * .6, h * .36, .25, glassMat, 0, base + h * .74, .07, false);
        box(g, w * .68, h * .3, .24, M(color, .5), 0, base + h * .28, .06, false);
        sph(g, .1, M(0xf2c94c, .3, { metalness: .75 }), w / 2 - .24, base + h * .47, .22);
        box(g, .34, .1, .06, M(0xf2c94c, .35, { metalness: .7 }), 0, base + h * .52, .19, false); // letter plate
      }
      if (opts.sidelights) for (const s of [-1, 1])
        box(g, .42, h * .82, .16, glassWarm, s * (w / 2 + .42), base + h * .48, .03, false);
      if (opts.canopy !== false) {
        const can = box(g, w + 1.7, .15, 1.65, roofMat(opts.canopyColor || color), 0, base + h + .62, .72);
        can.rotation.x = .16;
        box(g, w + 1.7, .3, .1, M(0xffffff, .75), 0, base + h + .46, 1.5);
        for (const s of [-1, 1]) {
          const br = box(g, .1, 1.0, .1, M(0xffffff, .75), s * (w / 2 + .62), base + h + .1, .62);
          br.rotation.x = -.6;
        }
        sph(g, .13, M(0xfff2cf, .4, { emissive: 0xffd98a, emissiveIntensity: .8 }),
          w / 2 + .55, base + h + .28, .3);
      }
      return g;
    }
    function awning(parent, x, y, z, w, color) {
      const a = box(parent, w, .1, 2.0, stripeMat(color), x, y, z);
      a.rotation.x = .4;
      box(parent, w, .46, .08, stripeMat(color), x, y - .44, z + .92);
      const n = Math.floor(w / .62);
      for (let i = 0; i < n; i++)
        sph(parent, .3, stripeMat(color), x - w / 2 + (i + .5) * (w / n), y - .68, z + .92, 1, .55, .35);
      return a;
    }
    function signBand(parent, x, y, z, w, text, bg) {
      box(parent, w, 1.3, .42, M(0xffffff, .65), x, y, z);
      box(parent, w + .25, .18, .5, M(0x37424a, .6), x, y + .72, z);
      const face = add(parent, new T.PlaneGeometry(w - .3, 1.08), signMat(text, bg), x, y, z + .23, false);
      for (const s of [-1, 1]) sph(parent, .11, M(0xfff2cf, .4, { emissive: 0xffd98a, emissiveIntensity: .7 }),
        x + s * (w / 2 - .35), y + .86, z + .18);
      return face;
    }
    function projectingSign(parent, x, y, z, text, bg) {
      const arm = cyl(parent, .06, .06, 1.5, M(0x37424a, .55), x, y + .85, z + .7, 8);
      arm.rotation.x = Math.PI / 2;
      box(parent, .16, 1.5, 1.5, M(0xffffff, .65), x, y, z + 1.35);
      for (const s of [-1, 1]) {
        const f = add(parent, new T.PlaneGeometry(1.32, 1.32), signMat(text, bg), x + s * .1, y, z + 1.35, false);
        f.rotation.y = s * Math.PI / 2;
      }
    }
    function shelfUnit(parent, x, y, z, w, rows, palette, ry = 0) {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
      box(g, w, rows * .78 + .3, .34, M(0xf4f1e8, .8), 0, (rows * .78) / 2, -.12);
      for (let r = 0; r < rows; r++) {
        box(g, w - .15, .09, .5, M(0xd9d4c6, .8), 0, .28 + r * .78, .05);
        const n = Math.max(4, Math.floor(w / .42));
        for (let i = 0; i < n; i++)
          box(g, .3, .52 + ((i + r) % 3) * .08, .34,
            M(palette[(i * 2 + r) % palette.length], .65),
            -w / 2 + .35 + i * ((w - .7) / Math.max(1, n - 1)), .6 + r * .78, .08, false);
      }
      return g;
    }
    /* glazed shopfront with a real lit interior behind the glass */
    function storefront(parent, cx, front, w, h, opts = {}) {
      const g = new T.Group(); g.position.set(cx, 0, front); parent.add(g);
      const base = .42;
      box(g, w, h, .18, M(opts.interior || 0x2e4a52, .95), 0, base + h / 2, -.85, false); // interior back wall
      box(g, w, .14, 1.0, M(0xe8e2d2, .9), 0, base + .05, -.4, false); // interior floor
      const ceil = box(g, w, .12, 1.0, M(0xffffff, .85), 0, base + h - .02, -.4, false);
      for (let i = 0; i < Math.max(2, Math.floor(w / 2.4)); i++)
        sph(g, .15, M(0xfff6da, .4, { emissive: 0xffe2a0, emissiveIntensity: 1.1 }),
          -w / 2 + 1.2 + i * 2.4, base + h - .32, -.42);
      if (opts.shelves) {
        shelfUnit(g, -w / 4 - .3, base + .1, -.62, w / 2 - .7, 3, opts.shelves);
        shelfUnit(g, w / 4 + .3, base + .1, -.62, w / 2 - .7, 3, opts.shelves);
      }
      if (opts.counter) {
        box(g, w * .52, 1.05, .8, M(opts.counter, .7), 0, base + .55, -.15);
        box(g, w * .56, .1, .92, M(0xffffff, .6), 0, base + 1.12, -.15);
      }
      const glass = box(g, w, h, .07, glassShop, 0, base + h / 2, .1, false);
      glass.castShadow = false;
      const frame = M(opts.frame || 0x2b2f36, .5, { metalness: .35 });
      box(g, w + .24, .22, .24, frame, 0, base + h + .08, .1);
      box(g, w + .24, .3, .3, frame, 0, base + .08, .1);
      const panes = Math.max(3, Math.round(w / 1.9));
      for (let i = 0; i <= panes; i++)
        box(g, .13, h, .16, frame, -w / 2 + i * (w / panes), base + h / 2, .12, false);
      return g;
    }
    function fenceRun(parent, x, z, w, alongX = true, color = 0xffffff, hgt = 1.05) {
      const g = new T.Group(); g.position.set(x, 0, z); if (!alongX) g.rotation.y = Math.PI / 2; parent.add(g);
      const fm = M(color, .8);
      box(g, w, .13, .09, fm, 0, hgt - .18, 0);
      box(g, w, .13, .09, fm, 0, .42, 0);
      const n = Math.max(2, Math.floor(w / .8));
      for (let i = 0; i <= n; i++) {
        const px = -w / 2 + i * (w / n);
        box(g, .2, hgt, .1, fm, px, hgt / 2 + .3, 0);
        const tip = cone(g, .15, .24, fm, px, hgt + .4, 0, 4);
        tip.rotation.y = Math.PI / 4; tip.scale.z = .5;
      }
      return g;
    }
    function stonePath(parent, x, z0, z1, w = 1.9) {
      const n = Math.max(2, Math.round(Math.abs(z1 - z0) / 1.15));
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n;
        const s = box(parent, w, .13, .95, texMat(walkTex, .95),
          x + (i % 2 ? .09 : -.09), .4, z0 + (z1 - z0) * t, false);
        s.rotation.y = (i % 2 ? .03 : -.03);
      }
    }
    function parkingPad(parent, x, z, w, d, spaces = 2, lineColor = 0xffffff) {
      const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
      box(g, w, .16, d, texMat(asphaltTex, .96), 0, .4, 0, false);
      box(g, w + .3, .2, .32, M(0xd9d4c6, .92), 0, .42, -d / 2 - .1, false); // curb
      for (let i = 0; i <= spaces; i++)
        box(g, .16, .05, d - .8, M(lineColor, .85), -w / 2 + i * (w / spaces), .5, 0, false);
      box(g, w - .5, .05, .16, M(lineColor, .85), 0, .5, -d / 2 + .55, false);
      return g;
    }
    function bush(parent, x, z, s = 1, color) {
      sph(parent, .62 * s, color ? M(color, .95, { flatShading: true }) : leafM[1], x, .68 * s, z, 1.15, .8, 1);
      sph(parent, .45 * s, leafM[0], x + .42 * s, .58 * s, z + .18 * s, 1, .75, 1);
      sph(parent, .4 * s, leafM[2], x - .45 * s, .55 * s, z - .1 * s, 1, .72, 1);
    }
    function planter(parent, x, z, color = 0xc96f4a) {
      cyl(parent, .52, .4, .72, M(color, .85), x, .72, z, 14);
      cyl(parent, .56, .56, .16, M(color, .8), x, 1.08, z, 14);
      sph(parent, .5, leafM[0], x, 1.42, z, 1, .78, 1);
      for (let i = 0; i < 5; i++)
        sph(parent, .13, M(flowerCols[i % flowerCols.length], .65),
          x + Math.cos(i * 1.26) * .36, 1.68, z + Math.sin(i * 1.26) * .36);
    }
    function tableSet(parent, x, z, umbrella = "#c96f4a", chairs = 2, y = .42) {
      const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
      cyl(g, .07, .09, 2.7, trunkM, 0, 1.35, 0, 8);
      cone(g, 1.85, .85, stripeMat(umbrella), 0, 2.95, 0, 14);
      sph(g, .14, M(0xf2c94c, .5), 0, 3.45, 0);
      cyl(g, .92, .92, .1, M(0xffffff, .6), 0, 1.02, 0, 20);
      cyl(g, .08, .3, .95, M(0x37424a, .55), 0, .5, 0, 10);
      cyl(g, .16, .12, .22, M(0xffffff, .6), .34, 1.18, .2, 10); // cup
      for (let i = 0; i < chairs; i++) {
        const a = i * (Math.PI * 2 / chairs) + .5;
        const cx = Math.cos(a) * 1.35, cz = Math.sin(a) * 1.35;
        box(g, .62, .09, .58, M(0xa8733f, .85), cx, .62, cz).rotation.y = -a;
        const back = box(g, .62, .78, .09, M(0xa8733f, .85), cx * 1.24, 1.0, cz * 1.24);
        back.rotation.y = -a + Math.PI / 2;
        for (const sx of [-1, 1]) cyl(g, .045, .045, .62, M(0x37424a, .6), cx + sx * .24, .31, cz, 8);
      }
      return g;
    }
    function flagPole(parent, x, z, colors = [0x2e9e5b, 0xffffff, 0xd64545], hgt = 6.4) {
      cyl(parent, .06, .09, hgt, M(0xd7dde2, .35, { metalness: .7 }), x, hgt / 2 + .35, z, 10);
      sph(parent, .14, M(0xf2c94c, .35, { metalness: .7 }), x, hgt + .48, z);
      cyl(parent, .42, .55, .5, M(0xd9d4c6, .9), x, .6, z, 14);
      colors.forEach((c, i) => {
        const f = box(parent, 1.85 - i * .12, .42, .05, M(c, .85), x + .98, hgt - .28 - i * .43, z, false);
        f.rotation.y = .12 - i * .05;
      });
    }
    function stringLights(parent, x1, y1, z1, x2, y2, z2) {
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n, sag = Math.sin(t * Math.PI) * .55;
        sph(parent, .11, M(0xfff2cf, .4, { emissive: 0xffcf7a, emissiveIntensity: 1.15 }),
          x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag, z1 + (z2 - z1) * t);
      }
    }
    function barrel(parent, x, z, color = 0x2e6da8) {
      cyl(parent, .44, .44, 1.15, M(color, .6, { metalness: .3 }), x, 1.12, z, 16);
      for (const dy of [.72, 1.12, 1.52]) {
        const band = add(parent, new T.TorusGeometry(.45, .045, 8, 22), M(0xd7dde2, .4, { metalness: .6 }), x, dy, z);
        band.rotation.x = Math.PI / 2;
      }
    }
    function tyreStack(parent, x, z, n = 3) {
      for (let i = 0; i < n; i++) {
        const t = add(parent, new T.TorusGeometry(.5, .23, 10, 22), M(0x1c1e22, .92), x, .78 + i * .46, z);
        t.rotation.x = Math.PI / 2;
        const hub = cyl(parent, .3, .3, .12, M(0xd7dde2, .3, { metalness: .75 }), x, .78 + i * .46, z, 16);
      }
    }
    function trafficCone(parent, x, z) {
      box(parent, .62, .09, .62, M(0xe8734a, .7), x, .59, z);
      cone(parent, .34, .95, M(0xf28c28, .65), x, 1.08, z, 14);
      cyl(parent, .22, .27, .24, M(0xffffff, .7), x, 1.05, z, 14);
    }
    function playgroundSlide(parent, x, z, ry = 0, color = 0xe85d75) {
      const g = new T.Group(); g.position.set(x, .42, z); g.rotation.y = ry; parent.add(g);
      box(g, 1.5, .18, 1.5, M(0xf2c94c, .7), 0, 2.05, -1.15); // platform
      cone(g, 1.45, 1.0, M(color, .7), 0, 3.6, -1.15, 4).rotation.y = Math.PI / 4;
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        cyl(g, .07, .07, 2.05, M(0x2e6da8, .55), sx * .65, 1.02, -1.15 + sz * .65, 8);
      for (let i = 0; i < 5; i++) box(g, .95, .08, .3, M(0x2e6da8, .6), 0, .42 + i * .42, -2.15 + i * .06, false);
      const chute = box(g, .95, .13, 3.6, M(color, .45), 0, 1.12, .85);
      chute.rotation.x = .58;
      for (const s of [-1, 1]) {
        const rail = box(g, .1, .3, 3.6, M(color, .5), s * .52, 1.28, .85);
        rail.rotation.x = .58;
      }
      return g;
    }
    function swingSet(parent, x, z, ry = 0) {
      const g = new T.Group(); g.position.set(x, .42, z); g.rotation.y = ry; parent.add(g);
      const bar = cyl(g, .07, .07, 4.4, M(0x2e7d74, .5), 0, 2.85, 0, 10);
      bar.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = cyl(g, .06, .06, 3.1, M(0x2e7d74, .5), s * 2.05, 1.45, sz * .42, 8);
        leg.rotation.x = sz * .3;
      }
      [-1.15, .15, 1.4].forEach((sx, i) => {
        const sway = (i - 1) * .14;
        for (const c of [-1, 1]) {
          const chain = cyl(g, .025, .025, 1.75, M(0x8a9299, .5, { metalness: .6 }), sx + c * .3, 1.98, sway, 6);
          chain.rotation.x = sway * .5;
        }
        box(g, .78, .09, .42, M([0xe85d75, 0xf2c94c, 0x2e9db8][i], .6), sx, 1.08, sway * 1.7);
      });
      return g;
    }
    function seesaw(parent, x, z, ry = 0) {
      const g = new T.Group(); g.position.set(x, .42, z); g.rotation.y = ry; parent.add(g);
      cone(g, .55, .95, M(0x2e6da8, .6), 0, .48, 0, 12);
      const plank = box(g, 4.3, .14, .55, M(0xf28c28, .6), 0, 1.08, 0);
      plank.rotation.z = .13;
      for (const s of [-1, 1]) {
        box(g, .7, .1, .6, M(0xe85d75, .6), s * 1.85, 1.08 + s * .27, 0).rotation.z = .13;
        const grip = cyl(g, .04, .04, .7, M(0x37424a, .55), s * 1.35, 1.42 + s * .2, 0, 8);
        grip.rotation.x = Math.PI / 2;
      }
      return g;
    }
    function car(parent, x, z, color, ry = 0, opts = {}) {
      const g = new T.Group(); g.position.set(x, opts.y ?? 0, z); g.rotation.y = ry; parent.add(g);
      contact(g, 0, 0, 3.6, 6.0, .1);
      const paint = new T.MeshPhysicalMaterial({ color, roughness: .22, metalness: .08, clearcoat: .85, clearcoatRoughness: .18, envMapIntensity: 1.25 });
      const dark = M(0x23262b, .75);
      // smooth extruded sedan profile (bevelled), not stacked boxes
      const profile=(pts,width,mat,bev=.1)=>{const sh=new T.Shape();
        pts.forEach(([px,py],i)=>i?sh.lineTo(px,py):sh.moveTo(px,py)); sh.closePath();
        const depth=width-bev*2;
        const geo=new T.ExtrudeGeometry(sh,{depth,steps:1,bevelEnabled:true,bevelThickness:bev,bevelSize:bev*.9,bevelSegments:3});
        const o=new T.Mesh(geo,mat); o.rotation.y=-Math.PI/2; o.position.x=depth/2;
        o.castShadow=o.receiveShadow=true; g.add(o); return o;};
      profile([[-2.18,.32],[-2.24,.62],[-2.12,.86],[-1.5,.92],[.9,.9],[1.75,.82],[2.18,.66],[2.24,.42],[2.05,.28],[-1.95,.26]],1.78,paint,.11);
      box(g, 1.94, .3, .34, dark, 0, .42, 2.38); // bumpers
      box(g, 1.94, .3, .34, dark, 0, .44, -2.4);
      box(g, 1.05, .24, .1, M(0x37424a, .4, { metalness: .5 }), 0, .72, 2.52, false); // grille
      for (let i = 0; i < 4; i++) box(g, .95, .035, .11, M(0xd7dde2, .3, { metalness: .7 }), 0, .63 + i * .07, 2.53, false);
      // cabin: glasshouse + painted roof + pillars
      const cabin = profile([[-1.38,.86],[-.8,1.34],[.42,1.38],[1.08,.88],[.6,.84],[-.9,.84]],1.56,glassMat,.09); cabin.castShadow = false;
      sph(g, 1, paint, 0, 1.56, -.34, .8, .19, 1.12);
      for (const s of [-1, 1]) {
        const aPillar = box(g, .09, .72, .12, paint, s * .82, 1.24, .86); aPillar.rotation.x = .42;
        box(g, .09, .66, .11, paint, s * .85, 1.22, -.32);
        const cPillar = box(g, .1, .7, .14, paint, s * .82, 1.24, -1.42); cPillar.rotation.x = -.45;
        // headlights / taillights / mirrors / handles / side trim
        sph(g, .17, M(0xfff3c4, .15, { emissive: 0xffdf8a, emissiveIntensity: .9 }),
          s * .64, .78, 2.5, 1.35, .72, .5);
        box(g, .5, .14, .07, M(0xc22e35, .28, { emissive: 0x8f1016, emissiveIntensity: .65 }), s * .6, .86, -2.52);
        box(g, .3, .07, .12, paint, s * 1.04, 1.3, .78);
        box(g, .1, .24, .34, paint, s * 1.12, 1.28, .78);
        box(g, .04, .17, .26, glassMat, s * 1.18, 1.28, .78, false);
        box(g, .05, .06, .42, M(0xd7dde2, .35, { metalness: .7 }), s * 1.0, 1.02, .28, false);
        box(g, .05, .06, .42, M(0xd7dde2, .35, { metalness: .7 }), s * 1.0, 1.02, -1.05, false);
        box(g, .04, .1, 3.5, M(0xffffff, .45), s * .99, .68, -.05, false);
        for (const zz of [1.52, -1.52]) {
          const arch = add(g, new T.TorusGeometry(.47, .09, 8, 18, Math.PI), dark, s * .96, .42, zz);
          arch.rotation.y = Math.PI / 2;
          const wheel = cyl(g, .4, .4, .3, M(0x17191d, .94), s * .9, .4, zz, 22);
          wheel.rotation.z = Math.PI / 2;
          const rim = cyl(g, .24, .24, .32, M(0xd7dde2, .22, { metalness: .85 }), s * .9, .4, zz, 18);
          rim.rotation.z = Math.PI / 2;
          for (let sp = 0; sp < 5; sp++) {
            const spoke = box(g, .34, .07, .16, M(0x9aa4ad, .3, { metalness: .8 }), s * 1.02, .4, zz, false);
            spoke.rotation.x = sp * Math.PI * 2 / 5;
            spoke.position.y = .4 + Math.sin(sp * 1.256) * .1;
            spoke.position.z = zz + Math.cos(sp * 1.256) * .1;
          }
          sph(g, .09, M(0x37424a, .4), s * 1.07, .4, zz);
        }
      }
      // plates, exhaust, antenna, wipers
      for (const s of [1, -1]) {
        const plate = add(g, new T.PlaneGeometry(.78, .24), plateMat, 0, .46, s * 2.57, false);
        if (s < 0) plate.rotation.y = Math.PI;
      }
      const exhaust = cyl(g, .07, .07, .34, M(0x8a9299, .35, { metalness: .8 }), .62, .3, -2.56, 10);
      exhaust.rotation.x = Math.PI / 2;
      cyl(g, .02, .03, .62, dark, .55, 1.95, -1.25, 6);
      for (const s of [-1, 1]) {
        const wiper = box(g, .05, .62, .04, dark, s * .34, 1.32, 1.06, false);
        wiper.rotation.x = .5; wiper.rotation.z = s * .35;
      }
      if (opts.hoodOpen) {
        box(g, 1.45, .34, 1.05, M(0x2b2f36, .8), 0, .98, 1.72); // engine bay
        box(g, .85, .3, .7, M(0x5a646e, .45, { metalness: .6 }), -.12, 1.18, 1.7);
        box(g, .4, .22, .4, M(0xc23b4e, .6), .48, 1.14, 1.95);
        cyl(g, .13, .13, .3, M(0xf2c94c, .6), -.55, 1.16, 1.45, 10);
        const hood = box(g, 1.62, .08, 1.35, paint, 0, 1.72, 1.62);
        hood.rotation.x = -.92;
        const prop = cyl(g, .025, .025, 1.05, M(0x8a9299, .4, { metalness: .7 }), .68, 1.32, 2.0, 6);
        prop.rotation.x = .35;
      }
      if (opts.police) {
        box(g, 2.0, .42, 4.5, M(0xffffff, .45), 0, .86, 0);
        box(g, 2.02, .2, 4.52, M(0x1d4e89, .45), 0, .6, 0);
        for (const s of [-1, 1]) {
          const sign = add(g, new T.PlaneGeometry(1.7, .4), signMat("پلیس", "#1d4e89"), s * 1.02, .88, -.15, false);
          sign.rotation.y = s * Math.PI / 2;
        }
        box(g, 1.35, .14, .46, M(0x23262b, .6), 0, 1.82, -.34);
        box(g, .58, .2, .4, M(0xff2a2a, .25, { emissive: 0xff0000, emissiveIntensity: 1.9 }), -.34, 1.98, -.34);
        box(g, .58, .2, .4, M(0x2266ff, .25, { emissive: 0x0044ff, emissiveIntensity: 1.9 }), .34, 1.98, -.34);
      }
      if (opts.ambulance) {
        box(g, 2.02, 1.5, 3.0, M(0xffffff, .42), 0, 1.42, -1.0); // patient box
        box(g, 2.06, .3, 4.55, M(0xd63a3a, .42), 0, .72, 0);
        box(g, 2.06, .22, 3.04, M(0xd63a3a, .42), 0, 2.02, -1.0);
        for (const s of [-1, 1]) {
          box(g, .06, .85, .3, M(0xd63a3a, .42), s * 1.03, 1.5, -1.0);
          box(g, .06, .3, .85, M(0xd63a3a, .42), s * 1.03, 1.5, -1.0);
          box(g, .05, .55, .8, glassMat, s * 1.03, 1.78, -2.05, false);
          const sign = add(g, new T.PlaneGeometry(1.5, .36), signMat("آمبولانس", "#d63a3a"), s * 1.04, 1.02, -1.0, false);
          sign.rotation.y = s * Math.PI / 2;
        }
        box(g, .3, .85, .06, M(0xd63a3a, .42), 0, 1.5, -2.53);
        box(g, .85, .3, .06, M(0xd63a3a, .42), 0, 1.5, -2.53);
        box(g, .05, 1.42, .05, M(0xb9c2ca, .6), 0, 1.42, -2.52, false);
        box(g, 1.3, .13, .42, M(0x23262b, .6), 0, 2.28, -1.0);
        box(g, .55, .19, .38, M(0xff2a2a, .25, { emissive: 0xff0000, emissiveIntensity: 1.9 }), -.32, 2.43, -1.0);
        box(g, .55, .19, .38, M(0x2266ff, .25, { emissive: 0x0044ff, emissiveIntensity: 1.9 }), .32, 2.43, -1.0);
      }
      return g;
    }
    function person(parent, x, z, shirt, pants, ry = 0, s = 1, opts = {}) {
      const g = new T.Group(); g.position.set(x, opts.y ?? .42, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
      const upper = new T.Group(); upper.position.y = .78; upper.rotation.x = opts.lean || 0; g.add(upper);
      sph(upper, .32, M(shirt, .85), 0, .34, 0, .82, 1.2, .58);
      if (opts.apron) box(upper, .44, .62, .08, M(opts.apron, .85), 0, .22, .19);
      sph(upper, .22, M(opts.skin || 0xe8b48c, .68), 0, .92, 0);
      if (opts.scarf) {
        sph(upper, .26, M(opts.scarf, .9), 0, .96, -.03, 1, .95, 1);
        sph(upper, .2, M(opts.skin || 0xe8b48c, .68), 0, .9, .08);
      } else if (opts.cap) {
        sph(upper, .235, M(opts.cap, .8), 0, 1.0, -.02, 1, .62, 1);
        box(upper, .34, .05, .3, M(opts.cap, .8), 0, .98, .24);
      } else {
        sph(upper, .225, M(opts.hair || 0x3a2a1c, .95), 0, 1.0, -.04, 1, .74, 1);
      }
      for (const sd of [-1, 1]) {
        const arm = cyl(upper, .075, .065, .66, M(shirt, .85), sd * .34, .3, opts.armForward ? .22 : 0, 8);
        arm.rotation.z = sd * .16;
        if (opts.armForward) arm.rotation.x = -1.05;
        sph(upper, .085, M(opts.skin || 0xe8b48c, .68), sd * .4, opts.armForward ? .18 : -.04, opts.armForward ? .52 : 0);
        cyl(g, .095, .08, .78, M(pants, .9), sd * .14, .4, 0, 8);
        box(g, .15, .09, .32, M(opts.shoes || 0xffffff, .7), sd * .14, .045, .07);
      }
      if (opts.tool) { // wrench in hand
        const wr = box(upper, .07, .5, .07, M(0x9aa4ad, .35, { metalness: .8 }), .44, .05, .6);
        wr.rotation.x = .7;
      }
      return g;
    }
    function stall(parent, x, z, canopyColor, goods = 0) {
      const g = new T.Group(); g.position.set(x, .54, z); parent.add(g);
      box(g, 3.3, 1.0, 1.45, texMat(woodTex, .9), 0, .52, 0);
      box(g, 3.55, .13, 1.7, M(0xa8733f, .82), 0, 1.08, 0);
      box(g, 3.3, .5, .08, stripeMat(canopyColor), 0, .62, .76); // front cloth
      const fruit = [0xe8452e, 0xf28c28, 0x7ac74f, 0xe85d75, 0xf2c94c, 0xb45ce0];
      for (let i = 0; i < 5; i++) {
        box(g, .56, .3, .88, M(0xb98a4f, .9), -1.28 + i * .64, 1.28, .16);
        for (let j = 0; j < 6; j++)
          sph(g, .145, M(fruit[(i + j + goods) % 6], .5),
            -1.42 + i * .64 + (j % 3) * .17, 1.52 + Math.floor(j / 3) * .13, -.02 + (j % 2) * .34);
      }
      for (const sx of [-1.62, 1.62]) for (const sz of [-.82, .82])
        cyl(g, .06, .07, 2.95, trunkM, sx, 1.48, sz, 8);
      const roof = prism(g, 4.0, 1.05, 2.35, stripeMat(canopyColor), 0, 2.92, 0, { plain: true });
      roof.rotation.y = Math.PI / 2;
      for (let i = 0; i < 6; i++)
        sph(g, .27, stripeMat(canopyColor), -1.55 + i * .62, 2.86, 1.16, 1, .55, .4);
      person(g, .75, -1.5, 0xffffff, 0xc23b4e, 0, .95, { apron: 0x2e7d74, y: 0 });
      box(g, .55, .75, .55, M(0xb98a4f, .9), -2.0, .38, .75); // side crates
      box(g, .5, .6, .5, M(0xa87c44, .9), -2.0, 1.05, .75);
      sph(g, .16, M(0xe8452e, .55), -2.1, 1.45, .7); sph(g, .16, M(0xf2c94c, .55), -1.9, 1.45, .82);
      return g;
    }

    /* ----- plots + buildings: every building owns its lot ----- */
    const LOT_W = 15, LOT_D = 15;
    function plotBase(it, tint = 0xffffff) {
      const g = new T.Group(); g.position.set(it.x, 0, it.z); world.add(g);
      box(g, LOT_W + .5, .22, LOT_D + .5, M(0xd9d4c6, .95), 0, .1, 0, false); // stone kerb
      box(g, LOT_W, .36, LOT_D, lawnMat(tint), 0, .24, 0, false);
      return g;
    }
    /* front garden inside the lot: fence + gate, stone path, beds, trees.
       Nothing here crosses z = 7.5 (lot edge) toward sidewalk/road. */
    function yardDress(g, it, opts = {}) {
      const pathX = opts.pathX || 0;
      if (!opts.noPath) stonePath(g, pathX, opts.pathFrom ?? 2.4, 7.35);
      if (!opts.noFence) {
        const fc = opts.fenceColor || 0xffffff;
        const gaps = [[pathX - 1.15, pathX + 1.15]];
        if (opts.drivewaySide) gaps.push([opts.drivewaySide * 4.85 - 2.4, opts.drivewaySide * 4.85 + 2.4]);
        gaps.sort((a, b) => a[0] - b[0]);
        let cursor = -LOT_W / 2;
        for (const [ga, gb] of [...gaps, [LOT_W / 2, LOT_W / 2]]) {
          const segW = Math.min(ga, LOT_W / 2) - cursor;
          if (segW > 1.1) fenceRun(g, cursor + segW / 2, 7.28, segW, true, fc, opts.fenceH || 1.0);
          cursor = Math.max(cursor, gb);
        }
        fenceRun(g, -7.28, 3.4, 7.6, false, fc, opts.fenceH || 1.0);
        fenceRun(g, 7.28, 3.4, 7.6, false, fc, opts.fenceH || 1.0);
        // gate posts with ball finials
        for (const s of [-1, 1]) {
          box(g, .3, 1.55, .3, M(0xf0ead8, .85), pathX + s * 1.3, 1.05, 7.28);
          sph(g, .21, M(0xf0ead8, .85), pathX + s * 1.3, 1.95, 7.28);
        }
      }
      if (!opts.noBeds) {
        if (opts.skipBed !== "left") flowerBed(g, -4.7, 6.55, 4.6);
        if (opts.skipBed !== "right") flowerBed(g, 4.7, 6.55, 4.6);
      }
      const kinds = ["round", "blossom", "pine", "autumn", "round", "round"];
      if (opts.treeSide !== "right") tree(g, -6.35, opts.treeZ ?? 4.9, .88, kinds[it.n % kinds.length], .42);
      if (opts.treeSide !== "left" && it.n % 2 === 0) tree(g, 6.35, 4.2, .78, kinds[(it.n + 3) % kinds.length], .42);
      bush(g, -6.6, 1.4, .95); bush(g, 6.6, 1.2, .85);
      if (opts.mailbox) {
        cyl(g, .06, .07, 1.1, trunkM, pathX + 1.85, .95, 6.95, 8);
        box(g, .78, .42, .5, M(0x2e7d74, .6), pathX + 1.85, 1.68, 6.95);
        const top = cyl(g, .25, .25, .78, M(0x35907f, .6), pathX + 1.85, 1.9, 6.95, 12);
        top.rotation.z = Math.PI / 2;
        box(g, .07, .38, .07, M(0xc23b4e, .55), pathX + 2.3, 1.95, 6.95);
        box(g, .5, .3, .04, M(0xffffff, .7), pathX + 1.85, 1.68, 7.22, false);
      }
      lamp(g, -6.9, 6.9, .42);
      return g;
    }
    function shellWalls(g, w, d, h, bz, st) {
      const front = bz + d / 2, base = .42;
      contact(g, 0, bz, w + 5, d + 5, .44);
      box(g, w + .8, .62, d + .8, texMat(stoneTex, .95), 0, .62, bz, false); // stone plinth
      box(g, w, h, d, wallMat(st.wall, st.tex), 0, base + h / 2, bz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        cyl(g, .3, .34, h, M(0xffffff, .82), sx * (w / 2 - .05), base + h / 2, bz + sz * (d / 2 - .05), 12);
      box(g, w + .34, .42, d + .34, M(st.trim || 0xffffff, .82), 0, base + h - .18, bz); // cornice
      if (h > 6.4) box(g, w + .2, .3, d + .2, M(st.trim || 0xffffff, .85), 0, base + h * .52, bz); // floor band
      return front;
    }
    function houseBuilding(it, st, big) {
      const g = plotBase(it);
      const w = big ? 11.2 : 10.2, d = 8.8, h = big ? 6.6 : 4.9, bz = -2.25;
      const front = shellWalls(g, w, d, h, bz, st);
      prism(g, w + 1.3, big ? 3.3 : 3.0, d + 1.1, roofMat(st.roof), 0, .42 + h, bz);
      // dormer on the front slope
      const dorm = new T.Group(); dorm.position.set(-w * .26, .42 + h + .95, front - .55); g.add(dorm);
      box(dorm, 1.7, 1.75, 1.5, wallMat(st.wall, st.tex), 0, 0, 0);
      prism(dorm, 2.1, .95, 1.9, roofMat(st.roof), 0, .88, 0, { plain: true });
      windowUnit(dorm, 0, .05, .78, 0, .95, 1.2, true);
      box(g, .9, 2.2, .9, texMat(brickTex, .92), w * .3, .42 + h + 2.3, bz - .9); // chimney
      box(g, 1.12, .3, 1.12, M(0x7d6f5e, .9), w * .3, .42 + h + 3.5, bz - .9);
      sph(g, .42, smokeMat,
        w * .3 + .25, .42 + h + 4.15, bz - .9, 1, .8, 1).castShadow = false;
      sph(g, .58, smokeMat,
        w * .3 + .75, .42 + h + 4.75, bz - 1.05, 1, .78, 1).castShadow = false;
      doorUnit(g, 0, front + .04, st.roof, 1.65, 3.0, { sidelights: big, canopyColor: st.roof });
      // porch deck with columns
      box(g, 5.4, .3, 2.3, texMat(woodTex, .9), 0, .5, front + 1.15, false);
      for (const s of [-1, 1]) cyl(g, .13, .16, 3.35, M(0xffffff, .78), s * 2.45, 2.3, front + 2.05, 12);
      const porchRoof = box(g, 5.9, .16, 2.7, roofMat(st.roof), 0, 4.12, front + 1.2);
      porchRoof.rotation.x = .14;
      planter(g, -2.9, front + 1.7, st.roof); planter(g, 2.9, front + 1.7, st.roof);
      windowUnit(g, -w * .33, 2.75, front + .06, 0, 1.4, 1.75, it.n % 3 === 0,
        { shutters: st.roof, flowerBox: true });
      windowUnit(g, w * .33, 2.75, front + .06, 0, 1.4, 1.75, false,
        { shutters: st.roof, flowerBox: true });
      if (big) {
        windowUnit(g, -w * .33, 5.75, front + .06, 0, 1.3, 1.6, false, { shutters: st.roof });
        windowUnit(g, w * .33, 5.75, front + .06, 0, 1.3, 1.6, true, { shutters: st.roof });
      }
      windowUnit(g, w / 2 + .06, 2.8, bz + 1.7, Math.PI / 2, 1.25, 1.6, true);
      windowUnit(g, w / 2 + .06, 2.8, bz - 2.0, Math.PI / 2);
      windowUnit(g, -w / 2 - .06, 2.8, bz + .5, -Math.PI / 2, 1.25, 1.6, false, { shutters: st.roof });
      windowUnit(g, -w / 2 - .06, 2.8, bz - 2.4, -Math.PI / 2);
      // driveway + carport on one side, inside the lot
      const side = it.n % 2 === 1 ? -1 : 1;
      parkingPad(g, side * 4.85, 5.0, 4.5, 4.9, 1);
      car(g, side * 4.85, 4.92, [0xd64545, 0x2e6da8, 0x7ac74f, 0xf2b134, 0xe85d75, 0x8a6fd6][it.n % 6], 0, { y: .48 });
      if (big) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1])
          cyl(g, .09, .11, 3.1, M(0xffffff, .8), side * 4.85 + sx * 2.05, 2.0, 5.0 + sz * 2.25, 10);
        const carport = box(g, 4.9, .16, 5.2, roofMat(st.roof), side * 4.85, 3.68, 5.0);
        carport.rotation.z = side * .05;
      }
      // bicycle leaning by the porch
      const bike = new T.Group(); bike.position.set(-3.9, .42, front + 1.5); bike.rotation.y = .5; g.add(bike);
      for (const zz of [-.62, .62]) {
        const wh = add(bike, new T.TorusGeometry(.42, .045, 8, 22), M(0x2b2f36, .7), 0, .44, zz);
        wh.rotation.y = Math.PI / 2;
      }
      const frameBar = cyl(bike, .04, .04, 1.25, M(0xc23b4e, .5), 0, .78, 0, 8);
      frameBar.rotation.x = Math.PI / 2.25;
      box(bike, .3, .08, .42, M(0x6b4a2f, .85), 0, 1.06, -.5);
      const bars = cyl(bike, .035, .035, .62, M(0x8a9299, .4, { metalness: .7 }), 0, 1.12, .66, 8);
      bars.rotation.z = Math.PI / 2;
      yardDress(g, it, { mailbox: true, treeSide: side > 0 ? "left" : "right", skipBed: side > 0 ? "right" : "left", drivewaySide: side, pathFrom: front + 2.2 });
      it.pinH = .42 + h + (big ? 3.6 : 3.3) + .8;
      return g;
    }
    function venueBuilding(it, st) {
      const g = plotBase(it);
      const kind = it.arg;
      const w = kind === "garage" || kind === "market" ? 13.2 : 12.6;
      const d = 9.4, h = st.h, bz = -2.25;
      const front = shellWalls(g, w, d, h, bz, st);
      const base = .42;
      if (st.gable) prism(g, w + 1.4, 3.2, d + 1.1, roofMat(st.roof), 0, base + h, bz);
      else hipRoof(g, w + 1.4, kind === "garage" ? 2.0 : 2.9, d + 1.1, roofMat(st.roof), 0, base + h, bz);
      signBand(g, 0, base + h - 1.05, front + .16, Math.min(10.2, 3.4 + st.label.length * .72), st.label, st.sign);
      const upperY = base + h - 2.75;
      const upperWindows = (xs = [-4.6, -2.6, 2.6, 4.6], warmAt = 1) =>
        xs.forEach((dx, i) => windowUnit(g, dx, upperY, front + .06, 0, 1.3, 1.65, i === warmAt));
      const sideWindows = () => {
        windowUnit(g, w / 2 + .06, 3.1, bz + 1.9, Math.PI / 2, 1.3, 1.65, true);
        windowUnit(g, w / 2 + .06, 3.1, bz - 2.0, Math.PI / 2);
        windowUnit(g, -w / 2 - .06, 3.1, bz + .4, -Math.PI / 2, 1.3, 1.65);
        windowUnit(g, -w / 2 - .06, 3.1, bz - 2.6, -Math.PI / 2, 1.3, 1.65, true);
      };
      const ramp = (x) => {
        const r = box(g, 1.5, .14, 3.4, M(0xd9d4c6, .92), x, .52, front + 1.9, false);
        r.rotation.x = -.1;
        for (const s of [-1, 1]) {
          const rail = cyl(g, .045, .045, 3.3, M(0x8a9299, .4, { metalness: .7 }), x + s * .72, 1.05, front + 1.9, 8);
          rail.rotation.x = Math.PI / 2 - .1;
        }
      };

      if (kind === "garage") {
        /* real workshop: open roller door, lit interior, lift + tools,
           two proper cars on its own forecourt, mechanic at work */
        box(g, 13.6, .18, 4.95, texMat(asphaltTex, .96), 0, .45, 5.0, false); // forecourt apron
        box(g, 13.6, .05, .18, M(0xf2c94c, .85), 0, .56, 7.35, false);
        // wide opening with dark interior
        box(g, 6.4, 4.3, .25, M(0x1d242c, .98), -2.9, base + 2.15, front + .02, false);
        box(g, 6.0, .16, 1.6, M(0x4a5158, .95), -2.9, base + .1, front + .55, false); // workshop floor
        box(g, 6.9, .5, .6, M(0x37424a, .6), -2.9, base + 4.55, front + .22); // lintel
        const roll = cyl(g, .42, .42, 6.3, M(0x9fb4c4, .45, { metalness: .45 }), -2.9, base + 4.28, front + .3, 18);
        roll.rotation.z = Math.PI / 2;
        for (let i = 0; i < 3; i++) // partly raised shutter slats
          box(g, 6.3, .3, .1, M(0x9fb4c4, .45, { metalness: .45 }), -2.9, base + 3.95 - i * .32, front + .34, false);
        for (const s of [-1, 1]) box(g, .34, 4.3, .5, M(0x5a646e, .55, { metalness: .4 }), -2.9 + s * 3.3, base + 2.15, front + .2);
        // interior: two-post lift with a car raised, tool cabinet, shelves, lamp
        for (const s of [-1, 1]) {
          box(g, .42, 3.6, .42, M(0x2e6da8, .55), -2.9 + s * 1.85, base + 1.8, front + .75);
          const armL = box(g, 1.5, .16, .3, M(0x2e6da8, .55), -2.9 + s * 1.1, base + 1.05, front + .75);
          armL.rotation.z = s * .12;
        }
        const lifted = car(g, -2.9, front + .8, 0x3d9db8, Math.PI / 2, { y: base + 1.05 });
        lifted.scale.setScalar(.92);
        box(g, 1.5, 2.2, .6, M(0xc23b4e, .55), -5.55, base + 1.1, front + .55); // tool cabinet
        for (let i = 0; i < 4; i++) box(g, 1.3, .08, .06, M(0xd7dde2, .4), -5.55, base + .5 + i * .48, front + .88, false);
        shelfUnit(g, -.35, base + .1, front + .42, 1.9, 3, [0x2e6da8, 0xf2b134, 0xc23b4e, 0x7ac74f, 0xd7dde2]);
        sph(g, .2, M(0xfff6da, .4, { emissive: 0xffe2a0, emissiveIntensity: 1.5 }),
          -2.9, base + 3.95, front + .8);
        cone(g, .55, .45, M(0x37424a, .6), -2.9, base + 4.25, front + .8, 14);
        // office door + window on the right of the facade
        doorUnit(g, 4.9, front + .04, 0x3c5a78, 1.6, 3.0, { canopyColor: 0x3c5a78 });
        windowUnit(g, 2.6, 3.0, front + .06, 0, 1.7, 1.8, true);
        upperWindows([-4.6, -1.6, 1.6, 4.6], 2);
        sideWindows();
        // two cars on the forecourt; one with its bonnet up
        car(g, -3.6, 4.85, 0xb84a5e, 0, { y: .54, hoodOpen: true });
        person(g, -1.95, 6.55, 0x2e6da8, 0x2b2f36, -2.25, 1.0,
          { cap: 0xc23b4e, lean: .42, armForward: true, tool: true, y: .54 });
        car(g, 3.3, 4.85, 0xf2b134, 0, { y: .54 });
        person(g, 5.15, 6.3, 0x2e7d74, 0x3c4652, -1.2, .96, { y: .54 });
        tyreStack(g, 6.35, 3.1, 4); tyreStack(g, 6.35, 4.45, 2);
        barrel(g, -6.45, 3.0, 0x2e6da8); barrel(g, -6.45, 4.05, 0xc23b4e);
        trafficCone(g, -.4, 7.05); trafficCone(g, 5.9, 7.05);
        projectingSign(g, 6.15, 4.6, front, "🔧", "#3c5a78");
        yardDress(g, it, { noPath: true, noBeds: true, noFence: true, treeSide: "right", treeZ: 6.4 });
      } else if (kind === "pharmacy") {
        storefront(g, -3.2, front, 6.0, 3.6, {
          interior: 0xe8f5ec, frame: 0x2e9e5b,
          shelves: [0xffffff, 0x7ac74f, 0x2e9db8, 0xf2c94c, 0xe85d75, 0xb45ce0] });
        storefront(g, 4.35, front, 3.4, 3.6, {
          interior: 0xe8f5ec, frame: 0x2e9e5b,
          shelves: [0xffffff, 0x2e9e5b, 0xf28c28, 0x2e6da8] });
        // automatic sliding door between the windows
        box(g, 2.2, 3.55, .3, M(0x2e9e5b, .55), .95, base + 1.78, front + .1);
        for (const s of [-1, 1])
          box(g, .98, 3.3, .12, glassShop, .95 + s * .52, base + 1.68, front + .24, false);
        box(g, .5, .16, .14, M(0x23262b, .6), .95, base + 3.68, front + .3, false); // sensor
        sph(g, .07, M(0xff5a5a, .5, { emissive: 0xff2222, emissiveIntensity: 1.4 }),
          .95, base + 3.68, front + .4);
        awning(g, 0, base + 4.05, front + .95, 11.4, "#2e9e5b");
        // glowing green cross, projecting + on the facade
        projectingSign(g, -6.0, 4.7, front, "✚", "#2e9e5b");
        box(g, .55, 1.9, .3, M(0x2e9e5b, .5, { emissive: 0x1d7a44, emissiveIntensity: .55 }),
          5.9, base + h - 2.6, front + .22);
        box(g, 1.5, .55, .3, M(0x2e9e5b, .5, { emissive: 0x1d7a44, emissiveIntensity: .55 }),
          5.9, base + h - 2.35, front + .22);
        upperWindows([-4.6, -2.4, 0, 2.4], 0);
        sideWindows();
        ramp(.95);
        planter(g, -5.9, front + 1.5, 0x2e9e5b); planter(g, 6.0, front + 1.5, 0x2e9e5b);
        person(g, 2.6, 5.6, 0xffffff, 0x2e7d74, Math.PI, .96, { scarf: 0x2e9e5b });
        yardDress(g, it, { pathX: .95, pathFrom: front + 2.6 });
      } else if (kind === "bank") {
        // columned portico + pediment + wide steps
        for (const dx of [-4.9, -3.3, 3.3, 4.9]) {
          cyl(g, .36, .44, h - 1.15, M(0xffffff, .68), dx, base + (h - 1.15) / 2 + .35, front + 1.55, 16);
          box(g, 1.05, .34, 1.05, M(0xffffff, .7), dx, base + h - .62, front + 1.55);
          box(g, 1.05, .4, 1.05, M(0xf0ead8, .8), dx, base + .55, front + 1.55);
        }
        box(g, w + .7, .42, 2.9, M(0xffffff, .75), 0, base + h - .28, front + 1.45);
        prism(g, w + .9, 1.55, 3.1, roofMat(st.roof), 0, base + h - .06, front + 1.45, { plain: true });
        box(g, 7.6, .26, 3.4, M(0xe4ddcb, .92), 0, .5, front + 1.7, false);
        box(g, 6.6, .26, 2.7, M(0xd9d4c6, .92), 0, .72, front + 1.45, false);
        box(g, 5.6, .26, 2.0, M(0xe4ddcb, .92), 0, .94, front + 1.2, false);
        doorUnit(g, 0, front + .04, 0x147d74, 2.5, 3.5, { double: true, canopy: false, base: 1.02 });
        windowUnit(g, -4.1, 3.3, front + .06, 0, 1.6, 2.5, true, { arch: true });
        windowUnit(g, 4.1, 3.3, front + .06, 0, 1.6, 2.5, false, { arch: true });
        upperWindows([-4.6, -2.4, 0, 2.4, 4.6], 2);
        sideWindows();
        // ATM in its own lit niche + gold coin sign
        box(g, 1.5, 2.7, .7, M(0x147d74, .55), -6.35, base + 1.35, front + 1.1);
        box(g, 1.05, .85, .12, glassMat, -6.35, base + 1.95, front + 1.48, false);
        box(g, .8, .14, .1, M(0x23262b, .6), -6.35, base + 1.25, front + 1.48, false);
        box(g, .34, .5, .1, M(0xf2c94c, .5), -6.35, base + .78, front + 1.48, false);
        const coin = cyl(g, .72, .72, .18, M(0xf2c94c, .3, { metalness: .7 }), 6.35, 3.6, front + 1.1, 26);
        coin.rotation.x = Math.PI / 2;
        cyl(g, .08, .08, 2.9, trunkM, 6.35, 1.85, front + 1.1, 8);
        parkingPad(g, 4.85, 5.0, 4.5, 4.9, 2);
        car(g, 3.75, 4.92, 0xe8edf1, 0, { y: .48 });
        flagPole(g, -6.5, 5.9);
        person(g, -2.2, 5.4, 0x37424a, 0x23262b, Math.PI, .98);
        yardDress(g, it, { treeSide: "left", skipBed: "right", drivewaySide: 1, pathFrom: front + 3.2 });
      } else if (kind === "hospital") {
        // emergency canopy + marked ambulance bay in its own yard
        const can = box(g, 7.4, .22, 3.1, M(0xd63a3a, .55), -1.6, 4.55, front + 1.55);
        box(g, 7.4, .75, .18, M(0xffffff, .65), -1.6, 4.15, front + 3.05);
        const emFace = add(g, new T.PlaneGeometry(5.6, .62), signMat("اورژانس", "#d63a3a"), -1.6, 4.15, front + 3.16, false);
        for (const dx of [-4.9, 1.7]) cyl(g, .11, .13, 4.1, M(0xd7dde2, .4, { metalness: .6 }), dx, 2.45, front + 2.85, 10);
        doorUnit(g, -1.6, front + .04, 0x2e9e7b, 2.7, 3.4, { double: true, canopy: false });
        windowUnit(g, -5.1, 3.1, front + .06, 0, 1.5, 1.9, true);
        windowUnit(g, 3.4, 3.1, front + .06, 0, 1.5, 1.9, false);
        windowUnit(g, 5.3, 3.1, front + .06, 0, 1.5, 1.9, true);
        upperWindows([-5.0, -3.0, -1.0, 1.0, 3.0, 5.0], 3);
        const midY = 5.55;
        [-5.0, -3.0, 3.0, 5.0].forEach((dx, i) =>
          windowUnit(g, dx, midY, front + .06, 0, 1.3, 1.6, i % 2 === 0));
        sideWindows();
        box(g, .62, 2.2, .36, M(0xd64545, .5, { emissive: 0x8f1016, emissiveIntensity: .35 }), 5.6, base + h + 1.15, front - .7);
        box(g, 1.7, .62, .36, M(0xd64545, .5, { emissive: 0x8f1016, emissiveIntensity: .35 }), 5.6, base + h + 1.42, front - .7);
        parkingPad(g, 4.6, 5.0, 5.2, 4.9, 1, 0xd63a3a);
        car(g, 4.6, 4.92, 0xffffff, 0, { y: .48, ambulance: true });
        ramp(-1.6);
        person(g, -4.6, 6.1, 0xffffff, 0x2e9db8, .6, .96, { scarf: 0xffffff });
        planter(g, -6.1, front + 1.4, 0x2e9e7b);
        yardDress(g, it, { pathX: -1.6, treeSide: "left", skipBed: "right", drivewaySide: 1, pathFrom: front + 3.4 });
      } else if (kind === "school") {
        // clock tower, flag, playground yard
        box(g, 2.6, 5.4, 2.6, wallMat(st.wall, st.tex), -w / 2 + 1.45, base + h + 1.9, front - 1.45);
        cone(g, 2.25, 2.5, roofMat(st.roof), -w / 2 + 1.45, base + h + 5.85, front - 1.45, 4).rotation.y = Math.PI / 4;
        const clock = cyl(g, .88, .88, .18, M(0xffffff, .55), -w / 2 + 1.45, base + h + 3.3, front - .1, 26);
        clock.rotation.x = Math.PI / 2;
        box(g, .1, .66, .07, M(0x2b2f36, .6), -w / 2 + 1.45, base + h + 3.48, front + .02, false);
        box(g, .56, .1, .07, M(0x2b2f36, .6), -w / 2 + 1.7, base + h + 3.3, front + .02, false);
        doorUnit(g, 0, front + .04, 0xe8734a, 2.5, 3.4, { double: true, canopyColor: 0xe8734a });
        [-4.6, -2.7, 2.7, 4.6].forEach((dx, i) =>
          windowUnit(g, dx, 3.0, front + .06, 0, 1.5, 1.9, i % 2 === 0,
            { frame: [0xe85d75, 0x2e9db8, 0xf2b134, 0x7ac74f][i] }));
        upperWindows([-4.6, -2.7, 0, 2.7, 4.6], 0);
        sideWindows();
        box(g, 6.4, .16, 4.4, M(0x9fd8c9, .95), 4.15, .46, 5.15, false); // soft play surface
        playgroundSlide(g, 5.3, 5.5, Math.PI, 0xe85d75);
        swingSet(g, -4.5, 5.9, 0);
        seesaw(g, .2, 6.35, .25);
        flagPole(g, -6.55, 3.2);
        person(g, -2.4, 5.2, 0xf2b134, 0x2e6da8, .5, .76);
        person(g, 2.5, 6.5, 0x2e9db8, 0x4a3b52, -.6, .76, { scarf: 0xe85d75 });
        person(g, -6.1, 6.6, 0xe8734a, 0x2b2f36, .9, .92);
        yardDress(g, it, { fenceColor: 0xf2b134, noBeds: true, treeSide: "right", treeZ: 3.1, pathFrom: front + 2.2 });
      } else if (kind === "gym") {
        storefront(g, 0, front, 10.6, 3.7, { interior: 0x37424a, frame: 0x23262b });
        // treadmills + bikes silhouetted behind the glass
        for (let i = 0; i < 4; i++) {
          const tx = [-4.7, -2.95, 2.95, 4.7][i];
          box(g, 1.0, .18, 2.0, M(0x23262b, .7), tx, .85, front - .35);
          box(g, 1.0, 1.15, .16, M(0xe8734a, .6), tx, 1.55, front - 1.2);
          box(g, .85, .5, .08, glassMat, tx, 2.05, front - 1.14, false);
          person(g, tx, front - .1, [0xe85d75, 0x2e9db8, 0xf2b134, 0x7ac74f][i], 0x2b2f36,
            Math.PI, .94, { y: 1.0 });
        }
        doorUnit(g, 0, front + .22, 0x23262b, 2.0, 3.3, { double: true, canopyColor: 0xd95f36 });
        upperWindows([-4.6, -2.6, 0, 2.6, 4.6], 1);
        sideWindows();
        for (const dx of [-5.9, 5.9]) { // dumbbell rack by the door
          box(g, 1.7, .12, .6, M(0x37424a, .6), dx, 1.05, front + 1.3);
          for (const s of [-1, 1]) box(g, .12, .65, .55, M(0x37424a, .6), dx + s * .75, .72, front + 1.3);
          for (let i = 0; i < 3; i++) {
            const bar = cyl(g, .045, .045, .85, M(0x8a9299, .35, { metalness: .8 }), dx - .55 + i * .55, 1.32, front + 1.3, 8);
            bar.rotation.z = Math.PI / 2;
            for (const s of [-1, 1]) cyl(g, .24 - i * .04, .24 - i * .04, .16, M(0x23262b, .7),
              dx - .55 + i * .55 + s * .36, 1.32, front + 1.3, 16).rotation.z = Math.PI / 2;
          }
        }
        parkingPad(g, -4.85, 5.0, 4.5, 4.9, 2);
        car(g, -5.95, 4.92, 0x8a6fd6, 0, { y: .48 });
        person(g, 3.4, 6.0, 0xe8734a, 0x2b2f36, Math.PI + .4, 1.0, { cap: 0xe8734a });
        yardDress(g, it, { treeSide: "right", skipBed: "left", drivewaySide: -1, pathFrom: front + 2.4 });
      } else if (kind === "market") {
        // market hall + four neat stalls on its own paved plaza
        box(g, 14.0, .18, 4.95, texMat(walkTex, .95), 0, .45, 5.0, false);
        doorUnit(g, 0, front + .04, 0xc96f2e, 3.0, 3.6, { double: true, canopyColor: 0xc96f2e });
        storefront(g, -4.4, front, 4.6, 3.4, { interior: 0x8a5a33, frame: 0x6b4a2f,
          shelves: [0xe8452e, 0xf2c94c, 0x7ac74f, 0xf28c28] });
        storefront(g, 4.4, front, 4.6, 3.4, { interior: 0x8a5a33, frame: 0x6b4a2f,
          shelves: [0xe85d75, 0xb45ce0, 0x2e9db8, 0xf2b134] });
        upperWindows([-4.6, -2.6, 0, 2.6, 4.6], 4);
        sideWindows();
        stall(g, -3.85, 4.0, "#c96f2e", 0); stall(g, 3.85, 4.0, "#2e7d5b", 2);
        stall(g, -3.85, 6.2, "#37424a", 3); stall(g, 3.85, 6.2, "#c23b4e", 1);
        for (const sx of [-1, 1]) cyl(g, .07, .09, 4.4, trunkM, sx * 6.7, 2.6, 6.9, 8);
        stringLights(g, -6.7, 4.75, 6.9, 0, 5.0, 5.4);
        stringLights(g, 6.7, 4.75, 6.9, 0, 5.0, 5.4);
        person(g, 0, 5.5, 0xe85d75, 0x4a3b52, .4, .94, { scarf: 0xf2b134, y: .54 });
        person(g, -1.4, 6.9, 0x2e6da8, 0x3c4652, Math.PI, .9, { y: .54 });
        yardDress(g, it, { noPath: true, noBeds: true, noFence: true, treeSide: "left", treeZ: 6.6 });
      } else if (kind === "cafe") {
        storefront(g, -2.6, front, 7.4, 3.6, { interior: 0x6b4a2f, frame: 0x6b4a2f, counter: 0x8a5a33 });
        doorUnit(g, 3.6, front + .04, 0x8a4b2a, 1.9, 3.3, { double: true, canopy: false });
        windowUnit(g, 5.6, 3.0, front + .06, 0, 1.5, 2.0, true, { flowerBox: true });
        awning(g, -.4, base + 4.05, front + .95, 11.6, "#c96f4a");
        upperWindows([-4.6, -2.4, 0, 2.4, 4.6], 2);
        sideWindows();
        // terrace deck in the cafe's own front garden
        box(g, 12.6, .24, 4.7, texMat(woodTex, .9), 0, .52, 5.0, false);
        tableSet(g, -4.3, 5.15, "#c96f4a", 3, .64);
        tableSet(g, 0, 5.5, "#2e7d74", 2, .64);
        tableSet(g, 4.3, 5.15, "#c96f4a", 3, .64);
        for (const sx of [-1, 1]) cyl(g, .07, .09, 4.3, trunkM, sx * 6.15, 2.55, 7.0, 8);
        stringLights(g, -6.15, 4.65, 7.0, 0, 5.1, front + .4);
        stringLights(g, 6.15, 4.65, 7.0, 0, 5.1, front + .4);
        planter(g, -6.2, 3.1); planter(g, 6.2, 3.1);
        box(g, .95, 1.5, .12, M(0x37424a, .7), 2.2, 1.25, 7.05).rotation.x = -.18; // menu board
        person(g, -4.3, 6.85, 0xe85d75, 0x4a3b52, Math.PI, .92, { scarf: 0x2e9db8, y: .64 });
        person(g, 1.6, 4.1, 0xffffff, 0x2b2f36, .8, .95, { apron: 0x8a4b2a, y: .64 });
        yardDress(g, it, { noPath: true, noBeds: true, treeSide: "left", treeZ: 6.7 });
      } else if (kind === "icecream") {
        storefront(g, -2.2, front, 7.8, 3.6, { interior: 0xfff0f3, frame: 0xe85d75, counter: 0xffffff });
        // scoops in the display counter
        for (let i = 0; i < 5; i++) {
          cone(g, .22, .55, M(0xd9a05b, .8), -4.9 + i * 1.1, 1.95, front - .18, 10).rotation.x = Math.PI;
          sph(g, .27, M([0xf7a8b8, 0x9fe0c0, 0xfff3c4, 0xc9a8e8, 0x8a5a33][i], .55), -4.9 + i * 1.1, 2.42, front - .18);
        }
        doorUnit(g, 3.9, front + .04, 0xe85d75, 1.9, 3.3, { double: true, canopy: false });
        windowUnit(g, 5.75, 3.0, front + .06, 0, 1.3, 1.9, true, { flowerBox: true });
        awning(g, -.4, base + 4.05, front + .95, 11.6, "#e85d75");
        upperWindows([-4.6, -2.4, 0, 2.4, 4.6], 1);
        sideWindows();
        // giant cone sign on the roof corner
        const g2 = new T.Group(); g2.position.set(5.6, base + h + 1.15, front - 1.1); g.add(g2);
        cyl(g2, .09, .12, 1.3, trunkM, 0, -.5, 0, 8);
        cone(g2, .78, 2.1, M(0xd9a05b, .8), 0, .85, 0, 16).rotation.x = Math.PI;
        sph(g2, .88, M(0xf7a8b8, .55), 0, 2.25, 0);
        sph(g2, .62, M(0xffffff, .55), .3, 2.85, .15);
        sph(g2, .24, M(0xc22e35, .45), .3, 3.5, .15);
        tableSet(g, -4.4, 5.5, "#e85d75", 2);
        tableSet(g, 4.6, 5.5, "#2e9db8", 2);
        person(g, .4, 5.2, 0xf2b134, 0xe85d75, .5, .74);
        planter(g, -6.2, front + 1.5, 0xe85d75); planter(g, 6.3, front + 1.5, 0xe85d75);
        yardDress(g, it, { pathX: 3.9, noBeds: true, treeSide: "left", treeZ: 6.7, pathFrom: front + 2.2 });
      } else if (kind === "shop") {
        storefront(g, -3.35, front, 5.9, 3.8, { interior: 0xeef3f6, frame: 0x246a83,
          shelves: [0xe85d75, 0x2e9db8, 0xf2c94c, 0x7ac74f, 0xb45ce0] });
        storefront(g, 4.1, front, 3.9, 3.8, { interior: 0xeef3f6, frame: 0x246a83 });
        person(g, 3.5, front - .45, 0xe85d75, 0xe85d75, 0, 1.0, { y: .55 }); // mannequins
        cone(g, .55, 1.1, M(0x2e9db8, .7), 4.85, 1.35, front - .45, 14);
        sph(g, .2, M(0xe8b48c, .68), 4.85, 2.35, front - .45);
        doorUnit(g, .75, front + .16, 0x246a83, 2.0, 3.4, { double: true, canopy: false });
        awning(g, 0, base + 4.25, front + .95, 11.8, "#3d9db8");
        upperWindows([-4.6, -2.4, 0, 2.4, 4.6], 3);
        sideWindows();
        parkingPad(g, 4.85, 5.0, 4.5, 4.9, 2);
        car(g, 5.95, 4.92, 0x2e6da8, 0, { y: .48 });
        person(g, -3.4, 5.7, 0xb45ce0, 0x4a3b52, Math.PI, .94, { scarf: 0xf2b134 });
        box(g, .62, .8, .3, M(0xe85d75, .7), -2.85, .85, 5.75); // shopping bag
        yardDress(g, it, { pathX: .75, treeSide: "left", skipBed: "right", drivewaySide: 1, pathFrom: front + 2.2 });
      } else if (kind === "library") {
        [-4.5, -2.5, 2.5, 4.5].forEach((dx, i) =>
          windowUnit(g, dx, 3.15, front + .06, 0, 1.55, 2.7, i % 2 === 1, { arch: true, frame: 0x54758b }));
        doorUnit(g, 0, front + .04, 0x54758b, 2.4, 3.5, { double: true, canopyColor: 0x54758b });
        upperWindows([-4.5, -2.5, 0, 2.5, 4.5], 2);
        sideWindows();
        // book-return box + reading bench + outdoor shelf
        box(g, 1.15, 1.9, .85, M(0x54758b, .6), 5.9, 1.35, front + 1.35);
        box(g, .85, .16, .1, M(0x23262b, .6), 5.9, 1.95, front + 1.8, false);
        const bk = box(g, .5, .68, .12, M(0xd64545, .65), 5.9, 2.2, front + 1.72);
        bk.rotation.x = -.35;
        bench(g, -4.6, 5.15, Math.PI);
        person(g, -4.6, 5.15, 0x2e7d74, 0x4a3b52, Math.PI, .92, { scarf: 0xb45ce0, y: .95 });
        box(g, .55, .08, .42, M(0xffffff, .8), -4.6, 1.75, 4.7, false).rotation.x = -.5;
        parkingPad(g, 4.85, 5.0, 4.5, 4.9, 2);
        car(g, 3.75, 4.92, 0x7ac74f, 0, { y: .48 });
        yardDress(g, it, { treeSide: "left", skipBed: "right", drivewaySide: 1, pathFrom: front + 2.4 });
      } else if (kind === "municipality") {
        for (const dx of [-5.0, -3.4, 3.4, 5.0]) {
          cyl(g, .37, .45, h - 1.15, M(0xffffff, .68), dx, base + (h - 1.15) / 2 + .35, front + 1.55, 16);
          box(g, 1.08, .34, 1.08, M(0xffffff, .7), dx, base + h - .62, front + 1.55);
          box(g, 1.08, .4, 1.08, M(0xf0ead8, .8), dx, base + .55, front + 1.55);
        }
        box(g, w + .7, .44, 2.9, M(0xffffff, .75), 0, base + h - .28, front + 1.45);
        prism(g, w + .9, 1.55, 3.1, roofMat(st.roof), 0, base + h - .06, front + 1.45, { plain: true });
        box(g, 8.0, .26, 3.5, M(0xe4ddcb, .92), 0, .5, front + 1.75, false);
        box(g, 6.9, .26, 2.8, M(0xd9d4c6, .92), 0, .72, front + 1.5, false);
        box(g, 5.8, .26, 2.1, M(0xe4ddcb, .92), 0, .94, front + 1.25, false);
        doorUnit(g, 0, front + .04, 0x8a6a3a, 2.6, 3.6, { double: true, canopy: false, base: 1.02 });
        windowUnit(g, -4.2, 3.4, front + .06, 0, 1.6, 2.6, true, { arch: true });
        windowUnit(g, 4.2, 3.4, front + .06, 0, 1.6, 2.6, false, { arch: true });
        upperWindows([-4.6, -2.4, 0, 2.4, 4.6], 2);
        sideWindows();
        // dome with drum windows + finial
        cyl(g, 2.7, 3.0, 1.35, M(0xffffff, .78), 0, base + h + 2.35, bz, 22);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          box(g, .55, .9, .14, glassWarm, Math.sin(a) * 2.82, base + h + 2.35, bz + Math.cos(a) * 2.82, false)
            .rotation.y = a;
        }
        sph(g, 2.65, M(0x2e9db8, .38, { metalness: .3, envMapIntensity: 1.2 }), 0, base + h + 3.0, bz, 1, .84, 1);
        cone(g, .52, 1.8, M(0xf2c94c, .35, { metalness: .65 }), 0, base + h + 5.55, bz, 12);
        sph(g, .32, M(0xf2c94c, .35, { metalness: .65 }), 0, base + h + 6.55, bz);
        flagPole(g, -5.6, 5.6);
        for (const s of [-1, 1]) cyl(g, .06, .06, 1.7, trunkM, -6.3 + s * .85, 1.25, front + 1.2, 8);
        box(g, 2.2, 1.6, .16, M(0x37424a, .7), -6.3, 1.95, front + 1.2); // notice board
        box(g, 1.9, 1.3, .06, M(0xfff7e0, .85), -6.3, 1.95, front + 1.31, false);
        parkingPad(g, 4.85, 5.0, 4.5, 4.9, 2);
        car(g, 5.95, 4.92, 0x23262b, 0, { y: .48 });
        person(g, -2.6, 5.6, 0x37424a, 0x23262b, Math.PI, .98);
        yardDress(g, it, { treeSide: "left", skipBed: "right", drivewaySide: 1, pathFrom: front + 3.4 });
      }
      it.pinH = base + h + (kind === "municipality" ? 7.1 : kind === "school" ? 7.4 : 3.9) + .7;
      return g;
    }
    function emptyLot(it, locked) {
      const g = plotBase(it, locked ? 0xc4d4ae : 0xffffff);
      tree(g, -4.8, -3.6, 1.05, locked ? "pine" : "autumn", .42);
      tree(g, 4.9, -4.4, .92, locked ? "round" : "blossom", .42);
      tree(g, 5.7, 3.9, .8, "round", .42);
      tree(g, -5.9, 4.6, .72, "round", .42);
      flowerBed(g, -3.6, 6.6, 5.6);
      bush(g, -1.6, 1.6, 1.15); bush(g, 2.4, -1.4, 1.0);
      for (const [x, z, s] of [[-3.2, -.6, .55], [3.8, 2.2, .42], [.6, -4.8, .5]])
        sph(g, s, M(0xb9b2a0, .95, { flatShading: true }), x, .62, z, 1.2, .72, 1);
      const fc = locked ? 0x9a7a52 : 0xffffff;
      fenceRun(g, -4.55, 7.28, 5.9, true, fc, locked ? 1.35 : 1.0);
      fenceRun(g, 4.55, 7.28, 5.9, true, fc, locked ? 1.35 : 1.0);
      fenceRun(g, -7.28, 0, 14.6, false, fc, locked ? 1.35 : 1.0);
      fenceRun(g, 7.28, 0, 14.6, false, fc, locked ? 1.35 : 1.0);
      fenceRun(g, 0, -7.28, 14.6, true, fc, locked ? 1.35 : 1.0);
      // gate in the middle of the front fence
      const gate = new T.Group(); gate.position.set(-1.55, 0, 7.28); gate.rotation.y = locked ? 0 : -.5; g.add(gate);
      fenceRun(gate, 1.55, 0, 3.1, true, fc, locked ? 1.35 : 1.0);
      for (const s of [-1, 1]) {
        box(g, .32, 1.8, .32, M(0xf0ead8, .85), s * 1.72, 1.2, 7.28);
        sph(g, .22, M(0xf0ead8, .85), s * 1.72, 2.22, 7.28);
      }
      if (locked) {
        box(g, .55, .68, .18, M(0xf2c94c, .35, { metalness: .65 }), 0, 1.55, 7.45); // padlock
        const shackle = add(g, new T.TorusGeometry(.24, .06, 8, 18, Math.PI), M(0x8a9299, .35, { metalness: .8 }), 0, 1.9, 7.45);
        cyl(g, .09, .11, 2.7, trunkM, 0, 1.7, 2.4, 8);
        box(g, 3.9, 2.1, .18, M(0xfff7e0, .8), 0, 3.6, 2.4);
        add(g, new T.PlaneGeometry(3.6, 1.8), signMat("قفل 🔒", "#8a6a3a"), 0, 3.6, 2.52, false);
      } else {
        stonePath(g, 0, 2.2, 7.35);
        cyl(g, .09, .11, 2.7, trunkM, -3.4, 1.7, 2.2, 8);
        box(g, 3.9, 2.1, .18, M(0xfff7e0, .8), -3.4, 3.6, 2.2);
        add(g, new T.PlaneGeometry(3.6, 1.8), signMat("زمین خالی", "#c96f2e"), -3.4, 3.6, 2.32, false);
        // foundation outline waiting for a house
        box(g, 8.6, .22, 6.6, M(0xd9d4c6, .95), 1.2, .5, -2.6, false);
        box(g, 7.8, .3, 5.8, M(0xe8e2d2, .95), 1.2, .58, -2.6, false);
      }
      lamp(g, -6.9, 6.9, .42);
      it.pinH = 6.2;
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

    /* ----- park: quiet and simple — playground, grass, trees, benches ----- */
    {
      const g = new T.Group(); g.position.set(-60, 0, 25); world.add(g);
      box(g, 31.1, .22, 15.5, M(0xd9d4c6, .95), 0, .1, 0, false);
      box(g, 30.6, .36, 15, lawnMat(), 0, .24, 0, false);
      // one soft play surface, everything else is open lawn
      box(g, 19.5, .16, 10.6, M(0xf2d492, .98), -2.5, .46, 0, false);
      box(g, 18.7, .18, 9.8, M(0x9fd8c9, .98), -2.5, .47, 0, false);
      playgroundSlide(g, -9.5, -1.6, .35, 0xe85d75);
      swingSet(g, -1.5, -3.4, 0);
      seesaw(g, 4.6, 2.6, -.3);
      // merry-go-round
      const merry = new T.Group(); merry.position.set(-8.6, .54, 3.4); g.add(merry);
      cyl(merry, 2.05, 2.05, .22, M(0x2e9db8, .6), 0, .55, 0, 26);
      cyl(merry, .14, .18, 1.5, M(0x37424a, .55), 0, .75, 0, 10);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const rail = cyl(merry, .045, .045, 1.15, M(0xf2c94c, .5),
          Math.cos(a) * 1.75, 1.15, Math.sin(a) * 1.75, 8);
        const grip = cyl(merry, .04, .04, .8, M(0xf2c94c, .5),
          Math.cos(a) * 1.45, 1.68, Math.sin(a) * 1.45, 8);
        grip.rotation.z = Math.PI / 2; grip.rotation.y = -a;
      }
      // climbing dome
      const domeG = new T.Group(); domeG.position.set(3.2, .54, -3.2); g.add(domeG);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const arc = add(domeG, new T.TorusGeometry(2.0, .07, 8, 22, Math.PI),
          M([0xe85d75, 0xf2b134, 0x2e9db8][i % 3], .55), 0, 0, 0);
        arc.rotation.y = a;
      }
      const ring = add(domeG, new T.TorusGeometry(1.72, .06, 8, 26), M(0x7ac74f, .55), 0, 1.05, 0);
      ring.rotation.x = Math.PI / 2;
      // sandbox + spring riders on the lawn edge
      box(g, 4.6, .5, 3.6, texMat(woodTex, .9), 10.8, .62, -3.4);
      box(g, 4.1, .34, 3.1, M(0xf2dfae, 1), 10.8, .82, -3.4, false);
      sph(g, .55, M(0xe8d9ae, 1), 10.1, 1.05, -3.8, 1.2, .6, 1);
      cyl(g, .34, .42, .5, M(0xe85d75, .65), 11.7, 1.15, -2.9, 14);
      for (const [x, z, c] of [[9.2, 2.8, 0xe8734a], [12.3, 2.8, 0x2e9db8]]) {
        cyl(g, .09, .12, .75, M(0x37424a, .6), x, .78, z, 8);
        sph(g, .42, M(c, .6), x, 1.42, z, .75, .72, 1.25);
        sph(g, .27, M(c, .6), x, 1.72, z + .52);
        cone(g, .11, .3, M(0x37424a, .6), x - .15, 1.98, z + .42, 8);
        cone(g, .11, .3, M(0x37424a, .6), x + .15, 1.98, z + .42, 8);
      }
      // V5: one small fountain on the east lawn — the park stays quiet
      {
        const f = new T.Group(); f.position.set(10.6, .42, .2); g.add(f);
        cyl(f, 1.5, 1.62, .62, texMat(stoneTex, .92), 0, .31, 0, 26); // stone basin
        const rim = add(f, new T.TorusGeometry(1.45, .17, 10, 30), texMat(stoneTex, .9), 0, .64, 0);
        rim.rotation.x = Math.PI / 2;
        cyl(f, .2, .3, 1.05, texMat(stoneTex, .92), 0, .95, 0, 14); // pedestal
        cyl(f, .58, .34, .24, texMat(stoneTex, .9), 0, 1.52, 0, 20); // upper bowl
        sph(f, .17, texMat(stoneTex, .9), 0, 1.78, 0);
        const streamMat = new T.MeshStandardMaterial({ color: 0xbfe6f7, roughness: .15,
          transparent: true, opacity: .45, emissive: 0x9fd2ec, emissiveIntensity: .25, depthWrite: false });
        const live = new T.Group(); live.userData.dynamic = true; f.add(live);
        const water = add(live, new T.CircleGeometry(1.3, 30),
          new T.MeshPhysicalMaterial({ map: waterTex, color: 0xbfe6f7, roughness: .08,
            transparent: true, opacity: .8, envMapIntensity: 1.4 }), 0, .58, 0, false);
        water.rotation.x = -Math.PI / 2; water.receiveShadow = false;
        const jet = cyl(live, .055, .15, 1.05, streamMat, 0, 2.25, 0, 10);
        jet.castShadow = false;
        for (let i = 0; i < 4; i++) { // falling streams, upper bowl -> basin
          const a = i * Math.PI / 2 + .4;
          const s = cyl(live, .035, .05, 1.05, streamMat, Math.cos(a) * .72, 1.05, Math.sin(a) * .72, 6);
          s.rotation.z = Math.cos(a) * .5; s.rotation.x = -Math.sin(a) * .5; s.castShadow = false;
        }
        const dropN = 42, dropPos = new Float32Array(dropN * 3);
        const dropGeo = new T.BufferGeometry();
        dropGeo.setAttribute("position", new T.BufferAttribute(dropPos, 3));
        const drops = new T.Points(dropGeo, new T.PointsMaterial({ color: 0xd8f2fc,
          size: .17, transparent: true, opacity: .85, depthWrite: false }));
        drops.frustumCulled = false;
        live.add(drops);
        v5.fountain = { water, jet, streamMat, drops, dropPos, dropN };
      }
      // a simple crossing path, benches, a few trees — nothing else
      stonePath(g, 13.6, -6.8, 6.8, 2.2);
      const cross = box(g, 30.6, .1, 2.0, texMat(walkTex, .95), 0, .45, 6.15, false);
      bench(g, -12.6, 5.0, Math.PI); bench(g, -3.5, 5.0, Math.PI);
      bench(g, 6.5, 5.0, Math.PI); bench(g, 13.6, -5.6, -Math.PI / 2);
      tree(g, -14.2, -5.9, 1.02, "blossom", .42); tree(g, 14.0, -6.1, .95, "round", .42);
      tree(g, -14.4, 6.2, .9, "round", .42); tree(g, 8.6, -6.3, .88, "autumn", .42);
      tree(g, 14.2, 6.3, .82, "pine", .42);
      flowerBed(g, -11.5, 7.0, 6.5); flowerBed(g, 10.5, 7.0, 6.5);
      lamp(g, -13.8, .5, .42); lamp(g, 13.0, .5, .42);
      person(g, -5.6, 3.9, 0xf2b134, 0x2e6da8, .7, .74, { y: .54 });
      person(g, 6.9, -1.2, 0xe85d75, 0x4a3b52, -1.1, .74, { scarf: 0x2e9db8, y: .54 });
      person(g, 12.6, 5.0, 0x2e7d74, 0x3c4652, Math.PI, .94, { y: .42 });
    }

    /* ----- river + bridge (south), hills (north), street life ----- */
    {
      const sand = add(world, new T.PlaneGeometry(240, 4.5), M(0xe8d9ae, 1), 0, .01, 44.6, false);
      sand.rotation.x = -Math.PI / 2;
      const river = add(world, new T.PlaneGeometry(260, 11), texMat(waterTex, .22), 0, .06, 51.5, false);
      river.rotation.x = -Math.PI / 2;
      const sand2 = add(world, new T.PlaneGeometry(240, 4), M(0xe8d9ae, 1), 0, .01, 58.6, false);
      sand2.rotation.x = -Math.PI / 2;
      // red arch bridge where the x = 40 road continues south
      const bridge = new T.Group(); bridge.position.set(40, 0, 51.5); world.add(bridge);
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
      // hills + pine forest backdrop, clear of the north road
      for (const [x, z, r, c] of [[-86, -60, 32, 0x5f9e4a], [-38, -66, 40, 0x6cab52], [14, -64, 36, 0x5f9e4a],
                                  [68, -60, 32, 0x6cab52], [104, -46, 27, 0x5f9e4a], [-110, -38, 27, 0x6cab52]]) {
        const hill = sph(world, r, M(c, 1, { flatShading: true }), x, -r * .62, z, 1.25, .62, .8);
        hill.castShadow = false;
      }
      for (let i = 0; i < 30; i++) {
        const x = -100 + rnd() * 200, z = -50 - rnd() * 8;
        tree(world, x, z, .95 + rnd() * .7, rnd() > .35 ? "pine" : "round");
      }
      for (const [x, z, k] of [[-88, 25, "palm"], [88, 18, "palm"], [-88, -18, "round"], [88, -22, "blossom"],
                               [-88, 36, "autumn"], [90, 34, "round"], [-52, 42.5, "blossom"], [64, 42.5, "autumn"],
                               [-88, -36, "pine"], [88, -38, "round"]])
        tree(world, x, z, 1.05, k);
      // lamps on the sidewalks (street furniture only — no buildings/stalls)
      for (const z of [-12.5, 12.5]) for (let x = -72; x <= 72; x += 18) {
        if ([-40, 0, 40].some((rx) => Math.abs(x - rx) < 8)) continue;
        lamp(world, x + 4, z - 4.05);
        lamp(world, x - 5, z + 4.05);
      }
      // moving traffic on the roads, detailed cars
      const traffic = [
        { z: -14.2, dir: 1, speed: 7.5, x: -55, c: 0xd64545, opts: {} },
        { z: -10.8, dir: -1, speed: 6.5, x: 34, c: 0x2e6da8, opts: {} },
        { z: 10.8, dir: 1, speed: 6.8, x: 60, c: 0xf2b134, opts: {} },
        { z: 14.2, dir: -1, speed: 8.2, x: -18, c: 0x1d4e89, opts: { police: 1 } },
        { z: -35.8, dir: 1, speed: 7.2, x: 12, c: 0x7ac74f, opts: {} },
        { z: 39.2, dir: -1, speed: 6.9, x: -42, c: 0xffffff, opts: { ambulance: 1 } },
      ];
      for (const t of traffic) {
        const g = car(world, t.x, t.z, t.c, t.dir > 0 ? Math.PI / 2 : -Math.PI / 2, { ...t.opts, y: .04 });
        g.userData.dynamic = true;
        movers.push({ g, ...t });
      }
      // soft clouds at the edges
      const cm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .92 });
      for (const [x, y, z, s] of [[-80, 34, -42, 1.3], [74, 38, -48, 1.6], [-34, 40, -60, 1.1], [96, 32, 4, 1.0]]) {
        const cl = new T.Group(); cl.position.set(x, y, z); world.add(cl);
        sph(cl, 3.2 * s, cm, 0, 0, 0, 1.5, .55, 1).castShadow = false;
        sph(cl, 2.3 * s, cm, 3.4 * s, -.3, .6, 1.3, .5, 1).castShadow = false;
        sph(cl, 2.0 * s, cm, -3.2 * s, -.4, -.4, 1.25, .48, 1).castShadow = false;
        cl.userData.dynamic = true;
        clouds.push(cl);
      }
    }

    /* ----- V5 pilot street detail on the main streets -----
       Intersections x=-40/0/40 with z=-12.5/12.5, plus the stretches
       between lots (x=-60/-20/20/60). Nothing sits on an entrance path
       (building x positions) or blocks the pin sidewalks; no kiosks. */
    {
      const poleM = M(0x2f3e46, .55, { metalness: .35 });
      const trafficLight = (x, z) => {
        const g = new T.Group(); g.position.set(x, 0, z); world.add(g);
        cyl(g, .32, .42, .36, poleM, 0, .23, 0, 12);
        cyl(g, .09, .12, 4.4, poleM, 0, 2.4, 0, 10);
        box(g, .62, 1.55, .5, M(0x23262b, .6), 0, 3.95, 0);
        [["red", 4.45], ["yellow", 3.95], ["green", 3.45]].forEach(([phase, y]) => {
          for (const s of [-1, 1]) {
            sph(g, .17, trafficMats[phase], 0, y, s * .27, 1, 1, .55);
            const visor = box(g, .44, .07, .36, M(0x23262b, .6), 0, y + .21, s * .36);
            visor.rotation.x = s * .35;
          }
        });
        v5.streetDetails++;
      };
      const streetSign = (x, z, hName, vName) => {
        const g = new T.Group(); g.position.set(x, 0, z); world.add(g);
        cyl(g, .07, .1, 3.5, poleM, 0, 1.8, 0, 10);
        sph(g, .13, M(0xf2c94c, .4, { metalness: .6 }), 0, 3.62, 0);
        box(g, 2.6, .62, .12, M(0xffffff, .65), 0, 3.05, 0);
        for (const s of [-1, 1]) {
          const f = add(g, new T.PlaneGeometry(2.45, .54), signMat(hName, "#1d6f5a"), 0, 3.05, s * .07, false);
          if (s < 0) f.rotation.y = Math.PI;
        }
        box(g, .12, .62, 2.6, M(0xffffff, .65), 0, 2.32, 0);
        for (const s of [-1, 1]) {
          const f = add(g, new T.PlaneGeometry(2.45, .54), signMat(vName, "#1d4e89"), s * .07, 2.32, 0, false);
          f.rotation.y = s * Math.PI / 2;
        }
        v5.streetDetails++;
      };
      const hNames = { "-12.5": "خیابان دانا", "12.5": "خیابان ایما" };
      const vNames = { "-40": "خیابان ستاره", "0": "خیابان مهتاب", "40": "خیابان آوا" };
      for (const rx of [-40, 0, 40]) for (const rz of [-12.5, 12.5]) {
        trafficLight(rx + 4.55, rz - 4.55);
        streetSign(rx - 4.55, rz - 4.55, hNames[rz], vNames[rx]);
      }
      const busStop = (x, z) => { // north sidewalk, opening faces the road
        const g = new T.Group(); g.position.set(x, 0, z); world.add(g);
        box(g, 4.6, .12, 1.5, texMat(walkTex, .95), 0, .06, 0, false);
        box(g, 4.2, 1.9, .08, glassShop, 0, 1.35, .48, false); // glass back
        for (const s of [-1, 1]) {
          box(g, .08, 1.9, .95, glassShop, s * 2.05, 1.35, 0, false);
          cyl(g, .06, .06, 2.55, poleM, s * 2.05, 1.32, .48, 8);
          cyl(g, .06, .06, 2.55, poleM, s * 2.05, 1.32, -.48, 8);
        }
        const canopy = box(g, 4.6, .14, 1.55, M(0x147d74, .6), 0, 2.66, 0);
        canopy.rotation.x = -.06;
        box(g, 4.6, .3, .09, M(0xffffff, .65), 0, 2.46, -.74);
        const face = add(g, new T.PlaneGeometry(2.7, .27), signMat("ایستگاه اتوبوس", "#1d4e89"), 0, 2.46, -.8, false);
        face.rotation.y = Math.PI;
        add(g, new T.PlaneGeometry(2.7, .5), signMat("ایستگاه اتوبوس", "#1d4e89"), 0, 2.1, .54, false);
        for (const dz of [.02, .34]) box(g, 3.4, .09, .26, M(0xa8733f, .85), 0, .72, dz); // bench seat
        for (const dy of [1.08, 1.38]) box(g, 3.4, .2, .07, M(0xa8733f, .85), 0, dy, .42);
        for (const s of [-1, 1]) box(g, .12, .72, .55, poleM, s * 1.5, .36, .18);
        cyl(g, .055, .07, 3.0, poleM, 2.62, 1.55, -.3, 8); // route sign pole
        box(g, .95, 1.05, .08, M(0xffffff, .65), 2.62, 2.55, -.3);
        for (const s of [-1, 1]) {
          const f = add(g, new T.PlaneGeometry(.85, .92), signMat("اتوبوس 🚌", "#2e9e5b"), 2.62, 2.55, -.3 + s * .05, false);
          if (s < 0) f.rotation.y = Math.PI;
        }
        v5.streetDetails++;
      };
      busStop(-60, 16.95); busStop(-20, -8.05); busStop(20, 16.95);
      const trashBin = (x, z, color) => {
        const g = new T.Group(); g.position.set(x, 0, z); world.add(g);
        cyl(g, .34, .28, .85, M(color, .6, { metalness: .3 }), 0, .48, 0, 14);
        cyl(g, .39, .39, .13, M(0x37424a, .55), 0, .97, 0, 14);
        box(g, .42, .13, .06, M(0x23262b, .7), 0, .78, -.33, false);
        const band = add(g, new T.TorusGeometry(.35, .035, 8, 20), M(0xd7dde2, .4, { metalness: .6 }), 0, .62, 0);
        band.rotation.x = Math.PI / 2;
        v5.streetDetails++;
      };
      [[-20, -16.9], [-20, 8.1], [35.2, 16.9], [44.8, -8.1],
       [-44.8, 16.9], [-60, -8.1], [-64.8, 8.1], [64.8, -16.9]]
        .forEach(([x, z], i) => trashBin(x, z, i % 2 ? 0x2e7d74 : 0x3d8a45));
      const cityPlanter = (x, z, color) => {
        const g = new T.Group(); g.position.set(x, 0, z); world.add(g);
        box(g, 1.7, .62, .85, M(color, .85), 0, .36, 0);
        box(g, 1.82, .14, .97, M(0xd9d4c6, .9), 0, .7, 0);
        box(g, 1.5, .12, .65, M(0x5b4632, 1), 0, .76, 0, false);
        sph(g, .46, leafM[0], -.45, 1.05, 0, 1.15, .78, 1);
        sph(g, .52, leafM[1], .15, 1.12, .05, 1.15, .82, 1);
        sph(g, .4, leafM[2], .62, 1.0, -.05, 1.1, .75, 1);
        for (let i = 0; i < 5; i++)
          sph(g, .12, M(flowerCols[i % flowerCols.length], .65), -.6 + i * .3, 1.38, (i % 2 ? .18 : -.14));
        v5.streetDetails++;
      };
      [[60, 16.9, 0xc96f4a], [20, 8.1, 0x8a9ba8], [60, -8.1, 0xc96f4a],
       [-60, -16.9, 0x8a9ba8], [20, -16.9, 0xc96f4a], [35.2, -8.1, 0x8a9ba8]]
        .forEach(([x, z, c]) => cityPlanter(x, z, c));
      const streetTree = (x, z, s, kind) => {
        box(world, 1.45, .2, 1.45, M(0xd9d4c6, .92), x, .12, z, false); // tree grate
        box(world, 1.2, .1, 1.2, M(0x5b4632, 1), x, .24, z, false);
        tree(world, x, z, s, kind, .22, true);
        v5.streetDetails++;
      };
      streetTree(-20, 16.9, 1.0, "round"); streetTree(-60, 8.1, .92, "round");
      streetTree(60, 8.1, .95, "blossom"); streetTree(20, -8.1, .9, "pine");
      streetTree(60, -16.9, 1.02, "autumn");
      const manhole = (x, z) => {
        const lid = cyl(world, .55, .55, .05, M(0x3a4046, .5, { metalness: .55 }), x, .055, z, 20);
        lid.castShadow = false;
        const ring = add(world, new T.TorusGeometry(.4, .045, 8, 24), M(0x6a7278, .45, { metalness: .6 }), x, .085, z, false);
        ring.rotation.x = Math.PI / 2;
        for (const dz of [-.18, 0, .18]) box(world, .52, .03, .09, M(0x23262b, .7), x, .09, z + dz, false);
        v5.streetDetails++;
      };
      [[-30, 10.3], [30, 14.7], [-30, -14.7], [30, -10.3],
       [2.2, -25], [-42.2, 25], [42.2, -25], [-2.2, 25]].forEach(([x, z]) => manhole(x, z));
      const bikeTex = canvasTex(256, 64, (c) => {
        c.fillStyle = "#2e9e6b"; c.fillRect(0, 0, 256, 64);
        c.fillStyle = "#ffffff"; c.fillRect(0, 2, 256, 4); c.fillRect(0, 58, 256, 4);
        c.font = "42px Vazirmatn, Tahoma, sans-serif";
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText("🚲", 64, 36);
        c.fillRect(150, 29, 74, 7); // direction dash
      }, 6, 1);
      const bikeMat = new T.MeshStandardMaterial({ map: bikeTex, roughness: .85 });
      const bikeLane = (x, z, len, vertical = false) => {
        const lane = add(world, new T.PlaneGeometry(len, .95), bikeMat, x, .07, z, false);
        lane.rotation.x = -Math.PI / 2;
        if (vertical) lane.rotation.z = Math.PI / 2;
        lane.receiveShadow = true;
        v5.streetDetails++;
      };
      bikeLane(-20, 15.45, 30); bikeLane(20, 15.45, 30);
      bikeLane(-20, -9.55, 30); bikeLane(20, -9.55, 30);
      bikeLane(2.95, 0, 11, true);
      const speedBump = (x, z) => { // across a vertical street, clear of crosswalks
        for (let i = 0; i < 7; i++)
          box(world, .8, .18, .95, M(i % 2 ? 0x23262b : 0xf2c94c, .7), x - 2.4 + i * .8, .11, z, false);
        v5.streetDetails++;
      };
      speedBump(-40, 0); speedBump(0, 0); speedBump(40, 0); speedBump(0, -25);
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
      const spots = [[-62, 27], [-54, 20], [10, 6], [30, -18], [-30, -6], [50, 18]];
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
        const px = onH ? -78 + rnd() * 156 : [-40, 0, 40][i % 3] + (rnd() - .5) * 3.4;
        const pz = onH ? [-12.5, 12.5][i % 2] + (rnd() - .5) * 3.6 : -34 + rnd() * 68;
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
        const x = -92 + rnd() * 184, y = rnd() * 48, z = -44 + rnd() * 94;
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
                sunPos: [-62, 92, 52], hemiI: 1.05, fillI: .5, wet: .96, puddles: false, rain: false, expo: 1.12, dark: 0 },
      golden: { bg: 0xf6c98f, fog: 0xf2cf9f, fogNear: 215, fogFar: 390, sun: 0xffb45e, sunI: 2.7,
                sunPos: [-85, 30, 38], hemiI: .8, fillI: .3, wet: .96, puddles: false, rain: false, expo: 1.16, dark: .9 },
      cloudy: { bg: 0xb9c9d4, fog: 0xc4d2da, fogNear: 195, fogFar: 345, sun: 0xe8eef2, sunI: 1.45,
                sunPos: [-40, 80, 30], hemiI: .95, fillI: .55, wet: .7, puddles: true, rain: false, expo: 1.04, dark: .45 },
      rain:   { bg: 0x8fa8ba, fog: 0x9db4c4, fogNear: 180, fogFar: 305, sun: 0xd8e4ec, sunI: 1.05,
                sunPos: [-35, 75, 25], hemiI: .8, fillI: .5, wet: .32, puddles: true, rain: true, expo: 1.0, dark: 1 },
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
      /* dusk/rain: more lit windows + street-lamp halos (emissive only) */
      const dark = look.dark || 0;
      nightGlassMat.emissiveIntensity = .04 + dark * 1.3;
      nightGlassMat.color.set(dark > .4 ? 0xffe2a0 : 0x9fd2ec);
      glassWarm.emissiveIntensity = .35 + dark * .9;
      lampBulbMat.emissiveIntensity = .55 + dark * 1.1;
      lampHaloMat.opacity = dark * .3;
      lampHaloMat.visible = dark > .05;
      root.dataset.litWindows = dark > .05 ? "on" : "off";
    };
    setWeatherFn(weatherMode);
    updateNature = (dt, now) => {
      const t = now / 1000;
      /* V5: traffic-light cycle (green -> yellow -> red), shared materials */
      const phaseT = t % 9;
      const active = phaseT < 4 ? "green" : phaseT < 5.2 ? "yellow" : "red";
      for (const [phase, mat] of Object.entries(trafficMats))
        mat.emissiveIntensity = phase === active ? 2.1 : .08;
      /* V5: gentle wind in the multi-layer crowns (trunks stay fixed) */
      for (const c of v5.crowns) {
        c.g.rotation.z = Math.sin(t * .9 + c.ph) * .026;
        c.g.rotation.x = Math.cos(t * .7 + c.ph) * .018;
        c.g.position.x = Math.sin(t * .9 + c.ph) * .045;
      }
      /* V5: park fountain — spinning water, pulsing jet, falling droplets */
      if (v5.fountain) {
        const f = v5.fountain;
        f.water.rotation.z += dt * .3;
        f.jet.scale.y = 1 + Math.sin(t * 3.1) * .07;
        f.streamMat.opacity = .42 + Math.sin(t * 4.3) * .13;
        for (let i = 0; i < f.dropN; i++) {
          const u = (t * .55 + i / f.dropN) % 1; // 0 at the jet top, 1 in the basin
          const a = i * 2.39996; // golden-angle spread, stable per droplet
          const r = .12 + u * 1.05;
          f.dropPos[i * 3] = Math.cos(a) * r;
          f.dropPos[i * 3 + 1] = 2.72 - u * u * 2.05;
          f.dropPos[i * 3 + 2] = Math.sin(a) * r;
        }
        f.drops.geometry.attributes.position.needsUpdate = true;
      }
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
            const x = -92 + Math.random() * 184, z = -44 + Math.random() * 94;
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
      const proxy = new T.Mesh(new T.BoxGeometry(14.8, Math.max(6, it.pinH - 1), 14.8),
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
    root.dataset.streetDetails = String(v5.streetDetails);
    root.dataset.animatedTrees = String(v5.crowns.length);
    root.dataset.fountain = v5.fountain ? "1" : "0";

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
      renderer.setPixelRatio(Math.max(.5, Math.min(devicePixelRatio || 1, QUALITY[quality].pixelRatio) * (Number(document.documentElement.dataset.emaV5Scale || 1) || 1)));
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const fitH = aspect >= 1.6 ? VIEW_H : VIEW_H * Math.min(1.7, 1.6 / Math.max(.5, aspect));
      camera.top = fitH / 2; camera.bottom = -fitH / 2;
      camera.left = -fitH * aspect / 2; camera.right = fitH * aspect / 2;
      placeCamera(); placePins();
    }
    resizeScene = resize;
    // city-v5 graphics panel drives this scene too (quality + adaptive scale)
    document.addEventListener("ema-v5-quality", (e) => {
      const q = e.detail?.quality;
      if (q && QUALITY[q] && q !== quality) {
        quality = q; root.dataset.quality = quality;
        sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      resize();
    });
    document.addEventListener("ema-v5-scale", () => resize());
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
      target.x = Math.max(-60, Math.min(60, target.x - right.x * dx * s + fwd.x * dy * s));
      target.z = Math.max(-32, Math.min(36, target.z - right.z * dx * s + fwd.z * dy * s));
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
                      v5: root.dataset.v5, streetDetails: v5.streetDetails,
                      animatedTrees: v5.crowns.length, fountain: !!v5.fountain,
                      litWindows: root.dataset.litWindows || "off",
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
        if (m.x > 92) m.x = -92;
        if (m.x < -92) m.x = 92;
        m.g.position.x = m.x;
      }
      for (const cl of clouds) {
        cl.position.x += dt * .55;
        if (cl.position.x > 125) cl.position.x = -125;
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
    state: () => window.__emaTownMap3d?.state() || { renderer: root.dataset.renderer, pins: items.length,
      v5: root.dataset.v5, streetDetails: Number(root.dataset.streetDetails || 0) } };
})();

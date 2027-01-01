/* EMA Junior — Sims-style home & venues.
   Fullscreen cutaway house (roof open, plan + third-person cameras),
   build mode with movable/resizable walls, a rich furniture shop,
   needs/mood, Iranian family NPCs and local persistence.
   Guest/local purchases use a clearly-labelled local credit wallet;
   when the account API returns a catalog, those items are bought and
   placed through the existing secure API as well. */
(() => {
  "use strict";
  const T = new Proxy({}, { get: (_, k) => window.__EMA_THREE__?.[k] });
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");

  /* ---------- shared local credit wallet (quests + shop) ---------- */
  const WALLET_KEY = "emaJunior.localCredits.v1";
  const walletListeners = new Set();
  const wallet = {
    read() {
      try {
        const raw = JSON.parse(localStorage.getItem(WALLET_KEY) || "null");
        if (raw && Number.isFinite(raw.balance)) return raw;
      } catch { /* fresh wallet */ }
      return { balance: 600, earned: 0, spent: 0 };
    },
    write(state) {
      try { localStorage.setItem(WALLET_KEY, JSON.stringify(state)); } catch { /* ignore */ }
      walletListeners.forEach((fn) => { try { fn(state.balance); } catch { /* ignore */ } });
      const creditsEl = document.getElementById("credits");
      if (creditsEl) creditsEl.textContent = fa(state.balance) + " کردیت";
    },
    get() { return wallet.read().balance; },
    add(amount) {
      const state = wallet.read();
      state.balance += amount; state.earned += amount;
      wallet.write(state);
      return state.balance;
    },
    spend(amount) {
      const state = wallet.read();
      if (state.balance < amount) return false;
      state.balance -= amount; state.spent += amount;
      wallet.write(state);
      return true;
    },
    onChange(fn) { walletListeners.add(fn); return () => walletListeners.delete(fn); },
  };
  window.emaJuniorLocalCredits = wallet;

  /* ---------- city camera toggle: plan / third-person ---------- */
  function installCityCameraToggle() {
    if (document.getElementById("simsCamToggle")) return;
    const topDown = document.getElementById("topDown");
    if (!topDown) return;
    const btn = document.createElement("button");
    btn.id = "simsCamToggle";
    btn.type = "button";
    btn.className = "panel";
    btn.textContent = "🗺️ پلان";
    btn.title = "نمای پلان از بالا / سوم‌شخص";
    let plan = false;
    btn.onclick = () => {
      plan = !plan;
      topDown.click();
      btn.textContent = plan ? "🧍 سوم‌شخص" : "🗺️ پلان";
      btn.dataset.mode = plan ? "plan" : "third";
    };
    btn.dataset.mode = "third";
    (document.getElementById("studio") || document.body).append(btn);
  }

  /* ---------- richer Iranian street props around the plaza ---------- */
  function installCityProps() {
    const city = window.__emaJuniorCity;
    if (!city?.scene || !window.__EMA_THREE__) return false;
    if (city.__simsProps) return true;
    city.__simsProps = true;
    const scene = city.scene();
    const M = (c, r = .8) => new T.MeshStandardMaterial({ color: c, roughness: r });
    const box = (g, w, h, d, m, x, y, z) => {
      const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
    };
    const sign = (text, x, z, rot, bg = "#14532d") => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      box(g, .12, 2.6, .12, M(0x5b4632), 0, 1.3, 0);
      const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = "#f5d67b"; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = "#fff7e0"; ctx.font = "bold 58px Tahoma, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, 256, 68);
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const board = new T.Mesh(new T.BoxGeometry(2.6, .65, .08),
        [M(0x5b4632), M(0x5b4632), M(0x5b4632), M(0x5b4632),
         new T.MeshStandardMaterial({ map: tex, roughness: .6 }), M(0x5b4632)]);
      board.position.y = 2.75; board.castShadow = true; g.add(board);
      scene.add(g);
    };
    sign("نانوایی سنگک", 13.5, 9, -0.5, "#7c2d12");
    sign("چای‌خانهٔ سنتی", -13.5, 9, 0.5, "#14532d");
    sign("بازار شهر", 13.5, -11, -2.6, "#1e3a5f");
    sign("کتاب‌فروشی", -13.5, -11, 2.6, "#4a2c6d");
    // benches, planters, plane trees, string-light poles around plaza edges
    const wood = M(0x8a5a3b), green = M(0x3e7d4e, .9), trunk = M(0x6b4a2f), cream = M(0xe8dcc4);
    for (const [x, z, rot] of [[10, 13, 0], [-10, 13, 0], [10, -14, Math.PI], [-10, -14, Math.PI], [16, 0, -Math.PI / 2], [-16, 0, Math.PI / 2]]) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      box(g, 2.2, .12, .55, wood, 0, .48, 0);
      box(g, 2.2, .5, .1, wood, 0, .85, -.28);
      box(g, .12, .48, .5, trunk, -.95, .24, 0); box(g, .12, .48, .5, trunk, .95, .24, 0);
      scene.add(g);
    }
    for (const [x, z] of [[12, 13], [-12, 13], [12, -14], [-12, -14], [17, 6], [-17, 6], [17, -7], [-17, -7]]) {
      const g = new T.Group(); g.position.set(x, 0, z);
      const pot = new T.Mesh(new T.CylinderGeometry(.55, .42, .7, 10), M(0xb56545));
      pot.position.y = .35; pot.castShadow = pot.receiveShadow = true; g.add(pot);
      const trunkMesh = new T.Mesh(new T.CylinderGeometry(.09, .13, 1.7, 7), trunk);
      trunkMesh.position.y = 1.5; trunkMesh.castShadow = true; g.add(trunkMesh);
      for (const [ox, oy, oz, r] of [[0, 2.9, 0, 1.05], [.6, 2.45, .25, .7], [-.6, 2.5, -.2, .75]]) {
        const leaf = new T.Mesh(new T.SphereGeometry(r, 10, 8), green);
        leaf.position.set(ox, oy, oz); leaf.castShadow = true; g.add(leaf);
      }
      scene.add(g);
    }
    for (const [x, z] of [[8, 15], [-8, 15], [8, -16], [-8, -16]]) {
      const g = new T.Group(); g.position.set(x, 0, z);
      box(g, .14, 3.6, .14, M(0x2f3b46, .5), 0, 1.8, 0);
      const lamp = new T.Mesh(new T.SphereGeometry(.24, 12, 10),
        new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb84d, emissiveIntensity: .55, roughness: .3 }));
      lamp.position.y = 3.75; g.add(lamp);
      box(g, .7, .5, .7, cream, 0, .25, 0);
      scene.add(g);
    }
    return true;
  }
  const bootTimer = setInterval(() => {
    installCityCameraToggle();
    if (installCityProps()) clearInterval(bootTimer);
  }, 900);
  setTimeout(() => clearInterval(bootTimer), 60000);

  /* ================= catalog ================= */
  const CATS = { living: "پذیرایی", kitchen: "آشپزخانه", bedroom: "اتاق خواب", bath: "حمام", decor: "دکور", outdoor: "حیاط و فضای باز", electronics: "برقی" };
  const CATALOG = [
    ["sofa3", "مبل سه‌نفره", "living", 240, "🛋️"], ["armchair", "مبل تک‌نفره", "living", 120, "🪑"],
    ["coffee_table", "میز جلو مبلی", "living", 70, "🪵"], ["dining_table", "میز غذاخوری و صندلی", "living", 160, "🍽️"],
    ["rug_persian", "فرش ایرانی", "living", 180, "🧶"], ["rug_round", "فرش گرد", "decor", 90, "⭕"],
    ["bookshelf", "کتابخانه", "living", 140, "📚"], ["floor_lamp", "آباژور ایستاده", "decor", 60, "💡"],
    ["painting", "تابلو نقاشی", "decor", 80, "🖼️"], ["plant", "گلدان", "decor", 35, "🪴"],
    ["plant_big", "گلدان بزرگ", "decor", 65, "🌿"], ["vase", "گلدان سفالی", "decor", 30, "🏺"],
    ["clock", "ساعت دیواری", "decor", 45, "🕐"], ["curtain", "پرده", "decor", 55, "🪟"],
    ["samovar", "سماور و چای", "kitchen", 85, "🫖"], ["aquarium", "آکواریوم", "decor", 150, "🐠"],
    ["fridge", "یخچال", "kitchen", 260, "🧊"], ["stove", "اجاق گاز", "kitchen", 220, "🔥"],
    ["sink_cabinet", "سینک و کابینت", "kitchen", 170, "🚰"], ["kitchen_cabinet", "کابینت آشپزخانه", "kitchen", 190, "🗄️"],
    ["washing_machine", "ماشین لباسشویی", "kitchen", 210, "🧺"], ["microwave", "مایکروویو", "electronics", 110, "📦"],
    ["double_bed", "تخت دونفره", "bedroom", 280, "🛏️"], ["bed_single", "تخت یک‌نفره", "bedroom", 170, "🛏️"],
    ["wardrobe", "کمد لباس", "bedroom", 200, "🚪"], ["desk", "میز کار", "bedroom", 130, "💻"],
    ["mirror", "آینه قدی", "bedroom", 75, "🪞"], ["bedside", "پاتختی و چراغ", "bedroom", 65, "🛋️"],
    ["bathtub", "وان حمام", "bath", 230, "🛁"], ["shower", "دوش", "bath", 150, "🚿"],
    ["toilet", "توالت فرنگی", "bath", 120, "🚽"], ["washbasin", "روشویی", "bath", 95, "🪥"],
    ["television", "تلویزیون", "electronics", 300, "📺"], ["computer", "کامپیوتر", "electronics", 320, "🖥️"],
    ["console", "کنسول بازی", "electronics", 240, "🎮"], ["ac", "کولر گازی", "electronics", 260, "❄️"],
    ["heater", "بخاری", "electronics", 130, "♨️"], ["piano", "پیانو", "living", 420, "🎹"],
    ["bench", "نیمکت حیاط", "outdoor", 80, "🪑"], ["fountain", "حوض و فواره", "outdoor", 260, "⛲"],
    ["bicycle", "دوچرخه", "outdoor", 180, "🚲"], ["swing", "تاب حیاط", "outdoor", 150, "🎠"],
  ].map(([key, name_fa, category, price_credits, icon]) => ({ key, item_key: key, name_fa, category, price_credits, icon, local: true }));

  const ACTIONS = {
    fridge: ["eat", "غذا بخور 🍎"], stove: ["eat", "غذای گرم بخور 🍲"], samovar: ["eat", "چای بخور 🫖"],
    double_bed: ["sleep", "بخواب 😴"], bed_single: ["sleep", "بخواب 😴"],
    television: ["fun", "تلویزیون ببین 📺"], console: ["fun", "بازی کن 🎮"], piano: ["fun", "پیانو بزن 🎹"],
    bookshelf: ["fun", "کتاب بخوان 📖"], computer: ["fun", "با کامپیوتر کار کن 💻"],
    shower: ["hygiene", "دوش بگیر 🚿"], bathtub: ["hygiene", "حمام کن 🛁"], washbasin: ["hygiene", "دست و صورت بشور 🪥"],
    sofa3: ["energy", "روی مبل استراحت کن 🛋️"], armchair: ["energy", "استراحت کن 🪑"],
  };

  /* ================= 3D models ================= */
  const M = (c, r = .75) => new T.MeshStandardMaterial({ color: c, roughness: r });
  function box(g, w, h, d, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 14) {
    const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function sph(g, r, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(new T.SphereGeometry(r, 14, 11), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  const WOOD = () => M(0x8a5a3b, .7), DARK = () => M(0x303944, .45), CREAM = () => M(0xf0e6d2, .85),
    CLOTH = () => M(0x5b7d99, .95), GREEN = () => M(0x3e7d4e, .9), METAL = () => M(0x9aa7b1, .35);

  function model(key) {
    const g = new T.Group();
    const wood = WOOD(), dark = DARK(), cream = CREAM(), cloth = CLOTH(), green = GREEN(), metal = METAL();
    switch (key) {
      case "sofa3": case "armchair": {
        const w = key === "armchair" ? 1.05 : 2.5;
        box(g, w, .42, .95, cloth, 0, .42, 0); box(g, w, .75, .2, cloth, 0, .95, -.4);
        box(g, .22, .62, .95, cloth, -w / 2 + .08, .72, 0); box(g, .22, .62, .95, cloth, w / 2 - .08, .72, 0);
        const cush = M(0xd9a441, .95);
        if (key === "sofa3") for (const x of [-.62, 0, .62]) box(g, .52, .34, .14, cush, x, .82, -.26);
        else box(g, .45, .32, .13, cush, 0, .8, -.26);
        for (const x of [-w / 2 + .15, w / 2 - .15]) for (const z of [-.35, .35]) box(g, .08, .22, .08, wood, x, .11, z);
        break;
      }
      case "coffee_table": case "desk": {
        const w = key === "desk" ? 1.5 : 1.25, h = key === "desk" ? .76 : .45;
        box(g, w, .08, .7, wood, 0, h, 0);
        for (const x of [-w / 2 + .08, w / 2 - .08]) for (const z of [-.28, .28]) box(g, .07, h, .07, wood, x, h / 2, z);
        if (key === "desk") { box(g, .62, .4, .04, dark, 0, h + .32, -.18); box(g, .5, .04, .3, dark, 0, h + .06, .05); }
        else { cyl(g, .11, .09, .16, M(0xb56545), -.3, h + .12, 0); sph(g, .17, green, -.3, h + .34, 0); }
        break;
      }
      case "dining_table": {
        cyl(g, .85, .85, .07, wood, 0, .76, 0, 22); cyl(g, .09, .13, .72, wood, 0, .38, 0);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + .4, x = Math.sin(a) * 1.25, z = Math.cos(a) * 1.25;
          const ch = new T.Group(); ch.position.set(x, 0, z); ch.rotation.y = a + Math.PI;
          box(ch, .46, .07, .44, wood, 0, .47, 0); box(ch, .46, .55, .07, wood, 0, .82, -.2);
          for (const dx of [-.18, .18]) for (const dz of [-.17, .17]) box(ch, .05, .47, .05, dark, dx, .23, dz);
          g.add(ch);
        }
        cyl(g, .2, .14, .12, M(0xc96f4a), 0, .86, 0);
        for (const [x, z, c] of [[-.1, .05, 0xe23b3b], [.1, -.04, 0xf59e0b], [0, .12, 0x7cb342]]) sph(g, .09, M(c, .6), x, .98, z);
        break;
      }
      case "rug_persian": {
        box(g, 3, .035, 2.1, M(0x8e2f35, .95), 0, .02, 0);
        box(g, 2.7, .04, 1.8, M(0xa63a40, .95), 0, .025, 0);
        box(g, 1.5, .045, 1, M(0x2e4a6b, .95), 0, .03, 0);
        box(g, .7, .05, .5, M(0xd9a441, .95), 0, .035, 0);
        break;
      }
      case "rug_round": cyl(g, 1, 1, .035, M(0x2e7d74, .95), 0, .02, 0, 26); cyl(g, .65, .65, .04, M(0xe8dcc4, .95), 0, .025, 0, 26); break;
      case "bookshelf": {
        box(g, 1.5, 2, .36, wood, 0, 1, 0);
        const cols = [0xc96f4a, 0x54758b, 0x7d9b76, 0xd9a441, 0x8d7bb8, 0xb84a5e];
        for (const y of [.35, .85, 1.35, 1.82]) {
          box(g, 1.38, .05, .4, cream, 0, y, .02);
          for (let i = 0; i < 7; i++) box(g, .13, .34, .24, M(cols[(i + y * 4 | 0) % 6], .85), -.58 + i * .19, y + .2, .05);
        }
        break;
      }
      case "floor_lamp": case "bedside": {
        if (key === "bedside") { box(g, .55, .5, .45, wood, 0, .25, 0); box(g, .4, .05, .04, dark, 0, .38, .24); }
        const baseY = key === "bedside" ? .5 : 0;
        cyl(g, .16, .2, .06, dark, 0, baseY + .03, 0); cyl(g, .03, .03, key === "bedside" ? .45 : 1.45, dark, 0, baseY + (key === "bedside" ? .28 : .75), 0);
        const shade = cyl(g, .17, .24, .34, new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .5, roughness: .8 }), 0, baseY + (key === "bedside" ? .62 : 1.6), 0);
        shade.castShadow = false;
        break;
      }
      case "painting": {
        box(g, 1.15, .85, .07, wood, 0, 1.55, 0);
        box(g, .98, .68, .03, M(0x87b5c9, .6), 0, 1.55, .045);
        sph(g, .13, M(0xf5c542, .6), -.28, 1.72, .07);
        box(g, .9, .22, .02, M(0x3e7d4e, .8), 0, 1.32, .07);
        break;
      }
      case "plant": case "plant_big": case "vase": {
        const s = key === "plant_big" ? 1.5 : 1;
        cyl(g, .24 * s, .17 * s, .42 * s, M(0xb56545, .85), 0, .21 * s, 0);
        if (key !== "vase") {
          cyl(g, .035, .05, .6 * s, M(0x5b4632), 0, .65 * s, 0);
          for (const [x, y, z, r] of [[0, 1.15, 0, .34], [.24, .95, .1, .24], [-.24, .98, -.08, .25], [0, .9, .24, .22]])
            sph(g, r * s, green, x * s, y * s, z * s);
        } else { sph(g, .12, M(0xd95f76, .7), 0, .62, 0); sph(g, .1, M(0xf2b134, .7), .14, .56, .05); sph(g, .1, M(0xffffff, .7), -.14, .56, -.04); }
        break;
      }
      case "clock": cyl(g, .34, .34, .06, cream, 0, 2.1, 0, 24).rotation.x = Math.PI / 2;
        box(g, .04, .24, .03, dark, 0, 2.18, .05); box(g, .18, .04, .03, dark, .07, 2.1, .05); break;
      case "curtain": box(g, 1.9, .07, .07, metal, 0, 2.65, 0);
        for (const x of [-.62, .62]) box(g, .62, 2.2, .1, M(0x7d9b76, .95), x, 1.5, 0); break;
      case "samovar": {
        box(g, .9, .72, .6, wood, 0, .36, 0);
        cyl(g, .17, .22, .5, metal, 0, 1.02, 0); cyl(g, .07, .1, .22, metal, 0, 1.38, 0);
        sph(g, .06, dark, .2, 1.05, 0);
        for (const x of [-.28, .28]) cyl(g, .055, .045, .1, M(0xc23b4e, .5), x, .78, .18);
        break;
      }
      case "aquarium": {
        box(g, 1.3, .7, .5, wood, 0, .35, 0);
        const glass = box(g, 1.2, .62, .42, new T.MeshPhysicalMaterial({ color: 0x7fc4d8, transparent: true, opacity: .45, roughness: .1 }), 0, 1.02, 0);
        glass.castShadow = false;
        for (const [x, y, c] of [[-.3, 1, 0xf59e0b], [.15, 1.12, 0xe23b3b], [.38, .92, 0x3b82c4]]) sph(g, .07, M(c, .6), x, y, 0);
        break;
      }
      case "fridge": {
        box(g, .95, 1.95, .72, M(0xe8edf0, .35), 0, .98, 0);
        box(g, .97, .04, .74, metal, 0, 1.32, 0);
        box(g, .05, .55, .05, dark, .38, 1.05, .39); box(g, .05, .35, .05, dark, .38, 1.6, .39);
        for (const [x, y, c] of [[-.2, 1.7, 0xe23b3b], [.05, 1.58, 0xf5c542], [-.12, 1.45, 0x3e7d4e]]) box(g, .09, .09, .02, M(c, .6), x, y, .37);
        break;
      }
      case "stove": {
        box(g, .85, .88, .68, M(0xf2f2f2, .4), 0, .44, 0);
        box(g, .8, .05, .62, dark, 0, .9, 0);
        for (const x of [-.2, .2]) for (const z of [-.16, .16]) cyl(g, .11, .11, .03, M(0x1c1c1c, .5), x, .94, z);
        box(g, .62, .42, .03, M(0x22303c, .25), 0, .42, .35);
        cyl(g, .16, .14, .18, metal, -.2, 1.04, -.16);
        for (let i = 0; i < 4; i++) cyl(g, .035, .035, .04, dark, -.3 + i * .2, .8, .36).rotation.x = Math.PI / 2;
        break;
      }
      case "sink_cabinet": case "kitchen_cabinet": {
        box(g, 1.7, .88, .62, M(0x7d9b76, .7), 0, .44, 0);
        box(g, 1.76, .06, .68, cream, 0, .91, 0);
        for (const x of [-.42, .42]) box(g, .04, .3, .04, metal, x, .55, .33);
        if (key === "sink_cabinet") {
          box(g, .8, .08, .45, metal, 0, .93, 0);
          cyl(g, .035, .035, .34, metal, 0, 1.12, -.2);
          const tap = cyl(g, .03, .03, .3, metal, 0, 1.28, -.06); tap.rotation.x = Math.PI / 2;
        } else for (const x of [-.5, 0, .5]) cyl(g, .09, .09, .2, M(0xd9c9a8, .7), x, 1.05, 0);
        break;
      }
      case "washing_machine": {
        box(g, .78, .95, .68, M(0xeef1f3, .4), 0, .48, 0);
        const door = cyl(g, .27, .27, .06, M(0x33424f, .25), 0, .48, .35); door.rotation.x = Math.PI / 2;
        box(g, .6, .1, .03, dark, 0, .86, .35);
        break;
      }
      case "microwave": box(g, .62, .38, .42, dark, 0, .72, 0); box(g, .42, .26, .03, M(0x87b5c9, .3), -.06, .72, .22);
        box(g, .8, .5, .55, wood, 0, .25, 0); break;
      case "double_bed": case "bed_single": {
        const w = key === "double_bed" ? 1.9 : 1.15;
        box(g, w, .32, 2.2, wood, 0, .28, 0);
        box(g, w - .12, .26, 2.05, cream, 0, .56, .02);
        box(g, w - .12, .14, 1.35, M(0x5b7d99, .95), 0, .68, .36);
        box(g, w, 1, .14, wood, 0, .75, -1.08);
        const px = key === "double_bed" ? [-.45, .45] : [0];
        for (const x of px) box(g, .62, .16, .42, M(0xffffff, .95), x, .74, -.78);
        break;
      }
      case "wardrobe": {
        box(g, 1.5, 2.15, .62, wood, 0, 1.08, 0);
        box(g, .04, 1.9, .04, dark, 0, 1.08, .33);
        for (const x of [-.12, .12]) box(g, .05, .4, .05, metal, x, 1.1, .35);
        break;
      }
      case "mirror": box(g, .72, 1.8, .07, wood, 0, .95, 0);
        box(g, .58, 1.62, .03, M(0xbfe0ea, .12), 0, .95, .045); break;
      case "bathtub": {
        box(g, 1.8, .58, .85, cream, 0, .32, 0);
        box(g, 1.6, .1, .66, M(0x9fd4e8, .25), 0, .56, 0);
        cyl(g, .035, .035, .4, metal, -.78, .8, 0);
        break;
      }
      case "shower": {
        box(g, .95, .08, .95, cream, 0, .04, 0);
        const glass = box(g, .95, 2, .04, new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .4, roughness: .1 }), 0, 1.05, .46);
        glass.castShadow = false;
        cyl(g, .03, .03, 1.9, metal, -.35, 1, -.35);
        cyl(g, .16, .2, .06, metal, -.35, 1.98, -.2);
        break;
      }
      case "toilet": cyl(g, .24, .17, .42, cream, 0, .24, .08); box(g, .52, .55, .2, cream, 0, .72, -.24);
        cyl(g, .27, .27, .06, M(0xffffff, .6), 0, .48, .08); break;
      case "washbasin": box(g, .85, .75, .5, M(0x7d9b76, .7), 0, .38, 0);
        cyl(g, .3, .2, .16, cream, 0, .84, 0); box(g, .6, .8, .04, M(0xbfe0ea, .15), 0, 1.65, -.26); break;
      case "television": case "computer": case "console": {
        box(g, 1.6, .45, .45, wood, 0, .23, 0);
        if (key === "television") {
          box(g, 1.55, .9, .06, dark, 0, 1.05, -.05);
          const scr = box(g, 1.42, .78, .02, new T.MeshStandardMaterial({ color: 0x2e6da8, emissive: 0x1d4e79, emissiveIntensity: .8, roughness: .3 }), 0, 1.05, -.01);
          scr.castShadow = false;
        } else if (key === "computer") {
          box(g, .72, .46, .04, dark, 0, .82, -.1); box(g, .6, .05, .22, dark, 0, .5, .08);
          box(g, .2, .42, .4, dark, .55, .68, 0);
        } else {
          box(g, .5, .14, .34, dark, -.3, .53, 0);
          box(g, .34, .06, .2, M(0xe23b3b, .6), .35, .5, .05);
        }
        break;
      }
      case "ac": box(g, 1.15, .34, .24, cream, 0, 2.45, 0); box(g, 1, .05, .03, metal, 0, 2.32, .13); break;
      case "heater": box(g, .62, .85, .45, M(0xc96f4a, .6), 0, .45, 0);
        cyl(g, .09, .09, .7, metal, 0, 1.2, -.1);
        box(g, .4, .3, .03, new T.MeshStandardMaterial({ color: 0xff8c3b, emissive: 0xff6a00, emissiveIntensity: .7 }), 0, .45, .24); break;
      case "piano": {
        box(g, 1.5, .28, .62, dark, 0, .72, 0); box(g, 1.5, .75, .16, dark, 0, 1.15, -.24);
        box(g, 1.3, .05, .2, cream, 0, .82, .3);
        for (const x of [-.65, .65]) box(g, .09, .6, .5, dark, x, .3, 0);
        box(g, .85, .08, .34, dark, 0, .5, .72);
        break;
      }
      case "bench": box(g, 1.9, .1, .5, wood, 0, .46, 0); box(g, 1.9, .45, .08, wood, 0, .82, -.24);
        for (const x of [-.8, .8]) box(g, .1, .46, .46, dark, x, .23, 0); break;
      case "fountain": {
        cyl(g, 1.05, 1.15, .45, M(0x4f9d8f, .8), 0, .23, 0, 20);
        cyl(g, .92, .92, .08, M(0x5db8d6, .2), 0, .47, 0, 20);
        cyl(g, .12, .18, .8, cream, 0, .8, 0); cyl(g, .42, .3, .14, cream, 0, 1.22, 0, 16);
        break;
      }
      case "bicycle": {
        for (const x of [-.55, .55]) {
          const wheel = new T.Mesh(new T.TorusGeometry(.34, .035, 8, 22), dark);
          wheel.position.set(x, .36, 0); wheel.castShadow = true; g.add(wheel);
        }
        const bar = cyl(g, .03, .03, 1.05, M(0xc23b4e, .5), 0, .62, 0); bar.rotation.z = Math.PI / 2 - .18;
        cyl(g, .03, .03, .55, metal, .55, .82, 0);
        box(g, .34, .07, .2, dark, -.42, .92, 0);
        break;
      }
      case "swing": {
        for (const x of [-1, 1]) { const leg = cyl(g, .05, .05, 2.1, metal, x, 1.05, 0); leg.rotation.z = x * .18; }
        const top = cyl(g, .05, .05, 2.3, metal, 0, 2.05, 0); top.rotation.z = Math.PI / 2;
        for (const x of [-.32, .32]) cyl(g, .015, .015, 1.25, dark, x, 1.42, 0);
        box(g, .85, .07, .38, wood, 0, .78, 0);
        break;
      }
      default: { // sofa_corner, kitchen_set, tv stand etc. from the account catalog
        box(g, 1.6, .75, .8, cloth, 0, .42, 0);
        box(g, 1.6, .5, .16, cloth, 0, .95, -.34);
      }
    }
    g.traverse((o) => { if (o.isMesh) o.userData.itemKey = key; });
    return g;
  }

  /* Iranian family character: everyday clothes, optional scarf, no caricature */
  function character({ skin = 0xc68863, hair = 0x2b2118, top = 0x0e7c86, pants = 0x33415c, scarf = null, scale = 1 } = {}) {
    const g = new T.Group();
    const skinM = M(skin, .65), hairM = M(hair, .85), topM = M(top, .9), pantsM = M(pants, .9);
    const legL = box(g, .17, .62, .2, pantsM, -.13, .34, 0), legR = box(g, .17, .62, .2, pantsM, .13, .34, 0);
    legL.geometry.translate(0, -.26, 0); legL.position.y = .62;
    legR.geometry.translate(0, -.26, 0); legR.position.y = .62;
    box(g, .2, .1, .3, M(0xf2f2f2, .7), -.13, .05, .05); box(g, .2, .1, .3, M(0xf2f2f2, .7), .13, .05, .05);
    box(g, .52, .68, .3, topM, 0, .98, 0);
    const armL = box(g, .14, .58, .17, topM, -.34, 1.24, 0), armR = box(g, .14, .58, .17, topM, .34, 1.24, 0);
    armL.geometry.translate(0, -.24, 0); armR.geometry.translate(0, -.24, 0);
    sph(g, .085, skinM, -.34, .68, 0); sph(g, .085, skinM, .34, .68, 0);
    const head = sph(g, .27, skinM, 0, 1.62, 0);
    head.scale.set(.92, 1.05, .95);
    for (const x of [-.1, .1]) sph(g, .032, M(0x1c1c1c, .4), x, 1.66, .245);
    box(g, .1, .025, .02, M(0x9c5a4a, .7), 0, 1.5, .255);
    if (scarf) {
      const scarfM = M(scarf, .95);
      const cap = sph(g, .3, scarfM, 0, 1.68, -.03); cap.scale.set(.98, 1.02, .98);
      box(g, .56, .5, .12, scarfM, 0, 1.28, -.17);
      box(g, .5, .34, .08, scarfM, 0, 1.34, .16);
      // face opening: re-show face slightly forward
      head.position.z = .045;
    } else {
      const cap = sph(g, .285, hairM, 0, 1.7, -.035); cap.scale.set(.96, .92, .96);
      box(g, .5, .16, .3, hairM, 0, 1.82, .02);
    }
    g.scale.setScalar(scale);
    g.userData.parts = { legL, legR, armL, armR };
    g.userData.pose = (phase, speed) => {
      const swing = Math.min(1, speed) * Math.sin(phase) * .65;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      armL.rotation.x = -swing * .8; armR.rotation.x = swing * .8;
      g.position.y = Math.abs(Math.sin(phase)) * .045 * Math.min(1, speed);
    };
    return g;
  }

  /* ================= home state ================= */
  const HOME_KEY = "ema.sims.home.v2";
  const BOUNDS = { x: 8, z: 6 };
  let uid = 1;
  const nextId = () => "s" + (uid++) + Date.now().toString(36);
  function defaultHome() {
    const place = (key, x, z, rot = 0) => ({ id: nextId(), key, x, z, rot });
    return {
      walls: [
        { id: nextId(), x: -1.5, z: -4.4, len: 3.2, rot: 90 },
        { id: nextId(), x: -1.5, z: -.4, len: 2.4, rot: 90 },
        { id: nextId(), x: -6.2, z: -1, len: 3.6, rot: 0 },
        { id: nextId(), x: -2.9, z: -1, len: 1.4, rot: 0 },
        { id: nextId(), x: 5.5, z: -4.25, len: 3.5, rot: 90 },
        { id: nextId(), x: 6.75, z: -2.5, len: 2.5, rot: 0 },
      ],
      placements: [
        place("rug_persian", 2.6, 1.6), place("sofa3", 2.6, 3.1, 180), place("coffee_table", 2.6, 1.7),
        place("television", 2.6, -.4), place("armchair", .2, 1.8, 90), place("floor_lamp", 4.6, 3.2),
        place("plant_big", -.6, 4.9), place("painting", 2.6, -.75), place("clock", -.9, 2.5, 90),
        place("bookshelf", 7.3, 1.5, -90), place("dining_table", 5.9, 4.3), place("samovar", -.7, -.2),
        place("fridge", -7.3, -5.2), place("stove", -5.6, -5.4), place("sink_cabinet", -3.7, -5.5),
        place("kitchen_cabinet", -7.5, -3.2, 90), place("washing_machine", -2.4, -5.4),
        place("double_bed", -5.6, 3.4), place("wardrobe", -7.4, .6, 90), place("desk", -3.2, 5.2, 180),
        place("bedside", -4.2, 2.2), place("mirror", -2.2, .4, -90), place("rug_round", -5.4, 1.2),
        place("bathtub", 6.8, -5.3), place("shower", 5.9, -3.4), place("toilet", 7.4, -3.3), place("washbasin", 6.6, -2.9, 180),
        place("heater", -.8, 5.3), place("ac", 4.5, -.8), place("curtain", -4.5, -5.75),
      ],
      inventory: {},
      needs: { hunger: 82, energy: 86, hygiene: 88, social: 74, fun: 78 },
      clockMin: 9 * 60, relationships: { mother: 65, father: 60, sister: 58 },
    };
  }
  function loadHome() {
    try {
      const raw = JSON.parse(localStorage.getItem(HOME_KEY) || "null");
      if (raw && Array.isArray(raw.walls) && Array.isArray(raw.placements)) return { ...defaultHome(), ...raw };
    } catch { /* fresh home */ }
    return defaultHome();
  }

  /* ================= fullscreen Sims scene ================= */
  const VENUES = {
    cafe: { title: "کافهٔ شهر ☕", wall: 0xf3e3cf, floor: 0x9a6b4f, accent: 0xc96f4a, action: ["eat", "چای و کیک سفارش بده ☕"], staff: { name: "خانم احمدی", role: "کافه‌دار", scarf: 0xc96f4a, top: 0x8a4b2a }, lines: ["چای تازه دم کردم، بفرما!", "کیک هویج امروز عالیه.", "بنشین، خستگی در کن."] },
    library: { title: "کتابخانهٔ شهر 📚", wall: 0xe8e0cf, floor: 0x8a6f52, accent: 0x54758b, action: ["fun", "کتاب بخوان 📖"], staff: { name: "آقای کریمی", role: "کتابدار", top: 0x54758b }, lines: ["کتاب تازه رسیده، ببین!", "آروم بخون، لذت ببر.", "داستان‌های ایرانی این قفسه‌ان."] },
    hospital: { title: "درمانگاه شهر 🏥", wall: 0xeef4f2, floor: 0xb9c8c4, accent: 0x3e9d8f, action: ["hygiene", "معاینه شو 🩺"], staff: { name: "دکتر موسوی", role: "پزشک", scarf: 0xe8f4f2, top: 0xffffff }, lines: ["حالت چطوره؟", "آب زیاد بخور و استراحت کن.", "همه‌چیز خوبه، نگران نباش."] },
    shop: { title: "فروشگاه بزرگ خانه و زندگی 🛋️", wall: 0xf0e9dc, floor: 0xa08b6d, accent: 0x246a83, action: ["fun", "در فروشگاه بگرد 🛍️"], staff: { name: "خانم رضایی", role: "فروشنده", scarf: 0x246a83, top: 0x33566b }, lines: ["برای خونه‌ات چی لازم داری؟", "فرش‌های ایرانی اون‌طرفن.", "گلدون‌های تازه رسیدن!"] },
  };
  const FAMILY = [
    { id: "mother", name: "مامان سارا", role: "مادر", x: -5, z: -3.6, look: { scarf: 0xb84a5e, top: 0x7d3b4d, pants: 0x4a3b52, scale: .97 }, lines: ["غذا حاضره، بیا سر سفره!", "اتاقت رو مرتب کردی؟", "چای می‌خوری عزیزم؟"] },
    { id: "father", name: "بابا رضا", role: "پدر", x: 3.4, z: 2.4, look: { top: 0x33566b, pants: 0x3a3f4a, hair: 0x3a3a3a }, lines: ["امروز تو شهر چی ساختی؟", "آفرین، ادامه بده!", "بیا با هم کتاب بخونیم."] },
    { id: "sister", name: "نیکا", role: "خواهر", x: -3.4, z: 4.2, look: { scarf: 0xf2b134, top: 0xd95f76, pants: 0x5b7d99, scale: .88 }, lines: ["بیا بازی کنیم!", "نقاشی جدیدم رو دیدی؟", "منم می‌خوام اتاقم رو بچینم."] },
  ];

  window.emaJuniorFurnitureStoreScene = function (host, api, ctl, initial, meta) {
    const venueKey = meta?.kind || "";
    const isVenue = ["cafe", "library", "hospital"].includes(venueKey);
    const venue = VENUES[venueKey] || VENUES.shop;
    let dead = false;
    const home = loadHome();
    const save = () => { try { localStorage.setItem(HOME_KEY, JSON.stringify(home)); } catch { /* ignore */ } };
    let cameraMode = "plan";           // plan | third
    let buildMode = false;
    let wallsUp = false;
    let speed = 1;                     // 0 pause, 1 play, 3 fast
    let panel = initial === "furnitureStore" && !isVenue ? "shop" : null; // shop | inventory | null
    let shopCat = "living";
    let selected = null;               // {type:'wall'|'item', id}
    let pendingKey = null;             // item being placed
    let apiItems = [], apiBalance = null;
    const catalog = () => [...apiItems, ...CATALOG.filter((c) => !apiItems.some((a) => a.item_key === c.key))];
    const itemOf = (key) => catalog().find((c) => c.item_key === key) || CATALOG.find((c) => c.key === key);

    /* ----- DOM ----- */
    const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
    const root = el("section", "simsRoot");
    root.dataset.camera = cameraMode; root.dataset.build = "0";
    root.dataset.scene = isVenue ? venueKey : "home";
    const canvas = el("canvas", "simsCanvas");
    const labels = el("div", "simsLabels");
    const top = el("header", "simsTop");
    const title = el("b", "simsTitle", isVenue ? venue.title : "خانهٔ من 🏠");
    const clockEl = el("span", "simsClock", "");
    const walletEl = el("span", "simsWallet", "");
    const needsEl = el("div", "simsNeeds");
    const btn = (label, fn, cls = "") => { const b = el("button", "simsBtn " + cls, label); b.type = "button"; b.onclick = fn; return b; };
    const camBtn = btn("🧍 سوم‌شخص", () => setCamera(cameraMode === "plan" ? "third" : "plan"));
    const buildBtn = btn("🔨 ساختن", () => setBuild(!buildMode));
    const shopBtn = btn("🛍️ فروشگاه", () => setPanel(panel === "shop" ? null : "shop"));
    const invBtn = btn("🎒 وسایل من", () => setPanel(panel === "inventory" ? null : "inventory"));
    const wallBtn = btn("🧱 دیوارها: کوتاه", () => { wallsUp = !wallsUp; wallBtn.textContent = wallsUp ? "🧱 دیوارها: بلند" : "🧱 دیوارها: کوتاه"; });
    const speedBtn = btn("⏩", () => { speed = speed === 0 ? 1 : speed === 1 ? 3 : 0; speedBtn.textContent = speed === 0 ? "▶️" : speed === 1 ? "⏩" : "⏸️"; });
    const exitBtn = btn("✕ خروج", () => ctl.close(), "simsExit");
    if (isVenue) { buildBtn.hidden = true; invBtn.hidden = true; }
    top.append(title, clockEl, walletEl, camBtn, buildBtn, shopBtn, invBtn, wallBtn, speedBtn, exitBtn);
    const panelEl = el("aside", "simsPanel"); panelEl.hidden = true;
    const buildBar = el("div", "simsBuildBar"); buildBar.hidden = true;
    const actionBtn = btn("", () => doContextAction(), "simsAction"); actionBtn.hidden = true;
    const toastEl = el("div", "simsToast"); toastEl.hidden = true;
    const stick = el("div", "simsStick"); const knob = el("div", "simsKnob", "●"); stick.append(knob);
    root.append(canvas, labels, top, needsEl, panelEl, buildBar, actionBtn, toastEl, stick);
    host.append(root); // inside the dialog top layer so it truly covers the screen
    document.body.classList.add("simsOpen");

    let toastTimer = 0;
    const toast = (msg) => {
      toastEl.textContent = msg; toastEl.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
      ctl.toast?.(msg);
    };
    const refreshWallet = () => {
      walletEl.textContent = "🪙 " + fa(wallet.get()) + " کردیت محلی" +
        (apiBalance !== null ? " · حساب: " + fa(apiBalance) + " کردیت" : "");
    };
    const offWallet = wallet.onChange(refreshWallet);
    refreshWallet();

    /* ----- three setup ----- */
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const scene = new T.Scene();
    scene.background = new T.Color(0x9fc8e8);
    scene.fog = new T.Fog(0x9fc8e8, 55, 130);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a7a5f, 1.55));
    const sun = new T.DirectionalLight(0xffe7c4, 2.6);
    sun.position.set(-14, 22, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    scene.add(sun);
    for (const [x, z] of [[3, 1], [-5, -3.5], [-5, 3], [6.7, -4]]) {
      const p = new T.PointLight(0xffd9a1, 14, 11, 1.8); p.position.set(x, 2.7, z); scene.add(p);
    }
    const camera = new T.PerspectiveCamera(50, 1, .1, 220);
    const ray = new T.Raycaster(), pointer = new T.Vector2();
    const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);

    const worldGroup = new T.Group(); scene.add(worldGroup);
    const wallMeshes = new Map(), itemMeshes = new Map();
    let outerWalls = [];

    function floorZone(x, z, w, d, color, label) {
      const f = box(worldGroup, w, .12, d, M(color, .9), x, -.06, z);
      f.castShadow = false;
      if (label) {
        const tag = el("span", "simsRoomTag", label);
        tag.dataset.x = x; tag.dataset.z = z; labels.append(tag);
      }
      return f;
    }
    function wallMesh(len, color = 0xf3ead9) {
      const g = new T.Group();
      const body = box(g, len, 1, .18, M(color, .92), 0, .5, 0);
      body.name = "wallBody";
      const trim = box(g, len, .07, .24, M(0x9b785e, .65), 0, 1.0, 0);
      trim.name = "wallTrim";
      return g;
    }
    function buildShell() {
      // yard + house slab
      const yard = box(worldGroup, 34, .1, 26, M(0x7fae5f, .95), 0, -.16, 2); yard.castShadow = false;
      box(worldGroup, 5, .06, 7, M(0xd8cfbc, .9), 2, -.08, 9.5).castShadow = false; // path to door
      for (const [x, z] of [[-10.5, 8], [11, 8.5], [-11, -8], [11.5, -7], [10, 1]]) {
        const tree = new T.Group(); tree.position.set(x, 0, z);
        cyl(tree, .14, .2, 1.9, M(0x6b4a2f), 0, .95, 0);
        sph(tree, 1.25, GREEN(), 0, 2.8, 0); sph(tree, .85, GREEN(), .8, 2.2, .3); sph(tree, .8, GREEN(), -.8, 2.3, -.3);
        worldGroup.add(tree);
      }
      if (isVenue) {
        floorZone(0, 0, 18, 12, venue.floor, venue.title);
        const accent = M(venue.accent, .8), cream = CREAM(), wood = WOOD();
        outerWalls = [];
        const mk = (x, z, len, rot) => { const w = wallMesh(len, venue.wall); w.position.set(x, 0, z); w.rotation.y = rot; worldGroup.add(w); outerWalls.push(w); };
        mk(0, -6, 18, 0); mk(-9, 0, 12, Math.PI / 2); mk(9, 0, 12, Math.PI / 2);
        mk(-5.5, 6, 7, 0); mk(5.5, 6, 7, 0);
        box(worldGroup, 6, 1.05, 1, accent, 0, .53, -4.4);
        box(worldGroup, 6.3, .08, 1.2, cream, 0, 1.1, -4.4);
        if (venueKey === "cafe") {
          for (const x of [-5.5, -2.5, 2.5, 5.5]) for (const z of [-1, 2.6]) {
            const t = model("dining_table"); t.position.set(x, 0, z); worldGroup.add(t);
          }
          const s = model("samovar"); s.position.set(-2, 0, -5.2); worldGroup.add(s);
          const p = model("plant_big"); p.position.set(7.8, 0, 4.8); worldGroup.add(p);
        } else if (venueKey === "library") {
          for (const z of [-2.6, .4, 3.2]) for (const x of [-7.8, 7.8]) {
            const sh = model("bookshelf"); sh.position.set(x, 0, z); sh.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; worldGroup.add(sh);
          }
          for (const x of [-3.4, 3.4]) { const t = model("dining_table"); t.position.set(x, 0, 1.4); worldGroup.add(t); }
          const rug = model("rug_persian"); rug.position.set(0, 0, 1.4); worldGroup.add(rug);
        } else {
          for (const x of [-6, 6]) for (const z of [-2.4, .8, 4]) {
            const bed = model("bed_single"); bed.position.set(x, 0, z); bed.rotation.y = Math.PI / 2; worldGroup.add(bed);
          }
          const plant = model("plant"); plant.position.set(-7.8, 0, 4.8); worldGroup.add(plant);
        }
        return;
      }
      // home room floors
      floorZone(3.25, 0, 9.5, 12, 0xc9a877, "پذیرایی");
      floorZone(-4.75, -3.5, 6.5, 5, 0xb9c4c0, "آشپزخانه");
      floorZone(-4.75, 2.5, 6.5, 7, 0xb08a68, "اتاق خواب");
      floorZone(6.75, -4.25, 2.5, 3.5, 0xa9c8cf, "حمام");
      // wood plank lines in living room
      for (let z = -5.6; z < 6; z += .8) box(worldGroup, 9.3, .015, .03, M(0xa8835c, .9), 3.25, .008, z).castShadow = false;
      outerWalls = [];
      const mk = (x, z, len, rot, front = false) => {
        const w = wallMesh(len); w.position.set(x, 0, z); w.rotation.y = rot;
        w.userData.front = front; worldGroup.add(w); outerWalls.push(w); return w;
      };
      // back wall with window gaps
      mk(-6, -6, 4, 0); mk(0, -6, 3, 0); mk(6, -6, 4, 0);
      for (const x of [-3, 3]) { // window glass + frame
        const glass = box(worldGroup, 2.6, 1.5, .05, new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .45, roughness: .1 }), x, 1.7, -6);
        glass.castShadow = false; glass.userData.windowGlass = true;
        box(worldGroup, 2.7, .09, .12, WOOD(), x, 2.48, -6); box(worldGroup, 2.7, .09, .12, WOOD(), x, .92, -6);
      }
      mk(-8, 0, 12, Math.PI / 2); mk(8, 0, 12, Math.PI / 2);
      mk(-3.5, 6, 9, 0, true); mk(5.5, 6, 5, 0, true); // front with door gap x∈[1,3]
      box(worldGroup, 2, .08, .5, M(0x9b785e, .7), 2, .04, 6); // threshold
      // roof frame (open cutaway): beams only, no roof surface
      for (const x of [-8, 8]) box(worldGroup, .22, .22, 12.4, WOOD(), x, 3.25, 0);
      for (const z of [-6, 6]) box(worldGroup, 16.4, .22, .22, WOOD(), 0, 3.25, z);
    }

    function rebuildWalls() {
      for (const [, mesh] of wallMeshes) worldGroup.remove(mesh);
      wallMeshes.clear();
      if (isVenue) return;
      for (const wall of home.walls) {
        const mesh = wallMesh(wall.len, 0xefe4d0);
        mesh.position.set(wall.x, 0, wall.z);
        mesh.rotation.y = wall.rot * Math.PI / 180;
        mesh.userData.wallId = wall.id;
        mesh.traverse((o) => { o.userData.wallId = wall.id; });
        worldGroup.add(mesh);
        wallMeshes.set(wall.id, mesh);
      }
      applyWallHeights(true);
    }
    function applyWallHeights(instant = false) {
      const target = wallsUp || cameraMode === "third" ? 3.1 : 1.15;
      const frontTarget = cameraMode === "plan" ? .5 : 1.05;
      const set = (mesh, h) => {
        const body = mesh.getObjectByName("wallBody"), trim = mesh.getObjectByName("wallTrim");
        if (!body) return;
        const cur = body.scale.y;
        const next = instant ? h : cur + (h - cur) * .18;
        body.scale.y = next; body.position.y = next / 2;
        if (trim) trim.position.y = next + .02;
      };
      for (const mesh of wallMeshes.values()) set(mesh, target);
      for (const mesh of outerWalls) set(mesh, mesh.userData.front && !wallsUp ? frontTarget : target);
      worldGroup.traverse((o) => { if (o.userData.windowGlass) o.visible = wallsUp || cameraMode === "third"; });
    }
    function rebuildItems() {
      for (const [, mesh] of itemMeshes) worldGroup.remove(mesh);
      itemMeshes.clear();
      if (isVenue) return;
      for (const p of home.placements) {
        const mesh = model(p.key);
        mesh.position.set(p.x, 0, p.z);
        mesh.rotation.y = (p.rot || 0) * Math.PI / 180;
        mesh.userData.placementId = p.id;
        mesh.traverse((o) => { o.userData.placementId = p.id; });
        worldGroup.add(mesh);
        itemMeshes.set(p.id, mesh);
      }
    }

    /* ----- avatar + plumbob + family ----- */
    const avatar = character({ top: 0x0e7c86, pants: 0x33415c, scale: .94 });
    avatar.position.set(isVenue ? 0 : 2, 0, 4.6);
    scene.add(avatar);
    const plumbob = new T.Mesh(new T.OctahedronGeometry(.17),
      new T.MeshStandardMaterial({ color: 0x39d353, emissive: 0x1d9e42, emissiveIntensity: .8, roughness: .25 }));
    plumbob.scale.y = 1.7; scene.add(plumbob);
    const avatarState = { x: avatar.position.x, z: avatar.position.z, angle: Math.PI, phase: 0, speed: 0, target: null, action: null };
    const npcs = [];
    function addNpc(def) {
      const mesh = character(def.look || {});
      mesh.position.set(def.x, 0, def.z);
      scene.add(mesh);
      const tag = el("span", "simsNameTag");
      tag.innerHTML = "<b></b><small></small><em hidden></em>";
      tag.querySelector("b").textContent = def.name;
      tag.querySelector("small").textContent = def.role;
      labels.append(tag);
      const npc = { ...def, mesh, tag, bubble: tag.querySelector("em"), tx: def.x, tz: def.z, wait: Math.random() * 4, phase: Math.random() * 6, bubbleUntil: 0, nextLine: 4 + Math.random() * 8 };
      npcs.push(npc);
      return npc;
    }
    if (isVenue) addNpc({ id: "staff", name: venue.staff.name, role: venue.staff.role, x: 0, z: -3.2, look: venue.staff, lines: venue.lines });
    else FAMILY.forEach(addNpc);
    const myTag = el("span", "simsNameTag simsMyTag");
    myTag.innerHTML = "<b>من</b><em hidden></em>";
    labels.append(myTag);
    const myBubble = myTag.querySelector("em");
    let myBubbleUntil = 0;
    const sayMine = (text) => { myBubble.textContent = text; myBubble.hidden = false; myBubbleUntil = performance.now() + 2400; };

    /* ----- needs / clock ----- */
    const NEEDS = [["hunger", "🍎 گرسنگی"], ["energy", "⚡ انرژی"], ["hygiene", "🚿 بهداشت"], ["social", "💬 اجتماعی"], ["fun", "🎮 سرگرمی"]];
    const needRows = {};
    for (const [key, label] of NEEDS) {
      const row = el("div", "simsNeed");
      row.append(el("span", "", label));
      const track = el("i", "simsNeedTrack"); const fill = el("b", ""); track.append(fill); row.append(track);
      needsEl.append(row); needRows[key] = fill;
    }
    function mood() {
      const vals = NEEDS.map(([k]) => home.needs[k]);
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    }
    function renderNeeds() {
      for (const [k] of NEEDS) {
        const v = Math.max(0, Math.min(100, home.needs[k]));
        needRows[k].style.width = v + "%";
        needRows[k].dataset.level = v < 25 ? "low" : v < 50 ? "mid" : "high";
      }
      const h = Math.floor(home.clockMin / 60) % 24, m = Math.floor(home.clockMin % 60);
      clockEl.textContent = (h >= 6 && h < 19 ? "☀️ " : "🌙 ") +
        String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") +
        " · حال: " + (mood() > 70 ? "شاد 😊" : mood() > 45 ? "خوب 🙂" : mood() > 25 ? "خسته 😐" : "ناراحت 😖");
      plumbob.material.color.set(mood() > 55 ? 0x39d353 : mood() > 32 ? 0xf5c542 : 0xe23b3b);
      plumbob.material.emissive.set(mood() > 55 ? 0x1d9e42 : mood() > 32 ? 0xb8860b : 0xa11);
    }
    function doAction(kind) {
      const gain = { eat: ["hunger", 42, "سیر شدم! 😋"], sleep: ["energy", 55, "سرحال شدم! ⚡"],
        hygiene: ["hygiene", 55, "تمیز و تازه! 🚿"], fun: ["fun", 42, "چه کیفی داشت! 🎉"],
        social: ["social", 42, "گفت‌وگوی خوبی بود 💬"] }[kind];
      if (!gain) return;
      home.needs[gain[0]] = Math.min(100, home.needs[gain[0]] + gain[1]);
      if (kind === "sleep") home.clockMin = (home.clockMin + 90) % 1440;
      sayMine(gain[2]); renderNeeds(); save();
    }
    let contextAction = null;
    function doContextAction() {
      if (!contextAction) return;
      if (contextAction.npc) {
        const npc = contextAction.npc;
        npc.bubble.textContent = npc.lines[Math.floor(Math.random() * npc.lines.length)];
        npc.bubble.hidden = false; npc.bubbleUntil = performance.now() + 2600;
        if (!isVenue && home.relationships[npc.id] !== undefined) {
          home.relationships[npc.id] = Math.min(100, home.relationships[npc.id] + 4);
          toast("رابطه با " + npc.name + ": " + fa(home.relationships[npc.id]) + "٪ 💛");
        }
        doAction("social");
      } else if (contextAction.placement) {
        const p = contextAction.placement;
        avatarState.target = { x: p.x, z: p.z + 1.1, then: () => doAction(ACTIONS[p.key][0]) };
      } else if (contextAction.venue) doAction(venue.action[0]);
    }

    /* ----- panels: shop / inventory ----- */
    function setPanel(next) {
      panel = next;
      panelEl.hidden = !panel;
      shopBtn.classList.toggle("active", panel === "shop");
      invBtn.classList.toggle("active", panel === "inventory");
      if (panel) renderPanel();
    }
    function renderPanel() {
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", panel === "shop" ? "🛍️ فروشگاه وسایل خانه" : "🎒 وسایل من"));
      const close = btn("✕", () => setPanel(null)); head.append(close);
      panelEl.append(head);
      if (panel === "shop") {
        panelEl.append(el("p", "simsPanelNote",
          "با کردیت محلی بخر؛ کردیت از مأموریت‌های روزانه می‌آید." +
          (apiBalance !== null ? " وسایل حساب با کردیت حساب خریده می‌شوند." : "")));
        const cats = el("div", "simsCats");
        for (const [key, label] of Object.entries(CATS)) {
          const b = btn(label, () => { shopCat = key; renderPanel(); }, key === shopCat ? "active" : "");
          cats.append(b);
        }
        panelEl.append(cats);
        const list = el("div", "simsShopList");
        for (const item of catalog().filter((i) => i.category === shopCat)) {
          const card = el("article", "simsCard");
          card.dataset.key = item.item_key;
          card.append(el("span", "simsCardIcon", item.icon || "🛋️"),
            el("b", "", item.name_fa),
            el("small", "", item.local ? "کردیت محلی" : "کردیت حساب"));
          const buy = btn(fa(item.price_credits) + " کردیت · خرید", () => buyItem(item, buy), "simsBuy");
          card.append(buy);
          list.append(card);
        }
        panelEl.append(list);
      } else {
        const entries = Object.entries(home.inventory).filter(([, q]) => q > 0);
        if (!entries.length) panelEl.append(el("p", "simsPanelNote", "هنوز وسیله‌ای نداری؛ از فروشگاه بخر."));
        const list = el("div", "simsShopList");
        for (const [key, qty] of entries) {
          const item = itemOf(key); if (!item) continue;
          const card = el("article", "simsCard");
          card.dataset.key = key;
          card.append(el("span", "simsCardIcon", item.icon || "🛋️"),
            el("b", "", item.name_fa), el("small", "", "تعداد: " + fa(qty)));
          card.append(btn("در خانه بگذار", () => startPlacing(key), "simsBuy"));
          list.append(card);
        }
        panelEl.append(list);
      }
    }
    async function buyItem(item, buyBtn) {
      buyBtn.disabled = true;
      try {
        if (item.local) {
          if (!wallet.spend(item.price_credits)) {
            toast("کردیت محلی کافی نیست؛ مأموریت روزانه انجام بده تا کردیت بگیری. 🪙");
            return;
          }
        } else {
          await api.call("life", { action: "homeStoreBuy", data: { item_key: item.item_key, quantity: 1, request_key: "sims_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) } });
          await refreshApi();
        }
        home.inventory[item.item_key] = (home.inventory[item.item_key] || 0) + 1;
        save(); refreshWallet();
        toast(item.name_fa + " خریداری شد؛ در «وسایل من» است. 🎉");
        sayMine("یه " + item.name_fa + " خریدم!");
      } catch (e) {
        toast(e?.message || "خرید انجام نشد.");
      } finally { buyBtn.disabled = false; }
    }
    function startPlacing(key) {
      if (isVenue) { toast("وسایل را در خانه‌ات بچین."); return; }
      pendingKey = key;
      setPanel(null); setCamera("plan");
      toast("روی کف خانه بزن تا " + (itemOf(key)?.name_fa || "وسیله") + " را همان‌جا بگذاری.");
    }
    function placePending(x, z) {
      const key = pendingKey; pendingKey = null;
      if (!key || !(home.inventory[key] > 0)) return;
      home.inventory[key]--;
      const placement = { id: nextId(), key, x: clampX(x), z: clampZ(z), rot: 0 };
      home.placements.push(placement);
      rebuildItems(); save();
      selected = { type: "item", id: placement.id };
      setBuild(true);
      toast((itemOf(key)?.name_fa || "وسیله") + " در خانه گذاشته شد؛ با کشیدن جابه‌جاش کن.");
      const item = itemOf(key);
      if (item && !item.local) {
        api.call("life", { action: "homePlace", data: { item_key: key, room_key: "living", x: placement.x, z: placement.z, rotation: 0 } }).catch(() => { /* local mirror kept */ });
      }
    }
    const clampX = (x) => Math.max(-BOUNDS.x + .6, Math.min(BOUNDS.x - .6, x));
    const clampZ = (z) => Math.max(-BOUNDS.z + .6, Math.min(BOUNDS.z - .6, z));

    /* ----- build mode ----- */
    function setBuild(on) {
      buildMode = on && !isVenue;
      root.dataset.build = buildMode ? "1" : "0";
      buildBtn.classList.toggle("active", buildMode);
      buildBtn.textContent = buildMode ? "✔️ تمام شد" : "🔨 ساختن";
      buildBar.hidden = !buildMode;
      if (buildMode) { setCamera("plan"); renderBuildBar(); }
      else { selected = null; highlight(); }
    }
    function renderBuildBar() {
      buildBar.replaceChildren();
      buildBar.append(el("b", "", "حالت ساختن: دیوار یا وسیله را بکش"));
      buildBar.append(btn("➕ دیوار تازه", () => {
        const wall = { id: nextId(), x: 0, z: 0, len: 3, rot: 0 };
        home.walls.push(wall); rebuildWalls(); save();
        selected = { type: "wall", id: wall.id }; highlight(); renderBuildBar();
      }));
      if (selected?.type === "wall") {
        const wall = home.walls.find((w) => w.id === selected.id);
        if (wall) {
          buildBar.append(el("span", "", "دیوار انتخاب‌شده · طول " + fa(wall.len)));
          buildBar.append(btn("بزرگ‌تر ➕", () => { wall.len = Math.min(10, wall.len + .5); rebuildWalls(); save(); renderBuildBar(); }));
          buildBar.append(btn("کوچک‌تر ➖", () => { wall.len = Math.max(1, wall.len - .5); rebuildWalls(); save(); renderBuildBar(); }));
          buildBar.append(btn("چرخش 🔄", () => { wall.rot = wall.rot === 0 ? 90 : 0; rebuildWalls(); save(); }));
          buildBar.append(btn("حذف 🗑️", () => {
            home.walls = home.walls.filter((w) => w.id !== wall.id);
            selected = null; rebuildWalls(); save(); renderBuildBar();
          }));
        }
      } else if (selected?.type === "item") {
        const p = home.placements.find((x) => x.id === selected.id);
        if (p) {
          buildBar.append(el("span", "", itemOf(p.key)?.name_fa || p.key));
          buildBar.append(btn("چرخش 🔄", () => { p.rot = ((p.rot || 0) + 45) % 360; rebuildItems(); save(); highlight(); }));
          buildBar.append(btn("بردار 🎒", () => {
            home.placements = home.placements.filter((x) => x.id !== p.id);
            home.inventory[p.key] = (home.inventory[p.key] || 0) + 1;
            selected = null; rebuildItems(); save(); renderBuildBar();
          }));
        }
      }
    }
    function highlight() {
      for (const [id, mesh] of wallMeshes) {
        const on = selected?.type === "wall" && selected.id === id;
        mesh.traverse((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.set(on ? 0x7a4d00 : 0x000000); });
      }
      for (const [id, mesh] of itemMeshes) {
        const on = selected?.type === "item" && selected.id === id;
        mesh.scale.setScalar(on ? 1.06 : 1);
      }
    }

    /* ----- camera ----- */
    const cam = { yaw: Math.PI, pitch: .42, planX: 0, planZ: 0, planDist: 19 };
    function setCamera(mode) {
      cameraMode = mode;
      root.dataset.camera = mode;
      camBtn.textContent = mode === "plan" ? "🧍 سوم‌شخص" : "🗺️ پلان";
      applyWallHeights();
    }
    function updateCamera(dt) {
      if (cameraMode === "plan") {
        const d = cam.planDist;
        camera.position.set(cam.planX, d * .92, cam.planZ + d * .52);
        camera.lookAt(cam.planX, 0, cam.planZ - .6);
      } else {
        const back = 5.6;
        const tx = avatarState.x + Math.sin(cam.yaw) * back;
        const tz = avatarState.z + Math.cos(cam.yaw) * back;
        camera.position.lerp(new T.Vector3(tx, 3.1, tz), Math.min(1, dt * 7));
        camera.lookAt(avatarState.x, 1.25, avatarState.z);
      }
      camera.updateProjectionMatrix();
    }

    /* ----- input: analog stick, keys, drag, tap ----- */
    const axis = { x: 0, y: 0 };
    const keys = new Set();
    let stickPointer = null;
    function stickMove(e) {
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const max = r.width * .36, len = Math.hypot(dx, dy);
      if (len > max) { dx *= max / len; dy *= max / len; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const dead = .12;
      axis.x = Math.abs(dx / max) < dead ? 0 : dx / max;
      axis.y = Math.abs(dy / max) < dead ? 0 : -dy / max;
    }
    stick.addEventListener("pointerdown", (e) => { stickPointer = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } stickMove(e); e.preventDefault(); });
    stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickPointer) stickMove(e); });
    const stickEnd = (e) => {
      if (e.pointerId !== stickPointer) return;
      stickPointer = null; axis.x = axis.y = 0; knob.style.transform = "";
    };
    stick.addEventListener("pointerup", stickEnd);
    stick.addEventListener("pointercancel", stickEnd);
    const keyDown = (e) => { if (["w", "a", "s", "d"].includes(e.key.toLowerCase())) { keys.add(e.key.toLowerCase()); } };
    const keyUp = (e) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    function floorPoint(e) {
      const r = canvas.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      const hit = new T.Vector3();
      return ray.ray.intersectPlane(floorPlane, hit) ? hit : null;
    }
    let drag = null;
    canvas.addEventListener("pointerdown", (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      drag = { x: e.clientX, y: e.clientY, moved: false, target: null };
      if (buildMode) {
        const r = canvas.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const hits = ray.intersectObjects([...wallMeshes.values(), ...itemMeshes.values()], true);
        const hit = hits.find((h) => h.object.userData.wallId || h.object.userData.placementId);
        if (hit) {
          selected = hit.object.userData.wallId
            ? { type: "wall", id: hit.object.userData.wallId }
            : { type: "item", id: hit.object.userData.placementId };
          drag.target = selected;
          highlight(); renderBuildBar();
        }
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      if (buildMode && drag.target) {
        const p = floorPoint(e);
        if (p) {
          const snap = (v) => Math.round(v * 2) / 2;
          if (drag.target.type === "wall") {
            const wall = home.walls.find((w) => w.id === drag.target.id);
            if (wall) {
              wall.x = clampX(snap(p.x)); wall.z = clampZ(snap(p.z));
              const mesh = wallMeshes.get(wall.id);
              if (mesh) mesh.position.set(wall.x, 0, wall.z);
            }
          } else {
            const item = home.placements.find((x) => x.id === drag.target.id);
            if (item) {
              item.x = clampX(snap(p.x)); item.z = clampZ(snap(p.z));
              const mesh = itemMeshes.get(item.id);
              if (mesh) mesh.position.set(item.x, 0, item.z);
            }
          }
        }
      } else if (cameraMode === "third") {
        cam.yaw -= dx * .005;
        cam.pitch = Math.max(.12, Math.min(.8, cam.pitch + dy * .003));
      } else {
        const scale = cam.planDist / Math.max(300, canvas.clientHeight) * 1.15;
        cam.planX = Math.max(-9, Math.min(9, cam.planX - dx * scale));
        cam.planZ = Math.max(-8, Math.min(8, cam.planZ - dy * scale));
      }
      drag.x = e.clientX; drag.y = e.clientY;
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!drag) return;
      const wasDrag = drag.moved, target = drag.target;
      drag = null;
      if (buildMode && target) { save(); return; }
      if (wasDrag) return;
      const p = floorPoint(e);
      if (!p) return;
      if (pendingKey) { placePending(p.x, p.z); return; }
      if (buildMode) return;
      // Sims click-to-walk
      avatarState.target = { x: clampX(p.x), z: clampZ(p.z) };
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (cameraMode === "plan") cam.planDist = Math.max(11, Math.min(27, cam.planDist + Math.sign(e.deltaY) * 1.6));
    }, { passive: false });

    /* ----- movement + collision ----- */
    function collide(x, z) {
      const limX = isVenue ? 8.4 : BOUNDS.x - .45, limZ = isVenue ? 5.4 : BOUNDS.z - .45;
      x = Math.max(-limX, Math.min(limX, x));
      z = Math.max(-limZ, Math.min(limZ, z));
      if (!isVenue) {
        for (const wall of home.walls) {
          const horiz = wall.rot === 0;
          const half = wall.len / 2;
          const dx = horiz ? Math.max(Math.abs(x - wall.x) - half, 0) : Math.abs(x - wall.x);
          const dz = horiz ? Math.abs(z - wall.z) : Math.max(Math.abs(z - wall.z) - half, 0);
          if (dx < .34 && dz < .34) {
            if (horiz) z = wall.z + (z >= wall.z ? .36 : -.36);
            else x = wall.x + (x >= wall.x ? .36 : -.36);
          }
        }
      }
      return [x, z];
    }
    function moveAvatar(dt) {
      let ix = axis.x, iy = axis.y;
      if (keys.has("a")) ix -= 1; if (keys.has("d")) ix += 1;
      if (keys.has("w")) iy += 1; if (keys.has("s")) iy -= 1;
      const mag = Math.min(1, Math.hypot(ix, iy));
      let vx = 0, vz = 0;
      if (mag > .05) {
        avatarState.target = null;
        const base = cameraMode === "third" ? cam.yaw : Math.PI;
        const ang = base + Math.atan2(ix, iy);
        vx = Math.sin(ang) * mag; vz = Math.cos(ang) * mag;
      } else if (avatarState.target) {
        const dx = avatarState.target.x - avatarState.x, dz = avatarState.target.z - avatarState.z;
        const dist = Math.hypot(dx, dz);
        if (dist < .22) {
          const then = avatarState.target.then;
          avatarState.target = null;
          if (then) then();
        } else { vx = dx / dist; vz = dz / dist; }
      }
      const speedNow = Math.hypot(vx, vz) * 3.4;
      avatarState.speed = speedNow;
      if (speedNow > .05) {
        const [nx, nz] = collide(avatarState.x + vx * 3.4 * dt, avatarState.z + vz * 3.4 * dt);
        avatarState.x = nx; avatarState.z = nz;
        const want = Math.atan2(vx, vz);
        let diff = want - avatarState.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        avatarState.angle += diff * Math.min(1, dt * 12);
        avatarState.phase += dt * (4 + speedNow * 2.2);
      }
      avatar.position.x = avatarState.x; avatar.position.z = avatarState.z;
      avatar.rotation.y = avatarState.angle;
      avatar.userData.pose(avatarState.phase, Math.min(1, speedNow / 3));
      plumbob.position.set(avatarState.x, 2.25 + Math.sin(performance.now() / 420) * .07, avatarState.z);
      plumbob.rotation.y += dt * 2.4;
    }
    function moveNpcs(dt, now) {
      for (const npc of npcs) {
        const dx = npc.tx - npc.mesh.position.x, dz = npc.tz - npc.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        let moving = 0;
        if (dist > .25) {
          moving = 1;
          npc.mesh.position.x += dx / dist * dt * 1.15;
          npc.mesh.position.z += dz / dist * dt * 1.15;
          npc.mesh.rotation.y = Math.atan2(dx, dz);
          npc.phase += dt * 6;
        } else {
          npc.wait -= dt;
          if (npc.wait <= 0) {
            npc.wait = 3 + Math.random() * 5;
            if (isVenue) { npc.tx = (Math.random() - .5) * 5; npc.tz = -3 + Math.random() * 2; }
            else {
              const spots = [[-5, -3.4], [3, 2.2], [-4.6, 2.6], [5.6, 3.6], [1, 4.6], [-3, -4]];
              const s = spots[Math.floor(Math.random() * spots.length)];
              npc.tx = s[0] + (Math.random() - .5); npc.tz = s[1] + (Math.random() - .5);
            }
          }
        }
        npc.mesh.userData.pose(npc.phase, moving * .55);
        npc.nextLine -= dt;
        if (npc.nextLine <= 0) {
          npc.nextLine = 9 + Math.random() * 10;
          npc.bubble.textContent = npc.lines[Math.floor(Math.random() * npc.lines.length)];
          npc.bubble.hidden = false; npc.bubbleUntil = now + 2600;
        }
        if (npc.bubbleUntil && now > npc.bubbleUntil) { npc.bubble.hidden = true; npc.bubbleUntil = 0; }
      }
      if (myBubbleUntil && now > myBubbleUntil) { myBubble.hidden = true; myBubbleUntil = 0; }
    }
    function projectLabels() {
      const w = root.clientWidth, h = root.clientHeight;
      const place = (tag, x, y, z) => {
        const v = new T.Vector3(x, y, z).project(camera);
        const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
        tag.hidden = !visible;
        if (visible) {
          tag.style.left = ((v.x + 1) / 2 * w) + "px";
          tag.style.top = ((-v.y + 1) / 2 * h) + "px";
        }
      };
      for (const tag of labels.querySelectorAll(".simsRoomTag")) {
        if (cameraMode !== "plan") { tag.hidden = true; continue; }
        place(tag, Number(tag.dataset.x), .1, Number(tag.dataset.z));
      }
      for (const npc of npcs) place(npc.tag, npc.mesh.position.x, 2.05, npc.mesh.position.z);
      place(myTag, avatarState.x, 2.05, avatarState.z);
    }
    function updateContext() {
      let best = null, bestDist = 2.6;
      for (const npc of npcs) {
        const d = Math.hypot(npc.mesh.position.x - avatarState.x, npc.mesh.position.z - avatarState.z);
        if (d < bestDist) { bestDist = d; best = { npc, label: "سلام کن به " + npc.name + " 👋" }; }
      }
      if (!best && !isVenue) {
        for (const p of home.placements) {
          if (!ACTIONS[p.key]) continue;
          const d = Math.hypot(p.x - avatarState.x, p.z - avatarState.z);
          if (d < 2.4 && d < bestDist) { bestDist = d; best = { placement: p, label: ACTIONS[p.key][1] }; }
        }
      }
      if (!best && isVenue && avatarState.z < -1.6) best = { venue: true, label: venue.action[1] };
      contextAction = best;
      actionBtn.hidden = !best || buildMode;
      if (best) actionBtn.textContent = best.label;
    }

    /* ----- resize + loop ----- */
    function resize() {
      const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2, 1920 / w, 1200 / h);
      renderer.setPixelRatio(Math.max(1, ratio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    buildShell();
    rebuildWalls();
    rebuildItems();
    renderNeeds();
    setCamera("plan");
    if (panel) setPanel(panel);
    let last = performance.now(), frame = 0, needTick = 0;
    const loop = (now) => {
      if (dead) return;
      frame = requestAnimationFrame(loop);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (speed > 0) {
        home.clockMin = (home.clockMin + dt * speed * 1.6) % 1440;
        needTick += dt * speed;
        if (needTick > 2) {
          needTick = 0;
          home.needs.hunger = Math.max(0, home.needs.hunger - .55);
          home.needs.energy = Math.max(0, home.needs.energy - .4);
          home.needs.hygiene = Math.max(0, home.needs.hygiene - .3);
          home.needs.social = Math.max(0, home.needs.social - .35);
          home.needs.fun = Math.max(0, home.needs.fun - .45);
          renderNeeds();
        }
      }
      moveAvatar(dt);
      moveNpcs(dt, now);
      applyWallHeights();
      updateCamera(dt);
      updateContext();
      renderer.render(scene, camera);
      projectLabels();
    };
    frame = requestAnimationFrame(loop);

    /* ----- account API (best effort; guest/local still works) ----- */
    async function refreshApi() {
      try {
        const state = await api.call("life", { action: "homeStoreState" });
        if (state && Number.isFinite(state.balance_credits) && state.balance_credits > 0) {
          apiBalance = state.balance_credits;
        }
      } catch { /* guest */ }
      refreshWallet();
    }
    (async () => {
      try {
        const r = await api.call("life", { action: "homeStoreCatalog" });
        if (r?.items?.length) {
          apiItems = r.items.map((i) => ({ ...i, local: false, icon: "🛋️" }));
          if (panel === "shop") renderPanel();
        }
      } catch { /* local catalog */ }
      refreshApi();
    })();

    window.__emaSims = {
      home, wallet, root,
      setCamera, setBuild, setPanel, buyItem, startPlacing, placePending,
      avatar: avatarState,
      state: () => ({ cameraMode, buildMode, panel, walls: home.walls.length, placements: home.placements.length, balance: wallet.get() }),
    };
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      offWallet();
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      save();
      renderer.dispose();
      root.remove();
      document.body.classList.remove("simsOpen");
      if (window.__emaSims?.root === root) delete window.__emaSims;
    };
  };
})();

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

  /* Delicate on-screen notifications: small animated cards top-centre,
     icon + colour by kind, queued so they never overlap, auto-fade.
     Used for credit, lessons, harvest-ready, friend messages,
     birthdays/growth, finished missions and urgent needs. Every
     existing toast in the home scene is routed through here. */
  const notifyQueue = [];
  let notifyActive = 0, notifySeq = 0;
  const notifyRecent = new Map();
  function notifyStackEl() {
    const host = document.querySelector(".simsRoot") || document.body;
    let stack = host.querySelector(":scope > .simsNotifyStack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "simsNotifyStack";
      stack.setAttribute("aria-live", "polite");
      host.append(stack);
    }
    return stack;
  }
  function pumpNotify() {
    while (notifyActive < 3 && notifyQueue.length) {
      const item = notifyQueue.shift();
      notifyActive++;
      const card = document.createElement("div");
      card.className = "simsNotify simsNotify-" + (item.tone || "info");
      card.dataset.notifyId = String(++notifySeq);
      const icon = document.createElement("span");
      icon.className = "simsNotifyIcon"; icon.textContent = item.icon || "✨";
      const body = document.createElement("span");
      body.className = "simsNotifyBody";
      const title = document.createElement("b"); title.textContent = item.title || "";
      body.append(title);
      if (item.text) {
        const small = document.createElement("small"); small.textContent = item.text;
        body.append(small);
      }
      card.append(icon, body);
      notifyStackEl().append(card);
      const root = document.querySelector(".simsRoot");
      if (root) {
        root.dataset.notify = item.title || "";
        root.dataset.notifyCount = String(notifySeq);
      }
      requestAnimationFrame(() => card.classList.add("show"));
      setTimeout(() => {
        card.classList.remove("show"); card.classList.add("hide");
        setTimeout(() => { card.remove(); notifyActive--; pumpNotify(); }, 380);
      }, item.ms || 3600);
    }
  }
  function notifySims({ icon = "✨", title = "", text = "", tone = "info", ms = 3600 } = {}) {
    const key = tone + "|" + title;
    const now = Date.now();
    if (now - (notifyRecent.get(key) || 0) < 1200) return false; // dedupe bursts
    notifyRecent.set(key, now);
    notifyQueue.push({ icon, title, text, tone, ms });
    pumpNotify();
    return true;
  }
  window.__emaSimsNotify = notifySims;
  const toneForToast = (msg) =>
    /کردیت|برداشت|فروخته|خریداری|تمام شد|آفرین|ساخته شد|دوست شدی|بزرگ‌تر شد/.test(msg) ? "success"
    : /کافی نیست|لازم است|نداری|قفل|خسته|دوش بگیری|ناهار|شام/.test(msg) ? "warn" : "info";

  /* Credit comes from positive daily activity: daily missions (quests),
     studying at school and research. Local wallet only, daily caps,
     never fake account credit. */
  const EARN_KEY = "emaJunior.creditEarn.v1";
  function earnCredit(source, amount, dailyCap) {
    const today = new Date().toDateString();
    let state = { date: today, counts: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(EARN_KEY) || "null");
      if (raw && raw.date === today && raw.counts) state = raw;
    } catch { /* fresh day */ }
    const used = state.counts[source] || 0;
    if (used >= dailyCap) return { ok: false, balance: wallet.get(), used, dailyCap };
    state.counts[source] = used + 1;
    try { localStorage.setItem(EARN_KEY, JSON.stringify(state)); } catch { /* ignore */ }
    return { ok: true, balance: wallet.add(amount), used: used + 1, dailyCap, amount };
  }
  window.emaJuniorEarnCredit = earnCredit;
  function installSchoolCredit() {
    const room = document.querySelector(".emaClassroom");
    if (!room || room.querySelector(".emaStudyCredit")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "emaStudyCredit simsBtn";
    b.textContent = "📚 درس بخوان و کردیت بگیر";
    b.style.cssText = "position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:9;background:#0e7c86;color:#fff;border:1px solid #7fe3ea;border-radius:999px;padding:11px 20px;font:inherit;font-weight:800;cursor:pointer";
    b.onclick = () => {
      const r = earnCredit("school", 40, 2);
      b.textContent = r.ok
        ? "🎉 +۴۰ کردیت محلی · موجودی: " + fa(r.balance)
        : "امروز درس خواندی و کردیت گرفتی؛ فردا دوباره بیا 🌟 موجودی: " + fa(r.balance);
    };
    room.style.position = room.style.position || "relative";
    room.append(b);
  }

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
    // flat painted detail: no shadow casting, sits just above the ground
    const flat = (g, w, d, m, x, z, y = .035) => {
      const o = box(g, w, .03, d, m, x, y, z);
      o.castShadow = false; return o;
    };
    const cyl = (g, rt, rb, h, m, x, y, z, seg = 16) => {
      const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
      o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
    };
    const sph = (g, r, m, x, y, z) => {
      const o = new T.Mesh(new T.SphereGeometry(r, 20, 15), m);
      o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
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

    /* ---- flat street detail around the plaza ring (existing props
       already sit at |x|<=17, |z|<=16, so stay in that band and keep
       the middle of the plaza and the axis entrances clear) ---- */
    const street = new T.Group(); scene.add(street);
    const paintWhite = M(0xf7f3e8, .95), paintYellow = M(0xf2c230, .95),
      sidewalk = M(0xd9d2c2, .95), curb = M(0x9b968a, .95), asphalt = M(0x4a5058, .98);
    // sidewalk slabs + curbs along the four plaza edges
    for (const s of [-1, 1]) {
      flat(street, 1.5, 27, sidewalk, s * 17.1, -.5, .03);
      flat(street, .22, 27, curb, s * 16.25, -.5, .045);
      flat(street, 31, 1.5, sidewalk, 0, s > 0 ? 15.9 : -16.4, .03);
      flat(street, 31, .22, curb, 0, s > 0 ? 15.05 : -15.55, .045);
      // tactile paving dots for the visually impaired along the south/north walk
      for (let x = -14; x <= 14; x += 2.1)
        cyl(street, .09, .09, .025, paintYellow, x, .055, s > 0 ? 15.9 : -16.4, 10).castShadow = false;
    }
    // zebra crossings across the four axis entrances (flat paint only)
    const zebra = (cx, cz, alongX) => {
      for (let i = -2; i <= 2; i++) {
        if (alongX) flat(street, 2.6, .62, paintWhite, cx, cz + i * 1.25, .05);
        else flat(street, .62, 2.6, paintWhite, cx + i * 1.25, cz, .05);
      }
    };
    zebra(14.6, 0, true); zebra(-14.6, 0, true);
    zebra(0, 13.6, false); zebra(0, -14.2, false);
    // dashed lane lines leading out of the plaza + stop lines
    for (const s of [-1, 1]) {
      for (let r = 12.4; r <= 16.4; r += 1.6) {
        flat(street, .95, .16, paintYellow, s * r, 3.1, .05);
        flat(street, .95, .16, paintYellow, s * r, -3.1, .05);
        flat(street, .16, .95, paintYellow, 3.1, s * (r + .6), .05);
        flat(street, .16, .95, paintYellow, -3.1, s * (r + .6), .05);
      }
      flat(street, .28, 5.6, paintWhite, s * 12.2, 0, .05);
      flat(street, 5.6, .28, paintWhite, 0, s * 12.4, .05);
    }
    // speed bump + manholes + drain grates (painted-flat, readable)
    for (let i = -3; i <= 3; i++)
      flat(street, .7, .8, i % 2 ? paintYellow : asphalt, i * .78, 11.4, .07);
    for (const [x, z] of [[6, 11], [-6, -12], [11.5, -6], [-11.5, 6]]) {
      cyl(street, .42, .42, .03, M(0x6b7280, .9), x, .045, z, 18).castShadow = false;
      cyl(street, .3, .3, .035, M(0x565d66, .9), x, .05, z, 18).castShadow = false;
    }
    for (const [x, z, rot] of [[15.9, 4.6, 0], [-15.9, -4.6, 0], [4.6, -15.2, 1], [-4.6, 14.7, 1]])
      for (let i = 0; i < 5; i++)
        flat(street, rot ? .09 : .55, rot ? .55 : .09, M(0x3c434c, .9),
          x + (rot ? (i - 2) * .16 : 0), z + (rot ? 0 : (i - 2) * .16), .05);
    // bollards along the south edge, gap left at the centre entrance
    for (let x = -15; x <= 15; x += 2.5) {
      if (Math.abs(x) < 3.4) continue;
      cyl(street, .11, .13, .72, M(0x2f6f6a, .7), x, .36, 14.6, 12);
      cyl(street, .115, .115, .14, paintWhite, x, .58, 14.6, 12).castShadow = false;
    }
    // more Persian shop signs near the existing ones
    sign("گل‌فروشی", 17.2, 4.5, -Math.PI / 2, "#7a2e4d");
    sign("شیرینی‌فروشی", -17.2, 4.5, Math.PI / 2, "#8a5a12");
    sign("میوه‌فروشی", 17.2, -5.5, -Math.PI / 2, "#2e6b34");
    sign("داروخانه", -17.2, -5.5, Math.PI / 2, "#0e6b7a");
    sign("بستنی سنتی", 7.5, 16.6, Math.PI, "#a33b5e");
    sign("اسباب‌بازی", -7.5, -17, 0, "#5b3a8a");
    // striped shop awnings over the corner signs
    const awning = (x, z, rot, c1, c2) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      for (let i = 0; i < 6; i++) {
        const stripe = box(g, .62, .05, 1.7, M(i % 2 ? c1 : c2, .95), -1.55 + i * .62, 3.35, .55);
        stripe.rotation.x = .42; stripe.castShadow = false;
      }
      for (const dx of [-1.7, 1.7]) box(g, .07, 3.1, .07, M(0x5b4632), dx, 1.55, 1.25);
      scene.add(g);
    };
    awning(13.5, 9.4, -0.5, 0xc23b4e, 0xf7f3e8);
    awning(-13.5, 9.4, 0.5, 0x2e7d74, 0xf7f3e8);
    awning(13.5, -11.4, -2.6, 0x2e5f8a, 0xf7f3e8);
    awning(-13.5, -11.4, 2.6, 0x7d4a9e, 0xf7f3e8);
    // market stalls with fruit crates at two corners
    const stall = (x, z, rot) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      box(g, 3.2, .14, 1.5, wood, 0, .92, 0);
      for (const dx of [-1.45, 1.45]) for (const dz of [-.6, .6]) box(g, .1, .92, .1, trunk, dx, .46, dz);
      const fruitCols = [0xe8862e, 0xc23b4e, 0x7cb342, 0xf2c230];
      fruitCols.forEach((c, i) => {
        box(g, .68, .22, .9, M(0xa9743f, .9), -1.18 + i * .79, 1.1, 0).castShadow = false;
        for (let j = 0; j < 4; j++)
          sph(g, .13, M(c, .65), -1.32 + i * .79 + (j % 2) * .28, 1.28, -.2 + Math.floor(j / 2) * .38).castShadow = false;
      });
      for (let i = 0; i < 6; i++) {
        const stripe = box(g, .58, .05, 2, M(i % 2 ? 0x2e7d74 : 0xf7f3e8, .95), -1.45 + i * .58, 2.45, .1);
        stripe.rotation.x = .3; stripe.castShadow = false;
      }
      for (const dx of [-1.55, 1.55]) box(g, .07, 2.4, .07, trunk, dx, 1.2, .85);
      scene.add(g);
    };
    stall(14.8, 12.2, -0.5);
    stall(-14.8, -13.2, Math.PI - 0.5);
    // bus stop on the west walk: posts, roof, bench, route board
    {
      const g = new T.Group(); g.position.set(-16.6, 0, -1.5); g.rotation.y = Math.PI / 2;
      for (const dx of [-1.5, 1.5]) box(g, .1, 2.5, .1, M(0x2f3b46, .6), dx, 1.25, -.45);
      const roof = box(g, 3.6, .09, 1.5, M(0x2e7d74, .8), 0, 2.55, 0); roof.rotation.x = .08;
      box(g, 3, .1, .5, wood, 0, .55, -.35);
      box(g, 3, .42, .08, wood, 0, .95, -.58);
      const glass = box(g, 3.2, 1.5, .04,
        new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .35, roughness: .15 }), 0, 1.35, -.62);
      glass.castShadow = false;
      scene.add(g);
      sign("ایستگاه اتوبوس", -16.6, 1.6, Math.PI / 2, "#0e5a6b");
    }
    // readable flat cars parked along the north/south edges (not in the plaza)
    const car = (x, z, rot, color) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      const body = box(g, 3.9, .62, 1.7, M(color, .5), 0, .58, 0);
      body.geometry.translate(0, 0, 0);
      box(g, 2, .58, 1.56, M(0x22303c, .25), -.15, 1.16, 0);           // glass cabin
      box(g, 2.06, .09, 1.62, M(color, .5), -.15, 1.48, 0);            // roof
      box(g, .5, .1, 1.72, M(0xe8edf0, .6), 1.98, .34, 0).castShadow = false;  // bumpers
      box(g, .5, .1, 1.72, M(0xe8edf0, .6), -1.98, .34, 0).castShadow = false;
      for (const dx of [-1.3, 1.3]) for (const dz of [-.82, .82]) {
        const wheel = cyl(g, .37, .37, .18, M(0x1c2126, .9), dx, .37, dz, 18);
        wheel.rotation.x = Math.PI / 2;
        const hub = cyl(g, .16, .16, .2, M(0xd7dde3, .4), dx, .37, dz, 14);
        hub.rotation.x = Math.PI / 2; hub.castShadow = false;
      }
      for (const dz of [-.55, .55]) {
        const lampF = sph(g, .11, new T.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd97a, emissiveIntensity: .7, roughness: .3 }), 1.97, .66, dz);
        lampF.castShadow = false;
        box(g, .05, .13, .34, M(0xc23b4e, .5), -1.97, .68, dz).castShadow = false;
      }
      box(g, .04, .24, .62, paintWhite, 2.24, .36, 0).castShadow = false; // plate
      scene.add(g);
    };
    car(12.6, 15.9, 0, 0xc23b4e);
    car(-12.6, -16.4, Math.PI, 0x2e7d8a);
    car(-16.9, 10.5, Math.PI / 2, 0xf2b134);
    // bicycles leaning by the benches
    const bicycle = (x, z, rot, color) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      for (const dx of [-.55, .55]) {
        const wheel = new T.Mesh(new T.TorusGeometry(.34, .03, 8, 22), M(0x2b2f36, .8));
        wheel.position.set(dx, .36, 0); wheel.castShadow = false; g.add(wheel);
        for (let i = 0; i < 3; i++) {
          const spoke = cyl(g, .012, .012, .64, M(0xb9c2cb, .5), dx, .36, 0, 6);
          spoke.rotation.z = i * Math.PI / 3; spoke.castShadow = false;
        }
      }
      const bar = cyl(g, .028, .028, 1.05, M(color, .5), 0, .64, 0); bar.rotation.z = Math.PI / 2 - .16;
      const post = cyl(g, .025, .025, .55, M(0x9aa7b1, .4), .55, .84, 0);
      const grips = cyl(g, .025, .025, .5, M(0x2b2f36, .8), .55, 1.1, 0); grips.rotation.x = Math.PI / 2;
      box(g, .34, .07, .2, M(0x5b4632, .8), -.42, .94, 0);
      box(g, .42, .3, .34, M(0xa9743f, .9), .72, .78, 0).castShadow = false; // front basket
      sph(g, .11, M(0xd95f76, .7), .72, .98, .08).castShadow = false;
      sph(g, .1, M(0xf2b134, .7), .66, .96, -.1).castShadow = false;
      scene.add(g);
    };
    bicycle(11.8, 12.6, .4, 0xc23b4e);
    bicycle(-11.8, -13.6, Math.PI + .4, 0x2e5f8a);
    // flower planters + extra lamps + flag poles at the corners
    for (const [x, z] of [[6, 14.8], [-6, 14.8], [6, -15.3], [-6, -15.3], [15.8, 7], [-15.8, -8]]) {
      const g = new T.Group(); g.position.set(x, 0, z);
      box(g, 1.7, .5, .6, M(0xb56545, .9), 0, .25, 0);
      for (let i = 0; i < 5; i++) {
        sph(g, .21, green, -.64 + i * .32, .62, 0).castShadow = false;
        sph(g, .09, M([0xd95f76, 0xf2b134, 0xffffff, 0xe8862e, 0xb84a5e][i], .7), -.64 + i * .32, .82, .1).castShadow = false;
      }
      scene.add(g);
    }
    for (const [x, z] of [[15.5, 14.5], [-15.5, 14.5], [15.5, -15], [-15.5, -15]]) {
      const g = new T.Group(); g.position.set(x, 0, z);
      cyl(g, .07, .1, 4.4, M(0x2f3b46, .55), 0, 2.2, 0, 10);
      const arm = box(g, 1.1, .08, .08, M(0x2f3b46, .55), x > 0 ? -.5 : .5, 4.35, 0); arm.castShadow = false;
      const bulb = sph(g, .17, new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb84d, emissiveIntensity: .6, roughness: .3 }),
        x > 0 ? -1 : 1, 4.22, 0);
      bulb.castShadow = false;
      scene.add(g);
    }
    for (const [x, z] of [[4.6, 14.6], [-4.6, 14.6]]) {
      const g = new T.Group(); g.position.set(x, 0, z);
      cyl(g, .05, .07, 5.2, M(0xd7dde3, .4), 0, 2.6, 0, 10);
      sph(g, .09, M(0xd9a441, .4), 0, 5.28, 0).castShadow = false;
      // Iranian tricolour as three flat bands
      box(g, 1.5, .3, .03, M(0x239f40, .9), .78, 4.92, 0).castShadow = false;
      box(g, 1.5, .3, .03, M(0xffffff, .9), .78, 4.62, 0).castShadow = false;
      box(g, 1.5, .3, .03, M(0xda0000, .9), .78, 4.32, 0).castShadow = false;
      scene.add(g);
    }
    // string lights along the south and north edges (small emissive dots)
    const bulbMat = new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .85, roughness: .4 });
    for (const z of [14.9, -15.4]) {
      for (let x = -13; x <= 13; x += 2) {
        const sag = Math.sin((x + 13) / 26 * Math.PI * 4) * .22;
        const b = sph(street, .07, bulbMat, x, 3.1 - Math.abs(sag), z);
        b.castShadow = false;
      }
    }
    return true;
  }
  const bootTimer = setInterval(() => {
    installCityCameraToggle();
    if (installCityProps()) clearInterval(bootTimer);
  }, 900);
  setTimeout(() => clearInterval(bootTimer), 60000);
  setInterval(installSchoolCredit, 1500);

  /* ================= catalog ================= */
  /* Shop categories exactly like the reference home store: blue panel,
     room-by-room tabs, then rooms / move & sell / my items. */
  const CATS = {
    bedroom: "🛏️ اتاق خواب", bath: "🛁 حمام", kitchen: "🍳 آشپزخانه",
    living: "🛋️ پذیرایی", dining: "🍽️ غذاخوری", decor: "🖼️ تزئینات",
    rugs: "🧶 فرش", electronics: "📺 الکترونیک", pets: "🐾 حیوانات",
    fun: "🎸 سرگرمی و شغل", garden: "🌱 حیاط و باغچه", rooms: "🏠 اتاق‌ها",
    move: "🔀 جابه‌جایی و فروش", mine: "🎒 وسایل من",
  };
  const CATALOG = [
    ["sofa3", "مبل سه‌نفره", "living", 240, "🛋️"], ["armchair", "مبل تک‌نفره", "living", 120, "🪑"],
    ["coffee_table", "میز جلو مبلی", "living", 70, "🪵"], ["dining_table", "میز غذاخوری و صندلی", "dining", 160, "🍽️"],
    ["rug_modern", "فرش مینیمال روشن", "rugs", 170, "▭"], ["sofa_l", "مبل ال مینیمال", "living", 320, "🛋️"],
    ["rug_persian", "فرش ایرانی", "rugs", 180, "🧶"], ["rug_round", "فرش گرد", "rugs", 90, "⭕"],
    ["bookshelf", "کتابخانه", "living", 140, "📚"], ["floor_lamp", "آباژور ایستاده", "decor", 60, "💡"],
    ["painting", "تابلو نقاشی", "decor", 80, "🖼️"], ["plant", "گلدان", "decor", 35, "🪴"],
    ["plant_big", "گلدان بزرگ", "decor", 65, "🌿"], ["vase", "گلدان سفالی", "decor", 30, "🏺"],
    ["clock", "ساعت دیواری", "decor", 45, "🕐"], ["curtain", "پرده", "decor", 55, "🪟"],
    ["samovar", "سماور و چای", "kitchen", 85, "🫖"], ["aquarium", "آکواریوم", "pets", 150, "🐠"],
    ["fridge", "یخچال", "kitchen", 260, "🧊"], ["stove", "اجاق گاز", "kitchen", 220, "🔥"],
    ["sink_cabinet", "سینک و کابینت", "kitchen", 170, "🚰"], ["kitchen_cabinet", "کابینت آشپزخانه", "kitchen", 190, "🗄️"],
    ["washing_machine", "ماشین لباسشویی", "kitchen", 210, "🧺"], ["dishwasher", "ماشین ظرفشویی", "kitchen", 230, "🍽️"],
    ["coffee_maker", "قهوه‌ساز", "kitchen", 95, "☕"], ["oven", "فر توکار", "kitchen", 240, "♨️"],
    ["toaster", "توستر", "kitchen", 55, "🍞"], ["dining_chair", "صندلی غذاخوری", "dining", 65, "🪑"],
    ["microwave", "مایکروویو", "electronics", 110, "📦"],
    ["double_bed", "تخت دونفره", "bedroom", 280, "🛏️"], ["bed_single", "تخت یک‌نفره", "bedroom", 170, "🛏️"],
    ["wardrobe", "کمد لباس", "bedroom", 200, "🚪"], ["desk", "میز کار", "bedroom", 130, "💻"],
    ["mirror", "آینه قدی", "bedroom", 75, "🪞"], ["bedside", "پاتختی و چراغ", "bedroom", 65, "🛋️"],
    ["bathtub", "وان حمام", "bath", 230, "🛁"], ["shower", "دوش", "bath", 150, "🚿"],
    ["toilet", "توالت فرنگی", "bath", 120, "🚽"], ["washbasin", "روشویی", "bath", 95, "🪥"],
    ["television", "تلویزیون", "electronics", 300, "📺"], ["computer", "کامپیوتر", "electronics", 320, "🖥️"],
    ["console", "کنسول بازی", "electronics", 240, "🎮"], ["ac", "کولر گازی", "electronics", 260, "❄️"],
    ["heater", "بخاری", "electronics", 130, "♨️"], ["piano", "پیانو", "fun", 420, "🎹"],
    ["bench", "نیمکت حیاط", "garden", 80, "🪑"], ["fountain", "حوض و فواره", "garden", 260, "⛲"],
    ["bicycle", "دوچرخه", "garden", 180, "🚲"], ["swing", "تاب حیاط", "garden", 150, "🎠"],
    ["table_lamp", "چراغ رومیزی", "decor", 40, "🛋️"], ["wall_lamp", "چراغ دیواری", "decor", 45, "💡"],
    ["kilim_rug", "قالیچهٔ گلیم", "rugs", 95, "🧶"], ["vanity", "میز آرایش", "bedroom", 170, "💄"],
    ["rocking_chair", "صندلی راک", "living", 110, "🪑"], ["yard_tree", "درختچهٔ حیاط", "garden", 70, "🌳"],
    ["calligraphy", "تابلوخط خوشنویسی", "decor", 85, "✒️"], ["radio", "رادیو", "electronics", 55, "📻"],
    ["vacuum", "جاروبرقی", "electronics", 140, "🧹"], ["sofre", "سفرهٔ ایرانی", "dining", 60, "🍞"],
    ["cat_bed", "گربه و جای خوابش", "pets", 90, "🐱"],
    ["canopy_bed", "تخت پرده‌دار", "bedroom", 380, "🛏️"],
    ["kitchen_island", "جزیرهٔ آشپزخانه با سینک", "kitchen", 340, "🍳"],
    ["guitar", "گیتار", "fun", 160, "🎸"], ["football", "توپ فوتبال", "fun", 45, "⚽"],
    ["easel", "بوم نقاشی", "fun", 120, "🎨"], ["camera_item", "دوربین عکاسی", "fun", 210, "📷"],
    ["dog_bed", "سگ و جای خوابش", "pets", 110, "🐶"], ["rabbit", "خرگوش و خانه‌اش", "pets", 130, "🐰"],
    ["seed_lettuce", "بذر کاهو", "garden", 8, "🥬"], ["seed_tomato", "بذر گوجه", "garden", 12, "🍅"],
    ["seed_carrot", "بذر هویج", "garden", 10, "🥕"], ["seed_strawberry", "بذر توت‌فرنگی", "garden", 18, "🍓"],
    ["seed_sunflower", "بذر گل آفتابگردان", "garden", 22, "🌻"], ["seed_peas", "بذر نخودفرنگی", "garden", 16, "🫛"],
    ["garden_tools", "ابزار باغچه", "garden", 70, "🧰"], ["watering_can", "آبپاش باغچه", "garden", 35, "💧"],
    ["wheelbarrow", "فرغون باغ", "garden", 95, "🛒"], ["water_tank", "مخزن آب باغ", "garden", 180, "🛢️"],
    ["garden_shed", "انبار باغچه", "garden", 320, "🏚️"], ["market_stall", "غرفهٔ بازارچه", "garden", 260, "🧺"],
  ].map(([key, name_fa, category, price_credits, icon]) => ({ key, item_key: key, name_fa, category, price_credits, icon, local: true }));

  const ACTIONS = {
    fridge: ["eat", "غذا بخور 🍎"], stove: ["eat", "غذای گرم بخور 🍲"], samovar: ["eat", "چای بخور 🫖"], coffee_maker: ["eat", "قهوه بخور ☕"], dishwasher: ["fun", "ظرف‌ها را بچین 🍽️"],
    double_bed: ["sleep", "بخواب 😴"], bed_single: ["sleep", "بخواب 😴"],
    television: ["fun", "تلویزیون ببین 📺"], console: ["fun", "بازی کن 🎮"], piano: ["fun", "پیانو بزن 🎹"],
    bookshelf: ["fun", "کتاب بخوان 📖"], computer: ["fun", "با کامپیوتر کار کن 💻"],
    shower: ["hygiene", "دوش بگیر 🚿"], bathtub: ["hygiene", "حمام کن 🛁"], washbasin: ["hygiene", "دست و صورت بشور 🪥"],
    sofa3: ["energy", "روی مبل استراحت کن 🛋️"], sofa_l: ["energy", "روی مبل ال استراحت کن 🛋️"], armchair: ["energy", "استراحت کن 🪑"],
    rocking_chair: ["energy", "روی صندلی راک تاب بخور 🪑"], vanity: ["fun", "جلوی آینه آماده شو 💄"],
    radio: ["fun", "رادیو گوش بده 📻"], sofre: ["eat", "سر سفره غذا بخور 🍞"],
    cat_bed: ["social", "گربه را ناز کن 🐱"], kilim_rug: ["energy", "روی گلیم بنشین و استراحت کن 🧶"],
    fountain: ["fun", "کنار حوض بازی کن ⛲"], swing: ["fun", "تاب بخور 🎠"],
    bicycle: ["fun", "دوچرخه‌سواری کن 🚲"], yard_tree: ["hygiene", "به درختچه آب بده 🌳"],
    canopy_bed: ["sleep", "در تخت پرده‌دار بخواب 😴"], kitchen_island: ["eat", "کنار جزیره غذا بخور 🍽️"],
    guitar: ["fun", "گیتار بزن 🎸"], football: ["fun", "فوتبال بازی کن ⚽"],
    easel: ["fun", "نقاشی بکش 🎨"], camera_item: ["fun", "عکس بگیر 📷"],
    dog_bed: ["social", "سگ را ناز کن 🐶"], rabbit: ["social", "خرگوش را ناز کن 🐰"],
    aquarium: ["fun", "ماهی‌ها را تماشا کن 🐠"], wardrobe: ["fun", "لباس عوض کن 👕"],
    toilet: ["hygiene", "دست‌ها را بشور 🧼"], watering_can: ["hygiene", "گل‌ها را آب بده 💧"],
    garden_tools: ["fun", "در باغچه کار کن 🌱"], wheelbarrow: ["fun", "فرغون را بچرخان 🛒"],
    market_stall: ["social", "از غرفه خرید کن 🧺"],
  };
  /* quality stars 1-3 from price (and model form for variants) */
  const qualityStars = (item) => {
    let n = item.price_credits >= 300 ? 3 : item.price_credits >= 140 ? 2 : 1;
    if (item.variant && item.form >= 2) n = Math.min(3, n + 1);
    return n;
  };
  const starsText = (item) => "★★★".slice(0, qualityStars(item)) + "☆☆☆".slice(0, 3 - qualityStars(item));
  /* map any catalog entry (incl. account API items) to a shop tab */
  const CAT_OF_KEY = {
    dining_table: "dining", dining_chair: "dining", sofre: "dining",
    rug_modern: "rugs", rug_persian: "rugs", rug_round: "rugs", kilim_rug: "rugs",
    aquarium: "pets", cat_bed: "pets", dog_bed: "pets", rabbit: "pets",
    piano: "fun", guitar: "fun", football: "fun", easel: "fun", camera_item: "fun", desk: "fun",
    bench: "garden", fountain: "garden", bicycle: "garden", swing: "garden", yard_tree: "garden",
  };
  const shopCatOf = (item) => {
    const key = baseKeyOf(item.key || item.item_key);
    if (CAT_OF_KEY[key]) return CAT_OF_KEY[key];
    if (CATS[item.category]) return item.category;
    return { outdoor: "garden", decor: "decor", living: "living" }[item.category] || "living";
  };
  window.__emaSimsShop = { CATS, shopCatOf, qualityStars };

  /* ---- model variants: every main type has many real models ----
     5 colourways x 4 forms = 20 models per base item; each variant is
     visibly different in the scene (colour, proportions, trim). */
  // modern minimal first: chic neutral colourways lead the shop,
  // traditional Iranian models remain an explicit choice at the end
  const VARIANT_COLORS = [
    ["کرم", 0xe6dbc8], ["خاکستری گرم", 0x9b968c], ["سفید", 0xf2efe9],
    ["چوب روشن", 0xc8a87e], ["مشکی مات", 0x2b2b2e], ["سبز ملایم", 0x8fae94],
  ];
  const VARIANT_FORMS = ["مدرن", "مینیمال", "کلاسیک", "سنتی ایرانی"];
  const TYPE_OF = {
    armchair: "صندلی", rocking_chair: "صندلی", sofa3: "مبل", sofa_l: "مبل",
    double_bed: "تخت", bed_single: "تخت",
    coffee_table: "میز", dining_table: "میز", desk: "میز", bedside: "میز", vanity: "میز",
    rug_persian: "فرش", rug_round: "فرش", kilim_rug: "فرش", rug_modern: "فرش",
    floor_lamp: "چراغ", table_lamp: "چراغ", wall_lamp: "چراغ",
    plant: "گلدان", plant_big: "گلدان", vase: "گلدان", yard_tree: "گلدان",
    painting: "تابلو", calligraphy: "تابلو", clock: "تابلو", mirror: "تابلو",
    bookshelf: "کتابخانه", wardrobe: "کمد", fridge: "یخچال", stove: "اجاق گاز",
    television: "تلویزیون", piano: "پیانو", canopy_bed: "تخت", kitchen_island: "جزیرهٔ آشپزخانه",
    guitar: "گیتار", football: "توپ", easel: "بوم نقاشی", camera_item: "دوربین",
    dog_bed: "سگ", rabbit: "خرگوش", garden_shed: "انبار", market_stall: "غرفه",
    wheelbarrow: "فرغون", water_tank: "مخزن آب",
  };
  const baseKeyOf = (key) => String(key || "").split("~")[0];
  const typeOf = (key) => TYPE_OF[baseKeyOf(key)] || (CATALOG.find((c) => c.key === baseKeyOf(key))?.name_fa || "وسیله");
  const VARIANTS = [];
  for (const base of CATALOG) {
    for (let form = 0; form < 4; form++) for (let col = 0; col < 5; col++) {
      const n = form * 5 + col + 1;
      VARIANTS.push({
        key: base.key + "~" + form + "-" + col,
        item_key: base.key + "~" + form + "-" + col,
        base_key: base.key,
        name_fa: base.name_fa + " · مدل " + n + " " + VARIANT_FORMS[form] + " " + VARIANT_COLORS[col][0],
        category: base.category, icon: base.icon, local: true, variant: true,
        form, colorIndex: col,
        price_credits: Math.max(10, Math.round(base.price_credits * (0.85 + form * 0.12 + col * 0.05))),
      });
    }
  }
  const ALL_LOCAL = [...CATALOG, ...VARIANTS];
  const variantsOfType = (type) => VARIANTS.filter((v) => typeOf(v.key) === type);

  /* ================= 3D models ================= */
  // flat, clean, painting-like materials: bright colour, high roughness, no noise
  const M = (c, r = .74) => new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .5 });
  function box(g, w, h, d, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 20) {
    const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function sph(g, r, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(new T.SphereGeometry(r, 20, 15), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  // modern minimal palette: white / cream / warm grey / light oak,
  // matte black accent, soft green plants
  const WOOD = () => new T.MeshStandardMaterial({ map: woodTexture(), color: 0xd9b98c, roughness: .72, envMapIntensity: .5 }), DARK = () => M(0x26262a, .5), CREAM = () => M(0xf6f1e8, .88),
    CLOTH = () => M(0xb8b2a7, .96), GREEN = () => M(0x4c7a57, .9), METAL = () => M(0x8f979e, .35);

  /* light canvas patterns (cached): readable detail, no heavy textures */
  const texCache = new Map();
  function canvasTex(name, w, h, draw) {
    if (texCache.has(name)) return texCache.get(name);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    draw(cv.getContext("2d"), w, h);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    texCache.set(name, tex);
    return tex;
  }
  const diamond = (ctx, x, y, r, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath(); ctx.fill();
  };
  const rugTexture = () => canvasTex("rug-modern", 512, 360, (ctx, w, h) => {
    // modern minimal rug: warm ivory field, soft geometric arcs and lines
    ctx.fillStyle = "#efe7d8"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e3d7c2"; ctx.fillRect(26, 26, w - 52, h - 52);
    ctx.strokeStyle = "#b7ab94"; ctx.lineWidth = 3; ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.strokeStyle = "#9b968c"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(w * .3, h * .62, 92, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = "#c8a87e";
    ctx.beginPath(); ctx.arc(w * .3, h * .62, 64, Math.PI, 0); ctx.stroke();
    for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 6; rx++)
      diamond(ctx, 62 + rx * 78, 52 + ry * 84, 13, (rx + ry) % 2 ? "#c8a87e" : "#8fae94");
    ctx.fillStyle = "rgba(143,174,148,.55)"; ctx.beginPath(); ctx.arc(w * .72, h * .36, 38, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(200,168,126,.8)"; ctx.beginPath(); ctx.arc(w * .72, h * .36, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = "#b7ab94"; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(w * .55, h * .66 + i * 20); ctx.lineTo(w * .88, h * .66 + i * 20); ctx.stroke();
    }
  });
  const persianRugTexture = () => canvasTex("rug-persian", 512, 360, (ctx, w, h) => {
    ctx.fillStyle = "#7e2430"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2e4a6b"; ctx.fillRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#9c3240"; ctx.fillRect(44, 44, w - 88, h - 88);
    ctx.strokeStyle = "#e8d9b0"; ctx.lineWidth = 4; ctx.strokeRect(44, 44, w - 88, h - 88);
    diamond(ctx, w / 2, h / 2, 118, "#2e4a6b"); diamond(ctx, w / 2, h / 2, 88, "#e8d9b0");
    diamond(ctx, w / 2, h / 2, 60, "#7e2430"); diamond(ctx, w / 2, h / 2, 30, "#d9a441");
    for (const [x, y] of [[110, 96], [w - 110, 96], [110, h - 96], [w - 110, h - 96]])
      { diamond(ctx, x, y, 26, "#2e7d74"); diamond(ctx, x, y, 13, "#e8d9b0"); }
  });
  const kilimTexture = () => canvasTex("kilim", 512, 320, (ctx, w, h) => {
    const bands = ["#a63a40", "#e8d9b0", "#2e7d74", "#d9a441", "#7e2430", "#2e4a6b", "#e8d9b0", "#a63a40"];
    bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * h / bands.length, w, h / bands.length); });
    for (let r = 0; r < bands.length; r++)
      for (let x = 32; x < w; x += 64)
        diamond(ctx, x + (r % 2) * 32, (r + .5) * h / bands.length, 15, r % 2 ? "#7e2430" : "#f3ead9");
  });
  const paintingTexture = () => canvasTex("painting-abstract", 384, 280, (ctx, w, h) => {
    // minimal abstract art: cream ground, arch, sun disc, soft horizon
    ctx.fillStyle = "#f4efe4"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#dcc9a8"; ctx.beginPath();
    ctx.arc(w * .34, h * .78, 86, Math.PI, 0); ctx.fill();
    ctx.fillRect(w * .34 - 86, h * .78, 172, h * .22);
    ctx.fillStyle = "#8fae94"; ctx.beginPath(); ctx.arc(w * .7, h * .4, 52, 0, 7); ctx.fill();
    ctx.fillStyle = "#2b2b2e"; ctx.beginPath(); ctx.arc(w * .7, h * .4, 18, 0, 7); ctx.fill();
    ctx.strokeStyle = "#9b968c"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w * .12, h * .88); ctx.lineTo(w * .9, h * .88); ctx.stroke();
    ctx.strokeStyle = "#c8a87e";
    ctx.beginPath(); ctx.arc(w * .34, h * .78, 108, Math.PI, 0); ctx.stroke();
  });
  const calligraphyTexture = () => canvasTex("calligraphy", 512, 320, (ctx, w, h) => {
    ctx.fillStyle = "#f7efdb"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#2e7d74"; ctx.lineWidth = 10; ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 3; ctx.strokeRect(34, 34, w - 68, h - 68);
    for (let x = 52; x < w - 30; x += 44) { diamond(ctx, x, 25, 8, "#b84a3a"); diamond(ctx, x, h - 25, 8, "#b84a3a"); }
    ctx.fillStyle = "#22303c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "bold 84px Tahoma, sans-serif";
    ctx.fillText("زندگی زیباست", w / 2, h / 2 - 18);
    ctx.fillStyle = "#2e7d74"; ctx.font = "bold 30px Tahoma, sans-serif";
    ctx.fillText("ایما و اشاره", w / 2, h / 2 + 62);
  });
  const screenTexture = (kind) => canvasTex("screen-" + kind, 384, 240, (ctx, w, h) => {
    if (kind === "tv") {
      ctx.fillStyle = "#8ec9e8"; ctx.fillRect(0, 0, w, h * .66);
      ctx.fillStyle = "#f7c948"; ctx.beginPath(); ctx.arc(w * .82, 46, 26, 0, 7); ctx.fill();
      ctx.fillStyle = "#5fae6b"; ctx.beginPath(); ctx.ellipse(w * .3, h * .78, w * .45, 62, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#3e7d4e"; ctx.beginPath(); ctx.ellipse(w * .85, h * .86, w * .34, 52, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#c23b4e"; ctx.fillRect(0, h - 34, w, 34);
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 22px Tahoma, sans-serif"; ctx.textAlign = "right";
      ctx.fillText("اخبار شهر ایما", w - 16, h - 11);
    } else {
      ctx.fillStyle = "#1d3557"; ctx.fillRect(0, 0, w, h);
      const cols = ["#7fe3ea", "#f2b134", "#95d5b2", "#f4a9c0", "#e8edf0"];
      for (let r = 0; r < 9; r++) {
        let x = 22 + (r % 3) * 26;
        for (let s = 0; s < 3; s++) {
          const len = 42 + ((r * 37 + s * 53) % 74);
          ctx.fillStyle = cols[(r + s) % cols.length];
          ctx.fillRect(x, 24 + r * 22, len, 9); x += len + 16;
        }
      }
    }
  });
  const clockTexture = () => canvasTex("clock", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3e8"; ctx.beginPath(); ctx.arc(128, 128, 124, 0, 7); ctx.fill();
    ctx.strokeStyle = "#8a5a3b"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 128, 116, 0, 7); ctx.stroke();
    ctx.fillStyle = "#22303c"; ctx.font = "bold 34px Tahoma, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("۱۲", 128, 40); ctx.fillText("۳", 216, 128); ctx.fillText("۶", 128, 216); ctx.fillText("۹", 40, 128);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      ctx.save(); ctx.translate(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); ctx.rotate(a);
      ctx.fillRect(-3, -9, 6, 18); ctx.restore();
    }
  });
  const pianoKeysTexture = () => canvasTex("pianoKeys", 512, 96, (ctx, w, h) => {
    ctx.fillStyle = "#fbf7ec"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#c9c2b2"; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += w / 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.fillStyle = "#1c2126";
    for (let i = 0; i < 28; i++) if (![2, 6].includes(i % 7)) ctx.fillRect((i + .68) * w / 28, 0, w / 28 * .58, h * .62);
  });
  const floorTexture = (kind) => canvasTex("floor-modern-" + kind, 256, 256, (ctx, w, h) => {
    if (kind === "kitchen" || kind === "bath") {
      // large-format light stone tiles, hairline grout
      ctx.fillStyle = kind === "kitchen" ? "#e9e4d8" : "#e4e8e6"; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        ctx.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.35)" : "rgba(155,150,140,.12)";
        ctx.fillRect(x * 128, y * 128, 128, 128);
      }
      ctx.strokeStyle = "rgba(155,150,140,.55)"; ctx.lineWidth = 3;
      for (let i = 0; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(w, i * 128); ctx.stroke();
      }
    } else {
      // light oak planks
      ctx.fillStyle = kind === "bedroom" ? "#d8bd97" : "#dec39e"; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++) {
        ctx.fillStyle = y % 2 ? "rgba(255,248,232,.22)" : "rgba(160,120,75,.07)";
        ctx.fillRect(0, y * 64, w, 64);
        ctx.fillStyle = "rgba(150,115,72,.5)"; ctx.fillRect(0, y * 64, w, 3);
        ctx.fillRect(((y * 97) % 200) + 20, y * 64, 3, 64);
        ctx.strokeStyle = "rgba(170,132,86,.28)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, y * 64 + 26);
        ctx.bezierCurveTo(80, y * 64 + 18, 170, y * 64 + 36, w, y * 64 + 24); ctx.stroke();
      }
    }
  });
  const tileWallTexture = (kind) => canvasTex("tile-modern-" + kind, 256, 256, (ctx, w, h) => {
    // matte large tiles with a single soft accent line
    ctx.fillStyle = kind === "bath" ? "#e7ebe8" : "#ece7dc"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(155,150,140,.5)"; ctx.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(w, i * 128); ctx.stroke();
    }
    ctx.fillStyle = kind === "bath" ? "#8fae94" : "#c8a87e";
    ctx.fillRect(0, h * .62, w, 7);
  });
  const blanketTexture = () => canvasTex("blanket-modern", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#e9e0cf"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "rgba(143,174,148,.35)" : "rgba(255,255,255,.4)";
      ctx.fillRect(0, i * 54, w, 24);
    }
    ctx.strokeStyle = "#b7ab94"; ctx.lineWidth = 4; ctx.strokeRect(8, 8, w - 16, h - 16);
  });
  /* Sims-like procedural surfaces: soft, clean, lightly textured.
     Deterministic speckle/strokes so the yard and walls never look flat
     or noisy; all maps are near-white tints multiplied by material colour
     where a tint is wanted. */
  const seeded = (seed) => { let v = seed >>> 0; return () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; }; };
  const grassTexture = () => canvasTex("grass-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#79a95c"; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(1234567);
    for (let i = 0; i < 46; i++) {                       // soft mown patches
      ctx.fillStyle = i % 2 ? "rgba(140,187,106,.20)" : "rgba(84,133,72,.18)";
      ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, 22 + rnd() * 42, 12 + rnd() * 24, rnd() * 3, 0, 7); ctx.fill();
    }
    const greens = ["#8cbb6a", "#6da354", "#95c473", "#5d9450", "#a4cc7e"];
    ctx.lineWidth = 1.6; ctx.lineCap = "round";
    for (let i = 0; i < 2600; i++) {                     // tiny grass blades
      const x = rnd() * w, y = rnd() * h, lean = (rnd() - .5) * 5;
      ctx.strokeStyle = greens[(rnd() * greens.length) | 0];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - 4 - rnd() * 5); ctx.stroke();
    }
  });
  const soilTexture = () => canvasTex("soil-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#6b4a30"; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(987654);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = ["rgba(46,30,18,.35)", "rgba(146,104,66,.35)", "rgba(94,64,38,.4)", "rgba(190,150,104,.22)"][(rnd() * 4) | 0];
      ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * 3, 0, 7); ctx.fill();
    }
  });
  const woodTexture = () => canvasTex("wood-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f2e3cb"; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(424242);
    for (let y = 0; y < 4; y++) {
      ctx.fillStyle = y % 2 ? "rgba(190,150,100,.14)" : "rgba(255,250,238,.20)";
      ctx.fillRect(0, y * 64, w, 64);
      ctx.fillStyle = "rgba(150,115,72,.45)"; ctx.fillRect(0, y * 64, w, 3);
      ctx.strokeStyle = "rgba(165,128,82,.30)"; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, y * 64 + 16 + i * 16 + rnd() * 6);
        ctx.bezierCurveTo(70, y * 64 + 10 + i * 16, 180, y * 64 + 24 + i * 16, w, y * 64 + 15 + i * 16); ctx.stroke();
      }
    }
  });
  const stuccoTexture = () => canvasTex("stucco-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#fdfaf3"; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(13579);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rnd() > .5 ? "rgba(196,178,148,.13)" : "rgba(255,255,255,.35)";
      ctx.fillRect(rnd() * w, rnd() * h, 2.2, 2.2);
    }
    ctx.fillStyle = "rgba(190,170,140,.16)";
    for (let y = 42; y < h; y += 64) ctx.fillRect(0, y, w, 2);   // faint render joints
  });
  const stoneTexture = () => canvasTex("stone-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#d9cfb8"; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(24680);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = ["rgba(184,171,148,.5)", "rgba(232,223,202,.55)", "rgba(160,148,124,.4)"][(rnd() * 3) | 0];
      ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, 12 + rnd() * 26, 8 + rnd() * 16, rnd() * 3, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rnd() > .5 ? "rgba(120,108,86,.18)" : "rgba(255,252,242,.28)";
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  });
  const shingleTexture = () => canvasTex("shingle-soft", 256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#5a5a60"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) {
      ctx.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.12)";
      ctx.fillRect(x * 52 + (y % 2) * 26 - 26, y * 44, 50, 42);
    }
    ctx.fillStyle = "rgba(30,30,34,.55)";
    for (let y = 0; y <= 6; y++) ctx.fillRect(0, y * 44, w, 3);
  });
  const texRepeat = (tex, rx, ry) => {
    const t = tex.clone(); t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry); t.needsUpdate = true; return t;
  };
  const texTint = (tex, color, rough = .92, rx = 1, ry = 1) =>
    new T.MeshStandardMaterial({ map: texRepeat(tex, rx, ry), color, roughness: rough, envMapIntensity: .45 });
  function plane(g, w, h, mat, x, y, z, rx = 0, ry = 0) {
    const o = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    o.position.set(x, y, z); o.rotation.x = rx; o.rotation.y = ry;
    o.castShadow = false; o.receiveShadow = true; g.add(o); return o;
  }
  const flatTop = (g, w, d, mat, x, y, z) => plane(g, w, d, mat, x, y, z, -Math.PI / 2);
  const texMat = (tex, rough = .92) => new T.MeshStandardMaterial({ map: tex, roughness: rough });

  function model(rawKey) {
    const key = baseKeyOf(rawKey);
    const variant = VARIANTS.find((v) => v.key === rawKey) || null;
    const g = new T.Group();
    const wood = WOOD(), dark = DARK(), cream = CREAM(), cloth = CLOTH(), green = GREEN(), metal = METAL();
    switch (key) {
      case "sofa3": case "armchair": {
        const w = key === "armchair" ? 1.05 : 2.5;
        box(g, w, .42, .95, cloth, 0, .42, 0); box(g, w, .75, .2, cloth, 0, .95, -.4);
        box(g, .22, .62, .95, cloth, -w / 2 + .08, .72, 0); box(g, .22, .62, .95, cloth, w / 2 - .08, .72, 0);
        const cush = M(0xe6dbc8, .96);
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
      case "sofa_l": {
        // minimal L-shaped sofa with chaise, warm-grey fabric, oak legs
        box(g, 2.7, .42, 1, cloth, 0, .42, 0);
        box(g, 2.7, .72, .2, cloth, 0, .92, -.42);
        box(g, .24, .6, 1, cloth, -1.24, .7, 0);
        box(g, .95, .42, 1.85, cloth, .88, .42, .44);            // chaise
        box(g, .24, .6, 1.85, cloth, 1.24, .7, .44);
        for (const x of [-.78, .05]) box(g, .68, .3, .15, M(0xe6dbc8, .96), x, .8, -.28);
        box(g, .55, .28, .15, M(0x8fae94, .96), .85, .78, -.28);
        box(g, .8, .1, 1.1, M(0xd9cdb4, .98), .88, .66, .75);    // folded throw on chaise
        for (const [x, z] of [[-1.2, -.4], [1.2, -.4], [-1.2, .4], [.5, 1.25], [1.2, 1.25]])
          box(g, .07, .22, .07, wood, x, .11, z);
        break;
      }
      case "rug_modern": {
        box(g, 2.75, .03, 1.95, M(0xe9e0cf, .97), 0, .018, 0);
        flatTop(g, 2.69, 1.89, texMat(rugTexture(), .97), 0, .036, 0);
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
        // tall library wall: frame, dividers and rows of colourful books
        box(g, 1.5, 2.05, .05, M(0x8a5a3b, .85), 0, 1.02, -.16);
        for (const x of [-.73, -.25, .25, .73]) box(g, .06, 2.05, .38, wood, x, 1.02, 0);
        box(g, 1.52, .07, .4, wood, 0, 2.06, 0); box(g, 1.52, .09, .4, wood, 0, .05, 0);
        const cols = [0xc96f4a, 0x54758b, 0x7d9b76, 0xd9a441, 0x8d7bb8, 0xb84a5e, 0x2e7d74, 0xe8d9b0, 0x33566b];
        [.12, .6, 1.08, 1.56].forEach((y, row) => {
          box(g, 1.44, .045, .38, wood, 0, y, 0);
          for (const cx of [-.49, 0, .49]) {
            if ((row + (cx > 0 ? 1 : 0)) % 3 === 2) {           // lying stack + vase
              for (let i = 0; i < 3; i++)
                box(g, .34, .055, .25, M(cols[(row * 3 + i) % 9], .85), cx - .04, y + .05 + i * .058, .02);
              cyl(g, .05, .07, .2, M(0x7fb6c4, .55), cx + .16, y + .12, .02);
              sph(g, .07, green, cx + .16, y + .28, .02);
            } else {
              let x = cx - .2;
              for (let i = 0; i < 6 && x < cx + .18; i++) {
                const bw = .045 + ((i * 7 + row * 3) % 3) * .018;
                const bh = .3 + ((i * 5 + row) % 3) * .045;
                box(g, bw, bh, .25, M(cols[(i + row * 2 + (cx > 0 ? 4 : 0)) % 9], .85), x + bw / 2, y + .025 + bh / 2, .02);
                x += bw + .012;
              }
            }
          }
        });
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
        box(g, 1.2, .9, .05, dark, 0, 1.55, 0);                    // thin matte-black frame
        const form = variant ? variant.form : 0;
        const sky = [0xbfe0ee, 0xf2e3c8, 0x2e4a6b, 0xf7ead2][form];
        box(g, 1.1, .8, .03, M(sky, .9), 0, 1.55, .03);
        if (form === 0) { // landscape: sun + hills
          sph(g, .13, M(0xf5c542, .7), .32, 1.78, .06);
          sph(g, .34, M(0x5da354, .95), -.3, 1.28, .05); sph(g, .3, M(0x3f7d40, .95), .3, 1.24, .05);
        } else if (form === 1) { // portrait
          sph(g, .17, M(0xe8b48c, .8), 0, 1.72, .06);
          sph(g, .18, M(0x3a2a1c, .95), 0, 1.86, .05);
          box(g, .44, .34, .03, M(0xb84a5e, .9), 0, 1.34, .05);
        } else if (form === 2) { // abstract
          sph(g, .2, M(0xe85d75, .8), -.24, 1.68, .06);
          box(g, .34, .34, .03, M(0xf2b84b, .8), .26, 1.42, .05);
          cyl(g, .12, .12, .03, M(0xffffff, .8), .3, 1.8, .06).rotation.x = Math.PI / 2;
        } else { // traditional miniature
          box(g, .8, .5, .02, M(0xd9a441, .85), 0, 1.55, .045);
          sph(g, .16, M(0x8e2f35, .9), 0, 1.62, .06);
          box(g, .5, .08, .03, M(0x2e4a6b, .9), 0, 1.36, .05);
        }
        break;
      }
      case "plant": case "plant_big": case "vase": {
        const s = key === "plant_big" ? 1.5 : 1;
        const potForm = variant ? variant.form : 0;
        if (potForm === 1) box(g, .42 * s, .42 * s, .42 * s, M(0x2b2b2e, .8), 0, .21 * s, 0);
        else if (potForm === 2) sph(g, .27 * s, M(0xb56545, .9), 0, .24 * s, 0);
        else if (potForm === 3) cyl(g, .2 * s, .26 * s, .5 * s, M(0x2e6da8, .7), 0, .25 * s, 0);
        else cyl(g, .24 * s, .17 * s, .42 * s, M(0xe3dccb, .85), 0, .21 * s, 0);
        if (key !== "vase") {
          cyl(g, .035, .05, .6 * s, M(0x5b4632), 0, .65 * s, 0);
          for (const [x, y, z, r] of [[0, 1.15, 0, .34], [.24, .95, .1, .24], [-.24, .98, -.08, .25], [0, .9, .24, .22]])
            sph(g, r * s, green, x * s, y * s, z * s);
        } else { sph(g, .12, M(0xd95f76, .7), 0, .62, 0); sph(g, .1, M(0xf2b134, .7), .14, .56, .05); sph(g, .1, M(0xffffff, .7), -.14, .56, -.04); }
        break;
      }
      case "clock": cyl(g, .34, .34, .06, cream, 0, 2.1, 0, 24).rotation.x = Math.PI / 2;
        box(g, .04, .24, .03, dark, 0, 2.18, .05); box(g, .18, .04, .03, dark, .07, 2.1, .05); break;
      case "curtain": box(g, 1.9, .05, .05, dark, 0, 2.65, 0);
        for (const x of [-.68, .68]) box(g, .5, 2.2, .09, M(0xe3dccb, .97), x, 1.5, 0); break;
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
        // matte black handleless fronts, pale stone worktop (U kitchen)
        box(g, 1.7, .88, .62, M(0x232326, .62), 0, .44, 0);
        for (const x of [-.43, .43]) box(g, .8, .78, .025, M(0x2e2e33, .6), x, .45, .315);
        for (const x of [-.43, .43]) box(g, .55, .03, .03, metal, x, .78, .335);
        box(g, 1.78, .07, .7, M(0xe9e6de, .38), 0, .915, 0);     // stone slab
        if (key === "sink_cabinet") {
          box(g, .8, .08, .45, M(0x3a3a3e, .45), 0, .93, 0);     // undermount dark sink
          cyl(g, .035, .035, .36, dark, 0, 1.13, -.2);           // matte-black faucet
          const tap = cyl(g, .028, .028, .32, dark, 0, 1.3, -.05); tap.rotation.x = Math.PI / 2;
        } else for (const x of [-.5, 0, .5]) cyl(g, .09, .09, .2, M(0xd9cdb4, .7), x, 1.05, 0);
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
      case "dishwasher": {
        box(g, .85, .95, .68, metal, 0, .5, 0);
        box(g, .78, .78, .04, M(0xdfe5e9, .3), 0, .46, .35);
        box(g, .78, .12, .04, dark, 0, .9, .36);
        for (let i = 0; i < 4; i++) sph(g, .025, M(0x39d353, .4), -.27 + i * .18, .9, .39);
        box(g, .5, .04, .04, dark, 0, .8, .39);
        break;
      }
      case "coffee_maker": {
        box(g, .8, .72, .6, wood, 0, .36, 0);
        box(g, .42, .55, .4, dark, 0, 1.0, -.05);
        cyl(g, .13, .16, .2, M(0x8a5a33, .5), 0, 1.38, -.05);
        cyl(g, .09, .07, .14, cream, 0, .8, .18);
        box(g, .3, .05, .3, metal, 0, .74, .16);
        sph(g, .035, M(0xe23b3b, .4), .14, 1.18, .16);
        break;
      }
      case "oven": {
        box(g, .9, .95, .68, dark, 0, .5, 0);
        box(g, .72, .55, .04, M(0x3a2a1c, .25), 0, .48, .35);
        box(g, .6, .4, .02, M(0xff9a3c, .4), 0, .48, .37);
        box(g, .7, .05, .05, metal, 0, .82, .38);
        for (let i = 0; i < 4; i++) cyl(g, .045, .045, .05, metal, -.3 + i * .2, .92, .36).rotation.x = Math.PI / 2;
        break;
      }
      case "toaster": {
        box(g, .8, .72, .6, wood, 0, .36, 0);
        box(g, .44, .26, .28, metal, 0, .86, 0);
        box(g, .3, .2, .05, M(0xe8c48a, .8), -.08, 1.06, 0);
        box(g, .3, .16, .05, M(0xd9a86a, .8), .1, 1.02, .02);
        break;
      }
      case "dining_chair": {
        box(g, .52, .07, .5, cloth, 0, .48, 0);
        box(g, .52, .62, .07, cloth, 0, .86, -.24);
        for (const x of [-.2, .2]) for (const z of [-.19, .19]) box(g, .05, .48, .05, wood, x, .24, z);
        break;
      }
      case "double_bed": case "bed_single": {
        const w = key === "double_bed" ? 1.9 : 1.15;
        box(g, w, .3, 2.2, wood, 0, .26, 0);
        box(g, w - .12, .26, 2.05, cream, 0, .54, .02);
        box(g, w - .12, .13, 1.3, M(0xdfe4d6, .96), 0, .66, .38);   // sage-cream duvet
        box(g, w - .12, .05, .5, M(0xcbbfa5, .97), 0, .7, .82);     // folded throw
        box(g, w, 1.05, .16, M(0xd8cfbc, .97), 0, .78, -1.1);       // upholstered headboard
        for (let i = 0; i < 4; i++)
          box(g, .035, .95, .03, M(0xc4b89e, .97), -w / 2 + (i + .5) * w / 4, .78, -1.01);
        const px = key === "double_bed" ? [-.45, .45] : [0];
        for (const x of px) box(g, .62, .16, .42, M(0xffffff, .95), x, .74, -.78);
        break;
      }
      case "wardrobe": {
        // open wardrobe like the reference: rail of colourful clothes,
        // shelf boxes above, shoe row below, one mirrored door ajar
        box(g, 1.5, 2.15, .05, M(0x4a4238, .85), 0, 1.08, -.29);
        for (const x of [-.73, .73]) box(g, .06, 2.15, .62, M(0x2e2a26, .7), x, 1.08, 0);
        box(g, 1.52, .07, .64, M(0x2e2a26, .7), 0, 2.16, 0);
        box(g, 1.44, .05, .56, wood, 0, 1.86, 0);                 // top shelf
        for (const [x, c] of [[-.48, 0xd9cdb4], [0, 0x8fae94], [.48, 0xc9a0a8]])
          box(g, .4, .24, .42, M(c, .9), x, 2.0, 0);              // storage boxes
        const rail = cyl(g, .022, .022, 1.36, metal, 0, 1.78, .02); rail.rotation.z = Math.PI / 2;
        const clothCols = [0x87b5c9, 0xf2f2f2, 0xd95f76, 0xe8862e, 0x7d9b76, 0xf2b134, 0x8d7bb8, 0xb84a5e, 0x33566b];
        clothCols.forEach((c, i) => {
          const x = -.58 + i * .145;
          const hanger = cyl(g, .008, .008, .12, metal, x, 1.72, .02); hanger.castShadow = false;
          const garment = box(g, .125, .78 + (i % 3) * .14, .07, M(c, .96), x, 1.24 - (i % 3) * .07, .02);
          garment.rotation.z = (i % 2 ? 1 : -1) * .03;
          box(g, .13, .16, .075, M(c, .96), x, 1.6, .02);        // shoulders
        });
        box(g, 1.44, .05, .56, wood, 0, .52, 0);                  // drawer shelf
        for (const x of [-.36, .36]) {
          box(g, .66, .4, .5, M(0x3a3630, .75), x, .28, .02);
          sph(g, .032, metal, x, .3, .29);
        }
        const shoeCols = [0xc23b4e, 0x2e5f8a, 0xf2b134, 0x2e7d74, 0xe8e2d4];
        shoeCols.forEach((c, i) => {
          const shoe = sph(g, .085, M(c, .8), -.52 + i * .26, .58, .14);
          shoe.scale.set(.75, .45, 1.5); shoe.castShadow = false;
        });
        const door = new T.Group(); door.position.set(.76, 0, .3); door.rotation.y = -.7; g.add(door);
        box(door, .68, 2.05, .045, M(0x2e2a26, .65), .34, 1.06, 0);
        box(door, .54, 1.7, .02, M(0xcfe9f2, .14), .34, 1.12, .035); // mirror
        break;
      }
      case "mirror": box(g, .72, 1.8, .07, wood, 0, .95, 0);
        box(g, .58, 1.62, .03, M(0xbfe0ea, .12), 0, .95, .045); break;
      case "bathtub": {
        box(g, 1.8, .58, .85, cream, 0, .32, 0);
        box(g, 1.6, .1, .66, M(0x9fd4e8, .25), 0, .56, 0);
        cyl(g, .035, .035, .4, dark, -.78, .8, 0);   // matte-black tub filler
        break;
      }
      case "shower": {
        box(g, .95, .08, .95, cream, 0, .04, 0);
        const glass = box(g, .95, 2, .04, new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .4, roughness: .1 }), 0, 1.05, .46);
        glass.castShadow = false;
        cyl(g, .03, .03, 1.9, dark, -.35, 1, -.35);   // matte-black rain shower
        cyl(g, .17, .21, .05, dark, -.35, 1.98, -.2);
        break;
      }
      case "toilet": cyl(g, .24, .17, .42, cream, 0, .24, .08); box(g, .52, .55, .2, cream, 0, .72, -.24);
        cyl(g, .27, .27, .06, M(0xffffff, .6), 0, .48, .08); break;
      case "washbasin": {
        box(g, .9, .42, .5, M(0xe8e2d4, .82), 0, .55, 0);          // floating matte vanity
        box(g, .94, .05, .54, M(0xf4f0e6, .55), 0, .79, 0);
        cyl(g, .27, .2, .15, cream, 0, .89, .02);                   // vessel basin
        cyl(g, .028, .028, .3, dark, 0, 1.02, -.18);                // matte-black tap
        const ring = new T.Mesh(new T.TorusGeometry(.34, .028, 10, 32), dark);
        ring.position.set(0, 1.62, -.24); ring.castShadow = true; g.add(ring);   // round mirror
        cyl(g, .33, .33, .025, M(0xd8e8ec, .12), 0, 1.62, -.25).rotation.x = Math.PI / 2;
        break;
      }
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
      case "table_lamp": {
        cyl(g, .3, .34, .06, wood, 0, .55, 0); cyl(g, .05, .07, .52, wood, 0, .27, 0);
        cyl(g, .26, .3, .05, dark, 0, .03, 0);
        cyl(g, .13, .17, .05, metal, 0, .61, 0); cyl(g, .025, .025, .3, metal, 0, .78, 0);
        const shade = cyl(g, .15, .22, .3,
          new T.MeshStandardMaterial({ color: 0xffd9a1, emissive: 0xffb84d, emissiveIntensity: .55, roughness: .85 }), 0, 1.02, 0);
        shade.castShadow = false;
        box(g, .3, .05, .22, M(0xb84a5e, .85), .05, .61, .16); // book on the side table
        break;
      }
      case "wall_lamp": {
        box(g, .2, .42, .06, M(0xb08a3e, .45), 0, 1.95, -.16);
        const arm = cyl(g, .025, .025, .42, metal, 0, 2.08, .02); arm.rotation.x = Math.PI / 2 - .35;
        const shade = cyl(g, .1, .2, .24,
          new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .7, roughness: .8 }), 0, 2.02, .2);
        shade.castShadow = false;
        sph(g, .07, new T.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd97a, emissiveIntensity: 1, roughness: .3 }), 0, 1.93, .2).castShadow = false;
        break;
      }
      case "kilim_rug": {
        box(g, 2.4, .03, 1.5, M(0x7e2430, .95), 0, .018, 0);
        flatTop(g, 2.34, 1.44, texMat(kilimTexture(), .98), 0, .038, 0);
        for (const s of [-1, 1]) box(g, .14, .015, 1.4, cream, s * 1.26, .012, 0).castShadow = false;
        break;
      }
      case "vanity": {
        box(g, 1.35, .08, .55, cream, 0, .76, 0);
        for (const x of [-.58, .58]) { box(g, .42, .72, .5, M(0xe6d7c3, .85), x, .37, 0); sph(g, .035, metal, x, .55, .27); }
        const ring = new T.Mesh(new T.TorusGeometry(.42, .045, 10, 30), M(0xb08a3e, .45));
        ring.position.set(0, 1.5, -.2); ring.castShadow = true; g.add(ring);
        cyl(g, .4, .4, .03, M(0xcfe9f2, .12), 0, 1.5, -.2).rotation.x = Math.PI / 2;
        for (const x of [-.14, 0, .14]) sph(g, .045,
          new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .8, roughness: .4 }), x, 1.98, -.14).castShadow = false;
        cyl(g, .3, .3, .1, M(0xd95f76, .95), 0, .5, .62); cyl(g, .05, .07, .44, wood, 0, .23, .62);
        for (const [x, c] of [[-.42, 0xd95f76], [-.28, 0x7fb6c4], [.34, 0xf2b134], [.48, 0x95d5b2]]) {
          cyl(g, .045, .055, .17, M(c, .4), x, .9, .1); cyl(g, .025, .025, .06, metal, x, 1.01, .1);
        }
        box(g, .3, .03, .12, M(0x8a5a3b, .7), .1, .82, .18);
        break;
      }
      case "rocking_chair": {
        for (const x of [-.34, .34]) {
          const runner = new T.Mesh(new T.TorusGeometry(.62, .04, 8, 22, Math.PI * .62), wood);
          runner.position.set(x, .62, 0); runner.rotation.y = Math.PI / 2; runner.rotation.z = Math.PI * 1.19;
          runner.castShadow = true; g.add(runner);
          box(g, .07, .42, .07, wood, x, .32, -.3); box(g, .07, .42, .07, wood, x, .32, .3);
          box(g, .07, .06, .62, wood, x, .72, .02); // armrest
          box(g, .06, .22, .06, wood, x, .6, .28);
        }
        box(g, .72, .08, .62, wood, 0, .52, 0);
        const seat = sph(g, .34, M(0xc96f4a, .95), 0, .57, .02); seat.scale.set(1.05, .22, .92);
        for (let i = 0; i < 4; i++) {
          const slat = box(g, .66, .13, .05, wood, 0, .78 + i * .2, -.33 - i * .045);
          slat.rotation.x = -.2;
        }
        const pillow = sph(g, .24, M(0xe8d9b0, .95), 0, .86, -.24); pillow.scale.set(1.15, .95, .42); pillow.rotation.x = -.2;
        break;
      }
      case "yard_tree": {
        cyl(g, .62, .72, .16, M(0xa9c8cf, .9), 0, .08, 0, 20); // tiled ring
        cyl(g, .52, .52, .06, M(0x5b4632, .98), 0, .17, 0, 20);
        cyl(g, .09, .15, 1.15, M(0x6b4a2f, .9), 0, .72, 0);
        for (const [x, y, z, r] of [[0, 1.75, 0, .72], [.48, 1.42, .2, .48], [-.48, 1.48, -.16, .5], [0, 1.35, .42, .42]])
          sph(g, r, green, x, y, z);
        for (const [x, y, z] of [[.5, 1.7, .42], [-.55, 1.85, .3], [.15, 2.25, .3], [-.3, 1.35, .55], [.62, 1.3, -.2]])
          sph(g, .09, M(0xe8862e, .6), x, y, z).castShadow = false; // oranges
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          sph(g, .07, M(i % 2 ? 0xd95f76 : 0xf2b134, .75), Math.sin(a) * .58, .24, Math.cos(a) * .58).castShadow = false;
        }
        break;
      }
      case "calligraphy": {
        box(g, 1.45, .95, .07, M(0x5b4632, .7), 0, 1.6, 0);
        plane(g, 1.32, .84, texMat(calligraphyTexture(), .85), 0, 1.6, .045);
        break;
      }
      case "radio": {
        box(g, .78, .5, .6, wood, 0, .25, 0); // little side table
        const body = box(g, .66, .38, .24, M(0xa9743f, .7), 0, .72, 0);
        body.rotation.y = -.12;
        const grille = cyl(g, .13, .13, .03, M(0x5b4632, .85), -.16, .72, .13); grille.rotation.x = Math.PI / 2;
        for (let i = 0; i < 3; i++) box(g, .2, .02, .015, cream, -.16, .64 + i * .08, .15).castShadow = false;
        box(g, .24, .09, .02, M(0xf7e8bd, .6), .17, .82, .13).castShadow = false; // dial window
        for (const x of [.1, .24]) { const knob = cyl(g, .045, .045, .05, dark, x, .62, .13); knob.rotation.x = Math.PI / 2; }
        const antenna = cyl(g, .012, .012, .85, metal, .42, 1.22, -.05); antenna.rotation.z = -.55;
        sph(g, .03, metal, .64, 1.58, -.05).castShadow = false;
        break;
      }
      case "vacuum": {
        const body = sph(g, .34, M(0xc23b4e, .55), 0, .34, 0); body.scale.set(1.25, .82, .95);
        sph(g, .16, M(0xe8edf0, .5), .18, .52, 0).scale.set(1.2, .6, 1);
        for (const z of [-.3, .3]) { const wheel = cyl(g, .16, .16, .08, dark, -.22, .16, z); wheel.rotation.x = Math.PI / 2; }
        const hose = new T.Mesh(new T.TorusGeometry(.42, .045, 8, 20, Math.PI * .95), dark);
        hose.position.set(.3, .72, 0); hose.rotation.z = -.4; hose.castShadow = true; g.add(hose);
        const wand = cyl(g, .028, .028, 1.05, metal, .78, .62, 0); wand.rotation.z = .62;
        box(g, .42, .09, .2, dark, 1.08, .07, 0);
        box(g, .3, .04, .16, M(0xf2b134, .7), .05, .62, 0).castShadow = false;
        break;
      }
      case "sofre": {
        box(g, 2.2, .035, 1.5, M(0x2e7d74, .95), 0, .025, 0);
        box(g, 2.02, .04, 1.32, M(0xf3ead9, .95), 0, .035, 0);
        for (const s of [-1, 1]) box(g, 2.02, .045, .09, M(0xb84a3a, .95), 0, .04, s * .58).castShadow = false;
        const plate = (x, z, food) => {
          cyl(g, .21, .16, .045, cream, x, .075, z);
          const f = sph(g, .14, M(food, .8), x, .11, z); f.scale.y = .45;
        };
        plate(-.62, -.32, 0xf2c230); plate(.62, .32, 0x7cb342); plate(.62, -.32, 0xe8862e); plate(-.62, .32, 0xc96f4a);
        const bread = sph(g, .3, M(0xe3b778, .85), 0, .08, 0); bread.scale.set(1.5, .28, .8); // sangak
        for (const [x, z] of [[-.25, .45], [.3, -.45]]) {
          cyl(g, .07, .055, .14, M(0xb84a3a, .5), x, .11, z); // tea glasses
          cyl(g, .1, .1, .02, cream, x, .05, z);
        }
        for (let i = 0; i < 6; i++) sph(g, .055, green, -.12 + i * .05, .09, .42).castShadow = false; // herbs
        break;
      }
      case "cat_bed": {
        cyl(g, .52, .58, .18, M(0x8d7bb8, .95), 0, .1, 0, 22);
        cyl(g, .42, .42, .1, M(0xe8d9f2, .95), 0, .18, 0, 22);
        const cat = M(0xe8862e, .9), catCream = M(0xf7e3c8, .9);
        const body = sph(g, .3, cat, -.05, .34, 0); body.scale.set(1.15, .72, .95);
        sph(g, .2, cat, .3, .5, .05);
        for (const dz of [-.11, .11]) {
          const ear = new T.Mesh(new T.ConeGeometry(.07, .14, 10), cat);
          ear.position.set(.3, .69, .05 + dz); ear.castShadow = true; g.add(ear);
        }
        for (const dz of [-.07, .07]) sph(g, .028, dark, .47, .53, .05 + dz).castShadow = false;
        sph(g, .035, M(0xd95f76, .7), .49, .47, .05).castShadow = false;
        const tail = new T.Mesh(new T.TorusGeometry(.3, .05, 8, 18, Math.PI * 1.1), cat);
        tail.position.set(-.28, .3, -.05); tail.rotation.x = Math.PI / 2; tail.rotation.z = .6; tail.castShadow = true; g.add(tail);
        sph(g, .11, catCream, .28, .3, -.2).scale.set(1.3, .55, .8); // paw
        cyl(g, .13, .1, .07, M(0x2e7d74, .7), .68, .04, .34); // food bowl
        sph(g, .09, M(0xa9743f, .9), .68, .08, .34).scale.y = .5;
        break;
      }

      case "canopy_bed": {
        // four-poster bed with sheer curtains + bedside lamps
        box(g, 1.9, .3, 2.2, wood, 0, .26, 0);
        box(g, 1.78, .26, 2.05, cream, 0, .54, .02);
        box(g, 1.78, .13, 1.3, M(0x5a5e66, .96), 0, .66, .38);   // charcoal duvet
        box(g, 1.78, .05, .5, M(0xd9cdb4, .97), 0, .7, .82);
        box(g, 1.9, 1.0, .16, M(0x3a3a3e, .9), 0, .8, -1.08);
        for (const x of [-.45, .45]) box(g, .62, .16, .42, M(0xffffff, .95), x, .74, -.78);
        for (const x of [-.92, .92]) for (const z of [-1.08, 1.08]) {
          box(g, .09, 2.25, .09, M(0x6e452a, .7), x, 1.12, z);
          sph(g, .07, M(0x8a5a3b, .7), x, 2.3, z);
        }
        for (const z of [-1.08, 1.08]) box(g, 1.93, .09, .09, M(0x6e452a, .7), 0, 2.22, z);
        for (const x of [-.92, .92]) box(g, .09, .09, 2.25, M(0x6e452a, .7), x, 2.22, 0);
        const sheer = new T.MeshStandardMaterial({ color: 0xf4f6f8, transparent: true, opacity: .5, roughness: .95, side: T.DoubleSide });
        for (const x of [-.92, .92]) for (let i = 0; i < 4; i++) {
          const drape = box(g, .03, 1.75, .3, sheer, x, 1.3, -.85 + i * .55);
          drape.castShadow = false; drape.rotation.y = (i % 2 ? 1 : -1) * .12;
        }
        for (const x of [-.7, .7]) {
          const drape = box(g, .34, 1.6, .03, sheer, x, 1.38, 1.08);
          drape.castShadow = false;
        }
        for (const s of [-1, 1]) {                                 // bedside tables + lamps
          cyl(g, .27, .27, .05, wood, s * 1.32, .58, -.85);
          cyl(g, .04, .05, .56, dark, s * 1.32, .28, -.85);
          cyl(g, .05, .07, .3, metal, s * 1.32, .78, -.85);
          const shade = cyl(g, .15, .2, .26,
            new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .65, roughness: .8 }), s * 1.32, 1.02, -.85);
          shade.castShadow = false;
        }
        break;
      }
      case "kitchen_island": {
        // black island, stone top, inset sink, stools, pendant lamps
        box(g, 2.4, .86, .85, M(0x232326, .62), 0, .44, 0);
        box(g, 2.56, .07, 1.0, M(0xe9e6de, .38), 0, .915, 0);
        for (const x of [-.8, 0, .8]) box(g, .68, .7, .025, M(0x2e2e33, .6), x, .44, .435);
        box(g, .72, .05, .46, M(0xb9c2cb, .35), -.55, .94, 0);    // inset sink
        box(g, .62, .04, .38, M(0x8f979e, .4), -.55, .945, 0);
        cyl(g, .028, .028, .34, metal, -.55, 1.12, -.22);
        const tap = cyl(g, .022, .022, .3, metal, -.55, 1.28, -.08); tap.rotation.x = Math.PI / 2;
        cyl(g, .2, .14, .1, M(0xc96f4a, .7), .62, 1.0, .05);      // fruit bowl
        for (const [x, z, c] of [[.54, .02, 0xe8862e], [.7, .1, 0xe23b3b], [.62, -.04, 0x7cb342]])
          sph(g, .075, M(c, .6), x, 1.09, z);
        for (const x of [-.75, 0, .75]) {                          // stools
          cyl(g, .24, .24, .06, wood, x, .66, .78);
          cyl(g, .035, .035, .64, dark, x, .33, .78);
          cyl(g, .18, .2, .04, dark, x, .03, .78);
        }
        for (const x of [-.75, .75]) {                             // pendant lamps
          cyl(g, .014, .014, .95, dark, x, 2.55, 0).castShadow = false;
          const shade = cyl(g, .1, .24, .28,
            new T.MeshStandardMaterial({ color: 0x2b2b2e, emissive: 0xffb84d, emissiveIntensity: .35, roughness: .6 }), x, 2.0, 0);
          shade.castShadow = false;
          sph(g, .055, new T.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd97a, emissiveIntensity: 1 }), x, 1.88, 0).castShadow = false;
        }
        break;
      }
      case "guitar": {
        const bodyM = M(0xc98a4a, .6);
        const lower = sph(g, .34, bodyM, 0, .42, 0); lower.scale.set(1, 1.15, .42);
        const upper = sph(g, .26, bodyM, 0, .78, 0); upper.scale.set(1, 1.1, .42);
        cyl(g, .11, .11, .03, M(0x3a2c1c, .8), 0, .72, .15).rotation.x = Math.PI / 2;
        const neck = box(g, .09, .85, .05, M(0x6e452a, .7), .16, 1.32, .02); neck.rotation.z = -.22;
        const head = box(g, .13, .24, .05, M(0x4a3423, .7), .26, 1.78, .02); head.rotation.z = -.22;
        for (let i = 0; i < 3; i++) {
          const str = box(g, .012, 1.15, .01, metal, -.03 + i * .03 + .08, 1.05, .16);
          str.rotation.z = -.1; str.castShadow = false;
        }
        for (const x of [-.3, .3]) { const leg = cyl(g, .025, .025, .5, dark, x, .22, -.12); leg.rotation.z = x * 1.2; }
        break;
      }
      case "football": {
        cyl(g, .55, .6, .04, green, 0, .02, 0, 22);               // grass patch
        const ball = sph(g, .27, M(0xffffff, .55), -.1, .3, .05);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, y = .18 + (i % 3) * .13;
          const patch = sph(g, .075, dark, -.1 + Math.sin(a) * .23, y, .05 + Math.cos(a) * .23);
          patch.scale.set(1, .7, 1); patch.castShadow = false;
        }
        for (const x of [.32, .62]) cyl(g, .09, .12, .28, M(0xe8734a, .8), x, .14, -.25); // cones
        break;
      }
      case "easel": {
        for (const x of [-.42, .42]) { const leg = box(g, .06, 1.7, .06, wood, x, .85, 0); leg.rotation.z = x * .22; }
        const back = box(g, .06, 1.6, .06, wood, 0, .8, -.34); back.rotation.x = .34;
        box(g, .95, .06, .08, wood, 0, .62, .06);
        box(g, .86, 1.05, .04, cream, 0, 1.18, .03);
        plane(g, .76, .94, texMat(paintingTexture(), .85), 0, 1.18, .06);
        const pal = cyl(g, .2, .2, .025, M(0xd9b98a, .85), .52, .72, .18); pal.rotation.z = .25;
        [0xe23b3b, 0xf2b134, 0x2e7d74, 0x2e5f8a].forEach((c, i) =>
          sph(g, .04, M(c, .6), .44 + (i % 2) * .15, .76, .12 + Math.floor(i / 2) * .13).castShadow = false);
        for (let i = 0; i < 3; i++) cyl(g, .045, .05, .13, M([0xe23b3b, 0xf2b134, 0x2e7d74][i], .6), -.5 + i * .16, .07, .3);
        break;
      }
      case "camera_item": {
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI * 2 / 3;
          const leg = cyl(g, .028, .028, 1.15, dark, Math.sin(a) * .3, .55, Math.cos(a) * .3);
          leg.rotation.set(Math.cos(a) * .42, 0, -Math.sin(a) * .42);
        }
        box(g, .62, .42, .4, dark, 0, 1.32, 0);
        const lens = cyl(g, .15, .17, .34, M(0x1c2126, .35), 0, 1.32, .34); lens.rotation.x = Math.PI / 2;
        const glass = cyl(g, .11, .11, .03, M(0x7fc4d8, .15), 0, 1.32, .52); glass.rotation.x = Math.PI / 2;
        box(g, .2, .12, .1, M(0x3a3f4a, .5), 0, 1.62, 0);         // flash / mic
        sph(g, .035, M(0xe23b3b, .4), .24, 1.48, .21).castShadow = false;
        box(g, .3, .2, .02, M(0x87b5c9, .3), -.42, 1.36, -.1).rotation.y = .5; // flip screen
        break;
      }
      case "dog_bed": {
        cyl(g, .56, .62, .18, M(0x2e7d74, .95), 0, .1, 0, 22);
        cyl(g, .45, .45, .1, M(0xd9efe9, .95), 0, .18, 0, 22);
        const dog = M(0xb98a5e, .9), dogCream = M(0xf3e3c8, .9);
        const body = sph(g, .32, dog, -.06, .36, 0); body.scale.set(1.25, .75, .95);
        sph(g, .21, dog, .34, .54, .04);
        sph(g, .12, dogCream, .5, .46, .04).scale.set(1.1, .7, .8); // muzzle
        sph(g, .04, dark, .6, .5, .04).castShadow = false;
        for (const dz of [-.14, .14]) {
          const ear = sph(g, .1, M(0x8a6238, .95), .28, .62, .04 + dz);
          ear.scale.set(.7, 1.25, .45); ear.rotation.x = dz * 2;
        }
        for (const dz of [-.08, .08]) sph(g, .03, dark, .5, .6, .04 + dz).castShadow = false;
        const tail = cyl(g, .04, .025, .42, dog, -.48, .48, -.1); tail.rotation.z = -.8;
        for (const dz of [-.18, .18]) sph(g, .1, dogCream, .3, .24, dz).scale.set(1.4, .5, .7);
        cyl(g, .14, .11, .08, M(0xc23b4e, .7), .72, .04, .36);
        sph(g, .1, M(0xa9743f, .9), .72, .09, .36).scale.y = .5;
        break;
      }
      case "rabbit": {
        box(g, .95, .7, .7, wood, -.25, .36, -.1);                 // hutch
        const roof = box(g, 1.05, .07, .82, M(0xb84a3a, .85), -.25, .76, -.1); roof.rotation.z = .1;
        box(g, .5, .45, .04, M(0x3a2c1c, .9), -.25, .34, .27);
        const bun = M(0xe8e2d8, .95), pink = M(0xf2b8c6, .9);
        const body = sph(g, .26, bun, .42, .3, .18); body.scale.set(1.15, .9, .95);
        sph(g, .18, bun, .66, .52, .2);
        for (const dz of [-.08, .08]) {
          const ear = sph(g, .07, bun, .62, .86, .2 + dz);
          ear.scale.set(.55, 2.1, .4); ear.rotation.z = dz * 1.4;
          const inner = sph(g, .04, pink, .65, .86, .2 + dz);
          inner.scale.set(.4, 1.8, .3); inner.castShadow = false;
        }
        for (const dz of [-.07, .07]) sph(g, .026, dark, .8, .56, .2 + dz).castShadow = false;
        sph(g, .032, pink, .83, .49, .2).castShadow = false;
        sph(g, .09, bun, .16, .36, .18);                           // fluffy tail
        const carrot = new T.Mesh(new T.ConeGeometry(.07, .3, 12), M(0xe8862e, .7));
        carrot.position.set(.78, .1, .48); carrot.rotation.z = 1.9; carrot.castShadow = true; g.add(carrot);
        sph(g, .07, green, .66, .16, .48);
        break;
      }
      case "seed_lettuce": case "seed_tomato": case "seed_carrot":
      case "seed_strawberry": case "seed_sunflower": case "seed_peas": {
        const conf = {
          seed_lettuce: [0x7cb342, 0x95d5b2], seed_tomato: [0xe23b3b, 0xe8734a],
          seed_carrot: [0xe8862e, 0xf2b134], seed_strawberry: [0xd95f76, 0xe23b3b],
          seed_sunflower: [0xf2b134, 0x8a5a3b], seed_peas: [0x4c9455, 0x7cb342],
        }[key];
        const packet = box(g, .52, .72, .1, M(conf[0], .85), -.18, .5, 0); packet.rotation.z = -.08;
        box(g, .4, .42, .03, cream, -.18, .46, .06);
        sph(g, .13, M(conf[1], .7), -.18, .46, .1);
        box(g, .52, .1, .11, M(0xffffff, .9), -.18, .88, 0);
        cyl(g, .3, .23, .36, M(0xb56545, .9), .42, .18, .05);     // pot with sprout
        cyl(g, .27, .27, .05, M(0x4a3423, .98), .42, .37, .05);
        cyl(g, .025, .035, .34, green, .42, .55, .05);
        for (const s of [-1, 1]) {
          const leaf = sph(g, .13, green, .42 + s * .13, .72, .05);
          leaf.scale.set(1.3, .45, .8); leaf.rotation.z = s * .5;
        }
        sph(g, .07, M(conf[1], .65), .42, .82, .05);
        break;
      }
      case "garden_tools": {
        box(g, .95, .42, .55, wood, 0, .21, 0);
        box(g, 1.0, .07, .6, M(0x8a5a3b, .85), 0, .45, 0);
        for (const [x, c] of [[-.28, 0xc23b4e], [0, 0x2e7d74], [.28, 0xf2b134]]) {
          const handle = cyl(g, .03, .03, .85, M(0xd9b98a, .8), x, .85, 0);
          handle.rotation.z = x * .7;
          box(g, .16, .22, .03, M(c, .55), x * 1.5, 1.32, 0);
        }
        cyl(g, .16, .13, .24, M(0x87b5c9, .6), .62, .12, .2);
        break;
      }
      case "watering_can": {
        cyl(g, .34, .38, .52, M(0x2e9db8, .55), 0, .3, 0, 20);
        cyl(g, .16, .16, .08, M(0x1d7d94, .55), 0, .59, 0);
        const spout = cyl(g, .045, .07, .72, M(0x2e9db8, .55), .48, .42, 0); spout.rotation.z = -1.0;
        const rose = cyl(g, .13, .09, .12, M(0xf2b134, .6), .78, .62, 0); rose.rotation.z = -1.0;
        const handle = new T.Mesh(new T.TorusGeometry(.3, .04, 10, 22, Math.PI), M(0x1d7d94, .55));
        handle.position.set(-.1, .56, 0); handle.rotation.z = .5; handle.castShadow = true; g.add(handle);
        for (let i = 0; i < 6; i++)
          sph(g, .035, M(0x9fd4e8, .25), .86 + (i % 3) * .09, .42 - Math.floor(i / 3) * .16, -.06 + (i % 2) * .12).castShadow = false;
        break;
      }
      case "wheelbarrow": {
        const tray = box(g, 1.25, .34, .72, M(0x3e7d4e, .6), 0, .58, 0); tray.rotation.z = -.06;
        box(g, 1.1, .12, .58, M(0x4a3423, .98), -.02, .78, 0);    // soil
        for (const [x, z] of [[-.3, .1], [.05, -.12], [.34, .08]]) sph(g, .14, green, x, .9, z);
        const wheel = cyl(g, .21, .21, .09, dark, .68, .21, 0); wheel.rotation.x = Math.PI / 2;
        cyl(g, .08, .08, .11, metal, .68, .21, 0).rotation.x = Math.PI / 2;
        for (const s of [-1, 1]) {
          const handle = cyl(g, .028, .028, .85, wood, -.72, .48, s * .26);
          handle.rotation.z = Math.PI / 2 - .18;
          box(g, .06, .42, .06, dark, -.42, .21, s * .26);
        }
        break;
      }
      case "water_tank": {
        cyl(g, .78, .82, 1.5, M(0x2e6b4f, .6), 0, .78, 0, 24);
        cyl(g, .8, .8, .14, cream, 0, 1.58, 0, 24);
        for (const y of [.4, .85, 1.3]) {
          const band = new T.Mesh(new T.TorusGeometry(.8, .035, 8, 28), metal);
          band.position.y = y; band.rotation.x = Math.PI / 2; g.add(band);
        }
        cyl(g, .05, .05, .3, metal, .55, .22, .55);
        sph(g, .07, M(0xc23b4e, .6), .55, .4, .55);
        cyl(g, .2, .16, .3, M(0x87b5c9, .6), .78, .15, .78);
        break;
      }
      case "garden_shed": {
        box(g, 1.9, 1.7, 1.4, M(0xa83a34, .85), 0, .85, 0);
        for (const s of [-1, 1]) {
          const roof = box(g, 2.15, .08, .95, M(0x3c4652, .7), 0, 1.98, s * .38);
          roof.rotation.x = s * -.55;
        }
        box(g, .72, 1.3, .05, M(0xf2d492, .85), -.35, .68, .72);
        box(g, .5, .42, .05, M(0xbfe3f2, .3), .5, 1.25, .72);
        for (const [x, c] of [[.78, 0xd9b98a], [1.12, 0xc9a06a]]) {
          const sack = sph(g, .26, M(c, .98), x, .24, .55); sack.scale.y = .95;
          sph(g, .17, M(0xe8862e, .8), x, .46, .55).scale.y = .5;
        }
        box(g, .55, .38, .45, wood, -.95, .2, .55);
        for (let i = 0; i < 4; i++) sph(g, .09, M([0xe23b3b, 0xf2b134, 0xe8862e, 0x7cb342][i], .65), -1.08 + (i % 2) * .24, .44, .46 + Math.floor(i / 2) * .2);
        break;
      }
      case "market_stall": {
        box(g, 2.2, .85, 1.0, wood, 0, .43, 0);
        box(g, 2.3, .07, 1.1, M(0xc23b4e, .85), 0, .9, 0);
        for (const x of [-1.05, 1.05]) for (const z of [-.48, .48])
          cyl(g, .04, .04, 2.2, M(0x5b4632, .8), x, 1.1, z);
        for (let i = 0; i < 7; i++) {                              // striped awning
          const stripe = box(g, .36, .05, 1.5, M(i % 2 ? 0x2b2b2e : 0xf7f3e8, .9), -1.08 + i * .36, 2.28, 0);
          stripe.rotation.x = .22;
        }
        const fruit = [0xe8734a, 0xf2b84b, 0xc22e35, 0x7ab648, 0xc86dd7, 0xf7e3a8];
        for (let c = 0; c < 4; c++) {
          box(g, .46, .16, .6, M(0xa9743f, .9), -.82 + c * .55, 1.0, .12);
          for (let i = 0; i < 4; i++)
            sph(g, .085, M(fruit[(c + i) % 6], .6), -.92 + c * .55 + (i % 2) * .2, 1.13, .0 + Math.floor(i / 2) * .24);
        }
        for (const x of [-.7, .7]) cyl(g, .14, .11, .34, M(0xd9b98a, .95), x, .17, .72);
        break;
      }
      default: { // sofa_corner, kitchen_set, tv stand etc. from the account catalog
        box(g, 1.6, .75, .8, cloth, 0, .42, 0);
        box(g, 1.6, .5, .16, cloth, 0, .95, -.34);
      }
    }
    detailModel(key, g);
    if (variant) {
      const tint = new T.Color(VARIANT_COLORS[variant.colorIndex][1]);
      g.traverse((o) => {
        if (!o.isMesh || !o.material?.color) return;
        const c = o.material.color;
        const lum = (c.r + c.g + c.b) / 3;
        if (lum < .08 || lum > .93) return; // keep near-black / near-white parts
        o.material = o.material.clone();
        o.material.color = c.clone().lerp(tint, .55);
        if (o.material.map) o.material.color.lerp(new T.Color(0xffffff), .35);
      });
      // form: proportions + a visible trim band in the variant colour
      const forms = [[.92, 1.12, .92], [1.1, .88, 1.05], [1, 1, 1], [1.04, 1.04, 1.1]]; // مدرن، مینیمال، کلاسیک، سنتی
      const f = forms[variant.form];
      g.scale.set(f[0], f[1], f[2]);
      const band = box(g, 1.02, .07, 1.02, M(VARIANT_COLORS[variant.colorIndex][1], .8), 0, .035, 0);
      band.castShadow = false;
      if (variant.form === 3) { // traditional: gold corner studs
        for (const [x, z] of [[-.48, -.48], [.48, -.48], [-.48, .48], [.48, .48]])
          sph(g, .055, M(0xd9a441, .45), x, .1, z).castShadow = false;
      }
    }
    g.traverse((o) => { if (o.isMesh) o.userData.itemKey = rawKey; });
    return g;
  }

  /* Extra readable detail layered on each shop model. Small parts do not
     cast shadows, so the scene stays smooth on mobile. Forms stay soft
     and rounded (Sims-like), patterns come from light canvas textures. */
  function detailModel(key, g) {
    const wood = WOOD(), dark = DARK(), cream = CREAM(), green = GREEN(), metal = METAL();
    const B = (w, h, d, m, x, y, z) => { const o = box(g, w, h, d, m, x, y, z); o.castShadow = false; return o; };
    const C = (rt, rb, h, m, x, y, z, seg) => { const o = cyl(g, rt, rb, h, m, x, y, z, seg); o.castShadow = false; return o; };
    const S = (r, m, x, y, z) => { const o = sph(g, r, m, x, y, z); o.castShadow = false; return o; };
    const cushion = (w, h, d, m, x, y, z) => {
      const o = S(.5, m, x, y, z); o.scale.set(w, h, d); return o;
    };
    const glow = (c, e, i = .7) => new T.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: i, roughness: .5 });
    switch (key) {
      case "sofa3": case "armchair": case "sofa_l": {
        const w = key === "armchair" ? 1.05 : 2.5;
        const seats = key === "sofa3" ? [-.78, 0, .78] : [0];
        for (const x of seats) {
          cushion(.72, .3, .78, M(0xcac3b6, .98), x, .66, .06);            // soft seat cushion
          const back = cushion(.7, .62, .26, M(0xc2bbae, .98), x, .98, -.3); back.rotation.x = -.14;
        }
        for (const s of [-1, 1]) {                                          // rolled arms
          const arm = C(.15, .15, .9, M(0xb8b2a7, .98), s * (w / 2 - .08), 1.02, 0);
          arm.rotation.x = Math.PI / 2;
        }
        const throwCols = [0xe6dbc8, 0x8fae94, 0xd9cdb4];
        seats.forEach((x, i) => {
          const p = cushion(.42, .42, .16, M(throwCols[i % 3], .98), x + .12, .88, -.14);
          p.rotation.set(-.18, .2, .12);                                    // throw pillow
          S(.035, M(0xf3ead9, .9), x + .12, .9, -.05);                      // button
        });
        const blanket = B(.5, .05, .95, M(0xd9cdb4, .98), -w / 2 + .1, 1.06, .12);
        blanket.rotation.z = .1;                                            // folded throw
        B(.5, .34, .04, M(0xcbbfa5, .98), -w / 2 + .1, .88, .58);
        break;
      }
      case "coffee_table": {
        B(.34, .05, .25, M(0x2e5f8a, .85), .28, .52, -.08);                 // book stack
        B(.3, .045, .22, M(0xc96f4a, .85), .28, .57, -.08);
        B(.26, .04, .19, M(0xe8d9b0, .85), .28, .61, -.08);
        C(.16, .16, .02, metal, -.05, .5, .16);                             // tray
        C(.05, .04, .09, M(0xb84a3a, .5), -.1, .56, .14);                   // tea glass
        C(.05, .04, .09, M(0xb84a3a, .5), .02, .56, .2);
        break;
      }
      case "desk": {
        plane(g, .56, .34, new T.MeshStandardMaterial({ map: screenTexture("code"), emissive: 0xffffff, emissiveMap: screenTexture("code"), emissiveIntensity: .55, roughness: .4 }), 0, 1.1, -.155);
        B(.5, .03, .18, cream, -.42, .8, .12);                              // notebook
        C(.045, .04, .11, M(0xf2b134, .7), .52, .85, .14);                  // pencil cup
        for (const dx of [-.02, .02]) { const p = C(.008, .008, .16, M(0xc23b4e, .7), .52 + dx, .95, .14); p.rotation.z = dx * 6; }
        C(.05, .04, .1, M(0x2e7d74, .6), .38, .85, -.14);                   // mug
        // desk chair with rounded back
        cushion(.52, .14, .5, M(0x33566b, .95), 0, .5, .72);
        const chairBack = cushion(.52, .62, .14, M(0x33566b, .95), 0, .92, .95); chairBack.rotation.x = .1;
        C(.04, .04, .44, dark, 0, .26, .72);
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5;
          S(.045, dark, Math.sin(a) * .26, .05, .72 + Math.cos(a) * .26);
        }
        break;
      }
      case "dining_table": {
        C(.92, .92, .025, M(0xf3ead9, .98), 0, .81, 0, 26);                 // tablecloth
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + .4, x = Math.sin(a) * .58, z = Math.cos(a) * .58;
          C(.15, .12, .025, cream, x, .84, z);                              // plate
          C(.1, .1, .02, M([0xe8862e, 0x7cb342, 0xf2c230, 0xc96f4a][i], .8), x, .86, z);
          C(.035, .03, .11, M(0xbfe3f2, .25), x + Math.cos(a) * .2, .88, z - Math.sin(a) * .2); // glass
        }
        C(.07, .05, .18, M(0x2e7d74, .6), .3, .92, -.3);                     // vase
        S(.09, M(0xd95f76, .75), .3, 1.08, -.3); S(.07, M(0xf2b134, .75), .38, 1.02, -.24);
        break;
      }
      case "rug_persian":
        flatTop(g, 2.94, 2.04, texMat(persianRugTexture(), .98), 0, .052, 0);
        for (const s of [-1, 1]) B(.16, .014, 1.95, cream, s * 1.56, .012, 0); // fringe
        break;
      case "rug_round": {
        C(.82, .82, .042, M(0xe8dcc4, .98), 0, .028, 0, 30);
        C(.55, .55, .046, M(0xc96f4a, .98), 0, .03, 0, 30);
        C(.3, .3, .05, M(0x2e7d74, .98), 0, .032, 0, 26);
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          C(.055, .055, .05, M(0xf3ead9, .98), Math.sin(a) * .9, .03, Math.cos(a) * .9, 10);
        }
        break;
      }
      case "bookshelf": {
        B(1.34, 1.86, .03, M(0x6e452a, .9), 0, 1.02, -.17);                 // back panel
        for (const x of [-.36, .36]) {                                      // cupboard doors below
          B(.64, .3, .03, M(0x9a6a44, .8), x, .18, .19);
          S(.032, metal, x > 0 ? .08 : -.08, .18, .22);
        }
        const lean = B(.12, .36, .24, M(0x2e5f8a, .85), .62, 1.02, .05); lean.rotation.z = -.22;
        for (let i = 0; i < 3; i++) B(.3, .05, .22, M([0xb84a5e, 0x2e7d74, 0xf2b134][i], .85), -.48, 1.62 + i * .055, .05);
        C(.09, .07, .14, M(0xb56545, .85), .45, 2.08, 0);                   // plant on top
        S(.15, green, .45, 2.3, 0); S(.11, green, .58, 2.2, .06);
        C(.07, .1, .24, M(0x7fb6c4, .5), -.45, 2.13, 0);                     // vase on top
        S(.14, M(0x87b5c9, .6), .05, 2.28, 0);                               // globe
        S(.09, M(0x7cb342, .8), .0, 2.32, .1).scale.set(1, .7, .5);
        C(.03, .05, .14, wood, .05, 2.1, 0);
        break;
      }
      case "floor_lamp": case "bedside": {
        const topY = key === "bedside" ? 1.12 : 1.6;
        S(.09, glow(0xfff2c4, 0xffd97a, 1), 0, topY - .14, 0);              // warm bulb
        C(.55, .55, .012, new T.MeshBasicMaterial({ color: 0xffd97a, transparent: true, opacity: .18 }), 0, .015, 0, 24);
        if (key === "bedside") {
          B(.26, .04, .19, M(0x2e7d74, .85), .12, .53, .1);                 // book
          B(.16, .11, .04, dark, -.14, .56, .12);                           // alarm clock
          plane(g, .12, .07, glow(0xbfe3f2, 0x7fb6c4, .6), -.14, .56, .145);
          S(.032, metal, 0, .3, .25);                                       // drawer knob
        }
        break;
      }
      case "painting":
        plane(g, .98, .68, texMat(paintingTexture(), .85), 0, 1.55, .062);
        for (const [w, h, x, y] of [[1.06, .045, 0, 1.915], [1.06, .045, 0, 1.185], [.045, .73, -.53, 1.55], [.045, .73, .53, 1.55]])
          B(w, h, .03, M(0x2b2b2e, .5), x, y, .05);                         // matte-black inner frame
        break;
      case "plant": case "plant_big": case "vase": {
        const s = key === "plant_big" ? 1.5 : 1;
        C(.27 * s, .27 * s, .07 * s, M(0xa45238, .9), 0, .42 * s, 0);        // pot rim
        C(.21 * s, .21 * s, .03, M(0x4a3423, .98), 0, .45 * s, 0);          // soil
        C(.3 * s, .24 * s, .05, M(0xc97a56, .9), 0, .025, 0);               // saucer
        if (key !== "vase") {
          for (let i = 0; i < 7; i++) {                                     // soft leaves
            const a = i * Math.PI * 2 / 7;
            const leaf = S(.16 * s, M(i % 2 ? 0x4c9455 : 0x35704a, .95),
              Math.sin(a) * .3 * s, (1.02 + (i % 3) * .14) * s, Math.cos(a) * .3 * s);
            leaf.scale.set(1, .55, 1.6); leaf.rotation.y = a; leaf.rotation.x = -.5;
          }
          for (const [x, y, z] of [[.2, 1.32, .18], [-.24, 1.24, .1], [0, 1.44, -.14]])
            S(.06 * s, M(0xd95f76, .75), x * s, y * s, z * s);              // blossoms
        } else {
          for (const dx of [-.12, 0, .12]) {
            const stem = C(.012, .012, .34, green, dx * .6, .55, 0); stem.rotation.z = -dx * 1.6;
            S(.055, green, dx, .52, .06).scale.set(1.4, .5, .8);
          }
        }
        break;
      }
      case "clock": {
        const face = C(.33, .33, .02, texMat(clockTexture(), .8), 0, 2.1, .035, 30);
        face.rotation.x = Math.PI / 2;
        S(.035, dark, 0, 2.1, .06);
        const sec = B(.014, .26, .012, M(0xc23b4e, .6), .06, 2.02, .058); sec.rotation.z = .7;
        break;
      }
      case "curtain": {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 5; i++)                                       // pleats
            B(.09, 2.2, .05 + (i % 2) * .07, M(i % 2 ? 0xd9d0bc : 0xe9e2d2, .98),
              s * .62 + (i - 2) * .115, 1.5, .03);
          S(.07, M(0xd9a441, .45), s * 1.02, 2.65, 0);                      // rod finial
          const tie = B(.5, .07, .16, M(0x2b2b2e, .8), s * .62, 1.05, .05); tie.rotation.z = s * .18;
        }
        const sheer = B(.66, 2.15, .02,
          new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .38, roughness: .9 }), 0, 1.52, -.04);
        sheer.castShadow = false;
        break;
      }
      case "samovar": {
        C(.34, .34, .025, metal, 0, .74, .05, 24);                          // tray
        const spigot = C(.025, .025, .16, metal, 0, .92, .24); spigot.rotation.x = Math.PI / 2;
        S(.04, dark, 0, .98, .3);
        for (const s of [-1, 1]) {                                          // handles
          const handle = new T.Mesh(new T.TorusGeometry(.09, .02, 8, 16, Math.PI), dark);
          handle.position.set(s * .21, 1.08, 0); handle.rotation.z = s * Math.PI / 2; g.add(handle);
        }
        C(.09, .11, .13, M(0x2e5f8a, .5), 0, 1.56, 0);                      // teapot on top
        S(.035, dark, 0, 1.66, 0);
        for (const x of [-.3, .3]) {
          C(.085, .085, .018, cream, x, .74, .2);                           // saucer
          C(.045, .035, .1, M(0xb84a3a, .45), x, .8, .2);                   // tea
        }
        C(.11, .09, .07, cream, 0, .78, .24);                               // sugar bowl
        S(.07, M(0xffffff, .9), 0, .83, .24).scale.y = .55;
        break;
      }
      case "aquarium": {
        C(.55, .55, .04, M(0xd9c9a8, .98), 0, .74, 0, 4).scale.set(1, 1, .36); // gravel
        for (const [x, hgt] of [[-.45, .42], [-.32, .3], [.42, .46], [.3, .28]]) {
          const weed = C(.015, .05, hgt, green, x, .74 + hgt / 2, -.08); weed.rotation.z = x * .3;
          S(.07, green, x, .78 + hgt, -.08).scale.set(.7, 1.3, .7);
        }
        B(.22, .2, .16, M(0xc96f4a, .9), .05, .84, -.08);                   // little castle
        B(.07, .16, .07, M(0xb84a3a, .9), -.02, 1.0, -.08);
        B(.07, .16, .07, M(0xb84a3a, .9), .12, 1.0, -.08);
        for (const [x, y, c] of [[-.3, 1, 0xf59e0b], [.15, 1.12, 0xe23b3b], [.38, .92, 0x3b82c4]]) {
          const tail = new T.Mesh(new T.ConeGeometry(.055, .11, 10), M(c, .6));
          tail.position.set(x - .1, y, 0); tail.rotation.z = Math.PI / 2; g.add(tail);
          S(.022, dark, x + .05, y + .02, .055);
        }
        for (let i = 0; i < 5; i++)                                         // bubbles
          S(.02 + (i % 3) * .008, new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .55, roughness: .2 }),
            -.42 + (i % 2) * .05, .86 + i * .09, .08);
        B(1.24, .07, .46, dark, 0, 1.38, 0);                                // light hood
        B(1.05, .025, .3, glow(0xeaf7ff, 0xbfe3f2, .8), 0, 1.34, 0);
        B(.62, .3, .03, M(0x6e452a, .85), 0, .36, .26);                     // stand cupboard
        S(.03, metal, 0, .36, .29);
        break;
      }
      case "fridge": {
        // open lower door revealing shelves of food (Sims-style)
        B(.8, 1.08, .05, M(0xdfe9ec, .6), -.02, .72, .345);
        const foods = [[0xe23b3b, 0xf5c542, 0x7cb342], [0xf7f3e8, 0xe8862e, 0x3b82c4], [0x95d5b2, 0xd95f76, 0xf2b134]];
        foods.forEach((row, r) => {
          const y = .42 + r * .32;
          B(.76, .025, .04, metal, -.02, y - .09, .37);
          row.forEach((c, i) => {
            const x = -.28 + i * .26;
            if ((r + i) % 2) { C(.055, .055, .17, M(c, .5), x, y, .375); C(.04, .04, .035, dark, x, y + .1, .375); }
            else B(.15, .2, .06, M(c, .7), x, y + .01, .37);
          });
        });
        const door = new T.Group(); door.position.set(.46, 0, .38); door.rotation.y = .62; g.add(door);
        const panel = box(door, .88, 1.16, .06, M(0xe8edf0, .4), -.44, .72, .03); panel.castShadow = false;
        box(door, .74, .9, .03, M(0xf4f8f9, .6), -.44, .72, -.02).castShadow = false;
        for (const y of [.48, .78, 1.05]) box(door, .7, .09, .07, M(0xd7e6ea, .6), -.44, y, -.05).castShadow = false;
        for (const [x, y, c] of [[-.62, .82, 0xe8862e], [-.3, .52, 0x7cb342], [-.55, 1.08, 0xd95f76]]) {
          const jar = cyl(door, .045, .045, .13, M(c, .5), x, y, -.06); jar.castShadow = false;
        }
        B(.2, .3, .03, M(0x33424f, .35), -.24, 1.62, .375);                 // water dispenser
        B(.12, .05, .04, metal, -.24, 1.5, .39);
        B(.24, .3, .015, cream, .18, 1.66, .375);                           // shopping list
        for (let i = 0; i < 4; i++) B(.17, .018, .01, M(0x7d9b99, .8), .18, 1.76 - i * .065, .385);
        C(.13, .1, .16, M(0xb56545, .9), -.24, 2.03, 0);                    // plant on top
        S(.17, green, -.24, 2.24, 0);
        break;
      }
      case "stove": {
        for (const [x, z] of [[-.2, -.16], [.2, .16]])                      // blue flames
          for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            const flame = new T.Mesh(new T.ConeGeometry(.028, .09, 8), glow(0x7fc4ff, 0x2e7dd6, 1));
            flame.position.set(x + Math.sin(a) * .07, .99, z + Math.cos(a) * .07); g.add(flame);
          }
        C(.17, .17, .035, metal, -.2, 1.15, -.16);                          // pot lid
        S(.04, dark, -.2, 1.2, -.16);
        for (const s of [-1, 1]) { const hd = C(.018, .018, .12, dark, -.2 + s * .19, 1.06, -.16); hd.rotation.z = Math.PI / 2; }
        for (const [x, y] of [[-.26, 1.32], [-.14, 1.42]])                  // steam
          S(.055, new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .5, roughness: 1 }), x, y, -.16);
        const kettle = S(.13, metal, .2, 1.06, .16); kettle.scale.y = .9;   // kettle
        const spout = C(.02, .035, .16, metal, .33, 1.1, .16); spout.rotation.z = -.8;
        const kHandle = new T.Mesh(new T.TorusGeometry(.09, .018, 8, 16, Math.PI), dark);
        kHandle.position.set(.2, 1.16, .16); g.add(kHandle);
        const rail = C(.02, .02, .7, metal, 0, .68, .4); rail.rotation.z = Math.PI / 2; // oven handle
        B(.2, .34, .025, M(0xe8d9b0, .98), -.22, .5, .41);                  // towel
        B(.2, .06, .028, M(0xc23b4e, .98), -.22, .38, .41);
        for (let i = 0; i < 4; i++) S(.014, M(0xc23b4e, .6), -.3 + i * .2, .86, .37);
        break;
      }
      case "sink_cabinet": case "kitchen_cabinet": {
        for (const x of [-.43, .43]) {                                      // door frames
          B(.72, .62, .025, M(0x34343a, .6), x, .46, .315);
          B(.58, .48, .02, M(0x3d3d44, .58), x, .46, .325);
        }
        B(1.6, .12, .03, M(0x17171a, .7), 0, .08, .315);                    // plinth
        if (key === "sink_cabinet") {
          for (let i = 0; i < 3; i++) {                                     // dish rack plates
            const plate = C(.11, .11, .018, cream, .52 + i * .09, 1.04, -.05);
            plate.rotation.z = Math.PI / 2 - .25;
          }
          B(.13, .05, .09, M(0xf2c230, .98), -.52, .97, .14);                // sponge
          C(.04, .045, .16, M(0x2e7d74, .6), -.66, 1.02, -.12);              // soap
          B(.18, .3, .025, M(0xf3ead9, .98), .55, .62, .34);                // towel
          B(.18, .05, .028, M(0x2e7d74, .98), .55, .52, .34);
          S(.09, M(0xe23b3b, .6), -.3, .99, .1);                             // tomato by the sink
        } else {
          for (const [x, c] of [[-.5, 0xe8862e], [0, 0x7cb342], [.5, 0xc96f4a]]) {
            C(.075, .075, .05, M(0x8a5a3b, .8), x, 1.18, 0);                 // jar lids
            S(.05, M(c, .7), x, 1.02, .09);
          }
          const board = B(.34, .46, .03, M(0xd9b98a, .85), -.68, 1.16, -.18);
          board.rotation.x = -.18;                                          // chopping board
          C(.17, .12, .09, M(0x2e5f8a, .6), .68, .99, .1);                  // fruit bowl
          S(.07, M(0xe8862e, .65), .62, 1.06, .08); S(.07, M(0xe23b3b, .65), .74, 1.06, .14);
        }
        break;
      }
      case "washing_machine": {
        const rim = new T.Mesh(new T.TorusGeometry(.28, .035, 10, 28), metal);
        rim.position.set(0, .48, .39); g.add(rim);
        const glass = C(.24, .24, .02, new T.MeshPhysicalMaterial({ color: 0x9fd4e8, transparent: true, opacity: .45, roughness: .15 }), 0, .48, .385);
        glass.rotation.x = Math.PI / 2;
        for (const [x, y, c] of [[-.1, .4, 0xd95f76], [.08, .44, 0x2e7d74], [0, .58, 0xf2b134], [.12, .34, 0x5b7d99]])
          S(.1, M(c, .98), x, y, .36).scale.z = .45;                        // clothes inside
        B(.3, .09, .025, M(0xd7dde3, .6), -.2, .86, .36);                   // detergent drawer
        const dial = C(.055, .055, .05, dark, .22, .86, .36); dial.rotation.x = Math.PI / 2;
        plane(g, .16, .06, glow(0x22303c, 0x39d353, .7), .02, .86, .365);  // display
        for (let i = 0; i < 3; i++) S(.016, dark, .12 + i * .07, .78, .36);
        C(.24, .19, .34, M(0x9db8a4, .9), .62, .18, .18);                   // laundry basket
        S(.16, M(0xf3ead9, .98), .62, .38, .18).scale.y = .6;
        S(.12, M(0x87b5c9, .98), .55, .42, .12).scale.y = .6;
        break;
      }
      case "microwave": {
        B(.46, .3, .02, dark, -.06, .72, .215);
        plane(g, .38, .23, glow(0x3a2c1c, 0xff9c3b, .55), -.06, .72, .228); // warm window
        C(.11, .11, .02, cream, -.06, .66, .23).rotation.x = Math.PI / 2;   // plate inside
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++)
          S(.014, cream, .2 + c * .055, .8 - r * .07, .225);                // keypad
        plane(g, .13, .045, glow(0x22303c, 0x39d353, .7), .23, .86, .225);
        const handle = C(.018, .018, .3, metal, .16, .72, .25);
        B(.6, .34, .03, M(0x6e452a, .85), 0, .26, .285);                    // stand cupboard
        S(.03, metal, 0, .26, .31);
        C(.12, .09, .07, M(0xc23b4e, .7), .24, .55, .12);                   // popcorn bowl
        for (let i = 0; i < 5; i++) S(.04, M(0xfff6dd, .95), .18 + (i % 3) * .07, .6, .08 + Math.floor(i / 3) * .08);
        break;
      }
      case "double_bed": case "bed_single": {
        const w = key === "double_bed" ? 1.9 : 1.15;
        flatTop(g, w - .14, 1.32, texMat(blanketTexture(), .98), 0, .765, .36);
        B(w - .14, .07, .34, M(0xc96f4a, .98), 0, .74, .92);                // folded throw
        for (const x of [-w / 2 + .18, w / 2 - .18])                        // headboard panels
          cushion(.3, .72, .12, M(0x9a6a44, .9), x, .82, -1.0);
        const px = key === "double_bed" ? [-.45, .45] : [0];
        for (const x of px) {
          const pillow = cushion(.64, .24, .44, M(0xffffff, .98), x, .76, -.78);
          pillow.rotation.x = -.16;
          cushion(.4, .3, .14, M(0xd95f76, .98), x, .8, -.52).rotation.x = -.2;
        }
        for (const s of [-1, 1]) {                                          // slippers
          const slip = S(.11, M(0x2e7d74, .95), s * .16 + w / 2 + .18, .05, .55);
          slip.scale.set(.75, .4, 1.5);
        }
        B(.3, .045, .22, M(0xb84a5e, .85), .2, .79, .15);                   // book on the bed
        break;
      }
      case "wardrobe": {
        // folded clothes stack + handbag beside the hanging rail
        for (let i = 0; i < 3; i++) B(.34, .07, .3, M([0xe8d9b0, 0x87b5c9, 0xd95f76][i], .98), -.5, .6 + i * .075, -.12);
        B(.26, .3, .12, M(0xb84a5e, .8), .55, .72, -.1);
        const strap = new T.Mesh(new T.TorusGeometry(.11, .018, 8, 18, Math.PI), M(0x6e452a, .8));
        strap.position.set(.55, .87, -.1); g.add(strap);
        break;
      }
      case "mirror": {
        for (const [w, h, x, y] of [[.66, .05, 0, 1.82], [.66, .05, 0, .08], [.05, 1.78, -.335, .95], [.05, 1.78, .335, .95]])
          B(w, h, .035, M(0xd9a441, .45), x, y, .05);
        const streak = B(.1, 1.3, .012, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4 }), -.12, 1.05, .065);
        streak.rotation.z = .32;
        for (const s of [-1, 1]) B(.3, .05, .3, wood, s * .3, .025, .08);   // feet
        break;
      }
      case "bathtub": {
        B(1.86, .07, .9, M(0xffffff, .55), 0, .63, 0);                      // rim
        for (const [x, z] of [[-.72, -.3], [.72, -.3], [-.72, .3], [.72, .3]])
          S(.07, M(0xb08a3e, .45), x, .05, z);                              // claw feet
        const tap = C(.025, .025, .3, metal, -.68, 1.02, 0); tap.rotation.z = Math.PI / 2 - .5;
        for (const s of [-1, 1]) S(.04, M(s < 0 ? 0x3b82c4 : 0xc23b4e, .5), -.82, .92, s * .14);
        for (let i = 0; i < 9; i++)                                         // bubbles
          S(.06 + (i % 3) * .025, M(0xffffff, .95), -.55 + (i % 5) * .26, .64, -.18 + Math.floor(i / 5) * .34);
        S(.09, M(0xf7c948, .7), .42, .68, .12);                             // rubber duck
        S(.06, M(0xf7c948, .7), .5, .76, .12);
        const beak = new T.Mesh(new T.ConeGeometry(.035, .07, 10), M(0xe8862e, .7));
        beak.position.set(.57, .75, .12); beak.rotation.z = -Math.PI / 2; g.add(beak);
        B(.34, .5, .04, M(0x87b5c9, .98), .72, .42, .45);                   // towel over the edge
        for (const [x, c] of [[-.5, 0xd95f76], [-.32, 0x2e7d74]])
          C(.04, .045, .16, M(c, .55), x, .74, -.36);                       // bottles
        break;
      }
      case "shower": {
        plane(g, .92, 1.95, texMat(tileWallTexture("bath"), .7), 0, 1.02, -.45);
        const head = C(.13, .17, .05, metal, -.35, 1.94, -.18);
        for (let i = 0; i < 7; i++) {                                       // water droplets
          const drop = C(.008, .014, .5, new T.MeshStandardMaterial({ color: 0x9fd4e8, transparent: true, opacity: .55, roughness: .2 }),
            -.46 + (i % 3) * .11, 1.62, -.26 + Math.floor(i / 3) * .11);
        }
        const dial = C(.06, .06, .05, metal, -.35, 1.1, -.4); dial.rotation.x = Math.PI / 2;
        S(.025, M(0xc23b4e, .6), -.35, 1.2, -.4);
        B(.34, .04, .14, metal, .28, 1.32, -.38);                           // shelf
        for (const [x, c] of [[.18, 0xd95f76], [.3, 0xf2b134], [.42, 0x2e7d74]])
          C(.04, .045, .17, M(c, .55), x, 1.43, -.38);
        C(.09, .09, .015, metal, 0, .09, 0);                                // drain
        B(.3, .52, .035, M(0xf2b134, .98), .56, 1.25, .2);                  // towel outside
        break;
      }
      case "toilet": {
        const seat = new T.Mesh(new T.TorusGeometry(.21, .045, 10, 24), M(0xffffff, .6));
        seat.position.set(0, .52, .08); seat.rotation.x = Math.PI / 2; seat.scale.y = 1.15; g.add(seat);
        const lid = C(.24, .24, .035, cream, 0, .78, -.16); lid.rotation.x = -.5;
        C(.05, .05, .03, metal, 0, 1.02, -.24);                             // flush button
        const roll = C(.07, .07, .11, M(0xffffff, .95), .38, .78, -.18); roll.rotation.z = Math.PI / 2;
        B(.16, .2, .02, M(0xffffff, .95), .38, .62, -.12);
        C(.13, .11, .3, M(0x9db8a4, .85), -.42, .16, .1);                   // bin
        break;
      }
      case "washbasin": {
        for (const x of [-.22, .22]) B(.36, .52, .025, M(0x6f8f6a, .8), x, .4, .26);
        for (const x of [-.06, .06]) S(.028, metal, x, .62, .28);
        const faucet = C(.025, .025, .26, metal, 0, 1.02, -.14);
        const spout = C(.02, .02, .24, metal, 0, 1.14, -.03); spout.rotation.x = Math.PI / 2;
        B(.68, .88, .04, wood, 0, 1.65, -.27);                              // mirror frame
        B(.56, .06, .05, glow(0xffe6ae, 0xffc46b, .8), 0, 2.14, -.24);      // light bar
        C(.05, .045, .12, M(0x2e7d74, .6), .3, .96, -.1);                   // toothbrush cup
        for (const [dx, c] of [[-.02, 0xc23b4e], [.025, 0x2e5f8a]]) {
          const brush = C(.01, .01, .18, M(c, .6), .3 + dx, 1.08, -.1); brush.rotation.z = dx * 5;
        }
        B(.16, .03, .1, cream, -.3, .92, .08);                              // soap dish
        B(.11, .035, .07, M(0xf2b8c6, .7), -.3, .95, .08);
        const ring = new T.Mesh(new T.TorusGeometry(.09, .016, 8, 20), metal);
        ring.position.set(.52, 1.25, -.2); g.add(ring);
        B(.16, .4, .03, M(0x87b5c9, .98), .52, 1.0, -.18);                  // hand towel
        break;
      }
      case "television": {
        plane(g, 1.42, .78, new T.MeshStandardMaterial({ map: screenTexture("tv"), emissive: 0xffffff, emissiveMap: screenTexture("tv"), emissiveIntensity: .6, roughness: .35 }), 0, 1.05, .005);
        B(.9, .07, .09, dark, 0, .52, .1);                                  // soundbar
        S(.016, glow(0xff6a6a, 0xc23b4e, 1), .68, .66, -.01);
        B(.16, .025, .05, dark, .5, .48, .16);                              // remote
        B(.26, .16, .2, M(0x2e7d74, .85), -.58, .54, 0);                    // decor box
        C(.07, .055, .13, M(0xb56545, .9), .62, .53, -.02);
        S(.11, green, .62, .68, -.02);
        break;
      }
      case "computer": {
        plane(g, .66, .4, new T.MeshStandardMaterial({ map: screenTexture("code"), emissive: 0xffffff, emissiveMap: screenTexture("code"), emissiveIntensity: .55, roughness: .4 }), 0, .82, -.075);
        for (let r = 0; r < 3; r++) B(.52, .012, .035, M(0x4a5560, .7), 0, .535, .03 + r * .055);
        const mouse = S(.045, dark, .42, .52, .08); mouse.scale.set(.8, .55, 1.25);
        B(.09, .09, .012, M(0xf2e38a, .9), -.28, .95, -.07);                // sticky note
        const band = new T.Mesh(new T.TorusGeometry(.13, .022, 8, 20, Math.PI), dark);
        band.position.set(-.58, .62, .05); g.add(band);                     // headphones
        for (const s of [-1, 1]) C(.055, .055, .05, M(0xc23b4e, .7), -.58 + s * .13, .62, .05).rotation.z = Math.PI / 2;
        B(.03, .16, .34, glow(0x7fe3ea, 0x2e9db8, .8), .66, .68, 0);        // PC light strip
        break;
      }
      case "console": {
        plane(g, .9, .52, new T.MeshStandardMaterial({ map: screenTexture("tv"), emissive: 0xffffff, emissiveMap: screenTexture("tv"), emissiveIntensity: .55, roughness: .35 }), -.2, .95, -.16);
        B(.98, .6, .05, dark, -.2, .95, -.19);
        B(.09, .24, .06, dark, -.2, .56, -.19);                             // monitor neck
        B(.4, .035, .24, dark, -.2, .46, -.16);
        B(.44, .025, .06, glow(0x7fe3ea, 0x2e9db8, .9), -.3, .61, .1);      // LED strip
        for (const [x, z, c] of [[.35, .05, 0xe23b3b], [.35, -.22, 0x2e5f8a]]) {
          cushion(.3, .1, .2, M(c, .65), x, .52, z);                        // controllers
          S(.028, dark, x - .07, .57, z); S(.02, cream, x + .08, .57, z - .04); S(.02, cream, x + .08, .57, z + .04);
        }
        for (let i = 0; i < 3; i++) B(.16, .22, .025, M([0xf2b134, 0x2e7d74, 0xd95f76][i], .8), -.62 + i * .05, .58, .12);
        break;
      }
      case "ac": {
        for (let i = 0; i < 4; i++) B(.98, .025, .02, M(0xc9d4d8, .7), 0, 2.4 - i * .055, .125);
        plane(g, .2, .09, glow(0x22303c, 0x7fe3ea, .8), .34, 2.52, .125);
        for (const x of [-.3, 0, .3]) {                                     // cool air ribbons
          const air = B(.09, .5, .012, new T.MeshBasicMaterial({ color: 0xbfe9f7, transparent: true, opacity: .35 }), x, 2.0, .16);
          air.rotation.x = .18;
        }
        break;
      }
      case "heater": {
        for (const dx of [-.12, .1]) {                                      // logs
          const log = C(.05, .05, .34, M(0x5b4632, .95), dx, .34, .22);
          log.rotation.z = Math.PI / 2; log.rotation.y = dx;
        }
        const flame = new T.Mesh(new T.ConeGeometry(.09, .26, 12), glow(0xffb84d, 0xff7a1a, 1));
        flame.position.set(0, .5, .24); g.add(flame);
        const kettle = S(.12, metal, 0, .98, 0); kettle.scale.y = .9;
        const spout = C(.018, .032, .15, metal, .13, 1.02, 0); spout.rotation.z = -.8;
        C(.2, .16, .26, M(0xa9743f, .9), .55, .14, .15);                    // wood basket
        for (const [x, z] of [[.48, .1], [.62, .2]]) {
          const log = C(.045, .045, .4, M(0x6b4a2f, .95), x, .36, z); log.rotation.z = .3;
        }
        break;
      }
      case "piano": {
        flatTop(g, 1.3, .2, texMat(pianoKeysTexture(), .55), 0, .855, .3);
        B(1.34, .04, .24, M(0x1c2126, .5), 0, .83, .3);
        for (const s of [-1, 1]) {                                          // sheet music
          const page = plane(g, .24, .32, cream, s * .13, 1.22, -.13);
          page.rotation.x = -.28; page.rotation.y = s * .12;
          for (let i = 0; i < 4; i++) B(.18, .012, .006, dark, s * .13, 1.16 + i * .055, -.1 + i * .016);
        }
        for (const x of [-.12, 0, .12]) B(.05, .025, .14, M(0xd9a441, .4), x, .06, .22); // pedals
        cushion(.9, .12, .38, M(0x7d3b4d, .95), 0, .56, .72);               // bench cushion
        const metro = new T.Mesh(new T.ConeGeometry(.09, .24, 4), wood);
        metro.position.set(-.55, 1.02, -.18); metro.rotation.y = Math.PI / 4; g.add(metro);
        C(.06, .045, .14, M(0x2e5f8a, .55), .55, .97, -.18);                // vase
        S(.08, M(0xd95f76, .75), .55, 1.12, -.18); S(.06, M(0xf2b134, .75), .62, 1.06, -.12);
        B(1.5, .05, .05, M(0xd9a441, .45), 0, .9, -.14);                    // brass strip
        break;
      }
      case "bench": {
        for (let i = 0; i < 3; i++) B(1.9, .035, .13, M(0x9a6a44, .85), 0, .53, -.16 + i * .16);
        cushion(.7, .16, .42, M(0x2e7d74, .98), -.45, .58, 0);
        B(.3, .05, .22, M(0xb84a5e, .85), .45, .56, 0);
        C(.05, .04, .1, M(0xf2b134, .7), .72, .58, .05);
        C(.2, .16, .3, M(0xb56545, .9), 1.25, .16, .1);
        S(.24, green, 1.25, .48, .1);
        for (const [x, z] of [[1.14, .2], [1.36, .02]]) S(.055, M(0xd95f76, .75), x, .62, z);
        break;
      }
      case "fountain": {
        for (let i = 0; i < 12; i++) {                                      // tiled rim
          const a = i * Math.PI / 6;
          const tile = B(.34, .1, .06, M(i % 2 ? 0x2e7d9e : 0x7fb6c4, .7), Math.sin(a) * 1.08, .42, Math.cos(a) * 1.08);
          tile.rotation.y = a;
        }
        for (let i = 0; i < 6; i++) {                                       // water jets
          const a = i * Math.PI / 3;
          const jet = C(.014, .02, .62, new T.MeshStandardMaterial({ color: 0x9fd4e8, transparent: true, opacity: .65, roughness: .2 }),
            Math.sin(a) * .3, 1.18, Math.cos(a) * .3);
          jet.rotation.set(Math.cos(a) * .55, 0, -Math.sin(a) * .55);
          S(.035, M(0xd6f0fa, .3), Math.sin(a) * .48, .92, Math.cos(a) * .48);
        }
        S(.09, glow(0xd6f0fa, 0x7fc4d8, .5), 0, 1.42, 0);
        for (const [x, z] of [[-.55, .3], [.5, -.42], [.62, .35]]) {        // lily pads
          C(.14, .14, .02, green, x, .53, z, 14);
        }
        S(.06, M(0xf2a7c3, .75), -.55, .58, .3);
        break;
      }
      case "bicycle": {
        for (const x of [-.55, .55]) for (let i = 0; i < 3; i++) {
          const spoke = C(.01, .01, .62, M(0xb9c2cb, .5), x, .36, 0, 6);
          spoke.rotation.z = i * Math.PI / 3;
        }
        const tube = (x, y, len, rot) => { const t = C(.026, .026, len, M(0xc23b4e, .55), x, y, 0); t.rotation.z = rot; };
        tube(-.28, .62, .62, 1.1); tube(.28, .6, .66, -1.05); tube(-.42, .66, .55, .5);
        const grips = C(.024, .024, .48, dark, .55, 1.08, 0); grips.rotation.x = Math.PI / 2;
        C(.11, .11, .03, metal, -.05, .38, .03).rotation.x = Math.PI / 2;   // chain ring
        B(.42, .3, .34, M(0xa9743f, .9), .74, .8, 0);                       // basket
        S(.1, M(0xd95f76, .75), .74, 1.0, .08); S(.09, M(0xf2b134, .75), .68, .98, -.1);
        const bread = S(.09, M(0xe3b778, .85), .8, 1.02, -.02); bread.scale.set(1.7, .7, .8);
        const guard = new T.Mesh(new T.TorusGeometry(.37, .025, 8, 18, Math.PI * .8), M(0xc23b4e, .55));
        guard.position.set(-.55, .36, 0); guard.rotation.z = .3; g.add(guard);
        break;
      }
      case "swing": {
        for (const s of [-1, 1]) for (const dz of [-.42, .42]) {
          const leg = C(.04, .04, 2.2, M(0x2e7d74, .6), s * 1.02, 1.02, dz * .55);
          leg.rotation.x = dz > 0 ? .38 : -.38; leg.rotation.z = s * .14;
        }
        cushion(.88, .14, .42, M(0xd95f76, .98), 0, .82, 0);
        cushion(.5, .4, .14, M(0xe8d9b0, .98), 0, 1.0, -.16).rotation.x = -.15;
        for (let i = 0; i < 7; i++) {                                       // flowers on the frame
          const x = -1.05 + i * .35;
          S(.07, green, x, 2.12, .06);
          if (i % 2) S(.045, M(0xd95f76, .75), x, 2.2, .1);
        }
        break;
      }
      case "canopy_bed": {
        B(.34, .05, .26, M(0xb84a5e, .85), .25, .79, .1);                    // book
        for (const s of [-1, 1]) C(.3, .3, .012, new T.MeshBasicMaterial({ color: 0xffd97a, transparent: true, opacity: .2 }), s * 1.32, .015, -.85, 22);
        const rug = C(.85, .85, .025, M(0x7cb342, .98), 0, .015, 1.55, 26);  // green round rug
        C(.6, .6, .028, M(0x95c96a, .98), 0, .017, 1.55, 26);
        break;
      }
      case "kitchen_island": {
        for (const x of [-.15, .18]) C(.13, .1, .025, cream, x, .97, -.18);  // plates
        B(.4, .04, .3, M(0xd9b98a, .85), .95, .97, -.2);                     // chopping board
        S(.07, M(0xe23b3b, .6), .9, 1.03, -.2); S(.06, M(0x7cb342, .6), 1.02, 1.02, -.14);
        B(.3, .22, .03, M(0x2e5f8a, .85), -1.0, 1.06, .18).rotation.x = -.4; // cookbook
        break;
      }
      case "guitar": case "easel": case "camera_item": {
        C(.5, .5, .012, new T.MeshBasicMaterial({ color: 0xffd97a, transparent: true, opacity: .16 }), 0, .012, .1, 24);
        break;
      }
      case "dog_bed": case "rabbit": {
        for (const [x, z, c] of [[-.6, .45, 0xd95f76], [.65, -.4, 0xf2b134], [.1, .62, 0xffffff]])
          S(.055, M(c, .75), x, .06, z);
        break;
      }
      case "garden_shed": case "market_stall": case "water_tank": case "wheelbarrow": {
        for (let i = 0; i < 5; i++) S(.06, M([0xd95f76, 0xf2b134, 0xffffff][i % 3], .75), -1 + i * .5, .07, .95);
        break;
      }
      default: break;
    }
  }

  /* Soft rounded Sims-like character: capsule limbs, big friendly head.
     Options mirror the character creator (Studio 4.4) so the player in
     the house looks like the character they built. */
  function capsule(g, r, len, m, x = 0, y = 0, z = 0) {
    const geo = T.CapsuleGeometry
      ? new T.CapsuleGeometry(r, len, 6, 14)
      : new T.CylinderGeometry(r, r, len + r * 2, 14);
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  // Real-world scale (1 unit = 1 m): the raw model is ~2.13 tall, so
  // PERSON_SCALE brings an adult to ~1.70 m — shorter than the 2.15 m
  // door and the 1.95 m fridge, like a real Sim in a real house.
  const PERSON_SCALE = .8;
  function character(opts = {}) {
    const {
      skin = 0xd9966b, hair = 0x39231e, top = 0x0e7c86, pants = 0x33415c,
      scarf = null, scale = 1, hairStyle = 0, hat = null, hatColor = 0xc23b4e,
      lens = null, extra = null, topKind = "tee", legStyle = 0,
      feetColor = 0xf2f2f2, iris = 0x74432c, freckles = 0,
    } = opts;
    const g = new T.Group();
    const skinM = M(skin, .62), hairM = M(hair, .82), topM = M(top, .92), pantsM = M(pants, .92);
    const noShadow = (o) => { o.castShadow = false; return o; };
    // legs (pivot at the hip so the walk swing looks natural)
    const mkLeg = (side) => {
      const pivot = new T.Group(); pivot.position.set(side * .14, .84, 0); g.add(pivot);
      const shorts = [7, 15].includes(legStyle);
      capsule(pivot, .105, shorts ? .16 : .4, pantsM, 0, shorts ? -.2 : -.34, 0);
      if (shorts) capsule(pivot, .082, .3, skinM, 0, -.56, 0);
      const shoe = sph(pivot, .115, M(feetColor, .7), 0, -.78, .05);
      shoe.scale.set(.82, .52, 1.45);
      const sole = sph(pivot, .115, M(0xffffff, .8), 0, -.825, .05);
      sole.scale.set(.86, .3, 1.5); noShadow(sole);
      return pivot;
    };
    const legL = mkLeg(-1), legR = mkLeg(1);
    if (legStyle === 9) { // دامن‌شلواری: soft skirt cone over the legs
      const skirt = new T.Mesh(new T.CylinderGeometry(.24, .44, .5, 20, 1, true), pantsM);
      skirt.position.y = .68; skirt.castShadow = true; g.add(skirt);
    }
    // torso: rounded capsule with a soft belly
    const torso = capsule(g, .275, .36, topM, 0, 1.16, 0);
    torso.scale.set(1.06, 1, .8);
    const belly = sph(g, .24, topM, 0, 1.02, .05); belly.scale.set(1.02, .9, .82);
    const collar = new T.Mesh(new T.TorusGeometry(.13, .035, 10, 22), topM);
    collar.position.set(0, 1.47, .01); collar.rotation.x = Math.PI / 2 - .25; g.add(collar);
    if (topKind === "tee") {
      const stripe = cyl(g, .285, .29, .09, M(0xf3ead9, .92), 0, 1.08, 0, 22);
      stripe.scale.z = .8; noShadow(stripe);
    } else if (topKind === "sweat") {
      const hood = sph(g, .19, topM, 0, 1.44, -.2); hood.scale.set(1.1, .85, .7);
      const pocket = sph(g, .15, topM, 0, .98, .19); pocket.scale.set(1.25, .75, .45); noShadow(pocket);
    } else if (topKind === "coat") {
      const skirt = new T.Mesh(new T.CylinderGeometry(.3, .4, .42, 20, 1, true), topM);
      skirt.position.y = .82; skirt.scale.z = .82; skirt.castShadow = true; g.add(skirt);
      const belt = cyl(g, .3, .3, .07, M(0x5b4632, .8), 0, 1.02, 0, 22); belt.scale.z = .82; noShadow(belt);
      for (const y of [1.32, 1.18]) noShadow(sph(g, .028, M(0xd9a441, .45), 0, y, .235));
    }
    // arms (pivot at the shoulder)
    const mkArm = (side) => {
      const pivot = new T.Group(); pivot.position.set(side * .335, 1.4, 0); g.add(pivot);
      const sleeve = sph(pivot, .115, topM, side * .02, -.06, 0); sleeve.scale.set(.95, 1.15, .95);
      capsule(pivot, .082, .3, topKind === "tee" ? skinM : topM, side * .03, -.3, 0);
      sph(pivot, .082, skinM, side * .035, -.56, .01);
      pivot.rotation.z = side * .1;
      return pivot;
    };
    const armL = mkArm(-1), armR = mkArm(1);
    // neck + head
    cyl(g, .085, .1, .16, skinM, 0, 1.52, 0);
    const head = sph(g, .3, skinM, 0, 1.82, 0);
    head.scale.set(.94, 1.03, .96);
    for (const s of [-1, 1]) {
      const ear = sph(g, .065, skinM, s * .28, 1.8, 0); ear.scale.set(.55, 1, .8); noShadow(ear);
      const cheek = sph(g, .07, new T.MeshStandardMaterial({ color: 0xf2a08c, transparent: true, opacity: .55, roughness: .9 }), s * .16, 1.72, .235);
      cheek.scale.set(1, .65, .4); noShadow(cheek);
      const white = sph(g, .052, M(0xffffff, .35), s * .105, 1.87, .255); white.scale.set(.9, 1.15, .55); noShadow(white);
      const irisMesh = sph(g, .03, M(iris, .3), s * .105, 1.87, .29); irisMesh.scale.z = .5; noShadow(irisMesh);
      noShadow(sph(g, .016, M(0x1c1c1c, .3), s * .105, 1.87, .305));
      noShadow(sph(g, .009, M(0xffffff, .2), s * .095, 1.895, .312));
      const brow = box(g, .09, .018, .02, hairM, s * .105, 1.965, .27);
      brow.rotation.z = -s * .12; noShadow(brow);
    }
    const nose = sph(g, .035, skinM, 0, 1.79, .29); nose.scale.set(.85, 1.1, .8); noShadow(nose);
    const mouth = new T.Mesh(new T.TorusGeometry(.055, .013, 8, 18, Math.PI), M(0x9c5a4a, .7));
    mouth.position.set(0, 1.71, .27); mouth.rotation.z = Math.PI; mouth.rotation.x = -.15; g.add(mouth);
    if (freckles > 0) {
      const n = freckles > 1 ? 9 : 5;
      for (let i = 0; i < n; i++)
        noShadow(sph(g, .009, M(0xa66a4a, .9), -.12 + (i % 5) * .06, 1.76 - Math.floor(i / 5) * .035, .278 - Math.abs(i % 5 - 2) * .012));
    }
    // hair / scarf / hat
    if (scarf) {
      const scarfM = M(scarf, .95);
      const cap = sph(g, .325, scarfM, 0, 1.87, -.035); cap.scale.set(.98, 1.04, .98);
      head.position.z = .05;
      const drape = capsule(g, .21, .34, scarfM, 0, 1.32, -.2); drape.scale.set(1.25, 1, .55);
      const front = capsule(g, .17, .2, scarfM, 0, 1.36, .17); front.scale.set(1.3, 1, .5);
    } else {
      const cap = sph(g, .315, hairM, 0, 1.9, -.045); cap.scale.set(.97, .95, .97);
      const fringe = sph(g, .27, hairM, 0, 1.99, .1); fringe.scale.set(1, .55, .8);
      const hs = hairStyle ?? 0;
      if ([7, 11, 12].includes(hs)) {           // long hair
        const back = capsule(g, .24, .55, hairM, 0, 1.42, -.22); back.scale.set(1.15, 1, .6);
        for (const s of [-1, 1]) { const side = capsule(g, .09, .42, hairM, s * .27, 1.5, -.02); side.scale.z = .8; }
      } else if (hs === 4) {                    // ponytail
        const tail = capsule(g, .1, .42, hairM, 0, 1.62, -.34); tail.rotation.x = .35;
        noShadow(sph(g, .055, M(0xd95f76, .8), 0, 1.95, -.27));
      } else if ([5, 15].includes(hs)) {        // buns
        for (const s of [-1, 1]) sph(g, .13, hairM, s * (hs === 15 ? .1 : .24), 2.12, -.02);
      } else if ([3, 16].includes(hs)) {        // curly cloud
        for (let i = 0; i < 9; i++) {
          const a = i * Math.PI * 2 / 9;
          sph(g, .13, hairM, Math.sin(a) * .22, 2.02 + (i % 3) * .07, Math.cos(a) * .2 - .03);
        }
        sph(g, .16, hairM, 0, 2.16, -.03);
      } else if ([9, 13].includes(hs)) {        // spiky crest
        for (let i = 0; i < 5; i++) {
          const spike = new T.Mesh(new T.ConeGeometry(.07, .26, 10), hairM);
          spike.position.set(0, 2.16, -.18 + i * .1); spike.rotation.x = -.25 + i * .1;
          spike.castShadow = true; g.add(spike);
        }
      } else if ([8, 18].includes(hs)) {        // braid
        for (let i = 0; i < 6; i++)
          sph(g, .085 - i * .006, hairM, (i % 2 ? .045 : -.045), 1.86 - i * .13, -.3);
      } else if (hs === 10) {                   // bob
        for (const s of [-1, 1]) { const side = capsule(g, .11, .3, hairM, s * .28, 1.66, -.02); side.scale.z = .9; }
        const back = capsule(g, .22, .26, hairM, 0, 1.66, -.2); back.scale.set(1.15, 1, .6);
      } else if (hs === 2) {                    // straight fringe
        const flat = sph(g, .28, hairM, 0, 1.96, .13); flat.scale.set(1, .5, .7);
      } else if (hs === 14) {                   // centre part
        for (const s of [-1, 1]) { const side = sph(g, .24, hairM, s * .13, 1.97, .02); side.scale.set(.85, .8, 1); }
      }
    }
    if (hat !== null && hat !== undefined) {
      const hatM = M(hatColor, .9);
      if (hat === 14) {                          // crown
        cyl(g, .2, .22, .16, M(0xf2c230, .4), 0, 2.14, -.02, 18);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const point = new T.Mesh(new T.ConeGeometry(.05, .14, 8), M(0xf2c230, .4));
          point.position.set(Math.sin(a) * .19, 2.28, Math.cos(a) * .19 - .02); g.add(point);
        }
      } else if ([2, 7, 8].includes(hat)) {      // wide brim
        cyl(g, .46, .48, .035, hatM, 0, 2.02, -.02, 26);
        const dome = sph(g, .24, hatM, 0, 2.08, -.02); dome.scale.y = .75;
      } else if (hat === 3) {                    // beret
        const beret = sph(g, .27, hatM, .05, 2.1, -.02); beret.scale.set(1.05, .42, 1.05); beret.rotation.z = -.14;
      } else if ([1, 5].includes(hat)) {         // beanie
        const dome = sph(g, .32, hatM, 0, 1.95, -.03); dome.scale.set(.98, .82, .98);
        cyl(g, .315, .325, .09, hatM, 0, 1.92, -.03, 24);
        if (hat === 5) sph(g, .09, M(0xffffff, .95), 0, 2.24, -.03);
      } else {                                   // cap
        const dome = sph(g, .315, hatM, 0, 1.96, -.03); dome.scale.set(.98, .8, .98);
        const brim = sph(g, .2, hatM, 0, 1.98, .3); brim.scale.set(1.05, .16, 1.15);
        if (hat === 12) brim.position.z = -.36;  // reversed cap
      }
    }
    if (lens !== null && lens !== undefined) {   // glasses
      for (const s of [-1, 1]) {
        const ring = new T.Mesh(new T.TorusGeometry(.085, .014, 8, 22), dark0());
        ring.position.set(s * .105, 1.87, .29); g.add(ring);
        const glass = cyl(g, .078, .078, .008,
          new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .3, roughness: .12 }), s * .105, 1.87, .29);
        glass.rotation.x = Math.PI / 2; noShadow(glass);
        const temple = cyl(g, .01, .01, .26, dark0(), s * .26, 1.9, .16);
        temple.rotation.x = Math.PI / 2; noShadow(temple);
      }
      noShadow(box(g, .07, .016, .016, dark0(), 0, 1.9, .29));
    }
    function dark0() { return M(0x2b2f36, .55); }
    if (extra !== null && extra !== undefined) {
      if (extra === 0) {                         // headphones
        const band = new T.Mesh(new T.TorusGeometry(.32, .03, 8, 24, Math.PI), M(0x2b2f36, .6));
        band.position.set(0, 1.86, 0); g.add(band);
        for (const s of [-1, 1]) {
          const cup = cyl(g, .1, .1, .07, M(0xc23b4e, .65), s * .31, 1.82, 0);
          cup.rotation.z = Math.PI / 2;
        }
      } else if ([1, 17].includes(extra)) {      // backpack
        const pack = sph(g, .27, M(0xf2b134, .9), 0, 1.14, -.32); pack.scale.set(.95, 1.2, .62);
        const pocket = sph(g, .16, M(0xc96f4a, .9), 0, 1.02, -.46); pocket.scale.set(.9, .9, .4);
        for (const s of [-1, 1]) {
          const strap = new T.Mesh(new T.TorusGeometry(.17, .028, 8, 18, Math.PI), M(0xc96f4a, .9));
          strap.position.set(s * .17, 1.32, .1); strap.rotation.y = Math.PI / 2; strap.rotation.x = .4; g.add(strap);
        }
      } else if (extra === 2) {                  // scarf (گردنبند زمستانی)
        const ring = new T.Mesh(new T.TorusGeometry(.17, .06, 10, 22), M(0xc23b4e, .95));
        ring.position.set(0, 1.47, .02); ring.rotation.x = Math.PI / 2 - .2; g.add(ring);
        const tail = capsule(g, .07, .26, M(0xc23b4e, .95), .14, 1.2, .22); tail.scale.z = .55;
      } else if (extra === 4) {                  // bow tie
        for (const s of [-1, 1]) {
          const wing = new T.Mesh(new T.ConeGeometry(.055, .12, 10), M(0xc23b4e, .8));
          wing.position.set(s * .07, 1.46, .24); wing.rotation.z = s * Math.PI / 2; g.add(wing);
        }
        noShadow(sph(g, .03, M(0x8e2434, .8), 0, 1.46, .25));
      } else if (extra === 8) {                  // headband
        const band = new T.Mesh(new T.TorusGeometry(.305, .028, 8, 24, Math.PI), M(0xd95f76, .85));
        band.position.set(0, 1.86, .01); band.rotation.x = -.18; g.add(band);
        noShadow(sph(g, .05, M(0xf2b134, .8), .24, 2.02, .14));
      } else if (extra === 12) {                 // necklace
        const chain = new T.Mesh(new T.TorusGeometry(.14, .012, 8, 24), M(0xd9a441, .4));
        chain.position.set(0, 1.42, .1); chain.rotation.x = Math.PI / 2 - .55; g.add(chain);
        noShadow(sph(g, .04, M(0x2e9db8, .35), 0, 1.3, .24));
      } else if (extra === 15) {                 // camera
        box(g, .2, .14, .09, M(0x2b2f36, .55), 0, 1.18, .28);
        const lensMesh = cyl(g, .045, .05, .06, M(0x87b5c9, .25), 0, 1.18, .34);
        lensMesh.rotation.x = Math.PI / 2; noShadow(lensMesh);
      } else if (extra === 19) {                 // hero cape
        const cape = box(g, .62, .95, .035, M(0xc23b4e, .95), 0, 1.02, -.34);
        cape.rotation.x = .16;
      } else if ([5, 18].includes(extra)) {      // side bag
        const bag = sph(g, .19, M(0x2e7d74, .9), .42, .92, .05); bag.scale.set(.75, 1, .55);
        const strap = cyl(g, .018, .018, .72, M(0x5b4632, .85), .2, 1.28, .12);
        strap.rotation.z = .6; noShadow(strap);
      } else if (extra === 3) {                  // watch on the right wrist
        const watch = new T.Mesh(new T.TorusGeometry(.085, .022, 8, 18), M(0x2b2f36, .6));
        watch.position.set(.035, -.5, .01); watch.rotation.x = Math.PI / 2; armR.add(watch);
      }
    }
    // soft contact shadow grounds the character in the room
    const blob = new T.Mesh(new T.CircleGeometry(.44, 24),
      new T.MeshBasicMaterial({ color: 0x1e2e1e, transparent: true, opacity: .26, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = .02; blob.renderOrder = 1;
    g.add(blob);
    g.scale.setScalar(scale * PERSON_SCALE);
    g.userData.parts = { legL, legR, armL, armR };
    g.userData.pose = (phase, speed) => {
      const f = Math.min(1, speed);
      const swing = f * Math.sin(phase) * .62;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      armL.rotation.x = -swing * .75; armR.rotation.x = swing * .75;
      armL.rotation.z = -.1 - f * .06; armR.rotation.z = .1 + f * .06;
      torso.rotation.x = f * .09;                       // gentle forward lean while moving
      const breathe = (1 - f) * Math.sin(performance.now() / 620) * .012;
      torso.scale.set(1.06 + breathe, 1 + breathe * .6, .8);
      g.position.y = Math.abs(Math.sin(phase)) * .045 * f;
    };
    return g;
  }

  /* ---- character creator (Studio 4.4) saved look + age scale ---- */
  const CREATOR_KEY = "ema.junior.character.v1";
  const AGE_KEY = "ema.junior.age.v1";
  // palettes copied from studio44/renderer.js (Oo skin, Fo pigment, Ah iris, bh dye)
  const SKIN_TONES = ["#ffddc1", "#efb696", "#d9966b", "#b76e4b", "#915339", "#693e32", "#482c26"];
  const HAIR_PIGMENTS = ["#39231e", "#1e1b25", "#71371e", "#ab572a", "#cc9c64", "#4c3358", "#ac3547", "#36536f"];
  const IRIS_COLORS = ["#74432c", "#385163", "#347261", "#b58541", "#30242a"];
  const DYE_COLORS = ["#324562", "#e45f38", "#f5bf3d", "#248990", "#834ace", "#edd6ae", "#b33764", "#e9f5fa", "#1f2938", "#3a63cb", "#85c783", "#864538"];
  const slotIndex = (value) => {
    const m = /(\d+)$/.exec(String(value || ""));
    return m ? Number(m[1]) : null;
  };
  const slotKind = (value) => String(value || "").replace(/\d+$/, "");
  function creatorLook() {
    let ch = null;
    try { ch = JSON.parse(localStorage.getItem(CREATOR_KEY) || "null"); } catch { /* no creator save */ }
    let name = "";
    try {
      const guest = JSON.parse(localStorage.getItem("ema.junior.guest.v1") || "null");
      name = guest?.profile?.alias || guest?.identity?.firstName || "";
    } catch { /* guest profile optional */ }
    if (!name) {
      try { name = window.__emaJuniorCity?.me?.profile?.alias || ""; } catch { /* city not ready */ }
    }
    name = String(ch?.name || ch?.alias || name || "من").trim() || "من";
    if (!ch || ch.v !== 1) return { name, look: { top: 0x0e7c86, pants: 0x33415c } };
    const dye = Array.isArray(ch.dye) ? ch.dye : [];
    // dye order in the renderer: [top, leg, feet, hat, lens, extra]; hair uses pigment
    const dyeAt = (i, fallback) => DYE_COLORS[dye[i]] || fallback;
    const body = Array.isArray(ch.body) ? ch.body : [];
    const clampBody = (v) => Math.max(-60, Math.min(60, Number(v) || 0));
    return {
      name,
      heightFactor: 1 + clampBody(body[0]) / 600,
      look: {
        skin: SKIN_TONES[ch.skin] || SKIN_TONES[2],
        hair: HAIR_PIGMENTS[ch.pigment] || HAIR_PIGMENTS[0],
        iris: IRIS_COLORS[ch.iris] || IRIS_COLORS[0],
        freckles: Number(ch.freckles) || 0,
        hairStyle: slotIndex(ch.hair) ?? 0,
        topKind: slotKind(ch.top) || "tee",
        top: dyeAt(0, "#248990"),
        legStyle: slotIndex(ch.leg) ?? 0,
        pants: dyeAt(1, "#324562"),
        feetColor: dyeAt(2, "#e9f5fa"),
        hat: slotIndex(ch.hat),
        hatColor: dyeAt(3, "#b33764"),
        lens: slotIndex(ch.lens),
        extra: slotIndex(ch.extra),
      },
    };
  }
  function ageInfo() {
    // city-age.js: age() is null and scale() is 1 until an age is chosen
    const validAge = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
    let age = NaN, scale = NaN;
    try {
      const api = window.emaJuniorAge;
      if (api) {
        if (typeof api.age === "function") age = validAge(api.age());
        if (Number.isFinite(age) && typeof api.scale === "function") scale = Number(api.scale());
      }
    } catch { /* fall through to the stored key */ }
    if (!Number.isFinite(age)) {
      try {
        const saved = JSON.parse(localStorage.getItem(AGE_KEY) || "null");
        if (saved) age = validAge(saved.age ?? saved.startAge);
      } catch { /* no age save yet */ }
    }
    if (!Number.isFinite(age) || age < 5 || age > 20) age = null;
    if (!Number.isFinite(scale) || scale < .45 || scale > 1.45) {
      // same growth table as city-age.js SCALES
      const table = { 10: .82, 11: .86, 12: .9, 13: .94, 14: .97, 15: 1 };
      const a = age === null ? 12 : Math.max(10, Math.min(15, Math.round(age)));
      scale = table[a];
    }
    return { age, scale };
  }

  /* ---- shop preview: a real render of the item's own 3D model ---- */
  const previewCache = new Map();
  let previewRenderer = null;
  function previewFor(key) {
    if (previewCache.has(key)) return previewCache.get(key);
    let url = "";
    try {
      if (!previewRenderer) {
        previewRenderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
        previewRenderer.setSize(220, 160);
        previewRenderer.outputColorSpace = T.SRGBColorSpace;
      }
      const sc = new T.Scene();
      sc.background = new T.Color(0xf3efe6);
      sc.add(new T.HemisphereLight(0xffffff, 0xd8cdb8, 1.15));
      const sun = new T.DirectionalLight(0xfff1d6, 2.2); sun.position.set(3, 5, 4); sc.add(sun);
      const obj = model(key); sc.add(obj);
      const bb = new T.Box3().setFromObject(obj);
      const center = bb.getCenter(new T.Vector3()), size = bb.getSize(new T.Vector3());
      const ground = new T.Mesh(new T.CircleGeometry(Math.max(size.x, size.z) * .85 + .3, 28),
        new T.MeshStandardMaterial({ color: 0xe6dcc8, roughness: .95 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(center.x, bb.min.y - .01, center.z);
      sc.add(ground);
      const cam = new T.PerspectiveCamera(36, 220 / 160, .1, 60);
      const dist = Math.max(size.x, size.y, size.z) * 2.35 + 1.1;
      cam.position.set(center.x + dist * .72, center.y + dist * .52, center.z + dist * .85);
      cam.lookAt(center.x, center.y, center.z);
      previewRenderer.render(sc, cam);
      url = previewRenderer.domElement.toDataURL("image/png");
      sc.traverse((o) => { o.geometry?.dispose?.(); });
    } catch { url = ""; }
    previewCache.set(key, url);
    return url;
  }
  window.__emaSimsPreviewFor = previewFor;

  /* ================= home state ================= */
  const HOME_KEY = "ema.sims.home.v2";
  const BOUNDS = { x: 8, z: 6 };
  // The stored plan is 16 x 12; HOME_SCALE stretches the shell, rooms
  // and furniture spacing to a roomy 20.8 x 15.6 m Sims house while
  // furniture keeps its real size (counter-scaled in rebuildItems).
  // Saved layouts keep their stored coordinates, so nothing is lost:
  // every placed item simply gains breathing room around it.
  const HOME_SCALE = 1.3;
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
        place("rug_modern", 2.6, 1.6), place("sofa_l", 2.6, 3.1, 180), place("coffee_table", 2.3, 1.7),
        place("television", 2.6, -.4), place("armchair", -.3, 2.7, 90), place("floor_lamp", 5.15, 2.1),
        place("plant_big", -.6, 4.9), place("plant", 4.7, -.6), place("painting", 2.6, -.75),
        place("bookshelf", 7.3, 1.5, -90), place("dining_table", 5.9, 4.3),
        place("fridge", -7.3, -5.2), place("stove", -5.6, -5.4), place("sink_cabinet", -3.7, -5.5),
        place("kitchen_cabinet", -7.5, -3.2, 90), place("washing_machine", -2.4, -5.4), place("kitchen_island", -4.7, -2.35),
        place("canopy_bed", -5.6, 3.4), place("wardrobe", -7.4, .6, 90), place("desk", -3.2, 5.2, 180),
        place("bedside", -4.2, 2.2), place("mirror", -2.2, .4, -90), place("rug_round", -5.4, 1.2),
        place("bathtub", 6.8, -5.3), place("shower", 5.9, -3.4), place("toilet", 7.4, -3.3), place("washbasin", 6.6, -2.9, 180),
        place("heater", -1.05, -4.95), place("ac", 4.5, -.8), place("curtain", -4.5, -5.75),
      ],
      inventory: {},
      needs: { hunger: 82, energy: 86, hygiene: 88, bladder: 84, social: 74, fun: 78 },
      clockMin: 9 * 60, relationships: { mother: 65, father: 60, sister: 58 },
      expansion: 0,
    };
  }
  function loadHome() {
    try {
      const raw = JSON.parse(localStorage.getItem(HOME_KEY) || "null");
      if (raw && Array.isArray(raw.walls) && Array.isArray(raw.placements)) { const d = defaultHome(); return { ...d, ...raw, needs: { ...d.needs, ...(raw.needs || {}) } }; }
    } catch { /* fresh home */ }
    return defaultHome();
  }

  /* ================= fullscreen Sims scene ================= */
  const VENUES = {
    cafe: { title: "کافهٔ شهر ☕", wall: 0xf4efe4, floor: 0xd8bd97, accent: 0x2b2b2e, action: ["eat", "قهوه و کیک سفارش بده ☕"], staff: { name: "خانم احمدی", role: "کافه‌دار", scarf: 0xc96f4a, top: 0x8a4b2a }, lines: ["قهوهٔ تازه دم کردم، بفرما!", "کیک هویج امروز عالیه.", "بنشین، خستگی در کن."] },
    library: { title: "کتابخانهٔ شهر 📚", wall: 0xf2efe9, floor: 0xdcc39e, accent: 0x9b968c, action: ["research", "تحقیق کن و کردیت بگیر 🔎"], staff: { name: "آقای کریمی", role: "کتابدار", top: 0x54758b }, lines: ["کتاب تازه رسیده، ببین!", "آروم بخون، لذت ببر.", "داستان‌های ایرانی این قفسه‌ان."] },
    hospital: { title: "درمانگاه شهر 🏥", wall: 0xf4f6f4, floor: 0xe4e8e6, accent: 0x8fae94, action: ["hygiene", "معاینه شو 🩺"], staff: { name: "دکتر موسوی", role: "پزشک", scarf: 0xe8f4f2, top: 0xffffff }, lines: ["حالت چطوره؟", "آب زیاد بخور و استراحت کن.", "همه‌چیز خوبه، نگران نباش."] },
    bank: { title: "بانک شهر 🏦", wall: 0xeef4f2, floor: 0xdfe8e4, accent: 0x147d74, action: ["fun", "پس‌اندازت را ببین 🏦"], staff: { name: "خانم صادقی", role: "کارمند بانک", scarf: 0x147d74, top: 0x1d4e4a }, lines: ["به بانک شهر خوش آمدی!", "خودپرداز کنار در است.", "پس‌انداز یعنی آیندهٔ روشن."] },
    pharmacy: { title: "داروخانه 💊", wall: 0xf2f8f2, floor: 0xe2efe2, accent: 0x2e9e5b, action: ["hygiene", "ویتامین بگیر 💊"], staff: { name: "دکتر احمدی", role: "داروساز", scarf: 0x2e9e5b, top: 0xffffff }, lines: ["داروها روی قفسه‌ها مرتب‌اند.", "ویتامین روزانه یادت نره!", "مراقب سلامتیت باش."] },
    gym: { title: "باشگاه بدنسازی 💪", wall: 0xf4f1ea, floor: 0xd8d2c4, accent: 0xe8734a, action: ["gym", "وزنه بزن و ورزش کن 💪"], staff: { name: "مربی رضا", role: "مربی بدنسازی", top: 0xe8734a, pants: 0x2b2f36 }, lines: ["آفرین قهرمان! ادامه بده!", "اول گرم کن، بعد وزنه بزن.", "آب بخور و استراحت کن."] },
    municipality: { title: "شهرداری 🏛️", wall: 0xf6f1e6, floor: 0xe6dcc4, accent: 0x8a6a3a, action: ["fun", "کارهای شهر را ببین 🏛️"], staff: { name: "خانم کریمی", role: "کارمند شهرداری", scarf: 0x8a6a3a, top: 0x5a4a2e }, lines: ["به شهرداری خوش آمدی.", "شهر تمیز، شهر زیباست.", "پارک‌ها برای همه‌اند."] },
    school: { title: "مدرسهٔ دانا 🏫", wall: 0xfdf6e8, floor: 0xe8d9b8, accent: 0xe8734a, action: ["study", "درس بخوان و کردیت بگیر 📚"], staff: { name: "خانم معلم", role: "معلم", scarf: 0xe8734a, top: 0xb84a2e }, lines: ["درس امروز ریاضی است!", "آفرین، سؤال خوبی پرسیدی.", "کتاب بهترین دوست است."] },
    market: { title: "بازارچهٔ شهر 🧺", wall: 0xfbf3e2, floor: 0xe4d2ae, accent: 0xc96f2e, action: ["eat", "میوهٔ تازه بخر 🍎"], staff: { name: "آقا مراد", role: "بازاری", top: 0x7a5a2e }, lines: ["میوه‌های امروز تازه‌اند!", "بفرما، بچش!", "بازارچه یعنی زندگی محله."] },
    garage: { title: "تعمیرگاه 🔧", wall: 0xeef0f2, floor: 0xcfd4d8, accent: 0x3c5a78, action: ["fun", "ماشین‌ها را ببین 🔧"], staff: { name: "اوستا حسن", role: "مکانیک", top: 0x2e5a8a, pants: 0x2e5a8a }, lines: ["این ماشین فردا آماده است.", "روغن موتور را عوض کردم.", "ابزارها سر جایشان‌اند."] },
    icecream: { title: "بستنی‌فروشی 🍦", wall: 0xfff5f7, floor: 0xf7e3e8, accent: 0xe85d75, action: ["eat", "بستنی بخور 🍦"], staff: { name: "خانم شیرین", role: "بستنی‌فروش", scarf: 0xe85d75, top: 0xffffff }, lines: ["بستنی زعفرانی تازه است!", "قیفی یا لیوانی؟", "نوش جان!"] },
    shop: { title: "فروشگاه بزرگ خانه و زندگی 🛋️", wall: 0xf4efe4, floor: 0xd8bd97, accent: 0x2b2b2e, action: ["fun", "در فروشگاه بگرد 🛍️"], staff: { name: "خانم رضایی", role: "فروشنده", scarf: 0x246a83, top: 0x33566b }, lines: ["برای خونه‌ات چی لازم داری؟", "مبل‌های مینیمال اون‌طرفن.", "گلدون‌های تازه رسیدن!"] },
  };
  const FAMILY = [
    { id: "mother", name: "مامان سارا", role: "مادر", x: -5.6, z: -3.2, look: { scarf: 0xb84a5e, top: 0x7d3b4d, pants: 0x4a3b52, scale: .97 }, lines: ["غذا حاضره، بیا سر میز!", "اتاقت رو مرتب کردی؟", "چای می‌خوری عزیزم؟"] },
    { id: "father", name: "بابا رضا", role: "پدر", x: 4.6, z: .4, look: { top: 0x33566b, pants: 0x3a3f4a, hair: 0x3a3a3a }, lines: ["امروز تو شهر چی ساختی؟", "آفرین، ادامه بده!", "بیا با هم کتاب بخونیم."] },
    { id: "sister", name: "نیکا", role: "خواهر", x: -5.2, z: 4.6, look: { scarf: 0xf2b134, top: 0xd95f76, pants: 0x5b7d99, scale: .88 }, lines: ["بیا بازی کنیم!", "نقاشی جدیدم رو دیدی؟", "منم می‌خوام اتاقم رو بچینم."] },
  ];

  window.emaJuniorFurnitureStoreScene = function (host, api, ctl, initial, meta) {
    const venueKey = meta?.kind || "";
    const visit = meta?.visit || null;          // visiting a friend's bot home
    const familyCfg = (() => { try { return JSON.parse(localStorage.getItem("ema.junior.family.v1") || "null"); } catch { return null; } })();
    const isVenue = ["cafe", "library", "hospital", "bank", "pharmacy", "gym", "municipality", "school", "market", "garage", "icecream", "shop"].includes(venueKey);
    const venue = VENUES[venueKey] || VENUES.shop;
    const HS = isVenue ? 1 : HOME_SCALE; // stored plan -> world metres
    let dead = false;
    const home = loadHome();
    if (visit) {
      // bot friend homes: big & fully equipped / medium / small & simple
      const P = (key, x, z, rot = 0) => ({ id: "v" + key + x + z, key, x, z, rot });
      const base = [P("sofa_l", 2.6, 3.1, 180), P("rug_modern", 2.6, 1.6), P("television", 2.6, -.4),
        P("dining_table", 5.9, 4.3), P("fridge", -7.3, -5.2), P("stove", -5.6, -5.4),
        P("double_bed", -5.6, 3.4), P("bathtub", 6.8, -5.3), P("shower", 5.9, -3.4)];
      const extra = [P("piano", -3, -.5), P("bookshelf", 7.3, 1.5, -90), P("aquarium", .2, -5.2),
        P("computer", -3.2, 5.2, 180), P("plant_big", -.6, 4.9), P("painting", 2.6, -.75),
        P("coffee_maker", -3.7, -5.5), P("dishwasher", -2.4, -5.4), P("armchair", .2, 1.8, 90),
        P("floor_lamp", 4.6, 3.2), P("wardrobe", -7.4, .6, 90), P("console", 4.8, -.5)];
      home.placements = visit.level === "big" ? [...base, ...extra]
        : visit.level === "medium" ? [...base, ...extra.slice(0, 5)]
        : base.slice(0, 5);
    } else if (!isVenue && !localStorage.getItem("ema.junior.starter.v1")) {
      // starter pack: free basics to build your home + starting credit
      for (const k of ["plant", "painting", "rug_round", "table_lamp", "dining_chair"])
        home.inventory[k] = (home.inventory[k] || 0) + 1;
      try { localStorage.setItem("ema.junior.starter.v1", "1"); } catch {}
      setTimeout(() => toast("🎁 چند وسیلهٔ رایگان و کردیت شروع گرفتی؛ خانه‌ات را بچین!"), 900);
    }
    const save = () => { try { localStorage.setItem(HOME_KEY, JSON.stringify(home)); } catch { /* ignore */ } };
    // Every entry into the house starts in the top-down plan view,
    // whatever camera the previous visit ended with; the choice is
    // only respected inside the current visit and never persisted.
    let cameraMode = "plan";           // plan | third
    let buildMode = false;
    let wallsUp = false;
    let speed = 1;                     // 0 pause, 1 play, 3 fast
    let panel = initial === "furnitureStore" && !isVenue && !visit ? "shop" : null; // shop | inventory | null
    let shopCat = "bedroom";
    let selected = null;               // {type:'wall'|'item', id}
    let pendingKey = null;             // item being placed
    let apiItems = [], apiBalance = null;
    const catalog = () => [...apiItems, ...ALL_LOCAL.filter((c) => !apiItems.some((a) => a.item_key === c.key))];
    const itemOf = (key) => catalog().find((c) => c.item_key === key) || ALL_LOCAL.find((c) => c.key === key);
    let shopType = null;        // when set, shop lists every model of this type
    let swapTargetId = null;    // placement being swapped for another model

    /* ----- DOM ----- */
    const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
    const root = el("section", "simsRoot");
    root.dataset.camera = "plan"; root.dataset.build = "0";
    root.dataset.scene = visit ? "visit" : isVenue ? venueKey : "home";
    const canvas = el("canvas", "simsCanvas");
    const labels = el("div", "simsLabels");
    const top = el("header", "simsTop");
    const title = el("b", "simsTitle", visit ? "خانهٔ " + visit.name + " 🏠" : isVenue ? venue.title : "خانهٔ من 🏠");
    const clockEl = el("span", "simsClock", "");
    const walletEl = el("span", "simsWallet", "");
    const needsEl = el("div", "simsNeeds");
    const btn = (label, fn, cls = "") => { const b = el("button", "simsBtn " + cls, label); b.type = "button"; b.onclick = fn; return b; };
    const camBtn = btn("🧍 سوم‌شخص", () => setCamera(cameraMode === "plan" ? "third" : "plan"));
    const buildBtn = btn("🔨 ساختن", () => setBuild(!buildMode));
    const shopBtn = btn("🛍️ فروشگاه", () => {
      if (panel === "shop") { setPanel(null); return; }
      if (!isVenue) setBuild(true);           // خرید = حالت ساختن؛ بازی استاپ می‌شود
      setPanel("shop");
    });
    const invBtn = btn("🎒 وسایل من", () => setPanel(panel === "inventory" ? null : "inventory"));
    const wallBtn = btn("🧱 دیوارها: کوتاه", () => { wallsUp = !wallsUp; iconBtn(wallBtn, ICONS.wall, wallsUp ? "دیوار بلند" : "دیوار کوتاه"); });
    const speedBtn = btn("▶️ سرعت: عادی", () => setSpeed(speed === 1 ? 3 : speed === 3 ? 0 : 1));
    speedBtn.title = "سرعت بازی: عادی، تند، توقف";
    root.dataset.speed = "1";
    const exitBtn = btn(visit ? "⬅️ برگشت به خانهٔ من" : isVenue ? "⬅️ برگشت به شهر" : "🚪 رفتن به شهر", () => ctl.close(), "simsExit");
    const friendsBtn = btn("👥 دوستان", () => openFriends());
    const classesBtn = btn("🎓 کلاس‌ها", () => openClasses());
    if (isVenue || visit) { buildBtn.hidden = true; shopBtn.hidden = true; invBtn.hidden = true; }
    /* Delicate Sims-like UI: tiny icon buttons with a micro label under
       the glyph, shown only in the mode that needs them. Top bar keeps
       just title / clock / credits / age / speed. */
    const iconBtn = (b, icon, label, cls = "") => {
      b.className = "simsBtn simsIconBtn " + cls;
      b.innerHTML = "";
      const i = el("span", "simsIconGlyph"); if (String(icon).startsWith("<svg")) i.innerHTML = icon; else i.textContent = icon;
      const t = el("span", "simsIconLabel", label);
      b.append(i, t); b.title = label; b.setAttribute("aria-label", label);
      b.dataset.icon = icon; b.dataset.label = label;
      return b;
    };
    const SVG = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    const ICONS = {
      chair: SVG('<path d="M7 3v9h10V3"/><path d="M5 12h14v3H5z"/><path d="M7 15v6M17 15v6"/>'),
      city: SVG('<path d="M4 21V8h6v13M10 21V4h7v17M17 21v-8h3v8"/><path d="M2 21h20M7 11h.01M7 15h.01M13.5 8h.01M13.5 12h.01M13.5 16h.01"/>'),
      mail: SVG('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
      cart: SVG('<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2 3h3l2.6 12.5a2 2 0 0 0 2 1.5h8.9a2 2 0 0 0 2-1.6L22 7H6"/>'),
      dots: SVG('<circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/>'),
      clipboard: SVG('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h6"/>'),
      layers: SVG('<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>'),
      wall: SVG('<path d="M3 9h18M3 15h18M7 4v5M15 4v5M11 9v6M18 15v5M6 15v5"/><rect x="3" y="4" width="18" height="16" rx="1"/>'),
      people: SVG('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 15.2c2.3.3 3.7 1.9 4.1 4.3"/>'),
      bank: SVG('<path d="m3 9 9-6 9 6M4 9v10M20 9v10M8 12v5M12 12v5M16 12v5M2 21h20"/>'),
    };
    const ageBadge = el("span", "simsAgeBadge", "⭐");
    const avatarBadge = el("button", "simsAvatarBadge"); avatarBadge.type = "button";
    avatarBadge.title = "دوستان"; avatarBadge.setAttribute("aria-label", "دوستان");
    avatarBadge.onclick = () => openFriends();
    iconBtn(speedBtn, "▶️", "سرعت", "simsTopIcon");
    iconBtn(camBtn, ICONS.layers, "طبقه و نما");
    iconBtn(wallBtn, ICONS.wall, "دیوارها");
    iconBtn(classesBtn, "🎓", "کلاس‌ها");
    iconBtn(invBtn, "🎒", "وسایل من");
    iconBtn(buildBtn, ICONS.chair, "ساختن", "simsDockBuild");
    iconBtn(shopBtn, ICONS.cart, "فروشگاه", "simsDockShop");
    iconBtn(friendsBtn, ICONS.mail, "دوستان", "simsDockMail");
    iconBtn(exitBtn, ICONS.city, visit ? "خانهٔ من" : "شهر", "simsDockCity");
    const familyBtn = btn("", () => openFamilyBuilder());
    iconBtn(familyBtn, "👨‍👩‍👧", "خانواده");
    const gardenBtn = btn("", () => focusGarden());
    iconBtn(gardenBtn, "🌱", "باغچه");
    const moreBtn = btn("", () => {
      moreMenu.hidden = !moreMenu.hidden;
      root.dataset.more = moreMenu.hidden ? "" : "1";
    });
    iconBtn(moreBtn, ICONS.dots, "بیشتر", "simsDockMore");
    const dock = el("nav", "simsDock");
    dock.setAttribute("aria-label", "دکمه‌های اصلی");
    dock.append(buildBtn, exitBtn, friendsBtn, shopBtn, moreBtn);
    const moreMenu = el("div", "simsMoreMenu"); moreMenu.hidden = true;
    moreMenu.append(classesBtn, invBtn, familyBtn, gardenBtn);
    const missionBtn = btn("", () => openClasses(), "simsMissionBtn");
    iconBtn(missionBtn, ICONS.clipboard, "مأموریت‌ها", "simsMissionBtn");
    const bankBtn = btn("", () => { if (isVenue && venueKey === "bank") doContextAction(); else toast("🏦 بانک شهر در نقشهٔ شهر است؛ موجودی‌ات بالای صفحه دیده می‌شود."); }, "simsBankBtn");
    iconBtn(bankBtn, ICONS.bank, "بانک", "simsBankBtn");
    const leftRail = el("nav", "simsLeftRail"); leftRail.setAttribute("aria-label", "طبقه و دیوار");
    leftRail.append(camBtn, wallBtn);
    if (isVenue || visit) { gardenBtn.hidden = true; familyBtn.hidden = true; }
    top.append(missionBtn, title, ageBadge, walletEl, clockEl, bankBtn, speedBtn);
    root.dataset.ui = "delicate"; root.dataset.mode = "life";
    const panelEl = el("aside", "simsPanel"); panelEl.hidden = true;
    const buildBar = el("div", "simsBuildBar"); buildBar.hidden = true;
    const actionBtn = btn("", () => doContextAction(), "simsAction"); actionBtn.hidden = true;
    const toastEl = el("div", "simsToast"); toastEl.hidden = true;
    const stick = el("div", "simsStick"); const knob = el("div", "simsKnob", "●"); stick.append(knob);
    const zoomBar = el("div", "simsZoom");
    const zoomInBtn = btn("＋", () => setZoom(zoomTarget * 1.3), "simsZoomBtn");
    zoomInBtn.title = "زوم بیشتر"; zoomInBtn.setAttribute("aria-label", "زوم بیشتر");
    const zoomOutBtn = btn("－", () => setZoom(zoomTarget / 1.3), "simsZoomBtn");
    zoomOutBtn.title = "زوم کمتر"; zoomOutBtn.setAttribute("aria-label", "زوم کمتر");
    const zoomResetBtn = btn("⌂", () => resetView(), "simsZoomBtn");
    zoomResetBtn.title = "نمای کامل خانه"; zoomResetBtn.setAttribute("aria-label", "نمای کامل خانه");
    zoomBar.append(zoomInBtn, zoomOutBtn, zoomResetBtn);
    const actionMenuEl = el("div", "simsActionMenu"); actionMenuEl.hidden = true;
    const seedBarEl = el("div", "simsSeedBar"); seedBarEl.hidden = true;
    root.append(canvas, labels, top, leftRail, needsEl, panelEl, buildBar, actionBtn, toastEl, stick, zoomBar, dock, moreMenu, actionMenuEl, seedBarEl);
    host.append(root); // inside the dialog top layer so it truly covers the screen
    document.body.classList.add("simsOpen");

    const toast = (msg) => {
      const text = String(msg || "");
      const m = text.match(/^(\p{Extended_Pictographic}(?:\uFE0F)?)\s*/u);
      notifySims({
        icon: m ? m[1] : "✨",
        title: m ? text.slice(m[0].length) : text,
        tone: toneForToast(text),
      });
      root.dataset.toast = text;
    };
    const refreshWallet = () => {
      walletEl.innerHTML = "<i>🪙</i><b>" + fa(wallet.get()) + "</b>" +
        (apiBalance !== null ? "<small>حساب " + fa(apiBalance) + "</small>" : "");
      walletEl.title = fa(wallet.get()) + " کردیت محلی" + (apiBalance !== null ? " · حساب: " + fa(apiBalance) : "");
    };
    let lastBalance = wallet.get();
    const offWallet = wallet.onChange((balance) => {
      refreshWallet();
      if (balance > lastBalance) {
        notifySims({ icon: "🪙", title: "+" + fa(balance - lastBalance) + " کردیت محلی گرفتی",
          text: "موجودی: " + fa(balance) + " کردیت", tone: "credit" });
      }
      lastBalance = balance;
    });
    refreshWallet();

    /* ----- three setup ----- */
    const QUALITY = { low: { pixelRatio: 1, shadow: 1024 }, medium: { pixelRatio: 1.5, shadow: 1536 },
                      high: { pixelRatio: 2, shadow: 2048 }, ultra: { pixelRatio: 2, shadow: 2048 } };
    let quality = "medium";
    try {
      const saved = localStorage.getItem("ema.junior.quality.v1");
      if (QUALITY[saved]) quality = saved;
      else if ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) quality = "low";
      else if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) quality = "high";
    } catch { /* private mode */ }
    root.dataset.quality = quality;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    try { // soft sky/sun environment reflection, cinematic but light
      const ec = document.createElement("canvas"); ec.width = 512; ec.height = 256;
      const ex = ec.getContext("2d"), gr = ex.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, "#8fc3ec"); gr.addColorStop(.45, "#e8f3f8");
      gr.addColorStop(.55, "#ffe7c2"); gr.addColorStop(.65, "#b6ab96"); gr.addColorStop(1, "#6d6252");
      ex.fillStyle = gr; ex.fillRect(0, 0, 512, 256);
      const sg = ex.createRadialGradient(350, 100, 2, 350, 100, 80);
      sg.addColorStop(0, "rgba(255,246,220,1)"); sg.addColorStop(.3, "rgba(255,216,150,.5)");
      sg.addColorStop(1, "rgba(255,216,150,0)"); ex.fillStyle = sg; ex.fillRect(0, 0, 512, 256);
      const et = new T.CanvasTexture(ec);
      et.mapping = T.EquirectangularReflectionMapping; et.colorSpace = T.SRGBColorSpace;
      window.__emaHomeEnvTex = et;
    } catch {}
    const scene = new T.Scene();
    scene.background = new T.Color(0xa8d4ea);
    scene.fog = new T.Fog(0xa8d4ea, 60, 140);
    if (window.__emaHomeEnvTex) { scene.environment = window.__emaHomeEnvTex; scene.environmentIntensity = .5; }
    // warm Sims-like light: soft sky fill + gentle sun shadows
    const hemi = new T.HemisphereLight(0xfff3dd, 0x9a8a68, 1.5); scene.add(hemi);
    const sun = new T.DirectionalLight(0xffdfae, 2.45);
    sun.position.set(-14, 22, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
    scene.add(sun);
    const roomLights = [];
    for (const [x, z] of [[3, 1], [-5, -3.5], [-5, 3], [6.7, -4]].map(([x, z]) => [x * HS, z * HS])) {
      const p = new T.PointLight(0xffd9a1, 14, 11, 1.8); p.position.set(x, 2.7, z); scene.add(p);
      roomLights.push(p);
    }
    /* cinematic day/night: sun arc, golden hour, blue night, warm interiors */
    const DAY = { bg: new T.Color(0xa8d4ea), sun: new T.Color(0xffdfae), hemiSky: new T.Color(0xfff3dd) };
    const GOLD = { bg: new T.Color(0xf2c184), sun: new T.Color(0xffa54e), hemiSky: new T.Color(0xffe3c0) };
    const NIGHT = { bg: new T.Color(0x1d2c47), sun: new T.Color(0x8fb4e8), hemiSky: new T.Color(0x5a6f96) };
    const tmpC = new T.Color();
    function updateDayNight() {
      const hour = (home.clockMin / 60) % 24;
      const sunAngle = (hour - 6) / 12 * Math.PI;          // sunrise 6, sunset 18
      const elev = Math.sin(sunAngle);                      // -1..1
      const dayF = Math.max(0, Math.min(1, (elev + .18) / .55));
      const goldF = Math.max(0, 1 - Math.abs(elev - .12) / .3) * (hour > 12 ? 1 : .7);
      sun.position.set(Math.cos(sunAngle) * -20, 6 + Math.max(0, elev) * 20, 10);
      sun.intensity = .22 + dayF * 2.25;
      sun.color.copy(tmpC.copy(NIGHT.sun).lerp(DAY.sun, dayF)).lerp(GOLD.sun, goldF * .75);
      hemi.intensity = .42 + dayF * 1.08;
      hemi.color.copy(tmpC.copy(NIGHT.hemiSky).lerp(DAY.hemiSky, dayF)).lerp(GOLD.hemiSky, goldF * .6);
      scene.background.copy(tmpC.copy(NIGHT.bg).lerp(DAY.bg, dayF)).lerp(GOLD.bg, goldF * .65);
      scene.fog.color.copy(scene.background);
      for (const p of roomLights) p.intensity = 9 + (1 - dayF) * 17;
      renderer.toneMappingExposure = .96 + dayF * .1 + goldF * .04;
      root.dataset.daynight = dayF > .75 ? "day" : goldF > .45 ? "golden" : dayF > .25 ? "dusk" : "night";
    }
    const camera = new T.PerspectiveCamera(50, 1, .1, 220);
    const ray = new T.Raycaster(), pointer = new T.Vector2();
    const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);

    const worldGroup = new T.Group(); worldGroup.scale.set(HS, 1, HS); scene.add(worldGroup);
    const wallMeshes = new Map(), itemMeshes = new Map();
    let outerWalls = [];

    function floorZone(x, z, w, d, color, label) {
      const f = box(worldGroup, w, .12, d, M(color, .9), x, -.06, z);
      f.castShadow = false;
      void label; // Sims-clean: no big room sentences over the scene
      return f;
    }
    function wallMesh(len, color = 0xf5f1e8) {
      const g = new T.Group();
      const body = box(g, len, 1, .18, texTint(stuccoTexture(), color, .94, Math.max(1, len / 2.4), 1.4), 0, .5, 0);
      body.name = "wallBody";
      const trim = box(g, len, .07, .24, M(0xc8a87e, .72), 0, 1.0, 0);   // light-oak cap
      trim.name = "wallTrim";
      // skirting board (قرنیز) + soft wainscot stripe, both sides
      for (const s of [-1, 1]) {
        const skirt = box(g, len, .15, .035, M(0xffffff, .85), 0, .075, s * .105);
        skirt.castShadow = false;
        const stripe = box(g, len, .045, .02, M(0xe9e2d2, .9), 0, .82, s * .1);
        stripe.castShadow = false;
      }
      return g;
    }
    function buildShell() {
      const noCast = (o) => { o.castShadow = false; return o; };
      const patternedFloor = (x, z, w, d, kind, rx, rz) => {
        const tex = floorTexture(kind).clone();
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(rx, rz); tex.needsUpdate = true;
        return flatTop(worldGroup, w, d, texMat(tex, .94), x, .012, z);
      };
      const windowUnit = (x, z, rotY, w = 2.6) => {
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
        const frame = M(0x2b2b2e, .55), wood = WOOD();   // slim matte-black frame
        const glass = box(g, w, 1.5, .05,
          new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .45, roughness: .12 }), 0, 1.7, 0);
        glass.castShadow = false; glass.userData.windowGlass = true;
        noCast(box(g, w + .16, .1, .14, frame, 0, 2.5, 0));
        noCast(box(g, w + .24, .09, .3, frame, 0, .9, .06));            // sill
        for (const s of [-1, 1]) noCast(box(g, .1, 1.66, .14, frame, s * (w / 2 + .03), 1.7, 0));
        noCast(box(g, .06, 1.5, .08, frame, 0, 1.7, .01));              // mullions
        noCast(box(g, w, .06, .08, frame, 0, 1.7, .01));
        const rod = cyl(g, .024, .024, w + .7, M(0x2b2b2e, .5), 0, 2.66, .18);
        rod.rotation.z = Math.PI / 2; noCast(rod);
        for (const s of [-1, 1]) {
          noCast(sph(g, .05, M(0x2b2b2e, .5), s * (w / 2 + .38), 2.66, .18));
          for (let i = 0; i < 4; i++)                                   // pleated curtains
            noCast(box(g, .1, 1.95, .05 + (i % 2) * .06, M(i % 2 ? 0xd9d0bc : 0xe9e2d2, .98),
              s * (w / 2 - .08) + (i - 1.5) * .1, 1.62, .16));
          const tie = noCast(box(g, .42, .06, .14, M(0x2b2b2e, .8), s * (w / 2 - .08), 1.18, .17));
          tie.rotation.z = s * .16;
          // flower pot on the sill
          noCast(cyl(g, .09, .07, .13, M(0xe3dccb, .9), s * (w / 2 - .3), 1.02, .1));
          noCast(sph(g, .11, GREEN(), s * (w / 2 - .3), 1.16, .1));
          noCast(sph(g, .045, M(0xd95f76, .75), s * (w / 2 - .24), 1.24, .16));
        }
        const sheer = box(g, w - .7, 1.85, .02,
          new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .32, roughness: .9 }), 0, 1.66, .1);
        sheer.castShadow = false;
        // outside face: soft striped awning + flower box, so the yard
        // reads through the glass and the facade feels lived-in
        for (let i = 0; i < 7; i++) {
          const stripe = box(g, (w + .5) / 7, .045, .72,
            M(i % 2 ? 0xf3ead9 : 0x8fae94, .92), -w / 2 - .25 + (w + .5) * (i + .5) / 7, 2.72, -.34);
          stripe.rotation.x = -.42; stripe.castShadow = false;
        }
        noCast(box(g, w * .82, .2, .3, WOOD(), 0, .78, -.26));       // flower box
        for (let i = 0; i < 6; i++) {
          const fx = -w * .34 + i * w * .136;
          noCast(sph(g, .13, M(i % 2 ? 0x4c9455 : 0x5da354, .95), fx, .95, -.28)).scale.y = .8;
          noCast(sph(g, .055, M([0xd95f76, 0xf2b134, 0xffffff][i % 3], .75), fx + .05, 1.06, -.34));
        }
        worldGroup.add(g);
        return g;
      };
      // ---- one continuous 3D yard around the house (Sims-like):
      // textured lawn, stone path from the door to the gate and across
      // to the garden patch, layered trees/bushes, hedge, picket fence
      // with an open gate, lanterns, bench and swing. Nothing here is a
      // shop item: bought shed/tank/wheelbarrow only appear when placed.
      {
        const rnd = seeded(20270101);
        const leafMats = [0x4c9455, 0x5da354, 0x3e7d4e, 0x6fae5f, 0x35704a].map((c) => new T.MeshStandardMaterial({ color: c, roughness: .95, flatShading: true }));
        const leafBall = (g, r, x, y, z, i = 0) => {
          const b = new T.Mesh(new T.IcosahedronGeometry(r, 1),
            leafMats[Math.abs(Math.floor(i)) % leafMats.length]);
          b.position.set(x, y, z); b.scale.y = .82;
          b.rotation.set(i * .7, i * 1.3, i * .4);
          b.castShadow = true; b.receiveShadow = true; g.add(b);
          for (const [dx, dy, dz, rr] of [[.55, .18, .2, .55], [-.5, .1, -.25, .48], [.1, .42, -.3, .42]]) {
            const c = new T.Mesh(new T.IcosahedronGeometry(r * rr, 1),
              leafMats[(Math.abs(Math.floor(i)) + 2) % leafMats.length]);
            c.position.set(x + dx * r, y + dy * r, z + dz * r);
            c.rotation.set(i + dx, i * 2 + dz, dy);
            c.castShadow = true; c.receiveShadow = true; g.add(c);
          }
          return b;
        };
        // lawn: grass texture + very soft mowing stripes
        const yard = box(worldGroup, 34, .1, 26, texTint(grassTexture(), 0xffffff, .98, 13, 10), 0, -.16, 2);
        yard.castShadow = false;
        const stripeMat = new T.MeshStandardMaterial({ color: 0xcde6a8, transparent: true, opacity: .16, roughness: 1 });
        for (let x = -15.6; x < 17; x += 2.4)
          noCast(box(worldGroup, 1.2, .012, 25.6, stripeMat, x, -.104, 2));
        // grass tufts + tiny lawn flowers (instanced, cheap)
        {
          const tuft = new T.InstancedMesh(new T.ConeGeometry(.09, .26, 6), M(0xffffff, .95), 260);
          const dummy = new T.Object3D(), col = new T.Color();
          let placed = 0, guard = 0;
          while (placed < 260 && guard++ < 4000) {
            const x = -16 + rnd() * 32, z = -10.5 + rnd() * 25;
            if (Math.abs(x) < 8.7 && Math.abs(z) < 6.7) continue;          // house
            if (Math.abs(x - 2) < 1.25 && z > 6) continue;                 // main path
            if (x > -8.7 && x < -.5 && z > 7.3 && z < 12.1) continue;      // garden patch
            if (Math.abs(z - 9.7) < .75 && x > -1 && x < 3.4) continue;    // garden path
            dummy.position.set(x, -.02, z);
            dummy.rotation.set((rnd() - .5) * .35, rnd() * 6.3, (rnd() - .5) * .35);
            const sc = .7 + rnd() * .9; dummy.scale.set(sc, sc * (0.8 + rnd() * .7), sc);
            dummy.updateMatrix(); tuft.setMatrixAt(placed, dummy.matrix);
            tuft.setColorAt(placed, col.setHex([0x6da354, 0x8cbb6a, 0x5d9450, 0x95c473][placed % 4]));
            placed++;
          }
          tuft.count = placed; tuft.castShadow = false; tuft.receiveShadow = true;
          worldGroup.add(tuft);
        }
        // continuous stone path: door -> gate, with a branch to the garden
        const gravel = texTint(stoneTexture(), 0xe6dcc4, .97, 2, 7);
        noCast(box(worldGroup, 1.9, .05, 6.8, gravel, 2, -.085, 9.4));
        noCast(box(worldGroup, 3.4, .05, 1.15, texTint(stoneTexture(), 0xe6dcc4, .97, 4, 1.4), .35, -.085, 9.7));
        const stoneMat = texTint(stoneTexture(), 0xf2ead6, .95, 1, 1);
        for (let i = 0; i < 6; i++) {
          const st = noCast(cyl(worldGroup, .5, .56, .07, stoneMat, 2 + (i % 2 ? .34 : -.34), -.05, 6.9 + i * 1.08, 18));
          st.scale.z = .82;
        }
        for (let i = 0; i < 3; i++) {
          const st = noCast(cyl(worldGroup, .42, .48, .07, stoneMat, 1.15 - i * 1.05, -.05, 9.7 + (i % 2 ? .18 : -.18), 18));
          st.scale.z = .82;
        }
        // layered trees: tapered trunk, branches, 6 soft leaf layers, fruit
        const treeAt = (x, z, big = 1) => {
          const tree = new T.Group(); tree.position.set(x, 0, z); tree.scale.setScalar(big);
          cyl(tree, .18, .3, 2.0, texTint(woodTexture(), 0x8a6844, .92), 0, 1.0, 0);
          for (const [rx, rz, a] of [[.5, 0, .7], [-.5, .2, -.7], [.1, -.5, .25]]) {
            const br = cyl(tree, .05, .09, 1.15, M(0x6b4a2f, .92), rx * .55, 2.15, rz * .55);
            br.rotation.z = a; br.rotation.x = rz * .8;
          }
          leafBall(tree, 1.3, 0, 3.15, 0, x);
          leafBall(tree, .92, .88, 2.55, .3, x + 1);
          leafBall(tree, .85, -.88, 2.65, -.3, x + 2);
          leafBall(tree, .78, .25, 2.45, .85, x + 3);
          leafBall(tree, .72, -.3, 2.5, -.85, x + 4);
          leafBall(tree, .62, .1, 3.85, -.15, x + 5);
          for (const [fx, fy, fz] of [[.8, 2.9, .75], [-.9, 3.1, .55], [.15, 3.9, .65], [1.15, 2.5, -.2], [-.55, 2.45, .9]])
            noCast(sph(tree, .095, M(0xe8862e, .6), fx, fy, fz));
          worldGroup.add(tree);
        };
        treeAt(-10.5, 8); treeAt(11, 8.5, 1.12); treeAt(-11, -8); treeAt(11.5, -7); treeAt(10.4, 1, .92); treeAt(-10.8, -1.5, .95);
        // rounded bushes + hedge inside the fence (gate gap kept open)
        const bushAt = (x, z, r = .42, i = 0) => {
          leafBall(worldGroup, r, x, r * .72, z, i);
          leafBall(worldGroup, r * .68, x + r * .62, r * .55, z + r * .3, i + 2);
          if (i % 2 === 0) noCast(sph(worldGroup, .06, M([0xd95f76, 0xf2b134, 0xffffff][Math.abs(i) % 3], .75), x + r * .4, r * 1.28, z + r * .45));
        };
        for (let i = 0, x = -12.2; x <= 12.2; x += 1.15, i++)
          if (x < -.2 || x > 4.2) bushAt(x, 11.95, .4, i);
        for (let i = 0, z = -8; z <= 10.8; z += 1.5, i++) { bushAt(-12.35, z, .38, i + 1); bushAt(12.35, z, .38, i + 3); }
        bushAt(-9.2, 6.9, .5, 2); bushAt(9.3, 6.8, .5, 4); bushAt(8.9, -6.6, .46, 1); bushAt(-9.1, -6.7, .46, 5);
        // low picket fence with two rails, post caps and an open gate
        const fenceMat = texTint(woodTexture(), 0xf7efdc, .9, 1, 1);
        const picketRun = (x0, z0, x1, z1) => {
          const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(len / .55));
          const rotY = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
          for (let i = 0; i <= n; i++) {
            const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
            const p = box(worldGroup, .13, .8, .05, fenceMat, x, .4, z);
            p.rotation.y = rotY; p.castShadow = false;
            const tip = new T.Mesh(new T.ConeGeometry(.09, .17, 4), fenceMat);
            tip.position.set(x, .88, z); tip.rotation.y = Math.PI / 4; tip.castShadow = false; worldGroup.add(tip);
          }
          for (const ry of [.32, .6]) {
            const rail = box(worldGroup, len, .07, .04, fenceMat, (x0 + x1) / 2, ry, (z0 + z1) / 2);
            rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0); rail.castShadow = false;
          }
        };
        picketRun(-13, 12.6, .2, 12.6); picketRun(3.8, 12.6, 13, 12.6);
        picketRun(-13, 12.6, -13, -9); picketRun(13, 12.6, 13, -9); picketRun(-13, -9, 13, -9);
        for (const gx of [.2, 3.8]) {                                   // gate posts + caps
          box(worldGroup, .18, 1.05, .18, WOOD(), gx, .52, 12.6);
          noCast(sph(worldGroup, .13, M(0x2e7d74, .7), gx, 1.12, 12.6));
        }
        for (const [gx, dir] of [[.2, 1], [3.8, -1]]) {                 // gates swung open inward
          const gate = new T.Group(); gate.position.set(gx, 0, 12.6); gate.rotation.y = dir * -.85;
          for (let i = 0; i < 4; i++) box(gate, .13, .78, .05, fenceMat, dir * (.28 + i * .42), .4, 0).castShadow = false;
          for (const ry of [.3, .6]) box(gate, 1.7, .07, .04, fenceMat, dir * .88, ry, .02).castShadow = false;
          worldGroup.add(gate);
        }
        // mailbox by the gate
        {
          cyl(worldGroup, .05, .05, 1, WOOD(), 4.4, .5, 11.8);
          box(worldGroup, .62, .34, .4, M(0x2e7d74, .65), 4.4, 1.12, 11.8);
          const mailTop = cyl(worldGroup, .2, .2, .62, M(0x35907f, .65), 4.4, 1.29, 11.8);
          mailTop.rotation.z = Math.PI / 2;
          box(worldGroup, .05, .3, .05, M(0xc23b4e, .7), 4.75, 1.35, 11.8).castShadow = false;
        }
        // warm garden lanterns along the path and by the bench
        const lanternAt = (x, z) => {
          const g = new T.Group(); g.position.set(x, 0, z);
          cyl(g, .04, .06, .66, DARK(), 0, .33, 0);
          box(g, .24, .3, .24, new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .85, roughness: .45 }), 0, .82, 0).castShadow = false;
          const cap = new T.Mesh(new T.ConeGeometry(.24, .18, 4), M(0x3a3a3e, .8));
          cap.position.y = 1.06; cap.rotation.y = Math.PI / 4; cap.castShadow = false; g.add(cap);
          worldGroup.add(g);
        };
        for (const [x, z] of [[.55, 8.4], [3.5, 8.4], [.55, 11.3], [3.5, 11.3], [4.9, 10.4], [7.1, 10.4]]) lanternAt(x, z);
        // flower beds hugging the house walls (soil + layered leaves + blooms)
        for (const [x, z, w] of [[-4.5, 6.85, 6.4], [6.2, 6.85, 3.4], [-8.85, 0, 0], [8.85, 0, 0]]) {
          if (w) noCast(box(worldGroup, w, .2, .8, texTint(soilTexture(), 0xffffff, .98, 5, 1), x, .0, z));
          else noCast(box(worldGroup, .8, .2, 9, texTint(soilTexture(), 0xffffff, .98, 1, 7), x, .0, z));
          const n = w ? Math.floor(w / .55) : 14;
          for (let i = 0; i < n; i++) {
            const fx = w ? x - w / 2 + .3 + i * .55 : x + (i % 2 ? .14 : -.14), fz = w ? z + (i % 2 ? .14 : -.14) : -4 + i * .62;
            leafBall(worldGroup, .18, fx, .2, fz, i).castShadow = false;
            if (i % 2 === 0) {
              cyl(worldGroup, .014, .02, .2, GREEN(), fx + .07, .34, fz + .05).castShadow = false;
              noCast(sph(worldGroup, .07, M([0xd95f76, 0xf2b134, 0xffffff, 0xe8862e][i % 4], .7), fx + .07, .47, fz + .05));
            }
          }
        }
        // bench facing the house + A-frame swing, tidy on the right lawn
        {
          const bench = new T.Group(); bench.position.set(6.0, 0, 10.9); bench.rotation.y = Math.PI;
          for (const dz of [-.18, 0, .18]) box(bench, 1.9, .07, .15, WOOD(), 0, .47, dz);
          for (const dy of [.72, .94]) box(bench, 1.9, .14, .06, WOOD(), 0, dy, -.3);
          for (const sx of [-.82, .82]) {
            box(bench, .09, .47, .5, M(0x2e7d74, .6), sx, .24, 0);
            box(bench, .09, .62, .09, M(0x2e7d74, .6), sx, .72, -.3);
          }
          const cushion = sph(bench, .3, M(0xf2b134, .95), -.45, .56, 0); cushion.scale.set(1.25, .38, 1.1);
          worldGroup.add(bench);
          const swing = new T.Group(); swing.position.set(8.6, 0, 9.0); swing.rotation.y = -.5;
          for (const sx of [-1.05, 1.05]) for (const sz of [-.55, .55]) {
            const leg = cyl(swing, .045, .055, 2.35, WOOD(), sx, 1.12, sz * .62);
            leg.rotation.x = sz > 0 ? .42 : -.42;
          }
          const bar = cyl(swing, .05, .05, 2.5, WOOD(), 0, 2.28, 0); bar.rotation.z = Math.PI / 2;
          for (const sx of [-.34, .34]) cyl(swing, .016, .016, 1.55, M(0x8f979e, .4), sx, 1.5, 0).castShadow = false;
          box(swing, .92, .07, .4, WOOD(), 0, .68, 0);
          const seatCushion = sph(swing, .34, M(0xd95f76, .95), 0, .75, 0); seatCushion.scale.set(1.3, .32, .62);
          worldGroup.add(swing);
        }
        // dog house in the side yard
        {
          const kennel = new T.Group(); kennel.position.set(-10.6, 0, 3.4); kennel.rotation.y = .5;
          box(kennel, 1.15, .85, 1.05, texTint(woodTexture(), 0xc79a68, .9), 0, .43, 0);
          const roofL = box(kennel, 1.35, .07, .78, M(0xb84a3a, .85), 0, 1.05, -.3); roofL.rotation.x = .62;
          const roofR = box(kennel, 1.35, .07, .78, M(0xc25544, .85), 0, 1.05, .3); roofR.rotation.x = -.62;
          const door = cyl(kennel, .27, .27, .05, M(0x3a2c1c, .95), 0, .42, .53); door.rotation.x = Math.PI / 2;
          cyl(kennel, .17, .13, .09, M(0x2e7d74, .7), .75, .05, .55);
          worldGroup.add(kennel);
        }
      }
      if (isVenue) {
        floorZone(0, 0, 18, 12, venue.floor, venue.title);
        patternedFloor(0, 0, 17.8, 11.8, "living", 6, 4);
        const accent = M(venue.accent, .85), cream = CREAM(), wood = WOOD();
        outerWalls = [];
        const mk = (x, z, len, rot) => { const w = wallMesh(len, venue.wall); w.position.set(x, 0, z); w.rotation.y = rot; worldGroup.add(w); outerWalls.push(w); };
        mk(0, -6, 18, 0); mk(-9, 0, 12, Math.PI / 2); mk(9, 0, 12, Math.PI / 2);
        mk(-5.5, 6, 7, 0); mk(5.5, 6, 7, 0);
        box(worldGroup, 6, 1.05, 1, accent, 0, .53, -4.4);
        box(worldGroup, 6.3, .08, 1.2, cream, 0, 1.1, -4.4);
        for (const x of [-2.2, -1.1, 0, 1.1, 2.2])                        // counter display jars
          noCast(cyl(worldGroup, .11, .13, .3, M([0xd95f76, 0xf2b134, 0x2e7d74, 0xe8862e, 0x87b5c9][x + 2.2 | 0] || 0xd95f76, .55), x, 1.3, -4.55));
        windowUnit(-6.2, -5.88, 0, 2.2); windowUnit(6.2, -5.88, 0, 2.2);
        const art = model("painting");   // minimal abstract art
        art.position.set(0, .35, -5.82); worldGroup.add(art);
        for (const x of [-4.4, 0, 4.4]) {                                 // pendant lamps
          noCast(cyl(worldGroup, .018, .018, .85, DARK(), x, 2.95, .6));
          const shade = cyl(worldGroup, .13, .3, .3,
            new T.MeshStandardMaterial({ color: 0xffd9a1, emissive: 0xffb84d, emissiveIntensity: .55, roughness: .8 }), x, 2.42, .6);
          shade.castShadow = false;
        }
        const rug = model("rug_modern"); rug.position.set(0, 0, 3.4); worldGroup.add(rug);
        if (venueKey === "cafe") {
          for (const x of [-5.5, -2.5, 2.5, 5.5]) for (const z of [-1, 2.6]) {
            const t = model("dining_table"); t.position.set(x, 0, z); worldGroup.add(t);
          }
          const s = model("plant_big"); s.position.set(-2, 0, -5.2); worldGroup.add(s);
          const p = model("plant_big"); p.position.set(7.8, 0, 4.8); worldGroup.add(p);
          const board = model("painting"); board.position.set(-8.82, .3, .4); board.rotation.y = Math.PI / 2; worldGroup.add(board);
        } else if (venueKey === "library") {
          for (const z of [-2.6, .4, 3.2]) for (const x of [-7.8, 7.8]) {
            const sh = model("bookshelf"); sh.position.set(x, 0, z); sh.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; worldGroup.add(sh);
          }
          for (const x of [-3.4, 3.4]) { const t = model("dining_table"); t.position.set(x, 0, 1.4); worldGroup.add(t); }
          const rug2 = model("rug_modern"); rug2.position.set(0, 0, 1.4); worldGroup.add(rug2);
          const lamp = model("floor_lamp"); lamp.position.set(6.9, 0, 4.9); worldGroup.add(lamp);
        } else if (venueKey === "bank") {
          // ATM with screen, keypad buttons, card slot and cash slot
          const atm = new T.Group(); atm.position.set(-6.8, 0, -5.2); worldGroup.add(atm);
          box(atm, 1.05, 1.95, .55, M(0x147d74, .45), 0, .98, 0);
          box(atm, .92, 1.7, .06, M(0xe8f2f0, .4), 0, 1.02, .29);
          const scr = box(atm, .62, .46, .03, new T.MeshStandardMaterial({ color: 0x0e3a5c, emissive: 0x1d6da8, emissiveIntensity: .9, roughness: .3 }), -.08, 1.52, .34);
          scr.castShadow = false;
          for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
            box(atm, .1, .07, .03, M([0xffffff, 0xffd97a, 0x39d353][c], .5), -.26 + c * .17, 1.14 - r * .13, .34);
          box(atm, .05, .3, .03, M(0x2b2f36, .5), .36, 1.45, .34);        // card slot
          box(atm, .55, .09, .04, M(0x2b2f36, .5), -.05, .52, .34);       // cash slot
          box(atm, .4, .16, .02, M(0x9fd8a8, .7), -.05, .42, .36);        // banknotes
          // teller windows + queue rope + waiting chairs + safe
          for (const x of [-2.4, 0, 2.4]) {
            box(worldGroup, 1.7, 1.5, .05, new T.MeshPhysicalMaterial({ color: 0xbfe3f2, transparent: true, opacity: .4, roughness: .12 }), x, 1.9, -3.85).castShadow = false;
            box(worldGroup, .5, .3, .3, M(0x2b2f36, .5), x, 1.32, -4.3);
          }
          for (const x of [-3, 0, 3]) { cyl(worldGroup, .05, .07, .95, DARK(), x, .48, -1.6); sph(worldGroup, .09, M(0xd9a441, .35), x, 1.0, -1.6); }
          box(worldGroup, 6.1, .07, .07, M(0xb84a5e, .8), 0, .92, -1.6);
          for (const x of [-5, -3.6, 3.6, 5]) { const ch = model("dining_chair"); ch.position.set(x, 0, 3.6); ch.rotation.y = Math.PI; worldGroup.add(ch); }
          box(worldGroup, 1.3, 1.6, .8, M(0x3c4652, .4), 7.6, .8, -5);
          cyl(worldGroup, .26, .26, .08, M(0xd9a441, .35), 7.6, .95, -4.56).rotation.x = Math.PI / 2;
        } else if (venueKey === "pharmacy") {
          // medicine shelves with coloured boxes/bottles + green cross
          for (const x of [-7.9, 7.9]) for (const z of [-3, 0, 3]) {
            const sh = new T.Group(); sh.position.set(x, 0, z); sh.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; worldGroup.add(sh);
            box(sh, 2.4, 2.1, .4, cream, 0, 1.05, 0);
            const cols = [0xe85d75, 0x87b5c9, 0x9fd8a8, 0xffd97a, 0xc8a8e8, 0xffffff];
            for (const y of [.45, .95, 1.45, 1.9]) {
              box(sh, 2.3, .05, .44, wood, 0, y, .02);
              for (let i = 0; i < 8; i++) box(sh, .2, .3, .22, M(cols[(i + y * 3 | 0) % 6], .7), -1 + i * .29, y + .18, .08);
            }
          }
          box(worldGroup, .28, .95, .08, M(0x2e9e5b, .5), 0, 2.75, -5.8);
          box(worldGroup, .95, .28, .08, M(0x2e9e5b, .5), 0, 2.75, -5.8);
          for (const x of [-4, 4]) { const ch = model("dining_chair"); ch.position.set(x, 0, 3.8); worldGroup.add(ch); }
        } else if (venueKey === "gym") {
          // treadmills, bench press, dumbbell rack, mats, mirror wall
          for (const x of [-6.4, -4.2]) {
            const tm = new T.Group(); tm.position.set(x, 0, -3.4); worldGroup.add(tm);
            box(tm, .95, .16, 2.2, M(0x2b2f36, .7), 0, .22, 0);
            box(tm, .8, .05, 1.9, M(0x454b54, .9), 0, .32, .1);
            for (const sx of [-1, 1]) box(tm, .07, 1.05, .07, M(0x9aa4ae, .4), sx * .42, .8, -1.0);
            box(tm, .95, .42, .09, M(0x2b2f36, .5), 0, 1.42, -1.02);
            box(tm, .7, .26, .03, new T.MeshStandardMaterial({ color: 0x0e3a5c, emissive: 0x2e9db8, emissiveIntensity: .8 }), 0, 1.45, -.96).castShadow = false;
          }
          for (const x of [3.2, 5.8]) { // bench press with barbell
            box(worldGroup, .55, .14, 1.7, M(0xb84a2e, .8), x, .52, -3.2);
            for (const dz of [-.7, .7]) box(worldGroup, .45, .5, .1, DARK(), x, .25, -3.2 + dz);
            for (const sx of [-1, 1]) box(worldGroup, .08, 1.15, .08, M(0x9aa4ae, .4), x + sx * .55, .58, -3.85);
            const bar = cyl(worldGroup, .035, .035, 2.1, M(0x9aa4ae, .3), x, 1.18, -3.85); bar.rotation.z = Math.PI / 2;
            for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
              const plate = cyl(worldGroup, .34 - i * .05, .34 - i * .05, .07, M(0x2b2f36, .6), x + sx * (.78 + i * .09), 1.18, -3.85);
              plate.rotation.z = Math.PI / 2;
            }
          }
          const rack = new T.Group(); rack.position.set(7.9, 0, .6); rack.rotation.y = -Math.PI / 2; worldGroup.add(rack);
          box(rack, 3.2, .12, .55, DARK(), 0, .45, 0); box(rack, 3.2, .12, .55, DARK(), 0, .95, 0);
          for (let i = 0; i < 6; i++) for (const y of [.62, 1.12]) {
            const db = new T.Group(); db.position.set(-1.35 + i * .54, y, 0); rack.add(db);
            const hnd = cyl(db, .03, .03, .34, M(0x9aa4ae, .3), 0, 0, 0); hnd.rotation.z = Math.PI / 2;
            for (const sx of [-1, 1]) sph(db, .11 + i * .012, M(0x2b2f36, .55), sx * .19, 0, 0);
          }
          for (const [x, z, c] of [[-4, 2.8, 0x87b5c9], [-1, 3.4, 0xe85d75], [2.4, 3, 0x9fd8a8]])
            box(worldGroup, 1.7, .05, .75, M(c, .95), x, .04, z);
          const mirror = box(worldGroup, 7, 1.9, .05, new T.MeshPhysicalMaterial({ color: 0xcfe8f2, roughness: .05, metalness: .4, envMapIntensity: 1.3 }), 0, 1.65, 5.85);
          mirror.castShadow = false;
          for (const x of [-6.8, 6.8]) sph(worldGroup, .42, M([0xe85d75, 0x2e9db8][x > 0 ? 1 : 0], .6), x, .42, 4.6);
        } else if (venueKey === "school") {
          // blackboard with chalk writing, teacher desk, pupil desks, flag
          box(worldGroup, 5.4, 1.9, .08, M(0x2e5a4a, .9), 0, 1.95, -5.82);
          box(worldGroup, 5.6, .1, .12, wood, 0, 2.95, -5.82); box(worldGroup, 5.6, .1, .16, wood, 0, .95, -5.8);
          for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++)
            box(worldGroup, .42, .045, .02, M(0xffffff, .9), -2.1 + i * .7, 2.5 - r * .45, -5.76).castShadow = false;
          box(worldGroup, 1.9, .78, .8, wood, 0, .39, -4.2);
          for (const x of [-5.6, -3.4, -1.2, 1.2, 3.4, 5.6]) for (const z of [-1.6, .6, 2.8]) {
            box(worldGroup, .95, .07, .6, M(0xe8d9b8, .85), x, .68, z);
            for (const dx of [-.4, .4]) for (const dz of [-.22, .22]) box(worldGroup, .05, .68, .05, DARK(), x + dx, .34, z + dz);
            const ch = model("dining_chair"); ch.position.set(x, 0, z + .72); ch.rotation.y = Math.PI; ch.scale.setScalar(.82); worldGroup.add(ch);
            box(worldGroup, .34, .05, .26, M([0xe85d75, 0x87b5c9, 0xffd97a][(x + z) % 3 < 0 ? 0 : 1], .8), x + .15, .75, z);
          }
          cyl(worldGroup, .035, .045, 3.2, DARK(), 7.8, 1.6, -5.2);
          box(worldGroup, .95, .55, .03, M(0x2e9e5b, .8), 8.3, 2.85, -5.2);
          box(worldGroup, .95, .18, .035, cream, 8.3, 2.85, -5.2);
          box(worldGroup, .95, .18, .03, M(0xd63a3a, .8), 8.3, 2.66, -5.2);
        } else if (venueKey === "municipality") {
          for (const x of [-5.5, 0, 5.5]) {
            box(worldGroup, 2.6, .85, .9, wood, x, .43, -3.6);
            box(worldGroup, .62, .42, .04, DARK(), x - .5, 1.2, -3.8);
            const ch = model("dining_chair"); ch.position.set(x + .7, 0, -3.4); worldGroup.add(ch);
          }
          const map = model("painting"); map.position.set(0, .5, -5.82); map.scale.setScalar(1.7); worldGroup.add(map);
          for (const x of [-4.5, -3, 3, 4.5]) { const ch = model("dining_chair"); ch.position.set(x, 0, 2.8); ch.rotation.y = Math.PI; worldGroup.add(ch); }
          const plant = model("plant_big"); plant.position.set(7.8, 0, 4.6); worldGroup.add(plant);
        } else if (venueKey === "market") {
          const stall = model("market_stall"); stall.position.set(0, 0, 4.4); stall.rotation.y = Math.PI;
          stall.scale.setScalar(1.25); worldGroup.add(stall);
          for (const x of [-5.5, 5.5]) {                                 // picnic tables
            box(worldGroup, 2.0, .08, .9, cream, x, .76, 4.6);
            for (const dz of [-.72, .72]) box(worldGroup, 2.0, .07, .34, wood, x, .46, 4.6 + dz);
            for (const dx of [-.85, .85]) box(worldGroup, .08, .76, .8, wood, x + dx, .38, 4.6);
          }
          for (const x of [-3.4, 3.4]) {                                 // string-light poles
            cyl(worldGroup, .035, .045, 2.6, M(0x5b4632, .8), x, 1.3, 3.2);
            noCast(sph(worldGroup, .07, new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .9 }), x, 2.62, 3.2));
          }
          const fruit = [0xe8734a, 0xf2b84b, 0xc22e35, 0x7ab648, 0xc86dd7, 0xf7e3a8];
          for (const x of [-6, -3.6, 3.6, 6]) for (const z of [-2.2, .6, 3.2]) {
            box(worldGroup, 1.9, .75, 1.1, wood, x, .38, z);
            for (let i = 0; i < 8; i++)
              sph(worldGroup, .14, M(fruit[(i + x + z) % 6 < 0 ? 0 : (i + Math.abs(x)) % 6], .6), x - .7 + (i % 4) * .46, .88, z - .25 + Math.floor(i / 4) * .5);
            const awn = box(worldGroup, 2.1, .06, 1.3, M(fruit[Math.abs(x) % 6], .85), x, 2.05, z); awn.rotation.x = .18;
            for (const dx of [-.95, .95]) cyl(worldGroup, .035, .035, 2.0, DARK(), x + dx, 1.0, z + .5);
          }
        } else if (venueKey === "garage") {
          // car on lift, tool wall, tyre stack
          const carG = new T.Group(); carG.position.set(-3.4, .85, -2.6); carG.rotation.y = .12; worldGroup.add(carG);
          box(carG, 1.75, .55, 4.0, M(0xb83a3a, .35), 0, .45, 0);
          box(carG, 1.55, .55, 2.0, M(0x9fd2e8, .2), 0, .95, -.2);
          for (const sx of [-1, 1]) for (const zz of [1.35, -1.35]) {
            const w = cyl(carG, .36, .36, .24, M(0x1c1e22, .9), sx * .85, .05, zz); w.rotation.z = Math.PI / 2;
          }
          for (const sx of [-1, 1]) box(worldGroup, .28, 2.0, .28, M(0xd9a441, .6), -3.4 + sx * 1.25, 1.0, -2.6);
          box(worldGroup, 3.6, 1.7, .12, M(0x8a97a3, .7), 4.6, 1.55, -5.8);
          for (let i = 0; i < 8; i++) box(worldGroup, .09, .55, .05, M([0xd63a3a, 0x2e6da8, 0xf2b84b][i % 3], .6), 3.2 + i * .4, 1.6, -5.7);
          for (let i = 0; i < 4; i++) {
            const t = new T.Mesh(new T.TorusGeometry(.34, .13, 10, 22), M(0x1c1e22, .92));
            t.position.set(7.6, .2 + i * .27, 3.6); t.rotation.x = Math.PI / 2; t.castShadow = true; worldGroup.add(t);
          }
          box(worldGroup, .9, .55, .55, M(0xc22e35, .55), 2.2, .28, -4.6);
        } else if (venueKey === "icecream") {
          for (const x of [-5.2, -2.6, 2.6, 5.2]) for (const z of [.4, 3.2]) {
            cyl(worldGroup, .55, .55, .06, cream, x, .74, z);
            cyl(worldGroup, .04, .04, .72, DARK(), x, .37, z);
            const ch = model("dining_chair"); ch.position.set(x + .85, 0, z); ch.rotation.y = -Math.PI / 2; worldGroup.add(ch);
            cyl(worldGroup, .03, .09, .24, M(0xd9a86a, .85), x, .9, z);
            sph(worldGroup, .12, M([0xf7c8d8, 0xfff3c4, 0xbfe3c8][Math.abs(x) % 3], .6), x, 1.08, z);
          }
          for (let i = 0; i < 6; i++) {
            cyl(worldGroup, .3, .3, .22, M([0xf7c8d8, 0xfff3c4, 0xbfe3c8, 0xc8a87e, 0xe85d75, 0xffffff][i], .6), -2.5 + i * 1.0, 1.28, -4.4);
          }
        } else if (venueKey === "shop") {
          for (const x of [-6, -3, 3, 6]) for (const z of [-2, 1.2]) {
            const item = model(["sofa3", "armchair", "dining_table", "plant_big", "television", "bookshelf", "floor_lamp", "rug_modern"][(Math.abs(x) + z * 2) % 8]);
            item.position.set(x, 0, z); worldGroup.add(item);
          }
        } else { // hospital
          for (const x of [-6, 6]) for (const z of [-2.4, .8, 4]) {
            const bed = model("bed_single"); bed.position.set(x, 0, z); bed.rotation.y = Math.PI / 2; worldGroup.add(bed);
          }
          box(worldGroup, .28, .95, .08, M(0xd63a3a, .5), 0, 2.75, -5.8);
          box(worldGroup, .95, .28, .08, M(0xd63a3a, .5), 0, 2.75, -5.8);
          const plant = model("plant"); plant.position.set(-7.8, 0, 4.8); worldGroup.add(plant);
          const clockM = model("clock"); clockM.position.set(8.82, -.15, .4); clockM.rotation.y = -Math.PI / 2; worldGroup.add(clockM);
        }
        return;
      }
      // ---- home: patterned floors per room ----
      floorZone(3.25, 0, 9.5, 12, 0xdec39e, "پذیرایی");
      floorZone(-4.75, -3.5, 6.5, 5, 0xe9e4d8, "آشپزخانه");
      floorZone(-4.75, 2.5, 6.5, 7, 0xd8bd97, "اتاق خواب");
      floorZone(6.75, -4.25, 2.5, 3.5, 0xe4e8e6, "حمام");
      patternedFloor(3.25, 0, 9.44, 11.94, "living", 5, 6);
      patternedFloor(-4.75, -3.5, 6.44, 4.94, "kitchen", 4, 3);
      patternedFloor(-4.75, 2.5, 6.44, 6.94, "bedroom", 4, 4);
      patternedFloor(6.75, -4.25, 2.44, 3.44, "bath", 2, 3);
      // stone foundation slab under the house
      noCast(box(worldGroup, 16.7, .22, 12.7, texTint(stoneTexture(), 0xcbbfa4, .95, 9, 7), 0, -.12, 0));
      outerWalls = [];
      const mk = (x, z, len, rot, front = false) => {
        const w = wallMesh(len); w.position.set(x, 0, z); w.rotation.y = rot;
        w.userData.front = front; worldGroup.add(w); outerWalls.push(w); return w;
      };
      mk(-6, -6, 4, 0); mk(0, -6, 3, 0); mk(6, -6, 4, 0);               // back wall, window gaps
      windowUnit(-3, -6, 0); windowUnit(3, -6, 0);
      mk(-8, 0, 12, Math.PI / 2).userData.side = "west";
      mk(8, 0, 12, Math.PI / 2).userData.side = "east";
      windowUnit(-7.88, 4.4, Math.PI / 2, 2);                            // bedroom side window
      windowUnit(7.88, 4.9, -Math.PI / 2, 2);                            // living side window
      mk(-6.7, 6, 2.6, 0, true); mk(-0.9, 6, 3.8, 0, true);             // front: window gaps + door gap x in [1,3]
      mk(3.6, 6, 1.2, 0, true); mk(7.4, 6, 1.2, 0, true);
      windowUnit(-4.1, 6, Math.PI); windowUnit(5.5, 6, Math.PI);        // yard visible from inside
      box(worldGroup, 2, .08, .5, M(0x9b785e, .75), 2, .04, 6);          // threshold
      // open front door with a round window, porch roof and steps
      {
        const doorG = new T.Group(); doorG.position.set(1.02, 0, 6); doorG.rotation.y = -.85;
        box(doorG, .96, 2.15, .07, M(0x2b2b2e, .6), .48, 1.08, 0);   // matte charcoal door
        const porthole = cyl(doorG, .2, .2, .09, M(0xbfe3f2, .2), .48, 1.55, 0);
        porthole.rotation.x = Math.PI / 2; porthole.castShadow = false;
        noCast(sph(doorG, .05, M(0xd9a441, .4), .86, 1.05, .07));
        noCast(box(doorG, .7, .8, .03, M(0x3a3a3e, .65), .48, .55, .045));
        worldGroup.add(doorG);
        const porch = box(worldGroup, 3.4, .09, 1.7, texTint(shingleTexture(), 0xffffff, .85, 4, 2), 2, 2.62, 6.95);
        porch.rotation.x = .3; porch.name = "emaRoofCutaway"; porch.visible = false;
        const fascia = box(worldGroup, 3.5, .14, .07, M(0xf7efdc, .9), 2, 2.38, 7.72); fascia.castShadow = false;
        fascia.name = "emaRoofCutaway"; fascia.visible = false;
        for (const x of [.55, 3.45]) cyl(worldGroup, .06, .07, 2.35, M(0xf3ead9, .9), x, 1.18, 7.6);
        box(worldGroup, 3.1, .13, 1.75, texTint(woodTexture(), 0xc9a06e, .85, 4, 2), 2, .045, 6.85);  // deck into the path
        box(worldGroup, 2.2, .12, .55, texTint(stoneTexture(), 0xe8dfca, .92, 3, 1), 2, .02, 7.95);
        for (const x of [.72, 3.28]) {                                  // planters flanking the door
          cyl(worldGroup, .24, .18, .42, M(0xb56545, .9), x, .32, 6.55);
          sph(worldGroup, .3, M(0x4c9455, .95), x, .68, 6.55).scale.y = .85;
          noCast(sph(worldGroup, .07, M(0xd95f76, .75), x + .14, .86, 6.68));
          noCast(sph(worldGroup, .06, M(0xf2b134, .75), x - .15, .82, 6.46));
        }
        cyl(worldGroup, .015, .015, .3, DARK(), 2, 2.32, 7.45).castShadow = false;   // hanging lantern
        noCast(sph(worldGroup, .11, new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .95, roughness: .4 }), 2, 2.1, 7.45));
        noCast(sph(worldGroup, .09, new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .9, roughness: .4 }), 3.3, 2.15, 6.25));
        noCast(box(worldGroup, 1.5, .025, .85, M(0xd9d0bc, .97), 2, .02, 5.35)); // plain linen doormat
      }
      // entry: shoe rack + umbrella stand
      {
        const rack = new T.Group(); rack.position.set(-.15, 0, 5.6);
        for (const y of [.14, .48]) box(rack, 1.15, .05, .34, WOOD(), 0, y, 0);
        for (const x of [-.52, .52]) box(rack, .05, .62, .32, WOOD(), x, .31, 0);
        const shoeCols = [0xc23b4e, 0x2e5f8a, 0xf2b134, 0x2e7d74];
        shoeCols.forEach((c, i) => {
          const shoe = sph(rack, .11, M(c, .75), -.36 + (i % 2) * .62, i < 2 ? .22 : .56, .02);
          shoe.scale.set(.8, .5, 1.5); shoe.castShadow = false;
        });
        worldGroup.add(rack);
        cyl(worldGroup, .17, .14, .55, M(0x2e5f8a, .7), 3.85, .28, 5.62);
        for (const [dx, c] of [[-.05, 0xc23b4e], [.07, 0xf2b134]]) {
          const umb = new T.Mesh(new T.ConeGeometry(.09, .75, 12), M(c, .85));
          umb.position.set(3.85 + dx, .85, 5.62); umb.rotation.z = dx * 2.2; worldGroup.add(umb);
        }
      }
      // ---- kitchen: tile backsplash, wall cabinets, hood, hanging pans ----
      {
        const tileTex = tileWallTexture("kitchen").clone();
        tileTex.wrapS = tileTex.wrapT = T.RepeatWrapping; tileTex.repeat.set(6, 1); tileTex.needsUpdate = true;
        plane(worldGroup, 6.3, .95, texMat(tileTex, .65), -4.75, 1.42, -5.89);
        for (const x of [-7.05, -3.15]) {                               // matte handleless wall cabinets
          box(worldGroup, 1.55, .95, .38, M(0x232326, .62), x, 2.28, -5.72);
          for (const dx of [-.39, .39])
            noCast(box(worldGroup, .72, .86, .025, M(0x2e2e33, .6), x + dx, 2.28, -5.52));
          noCast(box(worldGroup, 1.45, .035, .05,
            new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .9, roughness: .5 }), x, 1.79, -5.58));
        }
        const hood = box(worldGroup, 1.05, .14, .72, METAL(), -5.6, 2.02, -5.55); // range hood
        box(worldGroup, .72, .5, .5, M(0xb9c2cb, .45), -5.6, 2.32, -5.68);
        box(worldGroup, .4, .75, .34, M(0xaab6bf, .5), -5.6, 2.9, -5.78);
        const rail = cyl(worldGroup, .02, .02, 1.7, METAL(), -2.1, 1.78, -5.8);
        rail.rotation.z = Math.PI / 2; noCast(rail);
        for (const [x, c] of [[-2.7, 0x8a5a3b], [-2.15, 0x3c434c], [-1.6, 0xb56545]]) {
          const pan = cyl(worldGroup, .17, .15, .045, M(c, .55), x, 1.48, -5.8);
          pan.rotation.x = Math.PI / 2; noCast(pan);
          noCast(box(worldGroup, .045, .22, .03, DARK(), x, 1.72, -5.8));
        }
        noCast(box(worldGroup, 3.6, .025, 1.05, M(0xe9e2d2, .97), -4.7, .02, -3.55)); // plain runner
        // kitchen island is a real placeable model (kitchen_island);
        // wall cabinets go matte black to match the U-shaped kitchen
        cyl(worldGroup, .2, .17, .52, M(0x9b968c, .8), -1.95, .27, -5.45); // bin
        noCast(cyl(worldGroup, .21, .21, .05, M(0x2b2b2e, .7), -1.95, .55, -5.45));
      }
      // ---- bathroom: wall tiles, towels, bath mat, laundry ----
      {
        const tileTex = tileWallTexture("bath").clone();
        tileTex.wrapS = tileTex.wrapT = T.RepeatWrapping; tileTex.repeat.set(3, 2); tileTex.needsUpdate = true;
        plane(worldGroup, 2.44, 1.9, texMat(tileTex, .6), 6.75, 1.35, -5.89);
        plane(worldGroup, 3.44, 1.9, texMat(tileTex, .6), 7.89, 1.35, -4.25, 0, -Math.PI / 2);
        const rail = cyl(worldGroup, .02, .02, 1.1, METAL(), 6.1, 1.62, -5.8);
        rail.rotation.z = Math.PI / 2; noCast(rail);
        for (const [x, c] of [[5.85, 0xe9e2d2], [6.35, 0x8fae94]]) {
          noCast(box(worldGroup, .4, .72, .035, M(c, .98), x, 1.24, -5.78));
          noCast(box(worldGroup, .4, .09, .04, M(0xffffff, .98), x, .95, -5.78));
        }
        noCast(box(worldGroup, 1.5, .025, .62, M(0xf0ead9, .97), 6.75, .02, -4.35)); // plain bath mat
        cyl(worldGroup, .27, .22, .5, M(0xe8d9b0, .9), 5.85, .26, -5.5);
        noCast(sph(worldGroup, .2, M(0xe9e2d2, .98), 5.85, .54, -5.5)).scale.y = .6;
        noCast(box(worldGroup, .7, .045, .22, WOOD(), 7.55, 1.95, -5.8));   // shelf
        noCast(cyl(worldGroup, .08, .065, .13, M(0xb56545, .9), 7.4, 2.04, -5.8));
        noCast(sph(worldGroup, .13, GREEN(), 7.4, 2.2, -5.8));
        for (const [x, c] of [[7.62, 0xd95f76], [7.76, 0x2e7d74]])
          noCast(cyl(worldGroup, .04, .045, .17, M(c, .55), x, 2.06, -5.8));
      }
      // ---- living: oak-slat accent wall, linear LED cove, sconces ----
      {
        noCast(box(worldGroup, 3.6, 2.9, .06, M(0xe9e2d2, .94), 2.6, 1.45, -5.92));
        for (let i = 0; i < 13; i++)
          noCast(box(worldGroup, .09, 2.9, .05, M(0xc8a87e, .75), 1.0 + i * .27, 1.45, -5.87));
        const led = noCast(box(worldGroup, 3.6, .035, .035,
          new T.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd9a1, emissiveIntensity: 1.1, roughness: .4 }), 2.6, 2.94, -5.84));
        led.castShadow = false;
        const led2 = noCast(box(worldGroup, 9.2, .03, .03,
          new T.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd9a1, emissiveIntensity: .9, roughness: .4 }), 3.25, 3.06, -5.86));
        led2.castShadow = false;
      }
      // living decor that always reads: art, plants, pendant warmth
      for (const [x, c] of [[.1, 0x8fae94], [5.1, 0xd9cdb4]]) {
        noCast(box(worldGroup, 1.05, 1.3, .06, M(0x2b2b2e, .6), x, 1.85, -5.9));
        noCast(box(worldGroup, .9, 1.15, .03, M(c, .95), x, 1.85, -5.86));
        noCast(sph(worldGroup, .2, M(0xf2b134, .8), x, 2.05, -5.83)).scale.z = .25;
      }
      for (const [x, z] of [[-.9, -5.2], [7.4, 5.3], [-7.4, 5.4]]) {
        cyl(worldGroup, .26, .2, .5, M(0xb56545, .9), x, .25, z);
        sph(worldGroup, .42, M(0x4c9455, .95), x, .82, z).scale.y = .9;
        sph(worldGroup, .3, M(0x5da354, .95), x + .28, .66, z + .12);
      }
      for (const x of [1.2, 4.0]) {
        noCast(cyl(worldGroup, .015, .015, .8, DARK(), x, 3.0, 1.6)).castShadow = false;
        const shade = cyl(worldGroup, .14, .3, .3,
          new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffb84d, emissiveIntensity: .6, roughness: .8 }), x, 2.5, 1.6);
        shade.castShadow = false;
      }
      for (const x of [-.2, 6.9]) {
        noCast(box(worldGroup, .16, .34, .05, M(0x2b2b2e, .5), x, 2.1, -5.88));
        const shade = cyl(worldGroup, .09, .17, .22,
          new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .65, roughness: .8 }), x, 2.14, -5.72);
        shade.castShadow = false;
      }
      {
        noCast(box(worldGroup, 1.9, .62, .14, M(0xf4f6f7, .7), 3, .45, -5.8)); // radiator
        for (let i = 0; i < 9; i++) noCast(box(worldGroup, .07, .54, .05, M(0xd7dde3, .7), 2.2 + i * .2, .45, -5.71));
      }
      for (const [x, z, c] of [[.55, 3.5, 0xd9cdb4], [4.85, .15, 0x8fae94]]) {
        const pouf = sph(worldGroup, .42, M(c, .98), x, .3, z);
        pouf.scale.set(1, .72, 1);
        noCast(sph(worldGroup, .05, M(0xf3ead9, .9), x, .6, z));
      }
      // ---- bedroom: toy box, star decals, reading nook cushion ----
      {
        box(worldGroup, 1.05, .52, .55, M(0xe8e2d4, .85), -6.95, .27, 5.35);
        box(worldGroup, 1.12, .07, .6, M(0xc8a87e, .85), -6.95, .56, 5.35);
        for (const [x, c] of [[-7.25, 0xc23b4e], [-6.95, 0x7cb342], [-6.65, 0xd95f76]])
          noCast(sph(worldGroup, .13, M(c, .7), x, .68, 5.35));
        for (let i = 0; i < 8; i++) {
          const star = sph(worldGroup, .055,
            new T.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc46b, emissiveIntensity: .7, roughness: .6 }),
            -7.88, 2.05 + (i % 3) * .32, 1.6 + i * .34);
          star.scale.x = .35; star.castShadow = false;
        }
        const cushionSeat = sph(worldGroup, .5, M(0xd9cdb4, .98), -2.35, .28, 4.35);
        cushionSeat.scale.set(1, .55, 1);
      }
      // ---- pitched suburban roof, fully cut away in plan view so the
      // interior is always visible (Sims cutaway); shown in third person
      const roofGroup = new T.Group(); roofGroup.name = "emaRoofCutaway";
      roofGroup.visible = false; worldGroup.add(roofGroup);
      for (const x of [-8, 8]) box(roofGroup, .22, .22, 12.4, WOOD(), x, 3.25, 0);
      for (const z of [-6, 6]) box(roofGroup, 16.4, .22, .22, WOOD(), 0, 3.25, z);
      const ridge = cyl(roofGroup, .13, .13, 16.6, M(0x3a3a3e, .8), 0, 4.62, 0, 14);
      ridge.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        const shape = new T.Shape();
        shape.moveTo(-6.1, 3.18); shape.lineTo(6.1, 3.18); shape.lineTo(0, 4.62); shape.closePath();
        const gable = new T.Mesh(new T.ShapeGeometry(shape),
          new T.MeshStandardMaterial({ color: 0xf3e3cf, roughness: .92, side: T.DoubleSide }));
        gable.rotation.y = Math.PI / 2; gable.position.x = s * 8.02;
        gable.castShadow = true; roofGroup.add(gable);
        const attic = cyl(roofGroup, .34, .34, .08, M(0xbfe3f2, .25), s * 8.06, 3.85, 0, 22);
        attic.rotation.z = Math.PI / 2; attic.castShadow = false;
        const atticRing = new T.Mesh(new T.TorusGeometry(.36, .045, 8, 24), M(0xffffff, .85));
        atticRing.position.set(s * 8.08, 3.85, 0); atticRing.rotation.y = Math.PI / 2; roofGroup.add(atticRing);
        for (const e of [-1, 1]) {                                      // gable rafter edges
          const rafter = box(roofGroup, .14, .16, 6.9, M(0x4a4a4e, .82), s * 8.05, 3.9, e * 3.02);
          rafter.rotation.x = e * .235;
        }
      }
      for (const e of [-1, 1]) {                                        // eave strips + shingle lines
        const eave = box(roofGroup, 16.7, .09, 1.55, texTint(shingleTexture(), 0xffffff, .85, 14, 1.4), 0, 3.32, e * 6.62);
        const fascia = box(roofGroup, 16.7, .16, .08, M(0xf7efdc, .9), 0, 3.16, e * 7.34); fascia.castShadow = false;
        eave.rotation.x = e * .235;
        for (let i = 0; i < 3; i++) {
          const line = box(roofGroup, 16.7, .035, .09, M(0x3a3a3e, .88), 0, 3.42 - i * .11, e * (6.25 + i * .42));
          line.rotation.x = e * .235; line.castShadow = false;
        }
        const gutter = cyl(roofGroup, .07, .07, 16.7, M(0xe8edf0, .6), 0, 3.08, e * 7.32, 12);
        gutter.rotation.z = Math.PI / 2; gutter.castShadow = false;
      }
      { // chimney with soft smoke puffs
        box(roofGroup, .62, 1.5, .62, M(0xa85a48, .92), -6, 3.9, -5.6);
        box(roofGroup, .78, .14, .78, M(0x8a4a3a, .9), -6, 4.68, -5.6);
        for (let i = 0; i < 3; i++) {
          const puff = sph(roofGroup, .17 + i * .07,
            new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .65 - i * .15, roughness: 1 }),
            -6 + i * .14, 4.95 + i * .3, -5.6);
          puff.castShadow = false;
        }
      }
      // string lights under the front eave
      for (let x = -7.2; x <= 7.2; x += .9) {
        const sag = Math.abs(Math.sin(x * 1.4)) * .16;
        noCast(sph(roofGroup, .055,
          new T.MeshStandardMaterial({ color: 0xffe6ae, emissive: 0xffc46b, emissiveIntensity: .9, roughness: .4 }),
          x, 3.02 - sag, 6.35));
      }
    }

    const EXPAND_COSTS = [300, 450, 600];
    let annexGroup = null;
    function buildAnnex() {
      if (annexGroup) {
        worldGroup.remove(annexGroup); annexGroup = null;
        outerWalls = outerWalls.filter((w) => !w.userData.annex);
      }
      for (const tag of labels.querySelectorAll(".simsAnnexTag")) tag.remove();
      const e = home.expansion || 0;
      for (const w of outerWalls) {
        if (w.userData.side === "east") w.visible = e < 1;
        if (w.userData.side === "west") w.visible = e < 2;
      }
      root.dataset.expansion = String(e);
      if (isVenue || e < 1) return;
      annexGroup = new T.Group(); worldGroup.add(annexGroup);
      const room = (cx, cz, w, d, label, color) => {
        const f = box(annexGroup, w, .12, d, M(color, .92), cx, -.06, cz);
        f.castShadow = false;
        void label; // no annex sentence over the room
        const seg = (x, z, len, rot) => {
          const m = wallMesh(len); m.position.set(x, 0, z); m.rotation.y = rot;
          m.userData.annex = true; annexGroup.add(m); outerWalls.push(m);
        };
        return seg;
      };
      if (e >= 1) { // east annex: new room x[8,12] z[-3,3], door gap on shared side
        const seg = room(10, 0, 4, 6, "اتاق تازه 🌿", 0xcbb490);
        seg(12, 0, 6, Math.PI / 2); seg(10, -3, 4, 0); seg(10, 3, 4, 0);
        seg(8, -4.5, 3, Math.PI / 2); seg(8, 4.5, 3, Math.PI / 2);
        const rug = model("kilim_rug"); rug.position.set(10, 0, 0); annexGroup.add(rug);
        const plant = model("plant_big"); plant.position.set(11.3, 0, -2.2); annexGroup.add(plant);
      }
      if (e >= 2) { // west annex
        const seg = room(-10, 0, 4, 6, "اتاق بازی 🎮", 0xb7c4a8);
        seg(-12, 0, 6, Math.PI / 2); seg(-10, -3, 4, 0); seg(-10, 3, 4, 0);
        seg(-8, -4.5, 3, Math.PI / 2); seg(-8, 4.5, 3, Math.PI / 2);
        const shelf = model("bookshelf"); shelf.position.set(-11.4, 0, 0); shelf.rotation.y = Math.PI / 2; annexGroup.add(shelf);
      }
      if (e >= 3) { // north annex
        const seg = room(0, -7.75, 8, 3.5, "گلخانه 🌸", 0xa9c8a0);
        seg(0, -9.5, 8, 0); seg(-4, -7.75, 3.5, Math.PI / 2); seg(4, -7.75, 3.5, Math.PI / 2);
        const plant = model("plant"); plant.position.set(-3, 0, -8.6); annexGroup.add(plant);
        const plant2 = model("plant_big"); plant2.position.set(3, 0, -8.6); annexGroup.add(plant2);
      }
      applyWallHeights(true);
    }
    function expandHome() {
      const e = home.expansion || 0;
      if (e >= 3) { toast("خانه به بزرگ‌ترین اندازه‌اش رسیده 🏠"); return; }
      const cost = EXPAND_COSTS[e];
      if (!wallet.spend(cost)) {
        toast("برای بزرگ کردن خانه " + fa(cost) + " کردیت محلی لازم است؛ مأموریت، درس یا تحقیق انجام بده. 🪙");
        return;
      }
      home.expansion = e + 1;
      buildAnnex(); save(); refreshWallet(); renderBuildBar();
      toast("🏠 خانه بزرگ‌تر شد! اتاق تازه اضافه شد.");
      sayMine("خونه‌مون بزرگ‌تر شد!");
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
      const target = wallsUp || cameraMode === "third" ? 3.1 : 1.18;
      const frontTarget = cameraMode === "plan" ? .52 : 1.05;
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
      worldGroup.traverse((o) => {
        if (o.userData.windowGlass) o.visible = wallsUp || cameraMode === "third";
        if (o.name === "emaRoofCutaway") o.visible = wallsUp || cameraMode === "third";
      });
    }
    function rebuildItems() {
      for (const [, mesh] of itemMeshes) worldGroup.remove(mesh);
      itemMeshes.clear();
      if (isVenue) return;
      for (const p of home.placements) {
        const mesh = model(p.key);
        mesh.scale.set(1.18 / HS, 1.06, 1.18 / HS); // furniture reads at house scale
        mesh.position.set(p.x, 0, p.z);
        mesh.rotation.y = (p.rot || 0) * Math.PI / 180;
        mesh.userData.placementId = p.id;
        mesh.traverse((o) => { o.userData.placementId = p.id; });
        worldGroup.add(mesh);
        itemMeshes.set(p.id, mesh);
      }
    }

    /* ----- avatar + plumbob + family ----- */
    // the player is the character built in the character creator,
    // scaled by the child's current age (city-age.js)
    const creator = creatorLook();
    let playerAge = ageInfo();
    const playerScale = () => playerAge.scale * (creator.heightFactor || 1);
    const avatar = character(creator.look);
    avatar.scale.setScalar(playerScale());
    avatar.position.set(isVenue ? 0 : 2 * HS, 0, 4.6 * HS);
    scene.add(avatar);
    const plumbob = new T.Mesh(new T.OctahedronGeometry(.17),
      new T.MeshStandardMaterial({ color: 0x39d353, emissive: 0x1d9e42, emissiveIntensity: .8, roughness: .25 }));
    plumbob.scale.y = 1.7; scene.add(plumbob);
    const avatarState = { x: avatar.position.x, z: avatar.position.z, angle: Math.PI, phase: 0, speed: 0, target: null, action: null };
    const npcs = [];
    function addNpc(def) {
      const mesh = character(def.look || {});
      mesh.position.set(def.x * HS, 0, def.z * HS);
      scene.add(mesh);
      const tag = el("span", "simsNameTag");
      tag.innerHTML = "<b></b><small></small><em hidden></em>";
      tag.querySelector("b").textContent = def.name;
      tag.querySelector("small").textContent = def.role;
      labels.append(tag);
      const npc = { ...def, mesh, tag, bubble: tag.querySelector("em"), tx: def.x * HS, tz: def.z * HS, wait: Math.random() * 4, phase: Math.random() * 6, bubbleUntil: 0, nextLine: 4 + Math.random() * 8 };
      npcs.push(npc);
      return npc;
    }
    if (isVenue) addNpc({ id: "staff", name: venue.staff.name, role: venue.staff.role, x: 0, z: -3.2, look: venue.staff, lines: venue.lines });
    if (visit) addNpc({ id: "owner", name: visit.name, role: "صاحب خانه", x: 1.5, z: 1.5,
      look: visit.look || { top: 0x2e9db8, pants: 0x3c4652 },
      lines: ["به خانه‌م خوش آمدی! 🏠", "دوست داری با هم بازی کنیم؟", "اتاقم رو خودم چیدم!"] });
    const athletes = [];
    if (isVenue && venueKey === "gym") {
      const defs = [
        { id: "ath1", name: "پهلوان امیر", role: "بدنساز", x: -1.2, z: 2.6, top: 0x2e6da8 },
        { id: "ath2", name: "قهرمان سارا", role: "بدنساز", x: 2.4, z: 3.0, top: 0xe85d75 },
        { id: "ath3", name: "مربی کیان", role: "بدنساز", x: 5.8, z: -1.9, top: 0x2e9e5b },
      ];
      for (const d of defs) {
        const npc = addNpc({ ...d, look: { top: d.top, pants: 0x2b2f36, scale: 1.04 }, lines: ["یک، دو، سه! 💪", "آفرین، ادامه بده!", "عضله با تمرین ساخته می‌شود."] });
        npc.mesh.scale.set(1.28 * PERSON_SCALE, 1.04 * PERSON_SCALE, 1.18 * PERSON_SCALE); // muscular build
        npc.tx = d.x * HS; npc.tz = d.z * HS; npc.wait = 1e9;      // stay and lift
        const parts = npc.mesh.userData.parts;
        for (const arm of [parts?.armL, parts?.armR]) {
          if (!arm) continue;
          const db = new T.Group(); db.position.set(0, -.72, .05); arm.add(db);
          const hnd = new T.Mesh(new T.CylinderGeometry(.03, .03, .36, 8),
            new T.MeshStandardMaterial({ color: 0x9aa4ae, roughness: .3 }));
          hnd.rotation.z = Math.PI / 2; db.add(hnd);
          for (const sx of [-1, 1]) {
            const w = new T.Mesh(new T.SphereGeometry(.14, 14, 10),
              new T.MeshStandardMaterial({ color: 0x2b2f36, roughness: .55 }));
            w.position.x = sx * .2; w.castShadow = true; db.add(w);
          }
        }
        athletes.push(npc);
      }
    }
    else if (!isVenue && !visit) {
      const fam = familyCfg ? [
        familyCfg.mother && { id: "mother", name: familyCfg.mother, role: "مادر", x: -5.6, z: -3.2, look: { scarf: 0xb84a5e, top: 0x7d3b4d, pants: 0x4a3b52, scale: .97 }, lines: ["غذا حاضره، بیا سر میز!", "مشق‌هات رو انجام دادی؟", "چای می‌خوری عزیزم؟"] },
        familyCfg.father && { id: "father", name: familyCfg.father, role: "پدر", x: 4.6, z: .4, look: { top: 0x33566b, pants: 0x3a3f4a }, lines: ["امروز تو شهر چی ساختی؟", "آفرین، ادامه بده!", "بیا با هم کتاب بخونیم."] },
        ...(familyCfg.siblings || []).filter(Boolean).map((name, i) => ({
          id: "sib" + i, name, role: "خواهر/برادر", x: -5.2 + i * 2.2, z: 4.6,
          look: { top: [0xd95f76, 0x2e9db8, 0xf2b134][i % 3], pants: 0x5b7d99, scale: .88 },
          lines: ["بیا بازی کنیم!", "نقاشی جدیدم رو دیدی؟", "منم می‌خوام اتاقم رو بچینم."] })),
      ].filter(Boolean) : FAMILY;
      fam.forEach(addNpc);
    }
    const myTag = el("span", "simsNameTag simsMyTag");
    myTag.innerHTML = "<b></b><em hidden></em>";
    labels.append(myTag);
    const renderPlayerLabel = () => {
      const age = playerAge.age;
      myTag.querySelector("b").textContent = creator.name +
        (age !== null && Number.isFinite(age) ? " · " + fa(Math.floor(age)) + " ساله" : "");
      root.dataset.playerAge = age === null ? "" : String(Math.floor(age));
      root.dataset.playerName = creator.name;
      ageBadge.innerHTML = "<i>⭐</i><b>" + (age !== null && Number.isFinite(age) ? fa(Math.floor(age)) : "–") + "</b>"; ageBadge.title = "سن";
      avatarBadge.innerHTML = ICONS.people + "<small>" + (creator.name || "دوستان") + "</small>";
      avatarBadge.title = "دوستان · " + (creator.name || "");
    };
    renderPlayerLabel();
    const onAgeEvent = () => {
      playerAge = ageInfo();
      avatar.scale.setScalar(playerScale());
      renderPlayerLabel();
      if (playerAge.age !== null) notifySims({ icon: "🎂",
        title: "تولدت مبارک! حالا " + fa(Math.floor(playerAge.age)) + " ساله‌ای",
        text: "بزرگ‌تر شدی؛ بذرها و کارهای تازه‌ای باز می‌شود ⭐", tone: "party" });
    };
    window.addEventListener("ema-junior-age", onAgeEvent);
    const myBubble = myTag.querySelector("em");
    let myBubbleUntil = 0;
    const sayMine = (text) => { myBubble.textContent = text; myBubble.hidden = false; myBubbleUntil = performance.now() + 2400; };

    /* ----- needs / clock ----- */
    const NEED_ICONS = {
      hunger: SVG('<path d="M7 2v8M4 2v4a3 3 0 0 0 6 0V2M7 10v12"/><path d="M17 2c-2 2-2.5 6 0 8v12M17 2v20"/>'),
      energy: SVG('<path d="M4 6h9l-9 8h9M14 14h6l-6 6h6"/>'),
      hygiene: SVG('<path d="M5 12h14l-1.5 5h-11L5 12Z"/><path d="M6 12V6a3 3 0 0 1 6 0M9 21l-1 1M17 21l1 1"/>'),
      bladder: SVG('<path d="M6 3h5v7H6zM6 10h13v3a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5v-3Z"/><path d="M8 21h8"/>'),
      social: SVG('<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>'),
      fun: SVG('<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>'),
    };
    const NEEDS = [["hunger", "🍎", "گرسنگی"], ["energy", "💤", "انرژی"], ["bladder", "🚽", "دستشویی"],
                   ["hygiene", "🚿", "بهداشت"], ["social", "💬", "اجتماعی"], ["fun", "🎮", "سرگرمی"]];
    const needRows = {};
    needsEl.append(avatarBadge);
    for (const [key, icon, label] of NEEDS) {
      const row = el("button", "simsNeed simsNeedBtn");
      row.type = "button"; row.title = label + "؛ بزن تا انجامش بده";
      row.setAttribute("aria-label", label);
      row.dataset.need = key;
      row.onclick = () => needAction(key);
      const ic = el("span", "simsNeedIcon"); ic.innerHTML = NEED_ICONS[key] || icon; row.append(ic);
      const track = el("i", "simsNeedTrack"); const fill = el("b", ""); track.append(fill); row.append(track);
      needsEl.append(row); needRows[key] = fill;
    }
    function mood() {
      const vals = NEEDS.map(([k]) => home.needs[k]);
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    }
    const needWarnedAt = {};
    function renderNeeds() {
      for (const [k, icon, label] of NEEDS) {
        if (home.needs[k] < 25 && Date.now() - (needWarnedAt[k] || 0) > 60000 && !buildMode) {
          needWarnedAt[k] = Date.now();
          notifySims({ icon, title: label + " کم شده!", text: "روی دکمهٔ سبز " + label + " بزن تا انجامش بدهی", tone: "warn" });
        }
      }
      for (const [k] of NEEDS) { // green need squares
        const v = Math.max(0, Math.min(100, home.needs[k]));
        needRows[k].style.width = v + "%";
        needRows[k].dataset.level = v < 25 ? "low" : v < 50 ? "mid" : "high";
      }
      const h = Math.floor(home.clockMin / 60) % 24, m = Math.floor(home.clockMin % 60);
      clockEl.innerHTML = "<i>" + (mood() > 70 ? "😊" : mood() > 45 ? "🙂" : mood() > 25 ? "😐" : "😖") + "</i><b>" +
        fa(Math.round(mood())) + "٪</b><small>" + String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + "</small>";
      clockEl.title = "حال و ساعت بازی";
      plumbob.material.color.set(mood() > 55 ? 0x39d353 : mood() > 32 ? 0xf5c542 : 0xe23b3b);
      plumbob.material.emissive.set(mood() > 55 ? 0x1d9e42 : mood() > 32 ? 0xb8860b : 0xa11);
    }
    function doAction(kind) {
      const gain = { eat: ["hunger", 42, "سیر شدم! 😋"], sleep: ["energy", 55, "سرحال شدم! ⚡"],
        energy: ["energy", 34, "استراحت کردم، سرحال شدم! 🛋️"],
        hygiene: ["hygiene", 55, "تمیز و تازه! 🚿"], fun: ["fun", 42, "چه کیفی داشت! 🎉"],
        social: ["social", 42, "گفت‌وگوی خوبی بود 💬"] }[kind];
      if (!gain) return;
      home.needs[gain[0]] = Math.min(100, home.needs[gain[0]] + gain[1]);
      if (kind === "sleep") home.clockMin = (home.clockMin + 90) % 1440;
      sayMine(gain[2]); renderNeeds(); save();
    }
    /* ----- life mode: real visible actions, never the shop ----- */
    const FOODS = [
      ["🍳 نیمرو و نان", 5, 34], ["🍲 آبگوشت", 12, 58], ["🍚 چلوکباب", 18, 72],
      ["🍝 ماکارونی", 10, 52], ["🥗 سالاد و ماست", 6, 38], ["🍎 میوه و آبمیوه", 4, 28],
      ["🍕 پیتزای خانگی", 14, 64], ["🥣 سوپ جو", 7, 44],
    ];
    let activity = null;   // {kind, until, props:[], sit}
    const findPlacement = (...keys) => home.placements.find((x) => keys.includes(baseKeyOf(x.key)));
    function clearActivity() {
      if (activity) for (const o of activity.props) scene.remove(o);
      activity = null; avatar.rotation.x = 0;
    }
    function startActivity(kind, x, z, faceAngle, durMs, makeProps, onDone) {
      clearActivity();
      const begin = () => {
        activity = { kind, until: performance.now() + durMs, props: makeProps ? makeProps() : [], onDone };
        root.dataset.activity = kind;
      };
      const d = Math.hypot(x - avatarState.x, z - avatarState.z);
      if (d < .5) { avatarState.angle = faceAngle; begin(); }
      else {
        // walk there through doors (pathfinding); if no route exists the
        // action simply does not start — nobody teleports through a wall
        setAvatarTarget(x, z, () => { avatarState.angle = faceAngle; begin(); });
      }
    }
    function tickActivity(now) {
      if (!activity) return;
      const t = now / 1000;
      const parts = avatar.userData.parts;
      if (activity.kind === "eat") {
        avatar.position.y = -.34 * playerScale();              // seated on the chair
        if (parts) { parts.legL.rotation.x = -1.35; parts.legR.rotation.x = -1.35;
          parts.armR.rotation.x = -1.5 + Math.sin(t * 4.2) * .55;  // hand to mouth
          parts.armL.rotation.x = -.7; }
        avatar.rotation.x = .08 + Math.sin(t * 4.2) * .05;
      } else if (activity.kind === "shower") {
        for (const o of activity.props) {
          o.position.y += .012; o.material.opacity = Math.max(0, .5 - (o.position.y - 1) * .35);
          if (o.position.y > 2.3) o.position.y = .7;
        }
        if (parts) { parts.armL.rotation.x = -2.6 + Math.sin(t * 6) * .3; parts.armR.rotation.x = -2.6 - Math.sin(t * 6) * .3; }
      } else if (activity.kind === "sleep") {
        avatar.rotation.x = -1.25; avatar.position.y = .42 * playerScale();
      } else if (activity.kind === "sit") {
        avatar.position.y = -.3 * playerScale();
        if (parts) { parts.legL.rotation.x = -1.3; parts.legR.rotation.x = -1.3; }
      } else if (activity.kind === "piano" && parts) {
        parts.armL.rotation.x = -1.1 + Math.sin(t * 9) * .25;
        parts.armR.rotation.x = -1.1 + Math.cos(t * 9) * .25;
      }
      if (now >= activity.until) {
        const done = activity.onDone; clearActivity();
        avatar.position.y = 0; root.dataset.activity = "";
        if (parts) { parts.legL.rotation.x = parts.legR.rotation.x = 0; parts.armL.rotation.x = parts.armR.rotation.x = 0; }
        done?.();
      }
    }
    function openFoodMenu() {
      panel = "food"; panelEl.hidden = false;
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", "🍽️ چی بخوریم؟"));
      head.append(btn("✕", () => setPanel(null)));
      panelEl.append(head, el("p", "simsPanelNote", "غذا را انتخاب کن؛ سر میز می‌نشیند و می‌خورد."));
      const list = el("div", "simsShopList");
      for (const [name, cost, gain] of FOODS) {
        const card = el("article", "simsCard");
        card.append(el("span", "simsCardIcon", name.split(" ")[0]),
          el("b", "", name), el("small", "", fa(cost) + " کردیت · گرسنگی +" + fa(gain)));
        card.append(btn("بخور 🍽️", () => eatFood(name, cost, gain), "simsBuy"));
        list.append(card);
      }
      panelEl.append(list);
      root.dataset.panel = "food";
    }
    function eatFood(name, cost, gain) {
      if (!wallet.spend(cost)) { toast("کردیت کافی برای غذا نداری؛ مأموریت انجام بده 🪙"); return; }
      refreshWallet(); setPanel(null);
      const table = findPlacement("dining_table", "sofre");
      const tx = (table ? table.x : 5.9) * HS, tz = (table ? table.z : 4.3) * HS;
      sayMine(name + " می‌خورم 😋");
      startActivity("eat", tx, tz + 1.25, Math.PI, 5200, () => {
        const plate = new T.Group();
        const dish = new T.Mesh(new T.CylinderGeometry(.24, .17, .05, 22),
          new T.MeshStandardMaterial({ color: 0xffffff, roughness: .35 }));
        dish.position.set(tx, .82, tz + .55); plate.add(dish);
        const food = new T.Mesh(new T.SphereGeometry(.16, 16, 10),
          new T.MeshStandardMaterial({ color: 0xe8a34c, roughness: .8 }));
        food.scale.y = .45; food.position.set(tx, .88, tz + .55); plate.add(food);
        const cup = new T.Mesh(new T.CylinderGeometry(.07, .055, .16, 14),
          new T.MeshStandardMaterial({ color: 0x87b5c9, roughness: .4 }));
        cup.position.set(tx + .38, .88, tz + .5); plate.add(cup);
        scene.add(plate);
        return [plate];
      }, () => {
        home.needs.hunger = Math.min(100, home.needs.hunger + gain);
        sayMine("سیر شدم! 😋"); renderNeeds(); save();
      });
    }
    function lifeAction(placement, chosen = null) {
      const key = baseKeyOf(placement.key);
      const act = chosen?.kind || ACTIONS[key]?.[0] || "fun";
      if (chosen?.say) sayMine(chosen.say);
      if (act === "eat") { openFoodMenu(); return; }
      const x = placement.x * HS, z = placement.z * HS + 1.05;
      if (act === "hygiene") {
        sayMine("دوش می‌گیرم 🚿");
        startActivity("shower", placement.x * HS, placement.z * HS + .25, 0, 5200, () => {
          const props = [];
          for (let i = 0; i < 16; i++) {
            const drop = new T.Mesh(new T.SphereGeometry(.09 + (i % 4) * .035, 10, 8),
              new T.MeshStandardMaterial({ color: 0xdff3fb, transparent: true, opacity: .45, roughness: .2 }));
            drop.position.set(placement.x * HS + ((i * 37) % 10 - 5) * .09, .7 + (i % 8) * .2, placement.z * HS + .25 + ((i * 53) % 10 - 5) * .07);
            scene.add(drop); props.push(drop);
          }
          return props;
        }, () => doAction("hygiene"));
      } else if (act === "sleep") {
        sayMine("می‌خوابم 😴");
        startActivity("sleep", placement.x * HS, placement.z * HS, 0, 5200, null, () => doAction("sleep"));
      } else if (act === "energy") {
        sayMine("استراحت می‌کنم 🛋️");
        startActivity("sit", placement.x * HS, placement.z * HS + .15, 0, 4200, null, () => doAction("energy"));
      } else if (["piano", "guitar", "easel", "camera_item", "football"].includes(key) || chosen?.mode === "stand") {
        if (!chosen?.say) sayMine(ACTIONS[key]?.[1] || "انجامش می‌دهم ✨");
        startActivity("piano", x, z, Math.PI, 5200, null, () => doAction(act));
      } else if (chosen?.mode === "sleep") {
        startActivity("sleep", placement.x * HS, placement.z * HS, 0, 5200, null, () => doAction("sleep"));
      } else {
        startActivity("sit", x, z, Math.PI, 4200, null, () => doAction(act));
      }
      root.dataset.lastAction = key + ":" + act;
    }
    /* ----- green action menu (like tapping a wardrobe in the reference):
       title, a few green actions with time + effect, close with ✕.
       The shop never opens from here. ----- */
    const ACTION_MENUS = {
      wardrobe: [["👕 لباس عوض کن", 5, "fun", "سرگرمی +۴۲", "لباس تازه پوشیدم! 👕"],
        ["🧺 لباس‌ها را مرتب کن", 10, "energy", "انرژی +۳۴", "کمد مرتب شد ✨"],
        ["🪞 جلوی آینه آماده شو", 5, "social", "اجتماعی +۴۲", "آماده‌ام! 🪞"]],
      bookshelf: [["📖 کتاب داستان بخوان", 15, "fun", "سرگرمی +۴۲", "چه داستان قشنگی! 📖"],
        ["📚 درس بخوان", 20, "fun", "سرگرمی +۴۲", "یاد گرفتم! 📚"],
        ["🗂️ کتاب‌ها را مرتب کن", 10, "energy", "انرژی +۳۴", "کتابخانه مرتب شد ✨"]],
      television: [["📺 کارتون ببین", 20, "fun", "سرگرمی +۴۲", "کارتون شروع شد! 📺"],
        ["🎬 فیلم خانوادگی ببین", 30, "social", "اجتماعی +۴۲", "با خانواده فیلم می‌بینیم 🎬"],
        ["📰 اخبار شهر را ببین", 10, "fun", "سرگرمی +۴۲", "اخبار شهر ایما 📰"]],
      piano: [["🎹 آهنگ شاد بزن", 15, "fun", "سرگرمی +۴۲", "پیانو می‌زنم 🎹"],
        ["🎼 تمرین پیانو کن", 20, "fun", "سرگرمی +۴۲", "تمرین می‌کنم 🎼"],
        ["💛 برای خانواده بزن", 15, "social", "اجتماعی +۴۲", "این آهنگ برای شماست 💛"]],
      guitar: [["🎸 آهنگ بزن", 15, "fun", "سرگرمی +۴۲", "گیتار می‌زنم 🎸"],
        ["🎵 تمرین کن", 20, "fun", "سرگرمی +۴۲", "تمرین گیتار 🎵"]],
      double_bed: [["😴 خواب کامل", 90, "sleep", "انرژی +۵۵", "می‌خوابم 😴"],
        ["💤 چرت کوتاه", 20, "energy", "انرژی +۳۴", "یه چرت کوتاه 💤"],
        ["📖 در تخت کتاب بخوان", 15, "fun", "سرگرمی +۴۲", "کتاب می‌خوانم 📖"]],
      bed_single: [["😴 خواب کامل", 90, "sleep", "انرژی +۵۵", "می‌خوابم 😴"],
        ["💤 چرت کوتاه", 20, "energy", "انرژی +۳۴", "یه چرت کوتاه 💤"]],
      canopy_bed: [["😴 خواب کامل", 90, "sleep", "انرژی +۵۵", "در تخت پرده‌دار می‌خوابم 😴"],
        ["💤 چرت کوتاه", 20, "energy", "انرژی +۳۴", "یه چرت کوتاه 💤"],
        ["📖 در تخت کتاب بخوان", 15, "fun", "سرگرمی +۴۲", "کتاب می‌خوانم 📖"]],
      shower: [["🚿 دوش سریع", 10, "hygiene", "بهداشت +۵۵", "دوش می‌گیرم 🚿"],
        ["🫧 دوش کامل", 20, "hygiene", "بهداشت +۵۵", "تمیز و تازه! 🫧"],
        ["🎤 زیر دوش آواز بخوان", 10, "fun", "سرگرمی +۴۲", "آواز می‌خوانم 🎤"]],
      bathtub: [["🛁 حمام کن", 25, "hygiene", "بهداشت +۵۵", "حمام می‌کنم 🛁"],
        ["🫧 کف‌بازی کن", 15, "fun", "سرگرمی +۴۲", "حباب‌ها! 🫧"]],
      fridge: [["🍎 غذا بخور", 15, "eat", "گرسنگی +", "چی بخورم؟ 🍎"],
        ["🥤 میان‌وعده بردار", 5, "eat", "گرسنگی +", "میان‌وعده می‌خورم 🥤"]],
      sofa3: [["🛋️ استراحت کن", 20, "energy", "انرژی +۳۴", "استراحت می‌کنم 🛋️"],
        ["💬 با خانواده حرف بزن", 15, "social", "اجتماعی +۴۲", "گفت‌وگو می‌کنیم 💬"]],
      sofa_l: [["🛋️ استراحت کن", 20, "energy", "انرژی +۳۴", "استراحت می‌کنم 🛋️"],
        ["💬 با خانواده حرف بزن", 15, "social", "اجتماعی +۴۲", "گفت‌وگو می‌کنیم 💬"]],
      cat_bed: [["🐱 گربه را ناز کن", 10, "social", "اجتماعی +۴۲", "گربهٔ مهربان 🐱"],
        ["🧶 با گربه بازی کن", 15, "fun", "سرگرمی +۴۲", "بازی می‌کنیم 🧶"]],
      dog_bed: [["🐶 سگ را ناز کن", 10, "social", "اجتماعی +۴۲", "سگ مهربان 🐶"],
        ["⚽ با سگ بازی کن", 15, "fun", "سرگرمی +۴۲", "بازی می‌کنیم ⚽"]],
      rabbit: [["🐰 خرگوش را ناز کن", 10, "social", "اجتماعی +۴۲", "خرگوش کوچولو 🐰"],
        ["🥕 به خرگوش هویج بده", 5, "social", "اجتماعی +۴۲", "هویج می‌خوری؟ 🥕"]],
      easel: [["🎨 نقاشی بکش", 25, "fun", "سرگرمی +۴۲", "نقاشی می‌کشم 🎨"]],
      camera_item: [["📷 عکس بگیر", 10, "fun", "سرگرمی +۴۲", "عکس می‌گیرم 📷"]],
      football: [["⚽ فوتبال بازی کن", 20, "fun", "سرگرمی +۴۲", "فوتبال بازی می‌کنم ⚽"]],
      computer: [["💻 کار کن", 25, "fun", "سرگرمی +۴۲", "کار می‌کنم 💻"],
        ["🎮 بازی کن", 20, "fun", "سرگرمی +۴۲", "بازی می‌کنم 🎮"]],
      console: [["🎮 بازی کن", 25, "fun", "سرگرمی +۴۲", "بازی می‌کنم 🎮"]],
    };
    function hideActionMenu() {
      actionMenuEl.hidden = true; root.dataset.actionMenu = "";
    }
    function openActionMenu(placement) {
      if (buildMode) return;
      const key = baseKeyOf(placement.key);
      const item = itemOf(placement.key);
      const menu = ACTION_MENUS[key] || [
        [ACTIONS[key]?.[1] || "✨ نگاه کن", 10, ACTIONS[key]?.[0] || "fun",
         "حال بهتر +", ""],
        ["🧹 تمیز و مرتب کن", 10, "energy", "انرژی +۳۴", "مرتبش کردم ✨"],
      ];
      actionMenuEl.replaceChildren();
      const head = el("div", "simsActionMenuHead");
      head.append(el("b", "", (item?.icon || "✨") + " " + (item?.name_fa || "وسیله")));
      head.append(btn("✕", () => hideActionMenu(), "simsActionClose"));
      actionMenuEl.append(head);
      for (const [label, mins, kind, effect, say] of menu) {
        const b = el("button", "simsActionItem");
        b.type = "button"; b.dataset.kind = kind;
        b.append(el("span", "simsActionLabel", label),
          el("small", "", "⏱ " + fa(mins) + " دقیقه · " + effect));
        b.onclick = () => {
          hideActionMenu();
          lifeAction(placement, { kind, say, mode: kind === "sleep" ? "sleep" : undefined });
        };
        actionMenuEl.append(b);
      }
      actionMenuEl.hidden = false;
      root.dataset.actionMenu = key;
    }

    /* ----- garden: the front yard starts empty and pretty, with only a
       subtle marked patch. The child builds each of the 6 plots herself
       (first free, later ones local credit), then plants seed packets
       (locked ones open with age), waters, grows and harvests for local
       credit. Built/planted state persists in localStorage; a plot that
       was already planted in older saves counts as built. ----- */
    const GARDEN_KEY = "ema.sims.garden.v1";
    const CROPS = {
      lettuce:    { name: "کاهو", icon: "🥬", seedPrice: 8,  reward: 20, unlockAge: 0,  color: 0x95d5b2, packet: "#7cb342" },
      tomato:     { name: "گوجه", icon: "🍅", seedPrice: 12, reward: 36, unlockAge: 0,  color: 0xe23b3b, packet: "#e8734a" },
      carrot:     { name: "هویج", icon: "🥕", seedPrice: 10, reward: 30, unlockAge: 0,  color: 0xe8862e, packet: "#f2b134" },
      strawberry: { name: "توت‌فرنگی", icon: "🍓", seedPrice: 18, reward: 52, unlockAge: 11, color: 0xd95f76, packet: "#d95f76" },
      sunflower:  { name: "گل آفتابگردان", icon: "🌻", seedPrice: 22, reward: 64, unlockAge: 12, color: 0xf2b134, packet: "#f7c948" },
      peas:       { name: "نخودفرنگی", icon: "🫛", seedPrice: 16, reward: 46, unlockAge: 13, color: 0x4c9455, packet: "#4c9455" },
    };
    const PLOT_POS = [[-6.8, 8.7], [-4.6, 8.7], [-2.4, 8.7], [-6.8, 10.7], [-4.6, 10.7], [-2.4, 10.7]];
    const PLOT_COSTS = [0, 40, 60, 80, 100, 120];   // by built count: first plot free
    const STAGE_NAMES = ["بذر", "جوانه", "بوته", "آمادهٔ برداشت"];
    function loadGarden() {
      const fresh = () => ({
        seeds: { lettuce: 2, tomato: 2, carrot: 1, strawberry: 0, sunflower: 0, peas: 0 },
        plots: [null, null, null, null, null, null],
        built: [false, false, false, false, false, false],
      });
      try {
        const raw = JSON.parse(localStorage.getItem(GARDEN_KEY) || "null");
        if (raw && raw.seeds && Array.isArray(raw.plots)) {
          const g = fresh();
          g.seeds = { ...g.seeds, ...raw.seeds };
          g.plots = PLOT_POS.map((_, i) => raw.plots[i] || null);
          // older saves have no `built`: a planted plot was clearly built
          g.built = PLOT_POS.map((_, i) => !!(raw.built?.[i] || g.plots[i]));
          return g;
        }
      } catch { /* fresh garden */ }
      return fresh();
    }
    const garden = loadGarden();
    const saveGarden = () => { try { localStorage.setItem(GARDEN_KEY, JSON.stringify(garden)); } catch { /* ignore */ } };
    saveGarden();
    const builtCount = () => garden.built.filter(Boolean).length;
    const plotCost = () => PLOT_COSTS[Math.min(PLOT_COSTS.length - 1, builtCount())];
    let gardenGroup = null;
    const gardenMeshes = [];
    function cropVisual(plot) {
      const g = new T.Group();
      if (!plot) return g;
      const crop = CROPS[plot.crop];
      const stage = Math.min(3, Math.floor(plot.g || 0));
      const spots = [[-.45, -.28], [0, -.3], [.45, -.26], [-.42, .28], [.02, .3], [.46, .26]];
      if (stage === 0) {
        for (const [x, z] of spots) sph(g, .045, M(0xf3ead9, .9), x, .2, z).castShadow = false;
      } else if (stage === 1) {
        for (const [x, z] of spots) {
          cyl(g, .016, .024, .24, GREEN(), x, .28, z).castShadow = false;
          for (const [dx, dz, ry] of [[-.07, 0, .6], [.07, 0, -.6], [0, .06, 0]]) {
            const leaf = sph(g, .085, M(0x7cb342, .95), x + dx, .42, z + dz);
            leaf.scale.set(1.3, .45, .8); leaf.rotation.y = ry; leaf.castShadow = false;
          }
        }
      } else {
        for (const [x, z] of spots) {
          // layered soft foliage, Sims-style
          sph(g, .22, M(0x4c9455, .95), x, .36, z).scale.y = .85;
          sph(g, .16, M(0x5da354, .95), x + .11, .48, z - .05).scale.y = .85;
          sph(g, .13, M(0x6fae5f, .95), x - .12, .46, z + .07).scale.y = .85;
          if (stage === 3) {
            if (plot.crop === "sunflower") {
              cyl(g, .025, .035, .9, GREEN(), x, .8, z).castShadow = false;
              for (let k = 0; k < 8; k++) {
                const a = k * Math.PI / 4;
                const petal = sph(g, .075, M(0xf7c948, .8), x + Math.cos(a) * .17, 1.3 + Math.sin(a) * .17, z + .03);
                petal.scale.set(1, 1, .45); petal.castShadow = false;
              }
              sph(g, .1, M(0x6e452a, .9), x, 1.3, z + .05).castShadow = false;
            } else if (plot.crop === "carrot") {
              sph(g, .07, M(crop.color, .7), x, .24, z + .13).castShadow = false;
              sph(g, .055, M(0x95d5b2, .9), x, .34, z + .13).castShadow = false;
            } else if (plot.crop === "lettuce") {
              sph(g, .15, M(crop.color, .95), x, .42, z).scale.y = .72;
              sph(g, .1, M(0xb7e4c7, .95), x, .5, z).scale.y = .7;
            } else {
              for (const [dx, dz] of [[-.12, .15], [.13, .11], [0, -.15], [.05, .2]])
                sph(g, .065, M(crop.color, .55), x + dx, .47, z + dz).castShadow = false;
            }
          }
        }
      }
      return g;
    }
    function buildGarden() {
      if (gardenGroup) { worldGroup.remove(gardenGroup); gardenGroup = null; }
      gardenMeshes.length = 0;
      for (const tag of labels.querySelectorAll(".simsGardenTag")) tag.remove();
      if (isVenue || visit) { root.dataset.garden = ""; return; }
      gardenGroup = new T.Group(); worldGroup.add(gardenGroup);
      const cost = plotCost();
      const firstUnbuilt = garden.built.findIndex((b) => !b);
      // subtle marked patch only: soft soil-tinted lawn, stone edging,
      // corner markers. No ready plots, shed, tank, wheelbarrow or tools:
      // those appear only if bought in the shop and placed by the child.
      const zone = box(gardenGroup, 7.7, .045, 4.5,
        new T.MeshStandardMaterial({ map: texRepeat(soilTexture(), 7, 4), color: 0xb9c49a, transparent: true, opacity: .5, roughness: 1 }),
        -4.6, -.075, 9.7);
      zone.castShadow = false;
      zone.userData.plotIndex = firstUnbuilt >= 0 ? firstUnbuilt : 0;
      gardenMeshes.push(zone);
      const edgeMat = texTint(stoneTexture(), 0xe8dfca, .95);
      for (let i = 0; i < 14; i++) {
        const x = -8.3 + i * .57;
        for (const z of [7.5, 11.9]) sph(gardenGroup, .13, edgeMat, x, -.03, z).scale.y = .6;
      }
      for (let i = 0; i < 8; i++) {
        const z = 7.8 + i * .55;
        for (const x of [-8.42, -.78]) sph(gardenGroup, .13, edgeMat, x, -.03, z).scale.y = .6;
      }
      for (const [x, z] of [[-8.42, 7.5], [-.78, 7.5], [-8.42, 11.9], [-.78, 11.9]]) {
        cyl(gardenGroup, .045, .055, .42, WOOD(), x, .12, z).castShadow = false;
        sph(gardenGroup, .075, M(0x7cb342, .8), x, .38, z).castShadow = false;
      }
      if (builtCount() === 0) {
        const tag = el("span", "simsRoomTag simsGardenTag", "🌱");
        tag.dataset.x = -4.6; tag.dataset.z = 9.7; labels.append(tag);
      }
      PLOT_POS.forEach(([x, z], i) => {
        const plot = garden.plots[i];
        const g = new T.Group();
        g.position.set(x, 0, z); g.scale.set(1 / HS, 1, 1 / HS);
        if (!garden.built[i]) {
          // not built yet: faint outline on the grass, tap to build it
          const patch = box(g, 1.8, .03, 1.35,
            new T.MeshStandardMaterial({ map: texRepeat(soilTexture(), 2, 1.5), color: 0xcdbb96, transparent: true, opacity: .45, roughness: 1 }),
            0, .005, 0);
          patch.castShadow = false;
          const outline = new T.MeshStandardMaterial({ color: 0xfff7e0, transparent: true, opacity: .75, roughness: .9 });
          for (const sz of [-1, 1]) box(g, 1.9, .035, .07, outline, 0, .03, sz * .7).castShadow = false;
          for (const sx of [-1, 1]) box(g, .07, .035, 1.44, outline, sx * .93, .03, 0).castShadow = false;
          const signPost = cyl(g, .025, .03, .42, WOOD(), .72, .21, .52); signPost.castShadow = false;
          box(g, .34, .22, .035, M(0x7cb342, .85), .72, .5, .52).castShadow = false;
          sph(g, .055, M(0xffffff, .8), .72, .5, .55).castShadow = false;
        } else {
          // built raised bed: stacked wood planks, corner posts, rich soil
          const soil = box(g, 1.78, .2, 1.33, texTint(soilTexture(), 0xffffff, .98, 2.4, 1.8), 0, .13, 0);
          soil.userData.plotIndex = i;
          for (let r = 0; r < 3; r++)
            box(g, 1.62, .055, .17, texTint(soilTexture(), 0x9a7a58, .98, 2, .4), 0, .245, -.42 + r * .42).castShadow = false;
          for (const sz of [-1, 1]) for (const lvl of [0, 1])
            box(g, 1.98, .13, .09, WOOD(), 0, .075 + lvl * .14, sz * .72);
          for (const sx of [-1, 1]) for (const lvl of [0, 1])
            box(g, .09, .13, 1.52, WOOD(), sx * .97, .075 + lvl * .14, 0);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            box(g, .13, .34, .13, texTint(woodTexture(), 0xa87c50, .85), sx * .97, .17, sz * .72);
            sph(g, .075, WOOD(), sx * .97, .37, sz * .72).castShadow = false;
          }
          const visual = cropVisual(plot);
          visual.traverse((o) => { o.userData.plotIndex = i; });
          g.add(visual);
        }
        g.traverse((o) => { if (o.isMesh && o.userData.plotIndex === undefined) o.userData.plotIndex = i; });
        gardenGroup.add(g); gardenMeshes.push(g);
        const stage = plot ? Math.min(3, Math.floor(plot.g || 0)) : -1;
        const tag = el("span", "simsRoomTag simsGardenTag",
          plot ? (stage >= 3 ? "🧺" : "💧") : garden.built[i] ? "🌱" : "➕");
        tag.dataset.x = x; tag.dataset.z = z; tag.dataset.plot = String(i);
        labels.append(tag);
      });
      const ready = garden.plots.filter((pp) => pp && (pp.g || 0) >= 3).length;
      const planted = garden.plots.filter(Boolean).length;
      root.dataset.garden = "plots:6,built:" + builtCount() + ",planted:" + planted + ",ready:" + ready;
      root.dataset.gardenPlots = garden.plots.map((pp, i) =>
        pp ? pp.crop + ":" + Math.min(3, Math.floor(pp.g || 0)) : garden.built[i] ? "empty" : "unbuilt").join(",");
    }
    function walkToPlot(i) {
      const [x, z] = PLOT_POS[i];
      setAvatarTarget(x * HS, Math.min(11.25, z + 1.0) * HS);
    }
    function buildPlot(i) {
      if (isVenue || visit || garden.built[i]) return false;
      const cost = plotCost();
      if (cost > 0 && !wallet.spend(cost)) {
        toast("برای ساختن کرت تازه " + fa(cost) + " کردیت محلی لازم است؛ مأموریت، درس یا برداشت انجام بده 🪙");
        return false;
      }
      garden.built[i] = true;
      saveGarden(); buildGarden(); refreshWallet();
      root.dataset.lastBuildPlot = String(i);
      notifySims({ icon: "🌱", title: "کرت باغچه ساخته شد!",
        text: cost === 0 ? "اولین کرت رایگان بود؛ حالا بذر بکار" : fa(cost) + " کردیت محلی · حالا بذر بکار", tone: "garden" });
      sayMine("کرت باغچه‌م رو ساختم 🌱");
      walkToPlot(i);
      openGardenMenu(i);
      return true;
    }
    function hideSeedBar() { seedBarEl.hidden = true; root.dataset.seedBar = ""; }
    function gardenChip(i, text) {
      seedBarEl.replaceChildren(el("div", "simsSeedChip", text));
      seedBarEl.hidden = false; root.dataset.seedBar = String(i);
      clearTimeout(seedBarEl._t);
      seedBarEl._t = setTimeout(hideSeedBar, 4200);
    }
    function openGardenMenu(i, opts = {}) {
      // one tap does it (Sims-style): build / water / harvest directly;
      // only choosing a seed shows a tiny icon row, no text panel.
      if (isVenue || visit) return;
      hideActionMenu();
      const plot = garden.plots[i];
      if (!garden.built[i]) { buildPlot(i); return; }
      if (plot && (plot.g || 0) >= 3) { harvestPlot(i); return; }
      if (plot) {
        if (!opts.chipOnly) waterPlot(i);
        const g = Math.min(3, Math.floor(garden.plots[i]?.g || 0));
        gardenChip(i, g >= 3 ? "🧺" : "💧 " + "●".repeat(g + 1) + "○".repeat(2 - g));
        return;
      }
      seedBarEl.replaceChildren();
      const row = el("div", "simsSeedRow simsSeedIcons");
      const age = playerAge.age ?? 12;
      for (const [key, crop] of Object.entries(CROPS)) {
        const locked = age < crop.unlockAge;
        const count = garden.seeds[key] || 0;
        const card = el("button", "simsSeedPacket simsSeedOnly" + (locked ? " locked" : ""));
        card.type = "button"; card.dataset.crop = key;
        card.style.setProperty("--packet", crop.packet);
        card.title = crop.name; card.setAttribute("aria-label", crop.name);
        card.append(el("span", "simsSeedIcon", locked ? "🔒" : crop.icon),
          el("small", "", locked ? fa(crop.unlockAge) + "+" : count > 0 ? "×" + fa(count) : "🪙" + fa(crop.seedPrice)));
        card.onclick = () => plantSeed(i, key);
        row.append(card);
      }
      seedBarEl.append(row);
      seedBarEl.hidden = false;
      root.dataset.seedBar = String(i);
    }
    function plantSeed(i, key) {
      const crop = CROPS[key];
      const age = playerAge.age ?? 12;
      if (age < crop.unlockAge) { toast("🔒 بذر " + crop.name + " از سن " + fa(crop.unlockAge) + " باز می‌شود."); return; }
      if (!garden.built[i]) { toast("اول کرت را بساز، بعد بذر بکار 🌱"); openGardenMenu(i); return; }
      if (garden.plots[i]) return;
      if ((garden.seeds[key] || 0) > 0) garden.seeds[key]--;
      else if (!wallet.spend(crop.seedPrice)) {
        toast("کردیت کافی برای بذر " + crop.name + " نداری؛ مأموریت یا درس انجام بده 🪙"); return;
      }
      garden.plots[i] = { crop: key, g: 0, plantedAt: Date.now() };
      saveGarden(); buildGarden(); refreshWallet();
      sayMine(crop.name + " کاشتم 🌱");
      openGardenMenu(i, { chipOnly: true });
    }
    function waterPlot(i) {
      const plot = garden.plots[i];
      if (!plot || (plot.g || 0) >= 3) return false;
      plot.g = Math.min(3, (plot.g || 0) + 1);
      saveGarden(); buildGarden();
      if (plot.g >= 3) notifySims({ icon: CROPS[plot.crop].icon,
        title: CROPS[plot.crop].name + " آمادهٔ برداشت است!",
        text: "روی کرت بزن و برداشت کن 🧺", tone: "garden" });
      sayMine("آبیاری کردم 💧");
      root.dataset.lastWater = String(i);
      return true;
    }
    function harvestPlot(i) {
      const plot = garden.plots[i];
      if (!plot || (plot.g || 0) < 3) return 0;
      const reward = CROPS[plot.crop].reward;
      garden.plots[i] = null;
      wallet.add(reward);
      saveGarden(); buildGarden(); refreshWallet(); hideSeedBar();
      toast("🧺 برداشت شد! +" + fa(reward) + " کردیت محلی · موجودی: " + fa(wallet.get()));
      sayMine("محصولم آماده شد! 🧺");
      root.dataset.lastHarvest = String(reward);
      return reward;
    }
    function focusPoint(x, z, zoomLevel = 2) {
      setCamera("plan");
      cam.planX = x * HS; cam.planZ = z * HS;
      setZoom(zoomLevel);
    }
    function focusGarden() {
      setCamera("plan");
      cam.planX = -4.6 * HS; cam.planZ = 9.7 * HS;
      setZoom(1.7);
      const firstUnbuilt = garden.built.findIndex((b) => !b);
      toast(builtCount() === 0
        ? "🌱 حیاط خانه؛ روی محدودهٔ باغچه بزن و اولین کرت را رایگان بساز"
        : firstUnbuilt >= 0
          ? "🌱 باغچهٔ خانه؛ کرت تازه بساز یا روی کرت خالی بذر بکار"
          : "🌱 باغچهٔ خانه؛ روی کرت خالی بزن و بذر بکار");
      root.dataset.focus = "garden";
      void firstUnbuilt; // tap the patch itself to build (one tap)
    }
    /* ----- school: short interactive lessons with credit ----- */
    const LESSONS = [
      { subject: "ریاضی 🧮", q: "اگر ۷ × ۸ چند می‌شود؟", options: ["۵۴", "۵۶", "۶۴"], answer: 1, why: "۷ × ۸ = ۵۶" },
      { subject: "ریاضی 🧮", q: "نصفِ ۹۰ چقدر است؟", options: ["۴۰", "۴۵", "۵۰"], answer: 1, why: "۹۰ ÷ ۲ = ۴۵" },
      { subject: "علوم 🔬", q: "گیاه برای غذاسازی به چه چیزی نیاز دارد؟", options: ["نور خورشید", "تاریکی", "سرما"], answer: 0, why: "فتوسنتز با نور خورشید انجام می‌شود." },
      { subject: "علوم 🔬", q: "کدام سیاره به خورشید نزدیک‌تر است؟", options: ["زهره", "عطارد", "مریخ"], answer: 1, why: "عطارد نزدیک‌ترین سیاره به خورشید است." },
      { subject: "زبان 🌍", q: "معنی «Library» چیست؟", options: ["مدرسه", "کتابخانه", "بازار"], answer: 1, why: "Library یعنی کتابخانه." },
      { subject: "زبان 🌍", q: "جمع «کتاب» چیست؟", options: ["کتاب‌ها", "کتابان", "کاتب"], answer: 0, why: "جمع کتاب می‌شود کتاب‌ها." },
      { subject: "پژوهش 🔎", q: "اولین قدم پژوهش چیست؟", options: ["نتیجه‌گیری", "پرسیدن سؤال", "چاپ کتاب"], answer: 1, why: "پژوهش با یک سؤال خوب شروع می‌شود." },
      { subject: "پژوهش 🔎", q: "برای مطمئن شدن از یک خبر چه کار می‌کنیم؟", options: ["فقط باور می‌کنیم", "از چند منبع چک می‌کنیم", "پخشش می‌کنیم"], answer: 1, why: "خبر را از چند منبع بررسی می‌کنیم." },
    ];
    let lessonIdx = Math.floor(Math.random() * LESSONS.length), lessonScore = 0, lessonRound = 0;
    let lessonSubject = null;
    /* Daily lesson engine: fresh questions every day from date + subject +
       age, safe fixed templates for ages 10-15, passed lessons never repeat.
       (The account AI path junior-city-ai needs a signed-in account and is
       not exposed to guests; this local engine is what runs today.) */
    function dailyLesson(subject) {
      const day = Math.floor(Date.now() / 86400000);
      const seed = (day * 31 + subject.length * 7 + lessonRound * 13) % 997;
      const rnd = (n) => (seed * (n + 3) * 37) % 100 / 100;
      const age = playerAge.age || 12;
      const faN = (n) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
      const done = (() => { try { return JSON.parse(localStorage.getItem("ema.junior.lessonsDone.v1") || "[]"); } catch { return []; } })();
      let lesson = null;
      for (let attempt = 0; attempt < 12 && !lesson; attempt++) {
        const s2 = seed + attempt * 101;
        if (subject === "math") {
          const a = 3 + Math.floor(rnd(s2) * (age > 12 ? 14 : 9));
          const b = 3 + Math.floor(rnd(s2 + 1) * 9);
          lesson = { id: "math-" + a + "x" + b, subject: "ریاضی 🧮",
            q: faN(a) + " × " + faN(b) + " چند می‌شود؟",
            options: [faN(a * b - a), faN(a * b), faN(a * b + b)], answer: 1,
            why: faN(a) + " × " + faN(b) + " = " + faN(a * b) };
        } else if (subject === "language") {
          const words = [["Apple", "سیب"], ["Book", "کتاب"], ["Sun", "خورشید"], ["Friend", "دوست"],
            ["School", "مدرسه"], ["Water", "آب"], ["Tree", "درخت"], ["Happy", "خوشحال"],
            ["Cat", "گربه"], ["House", "خانه"], ["Star", "ستاره"], ["Rain", "باران"]];
          const w = words[s2 % words.length];
          const others = words.filter((x) => x !== w);
          lesson = { id: "lang-" + w[0], subject: "زبان 🌍",
            q: "معنی «" + w[0] + "» چیست؟",
            options: [others[s2 % others.length][1], w[1], others[(s2 + 3) % others.length][1]],
            answer: 1, why: w[0] + " یعنی " + w[1] };
        } else if (subject === "science") {
          const pool = LESSONS.filter((l) => l.subject.includes("علوم"));
          lesson = { ...pool[s2 % pool.length], id: "sci-" + (s2 % pool.length) + "-" + day % 7 };
        } else {
          const pool = LESSONS.filter((l) => l.subject.includes("پژوهش"));
          lesson = { ...pool[s2 % pool.length], id: "res-" + (s2 % pool.length) + "-" + day % 7 };
        }
        if (done.includes(lesson.id)) lesson = null;
      }
      return lesson || LESSONS[seed % LESSONS.length];
    }
    function openLesson(subject) {
      if (subject) lessonSubject = subject;
      panel = "lesson"; panelEl.hidden = false; root.dataset.panel = "lesson";
      const lesson = lessonSubject ? dailyLesson(lessonSubject)
        : LESSONS[lessonIdx % LESSONS.length];
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", "🏫 درس " + lesson.subject));
      head.append(btn("✕", () => setPanel(null)));
      panelEl.append(head,
        el("p", "simsPanelNote", "سؤال " + fa(lessonRound + 1) + " از ۳ · امتیاز: " + fa(lessonScore)),
        el("p", "simsLessonQ", lesson.q));
      const list = el("div", "simsShopList");
      lesson.options.forEach((opt, i) => {
        const card = el("article", "simsCard");
        card.append(el("b", "", opt));
        card.append(btn("این جواب است ✔️", () => {
          const right = i === lesson.answer;
          if (right) {
            lessonScore++;
            if (lesson.id) {
              try {
                const done = JSON.parse(localStorage.getItem("ema.junior.lessonsDone.v1") || "[]");
                if (!done.includes(lesson.id)) done.push(lesson.id);
                localStorage.setItem("ema.junior.lessonsDone.v1", JSON.stringify(done.slice(-300)));
              } catch {}
            }
          }
          toast((right ? "آفرین! درست بود 🎉 " : "نه، دقت کن 💡 ") + lesson.why);
          sayMine(right ? "جواب را بلد بودم! 🎉" : "یاد گرفتم! 💡");
          lessonIdx++; lessonRound++;
          if (lessonRound >= 3) {
            const gain = lessonScore * 15;
            const r = gain > 0 ? earnCredit("study", gain, 90) : { ok: false, balance: wallet.get() };
            lessonRound = 0;
            setPanel(null);
            doAction("fun");
            notifySims({ icon: "🎓", title: "درس تمام شد · امتیاز " + fa(lessonScore) + " از ۳",
              text: r.ok ? "+" + fa(gain) + " کردیت محلی · موجودی: " + fa(r.balance)
                         : "سقف کردیت درس امروز پر شده؛ فردا دوباره بیا",
              tone: "party" });
            lessonScore = 0;
            refreshWallet();
          } else openLesson();
        }, "simsBuy"));
        list.append(card);
      });
      panelEl.append(list);
    }
    /* ----- family builder, friends & visits, classes ----- */
    const FRIENDS = [
      { name: "آوا", level: "big", desc: "خانهٔ بزرگ و پرتجهیزات با پیانو و آکواریوم", look: { scarf: 0xe85d75, top: 0xb84a5e, pants: 0x4a3b52 } },
      { name: "کیان", level: "medium", desc: "خانهٔ متوسط و مرتب", look: { top: 0x2e6da8, pants: 0x3c4652 } },
      { name: "مهتاب", level: "small", desc: "خانهٔ کوچک و ساده و صمیمی", look: { scarf: 0x2e9db8, top: 0x2e7d74, pants: 0x5b7d99 } },
      { name: "پارسا", level: "big", desc: "خانهٔ بزرگ با کتابخانه و کامپیوتر", look: { top: 0xe8734a, pants: 0x2b2f36 } },
      { name: "ترانه", level: "small", desc: "خانهٔ کم‌تجهیزات ولی پر از گل", look: { scarf: 0xf2b134, top: 0xd95f76, pants: 0x5b7d99 } },
    ];
    const befriended = () => { try { return JSON.parse(localStorage.getItem("ema.junior.friends.v1") || "[]"); } catch { return []; } };
    function openFriends() {
      panel = "friends"; panelEl.hidden = false; root.dataset.panel = "friends";
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", "👥 دوستان من"));
      head.append(btn("✕", () => setPanel(null)));
      panelEl.append(head, el("p", "simsPanelNote", "به خانهٔ دوست‌هایت سر بزن، حرف بزن و دوست تازه پیدا کن."));
      const list = el("div", "simsShopList");
      const known = befriended();
      for (const f of FRIENDS) {
        const card = el("article", "simsCard");
        card.append(el("span", "simsCardIcon", known.includes(f.name) ? "💛" : "🏠"),
          el("b", "", f.name), el("small", "", f.desc + (known.includes(f.name) ? " · دوست تو" : "")));
        card.append(btn("سر بزن 🏠", () => {
          if (!known.includes(f.name)) {
            known.push(f.name);
            try { localStorage.setItem("ema.junior.friends.v1", JSON.stringify(known)); } catch {}
            notifySims({ icon: "✉️", title: f.name + " پیام داد",
              text: "«بیا خانه‌ام را ببین! 🏠»", tone: "friend" });
          }
          setPanel(null);
          window.__emaJuniorCity?.open?.("furnitureStore", { visit: f });
        }, "simsBuy"));
        list.append(card);
      }
      panelEl.append(list);
    }
    const CLASSES = [
      ["language", "کلاس زبان 🌍", "انگلیسی با بازی و تصویر"],
      ["math", "کلاس ریاضی 🧮", "مسئله‌های سرگرم‌کننده"],
      ["science", "کلاس علوم 🔬", "آزمایش و کشف دنیا"],
      ["research", "پژوهش 🔎", "سؤال بپرس و جواب پیدا کن"],
    ];
    const enrolled = () => { try { return JSON.parse(localStorage.getItem("ema.junior.classes.v1") || "[]"); } catch { return []; } };
    function openClasses() {
      panel = "classes"; panelEl.hidden = false; root.dataset.panel = "classes";
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", "🎓 کلاس‌های من"));
      head.append(btn("✕", () => setPanel(null)));
      panelEl.append(head, el("p", "simsPanelNote", "ثبت‌نام همهٔ کلاس‌ها رایگان است؛ هر روز درس تازه می‌آید و درس پاس‌شده تکرار نمی‌شود."));
      const list = el("div", "simsShopList");
      const mine = enrolled();
      for (const [key, name, desc] of CLASSES) {
        const card = el("article", "simsCard");
        card.append(el("span", "simsCardIcon", name.split(" ").pop()),
          el("b", "", name), el("small", "", desc));
        if (mine.includes(key)) {
          card.append(btn("درس امروز 📚", () => openLesson(key), "simsBuy"));
        } else {
          card.append(btn("ثبت‌نام رایگان ✔️", () => {
            mine.push(key);
            try { localStorage.setItem("ema.junior.classes.v1", JSON.stringify(mine)); } catch {}
            toast("در " + name + " ثبت‌نام شدی! 🎓");
            openClasses();
          }, "simsBuy"));
        }
        list.append(card);
      }
      panelEl.append(list);
    }
    function openFamilyBuilder() {
      panel = "family"; panelEl.hidden = false; root.dataset.panel = "family";
      panelEl.replaceChildren();
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", "👨‍👩‍👧‍👦 خانوادهٔ من"));
      panelEl.append(head, el("p", "simsPanelNote", "خانوادهٔ واقعی‌ات را بساز؛ اسم‌ها را بنویس تا در خانه کنارت باشند. هرکدام را نداری خالی بگذار."));
      const fields = [["mother", "اسم مادر"], ["father", "اسم پدر"], ["sib1", "اسم خواهر یا برادر"], ["sib2", "اسم خواهر یا برادر دوم"]];
      const inputs = {};
      for (const [key, label] of fields) {
        const wrap = el("label", "simsField", label);
        const input = el("input", "simsInput"); input.placeholder = label; input.maxLength = 24;
        inputs[key] = input; wrap.append(input); panelEl.append(wrap);
      }
      panelEl.append(btn("خانواده‌ام را بساز ✔️", () => {
        const cfg = {
          mother: inputs.mother.value.trim(), father: inputs.father.value.trim(),
          siblings: [inputs.sib1.value.trim(), inputs.sib2.value.trim()].filter(Boolean),
        };
        try { localStorage.setItem("ema.junior.family.v1", JSON.stringify(cfg)); } catch {}
        setPanel(null);
        toast("خانواده‌ات ساخته شد! دفعهٔ بعد که وارد خانه شوی کنارت هستند 👨‍👩‍👧‍👦");
      }, "simsBuy"));
      panelEl.append(btn("بعداً می‌سازم", () => {
        try { localStorage.setItem("ema.junior.family.v1", JSON.stringify({ mother: "مامان سارا", father: "بابا رضا", siblings: ["نیکا"] })); } catch {}
        setPanel(null);
      }));
    }
    function needAction(key) {
      if (buildMode) { toast("در حالت ساختن بازی متوقف است؛ «تمام شد» را بزن تا ادامه پیدا کند ▶️"); return; }
      if (key === "hunger") { openFoodMenu(); return; }
      const map = { hygiene: ["shower", "bathtub", "washbasin"], energy: ["double_bed", "bed_single", "sofa_l", "sofa3"],
        fun: ["television", "piano", "bookshelf", "console"], social: ["cat_bed"], bladder: ["toilet"] };
      const p = findPlacement(...(map[key] || []));
      if (p) { const placement = p; lifeAction(placement); }
      else toast("وسیلهٔ این نیاز در خانه نیست؛ از فروشگاه بالای صفحه بخر 🛍️");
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
        openActionMenu(contextAction.placement);
      } else if (contextAction.venue) {
        if (venue.action[0] === "gym") {
          const r = earnCredit("gym", 20, 2);
          home.needs.energy = Math.max(0, home.needs.energy - 12);
          home.needs.fun = Math.min(100, home.needs.fun + 30);
          sayMine("ورزش کردم، قوی شدم! 💪"); renderNeeds(); save();
          toast(r.ok ? "💪 ورزش تمام شد · +۲۰ کردیت محلی · موجودی: " + fa(r.balance)
                     : "امروز به سقف ورزش رسیدی؛ فردا دوباره بیا 💪 موجودی: " + fa(r.balance));
          refreshWallet();
        } else if (venue.action[0] === "study") {
          openLesson();
        } else if (venue.action[0] === "research") {
          const r = earnCredit("research", 30, 3);
          doAction("fun");
          toast(r.ok ? "🔎 تحقیق تمام شد · +۳۰ کردیت محلی · موجودی: " + fa(r.balance)
                     : "امروز به سقف تحقیق رسیدی؛ فردا دوباره بیا 🌟 موجودی: " + fa(r.balance));
          refreshWallet();
        } else doAction(venue.action[0]);
      }
    }

    /* ----- panels: shop / inventory ----- */
    function setPanel(next) {
      panel = next;
      root.dataset.panel = next || "";
      panelEl.hidden = !panel;
      shopBtn.classList.toggle("active", panel === "shop");
      invBtn.classList.toggle("active", panel === "inventory");
      if (panel) renderPanel();
    }
    function openTypeShop(key, swapId = null) {
      shopType = typeOf(key);
      swapTargetId = swapId;
      setPanel("shop");
    }
    /* ready-made rooms: buy once, several items are placed together */
    const ROOM_PACKS = [
      { key: "room_bedroom", name: "اتاق خواب آماده", icon: "🛏️", price: 520,
        desc: "تخت پرده‌دار، کمد لباس، پاتختی و فرش گرد",
        items: [["canopy_bed", -5.6, 3.4, 0], ["wardrobe", -7.4, .6, 90], ["bedside", -4.1, 2.2, 0], ["rug_round", -5.4, 1.2, 0]],
        replaces: ["double_bed", "bed_single", "canopy_bed", "wardrobe", "bedside", "rug_round"] },
      { key: "room_kitchen", name: "آشپزخانهٔ آماده", icon: "🍳", price: 640,
        desc: "یخچال، اجاق، سینک و جزیرهٔ آشپزخانه",
        items: [["fridge", -7.3, -5.2, 0], ["stove", -5.6, -5.4, 0], ["sink_cabinet", -3.7, -5.5, 0], ["kitchen_island", -4.7, -2.35, 0]],
        replaces: ["fridge", "stove", "sink_cabinet", "kitchen_island"] },
      { key: "room_bath", name: "حمام آماده", icon: "🛁", price: 430,
        desc: "وان، دوش، توالت فرنگی و روشویی",
        items: [["bathtub", 6.8, -5.3, 0], ["shower", 5.9, -3.4, 0], ["toilet", 7.4, -3.3, 0], ["washbasin", 6.6, -2.9, 180]],
        replaces: ["bathtub", "shower", "toilet", "washbasin"] },
    ];
    function buyRoomPack(pack, btnEl) {
      if (!wallet.spend(pack.price)) {
        toast("برای " + pack.name + " " + fa(pack.price) + " کردیت لازم است؛ مأموریت، درس یا باغچه انجام بده 🪙");
        return;
      }
      home.placements = home.placements.filter((x) => !pack.replaces.includes(baseKeyOf(x.key)));
      for (const [key, x, z, rot] of pack.items)
        home.placements.push({ id: nextId(), key, x, z, rot });
      rebuildItems(); save(); refreshWallet();
      root.dataset.lastRoomPack = pack.key;
      toast(pack.icon + " " + pack.name + " خریداری و چیده شد! 🎉");
      sayMine("اتاق تازه‌ام آماده شد!");
      renderPanel();
    }
    function sellPlacement(placement) {
      const item = itemOf(placement.key);
      const value = Math.max(5, Math.round((item?.price_credits || 40) / 2));
      home.placements = home.placements.filter((x) => x.id !== placement.id);
      wallet.add(value);
      rebuildItems(); save(); refreshWallet();
      root.dataset.lastSale = placement.key + ":" + value;
      toast("💰 " + (item?.name_fa || "وسیله") + " فروخته شد؛ +" + fa(value) + " کردیت برگشت.");
      renderPanel();
    }
    function shopCard(item, extraSmall = "") {
      const card = el("article", "simsCard");
      card.dataset.key = item.item_key;
      const pv = el("img", "simsCardPreview"); pv.src = previewFor(item.item_key); pv.alt = item.name_fa;
      const price = el("span", "simsPrice", "🪙 " + fa(item.price_credits));
      const stars = el("span", "simsStars", starsText(item));
      stars.title = "کیفیت " + fa(qualityStars(item)) + " از ۳";
      card.append(pv, el("b", "", item.name_fa), stars, price);
      if (extraSmall) card.append(el("small", "", extraSmall));
      const buy = btn("خرید", () => buyItem(item, buy), "simsBuy");
      card.append(buy);
      if (item.local && !item.key.startsWith("seed_"))
        card.append(btn("🎨 مدل‌ها", () => openTypeShop(item.key), "simsModelsBtn"));
      return card;
    }
    function renderPanel() {
      panelEl.replaceChildren();
      panelEl.classList.toggle("simsShopBlue", panel === "shop");
      panelEl.dir = "rtl";
      const head = el("div", "simsPanelHead");
      head.append(el("b", "", panel === "shop"
        ? (shopType ? "🛍️ مدل‌های " + shopType + (swapTargetId ? " · تعویض" : "") : "🛍️ فروشگاه خانه")
        : "🎒 وسایل من"));
      const close = btn("✕", () => setPanel(null)); head.append(close);
      panelEl.append(head);
      if (panel === "shop") {
        panelEl.append(el("p", "simsPanelNote",
          "با کردیت محلی بخر؛ کردیت از مأموریت روزانه، درس، تحقیق و برداشت باغچه می‌آید." +
          (apiBalance !== null ? " وسایل حساب با کردیت حساب خریده می‌شوند." : "")));
        if (shopType) {
          const back = btn("⬅️ همهٔ دسته‌ها", () => { shopType = null; swapTargetId = null; renderPanel(); });
          panelEl.append(back);
          const models = variantsOfType(shopType);
          panelEl.append(el("p", "simsPanelNote", fa(models.length) + " مدل " + shopType + "؛ هر مدل رنگ و فرم خودش را دارد."));
          const list = el("div", "simsShopList");
          const current = swapTargetId ? home.placements.find((x) => x.id === swapTargetId) : null;
          for (const item of models) {
            const card = el("article", "simsCard");
            card.dataset.key = item.item_key;
            const swatch = el("span", "simsSwatch");
            swatch.style.background = "#" + VARIANT_COLORS[item.colorIndex][1].toString(16).padStart(6, "0");
            const pv = el("img", "simsCardPreview"); pv.src = previewFor(item.item_key); pv.alt = item.name_fa;
            const stars = el("span", "simsStars", starsText(item));
            card.append(pv, swatch, el("b", "", item.name_fa), stars,
              el("span", "simsPrice", "🪙 " + fa(item.price_credits)),
              el("small", "", VARIANT_FORMS[item.form] + " · " + VARIANT_COLORS[item.colorIndex][0]));
            if (current) {
              const diff = item.price_credits - (itemOf(current.key)?.price_credits || 0);
              const label = current.key === item.key ? "مدل فعلی ✔️"
                : diff > 0 ? "تعویض · +" + fa(diff) + " کردیت"
                : diff < 0 ? "تعویض · " + fa(-diff) + " کردیت برمی‌گردد" : "تعویض رایگان";
              const swap = btn(label, () => swapItem(item, swap), "simsBuy");
              swap.disabled = current.key === item.key;
              card.append(swap);
            } else {
              const buy = btn("خرید", () => buyItem(item, buy), "simsBuy");
              card.append(buy);
            }
            list.append(card);
          }
          panelEl.append(list);
          return;
        }
        const cats = el("div", "simsCats");
        for (const [key, label] of Object.entries(CATS)) {
          const b = btn(label, () => { shopCat = key; renderPanel(); },
            "simsCatBtn" + (key === shopCat ? " active" : ""));
          b.dataset.cat = key;
          cats.append(b);
        }
        panelEl.append(cats);
        root.dataset.shopCat = shopCat;
        const list = el("div", "simsShopList");
        if (shopCat === "rooms") {
          for (const pack of ROOM_PACKS) {
            const card = el("article", "simsCard simsRoomCard");
            card.dataset.key = pack.key;
            const pv = el("img", "simsCardPreview");
            pv.src = previewFor(pack.items[0][0]); pv.alt = pack.name;
            card.append(pv, el("b", "", pack.icon + " " + pack.name),
              el("span", "simsStars", "★★★"),
              el("span", "simsPrice", "🪙 " + fa(pack.price)),
              el("small", "", pack.desc + "؛ همه با هم چیده می‌شوند."));
            const buy = btn("خرید و چیدن اتاق", () => buyRoomPack(pack, buy), "simsBuy");
            card.append(buy);
            list.append(card);
          }
        } else if (shopCat === "move") {
          panelEl.append(el("p", "simsPanelNote", "وسیله‌ای از خانه را انتخاب کن: جابه‌جاش کن یا بفروش و نصف قیمتش برگردد."));
          if (!home.placements.length) panelEl.append(el("p", "simsPanelNote", "خانه خالی است."));
          for (const placement of [...home.placements]) {
            const item = itemOf(placement.key) || { name_fa: placement.key, price_credits: 40, item_key: placement.key };
            const value = Math.max(5, Math.round((item.price_credits || 40) / 2));
            const card = el("article", "simsCard");
            card.dataset.key = placement.key; card.dataset.placement = placement.id;
            const pv = el("img", "simsCardPreview"); pv.src = previewFor(placement.key); pv.alt = item.name_fa;
            card.append(pv, el("b", "", item.name_fa),
              el("small", "", "فروش: +" + fa(value) + " کردیت"));
            card.append(btn("🔀 جابه‌جا کن", () => {
              selected = { type: "item", id: placement.id };
              setPanel(null); setBuild(true); highlight(); renderBuildBar();
              toast("وسیله را بکش تا جابه‌جا شود 🔀");
            }, "simsBuy"));
            const sell = btn("💰 بفروش", () => sellPlacement(placement), "simsSellBtn");
            sell.dataset.sell = placement.id;
            card.append(sell);
            list.append(card);
          }
        } else if (shopCat === "mine") {
          const seedInfo = Object.entries(CROPS)
            .map(([k, c]) => c.icon + " " + c.name + ": " + fa(garden.seeds[k] || 0)).join(" · ");
          panelEl.append(el("p", "simsPanelNote", "بذرهای باغچه: " + seedInfo));
          const entries = Object.entries(home.inventory).filter(([, q]) => q > 0);
          if (!entries.length) panelEl.append(el("p", "simsPanelNote", "هنوز وسیله‌ای در انبار نداری؛ از دسته‌ها بخر."));
          for (const [key, qty] of entries) {
            const item = itemOf(key); if (!item) continue;
            const card = el("article", "simsCard");
            card.dataset.key = key;
            const pv = el("img", "simsCardPreview"); pv.src = previewFor(key); pv.alt = item.name_fa;
            card.append(pv, el("b", "", item.name_fa),
              el("span", "simsStars", starsText(item)),
              el("small", "", "تعداد: " + fa(qty)));
            card.append(btn("در خانه بگذار", () => startPlacing(key), "simsBuy"));
            list.append(card);
          }
        } else {
          const TRADITIONAL = ["samovar", "kilim_rug", "sofre", "calligraphy", "rug_persian"];
          const shopItems = catalog().filter((i) => shopCatOf(i) === shopCat && !i.variant)
            .sort((a, b) => (TRADITIONAL.includes(a.key) ? 1 : 0) - (TRADITIONAL.includes(b.key) ? 1 : 0));
          for (const item of shopItems)
            list.append(shopCard(item,
              (TRADITIONAL.includes(item.key) ? "سنتی · " : "") + (item.local ? "کردیت محلی" : "کردیت حساب")));
          if (!shopItems.length) panelEl.append(el("p", "simsPanelNote", "در این دسته فعلاً قلمی نیست."));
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
          const pv = el("img", "simsCardPreview"); pv.src = previewFor(key); pv.alt = item.name_fa;
          card.append(pv,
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
        if (item.item_key.startsWith("seed_") && CROPS[item.item_key.slice(5)]) {
          const cropKey = item.item_key.slice(5);
          garden.seeds[cropKey] = (garden.seeds[cropKey] || 0) + 1;
          saveGarden();
          toast(item.name_fa + " خریداری شد؛ در کیسهٔ بذر باغچه است 🌱");
        } else {
          home.inventory[item.item_key] = (home.inventory[item.item_key] || 0) + 1;
          toast(item.name_fa + " خریداری شد؛ در «وسایل من» است. 🎉");
        }
        save(); refreshWallet();
        sayMine("یه " + item.name_fa + " خریدم!");
      } catch (e) {
        toast(e?.message || "خرید انجام نشد.");
      } finally { buyBtn.disabled = false; }
    }
    function swapItem(item, swapBtn) {
      const placement = home.placements.find((x) => x.id === swapTargetId);
      if (!placement) { toast("وسیله‌ای برای تعویض انتخاب نشده."); return; }
      const diff = item.price_credits - (itemOf(placement.key)?.price_credits || 0);
      if (diff > 0 && !wallet.spend(diff)) {
        toast("کردیت محلی کافی نیست؛ مأموریت، درس یا تحقیق انجام بده. 🪙");
        return;
      }
      if (diff < 0) wallet.add(-diff);
      placement.key = item.key;
      rebuildItems(); save(); refreshWallet(); highlight();
      toast("مدل عوض شد: " + item.name_fa + (diff ? " · تفاوت قیمت: " + fa(Math.abs(diff)) + " کردیت" : "") + " 🎉");
      sayMine("مدلش رو عوض کردم!");
      swapTargetId = null; shopType = null;
      setPanel(null);
      if (buildMode) renderBuildBar();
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
      const isGardenItem = shopCatOf(itemOf(key) || { key }) === "garden";
      const placement = { id: nextId(), key, x: clampX(x),
        z: isGardenItem ? Math.max(-5.4, Math.min(11.2, z)) : clampZ(z), rot: 0 };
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
    const bounds = () => {
      const e = home.expansion || 0;
      return {
        minX: -BOUNDS.x - (e >= 2 ? 4 : 0), maxX: BOUNDS.x + (e >= 1 ? 4 : 0),
        minZ: -BOUNDS.z - (e >= 3 ? 3.5 : 0), maxZ: BOUNDS.z,
      };
    };
    const clampX = (x) => { const b = bounds(); return Math.max(b.minX + .6, Math.min(b.maxX - .6, x)); };
    const clampZ = (z) => { const b = bounds(); return Math.max(b.minZ + .6, Math.min(b.maxZ - .6, z)); };
    const clampWorldX = (x) => { const b = bounds(); return Math.max((b.minX + .45) * HS, Math.min((b.maxX - .45) * HS, x)); };
    const clampWorldZ = (z) => { const b = bounds(); return Math.max((b.minZ + .45) * HS, Math.min((b.maxZ + 5.4) * HS, z)); }; // front yard + garden reachable

    /* ----- build mode ----- */
    let speedBeforeBuild = 1;
    function setSpeed(next) {
      speed = next;
      iconBtn(speedBtn, speed === 0 ? "⏸️" : speed === 1 ? "▶️" : "⏩",
        speed === 0 ? "سرعت: توقف" : speed === 1 ? "سرعت: عادی" : "سرعت: تند", "simsTopIcon");
      root.dataset.speed = String(speed);
    }
    function setBuild(on) {
      const was = buildMode;
      buildMode = on && !isVenue;
      if (buildMode && !was) { speedBeforeBuild = speed === 0 ? 1 : speed; setSpeed(0); toast("⏸️ بازی متوقف شد؛ خانه را بچین، بعد پلی می‌شود."); }
      if (!buildMode && was) { setSpeed(speedBeforeBuild); toast("▶️ بازی ادامه پیدا کرد."); }
      root.dataset.build = buildMode ? "1" : "0";
      buildBtn.classList.toggle("active", buildMode);
      iconBtn(buildBtn, buildMode ? "✔️" : ICONS.chair, buildMode ? "تمام شد" : "ساختن", "simsDockBuild");
      root.dataset.mode = buildMode ? "build" : "life";
      if (buildMode) { moreMenu.hidden = true; root.dataset.more = ""; hideActionMenu(); hideSeedBar(); }
      buildBar.hidden = !buildMode;
      if (buildMode) { setCamera("plan"); renderBuildBar(); }
      else { selected = null; highlight(); }
    }
    function renderBuildBar() {
      buildBar.replaceChildren();
      buildBar.append(el("b", "", "حالت ساختن: دیوار یا وسیله را بکش"));
      const exp = home.expansion || 0;
      buildBar.append(btn(exp >= 3 ? "🏠 خانه کامل است" : "🏠 خانه را بزرگ‌تر کن · " + fa(EXPAND_COSTS[exp]) + " کردیت",
        () => expandHome()));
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
          buildBar.append(btn("🎨 مدل‌های دیگر", () => openTypeShop(p.key, p.id)));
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
        mesh.scale.set((on ? 1.06 : 1) / HS, on ? 1.06 : 1, (on ? 1.06 : 1) / HS);
      }
    }

    /* ----- camera + zoom (buttons, wheel, two-finger pinch) ----- */
    const cam = { yaw: Math.PI, pitch: .42, planX: 0, planZ: 0, planDist: 22.5 };
    const ZOOM_MIN = .55, ZOOM_MAX = 2.8;
    let zoom = 1, zoomTarget = 1;
    root.dataset.zoom = "1";
    function setZoom(next) {
      zoomTarget = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
      root.dataset.zoom = zoomTarget.toFixed(2);
    }
    function resetView() {
      setZoom(1 / (1 + (home.expansion || 0) * .22));
      cam.planX = 0; cam.planZ = 0;
      toast(cameraMode === "plan" ? "نمای کامل خانه 🏠" : "دوربین برگشت به حالت عادی 🎥");
    }
    function setCamera(mode) {
      cameraMode = mode;
      root.dataset.camera = mode;
      iconBtn(camBtn, mode === "plan" ? "🧍" : "🗺️", mode === "plan" ? "سوم‌شخص" : "پلان");
      applyWallHeights();
    }
    function updateCamera(dt) {
      // smooth zoom toward the target in both camera modes
      zoom += (zoomTarget - zoom) * Math.min(1, dt * 9 + .08);
      if (Math.abs(zoomTarget - zoom) < .002) zoom = zoomTarget;
      if (cameraMode === "plan") {
        // isometric-style plan; pull back on narrow/portrait screens so
        // the whole house stays in frame. Zoom keeps the view centre fixed.
        const fit = camera.aspect >= 1.3 ? 1 : Math.min(1.85, 1.3 / Math.max(.45, camera.aspect));
        const d = cam.planDist * fit / zoom;
        camera.position.set(cam.planX, d * .74, cam.planZ + d * .68); // Sims-like ~52deg elevation: walls/furniture depth reads 3D
        camera.lookAt(cam.planX, 0, cam.planZ - .6);
      } else {
        const back = 5.6 / zoom;
        const height = Math.max(1.5, (1.6 + cam.pitch * 3.6) / Math.sqrt(zoom));
        const tx = avatarState.x + Math.sin(cam.yaw) * back;
        const tz = avatarState.z + Math.cos(cam.yaw) * back;
        camera.position.lerp(new T.Vector3(tx, height, tz), Math.min(1, dt * 7 + .05));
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
    const activePointers = new Map();
    let pinch = null;
    canvas.addEventListener("pointerdown", (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const [a, b] = [...activePointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: zoomTarget };
        drag = null;
        return;
      }
      drag = { x: e.clientX, y: e.clientY, moved: false, target: null, grabDX: 0, grabDZ: 0 };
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
          const fp = floorPoint(e);
          const obj = selected.type === "wall"
            ? home.walls.find((w) => w.id === selected.id)
            : home.placements.find((x) => x.id === selected.id);
          if (fp && obj) { drag.grabDX = obj.x - fp.x / HS; drag.grabDZ = obj.z - fp.z / HS; }
          highlight(); renderBuildBar();
        }
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && activePointers.size >= 2) {
        const [a, b] = [...activePointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.dist > 0) setZoom(pinch.zoom * dist / pinch.dist);
        return;
      }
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
              wall.x = clampX(snap(p.x / HS + drag.grabDX)); wall.z = clampZ(snap(p.z / HS + drag.grabDZ));
              const mesh = wallMeshes.get(wall.id);
              if (mesh) mesh.position.set(wall.x, 0, wall.z);
            }
          } else {
            const item = home.placements.find((x) => x.id === drag.target.id);
            if (item) {
              item.x = clampX(snap(p.x / HS + drag.grabDX)); item.z = clampZ(snap(p.z / HS + drag.grabDZ));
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
        cam.planX = Math.max(-12, Math.min(12, cam.planX - dx * scale));
        cam.planZ = Math.max(-10, Math.min(10, cam.planZ - dy * scale));
      }
      drag.x = e.clientX; drag.y = e.clientY;
    });
    canvas.addEventListener("pointercancel", (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinch = null;
      if (drag?.target) save();
      drag = null;
    });
    canvas.addEventListener("pointerup", (e) => {
      activePointers.delete(e.pointerId);
      if (pinch) { if (activePointers.size < 2) pinch = null; drag = null; return; }
      if (!drag) return;
      const wasDrag = drag.moved, target = drag.target;
      drag = null;
      if (buildMode && target) { save(); return; }
      if (wasDrag) return;
      const p = floorPoint(e);
      if (!p) return;
      if (pendingKey) { placePending(p.x / HS, p.z / HS); return; }
      if (buildMode) return;
      if (!isVenue) {
        const r = canvas.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const plotHit = ray.intersectObjects(gardenMeshes, true)
          .find((h) => h.object.userData.plotIndex !== undefined);
        if (plotHit) { openGardenMenu(plotHit.object.userData.plotIndex); return; }
        const hit = ray.intersectObjects([...itemMeshes.values()], true)
          .find((h) => h.object.userData.placementId);
        if (hit) {
          const placement = home.placements.find((x) => x.id === hit.object.userData.placementId);
          if (placement) { openActionMenu(placement); return; }
        }
      }
      // Sims click-to-walk
      setAvatarTarget(clampWorldX(p.x), clampWorldZ(p.z));
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      setZoom(zoomTarget * Math.exp(-e.deltaY * .0016));
    }, { passive: false });
    canvas.addEventListener("dblclick", (e) => {
      e.preventDefault();
      setZoom(zoomTarget > 1.4 ? 1 : 2);
    });

    /* ----- movement + collision: real walls, doors only -----
       Every actor (player, family, guests, venue staff) moves with
       segment collision against the shell + interior walls, and
       click/activity/NPC targets are routed with grid A* so routes
       go through door gaps instead of through walls. */
    const ACTOR_R = .34;
    function wallSegments() {
      const segs = [];
      if (isVenue) return segs;
      const b = bounds();
      const x0 = b.minX * HS, x1 = b.maxX * HS, z0 = b.minZ * HS, zF = 6 * HS;
      segs.push({ x0, z0, x1, z1: z0 });                 // back wall
      segs.push({ x0, z0, x1: x0, z1: zF });             // left wall
      segs.push({ x0: x1, z0, x1, z1: zF });             // right wall
      segs.push({ x0, z0: zF, x1: 1.08 * HS, z1: zF });  // front wall, door gap
      segs.push({ x0: 2.92 * HS, z0: zF, x1, z1: zF });
      for (const wall of home.walls) {
        const horiz = wall.rot === 0, half = wall.len * HS / 2;
        const wx = wall.x * HS, wz = wall.z * HS;
        segs.push(horiz ? { x0: wx - half, z0: wz, x1: wx + half, z1: wz }
                        : { x0: wx, z0: wz - half, x1: wx, z1: wz + half });
      }
      return segs;
    }
    function pointBlocked(x, z, r = ACTOR_R) {
      if (isVenue) return x < -8.4 || x > 8.4 || z < -5.4 || z > 5.4;
      const b = bounds();
      if (x < (b.minX + .45) * HS || x > (b.maxX - .45) * HS ||
          z < (b.minZ + .45) * HS || z > (b.maxZ + 5.4) * HS) return true;
      for (const sg of wallSegments()) {
        const minX = Math.min(sg.x0, sg.x1) - r, maxX = Math.max(sg.x0, sg.x1) + r;
        const minZ = Math.min(sg.z0, sg.z1) - r, maxZ = Math.max(sg.z0, sg.z1) + r;
        if (x > minX && x < maxX && z > minZ && z < maxZ) return true;
      }
      return false;
    }
    function segmentBlocked(x0, z0, x1, z1, r = ACTOR_R) {
      const d = Math.hypot(x1 - x0, z1 - z0), steps = Math.max(1, Math.ceil(d / .1));
      for (let i = 1; i <= steps; i++)
        if (pointBlocked(x0 + (x1 - x0) * i / steps, z0 + (z1 - z0) * i / steps, r)) return true;
      return false;
    }
    // axis-separated slide: diagonal input slides along a wall, never crosses it
    function resolveMove(px, pz, nx, nz, r = ACTOR_R) {
      if (!segmentBlocked(px, pz, nx, nz, r)) return [nx, nz];
      if (!segmentBlocked(px, pz, nx, pz, r)) return [nx, pz];
      if (!segmentBlocked(px, pz, px, nz, r)) return [px, nz];
      return [px, pz];
    }
    function collide(x, z) { // legacy point resolve (separation pushes)
      if (!pointBlocked(x, z)) return [x, z];
      for (let d = .12; d < 1.6; d += .12)
        for (const [dx, dz] of [[d,0],[-d,0],[0,d],[0,-d],[d,d],[-d,d],[d,-d],[-d,-d]])
          if (!pointBlocked(x + dx, z + dz)) return [x + dx, z + dz];
      return [x, z];
    }
    function findPath(sx, sz, tx, tz) {
      if (!segmentBlocked(sx, sz, tx, tz)) return [{ x: tx, z: tz }];
      const cell = .45;
      const b = bounds();
      const minX = isVenue ? -8.4 : (b.minX + .3) * HS, maxX = isVenue ? 8.4 : (b.maxX - .3) * HS;
      const minZ = isVenue ? -5.4 : (b.minZ + .3) * HS, maxZ = isVenue ? 5.4 : (b.maxZ + 5.55) * HS;
      const W = Math.ceil((maxX - minX) / cell) + 1, H = Math.ceil((maxZ - minZ) / cell) + 1;
      const cx = (x) => Math.max(0, Math.min(W - 1, Math.round((x - minX) / cell)));
      const cz = (z) => Math.max(0, Math.min(H - 1, Math.round((z - minZ) / cell)));
      const wx = (i) => minX + i * cell, wz = (j) => minZ + j * cell;
      const free = new Uint8Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++)
        free[j * W + i] = pointBlocked(wx(i), wz(j), .3) ? 0 : 1;
      const nearestFree = (i, j) => {
        if (free[j * W + i]) return [i, j];
        for (let d = 1; d < 8; d++)
          for (let dj = -d; dj <= d; dj++) for (let di = -d; di <= d; di++) {
            const ni = i + di, nj = j + dj;
            if (ni >= 0 && nj >= 0 && ni < W && nj < H && free[nj * W + ni]) return [ni, nj];
          }
        return [i, j];
      };
      const [si, sj] = nearestFree(cx(sx), cz(sz));
      const [ti, tj] = nearestFree(cx(tx), cz(tz));
      const open = [[0, si, sj]], came = new Map(), gScore = new Map([[sj * W + si, 0]]);
      const heur = (i, j) => Math.hypot(i - ti, j - tj);
      let found = false;
      while (open.length) {
        let bi = 0;
        for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
        const [, i, j] = open.splice(bi, 1)[0];
        if (i === ti && j === tj) { found = true; break; }
        const g = gScore.get(j * W + i) ?? Infinity;
        for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= W || nj >= H || !free[nj * W + ni]) continue;
          if (di && dj && (!free[j * W + ni] || !free[nj * W + i])) continue; // no corner cutting
          const ng = g + Math.hypot(di, dj);
          if (ng < (gScore.get(nj * W + ni) ?? Infinity)) {
            gScore.set(nj * W + ni, ng);
            came.set(nj * W + ni, j * W + i);
            open.push([ng + heur(ni, nj), ni, nj]);
          }
        }
      }
      if (!found) return null;
      const cells = [];
      let cur = tj * W + ti;
      while (cur !== undefined) { cells.push([cur % W, Math.floor(cur / W)]); cur = came.get(cur); }
      cells.reverse();
      let pts = cells.map(([i, j]) => ({ x: wx(i), z: wz(j) }));
      pts.push({ x: tx, z: tz });
      // line-of-sight smoothing, still wall-checked
      const smooth = [];
      let from = { x: sx, z: sz }, idx = 0;
      while (idx < pts.length) {
        let far = idx;
        for (let k = pts.length - 1; k > idx; k--)
          if (!segmentBlocked(from.x, from.z, pts[k].x, pts[k].z, .3)) { far = k; break; }
        smooth.push(pts[far]); from = pts[far]; idx = far + 1;
      }
      return smooth;
    }
    function setAvatarTarget(x, z, then = null) {
      const path = findPath(avatarState.x, avatarState.z, x, z);
      if (!path || !path.length) { avatarState.target = null; return false; }
      avatarState.target = { ...path[0], queue: path.slice(1), then };
      return true;
    }
    function moveAvatar(dt) {
      let ix = axis.x, iy = axis.y;
      if (keys.has("a")) ix -= 1; if (keys.has("d")) ix += 1;
      if (keys.has("w")) iy += 1; if (keys.has("s")) iy -= 1;
      const mag = Math.min(1, Math.hypot(ix, iy));
      let vx = 0, vz = 0;
      if (mag > .05) {
        avatarState.target = null;
        if (cameraMode === "third") {
          const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
          vx = (ix * c - iy * s); vz = (-ix * s - iy * c);
        } else { vx = ix; vz = -iy; }
        const m = Math.hypot(vx, vz) || 1;
        vx = vx / m * mag; vz = vz / m * mag;
      } else if (avatarState.target) {
        const dx = avatarState.target.x - avatarState.x, dz = avatarState.target.z - avatarState.z;
        const dist = Math.hypot(dx, dz);
        if (dist < .24) {
          const queue = avatarState.target.queue || [], then = avatarState.target.then;
          avatarState.target = queue.length ? { ...queue[0], queue: queue.slice(1), then } : null;
          if (!avatarState.target && then) then();
        } else { vx = dx / dist; vz = dz / dist; }
      }
      const speedNow = Math.hypot(vx, vz) * 3.4;
      avatarState.speed = speedNow;
      if (speedNow > .05) {
        const [nx, nz] = resolveMove(avatarState.x, avatarState.z,
          avatarState.x + vx * 3.4 * dt, avatarState.z + vz * 3.4 * dt);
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
      plumbob.position.set(avatarState.x, 2.02 * playerScale() + Math.sin(performance.now() / 420) * .07, avatarState.z);
      plumbob.rotation.y += dt * 2.4;
    }
    function moveNpcs(dt, now) {
      for (const npc of npcs) {
        if (athletes.includes(npc)) continue;
        if (!npc.path || !npc.path.length) {
          npc.wait -= dt;
          if (npc.wait <= 0) {
            npc.wait = 3 + Math.random() * 5;
            let tx, tz;
            if (isVenue) { tx = (Math.random() - .5) * 5; tz = -3 + Math.random() * 2; }
            else {
              const spots = [[-5.6, -3.2], [4.6, .4], [-5.2, 4.6], [6.2, 3.4], [.6, 4.8], [-3.4, -4.2], [1.8, -2.6], [-6.4, .8], [2, 8.6]];
              const s = spots[(npcs.indexOf(npc) * 3 + Math.floor(Math.random() * spots.length)) % spots.length];
              tx = (s[0] + (Math.random() - .5)) * HS; tz = (s[1] + (Math.random() - .5)) * HS;
            }
            npc.path = findPath(npc.mesh.position.x, npc.mesh.position.z, tx, tz) || [];
            npc.tx = tx; npc.tz = tz;
          }
        }
        let moving = 0;
        if (npc.path && npc.path.length) {
          const wp = npc.path[0];
          const dx = wp.x - npc.mesh.position.x, dz = wp.z - npc.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < .26) npc.path.shift();
          else {
            moving = 1;
            const step = Math.min(dist, dt * 1.15);
            const [nx, nz] = resolveMove(npc.mesh.position.x, npc.mesh.position.z,
              npc.mesh.position.x + dx / dist * step, npc.mesh.position.z + dz / dist * step);
            npc.mesh.position.x = nx; npc.mesh.position.z = nz;
            npc.mesh.rotation.y = Math.atan2(dx, dz);
            npc.phase += dt * 6;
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
      separatePeople();
    }
    // personal space, wall-safe: pushes resolve through the same collision
    function separatePeople() {
      const people = npcs.filter((n) => !athletes.includes(n));
      for (let i = 0; i < people.length; i++) {
        const a = people[i].mesh.position, ox = a.x, oz = a.z;
        const pushFrom = (x, z, min) => {
          const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz);
          if (d > .001 && d < min) { a.x += dx / d * (min - d) * .5; a.z += dz / d * (min - d) * .5; }
          else if (d <= .001) a.x += min * .5;
        };
        pushFrom(avatarState.x, avatarState.z, 1.15);
        for (let j = 0; j < people.length; j++)
          if (j !== i) pushFrom(people[j].mesh.position.x, people[j].mesh.position.z, 1.15);
        const [cx, cz] = resolveMove(ox, oz, a.x, a.z);
        a.x = cx; a.z = cz;
      }
    }
    // name tags never sit on top of each other: lift the lower one
    function deoverlapNameTags() {
      const tags = [...npcs.map((n) => n.tag), myTag].filter((t) => !t.hidden);
      const boxes = tags.map((t) => ({ t, x: parseFloat(t.style.left) || 0, y: parseFloat(t.style.top) || 0 }));
      boxes.sort((a, b) => a.y - b.y);
      // room tags yield to name tags instead of sitting under them
      for (const room of labels.querySelectorAll(".simsRoomTag")) {
        if (room.hidden) continue;
        const rx = parseFloat(room.style.left) || 0, ry = parseFloat(room.style.top) || 0;
        if (boxes.some((b) => Math.abs(b.x - rx) < 105 && Math.abs(b.y - ry) < 30))
          room.style.top = (ry + 30) + "px";
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (Math.abs(a.x - b.x) < 110 && Math.abs(a.y - b.y) < 26) {
          b.y = a.y - 28; b.t.style.top = b.y + "px";
        }
      }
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
        place(tag, Number(tag.dataset.x) * HS, tag.classList.contains("simsGardenTag") ? .55 : .1, Number(tag.dataset.z) * HS);
      }
      for (const npc of npcs) place(npc.tag, npc.mesh.position.x, 1.92, npc.mesh.position.z);
      place(myTag, avatarState.x, 1.9 * playerScale(), avatarState.z);
      deoverlapNameTags();
    }
    function updateContext() {
      let best = null, bestDist = 2.6;
      for (const npc of npcs) {
        const d = Math.hypot(npc.mesh.position.x - avatarState.x, npc.mesh.position.z - avatarState.z);
        if (d < bestDist) { bestDist = d; best = { npc, label: "سلام کن به " + npc.name + " 👋" }; }
      }
      if (!best && !isVenue) {
        for (const p of home.placements) {
          if (!ACTIONS[baseKeyOf(p.key)]) continue;
          const d = Math.hypot(p.x * HS - avatarState.x, p.z * HS - avatarState.z);
          if (d < 2.4 && d < bestDist) { bestDist = d; best = { placement: p, label: ACTIONS[baseKeyOf(p.key)][1] }; }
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
      const ratio = Math.min(devicePixelRatio || 1, QUALITY[quality].pixelRatio, 1920 / w, 1200 / h) * (Number(document.documentElement.dataset.emaV5Scale || 1) || 1);
      renderer.setPixelRatio(Math.max(.5, ratio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    // city-v5 graphics panel drives the home/venue scene too
    const onV5Quality = (e) => {
      if (dead) return;
      const q = e.detail?.quality;
      if (q && QUALITY[q] && q !== quality) {
        quality = q; root.dataset.quality = quality;
        sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      resize();
    };
    const onV5Scale = () => { if (!dead) resize(); };
    document.addEventListener("ema-v5-quality", onV5Quality);
    document.addEventListener("ema-v5-scale", onV5Scale);
    buildShell();
    buildGarden();
    buildAnnex();
    rebuildWalls();
    rebuildItems();
    renderNeeds();
    // explicit: a fresh visit always opens in plan view from above
    cam.planX = 0; cam.planZ = 0; cam.planDist = 22.5;
    setCamera("plan");
    root.dataset.camera = "plan";
    updateCamera(0);
    if (panel) { if (!isVenue && !visit) setBuild(true); setPanel(panel); }
    if (!isVenue && !visit && !familyCfg) setTimeout(() => openFamilyBuilder(), 700);
    if (!isVenue && !visit) setTimeout(() => {
      const h = Math.floor(home.clockMin / 60) % 24;
      const meal = h >= 11 && h < 15 ? "ناهار" : h >= 18 && h < 22 ? "شام" : null;
      if (meal) toast("🍽️ " + (familyCfg?.mother || "مامان") + ": بیا " + meal + "ت حاضره، سر میز بخور!");
      if (home.needs.energy < 35) toast("😴 خسته‌ای؛ برو بخواب تا انرژی بگیری.");
      else if (home.needs.hygiene < 35) toast("🚿 وقتشه دوش بگیری تا تازه شوی.");
    }, 2600);
    let last = performance.now(), frame = 0, needTick = 0, frameCount2 = 0;
    updateDayNight();
    const loop = (now) => {
      if (dead) return;
      frame = requestAnimationFrame(loop);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (speed > 0) {
        home.clockMin = (home.clockMin + dt * speed * 1.6) % 1440;
        needTick += dt * speed;
        // crops also grow with game time (a stage roughly every 45 s)
        let gardenGrew = false;
        for (const plot of garden.plots) {
          if (plot && (plot.g || 0) < 3) {
            const before = Math.floor(plot.g || 0);
            plot.g = Math.min(3, (plot.g || 0) + dt * speed / 45);
            if (Math.floor(plot.g) !== before) {
              gardenGrew = true;
              if (plot.g >= 3) notifySims({ icon: CROPS[plot.crop].icon,
                title: CROPS[plot.crop].name + " آمادهٔ برداشت است!",
                text: "روی کرت بزن و برداشت کن 🧺", tone: "garden" });
            }
          }
        }
        if (gardenGrew) { saveGarden(); buildGarden(); }
        if (needTick > 2) {
          needTick = 0;
          home.needs.hunger = Math.max(0, home.needs.hunger - .55);
          home.needs.energy = Math.max(0, home.needs.energy - .4);
          home.needs.hygiene = Math.max(0, home.needs.hygiene - .3);
          home.needs.social = Math.max(0, home.needs.social - .35);
          home.needs.fun = Math.max(0, home.needs.fun - .45);
          home.needs.bladder = Math.max(0, (home.needs.bladder ?? 84) - .38);
          renderNeeds();
        }
      }
      if (!activity || speed > 0) moveAvatar(dt);
      tickActivity(now);
      if (speed > 0) moveNpcs(dt * (speed === 3 ? 1.7 : 1), now);
      for (let i = 0; i < athletes.length; i++) {
        const npc = athletes[i], parts = npc.mesh.userData.parts;
        if (!parts) continue;
        const lift = Math.sin(now / 380 + i * 2.1);
        parts.armL.rotation.x = -1.15 + lift * .85;      // dumbbell curls
        parts.armR.rotation.x = -1.15 - lift * .85;
        parts.legL.rotation.x = .12; parts.legR.rotation.x = -.12;
        npc.mesh.position.y = Math.abs(Math.sin(now / 380 + i * 2.1)) * .03;
        npc.mesh.rotation.y = Math.PI + Math.sin(now / 2400 + i) * .25;
      }
      applyWallHeights();
      if ((frameCount2 = (frameCount2 + 1) % 30) === 0) updateDayNight();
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
      home, wallet, root, scene: () => scene, renderer: () => renderer, camera: () => camera,
      setCamera, setBuild, setPanel, buyItem, startPlacing, placePending, setZoom, resetView, openTypeShop, expandHome, lifeAction, openFoodMenu, eatFood, needAction, previewFor, openLesson, openFriends, openClasses, openFamilyBuilder, dailyLesson,
      notify: notifySims, openActionMenu, hideActionMenu, openGardenMenu, hideSeedBar, buildPlot, plantSeed, waterPlot, harvestPlot, focusGarden, focusPoint, buyRoomPack, sellPlacement, ROOM_PACKS, CROPS,
      gardenState: () => JSON.parse(JSON.stringify(garden)),
      setShopCat: (cat) => { shopCat = cat; if (panel === "shop") renderPanel(); },
      avatar: avatarState, npcs, axis, pointBlocked, segmentBlocked, resolveMove, findPath, setAvatarTarget,
      state: () => ({ cameraMode, buildMode, panel, walls: home.walls.length, placements: home.placements.length, balance: wallet.get(), playerName: creator.name, playerAge: playerAge.age, playerScale: playerScale(), homeScale: HS, houseSize: [BOUNDS.x * 2 * HS, BOUNDS.z * 2 * HS], personHeight: 2.13 * PERSON_SCALE * playerScale(), zoom: zoomTarget, speed, wallsUp, expansion: home.expansion || 0, needs: { ...home.needs }, inventory: { ...home.inventory }, activity: activity?.kind || null, shopCat, garden: JSON.parse(JSON.stringify(garden)), actionMenu: root.dataset.actionMenu || "" }),
    };
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      offWallet();
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("ema-junior-age", onAgeEvent);
      document.removeEventListener("ema-v5-quality", onV5Quality);
      document.removeEventListener("ema-v5-scale", onV5Scale);
      save();
      renderer.dispose();
      root.remove();
      document.body.classList.remove("simsOpen");
      if (window.__emaSims?.root === root) delete window.__emaSims;
    };
  };
})();

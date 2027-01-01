/* EMA Junior — V5+ graphics layer (defer-loaded last, after city-v5.js).
   Premium Stylized Realism pass over the three real scenes (city, 3D town
   map, home/venue interiors) without touching gameplay, economy or doors:
   - layered facades on streamed city buildings (cornice, floor bands,
     framed reflective windows, balcony + railing, gutter/downspout,
     entrance canopy + steps, Persian plaque, contact shadow)
   - balconies, roof kit and full street furniture on the town map,
     including the outer roads the V5 pilot did not reach
   - procedural PBR CanvasTextures (colour + bump + roughness) for
     asphalt, sidewalk, wall, roof, grass and wood
   - multi-layer wind-blown trees, hedges, flower beds, grass tufts
   - real seasons wired to every scene: leaf/grass colour, season light,
     blossom / pollen / falling leaves / snow particles, snow ground
   - city-v5 graphics quality applied to all scenes (detail density,
     particle count, city render mode, map/home pixel ratio via events)
   Everything is additive overlay geometry in named groups; removing this
   file restores the previous look exactly. */
(() => {
  "use strict";
  if (typeof window === "undefined" || window.__emaV5Plus) return;

  const SEASONS = ["spring", "summer", "autumn", "winter"];
  const SEASON_LOOK = {
    spring: { leafHue: .30, leafSat: .62, leafLight: .40, grass: 0xd8f7bd,
      light: 0xfff3d6, lightI: .34, ground: 0xf6c9da, groundO: .16,
      particle: 0xf7b8d0, particleO: .85, particleSize: .16, fall: .55 },
    summer: { leafHue: .33, leafSat: .58, leafLight: .34, grass: 0xffffff,
      light: 0xfff6da, lightI: .30, ground: 0xffffff, groundO: 0,
      particle: 0xfff3b0, particleO: .35, particleSize: .09, fall: .28 },
    autumn: { leafHue: .075, leafSat: .78, leafLight: .42, grass: 0xe9c98d,
      light: 0xffdfae, lightI: .38, ground: 0xc97b3a, groundO: .30,
      particle: 0xe08a3c, particleO: .9, particleSize: .17, fall: .8 },
    winter: { leafHue: .36, leafSat: .20, leafLight: .52, grass: 0xe9f1f6,
      light: 0xdcecf7, lightI: .42, ground: 0xf4f9fc, groundO: .52,
      particle: 0xffffff, particleO: .95, particleSize: .19, fall: 1.05 },
  };
  let season = SEASONS.includes(document.documentElement.dataset.emaV5Season)
    ? document.documentElement.dataset.emaV5Season : "summer";
  let quality = document.documentElement.dataset.emaV5Quality || "auto";
  let scale = Number(document.documentElement.dataset.emaV5Scale || 1) || 1;

  const state = {
    ready: false, season, quality, scenes: {}, facades: 0,
    streetDetails: 0, balconies: 0, trees: 0, particles: 0,
  };
  const scenes = new Map(); // key -> record
  const crowns = [];        // wind-blown tree crowns (all scenes)
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const fa = (n) => Number(n).toLocaleString("fa-IR");

  /* ---------- procedural PBR textures: colour + bump + roughness ---------- */
  let T = null;
  const texCache = new Map(), matCache = new Map(), geoCache = new Map();
  function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    draw(cv.getContext("2d"), w, h);
    const t = new T.CanvasTexture(cv);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function pbrSet(kind) {
    if (texCache.has(kind)) return texCache.get(kind);
    const grain = (c, n, cols, s = 2) => {
      for (let i = 0; i < n; i++) {
        c.fillStyle = cols[i % cols.length];
        c.fillRect(rnd() * 256, rnd() * 256, s, s + rnd() * 2);
      }
    };
    const sets = {
      asphalt: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#4b5057"; c.fillRect(0, 0, 256, 256);
          grain(c, 2400, ["#565c63", "#41464d", "#60676f", "#3a3f45"]); }, 6, 6),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#808080"; c.fillRect(0, 0, 256, 256);
          grain(c, 2400, ["#9a9a9a", "#666", "#b0b0b0"]); }, 6, 6, false),
        rough: .94 }),
      sidewalk: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#d9d2c0"; c.fillRect(0, 0, 256, 256);
          c.strokeStyle = "#b3aa94"; c.lineWidth = 5;
          for (const p of [0, 128, 256]) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 256); c.stroke();
            c.beginPath(); c.moveTo(0, p); c.lineTo(256, p); c.stroke(); }
          grain(c, 700, ["rgba(120,110,90,.20)", "rgba(255,255,255,.16)"]); }, 4, 4),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#a8a8a8"; c.fillRect(0, 0, 256, 256);
          c.strokeStyle = "#333"; c.lineWidth = 6;
          for (const p of [0, 128, 256]) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 256); c.stroke();
            c.beginPath(); c.moveTo(0, p); c.lineTo(256, p); c.stroke(); } }, 4, 4, false),
        rough: .92 }),
      wall: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, 256, 256);
          grain(c, 1500, ["rgba(110,95,70,.08)", "rgba(90,90,90,.06)", "rgba(255,250,235,.5)"]);
          c.strokeStyle = "rgba(120,105,80,.14)"; c.lineWidth = 2;
          for (let y = 0; y <= 256; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } }, 2, 2),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#909090"; c.fillRect(0, 0, 256, 256);
          grain(c, 1500, ["#a8a8a8", "#787878"]); }, 2, 2, false),
        rough: .9 }),
      brick: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#efe6d6"; c.fillRect(0, 0, 256, 256);
          for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
            const x = i * 86 + (r % 2) * 43, y = r * 32;
            c.fillStyle = ["#e6d7bd", "#dcc9a8", "#ead9c0"][((r + i) % 3 + 3) % 3];
            c.fillRect(x + 3, y + 3, 80, 26);
            c.fillStyle = "rgba(120,95,70,.18)"; c.fillRect(x + 3, y + 23, 80, 6);
          } }, 3, 2),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#555"; c.fillRect(0, 0, 256, 256);
          for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
            const x = i * 86 + (r % 2) * 43, y = r * 32;
            c.fillStyle = "#b8b8b8"; c.fillRect(x + 3, y + 3, 80, 26);
          } }, 3, 2, false),
        rough: .93 }),
      roof: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, 256, 256);
          c.strokeStyle = "rgba(0,0,0,.24)"; c.lineWidth = 4;
          for (let y = 0; y <= 256; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
          for (let r = 0; r < 8; r++) for (let x = (r % 2) * 21; x <= 256; x += 42) {
            c.beginPath(); c.moveTo(x, r * 32); c.lineTo(x, r * 32 + 32); c.stroke(); }
          grain(c, 500, ["rgba(0,0,0,.07)", "rgba(255,255,255,.18)"]); }, 3, 3),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#a0a0a0"; c.fillRect(0, 0, 256, 256);
          c.strokeStyle = "#2a2a2a"; c.lineWidth = 5;
          for (let y = 0; y <= 256; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } }, 3, 3, false),
        rough: .84 }),
      grass: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#79b84f"; c.fillRect(0, 0, 256, 256);
          c.fillStyle = "rgba(255,255,255,.06)"; c.fillRect(0, 0, 128, 256);
          for (let i = 0; i < 3200; i++) {
            c.fillStyle = ["#6cab45", "#8ac963", "#5f9e3e", "#97d171"][i % 4];
            c.fillRect(rnd() * 256, rnd() * 256, 2, 3 + rnd() * 5);
          } }, 8, 8),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#808080"; c.fillRect(0, 0, 256, 256);
          grain(c, 2600, ["#a8a8a8", "#5c5c5c"], 2); }, 8, 8, false),
        rough: 1 }),
      wood: () => ({
        map: canvasTex(256, 256, (c) => { c.fillStyle = "#a8733f"; c.fillRect(0, 0, 256, 256);
          for (let r = 0; r < 6; r++) {
            c.fillStyle = ["#b3804a", "#9c6c38", "#ac7a44"][r % 3];
            c.fillRect(0, r * 43 + 2, 256, 39);
            c.strokeStyle = "rgba(80,50,25,.35)"; c.lineWidth = 1.6;
            for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, r * 43 + 9 + i * 8);
              c.bezierCurveTo(70, r * 43 + 6 + i * 8, 180, r * 43 + 12 + i * 8, 256, r * 43 + 8 + i * 8); c.stroke(); }
          } }, 2, 2),
        bump: canvasTex(256, 256, (c) => { c.fillStyle = "#909090"; c.fillRect(0, 0, 256, 256);
          c.strokeStyle = "#404040"; c.lineWidth = 4;
          for (let y = 0; y <= 256; y += 43) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } }, 2, 2, false),
        rough: .86 }),
    };
    const set = (sets[kind] || sets.wall)();
    texCache.set(kind, set);
    return set;
  }
  function texMat(kind, tint = 0xffffff, rough) {
    const k = `tex|${kind}|${tint}|${rough || ""}`;
    if (!matCache.has(k)) {
      const s = pbrSet(kind);
      matCache.set(k, new T.MeshStandardMaterial({
        color: tint, map: s.map, bumpMap: s.bump, bumpScale: .5,
        roughness: rough ?? s.rough, metalness: 0, envMapIntensity: .45 }));
    }
    return matCache.get(k);
  }
  function M(c, r = .85, extra = {}) {
    const k = `m|${c}|${r}|${JSON.stringify(extra)}`;
    if (!matCache.has(k))
      matCache.set(k, new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .5, ...extra }));
    return matCache.get(k);
  }
  const glassMat = () => {
    if (!matCache.has("glass"))
      matCache.set("glass", new T.MeshPhysicalMaterial({ color: 0x9fd2ec, roughness: .06,
        metalness: .14, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.7 }));
    return matCache.get("glass");
  };
  const glassWarm = () => M(0xffe2a0, .3, { emissive: 0xffc46b, emissiveIntensity: .5 });
  const leafMats = () => [0x4c9a52, 0x3d8a45, 0x5cab60, 0x2e7d4f]
    .map((c) => M(c, .95, { flatShading: true }));
  function signMat(text, bg, fg = "#ffffff") {
    const k = `sign|${text}|${bg}|${fg}`;
    if (!matCache.has(k)) {
      const tex = canvasTex(512, 112, (c) => {
        c.fillStyle = bg; c.fillRect(0, 0, 512, 112);
        c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(8, 8, 496, 96);
        c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle";
        let size = 56;
        c.font = `800 ${size}px Vazirmatn, Tahoma, sans-serif`;
        while (c.measureText(text).width > 452 && size > 24) {
          size -= 4; c.font = `800 ${size}px Vazirmatn, Tahoma, sans-serif`;
        }
        c.fillText(text, 256, 60);
      });
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      matCache.set(k, new T.MeshStandardMaterial({ map: tex, roughness: .55, envMapIntensity: .4 }));
    }
    return matCache.get(k);
  }

  /* ---------- shared geometry helpers ---------- */
  function geo(kind, a, b, c, d) {
    const k = `${kind}|${a}|${b}|${c}|${d}`;
    if (!geoCache.has(k)) {
      geoCache.set(k, kind === "box" ? new T.BoxGeometry(a, b, c)
        : kind === "sph" ? new T.IcosahedronGeometry(a, a < .4 ? 0 : 1)
        : kind === "cyl" ? new T.CylinderGeometry(a, b, c, d || 12)
        : new T.ConeGeometry(a, b, c || 12));
    }
    return geoCache.get(k);
  }
  function add(parent, g, m, x = 0, y = 0, z = 0, cast = true) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = cast; o.receiveShadow = true;
    o.userData.v5plus = true;
    parent.add(o);
    return o;
  }
  const box = (p, w, h, d, m, x, y, z, cast = true) =>
    add(p, geo("box", +w.toFixed(2), +h.toFixed(2), +d.toFixed(2)), m, x, y, z, cast);
  const sph = (p, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const o = add(p, geo("sph", +r.toFixed(2)), m, x, y, z); o.scale.set(sx, sy, sz); return o;
  };
  const cyl = (p, rt, rb, h, m, x, y, z, seg = 12) =>
    add(p, geo("cyl", +rt.toFixed(2), +rb.toFixed(2), +h.toFixed(2), seg), m, x, y, z);
  const cone = (p, r, h, m, x, y, z, seg = 12) =>
    add(p, geo("cone", +r.toFixed(2), +h.toFixed(2), seg), m, x, y, z);
  let contactMat = null;
  function contact(parent, x, z, w, d, y = .07) {
    if (!contactMat) {
      const tex = canvasTex(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 6, 64, 64, 62);
        g.addColorStop(0, "rgba(18,38,20,.5)"); g.addColorStop(.65, "rgba(18,38,20,.24)");
        g.addColorStop(1, "rgba(18,38,20,0)");
        c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      });
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      contactMat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    }
    const o = add(parent, new T.PlaneGeometry(w, d), contactMat, x, y, z, false);
    o.rotation.x = -Math.PI / 2; o.receiveShadow = false; o.renderOrder = 1;
    return o;
  }

  /* ---------- building parts ---------- */
  const FLOWERS = [0xe85d75, 0xf2c94c, 0xffffff, 0xb45ce0, 0xf28c28];
  function windowUnit(parent, x, y, z, ry = 0, w = 1.25, h = 1.6, opts = {}) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    const frame = M(opts.frame || 0xffffff, .65);
    box(g, w + .36, .2, .36, frame, 0, h / 2 + .17, .04);              // header
    box(g, w + .3, h + .3, .16, frame, 0, 0, 0);                      // deep frame
    const glass = box(g, w, h, .18, opts.warm ? glassWarm() : glassMat(), 0, 0, .03, false);
    glass.castShadow = false;
    box(g, .08, h, .2, frame, 0, 0, .05, false);                      // muntins
    box(g, w, .08, .2, frame, 0, h * .1, .05, false);
    box(g, w + .48, .15, .44, texMat("sidewalk", 0xf0ead8), 0, -h / 2 - .21, .11); // sill
    if (opts.shutters) {
      const sm = texMat("wood", opts.shutters);
      for (const s of [-1, 1]) {
        box(g, .5, h + .08, .09, sm, s * (w / 2 + .43), 0, .02);
        for (let i = 0; i < 4; i++)
          box(g, .42, .06, .11, sm, s * (w / 2 + .43), -h / 2 + .3 + i * (h / 4), .05, false);
      }
    }
    if (opts.flowerBox) {
      box(g, w + .3, .34, .44, texMat("wood", 0x9a6a3f), 0, -h / 2 - .44, .23);
      const leaves = leafMats();
      const n = Math.max(3, Math.floor(w / .42));
      for (let i = 0; i < n; i++) {
        const fx = -w / 2 + (i + .5) * (w / n);
        sph(g, .21, leaves[i % 4], fx, -h / 2 - .18, .25, 1, .75, 1);
        sph(g, .12, M(FLOWERS[(i + 1) % FLOWERS.length], .65), fx + .08, -h / 2, .31);
      }
    }
    if (opts.curtain) { // soft curtain halves behind the glass edge
      const cm = M(0xfdf6ec, .95);
      for (const s of [-1, 1]) box(g, w * .26, h * .92, .05, cm, s * w * .34, 0, .1, false);
    }
    return g;
  }
  function balcony(parent, x, y, z, w = 2.6, accent = 0x2e7d74) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    box(g, w, .18, 1.15, texMat("sidewalk", 0xe8e0cc), 0, 0, .58);          // slab
    box(g, w, .1, .12, M(accent, .6), 0, -.16, 1.1);                        // slab edge
    const rail = M(0x37424a, .5, { metalness: .55 });
    box(g, w, .07, .07, rail, 0, 1.02, 1.12);
    box(g, w, .06, .06, rail, 0, .55, 1.12);
    const n = Math.max(5, Math.floor(w / .34));
    for (let i = 0; i <= n; i++)
      cyl(g, .028, .028, 1.0, rail, -w / 2 + i * (w / n), .55, 1.12, 6);
    for (const s of [-1, 1]) {
      box(g, .07, .07, 1.15, rail, s * w / 2, 1.02, .58);
      for (let i = 0; i <= 3; i++)
        cyl(g, .028, .028, 1.0, rail, s * w / 2, .55, .12 + i * .33, 6);
      const br = box(g, .1, 1.05, .1, M(0xffffff, .75), s * (w / 2 - .25), -.55, .42);
      br.rotation.x = .62;                                                  // corbel
    }
    // planter + flowers on the rail, a chair and a small table
    box(g, w * .62, .3, .34, texMat("wood", 0x9a6a3f), 0, 1.16, 1.12);
    const leaves = leafMats();
    for (let i = 0; i < 6; i++) {
      const fx = -w * .28 + i * w * .112;
      sph(g, .17, leaves[i % 4], fx, 1.4, 1.12, 1, .75, 1);
      sph(g, .1, M(FLOWERS[i % FLOWERS.length], .65), fx + .06, 1.56, 1.18);
    }
    box(g, .55, .07, .5, texMat("wood", 0xb98a5a), -w / 2 + .45, .48, .5);
    box(g, .55, .62, .07, texMat("wood", 0xb98a5a), -w / 2 + .45, .82, .28);
    cyl(g, .34, .34, .06, M(0xffffff, .6), w / 2 - .5, .72, .55, 16);
    cyl(g, .05, .07, .68, rail, w / 2 - .5, .36, .55, 8);
    state.balconies++;
    return g;
  }
  function gutterRun(parent, w, d, y, cx = 0, cz = 0) {
    const gm = M(0xf4f1e8, .5, { metalness: .3 });
    for (const s of [-1, 1]) {
      const f = cyl(parent, .13, .13, w + .5, gm, cx, y, cz + s * (d / 2 + .2), 10);
      f.rotation.z = Math.PI / 2;
      const side = cyl(parent, .13, .13, d + .5, gm, cx + s * (w / 2 + .2), y, cz, 10);
      side.rotation.x = Math.PI / 2;
      cyl(parent, .075, .075, Math.max(1.2, y - .3), gm,
        cx + s * (w / 2 - .7), (y - .3) / 2 + .25, cz + d / 2 - .35, 8);     // downspout
    }
  }
  function entrance(parent, x, z, color, label, bg) {
    const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
    box(g, 2.9, .2, 1.7, texMat("sidewalk", 0xe4ddcb), 0, .1, .8, false);    // steps
    box(g, 2.4, .2, 1.2, texMat("sidewalk", 0xd9d4c6), 0, .3, .55, false);
    box(g, 2.0, 3.25, .2, M(0xffffff, .7), 0, 1.95, 0);                     // surround
    box(g, 1.6, 2.95, .24, texMat("wood", color), 0, 1.82, .06);             // door
    box(g, .95, 1.05, .27, glassMat(), 0, 2.5, .08, false);
    box(g, 1.05, .85, .26, texMat("wood", color), 0, 1.05, .07, false);
    sph(g, .1, M(0xf2c94c, .3, { metalness: .75 }), .58, 1.72, .24);
    const can = box(g, 3.3, .15, 1.9, texMat("roof", color), 0, 3.95, .85);  // canopy
    can.rotation.x = .16;
    box(g, 3.3, .3, .1, M(0xffffff, .75), 0, 3.78, 1.72);
    for (const s of [-1, 1]) {
      const br = box(g, .1, 1.1, .1, M(0xffffff, .75), s * 1.4, 3.45, .7);
      br.rotation.x = -.6;
      sph(g, .13, M(0xfff2cf, .4, { emissive: 0xffd98a, emissiveIntensity: .9 }),
        s * 1.25, 3.35, .28).castShadow = false;
    }
    if (label) {
      box(g, 3.1, .78, .3, M(0xffffff, .65), 0, 4.62, .18);
      const face = add(g, new T.PlaneGeometry(2.9, .64), signMat(label, bg || "#2e7d74"), 0, 4.62, .35, false);
      face.castShadow = false;
    }
    planter(g, -1.85, 1.15, color); planter(g, 1.85, 1.15, color);
    return g;
  }
  function planter(parent, x, z, color = 0xc96f4a, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    cyl(g, .52, .4, .72, M(color, .85), 0, .36, 0, 14);
    cyl(g, .57, .57, .16, M(color, .8), 0, .72, 0, 14);
    const leaves = leafMats();
    sph(g, .5, leaves[0], 0, 1.05, 0, 1, .78, 1);
    sph(g, .38, leaves[2], .3, .92, .16, 1, .75, 1);
    for (let i = 0; i < 5; i++)
      sph(g, .13, M(FLOWERS[i % FLOWERS.length], .65),
        Math.cos(i * 1.26) * .36, 1.32, Math.sin(i * 1.26) * .36);
    return g;
  }
  function hedge(parent, x, z, w, alongX = true, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    const leaves = leafMats();
    box(g, alongX ? w : .85, .9, alongX ? .85 : w, leaves[3], 0, .48, 0);
    const n = Math.max(2, Math.round(w / 1.1));
    for (let i = 0; i < n; i++) {
      const t = -w / 2 + (i + .5) * (w / n);
      sph(g, .52, leaves[i % 3], alongX ? t : 0, .95, alongX ? 0 : t, 1.05, .72, 1.05);
    }
    return g;
  }
  function flowerBed(parent, x, z, w, alongX = true, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    box(g, alongX ? w : .95, .34, alongX ? .95 : w, M(0x5b4632, 1), 0, .17, 0);
    box(g, alongX ? w + .14 : 1.08, .12, alongX ? 1.08 : w + .14,
      texMat("sidewalk", 0xd9d4c6), 0, .36, 0, false);
    const leaves = leafMats();
    const n = Math.max(3, Math.floor(w / 1.15));
    for (let i = 0; i < n; i++) {
      const t = -w / 2 + (i + .5) * (w / n);
      const fx = alongX ? t : (rnd() - .5) * .4, fz = alongX ? (rnd() - .5) * .4 : t;
      sph(g, .3, leaves[i % 4], fx, .58, fz, 1, .72, 1);
      sph(g, .15, M(FLOWERS[i % FLOWERS.length], .65), fx + .1, .84, fz + .08);
      sph(g, .11, M(FLOWERS[(i + 2) % FLOWERS.length], .65), fx - .14, .78, fz - .1);
    }
    return g;
  }
  function tree(parent, x, z, s = 1, kind = "round", y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
    contact(g, 0, 0, 4.8, 4.8, .06);
    const trunkM = texMat("wood", 0x8a6844);
    const crown = new T.Group();
    crown.position.y = kind === "pine" ? 1.5 : kind === "palm" ? 4.55 : 2.15;
    g.add(crown);
    const cy = crown.position.y, leaves = leafMats();
    if (kind === "pine") {
      cyl(g, .16, .26, 1.7, trunkM, 0, .85, 0, 8);
      cone(crown, 1.55, 3.3, leaves[3], 0, 3.1 - cy, 0, 10);
      cone(crown, 1.12, 2.7, leaves[1], 0, 4.75 - cy, 0, 10);
      cone(crown, .72, 2.0, leaves[0], 0, 6.15 - cy, 0, 10);
    } else if (kind === "palm") {
      const trunk = cyl(g, .14, .21, 4.7, trunkM, 0, 2.35, 0, 8);
      trunk.rotation.z = .1;
      for (let i = 0; i < 8; i++) {
        const leaf = sph(crown, 1, leaves[0], Math.cos(i * .785) * 1.55,
          4.95 - Math.abs(Math.sin(i)) * .3 - cy, Math.sin(i * .785) * 1.55, 1.75, .15, .42);
        leaf.rotation.y = -i * .785; leaf.rotation.z = -.35;
      }
      sph(crown, .32, M(0x8a6a45, .9), .2, 4.55 - cy, 0);
    } else {
      cyl(g, .17, .28, 2.15, trunkM, 0, 1.07, 0, 8);
      for (const a of [.7, 2.4, 4.2]) { // branches into the crown
        const br = cyl(g, .06, .1, 1.5, trunkM, Math.cos(a) * .55, 2.45, Math.sin(a) * .55, 7);
        br.rotation.z = Math.cos(a) * .65; br.rotation.x = -Math.sin(a) * .65;
      }
      const cols = kind === "blossom"
        ? [M(0xf2aec4, .95, { flatShading: true }), M(0xf8cdd9, .95, { flatShading: true }), leaves[2]]
        : leaves;
      const clump = (r, m, x, y, z, seed) => {
        const o = add(crown, new T.IcosahedronGeometry(r, 1), m, x, y, z);
        o.scale.y = .86; o.rotation.set(seed, seed * 1.7, seed * .6);
        for (const [dx, dy, dz, rr] of [[.55, .2, .25, .52], [-.5, .12, -.3, .46], [.08, .45, -.28, .4]]) {
          const c = add(crown, new T.IcosahedronGeometry(r * rr, 1), m,
            x + dx * r, y + dy * r, z + dz * r);
          c.rotation.set(seed + dx, seed * 2 + dz, dy);
        }
        return o;
      };
      clump(1.55, cols[0], 0, 3.65 - cy, 0, x);
      clump(1.08, cols[1 % cols.length], -1.08, 2.95 - cy, .38, x + 1);
      clump(1.0, cols[2 % cols.length], 1.08, 3.05 - cy, -.32, x + 2);
      clump(.85, cols[1 % cols.length], .28, 4.62 - cy, .48, x + 3);
      clump(.74, cols[0], -.5, 4.35 - cy, -.62, x + 4);
      if (kind === "round" && rnd() > .5)
        for (let i = 0; i < 6; i++)
          sph(crown, .14, M(0xe8862e, .55), (rnd() - .5) * 2.7, 3 + rnd() * 1.7 - cy, 1.05 + rnd() * .55);
    }
    crowns.push({ g: crown, ph: x * .37 + z * .53 });
    state.trees++;
    return g;
  }
  function lamp(parent, x, z, y = 0, arm = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    const pole = M(0x37424a, .55, { metalness: .4 });
    cyl(g, .3, .38, .34, texMat("sidewalk", 0xd9d4c6), 0, .17, 0, 12);
    cyl(g, .07, .11, 3.7, pole, 0, 1.95, 0, 9);
    if (arm) {
      const a = cyl(g, .05, .05, 1.5, pole, arm * .7, 3.85, 0, 8);
      a.rotation.z = Math.PI / 2 - arm * .18;
      sph(g, .24, M(0xfff2cf, .35, { emissive: 0xffd98a, emissiveIntensity: .85 }),
        arm * 1.42, 3.98, 0).castShadow = false;
      cone(g, .42, .34, pole, arm * 1.42, 4.28, 0, 10);
    } else {
      sph(g, .25, M(0xfff2cf, .35, { emissive: 0xffd98a, emissiveIntensity: .85 }), 0, 3.95, 0)
        .castShadow = false;
      cone(g, .44, .36, pole, 0, 4.28, 0, 10);
    }
    state.streetDetails++;
    return g;
  }
  function bench(parent, x, z, ry = 0, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    const wood = texMat("wood", 0xc79a68);
    for (const dz of [-.28, 0, .28]) box(g, 2.2, .09, .24, wood, 0, .58, dz);
    for (const dy of [.95, 1.25]) box(g, 2.2, .2, .07, wood, 0, dy, -.42);
    for (const s of [-1, 1]) {
      box(g, .12, .58, .8, M(0x37424a, .55, { metalness: .4 }), s * .95, .29, 0);
      box(g, .12, 1.35, .1, M(0x37424a, .55, { metalness: .4 }), s * .95, .67, -.42);
      box(g, .1, .07, .72, texMat("wood", 0xb98a5a), s * .95, .82, -.02);
    }
    contact(g, 0, 0, 2.9, 1.5, .05);
    state.streetDetails++;
    return g;
  }
  function trashBin(parent, x, z, color = 0x2e7d74, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    cyl(g, .34, .28, .88, M(color, .6, { metalness: .3 }), 0, .46, 0, 14);
    cyl(g, .4, .4, .14, M(0x37424a, .55), 0, .98, 0, 14);
    box(g, .42, .14, .06, M(0x23262b, .7), 0, .8, -.34, false);
    const band = add(g, new T.TorusGeometry(.35, .035, 8, 20),
      M(0xd7dde2, .4, { metalness: .6 }), 0, .62, 0);
    band.rotation.x = Math.PI / 2;
    state.streetDetails++;
    return g;
  }
  function streetSign(parent, x, z, hName, vName, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    const pole = M(0x2f3e46, .55, { metalness: .35 });
    cyl(g, .07, .1, 3.5, pole, 0, 1.75, 0, 10);
    sph(g, .13, M(0xf2c94c, .4, { metalness: .6 }), 0, 3.6, 0);
    box(g, 2.7, .64, .12, M(0xffffff, .65), 0, 3.05, 0);
    for (const s of [-1, 1]) {
      const f = add(g, new T.PlaneGeometry(2.55, .56), signMat(hName, "#1d6f5a"), 0, 3.05, s * .07, false);
      if (s < 0) f.rotation.y = Math.PI;
    }
    box(g, .12, .64, 2.7, M(0xffffff, .65), 0, 2.3, 0);
    for (const s of [-1, 1]) {
      const f = add(g, new T.PlaneGeometry(2.55, .56), signMat(vName, "#1d4e89"), s * .07, 2.3, 0, false);
      f.rotation.y = s * Math.PI / 2;
    }
    state.streetDetails++;
    return g;
  }
  function trafficLight(parent, x, z, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g);
    const pole = M(0x2f3e46, .55, { metalness: .35 });
    cyl(g, .32, .42, .36, pole, 0, .18, 0, 12);
    cyl(g, .09, .12, 4.4, pole, 0, 2.35, 0, 10);
    box(g, .64, 1.6, .52, M(0x23262b, .6), 0, 3.95, 0);
    [["red", 0xff2a2a, 4.48], ["yellow", 0xffc21a, 3.95], ["green", 0x2ee66b, 3.42]]
      .forEach(([phase, col, ly]) => {
        const m = M(0x333333, .35, { emissive: col, emissiveIntensity: phase === "green" ? 1.9 : .12 });
        m.userData.trafficPhase = phase;
        trafficMats.push(m);
        for (const s of [-1, 1]) {
          sph(g, .18, m, 0, ly, s * .28, 1, 1, .55).castShadow = false;
          const visor = box(g, .46, .07, .38, M(0x23262b, .6), 0, ly + .22, s * .37);
          visor.rotation.x = s * .35;
        }
      });
    state.streetDetails++;
    return g;
  }
  const trafficMats = [];
  function stonePath(parent, x, z0, z1, w = 1.9, y = .42) {
    const n = Math.max(2, Math.round(Math.abs(z1 - z0) / 1.15));
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n;
      const s = box(parent, w, .13, .95, texMat("sidewalk", 0xf0ead8),
        x + (i % 2 ? .09 : -.09), y, z0 + (z1 - z0) * t, false);
      s.rotation.y = i % 2 ? .03 : -.03;
    }
  }
  function car(parent, x, z, color, ry = 0, y = 0) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    contact(g, 0, 0, 3.7, 6.1, .08);
    const paint = new T.MeshPhysicalMaterial({ color, roughness: .18, metalness: .08,
      clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.35 });
    const dark = M(0x23262b, .75), chrome = M(0xd7dde2, .2, { metalness: .85 });
    // smooth extruded sedan profile (bevelled), not stacked boxes
    const profile=(pts,width,mat,bev=.1)=>{const sh=new T.Shape();
      pts.forEach(([px,py],i)=>i?sh.lineTo(px,py):sh.moveTo(px,py)); sh.closePath();
      const depth=width-bev*2;
      const geo=new T.ExtrudeGeometry(sh,{depth,steps:1,bevelEnabled:true,bevelThickness:bev,bevelSize:bev*.9,bevelSegments:3});
      const o=new T.Mesh(geo,mat); o.rotation.y=-Math.PI/2; o.position.x=depth/2;
      o.castShadow=o.receiveShadow=true; g.add(o); return o;};
    profile([[-2.18,.32],[-2.24,.62],[-2.12,.86],[-1.5,.92],[.9,.9],[1.75,.82],[2.18,.66],[2.24,.42],[2.05,.28],[-1.95,.26]],1.78,paint,.11);
    box(g, 1.94, .3, .34, dark, 0, .42, 2.38);
    box(g, 1.94, .3, .34, dark, 0, .44, -2.4);
    box(g, 1.05, .24, .1, M(0x37424a, .4, { metalness: .5 }), 0, .72, 2.52, false);
    for (let i = 0; i < 4; i++) box(g, .95, .035, .11, chrome, 0, .63 + i * .07, 2.53, false);
    const cabin = profile([[-1.38,.86],[-.8,1.34],[.42,1.38],[1.08,.88],[.6,.84],[-.9,.84]],1.56,glassMat(),.09);
    cabin.castShadow = false;
    sph(g, 1, paint, 0, 1.57, -.34, .8, .19, 1.12);
    for (const s of [-1, 1]) {
      const aP = box(g, .09, .72, .12, paint, s * .82, 1.24, .86); aP.rotation.x = .42;
      box(g, .09, .66, .11, paint, s * .85, 1.22, -.32);
      const cP = box(g, .1, .7, .14, paint, s * .82, 1.24, -1.42); cP.rotation.x = -.45;
      sph(g, .17, M(0xfff3c4, .15, { emissive: 0xffdf8a, emissiveIntensity: .95 }),
        s * .64, .78, 2.5, 1.35, .72, .5).castShadow = false;
      box(g, .5, .14, .07, M(0xc22e35, .28, { emissive: 0x8f1016, emissiveIntensity: .7 }),
        s * .6, .86, -2.52);
      box(g, .3, .07, .12, paint, s * 1.04, 1.3, .78);
      box(g, .1, .24, .34, paint, s * 1.12, 1.28, .78);
      box(g, .04, .17, .26, glassMat(), s * 1.18, 1.28, .78, false);
      box(g, .02, .54, .025, dark, s * .905, .62, .52, false);   // door seams
      box(g, .02, .54, .025, dark, s * .905, .62, -.58, false);
      box(g, .05, .15, 2.7, dark, s * .88, .3, 0, false);        // side skirt
      box(g, .05, .06, .42, chrome, s * 1.0, 1.02, .28, false);
      box(g, .05, .06, .42, chrome, s * 1.0, 1.02, -1.05, false);
      for (const zz of [1.52, -1.52]) {
        const arch = add(g, new T.TorusGeometry(.47, .09, 8, 18, Math.PI), dark, s * .96, .42, zz);
        arch.rotation.y = Math.PI / 2;
        const wheel = cyl(g, .4, .4, .3, M(0x17191d, .94), s * .9, .4, zz, 22);
        wheel.rotation.z = Math.PI / 2;
        const rim = cyl(g, .24, .24, .32, chrome, s * .9, .4, zz, 18);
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
    for (const s of [1, -1]) {
      const plate = add(g, new T.PlaneGeometry(.82, .26), signMat("ایما ۱۲۳", "#ffffff", "#263746"), 0, .46, s * 2.58, false);
      if (s < 0) plate.rotation.y = Math.PI;
    }
    const exhaust = cyl(g, .07, .07, .34, M(0x8a9299, .35, { metalness: .8 }), .62, .3, -2.56, 10);
    exhaust.rotation.x = Math.PI / 2;
    return g;
  }

  /* ---------- seasons ---------- */
  function isLeafMaterial(mat, mesh) {
    if (!mat?.color || mat.map) return false;
    const hsl = {}; mat.color.getHSL(hsl);
    if (hsl.h < .2 || hsl.h > .48 || hsl.s < .22 || hsl.l < .14 || hsl.l > .68) return false;
    if (mesh) {
      const r = (mesh.geometry?.boundingSphere?.radius ||
        (mesh.geometry?.computeBoundingSphere?.(), mesh.geometry?.boundingSphere?.radius) || 0);
      const sc = Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z);
      if (r * sc < .42) return false; // clothing / small props keep their colour
    }
    return true;
  }
  function tintSceneSeason(rec) {
    const look = SEASON_LOOK[season];
    rec.scene.traverse((o) => {
      if (!o.isMesh || o.userData.v5plusSeasonSkip) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat?.color) continue;
        if (isLeafMaterial(mat, o)) {
          if (mat.userData.v5plusOrig === undefined) mat.userData.v5plusOrig = mat.color.getHex();
          const orig = new T.Color(mat.userData.v5plusOrig);
          const hsl = {}; orig.getHSL(hsl);
          const hash = ((mat.userData.v5plusOrig * 2654435761) % 1000) / 1000;
          if (season === "spring" && hash > .78) mat.color.setHSL(.93, .55, .72); // blossom trees
          else mat.color.setHSL(
            look.leafHue + (hash - .5) * .035,
            Math.min(.9, look.leafSat * (.8 + hsl.s * .45)),
            Math.max(.16, Math.min(.62, look.leafLight * (.75 + hsl.l * .7))));
        }
      }
    });
    if (rec.seasonLight) {
      rec.seasonLight.color.set(look.light);
      rec.seasonLight.intensity = look.lightI;
    }
    if (rec.groundCover) {
      rec.groundCover.material.color.set(look.ground);
      rec.groundCover.material.opacity = look.groundO;
      rec.groundCover.visible = look.groundO > .01;
    }
    if (rec.particles) {
      rec.particles.material.color.set(look.particle);
      rec.particles.material.opacity = look.particleO;
      rec.particles.material.size = look.particleSize;
      rec.particles.visible = quality !== "low" || season === "winter";
    }
    if (rec.grassMats) for (const m of rec.grassMats) m.color.set(look.grass);
  }
  function makeParticles(rec, area) {
    const N = quality === "low" ? 240 : 520;
    const pos = new Float32Array(N * 3), meta = [];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = area.x + (rnd() - .5) * area.w;
      pos[i * 3 + 1] = rnd() * area.h + .4;
      pos[i * 3 + 2] = area.z + (rnd() - .5) * area.d;
      meta.push({ ph: rnd() * 9, sp: .7 + rnd() * .7 });
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const pts = new T.Points(g, new T.PointsMaterial({
      color: 0xffffff, size: .17, transparent: true, opacity: .9, depthWrite: false }));
    pts.frustumCulled = false;
    pts.name = "emaV5PlusParticles";
    rec.root.add(pts);
    rec.particles = pts; rec.particleMeta = meta; rec.particleArea = area;
    state.particles += N;
  }
  function makeGroundCover(rec, w, d, x, z, y) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true; m.renderOrder = 2; m.visible = false;
    m.name = "emaV5PlusGroundCover";
    rec.root.add(m);
    rec.groundCover = m;
  }
  function collectGrassMats(rec) {
    // large flat textured ground/lawn meshes get a seasonal tint clone
    rec.grassMats = [];
    const seen = new Map();
    rec.scene.traverse((o) => {
      if (!o.isMesh || o.userData.v5plus) return;
      const p = o.geometry?.parameters || {};
      const w = (p.width || 0) * Math.abs(o.scale.x), d = (p.depth || p.height || 0) * Math.abs(o.scale.z || 1);
      const h = (p.height || 0) * Math.abs(o.scale.y);
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat?.map || w < 14 || d < 10 || h > 1.2) return;
      const hsl = {}; (mat.color || new T.Color(0xffffff)).getHSL(hsl);
      const greenish = hsl.s < .12 || (hsl.h > .18 && hsl.h < .48);
      if (!greenish) return;
      if (!seen.has(mat)) {
        const clone = mat.clone();
        clone.userData.v5plusGrass = true;
        seen.set(mat, clone);
        rec.grassMats.push(clone);
      }
      o.material = seen.get(mat);
    });
  }
  function registerScene(key, scene, area, ground) {
    if (scenes.has(key) && scenes.get(key).scene === scene) return scenes.get(key);
    const root = new T.Group();
    root.name = "emaV5Plus";
    scene.add(root);
    const light = new T.HemisphereLight(0xfff6da, 0x8aa86a, .3);
    light.name = "emaV5PlusSeasonLight";
    scene.add(light);
    const rec = { key, scene, root, seasonLight: light, detailGroups: [] };
    scenes.set(key, rec);
    state.scenes[key] = true;
    collectGrassMats(rec);
    if (area) makeParticles(rec, area);
    if (ground) makeGroundCover(rec, ground.w, ground.d, ground.x, ground.z, ground.y);
    return rec;
  }
  function detailGroup(rec, level) {
    const g = new T.Group();
    g.userData.v5plusDetail = level;
    rec.root.add(g);
    rec.detailGroups.push(g);
    return g;
  }
  function applyQualityToScenes() {
    const showHigh = quality === "high" || quality === "ultra" || (quality === "auto" && scale >= .83);
    const showMed = quality !== "low";
    for (const rec of scenes.values()) {
      for (const g of rec.detailGroups) {
        const lvl = g.userData.v5plusDetail;
        g.visible = lvl === "high" ? showHigh : lvl === "med" ? showMed : true;
      }
      if (rec.particles) rec.particles.visible = quality !== "low" || season === "winter";
    }
    // city render mode follows the graphics panel
    const city = window.__emaJuniorCity;
    if (city?.setRender) {
      const mode = quality === "low" ? "light"
        : quality === "high" || quality === "ultra" ? "high" : "auto";
      if (city.prefs?.().render !== mode) city.setRender(mode);
    }
    document.documentElement.dataset.emaV5PlusQuality = quality;
  }
  function applySeason() {
    state.season = season;
    for (const rec of scenes.values()) tintSceneSeason(rec);
    document.documentElement.dataset.emaV5PlusSeason = season;
  }

  /* ---------- city scene: plaza, streets, facade dressing ---------- */
  const dressed = new Set();
  const FACADE_ACCENTS = [0xb8402f, 0x2e6da8, 0x2e7d74, 0xd98a1f, 0x6c4a9e, 0xc23b6e];
  function dressFacade(rec, mesh, info, idx) {
    const { cx, cz, w, h, d, top } = info;
    const accent = FACADE_ACCENTS[idx % FACADE_ACCENTS.length];
    const g = new T.Group();
    g.position.set(cx, 0, cz);
    // front faces the plaza / street grid centre
    const frontOnX = Math.abs(cx) > Math.abs(cz);
    const frontSign = frontOnX ? -Math.sign(cx || 1) : -Math.sign(cz || 1);
    g.rotation.y = frontOnX ? frontSign * Math.PI / 2 : (frontSign > 0 ? 0 : Math.PI);
    const fw = frontOnX ? d : w;         // facade width
    const fd = frontOnX ? w : d;         // building depth
    const front = fd / 2;
    rec.root.add(g);
    // stone plinth + cornice + floor bands (layered facade, not a plain cube)
    box(g, fw + .7, .62, fd + .7, texMat("brick", 0xe8dcc4), 0, .31, 0, false);
    box(g, fw + .55, .42, fd + .55, M(0xffffff, .8), 0, top - .2, 0);
    const rows = Math.max(1, Math.min(5, Math.floor((top - 3.4) / 2.7) + 1));
    for (let r = 1; r < rows; r++)
      box(g, fw + .24, .26, fd + .24, M(0xffffff, .84), 0, 3.4 + r * 2.7 - 1.35, 0, false);
    for (const sx of [-1, 1]) // corner pilasters
      cyl(g, .3, .34, top, M(0xffffff, .82), sx * (fw / 2 - .05), top / 2, front - .05, 12);
    // window grid on front + one side, balcony on the middle bay
    const cols = Math.max(2, Math.min(6, Math.floor(fw / 2.3)));
    for (let r = 0; r < rows; r++) {
      const y = 3.55 + r * 2.7;
      if (y > top - 1.1) break;
      for (let cix = 0; cix < cols; cix++) {
        const x = cols === 1 ? 0 : -fw / 2 + (cix + .5) * (fw / cols);
        if (r === 0 && Math.abs(x) < 1.7) continue; // entrance bay
        windowUnit(g, x, y, front + .07, 0, 1.25, 1.6, {
          warm: (r + cix + idx) % 3 === 0,
          shutters: (cix + idx) % 2 ? accent : 0,
          flowerBox: r === 0 && cix % 2 === 0,
          curtain: (r + cix) % 2 === 0,
        });
      }
      if (r === 1 && fw > 7) balcony(g, 0, y - 1.05, front + .05, 3.0, accent);
      // side windows
      const sideCols = Math.max(1, Math.min(4, Math.floor(fd / 2.6)));
      for (let cix = 0; cix < sideCols; cix++) {
        const zz = -fd / 2 + (cix + .5) * (fd / sideCols);
        windowUnit(g, fw / 2 + .07, y, zz, Math.PI / 2, 1.15, 1.5, { warm: (cix + idx) % 3 === 1 });
      }
    }
    entrance(g, 0, front + .05, accent, `پلاک ${fa(idx + 1)}`, "#37424a");
    gutterRun(g, fw + .3, fd + .3, top - .45);
    // yard: hedge, flower beds, stone path, tree — inside the plot front
    hedge(g, -fw / 4 - 1.2, front + 3.4, Math.max(2.4, fw / 2 - 2.4), true);
    hedge(g, fw / 4 + 1.2, front + 3.4, Math.max(2.4, fw / 2 - 2.4), true);
    flowerBed(g, -fw / 4 - 1.2, front + 2.35, Math.max(2.2, fw / 2 - 2.8), true);
    flowerBed(g, fw / 4 + 1.2, front + 2.35, Math.max(2.2, fw / 2 - 2.8), true);
    stonePath(g, 0, front + 1.6, front + 3.9, 1.9, .09);
    tree(g, -fw / 2 + .6, front + 2.6, .92, idx % 3 === 0 ? "blossom" : "round");
    contact(g, 0, 0, fw + 5, fd + 5, .06);
    state.facades++;
    return g;
  }
  function scanCityFacades(rec) {
    const city = window.__emaJuniorCity;
    const pos = city?.state?.()?.pos || { x: 0, z: 16 };
    const candidates = [];
    rec.scene.traverse((o) => {
      if (!o.isMesh || o.userData.v5plus || dressed.has(o.uuid)) return;
      let anc = o.parent, ours = false;
      while (anc) { if (anc === rec.root) { ours = true; break; } anc = anc.parent; }
      if (ours) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat || mat.transparent || mat.type === "MeshBasicMaterial" ||
          mat.type === "ShaderMaterial") return;
      // streamed city buildings are merged BufferGeometry with vertex
      // colours; player pieces are BoxGeometry. Dress both by world bbox.
      const isBox = o.geometry?.type === "BoxGeometry";
      const isForm = o.geometry?.type === "BufferGeometry" && mat.vertexColors;
      if (!isBox && !isForm) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const size = new T.Vector3(), center = new T.Vector3();
      bb.getSize(size); bb.getCenter(center);
      const w = size.x, h = size.y, d = size.z;
      if (w < 5.5 || w > 15 || d < 4.5 || d > 15 || h < 4 || h > 15) return;
      if (bb.min.y < -.6 || bb.min.y > 1.2) return;      // ground-based buildings only
      if (Math.abs(center.x) > 240 || Math.abs(center.z) > 240) return;
      candidates.push({ mesh: o, cx: center.x, cz: center.z, w, h, d,
        top: bb.min.y + h * .74, // wall top below the existing roof
        dist: Math.hypot(center.x - pos.x, center.z - pos.z) });
    });
    candidates.sort((a, b) => a.dist - b.dist);
    let added = 0;
    for (const c of candidates) {
      if (state.facades >= 28 || added >= 8) break;
      dressed.add(c.mesh.uuid);
      try { dressFacade(rec, c.mesh, c, state.facades); added++; } catch { /* keep city alive */ }
    }
    if (added) {
      tintSceneSeason(rec);
      const renderer = city?.renderer?.();
      if (renderer?.shadowMap) renderer.shadowMap.needsUpdate = true;
    }
    return added;
  }
  function buildCityOverlay(rec) {
    const med = detailGroup(rec, "med"), high = detailGroup(rec, "high");
    // plaza dressing around spawn (Meydan-e Shadi): layered trees, beds,
    // hedges, lamps, benches, stone medallion paths — clear of walkways
    const plazaTrees = [[-13, 2], [13, 2], [-13, -8], [13, -8], [-8, -13], [8, -13],
      [-17, 8], [17, 8], [-6, 6], [6, 6]];
    plazaTrees.forEach(([x, z], i) =>
      tree(med, x, z, .95 + (i % 3) * .12, i % 4 === 0 ? "blossom" : i % 5 === 0 ? "pine" : "round"));
    for (const [x, z, w, ax] of [[-10, 12.5, 7, true], [10, 12.5, 7, true],
      [-10, -3, 7, true], [10, -3, 7, true], [-15.5, 5, 8, false], [15.5, 5, 8, false]])
      flowerBed(med, x, z, w, ax);
    for (const [x, z, w, ax] of [[-10, 14.2, 8, true], [10, 14.2, 8, true],
      [-10, -4.8, 8, true], [10, -4.8, 8, true]])
      hedge(med, x, z, w, ax);
    for (const [x, z] of [[-7, 15.5], [7, 15.5], [-7, -6], [7, -6], [-16, 12], [16, 12]])
      lamp(med, x, z);
    bench(med, -5.5, 11.5, Math.PI); bench(med, 5.5, 11.5, Math.PI);
    bench(med, -5.5, -1.5, 0); bench(med, 5.5, -1.5, 0);
    trashBin(med, -3.4, 15.2); trashBin(med, 3.4, 15.2, 0x3d8a45);
    // stone medallion + paths on the plaza grass
    const medallion = cyl(high, 3.4, 3.4, .12, texMat("sidewalk", 0xf3e8cf), 0, .06, 4, 30);
    medallion.castShadow = false;
    const ring = add(high, new T.TorusGeometry(3.4, .14, 8, 40), texMat("brick", 0xd8c39a), 0, .1, 4, false);
    ring.rotation.x = Math.PI / 2;
    stonePath(high, 0, 7.6, 15.5, 2.2, .08);
    stonePath(high, 0, -7.5, .2, 2.2, .08);
    // street furniture along the main street in front of the house rows
    for (let x = -36; x <= 36; x += 12) {
      if (Math.abs(x) < 5) continue;
      lamp(med, x, 18.6, 0, x > 0 ? -1 : 1);
      lamp(med, x + 6, -18.6, 0, x > 0 ? 1 : -1);
      if (x % 24 === 0) { bench(med, x + 3, 18.2, Math.PI); trashBin(med, x - 3, 18.4); }
      tree(high, x - 6, 27.6, .88, x % 36 === 0 ? "blossom" : "round");
      tree(high, x - 6, -27.6, .88, "round");
      planter(high, x + 9, 18.3, FACADE_ACCENTS[Math.abs(x / 12) % 6]);
    }
    for (let x = -42; x <= 42; x += 7) {
      if (Math.abs(x) < 4) continue;
      hedge(med, x, 28.6, 5.6, true); hedge(med, x, -28.6, 5.6, true);
      planter(med, x + 3.5, 18.15, FACADE_ACCENTS[Math.abs(x) % 6]);
      planter(med, x + 3.5, -18.15, FACADE_ACCENTS[(Math.abs(x) + 3) % 6]);
      if (x % 14 === 0) { lamp(med, x, 18.4, 0, 1); lamp(med, x, -18.4, 0, -1); }
    }
    streetSign(med, -6.5, 18.4, "خیابان ایما", "میدان شادی");
    streetSign(med, 6.5, -18.4, "خیابان دانا", "میدان شادی");
    trafficLight(med, -19.5, 18.4); trafficLight(med, 19.5, -18.4);
    // grass tufts + flower patches (high detail only)
    const tuftM = leafMats();
    for (let i = 0; i < 130; i++) {
      const x = -20 + rnd() * 40, z = -15 + rnd() * 30;
      if (Math.abs(x) < 2.2 || Math.abs(z - 4) < 3.8) continue;
      const t = cone(high, .22 + rnd() * .16, .5 + rnd() * .4, tuftM[i % 4], x, .26, z, 6);
      t.castShadow = false;
      if (i % 4 === 0)
        sph(high, .11, M(FLOWERS[i % FLOWERS.length], .65), x + .2, .52, z + .12).castShadow = false;
    }
    // parked detailed cars on the street edge (not on the road centre)
    car(med, -24, 24.6, 0x2e6da8, Math.PI / 2);
    car(med, 27, 24.6, 0xe85d75, Math.PI / 2);
    car(med, -27, -24.6, 0xf2b134, -Math.PI / 2);
    scanCityFacades(rec);
  }

  /* ---------- town map overlay: balconies, roof kit, outer streets ---------- */
  const VENUE_FA = { municipality: "شهرداری", library: "کتابخانه", school: "مدرسهٔ دانا",
    hospital: "بیمارستان", bank: "بانک", pharmacy: "داروخانه", cafe: "کافه",
    market: "بازارچه", gym: "باشگاه", garage: "تعمیرگاه", icecream: "بستنی‌فروشی", shop: "فروشگاه" };
  function buildMapOverlay(rec, items) {
    const med = detailGroup(rec, "med"), high = detailGroup(rec, "high");
    for (const it of items || []) {
      if (it.kind !== "venue" && it.kind !== "home" && it.kind !== "friend") continue;
      const g = new T.Group(); g.position.set(it.x, 0, it.z); med.add(g);
      const accent = FACADE_ACCENTS[it.n % FACADE_ACCENTS.length];
      const front = 2.45;
      if (it.kind === "venue") {
        // balcony over the shopfront + AC units + roof kit
        balcony(g, it.n % 2 ? -3.4 : 3.4, 5.05, front + .04, 3.1, accent);
        for (const dx of [-5.2, 5.2]) {
          box(g, 1.05, .78, .42, M(0xd7dde2, .5, { metalness: .35 }), dx, 4.6, front + .28);
          const fan = cyl(g, .3, .3, .08, M(0x8a9299, .45, { metalness: .5 }), dx, 4.6, front + .52, 18);
          fan.rotation.x = Math.PI / 2;
        }
        const roofY = Math.max(8.6, (it.pinH || 12) - 4.4);
        cyl(g, .62, .62, 1.05, M(0xe8edf1, .55), -4.4, roofY, -3.6, 16);       // water tank
        cone(g, .72, .5, M(0x9fb4c4, .55), -4.4, roofY + .78, -3.6, 16);
        const solar = box(g, 2.6, .1, 1.7,
          new T.MeshPhysicalMaterial({ color: 0x1d3a5f, roughness: .12, metalness: .3,
            clearcoat: 1, envMapIntensity: 1.5 }), 3.6, roofY - .15, -3.4);
        solar.rotation.x = -.42;
        box(g, 1.15, .85, 1.15, texMat("brick", 0xe0cdb0), 5.4, roofY - .3, -5.2); // chimney
      } else {
        balcony(g, it.n % 2 ? 3.1 : -3.1, 4.35, front + .04, 2.8, accent);
        // porch swing + extra yard life
        const swing = new T.Group(); swing.position.set(it.n % 2 ? -3.6 : 3.6, 0, front + 1.9); g.add(swing);
        for (const s of [-1, 1]) {
          cyl(swing, .05, .06, 2.5, texMat("wood", 0x8a6844), s * 1.05, 1.25, 0, 8);
          const chain = cyl(swing, .02, .02, 1.35, M(0x8a9299, .4, { metalness: .6 }), s * .8, 1.85, 0, 6);
          chain.rotation.z = s * .18;
        }
        box(swing, 2.3, .1, .14, texMat("wood", 0x8a6844), 0, 2.52, 0);
        box(swing, 1.85, .09, .62, texMat("wood", 0xc79a68), 0, 1.12, 0);
        box(swing, 1.85, .62, .08, texMat("wood", 0xc79a68), 0, 1.5, -.32);
        box(swing, .55, .16, .5, M(accent, .85), -.45, 1.24, 0);
        box(swing, .55, .16, .5, M(0xfdf6ec, .9), .45, 1.24, 0);
      }
      // readable Persian plaque by the entrance path
      const label = it.kind === "venue" ? VENUE_FA[it.arg] : it.kind === "home" ? "خانهٔ من" : "خانهٔ دوست";
      if (label) {
        cyl(g, .06, .08, 1.7, M(0x37424a, .55), 2.1, 1.25, 6.9, 8);
        box(g, 1.9, .62, .1, M(0xffffff, .65), 2.1, 2.25, 6.9);
        const f = add(g, new T.PlaneGeometry(1.78, .52), signMat(label, "#2e7d74"), 2.1, 2.25, 6.96, false);
        f.castShadow = false;
      }
    }
    /* outer roads the pilot did not reach: z=±37.5 and x=±80 */
    const outerSigns = { "-37.5": "خیابان ستاره", "37.5": "خیابان ساحل" };
    for (const rz of [-37.5, 37.5]) {
      for (let x = -72; x <= 72; x += 18) {
        if ([-80, -40, 0, 40, 80].some((rx) => Math.abs(x - rx) < 8)) continue;
        lamp(med, x + 4, rz - 4.05); lamp(med, x - 5, rz + 4.05);
        if (x % 36 === 0) { bench(med, x, rz - 4.5, 0); trashBin(med, x + 2.2, rz - 4.5); }
        if (x % 36 === 18 || x % 36 === -18)
          tree(high, x, rz + 4.6, .92, x % 72 === 18 ? "blossom" : "round");
      }
      for (const rx of [-80, -40, 0, 40, 80]) {
        trafficLight(med, rx + 4.55, rz - 4.55);
        streetSign(med, rx - 4.55, rz - 4.55, outerSigns[String(rz)],
          rx === 0 ? "خیابان مهتاب" : rx < 0 ? "خیابان ستاره" : "خیابان آوا");
        // zebra crossings on the outer intersections
        for (let i = 0; i < 5; i++) {
          box(high, 3.4, .03, .62, M(0xf6f6f0, .9), rx - 5.6, .06, rz - 2.4 + i * 1.2, false);
          box(high, 3.4, .03, .62, M(0xf6f6f0, .9), rx + 5.6, .06, rz - 2.4 + i * 1.2, false);
          box(high, .62, .03, 3.4, M(0xf6f6f0, .9), rx - 2.4 + i * 1.2, .06, rz - 5.6, false);
          box(high, .62, .03, 3.4, M(0xf6f6f0, .9), rx - 2.4 + i * 1.2, .06, rz + 5.6, false);
        }
      }
    }
    for (const rx of [-80, 80]) for (let z = -30; z <= 30; z += 15) {
      if ([-37.5, -12.5, 12.5, 37.5].some((rz) => Math.abs(z - rz) < 7)) continue;
      lamp(med, rx - 4.05, z); bench(med, rx + 4.5, z + 3, Math.PI / 2);
      tree(high, rx + 4.7, z - 3, .9, z % 30 === 0 ? "pine" : "round");
    }
    // bus stops + planters on the outer ring, detailed parked cars
    for (const [x, z] of [[-60, 41.6], [20, -41.6], [60, 41.6]]) {
      const g = new T.Group(); g.position.set(x, 0, z); med.add(g);
      box(g, 4.6, .12, 1.5, texMat("sidewalk", 0xe8e0cc), 0, .06, 0, false);
      box(g, 4.2, 1.9, .08, glassMat(), 0, 1.35, .48, false);
      for (const s of [-1, 1]) {
        cyl(g, .06, .06, 2.55, M(0x2f3e46, .55), s * 2.05, 1.32, .48, 8);
        cyl(g, .06, .06, 2.55, M(0x2f3e46, .55), s * 2.05, 1.32, -.48, 8);
      }
      box(g, 4.6, .14, 1.55, M(0x147d74, .6), 0, 2.66, 0);
      const f = add(g, new T.PlaneGeometry(2.7, .4), signMat("ایستگاه اتوبوس", "#1d4e89"), 0, 2.42, -.8, false);
      f.rotation.y = Math.PI; f.castShadow = false;
      for (const dz of [.02, .34]) box(g, 3.4, .09, .26, texMat("wood", 0xc79a68), 0, .72, dz);
      state.streetDetails++;
    }
    car(med, -58, 35.6, 0x7ac74f, Math.PI / 2, .04);
    car(med, 58, -39.4, 0x8a6fd6, -Math.PI / 2, .04);
    car(med, -83.8, 6, 0xd64545, 0, .04);
    // riverbank reeds + rocks, hill pines already exist — add foreground life
    for (let i = 0; i < 26; i++) {
      const x = -95 + i * 7.6 + rnd() * 3;
      if (Math.abs(x - 40) < 6) continue;
      cone(high, .34, 1.5 + rnd() * .7, leafMats()[i % 4], x, .75, 45.6 + rnd(), 6);
      sph(high, .42 + rnd() * .3, M(0xb9b2a0, .95, { flatShading: true }), x + 1.6, .3, 44.9, 1.2, .7, 1);
    }
  }

  /* ---------- home / venue interior overlay ---------- */
  function buildSimsOverlay(rec, kind) {
    const med = detailGroup(rec, "med"), high = detailGroup(rec, "high");
    const home = kind === "home" || kind === "visit";
    const label = home ? "خانهٔ من" : VENUE_FA[kind] || "ایما جونیور";
    // home plan is scaled x1.3 in world metres and the garden sits at
    // x[-11,-2] z[10.5,15]: keep every overlay piece clear of the plots
    const k = home ? 1.3 : 1;
    tree(med, -10.6 * k, 10.6 * k, .92, "blossom");
    tree(med, 10.6 * k, 10.6 * k, .9, "round");
    tree(high, -11.4 * k, 3 * k, .85, "pine");
    tree(high, 11.4 * k, 3 * k, .85, "round");
    hedge(med, -6.4 * k, 12.35 * k, 6.4, true);
    hedge(med, 6.4 * k, 12.35 * k, 6.4, true);
    flowerBed(med, 6.4 * k, 11.5 * k, 6, true);
    lamp(med, -1.2 * k, 12.2 * k); lamp(med, 4.6 * k, 12.2 * k);
    bench(med, 7.6 * k, 9.6 * k, Math.PI);
    planter(med, .4 * k, 7.6 * k, 0xc96f4a); planter(med, 3.6 * k, 7.6 * k, 0x2e7d74);
    // small readable sign beside the door (never a roof over the plan)
    const g = new T.Group(); g.position.set((home ? 4.4 : 0) * k, 0, 7.4 * k); med.add(g);
    cyl(g, .05, .07, 1.5, M(0x6b4a2f, .85), 0, .75, 0, 8);
    box(g, 1.7, .5, .09, M(0xffffff, .65), 0, 1.65, 0);
    const f = add(g, new T.PlaneGeometry(1.58, .42), signMat(label, "#2e7d74"), 0, 1.65, .055, false);
    f.castShadow = false;
    // interior warmth: wall sconces on the back wall
    for (const x of [-5.5, 0, 5.5]) {
      box(high, .5, .16, .16, M(0xfff2cf, .4, { emissive: 0xffd98a, emissiveIntensity: 1.1 }),
        x * k, 2.55, -7.55 * k, false).castShadow = false;
      cyl(high, .05, .07, .4, M(0xf2c94c, .35, { metalness: .7 }), x * k, 2.32, -7.55 * k, 8);
    }
    const tuftM = leafMats();
    for (let i = 0; i < 60; i++) {
      const x = (-12 + rnd() * 24) * k, z = (8.6 + rnd() * 5.2) * k;
      if (home && x > -11.5 && x < -1.5 && z > 10 && z < 15.5) continue; // garden plots
      if (Math.abs(x - 2.6 * k) < 1.6) continue;                        // door path
      cone(high, .18 + rnd() * .12, .4 + rnd() * .3, tuftM[i % 4], x, .22, z, 6).castShadow = false;
      if (i % 5 === 0)
        sph(high, .09, M(FLOWERS[i % FLOWERS.length], .65), x + .16, .44, z).castShadow = false;
    }
  }

  /* ---------- wiring: discover scenes, animate, react to settings ---------- */
  let cityRec = null, mapRec = null, simsRec = null, simsSceneRef = null;
  function ensureCity() {
    const city = window.__emaJuniorCity;
    const scene = city?.scene?.();
    if (!scene || cityRec?.scene === scene) return;
    cityRec = registerScene("city", scene,
      { x: 0, z: 4, w: 70, d: 60, h: 16 },
      { w: 90, d: 70, x: 0, z: 2, y: .09 });
    buildCityOverlay(cityRec);
    applySeason(); applyQualityToScenes();
  }
  function ensureMap() {
    const m = window.__emaTownMap3d;
    if (!m?.scene || mapRec?.scene === m.scene) return;
    mapRec = registerScene("map", m.scene,
      { x: 0, z: 0, w: 190, d: 100, h: 26 },
      { w: 210, d: 110, x: 0, z: 2, y: .1 });
    buildMapOverlay(mapRec, m.items);
    applySeason(); applyQualityToScenes();
  }
  function ensureSims() {
    const s = window.__emaSims;
    const scene = s?.scene?.() || s?.scene;
    if (!scene || simsSceneRef === scene) return;
    simsSceneRef = scene;
    const kind = s.root?.dataset?.scene || "home";
    simsRec = registerScene("sims", scene,
      { x: 0, z: 10, w: 28, d: 14, h: 12 },
      { w: 30, d: 16, x: 0, z: 10.5, y: .07 });
    buildSimsOverlay(simsRec, kind);
    applySeason(); applyQualityToScenes();
  }
  let lastT = performance.now(), scanTimer = 0;
  setInterval(() => { if (!T || document.hidden) return;
    try { ensureCity(); ensureMap(); ensureSims(); } catch { /* retry next tick */ } }, 800);
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    if (document.hidden || !T) return;
    const t = now / 1000;
    // wind in the multi-layer crowns; trunks and roots stay fixed
    for (const c of crowns) {
      c.g.rotation.z = Math.sin(t * .9 + c.ph) * .028;
      c.g.rotation.x = Math.cos(t * .72 + c.ph) * .02;
      c.g.position.x = Math.sin(t * .9 + c.ph) * .05;
    }
    // traffic-light cycle for overlay lights
    const phaseT = t % 9;
    const active = phaseT < 4 ? "green" : phaseT < 5.2 ? "yellow" : "red";
    for (const m of trafficMats)
      m.emissiveIntensity = m.userData.trafficPhase === active ? 1.9 : .12;
    // seasonal particles fall and sway in every registered scene
    const look = SEASON_LOOK[season];
    for (const rec of scenes.values()) {
      if (!rec.particles?.visible) continue;
      const pos = rec.particles.geometry.attributes.position;
      const area = rec.particleArea;
      for (let i = 0; i < rec.particleMeta.length; i++) {
        const meta = rec.particleMeta[i];
        let y = pos.getY(i) - dt * look.fall * meta.sp;
        let x = pos.getX(i) + Math.sin(t * 1.4 + meta.ph) * dt * .8;
        if (y < .15) { y = area.h + rnd() * 2; x = area.x + (rnd() - .5) * area.w; }
        pos.setY(i, y); pos.setX(i, x);
      }
      pos.needsUpdate = true;
    }
    if (now - scanTimer > 4000) {
      scanTimer = now;
      try { ensureCity(); ensureMap(); ensureSims(); } catch { /* overlay is optional */ }
      if (cityRec && !document.getElementById("popup")?.open) {
        try { scanCityFacades(cityRec); } catch { /* keep city alive */ }
      }
    }
  }
  function boot() {
    T = window.__EMA_THREE__;
    if (!T?.WebGLRenderer) { setTimeout(boot, 500); return; }
    try { ensureCity(); ensureMap(); ensureSims(); } catch { /* retry in tick */ }
    state.ready = true;
    document.documentElement.dataset.emaV5Plus = "ready";
    applySeason(); applyQualityToScenes();
    requestAnimationFrame(tick);
  }
  document.addEventListener("ema-v5-season", (e) => {
    const next = e.detail?.season;
    if (SEASONS.includes(next)) { season = next; applySeason(); }
  });
  document.addEventListener("ema-v5-quality", (e) => {
    if (e.detail?.quality) quality = e.detail.quality;
    if (e.detail?.scale) scale = e.detail.scale;
    applyQualityToScenes();
  });
  document.addEventListener("ema-v5-scale", (e) => {
    if (e.detail?.scale) scale = e.detail.scale;
    if (e.detail?.quality) quality = e.detail.quality;
    applyQualityToScenes();
  });
  window.__emaV5Plus = {
    state: () => ({ ...state, season, quality, scale,
      scenes: Object.keys(state.scenes), crowns: crowns.length }),
    setSeason: (s) => { if (SEASONS.includes(s)) { season = s; applySeason(); } return season; },
    setQuality: (q) => { quality = q; applyQualityToScenes(); return quality; },
    rescan: () => cityRec ? scanCityFacades(cityRec) : 0,
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

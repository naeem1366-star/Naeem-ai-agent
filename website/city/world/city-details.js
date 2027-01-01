/* EMA Junior — fine Sims-3-style city life details.
   Detailed cars (police / ambulance / ordinary), motorcycle rider, citizen
   with dog, talking citizens, mailboxes + delicate flowers and trees in
   front of varied houses, and a simple central park (play equipment, grass,
   trees, benches). No street stalls or street sign scenes.
   Light: a handful of animated groups, shared materials, no post-processing. */
(function () {
  "use strict";
  const T = new Proxy({}, { get: (_, k) => window.__EMA_THREE__?.[k] });
  let started = false;

  function signTex(text, bg, fg) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = bg; c.fillRect(0, 0, 512, 128);
    c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(10, 10, 492, 108);
    c.fillStyle = fg; c.font = "800 58px Vazirmatn, Tahoma, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, 256, 68);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  function build() {
    const city = window.__emaJuniorCity;
    if (!city?.scene || !window.__EMA_THREE__) return false;
    const scene = city.scene();
    if (!scene || scene.userData.emaDetails) return true;
    scene.userData.emaDetails = true;

    const root = new T.Group(); root.name = "emaCityDetails"; scene.add(root);
    const M = (c, r = .55, extra = {}) =>
      new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: .65, ...extra });
    const paint = (c) => new T.MeshPhysicalMaterial({
      color: c, roughness: .18, metalness: .05, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.25 });
    const glass = new T.MeshPhysicalMaterial({
      color: 0x18242f, roughness: .05, metalness: .12, clearcoat: 1,
      clearcoatRoughness: .06, envMapIntensity: 1.7 });
    const tyre = M(0x1c1e22, .92), chrome = M(0xd7dde2, .18, { metalness: .85 }),
      dark = M(0x2b2f36, .6), white = M(0xf7f5ef, .5);

    function box(g, w, h, d, m, x = 0, y = 0, z = 0, ry = 0) {
      const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z); o.rotation.y = ry;
      o.castShadow = o.receiveShadow = true; g.add(o); return o;
    }
    function sph(g, r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
      const o = new T.Mesh(new T.SphereGeometry(r, 20, 14), m);
      o.position.set(x, y, z); o.scale.set(sx, sy, sz);
      o.castShadow = o.receiveShadow = true; g.add(o); return o;
    }
    function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 16) {
      const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
      o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
    }
    function sign(g, text, bg, fg, w, x, y, z, ry = 0) {
      const o = new T.Mesh(new T.PlaneGeometry(w, w / 4),
        new T.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: .5, side: T.DoubleSide }));
      o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o;
    }

    /* ---------- detailed car (sedan / police / ambulance van) ---------- */
    function car(color, opts = {}) {
      const g = new T.Group(), body = paint(color);
      const glassDark = new T.MeshPhysicalMaterial({
        color: 0x101c26, roughness: .05, metalness: .15, clearcoat: 1,
        clearcoatRoughness: .06, envMapIntensity: 1.8 });
      const redLens = M(0xc22e35, .2, { emissive: 0x8f1016, emissiveIntensity: .8 });
      const headLens = M(0xfff6d8, .12, { emissive: 0xffdf8a, emissiveIntensity: 1.1 });
      // smooth extruded side profile (x = length, front +x) with bevelled edges
      function profile(pts, width, mat, bevel = .1) {
        const shape = new T.Shape();
        pts.forEach(([px, py], i) => i ? shape.lineTo(px, py) : shape.moveTo(px, py));
        shape.closePath();
        const depth = width - bevel * 2;
        const geo = new T.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: true,
          bevelThickness: bevel, bevelSize: bevel * .9, bevelSegments: 3 });
        const o = new T.Mesh(geo, mat);
        o.rotation.y = -Math.PI / 2; o.position.x = depth / 2;
        o.castShadow = o.receiveShadow = true; g.add(o); return o;
      }
      const wheels = [], steer = [];
      function wheel(sx, zz, archX) {
        const arch = new T.Mesh(new T.CircleGeometry(.47, 26), M(0x14171b, .95));
        arch.position.set(sx * archX, .38, zz); arch.rotation.y = sx * Math.PI / 2;
        g.add(arch);
        const trim = new T.Mesh(new T.TorusGeometry(.47, .035, 8, 28), body);
        trim.position.set(sx * (archX + .01), .38, zz); trim.rotation.y = Math.PI / 2;
        trim.castShadow = true; g.add(trim);
        const pivot = new T.Group(); pivot.position.set(sx * (archX - .06), .38, zz); g.add(pivot);
        const spin = new T.Group(); pivot.add(spin);
        const t = new T.Mesh(new T.TorusGeometry(.27, .115, 14, 30), tyre);
        t.rotation.y = Math.PI / 2; t.castShadow = true; spin.add(t);
        const wall = cyl(spin, .3, .3, .13, tyre, 0, 0, 0, 26); wall.rotation.z = Math.PI / 2;
        const disc = cyl(spin, .17, .17, .15, M(0x9aa2a8, .35, { metalness: .7 }), 0, 0, 0, 20);
        disc.rotation.z = Math.PI / 2;
        const rim = new T.Mesh(new T.TorusGeometry(.21, .035, 10, 26), chrome);
        rim.position.x = sx * .075; rim.rotation.y = Math.PI / 2; spin.add(rim);
        for (let i = 0; i < 5; i++) {
          const sp = box(spin, .05, .38, .075, chrome, sx * .07, 0, 0);
          sp.rotation.x = i * Math.PI * 2 / 5;
        }
        const hub = cyl(spin, .07, .07, .17, chrome, 0, 0, 0, 14); hub.rotation.z = Math.PI / 2;
        wheels.push(spin);
        if (zz > 0) steer.push(pivot);
      }
      function plate(z, ry, y = .42) {
        sign(g, "ایران ۱۲۳۴۵", "#ffffff", "#263746", .68, 0, y, z, ry);
      }
      function lightBar(y, z) {
        box(g, 1.16, .07, .38, dark, 0, y, z);
        const red = box(g, .5, .15, .32,
          M(0xff2a2a, .18, { emissive: 0xff0000, emissiveIntensity: 2 }), -.3, y + .1, z);
        const blue = box(g, .5, .15, .32,
          M(0x2266ff, .18, { emissive: 0x0044ff, emissiveIntensity: 2 }), .3, y + .1, z);
        box(g, .14, .13, .3, white, 0, y + .1, z);
        red.castShadow = blue.castShadow = false;
        g.userData.flash = [red.material, blue.material];
      }
      function mirrors(x, y, z) {
        for (const s of [-1, 1]) {
          box(g, .24, .04, .05, dark, s * (x - .12), y - .06, z);
          sph(g, .11, body, s * x, y, z, 1.15, .72, .55);
          box(g, .17, .11, .02, glassDark, s * x, y, z - .065);
        }
      }

      if (opts.ambulance) {
        // real van silhouette: tall box body + sloped windshield + short nose
        profile([[-2.3, .3], [-2.34, 1.92], [-2.18, 2.08], [.55, 2.08], [1.55, 1.05],
          [2.22, .86], [2.32, .46], [2.08, .28], [-2.02, .26]], 1.92, body, .08);
        const shield = box(g, 1.62, 1.38, .05, glassDark, 0, 1.59, 1.08);
        shield.rotation.x = -.76; shield.castShadow = false;
        for (const s of [-1, 1]) {
          box(g, .03, .48, .55, glassDark, s * .97, 1.55, .62);          // cab window
          box(g, .03, .5, .72, glassDark, s * .97, 1.62, -1.78);         // rear side window
          box(g, .03, .24, 4.35, M(0xd63a3a, .35), s * .97, .94, -.05);   // red stripe
          box(g, .025, 1.5, .03, dark, s * .975, 1.18, .42);              // sliding-door seam
          box(g, .025, .03, 1.15, dark, s * .975, 1.86, -.18);
          box(g, .04, .05, .3, chrome, s * .98, 1.08, .18);               // door handle
          // red cross + name on the box side
          box(g, .03, .62, .19, M(0xd63a3a, .4), s * .98, 1.52, -1.15);
          box(g, .03, .19, .62, M(0xd63a3a, .4), s * .98, 1.52, -1.15);
          sign(g, "آمبولانس", "#ffffff", "#c22e35", 1.15, s * .985, 1.52, -.25, s * Math.PI / 2);
          const hl = sph(g, .14, headLens, s * .62, .72, 2.28, 1.5, .8, .55); hl.castShadow = false;
          const tl = box(g, .14, .52, .05, redLens, s * .84, .92, -2.36); tl.castShadow = false;
          box(g, .5, .42, .03, glassDark, s * .46, 1.74, -2.36);         // rear door windows
        }
        box(g, 1.05, .18, .06, dark, 0, .56, 2.31);                       // grille
        for (let i = 0; i < 3; i++) box(g, 1.0, .025, .02, chrome, 0, .5 + i * .07, 2.35);
        box(g, 1.8, .22, .08, dark, 0, .32, 2.28);                        // front bumper
        box(g, 1.84, .2, .08, dark, 0, .34, -2.34);                       // rear bumper
        box(g, .03, 1.62, .03, dark, 0, 1.18, -2.37);                     // rear door seam
        box(g, 1.84, .24, .03, M(0xd63a3a, .35), 0, .94, -2.37);
        sign(g, "آمبولانس", "#ffffff", "#c22e35", 1.45, 0, 1.34, -2.38, Math.PI);
        plate(2.34, 0, .44); plate(-2.4, Math.PI, .58);
        mirrors(1.08, 1.42, 1.32);
        box(g, 1.1, .14, 1.3, white, 0, 2.16, -1.25);                     // roof A/C pod
        lightBar(2.16, .32);
        for (const sx of [-1, 1]) { wheel(sx, 1.5, .965); wheel(sx, -1.55, .965); }
        g.userData.wheels = wheels; g.userData.steer = steer;
        return g;
      }

      // sedan: lower body with hood/trunk slope + glass cabin + roof
      profile([[-2.18, .32], [-2.24, .62], [-2.12, .86], [-1.5, .92], [.9, .9],
        [1.75, .82], [2.18, .66], [2.24, .42], [2.05, .28], [-1.95, .26]], 1.78, body, .11);
      const cabin = profile([[-1.38, .86], [-.8, 1.34], [.42, 1.38], [1.08, .88],
        [.6, .84], [-.9, .84]], 1.56, glassDark, .09);
      cabin.castShadow = false;
      sph(g, 1, body, 0, 1.43, -.17, .74, .1, .96);                       // roof panel
      for (const s of [-1, 1]) {
        const aP = box(g, .07, .66, .1, body, s * .79, 1.12, .78); aP.rotation.x = -.62;
        box(g, .06, .52, .08, body, s * .8, 1.12, -.16);                  // B pillar
        const cP = box(g, .07, .62, .12, body, s * .79, 1.1, -1.06); cP.rotation.x = .58;
        box(g, .03, .045, 2.25, chrome, s * .83, .93, -.14);              // window chrome
        box(g, .02, .54, .025, dark, s * .905, .62, .52);                 // door seams
        box(g, .02, .54, .025, dark, s * .905, .62, -.58);
        box(g, .04, .05, .27, chrome, s * .91, .81, .3);                  // handles
        box(g, .04, .05, .27, chrome, s * .91, .81, -.8);
        box(g, .05, .15, 2.7, dark, s * .88, .3, 0);                      // side skirt
        box(g, .03, .04, 2.7, chrome, s * .9, .4, 0);
        const hl = sph(g, .15, headLens, s * .58, .72, 2.2, 1.55, .72, .6); hl.castShadow = false;
        const drl = box(g, .46, .045, .03,
          M(0xeaf6ff, .15, { emissive: 0xbfe3ff, emissiveIntensity: 1.4 }), s * .56, .82, 2.27);
        drl.rotation.y = -s * .16; drl.castShadow = false;
        const fog = sph(g, .07, headLens, s * .7, .38, 2.26, 1.2, .8, .5); fog.castShadow = false;
        const tl = box(g, .52, .11, .05, redLens, s * .56, .8, -2.24); tl.castShadow = false;
        const ex = cyl(g, .055, .055, .2, chrome, s * .62, .27, -2.28, 12); ex.rotation.x = Math.PI / 2;
        cyl(g, .04, .04, .02, dark, s * .62, .27, -2.38, 12).rotation.x = Math.PI / 2;
        const hoodLine = box(g, .025, .015, 1.15, dark, s * .46, .905, 1.32);
        hoodLine.rotation.x = .09;
      }
      box(g, 1.08, .2, .06, dark, 0, .56, 2.27);                          // grille
      for (let i = 0; i < 3; i++) box(g, 1.02, .025, .02, chrome, 0, .5 + i * .07, 2.31);
      const emblem = cyl(g, .09, .09, .03, chrome, 0, .58, 2.32, 18); emblem.rotation.x = Math.PI / 2;
      box(g, 1.5, .15, .05, dark, 0, .33, 2.25);                          // bumper intake
      box(g, 1.34, .07, .04, redLens, 0, .8, -2.25);                      // rear light bar
      plate(2.3, 0, .4); plate(-2.28, Math.PI, .58);
      mirrors(1.0, 1.04, .84);
      sph(g, .12, body, 0, 1.54, -.78, .45, .75, 1.5);                    // shark-fin antenna
      for (const s of [-1, 1]) {
        const wiper = box(g, .03, .02, .62, dark, s * .34, .98, .98);
        wiper.rotation.set(-.62, 0, s * .5);
      }
      for (const sx of [-1, 1]) { wheel(sx, 1.42, .895); wheel(sx, -1.42, .895); }
      g.userData.wheels = wheels; g.userData.steer = steer;

      if (opts.police) {
        for (const s of [-1, 1]) {
          box(g, .03, .34, 3.95, M(0x1d4e89, .3), s * .905, .6, -.05);    // blue side band
          const refl = box(g, .03, .07, 3.95,
            M(0x9fd2ff, .25, { emissive: 0x3a7bd5, emissiveIntensity: .55 }), s * .91, .82, -.05);
          refl.castShadow = false;
          sign(g, "پلیس", "#1d4e89", "#ffffff", 1.4, s * .93, .6, -.12, s * Math.PI / 2);
        }
        sign(g, "پلیس", "#ffffff", "#1d4e89", 1.05, 0, .9, 1.32).rotation.x = -Math.PI / 2 + .09;
        lightBar(1.56, -.16);
      }
      return g;
    }

    /* ---------- person + dog ---------- */
    function person(shirt, pants, skin = 0xe8b48c, cap = null) {
      const g = new T.Group();
      const torso = sph(g, .3, M(shirt, .8), 0, 1.05, 0, .78, 1.15, .55);
      sph(g, .21, M(skin, .65), 0, 1.62, 0);
      sph(g, .215, M(0x3a2a1c, .9), 0, 1.7, -.03, 1, .72, 1); // hair
      if (cap) { cyl(g, .23, .24, .1, M(cap, .7), 0, 1.78, 0, 18);
        box(g, .3, .04, .24, M(cap, .7), 0, 1.74, .26); }
      const limbs = [];
      for (const s of [-1, 1]) {
        const arm = new T.Group(); arm.position.set(s * .3, 1.32, 0); g.add(arm);
        cyl(arm, .07, .06, .62, M(shirt, .8), 0, -.3, 0, 10);
        sph(arm, .07, M(skin, .65), 0, -.64, 0);
        const leg = new T.Group(); leg.position.set(s * .13, .78, 0); g.add(leg);
        cyl(leg, .09, .075, .72, M(pants, .85), 0, -.36, 0, 10);
        box(leg, .13, .08, .3, white, 0, -.74, .06);
        limbs.push({ arm, leg, s });
      }
      g.userData.limbs = limbs;
      return g;
    }
    function dog() {
      const g = new T.Group(), fur = M(0xc98d54, .95), cream = M(0xf2e3c8, .95);
      sph(g, .3, fur, 0, .42, 0, .72, .68, 1.35);
      sph(g, .2, fur, 0, .58, .48);
      sph(g, .11, cream, 0, .5, .66, .8, .65, 1);
      for (const s of [-1, 1]) {
        sph(g, .09, fur, s * .15, .74, .42, .55, 1.15, .8);  // ears
        for (const zz of [.28, -.3]) cyl(g, .045, .04, .38, fur, s * .14, .19, zz, 8);
      }
      const tail = cyl(g, .035, .05, .42, fur, 0, .62, -.48, 8);
      tail.rotation.x = -.9; g.userData.tail = tail;
      box(g, .3, .07, .07, M(0xd63a3a, .6), 0, .56, .4);      // collar
      return g;
    }

    /* ---------- delicate tree / flowers / mailbox ---------- */
    function tree(h = 3.6, tone = 0x4e8f4a) {
      const g = new T.Group(), o = h / 4.4;
      cyl(g, .09 * o, .16 * o, h * .52, M(0x7a5a3c, .95), 0, h * .26, 0, 9);
      for (const s of [-1, 1]) {
        const br = cyl(g, .035 * o, .06 * o, h * .34, M(0x7a5a3c, .95), s * .32 * o, h * .58, 0, 7);
        br.rotation.z = s * .65;
      }
      const greens = [tone, 0x5da354, 0x3f7d40, 0x74b364];
      const blobs = [[0, .86, 0, .95], [-.55, .74, .15, .68], [.55, .76, -.1, .7],
        [-.3, .95, -.35, .6], [.32, .97, .3, .62], [0, 1.08, 0, .66], [-.68, .62, -.3, .5], [.7, .64, .32, .52]];
      blobs.forEach(([x, y, z, r], i) =>
        sph(g, r * o, M(greens[i % 4], .95), x * o, y * h, z * o, 1, .88, 1));
      return g;
    }
    function flowers(w = 1.6) {
      const g = new T.Group();
      box(g, w, .16, .42, M(0x8a6a4a, .9), 0, .08, 0);
      const cols = [0xe85d75, 0xf2b84b, 0xffffff, 0xc86dd7, 0xff8c5a];
      for (let i = 0; i < 14; i++) {
        const x = -w / 2 + .12 + (w - .24) * (i / 13), z = (i % 2 ? .1 : -.1);
        cyl(g, .012, .012, .3, M(0x4e8f4a, .9), x, .3, z, 5);
        sph(g, .055, M(cols[i % 5], .7), x, .47, z);
        sph(g, .09, M(0x5da354, .95), x, .22, z, 1, .6, 1);
      }
      return g;
    }
    function mailbox(color) {
      const g = new T.Group();
      cyl(g, .035, .045, .95, M(0x6b4e33, .9), 0, .48, 0, 8);
      box(g, .34, .3, .55, paint(color), 0, 1.1, 0);
      sph(g, .17, paint(color), 0, 1.25, 0, 1, .55, 1.6);
      box(g, .04, .22, .05, M(0xd63a3a, .5), .2, 1.28, .18); // flag
      box(g, .26, .05, .03, chrome, 0, 1.08, .29);
      return g;
    }

    /* ---------- street life (animated, few groups) ---------- */
    const movers = [];
    function mover(obj, path, speed, phase = 0) {
      const [x, y, z, ry] = path(0);
      obj.position.set(x, y, z); obj.rotation.y = ry;
      root.add(obj); movers.push({ obj, path, speed, phase }); return obj;
    }
    // police car patrolling the south road, ambulance on the east road
    mover(car(0xf4f6f8, { police: true }),
      (t) => { const x = Math.sin(t * .055) * 58; return [x, 0, 24.6, Math.cos(t * .055) > 0 ? Math.PI / 2 : -Math.PI / 2]; }, 1);
    mover(car(0xffffff, { ambulance: true }),
      (t) => { const z = Math.sin(t * .042 + 2) * 52; return [24.6, 0, z, Math.cos(t * .042 + 2) > 0 ? 0 : Math.PI]; }, 1);
    // two ordinary detailed cars
    mover(car(0xb83a3a), (t) => [Math.sin(t * .07 + 4) * 62, 0, 21.4, Math.cos(t * .07 + 4) > 0 ? Math.PI / 2 : -Math.PI / 2], 1);
    mover(car(0x2e6da8), (t) => [-24.6, 0, Math.sin(t * .06 + 1) * 56, Math.cos(t * .06 + 1) > 0 ? 0 : Math.PI], 1);

    // motorcycle + rider on the west road
    const moto = new T.Group();
    {
      const red = paint(0xc22e35);
      for (const zz of [.62, -.62]) {
        const w = new T.Mesh(new T.TorusGeometry(.3, .09, 10, 22), tyre);
        w.position.set(0, .32, zz); w.castShadow = true; moto.add(w);
        const hub = cyl(moto, .07, .07, .08, chrome, 0, .32, zz, 12); hub.rotation.z = Math.PI / 2;
      }
      sph(moto, .3, red, 0, .62, .18, .62, .72, 1.7);
      box(moto, .34, .14, .8, dark, 0, .82, -.42);            // seat
      const fork = cyl(moto, .035, .035, .85, chrome, 0, .68, .58, 8); fork.rotation.x = .5;
      box(moto, .62, .05, .05, chrome, 0, 1.08, .42);        // handlebar
      const hl = sph(moto, .1, M(0xfff3c4, .15, { emissive: 0xffdf8a, emissiveIntensity: 1 }), 0, .86, .72);
      hl.castShadow = false;
      const rider = person(0x2e6da8, 0x333a44); rider.position.set(0, .62, -.28);
      rider.rotation.x = .28; moto.add(rider);
      sph(moto, .24, paint(0xf2b84b), 0, 2.32, -.1);          // helmet
      box(moto, .34, .12, .03, glass, 0, 2.3, .12);
    }
    mover(moto, (t) => [-21.4, 0, Math.sin(t * .11 + 3) * 60, Math.cos(t * .11 + 3) > 0 ? 0 : Math.PI], 1);

    // citizen walking a dog on the park sidewalk
    const walker = new T.Group();
    const wp = person(0xe8734a, 0x3c5a78); walker.add(wp);
    const dg = dog(); dg.position.set(.75, 0, .55); walker.add(dg);
    const leash = cyl(walker, .012, .012, 1.05, M(0xd63a3a, .6), .42, .78, .3, 5);
    leash.rotation.z = .8; leash.rotation.x = -.35;
    mover(walker, (t) => {
      const x = Math.sin(t * .09) * 17;
      return [x, 0, 19.6, Math.cos(t * .09) > 0 ? Math.PI / 2 : -Math.PI / 2];
    }, 1);
    walker.userData.walk = wp; walker.userData.dog = dg;

    /* simple park: only children's play equipment, grass, trees, benches */
    const park = new T.Group(); park.position.set(0, 0, 2); root.add(park);
    { // plain grass lawn under the play equipment
      const lawn = new T.Mesh(new T.CircleGeometry(11, 44), M(0x6fae57, 1));
      lawn.rotation.x = -Math.PI / 2; lawn.scale.set(1.3, .85, 1);
      lawn.position.y = .02; lawn.receiveShadow = true; park.add(lawn);
    }
    function bench(x, z, ry) {
      const b = new T.Group(); b.position.set(x, 0, z); b.rotation.y = ry; park.add(b);
      for (let i = 0; i < 3; i++) box(b, 1.9, .06, .13, M(0x9a7350, .85), 0, .46, -.16 + i * .16);
      for (let i = 0; i < 2; i++) box(b, 1.9, .13, .05, M(0x9a7350, .85), 0, .72 + i * .22, -.26);
      for (const sx of [-1, 1]) box(b, .08, .46, .44, dark, sx * .82, .23, 0);
    }
    { // swing set
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = cyl(park, .05, .05, 2.6, M(0x2e9db8, .5), sx * 2.2, 1.25, sz * .55, 8);
        leg.rotation.x = sz * .22;
      }
      const top = cyl(park, .05, .05, 4.8, M(0x2e9db8, .5), 0, 2.55, 0, 8); top.rotation.z = Math.PI / 2;
      for (const dx of [-1.3, 0, 1.3]) {
        for (const sx of [-1, 1]) cyl(park, .015, .015, 1.55, dark, dx + sx * .24, 1.78, 0, 5);
        box(park, .58, .06, .34, M([0xe85d75, 0xf2b84b, 0x2e9e5b][dx < 0 ? 0 : dx > 0 ? 2 : 1], .7), dx, .98, 0);
      }
    }
    { // slide
      const slide = new T.Group(); slide.position.set(6.4, 0, 1.5); slide.rotation.y = -.6; park.add(slide);
      for (let i = 0; i < 5; i++) box(slide, .8, .07, .34, M(0xf2b84b, .7), 0, .35 + i * .34, -1.5 + i * .3);
      const chute = box(slide, .72, .07, 2.9, M(0xe85d75, .55), 0, .95, 1.15); chute.rotation.x = .62;
      for (const sx of [-1, 1]) box(slide, .07, .3, 2.9, M(0xc22e5e, .6), sx * .38, 1.05, 1.15).rotation.x = .62;
      box(slide, .9, .08, .9, M(0x2e9db8, .7), 0, 2.05, -.25);
    }
    { // seesaw + roundabout + spring riders
      const ss = new T.Group(); ss.position.set(-6.2, 0, 2.2); ss.rotation.y = .5; park.add(ss);
      cyl(ss, .09, .14, .62, M(0x2e9db8, .5), 0, .31, 0, 10);
      const plank = box(ss, 3.4, .09, .42, M(0xf2b84b, .7), 0, .72, 0); plank.rotation.z = .1;
      for (const sx of [-1, 1]) box(ss, .5, .08, .44, M(0xe85d75, .7), sx * 1.45, .82 + sx * .14, 0);
      const round = new T.Group(); round.position.set(0, 0, 7.5); park.add(round);
      cyl(round, .08, .1, .8, dark, 0, .4, 0, 10);
      cyl(round, 1.35, 1.35, .1, M(0x2e9e5b, .65), 0, .62, 0, 24);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        cyl(round, .03, .03, .75, chrome, Math.sin(a) * 1.05, 1.0, Math.cos(a) * 1.05, 7);
      }
      park.userData.roundabout = round;
      for (const [x, z, c] of [[-3.6, 6.8, 0xe8734a], [3.8, 6.6, 0x8a5aa8]]) {
        cyl(park, .07, .09, .5, dark, x, .25, z, 8);
        sph(park, .34, M(c, .7), x, .72, z, 1.25, .8, .8);
        sph(park, .2, M(c, .7), x + .38, .95, z);
      }
    }
    for (const [x, z] of [[-9, -2], [9, -2], [-9, 8], [9, 8], [-11, 3], [11, 3]]) {
      const tr = tree(4.2, 0x5da354); tr.position.set(x, 0, z); park.add(tr);
    }
    bench(-4.6, -3.4, 0); bench(4.6, -3.4, 0);
    bench(-8.6, 4.6, Math.PI / 2); bench(8.6, 4.6, -Math.PI / 2);
    window.__emaPark = park;

    /* varied house fronts: mailbox, delicate flowers, small tree, awning */
    const frontCols = [0xc22e35, 0x2e6da8, 0x2e9e5b, 0xf2b84b, 0x8a5aa8, 0xe8734a, 0x2e8a8a, 0xd65a8a];
    const fronts = [];
    for (let i = 0; i < 8; i++) fronts.push([-38 + i * 11, 29.5, Math.PI]);
    for (let i = 0; i < 8; i++) fronts.push([-38 + i * 11, -29.5, 0]);
    fronts.forEach(([x, z, ry], i) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
      const mb = mailbox(frontCols[i % 8]); mb.position.set(1.9, 0, .4); g.add(mb);
      const fl = flowers(1.9); fl.position.set(-1.4, 0, .5); g.add(fl);
      const tr = tree(3.1 + (i % 3) * .45, [0x4e8f4a, 0x5da354, 0x6a9e4a][i % 3]);
      tr.position.set(-3.1, 0, -.4); g.add(tr);
      // varied awning + porch light = houses don't all look the same
      const awn = box(g, 2.4, .07, 1.0, M(frontCols[(i + 3) % 8], .75), .3, 2.25, .55);
      awn.rotation.x = .32;
      for (const sx of [-1, 1]) cyl(g, .03, .03, 2.2, dark, .3 + sx * 1.1, 1.1, .95, 7);
      const lamp = sph(g, .09, M(0xffe2a8, .3, { emissive: 0xffc46b, emissiveIntensity: .9 }), 1.35, 2.0, .3);
      lamp.castShadow = false;
      // low picket fence with a gap for the path
      for (let k = 0; k < 9; k++) {
        if (k === 4) continue;
        box(g, .09, .62, .04, white, -2.6 + k * .65, .31, 1.15);
      }
      box(g, 5.4, .06, .03, white, 0, .5, 1.15);
      box(g, .9, .04, 1.6, M(0xd8cfc0, .9), .0, .02, .6);    // path stones
    });


    /* ----- citizens who talk to each other (local personalities) ----- */
    const chatPair = new T.Group(); chatPair.position.set(-4.5, 0, 13.5); root.add(chatPair);
    const citizens = [
      { name: "مریم", job: "گل‌فروش", mesh: person(0xe85d75, 0x5a4a7a, 0xe8b48c), x: -.85, ry: Math.PI / 2 },
      { name: "رضا", job: "نجار", mesh: person(0x2e6da8, 0x3c4652, 0xd99e6a, 0xf2b84b), x: .85, ry: -Math.PI / 2 },
    ];
    const bubbles = citizens.map((c) => {
      c.mesh.position.set(c.x, 0, 0); c.mesh.rotation.y = c.ry; chatPair.add(c.mesh);
      const b = document.createElement("div");
      b.className = "emaCitizenBubble"; b.hidden = true;
      b.style.cssText = "position:fixed;z-index:40;max-width:190px;background:rgba(255,255,255,.96);color:#263746;" +
        "border-radius:14px;padding:6px 10px;font:600 12px Vazirmatn,Tahoma,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.18);" +
        "transform:translate(-50%,-100%);pointer-events:none;text-align:center";
      document.body.append(b);
      return b;
    });
    const SCRIPT = [
      [0, "سلام رضا! امروز گل‌های تازه رسیدن 🌷"],
      [1, "سلام مریم! برای مغازه‌م چندتا می‌خوام."],
      [0, "حتماً، رزهای قرمز امروز خیلی قشنگن."],
      [1, "عالیه. راستی نیمکت پارک رو تعمیر کردم."],
      [0, "دستت درد نکنه! بچه‌ها خیلی خوشحال می‌شن 😊"],
      [1, "شهرمون با هم قشنگ‌تر می‌شه."],
      [0, "امروز هوا برای پیاده‌روی عالیه، نه؟"],
      [1, "آره! بعد کار می‌رم باشگاه، یکم ورزش کنم 💪"],
      [0, "آفرین! منم عصر می‌رم کتابخانه."],
      [1, "پس فردا می‌بینمت، مراقب خودت باش 👋"],
    ];
    let chatStep = 0, chatNext = performance.now() + 2500, greetedAt = 0;
    const memory = { metPlayer: false, topics: [] };
    function citizenTick(now) {
      const cam = window.__emaJuniorCity?.camera?.();
      citizens.forEach((c, i) => {
        const b = bubbles[i];
        if (b.hidden || !cam) return;
        const v = new T.Vector3();
        c.mesh.getWorldPosition(v); v.y += 2.15; v.project(cam);
        if (v.z > 1) { b.hidden = true; return; }
        b.style.left = Math.max(105, Math.min(innerWidth - 105, (v.x + 1) / 2 * innerWidth)) + "px";
        b.style.top = Math.max(76, Math.min(innerHeight - 158, (-v.y + 1) / 2 * innerHeight)) + "px";
      });
      // greet the player when close, remembering it
      const pos = window.__emaJuniorCity?.state?.()?.pos;
      if (pos && Math.hypot(pos.x + 4.5, pos.z - 13.5) < 4.5 && now - greetedAt > 45000) {
        greetedAt = now;
        bubbles.forEach((b) => { b.hidden = true; });
        bubbles[0].textContent = memory.metPlayer
          ? "مریم: باز هم دیدمت! روزت چطوره؟ 😊"
          : "مریم: سلام! من مریمم، گل‌فروش شهر 🌷";
        bubbles[0].hidden = false;
        memory.metPlayer = true;
        chatNext = now + 3400;
        return;
      }
      if (now < chatNext) return;
      const [who, line] = SCRIPT[chatStep % SCRIPT.length];
      bubbles.forEach((b) => { b.hidden = true; });
      bubbles[who].textContent = citizens[who].name + ": " + line;
      bubbles[who].hidden = false;
      memory.topics.push(line);
      chatStep++;
      chatNext = now + 3400;
    }
    window.__emaCitizens = { citizens: citizens.map((c) => c.name), memory, bubbles };


    /* living nature: birds over the park, butterflies, falling leaves */
    const birds = [], butterflies = [], leaves = [];
    {
      const birdMat = M(0x37424a, .8), bellyMat = M(0xf5f0e2, .85);
      for (let i = 0; i < 5; i++) {
        const b = new T.Group();
        sph(b, .22, birdMat, 0, 0, 0, .8, .75, 1.5);
        sph(b, .16, bellyMat, 0, -.08, .12, .7, .6, 1.1);
        sph(b, .14, birdMat, 0, .11, .33);
        const wings = [];
        for (const sd of [-1, 1]) {
          const pivot = new T.Group(); pivot.position.set(sd * .12, .1, 0); b.add(pivot);
          sph(pivot, .34, birdMat, sd * .42, 0, -.03, 1.5, .12, .62);
          wings.push({ pivot, s: sd });
        }
        root.add(b);
        birds.push({ g: b, wings, cx: -4 + i * 3, cz: 14 + (i % 3) * 4,
                     r: 9 + i * 2.2, h: 13 + (i % 3) * 2.4, sp: .16 + i * .02, ph: i * 1.9 });
      }
      const wingCols = [0xf28c28, 0xb45ce0, 0x3d9db8, 0xe85d75, 0xf2c94c];
      for (let i = 0; i < 5; i++) {
        const bf = new T.Group();
        sph(bf, .06, M(0x2b2f36, .8), 0, 0, 0, .7, .7, 1.7);
        const wings = [];
        for (const sd of [-1, 1]) {
          const pivot = new T.Group(); bf.add(pivot);
          const wing = new T.Mesh(new T.CircleGeometry(.2, 12),
            new T.MeshStandardMaterial({ color: wingCols[i], roughness: .7, side: T.DoubleSide }));
          wing.position.set(sd * .2, 0, 0); wing.rotation.x = -Math.PI / 2; wing.scale.set(1, .72, 1);
          pivot.add(wing);
          wings.push({ pivot, s: sd });
        }
        root.add(bf);
        butterflies.push({ g: bf, wings, x: -8 + i * 3.4, z: 12 + (i % 3) * 3.6, ph: i * 2.1 });
      }
      const leafCols = [0xe08a3c, 0x7ac74f, 0xf2c94c, 0xd96f2e];
      for (let i = 0; i < 26; i++) {
        const leaf = new T.Mesh(new T.CircleGeometry(.11, 6),
          new T.MeshStandardMaterial({ color: leafCols[i % 4], roughness: .9, side: T.DoubleSide }));
        leaf.position.set(-16 + Math.random() * 32, Math.random() * 7, 4 + Math.random() * 22);
        root.add(leaf);
        leaves.push({ m: leaf, ph: Math.random() * 9, fall: .35 + Math.random() * .4 });
      }
    }
    function natureTick(t, dt) {
      for (const b of birds) {
        const a = t * b.sp + b.ph;
        b.g.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * .9 + b.ph) * .8, b.cz + Math.sin(a) * b.r * .62);
        b.g.rotation.y = -a;
        const flap = Math.sin(t * 9 + b.ph * 3) * .75;
        for (const w of b.wings) w.pivot.rotation.z = w.s * flap;
      }
      for (const bf of butterflies) {
        bf.g.position.set(bf.x + Math.sin(t * .55 + bf.ph) * 2.4,
          1.5 + Math.sin(t * 2.1 + bf.ph) * .4,
          bf.z + Math.cos(t * .42 + bf.ph) * 2.0);
        bf.g.rotation.y = Math.cos(t * .55 + bf.ph) * 1.2;
        const flap = Math.sin(t * 16 + bf.ph) * .95;
        for (const w of bf.wings) w.pivot.rotation.z = w.s * flap;
      }
      for (const lf of leaves) {
        lf.m.position.y -= dt * lf.fall;
        lf.m.position.x += Math.sin(t * 1.7 + lf.ph) * dt * .8;
        lf.m.rotation.set(t * 1.3 + lf.ph, t * 1.7 + lf.ph, lf.ph);
        if (lf.m.position.y < .1) lf.m.position.y = 6.5 + Math.random() * 2;
      }
    }

    /* animation: light, pauses when hidden / popup open */
    let last = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      const t = now / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      if (document.hidden || document.getElementById("popup")?.open) return;
      citizenTick(now);
      natureTick(t, dt);
      for (const m of movers) {
        const [x, y, z] = m.path(t);
        const px = m.obj.position.x, pz = m.obj.position.z;
        const dx = x - px, dz = z - pz, dist = Math.hypot(dx, dz);
        m.obj.position.set(x, y, z);
        if (dist > 1e-5) {
          // sine paths already ease in/out at the ends; damp the heading so
          // turnarounds swing round gently instead of snapping 180 degrees
          let diff = Math.atan2(dx, dz) - m.obj.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          const turn = diff * Math.min(1, dt * 2.4);
          m.obj.rotation.y += turn;
          const lean = Math.max(-.05, Math.min(.05, -turn * 1.4));
          m.obj.rotation.z += (lean - m.obj.rotation.z) * Math.min(1, dt * 5);
          if (m.obj.userData.steer)
            for (const st of m.obj.userData.steer)
              st.rotation.y = Math.max(-.42, Math.min(.42, diff * 1.2));
          const fwd = Math.sin(m.obj.rotation.y) * dx + Math.cos(m.obj.rotation.y) * dz;
          if (m.obj.userData.wheels)
            for (const w of m.obj.userData.wheels) w.rotation.x += fwd / .38;
        }
        if (m.obj.userData.flash) {
          const on = Math.floor(t * 3) % 2 === 0;
          m.obj.userData.flash[0].emissiveIntensity = on ? 2.4 : .15;
          m.obj.userData.flash[1].emissiveIntensity = on ? .15 : 2.4;
        }
      }
      const sw = Math.sin(t * 7.5);
      for (const { arm, leg, s } of wp.userData.limbs) {
        arm.rotation.x = sw * .55 * s; leg.rotation.x = -sw * .55 * s;
      }
      wp.position.y = Math.abs(Math.sin(t * 7.5)) * .05;
      dg.position.y = Math.abs(Math.sin(t * 11)) * .04;
      if (dg.userData.tail) dg.userData.tail.rotation.z = Math.sin(t * 9) * .5;
      const rb = window.__emaPark?.userData?.roundabout;
      if (rb) rb.rotation.y = t * .35;
    }
    requestAnimationFrame(tick);
    window.__emaCityDetails = { root, movers: movers.length, birds: birds.length, butterflies: butterflies.length };
    /* city HUD, same layout as home: ring joystick bottom-left, blue
       friends circle + six small green need squares beside it, home
       button clear of the joystick. The square arrow pad is gone:
       the analog ring stick is forced for every saved preference. */
    try {
      const prefs = window.__emaJuniorCity?.prefs?.();
      if (prefs) prefs.pad = "analog";
      document.body.dataset.pad = "analog";
      const saved = JSON.parse(localStorage.getItem("ima.controls.4") || "null");
      if (saved) { saved.pad = "analog"; localStorage.setItem("ima.controls.4", JSON.stringify(saved)); }
    } catch { /* private mode */ }
    document.querySelectorAll(".dpad").forEach((d) => { d.hidden = true; d.setAttribute("aria-hidden", "true"); });
    const NEED_SVG = {
      hunger: '<path d="M7 2v8M4 2v4a3 3 0 0 0 6 0V2M7 10v12"/><path d="M17 2c-2 2-2.5 6 0 8v12M17 2v20"/>',
      energy: '<path d="M4 6h9l-9 8h9M14 14h6l-6 6h6"/>',
      bladder: '<path d="M6 3h5v7H6zM6 10h13v3a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5v-3Z"/><path d="M8 21h8"/>',
      hygiene: '<path d="M5 12h14l-1.5 5h-11L5 12Z"/><path d="M6 12V6a3 3 0 0 1 6 0"/>',
      social: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
      fun: '<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/>',
    };
    const cityNeeds = document.createElement("nav");
    cityNeeds.id = "emaCityNeeds"; cityNeeds.setAttribute("aria-label", "نیازها و دوستان");
    const friendsBtn = document.createElement("button");
    friendsBtn.type = "button"; friendsBtn.className = "emaCityFriends";
    friendsBtn.title = "دوستان"; friendsBtn.setAttribute("aria-label", "دوستان");
    friendsBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 15.2c2.3.3 3.7 1.9 4.1 4.3"/></svg><small>دوستان</small>';
    friendsBtn.onclick = () => window.__emaJuniorCity?.open?.("friends");
    cityNeeds.append(friendsBtn);
    const needFills = {};
    for (const [key, label] of [["hunger","گرسنگی"],["energy","انرژی"],["bladder","دستشویی"],
                                ["hygiene","بهداشت"],["social","اجتماعی"],["fun","سرگرمی"]]) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "emaCityNeed"; b.dataset.need = key;
      b.title = label; b.setAttribute("aria-label", label);
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
        NEED_SVG[key] + '</svg><i><b></b></i>';
      b.onclick = () => window.__emaJuniorCity?.open?.("homeInterior");
      cityNeeds.append(b);
      needFills[key] = b.querySelector("b");
    }
    document.body.append(cityNeeds);
    const refreshCityHud = () => {
      let needs = {};
      try { needs = JSON.parse(localStorage.getItem("ema.sims.home.v2") || "{}")?.needs || {}; } catch { /* fresh */ }
      for (const [key, fill] of Object.entries(needFills)) {
        const v = Math.max(0, Math.min(100, Number(needs[key] ?? 80)));
        fill.style.width = v + "%";
        fill.dataset.level = v < 25 ? "low" : v < 50 ? "mid" : "high";
      }
      const hidden = document.body.classList.contains("simsOpen") ||
        document.getElementById("popup")?.open ||
        document.getElementById("emaTownMap")?.dataset.open === "1" ||
        document.body.dataset.view === "build";
      cityNeeds.hidden = !!hidden;
      homeBtn.hidden = !!hidden;
    };
    /* start the game at home, like Sims; city is one tap away */
    const homeBtn = document.createElement("button");
    homeBtn.id = "emaHomeBtn"; homeBtn.type = "button";
    homeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg><span>خانهٔ من</span>';
    homeBtn.title = "خانهٔ من"; homeBtn.setAttribute("aria-label", "خانهٔ من");
    homeBtn.onclick = () => window.__emaJuniorCity?.open?.("homeInterior");
    document.body.append(homeBtn);
    refreshCityHud();
    setInterval(refreshCityHud, 900);
    if (!window.__emaStartedAtHome) {
      window.__emaStartedAtHome = true;
      setTimeout(() => {
        if (!document.getElementById("popup")?.open)
          window.__emaJuniorCity?.open?.("homeInterior");
      }, 1400);
    }
    return true;
  }

  function tryStart() {
    if (started) return;
    if (build()) { started = true; return; }
    setTimeout(tryStart, 600);
  }
  tryStart();
})();

/* EMA Junior — fine Sims-3-style city life details.
   Detailed cars (police / ambulance), motorcycle rider, citizen with dog,
   ice-cream cart, mechanic with broken cars, mailboxes + delicate flowers
   and trees in front of varied houses, cafe/library/school/market signs.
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
      color: c, roughness: .22, metalness: .05, clearcoat: .85, clearcoatRoughness: .18, envMapIntensity: 1.1 });
    const glass = new T.MeshPhysicalMaterial({
      color: 0x9fd2e8, roughness: .06, metalness: 0, transparent: true, opacity: .72, envMapIntensity: 1.4 });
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

    /* ---------- detailed car ---------- */
    function car(color, opts = {}) {
      const g = new T.Group(), body = paint(color);
      // soft rounded body: lower shell + tapered nose/tail + cabin
      sph(g, 1, body, 0, .52, 0, .92, .42, 2.25);
      box(g, 1.72, .5, 4.1, body, 0, .55, 0);
      sph(g, 1, body, 0, .62, 1.95, .86, .34, .55);          // nose
      sph(g, 1, body, 0, .66, -1.95, .88, .38, .5);          // tail
      const cabin = sph(g, 1, glass, 0, 1.02, -.18, .8, .5, 1.28);
      cabin.castShadow = false;
      sph(g, 1, body, 0, 1.32, -.22, .78, .16, 1.05);        // roof
      for (const s of [-1, 1]) {
        box(g, .06, .5, .09, body, s * .8, 1.02, .78);       // A pillars
        box(g, .06, .5, .09, body, s * .8, 1.02, -1.12);     // C pillars
        box(g, .05, .07, .34, chrome, s * .9, .82, .28);     // door handles
        box(g, .05, .07, .34, chrome, s * .9, .82, -.62);
        const mir = box(g, .2, .13, .06, body, s * 1.0, 1.06, .86); // mirrors
        box(g, .03, .1, .16, chrome, s * 1.1, 1.06, .86);
        // headlights / taillights
        const hl = sph(g, .13, M(0xfff3c4, .15, { emissive: 0xffdf8a, emissiveIntensity: .9 }),
          s * .58, .68, 2.28, 1.25, .75, .5); hl.castShadow = false;
        const tl = box(g, .42, .11, .05, M(0xc22e35, .25, { emissive: 0x8f1016, emissiveIntensity: .7 }),
          s * .55, .74, -2.32); tl.castShadow = false;
        box(g, .04, .1, 3.4, chrome, s * .9, .34, 0);        // side skirt chrome
      }
      box(g, 1.5, .16, .08, dark, 0, .42, 2.34);             // grille
      box(g, .62, .17, .03, white, 0, .42, 2.4);             // front plate
      box(g, .62, .17, .03, white, 0, .5, -2.38);            // rear plate
      const wheels = [];
      for (const sx of [-1, 1]) for (const zz of [1.42, -1.42]) {
        const w = new T.Group(); w.position.set(sx * .86, .36, zz); g.add(w);
        const t = new T.Mesh(new T.TorusGeometry(.27, .11, 12, 24), tyre);
        t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t);
        const hub = cyl(w, .2, .2, .1, chrome, 0, 0, 0, 18); hub.rotation.z = Math.PI / 2;
        for (let i = 0; i < 5; i++) {
          const sp = box(w, .05, .34, .05, chrome, sx * .05, 0, 0);
          sp.rotation.x = i * Math.PI * 2 / 5;
        }
        wheels.push(w);
      }
      g.userData.wheels = wheels;
      if (opts.police) {
        box(g, 1.78, .34, 4.16, white, 0, .78, 0);
        box(g, 1.8, .12, 4.18, M(0x1d4e89, .35), 0, .58, 0);
        sign(g, "پلیس", "#ffffff", "#1d4e89", 1.5, 0, .82, 2.42);
        const bar = box(g, 1.1, .13, .34, dark, 0, 1.56, -.2);
        const red = box(g, .48, .15, .3, M(0xff2a2a, .2, { emissive: 0xff0000, emissiveIntensity: 2 }), -.28, 1.58, -.2);
        const blue = box(g, .48, .15, .3, M(0x2266ff, .2, { emissive: 0x0044ff, emissiveIntensity: 2 }), .28, 1.58, -.2);
        red.castShadow = blue.castShadow = false;
        g.userData.flash = [red.material, blue.material];
      }
      if (opts.ambulance) {
        box(g, 1.84, .95, 2.5, white, 0, 1.0, -1.0);         // box body
        box(g, 1.86, .2, 4.2, M(0xd63a3a, .35), 0, .62, 0);  // red stripe
        for (const s of [-1, 1]) {
          box(g, .04, .62, .2, M(0xd63a3a, .4), s * .94, 1.12, -1.0);
          box(g, .04, .2, .62, M(0xd63a3a, .4), s * .94, 1.12, -1.0);
        }
        sign(g, "آمبولانس", "#ffffff", "#c22e35", 1.6, 0, 1.18, -2.28, Math.PI);
        const red = box(g, .4, .13, .28, M(0xff2a2a, .2, { emissive: 0xff0000, emissiveIntensity: 1.6 }), -.3, 1.56, .55);
        const blue = box(g, .4, .13, .28, M(0x2266ff, .2, { emissive: 0x0044ff, emissiveIntensity: 1.6 }), .3, 1.56, .55);
        red.castShadow = blue.castShadow = false;
        g.userData.flash = [red.material, blue.material];
      }
      if (opts.broken) { // open hood, missing wheel, jack
        const hood = box(g, 1.5, .06, 1.1, body, 0, 1.12, 1.72); hood.rotation.x = -.72;
        box(g, 1.3, .3, .9, dark, 0, .72, 1.8);
        wheels[0].visible = false;
        const jack = cyl(g, .05, .09, .5, M(0xd63a3a, .5), .95, .25, 1.42, 8);
        const spare = new T.Mesh(new T.TorusGeometry(.27, .11, 12, 24), tyre);
        spare.position.set(1.35, .3, 1.9); spare.rotation.set(.4, .3, 0);
        spare.castShadow = true; g.add(spare);
        g.rotation.z = .035;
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

    /* ---------- parked / standing scenes ---------- */
    // ambulance parked by the hospital corner + sign
    const amb = car(0xffffff, { ambulance: true });
    amb.position.set(27.5, 0, 14); amb.rotation.y = .12; root.add(amb);
    const hosp = new T.Group(); hosp.position.set(29.5, 0, 8); root.add(hosp);
    cyl(hosp, .05, .06, 2.6, dark, 0, 1.3, 0, 8);
    sign(hosp, "بیمارستان +", "#ffffff", "#c22e35", 2.6, 0, 2.7, 0, -Math.PI / 2);

    // mechanic in overalls + two broken cars + sign
    const garage = new T.Group(); garage.position.set(-28, 0, 10); garage.rotation.y = Math.PI / 2; root.add(garage);
    sign(garage, "تعمیرگاه", "#263746", "#ffd97a", 3.2, 0, 3.1, -1.5);
    for (const sx of [-1, 1]) cyl(garage, .06, .07, 3.1, dark, sx * 1.7, 1.55, -1.5, 8);
    const bc1 = car(0x7a8894, { broken: true }); bc1.position.set(-2.6, 0, 1.2); bc1.rotation.y = .3; garage.add(bc1);
    const bc2 = car(0x4a7a5e, { broken: true }); bc2.position.set(2.7, 0, 1.6); bc2.rotation.y = -.22; garage.add(bc2);
    const mech = person(0x2e5a8a, 0x2e5a8a, 0xd99e6a, 0xd63a3a);
    mech.position.set(-.9, 0, 2.6); mech.rotation.y = -.6; garage.add(mech);
    box(garage, .7, .45, .45, M(0xc22e35, .5), .4, .23, 2.7);   // toolbox
    for (let i = 0; i < 3; i++) {
      const t = new T.Mesh(new T.TorusGeometry(.3, .11, 10, 22), tyre);
      t.position.set(4.6, .32 + i * .24, -.6); t.rotation.x = Math.PI / 2;
      t.castShadow = true; garage.add(t);
    }

    // ice-cream cart + vendor at the park edge
    const ice = new T.Group(); ice.position.set(9.5, 0, 18.2); ice.rotation.y = -.25; root.add(ice);
    box(ice, 1.7, .95, .95, white, 0, .72, 0);
    box(ice, 1.74, .16, .99, M(0xe85d75, .45), 0, 1.26, 0);
    for (const sx of [-1, 1]) {
      const w = new T.Mesh(new T.TorusGeometry(.3, .07, 10, 22), dark);
      w.position.set(sx * .72, .32, .52); w.castShadow = true; ice.add(w);
      cyl(ice, .03, .03, 1.5, chrome, sx * .8, 1.9, -.4, 8);
    }
    const canopy = cyl(ice, .12, 1.55, .55, M(0xe85d75, .7), 0, 2.75, 0, 18);
    sign(ice, "بستنی", "#fff5f7", "#c22e5e", 1.5, 0, .78, .5);
    const scoops = [0xf7c8d8, 0xfff3c4, 0xbfe3c8, 0xc8a87e];
    scoops.forEach((c, i) => {
      cyl(ice, .02, .07, .3, M(0xd9a86a, .8), -.55 + i * .37, 1.5, .28, 8);
      sph(ice, .11, M(c, .55), -.55 + i * .37, 1.72, .28);
    });
    const vendor = person(0xffffff, 0x3c5a78, 0xe8b48c, 0xe85d75);
    vendor.position.set(0, 0, -1.05); vendor.rotation.y = 0; ice.add(vendor);

    // cafe tables + umbrella, library bench + bicycle, school flag + sign, market crates
    const cafe = new T.Group(); cafe.position.set(-12, 0, 18.4); root.add(cafe);
    /* sign removed: building signs live on the real buildings, not street props */
    for (const dx of [-1.3, .2, 1.6]) {
      cyl(cafe, .42, .42, .05, white, dx, .72, .4, 18);
      cyl(cafe, .035, .035, .7, chrome, dx, .36, .4, 8);
      cyl(cafe, .05, .05, .12, M(0xffffff, .4), dx + .15, .8, .35, 10);
      box(cafe, .42, .5, .42, M(0x8a6a4a, .8), dx - .62, .25, .4);
    }
    cyl(cafe, .035, .045, 2.3, dark, .2, 1.15, .4, 8);
    cyl(cafe, .1, 1.35, .42, M(0x3f7d6b, .75), .2, 2.42, .4, 16);

    const lib = new T.Group(); lib.position.set(15.5, 0, -18.6); lib.rotation.y = Math.PI; root.add(lib);
    /* sign removed: building signs live on the real buildings, not street props */
    box(lib, 1.9, .09, .5, M(0x8a6a4a, .85), -1.4, .48, .5);
    box(lib, 1.9, .45, .08, M(0x8a6a4a, .85), -1.4, .82, .28);
    for (const sx of [-1, 1]) box(lib, .08, .48, .45, dark, -1.4 + sx * .8, .24, .5);
    { // bicycle
      const bike = new T.Group(); bike.position.set(1.6, 0, .6); bike.rotation.y = .5; lib.add(bike);
      for (const zz of [.55, -.55]) {
        const w = new T.Mesh(new T.TorusGeometry(.34, .035, 8, 26), dark);
        w.position.set(0, .36, zz); w.castShadow = true; bike.add(w);
      }
      const frame = M(0xc22e35, .35);
      const bar1 = cyl(bike, .028, .028, 1.05, frame, 0, .62, .05, 7); bar1.rotation.x = 1.15;
      const bar2 = cyl(bike, .028, .028, .8, frame, 0, .55, -.28, 7); bar2.rotation.x = -.7;
      box(bike, .34, .05, .05, chrome, 0, .98, .48);
      box(bike, .3, .07, .24, dark, 0, .92, -.42);
      box(bike, .42, .3, .34, M(0xc8a87e, .85), 0, .78, .68); // basket
    }

    const school = new T.Group(); school.position.set(-15.5, 0, -18.6); school.rotation.y = Math.PI; root.add(school);
    /* sign removed: building signs live on the real buildings, not street props */
    /* no flag */
    const kid1 = person(0xf2b84b, 0x3c5a78); kid1.scale.setScalar(.72);
    kid1.position.set(-.8, 0, .9); school.add(kid1);
    const kid2 = person(0xe85d75, 0x5a4a7a); kid2.scale.setScalar(.68);
    kid2.position.set(.1, 0, 1.15); kid2.rotation.y = .7; school.add(kid2);
    box(school, .34, .44, .16, M(0x2e6da8, .8), -.8, .78, .72); // backpack

    const market = new T.Group(); market.position.set(-19, 0, -12); market.rotation.y = Math.PI / 2; root.add(market);
    sign(market, "بازار", "#5a3a1e", "#ffd97a", 2.0, 0, 2.6, -.7);
    const fruit = [0xe8734a, 0xf2b84b, 0xc22e35, 0x7ab648];
    fruit.forEach((c, i) => {
      box(market, .85, .34, .6, M(0xa87c50, .9), -1.5 + i * 1.0, .35, .4);
      for (let j = 0; j < 6; j++)
        sph(market, .11, M(c, .55), -1.72 + i * 1.0 + (j % 3) * .24, .6, .28 + Math.floor(j / 3) * .24);
    });
    cyl(market, .1, 1.9, .45, M(0xe8734a, .75), 0, 2.35, .35, 4);

    /* simple park: only children's play equipment, grass, trees, benches */
    const park = new T.Group(); park.position.set(0, 0, 2); root.add(park);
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
    for (const [x, z] of [[-9, -2], [9, -2], [-9, 8], [9, 8]]) {
      const tr = tree(4.2, 0x5da354); tr.position.set(x, 0, z); park.add(tr);
      const fl = flowers(2.2); fl.position.set(x * .82, 0, z + 1.6); park.add(fl);
    }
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
        b.style.left = ((v.x + 1) / 2 * innerWidth) + "px";
        b.style.top = ((-v.y + 1) / 2 * innerHeight) + "px";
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
        const [x, y, z, ry] = m.path(t);
        const px = m.obj.position.x, pz = m.obj.position.z;
        m.obj.position.set(x, y, z); m.obj.rotation.y = ry;
        const dist = Math.hypot(x - px, z - pz);
        if (m.obj.userData.wheels)
          for (const w of m.obj.userData.wheels) w.rotation.x += dist / .36;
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
      if (amb.userData.flash) {
        const on = Math.floor(t * 2) % 2 === 0;
        amb.userData.flash[0].emissiveIntensity = on ? 1.8 : .2;
        amb.userData.flash[1].emissiveIntensity = on ? .2 : 1.8;
      }
    }
    requestAnimationFrame(tick);
    window.__emaCityDetails = { root, movers: movers.length, birds: birds.length, butterflies: butterflies.length };
    /* start the game at home, like Sims; city is one tap away */
    const homeBtn = document.createElement("button");
    homeBtn.id = "emaHomeBtn"; homeBtn.type = "button";
    homeBtn.textContent = "🏠 خانهٔ من";
    homeBtn.style.cssText = "position:fixed;z-index:45;bottom:76px;inset-inline-end:14px;" +
      "background:rgba(255,255,255,.96);color:#263746;border:0;border-radius:999px;" +
      "padding:10px 16px;font:700 14px Vazirmatn,Tahoma,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.2);cursor:pointer";
    homeBtn.onclick = () => window.__emaJuniorCity?.open?.("homeInterior");
    document.body.append(homeBtn);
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

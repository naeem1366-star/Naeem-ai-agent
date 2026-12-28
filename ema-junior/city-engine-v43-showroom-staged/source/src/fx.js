import { T, Form, group, bright, random, TAU, PI, clamp } from './core.js';
import { center } from '../shared/city.js';
// Local transient effects. No objects are inserted into resident designs.
export function effects(S) {
  const rnd = random(3434),
    flight = group(S.world),
    drops = group(S.world),
    fire = group(S.world);
  const birds = [];
  for (let i = 0; i < 9; i++) {
    const bird = group(flight, Math.sin(i * 9.1) * 6, Math.sin(i) * 1.5, i * 1.48);
    const wings = [-1, 1].map((sign) =>
      new Form()
        .poly(0x415b91, [0, 0, 0], [-0.26, 0, -0.23], [-0.41, 0.04, sign * 0.63])
        .poly(0xfffdf6, [-0.41, 0.04, sign * 0.63], [0, 0, 0], [0.21, 0.03, sign * 0.23])
        .make(bird),
    );
    birds.push(wings);
  }
  const puffs = [];
  for (let i = 0; i < 23; i++) {
    const a = (i * TAU) / 23;
    const part = new Form()
      .stone(0, 0, 0, 0.087, 0.116, 0.08, i % 2 ? 0x7ffff7 : 0xffffff)
      .make(drops, 0, 0, 0, bright);
    puffs.push([a, part, 1 + rnd() * 2]);
  }
  for (let i = 0; i < 9; i++)
    new Form()
      .tube(0, -0.4, 0, 0.14, 0, 1.4, 6, i % 2 ? 0xff6725 : 0xffde6e)
      .make(fire, Math.sin(i * 7) * 0.37, 0, Math.cos(i * 7) * 0.37, bright);
  const water = new T.Mesh(
    new T.RingGeometry(0.74, 0.82, 28).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xe1ffff, transparent: true, opacity: 0.76, side: T.DoubleSide }),
  );
  S.world.add(water);
  const points = new T.BufferGeometry(),
    flit = new Float32Array(168 * 3);
  const attr = new T.BufferAttribute(flit, 3);
  points.setAttribute('position', attr);
  const insects = new T.Points(
    points,
    new T.PointsMaterial({
      size: 0.075,
      transparent: true,
      color: 0xfff572,
      opacity: 0.86,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  S.world.add(insects);
  insects.frustumCulled = false;
  const trail = (count, color, size, opacity, additive = false) => {
    const geometry = new T.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const attribute = new T.BufferAttribute(positions, 3);
    geometry.setAttribute('position', attribute);
    const points = new T.Points(
      geometry,
      new T.PointsMaterial({
        color, size, transparent: true, opacity, depthWrite: false,
        blending: additive ? T.AdditiveBlending : T.NormalBlending,
      }),
    );
    points.frustumCulled = false;
    S.world.add(points);
    return { points, attribute, count };
  };
  const tireSpray = trail(64, 0xcdeeff, 0.13, 0.58);
  const roadDust = trail(48, 0xb9a18a, 0.16, 0.31);
  const brakeSparks = trail(24, 0xffc36a, 0.085, 0.82, true);
  const exhaust = trail(30, 0x87909b, 0.105, 0.22);
  function updateTrail(field, t, pos, spread, height, speed, baseY = 0.18) {
    const { points, attribute, count } = field;
    const dx = Math.sin(pos.a), dz = Math.cos(pos.a);
    const lx = Math.cos(pos.a), lz = -Math.sin(pos.a);
    for (let i = 0; i < count; i++) {
      const phase = (t * speed + i * 0.173) % 1;
      const side = i % 2 ? 1 : -1;
      const lateral = side * (spread * (0.32 + phase * 0.92));
      const behind = 1.18 + phase * 2.45;
      const drift = Math.sin(t * 3.2 + i * 2.4) * 0.09 * phase;
      attribute.setXYZ(
        i,
        pos.x - dx * behind + lx * lateral + drift,
        baseY + Math.sin(phase * Math.PI) * height,
        pos.z - dz * behind + lz * lateral + Math.cos(t * 2.8 + i) * 0.07 * phase,
      );
    }
    attribute.needsUpdate = true;
    points.visible = true;
  }
  let prev = '',
    rocket = null;
  return function (t) {
    const { pos } = S;
    flight.visible = S.weather !== 'storm';
    flight.position.set(
      pos.x + Math.sin(t * 0.18) * 40,
      12 + 2 * Math.sin(t * 0.7),
      pos.z - 33 + Math.cos(t * 0.18) * 17,
    );
    flight.rotation.y = t * 0.18;
    for (let i = 0; i < birds.length; i++)
      birds[i].forEach((wing, j) => (wing.rotation.x = (j === 0 ? 1 : -1) * Math.sin(t * 6 + i) * 0.74));
    insects.visible = S.sunlight > 0.35 && !S.build && S.weather !== 'storm';
    if (insects.visible)
      for (let i = 0; i < 168; i++)
        attr.setXYZ(
          i,
          Math.floor(pos.x / 25) * 25 + 23 * Math.sin(i * 7.5) + Math.cos(t + i * 1.4),
          1.3 + 1.23 * Math.sin(t * 0.58 + i * 13.73),
          Math.floor(pos.z / 25) * 25 + 23 * Math.cos(i * 9.4) + Math.sin(t * 0.6 + i),
        );
    attr.needsUpdate = insects.visible;
    const movingCar = !S.build && pos.car && Math.abs(pos.speed) > 0.55;
    const wetRoad = S.weather === 'rain' || S.weather === 'storm';
    tireSpray.points.visible = movingCar && wetRoad;
    roadDust.points.visible = movingCar && !wetRoad && Math.abs(pos.speed) > 2.1;
    brakeSparks.points.visible = movingCar && !!S.braking && Math.abs(pos.speed) > 1.2;
    exhaust.points.visible = movingCar && Math.abs(pos.speed) > 1.1;
    if (tireSpray.points.visible) updateTrail(tireSpray, t, pos, 1.1, 0.58, 2.4);
    if (roadDust.points.visible) updateTrail(roadDust, t, pos, 0.82, 0.38, 1.7, 0.12);
    if (brakeSparks.points.visible) updateTrail(brakeSparks, t, pos, 0.94, 0.22, 3.5, 0.13);
    if (exhaust.points.visible) updateTrail(exhaust, t, pos, 0.24, 0.29, 1.1, 0.34);
    const loc = S.land.get(S.place);
    const contact =
      loc?.items.some(
        (q) =>
          ['pool', 'pond'].includes(q.kind) &&
          Math.hypot(loc.root.position.x + q.x - pos.x, loc.root.position.z + q.z - pos.z) < 2.3 * q.scale,
      ) ||
      (S.place === -10 && Math.abs(pos.x - center(-10).x) < 13.9 && Math.abs(pos.z + 464) < 9.45);
    if (!S.build && contact && Math.abs(pos.speed) > 1 && (!S.splash || performance.now() - S.splash > 720))
      S.splash = performance.now();
    const progress = (performance.now() - S.splash) / 940;
    water.visible = drops.visible = !!S.splash && progress < 1 && !S.build;
    if (drops.visible) {
      if (prev !== S.splash) {
        prev = S.splash;
        drops.position.set(pos.x, 0.54, pos.z);
        water.position.copy(drops.position);
      }
      for (let [a, particle, r] of puffs) {
        particle.position.set(
          Math.sin(a) * progress * r,
          Math.sin(progress * PI) * r * 0.42,
          Math.cos(a) * progress * r,
        );
        particle.scale.setScalar(1 - progress);
      }
      water.scale.setScalar(0.1 + progress * 2.44);
      water.material.opacity = 0.84 * (1 - progress);
    }
    fire.visible = false;
    if (S.launch && !S.build) {
      const time = (performance.now() - S.launch) * 0.001,
        cell = S.land.get(S.launchPlace);
      if (!cell || time >= 5.6) {
        S.launch = 0;
      } else {
        const mesh = cell.builds.children.find((g) => g.userData.key === S.launchId);
        if (mesh) {
          rocket = mesh;
          const progress = Math.sin((time / 5.6) * PI);
          mesh.position.y = Math.pow(progress, 2) * 25;
          fire.visible = true;
          fire.position.copy(mesh.position).add(cell.root.position);
          fire.scale.y = 1.1 + Math.sin(t * 22) * 0.31;
        }
      }
    }
    if (!S.launch && rocket) {
      rocket.position.y = 0;
      rocket = null;
    }
  };
}
// Festival promenade at the original square.
export function bunting(b) {
  for (const s of [-1, 1]) {
    const anchors = [
      [-1, 16],
      [1, 16],
    ].map(([z]) => [s * 10.6, 6.8, 7 + z * 8]);
    for (const [x, y, z] of anchors) {
      b.tube(x, y / 2, z, 0.074, 0.121, y, 8, 0x365777).ball(x, y, z, 0.2, 0.2, 0.2, 0xffbe38);
    }
    const at = (j) => [s * 10.6, 5.7 + (j - 8) * (j - 8) * 0.017, j - 1];
    for (let j = 0; j < 16; j++) {
      const a = at(j),
        d = at(j + 1);
      b.bar(a, d, 0.027, 0x384470);
      b.poly([0xffce39, 0xfd5c6b, 0x2ddad1, 0x9268ff][j % 4], a, [s * 10.6, a[1] - 0.84, j - 0.5], d);
    }
  }
  // Alternating warm paving stones and a radial inlay around the fountain.
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    b.box(
      -0.58 + Math.sin(a) * 3.56,
      0.036,
      8.226 + Math.cos(a) * 3.56,
      0.88,
      0.053,
      1.56,
      i % 2 ? 0xffdeb0 : 0xffefd6,
      0,
      a,
    );
  }
  for (let i = 0; i < 44; i++) {
    const a = i * 2.399,
      d = 4.68 + (i % 8) * 0.58;
    const x = Math.sin(a) * d,
      z = 8 + Math.cos(a) * d;
    if (Math.abs(x) > 5) {
      b.stone(x, 0.088, z, 0.15, 0.26, 0.185, 0x47aa61).ball(
        x,
        0.34,
        z,
        0.12,
        0.122,
        0.12,
        [0xff7baa, 0xffea79, 0xffffff][i % 3],
      );
    }
  }
}

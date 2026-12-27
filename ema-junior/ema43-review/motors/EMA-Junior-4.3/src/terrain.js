import { civic, upgradeTrim } from './avenue.js';
import { site } from '../shared/district.js';
import { coast } from './coast.js';
import { water } from './climate.js';
import { bunting } from './fx.js';
import { destination, streets } from './districts.js';
import { T, Form, put, PI, TAU, group, random, clear, tint, bright } from './core.js';
import { broad, bench, fountain, object, fence, flowers, lamp, col } from './props.js';
import { building, enamel, ink } from './homes.js';
import { palm, pine } from './trees.js';
import { STEP, landmarks, center, catalog, grid, make, challenges, size } from '../shared/city.js';
export function applyShadow(parent, cast = true) {
  parent.traverse((o) => {
    if (o.isMesh && o.material && !o.material.transparent && !o.userData.water) {
      o.castShadow = cast;
      o.receiveShadow = true;
    }
  });
}
function ground(x, z, land, rich) {
  const b = new Form(),
    Y = -0.042,
    r = random(((x + 990) * 4703) ^ ((z + 44) * 986));
  b.box(0, -0.458, 0, 46, 0.477, 46, 0x697288)
    .box(0, -0.247, 0, 36.98, 0.331, 36.98, 0xb4bbbf)
    .box(0, -0.12, 0, 36.51, 0.186, 36.51, 0xfce2c6);
  b.box(0, -0.094, 0, 31.27, 0.184, 31.27, land ? 0x94d36a : 0x80c864);
  for (let i of [-1, 1]) {
    b.box(20.074 * i, -0.208, 0, 0.117, 0.036, 37.023, 0xfff9ed).box(
      0,
      -0.208,
      20.074 * i,
      37.023,
      0.036,
      0.116,
      0xfff9ed,
    );
    b.box(18.53 * i, -0.11, 0, 0.293, 0.197, 36.823, 0xffffff).box(
      0,
      -0.111,
      18.53 * i,
      36.823,
      0.198,
      0.293,
      0xffffff,
    );
    for (let j = -3; j <= 3; j++)
      b.box(i * 22.94, -0.218, 5 * j, 0.119, 0.022, 2.477, 0xffebbf).box(
        5 * j,
        -0.218,
        i * 22.94,
        2.471,
        0.016,
        0.116,
        0xffebbf,
      );
    for (let j of [-1, 1])
      for (let n = 0; n < 4; n++)
        b.box(i * (19.42 + n), -0.215, j * 17.21, 0.545, 0.018, 1.87, 0xf8f2dd).box(
          i * 17.21,
          -0.213,
          j * (19.44 + n),
          1.896,
          0.024,
          0.571,
          0xf8f2dd,
        );
    for (let n = -4; n <= 4; n++)
      b.box(16.985 * i, Y, n * 3.613, 2.46, 0.047, 0.035, 0xbaa2a2).box(
        n * 3.615,
        Y,
        16.985 * i,
        0.039,
        0.047,
        2.461,
        0xbca5ab,
      );
    if (rich)
      for (let n = 0; n < 4; n++) {
        const a = n * 8.51 - 12.585;
        if (n !== 2 || i === -1)
          b.box(i * 16.33, 0.104, a, 1.282, 0.326, 2.821, 0xffefe5)
            .box(i * 16.33, 0.564, a, 1.096, 0.789, 2.593, 0x60b847)
            .box(i * 16.33, 0.887, a, 1.107, 0.242, 2.591, 0x79c939);
      }
  }
  if (land || rich)
    for (let i = 0; i < (rich ? 233 : 43); i++) {
      const a = r() * 30 - 15,
        d = r() * 30 - 15;
      let n = 0.133 + r() * 0.37;
      b.box(a, 0.006, d, n, 0.008, n * 0.568, i % 2 ? 0xb2e764 : 0x91d050);
    }
  if (rich && (land || Math.abs(x) + Math.abs(z) < 2)) {
    b.surface = 4;
    for (let k = 0; k < 53; k++) {
      const sx = r() * 29 - 14.5,
        sz = r() * 29 - 14.5;
      if (Math.abs(sx) < 9 && Math.abs(sz) < 13) continue;
      for (let m = -1; m <= 1; m++)
        b.poly(
          [0x409347, 0x85bf2e, 0x90d146][m + 1],
          [sx - 0.06, 0.015, sz],
          [sx + 0.08, 0.015, sz + 0.06],
          [sx + 0.113 * m, 0.13 + r() * 0.24, sz + 0.085],
        );
    }
    b.surface = 0;
  }
  if (land) {
    for (let i of [-1, 1]) {
      fence(b, i * 15.445, 0, true, 30.826);
      if (i === 1) fence(b, 0, -15.421, false, 30.81);
      fence(b, 10.04 * i, 15.409, false, 10.802);
    }
    for (let j of [-1, 1])
      b.box(j * 4.425, 0.695, 15.347, 0.432, 1.441, 0.435, enamel).tube(
        j * 4.425,
        1.599,
        15.347,
        0.181,
        0.382,
        0.438,
        4,
        0xff9262,
        0,
        0.785,
      );
  }
  if (rich) {
    lamp(b, 17.588, -16.795);
    lamp(b, -17.595, 16.789);
    lamp(b, -17.696, -17.53);
  }
  return b;
}
export function wheel(parent, x, z) {
  let a = group(parent, x, 0, z);
  a.rotation.y = 0.265;
  const b = new Form(),
    hub = group(a, 0, 11.138, 0),
    rings = new Form(),
    pods = [];
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      b.bar([i * 4.233, 0.05, j * 2.24], [0, 11.12, j * 1.265], 0.402, 0x2869af).box(
        i * 4.199,
        0.179,
        j * 2.24,
        1.822,
        0.428,
        1.922,
        enamel,
      );
  for (let k = 0; k < 32; k++) {
    let point = (a, r = 9.21, Z = 0) => [Math.sin((a / 32) * TAU) * r, Math.cos((a / 32) * TAU) * r, Z];
    for (let j of [-1, 1])
      rings
        .bar(point(k, 9.31, j * 0.455), point(k + 1, 9.31, j * 0.455), 0.14, 0xf9655c)
        .bar(point(k, 8.64, j * 0.455), point(k + 1, 8.64, j * 0.455), 0.125, 0xffab36)
        .bar(point(k, 8.64, j * 0.455), point(k + 1, 9.31, j * 0.455), 0.108, 0xffdf93);
    if (k % 2 === 0) {
      rings.bar([0, 0, 0], point(k), 0.114, enamel);
      const C = [0xff414f, 0x29b5db, 0xfabc36, 0xa14df2, 0x14bf86][(k / 2) % 5],
        p = new Form()
          .tube(0, -0.714, 0, 1.152, 0.781, 0.734, 9, C)
          .tube(0, 0.686, 0, 0.963, 1.177, 0.327, 9, C)
          .tube(0, 0.056, 0, 0.929, 1.022, 0.967, 9, 0x2e769d)
          .box(0, 0.079, 0, 0.115, 1.184, 2.19, enamel)
          .box(0, 0.059, 0, 2.164, 1.121, 0.149, enamel)
          .make(hub, ...point(k));
      pods.push(p);
    }
  }
  b.tube(0, 11.138, 0, 1.74, 1.74, 3.32, 16, 0x4370d8, PI / 2).star(0, 11.138, 1.694, 1.413, 0.217, 0xffdd43);
  b.make(a);
  rings.make(hub);
  return (t) => {
    hub.rotation.z = t * 0.075;
    for (let p of pods) p.rotation.z = -hub.rotation.z;
  };
}
export function monument(id, g, b) {
  const m = landmarks[-id - 1];
  let spin = null;
  let bonus = [];
  if (id <= -5 && id >= -9) {
    ({ spin, bonus } = coast(id, g, b));
  } else if (id <= -10) {
    const out = destination(id, g, b);
    spin = out.spin;
    bonus = out.items;
  } else if (id === -1) {
    bunting(b);
    spin = wheel(g, -1, -4.74);
    b.at(-0.58, 0, 8.226);
    fountain(b);
    water(g, 'fountain', -0.58, 8.226);
    b.at();
    for (let j of [-1, 1]) {
      palm(b, j * 12.5, 10.35, 6.2, j);
      palm(b, j * 11.8, 4.699, 7.62, j);
      bench(b, j * 6.762, 6.15);
      lamp(b, j * 4.387, 10.193);
      flowers(b, j * 8.834, 12.385);
    }
  } else if (id === -2) {
    for (let i = 0; i < 8; i++)
      broad(
        b,
        Math.cos(i * 0.785) * 11,
        Math.sin(i * 0.785) * 11,
        5 + (i % 3),
        [0xff7fb4, 0xff9439, 0xffc72f, 0x32b36f, 0x1cb3be, 0x6978f4, 0xab51e8, 0xeb74bc][i],
      );
    bonus = [
      make('pond', 1, 1, { scale: 1.25 }),
      make('swing', -6, -4),
      make('slide', 5, 4),
      make('mill', 0, -8),
    ];
  } else if (id === -3) {
    bonus = [
      make('court', 0, -8),
      make('pad', -12, 5),
      make('boost', 12, 2),
      ...[-1, 0, 1].flatMap((v, i) => [
        make('gate', v * 7, 9),
        make('star', v * 6, 4),
        make('target', v * 7, 0),
      ]),
    ];
  } else {
    bonus = [
      make('rocket', 0, -6, { scale: 1.25 }),
      make('tower', -9, -6, { levels: 3 }),
      make('tent', 9, -5),
      make('boost', 0, 9),
      make('pad', -8, 4),
      make('pad', 8, 4),
    ];
  }
  const items = bonus.map((o, i) => ({ ...o, id: 'civic' + i }));
  for (const o of items) object(g, o);
  return { spin, items };
}
function skylineBlock(root, b, x, z, rich, civic) {
  const r = random((x + 96) * 2333 + (z + 12) * 17131),
    colors = ['cream', 'blue', 'pink', 'peach', 'mint', 'purple', 'gold', 'teal', 'white'];
  if (civic) {
    for (let k of [-1, 1])
      for (let j of [-1, 1]) {
        let o = make('tower', k * 7.6, j * 7.6, {
          levels: 2 + Math.floor(r() * 4),
          color: ['cream', 'blue', 'pink', 'mint', 'purple', 'gold'][Math.floor(r() * 6)],
          roof: 'white',
        });
        if (rich && Math.abs(x) <= 2 && Math.abs(z) <= 2) object(root, o, false);
        else {
          let h = o.levels * 3.1;
          b.box(o.x, h / 2, o.z, 9, h, 9, [0x69b8ee, 0xfee9d8, 0xe39a76, 0xec90b5][Math.floor(r() * 4)]);
          for (let i = 0; i < o.levels; i++) b.box(o.x, 1.82 + i * 3.09, o.z, 9.24, 1.55, 9.21, 0x517998);
        }
      }
  } else {
    for (let i = 0; i < 9; i++)
      if (i % 2 === 0) broad(b, r() * 23 - 11, r() * 23 - 11, 3.51 + r() * 4);
      else pine(b, r() * 26 - 13, r() * 26 - 13, 4 + r() * 4);
  }
  for (let i of [-1, 1]) {
    if (z % 2) palm(b, 14.075 * i, 11.7, 6.7, i);
    else broad(b, 13.3 * i, 12, 5.4);
    if (rich) {
      broad(b, 12 * i, -13, 5.484);
      bench(b, 6.2 * i, 12.93);
    }
  }
}
// Lazy neighbourhoods: a plot is streamed when it enters a 5x5 window around the camera target.
// Outer-ring resident parcels: batch a silhouette per object into a single mesh.
// Full object identities, detail, and hit testing return on entering the inner ring.
// Keep original item arrays for collision, gameplay and map. Never simplify the editor lot.
export function distantParcel(b, items) {
  for (const o of items) {
    const [w, d] = size(o),
      c = col(o.color);
    b.at(o.x, 0, o.z);
    if (catalog[o.kind][4]) {
      const h = o.levels * 3.1 * o.scale;
      b.box(0, h / 2, 0, w * 1.72, h, d * 1.72, c).box(0, h + 0.15, 0, w * 1.83, 0.32, d * 1.83, col(o.roof));
      for (let k = 0; k < o.levels; k++)
        b.box(0, (k * 3.1 + 1.6) * o.scale, 0, w * 1.735, 1.24 * o.scale, d * 1.735, 0x517998);
    } else if (['tree', 'blossom', 'pine', 'palm'].includes(o.kind)) {
      b.tube(0, 1.6 * o.scale, 0, 0.16, 0.23, 3.2 * o.scale, 5, 0x92513c).stone(
        0,
        4 * o.scale,
        0,
        w,
        2.2 * o.scale,
        d,
        c,
      );
    } else if (['pool', 'court', 'path', 'pond', 'pad', 'boost'].includes(o.kind)) {
      b.box(0, 0.067, 0, w * 1.9, 0.115, d * 1.9, c);
    } else if (o.kind === 'rocket' || o.kind === 'mill') {
      b.tube(0, 3 * o.scale, 0, w * 0.46, w * 0.66, 6 * o.scale, 7, c).tube(
        0,
        7 * o.scale,
        0,
        0,
        w * 0.85,
        2 * o.scale,
        7,
        col(o.roof),
      );
    } else {
      const h = ['lamp', 'gate', 'arch', 'flag', 'target'].includes(o.kind) ? 3.52 : 1.1;
      b.box(0, h * o.scale * 0.5, 0, 1.46 * w, h * o.scale, 1.46 * d, c);
    }
  }
  b.at();
}
export function terrain(scene, city = () => null) {
  const cells = new Map(),
    solid = [],
    spin = new Map();
  let prev = '';
  const get = (id) => Array.from(cells.values()).find((q) => q.id === id);
  function hideObstructions(position, active, ownId) {
    for (const cell of cells.values()) {
      const { root } = cell;
      const buildingInWay =
        active &&
        ownId !== cell.id &&
        (Math.hypot(position.x - root.position.x, position.z - root.position.z) < 28 ||
          (() => {
            const start = center(ownId),
              dx = position.x - start.x,
              dz = position.z - start.z;
            const k =
              ((root.position.x - start.x) * dx + (root.position.z - start.z) * dz) / (dx * dx + dz * dz);
            return (
              k > 0.14 &&
              k < 1.17 &&
              Math.hypot(root.position.x - start.x - k * dx, root.position.z - start.z - k * dz) < 16
            );
          })());
      root.children.forEach((c) => {
        if (c.isGroup) c.visible = !buildingInWay;
      });
    }
  }
  function update(x, z, slots, designs, own, preview, force = false) {
    const X = Math.round(x / STEP),
      Z = Math.round(z / STEP),
      key = `${X},${Z}`;
    if (!force && prev === key) return false;
    prev = key;
    const ids = new Map([
      ...landmarks.map((v, i) => [v.x + ':' + v.z, -i - 1]),
      ...slots.map((v) => [grid[v.id].x + ':' + grid[v.id].z, v.id]),
    ]);
    const civicData = city();
    const keep = new Set();
    let need = [];
    for (let j = Z - 2; j <= Z + 2; j++)
      for (let i = X - 2; i <= X + 2; i++) {
        const hash = i + ':' + j,
          id = ids.get(hash) || 0,
          rich = Math.abs(i - X) < 2 && Math.abs(j - Z) < 2,
          cell = cells.get(hash),
          bp = id > 0 ? (id === own && preview ? preview.bp : designs.get(id)?.bp) : null;
        if (id > 0 && !bp) need.push(id);
        keep.add(hash);
        const hub = site(id),
          tier = hub?.pid
            ? civicData?.ranks?.[hub.pid - 1] || 1
            : hub?.key === 'hall'
              ? civicData?.gardens || 0
              : id > 0
                ? civicData?.homes?.[id] || 2
                : 0;
        if (cell && cell.tier === tier && cell.id === id && cell.rich === rich && cell.bp === bp) continue;
        if (cell) {
          clear(cell.root);
          spin.delete(hash);
        }
        const root = group(scene, i * STEP, 0, j * STEP),
          b = j < -10 || Math.abs(i) > 10 || j > 10 ? new Form() : ground(i, j, id > 0, rich),
          builds = group(root);
        let items = bp?.items || [];
        if (id < 0) {
          let m = hub ? civic(id, builds, b, rich, tier, civicData?.gardens || 0) : monument(id, builds, b);
          items = m.items;
          if (m.spin) spin.set(hash, m.spin);
        } else if (id > 0) {
          if (rich || id === own) for (let o of items) object(builds, o, rich);
          else if (items.length) {
            const mesh = new Form();
            distantParcel(mesh, items);
            mesh.make(builds);
          }
        } else if (j < -10 || Math.abs(i) > 10 || j > 10) {
          b.box(0, 0.13, 0, 45.999, 0.27, 45.999, 0x0ac5d2);
        } else if ((i * 331 + j * 17) % 5 === 0 && Math.abs(j) + Math.abs(i) > 2) {
          skylineBlock(root, b, i, j, rich, false);
        } else skylineBlock(root, b, i, j, rich, Math.abs(i) > 1 || Math.abs(j) > 1 || (i !== 0 && j !== 1));
        if (rich && id >= -4 && Math.max(Math.abs(i), Math.abs(j)) <= 10) streets(b, i, j);
        if (id > 0 && tier >= 3 && rich && items.some((o) => catalog[o.kind][4])) upgradeTrim(b, tier);
        b.make(root);
        applyShadow(root, rich);
        cells.set(hash, { root, builds, bp, items, id, rich, tier });
      }
    for (const [hash, v] of cells)
      if (!keep.has(hash)) {
        clear(v.root);
        cells.delete(hash);
        spin.delete(hash);
      }
    solid.length = 0;
    for (let cell of cells.values()) {
      const p = cell.root.position;
      if (site(cell.id)) solid.push([p.x, p.z - 4.4, 9.2, 5.2]);
      if (site(cell.id)?.key === 'motors')
        for (const s of [-1, 1]) solid.push([p.x + s * 6.96, p.z + 6.04, 2.68, 2.61]);
      if (cell.id === -13) solid.push([p.x, p.z, 6.6, 6.6]);
      if (cell.id === -5) solid.push([p.x, p.z - 7, 3.44, 3.44]);
      if (cell.id === -6)
        for (const side of [-8, 8])
          for (const offset of [-10, 0, 10]) solid.push([p.x + side, p.z + offset, 3.15, 2.56]);
      if (cell.id === -8) solid.push([p.x, p.z - 6, 7.6, 7.45]);
      if (cell.id === -10) solid.push([p.x - 12, p.z - 14, 1.66, 1.66]);
      if (cell.id === 0) {
        if (
          !(
            ((p.x / STEP) * 331 + (p.z / STEP) * 17) % 5 === 0 &&
            Math.abs(p.x / STEP) + Math.abs(p.z / STEP) > 2
          ) &&
          (Math.abs(p.x / STEP) > 1 || Math.abs(p.z / STEP) > 1 || (p.x !== 0 && p.z / STEP !== 1))
        )
          for (const k of [-7.6, 7.6]) for (const j of [-7.6, 7.6]) solid.push([p.x + k, p.z + j, 4.1, 4.1]);
        continue;
      }
      for (let o of cell.items)
        if (
          catalog[o.kind][4] ||
          [
            'rocket',
            'mill',
            'cube',
            'drum',
            'pyramid',
            'orb',
            'car',
            'tree',
            'pine',
            'blossom',
            'fountain',
            'tent',
          ].includes(o.kind)
        ) {
          let [, w, d] = catalog[o.kind];
          if (o.turn % 2) [w, d] = [d, w];
          if (['tree', 'pine', 'blossom'].includes(o.kind)) w = d = 0.61;
          solid.push([p.x + o.x, p.z + o.z, (w - 0.42) * o.scale, (d - 0.42) * o.scale]);
        }
    }
    return need;
  }
  return {
    update,
    get,
    hideObstructions,
    solid,
    step(t) {
      for (let f of spin.values()) f(t);
    },
  };
}

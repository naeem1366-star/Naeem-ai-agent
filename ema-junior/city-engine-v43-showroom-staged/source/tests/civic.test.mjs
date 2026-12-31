import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/core.js';
import { terrain } from '../src/terrain.js';
import { sites, stopAt, centers } from '../shared/district.js';
import { landmarks, center } from '../shared/city.js';
import { lifeStore } from '../server/living.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { dayOf } from '../shared/life.js';
const day = 86400000;
test('New district: all doors, 45 work targets, upper-floor visuals, model streaming', (t) => {
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  };
  t.after(() => {
    landmarks.splice(13);
    delete globalThis.document;
  });
  landmarks.push(...sites);
  const scene = new T.Scene(),
    map = terrain(scene, () => ({ gardens: 4, ranks: sites.map(() => 5) }));
  for (const c of sites) {
    const { x, z } = center(c.id);
    map.update(x, z, [], new Map(), 1, null);
    map.step(3);
    const v = map.get(c.id);
    assert.ok(v);
    v.root.traverse((o) => {
      if (o.geometry) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    });
    const points = [{ x, z: z + 16.75 }, ...(c.job ? [0, 1, 2].map((n) => stopAt(c.key, n)) : [])];
    for (const loc of points)
      assert.ok(
        !map.solid.some(([a, b, w, h]) => Math.abs(loc.x - a) < w + 0.33 && Math.abs(loc.z - b) < h + 0.33),
      );
  }
});
function lab(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let ms = 1800000000000;
  const q = (sql) => db.prepare(sql),
    tx = (fn) => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const x = fn();
        db.exec('COMMIT');
        return x;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    };
  const life = lifeStore(
    {
      db,
      q,
      tx,
      bump() {},
      mine: () => ({ bp: { items: [{ kind: 'house' }] } }),
      blocks: () => new Set(),
      row: () => ({ banned: false }),
      lock: () => false,
    },
    4,
    () => ms,
    false,
    80,
  );
  const user = (i) => ({ room: 'lab', id: i, trade: true, build: true });
  life.enroll(user(1));
  life.enroll(user(2));
  const act = (id, action, data = {}) =>
    life.act(user(id), action === 'state' ? { action } : { action, data, key: randomUUID() });
  return {
    db,
    act,
    advance: (n) => {
      ms += n;
    },
  };
}
test('Offline waiting is free, Tehran midnight changes suggestions, edits do not touch past entries', (t) => {
  const { act, advance, db } = lab(t);
  const state = act(1, 'state');
  act(1, 'upgrade', { rank: 2 });
  advance(day - 1);
  assert.throws(() => act(1, 'collect', { rank: 2 }));
  advance(1);
  const end = act(1, 'collect', { rank: 2 });
  assert.equal(end.profile.rank, 3);
  assert.equal(end.pocket, 80);
  assert.notDeepEqual(state.list, end.list);
  assert.throws(() => db.exec('UPDATE life_entry SET amount=101'));
  assert.throws(() => db.exec('DELETE FROM life_entry'));
  assert.equal(dayOf(day - 12600000), 1);
  assert.equal(dayOf(day - 12600001), 0);
});
test('Lease expires without renewal; transfer rolls back in full if funds insufficient', (t) => {
  const { act, advance } = lab(t);
  act(1, 'buyProperty', { pid: 1, rev: 1, price: 35, mode: 'sale' });
  act(1, 'list', { pid: 1, rev: 2, mode: 'rent', price: 8 });
  act(2, 'save', { amount: 80 });
  const agreement = { pid: 1, rev: 3, mode: 'rent', price: 8 };
  assert.throws(() => act(2, 'buyProperty', agreement));
  assert.equal(act(1, 'state').pocket, 45);
  act(2, 'take', { amount: 10 });
  act(2, 'buyProperty', agreement);
  advance(day + 5);
  const v = act(1, 'list', { pid: 1, rev: 4, mode: 'sale', price: 45 });
  assert.equal(v.pocket, 53);
  assert.equal(v.deals[0].tenant, 0);
});
test('Craft requests settle one matching item and a balanced service fee, never twice', (t) => {
  const { act, advance } = lab(t);
  const job = 'art';
  act(1, 'request', { job, fee: 8 });
  const order = act(2, 'state').orders[0];
  assert.throws(() => act(2, 'fulfill', order));
  act(2, 'begin', { job });
  for (let step = 0; step < 3; step++) {
    advance(1100);
    act(2, 'checkpoint', { step, ...stopAt(job, step) });
  }
  const before = act(2, 'answer', { answer: 2 });
  assert.equal(before.profile.bag[5], 1);
  assert.throws(() => act(2, 'fulfill', { ...order, fee: 20 }));
  const after = act(2, 'fulfill', order);
  assert.equal(after.pocket, before.pocket + 8);
  assert.equal(after.profile.bag[5], 0);
  assert.equal(act(1, 'state').pocket, 72);
  assert.equal(act(1, 'state').profile.bag[5], 1);
  assert.throws(() => act(2, 'fulfill', order));
  assert.equal(act(1, 'state').orders.length, 0);
});
test('Room visits are private until opt-in. No balance or other private fields leak.', (t) => {
  const { act } = lab(t);
  assert.equal(act(2, 'state').neighbors.length, 0);
  act(1, 'shareRoom');
  const a = act(2, 'state').neighbors[0];
  assert.deepEqual(Object.keys(a).sort(), ['rank', 'slots', 'theme', 'uid']);
  act(1, 'hideRoom');
  assert.equal(act(2, 'state').neighbors.length, 0);
  assert.throws(() => act(2, 'gift', { to: 0, amount: 10 }));
  assert.equal(act(2, 'state').pocket, 80);
});

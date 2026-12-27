import test from 'node:test';
import assert from 'node:assert/strict';
import { axis } from '../src/input.js';
import { grid, CAP, landmarks, distance, center } from '../shared/city.js';
import { seals, trails, festivalAt } from '../shared/trails.js';
import { journey } from '../server/journey.mjs';
import { DatabaseSync } from 'node:sqlite';
import { service } from '../server/service.mjs';
import { terrain } from '../src/terrain.js';
import { T } from '../src/core.js';
import { play } from '../src/play.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

test('All analog directions, drift, sensitivity, diagonal cap and continuity', () => {
  assert.deepEqual(axis(0, 0, 50), { x: 0, y: 0 });
  assert.deepEqual(axis(2, -1, 50), { x: 0, y: 0 });
  for (let n = 0; n < 360; n++) {
    const a = (n * Math.PI) / 180,
      q = axis(Math.cos(a) * 110, -Math.sin(a) * 110, 50);
    assert.ok(Math.abs(Math.hypot(q.x, q.y) - 1) < 1e-8);
    assert.ok(Math.abs(q.y - Math.sin(a)) < 1e-8);
  }
  assert.ok(axis(10, 0, 30, 160).x > axis(10, 0, 30, 60).x);
});
test('Simulated steps: holding walk, turning, jumping, braking, release, no stuck motion', () => {
  const S = {
    world: new T.Scene(),
    land: { solid: [], get: () => null },
    pos: { x: 0, z: 0, a: 0, speed: 0, y: 0, car: false },
    limit: 484,
    prefs: { layout: 'left' },
    yaw: 0,
    axis: axis(0, -50, 50),
  };
  const api = play(
    S,
    { me: { profile: { car: 'sport' } } },
    { vehicle() {}, toast() {}, offer() {} },
    { tone() {}, rpm() {} },
  );
  const keys = new Set();
  const tick = (n) => {
    while (n--) api.update(1 / 60, keys);
  };
  tick(60);
  assert.ok(S.pos.z < -4.7);
  keys.add('run');
  S.axis = axis(40, 0, 40);
  tick(60);
  assert.ok(S.pos.x > 8);
  keys.add('hop');
  tick(17);
  assert.ok(S.pos.y > 0.5);
  tick(70);
  assert.ok(S.pos.y <= 0);
  S.axis = axis(0, 0, 50);
  keys.clear();
  const x = S.pos.x;
  tick(60);
  assert.equal(S.pos.x, x);
  assert.equal(S.pos.speed, 0);
  api.drive();
  S.axis = axis(0, -50, 30);
  tick(60);
  assert.ok(S.pos.speed > 10);
  keys.add('action');
  tick(50);
  assert.equal(S.pos.speed, 0);
  api.drive();
  assert.equal(S.pos.car, false);
});
test('All 360 legacy parcel coordinates preserved; civic extensions are distinct', () => {
  const owned = grid.slice(1, CAP + 1);
  assert.equal(
    createHash('sha256').update(JSON.stringify(owned)).digest('hex'),
    'c1ccc8e494a2cd095b063a44067dcebbc5f5bc69e1b842592ef3f41720ff34b1',
  );
  assert.equal(landmarks.length, 13);
  for (const q of landmarks) assert.ok(owned.every((a) => distance(a, q) > 0));
});
test('Landmarks stream and all trail starts and gates are reachable in the static layout', (t) => {
  // Only the canvas used to draw a car's ground shade is stubbed in Node.
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  };
  t.after(() => {
    delete globalThis.document;
  });
  const map = terrain(new T.Scene());
  for (const tr of trails) {
    const start = center(tr.pts[0].id);
    assert.ok(distance({ ...start, z: start.z + 16.75 }, tr.pts[0]) < 4.5);
    for (const p of tr.pts) {
      map.update(p.x, p.z, [], new Map(), 1, null);
      map.step(3);
      assert.ok(map.get(p.id));
      const radius = tr.mode === 'car' ? 1.16 : 0.31;
      assert.ok(
        !map.solid.some(([x, z, w, d]) => Math.abs(x - p.x) < w + radius && Math.abs(z - p.z) < d + radius),
        tr.title + JSON.stringify(p),
      );
    }
  }
});
test('Server route state: nine tracks, checkpoint order, expiration, awards, and best times', () => {
  const db = new DatabaseSync(':memory:'),
    j = journey(db),
    s = { room: 'a', id: 1 };
  let t = 1700;
  for (const tr of trails) {
    const go = (action, step) => j.act(s, { action, id: tr.id, step }, (t += 600));
    s.pos = { ...tr.pts[0], car: tr.mode === 'car' };
    go('start');
    assert.throws(() => go('gate', 2));
    let r;
    for (let i = 1; i < tr.pts.length; i++) {
      Object.assign(s.pos, tr.pts[i]);
      r = go('gate', i);
    }
    assert.equal(r.reward, tr.reward);
    assert.ok(r.book.scores[tr.id] > 0);
    assert.throws(() => go('gate', 1));
    s.pos = tr.pts[0];
    go('start');
    t += 200000;
    assert.throws(() => go('gate', 1));
  }
  assert.equal(
    j.read(s).points,
    trails.reduce((a, v) => a + v.reward, 0),
  );
  assert.equal(j.read({ ...s, room: 'b' }).points, 0);
  db.close();
});
test('Festival changes on server time. Seals cannot be redeemed twice or from another district', () => {
  const db = new DatabaseSync(':memory:'),
    j = journey(db),
    s = { room: 'd', id: 2, pos: seals[0] };
  const hit = (id, t) => j.act(s, { action: 'seal', id }, t);
  assert.equal(festivalAt(1).site, 0);
  assert.equal(hit(0, 1).reward, 65);
  assert.equal(hit(0, 2).reward, 0);
  assert.throws(() => hit(1, 10));
  assert.throws(() => hit(-1, 2));
  s.pos = seals[1];
  assert.equal(hit(1, 300000).reward, 65);
  assert.equal(j.read(s).points, 130);
  db.close();
});
test('Rejoin after restart restores personal travel log without exposing it to another member', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ima4-'));
  const env = { IMA_MODE: 'app', IMA_APP_KEY: 'A'.repeat(48), IMA_DB: join(dir, 'v4.sqlite') };
  let app = service(env);
  const login = async (member) => {
    const { ticket } = await app.api('/launch', { room: 'city', member }, env.IMA_APP_KEY);
    return app.api('/join', { ticket });
  };
  try {
    const u = await login('first');
    const pos = { x: seals[0].x, z: seals[0].z, y: 0, a: 0, speed: 0, car: false };
    const r = await app.api('/journey', { pos, action: 'seal', id: 0 }, u.token);
    assert.ok(r.reward >= 25);
    app.close();
    app = service(env);
    const a = await login('first'),
      b = await login('other');
    assert.deepEqual(a.book, r.book);
    assert.equal(b.book.points, 0);
    assert.ok(!('book' in b.players[0]));
    assert.ok(!('book' in b.atlas.lots[0]));
  } finally {
    app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
import { fresh, kick, evolve, pitch } from '../shared/field.js';
test('Ball travels, scores five goals, resets, and rejects cars', () => {
  const ball = fresh(0);
  let player = { ...pitch, car: true };
  assert.equal(kick(ball, player, -Math.PI / 2, 1), false);
  player.car = false;
  for (let n = 1; n <= 5; n++) {
    assert.ok(kick(ball, player, -Math.PI / 2, 2000 * n));
    evolve(ball, 2000 * n + 1300);
    assert.equal(ball.right, n);
  }
  assert.ok(ball.reset);
  evolve(ball, 20000);
  assert.equal(ball.right, 0);
  assert.equal(ball.reset, 0);
});
test('Two members share the same moving ball; other rooms and distant users do not receive its state', async (t) => {
  const secret = 'J'.repeat(46),
    app = service({ IMA_MODE: 'app', IMA_APP_KEY: secret, IMA_DB: ':memory:' });
  t.after(() => app.close());
  const sign = async (member, room = 'main') =>
    app.api('/join', { ticket: (await app.api('/launch', { room, member }, secret)).ticket });
  const A = await sign('first'),
    B = await sign('second'),
    C = await sign('third', 'private');
  const pos = { ...pitch, y: 0, speed: 0, car: false, a: 0 };
  await app.api('/kick', { pos, yaw: -Math.PI / 2 }, A.token);
  assert.ok((await app.api('/sync', { pos }, B.token)).ball.vx > 1);
  assert.equal((await app.api('/sync', { pos }, C.token)).ball.vx, 0);
  assert.equal((await app.api('/sync', { pos: { ...pos, x: 0 } }, B.token)).ball, undefined);
});

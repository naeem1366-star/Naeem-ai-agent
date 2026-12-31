import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { service } from '../server/service.mjs';
import { fleet, model, freeCars, dealer } from '../shared/fleet.js';
import { sites } from '../shared/district.js';
import { grid, landmarks } from '../shared/city.js';
import { T, clear } from '../src/core.js';
import { play } from '../src/play.js';
import { makeMotor } from '../src/motor.js';
import { ids } from '../src/chassis.js';
const settings = {
  IMA_MODE: 'app',
  IMA_DB: ':memory:',
  IMA_APP_KEY: randomUUID(),
  IMA_REVIEW_KEY: randomUUID(),
  IMA_OWNER_ID: 'editor',
  IMA_ACADEMY: '1',
  IMA_LIFE: 4,
  IMA_SETTLEMENT_KEY: randomUUID(),
};
function init(t, env = {}) {
  const instance = service({ ...settings, ...env });
  let closed = false;
  const close = () => {
    if (!closed) instance.close();
    closed = true;
  };
  t.after(close);
  const api = instance.api;
  const login = async (member = 'demo', room = 'ema', canBuild = true) => {
    const { ticket } = await api(
      '/launch',
      { member, room, canBuild, canResearch: true },
      settings.IMA_APP_KEY,
    );
    const j = await api('/join', { ticket });
    const call = (k, d = {}) => api('/' + k, d, j.token);
    return {
      j,
      call,
      state: async () => (await call('garage', { action: 'state' })).garage,
      bank: () => call('life', { action: 'state' }),
      buy: (car = 'mini', opts = {}) =>
        call('garage', {
          action: 'buy',
          key: randomUUID(),
          car,
          price: model(car)?.price,
          paint: 'green',
          ...opts,
        }),
      select: (car, paint = 'red') => call('garage', { action: 'select', key: randomUUID(), car, paint }),
    };
  };
  return {
    api,
    login,
    close,
    credit: () =>
      api(
        '/settle',
        { member: 'demo', room: 'ema', sku: 'medium', receipt: randomUUID() },
        settings.IMA_SETTLEMENT_KEY,
      ),
  };
}
test('Garage catalogue: compatible IDs, four free, distinct city slot and finite meshes', () => {
  assert.equal(freeCars.length, 4);
  assert.deepEqual(
    fleet.map((x) => x.id),
    ids,
  );
  assert.equal(new Set(ids).size, 14);
  assert.equal(sites.at(-1).id, -14);
  assert.equal(sites.at(-2).id, -42);
  assert.ok(
    ![...grid.slice(1, 361), ...landmarks, ...sites.slice(0, -1)].some(
      (p) => p.x === dealer.x && p.z === dealer.z,
    ),
  );
  const scene = new T.Scene();
  for (const f of fleet) {
    const g = makeMotor(scene, f.id, f.paint, true, true);
    assert.equal(g.userData.wheels.length, 4);
    let n = 0;
    g.traverse((o) => {
      if (!o.geometry) return;
      for (const v of Object.values(o.geometry.attributes)) assert.ok(v.array.every(Number.isFinite));
      n += o.geometry.index.count / 3;
    });
    assert.ok(n < 30000 && n > 12000);
    g.userData.animate(0.1, 5, 1, true, 0.2);
    assert.ok(g.userData.wheels.every((x) => x.wheel.rotation.x !== 0 && !!x.pivot.rotation.y === x.front));
    assert.equal(g.userData.material.uniforms.brake.value, 1);
    clear(g);
  }
});
test('Every model drives, turns and brakes on the city movement path; within sync budget', () => {
  for (const f of fleet) {
    const S = {
      world: new T.Scene(),
      land: { solid: [], get: () => null },
      pos: { x: 0, z: 0, a: 0, speed: 0, y: 0, car: false },
      limit: 484,
      prefs: { layout: 'left' },
      yaw: 0,
      axis: { x: 0, y: 1 },
    };
    const game = play(
      S,
      { me: { profile: { car: f.id } } },
      { vehicle() {}, toast() {}, offer() {} },
      { tone() {}, rpm() {} },
    );
    game.drive();
    const tick = (n, ...keys) => {
      while (n-- > 0) game.update(0.02, new Set(keys));
    };
    tick(150);
    assert.equal(S.pos.speed, f.top);
    assert.ok(S.pos.z < -22 && S.pos.speed <= 32);
    S.axis.x = 1;
    tick(10);
    assert.ok(Math.abs(S.pos.x) > 0);
    tick(95, 'action');
    assert.equal(S.pos.speed, 0);
    game.drive();
    assert.equal(S.pos.car, false);
  }
});
test('Four stock choices work with the one-credit starter balance. Paid models require title even from avatar. No injected price or owner.', async (t) => {
  const { login } = init(t),
    u = await login();
  for (const k of freeCars) assert.equal((await u.select(k)).me.profile.car, k);
  assert.equal((await u.bank()).pocket, 1);
  await assert.rejects(u.select('box'));
  await assert.rejects(u.call('profile', { profile: { car: 'box' } }));
  await assert.rejects(u.buy('box'));
  await assert.rejects(u.buy('box', { price: 0 }));
  await assert.rejects(u.buy('box', { uid: 2 }));
  await assert.rejects(u.select('missing'));
  assert.equal((await u.state()).titles.length, 0);
});
test('Concurrent selection, idempotency, reversal on invalid paint, city sync and room isolation', async (t) => {
  const { login, credit } = init(t),
    u = await login(),
    v = await login('second'),
    w = await login('demo', 'other');
  await credit();
  await assert.rejects(u.buy('mini', { paint: 'unknown' }));
  assert.equal((await u.bank()).pocket, 101);
  const key = randomUUID();
  const results = await Promise.allSettled([u.buy('mini', { key }), u.buy('mini')]);
  assert.deepEqual(
    results.map((x) => x.status),
    ['fulfilled', 'rejected'],
  );
  const dup = await u.buy('mini', { key });
  assert.ok(dup.garage.duplicate);
  await assert.rejects(u.buy('rally', { key }));
  assert.equal((await u.bank()).pocket, 66);
  assert.equal((await u.bank()).ledger.filter((x) => x.kind === 'motor:mini').length, 1);
  assert.equal(
    (await v.call('sync', { epoch: 0 })).atlas.lots.find((p) => p.id === u.j.me.id).profile.car,
    'mini',
  );
  await assert.rejects(v.select('mini'));
  await assert.rejects(w.select('mini'));
  await u.select('hatch');
  assert.equal(
    (await u.call('profile', { profile: { car: 'mini', paint: 'gold' } })).me.profile.paint,
    'gold',
  );
  assert.equal((await u.bank()).pocket, 66);
});
test('School review funds a purchase; stock selection and purchase do not produce income', async (t) => {
  const { api, login } = init(t);
  const u = await login();
  const get = async (action, data) =>
    u.call('academy', action === 'state' ? { action } : { action, data, key: randomUUID() });
  const { day } = await get('state');
  const body = 'در کتاب خواندم که نور ماه از بازتاب نور خورشید است و برای همین در شب می‌توانیم آن را ببینیم.';
  const a = await get('start', { day, slot: 0 });
  await get('send', { id: a.mine[0].id, body, source: 0, opt: false });
  assert.equal((await u.bank()).pocket, 1);
  await assert.rejects(u.buy());
  const { ticket } = await api('/desk-launch', { room: 'ema', owner: 'editor' }, settings.IMA_REVIEW_KEY);
  const { token } = await api('/desk', { action: 'open', ticket });
  const review = (id) =>
    api('/desk', { action: 'review', id, approve: true, key: randomUUID(), reply: 0 }, token);
  await review(a.mine[0].id);
  const b = await get('start', { day, slot: 15 });
  const id = b.mine.find((x) => x.slot === 15).id;
  await get('send', {
    id,
    body: 'در دانشنامه خواندم که شهاب‌سنگ بخشی از یک جرم آسمانی است که به سطح زمین رسیده است و با سنگ‌های اطراف فرق دارد.',
    source: 0,
    opt: false,
  });
  await review(id);
  assert.equal((await u.bank()).pocket, 41);
  await u.buy();
  await u.select('sedan');
  assert.equal((await u.bank()).pocket, 6);
});
test('Durable purchase, balance, ownership, active paint and baseline-compatible resident', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'motors-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { IMA_DB: join(dir, 'lab.sqlite') };
  let server = init(t, env);
  const u = await server.login();
  await server.credit();
  await u.buy('rally');
  await u.select('rally', 'purple');
  server.close();
  const db = new DatabaseSync(env.IMA_DB);
  assert.equal(JSON.parse(db.prepare('SELECT look FROM resident').get().look).car, 'sport');
  db.close();
  server = init(t, env);
  const v = await server.login();
  const info = await v.state();
  assert.deepEqual(
    [v.j.me.profile.car, info.paint, info.titles.length, info.pocket],
    ['rally', 'purple', 1, 46],
  );
  await assert.rejects(v.buy('rally'));
});

test('A buyer without build permission cannot spend; garage disabled in legacy stage', async (t) => {
  const { login, credit } = init(t);
  const a = await login('demo', 'ema', false);
  await credit();
  await assert.rejects(a.buy('mini'));
  assert.equal((await a.state()).pocket, 101);
  assert.equal((await a.select('sport')).me.profile.car, 'sport');
  const v = await init(t, { IMA_LIFE: 1, IMA_ACADEMY: '0' }).login();
  await assert.rejects(v.state());
  await assert.rejects(v.call('profile', { profile: { car: 'nova' } }));
  assert.equal((await v.call('profile', { profile: { car: 'suv' } })).me.profile.car, 'suv');
});
test('Every paid car can be acquired and equipped; every cost matches its immutable entry', async (t) => {
  const { login, credit } = init(t);
  const a = await login();
  const items = fleet.filter((m) => m.price);
  const total = items.reduce((v, m) => v + m.price, 0);
  const n = Math.ceil(total / 100);
  for (let i = 0; i < n; i++) await credit();
  for (const m of items) {
    const { garage } = await a.buy(m.id);
    const title = garage.titles.find((t) => t.car === m.id);
    assert.equal(title.cost, m.price);
    assert.equal(title.ref, garage.ref);
    const line = (await a.bank()).ledger.find((x) => x.ref === title.ref);
    assert.equal(line.amount, -m.price);
    assert.equal(line.kind, 'motor:' + m.id);
    assert.equal((await a.select(m.id, m.paint)).me.profile.car, m.id);
  }
  const v = await a.state();
  assert.equal(v.pocket, 100 * n - total + 1);
  assert.equal(v.owned.length, 14);
});

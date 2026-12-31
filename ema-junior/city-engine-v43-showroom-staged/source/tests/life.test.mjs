import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { service } from '../server/service.mjs';
import { tasks, dayOf } from '../shared/life.js';
import { sites, stopAt, centers } from '../shared/district.js';
import { grid, landmarks } from '../shared/city.js';
const secret = 'T'.repeat(40),
  adult = 'F'.repeat(45);
const command = (action, data) => ({ action, key: randomUUID(), data });
function start(t, settings = {}) {
  const app = service({
    IMA_DB: ':memory:',
    IMA_MODE: 'app',
    IMA_LIFE: 4,
    IMA_APP_KEY: secret,
    IMA_FAMILY_KEY: adult,
    IMA_START_CREDITS: 80,
    ...settings,
  });
  let done = false;
  const end = () => {
    if (!done) app.close();
    done = true;
  };
  t.after(end);
  const post = app.api,
    login = async (member = 'first', opts = {}) => {
      const { ticket } = await post(
        '/launch',
        { room: 'school', member, family: 'parent', canTrade: true, ...opts },
        secret,
      );
      const data = await post('/join', { ticket });
      const run = (body) => post('/life', body, data.token);
      return {
        ...data,
        run,
        act: (action, data = {}) => run(command(action, data)),
        state: () => run({ action: 'state' }),
      };
    };
  const family = async (member = 'first', code = 'parent') => {
    const { ticket } = await post('/family-launch', { room: 'school', member, family: code }, adult);
    const acc = await post('/family', { action: 'open', ticket });
    return { ...acc, run: (b) => post('/family', b, acc.token) };
  };
  return { post, login, family, end };
}
const review = (item, approve = true) => ({
  action: 'review',
  key: randomUUID(),
  day: item.day,
  task: item.task,
  approve,
  reply: 0,
});
test('New city players receive one starter credit exactly once', async (t) => {
  const { login } = start(t, { IMA_START_CREDITS: 1 });
  const a = await login();
  assert.equal((await a.state()).pocket, 1);
  const b = await login();
  assert.equal((await b.state()).pocket, 1);
});
test('Family authorization: separate credentials, no public reports, atomic reward, no second review', async (t) => {
  const { login, family, post } = start(t);
  const a = await login(),
    b = await login('another', { family: 'new' }),
    v = await a.state();
  assert.equal(v.list.length, 5);
  assert.ok(v.list.every((i) => tasks[i].age <= 10));
  await assert.rejects(family('first', 'new'));
  await assert.rejects(post('/family', { action: 'list' }, a.token));
  const data = { day: v.day, task: v.list[0], report: 0 };
  await assert.rejects(a.act('report', { ...data, pay: 123 }));
  await a.act('report', data);
  await assert.rejects(a.act('report', data));
  const f = await family();
  assert.equal(f.items.length, 1);
  assert.equal((await family('another', 'new')).items.length, 0);
  const cmd = review(f.items[0]);
  await f.run(cmd);
  assert.ok((await f.run(cmd)).duplicate);
  await assert.rejects(f.run(review(f.items[0])));
  assert.equal((await a.state()).pocket, 80 + tasks[data.task].pay);
  const snap = await post('/sync', {}, b.token);
  assert.ok(!JSON.stringify(snap).includes('submitted'));
  assert.equal((await b.state()).rows.length, 0);
  await login('first', { family: 'new' });
  await assert.rejects(f.run({ action: 'list' }));
});
test('Daily caps, rejected report, invalid day and inverted choices', async (t) => {
  const { login, family } = start(t);
  const a = await login(),
    v = await a.state();
  await assert.rejects(a.act('report', { task: v.list[0], report: 0, day: v.day - 1 }));
  for (const task of v.list.slice(0, 3)) await a.act('report', { task, report: 1, day: v.day });
  await assert.rejects(a.act('report', { task: v.list[3], day: v.day, report: 2 }));
  const f = await family();
  await f.run(review(f.items[0], false));
  assert.equal((await a.state()).pocket, 80);
});
test('Private ledger, amount limits, no client minting or cross-room gifts, idempotent debits', async (t) => {
  const { login } = start(t);
  const a = await login(),
    b = await login('b'),
    c = await login('c', { room: 'private' });
  const d = command('gift', { to: b.me.id, amount: 10 });
  const p = await a.run(d);
  assert.equal(p.pocket, 70);
  assert.equal((await a.run(d)).pocket, 70);
  await assert.rejects(a.run({ ...d, data: { to: 2, amount: 1 } }));
  assert.equal((await b.state()).pocket, 90);
  assert.equal((await c.state()).pocket, 80);
  for (const amount of [-1, 71, 1.5, '5']) await assert.rejects(a.act('save', { amount }));
  await a.act('save', { amount: 20 });
  await assert.rejects(a.act('take', { amount: 21 }));
  assert.equal((await a.act('take', { amount: 15 })).vault, 5);
  await assert.rejects(a.act('fund', { amount: 1000 }));
});
const buy = (a, pid, price, rev = 1, mode = 'sale') => a.act('buyProperty', { pid, price, rev, mode });
test('Single property sale, one-day lease, blocked listings, ownership isolated from original lots', async (t) => {
  const { login } = start(t);
  const a = await login(),
    b = await login('b'),
    c = await login('c');
  await buy(a, 1, 35);
  await a.act('list', { pid: 1, rev: 2, price: 30, mode: 'sale' });
  const bids = await Promise.allSettled([buy(b, 1, 30, 3), buy(c, 1, 30, 3)]);
  assert.equal(bids.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal((await a.state()).pocket, 75);
  assert.equal((await b.state()).pocket + (await c.state()).pocket, 130);
  await b.act('list', { pid: 1, rev: 4, price: 5, mode: 'rent' });
  const v = await buy(a, 1, 5, 5, 'rent');
  assert.equal(v.deals[0].tenant, 1);
  assert.equal(v.deals[0].owner, 2);
  await assert.rejects(b.act('list', { pid: 1, rev: 6, price: 5, mode: 'sale' }));
  assert.equal((await login()).me.id, 1);
});
test('Swap is bilateral and requires the exact active countersigned title', async (t) => {
  const { login } = start(t);
  const a = await login(),
    b = await login('other');
  await buy(a, 1, 35);
  await buy(b, 2, 45);
  await a.act('list', { pid: 1, rev: 2, mode: 'swap', want: 2 });
  await assert.rejects(b.act('swap', { pid: 1, rev: 3, otherRev: 8 }));
  const v = await b.act('swap', { pid: 1, rev: 3, otherRev: 2 });
  assert.deepEqual(
    v.deals.slice(0, 2).map((x) => x.owner),
    [2, 1],
  );
});
test('Shop reserves inventory; blocked contact cannot buy, one stock unit cannot sell twice', async (t) => {
  const { login, post } = start(t);
  const a = await login(),
    b = await login('b'),
    c = await login('c');
  await a.act('offer', { price: 4, qty: 1, sku: 6 });
  assert.equal((await a.state()).profile.bag[6], 0);
  const order = { price: 4, sku: 6, seller: 1, rev: 1 };
  await post('/reaction', { kind: 'block', target: 2, on: true }, a.token);
  await assert.rejects(b.act('buy', order));
  await c.act('buy', order);
  await assert.rejects(c.act('buy', order));
  assert.equal((await a.state()).pocket, 84);
});
test('Upgrade follows server deadlines, cannot claim twice or bypass real activity; state persists after restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ema-life-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const settings = { IMA_DB: join(dir, 'test.sqlite') };
  const app = start(t, settings);
  const a = await app.login();
  const v = await a.act('upgrade', { rank: 2, useBrick: true });
  assert.ok(v.profile.finish > v.now);
  await assert.rejects(a.act('collect', { rank: 2 }));
  const done = await a.act('speed', { rank: 2 });
  assert.equal(done.profile.rank, 3);
  await assert.rejects(a.act('speed', { rank: 2 }));
  await assert.rejects(a.act('upgrade', { rank: 3 }));
  await a.act('theme', { color: 2 });
  await a.act('plant', { team: 0 });
  await assert.rejects(a.act('plant', { team: 0 }));
  app.end();
  const b = await start(t, settings).login(),
    restored = await b.state();
  assert.equal(restored.pocket, 70);
  assert.equal(restored.profile.rank, 3);
  assert.equal(restored.profile.theme, 2);
  assert.equal(restored.garden, 1);
});
test('All sites have unique coordinates; a saved job requires checkpoints, answer and single completion', async (t) => {
  const all = [...grid.slice(1, 361), ...landmarks, ...sites];
  assert.equal(new Set(all.map((x) => x.x + ',' + x.z)).size, all.length);
  const { login } = start(t);
  const a = await login(),
    job = 'post';
  await a.act('begin', { job });
  await assert.rejects(a.act('answer', { answer: 2 }));
  const b = await login();
  assert.equal((await b.state()).profile.work.job, job);
  for (let step = 0; step < 3; step++) {
    await new Promise((r) => setTimeout(r, 630));
    await b.act('checkpoint', { step, ...stopAt(job, step) });
  }
  await assert.rejects(b.act('answer', { answer: 1 }));
  assert.equal((await b.act('answer', { answer: 2 })).pocket, 92);
  await assert.rejects(b.act('answer', { answer: 2 }));
});
test('Rollout: stage zero remains compatible; read-only, opt-out trading and no guest real awards', async (t) => {
  const off = await start(t, { IMA_LIFE: 0 }).login();
  await assert.rejects(off.state());
  const a = await start(t, { IMA_LIFE: 1 }).login();
  await assert.rejects(a.act('supply', { price: 5, sku: 6 }));
  const { login } = start(t);
  const read = await login('a', { canBuild: false });
  await assert.rejects(read.act('upgrade', { rank: 2 }));
  const b = await login('b', { canTrade: false });
  await assert.rejects(b.act('gift', { to: 1, amount: 2 }));
  const demo = start(t, { IMA_MODE: 'demo' });
  const x = await demo.post('/join', {});
  const v = await demo.post('/life', { action: 'state' }, x.token);
  const done = await demo.post(
    '/life',
    command('report', { day: v.day, report: 1, task: v.list[0] }),
    x.token,
  );
  assert.equal(done.pocket, 80);
  assert.equal(done.rows[0].decision, 'practice');
});
test('Trade opt-out returns reserved inventory and removes open requests and room previews', async (t) => {
  const { login } = start(t);
  const a = await login(),
    b = await login('b');
  await a.act('shareRoom');
  await a.act('request', { job: 'post', fee: 4 });
  await a.act('offer', { sku: 7, price: 8, qty: 1 });
  const before = await b.state();
  assert.equal(before.orders.length, 1);
  assert.equal(before.offers.length, 1);
  assert.equal(before.neighbors.length, 1);
  const a2 = await login('first', { canTrade: false });
  const after = await b.state();
  assert.equal(after.orders.length + after.offers.length + after.neighbors.length, 0);
  assert.equal((await a2.state()).profile.bag[7], 1);
});

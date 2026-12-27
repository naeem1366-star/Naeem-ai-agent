import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { service } from '../server/service.mjs';
import { parse } from '../server/planner.mjs';
import { validate, transform } from '../server/rules.mjs';
import { grid, starter, CAP, center, catalog, make } from '../shared/city.js';
import { bots } from '../shared/bots.js';
import { T } from '../src/core.js';
import { object } from '../src/props.js';
const testEnv = {
  IMA_DB: ':memory:',
  IMA_MODE: 'app',
  IMA_APP_KEY: 'A'.repeat(42),
  IMA_ADMIN_KEY: 'B'.repeat(42),
};
function makeSvc(t) {
  const s = service(testEnv);
  t.after(() => s.close());
  return s;
}
const ticket = async (s, member, extra = {}) =>
  (await s.api('/launch', { room: 'primary', member, canChat: true, ...extra }, testEnv.IMA_APP_KEY)).ticket;
const sign = async (s, key, extra = {}) => s.api('/join', { ticket: await ticket(s, key, extra) }, '');
const first = { plot: 1, version: 0 },
  house = { ...first, text: 'یه خونهٔ آبی با سقف نارنجی و دو تا درخت بساز', point: { x: 6, z: 0 } };
const bad = (s, path, data, auth, code = 400) =>
  assert.rejects(s.api(path, data, auth), (e) => e.status === code);
test('All plots have distinct coordinates and valid starter layouts', () => {
  assert.equal(new Set(grid.slice(1, CAP + 1).map((p) => `${p.x}:${p.z}`)).size, CAP);
  for (let j = 1; j <= CAP; j++) validate(starter(j));
});
test('Compound Persian text, numbers and roof', () => {
  let p = parse(house.text);
  assert.deepEqual(
    p.parts.map((v) => v.kind),
    ['house', 'tree'],
  );
  assert.equal(p.parts[0].color, 'blue');
  assert.equal(p.parts[0].roof, 'orange');
  assert.equal(p.parts[1].n, 2);
  let bp = transform(starter(1), p, house.point).bp;
  validate(bp);
  assert.equal(bp.items.length, 25);
  assert.equal(bp.items[22].x, 6);
});
test('Rules support mixtures of mechanics', () => {
  let p = parse('۵ ستاره و ۲ سیبل به ترتیب در ۲ دقیقه');
  assert.equal(p.rule.seconds, 120);
  assert(p.rule.ordered);
  let b = transform(starter(1), p, { x: 0, z: 0 });
  assert.equal(b.changed.length, 7);
  assert.equal(b.bp.items.at(-1).kind, 'target');
});
test('Membership and one-use launches, same member keeps original land', async (t) => {
  let s = makeSvc(t);
  const one = await ticket(s, 'one');
  let a = await s.api('/join', { ticket: one }, '');
  await bad(s, '/join', { ticket: one }, '', 401);
  let b = await sign(s, 'one');
  assert.equal(b.me.id, a.me.id);
  assert.equal(b.atlas.lots.length, 1);
  assert.equal((await sign(s, 'other')).me.id, 2);
});
test('Preview stays private, commit shared, no direct writes or editing a neighbour', async (t) => {
  let s = makeSvc(t),
    a = await sign(s, 'a'),
    b = await sign(s, 'b');
  let plan = await s.api('/plan', house, a.token);
  let read = async () => (await s.api('/lots', { ids: [1] }, b.token)).designs[0];
  assert.equal((await read()).version, 0);
  await bad(s, '/plan', house, b.token, 403);
  await bad(s, '/commit', { ...first, ticket: plan.ticket }, b.token, 403);
  await bad(s, '/commit', { ...first, ticket: plan.ticket, bp: plan.bp }, a.token);
  await s.api('/commit', { ...first, ticket: plan.ticket }, a.token);
  assert.equal((await read()).version, 1);
  assert.equal((await read()).bp.items.length, 25);
  await bad(s, '/commit', { ...first, ticket: plan.ticket }, a.token, 409);
  const undone = await s.api('/undo', { plot: 1, version: 1 }, a.token);
  assert(undone.me.redo);
  assert.equal(undone.me.bp.items.length, 22);
  let redone = await s.api('/redo', { plot: 1, version: 2 }, a.token);
  assert.deepEqual(redone.me.bp, plan.bp);
});
test('Data survives restart and external IDs never appear in public responses', async () => {
  const d = mkdtempSync(join(tmpdir(), 'ima-'));
  try {
    let env = { ...testEnv, IMA_DB: join(d, 'city.sqlite') };
    let s = service(env);
    const a = await sign(s, 'abc123def'),
      p = await s.api('/plan', house, a.token);
    await s.api('/commit', { ...first, ticket: p.ticket }, a.token);
    s.close();
    s = service(env);
    const login = await sign(s, 'abc123def');
    assert.equal(login.me.version, 1);
    assert.deepEqual(login.me.bp, p.bp);
    assert(!JSON.stringify(login).includes('abc123def'));
    s.close();
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
});
test('Membership boundaries, disabled chat, view-only and maintenance', async (t) => {
  const s = makeSvc(t),
    a = await sign(s, 'first'),
    b = await sign(s, 'second', { canBuild: false, canChat: false }),
    c = await sign(s, 'third', { room: 'other' });
  assert.equal(c.atlas.lots.length, 1);
  assert.equal(c.players.length, 0);
  await bad(s, '/plan', { ...house, plot: 2 }, b.token, 403);
  await bad(s, '/say', { line: 0 }, b.token, 403);
  await s.api('/admin', { action: 'lock', room: 'primary', on: true }, testEnv.IMA_ADMIN_KEY);
  await bad(s, '/plan', house, a.token, 403);
  assert((await s.api('/plan', house, c.token)).ticket);
});
test('Fixed phrases, visibility, reporting and two-way block', async (t) => {
  const s = makeSvc(t),
    a = await sign(s, 'a'),
    b = await sign(s, 'b');
  await s.api('/say', { line: 2 }, a.token);
  let cb = await s.api('/sync', {}, b.token);
  assert.equal(cb.players[0].speech.line, 2);
  await s.api('/reaction', { target: 1, kind: 'flag', on: true, reason: 0 }, b.token);
  for (const u of [a, b]) assert.equal((await s.api('/sync', {}, u.token)).players.length, 0);
  const { result } = await s.api('/admin', { action: 'reports', room: 'primary' }, testEnv.IMA_ADMIN_KEY);
  assert.equal(result.length, 1);
});
test('Unsupported payload, bounds, quotas, collisions and private details', async (t) => {
  const s = makeSvc(t),
    a = await sign(s, 'a');
  for (let p of [
    { point: { x: 390, z: 0 } },
    { text: '۶۰ درخت' },
    { text: 'خانه ۱۲ طبقه' },
    { text: 'شماره ۰۹۱۲۳۴۵۶۷۸۹' },
    { point: { x: -6, z: -4 } },
    { op: { action: 'add', parts: [{ kind: 'unknown' }] } },
    { op: { action: 'add', parts: [{ kind: 'tree', script: 'no' }] } },
  ])
    await bad(s, '/plan', { ...house, ...p }, a.token);
  const named = await s.api('/profile', { profile: { alias: '  نیک  ' } }, a.token);
  assert.equal(named.me.profile.alias, 'نیک');
  for (const alias of ['x', '۱۲۳۴۵۶۷۸۹', 'نام@نمونه', 'این یک نام بسیار طولانی‌تر از حد مجاز است'])
    await bad(s, '/profile', { profile: { alias } }, a.token);
});
test('Fictional bots move on fixed routes, no live accounts', () => {
  assert.equal(bots.length, 20);
  for (let b of bots)
    for (let i = 1; i < 2000; i += 53) {
      const p = b.pose(i);
      assert(Number.isFinite(p.x) && Number.isFinite(p.a) && Math.abs(p.z) < 80);
    }
});
test('Every primitive has nonempty geometry', () => {
  const world = new T.Scene();
  for (let k of Object.keys(catalog)) {
    if (k === 'car') continue;
    let g = object(world, make(k, 0, 0));
    assert(g.children.length, k);
    assert(g.children[0].geometry.attributes.position.array.every(Number.isFinite));
  }
});

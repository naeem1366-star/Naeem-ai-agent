import { test } from 'node:test';
import assert from 'node:assert/strict';
import { service } from '../server/service.mjs';
import { parse } from '../server/planner.mjs';
import { starter } from '../shared/city.js';
test('Copy a challenge as local editable goals, leave the creator untouched', async (t) => {
  const s = service({ IMA_DB: ':memory:' });
  t.after(() => s.close());
  const a = await s.api('/join', {}, ''),
    b = await s.api('/join', {}, '');
  const p = await s.api(
    '/plan',
    {
      plot: 1,
      version: 0,
      text: '۳ ستاره و یک سیبل به ترتیب در ۸۰ ثانیه',
      point: { x: 5, z: 0 },
      strict: false,
    },
    a.token,
  );
  const mine = await s.api('/commit', { plot: 1, version: 0, ticket: p.ticket }, a.token);
  assert.ok(mine.atlas.lots[0].playable);
  const copy = await s.api('/plan', { plot: 2, version: 0, remix: 1 }, b.token);
  assert.equal(copy.changed.length, 4);
  assert.equal(copy.bp.rule.seconds, 80);
  assert(copy.bp.rule.ordered);
  assert(!copy.changed.some((k) => p.changed.includes(k)));
  await s.api('/commit', { plot: 2, version: 0, ticket: copy.ticket }, b.token);
  const rotate = await s.api(
    '/plan',
    {
      plot: 2,
      version: 1,
      selected: copy.changed[0],
      point: { x: 1, z: 1 },
      op: { action: 'edit', parts: [{ color: 'purple' }] },
    },
    b.token,
  );
  const after = await s.api('/commit', { plot: 2, version: 1, ticket: rotate.ticket }, b.token);
  assert.equal(after.me.bp.items.at(-4).color, 'purple');
  const original = await s.api('/sync', {}, a.token);
  assert.deepEqual(original.me.bp, p.bp);
});
test('Local edits preserve meaning of relative changes and roof details', () => {
  let house = starter(1).items[0];
  assert.equal(parse('یه طبقه اضافه کن', house).parts[0].levels, 3);
  assert.equal(parse('سقف رو بنفش کن', house).parts[0].roof, 'purple');
  let draft = parse('خونه سه‌طبقه با سقف شیروانی زرد').parts[0];
  assert.equal(draft.roof, 'gold');
  assert.equal(draft.levels, 3);
});

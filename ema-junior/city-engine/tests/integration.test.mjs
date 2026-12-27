import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { launch } from '../server/main.mjs';
import { cityLink } from '../integration/bridge.mjs';
async function live(t, s) {
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  t.after(() => {
    s.closeAllConnections();
    s.close();
  });
  return `http://127.0.0.1:${s.address().port}`;
}
const post = (origin, path, body, auth) =>
  fetch(origin + '/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: JSON.stringify(body),
  });
const appEnv = () => ({ IMA_MODE: 'app', IMA_APP_KEY: randomBytes(32).toString('hex'), IMA_DB: ':memory:' });
async function login(env, member, more = {}) {
  const url = new URL(await cityLink({ member, ...more }, env));
  const { ticket } = Object.fromEntries(new URLSearchParams(url.hash.slice(1)));
  assert(ticket);
  let log = await post(url.origin, 'join', { ticket });
  assert.equal(log.status, 200);
  return log.json();
}
test('External app bridge, HTTP sessions, position, persona, chat and real shared gameplay blueprint', async (t) => {
  const env = appEnv(),
    origin = (env.IMA_PUBLIC_ORIGIN = await live(t, launch(env)));
  const A = await login(env, 'first', { canChat: true }),
    B = await login(env, 'second', { canChat: true });
  const pos = { x: -1, z: 49, y: 0, a: 3.14, car: false, speed: 4 };
  await post(origin, 'sync', { pos }, A.token);
  await post(origin, 'say', { line: 0 }, A.token);
  await post(origin, 'profile', { profile: { alias: 'آراد', hair: 'curls', role: 'artist' } }, A.token);
  const bp = await (
    await post(
      origin,
      'plan',
      { text: 'چالش ۴ ستاره و ۲ سیبل در ۶۰ ثانیه', point: { x: 6, z: 0 }, plot: A.me.id, version: 0 },
      A.token,
    )
  ).json();
  assert.equal(bp.engine, 'local');
  const saved = await post(origin, 'commit', { plot: 1, version: 0, ticket: bp.ticket }, A.token);
  assert(saved.ok);
  const view = await (await post(origin, 'sync', { epoch: B.epoch }, B.token)).json();
  assert.equal(view.players.length, 1);
  assert.equal(view.players[0].speech.line, 0);
  assert.equal(view.players[0].z, 49);
  assert.equal(view.atlas.lots[0].profile.role, 'artist');
  assert.equal(view.atlas.lots[0].profile.alias, 'آراد');
  const { designs } = await (await post(origin, 'lots', { ids: [1] }, B.token)).json();
  assert.equal(designs[0].bp.rule.seconds, 60);
  assert.equal(designs[0].bp.items.filter((o) => o.kind === 'target').length, 2);
  assert.equal((await login(env, 'first')).me.version, 1);
});
test('Text model adapter with consent, private input minimization and local fallback', async (t) => {
  let requests = [];
  const model = await live(
    t,
    createServer(async (req, res) => {
      let raw = '';
      for await (const c of req) raw += c;
      requests.push(JSON.parse(raw));
      const plan =
        requests.length === 1
          ? { action: 'add', parts: [{ kind: 'castle', roof: 'pink' }] }
          : { action: 'add', parts: [{ kind: 'invalid' }] };
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(plan) } }] }));
    }),
  );
  const env = { ...appEnv(), IMA_AI_URL: model + '/v1/chat/completions', IMA_AI_MODEL: 'local-fixture' };
  const origin = (env.IMA_PUBLIC_ORIGIN = await live(t, launch(env))),
    yes = await login(env, 'opaqueABC', { allowAI: true }),
    no = await login(env, 'opaqueXYZ', { allowAI: false });
  const q = { point: { x: 6, z: 0 }, text: 'یک خانهٔ آبی', version: 0 };
  for (const [session, engine] of [
    [no, 'local'],
    [yes, 'ai'],
    [yes, 'fallback'],
  ]) {
    const plan = await (await post(origin, 'plan', { ...q, plot: session.me.id }, session.token)).json();
    assert.equal(plan.engine, engine);
    if (engine === 'ai') assert.equal(plan.bp.items.at(-1).kind, 'castle');
  }
  assert.equal(requests.length, 2);
  assert.deepEqual(JSON.parse(requests[0].messages[1].content), { text: q.text, selected: null });
});

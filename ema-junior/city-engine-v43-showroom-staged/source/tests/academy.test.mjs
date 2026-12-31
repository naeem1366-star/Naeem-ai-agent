import test from 'node:test';
import assert from 'node:assert/strict';
import { service } from '../server/service.mjs';
import { randomUUID } from 'node:crypto';
import { board, ideas } from '../server/curriculum.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { stopAt } from '../shared/district.js';
const uuid = randomUUID;
const env = {
  IMA_MODE: 'app',
  IMA_DB: ':memory:',
  IMA_LIFE: 4,
  IMA_ACADEMY: '1',
  IMA_APP_KEY: 'a'.repeat(45),
  IMA_REVIEW_KEY: 'r'.repeat(48),
  IMA_OWNER_ID: 'head',
  IMA_SETTLEMENT_KEY: 's'.repeat(52),
  IMA_FAMILY_KEY: 'p'.repeat(47),
};
const note =
  'سنگ‌های رودخانه در برخورد با هم و با حرکت آب به مرور گرد می‌شوند و لبه‌های تیز آن‌ها ساییده می‌شود. من دو سنگ صاف و زبر را از روی تصویر مقایسه کردم.';
function setup(t, opts = {}) {
  const serviceNow = service({ ...env, ...opts }),
    api = serviceNow.api;
  let open = true;
  const close = () => {
    if (open) serviceNow.close();
    open = false;
  };
  t.after(close);
  async function login(member = 'child', extra = {}) {
    const tix = await api(
      '/launch',
      {
        room: 'one',
        member,
        family: 'parent',
        canTrade: true,
        canResearch: true,
        canPhoto: true,
        canPublish: true,
        ...extra,
      },
      env.IMA_APP_KEY,
    );
    const { token } = await api('/join', { ticket: tix.ticket });
    const cmd = (action, data = {}, key = uuid()) =>
      api('/academy', action === 'state' ? { action } : { action, data, key }, token);
    const life = (action = 'state', data = {}, key = uuid()) =>
      api('/life', action === 'state' ? { action } : { action, data, key }, token);
    const start = async (slot) => {
      const d = await cmd('state');
      return (await cmd('start', { day: d.day, slot })).mine.find((v) => v.slot === slot && v.day === d.day)
        .id;
    };
    return { token, cmd, life, start, read: () => cmd('state') };
  }
  async function owner(room = 'one') {
    const { ticket } = await api('/desk-launch', { room, owner: 'head' }, env.IMA_REVIEW_KEY);
    const { token } = await api('/desk', { action: 'open', ticket });
    return (action, data = {}) => api('/desk', { action, ...data }, token);
  }
  const buy = (receipt = uuid(), sku = 'small') =>
    api('/settle', { room: 'one', member: 'child', receipt, sku }, env.IMA_SETTLEMENT_KEY);
  return { api, login, owner, buy, close };
}
const yes = (id) => ({ id, key: uuid(), approve: true, reply: 0 });
const message = (id, body = note) => ({ id, body, opt: true, source: 1 });
const dbfile = (t) => {
  const d = mkdtempSync(join(tmpdir(), 'academy-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return join(d, 'city.sqlite');
};
test('Rotating curriculum has 20 distinct research cards and accessible physical alternatives', () => {
  for (let day = 20000; day < 20100; day++) {
    const a = board(day);
    assert.equal(a.length, 23);
    assert.equal(new Set(a.map((x) => x.title)).size, 23);
    assert.equal(a.filter((x) => x.group === 5).length, 3);
    assert.ok(!a.slice(0, 20).some((x) => board(day + 1).some((y) => y.title === x.title)));
  }
});
test('Study review, double decisions, distinct publication, withdrawal and isolation', async (t) => {
  const { login, owner, api } = setup(t),
    a = await login(),
    b = await login('b'),
    c = await login('c', { room: 'two' }),
    m = await owner();
  const id = await a.start(2);
  const payload = message(id);
  await a.cmd('save', { id, body: note });
  assert.equal((await a.read()).mine[0].note, note);
  await assert.rejects(b.cmd('send', payload));
  await assert.rejects(a.cmd('send', { ...payload, pay: 300 }));
  await a.cmd('send', payload);
  assert.equal((await a.life()).pocket, 1);
  assert.equal((await b.read()).mine.length, 0);
  assert.ok(!JSON.stringify(await api('/sync', {}, b.token)).includes(note));
  assert.equal((await m('list')).total, 1);
  await assert.rejects((await owner('two'))('read', { id }));
  await assert.rejects(m('publish', { id, checked: true, excerpt: note, key: uuid() }));
  const d = yes(id);
  const results = await Promise.allSettled([m('review', d), m('review', yes(id))]);
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
  assert.ok((await m('review', d)).duplicate);
  assert.equal((await a.life()).pocket, 11);
  assert.equal((await b.read()).library.length, 0);
  await m('publish', { id, key: uuid(), excerpt: note, checked: true });
  assert.equal((await b.read()).library[0].excerpt, note);
  assert.equal((await c.read()).library.length, 0);
  await a.cmd('withdraw', { id });
  assert.equal((await b.read()).library.length, 0);
  assert.equal((await a.life()).pocket, 10);
});
test('No credit on rejection, no room role switch, no public submission', async (t) => {
  const { login, owner, api } = setup(t),
    a = await login(),
    m = await owner();
  const id = await a.start(1);
  await assert.rejects(api('/desk', { action: 'list' }, a.token));
  await assert.rejects(api('/desk-launch', { room: 'one', owner: 'other' }, env.IMA_REVIEW_KEY));
  await a.cmd('send', message(id));
  await m('review', { id, key: uuid(), approve: false, reply: 2 });
  assert.equal((await a.life()).pocket, 1);
  await assert.rejects(m('review', yes(id)));
  const b = await login('view', { canResearch: false });
  await assert.rejects(b.start(3));
  const guest = setup(t, { IMA_MODE: 'demo' });
  const { token } = await guest.api('/join', {});
  await assert.rejects(guest.api('/academy', { action: 'start' }, token));
});
test('First account gets one starter credit, authorized settlement posted once, spending atomic, gift and old report off', async (t) => {
  const { login, api, buy } = setup(t),
    a = await login(),
    b = await login('b');
  const receipt = uuid();
  const v = await a.life();
  assert.equal(v.pocket, 1);
  await assert.rejects(a.life('upgrade', { rank: 2 }));
  await assert.rejects(api('/settle', { room: 'one', member: 'child', sku: 'large', receipt }, a.token));
  await buy(receipt);
  assert.ok((await buy(receipt)).duplicate);
  await assert.rejects(buy(receipt, 'large'));
  assert.equal((await a.life()).bought, 50);
  await assert.rejects(a.life('gift', { to: 2, amount: 5 }));
  await assert.rejects(a.life('report', { day: v.day, task: v.list[0], report: 1 }));
  await assert.rejects(a.life('request', { job: 'post', fee: 2 }));
  await a.life('upgrade', { rank: 2 });
  const k = uuid();
  await a.life('expand', { capacity: v.profile.capacity }, k);
  await a.life('expand', { capacity: v.profile.capacity }, k);
  assert.equal((await a.life()).pocket, 36);
  assert.equal((await b.life()).pocket, 1);
});
test('Sport requires server elapsed time, witness cannot credit, no publication', async (t) => {
  const file = dbfile(t),
    { api, login, owner } = setup(t, { IMA_DB: file }),
    a = await login(),
    m = await owner(),
    id = await a.start(20);
  const body = {
    id,
    opt: false,
    source: 4,
    body: 'امروز در خانه کنار بزرگ‌ترها با آرامش تمرین کردم و چند بار استراحت کردم.',
  };
  await assert.rejects(a.cmd('send', body));
  const db = new DatabaseSync(file);
  db.prepare('update ac_work set opened=opened-700000 where id=?').run(id);
  db.close();
  await assert.rejects(a.cmd('send', { ...body, opt: true }));
  await a.cmd('send', body);
  const { ticket } = await api(
    '/family-launch',
    { room: 'one', member: 'child', family: 'parent' },
    env.IMA_FAMILY_KEY,
  );
  const family = await api('/family', { action: 'open', ticket });
  await assert.rejects(api('/family', { action: 'review', ...yes(id) }, family.token));
  await api('/family', { action: 'witness', id }, family.token);
  assert.equal((await a.life()).pocket, 1);
  assert.ok((await m('read', { id })).witnessed);
  await m('review', yes(id));
  assert.ok((await a.life()).pocket >= 10);
  await assert.rejects(m('publish', { id, key: uuid(), checked: true, excerpt: note }));
});
test('Normalized evidence private; duplicate and invalid rejected; delete immediately on review', async (t) => {
  const { login, owner } = setup(t);
  const a = await login(),
    m = await owner(),
    id = await a.start(2);
  const photo = (
    await sharp({ create: { width: 120, height: 80, channels: 3, background: '#aa5522' } })
      .jpeg()
      .withMetadata()
      .toBuffer()
  ).toString('base64');
  await assert.rejects(a.cmd('send', { ...message(id), photo: 'abc' }));
  await a.cmd('send', { ...message(id), photo });
  const view = await m('photo', { id });
  assert.equal((await sharp(Buffer.from(view.jpeg, 'base64')).metadata()).exif, undefined);
  const second = await a.start(1);
  await assert.rejects(a.cmd('send', { ...message(second, note + ' نمونهٔ دیگری پیدا کردم.'), photo }));
  await m('review', yes(id));
  await assert.rejects(m('photo', { id }));
});
test('Legacy accounts retain balance, scholar drafts and progress survive restart', async (t) => {
  const file = dbfile(t);
  const old = setup(t, { IMA_DB: file, IMA_ACADEMY: '0', IMA_START_CREDITS: 80 });
  const first = await old.login();
  assert.equal((await first.life()).pocket, 80);
  old.close();
  const newer = setup(t, { IMA_DB: file }),
    a = await newer.login();
  const id = await a.start(0);
  await a.cmd('save', { id, body: note });
  assert.equal((await a.life()).pocket, 80);
  newer.close();
  const b = await setup(t, { IMA_DB: file }).login();
  assert.equal((await b.read()).mine[0].note, note);
  assert.equal((await b.life()).pocket, 80);
});
test('No job salary in school mode; starter credit remains and item is delivered', async (t) => {
  const a = await setup(t).login();
  await a.life('begin', { job: 'post' });
  for (let step = 0; step < 3; step++) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    await a.life('checkpoint', { step, ...stopAt('post', step) });
  }
  const p = await a.life('answer', { answer: 2 });
  assert.equal(p.pocket, 1);
  assert.equal(p.profile.bag[2], 1);
});
test('Model adapter validates response and receives no student content', async () => {
  const items = board(20000)
    .slice(0, 20)
    .map(({ title, prompt }) => ({ title, prompt }));
  const env = { IMA_TOPIC_URL: 'https://example.org/test', IMA_TOPIC_KEY: 'mock', IMA_TOPIC_MODEL: 'lab' };
  const mock = async (url, opts) => {
    assert.ok(!opts.body.includes(note));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ items }) } }] });
  };
  assert.equal((await ideas(20001, env, mock)).length, 20);
  items[4].title = 'https://example.org';
  await assert.rejects(ideas(20001, env, mock));
});
test('No sharing without child permission; daily limit and text reuse', async (t) => {
  const { login, owner } = setup(t),
    a = await login(),
    m = await owner();
  const first = await a.start(3);
  await a.cmd('send', { ...message(first), opt: false });
  await m('review', yes(first));
  await assert.rejects(m('publish', { id: first, key: uuid(), excerpt: note, checked: true }));
  const second = await a.start(4);
  await assert.rejects(a.cmd('send', message(second)));
  await a.cmd('send', message(second, note + ' مطلب دوم'));
  await a.cmd('send', message(await a.start(5), note + ' مطلب سوم'));
  await assert.rejects(a.cmd('send', message(await a.start(6), note + ' مطلب چهارم')));
});
test('Consent revoked on next verified sign-in; paid award retained and article removed', async (t) => {
  const { login, owner } = setup(t);
  const a = await login(),
    id = await a.start(0),
    m = await owner();
  await a.cmd('send', message(id));
  await m('review', yes(id));
  await m('publish', { id, checked: true, excerpt: note, key: uuid() });
  const b = await login('child', { canPublish: false });
  await assert.rejects(a.read());
  assert.equal((await b.read()).library.length, 0);
  assert.equal((await b.life()).pocket, 11);
});
test('Expired photo removed on restart; no previous family report passes to a new guardian', async (t) => {
  const file = dbfile(t),
    first = setup(t, { IMA_DB: file }),
    a = await first.login(),
    id = await a.start(1);
  const pic = (
    await sharp({ create: { width: 100, height: 100, channels: 3, background: '#0055ff' } })
      .jpeg()
      .toBuffer()
  ).toString('base64');
  await a.cmd('send', { ...message(id), photo: pic });
  const work = await a.start(20);
  let db = new DatabaseSync(file);
  db.prepare('UPDATE ac_work SET opened=opened-900000 WHERE id=?').run(work);
  db.exec('UPDATE ac_evidence SET expires=1');
  db.close();
  await a.cmd('send', {
    id: work,
    source: 4,
    body: 'با خانواده چند دقیقه حرکت کردم و تجربه خوبی داشتم.',
    opt: false,
  });
  first.close();
  const newer = setup(t, { IMA_DB: file }),
    mgr = await newer.owner();
  await assert.rejects(mgr('photo', { id }));
  await newer.login('child', { family: 'other' });
  const { ticket } = await newer.api(
    '/family-launch',
    { room: 'one', member: 'child', family: 'other' },
    env.IMA_FAMILY_KEY,
  );
  const f = await newer.api('/family', { action: 'open', ticket });
  assert.equal(f.items.length, 0);
  await assert.rejects(newer.api('/family', { action: 'witness', id: work }, f.token));
});
test('Only owner can set tomorrow reward; no operation can change the current day', async (t) => {
  const { login, owner, api } = setup(t),
    a = await login(),
    m = await owner(),
    { day, items } = await a.read();
  const msg = { day: day + 1, slot: 3, pay: 50 };
  await assert.rejects(m('reward', { ...msg, day }));
  await assert.rejects(m('reward', { ...msg, pay: 999 }));
  await assert.rejects(api('/desk', { action: 'reward', ...msg }, a.token));
  await m('reward', msg);
  assert.equal((await m('list')).tomorrow[3].pay, 50);
  assert.equal((await a.read()).items[3].pay, items[3].pay);
});
test('One-time principal passes, separate queue and automatic topic job; proposed words require review', async (t) => {
  const original = globalThis.fetch;
  let n = 0;
  const items = board(20100)
    .slice(0, 20)
    .map(({ title, prompt }) => ({ title, prompt }));
  globalThis.fetch = async () => {
    n++;
    return Response.json({ choices: [{ message: { content: JSON.stringify({ items }) } }] });
  };
  t.after(() => {
    globalThis.fetch = original;
  });
  const scheduled = 'j'.repeat(40),
    { api, owner } = setup(t, {
      IMA_TOPIC_JOB_KEY: scheduled,
      IMA_TOPIC_URL: 'https://example.org/test',
      IMA_TOPIC_MODEL: 'mock',
      IMA_TOPIC_KEY: 'model',
    });
  const { ticket } = await api('/desk-launch', { room: 'one', owner: 'head' }, env.IMA_REVIEW_KEY);
  await api('/desk', { action: 'open', ticket });
  await assert.rejects(api('/desk', { action: 'open', ticket }));
  await assert.rejects(api('/desk-launch', { room: 'one', owner: 'head' }, scheduled));
  await api('/suggest', { room: 'one' }, scheduled);
  await api('/suggest', { room: 'one' }, scheduled);
  assert.equal(n, 1);
  const m = await owner(),
    page = await m('list');
  assert.equal(page.ideas.length, 20);
  assert.ok(!page.tomorrow[0].custom);
  await m('topic', { day: page.day + 1, slot: 0, accept: true });
  assert.ok((await m('list')).tomorrow[0].custom);
});

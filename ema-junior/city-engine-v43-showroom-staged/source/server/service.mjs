import { fresh, onPitch, kick, evolve } from '../shared/field.js';
import { deskRouter } from './desk.mjs';
import { economy } from './economy.mjs';
import { randomUUID, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { store } from './storage.mjs';
import { planner } from './planner.mjs';
import { check, number, shape, looks, validate, transform } from './rules.mjs';
import { phrases, center, CAP, STEP, grid, challenges } from '../shared/city.js';
const rand = () => randomBytes(32).toString('base64url');
const digest = (s) => createHash('sha256').update(s).digest();
const safeKey = (s, actual) => actual && actual.length >= 32 && timingSafeEqual(digest(s), digest(actual));
const code = (x) => typeof x === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(x);
const seconds = (n) => n * 1000;
function gate(pool, key, max, t = 60000) {
  const now = Date.now();
  let b = pool.get(key);
  if (!b || now >= b.expires) {
    b = { hits: 0, expires: now + t };
    pool.set(key, b);
  }
  check(++b.hits <= max, 'کمی صبر کن و دوباره امتحان کن.', 429);
}
export function service(env = {}) {
  const onlyApp = env.IMA_MODE === 'app';
  check(!env.IMA_MODE || ['app', 'demo'].includes(env.IMA_MODE), 'Invalid mode');
  if (onlyApp) check(env.IMA_APP_KEY?.length >= 32, 'Set IMA_APP_KEY (32+ characters)');
  const stage = Number(env.IMA_LIFE ?? (onlyApp ? 0 : 4));
  check(Number.isInteger(stage) && stage >= 0 && stage <= 4, 'IMA_LIFE: 0..4');
  if (env.IMA_FAMILY_KEY)
    check(
      env.IMA_FAMILY_KEY.length >= 32 && ![env.IMA_APP_KEY, env.IMA_ADMIN_KEY].includes(env.IMA_FAMILY_KEY),
      'Use a separate family secret',
    );
  const strict = env.IMA_ACADEMY === '1';
  if (strict) {
    check(stage >= 2 && !env.IMA_ECONOMY, 'Academy requires IMA_LIFE=2..4 and legacy economy off');
    if (onlyApp) {
      check(
        code(env.IMA_OWNER_ID) && env.IMA_REVIEW_KEY?.length >= 32,
        'Set owner and separate reviewer key',
      );
      const keys = [
        env.IMA_APP_KEY,
        env.IMA_FAMILY_KEY,
        env.IMA_REVIEW_KEY,
        env.IMA_SETTLEMENT_KEY,
        env.IMA_TOPIC_JOB_KEY,
        env.IMA_ADMIN_KEY,
      ].filter(Boolean);
      check(
        keys.every((x) => x.length >= 32) && new Set(keys).size === keys.length,
        'Independent server credentials required',
      );
    }
  }
  const adultTickets = new Map(),
    adults = new Map();
  const db = store(env.IMA_DB || 'data/ima.sqlite', stage, strict, Number(env.IMA_START_CREDITS ?? 1)),
    money = economy(env),
    ai = planner(env),
    tokens = new Map(),
    tickets = new Map(),
    rates = new Map(),
    fields = new Map();
  const desk = strict
    ? deskRouter({ env, school: db.life.school, onlyApp, gate, safeKey, code, cleanSession: get })
    : null;
  function field(room, now) {
    if (!fields.has(room)) fields.set(room, fresh(now));
    return evolve(fields.get(room), now);
  }
  const roomKey = (s) => s.room + '#' + s.id;
  const permit = (s) => ({ build: s.build && !db.lock(s.room), chat: s.chat, ai: s.ai && ai.active });
  function clean() {
    const t = Date.now();
    for (const [r, v] of fields) if (t - v.at > 300000) fields.delete(r);
    for (const m of [tokens, tickets, rates, adultTickets, adults])
      for (const [k, v] of m) if (v.expires <= t) m.delete(k);
  }
  const timer = setInterval(() => {
    clean();
    desk?.clean();
  }, 30000);
  timer.unref();
  function get(s) {
    check(
      s && tokens.get(s.token) === s && s.expires > Date.now(),
      'ورود منقضی شد؛ از برنامه دوباره وارد شو.',
      401,
    );
    const a = db.row(s.room, s.id);
    check(a && !a.banned, 'دسترسی متوقف است.', 403);
    return a;
  }
  function issue(who) {
    clean();
    check(tokens.size < 512, 'سرور شلوغ است.', 503);
    const { room, subject } = who;
    const u = db.join(room, subject),
      id = u.id;
    const { x, z } = center(id);
    const session = {
      ...who,
      token: rand(),
      id,
      expires: Date.now() + seconds(4 * 3600),
      last: Date.now(),
      pos: { x: x + 0.5, z: z + 6, y: 0, a: 0, car: false, speed: 0 },
      draft: null,
    };
    if (onlyApp) for (const [k, v] of tokens) if (v.room === room && v.id === id) tokens.delete(k);
    db.life?.enroll(session);
    tokens.set(session.token, session);
    return session;
  }
  function snapshot(s, rev) {
    const now = Date.now(),
      r = s.room,
      epoch = db.epoch(r),
      blocks = db.blocks(r, s.id);
    const players = [];
    for (const v of tokens.values())
      if (
        v !== s &&
        v.room === r &&
        v.id !== s.id &&
        !blocks.has(v.id) &&
        v.expires > now &&
        now - v.last < 11500
      ) {
        players.push({
          id: v.id,
          ...v.pos,
          ...(s.chat && v.chat && v.speech && now - v.speech.time < 7000 ? { speech: v.speech } : {}),
        });
      }
    return {
      now,
      players,
      epoch,
      ...(onPitch(s.pos) ? { ball: { ...field(r, now) } } : {}),
      permissions: { ...permit(s), economy: !!money, life: stage, academy: strict },
      ...(stage && epoch !== rev ? { city: db.life.world(r) } : {}),
      ...(epoch === rev ? {} : { atlas: db.atlas(r, s.id), me: db.mine(r, s.id) }),
    };
  }
  function init(s) {
    return { token: s.token, book: db.journey.read(s), mode: onlyApp ? 'app' : 'demo', ...snapshot(s, -1) };
  }
  async function api(path, b, auth, peer = 'local') {
    check(b && typeof b === 'object' && !Array.isArray(b));
    if (['/desk-launch', '/desk', '/settle', '/suggest'].includes(path)) {
      check(desk, 'غیرفعال', 403);
      return desk.manage(path, b, auth);
    }
    if (path === '/family-launch') {
      check(onlyApp && stage && safeKey(auth, env.IMA_FAMILY_KEY), 'مجوز خانواده لازم است.', 403);
      shape(b, ['room', 'member', 'family']);
      check(code(b.room) && code(b.member) && code(b.family));
      clean();
      check(adultTickets.size < 500, 'کمی بعد تلاش کن.', 429);
      const child = db.life.guardian(
        'app_' + b.room,
        digest(b.room + '|' + b.member).toString('hex'),
        b.family,
      );
      const ticket = rand();
      adultTickets.set(ticket, { ...child, expires: Date.now() + 60000 });
      return { ticket, expiresIn: 60 };
    }
    if (path === '/family') {
      check(onlyApp && stage, 'خانواده غیرفعال است.', 403);
      if (b.action === 'open') {
        shape(b, ['action', 'ticket']);
        check(code(b.ticket));
        const who = adultTickets.get(b.ticket);
        adultTickets.delete(b.ticket);
        check(who?.expires > Date.now(), 'مجوز معتبر نیست.', 401);
        const token = rand();
        const result = db.life.review(who, { action: 'list' });
        adults.set(token, { ...who, expires: Date.now() + 900000 });
        return { ...result, token };
      }
      const who = adults.get(auth);
      check(who?.expires > Date.now(), 'از اپ خانواده دوباره وارد شوید.', 401);
      if (b.action === 'logout') {
        adults.delete(auth);
        return { ok: true };
      }
      gate(rates, 'family:' + roomKey(who), 60);
      return db.life.review(who, b);
    }
    if (path === '/launch') {
      check(onlyApp && safeKey(auth, env.IMA_APP_KEY), 'Backend authorization required.', 403);
      shape(b, [
        'room',
        'member',
        'canBuild',
        'canChat',
        'allowAI',
        'family',
        'canTrade',
        'ageBand',
        'canResearch',
        'canPhoto',
        'canPublish',
      ]);
      check(b.ageBand === undefined || [10, 13].includes(b.ageBand));
      check(b.canTrade === undefined || typeof b.canTrade === 'boolean');
      check(b.family === undefined || code(b.family));
      check(code(b.room) && code(b.member), 'Use stable opaque member and room IDs.');
      for (const k of ['canBuild', 'canChat', 'allowAI', 'canResearch', 'canPhoto', 'canPublish'])
        check(b[k] === undefined || typeof b[k] === 'boolean');
      clean();
      check(tickets.size < 2048, 'Too many pending launches.', 429);
      const ticket = rand();
      tickets.set(ticket, {
        family: b.family,
        canResearch: strict && b.canResearch === true,
        canPhoto: strict && b.canResearch === true && b.canPhoto === true,
        canPublish: strict && b.canResearch === true && b.canPublish === true,
        trade: b.canTrade === true,
        ageBand: b.ageBand,
        room: 'app_' + b.room,
        subject: digest(b.room + '|' + b.member).toString('hex'),
        build: b.canBuild !== false,
        chat: b.canChat === true,
        ai: b.allowAI === true,
        expires: Date.now() + 60000,
      });
      return { ticket, expiresIn: 60 };
    }
    if (path === '/admin') {
      check(safeKey(auth, env.IMA_ADMIN_KEY), 'Admin authorization required.', 403);
      check(!onlyApp || code(b.room));
      const r = onlyApp ? 'app_' + b.room : 'demo';
      const result = db.admin(r, b);
      if (b.action === 'ban' && b.on)
        for (const [k, s] of tokens) if (s.room === r && s.id === b.id) tokens.delete(k);
      return { result };
    }
    if (path === '/join') {
      shape(b, ['ticket']);
      if (b.ticket !== undefined) {
        check(onlyApp && code(b.ticket));
        const ticket = tickets.get(b.ticket);
        tickets.delete(b.ticket);
        check(ticket?.expires > Date.now(), 'مجوز ورود استفاده شده یا منقضی است.', 401);
        return init(issue(ticket));
      }
      if (auth) {
        const s = tokens.get(auth);
        get(s);
        s.last = Date.now();
        return init(s);
      }
      check(!onlyApp, 'از حساب خودت در برنامه وارد ایما جونیور شو.', 401);
      gate(rates, 'join:' + peer, 30);
      return init(
        issue({
          room: 'demo',
          subject: rand(),
          trade: true,
          build: true,
          chat: true,
          ai: env.IMA_DEMO_AI === '1',
        }),
      );
    }
    const s = tokens.get(auth),
      a = get(s),
      { room: r, id } = s;
    gate(rates, 'req:' + roomKey(s), 750);
    const walletIdentity = () => ({
      room: r,
      subject: s.subject,
      plot: id,
      alias: JSON.parse(a.look).alias,
      verified: onlyApp,
      family: s.family,
      canBuild: permit(s).build,
      blocks: [...db.blocks(r, id)],
      mine: () => db.mine(r, id),
    });
    if (path === '/garage') {
      check(db.life?.motors, 'نمایشگاه فعال نیست.', 403);
      gate(rates, 'motors:' + roomKey(s), 60);
      const garage = db.life.motors.act(s, b);
      return { ...snapshot(s, -1), garage };
    }
    if (path === '/academy') {
      check(desk, 'مدرسه فعال نیست.', 403);
      return desk.child(s, b);
    }
    if (path === '/life') {
      check(stage, 'زندگی شهری در این سرور فعال نیست.', 403);
      gate(rates, 'life:' + roomKey(s), 90);
      return db.life.act(s, b);
    }
    if (path === '/economy') {
      check(money, 'اقتصاد آزمایشی روی این سرور فعال نیست.', 503);
      gate(rates, 'economy:' + roomKey(s), 80);
      check(!['readLicense', 'installed', 'readBackup'].includes(b.action), 'فقط از کارگاه.', 403);
      return money.run(walletIdentity(), b);
    }
    if (path === '/logout') {
      tokens.delete(s.token);
      return { ok: true };
    }
    if (path === '/sync' || path === '/journey' || path === '/kick') {
      if (b.pos) {
        const { x, z, y, a, car, speed } = shape(b.pos, ['x', 'z', 'y', 'a', 'car', 'speed']);
        const limit = STEP * (Math.ceil(Math.sqrt(CAP + 4) / 2) + 1);
        check(
          [x, z, y, a, speed].every(Number.isFinite) &&
            typeof car === 'boolean' &&
            Math.max(Math.abs(x), Math.abs(z)) <= limit &&
            y >= -1 &&
            y <= 10 &&
            Math.abs(a) <= 1e6 &&
            Math.abs(speed) <= 32,
        );
        s.pos = { x, z, y, a, car, speed };
      }
      s.last = Date.now();
      if (path === '/kick') {
        shape(b, ['pos', 'yaw']);
        gate(rates, 'kick:' + roomKey(s), 3, 1200);
        const now = Date.now(),
          ball = field(r, now);
        check(kick(ball, s.pos, b.yaw, now), 'برای شوت، پیاده به توپ نزدیک شو.');
        return { ball: { ...ball } };
      }
      if (path === '/journey') {
        gate(rates, 'journey:' + roomKey(s), 100);
        return db.journey.act(s, b);
      }
      return snapshot(s, b.epoch);
    }
    if (path === '/lots') {
      check(Array.isArray(b.ids) && b.ids.length <= 14);
      const designs = [];
      for (const i of new Set(b.ids)) {
        number(i, 1, CAP);
        const p = db.row(r, i);
        if (p && !p.banned) {
          const { bp, version } = db.mine(r, i);
          designs.push({ id: i, bp, version });
        }
      }
      return { designs };
    }
    gate(rates, 'edit:' + roomKey(s), 100);
    if (path === '/profile') {
      shape(b, ['profile']);
      const p = looks({ ...JSON.parse(a.look), ...db.life?.motors?.active(r, id) }, b.profile);
      if (!db.life?.motors) check(['sport', 'sedan', 'suv'].includes(p.car), 'نمایشگاه فعال نیست.', 403);
      db.dress(r, id, p);
      return snapshot(s, -1);
    }
    if (path === '/say') {
      check(s.chat, 'گفت‌وگو غیرفعال است.', 403);
      number(b.line, 0, phrases.length - 1);
      gate(rates, 'say:' + roomKey(s), 2, 3600);
      s.speech = { line: b.line, time: Date.now() };
      return { speech: s.speech };
    }
    if (path === '/reaction') {
      if (b.kind === 'flag') gate(rates, 'reports:' + roomKey(s), 4);
      db.react(r, id, b.target, b.kind, b.on, b.reason);
      return snapshot(s, -1);
    }
    check(['/plan', '/commit', '/undo', '/redo'].includes(path), 'مسیر پیدا نشد.', 404);
    check(permit(s).build, 'ساخت در این لحظه بسته است.', 403);
    check(b.plot === id, 'تنها در زمین خودت می‌توانی بسازی.', 403);
    check(b.version === a.version, 'زمین عوض شده؛ دوباره تلاش کن.', 409);
    if (path === '/plan') {
      gate(rates, 'plan:' + roomKey(s), 36);
      shape(b, [
        'plot',
        'version',
        'text',
        'point',
        'selected',
        'op',
        'strict',
        'remix',
        'license',
        'backup',
      ]);
      check(!s.busy, 'پیش‌نمایش قبلی هنوز آماده نیست.', 409);
      s.busy = true;
      try {
        if (b.text && permit(s).ai) {
          gate(rates, 'allAI', 80);
          gate(rates, 'model:' + roomKey(s), 12);
        }
        let candidate;
        if (b.license !== undefined || b.backup !== undefined) {
          const saving = b.backup !== undefined;
          shape(b, ['plot', 'version', saving ? 'backup' : 'license']);
          check(money, 'سرویس بازارچه خاموش است.');
          const { blueprint, category } = await money.run(walletIdentity(), {
            action: saving ? 'readBackup' : 'readLicense',
            data: { id: saving ? b.backup : b.license },
          });
          const bp = validate(structuredClone(blueprint));
          for (const o of bp.items) o.id = randomUUID();
          if (['item', 'decor'].includes(category)) {
            const { id: unused, x, z, ...part } = bp.items[0];
            candidate = {
              ...transform(db.mine(r, id).bp, { action: 'add', parts: [part] }, { x: 5, z: 0 }, null, false),
              engine: 'licensedPiece',
            };
          } else
            candidate = {
              bp,
              action: 'replace',
              engine: saving ? 'backup' : 'license',
              changed: bp.items.map((v) => v.id),
              shifted: false,
            };
        } else if (b.remix !== undefined) {
          shape(b, ['plot', 'version', 'remix']);
          const source = number(b.remix, 1, CAP);
          const owner = db.row(r, source);
          check(
            source !== id && owner && !owner.banned && !db.blocks(r, id).has(source),
            'چالش این شهروند در دسترس نیست.',
            403,
          );
          const shared = db.mine(r, source).bp;
          const playable = shared.items.filter((o) => challenges.includes(o.kind));
          check(playable.length && playable.length <= 10, 'برای کپی، بازی باید ۱ تا ۱۰ هدف داشته باشد.');
          const boosts = shared.items.filter((o) => ['boost', 'pad'].includes(o.kind));
          const take = playable.concat(boosts.slice(0, 10 - playable.length));
          const parts = take.map((o) => ({
            kind: o.kind,
            color: o.color,
            scale: o.scale,
            turn: o.turn,
            dx: Math.round(o.x),
            dz: Math.round(o.z),
          }));
          candidate = {
            ...transform(
              db.mine(r, id).bp,
              { action: 'add', parts, rule: shared.rule },
              { x: 0, z: 0 },
              null,
              false,
            ),
            engine: 'remix',
          };
        } else candidate = await ai.make(db.mine(r, id).bp, b, s.ai);
        if (strict) {
          const limit = db.life.school.limit(r, id);
          check(
            candidate.bp.items.length <= limit,
            `ظرفیت فعلی ${limit} قطعه است. در «خانهٔ من» جا اضافه کن یا قطعه‌ای بردار.`,
          );
        }
        const current = get(s);
        check(current.version === a.version && permit(s).build, 'زمین تغییر کرده است.', 409);
        s.draft = {
          backup: b.backup,
          license: b.license,
          token: rand(),
          version: a.version,
          expires: Date.now() + 120000,
          bp: candidate.bp,
        };
        return { ...candidate, ticket: s.draft.token };
      } finally {
        s.busy = false;
      }
    }
    shape(b, path === '/commit' ? ['plot', 'version', 'ticket'] : ['plot', 'version']);
    if (path === '/commit')
      check(
        s.draft &&
          s.draft.version === a.version &&
          s.draft.token === b.ticket &&
          s.draft.expires > Date.now(),
        'پیش‌نمایش منقضی شده. دوباره طرح بگیر.',
        409,
      );
    const draft = s.draft;
    if (path === '/commit' && (draft.license || draft.backup)) {
      await money.run(walletIdentity(), {
        action: draft.backup ? 'readBackup' : 'readLicense',
        data: { id: draft.backup || draft.license },
      });
      check(
        get(s).version === a.version && s.draft === draft && draft.expires > Date.now() && permit(s).build,
        'زمین یا پیش‌نمایش تغییر کرد.',
        409,
      );
    }
    if (strict && path === '/commit')
      check(draft.bp.items.length <= db.life.school.limit(r, id), 'ظرفیت کافی نیست.');
    db.publish(r, id, a.version, path.slice(1), draft?.bp);
    s.draft = null;
    if (path === '/commit' && draft.license) {
      try {
        await money.run(
          { ...walletIdentity(), trustedInstall: true },
          { action: 'installed', key: randomUUID(), data: { id: draft.license } },
        );
      } catch {
        return { ...snapshot(s, -1), usageWarning: true };
      }
    }
    return snapshot(s, -1);
  }
  return {
    api,
    close() {
      clearInterval(timer);
      db.close();
      money?.close();
    },
  };
}

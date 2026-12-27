import { model } from '../shared/fleet.js';
import { opponent } from './rival.js';
import { T, Form, group, bright, vec, clamp, clear, turn, PI } from './core.js';
import { center, distance, challenges, catalog, fa, STEP, size, grid } from '../shared/city.js';
import { col } from './props.js';
const reach = { gate: 1.83, star: 1.46, target: 13 };
const paints = { bubble: 0xd399ff, paint: 0xff5d41, splash: 0x41e3ff };
export function play(S, link, ui, audio) {
  const { world, land, pos } = S;
  let turns = 0,
    boost = 0,
    vy = 0,
    air = 0,
    shot,
    clock = 0,
    challenge,
    lastPad = 0,
    lastShot = 0,
    available = '';
  const beacon = group(world),
    star = new Form().star(0, 0, -0.063, 0.55, 0.118, 0xffca15).make(beacon, 0, 0, 0, bright);
  const ring = new T.Mesh(
    new T.RingGeometry(1.03, 1.28, 32).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xffbc1b, side: T.DoubleSide }),
  );
  beacon.add(ring);
  beacon.visible = false;
  function end(info) {
    if (challenge) {
      challenge = null;
      S.rival = null;
      ui.task(null);
      beacon.visible = false;
      if (info) ui.toast(info);
    }
  }
  function tryTask(id, withBot = false) {
    if (S.onRoute) return ui.toast('اول مسیر سفر را تمام یا متوقف کن.');
    let p = land.get(id);
    if (!p || !p.items.some((o) => challenges.includes(o.kind)))
      return ui.toast('اول ستاره، دروازه یا سیبل بساز.');
    let rule = p.bp?.rule || { ordered: false, seconds: 90 };
    const list = p.items
      .filter((o) => challenges.includes(o.kind))
      .map((o) => ({ ...o, x: o.x + p.root.position.x, z: o.z + p.root.position.z }));
    challenge = {
      id,
      list,
      rule,
      total: list.length,
      until: performance.now() + rule.seconds * 1000,
      source: p.bp,
    };
    S.rival = withBot ? opponent(challenge, land.solid, turns++) : null;
    ui.offer(0);
    audio.tone('win');
    ui.toast(
      withBot
        ? 'مسابقه با ' + S.rival.bot.alias + ' · بات تمرینی'
        : rule.ordered
          ? 'هدف‌ها را به‌ترتیب بگیر'
          : 'هر هدفی را که دوست داری بگیر',
    );
  }
  function hit(obj) {
    const c = challenge;
    if (!c) return;
    c.list.splice(c.list.indexOf(obj), 1);
    audio.tone('win');
    if (c.list.length === 0) {
      end(
        (S.rival
          ? S.rival.won
            ? 'بات زودتر رسید، تو هم کاملش کردی!'
            : 'برنده شدی!'
          : 'آفرین! چالش کامل شد') +
          ' · ' +
          fa(c.total * 10) +
          ' امتیاز',
      );
      ui.reward(c.total * 10);
    }
  }
  function tools() {
    if (S.build || clock - lastShot < 0.32 || pos.car) return;
    lastShot = clock;
    audio.tone('jump');
    let start = vec(pos.x, pos.y + 1.37, pos.z),
      dest = start.clone().add(vec(-Math.sin(S.yaw) * 11, 0.55, -Math.cos(S.yaw) * 11));
    let obj;
    if (challenge) {
      const c = challenge;
      obj = (c.rule.ordered ? c.list.slice(0, 1) : c.list)
        .filter((o) => o.kind === 'target' && distance(o, pos) < reach.target)
        .sort((a, b) => distance(a, pos) - distance(b, pos))[0];
      if (obj) dest.set(obj.x, 1.8 * obj.scale, obj.z);
    }
    if (shot) clear(shot.g);
    let b = new Form();
    let v = link.me.profile.toy;
    for (let i = 0; i < 6; i++)
      b.ball(
        Math.sin(i * 4.5) * 0.21,
        Math.cos(i) * 0.27,
        i * 0.11,
        v === 'paint' ? 0.148 : 0.101,
        0.128,
        0.115,
        i % 3 ? paints[v] : 0xffffff,
      );
    shot = { start, dest, g: b.make(world, 0, 0, 0, bright), t: clock };
    if (obj) hit(obj);
  }
  function valid(x, z, r) {
    let l = S.limit;
    return (
      Math.max(Math.abs(x), Math.abs(z)) <= l &&
      !land.solid.some(([a, b, w, d]) => Math.abs(a - x) < w + r && Math.abs(b - z) < d + r)
    );
  }
  function drive() {
    if (S.build || S.rideStart) return;
    S.rest = false;
    if (!pos.car && !valid(pos.x, pos.z, 1.22)) {
      ui.toast('کمی از ساختمان دور شو.');
      return;
    }
    S.steering = 0;
    S.braking = false;
    pos.car = !pos.car;
    pos.speed = 0;
    air = vy = 0;
    pos.a = S.yaw + PI;
    audio.tone('door');
    ui.vehicle(pos.car);
    ui.toast(pos.car ? 'با جوی‌استیک یا جهت‌ها بران؛ برای توقف ترمز بگیر' : 'پیاده شدی');
  }
  function reset() {
    S.rest = false;
    S.rideStart = 0;
    S.launch = 0;
    S.splash = 0;
    pos.y = 0;
    available = '';
    pos.car = false;
    pos.speed = 0;
    boost = 0;
    air = vy = 0;
    ui.vehicle(false);
    end();
  }
  function move(dt, keys) {
    let h = Number(keys.has('right')) - Number(keys.has('left')),
      v = Number(keys.has('up')) - Number(keys.has('down'));
    let autoRun = false;
    if (!h && !v && S.axis) {
      h = S.axis.x;
      v = S.axis.y;
      if (S.prefs.layout.startsWith('solo') && !pos.car) {
        autoRun = Math.hypot(h, v) > 0.94;
        if (!S.looking && Math.abs(h) > 0.43) S.yaw -= dt * h * 1.78;
      }
    }
    const p = pos,
      k = clamp(dt * 8, 0, 1),
      angle = S.yaw;
    let dx = 0,
      dz = 0;
    if (p.car) {
      const { top, accel, steer, brake: power } = model(link.me.profile.car) || model('sport');
      const brake = keys.has('action');
      S.steering = -h;
      S.braking = brake || v * p.speed < 0;
      if (brake || !v)
        p.speed = Math.sign(p.speed) * Math.max(0, Math.abs(p.speed) - dt * (brake ? power : 6));
      else p.speed = clamp(p.speed + dt * accel * v, -9, top);
      p.a -= dt * h * steer * clamp(p.speed / 3, -1, 1);
      dx = Math.sin(p.a) * p.speed * dt;
      dz = Math.cos(p.a) * p.speed * dt;
      if (!S.looking && Math.abs(p.speed) > 0.2) S.yaw = turn(S.yaw, p.a - PI, k);
      audio.rpm(p.speed);
    } else {
      if (keys.has('hop') && air <= 0.01) {
        vy = 6.34;
        audio.tone('jump');
      }
      const run = autoRun || keys.has('run') || boost > clock;
      const len = Math.hypot(h, v);
      p.speed = Math.min(1, len) * (boost > clock ? 11.92 : run ? 8.38 : 4.74);
      dx = ((Math.cos(angle) * h - Math.sin(angle) * v) * p.speed * dt) / (len || 1);
      dz = ((-Math.sin(angle) * h - Math.cos(angle) * v) * p.speed * dt) / (len || 1);
      if (len) p.a = turn(p.a, Math.atan2(dx, dz), Math.min(dt * 17, 1));
    }
    S.upSpeed = vy;
    S.air = air;
    keys.delete('hop');
    let r = p.car ? 1.16 : 0.306;
    if (valid(p.x + dx, p.z, r)) p.x += dx;
    else if (p.car) p.speed *= 0.47;
    if (valid(p.x, p.z + dz, r)) p.z += dz;
    else if (p.car) p.speed *= 0.47;
    if (!valid(p.x, p.z, 0.02)) {
      reset();
      p.x = Math.round(p.x / STEP) * STEP;
      p.z = Math.round(p.z / STEP) * STEP + 16.64;
      ui.toast('جای ساخت تغییر کرد؛ به پیاده‌رو برگشتی.');
    }
    vy -= dt * 16.5;
    air = Math.max(0, air + vy * dt);
    if (air === 0) vy = 0;
    const street =
      Math.max(Math.abs(p.x - Math.round(p.x / STEP) * STEP), Math.abs(p.z - Math.round(p.z / STEP) * STEP)) >
      18.55;
    p.y = air - (street ? 0.201 : 0);
    if (S.place === -10 && Math.abs(p.x - 3 * STEP) < 15 && Math.abs(p.z + 460) < 14)
      p.y += p.z + 460 > 5.35 ? 0.427 : 0.18;
  }
  function update(dt, keys) {
    clock += dt;
    if (shot) {
      const t = (clock - shot.t) / 0.48;
      shot.g.position.lerpVectors(shot.start, shot.dest, t);
      shot.g.position.y += Math.sin(t * PI) * 0.39;
      if (t > 1) {
        clear(shot.g);
        shot = null;
      }
    }
    if (S.build) {
      if (available !== '') {
        available = '';
        ui.offer(0);
      }
      return;
    }
    if (S.rideStart) {
      pos.speed = 0;
      return;
    }
    if (S.rest && (keys.size || S.axis.x || S.axis.y)) S.rest = false;
    let n = Math.ceil(dt / 0.02);
    for (let j = 0; j < n; j++) move(dt / n, keys);
    const l = land.get(S.place);
    if (l && !pos.car)
      for (const o of l.items) {
        if (!['pad', 'boost'].includes(o.kind)) continue;
        const d = Math.hypot(pos.x - l.root.position.x - o.x, pos.z - l.root.position.z - o.z);
        if (d < 1.57 * o.scale && air === 0 && clock - lastPad > 1) {
          lastPad = clock;
          if (o.kind === 'pad') {
            vy = 13.81;
            ui.toast('پرش بلند!');
          } else {
            boost = clock + 5;
            ui.toast('۵ ثانیه سرعت بیشتر!');
          }
          audio.tone('jump');
        }
      }
    const offer =
      !S.onRoute && l && !challenge && l.items.some((o) => challenges.includes(o.kind)) ? S.place : 0;
    if (offer !== available) {
      available = offer;
      ui.offer(offer);
    }
    if (challenge) {
      S.rival?.step(dt);
      const c = challenge;
      if (!land.get(c.id) || land.get(c.id)?.bp !== c.source) {
        end('زمین تغییر کرد. چالش را دوباره شروع کن.');
        return;
      }
      const time = Math.ceil((c.until - performance.now()) / 1000);
      if (time <= 0) {
        end('زمان تمام شد. دوباره امتحان کن!');
        return;
      }
      const goals = c.rule.ordered
        ? c.list.slice(0, 1)
        : c.list.slice().sort((a, b) => distance(a, pos) - distance(b, pos));
      const o = goals[0],
        near = Math.round(distance(o, pos));
      beacon.visible = true;
      beacon.position.set(o.x, 0.295, o.z);
      star.position.y = (o.kind === 'gate' ? 4.3 : 2.86) * o.scale + Math.sin(clock * 3) * 0.235;
      star.rotation.y = clock * 1.97;
      const action = {
        gate: 'از دروازه رد شو',
        star: 'ستاره را بگیر',
        target: near > 13 ? 'به سیبل نزدیک شو' : pos.car ? 'اول پیاده شو' : 'با ابزار شلیک کن',
      }[o.kind];
      ui.task({ action, near, rival: S.rival, done: c.total - c.list.length, total: c.total, time });
      const taken = goals.find((g) => g.kind !== 'target' && distance(g, pos) < reach[g.kind] * g.scale);
      if (taken) hit(taken);
    }
  }
  return { update, drive, tools, tryTask, end, reset, goal: () => challenge?.list[0] };
}

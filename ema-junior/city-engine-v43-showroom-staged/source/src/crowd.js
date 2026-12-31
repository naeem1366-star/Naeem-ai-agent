import { T, vec, clear, turn, group, Form, bright } from './core.js';
import { human } from './actor.js';
import { makeMotor } from './motor.js';
import { applyShadow } from './terrain.js';
import { bots } from '../shared/bots.js';
import { name, distance, phrases, roles, colors } from '../shared/city.js';
function gameProfile(profile) {
  const c = profile?.character;
  if (!c || typeof c !== 'object') return profile;
  const haircuts = ['swept', 'curls', 'long', 'pony', 'buns'];
  const hairColors = ['black', 'brown', 'gold', 'red', 'purple', 'pink', 'blue'];
  const palette = Object.keys(colors);
  const index = (value, max, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? ((Math.trunc(n) % max) + max) % max : fallback;
  };
  const hairNumber = Number(String(c.hair || '').match(/\d+/)?.[0] ?? 0);
  const dye = Array.isArray(c.dye) ? c.dye[0] : c.dye;
  const top = String(c.top || 'tee0');
  return {
    ...profile,
    skin: index(c.skin, 4, profile.skin || 0),
    hair: haircuts[index(hairNumber, haircuts.length)],
    hairColor: hairColors[index(dye, hairColors.length)],
    tint: palette[index(c.pigment, palette.length, 0)],
    outfit: top.startsWith('coat') ? 'racer' : top.startsWith('sweat') ? 'hood' : 'tee',
    accessory: c.hat != null ? 'cap' : c.lens != null ? 'shades' : c.extra != null ? 'headset' : 'none',
  };
}
export function body(parent, p, car = false, bot = false, self = true) {
  const a = car ? makeMotor(parent, p.car, p.paint, self && !bot) : human(parent, p);
  applyShadow(a, false);
  if (!car) {
    a.scale.multiplyScalar(1.24);
    a.userData.pose(0, 0);
    const cc = { bubble: 0x7260f7, paint: 0xf9635a, splash: 0x07cfdf }[p.toy];
    new Form()
      .tube(0.346, 0.79, 0.132, 0.081, 0.086, 0.336, 8, cc, 1.4)
      .tube(0.346, 0.819, 0.311, 0.077, 0.093, 0.058, 8, 0xffd443, 1.4)
      .make(a);
  }
  return a;
}
export function project(cam, el, pos, w, h) {
  const p = vec(pos.x, pos.y, pos.z).project(cam);
  el.hidden = !(p.z < 1 && p.z > 0 && Math.abs(p.x) < 1.09 && Math.abs(p.y) < 1.02);
  if (!el.hidden) {
    el.style.left = Math.round((p.x + 1) * 0.5 * w) + 'px';
    el.style.top = Math.round((1 - p.y) * 0.5 * h) + 'px';
  }
}
// Fast travel can place several friends on one point. Separate overlapping avatars
// in the view only, leaving simulation positions, goals and authorisation untouched.
export function spacePeers(people, self, obstacles) {
  const placed = [self],
    result = [];
  const radius = (p) => (p.car ? 1.44 : 0.68);
  for (const p of people) {
    const free = (q) => placed.every((other) => distance(other, q) >= radius(other) + radius(p));
    let visible = p;
    if (!free(p)) {
      const sign = p.id % 2 ? -1 : 1;
      const delta = p.car || self.car ? 3.35 : 1.8;
      for (const [x, z] of [
        [1, 0],
        [-1, 0],
        [2, 0],
        [-2, 0],
        [1, -1],
        [-1, -1],
        [2, -1],
        [-2, -1],
        [0, -1],
        [3, 0],
        [-3, 0],
        [2, -2],
        [-2, -2],
        [0, -2],
      ]) {
        const q = { ...p, x: p.x + sign * x * delta, z: p.z + z * delta };
        if (
          free(q) &&
          !obstacles.some(
            ([a, b, w, h]) => Math.abs(a - q.x) < w + radius(p) && Math.abs(b - q.z) < h + radius(p),
          )
        ) {
          visible = q;
          break;
        }
      }
    }
    placed.push(visible);
    result.push(visible);
  }
  return result;
}
export function crowd(world, link, audio) {
  const labels = document.getElementById('labels'),
    units = new Map();
  let selfMessage, lastVoice = 0;
  const botDistances = new Map();
  function show(id, p, profile, nick, bot, me, state, dt, t, time) {
    profile = gameProfile(profile);
    const entry = units.get(id),
      visual = JSON.stringify(profile) + p.car;
    if (entry && entry.visual !== visual) discard(id);
    if (!units.has(id)) {
      const g = body(world, profile, p.car, bot, me),
        tag = document.createElement('div');
      tag.className = 'nametag ' + (bot ? 'robot' : me ? 'mytag' : 'neighbor');
      const label = document.createElement('b'),
        chip = document.createElement('small'),
        bubble = document.createElement('em');
      label.textContent = nick;
      chip.textContent = bot ? 'بات' : me ? 'من' : roles[profile.role];
      tag.append(label, chip, bubble);
      labels.append(tag);
      bubble.hidden = true;
      if (me) applyShadow(g, true);
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = p.a;
      units.set(id, { g, tag, bubble, visual, seen: true, label });
    }
    let u = units.get(id),
      { g, tag, bubble } = u;
    u.seen = true;
    g.visible = !(me && state.rideStart);
    if (!g.visible) {
      tag.hidden = true;
      return;
    }
    u.label.textContent = nick;
    let k = me || bot || distance(g.position, p) > 9 ? 1 : 1 - Math.exp(-dt * 9.7);
    g.position.lerp(vec(p.x, p.y, p.z), k);
    g.rotation.y = turn(g.rotation.y, p.a, k);
    if (p.car) {
      const steering = me ? state.steering : Math.max(-1, Math.min(1, Math.sin(p.a - (u.angle ?? p.a)) * 8));
      g.userData.animate(
        dt,
        p.speed,
        steering,
        me ? state.braking : Math.abs(p.speed) < Math.abs(u.speed || 0) - 0.32,
        state.sunlight,
      );
      u.angle = p.a;
      u.speed = p.speed;
    }
    if (!p.car) {
      const airborne = me ? state.air > 0.12 : p.y > 0.5;
      const phase = (u.phase = (u.phase || 0) + dt * (1.9 + Math.min(11, Math.abs(p.speed) * 1.11)));
      if (!airborne && u.airborne) u.lastLand = t;
      const landing = Math.max(0, 1 - (t - (u.lastLand ?? -3)) * 5.5);
      u.airborne = airborne;
      g.userData.pose(
        phase,
        Math.abs(p.speed),
        airborne,
        false,
        me && state.upSpeed < -0.1,
        landing,
        me && state.waveUntil > t,
      );
      if (me && state.waveUntil > t) g.userData.wave(t);
      if (me && state.rest) g.userData.rest();
    }
    let line = bot ? p.line : p.speech && time - p.speech.time < 6200 ? phrases[p.speech.line] : '';
    if ((p.wave || line) && !p.car) g.userData.wave(t);
    if (me && !state.build && line === '') tag.classList.add('follow');
    else tag.classList.remove('follow');
    const d = distance(state.pos, p),
      hide = (state.build && bot && (d > 26 || (p.car && d > 21))) || (!state.build && d > 22);
    bubble.hidden = !line;
    if (line && bubble.textContent !== line) bubble.textContent = line;
    if (!me && hide && !line && id !== 'opponent') {
      tag.hidden = true;
      return;
    }
    project(
      state.cam,
      tag,
      { x: g.position.x, y: g.position.y + (p.car ? 2.4 : 2.77), z: g.position.z },
      state.w,
      state.h,
    );
    if (!tag.hidden && bot && id !== 'opponent') {
      const left = parseInt(tag.style.left),
        top = parseInt(tag.style.top);
      if (
        top < 100 ||
        left < 86 ||
        left > state.w - 94 ||
        (state.build && top > state.h - (state.w < 700 ? 228 : 193))
      )
        tag.hidden = true;
      for (const v of units.values()) {
        if (v === u || !v.seen || v.tag.hidden) continue;
        if (
          Math.abs(left - parseInt(v.tag.style.left)) < 119 &&
          Math.abs(top - parseInt(v.tag.style.top)) < 54
        )
          tag.hidden = true;
      }
    }
  }
  function discard(id) {
    const u = units.get(id);
    clear(u.g);
    u.tag.remove();
    units.delete(id);
  }
  return {
    say(m) {
      selfMessage = m;
    },
    step(state, dt, t) {
      const { pos, build } = state,
        time = link.now();
      for (const u of units.values()) u.seen = false;
      const me = link.me;
      show(
        'me',
        { ...pos, speech: selfMessage },
        state.avatar || me.profile,
        name(me, link.identity),
        false,
        true,
        state,
        dt,
        t,
        time,
      );
      const people = link.players
        .filter((v) => distance(v, pos) < (build ? 46 : 63))
        .sort((a, b) => distance(a, pos) - distance(b, pos))
        .slice(0, 14);
      for (let v of spacePeers(people, pos, state.land.solid)) {
        const q = link.atlas.lots.find((l) => l.id === v.id);
        if (q) show(v.id, v, q.profile, name(q), false, false, state, dt, t, time);
      }
      const rival = state.rival;
      if (rival)
        show('opponent', rival.pos, rival.bot.profile, rival.bot.alias, true, false, state, dt, t, time);
      const nearby = bots
        .filter((b) => rival?.bot !== b)
        .map((b) => [b, b.pose((time / 1000) % 86400)])
        .sort((a, b) => distance(a[1], pos) - distance(b[1], pos));
      let shown = 0;
      for (let [b, p] of nearby) {
        const d = distance(p, pos);
        if (d > (build ? 56 : 68) || shown >= 12) break;
        const previous = botDistances.get(b.i) ?? d;
        if (p.car && previous > 11 && d < 8) audio?.passby?.(p.speed);
        if (!p.car && d < 8 && time - lastVoice > 9000 && audio?.speak?.('سلام! چطوری؟ حالت چطوره؟')) lastVoice = time;
        botDistances.set(b.i, d);
        if (!build && d < (p.car ? 2.5 : 1.05)) continue;
        const sold = state.land.solid.some(([x, z, w, h]) => Math.abs(p.x - x) < w && Math.abs(p.z - z) < h);
        if (sold && !p.car) {
          const c = state.land.solid.find(([x, z, w, h]) => Math.abs(p.x - x) < w && Math.abs(p.z - z) < h);
          p.z = c[1] + c[3] + 0.62;
        }
        shown++;
        show('b' + b.i, p, b.profile, b.alias, true, false, state, dt, t, time);
      }
      for (const [id, u] of units) if (!u.seen) discard(id);
    },
  };
}

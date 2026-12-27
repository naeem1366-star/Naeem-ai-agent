import { T, vec, clear, turn, group, Form, bright } from './core.js';
import { human } from './actor.js';
import { auto } from './vehicle.js';
import { applyShadow } from './terrain.js';
import { bots } from '../shared/bots.js';
import { name, distance, phrases, roles } from '../shared/city.js';
export function body(parent, p, car = false, bot = false) {
  const a = car ? auto(parent, p.car, p.paint, !bot) : human(parent, p);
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
export function crowd(world, link) {
  const labels = document.getElementById('labels'),
    units = new Map();
  let selfMessage;
  function show(id, p, profile, nick, bot, me, state, dt, t, time) {
    const entry = units.get(id),
      visual = JSON.stringify(profile) + p.car;
    if (entry && entry.visual !== visual) discard(id);
    if (!units.has(id)) {
      const g = body(world, profile, p.car, bot),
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
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = p.a;
      units.set(id, { g, tag, bubble, visual, seen: true, label });
    }
    let u = units.get(id),
      { g, tag, bubble } = u;
    u.seen = true;
    u.label.textContent = nick;
    let k = me || bot || distance(g.position, p) > 9 ? 1 : 1 - Math.exp(-dt * 9.7);
    g.position.lerp(vec(p.x, p.y, p.z), k);
    g.rotation.y = turn(g.rotation.y, p.a, k);
    if (!p.car) g.userData.pose(t * (p.speed > 5 ? 12 : 7), Math.abs(p.speed), p.y > 0.15);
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
        name(me),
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
      for (let v of people) {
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
        if (d > (build ? 56 : 68) || shown >= 8) break;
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

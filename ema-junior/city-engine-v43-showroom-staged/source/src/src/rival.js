import { bots } from '../shared/bots.js';
import { center, distance, fa } from '../shared/city.js';
// Bounded breadth-first search in a courtyard. Bot plans never mutate another user's land.
const stride = 0.75,
  side = 49,
  off = 24;
export function navigator(origin, solid) {
  const free = new Uint8Array(side * side),
    dx = [-1, 0, 1, 0],
    dz = [0, 1, 0, -1];
  const point = (i) => ({
    x: origin.x + ((i % side) - off) * stride,
    z: origin.z + (Math.floor(i / side) - off) * stride,
  });
  for (let i = 0; i < free.length; i++) {
    const p = point(i);
    free[i] = +!solid.some(([x, z, w, d]) => Math.abs(p.x - x) < w + 0.33 && Math.abs(p.z - z) < d + 0.33);
  }
  function path(from, target) {
    let queue = [],
      head = 0,
      first = -1,
      best = Infinity;
    for (let i = 0; i < free.length; i++)
      if (free[i]) {
        let d = distance(point(i), from);
        if (d < best) {
          best = d;
          first = i;
        }
      }
    if (first === -1) return null;
    const previous = new Int16Array(free.length);
    previous.fill(-2);
    previous[first] = -1;
    queue.push(first);
    const reach = target.kind === 'target' ? 4 : target.kind === 'gate' ? 1.3 : 0.96;
    while (head < queue.length) {
      const i = queue[head++];
      if (distance(point(i), target) <= reach) {
        let path = [];
        for (let j = i; j !== -1; j = previous[j]) path.push(point(j));
        return path.reverse();
      }
      for (let d = 0; d < 4; d++) {
        let x = (i % side) + dx[d],
          z = Math.floor(i / side) + dz[d];
        if (x < 0 || z < 0 || x >= side || z >= side) continue;
        let j = x + z * side;
        if (previous[j] !== -2 || !free[j]) continue;
        queue.push(j);
        previous[j] = i;
      }
    }
    return null;
  }
  return path;
}
export function opponent(challenge, solids, index = 0) {
  const bot = bots[[2, 0, 3, 5, 6, 7, 14][index % 7]],
    origin = center(challenge.id),
    find = navigator(origin, solids);
  const todo = challenge.list.slice(),
    all = todo.length;
  let route = null,
    wait = 1.75,
    stuck = false;
  const p = {
    x: origin.x + 2.2,
    z: origin.z + 16.582,
    y: 0,
    a: Math.PI,
    car: false,
    speed: 0,
    line: 'آماده‌ای؟',
    wave: true,
  };
  const state = {
    bot,
    pos: p,
    done: 0,
    won: false,
    step(dt) {
      if (wait > 0) {
        wait -= dt;
        return;
      }
      if (stuck || !todo.length) return;
      if (!route) {
        if (!challenge.rule.ordered) todo.sort((a, b) => distance(a, p) - distance(b, p));
        route = find(p, todo[0]);
        if (!route) {
          p.line = 'راه بسته‌ست!';
          p.wave = true;
          stuck = true;
          return;
        }
      }
      if (!route.length) {
        state.done++;
        const next = todo.shift();
        p.line = todo.length ? fa(state.done) + ' از ' + fa(all) : 'من رسیدم!';
        p.speed = 0;
        p.wave = true;
        route = null;
        wait = next.kind === 'target' ? 1.47 : 0.717;
        if (!todo.length) state.won = true;
        return;
      }
      p.wave = false;
      p.line = '';
      p.speed = 3.735;
      let left = p.speed * dt;
      while (left > 0 && route.length) {
        const q = route[0],
          d = distance(p, q);
        if (d < 0.0001) {
          route.shift();
          continue;
        }
        p.a = Math.atan2(q.x - p.x, q.z - p.z);
        const t = Math.min(left / d, 1);
        p.x += (q.x - p.x) * t;
        p.z += (q.z - p.z) * t;
        left -= t * d;
        if (t === 1) route.shift();
      }
    },
  };
  return state;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { navigator, opponent } from '../src/rival.js';
import { center, distance } from '../shared/city.js';
test('Training partner finds a bounded route around a house, not through its walls', () => {
  const home = center(1);
  const blocks = [[home.x, home.z, 5, 4]];
  const run = navigator(home, blocks),
    goal = { kind: 'star', x: 0, z: home.z - 10 };
  const path = run({ x: 0, z: home.z + 15 }, goal);
  assert(path && path.length);
  for (let p of path) assert(Math.abs(p.x) >= 5.33 || Math.abs(p.z - home.z) >= 4.33);
  assert(distance(path.at(-1), goal) < 1);
});
test('Practice bot completes local mission without taking player objectives', () => {
  const scene = {
    rule: { ordered: true },
    list: [
      { kind: 'star', x: 1, z: 55 },
      { kind: 'gate', x: -7, z: 43 },
      { kind: 'target', x: 4, z: 38 },
    ],
    id: 1,
  };
  const snapshot = JSON.stringify(scene);
  let peer = opponent(scene, []);
  for (let i = 0; i < 600; i++) peer.step(0.05);
  assert.equal(peer.done, 3);
  assert.equal(peer.won, true);
  assert.equal(JSON.stringify(scene), snapshot);
  assert.equal(peer.bot.alias, 'نیما');
});

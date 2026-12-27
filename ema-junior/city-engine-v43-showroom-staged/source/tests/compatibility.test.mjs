import test from 'node:test';
import assert from 'node:assert/strict';
import { prefs } from '../src/input.js';
import { terrain, distantParcel } from '../src/terrain.js';
import { T, Form } from '../src/core.js';
import { starter, center, make, catalog, grid } from '../shared/city.js';
import { journey } from '../server/journey.mjs';
import { DatabaseSync } from 'node:sqlite';
import { trails } from '../shared/trails.js';

test('Prior controls are translated once; a new setting wins without changing the old record', (t) => {
  const values = new Map([
    [
      'ima.control.4',
      JSON.stringify({
        gain: 120,
        camera: 80,
        layout: 'oneR',
        height: 55,
        quality: 'eco',
        hour: 'auto',
        meter: 'yes',
      }),
    ],
  ]);
  globalThis.localStorage = { getItem: (k) => values.get(k) };
  t.after(() => {
    delete globalThis.localStorage;
  });
  const prior = prefs();
  assert.equal(prior.gain, 120);
  assert.equal(prior.look, 80);
  assert.equal(prior.layout, 'soloR');
  assert.equal(prior.render, 'light');
  assert.equal(prior.diagnostic, 'on');
  values.set('ima.controls.4', JSON.stringify({ layout: 'left', look: 170 }));
  assert.equal(prefs().layout, 'left');
  assert.equal(prefs().look, 170);
  assert.equal(JSON.parse(values.get('ima.control.4')).camera, 80);
});
test('Distant parcels preserve bounded geometry for every item and restore full, selectable models nearby', () => {
  const b = new Form();
  distantParcel(
    b,
    Object.keys(catalog).map((k) => make(k, 2, 3)),
  );
  assert.ok(b.p.length && b.p.every(Number.isFinite));
  const land = terrain(new T.Scene()),
    id = 2,
    p = center(id),
    bp = starter(id),
    start = JSON.stringify(bp),
    slots = [{ id }],
    designs = new Map([[id, { bp }]]);
  land.update(p.x + 92, p.z, slots, designs, 1, null);
  assert.equal(land.get(id).builds.children.length, 1);
  assert.equal(land.get(id).rich, false);
  land.update(p.x, p.z, slots, designs, 1, null);
  assert.equal(land.get(id).rich, true);
  assert.deepEqual(
    land.get(id).builds.children.map((v) => v.userData.key),
    bp.items.map((o) => o.id),
  );
  assert.equal(JSON.stringify(bp), start);
});
test('A delayed stop from the previous departure cannot cancel a restarted itinerary', () => {
  const db = new DatabaseSync(':memory:');
  const j = journey(db),
    s = { room: 'demo', id: 3, pos: { ...trails[0].pts[0] } };
  const first = j.act(s, { action: 'start', id: 0 }, 1100).run;
  j.act(s, { action: 'start', id: 0 }, 1850);
  j.act(s, { action: 'stop', id: 0, step: first.start }, 1960);
  assert.equal(s.race.start, 1850);
  j.act(s, { action: 'stop', id: 0, step: 1850 }, 2080);
  assert.equal(s.race, null);
  db.close();
});

import { spacePeers } from '../src/crowd.js';
test('Fast-travel arrival: separate coincident avatars visually, preserving network and objective positions', () => {
  const self = { x: 0, z: 16.75, car: false };
  const group = Array.from({ length: 4 }, (_, i) => ({ ...self, id: i + 1 }));
  const before = JSON.stringify(group);
  const positions = spacePeers(group, self, []);
  assert.equal(positions.length, 4);
  assert.equal(new Set([...positions, self].map((p) => p.x)).size, 5);
  assert.equal(JSON.stringify(group), before);
  assert.equal(self.x, 0);
  assert.ok(spacePeers([group[0]], self, [[-1.8, 16.75, 0.9, 0.9]])[0].x > 0);
  const another = { ...group[0], z: 2 };
  assert.equal(spacePeers([another], self, [])[0], another);
});

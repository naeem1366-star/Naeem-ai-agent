import test from 'node:test';
import assert from 'node:assert/strict';
import { profile } from '../supabase/functions/junior-city-v4-api/shared/city.js';
import { looks, validStudioCharacter } from '../supabase/functions/junior-city-v4-api/server/rules.mjs';

const blank = () => ({
  v: 1,
  face: Array(34).fill(0),
  body: Array(8).fill(0),
  skin: 1,
  pigment: 0,
  iris: 0,
  freckles: 1,
  top: 'sweat0',
  leg: 'leg0',
  feet: 'feet0',
  hat: null,
  lens: null,
  extra: null,
  hair: 'hair1',
  dye: [1, 0, 7, 2, 8, 3],
});

test('Studio 4.4 character shape is accepted as an appearance profile', () => {
  const character = blank();
  assert.equal(validStudioCharacter(character), true);
  const saved = looks(profile(1), { character });
  assert.deepEqual(saved.character, character);
  assert.equal(looks(profile(1), { alias: 'آراد' }).alias, 'آراد');
});

test('all catalog indices remain selectable without price or ownership fields', () => {
  for (const [slot, count] of Object.entries({
    hair: 20, tee: 20, sweat: 15, coat: 15, leg: 20, feet: 20, hat: 15, lens: 20, extra: 20,
  })) {
    for (let i = 0; i < count; i++) {
      const c = blank();
      if (slot === 'hair') c.hair = slot + i;
      else if (slot === 'tee' || slot === 'sweat' || slot === 'coat') c.top = slot + i;
      else c[slot] = slot + i;
      assert.equal(validStudioCharacter(c), true, slot + i);
    }
  }
});

test('malformed morphs, measurements, ids and foreign wallet fields are rejected', () => {
  const bad = [
    { ...blank(), face: [0] },
    { ...blank(), body: Array(7).fill(0) },
    { ...blank(), top: 'tee99' },
    { ...blank(), hair: 'hair20' },
    { ...blank(), coins: 999 },
    { ...blank(), dye: [0, 0, 0, 0, 0, 99] },
  ];
  for (const character of bad) assert.equal(validStudioCharacter(character), false);
  assert.throws(() => looks(profile(1), { character: bad[0] }));
});

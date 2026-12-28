import fs from 'node:fs';
import assert from 'node:assert/strict';

const wardrobe = fs.readFileSync('supabase/functions/junior-city-v4-api/shared/wardrobe.js', 'utf8');
const rules = fs.readFileSync('supabase/functions/junior-city-v4-api/server/rules.mjs', 'utf8');
const api = fs.readFileSync('supabase/functions/junior-city-v4-api/index.ts', 'utf8');

assert.match(wardrobe, /export const morphs =/);
assert.match(wardrobe, /export const sizes =/);
assert.match(wardrobe, /price:0/);
assert.match(wardrobe, /export function valid\(a\)/);
assert.match(rules, /valid as validCharacter/);
assert.match(rules, /\[\.\.\.Object\.keys\(specs\), 'character'\]/);
assert.match(rules, /validCharacter\(update\[k\]\)/);
assert.match(api, /path===\"\/profile\"/);
assert.match(api, /looks\(r\.look,b\.profile\)/);
console.log('Studio 4.4 profile schema checks passed.');

const studioCatalog = await import('./studio44/shared/wardrobe.js');
assert.equal(studioCatalog.morphs.length, 34, 'Studio 4.4 must expose 34 face morph controls');
assert.equal(studioCatalog.sizes.length, 8, 'Studio 4.4 must expose 8 body measurements');
assert.equal(studioCatalog.catalog.length, 165, 'Studio 4.4 catalog must retain all 165 items');
assert.ok(studioCatalog.catalog.every(item => item.price === 0), 'Every Studio 4.4 item must be free');
assert.ok(studioCatalog.valid(studioCatalog.blank()), 'Default Studio 4.4 character must pass server validation');
const cityHtml = fs.readFileSync('website/city/world/index.html', 'utf8');
assert.match(cityHtml, /studio44\/studio44\.js/);
assert.match(cityHtml, /studio44\/studio44\.css/);

const cityJs = fs.readFileSync('website/city/world/city-v51.js', 'utf8');
assert.match(cityJs, /window\.EMA44Studio\.makeAvatar/, 'City renderer must use the Studio 4.4 avatar');
assert.match(cityJs, /window\.EMA44Studio\.portrait/, 'HUD and friend portraits must use the saved character');
assert.match(cityJs, /__emaCharacterCreated/, 'First-entry character gate must unlock only after save');
assert.match(cityJs, /if\(!n\.me\.profile\.character\)J\("avatar"\)/, 'New players must be sent to character creation');

assert.match(cityJs, /catch\(D\)\{Lh\(D\);throw D\}/, 'Editor must receive failed profile saves instead of showing false success');

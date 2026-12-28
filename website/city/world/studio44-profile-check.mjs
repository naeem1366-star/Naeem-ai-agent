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

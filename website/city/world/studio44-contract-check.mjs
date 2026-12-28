import assert from 'node:assert/strict';
import fs from 'node:fs';
import { catalog, morphs, sizes, blank, valid } from './studio44/shared/wardrobe.js';

assert.equal(catalog.length,165,'All Studio 4.4 catalog entries must be retained.');
assert.ok(catalog.every(item=>item.price===0),'Every catalog item must be free.');
assert.equal(morphs.length,34,'All 34 face controls must exist.');
assert.equal(sizes.length,8,'All 8 body measurements must exist.');
assert.equal(catalog.filter(item=>item.slot==='hair').length,20,'All 20 hairstyles must exist.');
assert.ok(valid(blank()),'The default character must pass the shared validator.');
for(const file of ['studio44/studio44.js','studio44/studio44.css','studio44/assets/skin.ktx2','studio44/assets/fabric.ktx2','studio44/assets/face0.meshopt','studio44/assets/face1.meshopt','studio44/assets/face2.meshopt']){
 assert.ok(fs.existsSync('website/city/world/'+file),'Missing runtime file: '+file);
}
const html=fs.readFileSync('website/city/world/index.html','utf8');
assert.match(html,/studio44\/studio44\.js/);
assert.match(html,/studio44\/studio44\.css/);
const city=fs.readFileSync('website/city/world/city-v51.js','utf8');
assert.match(city,/window\.EMA44Studio\.makeAvatar/);
assert.match(city,/window\.EMA44Studio\.portrait/);
assert.match(city,/if\(!n\.me\.profile\.character\)J\("avatar"\)/);
assert.match(city,/window\.__emaCharacterCreated=true/);
const rules=fs.readFileSync('supabase/functions/junior-city-v4-api/server/rules.mjs','utf8');
assert.match(rules,/valid as validCharacter/);
console.log('Studio 4.4 free catalog, profile schema, onboarding and city renderer contract checks passed.');

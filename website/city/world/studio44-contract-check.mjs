import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = 'website/city/world/';
test('Studio 4.4 browser bundle and runtime assets are present', () => {
  for (const file of ['studio44.js','studio44.css','studio44/skin.ktx2','studio44/fabric.ktx2','studio44/face0.meshopt','studio44/face1.meshopt','studio44/face2.meshopt']) {
    assert.ok(fs.existsSync(root + file), 'missing ' + file);
  }
  const js = fs.readFileSync(root + 'studio44.js', 'utf8');
  assert.match(js, /EMAStudio44/);
  assert.match(js, /34/);
  const css = fs.readFileSync(root + 'studio44.css', 'utf8');
  assert.match(css, /fitCanvas/);
});

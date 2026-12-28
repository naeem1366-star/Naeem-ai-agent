import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const source = process.env.STUDIO44_SOURCE;
if (!source || !fs.existsSync(path.join(source, 'src/studio/avatar.js'))) {
  throw new Error('Verified Studio 4.4 source directory is required.');
}
const dest = path.resolve('website/city/world/studio44');
const assets = path.join(dest, 'assets');
fs.mkdirSync(assets, { recursive: true });
for (const file of ['skin.ktx2','fabric.ktx2','face0.meshopt','face1.meshopt','face2.meshopt']) {
  fs.copyFileSync(path.join(source,'assets',file),path.join(assets,file));
}
const esbuildPath = path.join(source,'node_modules/esbuild/lib/main.js');
const { build } = await import(pathToFileURL(esbuildPath).href);
await build({
  entryPoints:[path.join(dest,'entry.js')],
  bundle:true,
  format:'iife',
  globalName:'EMA44Studio',
  platform:'browser',
  target:'es2022',
  nodePaths:[path.join(source,'node_modules')],
  outfile:path.join(dest,'studio44.js')
});
console.log('Studio 4.4 editor rebuilt from the verified source archive.');

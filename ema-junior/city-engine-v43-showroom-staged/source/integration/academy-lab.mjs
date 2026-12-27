// Synthetic local data only. No unprotected public role switch and no guest approvals.
import { randomBytes } from 'node:crypto';
import { launch } from '../server/main.mjs';
import { cityLink } from './bridge.mjs';
import { familyLink } from './family.mjs';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { deskLink } from './owner.mjs';
const env = {
  IMA_ACADEMY: '1',
  IMA_OWNER_ID: 'demoEditor',
  IMA_REVIEW_KEY: randomBytes(40).toString('hex'),
  IMA_MODE: 'app',
  IMA_LIFE: 4,
  IMA_APP_KEY: randomBytes(38).toString('hex'),
  IMA_FAMILY_KEY: randomBytes(38).toString('hex'),
  IMA_PUBLIC_ORIGIN: 'http://127.0.0.1:5299',
  IMA_DB: 'data/local-academy-lab.sqlite',
};
const srv = launch(env).listen(5299, '127.0.0.1');
await once(srv, 'listening');
const rl = createInterface({ input: process.stdin });
console.log(
  'فقط برای آزمون محلی. پیوند یک‌بارمصرف است. در پایانه 1 یا 2 برای کودک، m برای مدیر، p1 یا p2 برای خانوادهٔ همان عضو و q برای خروج وارد کنید. ابتدا کودک باید وارد شود.',
);
for await (const text of rl) {
  if (text === 'm') {
    console.log(await deskLink({ owner: env.IMA_OWNER_ID, room: 'example' }, env));
    continue;
  }
  if (text === 'q') break;
  if (!/^(p)?[12]$/.test(text)) continue;
  const n = text.at(-1);
  const who = {
    room: 'example',
    member: 'child' + n,
    family: 'trusted' + n,
    canBuild: true,
    canTrade: true,
    ageBand: n === '2' ? 13 : 10,
    canChat: true,
    canResearch: true,
    canPhoto: true,
    canPublish: true,
  };
  try {
    console.log(await (text.startsWith('p') ? familyLink : cityLink)(who, env));
  } catch {
    console.log('ابتدا کودک را وارد کنید.');
  }
}
srv.close();

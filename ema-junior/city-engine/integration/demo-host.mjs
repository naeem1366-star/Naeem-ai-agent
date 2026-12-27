// Loopback only, two independent HTTP servers: fake signed-in host and city. No passwords.
import { launch } from '../server/main.mjs';
import { cityLink } from './bridge.mjs';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
const env = {
  ...(process.env.IMA_ECONOMY==='sandbox'?{IMA_ECONOMY:'sandbox',IMA_DATABASE_URL:process.env.IMA_DATABASE_URL,IMA_DB_CA:process.env.IMA_DB_CA,PGHOST:process.env.PGHOST,PGPORT:process.env.PGPORT,PGUSER:process.env.PGUSER,PGPASSWORD:process.env.PGPASSWORD,PGDATABASE:process.env.PGDATABASE}:{}),
  IMA_DB: process.env.IMA_DEMO_DB || 'data/integration.sqlite',
  IMA_MODE: 'app',
  IMA_APP_KEY: randomBytes(40).toString('hex'),
  IMA_PUBLIC_ORIGIN: 'http://127.0.0.1:5182',
  IMA_PARENT: 'http://127.0.0.1:5181',
};
launch(env).listen(5182, '127.0.0.1');
const seats = { '/a': 'student_a', '/b': 'student_b', '/readonly': 'visitor' };
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (Object.hasOwn(seats, req.url)) {
    try {
      const url = await cityLink(
        { member: seats[req.url], canBuild: req.url !== '/readonly', canChat: true },
        env,
      );
      res.writeHead(303, { Location: url, 'Referrer-Policy': 'no-referrer' });
      res.end();
      return;
    } catch {
      res.writeHead(500);
      res.end('City unavailable');
      return;
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(
    `<!DOCTYPE html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ورود آزمایشی | ایما جونیور</title><body style="max-width:560px;margin:10vh auto;background:#f1f1ff;color:#212143;font:18px/2.2 sans-serif;padding:24px"><h1>ورود به ایما جونیور</h1><p>شبیه‌ساز محلی اپ میزبان · این صفحه برای آزمایش توسعه‌دهنده است. هر عضو را در یک زبانه باز کن.</p><a href="/a" target="_blank" rel="noopener">ورود به‌عنوان عضو اول</a><br><a href="/b" target="_blank" rel="noopener">ورود به‌عنوان عضو دوم</a><br><a href="/readonly" target="_blank" rel="noopener">بازدید بدون اجازهٔ ساخت</a></body></html>`,
  );
}).listen(5181, '127.0.0.1', () => console.log('Host demo http://127.0.0.1:5181'));

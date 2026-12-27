import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { service } from './service.mjs';
import { check, Problem } from './rules.mjs';
// Keep app data and deployment secrets outside the allow-listed public assets.
export function launch(env) {
  const core = service(env);
  const publicFiles = {};
  for (const [name, type] of Object.entries({
    'index.html': 'text/html; charset=utf-8',
    'city.js': 'text/javascript; charset=utf-8',
    'skin.css': 'text/css; charset=utf-8',
    'motors.webp': 'image/webp',
    'font.woff2': 'font/woff2',
  })) {
    publicFiles['/' + name] = { type, body: readFileSync(new URL('../public/' + name, import.meta.url)) };
  }
  const economyFiles = {
    '/wallet': ['wallet.html', 'text/html'],
    '/wallet.js': ['wallet.js', 'text/javascript'],
    '/base.js': ['base.js', 'text/javascript'],
    '/economy.css': ['economy.css', 'text/css'],
    '/coin.svg': ['coin.svg', 'image/svg+xml'],
  };
  if (env.IMA_ECONOMY === 'sandbox')
    for (const [url, [file, mime]] of Object.entries(economyFiles))
      publicFiles[url] = {
        body: readFileSync(new URL('../web/' + file, import.meta.url)),
        type: mime + '; charset=utf-8',
      };
  const parent = env.IMA_PARENT ? new URL(env.IMA_PARENT).origin : '';
  if (parent && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(parent))
    throw Error('HTTPS required');
  const srv = createServer(async (req, res) => {
    const send = (status, body, type) => {
      res.writeHead(status, {
        'content-type': type || 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy': `default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' ${parent}`,
      });
      res.end(type ? body : JSON.stringify(body));
    };
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && (path === '/' || Object.hasOwn(publicFiles, path))) {
        const f = publicFiles[path === '/' ? '/index.html' : path];
        return send(200, f.body, f.type);
      }
      check(req.method === 'POST' && path.startsWith('/v1/'), 'Not found', 404);
      check(req.headers['content-type']?.split(';')[0] === 'application/json', 'Use JSON.', 415);
      const endpoint = path.slice(3);
      if (
        endpoint === '/suggest' ||
        endpoint === '/desk-launch' ||
        endpoint === '/settle' ||
        endpoint === '/family-launch' ||
        endpoint === '/launch' ||
        endpoint === '/admin'
      )
        check(!req.headers.origin, 'Backend only', 403);
      const auth = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
      let raw = '';
      req.setEncoding('utf8');
      for await (const piece of req) {
        raw += piece;
        check(
          raw.length <
            (endpoint === '/academy' && env.IMA_ACADEMY === '1' && env.IMA_MODE === 'app' ? 280000 : 10000),
          'Too large',
          413,
        );
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Problem('Bad request');
      }
      send(200, await core.api(endpoint, data, auth, req.socket.remoteAddress));
    } catch (e) {
      if (e instanceof Problem) send(e.status, { error: e.message });
      else {
        console.error('Request error:', e.name, e.code);
        send(500, { error: 'مشکلی در سرور پیش آمد.' });
      }
    }
  });
  srv.requestTimeout = 22000;
  srv.headersTimeout = 10000;
  srv.on('close', core.close);
  return srv;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env,
    port = Number(env.PORT || 5180),
    host = env.HOST || '127.0.0.1';
  launch(env).listen(port, host, () =>
    console.log(`Ima Junior | ${env.IMA_MODE || 'demo'} | http://${host}:${port}`),
  );
}

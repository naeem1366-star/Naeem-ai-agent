// Optional host scheduler. This key can only request suggestions, not review children.
const env = process.env,
  room = process.argv[2];
if (!room || !env.IMA_TOPIC_JOB_KEY) throw Error('Usage: node tools/tomorrow.mjs ROOM');
const url = new URL('/v1/suggest', env.IMA_API_ORIGIN || env.IMA_PUBLIC_ORIGIN);
if (
  url.protocol !== 'https:' &&
  !(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname))
)
  throw Error('HTTPS required');
const result = await fetch(url, {
  method: 'POST',
  redirect: 'error',
  headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.IMA_TOPIC_JOB_KEY },
  body: JSON.stringify({ room }),
  signal: AbortSignal.timeout(35000),
});
if (!result.ok) throw Error('Topic request failed: ' + result.status);
console.log((await result.json()).ready ? 'Already prepared.' : 'Suggestions await manual review.');

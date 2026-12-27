// Server-only helper. The host MUST validate login, room access and fresh MFA first.
async function send(path, body, credential, env) {
  const base = new URL(env.IMA_PUBLIC_ORIGIN),
    api = new URL(env.IMA_API_ORIGIN || base);
  for (const u of [base, api])
    if (
      u.protocol !== 'https:' &&
      !(u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname))
    )
      throw Error('HTTPS required');
  if (!credential || credential.length < 32) throw Error('Missing service credential');
  const result = await fetch(new URL('/v1/' + path, api), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential },
    body: JSON.stringify(body),
  });
  if (!result.ok) throw Error('Operation unavailable ' + result.status);
  return result.json();
}
export async function deskLink({ owner, room }, env = process.env) {
  if (!owner || owner !== env.IMA_OWNER_ID || !room) throw Error('Not authorized');
  const { ticket } = await send('desk-launch', { room, owner }, env.IMA_REVIEW_KEY, env);
  return new URL(env.IMA_PUBLIC_ORIGIN).origin + '/?desk=1#desk=' + encodeURIComponent(ticket);
}
// Not a payment verifier or browser endpoint. Only call from trusted fulfillment
// after independent verification of final settlement, exact amount, SKU, adult approval and beneficiary.
export function creditVerifiedPurchase({ member, room, receipt, sku }, env = process.env) {
  return send('settle', { member, room, receipt, sku }, env.IMA_SETTLEMENT_KEY, env);
}

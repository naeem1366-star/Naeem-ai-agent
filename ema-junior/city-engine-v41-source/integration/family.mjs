// Call only from a trusted backend after authenticating a guardian and authorizing this exact child.
export async function familyLink({ member, room = 'main', family }, env = process.env) {
  const base = new URL(env.IMA_PUBLIC_ORIGIN),
    api = new URL(env.IMA_API_ORIGIN || env.IMA_PUBLIC_ORIGIN);
  for (const u of [base, api])
    if (
      u.protocol !== 'https:' &&
      !['http://localhost', 'http://127.0.0.1'].includes(u.protocol + '//' + u.hostname)
    )
      throw Error('Use HTTPS');
  if (!env.IMA_FAMILY_KEY || env.IMA_FAMILY_KEY.length < 32 || !family || !member)
    throw Error('Missing authorized family context');
  const r = await fetch(new URL('/v1/family-launch', api), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.IMA_FAMILY_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ room, member, family }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error('Not available: ' + r.status);
  return base.origin + '/#family=' + encodeURIComponent((await r.json()).ticket);
}

// Import ONLY from your trusted application backend, after checking the signed-in member.
export async function cityLink(
  {
    member,
    room = 'main',
    canBuild = true,
    canChat = false,
    allowAI = false,
    family,
    canTrade,
    ageBand,
    canResearch,
    canPhoto,
    canPublish,
  },
  env = process.env,
) {
  const publicBase = new URL(env.IMA_PUBLIC_ORIGIN),
    apiBase = new URL(env.IMA_API_ORIGIN || env.IMA_PUBLIC_ORIGIN);
  for (const u of [publicBase, apiBase])
    if (
      u.protocol !== 'https:' &&
      !(u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname))
    )
      throw Error('Use HTTPS');
  if (!env.IMA_APP_KEY || env.IMA_APP_KEY.length < 32) throw Error('Set a server-only IMA_APP_KEY.');
  const response = await fetch(new URL('/v1/launch', apiBase), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.IMA_APP_KEY}` },
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      member: String(member ?? ''),
      room,
      canBuild,
      canChat,
      allowAI,
      family,
      canTrade,
      ageBand,
      canResearch,
      canPhoto,
      canPublish,
    }),
  });
  if (!response.ok) throw Error('Could not open city: ' + response.status);
  const { ticket } = await response.json();
  return `${publicBase.origin}/#ticket=${encodeURIComponent(ticket)}`;
}
// Example for a host with a trusted login middleware, replace the field names with yours.
export async function openCity(req, res) {
  const m = req.user;
  if (!m || !m.cityAllowed || !m.publicUuid) return res.sendStatus(403);
  const url = await cityLink({
    member: m.publicUuid,
    room: m.communityUuid || 'main',
    canBuild: !!m.mayBuild,
    canChat: !!m.mayUsePhrases,
    allowAI: !!m.guardianApprovedModel,
  });
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  res.redirect(303, url);
}

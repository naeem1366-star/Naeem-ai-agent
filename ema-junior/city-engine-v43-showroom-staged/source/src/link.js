// No session data is written into a URL, page markup or the public city state.
export async function connect() {
  const fragment = new URLSearchParams(location.hash.slice(1)),
    ticket = fragment.get('ticket');
  if (location.hash) history.replaceState(null, '', location.pathname);
  let token = '';
  try {
    if (!ticket) token = sessionStorage.getItem('ima.session') || '';
  } catch {}
  const timeout = (ms) => {
    if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    const c = new AbortController();
    setTimeout(() => c.abort(), ms);
    return c.signal;
  };
  async function call(path, body = {}, signal) {
    const res = await fetch('/v1/' + path, {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body),
      signal: signal || timeout(38000),
    });
    const result = await res.json();
    if (!res.ok) throw Object.assign(new Error(result.error || 'ارتباط برقرار نشد'), { status: res.status });
    return result;
  }
  let snapshot;
  if (ticket) {
    token = '';
    snapshot = await call('join', { ticket });
  } else if (token) {
    snapshot = await call('resume');
  } else {
    snapshot = await call('join');
  }
  token = snapshot.token;
  delete snapshot.token;
  try {
    sessionStorage.setItem('ima.session', token);
  } catch {}
  let epoch = 0,
    identity = snapshot.identity || {},
    me,
    atlas,
    online = [],
    delta = 0,
    permissions,
    loading = false,
    reconnect = false,
    retry;
  const designs = new Map(),
    chat = [],
    seen = new Map();
  let keys = [];
  function update(r) {
    if (r.identity) identity = r.identity;
    if (r.epoch < epoch) return;
    delta = r.now - Date.now();
    epoch = r.epoch;
    permissions = r.permissions;
    if (r.city) link.city = r.city;
    if (r.atlas) {
      atlas = r.atlas;
      me = r.me;
      for (let [id, d] of designs)
        if (atlas.lots.find((v) => v.id === id)?.version !== d.version) designs.delete(id);
      if (!designs.has(me.id)) designs.set(me.id, { version: me.version, bp: me.bp });
    }
    online = r.players;
    if (r.ball && (!link.ball || link.ball.at <= r.ball.at)) link.ball = r.ball;
    let messages = [];
    for (const p of online)
      if (p.speech && p.speech.time !== (seen.get(p.id) || 0)) {
        seen.set(p.id, p.speech.time);
        const m = { id: p.id, ...p.speech };
        chat.push(m);
        messages.push(m);
      }
    if (chat.length > 48) chat.splice(0, chat.length - 48);
    if (r.atlas) {
      for (let i = chat.length - 1; i >= 0; i--) if (atlas.muted.includes(chat[i].id)) chat.splice(i, 1);
    }
    if (link.onChange) link.onChange(!!r.atlas, messages);
  }
  async function populate() {
    if (loading) return;
    loading = true;
    try {
      while (keys.length) {
        const ids = keys.splice(0, 12);
        const { designs: lots } = await call('lots', { ids });
        let changed = false;
        for (let d of lots)
          if (atlas.lots.find((v) => v.id === d.id)?.version === d.version) {
            designs.set(d.id, d);
            changed = true;
          }
        if (changed) link.onLand?.();
      }
    } catch {
      clearTimeout(retry);
      retry = setTimeout(() => link.onLand?.(), 3100);
    } finally {
      loading = false;
    }
  }
  const link = {
    book: snapshot.book,
    mode: snapshot.mode,
    chat,
    designs,
    call,
    get me() {
      return me;
    },
    get identity() {
      return identity;
    },
    get atlas() {
      return atlas;
    },
    get players() {
      return online;
    },
    get perm() {
      return permissions;
    },
    now: () => Date.now() + delta,
    load(ids) {
      keys = ids.filter((id) => !designs.has(id));
      if (keys.length) populate();
    },
    async change(path, body) {
      let r = await call(path, body);
      update(r);
      return r;
    },
    start(position, connected) {
      async function sync() {
        let failure = false;
        try {
          const pos = position();
          const r = await call('sync', { epoch, pos }, timeout(32000));
          update(r);
          if (reconnect) connected(true);
          reconnect = false;
        } catch (e) {
          failure = true;
          reconnect = true;
          connected(false, e);
          if (e.status === 401 || e.status === 403) return;
        }
        setTimeout(sync, failure ? 2300 : document.hidden ? 2600 : online.length ? 290 : 860);
      }
      sync();
    },
  };
  update(snapshot);
  return link;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isoFromClient = (value: unknown, fallback: string) => {
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value).toISOString();
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return fallback;
};
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return reply({ error: { code: "SERVER_CONFIG_MISSING" } }, 503);
  const identityResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: auth },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!identityResponse?.ok) return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const identity = await identityResponse.json().catch(() => ({}));
  if (typeof identity.id !== "string" || !uuidPattern.test(identity.id)) return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const userId = identity.id as string;
  const db = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(15000),
    });
    const raw = await response.text();
    let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
    if (!response.ok) {
      console.error("EMA conversation sync DB error", response.status, raw.slice(0, 300));
      throw new Error("CONVERSATION_SYNC_DATABASE_ERROR");
    }
    return data;
  };
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const marker = "/ema-sync";
  const markerIndex = pathname.indexOf(marker);
  const route = markerIndex >= 0 ? pathname.slice(markerIndex + marker.length) : pathname;
  try {
    if (route === "/v1/conversations" && request.method === "GET") {
      const rows = await db(
        "ema_conversations?select=id,title,created_at,updated_at,archived_at,messages&user_id=eq." +
        encodeURIComponent(userId) + "&order=updated_at.desc&limit=100"
      );
      return reply({ conversations: rows || [], sync: "account" });
    }
    if (route === "/v1/conversations" && request.method === "PUT") {
      const declaredLength = Number(request.headers.get("content-length") || "0");
      if (declaredLength > 8_000_000) return reply({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413);
      let body: any;
      try {
        const raw = await request.text();
        if (raw.length > 8_000_000) return reply({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413);
        body = JSON.parse(raw);
      } catch { return reply({ error: { code: "INVALID_JSON" } }, 400); }
      const input = Array.isArray(body?.conversations) ? body.conversations : null;
      if (!input || input.length > 100) return reply({ error: { code: "INVALID_CONVERSATIONS" } }, 400);
      const now = new Date().toISOString();
      const rows = [];
      let totalMessages = 0;
      let totalTextLength = 0;
      for (const item of input) {
        const id = String(item?.id || "");
        const title = String(item?.title || "گفت‌وگوی تازه").trim().slice(0, 180);
        const messages = Array.isArray(item?.messages) ? item.messages : null;
        if (!uuidPattern.test(id) || !title || !messages || messages.length > 500) {
          return reply({ error: { code: "INVALID_CONVERSATION", message: "ساختار یکی از گفت‌وگوها معتبر نیست." } }, 400);
        }
        totalMessages += messages.length;
        const cleanMessages = [];
        for (const message of messages) {
          const text = typeof message?.text === "string" ? message.text : "";
          if (!text.trim() || text.length > 12000 || typeof message?.fromUser !== "boolean") {
            return reply({ error: { code: "INVALID_MESSAGE" } }, 400);
          }
          totalTextLength += text.length;
          cleanMessages.push({ text, fromUser: message.fromUser });
        }
        if (totalMessages > 5000 || totalTextLength > 5_000_000) {
          return reply({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413);
        }
        rows.push({
          user_id: userId,
          id,
          title,
          created_at: isoFromClient(item?.createdAt, now),
          updated_at: isoFromClient(item?.updatedAt, now),
          archived_at: item?.archivedAt == null ? null : isoFromClient(item.archivedAt, now),
          messages: cleanMessages,
        });
      }
      if (rows.length) {
        await db("ema_conversations?on_conflict=user_id,id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(rows),
        });
      }
      return reply({ ok: true, synced: rows.length, sync: "account" });
    }
    const match = route.match(/^\/v1\/conversations\/([0-9a-f-]{36})$/i);
    if (match && request.method === "DELETE") {
      await db("ema_conversations?id=eq." + encodeURIComponent(match[1]) + "&user_id=eq." + encodeURIComponent(userId), { method: "DELETE" });
      return reply({ ok: true });
    }
    return reply({ error: { code: "NOT_FOUND" } }, 404);
  } catch (error) {
    console.error("EMA conversation sync failed", error instanceof Error ? error.message : "unknown");
    return reply({ error: { code: "CONVERSATION_SYNC_FAILED", message: "همگام‌سازی گفت‌وگوها انجام نشد." } }, 500);
  }
});

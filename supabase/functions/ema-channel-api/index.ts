// Authenticated owner API for EMA Communication Hub settings and inbox.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "UNAUTHORIZED" }, 401);
  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!base || !anon || !service) return json({ error: "SERVER_CONFIGURATION_MISSING" }, 503);
  const who = await fetch(base + "/auth/v1/user", { headers: { apikey: anon, Authorization: auth }, signal: AbortSignal.timeout(10000) });
  if (!who.ok) return json({ error: "UNAUTHORIZED" }, 401);
  const user = await who.json();
  const userId = String(user?.id || "");
  if (!userId) return json({ error: "UNAUTHORIZED" }, 401);
  const rest = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(base + "/rest/v1/" + path, {
      ...init,
      headers: { apikey: service, Authorization: "Bearer " + service, "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
      signal: AbortSignal.timeout(12000),
    });
    const raw = await response.text();
    if (!response.ok) throw new Error("DATABASE_HTTP_" + response.status + ":" + raw.slice(0, 160));
    return raw ? JSON.parse(raw) : null;
  };
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && url.pathname.endsWith("/settings")) {
      const rows = await rest("ema_channel_automation_settings?select=*&owner_user_id=eq." + encodeURIComponent(userId) + "&limit=1");
      const accounts = await rest("ema_channel_accounts?select=provider,external_account_id,display_name,enabled,token_expires_at,scopes&owner_user_id=eq." + encodeURIComponent(userId));
      const messages = await rest("ema_channel_messages?select=id,provider,sender_id,sender_name,direction,message_type,text_body,status,received_at,external_conversation_id&owner_user_id=eq." + encodeURIComponent(userId) + "&order=received_at.desc&limit=30");
      return json({ settings: rows?.[0] || null, accounts: accounts || [], messages: messages || [] });
    }
    if (req.method === "PATCH" && url.pathname.endsWith("/settings")) {
      const body = await req.json();
      const mode = String(body?.auto_reply_mode || "review");
      if (!["off", "review", "safe_auto"].includes(mode)) return json({ error: "INVALID_MODE" }, 400);
      const businessName = String(body?.business_name || "EMA").trim().slice(0, 100);
      const disclosure = String(body?.assistant_disclosure || "سلام، من ایما هستم؛ دستیار هوشمند این حساب.").trim().slice(0, 500);
      const context = String(body?.business_context || "").trim().slice(0, 12000);
      const payload = {
        owner_user_id: userId,
        whatsapp_enabled: body?.whatsapp_enabled === true,
        instagram_enabled: body?.instagram_enabled === true,
        auto_reply_enabled: body?.auto_reply_enabled === true && mode === "safe_auto",
        auto_reply_mode: mode,
        business_name: businessName || "EMA",
        assistant_disclosure: disclosure,
        business_context: context,
        allowed_topics: Array.isArray(body?.allowed_topics) ? body.allowed_topics.slice(0, 30) : [],
        updated_at: new Date().toISOString(),
      };
      const saved = await rest("ema_channel_automation_settings?on_conflict=owner_user_id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify(payload),
      });
      return json({ ok: true, settings: saved?.[0] || payload });
    }
    return json({ error: "NOT_FOUND" }, 404);
  } catch (error) {
    console.error("EMA channel API failed", error);
    return json({ error: "REQUEST_FAILED" }, 500);
  }
});

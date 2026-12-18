// EMA Communication Hub webhook receiver.
// Meta tokens and app secrets stay in Edge Function secrets; never in the Android app or database.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const constantTimeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
async function verifyMetaSignature(raw: string, signature: string, secret: string) {
  if (!signature.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  return constantTimeEqual("sha256=" + hex(digest), signature);
}
function getProvider(body: any): "whatsapp" | "instagram" | null {
  if (body?.object === "whatsapp_business_account") return "whatsapp";
  if (body?.object === "instagram" || body?.object === "page") return "instagram";
  return null;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode") || "";
    const token = url.searchParams.get("hub.verify_token") || "";
    const challenge = url.searchParams.get("hub.challenge") || "";
    const expected = Deno.env.get("EMA_META_VERIFY_TOKEN") || "";
    if (mode === "subscribe" && expected && constantTimeEqual(token, expected) && challenge) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return json({ error: "WEBHOOK_VERIFICATION_FAILED" }, 403);
  }
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const appSecret = Deno.env.get("EMA_META_APP_SECRET") || "";
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!appSecret || !supabaseUrl || !serviceKey) return json({ error: "SERVER_CONFIGURATION_MISSING" }, 503);
  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") || "";
  if (!(await verifyMetaSignature(raw, signature, appSecret))) return json({ error: "INVALID_WEBHOOK_SIGNATURE" }, 401);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: "INVALID_JSON" }, 400); }
  const provider = getProvider(body);
  if (!provider) return json({ received: true, ignored: true });
  const rest = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
      ...init,
      headers: {
        apikey: serviceKey, Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json", Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(12000),
    });
    const text = await response.text();
    if (!response.ok) {
      console.error("EMA channel webhook persistence failed", response.status, text.slice(0, 200));
      throw new Error("PERSISTENCE_FAILED");
    }
    return text ? JSON.parse(text) : null;
  };
  try {
    const entries = Array.isArray(body.entry) ? body.entry : [body];
    let stored = 0;
    for (const entry of entries) {
      const events: Array<{ key: string; accountRef: string; field: string; payload: any; message?: any; senderId?: string; conversationId?: string }> = [];
      const accountRef = String(entry.id || "");
      if (provider === "whatsapp") {
        for (const change of (Array.isArray(entry.changes) ? entry.changes : [])) {
          const value = change?.value || {};
          const phoneId = String(value.metadata?.phone_number_id || accountRef);
          for (const message of (Array.isArray(value.messages) ? value.messages : [])) {
            events.push({ key: String(message.id || crypto.randomUUID()), accountRef: phoneId, field: String(change.field || "messages"), payload: value, message, senderId: String(message.from || ""), conversationId: String(message.from || "") });
          }
          if (!Array.isArray(value.messages) || value.messages.length === 0) {
            events.push({ key: String(value.statuses?.[0]?.id || crypto.randomUUID()), accountRef: phoneId, field: String(change.field || "statuses"), payload: value });
          }
        }
      } else {
        // Instagram Graph webhooks use entry[].messaging[] for DMs.
        const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
        for (const item of messaging) {
          const message = item.message || null;
          if (!message?.mid || item.message?.is_echo === true) continue;
          const senderId = String(item.sender?.id || "");
          events.push({ key: String(message.mid), accountRef, field: "messaging", payload: item, message, senderId, conversationId: senderId });
        }
        // Preserve other Instagram change notifications for later processing.
        for (const change of (Array.isArray(entry.changes) ? entry.changes : [])) {
          events.push({ key: String(change?.value?.id || crypto.randomUUID()), accountRef, field: String(change.field || "change"), payload: change?.value || change });
        }
      }
      for (const event of events) {
        const accountRows = await rest(
          "ema_channel_accounts?select=owner_user_id,enabled&provider=eq." + provider +
          "&external_account_id=eq." + encodeURIComponent(event.accountRef) + "&limit=1"
        );
        const account = Array.isArray(accountRows) ? accountRows[0] : null;
        const ownerUserId = account?.owner_user_id ? String(account.owner_user_id) : null;
        await rest("ema_channel_webhook_events?on_conflict=provider,event_key", {
          method: "POST",
          headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify({ provider, owner_user_id: ownerUserId, event_key: event.key, account_ref: event.accountRef, payload: { field: event.field, value: event.payload } }),
        });
        if (event.message) {
          const message = event.message;
          await rest("ema_channel_messages?on_conflict=provider,external_message_id", {
            method: "POST",
            headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify({
              provider, owner_user_id: ownerUserId, external_message_id: event.key, external_account_id: event.accountRef,
              external_conversation_id: event.conversationId || event.senderId || "",
              sender_id: event.senderId || "", direction: "inbound",
              message_type: message.attachments?.length ? "attachment" : String(message.type || "text"),
              text_body: String(message.text?.body || message.text || ""), media_payload: message, status: "received",
            }),
          });
          stored++;
        }
      }
    }
    return json({ received: true, provider, stored });
  } catch (error) {
    console.error("EMA channel webhook error", error);
    return json({ error: "WEBHOOK_PROCESSING_FAILED" }, 500);
  }
});

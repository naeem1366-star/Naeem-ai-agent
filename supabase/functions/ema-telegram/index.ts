const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const base = () => (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const serviceKey = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const anonKey = () => Deno.env.get("SUPABASE_ANON_KEY") || "";
const telegramToken = () => Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const rest = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(base() + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: serviceKey(),
      Authorization: "Bearer " + serviceKey(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(12000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error("DATABASE_HTTP_" + response.status + ":" + raw.slice(0, 180));
  return raw ? JSON.parse(raw) : null;
};
const telegram = async (method: string, body: Record<string, unknown>) => {
  const token = telegramToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN_MISSING");
  const response = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok !== true) throw new Error("TELEGRAM_" + method + "_FAILED_" + response.status);
  return data.result;
};
const randomSecret = () => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};
async function generateReply(ownerId: string, chatId: string, userText: string, settings: any) {
  const apiKey = Deno.env.get("GEMINI_API_KEY") || "";
  if (!apiKey) return "پیامت دریافت شد 🌿 فعلاً دستیار هوشمند در دسترس نیست؛ کمی بعد دوباره پیام بده.";
  const history = await rest(
    "ema_channel_messages?select=direction,text_body&owner_user_id=eq." + encodeURIComponent(ownerId) +
    "&provider=eq.telegram&external_conversation_id=eq." + encodeURIComponent(chatId) +
    "&order=received_at.desc&limit=12"
  ).catch(() => []);
  const contents = (Array.isArray(history) ? history : [])
    .reverse()
    .filter((m: any) => typeof m.text_body === "string" && m.text_body.trim())
    .map((m: any) => ({
      role: m.direction === "outbound" ? "model" : "user",
      parts: [{ text: String(m.text_body).slice(0, 3000) }],
    }));
  const businessName = String(settings?.business_name || "ایما").slice(0, 100);
  const businessContext = String(settings?.business_context || "").slice(0, 5000);
  const system = [
    "تو دستیار پاسخ‌گوی پیام‌های تلگرام هستی. فقط به فارسی روان و محترمانه پاسخ بده، مگر اینکه مخاطب به زبان دیگری پیام بدهد.",
    "پاسخ کوتاه، مفید و دقیق بده. اطلاعات، قیمت، موجودی یا وعده‌ای را که در زمینه کسب‌وکار نیامده جعل نکن.",
    "اگر درباره پرداخت، بازپرداخت، شکایت، اطلاعات حساس یا تصمیم حقوقی سؤال شد، قول حل قطعی نده و بگو موضوع را به پشتیبان انسانی ارجاع می‌دهی.",
    "نام کسب‌وکار: " + businessName,
    "زمینه کسب‌وکار: " + businessContext,
  ].join("\n");
  if (!contents.length || contents[contents.length - 1]?.role !== "user") {
    contents.push({ role: "user", parts: [{ text: userText.slice(0, 3000) }] });
  }
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.55, maxOutputTokens: 500 },
      }),
      signal: AbortSignal.timeout(25000),
    }
  );
  if (!response.ok) throw new Error("GEMINI_HTTP_" + response.status);
  const result = await response.json();
  const answer = result?.candidates?.[0]?.content?.parts
    ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
    .join("")
    .trim();
  return answer || "پیامت دریافت شد. برای پاسخ دقیق‌تر، لطفاً کمی بعد دوباره تلاش کن.";
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  try {
    if (url.pathname.endsWith("/status") && req.method === "GET") {
      const auth = req.headers.get("Authorization") || "";
      if (!auth.startsWith("Bearer ")) return json({ error: "UNAUTHORIZED" }, 401);
      if (!base() || !serviceKey() || !anonKey()) return json({ error: "SERVER_CONFIGURATION_MISSING" }, 503);
      const identity = await fetch(base() + "/auth/v1/user", {
        headers: { apikey: anonKey(), Authorization: auth },
        signal: AbortSignal.timeout(10000),
      });
      if (!identity.ok) return json({ error: "UNAUTHORIZED" }, 401);
      const user = await identity.json();
      const ownerId = String(user?.id || "");
      if (!ownerId) return json({ error: "UNAUTHORIZED" }, 401);
      const configs = await rest(
        "ema_telegram_bot_config?select=bot_id,bot_username,enabled&owner_user_id=eq." +
        encodeURIComponent(ownerId) + "&limit=1"
      );
      const config = Array.isArray(configs) ? configs[0] : null;
      const messages = await rest(
        "ema_channel_messages?select=sender_name,direction,text_body,received_at,status&owner_user_id=eq." +
        encodeURIComponent(ownerId) + "&provider=eq.telegram&order=received_at.desc&limit=20"
      );
      return json({
        ok: true,
        connected: Boolean(config?.enabled),
        bot: config ? { id: String(config.bot_id || ""), username: String(config.bot_username || "") } : null,
        webhook: config?.enabled ? "active" : "not_configured",
        ai: Deno.env.get("GEMINI_API_KEY") ? "configured" : "missing",
        messages: Array.isArray(messages) ? messages : [],
      });
    }

    if (url.pathname.endsWith("/setup") && req.method === "POST") {
      const auth = req.headers.get("Authorization") || "";
      if (!auth.startsWith("Bearer ")) return json({ error: "UNAUTHORIZED" }, 401);
      if (!base() || !serviceKey() || !anonKey()) return json({ error: "SERVER_CONFIGURATION_MISSING" }, 503);
      if (!telegramToken()) return json({ error: "TELEGRAM_BOT_TOKEN_MISSING", message: "توکن بات در Secrets سرور پیدا نشد." }, 503);
      const identity = await fetch(base() + "/auth/v1/user", {
        headers: { apikey: anonKey(), Authorization: auth },
        signal: AbortSignal.timeout(10000),
      });
      if (!identity.ok) return json({ error: "UNAUTHORIZED" }, 401);
      const user = await identity.json();
      const ownerId = String(user?.id || "");
      if (!ownerId) return json({ error: "UNAUTHORIZED" }, 401);
      const admins = await rest("ema_admin_users?select=user_id&user_id=eq." + encodeURIComponent(ownerId) + "&limit=1");
      if (!Array.isArray(admins) || !admins.length) return json({ error: "ADMIN_REQUIRED" }, 403);
      const bot = await telegram("getMe", {});
      const hookSecret = randomSecret();
      const webhookUrl = base() + "/functions/v1/ema-telegram";
      await telegram("setWebhook", {
        url: webhookUrl,
        secret_token: hookSecret,
        allowed_updates: ["message"],
        drop_pending_updates: false,
      });
      const config = {
        owner_user_id: ownerId,
        bot_id: String(bot.id),
        bot_username: String(bot.username || ""),
        webhook_secret: hookSecret,
        enabled: true,
        updated_at: new Date().toISOString(),
      };
      await rest("ema_telegram_bot_config?on_conflict=owner_user_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(config),
      });
      await rest("ema_channel_accounts?on_conflict=owner_user_id,provider", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          owner_user_id: ownerId,
          provider: "telegram",
          external_account_id: String(bot.id),
          display_name: "@" + String(bot.username || "Telegram bot"),
          enabled: true,
          updated_at: new Date().toISOString(),
        }),
      });
      await rest("ema_channel_automation_settings?on_conflict=owner_user_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          owner_user_id: ownerId,
          auto_reply_enabled: true,
          auto_reply_mode: "safe_auto",
          updated_at: new Date().toISOString(),
        }),
      });
      return json({ ok: true, connected: true, bot: { id: String(bot.id), username: String(bot.username || "") }, webhook: "active", ai: Deno.env.get("GEMINI_API_KEY") ? "configured" : "missing" });
    }

    if (req.method !== "POST") return json({ ok: true, service: "EMA Telegram webhook" });
    const suppliedSecret = req.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
    if (!suppliedSecret) return json({ error: "UNAUTHORIZED" }, 401);
    const configs = await rest(
      "ema_telegram_bot_config?select=owner_user_id,bot_id,webhook_secret,enabled&webhook_secret=eq." +
      encodeURIComponent(suppliedSecret) + "&enabled=eq.true&limit=1"
    );
    const config = configs?.[0];
    if (!config) return json({ error: "UNAUTHORIZED" }, 401);
    const update = await req.json();
    const updateId = String(update?.update_id ?? "");
    const message = update?.message;
    if (!updateId || !message?.chat?.id || !message?.message_id || message?.from?.is_bot) return json({ ok: true });
    const chatId = String(message.chat.id);
    if (message.chat.type !== "private") return json({ ok: true, ignored: "non_private_chat" });
    const eventRows = await rest("ema_channel_webhook_events?on_conflict=provider,event_key", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({
        provider: "telegram",
        event_key: updateId,
        account_ref: String(config.bot_id),
        payload: update,
        owner_user_id: config.owner_user_id,
      }),
    });
    if (!Array.isArray(eventRows) || !eventRows.length) return json({ ok: true, duplicate: true });
    const text = String(message.text || message.caption || "").trim().slice(0, 6000);
    const externalMessageId = chatId + ":" + String(message.message_id);
    await rest("ema_channel_messages?on_conflict=provider,external_message_id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        provider: "telegram",
        external_message_id: externalMessageId,
        external_account_id: String(config.bot_id),
        external_conversation_id: chatId,
        sender_id: String(message.from?.id || ""),
        sender_name: [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ").slice(0, 120),
        direction: "inbound",
        message_type: text ? "text" : "unsupported",
        text_body: text || "[پیام غیرمتنی]",
        status: "received",
        owner_user_id: config.owner_user_id,
      }),
    });
    let answer = "";
    if (!text) {
      answer = "پیامت دریافت شد 🌿 فعلاً می‌تونم به پیام متنی پاسخ بدم.";
    } else if (/^\/start(?:@\w+)?(?:\s|$)/i.test(text)) {
      answer = "سلام! 👋 من دستیار هوشمند این حساب هستم. پیام‌ات رو بنویس تا راهنمایی‌ات کنم.";
    } else {
      const settingsRows = await rest(
        "ema_channel_automation_settings?select=auto_reply_mode,business_name,business_context,escalation_topics&owner_user_id=eq." +
        encodeURIComponent(config.owner_user_id) + "&limit=1"
      );
      const settings = settingsRows?.[0] || {};
      const mode = String(settings.auto_reply_mode || "review");
      if (mode === "off" || mode === "review") {
        answer = "پیامت دریافت شد. همکاران ما در اولین فرصت بررسی می‌کنند. 🌿";
      } else {
        const escalation = /(پرداخت|واریز|کارت.?به.?کارت|بازگشت وجه|پس.?دادن پول|شکایت|اعتراض|لغو سفارش|اطلاعات بانکی|رمز|کد تایید|کد تأیید)/i.test(text);
        if (escalation) {
          answer = "ممنون که اطلاع دادی. این موضوع نیاز به بررسی پشتیبان انسانی داره؛ پیام‌ات ثبت شد تا پیگیری بشه. 🌿";
        } else {
          try {
            answer = await generateReply(String(config.owner_user_id), chatId, text, settings);
          } catch (error) {
            console.error("EMA Telegram AI reply failed", error instanceof Error ? error.message : "unknown");
            answer = "پیامت دریافت شد 🌿 الان امکان پاسخ هوشمند ندارم؛ کمی بعد دوباره پیام بده.";
          }
        }
      }
    }
    const sent = await telegram("sendMessage", { chat_id: message.chat.id, text: answer, reply_parameters: { message_id: message.message_id } });
    await rest("ema_channel_messages?on_conflict=provider,external_message_id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        provider: "telegram",
        external_message_id: chatId + ":bot:" + String(sent.message_id),
        external_account_id: String(config.bot_id),
        external_conversation_id: chatId,
        sender_id: String(config.bot_id),
        sender_name: "EMA Assistant",
        direction: "outbound",
        message_type: "text",
        text_body: answer,
        status: "sent",
        owner_user_id: config.owner_user_id,
        sent_at: new Date().toISOString(),
      }),
    });
    await rest("ema_channel_webhook_events?provider=eq.telegram&event_key=eq." + encodeURIComponent(updateId), {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ processed_at: new Date().toISOString(), processing_error: null }),
    });
    return json({ ok: true });
  } catch (error) {
    console.error("EMA Telegram webhook error", error instanceof Error ? error.message : "unknown");
    return json({ error: "REQUEST_FAILED" }, 500);
  }
});
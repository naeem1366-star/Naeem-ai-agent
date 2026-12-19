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
const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

const linkedUser = async (ownerId: string, chatId: string) => {
  const rows = await rest(
    "ema_telegram_user_links?select=user_id,owner_user_id,telegram_chat_id,is_admin&owner_user_id=eq." +
    encodeURIComponent(ownerId) + "&telegram_chat_id=eq." + encodeURIComponent(chatId) + "&limit=1"
  );
  return rows?.[0] || null;
};

const sendAdminReceipt = async (ownerId: string, photoId: string, caption: string) => {
  const links = await rest(
    "ema_telegram_user_links?select=telegram_chat_id&owner_user_id=eq." +
    encodeURIComponent(ownerId) + "&is_admin=eq.true"
  ).catch(() => []);
  const chats: string[] = [...new Set<string>((links || []).map((row: any) => String(row.telegram_chat_id || "")).filter(Boolean))];
  await Promise.all(chats.map(async (chatId: string) => {
    try {
      await telegram("sendPhoto", { chat_id: chatId, photo: photoId, caption: caption.slice(0, 900) });
    } catch (error) {
      console.warn("EMA Telegram receipt notification failed", error instanceof Error ? error.message : "unknown");
    }
  }));
};

const telegramChargePackages = [
  { amount: 500000, label: "۵۰۰ هزار تومان" },
  { amount: 1000000, label: "۱ میلیون تومان" },
  { amount: 2000000, label: "۲ میلیون تومان" },
  { amount: 6000000, label: "۶ میلیون تومان" },
  { amount: 10000000, label: "۱۰ میلیون تومان" },
];
const telegramMainMenuKeyboard = () => ({
  inline_keyboard: [
    [{ text: "🖼 ساخت تصویر", callback_data: "menu_image" }, { text: "💳 شارژ کیف پول", callback_data: "menu_charge" }],
    [{ text: "❔ راهنما", callback_data: "menu_help" }],
  ],
});
const chargePackagesKeyboard = () => ({
  inline_keyboard: [
    telegramChargePackages.slice(0, 2).map((p) => ({ text: p.label, callback_data: "charge_select:" + p.amount })),
    telegramChargePackages.slice(2, 4).map((p) => ({ text: p.label, callback_data: "charge_select:" + p.amount })),
    [{ text: telegramChargePackages[4].label, callback_data: "charge_select:" + telegramChargePackages[4].amount }],
  ],
});
const createTopupOrder = async (userId: string, amount: number) => {
  const [settingsRows, billingRows] = await Promise.all([
    rest("ema_payment_settings?select=instructions,min_topup_toman,max_topup_toman&singleton=eq.true&limit=1"),
    rest("ema_billing_settings?select=credits_per_toman&singleton=eq.true&limit=1"),
  ]);
  const settings = settingsRows?.[0] || {};
  const min = Math.max(500000, Number(settings.min_topup_toman || 500000));
  const max = Number(settings.max_topup_toman || 50000000);
  if (!Number.isFinite(Number(billingRows?.[0]?.credits_per_toman)) || Number(billingRows?.[0]?.credits_per_toman) <= 0) {
    throw new Error("خرید اعتبار هنوز توسط مدیر فعال نشده است.");
  }
  if (!Number.isSafeInteger(amount) || amount < min || amount > max) {
    throw new Error("مبلغ باید بین " + min.toLocaleString("en-US") + " و " + max.toLocaleString("en-US") + " تومان باشد.");
  }
  const idempotencyKey = "tg-" + crypto.randomUUID();
  const inserted = await rest("ema_payment_orders?select=id,amount_toman,status,created_at", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      user_id: userId, order_type: "wallet_topup", plan_id: null,
      amount_toman: amount, status: "pending", idempotency_key: idempotencyKey,
    }),
  });
  const order = inserted?.[0];
  if (!order?.id) throw new Error("ثبت سفارش شارژ انجام نشد.");
  return { order, instructions: String(settings.instructions || "") };
};

const receivePaymentReceipt = async (ownerId: string, userId: string, chatId: string, message: any) => {
  const orders = await rest(
    "ema_payment_orders?select=id,amount_toman&user_id=eq." + encodeURIComponent(userId) +
    "&status=eq.pending&order=created_at.desc&limit=1"
  );
  const order = orders?.[0];
  if (!order?.id) return "برای ارسال رسید هنوز سفارش شارژی ثبت نشده. ابتدا از دکمهٔ «شارژ کیف پول» یک بسته انتخاب کن.";
  const photos = Array.isArray(message.photo) ? message.photo : [];
  const photo = photos.length ? photos[photos.length - 1] : null;
  if (!photo?.file_id) return "عکس رسید را به‌صورت تصویر بفرست، نه فایل متنی.";
  const fileInfo = await telegram("getFile", { file_id: photo.file_id });
  const filePath = String(fileInfo?.file_path || "");
  if (!filePath || !/\.(jpg|jpeg|png|webp)$/i.test(filePath)) return "فرمت تصویر رسید قابل قبول نیست. لطفاً تصویر JPG یا PNG بفرست.";
  const fileResponse = await fetch("https://api.telegram.org/file/bot" + telegramToken() + "/" + filePath, {
    signal: AbortSignal.timeout(20000),
  });
  if (!fileResponse.ok) throw new Error("TELEGRAM_RECEIPT_DOWNLOAD_FAILED");
  const bytes = new Uint8Array(await fileResponse.arrayBuffer());
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) return "حجم تصویر رسید باید کمتر از ۸ مگابایت باشد.";
  const contentType = filePath.toLowerCase().endsWith(".png") ? "image/png" :
    filePath.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg";
  const extension = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const receiptPath = String(order.id) + "/receipt-" + crypto.randomUUID() + "." + extension;
  const encodedPath = receiptPath.split("/").map(encodeURIComponent).join("/");
  const upload = await fetch(base() + "/storage/v1/object/ema-payment-receipts/" + encodedPath, {
    method: "POST",
    headers: {
      apikey: serviceKey(), Authorization: "Bearer " + serviceKey(),
      "Content-Type": contentType, "x-upsert": "false",
    },
    body: bytes,
    signal: AbortSignal.timeout(30000),
  });
  if (!upload.ok) throw new Error("RECEIPT_STORAGE_UPLOAD_FAILED_" + upload.status);
  const updated = await rest(
    "ema_payment_orders?id=eq." + encodeURIComponent(String(order.id)) +
    "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.pending&select=id",
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        status: "receipt_submitted", payment_reference: null,
        receipt_note: "رسید تصویری از ربات تلگرام ارسال شد",
        receipt_image_path: receiptPath, receipt_submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }),
    }
  );
  if (!updated?.length) throw new Error("ORDER_NOT_RECEIVABLE");
  const profiles = await rest("ema_profiles?select=email,display_name&user_id=eq." + encodeURIComponent(userId) + "&limit=1").catch(() => []);
  const customer = profiles?.[0] || {};
  const caption = "🔔 رسید پرداخت جدید در ایما\nمبلغ: " + Number(order.amount_toman).toLocaleString("en-US") +
    " تومان\nحساب: " + String(customer.display_name || customer.email || userId).slice(0, 100) +
    "\nروش: شارژ کیف پول از تلگرام\nشناسه سفارش: " + String(order.id) +
    "\nوضعیت: در انتظار بررسی مدیر";
  await sendAdminReceipt(ownerId, String(photo.file_id), caption);
  return "رسیدت با موفقیت ثبت شد ✅\nمبلغ: " + Number(order.amount_toman).toLocaleString("en-US") +
    " تومان\nبرای بررسی به مدیر ایما اطلاع دادم. بعد از تأیید، کیف پولت شارژ می‌شود.";
};

async function generateReply(ownerId: string, userId: string, chatId: string, userText: string, settings: any) {
  const history = await rest(
    "ema_channel_messages?select=direction,text_body&owner_user_id=eq." + encodeURIComponent(ownerId) +
    "&provider=eq.telegram&external_conversation_id=eq." + encodeURIComponent(chatId) +
    "&order=received_at.desc&limit=12"
  ).catch(() => []);
  const messages = (Array.isArray(history) ? history : [])
    .reverse()
    .filter((item: any) => typeof item.text_body === "string" && item.text_body.trim())
    .map((item: any) => ({
      role: item.direction === "outbound" ? "assistant" : "user",
      content: String(item.text_body).slice(0, 3000),
    }));
  const system = [
    "تو دستیار هوشمند ایما هستی؛ همان دستیار چندمنظورهٔ ایما. به زبان کاربر و طبیعی پاسخ بده.",
    "کوتاه، دقیق و کاربردی باش. درباره قابلیت‌هایی که واقعاً در همین ربات فعال‌اند اغراق نکن.",
    "برای پرداخت و رسید، از گردش‌کار امن خود ربات استفاده کن؛ هیچ‌وقت پرداخت را خودکار تأیید نکن.",
    "اگر کاربر ساخت تصویر خواست، توضیح تصویر را بگیر و پس از دریافت توضیح، دکمه‌های تأیید و لغو را نمایش بده؛ هرگز از کاربر نخواه دستورهای اسلش تایپ کند.",
    "قابلیت‌های فعلی ربات: گفت‌وگوی هوشمند، پرسش و پاسخ، توضیح امکانات با /help، درخواست شارژ با /charge، ثبت رسید تصویری و پیگیری تأیید پرداخت.",
    "نام کسب‌وکار: " + String(settings?.business_name || "ایما").slice(0, 100),
    "زمینه کسب‌وکار: " + String(settings?.business_context || "").slice(0, 3000),
  ].join("\n");
  const response = await fetch(base() + "/functions/v1/smooth-service/v1/chat/completions", {
    method: "POST",
    headers: {
      apikey: anonKey(), Authorization: "Bearer " + serviceKey(),
      "x-ema-internal-key": serviceKey(), "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      __ema_user_id: userId,
      model: "auto",
      provider: "auto",
      stream: false,
      max_tokens: 1200,
      temperature: 0.65,
      messages: [{ role: "system", content: system }, ...messages, { role: "user", content: userText.slice(0, 4000) }],
    }),
    signal: AbortSignal.timeout(90000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.error?.message || result?.message || "درگاه گفت‌وگوی ایما پاسخ نداد.";
    throw new Error(String(detail).slice(0, 250));
  }
  const answer = result?.choices?.[0]?.message?.content;
  return typeof answer === "string" && answer.trim() ? answer.trim() :
    "پیامت دریافت شد؛ اما پاسخ متنی از موتور گفت‌وگوی ایما دریافت نکردم. دوباره امتحان کن.";
}


const generateTelegramImage = async (userId: string, chatId: string, prompt: string) => {
  const response = await fetch(base() + "/functions/v1/smooth-service/v1/images/generations", {
    method: "POST",
    headers: {
      apikey: anonKey(), Authorization: "Bearer " + serviceKey(),
      "x-ema-internal-key": serviceKey(), "Content-Type": "application/json", Accept: "application/json",
    },
    body: JSON.stringify({ __ema_user_id: userId, model: "auto", prompt, n: 1, size: "1024x1024", output_format: "png" }),
    signal: AbortSignal.timeout(210000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.error?.message || result?.message || "ساخت تصویر ناموفق بود.";
    throw new Error(String(detail).slice(0, 250));
  }
  const item = Array.isArray(result?.data) ? result.data[0] : result?.images?.[0] || result?.output?.[0];
  if (!item) throw new Error("تصویر در پاسخ سرویس پیدا نشد.");
  let bytes: Uint8Array;
  let mime = "image/png";
  const encoded = String(item.b64_json || item.image_base64 || item.base64 || "").replace(/^data:image\/[^;]+;base64,/i, "");
  const imageUrl = String(item.url || item.image_url || "");
  if (encoded) {
    const binary = atob(encoded);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  } else if (imageUrl) {
    const imageResponse = await fetch(imageUrl, { signal: AbortSignal.timeout(45000) });
    if (!imageResponse.ok) throw new Error("دریافت تصویر ساخته‌شده ناموفق بود.");
    mime = imageResponse.headers.get("content-type")?.split(";")[0] || "image/png";
    bytes = new Uint8Array(await imageResponse.arrayBuffer());
  } else {
    throw new Error("فایل تصویر در پاسخ سرویس موجود نبود.");
  }
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error("حجم تصویر خروجی برای تلگرام مناسب نیست.");
  const form = new FormData();
  form.set("chat_id", chatId);
  const imageBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(imageBuffer).set(bytes);
  form.set("photo", new Blob([imageBuffer], { type: mime }), "ema-generated-image.png");
  form.set("caption", "تصویرت با ایما آماده شد 🌿");
  const sent = await fetch("https://api.telegram.org/bot" + telegramToken() + "/sendPhoto", {
    method: "POST", body: form, signal: AbortSignal.timeout(45000),
  });
  const sentResult = await sent.json().catch(() => ({}));
  if (!sent.ok || !sentResult?.ok) throw new Error("ارسال تصویر به تلگرام ناموفق بود.");
  return true;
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
        ai: serviceKey() ? "configured" : "missing",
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
        allowed_updates: ["message", "callback_query"],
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
      await telegram("setMyCommands", {
        commands: [
          { command: "start", description: "شروع و اتصال حساب ایما" },
          { command: "help", description: "نمایش قابلیت‌های دستیار ایما" },
          { command: "charge", description: "ثبت سفارش شارژ کیف پول" },
          { command: "image", description: "درخواست ساخت تصویر" },
        ],
      });
      let avatarSet = false;
      const avatarUrl = Deno.env.get("EMA_TELEGRAM_BOT_AVATAR_URL") ||
        "https://raw.githubusercontent.com/naeem1366-star/Naeem-ai-agent/feature/ema-164-telegram-chat-connector-20261219/supabase/functions/ema-telegram/ema-telegram-avatar.png";
      try {
        const avatarResponse = await fetch(avatarUrl, { signal: AbortSignal.timeout(15000) });
        if (avatarResponse.ok) {
          const avatarBytes = await avatarResponse.arrayBuffer();
          const form = new FormData();
          form.set("photo", JSON.stringify({ type: "static", photo: "attach://ema_avatar" }));
          form.set("ema_avatar", new Blob([avatarBytes], { type: "image/png" }), "ema-avatar.png");
          const profileResponse = await fetch("https://api.telegram.org/bot" + telegramToken() + "/setMyProfilePhoto", {
            method: "POST", body: form, signal: AbortSignal.timeout(20000),
          });
          const profileResult = await profileResponse.json().catch(() => ({}));
          avatarSet = Boolean(profileResponse.ok && profileResult?.ok);
          if (!avatarSet) console.warn("EMA Telegram profile avatar was not applied", profileResult?.description || profileResponse.status);
        }
      } catch (error) {
        console.warn("EMA Telegram profile avatar setup failed", error instanceof Error ? error.message : "unknown");
      }
      return json({ ok: true, connected: true, bot: { id: String(bot.id), username: String(bot.username || "") }, webhook: "active", ai: serviceKey() ? "configured" : "missing", avatar: avatarSet ? "set" : "not_set" });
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
    const callbackQuery = update?.callback_query;
    const message = update?.message || callbackQuery?.message;
    if (!updateId || !message?.chat?.id || !message?.message_id || (message?.from?.is_bot && !callbackQuery)) return json({ ok: true });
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
    if (callbackQuery?.id) {
      await telegram("answerCallbackQuery", { callback_query_id: callbackQuery.id });
    }
    const actor = callbackQuery?.from || message.from || {};
    const callbackData = String(callbackQuery?.data || "");
    const text = (callbackQuery ? callbackData : String(message.text || message.caption || "")).trim().slice(0, 6000);
    const externalMessageId = chatId + ":" + String(message.message_id);
    const isPhoto = Array.isArray(message.photo) && message.photo.length > 0;
    await rest("ema_channel_messages?on_conflict=provider,external_message_id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        provider: "telegram",
        external_message_id: externalMessageId,
        external_account_id: String(config.bot_id),
        external_conversation_id: chatId,
        sender_id: String(actor?.id || ""),
        sender_name: [actor?.first_name, actor?.last_name].filter(Boolean).join(" ").slice(0, 120),
        direction: "inbound",
        message_type: text ? "text" : (isPhoto ? "unsupported" : "unsupported"),
        text_body: text || (isPhoto ? "[تصویر]" : "[پیام غیرمتنی]"),
        status: "received",
        owner_user_id: config.owner_user_id,
      }),
    });

    let answer = "";
    let replyMarkup: Record<string, unknown> | undefined;
    const ownerId = String(config.owner_user_id);
    const previousBotMessages = await rest(
      "ema_channel_messages?select=text_body&owner_user_id=eq." + encodeURIComponent(ownerId) +
      "&provider=eq.telegram&external_conversation_id=eq." + encodeURIComponent(chatId) +
      "&direction=eq.outbound&order=received_at.desc&limit=1"
    ).catch(() => []);
    const botAskedForImage = /توضیح تصویر|توضیح عکس|چه تصویری بسازم|شرح تصویر/i.test(String(previousBotMessages?.[0]?.text_body || ""));
    const linkMatch = text.match(/^\/link(?:@\w+)?\s+(\d{8})\s*$/i);
    if (/^\/start(?:@\w+)?(?:\s|$)/i.test(text)) {
      answer = "سلام 👋 به دستیار ایما خوش اومدی.\nبرای اتصال حساب ایما، داخل اپ یا سایت از بخش اتصال تلگرام یک کد ۸ رقمی بگیر و اینجا بفرست:\n/link 12345678\nبعد از اتصال، از دکمه‌های زیر برای شروع استفاده کن یا هر سؤالی داری مستقیم بنویس.";
      replyMarkup = telegramMainMenuKeyboard();
    } else if (linkMatch) {
      const codeHash = await sha256Hex(linkMatch[1]);
      const codeRows = await rest(
        "ema_telegram_link_codes?select=user_id,expires_at&code_hash=eq." + encodeURIComponent(codeHash) +
        "&used_at=is.null&expires_at=gt." + encodeURIComponent(new Date().toISOString()) + "&limit=1"
      );
      const linkCode = codeRows?.[0];
      if (!linkCode?.user_id) {
        answer = "این کد معتبر نیست یا منقضی شده. از داخل حساب ایما یک کد تازه بگیر؛ هر کد فقط ۱۰ دقیقه اعتبار دارد.";
      } else {
        const linkedUserId = String(linkCode.user_id);
        const adminRows = await rest("ema_admin_users?select=user_id&user_id=eq." + encodeURIComponent(linkedUserId) + "&limit=1").catch(() => []);
        const isAdmin = Array.isArray(adminRows) && adminRows.length > 0;
        await rest("ema_telegram_user_links?on_conflict=owner_user_id,user_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            user_id: linkedUserId, owner_user_id: ownerId,
            telegram_chat_id: chatId, telegram_user_id: String(message.from?.id || ""),
            telegram_username: String(message.from?.username || ""),
            is_admin: isAdmin, updated_at: new Date().toISOString(),
          }),
        });
        await rest("ema_telegram_link_codes?code_hash=eq." + encodeURIComponent(codeHash) + "&used_at=is.null", {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ used_at: new Date().toISOString() }),
        });
        if (isAdmin) {
          await rest("ema_telegram_bot_config?owner_user_id=eq." + encodeURIComponent(ownerId), {
            method: "PATCH", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ admin_chat_id: chatId, updated_at: new Date().toISOString() }),
          });
        }
        answer = isAdmin
          ? "حساب مدیر با موفقیت به ربات وصل شد ✅ از این به بعد اعلان رسیدهای جدید و پرداخت‌های تأییدشده را همین‌جا دریافت می‌کنی."
          : "حساب ایما با موفقیت وصل شد ✅ حالا می‌تونی با دستیار ایما گفت‌وگو کنی و کیف پولت رو از همین‌جا شارژ کنی.";
      }
    } else {
      const link = await linkedUser(ownerId, chatId);
      if (!link) {
        answer = "برای استفاده از امکانات حساب، اول حسابت رو وصل کن:\n۱) داخل اپ یا سایت ایما کد اتصال تلگرام رو بگیر.\n۲) همین‌جا بفرست: /link کد";
      } else if (callbackQuery && callbackData === "menu_charge") {
        answer = "مبلغ شارژ کیف پولت رو انتخاب کن:";
        replyMarkup = chargePackagesKeyboard();
      } else if (callbackQuery && callbackData === "menu_image") {
        answer = "توضیح تصویری که می‌خواهی بسازم را همین‌جا بنویس.";
      } else if (callbackQuery && callbackData === "menu_help") {
        answer = "می‌توانی با ایما گفت‌وگو کنی، تصویر بسازی و کیف پولت را شارژ کنی. برای هر عملیات، دکمه‌های تأیید و ادامه در همین گفتگو نمایش داده می‌شوند.";
        replyMarkup = telegramMainMenuKeyboard();
      } else if (callbackQuery && /^charge_select:(\d+)$/.test(callbackData)) {
        const amount = Number(callbackData.split(":")[1]);
        const allowed = telegramChargePackages.some((p) => p.amount === amount);
        if (!allowed) {
          answer = "این بسته شارژ معتبر نیست. لطفاً یکی از بسته‌های زیر را انتخاب کن.";
          replyMarkup = chargePackagesKeyboard();
        } else {
          const label = telegramChargePackages.find((p) => p.amount === amount)?.label || "";
          answer = "بستهٔ انتخاب‌شده: " + label + "\nبرای ثبت سفارش و دریافت اطلاعات واریز، تأیید کن.";
          replyMarkup = { inline_keyboard: [[
            { text: "تأیید و ادامه پرداخت", callback_data: "charge_confirm:" + amount },
            { text: "لغو", callback_data: "charge_cancel" },
          ]] };
        }
      } else if (callbackQuery && /^charge_confirm:(\d+)$/.test(callbackData)) {
        const amount = Number(callbackData.split(":")[1]);
        if (!telegramChargePackages.some((p) => p.amount === amount)) {
          answer = "مبلغ انتخاب‌شده معتبر نیست. دوباره بسته را انتخاب کن.";
          replyMarkup = chargePackagesKeyboard();
        } else {
          try {
            const created = await createTopupOrder(String(link.user_id), amount);
            answer = "سفارش شارژ ثبت شد ✅\nشناسه سفارش: " + String(created.order.id) +
              "\nمبلغ: " + amount.toLocaleString("en-US") + " تومان\n\n" +
              (created.instructions || "اطلاعات واریز هنوز توسط مدیر تنظیم نشده است.") +
              "\n\nپس از واریز، عکس واضح رسید را همین‌جا به‌صورت تصویر ارسال کن. رسید برای بررسی به پنل مدیریت ایما می‌رود و فقط بعد از تأیید مدیر، کیف پول شارژ می‌شود.";
          } catch (error) {
            answer = error instanceof Error ? error.message : "ثبت سفارش شارژ ناموفق بود.";
            replyMarkup = chargePackagesKeyboard();
          }
        }
      } else if (callbackQuery && callbackData === "charge_cancel") {
        answer = "انتخاب بسته شارژ لغو شد.";
      } else if (isPhoto) {
        try {
          answer = await receivePaymentReceipt(ownerId, String(link.user_id), chatId, message);
        } catch (error) {
          console.error("EMA Telegram receipt processing failed", error instanceof Error ? error.message : "unknown");
          answer = "دریافت رسید با خطا روبه‌رو شد. لطفاً دوباره عکس رو بفرست؛ اگر مشکل ادامه داشت از بخش پشتیبانی ایما پیگیری کن.";
        }
      } else if (/^\/(?:help|starthelp|capabilities)(?:@\w+)?\s*$/i.test(text) ||
          /(چه کارهایی می.?تونی|چه قابلیت.?هایی|چه امکاناتی|راهنما|help|قابلیت.?های ایما)/i.test(text)) {
        answer = "من دستیار ایما هستم 🌿\n\n• گفت‌وگوی هوشمند و پاسخ به سؤال‌ها\n• توضیح، خلاصه‌سازی، ترجمه و کمک در کارهای روزمره\n• نمایش راهنمای قابلیت‌ها با /help\n• ساخت سفارش شارژ کیف پول با /charge مبلغ\n• دریافت عکس رسید و ارسال مستقیم آن برای بررسی مدیر\n• اعلام نتیجهٔ تأیید یا رد پرداخت\n\nنمونه: /charge 500000\nبرای ساخت تصویر: /image توضیح تصویر را بفرست، سپس با /image-confirm تأیید کن. هزینه از کیف پول مشترک ایما کم می‌شود.";
      } else if (/^\/(?:charge|topup|شارژ)(?:@\w+)?(?:\s+([\d,٬]+))?\s*$/i.test(text) ||
          /(چجوری|چطور|چگونه).{0,20}شارژ|(?:کارت|شماره کارت).{0,20}(?:شارژ|واریز)|شارژ.{0,20}(?:کیف پول|اکانت)/i.test(text)) {
        const match = text.match(/^\/(?:charge|topup|شارژ)(?:@\w+)?(?:\s+([\d,٬]+))?\s*$/i);
        const digits = (match?.[1] || "").replace(/[٬,]/g, "");
        const amount = digits ? Number(digits) : 0;
        const settingsRows = await rest("ema_payment_settings?select=instructions,min_topup_toman,max_topup_toman&singleton=eq.true&limit=1");
        const paymentSettings = settingsRows?.[0] || {};
        const min = Math.max(500000, Number(paymentSettings.min_topup_toman || 500000));
        if (!amount) {
          answer = "مبلغ شارژ کیف پولت رو از بین بسته‌های زیر انتخاب کن:";
          replyMarkup = chargePackagesKeyboard();
        } else {
          try {
            const created = await createTopupOrder(String(link.user_id), amount);
            answer = "سفارش شارژ ثبت شد ✅\nشناسه: " + String(created.order.id) +
              "\nمبلغ: " + Number(created.order.amount_toman).toLocaleString("en-US") + " تومان\n\n" +
              (created.instructions || "اطلاعات واریز هنوز توسط مدیر تنظیم نشده است.") +
              "\n\nبعد از واریز، عکس واضح رسید رو همین‌جا بفرست. تا تأیید مدیر، موجودی تغییر نمی‌کنه.";
          } catch (error) {
            answer = error instanceof Error ? error.message : "ثبت سفارش شارژ ناموفق بود.";
          }
        }
      } else if (/^\/(?:image-confirm|confirm-image)\s*$/i.test(text) || (callbackQuery && callbackData === "image-confirm")) {
        const pending = await rest(
          "ema_telegram_pending_actions?select=id,payload&owner_user_id=eq." + encodeURIComponent(ownerId) +
          "&user_id=eq." + encodeURIComponent(String(link.user_id)) + "&telegram_chat_id=eq." + encodeURIComponent(chatId) +
          "&action_type=eq.image&consumed_at=is.null&expires_at=gt." + encodeURIComponent(new Date().toISOString()) +
          "&order=created_at.desc&limit=1"
        );
        const action = pending?.[0];
        const prompt = String(action?.payload?.prompt || "");
        if (!action?.id || !prompt) {
          answer = "درخواست تصویری برای تأیید پیدا نشد یا مهلتش تمام شده. دوباره /image توضیح تصویر رو بفرست.";
        } else {
          await rest("ema_telegram_pending_actions?id=eq." + encodeURIComponent(String(action.id)) + "&consumed_at=is.null", {
            method: "PATCH", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ consumed_at: new Date().toISOString() }),
          });
          try {
            await telegram("sendMessage", { chat_id: chatId, text: "در حال ساخت تصویر با مدل فعال ایما… ممکنه کمی طول بکشه." });
            await generateTelegramImage(String(link.user_id), chatId, prompt);
            answer = "تصویر با موفقیت ساخته و ارسال شد. 🌿";
          } catch (error) {
            answer = "ساخت تصویر انجام نشد: " + (error instanceof Error ? error.message : "خطای نامشخص");
          }
        }
      } else if (/^\/(?:image|photo)(?:@\w+)?(?:\s|$)/i.test(text) || /(?:تصویر|عکس|نقاشی|پوستر|لوگو|طرح).{0,35}(?:بساز|بکش|طراحی کن|ایجاد کن)|(?:بساز|بکش|طراحی کن).{0,35}(?:گاو|گربه|سگ|منظره|پوستر|لوگو|تصویر|عکس)/i.test(text) || (botAskedForImage && text.length > 0 && !text.startsWith("/"))) {
        const prompt = text.replace(/^\/(?:image|photo)(?:@\w+)?\s*/i, "").trim();
        if (!prompt) {
          answer = "توضیح تصویر رو بعد از دستور بنویس. مثال:\n/image یک پوستر مینیمال مشکی و طلایی برای ایما";
        } else {
          await rest("ema_telegram_pending_actions", {
            method: "POST", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({
              owner_user_id: ownerId, user_id: String(link.user_id), telegram_chat_id: chatId,
              action_type: "image", payload: { prompt: prompt.slice(0, 3500) },
              expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
            }),
          });
          answer = "درخواست ساخت تصویر آماده است. قبل از شروع، هزینه از کیف پول ایما محاسبه می‌شود. تأیید می‌کنی؟";
          replyMarkup = { inline_keyboard: [[
            { text: "✅ تأیید و ساخت تصویر", callback_data: "image-confirm" },
            { text: "لغو درخواست", callback_data: "image-cancel" },
          ]] };
        }
      } else if (/^\/image-cancel\s*$/i.test(text) || (callbackQuery && callbackData === "image-cancel")) {
        await rest("ema_telegram_pending_actions?owner_user_id=eq." + encodeURIComponent(ownerId) +
          "&user_id=eq." + encodeURIComponent(String(link.user_id)) + "&telegram_chat_id=eq." + encodeURIComponent(chatId) +
          "&action_type=eq.image&consumed_at=is.null", {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ consumed_at: new Date().toISOString() }),
        });
        answer = "درخواست ساخت تصویر لغو شد.";
      } else if (!text) {
        answer = "پیامت دریافت شد 🌿 برای راهنمای امکانات /help رو بفرست.";
      } else {
        const settingsRows = await rest(
          "ema_channel_automation_settings?select=auto_reply_mode,business_name,business_context,escalation_topics&owner_user_id=eq." +
          encodeURIComponent(ownerId) + "&limit=1"
        );
        const settings = settingsRows?.[0] || {};
        const mode = String(settings.auto_reply_mode || "safe_auto");
        const escalation = /(پرداخت|واریز|کارت.?به.?کارت|بازگشت وجه|پس.?دادن پول|شکایت|اعتراض|لغو سفارش|اطلاعات بانکی|رمز|کد تایید|کد تأیید)/i.test(text);
        if (escalation) {
          answer = "ممنون که اطلاع دادی. این موضوع نیاز به بررسی پشتیبان انسانی داره؛ پیام‌ات ثبت شد تا پیگیری بشه. برای شارژ کیف پول می‌تونی از دستور /charge استفاده کنی.";
        } else if (mode === "off" || mode === "review") {
          answer = "پیامت دریافت شد. همکاران ما در اولین فرصت بررسی می‌کنند. 🌿";
        } else {
          try {
            answer = await generateReply(ownerId, String(link.user_id), chatId, text, settings);
          } catch (error) {
            console.error("EMA Telegram AI reply failed", error instanceof Error ? error.message : "unknown");
            answer = "پیامت دریافت شد 🌿 الان امکان پاسخ هوشمند ندارم؛ کمی بعد دوباره پیام بده.";
          }
        }
      }
    }
    if (callbackQuery?.id) {
      await telegram("answerCallbackQuery", { callback_query_id: callbackQuery.id });
    }
    const sent = await telegram("sendMessage", { chat_id: message.chat.id, text: answer, reply_parameters: { message_id: message.message_id }, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) });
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
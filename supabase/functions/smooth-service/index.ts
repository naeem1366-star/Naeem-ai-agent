import GisooWebSocket from "npm:ws@8.18.0";

// EMA secure gateway: chat + card-to-card billing.
// Provider keys and the Supabase service-role key stay in Edge Function secrets.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });

const jsonBody = async (request: Request) => {
  try { return await request.json(); }
  catch { throw new Error("INVALID_JSON"); }
};

// Per-isolate short TTL caches avoid repeating slow provider catalog and
// free-tier eligibility lookups on every ordinary chat request.
const gisooCatalogCache = new Map<string, { expiresAt: number; data: any }>();
const experientialFreeModelCache = new Map<string, { expiresAt: number; models: string[] }>();
const openrouterFreeModelCache = new Map<string, { expiresAt: number; models: string[] }>();
const PROVIDER_CATALOG_TTL_MS = 60_000;

// Successful Supabase identity checks are cached per Edge isolate for a short
// period. The exact bearer token is the key; never log or return it.
// This removes a serial Auth network round-trip from every chat request.
const identityCache = new Map<string, { userId: string; expiresAt: number }>();
const IDENTITY_CACHE_TTL_MS = 5 * 60_000;
const IDENTITY_CACHE_MAX_ENTRIES = 500;

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const functionMarker = "/smooth-service";
  const functionIndex = pathname.indexOf(functionMarker);
  const route = functionIndex >= 0 ? pathname.slice(functionIndex + functionMarker.length) : pathname;

  const auth = request.headers.get("Authorization") || "";
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return reply({ error: { code: "SERVER_CONFIG_MISSING", message: "پیکربندی امن سرور کامل نیست." } }, 503);
  }

  // Trusted server-to-server calls from the Telegram webhook use the existing
  // service-role secret as an internal credential; it is never sent to clients.
  const internalKey = request.headers.get("x-ema-internal-key") || "";
  const isTrustedInternal = internalKey.length > 0 && internalKey === serviceKey;
  let userId = "";
  if (isTrustedInternal) {
    const internalBody = await request.clone().json().catch(() => null) as any;
    const targetUserId = String(internalBody?.__ema_user_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
      return reply({ error: { code: "INTERNAL_USER_INVALID" } }, 400);
    }
    const identityResponse = await fetch(
      supabaseUrl + "/rest/v1/ema_profiles?select=user_id&user_id=eq." + encodeURIComponent(targetUserId) + "&limit=1",
      { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, Accept: "application/json" }, signal: AbortSignal.timeout(10000) },
    );
    const profileRows = identityResponse.ok ? await identityResponse.json().catch(() => []) : [];
    if (!Array.isArray(profileRows) || !profileRows.length) return reply({ error: { code: "INTERNAL_USER_NOT_FOUND" } }, 404);
    userId = targetUserId;
  } else {
    if (!auth.startsWith("Bearer ")) {
      return reply({ error: { code: "UNAUTHORIZED", message: "برای استفاده از ایما وارد حساب شو." } }, 401);
    }
    const now = Date.now();
    userId = identityCache.get(auth)?.userId || "";
    const cachedIdentity = identityCache.get(auth);
    if (!cachedIdentity || cachedIdentity.expiresAt <= now) {
      identityCache.delete(auth);
      const identityResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: anonKey, Authorization: auth },
        signal: AbortSignal.timeout(12000),
      }).catch((error) => {
        console.error("EMA auth lookup failed", error instanceof Error ? error.message : "network error");
        return null;
      });
      if (!identityResponse?.ok) {
        return reply({ error: { code: "UNAUTHORIZED", message: "نشست ورود معتبر نیست؛ دوباره وارد حساب شو." } }, 401);
      }
      const identity = await identityResponse.json().catch(() => ({}));
      if (typeof identity.id !== "string") {
        return reply({ error: { code: "UNAUTHORIZED", message: "حساب کاربری معتبر نیست." } }, 401);
      }
      userId = identity.id as string;
      let tokenExpiryMs = now + IDENTITY_CACHE_TTL_MS;
      try {
        const token = auth.slice(7).split(".")[1];
        const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
        if (Number.isFinite(payload.exp)) tokenExpiryMs = Math.min(tokenExpiryMs, Number(payload.exp) * 1000);
      } catch { /* The Auth endpoint already validated this token. */ }
      if (tokenExpiryMs > now) {
        if (identityCache.size >= IDENTITY_CACHE_MAX_ENTRIES) {
          for (const [key, value] of identityCache) {
            if (value.expiresAt <= now || identityCache.size >= IDENTITY_CACHE_MAX_ENTRIES - 50) identityCache.delete(key);
            if (identityCache.size < IDENTITY_CACHE_MAX_ENTRIES - 50) break;
          }
        }
        identityCache.set(auth, { userId, expiresAt: tokenExpiryMs });
      }
    }
  }

    const gisooBase = (Deno.env.get("GISOO_BASE_URL") || "https://gisoo.pro/api/v1").replace(/\/+$/, "");
    const gisooKey = Deno.env.get("GISOO_LIVE_API_KEY") || Deno.env.get("GISOO_API_KEY") || "";
    const gisooBaseUrl = (() => { try { return new URL(gisooBase); } catch { return null; } })();
    const gisooBaseAllowed = !!gisooBaseUrl && gisooBaseUrl.protocol === "https:" &&
      ["gisoo.pro", "ir.gisoo.pro"].includes(gisooBaseUrl.hostname.toLowerCase());

  const serviceFetch = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.headers || {}),
      },
    });
    const raw = await response.text();
    let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
    if (!response.ok) {
      console.error("EMA billing database error", response.status, raw.slice(0, 300));
      const error = new Error(data?.message || data?.hint || "DATABASE_REQUEST_FAILED");
      (error as any).status = response.status;
      throw error;
    }
    return data;
  };

  const notifyTelegramAdmin = async (message: string) => {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    if (!token) return;
    try {
      const configs = await serviceFetch("ema_telegram_bot_config?select=owner_user_id,admin_chat_id&enabled=eq.true");
      const targets = new Set<string>();
      for (const config of configs || []) {
        const ownerId = String(config.owner_user_id || "");
        if (ownerId) {
          const linkedAdmins = await serviceFetch(
            "ema_telegram_user_links?select=telegram_chat_id&owner_user_id=eq." +
            encodeURIComponent(ownerId) + "&is_admin=eq.true"
          );
          for (const link of linkedAdmins || []) {
            const chatId = String(link.telegram_chat_id || "");
            if (chatId) targets.add(chatId);
          }
        }
        const legacyChatId = String(config.admin_chat_id || "");
        if (legacyChatId) targets.add(legacyChatId);
      }
      await Promise.all([...targets].map(async (chatId) => {
        const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) console.warn("EMA Telegram admin notification failed", response.status);
      }));
    } catch (error) {
      console.warn("EMA Telegram admin notification failed", error instanceof Error ? error.message : "unknown");
    }
  };

  const notifyTelegramUser = async (targetUserId: string, message: string) => {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    if (!token) return;
    try {
      const links = await serviceFetch("ema_telegram_user_links?select=telegram_chat_id&user_id=eq." +
        encodeURIComponent(targetUserId) + "&limit=1");
      const chatId = String(links?.[0]?.telegram_chat_id || "");
      if (!chatId) return;
      const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: message }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) console.warn("EMA Telegram user notification failed", response.status);
    } catch (error) {
      console.warn("EMA Telegram user notification failed", error instanceof Error ? error.message : "unknown");
    }
  };

  // Issue a short-lived signed upload URL. The media bytes go directly from the
  // Android client to Storage, avoiding large request bodies through this Edge Function.
  if (route === "/v1/media/reference-upload" && request.method === "POST") {
    try {
      const body = await jsonBody(request);
      const contentType = String(body?.content_type || "").toLowerCase();
      const fileName = String(body?.file_name || "reference-media").split(/[\\\\/]/).pop() || "reference-media";
      const fileSize = Number(body?.file_size || 0);
      const allowedTypes = new Set([
        "video/mp4", "video/quicktime",
        "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav",
        "image/jpeg", "image/png", "image/webp",
      ]);
      if (!allowedTypes.has(contentType)) {
        return reply({ error: { code: "REFERENCE_MEDIA_TYPE_INVALID", message: "فرمت فایل مرجع پشتیبانی نمی‌شود." } }, 415);
      }
      const maxBytes = contentType.startsWith("video/") ? 50 * 1024 * 1024
        : contentType.startsWith("audio/") ? 15 * 1024 * 1024 : 16 * 1024 * 1024;
      if (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > maxBytes) {
        return reply({ error: { code: "REFERENCE_MEDIA_SIZE_INVALID", message: "حجم فایل مرجع از سقف مجاز بیشتر است." } }, 413);
      }
      const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 90) || "reference-media";
      const objectPath = userId + "/" + crypto.randomUUID() + "-" + safeName;
      const signedUpload = await fetch(supabaseUrl + "/storage/v1/object/upload/sign/ema-media-references/" + objectPath, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(20000),
      });
      const signedRaw = await signedUpload.text();
      if (!signedUpload.ok) {
        console.error("EMA signed reference upload creation failed", signedUpload.status, signedRaw.slice(0, 240));
        return reply({ error: { code: "REFERENCE_UPLOAD_URL_FAILED", message: "ساخت نشانی بارگذاری امن فایل مرجع ناموفق بود." } }, 502);
      }
      const signedJson = JSON.parse(signedRaw || "{}");
      const token = String(signedJson.token || "");
      const returnedUrl = String(signedJson.url || signedJson.signedURL || "");
      const uploadUrl = returnedUrl.startsWith("https://")
        ? returnedUrl
        : returnedUrl.startsWith("/storage/v1/")
          ? supabaseUrl + returnedUrl
          : returnedUrl.startsWith("/object/")
            ? supabaseUrl + "/storage/v1" + returnedUrl
            : token
              ? supabaseUrl + "/storage/v1/object/upload/sign/ema-media-references/" + objectPath + "?token=" + encodeURIComponent(token)
              : "";
      if (!uploadUrl) throw new Error("REFERENCE_UPLOAD_URL_MISSING");
      return reply({ upload_url: uploadUrl, path: objectPath, content_type: contentType, expires_in: 7200 });
    } catch (error) {
      console.error("EMA reference upload URL error", error instanceof Error ? error.message : "unknown");
      return reply({ error: { code: "REFERENCE_UPLOAD_URL_FAILED", message: "ساخت نشانی بارگذاری فایل مرجع انجام نشد؛ دوباره تلاش کن." } }, 502);
    }
  }

  // Convert an uploaded private object into a short-lived HTTPS URL that Gisoo can fetch.
  if (route === "/v1/media/reference-url" && request.method === "POST") {
    try {
      const body = await jsonBody(request);
      const objectPath = String(body?.path || "");
      if (!objectPath.startsWith(userId + "/") || objectPath.includes("..") || objectPath.length > 240) {
        return reply({ error: { code: "REFERENCE_MEDIA_PATH_INVALID", message: "مسیر فایل مرجع معتبر نیست." } }, 403);
      }
      const signed = await fetch(supabaseUrl + "/storage/v1/object/sign/ema-media-references/" + objectPath, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 3600 }),
        signal: AbortSignal.timeout(20000),
      });
      const signedRaw = await signed.text();
      if (!signed.ok) {
        console.error("EMA reference download signing failed", signed.status, signedRaw.slice(0, 240));
        return reply({ error: { code: "REFERENCE_SIGN_FAILED", message: "ساخت نشانی امن فایل مرجع ناموفق بود." } }, 502);
      }
      const signedJson = JSON.parse(signedRaw || "{}");
      const signedPath = String(signedJson.signedURL || signedJson.signedUrl || "");
      if (!signedPath) throw new Error("REFERENCE_SIGNED_URL_MISSING");
      const signedUrl = signedPath.startsWith("https://")
        ? signedPath
        : signedPath.startsWith("/storage/v1/")
          ? supabaseUrl + signedPath
          : supabaseUrl + "/storage/v1" + (signedPath.startsWith("/") ? signedPath : "/" + signedPath);
      return reply({ url: signedUrl, expires_in: 3600 });
    } catch (error) {
      console.error("EMA reference URL signing error", error instanceof Error ? error.message : "unknown");
      return reply({ error: { code: "REFERENCE_SIGN_FAILED", message: "ساخت نشانی امن فایل مرجع انجام نشد؛ دوباره تلاش کن." } }, 502);
    }
  }

  // Super Admin access is derived only from the server-side admin table.
  // Never trust a client-supplied role or admin flag.
  const isSuperAdmin = async (): Promise<boolean> => {
    const rows = await serviceFetch(
      "ema_admin_users?select=role&user_id=eq." + userId + "&limit=1"
    );
    return Array.isArray(rows) && rows.some((row: any) => String(row?.role || "").toLowerCase() === "superadmin");
  };
  // Manager access is derived from the server-side admin table, never client input.
  const hasAdminAccess = async (): Promise<boolean> => {
    const rows = await serviceFetch("ema_admin_users?select=role&user_id=eq." + userId + "&limit=1");
    return Array.isArray(rows) && rows.length > 0;
  };

  const requireAdmin = async () => {
    const rows = await serviceFetch(`ema_admin_users?select=role&user_id=eq.${userId}&limit=1`);
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("ADMIN_REQUIRED");
    return rows[0].role as string;
  };


  // EMA support desk: all access is mediated by this authenticated Edge Function.
  const supportTicketSelect = "id,user_id,subject,category,status,created_at,updated_at,ema_profiles!ema_support_tickets_user_id_fkey(email,phone,display_name)";
  if (route === "/v1/support/tickets" && request.method === "GET") {
    const rows = await serviceFetch(
      "ema_support_tickets?select=" + supportTicketSelect +
      "&user_id=eq." + userId + "&order=updated_at.desc&limit=100"
    );
    return reply({ tickets: rows || [], isAdmin: false });
  }

  if (route === "/v1/support/admin/tickets" && request.method === "GET") {
    await requireAdmin();
    const rows = await serviceFetch(
      "ema_support_tickets?select=" + supportTicketSelect +
      "&order=updated_at.desc&limit=200"
    );
    return reply({ tickets: rows || [], isAdmin: true });
  }

  if (route === "/v1/support/tickets" && request.method === "POST") {
    const body = await jsonBody(request);
    const subject = String(body?.subject || "").trim().slice(0, 140);
    const message = String(body?.message || "").trim().slice(0, 6000);
    const allowedCategories = ["general", "account", "billing", "technical", "bug", "suggestion"];
    const category = allowedCategories.includes(String(body?.category || "")) ? String(body.category) : "general";
    if (subject.length < 3 || message.length < 1) {
      return reply({ error: { code: "INVALID_TICKET", message: "موضوع و متن پیام را کامل وارد کن." } }, 400);
    }
    const created = await serviceFetch("ema_support_tickets?select=id,user_id,subject,category,status,created_at,updated_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ user_id: userId, subject, category, status: "open" }),
    });
    const ticket = created?.[0];
    if (!ticket?.id) throw new Error("SUPPORT_TICKET_CREATE_FAILED");
    try {
      await serviceFetch("ema_support_messages", {
        method: "POST",
        body: JSON.stringify({ ticket_id: ticket.id, sender_user_id: userId, sender_role: "user", body: message }),
      });
    } catch (error) {
      await serviceFetch("ema_support_tickets?id=eq." + ticket.id, { method: "DELETE" }).catch(() => null);
      throw error;
    }
    return reply({ ok: true, ticket }, 201);
  }

  const supportTicketMatch = route.match(/^\/v1\/support\/tickets\/([0-9a-f-]{36})$/i);
  if (request.method === "GET" && supportTicketMatch) {
    const ticketId = supportTicketMatch[1];
    const rows = await serviceFetch(
      "ema_support_tickets?select=" + supportTicketSelect + "&id=eq." + ticketId + "&limit=1"
    );
    const ticket = rows?.[0];
    if (!ticket) return reply({ error: { code: "TICKET_NOT_FOUND", message: "تیکت پیدا نشد." } }, 404);
    const isAdmin = await serviceFetch("ema_admin_users?select=user_id&user_id=eq." + userId + "&limit=1")
      .then((items: any[]) => Array.isArray(items) && items.length > 0);
    if (ticket.user_id !== userId && !isAdmin) {
      return reply({ error: { code: "TICKET_FORBIDDEN", message: "به این تیکت دسترسی نداری." } }, 403);
    }
    const messages = await serviceFetch(
      "ema_support_messages?select=id,ticket_id,sender_user_id,sender_role,body,created_at&ticket_id=eq." +
      ticketId + "&order=created_at.asc&limit=300"
    );
    return reply({ ticket, messages: messages || [], isAdmin });
  }

  const supportMessageMatch = route.match(/^\/v1\/support\/tickets\/([0-9a-f-]{36})\/messages$/i);
  if (request.method === "POST" && supportMessageMatch) {
    const ticketId = supportMessageMatch[1];
    const body = await jsonBody(request);
    const message = String(body?.message || "").trim().slice(0, 6000);
    if (!message) return reply({ error: { code: "EMPTY_MESSAGE", message: "متن پاسخ را وارد کن." } }, 400);
    const rows = await serviceFetch(
      "ema_support_tickets?select=id,user_id,status&id=eq." + ticketId + "&limit=1"
    );
    const ticket = rows?.[0];
    if (!ticket) return reply({ error: { code: "TICKET_NOT_FOUND", message: "تیکت پیدا نشد." } }, 404);
    const adminRows = await serviceFetch("ema_admin_users?select=user_id&user_id=eq." + userId + "&limit=1");
    const isAdmin = Array.isArray(adminRows) && adminRows.length > 0;
    if (ticket.user_id !== userId && !isAdmin) {
      return reply({ error: { code: "TICKET_FORBIDDEN", message: "به این تیکت دسترسی نداری." } }, 403);
    }
    const inserted = await serviceFetch("ema_support_messages?select=id,ticket_id,sender_user_id,sender_role,body,created_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        ticket_id: ticketId, sender_user_id: userId,
        sender_role: isAdmin ? "support" : "user", body: message,
      }),
    });
    await serviceFetch("ema_support_tickets?id=eq." + ticketId, {
      method: "PATCH",
      body: JSON.stringify({ status: isAdmin ? "answered" : "open", updated_at: new Date().toISOString() }),
    });
    return reply({ ok: true, message: inserted?.[0] || null });
  }

  // Automatic chat prioritizes APInex free-category Claude Opus, GPT-6 Luna and DeepSeek; existing free routes remain fallbacks.
  // Never silently select a paid model. APInex credentials remain server-side.
  const displayModelName = (modelId: string): string => {
    const raw = String(modelId || "");
    const id = raw.replace(/^free\//i, "").replace(/:free$/i, "");
    const known: Record<string, string> = {
      "nvidia/nemotron-3.5-lightning": "NVIDIA Nemotron 3.5 Lightning",
      "nvidia/nemotron-3.5-super-vl": "NVIDIA Nemotron 3.5 Super VL",
      "nvidia/nemotron-3-ultra-550b-a55b": "NVIDIA Nemotron 3 Ultra",
      "claude-opus-4.6": "Claude Opus 4.6",
      "claude-sonnet-4.6": "Claude Sonnet 4.6",
      "gpt-6-luna": "GPT-6 Luna",
      "deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
      "openai/gpt-oss-120b": "GPT OSS 120B",
      "gpt-oss-120b": "GPT OSS 120B",
    };
    return known[id.toLowerCase()] || known[raw.toLowerCase()] ||
      id.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  };
  const aiProviderConfigs = (): any[] => {
    const experientialKey = Deno.env.get("EXPLABS_API_KEY") || "";
    const experientialFreeModel = (Deno.env.get("EXPLABS_FREE_CHAT_MODEL") || "gpt-6-luna").replace(/:free$/i, "") + ":free";
    const netarzKey = Deno.env.get("NETARZ_API_KEY") || Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
    const netarzBase = (Deno.env.get("NETARZ_BASE_URL") || Deno.env.get("CHAT_PRIMARY_BASE_URL") || "https://netarz.ir/api/ai/v1").replace(/\/+$/, "");
    const gapKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
    const gapBase = (Deno.env.get("CHAT_SECONDARY_BASE_URL") || "https://api.gapgpt.app/v1").replace(/\/+$/, "");
    const cloudflareToken = (Deno.env.get("CLOUDFLARE_API_TOKEN") || Deno.env.get("Cloudflare_EMA_Workers_AI") || "");
    const cloudflareAccountId = (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") || "0eb418e8871fcd2072e620254b6084d1");
    const cloudflareFreeOnly = Deno.env.get("CLOUDFLARE_WORKERS_AI_FREE_ONLY") !== "false";
    const openRouterKey = Deno.env.get("OPENROUTER_API_KEY") || "";
    const openRouterBase = "https://openrouter.ai/api/v1";
    const openRouterModel = Deno.env.get("OPENROUTER_CHAT_MODEL") || "openai/gpt-4o";
    return [
      ...(cloudflareToken && cloudflareAccountId && cloudflareFreeOnly ? [{
        name: "Cloudflare Workers AI", key: cloudflareToken,
        base: "https://api.cloudflare.com/client/v4/accounts/" + cloudflareAccountId + "/ai/v1",
        model: "@cf/meta/llama-3.1-8b-instruct-fast",
        visionModel: "@cf/qwen/qwen3.8-27b",
        imageModel: "@cf/black-forest-labs/flux-1-schnell",
        speechModel: "", cloudflare: true,
      }] : []),
      // Restore the pre-APInex automatic routing configuration.
      // APInex stays out of automatic chat until billing eligibility is confirmed.
      ...(experientialKey ? [{
        name: "Experiential Labs", key: experientialKey,
        base: "https://api.experientiallabs.ai/v1",
        model: experientialFreeModel,
        visionModel: experientialFreeModel,
        imageModel: "", speechModel: "", experiential: true,
      }] : []),
      // Groq remains an independent free fallback after OpenRouter.
      {
        name: "Groq", key: Deno.env.get("GROQ_API_KEY") || "",
        base: "https://api.groq.com/openai/v1",
        model: Deno.env.get("GROQ_CHAT_MODEL") || "openai/gpt-oss-120b",
        visionModel: Deno.env.get("GROQ_VISION_MODEL") || "qwen/qwen3.8-27b",
        imageModel: "", speechModel: "",
      },
      // Second Groq credential: retry the same free route with key 2 if key 1 fails.
      {
        name: "Groq", key: Deno.env.get("GROQ_API_KEY2") || "",
        base: "https://api.groq.com/openai/v1",
        model: Deno.env.get("GROQ_CHAT_MODEL") || "openai/gpt-oss-120b",
        visionModel: Deno.env.get("GROQ_VISION_MODEL") || "qwen/qwen3.8-27b",
        imageModel: "", speechModel: "",
      },
      // Z.ai standard API remains available after the requested Experiential -> Groq order.
      ...((Deno.env.get("ZAI_API_KEY") || "") && Deno.env.get("ZAI_CHAT_ENABLED") !== "false" ? [{
        name: "Z.ai", key: Deno.env.get("ZAI_API_KEY") || "",
        base: "https://api.z.ai/api/paas/v4",
        model: Deno.env.get("ZAI_CHAT_MODEL") || "glm-5.4",
        visionModel: "", imageModel: "", speechModel: "",
      }] : []),
      {
        name: "Gemini", key: Deno.env.get("GEMINI_API_KEY") || "",
        base: "https://generativelanguage.googleapis.com/v1beta",
        model: Deno.env.get("GEMINI_CHAT_MODEL") || "gemini-3.8-flash",
        visionModel: Deno.env.get("GEMINI_VISION_MODEL") || Deno.env.get("GEMINI_CHAT_MODEL") || "gemini-3.8-flash",
        imageModel: "", speechModel: "", gemini: true,
      },
      {
        name: "NetArz", key: netarzKey, base: netarzBase,
        model: Deno.env.get("NETARZ_CHAT_MODEL") || "gpt-6-luna",
        visionModel: Deno.env.get("NETARZ_VISION_MODEL") || Deno.env.get("CHAT_PRIMARY_VISION_MODEL") || Deno.env.get("CHAT_PRIMARY_MODEL") || "gpt-4o-mini",
        imageModel: Deno.env.get("NETARZ_IMAGE_MODEL") || "gpt-image-1-mini",
        speechModel: Deno.env.get("NETARZ_TTS_MODEL") || Deno.env.get("CHAT_PRIMARY_TTS_MODEL") || "gpt-4o-mini-tts",
      },
      ...(openRouterKey ? [{
        name: "OpenRouter", key: openRouterKey, base: openRouterBase,
        model: openRouterModel, visionModel: openRouterModel,
        imageModel: "", speechModel: "",
        extraHeaders: {
          "HTTP-Referer": Deno.env.get("OPENROUTER_HTTP_REFERER") || "https://ema.app",
          "X-OpenRouter-Title": "EMA",
        },
      }] : []),
      {
        name: "GapGPT", key: gapKey, base: gapBase,
        model: Deno.env.get("CHAT_SECONDARY_MODEL") || Deno.env.get("CHAT_FREE_MODEL") || "gpt-4o-mini",
        visionModel: Deno.env.get("CHAT_SECONDARY_VISION_MODEL") || Deno.env.get("CHAT_FREE_MODEL") || "gpt-4o-mini",
        imageModel: Deno.env.get("CHAT_SECONDARY_IMAGE_MODEL") || "gpt-image-2",
        speechModel: Deno.env.get("CHAT_SECONDARY_TTS_MODEL") || "gpt-4o-mini-tts",
      },
    ].filter((provider) => provider.key && provider.base.startsWith("https://"));
  };

  const geminiContentsFromMessages = (messages: any[]) => {
    let systemText = "";
    const contents: any[] = [];
    for (const message of messages) {
      const role = String(message?.role || "user");
      const content = message?.content;
      if (role === "system" || role === "developer") {
        const text = typeof content === "string" ? content : JSON.stringify(content ?? "");
        systemText += (systemText ? "\n\n" : "") + text;
        continue;
      }
      const geminiRole = role === "assistant" ? "model" : "user";
      const parts: any[] = [];
      const addTextOrImage = (item: any) => {
        if (typeof item === "string") { if (item) parts.push({ text: item }); return; }
        if (!item || typeof item !== "object") return;
        if (item.type === "text" && typeof item.text === "string") parts.push({ text: item.text });
        if (item.type === "image_url") {
          const imageUrl = typeof item.image_url === "string" ? item.image_url : item.image_url?.url;
          if (typeof imageUrl === "string") {
            const match = imageUrl.match(/^data:([^;,]+);base64,(.+)$/s);
            if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
          }
        }
      };
      if (typeof content === "string") addTextOrImage(content);
      else if (Array.isArray(content)) content.forEach(addTextOrImage);
      if (!parts.length) parts.push({ text: " " });
      const previous = contents[contents.length - 1];
      if (previous?.role === geminiRole) previous.parts.push(...parts);
      else contents.push({ role: geminiRole, parts });
    }
    return { systemText, contents };
  };

  const callChatProvider = async (provider: any, payload: any, timeoutMs: number) => {
    if (!provider.gemini) {
      // Apply the timeout only until response headers arrive. Keeping the request
      // signal alive would abort a healthy SSE body while Android is still reading it.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(provider.base + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + provider.key, "Content-Type": "application/json", Accept: "application/json", ...(provider.extraHeaders || {}) },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        return response;
      } catch (error) {
        clearTimeout(timeout);
        throw error;
      }
    }
    const converted = geminiContentsFromMessages(payload.messages || []);
    const generationConfig: any = {
      maxOutputTokens: Math.min(8192, Math.max(1, Number(payload.max_tokens) || 2048)),
    };
    if (typeof payload.temperature === "number") generationConfig.temperature = Math.min(1, Math.max(0, payload.temperature));
    const geminiBody: any = { contents: converted.contents, generationConfig };
    if (converted.systemText) geminiBody.systemInstruction = { parts: [{ text: converted.systemText }] };
    const upstream = await fetch(provider.base + "/models/" + encodeURIComponent(payload.model || provider.model) + ":generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": provider.key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(geminiBody),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const raw = await upstream.text();
    if (!upstream.ok) return new Response(raw, { status: upstream.status, headers: { "Content-Type": "application/json" } });
    let data: any = {};
    try { data = JSON.parse(raw); } catch { return new Response(JSON.stringify({ error: { message: "Invalid Gemini JSON" } }), { status: 502 }); }
    const text = (data?.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || "").join("");
    const usage = data?.usageMetadata || {};
    const normalized = {
      id: data.responseId || crypto.randomUUID(),
      object: "chat.completion",
      model: data.modelVersion || payload.model || provider.model,
      choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: data?.candidates?.[0]?.finishReason || "stop" }],
      usage: {
        prompt_tokens: Number(usage.promptTokenCount || 0),
        completion_tokens: Number(usage.candidatesTokenCount || 0),
        total_tokens: Number(usage.totalTokenCount || 0),
      },
    };
    return new Response(JSON.stringify(normalized), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const requestAiWithFallback = async (
    path: string,
    providers: ReturnType<typeof aiProviderConfigs>,
    payloadFor: (provider: ReturnType<typeof aiProviderConfigs>[number]) => unknown,
    timeoutMs: number,
    fallbackOnNonRetryable = false,
  ) => {
    let lastFailure = "provider_unavailable";
    for (const provider of providers) {
      try {
        const providerPayload: any = payloadFor(provider);
        const response = provider.gemini && path === "/chat/completions"
          ? await callChatProvider(provider, providerPayload, timeoutMs)
          : await fetch(provider.base + path, {
              method: "POST",
              headers: {
                Authorization: "Bearer " + provider.key,
                "Content-Type": "application/json",
                Accept: "application/json",
                ...(provider.extraHeaders || {}),
              },
              body: JSON.stringify(providerPayload),
              signal: AbortSignal.timeout(timeoutMs),
            });
        if (response.ok) return { provider, response, raw: "" };
        const raw = await response.text();
        lastFailure = provider.name + "_http_" + response.status;
        // Keep NetArz as the actual primary: only retryable upstream/rate-limit failures
        // may fall through to GapGPT. Authentication, model, permission and credit errors
        // must be shown instead of silently charging the secondary provider.
        const retryable = response.status === 408 || response.status === 425 ||
          response.status === 429 || response.status >= 500;
        console.warn(retryable ? "EMA AI provider transient failure; trying fallback" : "EMA AI provider rejected request; fallback blocked", {
          provider: provider.name, status: response.status, detail: raw.slice(0, 240),
        });
        if (!retryable && !fallbackOnNonRetryable) break;
        continue;
      } catch (error) {
        lastFailure = provider.name + "_" + (error instanceof Error ? error.message : "network_error");
        console.warn("EMA AI provider connection failed; trying fallback", { provider: provider.name });
      }
    }
    return { provider: null, response: null, raw: "", error: lastFailure };
  };

  try {
    // Account-scoped personal memory. All writes are server-side and tied to the verified Auth user.
    if (route === "/v1/memory/items" && request.method === "GET") {
      const items = await serviceFetch(
        `ema_memory_items?select=id,memory_type,content,confidence,sensitivity,pinned,updated_at&user_id=eq.${userId}&order=pinned.desc,updated_at.desc&limit=100`
      );
      return reply({ items: items || [], sync: "account" });
    }

    if (route === "/v1/memory/items" && request.method === "POST") {
      const body = await jsonBody(request);
      const content = String(body?.content || "").trim();
      const memoryType = String(body?.memoryType || "note");
      const source = String(body?.source || "user_explicit");
      const sensitivity = String(body?.sensitivity || "normal");
      if (!content || content.length > 4000 ||
          !["preference", "fact", "project", "decision", "note", "correction"].includes(memoryType) ||
          !["user_explicit", "user_correction", "assistant_suggested", "imported"].includes(source) ||
          !["normal", "sensitive"].includes(sensitivity)) {
        return reply({ error: { code: "INVALID_MEMORY", message: "اطلاعات حافظه معتبر نیست." } }, 400);
      }
      // Never promote inferred or sensitive information into durable memory without user action.
      if (source === "assistant_suggested" || sensitivity === "sensitive") {
        return reply({ error: { code: "MEMORY_REQUIRES_APPROVAL", message: "ذخیره این نوع اطلاعات به تأیید صریح کاربر نیاز دارد." } }, 403);
      }
      const normalizedKey = content.toLocaleLowerCase("fa-IR").replace(/\s+/g, " ").slice(0, 4000);
      const rows = await serviceFetch("ema_memory_items?on_conflict=user_id,normalized_key", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify({
          user_id: userId, memory_type: memoryType, content, normalized_key: normalizedKey,
          confidence: source === "user_correction" ? 1 : 0.95, source, sensitivity,
          updated_at: new Date().toISOString(),
        }),
      });
      return reply({ item: rows?.[0] || null }, 201);
    }

    const memoryDelete = route.match(/^\/v1\/memory\/items\/([0-9a-f-]{36})$/i);
    if (memoryDelete && request.method === "DELETE") {
      await serviceFetch(`ema_memory_items?id=eq.${memoryDelete[1]}&user_id=eq.${userId}`, { method: "DELETE" });
      return reply({ ok: true });
    }

    if (route === "/v1/memory/profile" && request.method === "GET") {
      const rows = await serviceFetch(
        `ema_profiles?select=display_name,preferences,memory_sync_enabled&user_id=eq.${userId}&limit=1`
      );
      return reply({ profile: rows?.[0] || { display_name: "", preferences: {}, memory_sync_enabled: true } });
    }

    if (route === "/v1/memory/profile" && request.method === "PATCH") {
      const body = await jsonBody(request);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body?.displayName === "string") patch.display_name = body.displayName.trim().slice(0, 80);
      if (body?.preferences && typeof body.preferences === "object" && !Array.isArray(body.preferences)) {
        patch.preferences = body.preferences;
      }
      if (typeof body?.memorySyncEnabled === "boolean") patch.memory_sync_enabled = body.memorySyncEnabled;
      const rows = await serviceFetch(`ema_profiles?user_id=eq.${userId}`, {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(patch),
      });
      return reply({ profile: rows?.[0] || null });
    }

    if (route === "/v1/memory/learning-events" && request.method === "GET") {
      const events = await serviceFetch(
        `ema_learning_events?select=id,event_type,summary,status,created_at&user_id=eq.${userId}&order=created_at.desc&limit=20`
      );
      return reply({ events: events || [] });
    }

    if (route === "/v1/memory/learning-events" && request.method === "POST") {
      const body = await jsonBody(request);
      const eventType = String(body?.eventType || "");
      const summary = String(body?.summary || "").trim();
      if (!["correction", "preference_signal", "task_outcome", "memory_review", "user_feedback"].includes(eventType) ||
          !summary || summary.length > 2000) {
        return reply({ error: { code: "INVALID_LEARNING_EVENT", message: "گزارش یادگیری معتبر نیست." } }, 400);
      }
      const rows = await serviceFetch("ema_learning_events?select=id,event_type,status,created_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ user_id: userId, event_type: eventType, summary, status: "pending" }),
      });
      return reply({ event: rows?.[0] || null }, 201);
    }

    // OpenRouter live model catalog. Restricted to super-admin; API key never leaves the server.
    if (route === "/v1/ai/openrouter/models" && request.method === "GET") {
      if (!(await isSuperAdmin())) {
        return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      }
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      const modalityParam = String(url.searchParams.get("output_modalities") || "text").trim();
      const allowedModalities = new Set(["text", "image", "audio", "video", "speech", "transcription", "embeddings", "all"]);
      const modality = allowedModalities.has(modalityParam) ? modalityParam : "text";
      const q = String(url.searchParams.get("q") || "").trim().slice(0, 100);
      const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") || 100)));
      const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
      const params = new URLSearchParams({ output_modalities: modality, limit: String(limit), offset: String(offset) });
      if (q) params.set("q", q);
      try {
        const upstream = await fetch("https://openrouter.ai/api/v1/models?" + params.toString(), {
          method: "GET",
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) {
          console.error("EMA OpenRouter catalog request failed", { status: upstream.status, detail: raw.slice(0, 240) });
          return reply({ error: { code: "OPENROUTER_CATALOG_HTTP_" + upstream.status, message: "دریافت فهرست مدل‌های OpenRouter ناموفق بود." } }, upstream.status === 401 || upstream.status === 403 ? 502 : 503);
        }
        const catalog = JSON.parse(raw);
        const rows = Array.isArray(catalog?.data) ? catalog.data : [];
        return reply({
          provider: "OpenRouter",
          modality,
          total_count: Number(catalog?.total_count || rows.length),
          limit, offset,
          models: rows.map((item: any) => ({
            id: String(item?.id || ""),
            name: String(item?.name || item?.id || ""),
            description: String(item?.description || ""),
            context_length: Number(item?.context_length || 0),
            input_modalities: item?.architecture?.input_modalities || [],
            output_modalities: item?.architecture?.output_modalities || [],
            pricing: item?.pricing || {},
            supported_parameters: item?.supported_parameters || [],
            top_provider: item?.top_provider || null,
          })).filter((item: any) => item.id),
        });
      } catch (error) {
        console.error("EMA OpenRouter catalog request error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_CATALOG_UNAVAILABLE", message: "ارتباط با فهرست مدل‌های OpenRouter برقرار نشد." } }, 502);
      }
    }

    // OpenRouter account/key status. Exposes safe metadata only; never returns the API key.
    if (route === "/v1/ai/openrouter/key-status" && request.method === "GET") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      try {
        const upstream = await fetch("https://openrouter.ai/api/v1/key", {
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          signal: AbortSignal.timeout(15000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) return reply({ error: { code: "OPENROUTER_KEY_STATUS_HTTP_" + upstream.status, message: "بررسی وضعیت کلید OpenRouter ناموفق بود." } }, 502);
        const info = JSON.parse(raw)?.data || {};
        return reply({
          provider: "OpenRouter",
          valid: true,
          label: String(info.label || ""),
          limit_usd: info.limit ?? null,
          remaining_usd: info.limit_remaining ?? null,
          usage_usd: info.usage ?? null,
          expires_at: info.expires_at ?? null,
          is_free_tier: info.is_free_tier ?? null,
          free_model_daily_requests: info.free_model_daily_requests ?? null,
        });
      } catch (error) {
        console.error("EMA OpenRouter key status error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_KEY_STATUS_UNAVAILABLE", message: "بررسی وضعیت کلید OpenRouter ممکن نشد." } }, 502);
      }
    }

    // OpenRouter dedicated video API. Super-admin only; the OpenRouter key never leaves the server.
    // The initial manager lane is deliberately cost-capped to Wan 3.0, 5 seconds, 720p.
    if (route === "/v1/ai/openrouter/video-models" && request.method === "GET") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      try {
        const upstream = await fetch("https://openrouter.ai/api/v1/videos/models", {
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) return reply({ error: { code: "OPENROUTER_VIDEO_CATALOG_HTTP_" + upstream.status, message: "دریافت فهرست مدل‌های ویدیو ناموفق بود." } }, 502);
        const catalog = JSON.parse(raw);
        const rows = Array.isArray(catalog?.data) ? catalog.data : [];
        return reply({
          provider: "OpenRouter",
          total_count: rows.length,
          recommended_model: "alibaba/wan-3.0",
          manager_defaults: { model: "alibaba/wan-3.0", duration: 5, resolution: "720p", aspect_ratio: "9:16" },
          models: rows.map((item: any) => ({
            id: String(item?.id || ""),
            name: String(item?.name || item?.id || ""),
            description: String(item?.description || ""),
            pricing: item?.pricing || null,
            pricing_skus: item?.pricing_skus || null,
            supported_durations: item?.supported_durations || [],
            supported_resolutions: item?.supported_resolutions || [],
            supported_aspect_ratios: item?.supported_aspect_ratios || [],
            supported_frame_images: item?.supported_frame_images ?? null,
            generate_audio: item?.generate_audio ?? null,
            input_modalities: item?.architecture?.input_modalities || [],
            output_modalities: item?.architecture?.output_modalities || ["video"],
          })).filter((item: any) => item.id),
        });
      } catch (error) {
        console.error("EMA OpenRouter video catalog error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_VIDEO_CATALOG_UNAVAILABLE", message: "ارتباط با فهرست مدل‌های ویدیو برقرار نشد." } }, 502);
      }
    }

    if (route === "/v1/ai/openrouter/videos" && request.method === "POST") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      try {
        const body = await jsonBody(request);
        const prompt = String(body?.prompt || "").trim().slice(0, 5000);
        const aspectRatio = String(body?.aspect_ratio || "9:16");
        if (prompt.length < 8) return reply({ error: { code: "VIDEO_PROMPT_INVALID", message: "توضیح ویدیو باید حداقل ۸ نویسه باشد." } }, 400);
        if (!["9:16", "16:9", "1:1"].includes(aspectRatio)) {
          return reply({ error: { code: "VIDEO_ASPECT_RATIO_INVALID", message: "نسبت تصویر پشتیبانی نمی‌شود." } }, 400);
        }
        // Fixed model and conservative generation settings protect the shared $100 key limit.
        const payload = {
          model: "alibaba/wan-3.0",
          prompt,
          duration: 5,
          resolution: "720p",
          aspect_ratio: aspectRatio,
        };
        const upstream = await fetch("https://openrouter.ai/api/v1/videos", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            Accept: "application/json",
            "HTTP-Referer": Deno.env.get("OPENROUTER_HTTP_REFERER") || "https://ema.app",
            "X-OpenRouter-Title": "EMA Manager Video",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(30000),
        });
        const raw = await upstream.text();
        let result: any = {};
        try { result = raw ? JSON.parse(raw) : {}; } catch { result = {}; }
        if (!upstream.ok) {
          console.error("EMA OpenRouter video submit failed", upstream.status, raw.slice(0, 500));
          return reply({ error: { code: "OPENROUTER_VIDEO_SUBMIT_HTTP_" + upstream.status, message: "ارسال درخواست تولید ویدیو به OpenRouter ناموفق بود.", detail: result?.error?.message || null } }, upstream.status === 400 ? 400 : 502);
        }
        return reply({
          ok: true,
          provider: "OpenRouter",
          model: payload.model,
          settings: { duration: payload.duration, resolution: payload.resolution, aspect_ratio: payload.aspect_ratio },
          job: { id: result.id || null, status: result.status || "pending", polling_url: result.polling_url || null },
          message: "درخواست ثبت شد؛ برای دریافت نتیجه وضعیت کار را پیگیری کن.",
        }, 202);
      } catch (error) {
        console.error("EMA OpenRouter video submit error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_VIDEO_SUBMIT_FAILED", message: "ثبت درخواست تولید ویدیو انجام نشد." } }, 502);
      }
    }

    const openRouterVideoContentMatch = route.match(/^\/v1\/ai\/openrouter\/videos\/([A-Za-z0-9_-]{6,160})\/content$/);
    if (openRouterVideoContentMatch && request.method === "GET") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      const upstream = await fetch("https://openrouter.ai/api/v1/videos/" + openRouterVideoContentMatch[1] + "/content?index=0", {
        headers: { Authorization: "Bearer " + key },
        signal: AbortSignal.timeout(60000),
      }).catch(() => null);
      if (!upstream) return reply({ error: { code: "OPENROUTER_VIDEO_DOWNLOAD_FAILED", message: "دریافت فایل ویدیو از OpenRouter ناموفق بود." } }, 502);
      if (!upstream.ok) {
        const detail = await upstream.text().catch(() => "");
        return reply({ error: { code: "OPENROUTER_VIDEO_DOWNLOAD_HTTP_" + upstream.status, message: "فایل ویدیو هنوز آماده نیست یا قابل دریافت نیست.", detail: detail.slice(0, 300) } }, upstream.status);
      }
      return new Response(upstream.body, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": upstream.headers.get("Content-Type") || "video/mp4",
          "Content-Disposition": 'attachment; filename="ema-openrouter-video.mp4"',
          ...(upstream.headers.get("Content-Length") ? { "Content-Length": upstream.headers.get("Content-Length")! } : {}),
        },
      });
    }

    const openRouterVideoJobMatch = route.match(/^\/v1\/ai\/openrouter\/videos\/([A-Za-z0-9_-]{6,160})$/);
    if (openRouterVideoJobMatch && request.method === "GET") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      try {
        const upstream = await fetch("https://openrouter.ai/api/v1/videos/" + openRouterVideoJobMatch[1], {
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        const raw = await upstream.text();
        let status: any = {};
        try { status = raw ? JSON.parse(raw) : {}; } catch { status = {}; }
        if (!upstream.ok) return reply({ error: { code: "OPENROUTER_VIDEO_STATUS_HTTP_" + upstream.status, message: "خواندن وضعیت تولید ویدیو ناموفق بود." } }, 502);
        return reply({
          id: status.id || openRouterVideoJobMatch[1],
          status: status.status || "unknown",
          error: status.error || null,
          usage: status.usage || null,
          download_path: status.status === "completed" ? "/v1/ai/openrouter/videos/" + openRouterVideoJobMatch[1] + "/content" : null,
        });
      } catch (error) {
        console.error("EMA OpenRouter video status error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_VIDEO_STATUS_UNAVAILABLE", message: "بررسی وضعیت ویدیو ممکن نشد." } }, 502);
      }
    }

    // Dedicated OpenRouter Image API catalog, with live provider capabilities.
    if (route === "/v1/ai/openrouter/image-models" && request.method === "GET") {
      if (!(await isSuperAdmin())) return reply({ error: { code: "ADMIN_REQUIRED", message: "دسترسی مدیر ارشد لازم است." } }, 403);
      const key = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (!key) return reply({ error: { code: "OPENROUTER_NOT_CONFIGURED", message: "کلید OpenRouter روی سرور تنظیم نشده است." } }, 503);
      try {
        const upstream = await fetch("https://openrouter.ai/api/v1/images/models", {
          headers: { Authorization: "Bearer " + key, Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) return reply({ error: { code: "OPENROUTER_IMAGE_CATALOG_HTTP_" + upstream.status, message: "دریافت فهرست مدل‌های تصویر ناموفق بود." } }, 502);
        const catalog = JSON.parse(raw);
        const rows = Array.isArray(catalog?.data) ? catalog.data : [];
        return reply({
          provider: "OpenRouter",
          total_count: rows.length,
          models: rows.map((item: any) => ({
            id: String(item?.id || ""),
            name: String(item?.name || item?.id || ""),
            description: String(item?.description || ""),
            input_modalities: item?.architecture?.input_modalities || [],
            output_modalities: item?.architecture?.output_modalities || [],
            supported_parameters: item?.supported_parameters || {},
            endpoints: item?.endpoints || null,
          })).filter((item: any) => item.id),
        });
      } catch (error) {
        console.error("EMA OpenRouter image catalog error", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "OPENROUTER_IMAGE_CATALOG_UNAVAILABLE", message: "ارتباط با فهرست مدل‌های تصویر برقرار نشد." } }, 502);
      }
    }

    if (route === "/v1/ai/providers" && request.method === "GET") {
      const providers = aiProviderConfigs();
      const paidChatFallbacksEnabled = Deno.env.get("EMA_CHAT_PAID_FALLBACK_ENABLED") === "true";
      const chatOrder = providers.filter((provider) =>
        provider.name === "Cloudflare Workers AI" || provider.name === "Groq" ||
        (paidChatFallbacksEnabled && ["Z.ai", "Gemini", "NetArz", "GapGPT", "OpenRouter"].includes(provider.name))
      ).sort((a, b) => {
        const rank = (provider: any) => provider.name === "Cloudflare Workers AI" ? 0 : provider.name === "Groq" ? 1
          : provider.name === "Experiential Labs" ? 2 : 10;
        return rank(a) - rank(b);
      });
      const roleFor = (index: number) => index === 0 ? "primary" : `fallback_${index}`;
      const byName = (name: string) => providers.find((provider) => provider.name === name);
      const netarz = byName("NetArz");
      const gapgpt = byName("GapGPT");
      return reply({
        chat: chatOrder.map((provider, index) => ({
          id: provider.name.toLowerCase().replace(/[^a-z0-9]+/g, ""),
          configured: true,
          role: roleFor(index),
          model: provider.model,
        })),
        image: { primary: "Cloudflare Workers AI (free-only when explicitly enabled)", fallback: "Experiential Labs (verified free models)", configured: !!((Deno.env.get("CLOUDFLARE_API_TOKEN") || Deno.env.get("Cloudflare_EMA_Workers_AI")) && (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") || "0eb418e8871fcd2072e620254b6084d1") && Deno.env.get("CLOUDFLARE_WORKERS_AI_FREE_ONLY") !== "false") || !!Deno.env.get("EXPLABS_API_KEY") },
        vision: { primary: "Cloudflare Workers AI (free-only when explicitly enabled)", fallbacks: ["Groq / verified free vision models"], configured: !!((Deno.env.get("CLOUDFLARE_API_TOKEN") || Deno.env.get("Cloudflare_EMA_Workers_AI")) && (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") || "0eb418e8871fcd2072e620254b6084d1") && Deno.env.get("CLOUDFLARE_WORKERS_AI_FREE_ONLY") !== "false") || !!Deno.env.get("EXPLABS_API_KEY") },
        speech: { primary: "Gisoo (NetArz)", fallback: null, configured: !!netarz },
        transcription: { primary: "Groq", model: "whisper-large-v3", configured: !!Deno.env.get("GROQ_API_KEY") },
        webSearch: { configured: !!Deno.env.get("EMA_SEARCH_API_KEY"), provider: Deno.env.get("EMA_SEARCH_PROVIDER") || "brave" },
        memory: { available: true, storage: "account_scoped" },
      });
    }

    if (route === "/v1/live/gemini/token" && request.method === "POST") {
      const geminiKey = Deno.env.get("GEMINI_API_KEY") || "";
      if (!geminiKey) return reply({ error: {
        code: "GEMINI_LIVE_NOT_CONFIGURED",
        message: "کلید Gemini روی سرور EMA تنظیم نشده است."
      } }, 503);

      const liveBody = await jsonBody(request);
      const allowedGeminiModels = new Set(["gemini-4-live", "gemini-3.8-live"]);
      const requestedModel = String(liveBody?.model || "").trim();
      const model = requestedModel || Deno.env.get("GEMINI_LIVE_MODEL") || "gemini-4-live";
      if (!allowedGeminiModels.has(model)) {
        return reply({ error: {
          code: "GEMINI_LIVE_MODEL_NOT_ALLOWED",
          message: "مدل زنده گوگل در فهرست مدل‌های مجاز EMA نیست."
        } }, 400);
      }
      const now = Date.now();
      // Ephemeral Live API tokens and their WebSocket sessions use the v1beta API.
      // Leave Live setup unlocked: the Android client sends model + audio config
      // in BidiGenerateContentSetup after opening the constrained WebSocket.
      const tokenRequest = {
        uses: 1,
        expireTime: new Date(now + 20 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 60 * 1000).toISOString()
      };
      const tokenResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
        method: "POST",
        headers: { "x-goog-api-key": geminiKey, "Content-Type": "application/json" },
        body: JSON.stringify(tokenRequest),
        signal: AbortSignal.timeout(15000)
      }).catch((error) => {
        console.error("EMA Gemini Live token request failed", error instanceof Error ? error.message : "network error");
        return null;
      });
      if (!tokenResponse?.ok) {
        const detail = tokenResponse ? await tokenResponse.text().catch(() => "") : "";
        console.warn("EMA Gemini Live token rejected", tokenResponse?.status || 0, detail.slice(0, 400));
        return reply({ error: {
          code: "GEMINI_LIVE_TOKEN_FAILED",
          message: "گوگل توکن موقت Gemini Live را صادر نکرد؛ وضعیت کلید، دسترسی Live API و مدل را بررسی کن.",
          upstream_status: tokenResponse?.status || 0
        } }, 502);
      }
      const tokenData = await tokenResponse.json().catch(() => ({}));
      if (typeof tokenData?.name !== "string" || !tokenData.name.startsWith("auth_tokens/")) {
        console.error("EMA Gemini Live token response missing token name");
        return reply({ error: {
          code: "GEMINI_LIVE_TOKEN_INVALID",
          message: "پاسخ احراز هویت Gemini معتبر نبود."
        } }, 502);
      }
      return reply({
        provider: "gemini",
        token: tokenData.name,
        model,
        session_limit_seconds: 600,
        sessions_remaining_today: 999,
        unlimited: false
      });
    }

    if (route === "/v1/live/token" && request.method === "POST") {
      const liveBody = await jsonBody(request);
      const allowedLiveModels = new Set([
        "gpt-realtime-2.1", "gpt-realtime-2.1-mini",
        "gemini-3.8-live", "qwen3.8-omni-flash-realtime",
      ]);
      const model = String(liveBody?.model || "gemini-3.8-live").trim();
      if (!allowedLiveModels.has(model)) {
        return reply({ error: { code: "LIVE_MODEL_NOT_ALLOWED", message: "مدل انتخاب‌شده در فهرست مدل‌های گفت‌وگوی زنده ایما نیست." } }, 400);
      }
      const adminAccess = await hasAdminAccess();
      // Manager accounts can use Live without waiting for the general wallet tariff.
      // Other accounts require the explicit wallet billing configuration.
      const livePricePerMinute = Number(Deno.env.get("EMA_LIVE_PRICE_PER_MINUTE_TOMAN") || 0);
      const liveWalletBillingReady = Deno.env.get("EMA_LIVE_WALLET_BILLING_READY") === "true";
      if (!adminAccess && (!Number.isFinite(livePricePerMinute) || livePricePerMinute <= 0 || !liveWalletBillingReady)) {
        return reply({ error: {
          code: "LIVE_PRICE_NOT_CONFIGURED",
          message: "این حالت گفت‌وگوی زنده هنوز برای حساب شما فعال نشده است."
        } }, 503);
      }
      const gisooKey = Deno.env.get("GISOO_LIVE_API_KEY") || Deno.env.get("GISOO_API_KEY") || "";
      if (!gisooKey) return reply({ error: { code: "LIVE_NOT_CONFIGURED", message: "اتصال گفت‌وگوی زنده روی سرور ایما تنظیم نشده است." } }, 503);
      const rows = adminAccess ? [] : await serviceFetch("ema_live_daily_usage?select=sessions_used,usage_date&user_id=eq." + userId + "&limit=1");
      const used = Number(rows?.[0]?.sessions_used || 0);
      return reply({
        model,
        session_limit_seconds: adminAccess ? 3600 : 300,
        daily_limit_seconds: adminAccess ? 3600 : 600,
        sessions_used_today: used,
        sessions_remaining_today: adminAccess ? 999 : Math.max(0, 2 - used),
        unlimited: adminAccess,
        is_admin: adminAccess,
        quota_date: rows?.[0]?.usage_date || new Date().toISOString().slice(0, 10),
        transport: "ema_secure_websocket_proxy",
      });
    }

    if (route === "/v1/live/socket" && request.method === "GET") {
      const allowedLiveModels = new Set([
        "gpt-realtime-2.1", "gpt-realtime-2.1-mini",
        "gemini-3.8-live", "qwen3.8-omni-flash-realtime",
      ]);
      const model = String(new URL(request.url).searchParams.get("model") || "gemini-3.8-live").trim();
      if (!allowedLiveModels.has(model)) {
        return reply({ error: { code: "LIVE_MODEL_NOT_ALLOWED", message: "مدل انتخاب‌شده برای اتصال زنده مجاز نیست." } }, 400);
      }
      const adminAccess = await hasAdminAccess();
      // Enforce wallet pricing for regular accounts at the socket boundary too.
      const livePricePerMinute = Number(Deno.env.get("EMA_LIVE_PRICE_PER_MINUTE_TOMAN") || 0);
      const liveWalletBillingReady = Deno.env.get("EMA_LIVE_WALLET_BILLING_READY") === "true";
      if (!adminAccess && (!Number.isFinite(livePricePerMinute) || livePricePerMinute <= 0 || !liveWalletBillingReady)) {
        return reply({ error: {
          code: "LIVE_PRICE_NOT_CONFIGURED",
          message: "این حالت گفت‌وگوی زنده هنوز برای حساب شما فعال نشده است."
        } }, 503);
      }
      if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket") {
        return reply({ error: { code: "LIVE_WEBSOCKET_REQUIRED", message: "برای مکالمه زنده باید اتصال WebSocket برقرار شود." } }, 426);
      }
      const gisooKey = Deno.env.get("GISOO_LIVE_API_KEY") || Deno.env.get("GISOO_API_KEY") || "";
      if (!gisooKey) return reply({ error: { code: "LIVE_NOT_CONFIGURED", message: "اتصال امن گفت‌وگوی زنده روی سرور ایما تنظیم نشده است." } }, 503);

      let quotaClaimed = false;
      if (!adminAccess) {
        const claimResponse = await fetch(supabaseUrl + "/rest/v1/rpc/ema_consume_live_session", {
          method: "POST",
          headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
          body: JSON.stringify({ p_user_id: userId, p_daily_limit: 2 }),
          signal: AbortSignal.timeout(12000),
        }).catch((error) => {
          console.error("EMA Gisoo Live quota check failed", error instanceof Error ? error.message : "network error");
          return null;
        });
        if (!claimResponse?.ok) return reply({ error: { code: "LIVE_QUOTA_UNAVAILABLE", message: "سرویس سهمیه مکالمه زنده آماده نیست." } }, 503);
        const claimed = await claimResponse.json().catch(() => false);
        if (claimed !== true) return reply({ error: { code: "LIVE_DAILY_LIMIT_REACHED", message: "سهمیه مکالمه زنده امروزت تمام شده؛ فردا دوباره می‌تونی استفاده کنی." } }, 429);
        quotaClaimed = true;
      }

      // Regular accounts reserve wallet credits before the session.
      // Manager accounts are exempt from the wallet charge.
      let liveReservationId: string | null = null;
      let liveReserveCredits = 0;
      let liveRate = 0;
      let liveCreditsPerToman = 0;
      if (!adminAccess) {
        const [walletRows, billingRows] = await Promise.all([
          serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
          serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,credits_per_toman&singleton=eq.true&limit=1"),
        ]);
        const billing = billingRows?.[0] || {};
        const effectiveRate = Number(billing.usd_to_toman || 0);
        liveRate = Number(billing.usd_to_toman || 0);
        liveCreditsPerToman = Number(billing.credits_per_toman || 0);
        if (billing.ai_billing_enabled !== true || !(liveRate > 0) || !(liveCreditsPerToman > 0)) {
          if (quotaClaimed) await serviceFetch("rpc/ema_refund_live_session", {
            method: "POST", body: JSON.stringify({ p_user_id: userId }),
          }).catch(() => null);
          return reply({ error: { code: "LIVE_BILLING_NOT_READY", message: "تعرفه و تنظیمات کیف پول مکالمه زنده کامل نیست." } }, 503);
        }
        const reserveToman = Math.max(1, Math.ceil(livePricePerMinute * 5));
        liveReserveCredits = Math.max(1, Math.ceil(reserveToman * liveCreditsPerToman));
        const walletBalance = Number(walletRows?.[0]?.balance_credits || 0);
        if (walletBalance < liveReserveCredits) {
          if (quotaClaimed) await serviceFetch("rpc/ema_refund_live_session", {
            method: "POST", body: JSON.stringify({ p_user_id: userId }),
          }).catch(() => null);
          return reply({ error: { code: "INSUFFICIENT_AI_CREDIT", message: "برای شروع مکالمه زنده، اعتبار کافی برای حداکثر پنج دقیقه لازم است." } }, 402);
        }
        const reserved = await serviceFetch("rpc/ema_reserve_credits", {
          method: "POST",
          body: JSON.stringify({
            p_user_id: userId, p_amount_credits: liveReserveCredits,
            p_reference: crypto.randomUUID(), p_feature: "gisoo_live", p_model: model,
          }),
        });
        if (!reserved?.ok || !reserved?.reservation_id) {
          if (quotaClaimed) await serviceFetch("rpc/ema_refund_live_session", {
            method: "POST", body: JSON.stringify({ p_user_id: userId }),
          }).catch(() => null);
          return reply({ error: { code: "INSUFFICIENT_AI_CREDIT", message: "رزرو اعتبار مکالمه زنده انجام نشد." } }, 402);
        }
        liveReservationId = String(reserved.reservation_id);
      }

      const realtimeBase = (Deno.env.get("GISOO_REALTIME_URL") || "wss://gisoo.pro/api/v1/realtime").replace(/\/+$/, "");
      let upstream: InstanceType<typeof GisooWebSocket>;
      try {
        const upstreamUrl = realtimeBase + "?model=" + encodeURIComponent(model) + "&codec=pcm16";
        // Supabase's Deno 2.1 Edge Runtime does not accept the non-standard
        // WebSocket constructor options bag for outbound headers. Use ws,
        // which supports authenticated outbound handshakes.
        upstream = new GisooWebSocket(upstreamUrl, {
          headers: { Authorization: "Bearer " + gisooKey },
          handshakeTimeout: 18000,
        });
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            upstream.terminate();
            reject(new Error("GISOO_REALTIME_CONNECT_TIMEOUT"));
          }, 18000);
          const onOpen = () => {
            clearTimeout(timeout);
            upstream.off("error", onError);
            resolve();
          };
          const onError = (error: Error) => {
            clearTimeout(timeout);
            reject(error);
          };
          upstream.once("open", onOpen);
          upstream.once("error", onError);
          upstream.once("unexpected-response", (_request: unknown, response: any) => {
            clearTimeout(timeout);
            const status = Number(response?.statusCode || 0);
            response?.resume?.();
            reject(new Error("GISOO_REALTIME_HTTP_" + status));
          });
          upstream.once("close", (code: number) => {
            clearTimeout(timeout);
            reject(new Error("GISOO_REALTIME_CLOSED_BEFORE_READY_" + code));
          });
        });
      } catch (error) {
        if (liveReservationId) {
          await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: liveReservationId, p_reason: "gisoo_live_connect_failed" }),
          }).catch(() => null);
          liveReservationId = null;
        }
        if (quotaClaimed) {
          await serviceFetch("rpc/ema_refund_live_session", {
            method: "POST", body: JSON.stringify({ p_user_id: userId }),
          }).catch(() => null);
        }
        const detail = error instanceof Error ? error.message : "unknown";
        console.error("EMA Gisoo Realtime upstream connection failed", detail);
        return reply({ error: { code: "GISOO_REALTIME_CONNECT_FAILED", message: "اتصال زنده برقرار نشد؛ دسترسی مدل و اعتبار حساب را بررسی کن. سهمیه این نوبت آزاد شد." } }, 502);
      }

      const { socket: clientSocket, response } = Deno.upgradeWebSocket(request);
      let closed = false;
      let finishLifetime: (() => void) | null = null;
      const lifetime = new Promise<void>((resolve) => { finishLifetime = resolve; });
      let sessionTimer: ReturnType<typeof setTimeout> | null = null;
      const sessionStartedAt = Date.now();
      const closeBoth = (code = 1000, reason = "Live session ended") => {
        if (closed) return;
        closed = true;
        const wasWalletCharged = liveReservationId !== null;
        if (sessionTimer) clearTimeout(sessionTimer);
        const durationSeconds = Math.max(1, Math.ceil((Date.now() - sessionStartedAt) / 1000));
        try { if (clientSocket.readyState < WebSocket.CLOSING) clientSocket.close(code, reason.slice(0, 120)); } catch { /* ignore */ }
        try { if (upstream.readyState < GisooWebSocket.CLOSING) upstream.close(code, reason.slice(0, 120)); } catch { /* ignore */ }
        void (async () => {
          try {
            if (liveReservationId && liveRate > 0 && liveCreditsPerToman > 0) {
              const actualToman = Math.max(1, Math.ceil(livePricePerMinute * durationSeconds / 60));
              const actualUsd = actualToman / liveRate;
              await settleGisooReservation({
                reservationId: liveReservationId, rate: liveRate, markup: 0,
                creditsPerToman: liveCreditsPerToman, reserveCredits: liveReserveCredits,
              }, "gisoo_live", model, actualUsd, 0, 0, {
                duration_seconds: durationSeconds, ended_at: new Date().toISOString(), reason: reason.slice(0, 120),
              });
              liveReservationId = null;
            }
            if (adminAccess) {
              console.log("EMA ADMIN LIVE SESSION AUDIT", {
                user_id: userId, model, duration_seconds: durationSeconds,
                ended_at: new Date().toISOString(), reason: reason.slice(0, 120), wallet_charged: wasWalletCharged,
              });
            }
          } catch (error) {
            console.error("EMA Gisoo Live billing settlement failed", error instanceof Error ? error.message : "unknown");
          } finally {
            finishLifetime?.();
          }
        })();
      };
      // Manager sessions are limited to one hour; regular sessions to five minutes.
      const maxSessionMs = adminAccess ? 3600000 : 300000;
      sessionTimer = setTimeout(() => closeBoth(1000, "EMA Live session limit reached"), maxSessionMs);

      clientSocket.onmessage = (event) => {
        if (upstream.readyState !== GisooWebSocket.OPEN) return;
        try {
          if (typeof event.data === "string") upstream.send(event.data);
          else if (event.data instanceof ArrayBuffer || event.data instanceof Blob) upstream.send(event.data);
        } catch (error) {
          console.warn("EMA Live client-to-Gisoo relay failed", error instanceof Error ? error.message : "unknown");
          closeBoth(1011, "Realtime relay failed");
        }
      };
      clientSocket.onclose = () => closeBoth(1000, "EMA client disconnected");
      clientSocket.onerror = () => closeBoth(1011, "EMA client socket error");

      upstream.on("message", (data: any, isBinary: boolean) => {
        if (clientSocket.readyState !== WebSocket.OPEN) return;
        try {
          if (!isBinary) {
            // The ws package exposes text frames as Buffer/Uint8Array plus isBinary=false.
            // Forward JSON events as WebSocket text frames; Android listens for text events.
            if (typeof data === "string") {
              clientSocket.send(data);
            } else {
              let bytes: Uint8Array | null = null;
              if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
              else if (ArrayBuffer.isView(data)) bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
              else if (Array.isArray(data)) {
                const chunks = data.map((part: any) => part instanceof Uint8Array ? part : new Uint8Array(part));
                const total = chunks.reduce((sum: number, part: Uint8Array) => sum + part.byteLength, 0);
                const merged = new Uint8Array(total);
                let offset = 0;
                for (const part of chunks) { merged.set(part, offset); offset += part.byteLength; }
                bytes = merged;
              }
              if (bytes) clientSocket.send(new TextDecoder().decode(bytes));
            }
          } else if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
            clientSocket.send(data);
          } else if (Array.isArray(data)) {
            const chunks = data.map((part: any) => part instanceof Uint8Array ? part : new Uint8Array(part));
            const total = chunks.reduce((sum: number, part: Uint8Array) => sum + part.byteLength, 0);
            const merged = new Uint8Array(total);
            let offset = 0;
            for (const part of chunks) { merged.set(part, offset); offset += part.byteLength; }
            clientSocket.send(merged);
          } else if (data instanceof Blob) {
            data.arrayBuffer().then((buffer) => {
              if (clientSocket.readyState === WebSocket.OPEN) clientSocket.send(buffer);
            });
          }
        } catch (error) {
          console.warn("EMA Gisoo-to-client relay failed", error instanceof Error ? error.message : "unknown");
          closeBoth(1011, "Realtime relay failed");
        }
      });
      upstream.on("close", (code: number, reason: Uint8Array) =>
        closeBoth(code || 1000, reason?.toString() || "Gisoo closed the session"));
      upstream.on("error", (error: Error) => {
        if (clientSocket.readyState === WebSocket.OPEN) {
          try { clientSocket.send(JSON.stringify({ type: "error", error: { code: "GISOO_REALTIME_UPSTREAM_ERROR", message: "اتصال زنده ایما دچار اختلال شد." } })); } catch { /* ignore */ }
        }
        console.warn("EMA Gisoo Realtime socket error", error.message);
        closeBoth(1011, "Gisoo realtime error");
      });

      const edgeRuntime = (globalThis as any).EdgeRuntime;
      if (edgeRuntime?.waitUntil) edgeRuntime.waitUntil(lifetime);
      console.log(adminAccess ? "EMA ADMIN LIVE SESSION STARTED" : "EMA Live session connected", {
        user_id: userId, model, admin_access: adminAccess, wallet_charged: liveReservationId !== null,
      });
      return response;
    }

    if (route === "/v1/search/web" && request.method === "POST") {
      const body = await jsonBody(request);
      const query = String(body?.query || "").trim();
      const count = Math.min(10, Math.max(1, Number(body?.count) || 8));
      const searchKey = Deno.env.get("EMA_SEARCH_API_KEY") || "";
      const searchProvider = (Deno.env.get("EMA_SEARCH_PROVIDER") || "brave").toLowerCase();
      if (!query || query.length > 500) return reply({ error: { code: "INVALID_SEARCH_QUERY", message: "عبارت جست‌وجو معتبر نیست." } }, 400);
      if (!searchKey || searchProvider !== "brave") {
        return reply({ error: { code: "WEB_SEARCH_NOT_CONFIGURED", message: "موتور جست‌وجوی امن هنوز روی سرور تنظیم نشده است." } }, 503);
      }
      const searchUrl = new URL("https://api.search.brave.com/res/v1/web/search");
      searchUrl.searchParams.set("q", query);
      searchUrl.searchParams.set("count", String(count));
      const upstream = await fetch(searchUrl, {
        headers: { "X-Subscription-Token": searchKey, Accept: "application/json" },
        signal: AbortSignal.timeout(18000),
      });
      if (!upstream.ok) {
        console.error("EMA web search provider failed", { status: upstream.status });
        return reply({ error: { code: "WEB_SEARCH_PROVIDER_ERROR", message: "جست‌وجوی وب موقتاً ناموفق بود." } }, 502);
      }
      const data: any = await upstream.json().catch(() => ({}));
      const results = (data?.web?.results || []).slice(0, count).map((item: any) => ({
        title: String(item?.title || "").slice(0, 300),
        url: String(item?.url || ""),
        snippet: String(item?.description || "").slice(0, 1200),
        published: item?.page_age || item?.age || null,
      })).filter((item: any) => item.title && item.url.startsWith("https://"));
      return reply({ provider: "brave", searched_at: new Date().toISOString(), results });
    }

    // Paid media tools use NetArz only. Provider secrets never leave this function.
    // Keep NetArz media credentials isolated from generic chat-provider settings.
    const mediaNetarzKey = Deno.env.get("NETARZ_API_KEY") || Deno.env.get("Netarz") || Deno.env.get("CHAT_PRIMARY_API_KEY") || "";
    const mediaNetarzBase = (Deno.env.get("NETARZ_BASE_URL") || "https://netarz.ir/api/ai/v1").replace(/\/+$/, "");
    async function mediaProviderFetch (path: string, init: RequestInit = {}) {
      if (!mediaNetarzKey || !mediaNetarzBase.startsWith("https://")) throw new Error("NETARZ_NOT_CONFIGURED");
      return await fetch(mediaNetarzBase + path, {
        ...init,
        headers: { Authorization: `Bearer ${mediaNetarzKey}`, Accept: "application/json", ...(init.headers || {}) },
        signal: init.signal || AbortSignal.timeout(180000),
      });
    }

    // Real Price product vision: Groq is tried first. Gisoo is a paid fallback
    // and is called only when the client explicitly sets allow_paid_fallback=true.
    // NetArz remains a separate provider route and is never silently substituted here.
    if (request.method === "POST" && route === "/v1/vision/product/estimate") {
      const catalog = await fetchGisooCatalog("chat");
      const models = Array.isArray(catalog?.data) ? catalog.data : [];
      const vision = (item: any) => item?.capabilities?.vision === true || item?.capabilities?.image_input === true || item?.capabilities?.input_image === true || item?.capabilities?.image === true;
      const ratesFor = (item: any) => {
        const p = item?.pricing || {};
        const value = (v: any) => typeof v === "number" ? v : typeof v === "string" ? Number(v) || 0 : v && typeof v === "object" ? Number(v.per_million || v.usd_per_million || v.price || 0) : 0;
        return { input: value(p.input_per_million || p.text_input_per_million || p.input_usd_per_million || p.input),
          output: value(p.output_per_million || p.output_usd_per_million || p.output) };
      };
      const configured = Deno.env.get("GISOO_PRODUCT_VISION_MODEL") || "gpt-4.1-mini";
      const selected = models.find((item: any) => String(item?.id || "") === configured && vision(item)) ||
        models.find((item: any) => vision(item) && (ratesFor(item).input > 0 || ratesFor(item).output > 0));
      if (!selected) return reply({ error: { code: "GISOO_VISION_MODEL_UNAVAILABLE", message: "مدل بینایی قابل استفاده پیدا نشد." } }, 503);
      const rates = ratesFor(selected);
      const estimateUsd = (3000 * rates.input + 700 * rates.output) / 1_000_000;
      if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_VISION_PRICE_MISSING", message: "تعرفه مدل تحلیل تصویر دریافت نشد." } }, 503);
      const [billingRows, walletRows] = await Promise.all([
        serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
        serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
      ]);
      const billing = billingRows?.[0] || {};
      const rate = Number(billing.usd_to_toman || 0);
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const markup = Math.max(0, Number(billing.markup_bps || 0));
      if (billing.ai_billing_enabled !== true || !(rate > 0) || !(creditsPerToman > 0)) {
        return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "تعرفه و نرخ تبدیل کردیت هنوز آماده نیست." } }, 503);
      }
      const estimatedCredits = Math.max(1, Math.ceil(estimateUsd * rate * (1 + markup / 10000) * creditsPerToman));
      const balanceCredits = Number(walletRows?.[0]?.balance_credits || 0);
      return reply({ model: String(selected.id), estimatedCredits, balanceCredits, canAfford: balanceCredits >= estimatedCredits });
    }

    if (request.method === "POST" && route === "/v1/vision/product") {
      const body = await jsonBody(request);
      const imageData = String(body?.image || "");
      if (!imageData.startsWith("data:image/") || imageData.length > 5_500_000) {
        return reply({ error: { code: "INVALID_PRODUCT_IMAGE", message: "عکس معتبر نیست یا حجم آن زیاد است." } }, 400);
      }
      const prompt = "تصویر را با دقت بصری بررسی کن. اگر یک کالای قابل خرید دیده می‌شود، فقط بر اساس شواهد قابل مشاهده نام محصول، برند و مدل را تشخیص بده؛ اگر مطمئن نیستی حدس نزن. اگر تصویر کالا نیست یا شناسایی قابل اتکا نیست، is_product را false قرار بده و در visual_description توضیح بده چه چیزی دیده می‌شود. فقط JSON معتبر و بدون Markdown با کلیدهای is_product (boolean), product_name, brand, model, category, visual_description, search_query, confidence برگردان. search_query باید عبارت مناسب جست‌وجوی خرید در بازار ایران و جهان باشد.";
      const extractIdentification = (data: any) => {
        const content = data?.choices?.[0]?.message?.content;
        return typeof content === "string" ? content
          : Array.isArray(content) ? content.map((part: any) => typeof part?.text === "string" ? part.text : "").join("\\n")
          : "";
      };

      const forcePaid = body?.force_paid === true;
      const groqKey = Deno.env.get("GROQ_API_KEY") || "";
      const groqModel = Deno.env.get("GROQ_VISION_MODEL") || "qwen/qwen3.8-27b";
      let groqFailure = groqKey ? "GROQ_VISION_FAILED" : "GROQ_NOT_CONFIGURED";
      if (groqKey && !forcePaid) {
        try {
          const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: "Bearer " + groqKey, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              model: groqModel,
              messages: [{ role: "user", content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageData, detail: "high" } },
              ] }],
              max_tokens: 700,
              temperature: 0.1,
              response_format: { type: "json_object" },
            }),
            signal: AbortSignal.timeout(90000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            groqFailure = "GROQ_VISION_HTTP_" + upstream.status;
            console.warn("EMA Groq product vision failed", {
              status: upstream.status, model: groqModel,
              detail: raw.replace(/Bearer\\s+\\S+/gi, "[redacted]").slice(0, 360)
                .replace(/(?:gsk_[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,})/g, "[redacted]"),
            });
          } else {
            const data = JSON.parse(raw);
            const identification = extractIdentification(data);
            if (identification.trim()) {
              console.log("EMA product vision completed", { provider: "Groq", model: groqModel, user_id: userId });
              return reply({ identification, provider: "Groq", model: groqModel });
            }
            groqFailure = "GROQ_VISION_EMPTY_RESULT";
          }
        } catch (error) {
          groqFailure = error instanceof Error ? error.message.slice(0, 160) : "GROQ_VISION_NETWORK_ERROR";
          console.warn("EMA Groq product vision unavailable", { model: groqModel, reason: groqFailure });
        }
      }

      // Automatically fall back to the least-expensive priced Gisoo vision model
      // after the free attempt. EMA wallet reservation/settlement is handled below.

      let gisooAccess: any = null;
      try {
        const catalog = await fetchGisooCatalog("chat");
        const models = Array.isArray(catalog?.data) ? catalog.data : [];
        const modelId = (item: any) => String(item?.id || "").trim();
        const supportsVision = (item: any) => {
          const capabilities = item?.capabilities || {};
          return capabilities.vision === true || capabilities.image_input === true ||
            capabilities.input_image === true || capabilities.image === true;
        };
        const modelRates = (item: any) => {
          const pricing = item?.pricing || {};
          const nested = (value: any): number => {
            if (typeof value === "number") return value;
            if (typeof value === "string") return Number(value) || 0;
            if (value && typeof value === "object") return Number(value.per_million || value.usd_per_million || value.price || 0);
            return 0;
          };
          return {
            input: nested(pricing.input_per_million || pricing.text_input_per_million || pricing.input_usd_per_million || pricing.input),
            output: nested(pricing.output_per_million || pricing.output_usd_per_million || pricing.output),
          };
        };
        const configuredGisooModel = Deno.env.get("GISOO_PRODUCT_VISION_MODEL") || "gpt-4.1-mini";
        const selected = models.find((item: any) => modelId(item) === configuredGisooModel && supportsVision(item)) ||
          models.find((item: any) => supportsVision(item) && (modelRates(item).input > 0 || modelRates(item).output > 0));
        if (!selected) throw new Error("GISOO_VISION_MODEL_UNAVAILABLE");
        const model = modelId(selected);
        const rates = modelRates(selected);
        if (!model || !(rates.input > 0 || rates.output > 0)) throw new Error("GISOO_VISION_PRICE_MISSING");
        const estimateUsd = (3000 * rates.input + 700 * rates.output) / 1_000_000;
        gisooAccess = await getGisooMediaAccess("product_vision", model, estimateUsd);
        const upstream = await fetch(gisooBase + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageData, detail: "high" } },
            ] }],
            max_tokens: 700,
            temperature: 0.1,
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(90000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) {
          if (gisooAccess?.reservationId) {
            await serviceFetch("rpc/ema_release_credits", {
              method: "POST",
              body: JSON.stringify({ p_reservation_id: gisooAccess.reservationId, p_reason: "gisoo_product_vision_http_" + upstream.status }),
            }).catch(() => null);
            gisooAccess.reservationId = null;
          }
          console.warn("EMA Gisoo product vision rejected request", { status: upstream.status, model, detail: raw.slice(0, 360) });
          return reply({
            error: { code: "GISOO_VISION_PROVIDER_ERROR", message: "گیسو درخواست تحلیل تصویر را نپذیرفت (HTTP " + upstream.status + "). اعتبار و مجوز مدل بینایی را بررسی کن." },
          }, 502);
        }
        const data = JSON.parse(raw);
        const identification = extractIdentification(data);
        if (!identification.trim()) throw new Error("GISOO_VISION_EMPTY_RESULT");
        const usage = data?.usage || {};
        const inputTokens = Math.max(0, Number(usage.prompt_tokens || usage.input_tokens || 3000));
        const outputTokens = Math.max(0, Number(usage.completion_tokens || usage.output_tokens || 700));
        const measuredUsd = (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
        const actualUsd = measuredUsd > 0 ? measuredUsd : estimateUsd;
        await settleGisooReservation(gisooAccess, "product_vision", model, actualUsd, inputTokens, outputTokens, {
          fallback_from: "Groq", groq_failure: groqFailure,
        });
        console.log("EMA product vision completed", { provider: "Gisoo", model, fallback_from: "Groq", user_id: userId });
        return reply({ identification, provider: "Gisoo", model, fallback_from: "Groq" });
      } catch (error) {
        if (gisooAccess?.reservationId) {
          await serviceFetch("rpc/ema_release_credits", {
            method: "POST",
            body: JSON.stringify({ p_reservation_id: gisooAccess.reservationId, p_reason: "gisoo_product_vision_failed" }),
          }).catch(() => null);
        }
        const code = error instanceof Error ? error.message : "GISOO_VISION_FAILED";
        console.error("EMA Gisoo product vision failed", { code: code.slice(0, 180) });
        const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
          code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
        const message = code === "PAID_ACCESS_REQUIRED" ? "برای استفاده از مسیر پولی گیسو باید کیف پولت را شارژ کنی."
          : code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول EMA برای تحلیل تصویر با گیسو کافی نیست."
          : code === "GISOO_API_KEY_MISSING" ? "کلید گیسو روی سرور EMA تنظیم نشده است."
          : code === "GISOO_VISION_MODEL_UNAVAILABLE" ? "مدل بینایی قابل استفاده در فهرست گیسو پیدا نشد."
          : code === "GISOO_VISION_PRICE_MISSING" ? "قیمت مدل بینایی گیسو مشخص نیست؛ برای جلوگیری از هزینه نامعلوم درخواست اجرا نشد."
          : "مسیر جایگزین پولی گیسو ناموفق بود؛ اعتبار، مدل و دسترسی کلید را بررسی کن.";
        return reply({ error: { code, message } }, status);
      }
    }

    if (request.method === "POST" && route === "/v1/images/generations") {
      const body = await jsonBody(request);
      const prompt = String(body?.prompt || "").trim();
      let requestedModel = String(body?.model || "").trim();
      const count = Math.max(1, Math.min(10, Math.floor(Number(body?.n || 1))));
      const size = String(body?.size || "").trim();
      const quality = String(body?.quality || "").trim();
      const outputFormat = String(body?.output_format || "").trim().toLowerCase();
      const aspectRatio = String(body?.aspect_ratio || "").trim();
      const resolution = String(body?.resolution || "").trim();
      const background = String(body?.background || "").trim().toLowerCase();
      const inputImages = typeof body?.image === "string" ? [body.image] :
        Array.isArray(body?.image) ? body.image.filter((value: unknown) => typeof value === "string" && String(value).trim()) as string[] : [];
      if (!prompt || prompt.length > 4000 || requestedModel.length > 120 ||
          !Number.isInteger(count) || count < 1 || count > 10 ||
          (size && (size.length > 24 || !/^[a-zA-Z0-9:._-]+$/.test(size))) ||
          (aspectRatio && (aspectRatio.length > 16 || !/^(auto|\d{1,2}:\d{1,2})$/i.test(aspectRatio))) ||
          (resolution && (resolution.length > 8 || !/^[a-zA-Z0-9.]+$/.test(resolution))) ||
          (outputFormat && !["png", "jpeg", "webp"].includes(outputFormat)) ||
          (background && background !== "transparent")) {
        return reply({ error: { code: "INVALID_IMAGE_REQUEST", message: "مدل، توضیح یا تنظیمات تصویر معتبر نیست." } }, 400);
      }
      if (inputImages.length > 5 || inputImages.reduce((total, value) => total + value.length, 0) > 5_500_000 || inputImages.some((value) =>
        value.length > 5_500_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(value))) {
        return reply({ error: { code: "INVALID_IMAGE_REFERENCES", message: "حداکثر پنج تصویر مرجع با فرمت JPEG، PNG یا WebP و حجم مناسب مجاز است." } }, 400);
      }
      if (requestedModel === "auto" || requestedModel === "auto-free") {
        // Cloudflare Workers AI is tried first only when the operator explicitly confirms
        // this account is restricted to its free allowance. Reference-image requests skip
        // FLUX.1 Schnell because this model is text-to-image, not image editing.
        const cfToken = (Deno.env.get("CLOUDFLARE_API_TOKEN") || Deno.env.get("Cloudflare_EMA_Workers_AI") || "");
        const cfAccountId = (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") || "0eb418e8871fcd2072e620254b6084d1");
        const cfFreeOnly = Deno.env.get("CLOUDFLARE_WORKERS_AI_FREE_ONLY") !== "false";
        if (cfToken && cfAccountId && cfFreeOnly && inputImages.length === 0) {
          const cloudflareImageModels = [
            "@cf/black-forest-labs/flux-1-schnell",
            "@cf/lykon/dreamshaper-8-lcm",
          ];
          for (const imageModel of cloudflareImageModels) {
            try {
              const cfResponse = await fetch(
                "https://api.cloudflare.com/client/v4/accounts/" + cfAccountId + "/ai/run/" + imageModel,
                {
                  method: "POST",
                  headers: { Authorization: "Bearer " + cfToken, "Content-Type": "application/json", Accept: "application/json" },
                  body: JSON.stringify({ prompt }),
                  signal: AbortSignal.timeout(180000),
                },
              );
              if (!cfResponse.ok) throw new Error("Cloudflare Workers AI image HTTP " + cfResponse.status);
              const cfJson: any = await cfResponse.json();
              const imageData = String(cfJson?.result?.image || cfJson?.image || "");
              if (!imageData) throw new Error("Cloudflare Workers AI returned no image bytes");
              console.info("EMA free image generated", { user_id: userId, provider: "Cloudflare Workers AI", model: imageModel });
              return reply({
                data: [{ b64_json: imageData }],
                ema_provider: { name: "Cloudflare Workers AI", model: imageModel },
                ema_billing: { free: true, charged_by_ema_wallet: false, provider_cost_usd: 0 },
              });
            } catch (cfError) {
              console.warn("EMA Cloudflare free image model unavailable; switching to next model", {
                model: imageModel,
                error: cfError instanceof Error ? cfError.message : "unknown",
              });
            }
          }
        }
        try {
          // Automatic image generation is strictly free. Never resolve "auto" to a paid Gisoo model.
          const freeModels = await getExperientialFreeMediaModels("image");
          const selected = freeModels.find((item: any) => typeof item?.id === "string" && item.id.endsWith(":free"));
          if (!selected?.id) {
            return reply({ error: {
              code: "FREE_IMAGE_MODELS_UNAVAILABLE",
              message: "در حال حاضر سرویس‌های رایگان ساخت تصویر فعال نیستند. می‌توانید از منوی پایین یک مدل پولی انتخاب کنید. هیچ اعتباری کسر نشده است.",
            } }, 503);
          }
          requestedModel = String(selected.id);
        } catch (error) {
          console.warn("EMA automatic free image catalogue unavailable", error instanceof Error ? error.message : "unknown");
          return reply({ error: {
            code: "FREE_IMAGE_MODELS_UNAVAILABLE",
            message: "در حال حاضر سرویس‌های رایگان ساخت تصویر فعال نیستند. می‌توانید از منوی پایین یک مدل پولی انتخاب کنید. هیچ اعتباری کسر نشده است.",
          } }, 503);
        }
      }
      if (requestedModel.endsWith(":free")) {
        try {
          const freeModels = await getExperientialFreeMediaModels("image");
          const selected = freeModels.find((item: any) => item.id === requestedModel);
          if (!selected) {
            return reply({ error: { code: "EXPERIENTIAL_FREE_IMAGE_MODEL_UNAVAILABLE", message: "این مدل تصویر رایگان در فهرست قابل‌استفاده Experiential نیست." } }, 400);
          }
          if (inputImages.length && selected.capabilities?.image_input !== true) {
            return reply({ error: { code: "EXPERIENTIAL_FREE_IMAGE_REFERENCE_UNSUPPORTED", message: "این مدل رایگان از تصویر مرجع پشتیبانی نمی‌کند." } }, 400);
          }
          const payload: Record<string, unknown> = { model: requestedModel, prompt, n: count };
          if (size) payload.size = size;
          if (quality) payload.quality = quality;
          if (outputFormat) payload.output_format = outputFormat;
          if (inputImages.length) payload.image = inputImages;
          const upstream = await fetch("https://api.experientiallabs.ai/v1/images/generations", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + (Deno.env.get("EXPLABS_API_KEY") || ""),
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(180000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            const providerError = (() => {
              try {
                const parsed = JSON.parse(raw);
                return String(parsed?.error?.message || parsed?.message || "");
              } catch { return ""; }
            })();
            return reply({ error: {
              code: "EXPERIENTIAL_FREE_IMAGE_FAILED",
              message: upstream.status === 429
                ? "سهمیه رایگان ساخت تصویر فعلاً تمام شده است؛ بعداً دوباره امتحان کن. هیچ هزینه‌ای از کیف پول ایما کسر نشده است."
                : "ساخت تصویر با مسیر رایگان ناموفق بود (HTTP " + upstream.status + "). " + providerError.slice(0, 240) + " هیچ هزینه‌ای از کیف پول ایما کسر نشده است.",
            } }, upstream.status === 429 ? 429 : 502);
          }
          let result: any;
          try { result = JSON.parse(raw); }
          catch { return reply({ error: { code: "EXPERIENTIAL_FREE_IMAGE_INVALID_RESPONSE", message: "پاسخ مدل رایگان تصویر قابل‌خواندن نبود." } }, 502); }
          console.log("EMA free image generated", { user_id: userId, model: requestedModel, provider: "Experiential Labs" });
          return reply({
            ...result,
            ema_provider: { name: "Experiential Labs", model: requestedModel },
            ema_billing: { free: true, charged_by_ema_wallet: false, provider_cost_usd: 0 },
          });
        } catch (error) {
          console.error("EMA Experiential free image failed", error instanceof Error ? error.message : "unknown");
          return reply({ error: {
            code: "EXPERIENTIAL_FREE_IMAGE_UNAVAILABLE",
            message: "مسیر رایگان ساخت تصویر فعلاً در دسترس نیست؛ هیچ مدل پولی به‌صورت خودکار انتخاب نشده است.",
          } }, 503);
        }
      }
      if (requestedModel.startsWith("gisoo:")) {
        const gisooModel = requestedModel.substring("gisoo:".length);
        let access: any = null;
        try {
          const catalog = await fetchGisooCatalog("image");
          const item = (catalog.data || []).find((entry: any) => entry.id === gisooModel);
          if (!item) return reply({ error: { code: "GISOO_IMAGE_MODEL_NOT_ALLOWED", message: "مدل تصویر در فهرست مجاز کلید گیسو نیست." } }, 403);
          const caps = item.capabilities || {};
          const options = (value: any): string[] => Array.isArray(value) ? value.map((v: unknown) => String(v)) :
            typeof value === "string" ? value.split(/[|,]/).map((v: string) => v.trim()).filter(Boolean) : [];
          const supportsReferences = caps.image_input === true || caps.input_image === true ||
            caps.reference_images === true || caps.supports_reference_images === true ||
            ["gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"].includes(gisooModel);
          const maxReferenceImages = Math.max(0, Math.min(5, Number(caps.max_reference_images || caps.max_input_images || 5)));
          if (inputImages.length && (!supportsReferences || inputImages.length > maxReferenceImages)) {
            return reply({ error: { code: "IMAGE_REFERENCES_UNSUPPORTED", message: "این مدل از تعداد تصاویر مرجع انتخاب‌شده پشتیبانی نمی‌کند." } }, 400);
          }
          const allowedSizes = options(caps.sizes);
          const allowedQualities = options(caps.quality || caps.qualities);
          const allowedFormats = options(caps.output_formats || caps.output_format);
          const allowedAspectRatios = options(caps.aspect_ratios || caps.supported_aspect_ratios);
          const allowedResolutions = options(caps.resolutions || caps.image_resolutions);
          if ((size && allowedSizes.length && !allowedSizes.includes(size)) ||
              (quality && allowedQualities.length && !allowedQualities.includes(quality)) ||
              (outputFormat && allowedFormats.length && !allowedFormats.includes(outputFormat)) ||
              (aspectRatio && allowedAspectRatios.length && !allowedAspectRatios.includes(aspectRatio)) ||
              (resolution && allowedResolutions.length && !allowedResolutions.includes(resolution))) {
            return reply({ error: { code: "IMAGE_OPTION_UNSUPPORTED", message: "یکی از تنظیمات انتخاب‌شده برای این مدل پشتیبانی نمی‌شود." } }, 400);
          }
          if (background === "transparent" && !["png", "webp"].includes(outputFormat)) {
            return reply({ error: { code: "IMAGE_TRANSPARENT_FORMAT_UNSUPPORTED", message: "پس‌زمینه شفاف فقط با خروجی PNG یا WebP قابل تولید است." } }, 400);
          }
          if (background === "transparent" && caps.transparent_background !== true &&
              caps.supports_transparent_background !== true && !options(caps.backgrounds).includes("transparent") &&
              !["gpt-image-1-mini", "gpt-image-1.5"].includes(gisooModel)) {
            return reply({ error: { code: "IMAGE_TRANSPARENT_BACKGROUND_UNSUPPORTED", message: "این مدل پس‌زمینه شفاف تولید نمی‌کند." } }, 400);
          }
          const pricing = item.pricing && typeof item.pricing === "object" ? item.pricing : {};
          const pricingUnit = String(item.pricing_unit || "").toLowerCase();
          // Gisoo returns image tariffs in several documented forms: per-image,
          // per-request, or input/output tokens per million. Values may be JSON
          // numbers, numeric strings, currency strings, or quality/size maps.
          const priceNumber = (value: any): number => {
            if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : 0;
            if (typeof value === "string") {
              const normalized = value.trim().replace(/,/g, "").replace(/[$€£]/g, "").replace(/\bUSD\b/gi, "");
              const match = normalized.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?/i);
              const parsed = match ? Number(match[0]) : 0;
              return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
            }
            if (Array.isArray(value)) return Math.max(0, ...value.map(priceNumber));
            if (value && typeof value === "object") return Math.max(0, ...Object.values(value).map(priceNumber));
            return 0;
          };
          const priceFor = (...keys: string[]) => {
            for (const key of keys) {
              const value = priceNumber(pricing[key]);
              if (value > 0) return value;
            }
            return 0;
          };
          let perImage = priceFor("per_image", "image_per_image", "price_per_image", "usd_per_image", "output_per_image", "image_output_per_image");
          let perRequest = priceFor("per_request", "price_per_request", "usd_per_request");
          let outputRate = priceFor("output_per_million", "image_output_per_million", "output_usd_per_million",
            "usd_output_per_million", "completion_per_million", "output_tokens_per_million", "image_output_tokens_per_million");
          let inputRate = priceFor("input_per_million", "image_input_per_million", "input_usd_per_million",
            "usd_input_per_million", "prompt_per_million", "input_tokens_per_million", "image_input_tokens_per_million");
          if (!(perImage > 0) && /per[_\s-]?image/.test(pricingUnit)) {
            perImage = priceFor("price", "amount", "rate", "usd");
          }
          if (!(perRequest > 0) && /per[_\s-]?request/.test(pricingUnit)) {
            perRequest = priceFor("price", "amount", "rate", "usd");
          }
          if (/per[_\s-]?(?:1m|million)[_\s-]*tokens?|tokens?[_\s-]*per[_\s-]?(?:1m|million)/.test(pricingUnit)) {
            inputRate = inputRate || priceFor("input", "prompt", "input_usd", "prompt_usd");
            outputRate = outputRate || priceFor("output", "completion", "output_usd", "completion_usd");
          }
          const estimateUsd = perImage > 0 ? perImage * count :
            perRequest > 0 ? perRequest * count :
            outputRate > 0 ? (outputRate * 8000 * count / 1_000_000) +
              (inputRate > 0 ? inputRate * 1200 * inputImages.length / 1_000_000 : 0) : 0;
          if (!(estimateUsd > 0)) {
            console.warn("EMA Gisoo image price missing", {
              model: gisooModel, pricing_keys: Object.keys(pricing), pricing_unit: String(item.pricing_unit || ""),
            });
            return reply({ error: {
              code: "GISOO_IMAGE_PRICE_MISSING",
              message: "تعرفه مدل «" + gisooModel + "» در کاتالوگ گیسو با قالب قابل‌اعتماد دریافت نشد؛ برای جلوگیری از هزینه نامعلوم اجرا متوقف شد."
            } }, 503);
          }
          access = await getGisooMediaAccess("gisoo_image", gisooModel, estimateUsd);
          const upstreamPayload: Record<string, unknown> = { model: gisooModel, prompt, n: count };
          if (size) upstreamPayload.size = size;
          if (quality) upstreamPayload.quality = quality;
          if (outputFormat) upstreamPayload.output_format = outputFormat;
          if (aspectRatio) upstreamPayload.aspect_ratio = aspectRatio;
          if (resolution) upstreamPayload.resolution = resolution;
          if (background) upstreamPayload.background = background;
          if (inputImages.length) upstreamPayload.image = inputImages;
          const upstream = await fetch(gisooBase + "/images/generations", {
            method: "POST",
            headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(upstreamPayload),
            signal: AbortSignal.timeout(180000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_image_http_" + upstream.status }),
            }).catch(() => null);
            access.reservationId = null;
            return reply({ error: { code: "GISOO_IMAGE_FAILED", message: "ساخت تصویر با گیسو ناموفق بود؛ مدل و اعتبار حساب را بررسی کن.", upstream_status: upstream.status } }, upstream.status === 402 ? 402 : 502);
          }
          const result = JSON.parse(raw);
          const usage = result?.usage || {};
          const reportedUsd = Number(result?.usd || usage?.cost_usd || result?.cost_usd || 0);
          const actualUsd = reportedUsd > 0 ? reportedUsd : estimateUsd;
          await settleGisooReservation(access, "gisoo_image", gisooModel, actualUsd,
            Number(usage?.input_tokens || 0), Number(usage?.output_tokens || 0), {
              prompt_chars: prompt.length, output_count: count, reference_image_count: inputImages.length,
              size, quality, output_format: outputFormat, transparent_background: background === "transparent",
            });
          console.log("EMA Gisoo image generated", { user_id: userId, model: gisooModel, provider: "Gisoo", output_count: count, reference_image_count: inputImages.length, cost_usd: actualUsd });
          return reply({ ...result, ema_provider: { name: "Gisoo", model: gisooModel }, ema_billing: { provider_cost_usd: actualUsd, charged_by_ema_wallet: true } });
        } catch (error) {
          if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_image_failed" }),
          }).catch(() => null);
          const code = error instanceof Error ? error.message : "GISOO_IMAGE_FAILED";
          const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
            code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
          return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای ساخت تصویر ابتدا کیف پول EMA را شارژ کن." :
            code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای ساخت تصویر کافی نیست." :
            "ساخت تصویر با گیسو ناموفق بود؛ قیمت و دسترسی مدل را بررسی کن." } }, status);
        }
      }
      return reply({ error: { code: "GISOO_IMAGE_MODEL_REQUIRED", message: "برای ساخت تصویر باید از کتابخانه گیسو یک مدل انتخاب کنی؛ مدل‌های دیگر در این بخش غیرفعال‌اند." } }, 403);
    }

    if (request.method === "POST" && route === "/v1/audio/transcriptions") {
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (declaredLength > 25 * 1024 * 1024) return reply({ error: { code: "AUDIO_TOO_LARGE", message: "حجم فایل صوتی بیش از ۲۵ مگابایت است." } }, 413);
      let form: FormData;
      try { form = await request.formData(); }
      catch { return reply({ error: { code: "INVALID_AUDIO_FORM", message: "فایل صوتی معتبر دریافت نشد." } }, 400); }
      const audio = form.get("file");
      if (!(audio instanceof File) || audio.size < 1024 || audio.size > 24 * 1024 * 1024) {
        return reply({ error: { code: "INVALID_AUDIO_FILE", message: "فایل صوتی خالی یا بیش از حد بزرگ است." } }, 400);
      }
      let requestedSttModel = String(form.get("model") || "").trim();
      // If the app has not persisted a speech model yet, choose the first live,
      // priced transcription model from the authenticated catalog. This prevents
      // the microphone from failing with a misleading 403 on a fresh install.
      if (!requestedSttModel.startsWith("gisoo:") && !requestedSttModel.startsWith("groq:")) {
        try {
          const catalog = await fetchGisooCatalog("audio_stt");
          const fallback = (catalog.data || []).find((entry: any) => {
            const price = entry?.pricing || {};
            return Number(price.per_minute || price.per_minute_usd || price.usd_per_minute || 0) > 0 ||
              Number(price.per_second || 0) > 0 ||
              Number(price.input_per_million || price.output_per_million || 0) > 0;
          });
          if (fallback?.id) requestedSttModel = "gisoo:" + String(fallback.id);
        } catch (catalogError) {
          console.warn("EMA speech model auto-selection failed", catalogError instanceof Error ? catalogError.message : "unknown");
        }
      }
      if (!requestedSttModel.startsWith("gisoo:") && !requestedSttModel.startsWith("groq:")) {
        return reply({ error: { code: "EMA_STT_MODEL_UNAVAILABLE", message: "در حال حاضر مدل تشخیص گفتار فعالی در حساب EMA پیدا نشد. کمی بعد دوباره تلاش کن." } }, 503);
      }
      if (requestedSttModel.startsWith("gisoo:")) {
        const gisooModel = requestedSttModel.substring("gisoo:".length);
        let access: any = null;
        try {
          const catalog = await fetchGisooCatalog("audio_stt");
          const item = (catalog.data || []).find((entry: any) => entry.id === gisooModel);
          if (!item) return reply({ error: { code: "GISOO_STT_MODEL_NOT_ALLOWED", message: "مدل تبدیل گفتار به متن در فهرست مجاز کلید گیسو نیست." } }, 403);
          const pricing = item.pricing || {};
          const perMinute = Number(pricing.per_minute || pricing.per_minute_usd || pricing.usd_per_minute || 0);
          const perSecond = Number(pricing.per_second || 0);
          const perMillion = Number(pricing.input_per_million || pricing.output_per_million || 0);
          const estimatedMinutes = Math.max(1, Math.ceil(audio.size / 480000));
          const estimateUsd = perMinute > 0 ? perMinute * estimatedMinutes : perSecond > 0 ? perSecond * estimatedMinutes * 60 : perMillion > 0 ? perMillion * 500 * estimatedMinutes / 1_000_000 : 0;
          if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_STT_PRICE_MISSING", message: "قیمت مدل تشخیص گفتار از گیسو دریافت نشد؛ اجرا متوقف شد." } }, 503);
          access = await getGisooMediaAccess("gisoo_stt", gisooModel, estimateUsd);
          const upstreamForm = new FormData();
          upstreamForm.set("file", audio, audio.name || "ema-voice.m4a");
          upstreamForm.set("model", gisooModel);
          upstreamForm.set("language", "fa");
          upstreamForm.set("response_format", "json");
          upstreamForm.set("temperature", "0");
          upstreamForm.set("prompt", "گفتار فارسی محاوره‌ای ایران. نام ایما، EMA، ژورنال، دیجیتال DNA، سلامت، ورزش، سفر و امور مالی را دقیق بنویس.");
          const upstream = await fetch(gisooBase + "/audio/transcriptions", {
            method: "POST",
            headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
            body: upstreamForm, signal: AbortSignal.timeout(100000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_stt_http_" + upstream.status }),
            }).catch(() => null);
            access.reservationId = null;
            return reply({ error: { code: "GISOO_STT_FAILED", message: "تبدیل گفتار به متن ناموفق بود؛ دسترسی مدل و اعتبار کیف پول را بررسی کن.", upstream_status: upstream.status } }, upstream.status === 402 ? 402 : 502);
          }
          const result = JSON.parse(raw);
          const transcript = String(result?.text || "").trim();
          if (!transcript) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_stt_empty_transcript" }),
            }).catch(() => null);
            access.reservationId = null;
            return reply({ error: { code: "GISOO_STT_EMPTY_TRANSCRIPT", message: "گفتاری در فایل صوتی تشخیص داده نشد." } }, 422);
          }
          const reportedUsd = Number(result?.usd || result?.usage?.cost_usd || 0);
          const actualUsd = reportedUsd > 0 ? reportedUsd : estimateUsd;
          await settleGisooReservation(access, "gisoo_stt", gisooModel, actualUsd, 0, 0, { audio_bytes: audio.size });
          console.log("EMA Persian speech transcribed", { provider: "Gisoo", model: gisooModel, user_id: userId, audio_bytes: audio.size });
          return reply({ text: transcript, ema_provider: { name: "Gisoo", model: gisooModel },
            ema_billing: { provider_cost_usd: actualUsd, charged_by_ema_wallet: true } });
        } catch (error) {
          if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_stt_failed" }),
          }).catch(() => null);
          const code = error instanceof Error ? error.message : "GISOO_STT_FAILED";
          const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
            code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
          return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای تبدیل گفتار با مدل گیسو ابتدا کیف پول EMA را شارژ کن." :
            code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای تبدیل گفتار کافی نیست." :
            "تبدیل گفتار ناموفق بود؛ قیمت و دسترسی مدل را بررسی کن." } }, status);
        }
      }

      const groqKey = Deno.env.get("GROQ_API_KEY") || "";
      if (!groqKey) return reply({ error: { code: "GROQ_STT_NOT_CONFIGURED", message: "سرویس تشخیص گفتار Groq روی سرور تنظیم نشده است." } }, 503);
      const upstreamForm = new FormData();
      upstreamForm.set("file", audio, audio.name || "ema-voice.m4a");
      const groqModel = requestedSttModel.startsWith("groq:") ? requestedSttModel.substring("groq:".length) : "whisper-large-v3";
      const allowedGroqSttModels = new Set(["whisper-large-v3", "whisper-large-v3-turbo"]);
      if (!allowedGroqSttModels.has(groqModel)) return reply({ error: { code: "GROQ_STT_MODEL_NOT_ALLOWED", message: "مدل رایگان تشخیص گفتار معتبر نیست." } }, 400);
      upstreamForm.set("model", groqModel);
      upstreamForm.set("language", "fa");
      upstreamForm.set("response_format", "json");
      upstreamForm.set("temperature", "0");
      upstreamForm.set("prompt", "گفتار فارسی محاوره‌ای ایران. نام ایما، EMA، ژورنال، دیجیتال DNA، سلامت، ورزش، سفر، امور مالی و نام‌های خاص را دقیق بنویس.");
      const upstream = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: upstreamForm,
        signal: AbortSignal.timeout(85000),
      }).catch((error) => {
        console.error("EMA Groq speech transcription network failure", error instanceof Error ? error.message : "network error");
        return null;
      });
      if (!upstream) return reply({ error: { code: "GROQ_STT_UNAVAILABLE", message: "اتصال به سرویس تشخیص گفتار Groq برقرار نشد." } }, 503);
      const raw = await upstream.text();
      if (!upstream.ok) {
        console.warn("EMA Groq speech transcription rejected", { status: upstream.status, detail: raw.slice(0, 240), user_id: userId });
        const status = upstream.status === 401 || upstream.status === 403 ? 503 : upstream.status;
        return reply({ error: { code: "GROQ_STT_PROVIDER_ERROR", message: status === 429
          ? "محدودیت درخواست Groq برای تشخیص گفتار؛ کمی بعد دوباره تلاش کن."
          : "سرویس تشخیص گفتار Groq موقتاً پاسخگو نیست." } }, status);
      }
      let result: any;
      try { result = JSON.parse(raw); } catch { return reply({ error: { code: "GROQ_STT_INVALID_RESPONSE", message: "پاسخ سرویس تشخیص گفتار معتبر نیست." } }, 502); }
      const transcript = String(result?.text || "").trim();
      if (!transcript) return reply({ error: { code: "GROQ_STT_EMPTY_TRANSCRIPT", message: "گفتاری در فایل صوتی تشخیص داده نشد." } }, 422);
      console.log("EMA Persian speech transcribed", { provider: "Groq", model: groqModel, user_id: userId, audio_bytes: audio.size });
      return reply({ text: transcript, ema_provider: { name: "Groq", model: groqModel }, ema_billing: { charged_by_ema_wallet: false } });
    }

    if (request.method === "POST" && route === "/v1/audio/voice-change") {
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (declaredLength > 25 * 1024 * 1024) return reply({ error: { code: "AUDIO_TOO_LARGE", message: "حجم فایل صوتی بیش از ۲۵ مگابایت است." } }, 413);
      let form: FormData;
      try { form = await request.formData(); }
      catch { return reply({ error: { code: "INVALID_AUDIO_FORM", message: "فایل صوتی معتبر دریافت نشد." } }, 400); }
      const audio = form.get("file");
      if (!(audio instanceof File) || audio.size < 1024 || audio.size > 24 * 1024 * 1024) {
        return reply({ error: { code: "INVALID_AUDIO_FILE", message: "فایل صوتی خالی یا بیش از حد بزرگ است." } }, 400);
      }
      const requestedModel = String(form.get("model") || "").trim();
      if (!requestedModel.startsWith("gisoo:")) {
        return reply({ error: { code: "GISOO_VOICE_MODEL_REQUIRED", message: "برای تغییر صدا یک مدل گیسو را از کتابخانه انتخاب کن." } }, 403);
      }
      const model = requestedModel.substring("gisoo:".length);
      let access: any = null;
      try {
        const catalog = await fetchGisooCatalog("audio_sts");
        const item = (catalog.data || []).find((entry: any) => entry.id === model);
        if (!item) return reply({ error: { code: "GISOO_VOICE_MODEL_NOT_ALLOWED", message: "مدل تغییر صدا در فهرست مجاز کلید گیسو نیست." } }, 403);
        const pricing = item.pricing || {};
        const minutes = Math.max(1, Math.ceil(audio.size / 480000));
        const perMinute = Number(pricing.per_minute || pricing.per_minute_usd || pricing.usd_per_minute || 0);
        const perSecond = Number(pricing.per_second || 0);
        const perMillion = Number(pricing.input_per_million || pricing.output_per_million || 0);
        const estimateUsd = perMinute > 0 ? perMinute * minutes :
          perSecond > 0 ? perSecond * minutes * 60 : perMillion > 0 ? perMillion * 500 * minutes / 1_000_000 : 0;
        if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_VOICE_PRICE_MISSING", message: "قیمت مدل تغییر صدا از گیسو دریافت نشد؛ اجرا متوقف شد." } }, 503);
        access = await getGisooMediaAccess("gisoo_voice_change", model, estimateUsd);
        const upstreamForm = new FormData();
        upstreamForm.set("file", audio, audio.name || "ema-voice-input.mp3");
        upstreamForm.set("model", model);
        upstreamForm.set("voice", String(form.get("voice") || "george"));
        upstreamForm.set("remove_background_noise", String(form.get("remove_background_noise") || "false"));
        const upstream = await fetch(gisooBase + "/audio/voice-change", {
          method: "POST",
          headers: { Authorization: "Bearer " + gisooKey, Accept: "audio/mpeg, application/octet-stream, application/json" },
          body: upstreamForm, signal: AbortSignal.timeout(180000),
        });
        if (!upstream.ok) {
          const detail = await upstream.text();
          if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_voice_change_http_" + upstream.status }),
          }).catch(() => null);
          access.reservationId = null;
          return reply({ error: { code: "GISOO_VOICE_CHANGE_FAILED", message: "تبدیل صدا با گیسو ناموفق بود؛ مدل و اعتبار را بررسی کن.", upstream_status: upstream.status } }, upstream.status === 402 ? 402 : 502);
        }
        const audioBytes = await upstream.arrayBuffer();
        if (!audioBytes.byteLength) throw new Error("GISOO_VOICE_CHANGE_EMPTY");
        const reportedUsd = Number(upstream.headers.get("x-gisoo-cost-usd") || upstream.headers.get("x-request-cost-usd") || 0);
        const actualUsd = reportedUsd > 0 ? reportedUsd : estimateUsd;
        await settleGisooReservation(access, "gisoo_voice_change", model, actualUsd, 0, 0,
          { voice: String(form.get("voice") || "george"), audio_bytes: audio.size });
        return new Response(audioBytes, {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": upstream.headers.get("content-type") || "audio/mpeg", "Cache-Control": "no-store" },
        });
      } catch (error) {
        if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
          method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_voice_change_failed" }),
        }).catch(() => null);
        const code = error instanceof Error ? error.message : "GISOO_VOICE_CHANGE_FAILED";
        const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
          code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
        return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای تغییر صدا ابتدا کیف پول EMA را شارژ کن." :
          code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای تغییر صدا کافی نیست." :
          "تبدیل صدا با گیسو ناموفق بود؛ قیمت و دسترسی مدل را بررسی کن." } }, status);
      }
    }

    if (request.method === "POST" && route === "/v1/audio/speech/estimate") {
      const body = await jsonBody(request);
      const input = String(body?.input || "").trim();
      if (!input || input.length > 4096) return reply({ error: { code: "INVALID_SPEECH_INPUT", message: "متن گفتار خالی یا بیش از حد طولانی است." } }, 400);
      const catalog = await fetchGisooCatalog("audio_tts");
      const items: any[] = Array.isArray(catalog?.data) ? catalog.data : [];
      const requested = String(body?.model || Deno.env.get("GISOO_TTS_MODEL") || "").trim();
      const available = items.filter((item: any) => item?.id && (item?.type === "audio_tts" || /eleven|tts/i.test(String(item.id))));
      const preferred = requested ? available.find((item: any) => String(item.id) === requested) : null;
      const ordered = [preferred, ...available.filter((item: any) => /eleven-v4/i.test(String(item.id))),
        ...available.filter((item: any) => /eleven-v3/i.test(String(item.id))),
        ...available.filter((item: any) => !/eleven-v[34]/i.test(String(item.id)))].filter((item: any, i: number, all: any[]) => item && all.findIndex((other: any) => other.id === item.id) === i);
      const selected = ordered[0];
      if (!selected) return reply({ error: { code: "GISOO_TTS_MODEL_NOT_ALLOWED", message: "مدل گفتار در فهرست مجاز گیسو پیدا نشد." } }, 503);
      const pricing = selected.pricing || {};
      const inputRate = Number(pricing.input_per_million || pricing.input_usd_per_million || 0);
      const outputRate = Number(pricing.output_per_million || pricing.output_usd_per_million || 0);
      const characterRate = Number(pricing.per_million_characters || pricing.per_million_chars || pricing.characters_per_million ||
        (Number(pricing.per_character || 0) * 1_000_000) || (Number(pricing.per_1k_characters || pricing.per_1k_chars || 0) * 1000) || 0);
      const estimateUsd = characterRate > 0 ? (input.length * characterRate) / 1_000_000 :
        ((Math.ceil(input.length / 4) * inputRate) + (Math.ceil(input.length / 3) * outputRate)) / 1_000_000;
      if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_TTS_PRICE_MISSING", message: "تعرفه تبدیل متن به گفتار مشخص نیست." } }, 503);
      const [billingRows, walletRows] = await Promise.all([
        serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
        serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
      ]);
      const billing = billingRows?.[0] || {};
      const usdToToman = Number(billing.usd_to_toman || 0);
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const markup = Math.max(0, Number(billing.markup_bps || 0));
      if (billing.ai_billing_enabled !== true || !(usdToToman > 0) || !(creditsPerToman > 0)) return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "تعرفه و نرخ تبدیل کردیت هنوز آماده نیست." } }, 503);
      const estimatedCredits = Math.max(1, Math.ceil(estimateUsd * usdToToman * (1 + markup / 10000) * creditsPerToman));
      const balanceCredits = Number(walletRows?.[0]?.balance_credits || 0);
      return reply({ model: String(selected.id), estimatedCredits, balanceCredits, canAfford: balanceCredits >= estimatedCredits });
    }

    if (request.method === "POST" && route === "/v1/audio/speech") {
      const body = await jsonBody(request);
      const input = String(body?.input || "").trim();
      if (!input || input.length > 4096) {
        return reply({ error: { code: "INVALID_SPEECH_INPUT", message: "متن گفتار خالی یا بیش از حد طولانی است." } }, 400);
      }

      // Dedicated Gisoo credentials only. Never borrow or forward a NetArz key.
      const gisooTtsKey = Deno.env.get("GISOO_LIVE_API_KEY") || Deno.env.get("GISOO_API_KEY") || "";
      const requestedTtsModel = String(body?.model || "").trim();
      const requestedGender = String(body?.gender || "male").trim().toLowerCase() === "female" ? "female" : "male";
      if (!gisooTtsKey || !gisooBaseAllowed) {
        return reply({ error: { code: "GISOO_TTS_NOT_CONFIGURED", message: "کلید اختصاصی گیسو روی سرور EMA تنظیم نشده است." } }, 503);
      }

      const gisooHeaders = { Authorization: "Bearer " + gisooTtsKey, Accept: "application/json" };
      let gisooBilling: any = null;
      let gisooBillingModel = "";
      let gisooEstimatedUsd = 0;
      try {
        // Discover the live TTS catalog and Persian voices instead of guessing
        // unsupported OpenAI TTS models such as tts-1 / tts-1-hd.
        const [modelsResponse, voicesResponse] = await Promise.all([
          fetch(gisooBase + "/models?type=audio_tts", {
            method: "GET", headers: gisooHeaders, signal: AbortSignal.timeout(20000),
          }),
          fetch(gisooBase + "/audio/voices?language=fa&gender=" + requestedGender, {
            method: "GET", headers: gisooHeaders, signal: AbortSignal.timeout(20000),
          }),
        ]);

        if (!modelsResponse.ok) {
          const detail = await modelsResponse.text();
          console.warn("EMA Gisoo TTS catalog request failed", { status: modelsResponse.status, detail: detail.slice(0, 180) });
          return reply({ error: { code: "GISOO_TTS_CATALOG_FAILED", message: "دریافت فهرست مدل‌های گفتار گیسو ناموفق بود؛ دسترسی کلید API را بررسی کن." } }, 502);
        }
        const modelCatalog: any = await modelsResponse.json();
        const modelItems: any[] = Array.isArray(modelCatalog?.data) ? modelCatalog.data : [];
        if (!modelItems.length) {
          return reply({ error: { code: "GISOO_TTS_NO_MODELS", message: "در فهرست گیسو هیچ مدل تبدیل متن به گفتاری فعال نیست." } }, 503);
        }

        let voiceCatalog: any = {};
        if (voicesResponse.ok) voiceCatalog = await voicesResponse.json().catch(() => ({}));
        else {
          const detail = await voicesResponse.text().catch(() => "");
          console.warn("EMA Gisoo Persian voice catalog unavailable", { status: voicesResponse.status, detail: detail.slice(0, 180) });
        }

        const preferredModel = requestedTtsModel || String(Deno.env.get("GISOO_TTS_MODEL") || "").trim();
        const preferredIds = [preferredModel, "eleven-v4", "eleven-v3"].filter(Boolean);
        const ttsModels = modelItems.filter((item: any) =>
          item?.id && (item?.type === "audio_tts" || /eleven|tts/i.test(String(item.id))) &&
          (!requestedTtsModel || String(item.id) === requestedTtsModel)
        );
        const orderedModels = [
          ...preferredIds.map((id) => ttsModels.find((item: any) => item.id === id)).filter(Boolean),
          ...ttsModels.filter((item: any) => /eleven-v4/i.test(String(item.id))),
          ...ttsModels.filter((item: any) => /eleven-v3/i.test(String(item.id))),
          ...ttsModels.filter((item: any) => !/eleven-v[34]/i.test(String(item.id))),
        ].filter((item: any, index: number, all: any[]) => all.findIndex((other: any) => other.id === item.id) === index);

        if (!orderedModels.length) {
          return reply({ error: { code: "GISOO_TTS_MODEL_NOT_ALLOWED", message: "مدل گفتار انتخاب‌شده در فهرست مجاز کلید گیسو نیست." } }, 403);
        }
        gisooBillingModel = String(orderedModels[0].id);
        const ttsPricing = orderedModels[0].pricing || {};
        const ttsInputRate = Number(ttsPricing.input_per_million || ttsPricing.input_usd_per_million || 0);
        const ttsOutputRate = Number(ttsPricing.output_per_million || ttsPricing.output_usd_per_million || 0);
        const ttsCharacterRate = Number(ttsPricing.per_million_characters || ttsPricing.per_million_chars ||
          ttsPricing.characters_per_million || (Number(ttsPricing.per_character || 0) * 1_000_000) ||
          (Number(ttsPricing.per_1k_characters || ttsPricing.per_1k_chars || 0) * 1000) || 0);
        gisooEstimatedUsd = ttsCharacterRate > 0
          ? (input.length * ttsCharacterRate) / 1_000_000
          : ((Math.ceil(input.length / 4) * ttsInputRate) + (Math.ceil(input.length / 3) * ttsOutputRate)) / 1_000_000;
        if (!(gisooEstimatedUsd > 0)) {
          return reply({ error: { code: "GISOO_TTS_PRICE_MISSING", message: "قیمت مدل گفتار از کاتالوگ گیسو دریافت نشد؛ برای جلوگیری از هزینه ناخواسته اجرا متوقف شد." } }, 503);
        }
        gisooBilling = await getGisooMediaAccess("gisoo_tts", gisooBillingModel, gisooEstimatedUsd);

        const voiceData: any[] = Array.isArray(voiceCatalog?.data) ? voiceCatalog.data : [];
        const malePersianNames = ["arash", "arash-clear", "mr-o", "arman", "mahdi", "mammo", "danesh"];
        const femalePersianNames: string[] = [];
        const requestedVoice = String(body?.voice || "").trim() ||
          (requestedGender === "male" ? String(Deno.env.get("GISOO_TTS_VOICE") || Deno.env.get("NETARZ_TTS_VOICE") || "").trim() : "");
        let speechResponse: Response | null = null;
        let speechModel = "";
        let speechVoice = "";
        let lastErrorCode = "";
        let lastErrorStatus = 0;

        for (const modelItem of orderedModels) {
          const model = String(modelItem.id);
          const modelVoiceConfig = voiceCatalog?.models?.[model] || {};
          const allowedVoices: string[] = Array.isArray(modelVoiceConfig.voices) ? modelVoiceConfig.voices : [];
          const isGeminiTts = /^gemini-3\.8-flash-tts/i.test(model);
          const geminiMaleVoices = ["Achird", "Algenib", "Algieba", "Alnilam", "Charon", "Enceladus", "Fenrir", "Iapetus", "Orus", "Puck", "Rasalgethi", "Schedar", "Umbriel"];
          const geminiFemaleVoices = ["Aoede", "Autonoe", "Callirrhoe", "Kore", "Leda", "Pulcherrima", "Zephyr"];
          const voicesFromData = voiceData
            .filter((voice: any) => (!voice?.language || String(voice.language).toLowerCase().startsWith("fa")) &&
              (!voice?.gender || String(voice.gender).toLowerCase() === requestedGender))
            .flatMap((voice: any) => [voice.voice_id, voice.name].filter((v: any) => typeof v === "string"));
          const genderPresetVoices = isGeminiTts
            ? (requestedGender === "female" ? geminiFemaleVoices : geminiMaleVoices)
            : (requestedGender === "female" ? femalePersianNames : malePersianNames);
          const candidateVoices = [
            requestedVoice,
            ...genderPresetVoices,
            ...voicesFromData,
            ...allowedVoices,
          ].filter((voice, index, all) => !!voice && all.indexOf(voice) === index);
          const voice = isGeminiTts
            ? (requestedVoice || (requestedGender === "female" ? "Aoede" : "Charon"))
            : allowedVoices.length
              ? (candidateVoices.find((candidate) => allowedVoices.includes(candidate)) ||
                (requestedGender === "male" ? String(modelVoiceConfig.default_voice || allowedVoices[0]) : ""))
              : (candidateVoices[0] || (requestedGender === "male" ? "arash" : ""));
          if (!voice) continue;

          const payload: Record<string, unknown> = {
            model, input, voice, language_code: "fa", response_format: "mp3", speed: 1,
            instructions: String(body?.instructions || "Speak naturally in fluent Iranian Persian, with a warm conversational tone."),
          };
          try {
            const response = await fetch(gisooBase + "/audio/speech", {
              method: "POST",
              headers: { Authorization: "Bearer " + gisooTtsKey, "Content-Type": "application/json", Accept: "audio/mpeg, application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(120000),
            });
            if (response.ok) {
              speechResponse = response;
              speechModel = model;
              speechVoice = voice;
              break;
            }
            const raw = await response.text();
            let errorCode = "";
            try { errorCode = String(JSON.parse(raw)?.error?.code || ""); } catch { /* provider may return plain text */ }
            lastErrorCode = errorCode;
            lastErrorStatus = response.status;
            console.warn("EMA Gisoo TTS model rejected", {
              status: response.status, code: errorCode, model, voice, detail: raw.slice(0, 180),
            });
            // A model allowlist rejection may be retried against another catalog TTS model.
            if (response.status === 403 && errorCode === "model_not_allowed") continue;
            // Retry only with voices matching the user's selected gender.
            if (response.status === 400 && ["voice_not_found", "voice_not_available"].includes(errorCode)) {
              const retryVoices = isGeminiTts
                ? (requestedGender === "female" ? geminiFemaleVoices : geminiMaleVoices)
                : (requestedGender === "female" ? [...femalePersianNames, ...voicesFromData] : [...malePersianNames, ...voicesFromData, ...allowedVoices]);
              const alternatives = retryVoices.filter((v, i, all) => v && v !== voice && all.indexOf(v) === i);
              let voiceSucceeded = false;
              for (const alternative of alternatives) {
                const retry = await fetch(gisooBase + "/audio/speech", {
                  method: "POST",
                  headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "audio/mpeg, application/json" },
                  body: JSON.stringify({ ...payload, voice: alternative }),
                  signal: AbortSignal.timeout(120000),
                });
                if (retry.ok) {
                  speechResponse = retry;
                  speechModel = model;
                  speechVoice = alternative;
                  voiceSucceeded = true;
                  break;
                }
                const retryRaw = await retry.text();
                try { lastErrorCode = String(JSON.parse(retryRaw)?.error?.code || lastErrorCode); } catch { /* ignore */ }
                lastErrorStatus = retry.status;
                if (retry.status !== 400) break;
              }
              if (voiceSucceeded) break;
            }
            break;
          } catch (error) {
            lastErrorCode = error instanceof Error ? error.message : "GISOO_TTS_NETWORK_ERROR";
            lastErrorStatus = 0;
            console.error("EMA Gisoo TTS request failed", { model, reason: lastErrorCode });
            break;
          }
        }

        if (!speechResponse) {
          const permissionDenied = lastErrorStatus === 403 && lastErrorCode === "model_not_allowed";
          const message = permissionDenied
            ? "کلید گیسو اجازه استفاده از مدل‌های گفتار فارسی را ندارد؛ در پنل API، دسترسی مدل‌های ElevenLabs (eleven-v4 یا eleven-v3) را برای همین کلید فعال کن."
            : lastErrorCode === "insufficient_credit"
              ? "اعتبار حساب گیسو برای ساخت صدا کافی نیست."
              : "ساخت صدای فارسی با گیسو ناموفق بود؛ مدل و صدای فارسی فعال برای این کلید را بررسی کن.";
          return reply({ error: { code: "GISOO_TTS_FAILED", provider_status: lastErrorStatus || null, provider_code: lastErrorCode || null, message } }, 503);
        }

        const audio = await speechResponse.arrayBuffer();
        const audioType = (speechResponse.headers.get("content-type") || "").toLowerCase();
        const audioBytes = new Uint8Array(audio);
        const isMp3 = audioBytes.length >= 3 &&
          ((audioBytes[0] === 0x49 && audioBytes[1] === 0x44 && audioBytes[2] === 0x33) ||
           (audioBytes[0] === 0xff && (audioBytes[1] & 0xe0) === 0xe0));
        const isWav = audioBytes.length >= 12 && String.fromCharCode(...audioBytes.slice(0, 4)) === "RIFF";
        const isOgg = audioBytes.length >= 4 && String.fromCharCode(...audioBytes.slice(0, 4)) === "OggS";
        if (!audio.byteLength || !(audioType.startsWith("audio/") || isMp3 || isWav || isOgg) || !(isMp3 || isWav || isOgg)) {
          if (gisooBilling?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: gisooBilling.reservationId, p_reason: "gisoo_tts_invalid_audio" }),
          }).catch(() => null);
          console.error("EMA Gisoo TTS returned non-audio payload", { content_type: audioType, bytes: audio.byteLength });
          return reply({ error: { code: "GISOO_TTS_INVALID_AUDIO", message: "گیسو به‌جای فایل صوتی، پاسخ نامعتبر برگرداند." } }, 502);
        }
        if (!audio.byteLength) {
          if (gisooBilling?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: gisooBilling.reservationId, p_reason: "gisoo_tts_empty_response" }),
          }).catch(() => null);
          return reply({ error: { code: "GISOO_TTS_EMPTY_RESPONSE", message: "گیسو فایل صوتی خالی برگرداند." } }, 502);
        }
        const reportedUsd = Number(speechResponse.headers.get("x-gisoo-cost-usd") || speechResponse.headers.get("x-request-cost-usd") || 0);
        const actualTtsUsd = reportedUsd > 0 ? reportedUsd : gisooEstimatedUsd;
        await settleGisooReservation(gisooBilling, "gisoo_tts", speechModel, actualTtsUsd,
          Math.ceil(input.length / 4), Math.ceil(input.length / 3), { voice: speechVoice, audio_bytes: audio.byteLength });
        console.log("EMA Persian speech generated", { provider: "Gisoo", model: speechModel, voice: speechVoice });
        return new Response(audio, {
          status: 200,
          headers: {
            "Content-Type": speechResponse.headers.get("content-type") || "audio/mpeg",
            "Content-Length": String(audio.byteLength),
            "Cache-Control": "no-store",
          },
        });
      } catch (error) {
        if (gisooBilling?.reservationId) await serviceFetch("rpc/ema_release_credits", {
          method: "POST", body: JSON.stringify({ p_reservation_id: gisooBilling.reservationId, p_reason: "gisoo_tts_failed" }),
        }).catch(() => null);
        const detail = error instanceof Error ? error.message : "unknown";
        console.error("EMA Gisoo TTS route failed", detail.slice(0, 220));
        const status = detail === "PAID_ACCESS_REQUIRED" || detail === "INSUFFICIENT_AI_CREDIT" ? 402 :
          detail === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
        return reply({ error: { code: detail, message: detail === "PAID_ACCESS_REQUIRED"
          ? "برای ساخت صدا ابتدا کیف پول EMA را شارژ کن."
          : detail === "INSUFFICIENT_AI_CREDIT"
            ? "اعتبار کیف پول برای ساخت صدا کافی نیست."
            : "ساخت صدای گیسو ناموفق بود؛ اعتبار و تنظیمات مدل را بررسی کن." } }, status);
      }
    }

    // Read the current USD/IRT conversion from NetArz itself. Prefer its FX API
    // when an FX key is configured; otherwise derive the live rate from /me's
    // USD balance and Toman estimate. The last verified rate is retained on outage.
    async function getLiveUsdToToman (): Promise<number> {
      const settingsRows = await serviceFetch("ema_billing_settings?select=usd_to_toman&singleton=eq.true&limit=1");
      const cachedRate = Number(settingsRows?.[0]?.usd_to_toman || 0);
      let liveRate = 0;
      const fxKey = Deno.env.get("NETARZ_FX_API_KEY") || "";
      if (fxKey) {
        try {
          const fxResponse = await fetch("https://netarz.ir/api/fx/v1/status", {
            headers: { Authorization: `Bearer ${fxKey}`, Accept: "application/json" },
            signal: AbortSignal.timeout(2500),
          });
          if (fxResponse.ok) {
            const fx = await fxResponse.json();
            liveRate = Number(fx?.data?.usd_irt || fx?.meta?.usd_irt || 0);
          }
        } catch { /* fall through to the AI account's live Toman estimate */ }
      }
      if (!(liveRate > 0)) {
        try {
          const accountResponse = await mediaProviderFetch("/me", { method: "GET", signal: AbortSignal.timeout(12000) });
          if (accountResponse.ok) {
            const payload = await accountResponse.json();
            const account = payload?.data ?? payload?.account ?? payload;
            const balance = account?.balance ?? account?.account?.balance ?? {};
            const usd = Number(balance?.usd || 0);
            const toman = Number(balance?.toman_estimate || 0);
            if (usd > 0 && toman > 0) liveRate = toman / usd;
          }
        } catch { /* use the last successfully synced rate below */ }
      }
      if (liveRate > 0 && Number.isFinite(liveRate)) {
        await serviceFetch("ema_billing_settings?singleton=eq.true", {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ usd_to_toman: liveRate, updated_at: new Date().toISOString() }),
        });
        return liveRate;
      }
      if (cachedRate > 0) return cachedRate;
      throw new Error("NETARZ_EXCHANGE_RATE_UNAVAILABLE");
    

    }

    async function getMediaAccess (feature: string, model: string, estimateUsd: number) {
      const profiles = await serviceFetch(`ema_profiles?select=status&user_id=eq.${userId}&limit=1`);
      if (!Array.isArray(profiles) || profiles.length === 0 || profiles[0].status !== "active") {
        throw new Error("ACCOUNT_NOT_ACTIVE");
      }
      const liveRate = await getLiveUsdToToman();
      const [admins, wallets, subscriptions, settings] = await Promise.all([
        serviceFetch(`ema_admin_users?select=user_id&user_id=eq.${userId}&limit=1`),
        serviceFetch(`ema_credit_wallets?select=balance_credits&user_id=eq.${userId}&limit=1`),
        serviceFetch(`ema_subscriptions?select=id&user_id=eq.${userId}&starts_at=lte.${encodeURIComponent(new Date().toISOString())}&ends_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`),
        serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
      ]);
      const isAdmin = Array.isArray(admins) && admins.length > 0;
      const hasSubscription = Array.isArray(subscriptions) && subscriptions.length > 0;
      const walletBalance = Number(wallets?.[0]?.balance_credits || 0);
      const billing = settings?.[0] || {};
      const rate = liveRate > 0 ? liveRate : Number(billing.usd_to_toman || 0);
      const markup = Math.max(0, Number(billing.markup_bps || 0));
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const billingReady = billing.ai_billing_enabled === true && rate > 0 && creditsPerToman > 0;
      if (walletBalance <= 0) throw new Error("PAID_ACCESS_REQUIRED");
      if (!billingReady) throw new Error("AI_BILLING_NOT_ENABLED");
      let reservationId: string | null = null;
      let reserveToman = 0;
      let reserveCredits = 0;
      if (billingReady && walletBalance > 0) {
        if (!(estimateUsd > 0) || !Number.isFinite(estimateUsd)) throw new Error("MEDIA_MODEL_PRICE_MISSING");
        reserveToman = Math.max(1, Math.ceil(estimateUsd * rate * (1 + markup / 10000)));
        reserveCredits = Math.max(1, Math.ceil(reserveToman * creditsPerToman));
        const reserved = await serviceFetch("rpc/ema_reserve_credits", {
          method: "POST",
          body: JSON.stringify({
            p_user_id: userId, p_amount_credits: reserveCredits,
            p_reference: crypto.randomUUID(), p_feature: feature, p_model: model,
          }),
        });
        if (reserved?.ok && reserved?.reservation_id) {
          reservationId = String(reserved.reservation_id);
        } else {
          throw new Error("INSUFFICIENT_AI_CREDIT");
        }
      }
      return { isAdmin, hasSubscription, rate, markup, creditsPerToman, reservationId, reserveToman, reserveCredits };
    

    }

    async function getGisooMediaAccess(feature: string, model: string, estimateUsd: number) {
      const profiles = await serviceFetch("ema_profiles?select=status&user_id=eq." + userId + "&limit=1");
      if (!Array.isArray(profiles) || profiles.length === 0 || profiles[0].status !== "active") {
        throw new Error("ACCOUNT_NOT_ACTIVE");
      }
      const superAdmin = await isSuperAdmin();
      const [wallets, settings] = await Promise.all([
        serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
        serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
      ]);
      const walletBalance = Number(wallets?.[0]?.balance_credits || 0);
      const billing = settings?.[0] || {};
      const rate = Number(billing.usd_to_toman || 0);
      const markup = Math.max(0, Number(billing.markup_bps || 0));
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const billingReady = billing.ai_billing_enabled === true && rate > 0 && creditsPerToman > 0;
      if (walletBalance <= 0) throw new Error("PAID_ACCESS_REQUIRED");
      if (!billingReady) throw new Error("AI_BILLING_NOT_ENABLED");
      if (!(estimateUsd > 0) || !Number.isFinite(estimateUsd)) throw new Error("GISOO_MODEL_PRICE_MISSING");
      let reservationId: string | null = null;
      let reserveCredits = 0;
      {
        const reserveToman = Math.max(1, Math.ceil(estimateUsd * rate * (1 + markup / 10000)));
        reserveCredits = Math.max(1, Math.ceil(reserveToman * creditsPerToman));
        if (walletBalance < reserveCredits) throw new Error("INSUFFICIENT_AI_CREDIT");
        const reserved = await serviceFetch("rpc/ema_reserve_credits", {
          method: "POST",
          body: JSON.stringify({ p_user_id: userId, p_amount_credits: reserveCredits,
            p_reference: crypto.randomUUID(), p_feature: feature, p_model: model }),
        });
        if (!reserved?.ok || !reserved?.reservation_id) throw new Error("INSUFFICIENT_AI_CREDIT");
        reservationId = String(reserved.reservation_id);
      }
      return { superAdmin, rate, markup, creditsPerToman, reservationId, reserveCredits };
    }

    async function settleGisooReservation(
      access: any, feature: string, model: string, actualUsd: number,
      inputTokens = 0, outputTokens = 0, metadata: Record<string, unknown> = {},
    ) {
      const safeUsd = Math.max(0, Number.isFinite(actualUsd) ? actualUsd : 0);
      if (access?.reservationId) {
        const actualToman = Math.max(0, Math.ceil(safeUsd * access.rate * (1 + access.markup / 10000)));
        const actualCredits = Math.min(access.reserveCredits, Math.ceil(actualToman * access.creditsPerToman));
        await serviceFetch("rpc/ema_settle_credits", {
          method: "POST",
          body: JSON.stringify({
            p_reservation_id: access.reservationId, p_actual_credits: actualCredits,
            p_charged_toman: actualToman, p_provider: "Gisoo",
            p_input_tokens: inputTokens, p_output_tokens: outputTokens, p_provider_cost_usd: safeUsd,
          }),
        });
        access.reservationId = null;
      } else {
        throw new Error("CREDIT_RESERVATION_REQUIRED");
      }
    }

    async function settleMediaReservation (
      reservationId: string | null, feature: string, model: string, actualUsd: number,
      rate: number, markup: number, isAdmin: boolean, hasSubscription: boolean,
      metadata: Record<string, unknown> = {},
      reserveCredits: number = Number.MAX_SAFE_INTEGER,
    ) {
      const safeUsd = Math.max(0, Number.isFinite(actualUsd) ? actualUsd : 0);
      if (reservationId) {
        const actualToman = Math.max(0, Math.ceil(safeUsd * rate * (1 + markup / 10000)));
        const creditsRows = await serviceFetch("ema_billing_settings?select=credits_per_toman&singleton=eq.true&limit=1");
        const creditsPerToman = Number(creditsRows?.[0]?.credits_per_toman || 0);
        if (!(creditsPerToman > 0)) throw new Error("CREDIT_CONVERSION_NOT_CONFIGURED");
        const actualCredits = Math.min(reserveCredits, Math.ceil(actualToman * creditsPerToman));
        await serviceFetch("rpc/ema_settle_credits", {
          method: "POST",
          body: JSON.stringify({
            p_reservation_id: reservationId, p_actual_credits: actualCredits, p_charged_toman: actualToman,
            p_provider: "NetArz", p_input_tokens: 0, p_output_tokens: 0, p_provider_cost_usd: safeUsd,
          }),
        });
      } else {
        throw new Error("CREDIT_RESERVATION_REQUIRED");
      }
    }

    async function getMediaCatalog (type: "chat" | "image" | "video" | "music" | "embedding" | "audio_stt" | "audio_tts" | "moderation") {
      const response = await mediaProviderFetch(`/models?type=${encodeURIComponent(type)}`, { method: "GET" });
      const raw = await response.text();
      if (!response.ok) {
        // Keep the provider HTTP status in the gateway error so 401/403/404/429 can be
        // distinguished from a missing EMA route while never logging or returning credentials.
        throw new Error("NETARZ_MODEL_CATALOG_HTTP_" + response.status + ":" + raw.slice(0, 240));
      }
      return JSON.parse(raw);
    }

    // Discover only callable Experiential free-lane models for media. A :free model id
    // is fail-closed by the provider: exhausted allowances return an error, never a charge.
    async function getExperientialFreeMediaModels (modality: "image" | "video") {
      const key = Deno.env.get("EXPLABS_API_KEY") || "";
      if (!key) return [];
      const headers = { Authorization: "Bearer " + key, Accept: "application/json" };
      const [callableResponse, catalogResponse] = await Promise.all([
        fetch("https://api.experientiallabs.ai/v1/models", { headers, signal: AbortSignal.timeout(18000) }),
        fetch("https://api.experientiallabs.ai/api/models?limit=500&sort=preferred&offset=0", { headers, signal: AbortSignal.timeout(18000) }),
      ]);
      if (!callableResponse.ok || !catalogResponse.ok) {
        throw new Error("EXPERIENTIAL_MEDIA_CATALOG_HTTP_" + (!callableResponse.ok ? callableResponse.status : catalogResponse.status));
      }
      const callableJson: any = await callableResponse.json();
      const catalogJson: any = await catalogResponse.json();
      const callableIds = (Array.isArray(callableJson?.data) ? callableJson.data : [])
        .map((item: any) => String(item?.id || "").trim()).filter((id: string) => id.endsWith(":free"));
      const rows = Array.isArray(catalogJson?.models) ? catalogJson.models : [];
      const bySlug = new Map<string, any>();
      for (const row of rows) {
        const model = row?.model || row;
        if (model?.slug) bySlug.set(String(model.slug), model);
      }
      return callableIds.flatMap((id: string) => {
        const model = bySlug.get(id.replace(/:free$/i, ""));
        if (!model) return [];
        const inputs = Array.isArray(model.input_modalities) ? model.input_modalities : [];
        const outputs = Array.isArray(model.output_modalities) ? model.output_modalities : [];
        if (!outputs.includes(modality)) return [];
        return [{
          id,
          name: "رایگان • Experiential • " + String(model.display_name || model.name || id),
          description: String(model.description || "مدل رایگان Experiential؛ سهمیه رایگان ارائه‌دهنده اعمال می‌شود."),
          capabilities: {
            seconds: [],
            sizes: [],
            image_input: inputs.includes("image"),
            video_input: inputs.includes("video"),
            audio: outputs.includes("audio"),
          },
          pricing: { per_second: 0, per_image: 0 },
          provider: "Experiential Labs",
          free: true,
        }];
      });
    }
    
    async function getAiCapabilityInventory(appVersion = "unknown") {
      const experientialKey = Deno.env.get("EXPLABS_API_KEY") || "";
      const configuredProviders = aiProviderConfigs().map((provider, index) => ({
        name: provider.name,
        configured: true,
        priority: index + 1,
        defaultModel: provider.model,
      }));
      let experiential: any = { configured: !!experientialKey, connected: false, models: [], makers: [], freeOnlyModels: [], error: null };
      if (experientialKey) {
        try {
          const headers = { Authorization: "Bearer " + experientialKey, Accept: "application/json" };
          const callableResponse = await fetch("https://api.experientiallabs.ai/v1/models", {
            headers, signal: AbortSignal.timeout(18000),
          });
          if (!callableResponse.ok) throw new Error("EXPERIENTIAL_MODELS_HTTP_" + callableResponse.status);
          const callableJson: any = await callableResponse.json();
          const callableRows = Array.isArray(callableJson?.data) ? callableJson.data : [];
          const callableIds = callableRows.map((item: any) => String(item?.id || "").trim()).filter(Boolean);
          const callableById = new Map<string, any>(callableRows.map((item: any) => [String(item?.id || "").trim(), item]));
          const freeCoreSlugs = new Set<string>();
          try {
            const creditsResponse = await fetch("https://api.experientiallabs.ai/api/v1/credits", {
              headers, signal: AbortSignal.timeout(12000),
            });
            if (creditsResponse.ok) {
              const creditsJson: any = await creditsResponse.json();
              const freeCore = creditsJson?.data?.plan?.free_core;
              // Only expose base slugs as safely free when the account pauses at the free limit.
              if (freeCore && freeCore.continue_on_credits === false && Array.isArray(freeCore.models)) {
                for (const entry of freeCore.models) {
                  const slug = typeof entry === "string" ? entry : String(entry?.slug || entry?.id || "");
                  if (slug.trim()) freeCoreSlugs.add(slug.trim());
                }
              }
            }
          } catch (error) {
            console.warn("Experiential free-core inventory unavailable; only explicit :free aliases will be marked free.");
          }
          let catalogJson: any = { models: [], providers: {}, total: 0 };
          for (let offset = 0, page = 0; page < 4; offset += 500, page++) {
            const catalogResponse = await fetch(
              "https://api.experientiallabs.ai/api/models?limit=500&sort=preferred&offset=" + offset,
              { headers, signal: AbortSignal.timeout(18000) },
            );
            if (!catalogResponse.ok) {
              if (page === 0) throw new Error("EXPERIENTIAL_CATALOG_HTTP_" + catalogResponse.status);
              break;
            }
            const pageJson: any = await catalogResponse.json();
            catalogJson.models.push(...(Array.isArray(pageJson?.models) ? pageJson.models : []));
            catalogJson.providers = { ...catalogJson.providers, ...(pageJson?.providers || {}) };
            catalogJson.total = Number(pageJson?.total || catalogJson.total || 0);
            if (!pageJson?.models?.length || catalogJson.models.length >= catalogJson.total) break;
          }
          const modelRows = Array.isArray(catalogJson?.models) ? catalogJson.models : [];
          const bySlug = new Map<string, any>();
          for (const row of modelRows) {
            const model = row?.model || row;
            if (model?.slug) bySlug.set(String(model.slug), { model, providers: Array.isArray(row?.providers) ? row.providers : [] });
          }
          const models = callableIds.map((id: string) => {
            const baseSlug = id.replace(/:free$/i, "");
            const row = bySlug.get(baseSlug);
            const model = row?.model || {};
            const lanes = (row?.providers || []).filter((lane: any) => lane?.status !== "disabled" && lane?.routable !== false);
            const callable = callableById.get(id) || {};
            const pricing = callable?.pricing || {};
            const freeCore = freeCoreSlugs.has(baseSlug);
            const freeOnly = id.toLowerCase().endsWith(":free") || freeCore;
            const inputNano = pricing?.input_nano_usd_per_million_tokens;
            const outputNano = pricing?.output_nano_usd_per_million_tokens;
            const inputPrice = callable?.input_cost_per_million_tokens_usd ??
              (inputNano !== null && inputNano !== undefined && Number.isFinite(Number(inputNano))
                ? Number(inputNano) / 1_000_000_000 : null);
            const outputPrice = callable?.output_cost_per_million_tokens_usd ??
              (outputNano !== null && outputNano !== undefined && Number.isFinite(Number(outputNano))
                ? Number(outputNano) / 1_000_000_000 : null);
            return {
              id,
              name: String(model?.display_name || model?.name || id),
              maker: String(model?.maker || model?.owned_by || ""),
              description: String(model?.description || model?.summary || ""),
              providers: [...new Set(lanes.map((lane: any) => String(lane?.provider || "")).filter(Boolean))],
              inputModalities: Array.isArray(model?.input_modalities) ? model.input_modalities : [],
              outputModalities: Array.isArray(model?.output_modalities) ? model.output_modalities : [],
              supports: model?.supported_params || {},
              supportsTools: callable?.supports_tools === true || model?.supported_params?.tools === true,
              supportsReasoning: callable?.supports_reasoning === true || model?.supported_params?.reasoning === true,
              contextWindow: Number(callable?.context_window_tokens || model?.context_window || 0),
              inputPriceUsdPerMillion: inputPrice,
              outputPriceUsdPerMillion: outputPrice,
              freeOnly,
              freeCore,
            };
          });
          const providerMap = catalogJson?.providers && typeof catalogJson.providers === "object" ? catalogJson.providers : {};
          const makers = [...new Set([
            ...Object.values(providerMap).map((value: any) => String(value?.display_name || "")).filter(Boolean),
            ...models.map((model: any) => model.maker).filter(Boolean),
          ])].sort();
          experiential = {
            configured: true,
            connected: true,
            totalCallableModels: callableIds.length,
            makers,
            models,
            freeOnlyModels: models.filter((model: any) => model.freeOnly).map((model: any) => model.id),
            freeCoreModels: models.filter((model: any) => model.freeCore).map((model: any) => model.id),
            error: null,
          };
        } catch (error) {
          experiential.error = error instanceof Error ? error.message : "EXPERIENTIAL_CATALOG_FAILED";
        }
      }

      const netarzTypes = ["chat", "image", "video", "music", "embedding", "audio_stt", "audio_tts", "moderation"];
      const netarzCatalogs = await Promise.all(netarzTypes.map(async (type) => {
        try {
          const catalog: any = await getMediaCatalog(type as any);
          const entries = Array.isArray(catalog?.data) ? catalog.data : [];
          return {
            type,
            available: true,
            total: entries.length,
            models: entries.map((item: any) => {
              const pricing = item?.pricing || {};
              const rateFields = Object.entries(pricing).filter(([key, value]) =>
                /input|output|prompt|completion|request|token|price|cost/i.test(String(key)) &&
                (typeof value === "number" || (typeof value === "string" && value.trim() !== ""))
              ).map(([, value]) => Number(value));
              const zeroRated = rateFields.length > 0 &&
                rateFields.every((value) => Number.isFinite(value) && value <= 0);
              const itemId = String(item?.id || item?.model || "");
              const pinnedFreeModel = String(Deno.env.get("GISOO_FREE_CHAT_MODEL") || "").trim();
              return {
                id: itemId,
                name: String(item?.name || item?.display_name || item?.id || item?.model || ""),
                capabilities: item?.capabilities || {},
                pricing: item?.pricing || null,
                free: item?.free === true || item?.is_free === true || item?.isFree === true ||
                  pricing.free === true || pricing.is_free === true || zeroRated ||
                  (!!pinnedFreeModel && itemId === pinnedFreeModel),
              };
            }).filter((item: any) => item.id),
          };
        } catch {
          return { type, available: false, total: 0, models: [] };
        }
      }));
      const paidChatFallbacksEnabled = Deno.env.get("EMA_CHAT_PAID_FALLBACK_ENABLED") === "true";
      const chatRoute = configuredProviders.filter((item) =>
        ["Cloudflare Workers AI", "Experiential Labs", "Groq"].includes(item.name) ||
        (paidChatFallbacksEnabled && ["Z.ai", "Gemini", "NetArz", "GapGPT"].includes(item.name))
      );
      return {
        app: { name: "EMA", version: String(appVersion || "unknown"), identity: "EMA AI assistant and multi-provider gateway" },
        chatPriority: chatRoute,
        experiential,
        netarz: {
          configured: !!(Deno.env.get("NETARZ_API_KEY") || Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz")),
          brand: "NetArz / Gisoo",
          catalogs: netarzCatalogs,
        },
        configuredProviders,
        paidChatFallbacksEnabled: Deno.env.get("EMA_CHAT_PAID_FALLBACK_ENABLED") === "true",
        experientialGatewayCapabilities: [
          "Chat Completions",
          "Responses API",
          "Anthropic Messages compatibility",
          "Gemini API compatibility",
          "Embeddings",
          "Image generation and image editing",
          "Text-to-speech and speech-to-text",
          "Asynchronous video generation",
          "Batch jobs and file handling",
          "Typed decisions and scoring",
        ],
        providerCatalogFeatures: {
          embeddings: netarzCatalogs.some((item: any) => item.type === "embedding" && item.available && item.total > 0),
          moderation: netarzCatalogs.some((item: any) => item.type === "moderation" && item.available && item.total > 0),
          experientialVisionInput: (experiential.models || []).some((item: any) => item.inputModalities.includes("image")),
          experientialImageOutput: (experiential.models || []).some((item: any) => item.outputModalities.includes("image")),
          experientialVideoInput: (experiential.models || []).some((item: any) => item.inputModalities.includes("video")),
          experientialVideoOutput: (experiential.models || []).some((item: any) => item.outputModalities.includes("video")),
        },
        connectedFeatures: {
          chat: configuredProviders.length > 0,
          imageGeneration: (experiential.models || []).some((model: any) => model.freeOnly && model.outputModalities.includes("image")) || netarzCatalogs.some((item: any) => item.type === "image" && item.available && item.total > 0),
          videoGeneration: (experiential.models || []).some((model: any) => model.freeOnly && model.outputModalities.includes("video")) || netarzCatalogs.some((item: any) => item.type === "video" && item.available && item.total > 0),
          musicGeneration: netarzCatalogs.some((item: any) => item.type === "music" && item.available && item.total > 0),
          persianSpeech: netarzCatalogs.some((item: any) => item.type === "audio_tts" && item.available && item.total > 0),
          speechToText: !!Deno.env.get("GROQ_API_KEY"),
          liveConversation: !!(Deno.env.get("NETARZ_API_KEY") || Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz")),
          embeddings: false,
          moderation: false,
          webSearch: !!Deno.env.get("EMA_SEARCH_API_KEY"),
          accountMemory: true,
        },
        notes: [
          "Only models returned by the authenticated callable-model endpoint are listed as accessible through this Experiential key.",
          "Automatic chat tries APInex free-category Claude Opus 4.6, GPT-6 Luna and DeepSeek V4.1 Flash first. If a model is unavailable or not entitled for the account, EMA tries the next free route, then existing Experiential Labs and Groq fallbacks. Paid models are never silently selected.",
          "Paid chat fallbacks (Z.ai, Gemini, NetArz, GapGPT) are disabled by default to avoid hidden provider charges. They are enabled only when the server secret EMA_CHAT_PAID_FALLBACK_ENABLED is exactly true.",
          "Image and video generation use Experiential :free model IDs first. NetArz media models are shown as paid alternatives and are never selected automatically.",
          "Catalog presence does not mean every modality is already wired into the EMA user interface.",
        ],
        refreshedAt: new Date().toISOString(),
      };
    }

    if (request.method === "GET" && route === "/v1/ai/capabilities") {
      try {
        return reply(await getAiCapabilityInventory());
      } catch (error) {
        console.error("EMA AI capability inventory failed", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "AI_CAPABILITY_INVENTORY_FAILED", message: "دریافت فهرست قابلیت‌های هوش مصنوعی ناموفق بود." } }, 502);
      }
    }


    // Gisoo is the sole catalogue source for EMA's paid model library.
    // The provider key stays server-side; this authenticated proxy returns only model metadata.
    async function fetchGisooCatalog(type: string) {
      if (!gisooBaseAllowed) throw new Error("GISOO_BASE_URL_INVALID");
      if (!gisooKey) throw new Error("GISOO_API_KEY_MISSING");
      const cacheKey = gisooBase + "|" + type;
      const cached = gisooCatalogCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.data;
      const catalogPath = type === "audio_sts" ? "/models" : "/models?type=" + encodeURIComponent(type);
      const response = await fetch(gisooBase + catalogPath, {
        method: "GET",
        headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
        signal: AbortSignal.timeout(25000),
      });
      const raw = await response.text();
      if (!response.ok) throw new Error("GISOO_CATALOG_HTTP_" + response.status + ":" + raw.slice(0, 180));
      const data = JSON.parse(raw);
      const allRows = Array.isArray(data?.data) ? data.data : [];
      const typeAliases: Record<string, string[]> = {
        chat: ["chat", "text", "language", "llm", "completion"],
        image: ["image"],
        video: ["video"],
        music: ["music"],
        audio_stt: ["audio_stt", "speech_to_text", "transcription", "stt"],
        audio_tts: ["audio_tts", "text_to_speech", "tts"],
        audio_sts: ["audio_sts", "speech_to_speech", "voice_change", "sts"],
        embedding: ["embedding"],
        moderation: ["moderation"],
      };
      const rows = allRows.filter((item: any) => {
        const declaredType = String(item?.type || item?.model_type || item?.category || item?.modality || "").toLowerCase();
        if (!declaredType) return true;
        if (type === "all") return true;
        const aliases = typeAliases[type] || [type];
        return aliases.some((alias) => declaredType.includes(alias));
      }).filter((item: any) => type !== "audio_sts" || /sts|voice.change|speech.to.speech/i.test(
        [item?.id, item?.type, item?.name, item?.description].map((value) => String(value || "")).join(" ")
      ));
      const normalizedCatalog = {
        object: "list", provider: "Gisoo", type,
        data: rows.filter((item: any) => typeof item?.id === "string" && item.id.trim()).map((item: any) => ({
          id: String(item.id), name: String(item.name || item.display_name || item.id),
          owned_by: String(item.owned_by || item.provider || "Gisoo"),
          description: String(item.description || ""), type: String(item.type || type), model_type: String(item.type || item.model_type || item.category || item.modality || ""),
          pricing: (() => {
          if (item.pricing && typeof item.pricing === "object") return item.pricing;
          const rawPrice = item.pricing ?? item.price ?? item.usd_price ?? item.price_per_image ?? item.usd_per_image;
          if (typeof rawPrice !== "string" && typeof rawPrice !== "number") return {};
          const unit = String(item.pricing_unit || "").toLowerCase();
          const key = /per[_\s-]?request/.test(unit) ? "per_request"
            : /token/.test(unit) ? "output_per_million"
            : type === "image" ? "per_image" : "per_request";
          return { [key]: rawPrice };
        })(),
          pricing_unit: String(item.pricing_unit || ""),
          free: item.free === true || item.is_free === true || item.isFree === true ||
            item.pricing?.free === true || item.pricing?.is_free === true,
          capabilities: item.capabilities && typeof item.capabilities === "object" ? item.capabilities : {},
          context_length: Number(item.context_length || item.context_window || 0),
        })),
        refreshedAt: new Date().toISOString(),
      };
      gisooCatalogCache.set(cacheKey, { expiresAt: Date.now() + PROVIDER_CATALOG_TTL_MS, data: normalizedCatalog });
      return normalizedCatalog;
    }

    if (request.method === "GET" && route === "/v1/gisoo/models") {
      const type = String(url.searchParams.get("type") || "").trim();
      const supportedTypes = ["chat", "image", "video", "music", "audio_stt", "audio_tts", "audio_sts", "embedding", "moderation"];
      if (!supportedTypes.includes(type)) return reply({ error: { code: "INVALID_GISOO_MODEL_TYPE", message: "دسته مدل معتبر نیست." } }, 400);
      try {
        const [catalog, billingRows] = await Promise.all([
          fetchGisooCatalog(type),

          serviceFetch("ema_billing_settings?select=usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
        ]);
        const billing = billingRows?.[0] || {};
        const effectiveRate = Number(billing.usd_to_toman || 0);
        const creditsPerToman = Number(billing.credits_per_toman || 0);
        const markup = Math.max(0, Number(billing.markup_bps || 0));
        const convertValue = (value: any): any => {
          // Gisoo may serialize numeric tariffs as JSON numbers or numeric strings.
          // Normalize both before converting USD rates into EMA credits; otherwise
          // the Android catalog sees a zero price and blocks image generation.
          const numeric = typeof value === "number"
            ? value
            : typeof value === "string"
              ? (() => {
                  const cleaned = value.trim().replace(/,/g, "").replace(/(?:USD|US\$|[$€£])/gi, "");
                  const match = cleaned.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?/i);
                  return match ? Number(match[0]) : Number.NaN;
                })()
              : Number.NaN;
          if (Number.isFinite(numeric) && numeric > 0) {
            return Math.max(1, Math.ceil(numeric * effectiveRate * (1 + markup / 10000) * creditsPerToman));
          }
          if (Array.isArray(value)) return value.map(convertValue);
          if (value && typeof value === "object") {
            const converted: Record<string, any> = {};
            for (const [key, nested] of Object.entries(value)) converted[key] = convertValue(nested);
            return converted;
          }
          return value;
        };
        const convertPricing = (pricing: any) => {
          if (!(effectiveRate > 0) || !(creditsPerToman > 0)) return {};
          return convertValue(pricing || {});
        };
        return reply({
          ...catalog,
          billing_unit: "EMA_CREDITS",
          data: (catalog?.data || []).map((item: any) => ({
            ...item,
            ema_pricing_credits: convertPricing(item?.pricing || {}),
          })),
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "GISOO_CATALOG_FAILED";
        console.error("EMA Gisoo model catalogue failed", detail.slice(0, 220));
        return reply({ error: {
          code: detail === "GISOO_API_KEY_MISSING" ? "GISOO_NOT_CONFIGURED" : "GISOO_CATALOG_FAILED",
          message: detail === "GISOO_API_KEY_MISSING"
            ? "کلید اختصاصی گیسو روی سرور EMA تنظیم نشده است."
            : "دریافت فهرست زنده مدل‌های مجاز گیسو ناموفق بود؛ اتصال و دسترسی کلید را بررسی کن.",
        } }, detail === "GISOO_API_KEY_MISSING" ? 503 : 502);
      }
    }

    // Resolve every verified modality for one exact Gisoo model ID.
    // A provider family name is never enough: only exact IDs and explicit capability flags count.
    if (request.method === "GET" && route === "/v1/gisoo/model-capabilities") {
      const requestedModel = String(url.searchParams.get("model") || "").trim();
      if (!requestedModel || !/^[a-zA-Z0-9._:/-]{1,180}$/.test(requestedModel)) {
        return reply({ error: { code: "GISOO_MODEL_REQUIRED", message: "شناسه دقیق مدل معتبر نیست." } }, 400);
      }
      const types = ["chat", "image", "video", "music", "audio_tts", "audio_stt", "audio_sts"];
      try {
        const catalogs = await Promise.all(types.map(async (type) => {
          try {
            const catalog = await fetchGisooCatalog(type);
            return { type, item: (catalog.data || []).find((entry: any) => entry.id === requestedModel) || null };
          } catch (error) {
            console.warn("EMA model capability category unavailable", {
              type, reason: error instanceof Error ? error.message.slice(0, 120) : "unknown",
            });
            return { type, item: null };
          }
        }));
        const matches = catalogs.filter((entry) => entry.item);
        const chat = matches.find((entry) => entry.type === "chat")?.item || null;
        if (!chat) {
          return reply({ error: { code: "GISOO_CHAT_MODEL_NOT_FOUND", message: "این شناسه در فهرست زنده مدل‌های چت گیسو پیدا نشد." } }, 404);
        }
        const flags = chat.capabilities || {};
        const has = (type: string) => matches.some((entry) => entry.type === type);
        const explicit = (...keys: string[]) => keys.some((key) => flags[key] === true);
        // Catalog presence is reported separately from native capability flags.
        // It does not claim that an Android task executor is already wired.
        const capabilities = {
          chat: true,
          imageInput: explicit("vision", "image_input", "input_image", "image"),
          imageGeneration: has("image") || explicit("image_generation", "image_generation_enabled"),
          videoGeneration: has("video") || explicit("video_generation", "video_generation_enabled"),
          musicGeneration: has("music") || explicit("music_generation", "audio_generation"),
          textToSpeech: has("audio_tts") || explicit("text_to_speech", "tts"),
          speechToText: has("audio_stt") || explicit("speech_to_text", "stt"),
          speechToSpeech: has("audio_sts") || explicit("speech_to_speech", "sts"),
          tools: explicit("tools", "function_calling", "tool_use"),
          reasoning: explicit("reasoning", "reasoning_effort"),
          catalogPresence: {
            image: has("image"),
            video: has("video"),
            music: has("music"),
            audioTts: has("audio_tts"),
            audioStt: has("audio_stt"),
            audioSts: has("audio_sts"),
          },
        };
        return reply({
          provider: "Gisoo", model: requestedModel,
          name: String(chat.name || chat.display_name || requestedModel),
          capabilities,
          verifiedCatalogTypes: matches.map((entry) => entry.type),
          refreshedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.error("EMA exact model capability lookup failed", error instanceof Error ? error.message : "unknown");
        return reply({ error: { code: "GISOO_MODEL_CAPABILITIES_FAILED", message: "بررسی قابلیت‌های دقیق این مدل از کاتالوگ زنده ناموفق بود." } }, 502);
      }
    }

    if (request.method === "GET" && route === "/v1/media/models") {
      const type = url.searchParams.get("type");
      const supportedTypes = ["chat", "image", "video", "music", "embedding", "audio_stt", "audio_tts", "moderation"];
      if (!type || !supportedTypes.includes(type)) return reply({ error: { code: "INVALID_MEDIA_TYPE", message: "نوع فهرست مدل معتبر نیست." } }, 400);
      if (type === "image" || type === "video") {
        let freeModels: any[] = [];
        let paidModels: any[] = [];
        try { freeModels = await getExperientialFreeMediaModels(type as "image" | "video"); }
        catch (error) { console.warn("EMA Experiential free media catalog unavailable", error instanceof Error ? error.message : "unknown"); }
        try {
          const paidCatalog = await getMediaCatalog(type as "image" | "video");
          paidModels = (Array.isArray(paidCatalog?.data) ? paidCatalog.data : []).map((item: any) => ({
            ...item,
            id: "netarz:" + String(item?.id || ""),
            name: "NetArz • " + String(item?.name || item?.display_name || item?.id || "مدل پولی"),
            provider: "NetArz",
            free: false,
          })).filter((item: any) => item.id !== "netarz:");
        } catch (error) {
          console.warn("EMA NetArz media fallback catalog unavailable", error instanceof Error ? error.message : "unknown");
        }
        return reply({ object: "list", data: [...freeModels, ...paidModels], providers: { primary: "Experiential Labs", fallback: "NetArz" } });
      }
      try { return reply(await getMediaCatalog(type as "chat" | "image" | "video" | "music" | "embedding" | "audio_stt" | "audio_tts" | "moderation")); }
      catch (error) {
        const detail = error instanceof Error ? error.message : "unknown";
        const upstreamStatus = detail.match(/NETARZ_MODEL_CATALOG_HTTP_(\\d{3})/)?.[1] || "";
        console.error("EMA NetArz media catalog failed", detail.slice(0, 320));
        return reply({
          error: {
            code: "NETARZ_MODEL_CATALOG_FAILED",
            upstream_status: upstreamStatus ? Number(upstreamStatus) : null,
            message: upstreamStatus
              ? "فهرست مدل‌های NetArz پاسخ HTTP " + upstreamStatus + " داد؛ کلید و نشانی اختصاصی NetArz را بررسی کن."
              : "دریافت فهرست مدل‌های NetArz ناموفق بود؛ اتصال سرور یا پاسخ JSON را بررسی کن.",
          },
        }, 502);
      }
    }

    if (request.method === "POST" && route === "/v1/media/music") {
      const body = await jsonBody(request);
      const model = String(body?.model || "").trim();
      const prompt = String(body?.prompt || "").trim();
      if (!model || model.length > 180 || !prompt || prompt.length > 4000) {
        return reply({ error: { code: "INVALID_MUSIC_REQUEST", message: "مدل یا توضیح موسیقی معتبر نیست." } }, 400);
      }
      // Accept NetArz catalogue IDs as well as explicitly prefixed Gisoo IDs; the paid NetArz branch below must remain reachable.
      if (model.startsWith("gisoo:")) {
        const gisooModel = model.substring("gisoo:".length);
        let access: any = null;
        let createdUpstreamId = "";
        try {
          const catalog = await fetchGisooCatalog("music");
          const item = (catalog.data || []).find((entry: any) => entry.id === gisooModel);
          if (!item) return reply({ error: { code: "GISOO_MUSIC_MODEL_NOT_ALLOWED", message: "مدل موسیقی در فهرست مجاز کلید گیسو نیست." } }, 403);
          const pricing = item.pricing || {};
          const caps = item.capabilities || {};
          const seconds = Number(body?.seconds || 0);
          const isElevenModel = gisooModel.toLowerCase().includes("eleven-");
          const isSoundEffectModel = gisooModel.toLowerCase().includes("sound-effects");
          const allowedSeconds = Array.isArray(caps.seconds) ? caps.seconds.map((value: unknown) => Number(value)) : [];
          const minSeconds = Number(caps.min_seconds || (allowedSeconds.length ? Math.min(...allowedSeconds) : isSoundEffectModel ? 0.5 : isElevenModel ? 3 : 0));
          const maxSeconds = Number(caps.max_seconds || (allowedSeconds.length ? Math.max(...allowedSeconds) : isSoundEffectModel ? 30 : isElevenModel ? 300 : 0));
          const supportsDuration = isElevenModel || allowedSeconds.length > 0 || minSeconds > 0 || maxSeconds > 0;
          if (body?.seconds != null && (!supportsDuration || !Number.isFinite(seconds) || seconds < minSeconds || seconds > maxSeconds)) {
            return reply({ error: { code: "MUSIC_DURATION_UNSUPPORTED", message: "این مدل از مدت انتخاب‌شده پشتیبانی نمی‌کند." } }, 400);
          }
          if (body?.seconds == null && (Number(pricing.per_second || 0) > 0 || Number(pricing.per_minute || 0) > 0)) {
            return reply({ error: { code: "MUSIC_DURATION_REQUIRED", message: "برای این مدل باید مدت خروجی را مشخص کنی." } }, 400);
          }
          const perRequest = Number(pricing.per_request || 0);
          const perMinute = Number(pricing.per_minute || 0);
          const perSecond = Number(pricing.per_second || 0);
          const estimateUsd = perSecond > 0 && seconds > 0 ? perSecond * seconds :
            perMinute > 0 && seconds > 0 ? perMinute * seconds / 60 : perRequest;
          if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_MUSIC_PRICE_MISSING", message: "قیمت مدل موسیقی از گیسو دریافت نشد؛ اجرا متوقف شد." } }, 503);
          access = await getGisooMediaAccess("gisoo_music", gisooModel, estimateUsd);
          const payload: Record<string, unknown> = { model: gisooModel, prompt };
          if (body?.seconds != null) payload.seconds = seconds;
          if (!isElevenModel && body?.temperature != null) payload.temperature = Math.min(1, Math.max(0, Number(body.temperature)));
          if (!isElevenModel && body?.seed != null) payload.seed = Number(body.seed);
          const upstream = await fetch(gisooBase + "/audio/music", {
            method: "POST",
            headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload), signal: AbortSignal.timeout(240000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_music_http_" + upstream.status }),
            }).catch(() => null);
            access.reservationId = null;
            return reply({ error: { code: "GISOO_MUSIC_FAILED", message: "ساخت موسیقی با گیسو ناموفق بود.", upstream_status: upstream.status } }, upstream.status === 402 ? 402 : 502);
          }
          const result = JSON.parse(raw);
          const reportedUsd = Number(result?.usd || result?.usage?.cost_usd || 0);
          const actualUsd = reportedUsd > 0 ? reportedUsd : estimateUsd;
          await settleGisooReservation(access, "gisoo_music", gisooModel, actualUsd, 0, 0, { request_id: result?.id || null, seconds });
          console.log("EMA Gisoo music completed", { user_id: userId, model: gisooModel, cost_usd: actualUsd });
          return reply({ ...result, ema_provider: { name: "Gisoo", model: gisooModel }, ema_billing: { provider_cost_usd: actualUsd, charged_by_ema_wallet: true } });
        } catch (error) {
          // If Gisoo created a paid job but EMA could not persist it, cancel it immediately.
          // Gisoo refunds cancelled video jobs; this prevents orphaned paid renders.
          if (createdUpstreamId) {
            await fetch(gisooBase + "/videos/" + encodeURIComponent(createdUpstreamId), {
              method: "DELETE",
              headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
              signal: AbortSignal.timeout(20000),
            }).then((response) => {
              if (!response.ok) console.warn("EMA could not cancel orphaned Gisoo video job", { status: response.status });
              else console.info("EMA cancelled orphaned Gisoo video job after persistence failure");
            }).catch((cancelError) => console.warn("EMA orphaned Gisoo video cancellation failed", cancelError instanceof Error ? cancelError.message : "unknown"));
          }
          if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_music_failed" }),
          }).catch(() => null);
          const code = error instanceof Error ? error.message : "GISOO_MUSIC_FAILED";
          const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
            code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
          return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای ساخت موسیقی ابتدا کیف پول EMA را شارژ کن." :
            code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای ساخت موسیقی کافی نیست." :
            "ساخت موسیقی با گیسو ناموفق بود؛ قیمت و دسترسی مدل را بررسی کن." } }, status);
        }
      }

      let reservationId: string | null = null;
      try {
        const catalog = await getMediaCatalog("music");
        const item = (catalog?.data || []).find((entry: any) => entry?.id === model);
        if (!item) return reply({ error: { code: "MEDIA_MODEL_NOT_ALLOWED", message: "مدل موسیقی در فهرست فعال NetArz نیست." } }, 400);
        const pricing = item?.pricing || {};
        const seconds = Number(body?.seconds || 0);
        const perRequest = Number(pricing.per_request || 0);
        const perMinute = Number(pricing.per_minute || 0);
        const perSecond = Number(pricing.per_second || 0);
        const estimateUsd = perRequest + (perMinute > 0 && seconds > 0 ? perMinute * seconds / 60 : 0) + (perSecond > 0 && seconds > 0 ? perSecond * seconds : 0);
        if (!(estimateUsd > 0)) return reply({ error: { code: "MEDIA_MODEL_PRICE_MISSING", message: "قیمت این مدل موسیقی از فهرست NetArz دریافت نشد؛ تولید متوقف شد." } }, 503);
        const access = await getMediaAccess("ai_music", model, estimateUsd);
        reservationId = access.reservationId;
        const payload: Record<string, unknown> = { model, prompt };
        if (body?.seconds != null) payload.seconds = body.seconds;
        if (body?.temperature != null) payload.temperature = body.temperature;
        if (body?.seed != null) payload.seed = body.seed;
        const upstream = await mediaProviderFetch("/audio/music", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload), signal: AbortSignal.timeout(240000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) {
          if (reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: `netarz_music_http_${upstream.status}` }),
          });
          return reply({ error: { code: "NETARZ_MUSIC_ERROR", message: `ساخت موسیقی با NetArz ناموفق بود (HTTP ${upstream.status}).` } }, 502);
        }
        let result: any;
        try { result = JSON.parse(raw); } catch { throw new Error("NETARZ_INVALID_MUSIC_RESPONSE"); }
        const reportedUsd = Number(result?.usd ?? result?.usage?.cost_usd);
        const returnedUsd = Number.isFinite(reportedUsd) && reportedUsd > 0 ? reportedUsd : estimateUsd;
        await settleMediaReservation(reservationId, "ai_music", model, returnedUsd, access.rate, access.markup, access.isAdmin, access.hasSubscription,
          { request_id: result?.id || null, seconds }, access.reserveCredits);
        console.log("EMA paid music completed", { user_id: userId, model, provider: "NetArz", cost_usd: returnedUsd });
        return reply(result);
      } catch (error) {
        if (reservationId) await serviceFetch("rpc/ema_release_credits", {
          method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: "netarz_music_request_failed" }),
        }).catch(() => null);
        const code = error instanceof Error ? error.message : "NETARZ_MUSIC_FAILED";
        const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
          code === "ACCOUNT_NOT_ACTIVE" ? 403 : code === "AI_BILLING_NOT_ENABLED" || code === "MEDIA_MODEL_PRICE_MISSING" ? 503 : 502;
        return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای ساخت موسیقی اشتراک فعال یا اعتبار کیف پول لازم است." :
          code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای هزینه این قطعه کافی نیست." :
          code === "AI_BILLING_NOT_ENABLED" ? "محاسبه هزینه و کسر اعتبار هنوز توسط مدیر فعال نشده است." :
          code === "ACCOUNT_NOT_ACTIVE" ? "حساب کاربری فعال نیست." : "درخواست ساخت موسیقی انجام نشد؛ تنظیمات مدل و سرویس را بررسی کن." } }, status);
      }
    }

    if (request.method === "POST" && route === "/v1/media/videos") {
      const body = await jsonBody(request);
      const model = String(body?.model || "").trim();
      const prompt = String(body?.prompt || "").trim();
      const seconds = Math.max(1, Math.min(60, Number(body?.seconds || 4)));
      const size = String(body?.size || "auto").trim();
      if (!model || model.length > 180 || !prompt || prompt.length > 4000 ||
          (!/^(\d{3,4})x(\d{3,4})$/.test(size) && size !== "auto")) {
        return reply({ error: { code: "INVALID_VIDEO_REQUEST", message: "مدل، توضیح یا ابعاد ویدیو معتبر نیست." } }, 400);
      }
      // The model catalogue returns Experiential :free IDs and NetArz-prefixed IDs; do not reject them before provider routing.
      if (model.endsWith(":free")) {
        try {
          const freeModels = await getExperientialFreeMediaModels("video");
          const selected = freeModels.find((item: any) => item.id === model);
          if (!selected) return reply({ error: { code: "EXPERIENTIAL_FREE_VIDEO_MODEL_UNAVAILABLE", message: "این مدل ویدیوی رایگان در فهرست قابل‌استفاده Experiential نیست." } }, 400);
          if (typeof body?.video === "string" && body.video.length > 0) {
            return reply({ error: { code: "EXPERIENTIAL_VIDEO_REFERENCE_UNSUPPORTED", message: "این مدل رایگان ورودی ویدیویی را پشتیبانی نمی‌کند؛ فقط ورودی تصویری مدل‌های سازگار فعال است." } }, 400);
          }
          const payload: Record<string, unknown> = { model, prompt, seconds: String(seconds), size: size === "auto" ? "720x1280" : size };
          if (typeof body?.image === "string" && body.image.length <= 8_000_000) {
            const image = body.image.startsWith("data:image/") ? body.image : "data:image/jpeg;base64," + body.image;
            payload.input_reference = { image_url: image };
          }
          if (new TextEncoder().encode(JSON.stringify(payload)).length > 11_000_000) {
            return reply({ error: { code: "MEDIA_PAYLOAD_TOO_LARGE", message: "حجم تصویر مرجع بیش از حد مجاز است." } }, 413);
          }
          const upstream = await fetch("https://api.experientiallabs.ai/v1/videos", {
            method: "POST",
            headers: { Authorization: "Bearer " + (Deno.env.get("EXPLABS_API_KEY") || ""), "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(120000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            return reply({ error: { code: "EXPERIENTIAL_FREE_VIDEO_ERROR", message: upstream.status === 429
              ? "سهمیه رایگان ساخت ویدیو فعلاً تمام شده است؛ بعداً دوباره امتحان کن یا مدل NetArz را به‌صورت دستی انتخاب کن."
              : "شروع ساخت ویدیو با Experiential ناموفق بود (HTTP " + upstream.status + "). هیچ هزینه پولی به‌صورت خودکار ایجاد نشد." } }, upstream.status === 429 ? 429 : 502);
          }
          const job = JSON.parse(raw);
          const upstreamId = String(job?.id || "");
          if (!upstreamId || !/^[A-Za-z0-9_-]{1,150}$/.test(upstreamId)) throw new Error("EXPERIENTIAL_INVALID_VIDEO_JOB");
          const providerJobId = "xpl_" + upstreamId;
          await serviceFetch("ema_media_jobs", {
            method: "POST", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({
              user_id: userId, provider_job_id: providerJobId, feature: "professional_video",
              model, reservation_id: null, estimated_cost_usd: 0, size, seconds,
              reserve_toman: 0, status: String(job?.status || "queued"), settled: false,
            }),
          });
          console.log("EMA free video job created", { provider: "Experiential Labs", model, user_id: userId });
          return reply({ ...job, id: providerJobId, model, usd: 0, provider: "Experiential Labs", free: true }, 202);
        } catch (error) {
          console.error("EMA Experiential free video create failed", error instanceof Error ? error.message : "unknown");
          return reply({ error: { code: "EXPERIENTIAL_FREE_VIDEO_UNAVAILABLE", message: "ساخت ویدیو با مدل رایگان Experiential در دسترس نیست؛ مسیر پولی NetArz به‌صورت خودکار انتخاب نشد." } }, 503);
        }
      }
      if (model.startsWith("gisoo:")) {
        const gisooModel = model.substring("gisoo:".length);
        let access: any = null;
        let createdUpstreamId = "";
        try {
          const catalog = await fetchGisooCatalog("video");
          const item = (catalog.data || []).find((entry: any) => entry.id === gisooModel);
          if (!item) return reply({ error: { code: "GISOO_VIDEO_MODEL_NOT_ALLOWED", message: "مدل ویدیو در فهرست مجاز کلید گیسو نیست." } }, 403);
          const pricing = item.pricing || {};
          const caps = item.capabilities || {};
          const isSeedanceReferenceModel = gisooModel.toLowerCase().includes("seedance-2");
          const supportsStartImage = caps.image_input === true || caps.input_image === true || gisooModel.toLowerCase().includes("veo");
          const supportsReferenceImages = caps.reference_images === true || caps.supports_reference_images === true || isSeedanceReferenceModel;
          const supportsReferenceVideo = caps.reference_video === true || caps.supports_reference_video === true || isSeedanceReferenceModel;
          const supportsReferenceAudio = caps.reference_audio === true || caps.supports_reference_audio === true || isSeedanceReferenceModel;
          const allowedSeconds = Array.isArray(caps.seconds) ? caps.seconds.map((value: unknown) => Number(value)) : [];
          const allowedSizes = Array.isArray(caps.sizes) ? caps.sizes.map((value: unknown) => String(value)) : [];
          if ((allowedSeconds.length && !allowedSeconds.includes(seconds)) || (allowedSizes.length && !allowedSizes.includes(size))) {
            return reply({ error: { code: "VIDEO_OPTION_UNSUPPORTED", message: "مدت یا ابعاد انتخاب‌شده برای این مدل پشتیبانی نمی‌شود." } }, 400);
          }
          const multiplier = Number(caps.size_multipliers?.[size] || 1);
          const perSecond = Number(pricing.per_second || 0);
          const perMinute = Number(pricing.per_minute || 0);
          const perRequest = Number(pricing.per_request || 0);
          const estimateUsd = (perSecond > 0 ? perSecond * seconds :
            perMinute > 0 ? perMinute * seconds / 60 : perRequest) * multiplier;
          if (!(estimateUsd > 0)) return reply({ error: { code: "GISOO_VIDEO_PRICE_MISSING", message: "قیمت مدل ویدیو از گیسو دریافت نشد؛ تولید متوقف شد." } }, 503);
          access = await getGisooMediaAccess("gisoo_video", gisooModel, estimateUsd);
          const rejectVideoInput = async (code: string, message: string, status = 400) => {
            if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_video_invalid_reference" }),
            }).catch(() => null);
            if (access) access.reservationId = null;
            return reply({ error: { code, message } }, status);
          };
          const payload: Record<string, unknown> = { model: gisooModel, prompt, seconds: String(seconds), size };
          const image = typeof body?.image === "string" ? body.image.trim() : "";
          const referenceImages = Array.isArray(body?.reference_images)
            ? body.reference_images.filter((value: unknown) => typeof value === "string" && String(value).trim().length > 0) as string[]
            : [];
          const referenceVideo = typeof body?.reference_video === "string" ? body.reference_video.trim() : "";
          const referenceAudio = Array.isArray(body?.reference_audio)
            ? body.reference_audio.filter((value: unknown) => typeof value === "string" && String(value).trim().length > 0) as string[]
            : [];
          if (image && !supportsStartImage) return await rejectVideoInput("VIDEO_START_IMAGE_UNSUPPORTED", "این مدل تصویر آغازین را پشتیبانی نمی‌کند.", 400);
          if (referenceImages.length && (!supportsReferenceImages || referenceImages.length > Math.max(0, Math.min(3, Number(caps.max_reference_images || 3))))) {
            return await rejectVideoInput("VIDEO_REFERENCE_IMAGES_UNSUPPORTED", "این مدل از تعداد تصاویر مرجع انتخاب‌شده پشتیبانی نمی‌کند.", 400);
          }
          if (referenceVideo && !supportsReferenceVideo) return await rejectVideoInput("VIDEO_REFERENCE_VIDEO_UNSUPPORTED", "این مدل ورودی ویدیوی مرجع را پشتیبانی نمی‌کند.", 400);
          if (referenceAudio.length && (!supportsReferenceAudio || referenceAudio.length > Math.max(0, Math.min(3, Number(caps.max_reference_audio || 3))))) {
            return await rejectVideoInput("VIDEO_REFERENCE_AUDIO_UNSUPPORTED", "این مدل از تعداد فایل‌های صوتی مرجع انتخاب‌شده پشتیبانی نمی‌کند.", 400);
          }
          if (image && (referenceImages.length || referenceVideo || referenceAudio.length)) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_video_reference_conflict" }),
            }).catch(() => null);
            access.reservationId = null;
            return reply({ error: { code: "REFERENCES_CONFLICT", message: "تصویر آغازین و فایل‌های مرجع Seedance را هم‌زمان نمی‌توان فرستاد؛ یکی از دو روش را انتخاب کن." } }, 400);
          }
          if (image) {
            if (image.length > 8_000_000) return await rejectVideoInput("MEDIA_PAYLOAD_TOO_LARGE", "حجم تصویر آغازین بیش از حد مجاز است.", 413);
            payload.image = image.startsWith("data:image/") ? image : "data:image/jpeg;base64," + image;
          }
          if (referenceImages.length) {
            if (referenceImages.some((value) => !(value.startsWith("https://") || value.startsWith("data:image/")))) {
              return await rejectVideoInput("REFERENCE_IMAGE_URL_INVALID", "تصاویر مرجع باید URL امن یا data URI معتبر باشند.", 400);
            }
            if (referenceImages.some((value) => value.length > 22_000_000)) return await rejectVideoInput("REFERENCE_IMAGES_TOO_LARGE", "حجم یکی از تصاویر مرجع بیش از حد مجاز است.", 413);
            payload.reference_images = referenceImages;
          }
          if (referenceVideo) {
            if (!referenceVideo.startsWith("https://") || referenceVideo.length > 4096) return await rejectVideoInput("REFERENCE_VIDEO_URL_INVALID", "ویدیوی مرجع باید یک نشانی HTTPS معتبر باشد.", 400);
            payload.reference_video = referenceVideo;
          }
          if (referenceAudio.length) {
            if (referenceAudio.some((value) => !(value.startsWith("https://") || value.startsWith("data:audio/")) || value.length > 4096)) {
              return await rejectVideoInput("REFERENCE_AUDIO_URL_INVALID", "فایل صوت مرجع باید نشانی HTTPS یا data URI معتبر داشته باشد.", 400);
            }
            if (!referenceImages.length && !referenceVideo) {
              return await rejectVideoInput("REFERENCE_AUDIO_ALONE", "برای استفاده از صدای مرجع، دست‌کم یک تصویر یا ویدیوی مرجع هم انتخاب کن.", 400);
            }
            payload.reference_audio = referenceAudio;
          }
          const negativePrompt = typeof body?.negative_prompt === "string" ? body.negative_prompt.trim().slice(0, 2000) : "";
          const supportsNegativePrompt = caps.negative_prompt === true || caps.supports_negative_prompt === true ||
            gisooModel.toLowerCase().includes("veo");
          if (negativePrompt && !supportsNegativePrompt) {
            return await rejectVideoInput("VIDEO_NEGATIVE_PROMPT_UNSUPPORTED", "این مدل پرامپت منفی را پشتیبانی نمی‌کند.", 400);
          }
          if (negativePrompt) payload.negative_prompt = negativePrompt;
          if (new TextEncoder().encode(JSON.stringify(payload)).length > 4_000_000) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_video_payload_too_large" }),
            });
            access.reservationId = null;
            return reply({ error: { code: "MEDIA_PAYLOAD_TOO_LARGE", message: "حجم فایل مرجع بیش از حد مجاز است." } }, 413);
          }
          const upstream = await fetch(gisooBase + "/videos", {
            method: "POST",
            headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload), signal: AbortSignal.timeout(120000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            if (access.reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_video_http_" + upstream.status }),
            }).catch(() => null);
            access.reservationId = null;
            if (upstream.status === 402) {
              console.warn("EMA video service rejected request for billing/credit", { model: gisooModel, user_id: userId, status: 402 });
              return reply({ error: {
                code: "VIDEO_SERVICE_TEMPORARILY_UNAVAILABLE",
                message: "در حال حاضر امکان انجام این درخواست وجود ندارد؛ لطفاً کمی بعد دوباره تلاش کنید. اعتبار رزروشدهٔ حساب ایما آزاد شده است.",
              } }, 503);
            }
            return reply({ error: {
              code: "VIDEO_CREATE_FAILED",
              message: "ساخت ویدیو در حال حاضر انجام نشد؛ لطفاً کمی بعد دوباره تلاش کنید.",
            } }, 502);
          }
          const job = JSON.parse(raw);
          const upstreamId = String(job?.id || job?.data?.id || "");
          if (!upstreamId || !/^[A-Za-z0-9_-]{1,150}$/.test(upstreamId)) throw new Error("GISOO_INVALID_VIDEO_JOB");
          createdUpstreamId = upstreamId;
          const providerJobId = "gisoo_" + upstreamId;
          await serviceFetch("ema_media_jobs", {
            method: "POST", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({
              user_id: userId, provider_job_id: providerJobId, feature: "professional_video",
              model: gisooModel, reservation_id: access.reservationId, estimated_cost_usd: estimateUsd,
              size, seconds, reserve_toman: access.reserveCredits, status: String(job?.status || "queued"),
              settled: false,
            }),
          });
          createdUpstreamId = "";
          return reply({ ...job, id: providerJobId, model: gisooModel, usd: estimateUsd, provider: "Gisoo", ema_job_id: providerJobId }, 202);
        } catch (error) {
          // If Gisoo accepted the render but EMA could not save the job, cancel it so Gisoo refunds the orphaned render.
          if (createdUpstreamId) {
            await fetch(gisooBase + "/videos/" + encodeURIComponent(createdUpstreamId), {
              method: "DELETE",
              headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
              signal: AbortSignal.timeout(20000),
            }).then((response) => {
              if (!response.ok) console.warn("EMA could not cancel orphaned Gisoo video job", { status: response.status });
              else console.info("EMA cancelled orphaned Gisoo video job after persistence failure");
            }).catch((cancelError) => console.warn("EMA orphaned Gisoo video cancellation failed", cancelError instanceof Error ? cancelError.message : "unknown"));
          }

          if (access?.reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: access.reservationId, p_reason: "gisoo_video_create_failed" }),
          }).catch(() => null);
          const code = error instanceof Error ? error.message : "GISOO_VIDEO_FAILED";
          console.error("EMA Gisoo video creation failed", { code: code.slice(0, 180), model: gisooModel, user_id: userId, orphaned_job_id_present: !!createdUpstreamId });
          const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
            code === "ACCOUNT_NOT_ACTIVE" ? 403 : 503;
          return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای ساخت ویدیو ابتدا کیف پول EMA را شارژ کن." :
            code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار حساب ایما برای ساخت این ویدیو کافی نیست؛ لطفاً حساب خود را شارژ کنید." :
            "در حال حاضر ساخت ویدیو انجام نشد؛ لطفاً کمی بعد دوباره تلاش کن." } }, status);
        }
      }

      if (!model.startsWith("netarz:")) {
        return reply({ error: { code: "PAID_MEDIA_REQUIRES_EXPLICIT_PROVIDER", message: "برای استفاده از مدل پولی NetArz باید آن را از فهرست پشتیبان انتخاب کنی." } }, 400);
      }
      const netarzRequestedModel = model.substring("netarz:".length);
      let reservationId: string | null = null;
      try {
        const catalog = await getMediaCatalog("video");
        const item = (catalog?.data || []).find((entry: any) => entry?.id === netarzRequestedModel);
        if (!item) return reply({ error: { code: "MEDIA_MODEL_NOT_ALLOWED", message: "مدل ویدیو در فهرست فعال NetArz نیست." } }, 400);
        const pricing = item?.pricing || {};
        const caps = item?.capabilities || {};
        const multiplier = Number(caps.size_multipliers?.[size] || 1);
        const perSecond = Number(pricing.per_second || 0);
        const perMinute = Number(pricing.per_minute || 0);
        const perRequest = Number(pricing.per_request || 0);
        const estimateUsd = (perSecond > 0 ? perSecond * seconds : perMinute > 0 ? perMinute * seconds / 60 : perRequest) * multiplier;
        if (!(estimateUsd > 0)) return reply({ error: { code: "MEDIA_MODEL_PRICE_MISSING", message: "قیمت این مدل ویدیو از فهرست NetArz دریافت نشد؛ تولید متوقف شد." } }, 503);
        const access = await getMediaAccess("professional_video", netarzRequestedModel, estimateUsd);
        reservationId = access.reservationId;
        const payload: Record<string, unknown> = { model: netarzRequestedModel, prompt, seconds: String(seconds), size };
        if (typeof body?.image === "string" && body.image.length <= 8_000_000) payload.image = body.image;
        if (typeof body?.video === "string" && body.video.length <= 18_000_000) payload.video = body.video;
        if (new TextEncoder().encode(JSON.stringify(payload)).length > 19_000_000) {
          if (reservationId) await serviceFetch("rpc/ema_release_credits", { method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: "media_payload_too_large" }) });
          return reply({ error: { code: "MEDIA_PAYLOAD_TOO_LARGE", message: "حجم فایل مرجع بیش از حد مجاز است." } }, 413);
        }
        const upstream = await mediaProviderFetch("/videos", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload), signal: AbortSignal.timeout(120000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) {
          if (reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: `netarz_video_http_${upstream.status}` }),
          });
          return reply({ error: { code: "NETARZ_VIDEO_ERROR", message: `شروع تولید ویدیو ناموفق بود (HTTP ${upstream.status}).` } }, 502);
        }
        const job = JSON.parse(raw);
        const providerJobId = String(job?.id || job?.data?.id || "");
        if (!providerJobId || !/^[A-Za-z0-9_-]{1,160}$/.test(providerJobId)) throw new Error("NETARZ_INVALID_VIDEO_JOB");
        const reportedUsd = Number(job?.usd);
        const actualEstimate = Number.isFinite(reportedUsd) && reportedUsd > 0 ? reportedUsd : estimateUsd;
        await serviceFetch("ema_media_jobs", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            user_id: userId, provider_job_id: providerJobId, feature: "professional_video",
            model: netarzRequestedModel, reservation_id: reservationId, estimated_cost_usd: actualEstimate,
            size, seconds, reserve_toman: access.reserveCredits, status: String(job?.status || "queued"),
          }),
        });
        return reply({ ...job, id: providerJobId, model, usd: actualEstimate, ema_job_id: providerJobId }, 202);
      } catch (error) {
        if (reservationId) await serviceFetch("rpc/ema_release_credits", {
          method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: "netarz_video_create_failed" }),
        }).catch(() => null);
        const code = error instanceof Error ? error.message : "NETARZ_VIDEO_FAILED";
        const status = code === "PAID_ACCESS_REQUIRED" || code === "INSUFFICIENT_AI_CREDIT" ? 402 :
          code === "ACCOUNT_NOT_ACTIVE" ? 403 : code === "AI_BILLING_NOT_ENABLED" || code === "MEDIA_MODEL_PRICE_MISSING" ? 503 : 502;
        return reply({ error: { code, message: code === "PAID_ACCESS_REQUIRED" ? "برای تولید ویدیوی حرفه‌ای اشتراک فعال یا اعتبار کیف پول لازم است." :
          code === "INSUFFICIENT_AI_CREDIT" ? "اعتبار کیف پول برای هزینه این ویدیو کافی نیست." :
          code === "AI_BILLING_NOT_ENABLED" ? "محاسبه هزینه و کسر اعتبار هنوز توسط مدیر فعال نشده است." :
          code === "ACCOUNT_NOT_ACTIVE" ? "حساب کاربری فعال نیست." : "درخواست تولید ویدیوی حرفه‌ای انجام نشد؛ تنظیمات مدل را بررسی کن." } }, status);
      }
    }

    const mediaJobMatch = route.match(/^\/v1\/media\/videos\/([A-Za-z0-9_-]{1,160})(?:\/(content))?$/);
    if (request.method === "GET" && mediaJobMatch) {
      const providerJobId = mediaJobMatch[1];
      const isExperientialJob = providerJobId.startsWith("xpl_");
      const isGisooJob = providerJobId.startsWith("gisoo_");
      const upstreamJobId = isExperientialJob ? providerJobId.substring(4) : isGisooJob ? providerJobId.substring(6) : providerJobId;
      const isContent = mediaJobMatch[2] === "content";
      const jobs = await serviceFetch(`ema_media_jobs?select=*&provider_job_id=eq.${encodeURIComponent(providerJobId)}&user_id=eq.${userId}&limit=1`);
      const savedJob = jobs?.[0];
      if (!savedJob) return reply({ error: { code: "MEDIA_JOB_NOT_FOUND", message: "درخواست ویدیو برای این حساب پیدا نشد." } }, 404);
      if (isContent) {
        if (savedJob.status !== "completed") return reply({ error: { code: "MEDIA_NOT_READY", message: "ویدیو هنوز آماده دانلود نیست." } }, 409);
        const contentResponse = isGisooJob
          ? await fetch(gisooBase + `/videos/${upstreamJobId}/content`, {
              method: "GET", headers: { Authorization: "Bearer " + gisooKey, Accept: "video/mp4, application/octet-stream, */*" },
              signal: AbortSignal.timeout(180000),
            })
          : isExperientialJob
          ? await fetch(`https://api.experientiallabs.ai/v1/videos/${upstreamJobId}/content`, {
              method: "GET", headers: { Authorization: "Bearer " + (Deno.env.get("EXPLABS_API_KEY") || ""), Accept: "video/mp4, application/octet-stream, */*" },
              signal: AbortSignal.timeout(180000),
            })
          : await mediaProviderFetch(`/videos/${upstreamJobId}/content`, {
              method: "GET", headers: { Accept: "video/mp4, application/octet-stream, */*" },
            });
        if (!contentResponse.ok) return reply({ error: { code: "NETARZ_VIDEO_DOWNLOAD_FAILED", message: "دریافت فایل ویدیوی نهایی ناموفق بود." } }, 502);
        return new Response(contentResponse.body, {
          status: 200, headers: { ...corsHeaders, "Content-Type": contentResponse.headers.get("Content-Type") || "video/mp4", "Cache-Control": "no-store" },
        });
      }
      const statusResponse = isGisooJob
        ? await fetch(gisooBase + `/videos/${upstreamJobId}`, {
            method: "GET", headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
            signal: AbortSignal.timeout(30000),
          })
        : isExperientialJob
        ? await fetch(`https://api.experientiallabs.ai/v1/videos/${upstreamJobId}`, {
            method: "GET", headers: { Authorization: "Bearer " + (Deno.env.get("EXPLABS_API_KEY") || ""), Accept: "application/json" },
            signal: AbortSignal.timeout(30000),
          })
        : await mediaProviderFetch(`/videos/${upstreamJobId}`, { method: "GET" });
      const raw = await statusResponse.text();
      if (!statusResponse.ok) return reply({ error: { code: "NETARZ_VIDEO_STATUS_FAILED", message: "دریافت وضعیت ویدیو از NetArz ناموفق بود." } }, 502);
      const job = JSON.parse(raw);
      const providerStatus = String(job?.status || "unknown");
      const status = ["succeeded", "success"].includes(providerStatus.toLowerCase()) ? "completed" : providerStatus;
      if (isExperientialJob && !savedJob.settled && (status === "completed" || status === "failed" || status === "cancelled")) {
        await serviceFetch(`ema_media_jobs?id=eq.${savedJob.id}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status, settled: true, updated_at: new Date().toISOString() }),
        });
      } else if (!savedJob.settled && (status === "completed" || status === "failed" || status === "cancelled")) {
        const reservationId = savedJob.reservation_id ? String(savedJob.reservation_id) : null;
        if (status === "completed" && isGisooJob) {
          const reportedUsd = Number(job?.usd || job?.usage?.cost_usd || 0);
          const cost = Number.isFinite(reportedUsd) && reportedUsd > 0 ? reportedUsd : Number(savedJob.estimated_cost_usd || 0);
          const billingRows = await serviceFetch("ema_billing_settings?select=usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1");
          const billing = billingRows?.[0] || {};
          const access = {
            reservationId, rate: Number(billing.usd_to_toman || 0),
            markup: Math.max(0, Number(billing.markup_bps || 0)),
            creditsPerToman: Number(billing.credits_per_toman || 0),
            reserveCredits: Number(savedJob.reserve_toman || Number.MAX_SAFE_INTEGER),
          };
          await settleGisooReservation(access, "gisoo_video", savedJob.model, cost, 0, 0,
            { provider_job_id: providerJobId, seconds: savedJob.seconds, size: savedJob.size });
        } else if (status === "completed") {
          const reportedUsd = Number(job?.usd);
          const cost = Number.isFinite(reportedUsd) && reportedUsd > 0 ? reportedUsd : Number(savedJob.estimated_cost_usd || 0);
          const billingRows = await serviceFetch("ema_billing_settings?select=usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1");
          const billing = billingRows?.[0] || {};
          const admins = await serviceFetch(`ema_admin_users?select=user_id&user_id=eq.${userId}&limit=1`);
          const isAdmin = Array.isArray(admins) && admins.length > 0;
          const subs = await serviceFetch(`ema_subscriptions?select=id&user_id=eq.${userId}&starts_at=lte.${encodeURIComponent(new Date().toISOString())}&ends_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`);
          await settleMediaReservation(reservationId, "professional_video", savedJob.model, cost,
            Number(billing.usd_to_toman || 0), Math.max(0, Number(billing.markup_bps || 0)), isAdmin,
            Array.isArray(subs) && subs.length > 0, { provider_job_id: providerJobId, seconds: savedJob.seconds, size: savedJob.size }, Number(savedJob.reserve_toman || Number.MAX_SAFE_INTEGER));
        } else if (reservationId) {
          await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: `netarz_video_${status}` }),
          });
        }
        await serviceFetch(`ema_media_jobs?id=eq.${savedJob.id}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status, settled: true, updated_at: new Date().toISOString() }),
        });
      } else {
        await serviceFetch(`ema_media_jobs?id=eq.${savedJob.id}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
        });
      }
      return reply({ ...job, id: providerJobId, status, provider: isGisooJob ? "Gisoo" : isExperientialJob ? "Experiential Labs" : "NetArz", free: isExperientialJob });
    }

    // Media billing uses live NetArz catalog pricing; do not hardcode model prices in the APK.
    // Paid AI tools use NetArz only. Wallet authorization, reservation and settlement stay server-side.
    if (request.method === "POST" && route === "/v1/ai/paid/chat/completions") {
      const body = await jsonBody(request);
      const feature = String(body?.feature || "");
      const allowedFeatures = new Set(["think_room", "future_gateway", "social_analytics", "agent_task"]);
      if (!allowedFeatures.has(feature)) {
        return reply({ error: { code: "PAID_FEATURE_NOT_ALLOWED", message: "این قابلیت در فهرست ابزارهای هوش مصنوعی پولی تعریف نشده است." } }, 403);
      }
      let agentQuote: any = null;
      if (feature === "agent_task") {
        const quoteId = String(body?.quote_id || "");
        const agentKey = String(body?.agent_key || "");
        if (!quoteId || !agentKey || agentKey.length > 64) {
          return reply({ error: { code: "AGENT_QUOTE_REQUIRED", message: "تأیید پیش‌فاکتور ایجنت الزامی است." } }, 403);
        }
        const quoteRows = await serviceFetch("agent_paid_quotes?select=id,status,expires_at,quote_payload&id=eq." +
          encodeURIComponent(quoteId) + "&user_id=eq." + encodeURIComponent(userId) +
          "&status=eq.approved&expires_at=gt." + encodeURIComponent(new Date().toISOString()) + "&limit=1").catch(() => []);
        agentQuote = quoteRows?.[0];
        const allowedKeys = Array.isArray(agentQuote?.quote_payload?.agent_keys) ? agentQuote.quote_payload.agent_keys : [];
        if (!agentQuote || !allowedKeys.includes(agentKey)) {
          return reply({ error: { code: "AGENT_QUOTE_INVALID", message: "تأیید معتبر برای این مرحله وجود ندارد؛ هیچ هزینه‌ای کسر نشد." } }, 403);
        }
      }
      if (!Array.isArray(body?.messages) || body.messages.length < 1 || body.messages.length > 30) {
        return reply({ error: { code: "INVALID_REQUEST", message: "ساختار گفتگو معتبر نیست." } }, 400);
      }
      if (new TextEncoder().encode(JSON.stringify(body.messages)).length > 1_500_000) {
        return reply({ error: { code: "REQUEST_TOO_LARGE", message: "حجم درخواست بیش از حد مجاز است." } }, 413);
      }

      const providers = aiProviderConfigs();
      const primary = providers.find((provider) => provider.name === "NetArz");
      const fallback = providers.find((provider) => provider.name === "GapGPT");
      const netarzKey = primary?.key || "";
      const netarzBase = primary?.base || "";
      const model = String(Deno.env.get("CHAT_PRIMARY_MODEL") || body?.model || primary?.model || "gpt-4o-mini").trim();
      const fallbackModel = String(fallback?.model || "").trim();
      if (!primary || !netarzKey || !netarzBase.startsWith("https://")) {
        return reply({ error: { code: "NETARZ_NOT_CONFIGURED", message: "اتصال امن NetArz به‌عنوان سرویس اصلی روی سرور تنظیم نشده است." } }, 503);
      }

      const profiles = await serviceFetch(`ema_profiles?select=status&user_id=eq.${userId}&limit=1`);
      if (!Array.isArray(profiles) || profiles.length === 0 || profiles[0].status !== "active") {
        return reply({ error: { code: "ACCOUNT_NOT_ACTIVE", message: "حساب کاربری برای استفاده از قابلیت پولی فعال نیست." } }, 403);
      }
      const admins = await serviceFetch(`ema_admin_users?select=user_id&user_id=eq.${userId}&limit=1`);
      const isAdmin = Array.isArray(admins) && admins.length > 0;
      const now = new Date().toISOString();
      const [walletRows, subscriptionRows] = await Promise.all([
        serviceFetch(`ema_credit_wallets?select=balance_credits&user_id=eq.${userId}&limit=1`),
        serviceFetch(`ema_subscriptions?select=id&user_id=eq.${userId}&starts_at=lte.${encodeURIComponent(now)}&ends_at=gt.${encodeURIComponent(now)}&limit=1`),
      ]);
      const walletBalance = Number(walletRows?.[0]?.balance_credits || 0);
      const hasActiveSubscription = Array.isArray(subscriptionRows) && subscriptionRows.length > 0;

      const billingRows = await serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1");
      const billing = billingRows?.[0] || {};
      const liveRate = await getLiveUsdToToman().catch(() => Number(billing.usd_to_toman || 0));
      const chatCatalog = await getMediaCatalog("chat").catch(() => ({ data: [] }));
      const liveModel = (chatCatalog?.data || []).find((item: any) => item?.id === model);
      const pricing = liveModel?.pricing || null;
      // NetArz model rates are read live. GapGPT remains only an optional paid-chat fallback
      // when its own rate is explicitly configured in EMA; it is never used for image routes.
      const [fallbackPricingRows] = await Promise.all([
        fallbackModel
          ? serviceFetch(`ema_pricing_rules?select=input_usd_per_million,output_usd_per_million&model=eq.${encodeURIComponent(fallbackModel)}&enabled=eq.true&limit=1`)
          : Promise.resolve([]),
      ]);
      const fallbackPricing = fallbackPricingRows?.[0] || null;
      const inputRate = Number(pricing?.input_per_million || pricing?.input_usd_per_million || 0);
      const outputRate = Number(pricing?.output_per_million || pricing?.output_usd_per_million || 0);
      const fallbackInputRate = Number(fallbackPricing?.input_usd_per_million || 0);
      const fallbackOutputRate = Number(fallbackPricing?.output_usd_per_million || 0);
      const usdToToman = liveRate > 0 ? liveRate : Number(billing.usd_to_toman || 0);
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const markupBps = Math.max(0, Number(billing.markup_bps || 0));
      const walletBillingReady = billing.ai_billing_enabled === true && !!pricing &&
        inputRate >= 0 && outputRate >= 0 && (inputRate + outputRate) > 0 && usdToToman > 0 && creditsPerToman > 0;
      if (walletBalance > 0 && !walletBillingReady) {
        return reply({ error: { code: "AI_MODEL_PRICING_MISSING", message: "برای کسر امن کردیت، قیمت مدل، نرخ دلار و نرخ تبدیل تومان به کردیت باید در پنل مدیریت تنظیم شود." } }, 503);
      }

      const maxTokens = Math.max(1, Math.min(1600, Number(body?.max_tokens) || 1200));
      const serializedMessages = JSON.stringify(body.messages);
      const estimatedInputTokens = Math.max(1, Math.ceil(serializedMessages.length / 3) + 64);
      const estimateCredits = (inRate: number, outRate: number) => {
        const usd = ((estimatedInputTokens * inRate) + (maxTokens * outRate)) / 1_000_000;
        const toman = Math.max(1, Math.ceil(usd * usdToToman * (1 + markupBps / 10000)));
        return Math.max(1, Math.ceil(toman * creditsPerToman));
      };
      const primaryReserveCredits = walletBillingReady ? estimateCredits(inputRate, outputRate) : 0;
      const fallbackPricingReady = !!fallback && !!fallbackPricing &&
        (fallbackInputRate + fallbackOutputRate) > 0 && usdToToman > 0 && creditsPerToman > 0;
      const fallbackReserveCredits = fallbackPricingReady ? estimateCredits(fallbackInputRate, fallbackOutputRate) : 0;
      // Reserve enough for either provider before the request; fallback is disabled when its price is unknown.
      const reserveCredits = Math.max(primaryReserveCredits, fallbackReserveCredits, 1);
      if (feature === "agent_task" && agentQuote) {
        const allocations = Array.isArray(agentQuote.quote_payload?.allocations) ? agentQuote.quote_payload.allocations : [];
        const allocation = allocations.find((item: any) => String(item?.agent_key || "") === String(body.agent_key));
        const approvedLimit = Number(allocation?.estimated_credits || 0);
        if (!(approvedLimit > 0) || !Number.isSafeInteger(approvedLimit) || reserveCredits > approvedLimit) {
          return reply({ error: { code: "AGENT_PAID_QUOTE_LIMIT_EXCEEDED", message: "برآورد این مرحله از سقف پیش‌فاکتور تأییدشده بیشتر است؛ برای جلوگیری از هزینه اضافه، اجرای پولی متوقف شد." } }, 409);
        }
      }
      const reservationKey = crypto.randomUUID();
      let reservationId: string | null = null;
      if (walletBalance > 0 && !walletBillingReady) {
        return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "سامانه محاسبه و کسر کردیت هنوز توسط مدیر فعال نشده است." } }, 503);
      }
      if (walletBalance <= 0) {
        return reply({ error: { code: "PAID_ACCESS_REQUIRED", message: "کردیت شما تمام شده است؛ برای ادامه، کردیت بخرید." } }, 402);
      }
      if (walletBillingReady && walletBalance >= reserveCredits) {
        const reservation = await serviceFetch("rpc/ema_reserve_credits", {
          method: "POST",
          body: JSON.stringify({
            p_user_id: userId, p_amount_credits: reserveCredits, p_reference: reservationKey,
            p_feature: feature, p_model: model,
          }),
        });
        if (reservation?.ok) {
          reservationId = String(reservation.reservation_id || "");
          if (!reservationId) {
            return reply({ error: { code: "AI_RESERVATION_FAILED", message: "رزرو کردیت هوش مصنوعی انجام نشد." } }, 503);
          }
        } else {
          return reply({
            error: {
              code: reservation?.code || "INSUFFICIENT_AI_CREDIT",
              message: "کردیت کافی برای اجرای این درخواست وجود ندارد؛ لطفاً کردیت بخری.",
              balance_credits: reservation?.balance_credits ?? walletBalance,
              required_credits: reservation?.required_credits ?? reserveCredits,
            },
          }, 402);
        }
      } else if (walletBalance < reserveCredits) {
        return reply({ error: { code: "INSUFFICIENT_AI_CREDIT", message: "کردیت کیف پول برای اجرای این درخواست کافی نیست؛ لطفاً کردیت بخرید." } }, 402);
      }

      if (feature === "agent_task" && agentQuote) {
        try {
          await serviceFetch("agent_paid_quote_uses", {
            method: "POST", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ quote_id: agentQuote.id, user_id: userId, agent_key: String(body.agent_key) }),
          });
        } catch {
          if (reservationId) await serviceFetch("rpc/ema_release_credits", {
            method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: "agent_quote_step_already_used" }),
          }).catch(() => null);
          return reply({ error: { code: "AGENT_QUOTE_STEP_ALREADY_USED", message: "مجوز این مرحله قبلاً استفاده شده است." } }, 409);
        }
      }

      const candidates = [
        { provider: primary, model, inputRate, outputRate },
        ...(fallbackPricingReady ? [{ provider: fallback!, model: fallbackModel, inputRate: fallbackInputRate, outputRate: fallbackOutputRate }] : []),
      ];
      let result: any = null;
      let usedProvider = "";
      let usedModel = "";
      let usedInputRate = 0;
      let usedOutputRate = 0;
      let lastFailure = "provider_unavailable";
      for (const candidate of candidates) {
        try {
          const upstream = await fetch(candidate.provider.base + "/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${candidate.provider.key}`, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              model: candidate.model,
              messages: body.messages,
              stream: false,
              max_tokens: maxTokens,
              temperature: typeof body.temperature === "number" ? Math.min(1, Math.max(0, body.temperature)) : 0.7,
            }),
            signal: AbortSignal.timeout(90000),
          });
          const raw = await upstream.text();
          if (!upstream.ok) {
            lastFailure = candidate.provider.name + "_http_" + upstream.status;
            if (upstream.status === 408 || upstream.status === 429 || upstream.status >= 500) {
              console.warn("EMA paid AI provider transient failure; trying fallback", { provider: candidate.provider.name, status: upstream.status });
              continue;
            }
            if (reservationId) await serviceFetch("rpc/ema_release_credits", {
              method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: `${candidate.provider.name.toLowerCase()}_http_${upstream.status}` }),
            }).catch((error) => console.error("EMA paid AI reservation release failed", error instanceof Error ? error.message : "unknown"));
            return reply({ error: { code: "PAID_AI_PROVIDER_REJECTED", message: "موتور هوش مصنوعی درخواست را نپذیرفت؛ تنظیمات مدل و دسترسی بررسی شود." } }, 502);
          }
          try { result = JSON.parse(raw); } catch {
            lastFailure = candidate.provider.name + "_invalid_json";
            continue;
          }
          if (!Array.isArray(result?.choices) || !result.choices.length) {
            result = null;
            lastFailure = candidate.provider.name + "_empty_choices";
            continue;
          }
          usedProvider = candidate.provider.name;
          usedModel = candidate.model;
          usedInputRate = candidate.inputRate;
          usedOutputRate = candidate.outputRate;
          break;
        } catch (error) {
          lastFailure = candidate.provider.name + "_" + (error instanceof Error ? error.message : "network_error");
          console.warn("EMA paid AI provider unavailable; trying fallback", { provider: candidate.provider.name });
        }
      }

      if (!result) {
        if (reservationId) await serviceFetch("rpc/ema_release_credits", {
          method: "POST", body: JSON.stringify({ p_reservation_id: reservationId, p_reason: lastFailure }),
        }).catch((error) => console.error("EMA paid AI reservation release failed", error instanceof Error ? error.message : "unknown"));
        return reply({ error: { code: "PAID_AI_PROVIDERS_UNAVAILABLE", message: "NetArz موقتاً در دسترس نیست و سرویس جایگزین نیز پاسخ نداد؛ کردیت رزروشده آزاد شد." } }, 503);
      }

      const usage = result?.usage || {};
      const inputTokens = Math.max(0, Number(usage.prompt_tokens ?? estimatedInputTokens));
      const outputTokens = Math.max(0, Number(usage.completion_tokens ?? maxTokens));
      const actualUsd = ((inputTokens * usedInputRate) + (outputTokens * usedOutputRate)) / 1_000_000;
      if (reservationId) {
        const actualToman = Math.max(0, Math.ceil(actualUsd * usdToToman * (1 + markupBps / 10000)));
        const actualCredits = Math.min(reserveCredits, Math.ceil(actualToman * creditsPerToman));
        await serviceFetch("rpc/ema_settle_credits", {
          method: "POST",
          body: JSON.stringify({
            p_reservation_id: reservationId, p_actual_credits: actualCredits, p_charged_toman: actualToman,
            p_provider: usedProvider, p_input_tokens: inputTokens, p_output_tokens: outputTokens, p_provider_cost_usd: actualUsd,
          }),
        });
      } else {
        const usageEvents = await serviceFetch("ema_usage_events?select=id", {
          method: "POST", headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            user_id: userId, reservation_id: null, feature, provider: usedProvider, model: usedModel,
            input_tokens: inputTokens, output_tokens: outputTokens, provider_cost_usd: actualUsd, charged_toman: 0,
            metadata: { access: isAdmin ? "admin" : "subscription", pricing_configured: usedInputRate + usedOutputRate > 0 },
          }),
        });
        const usageEventId = usageEvents?.[0]?.id;
        if (usageEventId) await serviceFetch("ema_provider_cost_ledger", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: userId, usage_event_id: usageEventId, provider: usedProvider, model: usedModel, cost_usd: actualUsd }),
        });
      }
      console.log("EMA paid AI request completed", { provider: usedProvider, feature, model: usedModel, user_id: userId });
      return reply(result);
    }

    // Billing routes are served by this same function so Android can use one secure gateway URL.
    if (route.startsWith("/v1/billing/")) {
      if (request.method === "POST" && route === "/v1/billing/telegram-link-code") {
        const bytes = new Uint8Array(4);
        crypto.getRandomValues(bytes);
        const code = String((new DataView(bytes.buffer).getUint32(0) % 90000000) + 10000000);
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
        const codeHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
        await serviceFetch("ema_telegram_link_codes?user_id=eq." + encodeURIComponent(userId) + "&used_at=is.null", {
          method: "DELETE",
        });
        const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
        await serviceFetch("ema_telegram_link_codes", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: userId, code_hash: codeHash, expires_at: expiresAt }),
        });
        return reply({ ok: true, code, expires_at: expiresAt, expires_in_seconds: 600 });
      }

      if (request.method === "GET" && route === "/v1/billing/admin/dashboard") {
        await requireAdmin();
        const snapshot = await serviceFetch("rpc/ema_admin_dashboard_snapshot", {
          method: "POST",
          body: JSON.stringify({ p_admin_id: userId }),
        });
        const providerAccounts: any[] = [];
        const checkedAt = new Date().toISOString();

        // NetArz documents GET /me and GET /usage for live account monitoring.
        const netarzKey = Deno.env.get("NETARZ_API_KEY") || Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
        const netarzBase = (Deno.env.get("NETARZ_BASE_URL") || Deno.env.get("CHAT_PRIMARY_BASE_URL") || "https://netarz.ir/api/ai/v1").replace(/\/+$/, "");
        if (!netarzKey || !netarzBase.startsWith("https://")) {
          providerAccounts.push({ provider: "NetArz", status: "not_configured", checked_at: checkedAt });
        } else {
          try {
            const accountResponse = await fetch(`${netarzBase}/me`, {
              headers: { Authorization: `Bearer ${netarzKey}`, Accept: "application/json" },
              signal: AbortSignal.timeout(12000),
            });
            if (!accountResponse.ok) {
              providerAccounts.push({ provider: "NetArz", status: "error", http_status: accountResponse.status, checked_at: checkedAt });
            } else {
              const accountPayload = await accountResponse.json();
              const account = accountPayload?.data ?? accountPayload?.account ?? accountPayload;
              const balance = account?.balance ?? account?.account?.balance ?? {};
              let usage: any = null;
              let usageStatus = "unavailable";
              try {
                const usageResponse = await fetch(`${netarzBase}/usage`, {
                  headers: { Authorization: `Bearer ${netarzKey}`, Accept: "application/json" },
                  signal: AbortSignal.timeout(12000),
                });
                if (usageResponse.ok) {
                  usage = await usageResponse.json();
                  usageStatus = "ok";
                } else {
                  usageStatus = "error";
                }
              } catch { usageStatus = "error"; }
              providerAccounts.push({
                provider: "NetArz",
                status: (balance?.usd ?? account?.balance_usd ?? account?.credit?.usd) == null
                  ? "configured_balance_unavailable" : String(account?.status || "active"),
                balance_usd: balance?.usd ?? account?.balance_usd ?? account?.credit?.usd ?? null,
                balance_display: balance?.usd_display ?? account?.balance_display ?? null,
                balance_toman_estimate: balance?.toman_estimate ?? account?.balance_toman_estimate ?? null,
                spent_usd: account?.key?.spent_usd ?? account?.totals?.spent_usd ?? null,
                usage_30d_usd: usage?.totals?.spend_usd ?? usage?.data?.totals?.spend_usd ?? usage?.total_usd ?? null,
                usage_status: usageStatus,
                project_name: account?.project?.name ?? null,
                key_name: account?.key?.name ?? null,
                rpm_limit: account?.key?.rpm_limit ?? null,
                checked_at: checkedAt,
              });
            }
          } catch {
            providerAccounts.push({ provider: "NetArz", status: "unreachable", checked_at: checkedAt });
          }
        }

        // Gisoo exposes read-only /me and /usage endpoints. These calls never spend credit.
        if (!gisooKey || !gisooBaseAllowed) {
          providerAccounts.push({ provider: "Gisoo", status: "not_configured", checked_at: checkedAt });
        } else {
          try {
            const accountResponse = await fetch(gisooBase + "/me", {
              headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
              signal: AbortSignal.timeout(12000),
            });
            if (!accountResponse.ok) {
              providerAccounts.push({ provider: "Gisoo", status: "error", http_status: accountResponse.status, checked_at: checkedAt });
            } else {
              const payload = await accountResponse.json();
              const account = payload?.data ?? payload?.account ?? payload;
              const balance = account?.balance || {};
              let usage: any = null;
              let usageStatus = "unavailable";
              try {
                const usageResponse = await fetch(gisooBase + "/usage?scope=key", {
                  headers: { Authorization: "Bearer " + gisooKey, Accept: "application/json" },
                  signal: AbortSignal.timeout(12000),
                });
                if (usageResponse.ok) {
                  usage = await usageResponse.json();
                  usageStatus = "ok";
                } else usageStatus = "error";
              } catch { usageStatus = "error"; }
              const balanceUsd = balance?.usd ?? null;
              const fxRate = await getLiveUsdToToman().catch(() => 0);
              providerAccounts.push({
                provider: "Gisoo",
                status: balanceUsd == null ? "configured_balance_unavailable" : String(account?.status || "active"),
                balance_usd: balanceUsd,
                balance_display: balance?.usd_display ?? null,
                balance_toman_estimate: balanceUsd != null && fxRate > 0 ? Math.round(Number(balanceUsd) * fxRate) : null,
                spent_usd: account?.key?.spent_usd ?? account?.totals?.spent_usd ?? null,
                spend_limit_usd: account?.key?.spend_limit_usd ?? null,
                usage_30d_usd: usage?.total_usd ?? null,
                usage_status: usageStatus,
                project_name: account?.project?.name ?? null,
                key_name: account?.key?.name ?? null,
                rpm_limit: account?.key?.rpm_limit ?? null,
                checked_at: checkedAt,
              });
            }
          } catch {
            providerAccounts.push({ provider: "Gisoo", status: "unreachable", checked_at: checkedAt });
          }
        }

        // Gisoo and NetArz document a shared prepaid balance. When both keys
        // report the same amount, show one combined account card, not a double total.
        const netarzAccount = providerAccounts.find((item) => item.provider === "NetArz" && item.balance_usd != null);
        const gisooAccount = providerAccounts.find((item) => item.provider === "Gisoo" && item.balance_usd != null);
        if (netarzAccount && gisooAccount && Math.abs(Number(netarzAccount.balance_usd) - Number(gisooAccount.balance_usd)) < 0.000001) {
          netarzAccount.provider = "Gisoo / NetArz";
          netarzAccount.shared_balance = true;
          netarzAccount.gisoo_spent_usd = gisooAccount.spent_usd ?? null;
          netarzAccount.gisoo_usage_30d_usd = gisooAccount.usage_30d_usd ?? null;
          netarzAccount.gisoo_key_name = gisooAccount.key_name ?? null;
          providerAccounts.splice(providerAccounts.indexOf(gisooAccount), 1);
        }

        // GapGPT's balance endpoint is not verified. Report configuration only;
        // never infer a provider balance from EMA's internal cost ledger.
        const gapgptKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
        providerAccounts.push({
          provider: "GapGPT",
          status: gapgptKey ? "configured_balance_unavailable" : "not_configured",
          checked_at: checkedAt,
        });

        return reply({ ...(snapshot || {}), provider_accounts: providerAccounts });
      }

      if (request.method === "GET" && route === "/v1/billing/model-prices") {
        const type = url.searchParams.get("type") || "image";
        if (!["chat", "image", "video", "music"].includes(type)) {
          return reply({ error: { code: "INVALID_MODEL_TYPE", message: "نوع فهرست مدل معتبر نیست." } }, 400);
        }
        try {
          const [catalog, rate, settings] = await Promise.all([
            getMediaCatalog(type as "chat" | "image" | "video" | "music"),
            getLiveUsdToToman(),
            serviceFetch("ema_billing_settings?select=markup_bps&singleton=eq.true&limit=1"),
          ]);
          const markupBps = Math.max(0, Number(settings?.[0]?.markup_bps || 0));
          const multiplier = 1 + markupBps / 10000;
          const retailize = (value: any): any => {
            if (typeof value === "number" && Number.isFinite(value)) return Math.ceil(value * rate * multiplier);
            if (Array.isArray(value)) return value.map(retailize);
            if (value && typeof value === "object") {
              const result: Record<string, unknown> = {};
              for (const [key, nested] of Object.entries(value)) result[key] = retailize(nested);
              return result;
            }
            return value;
          };
          return reply({
            provider: "NetArz",
            type,
            exchange_rate_toman_per_usd: Math.round(rate * 100) / 100,
            models: (catalog?.data || []).map((item: any) => ({
              id: item.id,
              name: item.name || item.id,
              description: item.description || "",
              capabilities: item.capabilities || {},
              customer_pricing_toman: retailize(item.pricing || {}),
            })),
            updated_at: new Date().toISOString(),
          });
        } catch (error) {
          const detail = error instanceof Error ? error.message : "NETARZ_PRICE_CATALOG_FAILED";
          console.error("EMA live NetArz price catalog failed", detail.slice(0, 240));
          return reply({ error: { code: "NETARZ_PRICE_CATALOG_FAILED", message: "دریافت قیمت زنده از NetArz ممکن نشد؛ برای جلوگیری از نمایش قیمت اشتباه، بعداً دوباره تلاش کن." } }, 503);
        }
      }

      if (request.method === "GET" && route === "/v1/billing/catalog") {
        await serviceFetch("ema_credit_wallets?on_conflict=user_id", {
          method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify({ user_id: userId, balance_credits: 0 }),
        });
        const [wallets, plans, subscriptions, settings, billingSettings, admins] = await Promise.all([
          serviceFetch(`ema_credit_wallets?select=balance_credits&user_id=eq.${userId}&limit=1`),
          serviceFetch("ema_plans?select=id,name,duration_days,price_toman,ai_credit_percent&enabled=eq.true&order=sort_order.asc"),
          serviceFetch(`ema_subscriptions?select=plan_id,ends_at,ema_plans(name)&user_id=eq.${userId}&ends_at=gt.${new Date().toISOString()}&order=ends_at.desc&limit=1`),
          serviceFetch("ema_payment_settings?select=instructions,min_topup_toman,max_topup_toman&singleton=eq.true&limit=1"),
          serviceFetch("ema_billing_settings?select=credits_per_toman&singleton=eq.true&limit=1"),
          serviceFetch(`ema_admin_users?select=user_id&user_id=eq.${userId}&limit=1`),
        ]);
        const setting = settings?.[0] || {};
        const active = subscriptions?.[0] || null;
        const creditConversionReady = Number(billingSettings?.[0]?.credits_per_toman || 0) > 0;
        return reply({
          balanceCredits: Number(wallets?.[0]?.balance_credits || 0),
          creditsPerToman: Number(billingSettings?.[0]?.credits_per_toman || 0),
          plans: plans || [],
          subscription: active ? { plan_name: active.ema_plans?.name || active.plan_id, ends_at: active.ends_at } : null,
          payment: {
            instructions: setting.instructions || "",
            creditPurchaseEnabled: creditConversionReady,
            minTopupToman: Math.max(500000, Number(setting.min_topup_toman || 500000)),
            maxTopupToman: Number(setting.max_topup_toman || 50000000),
          },
          isAdmin: Array.isArray(admins) && admins.length > 0,
        });
      }

      if (request.method === "POST" && route === "/v1/billing/estimate-chat-model") {
        const body = await jsonBody(request);
        const model = String(body?.model || "").trim();
        const prompt = String(body?.prompt || "");
        if (!model || model.length > 180 || !prompt.trim() || prompt.length > 12000) {
          return reply({ error: { code: "INVALID_REQUEST", message: "مدل یا متن درخواست برای برآورد معتبر نیست." } }, 400);
        }
        const catalog = await fetchGisooCatalog("chat");
        const selected = (catalog?.data || []).find((item: any) => String(item?.id || "") === model);
        if (!selected) return reply({ error: { code: "GISOO_MODEL_NOT_ALLOWED", message: "مدل انتخاب‌شده در فهرست مجاز نیست." } }, 403);
        const pricing = selected.pricing || {};
        const inputRate = Number(pricing.input_per_million || pricing.input_usd_per_million || pricing.prompt_per_million || 0);
        const outputRate = Number(pricing.output_per_million || pricing.output_usd_per_million || pricing.completion_per_million || 0);
        if (!(inputRate > 0 || outputRate > 0)) return reply({ error: { code: "GISOO_MODEL_PRICE_MISSING", message: "تعرفه این مدل دریافت نشد." } }, 503);
        const [billingRows, walletRows] = await Promise.all([
          serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
          serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
        ]);
        const billing = billingRows?.[0] || {};
        const usdToToman = Number(billing.usd_to_toman || 0);
        const creditsPerToman = Number(billing.credits_per_toman || 0);
        const markupBps = Math.max(0, Number(billing.markup_bps || 0));
        if (billing.ai_billing_enabled !== true || !(usdToToman > 0) || !(creditsPerToman > 0)) {
          return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "تعرفه و نرخ تبدیل کردیت هنوز آماده نیست." } }, 503);
        }
        const maxTokens = 2400;
        const estimatedInputTokens = Math.max(1, Math.ceil((prompt.length + 6000) / 3) + 64);
        const estimateUsd = ((estimatedInputTokens * inputRate) + (maxTokens * outputRate)) / 1_000_000;
        const estimatedCredits = Math.max(1, Math.ceil(estimateUsd * usdToToman * (1 + markupBps / 10000) * creditsPerToman));
        const balanceCredits = Number(walletRows?.[0]?.balance_credits || 0);
        return reply({ model, estimatedCredits, balanceCredits, canAfford: balanceCredits >= estimatedCredits, note: "برآورد شامل فضای احتمالی حافظه و زمینه گفت‌وگو است؛ هزینه نهایی بر اساس مصرف واقعی محاسبه می‌شود." });
      }

      if (request.method === "POST" && route === "/v1/billing/estimate-paid-chat") {
        const body = await jsonBody(request);
        const feature = String(body?.feature || "");
        if (!new Set(["think_room", "future_gateway", "social_analytics", "agent_task"]).has(feature)) {
          return reply({ error: { code: "PAID_FEATURE_NOT_ALLOWED", message: "این قابلیت در فهرست خدمات پولی ایما تعریف نشده است." } }, 403);
        }
        if (!Array.isArray(body?.messages) || body.messages.length < 1 || body.messages.length > 30) {
          return reply({ error: { code: "INVALID_REQUEST", message: "متن درخواست برای برآورد معتبر نیست." } }, 400);
        }
        const providers = aiProviderConfigs();
        const primary = providers.find((provider) => provider.name === "NetArz");
        if (!primary?.key) return reply({ error: { code: "NETARZ_NOT_CONFIGURED", message: "موتور این قابلیت روی سرور تنظیم نشده است." } }, 503);
        const model = String(Deno.env.get("CHAT_PRIMARY_MODEL") || body?.model || primary.model || "gpt-4o-mini").trim();
        const [catalog, billingRows, walletRows] = await Promise.all([
          getMediaCatalog("chat"),
          serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
          serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
        ]);
        const item = (catalog?.data || []).find((entry: any) => String(entry?.id || "") === model);
        const pricing = item?.pricing || {};
        const inputRate = Number(pricing.input_per_million || pricing.input_usd_per_million || 0);
        const outputRate = Number(pricing.output_per_million || pricing.output_usd_per_million || 0);
        if (!item || !(inputRate + outputRate > 0)) {
          return reply({ error: { code: "AI_MODEL_PRICING_MISSING", message: "تعرفه مدل برای برآورد هزینه دریافت نشد؛ اجرا متوقف شد." } }, 503);
        }
        const billing = billingRows?.[0] || {};
        const usdToToman = Number(billing.usd_to_toman || 0);
        const creditsPerToman = Number(billing.credits_per_toman || 0);
        const markupBps = Math.max(0, Number(billing.markup_bps || 0));
        if (billing.ai_billing_enabled !== true || !(usdToToman > 0) || !(creditsPerToman > 0)) {
          return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "تعرفه و نرخ تبدیل کردیت هنوز آماده نیست." } }, 503);
        }
        const maxTokens = Math.max(1, Math.min(1600, Number(body?.max_tokens) || 1200));
        const estimatedInputTokens = Math.max(1, Math.ceil(JSON.stringify(body.messages).length / 3) + 64);
        const estimateUsd = ((estimatedInputTokens * inputRate) + (maxTokens * outputRate)) / 1_000_000;
        const estimateToman = Math.max(1, Math.ceil(estimateUsd * usdToToman * (1 + markupBps / 10000)));
        const estimatedCredits = Math.max(1, Math.ceil(estimateToman * creditsPerToman));
        const balanceCredits = Number(walletRows?.[0]?.balance_credits || 0);
        return reply({
          feature, model, estimatedCredits, balanceCredits,
          canAfford: balanceCredits >= estimatedCredits,
          maxTokens, estimatedInputTokens,
          note: "برآورد اولیه است؛ هزینه نهایی بر اساس مصرف واقعی محاسبه می‌شود.",
        });
      }

      if (request.method === "GET" && route === "/v1/billing/ledger") {
        const [ledgerRows, usageRows] = await Promise.all([
          serviceFetch("ema_credit_ledger?select=id,entry_type,amount_credits,balance_after_credits,reference,description,metadata,created_at&user_id=eq." + userId + "&order=created_at.desc&limit=100"),
          serviceFetch("ema_usage_events?select=id,feature,model,metadata,created_at&user_id=eq." + userId + "&order=created_at.desc&limit=100"),
        ]);
        const entries: any[] = [];
        for (const row of (ledgerRows || [])) {
          const type = String(row.entry_type || "");
          if (type === "ai_reserve") continue;
          if (type === "ai_refund" && String(row.reference || "").startsWith("credit-release:")) continue;
          entries.push({
            id: String(row.id), entry_type: type, feature: String(row.metadata?.feature || ""),
            model: "", amount_credits: Number(row.amount_credits || 0),
            balance_after_credits: Number(row.balance_after_credits || 0),
            description: String(row.description || ""), created_at: row.created_at,
          });
        }
        for (const row of (usageRows || [])) {
          const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
          const charged = Math.max(0, Number(metadata.charged_credits || 0));
          if (!(charged > 0)) continue;
          entries.push({
            id: "usage:" + String(row.id), entry_type: "ai_charge",
            feature: String(row.feature || ""), model: String(row.model || ""),
            amount_credits: -charged, balance_after_credits: null,
            description: "مصرف اعتبار برای " + String(row.feature || "خدمات ایما"),
            created_at: row.created_at,
          });
        }
        entries.sort((a, b) => Date.parse(String(b.created_at || "")) - Date.parse(String(a.created_at || "")));
        return reply({ entries: entries.slice(0, 100) });
      }

      if (request.method === "GET" && route === "/v1/billing/orders") {
        const rows = await serviceFetch(`ema_payment_orders?select=id,amount_toman,order_type,status,receipt_submitted_at,receipt_note,created_at&user_id=eq.${userId}&order=created_at.desc&limit=50`);
        return reply({ orders: (rows || []).map((o: any) => ({
          id: o.id, amount_toman: Number(o.amount_toman), purpose: o.order_type,
          status: o.status, receipt_submitted_at: o.receipt_submitted_at ? 1 : 0,
          rejection_reason: o.status === "rejected" ? (o.receipt_note || "") : "",
        })) });
      }

      if (request.method === "POST" && route === "/v1/billing/orders") {
        const body = await jsonBody(request);
        const purpose = body?.purpose;
        const key = String(body?.idempotencyKey || "").trim();
        if (!["wallet_topup", "subscription"].includes(purpose) || key.length < 8 || key.length > 100) {
          return reply({ error: { code: "INVALID_ORDER", message: "اطلاعات سفارش معتبر نیست." } }, 400);
        }
        const existing = await serviceFetch(`ema_payment_orders?select=id,status,amount_toman&user_id=eq.${userId}&idempotency_key=eq.${encodeURIComponent(key)}&limit=1`);
        if (existing?.length) return reply({ order: existing[0], duplicate: true });

        const conversionRows = await serviceFetch("ema_billing_settings?select=credits_per_toman&singleton=eq.true&limit=1");
        if (!(Number(conversionRows?.[0]?.credits_per_toman || 0) > 0)) {
          return reply({ error: { code: "CREDIT_PURCHASE_NOT_CONFIGURED", message: "خرید کردیت هنوز فعال نشده است؛ نرخ تبدیل باید ابتدا توسط مدیر تنظیم شود." } }, 503);
        }

        let amount = 0;
        let planId: string | null = null;
        if (purpose === "wallet_topup") {
          const settings = await serviceFetch("ema_payment_settings?select=min_topup_toman,max_topup_toman&singleton=eq.true&limit=1");
          const value = Number(body.amountToman);
          const min = Math.max(500000, Number(settings?.[0]?.min_topup_toman || 500000));
          const max = Number(settings?.[0]?.max_topup_toman || 50000000);
          if (!Number.isSafeInteger(value) || value < min || value > max) {
            return reply({ error: { code: "INVALID_TOPUP_AMOUNT", message: "مبلغ شارژ خارج از محدوده مجاز است." } }, 400);
          }
          amount = value;
        } else {
          planId = String(body.planId || "");
          const plans = await serviceFetch(`ema_plans?select=id,price_toman&enabled=eq.true&id=eq.${encodeURIComponent(planId)}&limit=1`);
          if (!plans?.length) return reply({ error: { code: "PLAN_NOT_AVAILABLE", message: "این پلن در حال حاضر فعال نیست." } }, 400);
          amount = Number(plans[0].price_toman);
        }
        const inserted = await serviceFetch("ema_payment_orders?select=id,amount_toman,order_type,status,created_at", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            user_id: userId, order_type: purpose, plan_id: planId,
            amount_toman: amount, status: "pending", idempotency_key: key,
          }),
        });
        return reply({ order: inserted?.[0] || null, duplicate: false }, 201);
      }

      const deleteOrderMatch = route.match(/^\/v1\/billing\/orders\/([0-9a-f-]{36})$/i);
      if (request.method === "DELETE" && deleteOrderMatch) {
        const orderId = deleteOrderMatch[1];
        const rows = await serviceFetch(
          `ema_payment_orders?select=id,status,receipt_submitted_at&id=eq.${orderId}&user_id=eq.${userId}&limit=1`
        );
        const order = rows?.[0];
        if (!order) return reply({ error: { code: "ORDER_NOT_FOUND", message: "سفارش پرداخت پیدا نشد." } }, 404);
        const canDelete = order.status === "rejected" ||
          (order.status === "pending" && !order.receipt_submitted_at);
        if (!canDelete) {
          return reply({ error: { code: "ORDER_CANNOT_BE_DELETED", message: "این سفارش پس از ارسال رسید یا تأیید پرداخت قابل حذف نیست." } }, 409);
        }
        const deleted = await serviceFetch(
          `ema_payment_orders?id=eq.${orderId}&user_id=eq.${userId}&status=eq.${encodeURIComponent(String(order.status))}&select=id`,
          { method: "DELETE", headers: { Prefer: "return=representation" } },
        );
        if (!deleted?.length) return reply({ error: { code: "ORDER_CANNOT_BE_DELETED", message: "حذف سفارش انجام نشد؛ وضعیت آن تغییر کرده است." } }, 409);
        return reply({ success: true, deleted: true, orderId });
      }

      const receiptMatch = route.match(/^\/v1\/billing\/orders\/([0-9a-f-]{36})\/receipt$/i);
      if (request.method === "POST" && receiptMatch) {
        const body = await jsonBody(request);
        const receiptImagePath = String(body?.receiptImagePath || "").trim();
        const imagePathPattern = new RegExp("^" + receiptMatch[1] + "\\/receipt-[0-9a-f-]{36}\\.(jpg|png|webp)$", "i");
        if (!imagePathPattern.test(receiptImagePath)) {
          return reply({ error: { code: "RECEIPT_IMAGE_REQUIRED", message: "تصویر رسید معتبر ارسال نشده است." } }, 400);
        }
        const rows = await serviceFetch(
          `ema_payment_orders?id=eq.${receiptMatch[1]}&user_id=eq.${userId}&status=eq.pending&select=id,status,receipt_image_path`,
          { method: "PATCH", headers: { Prefer: "return=representation" },
            body: JSON.stringify({ status: "receipt_submitted", payment_reference: null, receipt_note: "رسید تصویری ارسال شد", receipt_image_path: receiptImagePath, receipt_submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }) },
        );
        if (!rows?.length) return reply({ error: { code: "ORDER_NOT_RECEIVABLE", message: "سفارش پیدا نشد یا قبلاً رسید آن ثبت شده است." } }, 409);
        const orderRows = await serviceFetch("ema_payment_orders?select=id,amount_toman,order_type,user_id&id=eq." +
          encodeURIComponent(receiptMatch[1]) + "&limit=1");
        const submittedOrder = orderRows?.[0];
        if (submittedOrder) {
          const userRows = await serviceFetch("ema_profiles?select=email,display_name&user_id=eq." +
            encodeURIComponent(userId) + "&limit=1");
          const customer = userRows?.[0] || {};
          await notifyTelegramAdmin("🔔 رسید پرداخت جدید در ایما\nمبلغ: " +
            Number(submittedOrder.amount_toman).toLocaleString("en-US") + " تومان\nحساب: " +
            String(customer.display_name || customer.email || userId).slice(0, 100) +
            "\nروش: " + (submittedOrder.order_type === "subscription" ? "اشتراک" : "شارژ کیف پول") +
            "\nوضعیت: در انتظار بررسی\nپنل مدیریت ایما را برای مشاهده تصویر رسید باز کن.");
        }
        return reply({ ok: true, order: rows[0] });
      }

      if (route === "/v1/billing/admin/orders" && request.method === "GET") {
        await requireAdmin();
        const rows = await serviceFetch("ema_payment_orders?select=id,user_id,amount_toman,order_type,plan_id,status,payment_reference,receipt_note,receipt_submitted_at,created_at&status=eq.receipt_submitted&order=created_at.asc&limit=100");
        return reply({ orders: rows || [] });
      }

      const adminDeleteOrderMatch = route.match(/^\/v1\/billing\/admin\/orders\/([0-9a-f-]{36})$/i);
      if (request.method === "DELETE" && adminDeleteOrderMatch) {
        await requireAdmin();
        const orderId = adminDeleteOrderMatch[1];
        const existing = await serviceFetch(
          "ema_payment_orders?select=id,status,receipt_image_path&id=eq." + orderId + "&limit=1"
        );
        const order = existing?.[0];
        if (!order) return reply({ error: { code: "ORDER_NOT_FOUND", message: "سفارش پرداخت پیدا نشد." } }, 404);
        const deletableStatuses = new Set(["pending", "receipt_submitted", "rejected"]);
        if (!deletableStatuses.has(String(order.status || ""))) {
          return reply({ error: { code: "ORDER_CANNOT_BE_DELETED", message: "سفارش تأییدشده یا پرداخت‌شده قابل حذف نیست." } }, 409);
        }
        const deleted = await serviceFetch(
          "ema_payment_orders?id=eq." + orderId + "&status=eq." + encodeURIComponent(String(order.status)) + "&select=id",
          { method: "DELETE", headers: { Prefer: "return=representation" } },
        );
        if (!deleted?.length) return reply({ error: { code: "ORDER_DELETE_CONFLICT", message: "وضعیت سفارش تغییر کرده است؛ فهرست را تازه‌سازی کن." } }, 409);
        const receiptPath = String(order.receipt_image_path || "");
        if (receiptPath.startsWith(orderId + "/receipt-") && !receiptPath.includes("..")) {
          const storageDelete = await fetch(supabaseUrl + "/storage/v1/object/ema-payment-receipts", {
            method: "DELETE",
            headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
            body: JSON.stringify({ prefixes: [receiptPath] }),
          }).catch(() => null);
          if (!storageDelete?.ok) console.warn("EMA admin deleted order but receipt cleanup failed", { order_id: orderId });
        }
        console.log("EMA admin deleted payment order", { admin_user_id: userId, order_id: orderId });
        return reply({ success: true, deleted: true, orderId });
      }

      const reviewMatch = route.match(/^\/v1\/billing\/admin\/orders\/([0-9a-f-]{36})\/review$/i);
      if (request.method === "POST" && reviewMatch) {
        await requireAdmin();
        const body = await jsonBody(request);
        const decision = body?.decision;
        if (!["approve", "reject"].includes(decision)) {
          return reply({ error: { code: "INVALID_DECISION", message: "تصمیم مدیر معتبر نیست." } }, 400);
        }
        const result = await serviceFetch("rpc/ema_admin_review_payment", {
          method: "POST",
          body: JSON.stringify({
            p_order_id: reviewMatch[1], p_admin_id: userId,
            p_decision: decision, p_rejection_reason: String(body?.reason || "").slice(0, 300),
          }),
        });
        const reviewed = await serviceFetch("ema_payment_orders?select=user_id,amount_toman,order_type&id=eq." +
          encodeURIComponent(reviewMatch[1]) + "&limit=1");
        const order = reviewed?.[0];
        if (order) {
          const amount = Number(order.amount_toman).toLocaleString("en-US") + " تومان";
          if (decision === "approve") {
            await notifyTelegramAdmin("✅ پرداخت در ایما تأیید شد\nمبلغ: " + amount + "\nشناسه سفارش: " + reviewMatch[1]);
            await notifyTelegramUser(String(order.user_id), "پرداختت در ایما تأیید شد و کیف پولت شارژ شد. مبلغ: " + amount + " 🌿");
          } else {
            await notifyTelegramUser(String(order.user_id), "رسید پرداختت در ایما تأیید نشد. لطفاً وارد کیف پول شو و توضیح مدیر را ببین.");
          }
        }
        return reply(result);
      }

      if (route === "/v1/billing/admin/payment-settings" && request.method === "GET") {
        await requireAdmin();
        const [rows, billingRows] = await Promise.all([
          serviceFetch("ema_payment_settings?select=instructions,min_topup_toman,max_topup_toman,updated_at&singleton=eq.true&limit=1"),
          serviceFetch("ema_billing_settings?select=credits_per_toman&singleton=eq.true&limit=1"),
        ]);
        return reply({ settings: {
          ...(rows?.[0] || { instructions: "", min_topup_toman: 500000, max_topup_toman: 50000000 }),
          credits_per_toman: Number(billingRows?.[0]?.credits_per_toman || 0),
        } });
      }

      if (route === "/v1/billing/admin/payment-settings" && request.method === "PATCH") {
        await requireAdmin();
        const body = await jsonBody(request);
        const instructions = String(body?.instructions || "").trim().slice(0, 1500);
        const creditsPerToman = Number(body?.creditsPerToman);
        if (instructions.length < 10) {
          return reply({ error: { code: "PAYMENT_INSTRUCTIONS_REQUIRED", message: "اطلاعات واریز را کامل وارد کن." } }, 400);
        }
        if (!Number.isFinite(creditsPerToman) || creditsPerToman <= 0 || creditsPerToman > 1000000) {
          return reply({ error: { code: "INVALID_CREDIT_CONVERSION", message: "نرخ کردیت به تومان باید عددی مثبت و معتبر باشد." } }, 400);
        }
        const rows = await serviceFetch("ema_payment_settings?singleton=eq.true", {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ instructions, updated_at: new Date().toISOString() }),
        });
        const billingRows = await serviceFetch("ema_billing_settings?singleton=eq.true", {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ credits_per_toman: creditsPerToman }),
        });
        return reply({ ok: true, settings: { ...(rows?.[0] || {}), credits_per_toman: Number(billingRows?.[0]?.credits_per_toman || creditsPerToman) } });
      }

      if (route === "/v1/billing/admin/operations/credit-grants" && request.method === "POST") {
        await requireAdmin();
        const body = await jsonBody(request);
        const targetUserId = String(body?.userId || "").trim();
        const amount = Math.floor(Number(body?.amountCredits || 0));
        const description = String(body?.reason || "").trim().slice(0, 500);
        const reference = "admin-credit-grant:" + crypto.randomUUID();
        if (!/^[0-9a-f-]{36}$/i.test(targetUserId) || !Number.isSafeInteger(amount) || amount <= 0 || description.length < 3) {
          return reply({ error: { code: "INVALID_CREDIT_GRANT", message: "کاربر، تعداد کردیت و دلیل تخصیص را کامل و درست وارد کن." } }, 400);
        }
        const result = await serviceFetch("rpc/ema_admin_grant_user_credits", {
          method: "POST",
          body: JSON.stringify({
            p_admin_id: userId, p_user_id: targetUserId, p_amount_credits: amount,
            p_reference: reference, p_description: description,
          }),
        });
        return reply(result);
      }

      return reply({ error: { code: "NOT_FOUND", message: "مسیر پرداخت پیدا نشد." } }, 404);
    }

    // Automatic chat uses only Experiential Labs free-only models and Groq; paid routes require a separate wallet-authorized flow.
    if (request.method !== "POST" || !route.endsWith("/chat/completions")) return reply({ error: { code: "NOT_FOUND", message: "مسیر درخواست معتبر نیست." } }, 404);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 1_500_000) return reply({ error: { code: "REQUEST_TOO_LARGE", message: "حجم درخواست بیش از حد مجاز است." } }, 413);
    let body: any;
    try { body = JSON.parse(raw); } catch { return reply({ error: { code: "INVALID_JSON", message: "ساختار گفتگو معتبر نیست." } }, 400); }
    if (!Array.isArray(body?.messages) || body.messages.length < 1 || body.messages.length > 30) return reply({ error: { code: "INVALID_REQUEST", message: "ساختار گفتگو معتبر نیست." } }, 400);

    // Normalize persisted chat history before it reaches OpenAI-compatible providers.
    // Older browser sessions may contain malformed history entries without a role.
    const receivedMessageCount = body.messages.length;
    body.messages = body.messages
      .filter((message: any) => message && typeof message === "object" &&
        ["system", "user", "assistant"].includes(message.role) &&
        Object.prototype.hasOwnProperty.call(message, "content"))
      .map((message: any) => ({ role: message.role, content: message.content }));
    if (!body.messages.length || !body.messages.some((message: any) => message.role === "user")) {
      return reply({ error: { code: "INVALID_MESSAGE_HISTORY", message: "پیام معتبر برای ارسال پیدا نشد؛ یک گفت‌وگوی تازه شروع کن." } }, 400);
    }
    if (body.messages.length !== receivedMessageCount) {
      console.warn("EMA removed malformed saved chat history entries", {
        removed: receivedMessageCount - body.messages.length,
      });
    }

    const latestUserContent = [...body.messages].reverse().find((message: any) => message?.role === "user")?.content;
    const latestUserText = typeof latestUserContent === "string"
      ? latestUserContent
      : Array.isArray(latestUserContent)
        ? latestUserContent.map((part: any) => typeof part?.text === "string" ? part.text : "").join(" ")
        : "";
    const asksEmaCapabilities = /(چه\s*(?:نسخه|ورژن|قابلیت|امکانات|هوش|مدل)|نسخه.{0,12}ایما|ورژن.{0,12}ایما|قابلیت(?:‌های|های)?\s*(?:ایما|تو|شما)?|اسم.{0,15}(?:هوش|مدل)|لیست.{0,15}(?:مدل|هوش|provider)|مدل(?:‌ها|ها)?\s*(?:در دسترس|داری|دارید)|هوش(?:‌های|های)?\s*مصنوعی|what (?:version|models|capabilities)|which (?:models|providers)|what ai|list (?:all )?(?:models|providers))/i.test(latestUserText);
    if (asksEmaCapabilities) {
      try {
        const inventory = await getAiCapabilityInventory(String(body.app_version || "56"));
        const providerSummary = inventory.chatPriority.map((item: any) => item.name + " (" + item.defaultModel + ")").join(" -> ");
        const expModels = inventory.experiential?.models || [];
        const expMakers = inventory.experiential?.makers || [];
        const expModelList = expModels.map((item: any) => item.name + " [" + item.id + "]").join("; ");
        const netarzList = inventory.netarz?.catalogs
          ?.map((group: any) => group.type + ": " + group.models.map((item: any) => item.name + " [" + item.id + "]").join(", "))
          .join("\n") || "";
        const capabilityContext = [
          "RESPONSE STYLE PRIORITY: Answer briefly, directly, and practically by default. Avoid long introductions, repeated points, unnecessary background, and verbose explanations. Use a short answer for simple questions. Expand only when the user explicitly asks for detail, a long explanation, a full plan, or step-by-step instructions, or when safety/accuracy genuinely requires essential context. Match the user's language.",
          "CURRENT EMA CAPABILITY REGISTRY (freshly queried from configured provider APIs; treat as authoritative for this answer):",
          "EMA Android app version: " + (String(body.app_version || "56")),
          "Actual chat priority: " + (providerSummary || "No configured chat providers were verified."),
          "Experiential Labs key configured: " + String(!!inventory.experiential?.configured) + "; live catalog reachable: " + String(!!inventory.experiential?.connected),
          "Experiential callable model count: " + String(inventory.experiential?.totalCallableModels || 0),
          "Experiential maker/provider families actually present in this account catalog: " + expMakers.join(", "),
          "Experiential callable model names and IDs: " + (expModelList || "No callable models returned."),
          "Experiential free-only model IDs: " + (inventory.experiential?.freeOnlyModels || []).join(", "),
          "Experiential gateway API capabilities (provider API support, not proof of EMA UI integration): " + (inventory.experientialGatewayCapabilities || []).join(", "),
          "Provider catalog features not yet wired into EMA screens: " + JSON.stringify(inventory.providerCatalogFeatures),
          "NetArz/Gisoo model catalog by category (only entries returned by the connected NetArz API):\n" + netarzList,
          "EMA-connected features (true means configured/connected, not that every catalog model is supported by every screen): " + JSON.stringify(inventory.connectedFeatures),
          "Automatic paid chat fallbacks enabled: " + String(!!inventory.paidChatFallbacksEnabled),
          "Other configured provider routes: " + inventory.configuredProviders.map((item: any) => item.name + " [" + item.defaultModel + "]").join(", "),
          "Truthfulness rules: Never claim EMA has every AI in the world. Say it can use only models returned by these connected account catalogs and configured provider keys. Clearly distinguish providers/models that are actually callable, free-only lanes, and paid/credit-based routes. Do not call all listed models free. Explain that Experiential free-only :free models cannot spend paid credits; ordinary model slugs may incur charges. Do not claim a capability is live in EMA solely because Experiential's gateway API supports it; use connectedFeatures to describe what EMA currently connects.",
          "When asked who you are, say you are EMA, an AI assistant using a multi-provider engine, not a single model. Name the app version and the actual providers/models above. If the user asks for all names, provide the maker/provider names and the returned model names rather than inventing additional brands."
        ].join("\n");
        // Remove the legacy client-side provider-priority prompt so it cannot contradict
        // this freshly verified server-side inventory for older installed APKs.
        body.messages = body.messages.filter((message: any) =>
          !(message?.role === "system" && typeof message?.content === "string" &&
            message.content.includes("routes chat through a secure server gateway"))
        );
        body.messages.unshift({ role: "system", content: capabilityContext });
      } catch (error) {
        console.warn("EMA capability context refresh failed", error instanceof Error ? error.message : "unknown");
      }
    }

    // Bound only the request copy of chat history. Persisted EMA history/memory is untouched.
    // Keep system instructions and the newest turns; image payloads are not counted as text.
    const countChatTextChars = (value: any): number => {
      if (typeof value === "string") return value.startsWith("data:image/") ? 0 : value.length;
      if (Array.isArray(value)) return value.reduce((total: number, item: any) => total + countChatTextChars(item), 0);
      if (value && typeof value === "object") {
        if (value.type === "image_url" || value.image_url) return 0;
        if (value.type === "text" && typeof value.text === "string") return value.text.length;
      }
      return 0;
    };
    const originalTurnMessages = body.messages.filter((message: any) => message.role !== "system");
    const systemMessages = body.messages.filter((message: any) => message.role === "system");
    const retainedTurns: any[] = [];
    let remainingChatChars = 18000;
    for (let index = originalTurnMessages.length - 1; index >= 0 && retainedTurns.length < 18; index--) {
      const message = originalTurnMessages[index];
      const messageChars = countChatTextChars(message.content);
      // Always preserve the current/latest user message, even if it alone exceeds the budget.
      if (retainedTurns.length === 0 || messageChars <= remainingChatChars) {
        retainedTurns.push(message);
        remainingChatChars = Math.max(0, remainingChatChars - messageChars);
      } else {
        break;
      }
    }
    body.messages = [...systemMessages, ...retainedTurns.reverse()];
    if (body.messages.length < systemMessages.length + originalTurnMessages.length) {
      console.info("EMA compacted request-only chat context", {
        received_turns: originalTurnMessages.length,
        retained_turns: retainedTurns.length,
        text_budget: 18000,
      });
    }

    const containsImage = JSON.stringify(body.messages).includes("data:image/");
    // Text chat defaults to verified free providers. A paid Gisoo route is entered only after explicit client confirmation and server-side wallet checks.
    const requestedProvider = String(body?.provider || "auto").trim();
    const validProviderChoices = new Set(["auto", "cloudflare", "experiential_luna", "experiential_deepseek", "groq", "gemini", "zai", "netarz", "gapgpt", "openrouter", "gisoo"]);
    // Only check admin status for explicitly requested paid providers. Free Groq chat must not wait on an extra database round-trip.
    const superAdminChatAccess = ["gemini", "zai", "netarz", "gapgpt", "openrouter", "gisoo"].includes(requestedProvider)
      ? await isSuperAdmin()
      : false;
    if (requestedProvider === "gisoo") {
      if (body?.allow_paid !== true) {
        return reply({ error: { code: "EXPLICIT_PAID_MODEL_CONFIRMATION_REQUIRED", message: "برای اجرای مدل پولی تحلیل تصویر، ابتدا هزینه را در سایت بررسی و صریحاً تأیید کن." } }, 409);
      }
      const requestedModel = String(body?.model || "").trim();
      if (!requestedModel || !/^[a-zA-Z0-9._:/-]{1,180}$/.test(requestedModel)) {
        return reply({ error: { code: "GISOO_MODEL_REQUIRED", message: "ابتدا یک مدل چت از فهرست گیسو انتخاب کن." } }, 400);
      }
      const gisooApiKey = Deno.env.get("GISOO_LIVE_API_KEY") || Deno.env.get("GISOO_API_KEY") || "";
      if (!gisooApiKey || !gisooBaseAllowed) {
        return reply({ error: { code: "GISOO_NOT_CONFIGURED", message: "کلید اختصاصی گیسو روی سرور EMA تنظیم نشده است." } }, 503);
      }
      let reservationId: string | null = null;
      let reserveCredits = 0;
      try {
        const catalog = await fetchGisooCatalog("chat");
        const selected = (catalog.data || []).find((item: any) => item.id === requestedModel);
        if (!selected) return reply({ error: { code: "GISOO_MODEL_NOT_ALLOWED", message: "این مدل در فهرست مجاز کلید گیسو نیست." } }, 403);
        if (containsImage) {
          const capabilities = selected.capabilities || {};
          const supportsVision = capabilities.vision === true || capabilities.image_input === true ||
            capabilities.input_image === true || capabilities.image === true;
          if (!supportsVision) {
            return reply({ error: { code: "GISOO_VISION_MODEL_REQUIRED", message: "مدل انتخاب‌شده ورودی تصویر را پشتیبانی نمی‌کند؛ یک مدل بینایی سازگار انتخاب کن." } }, 400);
          }
        }
        const pricing = selected.pricing || {};
        const inputRate = Number(pricing.input_per_million || pricing.input_usd_per_million || pricing.prompt_per_million || 0);
        const outputRate = Number(pricing.output_per_million || pricing.output_usd_per_million || pricing.completion_per_million || 0);
        if (!(inputRate > 0 || outputRate > 0)) {
          return reply({ error: { code: "GISOO_MODEL_PRICE_MISSING", message: "قیمت ورودی و خروجی این مدل از کاتالوگ گیسو دریافت نشد؛ اجرا متوقف شد." } }, 503);
        }
        const profileRows = await serviceFetch("ema_profiles?select=status&user_id=eq." + userId + "&limit=1");
        if (!Array.isArray(profileRows) || profileRows.length === 0 || profileRows[0].status !== "active") {
          return reply({ error: { code: "ACCOUNT_NOT_ACTIVE", message: "حساب کاربری برای استفاده از مدل پولی فعال نیست." } }, 403);
        }
        const superAdmin = superAdminChatAccess;
        const [walletRows, billingRows] = await Promise.all([
          serviceFetch("ema_credit_wallets?select=balance_credits&user_id=eq." + userId + "&limit=1"),
          serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1"),
        ]);
        const walletBalance = Number(walletRows?.[0]?.balance_credits || 0);
        const billing = billingRows?.[0] || {};
        const usdToToman = Number(billing.usd_to_toman || 0);
        const creditsPerToman = Number(billing.credits_per_toman || 0);
        const markupBps = Math.max(0, Number(billing.markup_bps || 0));
        if (walletBalance <= 0) {
          return reply({ error: { code: "PAID_ACCESS_REQUIRED", message: "برای استفاده از مدل‌های پولی گیسو ابتدا کیف پول EMA را شارژ کن." } }, 402);
        }
        if (billing.ai_billing_enabled !== true || !(usdToToman > 0) || !(creditsPerToman > 0)) {
          return reply({ error: { code: "AI_BILLING_NOT_ENABLED", message: "تعرفه و تبدیل دلار به کردیت هنوز در تنظیمات کیف پول فعال نشده است." } }, 503);
        }
        const maxTokens = Math.max(1, Math.min(4096, Number(body?.max_tokens) || 2400));
        const messageJson = JSON.stringify(body.messages);
        const estimatedInputTokens = Math.max(1, Math.ceil(messageJson.length / 3) + 64);
        const estimateUsd = ((estimatedInputTokens * inputRate) + (maxTokens * outputRate)) / 1_000_000;
        {
          reserveCredits = Math.max(1, Math.ceil(estimateUsd * usdToToman * (1 + markupBps / 10000) * creditsPerToman));
          if (walletBalance < reserveCredits) {
            return reply({ error: { code: "INSUFFICIENT_AI_CREDIT", message: "اعتبار کیف پول برای اجرای این مدل کافی نیست.", balance_credits: walletBalance, required_credits: reserveCredits } }, 402);
          }
          const reserved = await serviceFetch("rpc/ema_reserve_credits", {
            method: "POST",
            body: JSON.stringify({ p_user_id: userId, p_amount_credits: reserveCredits, p_reference: crypto.randomUUID(), p_feature: "gisoo_chat", p_model: requestedModel }),
          });
          if (!reserved?.ok || !reserved?.reservation_id) {
            return reply({ error: { code: reserved?.code || "AI_RESERVATION_FAILED", message: "رزرو اعتبار کیف پول انجام نشد." } }, 402);
          }
          reservationId = String(reserved.reservation_id);
        }
        const upstream = await fetch(gisooBase + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + gisooApiKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            model: requestedModel, messages: body.messages, stream: false,
            max_tokens: maxTokens,
            temperature: typeof body.temperature === "number" ? Math.min(1, Math.max(0, body.temperature)) : 0.65,
          }),
          // Leave enough Edge Runtime time to refund a reservation before the function deadline.
          signal: AbortSignal.timeout(60000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) {
          const providerError = (() => {
            try {
              const parsed = JSON.parse(raw);
              return {
                code: String(parsed?.error?.code || parsed?.code || "").slice(0, 100),
                type: String(parsed?.error?.type || parsed?.type || "").slice(0, 100),
              };
            } catch { return { code: "", type: "" }; }
          })();
          let walletRefunded = true;
          if (reservationId) {
            try {
              await serviceFetch("rpc/ema_release_credits", {
                method: "POST",
                body: JSON.stringify({ p_reservation_id: reservationId, p_reason: "gisoo_chat_http_" + upstream.status }),
              });
            } catch (refundError) {
              walletRefunded = false;
              console.error("EMA failed to release Gisoo chat reservation", {
                user_id: userId, upstream_status: upstream.status,
                reservation_id_present: true,
                error: refundError instanceof Error ? refundError.message.slice(0, 180) : "unknown",
              });
            }
          }
          console.warn("EMA Gisoo chat upstream rejected request", {
            user_id: userId, model: requestedModel, upstream_status: upstream.status,
            provider_error_code: providerError.code, provider_error_type: providerError.type,
            wallet_refund_completed: walletRefunded,
          });
          const providerMessage = upstream.status === 402
            ? "اعتبار حساب سرویس‌دهنده برای اجرای این مدل کافی نیست؛ این مشکل از سمت سرور ایماست، نه کیف پول شما."
            : upstream.status === 401 || upstream.status === 403
              ? "کلید یا مجوز دسترسی سرور ایما به این مدل معتبر نیست؛ مدیر سیستم باید تنظیمات سرویس‌دهنده را بررسی کند."
              : upstream.status === 429
                ? "سرویس‌دهنده فعلاً محدودیت درخواست اعمال کرده است؛ کمی بعد دوباره تلاش کن."
                : upstream.status >= 500
                  ? "سرویس‌دهنده موقتاً خطای فنی برگردانده است؛ این خطا به‌تنهایی نشانه کمبود اعتبار نیست."
                  : "سرویس‌دهنده درخواست این مدل را نپذیرفت؛ تنظیمات مدل و دسترسی سرور باید بررسی شود.";
          return reply({
            error: {
              code: "GISOO_CHAT_UPSTREAM_FAILED",
              message: providerMessage,
              source: "provider_server",
              upstream_status: upstream.status,
              provider_error_code: providerError.code || undefined,
              wallet_refund_completed: walletRefunded,
            },
          }, upstream.status === 402 ? 402 : 502);
        }
        const data = JSON.parse(raw);
        const usage = data?.usage || {};
        const inputTokens = Number(usage.prompt_tokens || usage.input_tokens || 0);
        const outputTokens = Number(usage.completion_tokens || usage.output_tokens || 0);
        const measuredUsd = (inputTokens * inputRate + outputTokens * outputRate) / 1_000_000;
        const actualUsd = measuredUsd > 0 ? measuredUsd : estimateUsd;
        if (reservationId) {
          if (!(actualUsd > 0)) throw new Error("GISOO_USAGE_MISSING");
          const actualToman = Math.max(0, Math.ceil(actualUsd * usdToToman * (1 + markupBps / 10000)));
          const actualCredits = Math.min(reserveCredits, Math.ceil(actualToman * creditsPerToman));
          await serviceFetch("rpc/ema_settle_credits", {
            method: "POST",
            body: JSON.stringify({
              p_reservation_id: reservationId, p_actual_credits: actualCredits, p_charged_toman: actualToman,
              p_provider: "Gisoo", p_input_tokens: inputTokens, p_output_tokens: outputTokens, p_provider_cost_usd: actualUsd,
            }),
          });
          reservationId = null;
        }
        return reply({ ...data, ema_provider: { name: "Gisoo", model: requestedModel }, ema_billing: {
          provider_cost_usd: actualUsd, input_tokens: inputTokens, output_tokens: outputTokens,
          charged_by_ema_wallet: true, super_admin_bypass: false,
        } });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "GISOO_CHAT_FAILED";
        const timedOut = error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError" || /timeout|timed out/i.test(error.message));
        let walletRefunded = reservationId === null;
        if (reservationId) {
          try {
            await serviceFetch("rpc/ema_release_credits", {
              method: "POST",
              body: JSON.stringify({ p_reservation_id: reservationId, p_reason: timedOut ? "gisoo_chat_timeout" : "gisoo_chat_failed" }),
            });
            walletRefunded = true;
            reservationId = null;
          } catch (refundError) {
            walletRefunded = false;
            console.error("EMA failed to release Gisoo chat reservation after request failure", {
              user_id: userId, timed_out: timedOut,
              error: refundError instanceof Error ? refundError.message.slice(0, 180) : "unknown",
            });
          }
        }
        console.error("EMA Gisoo chat failed", {
          user_id: userId, model: requestedModel, timed_out: timedOut,
          detail: detail.slice(0, 220), wallet_refund_completed: walletRefunded,
        });
        if (detail === "GISOO_USAGE_MISSING") {
          return reply({ error: { code: detail, source: "ema_billing", message: "اطلاعات مصرف مدل از سرویس‌دهنده دریافت نشد؛ درخواست نهایی نشد و اعتبار رزروشده بازگردانده شد.", wallet_refund_completed: walletRefunded } }, 502);
        }
        const publicMessage = timedOut
          ? (walletRefunded
            ? "سرویس مدل در مهلت مقرر پاسخ نداد؛ درخواست متوقف شد و اعتبار رزروشده به کیف پول ایما بازگردانده شد."
            : "سرویس مدل در مهلت مقرر پاسخ نداد؛ وضعیت بازگشت اعتبار رزروشده نیاز به بررسی مدیر سیستم دارد.")
          : (walletRefunded
            ? "ارتباط سرور ایما با سرویس‌دهنده برقرار نشد؛ این خطا به‌تنهایی نشانه کمبود اعتبار نیست و اعتبار رزروشده بازگردانده شد."
            : "ارتباط با سرویس‌دهنده ناموفق بود؛ وضعیت بازگشت اعتبار رزروشده نیاز به بررسی مدیر سیستم دارد.");
        return reply({
          error: {
            code: timedOut ? "GISOO_CHAT_PROVIDER_TIMEOUT" : "GISOO_CHAT_PROVIDER_CONNECTION_FAILED",
            source: timedOut ? "provider_timeout" : "provider_connection",
            message: publicMessage,
            wallet_refund_completed: walletRefunded,
          },
        }, timedOut ? 504 : 502);
      }
    }

    const requestedModelId = requestedProvider.startsWith("experiential_model:")
      ? requestedProvider.slice("experiential_model:".length) : "";
    if (!validProviderChoices.has(requestedProvider) &&
        !(requestedModelId && /^[a-zA-Z0-9._:/-]{1,180}$/.test(requestedModelId))) {
      return reply({ error: { code: "INVALID_PROVIDER_SELECTION", message: "موتور انتخاب‌شده معتبر نیست." } }, 400);
    }
    // Direct paid providers stay blocked until their own EMA wallet tariff and reservation path is implemented.

    const paidProviderNames: Record<string, string> = {
      gemini: "Gemini", zai: "Z.ai", netarz: "NetArz", gapgpt: "GapGPT", openrouter: "OpenRouter",
    };
    if (paidProviderNames[requestedProvider] && !superAdminChatAccess) {
      return reply({ error: {
        code: "PROVIDER_REQUIRES_PAID_BILLING",
        message: "تعرفه و کسر اعتبار این موتور هنوز در کیف پول ایما تعریف نشده است؛ برای جلوگیری از استفاده بدون محاسبه هزینه، فعلاً اجرا نمی‌شود. از پلن رایگان ایما یا ابزار پولی دارای تعرفه استفاده کن."
      } }, 402);
    }
    const configuredFreeProviders = aiProviderConfigs().filter((provider) =>
      provider.model && (!containsImage || !!provider.visionModel) &&
      (!provider.experiential || String(provider.model).endsWith(":free")) &&
      ["Cloudflare Workers AI", "Experiential Labs", "Groq"].includes(provider.name)
    );
    const selectedFreeProvider = requestedProvider.startsWith("experiential_")
      ? "Experiential Labs"
      : requestedProvider === "cloudflare" ? "Cloudflare Workers AI"
      : requestedProvider === "groq" ? "Groq" : "";
    const freeProviderPriority = (provider: any) =>
      provider.name === "Cloudflare Workers AI" ? 0
        : provider.name === "Experiential Labs" ? 1
        : provider.name === "Groq" ? 2 : 9;
    const orderedFreeProviders = [...configuredFreeProviders].sort((a, b) =>
      freeProviderPriority(a) - freeProviderPriority(b)
    );
    const candidates = superAdminChatAccess && paidProviderNames[requestedProvider]
      ? aiProviderConfigs().filter((provider) => provider.name === paidProviderNames[requestedProvider])
      : selectedFreeProvider
        ? [
            ...configuredFreeProviders.filter((provider) => provider.name === selectedFreeProvider),
            ...configuredFreeProviders.filter((provider) => provider.name !== selectedFreeProvider),
          ]
        : requestedProvider === "auto" ? orderedFreeProviders : [];
    // OpenRouter is the first automatic free lane so verified NVIDIA Nemotron
    // models can be preferred. The catalog resolver enforces modality and zero-cost
    // eligibility; Groq and Experiential remain independent automatic fallbacks.
    if (requestedProvider === "auto") {
      const openRouterKey = Deno.env.get("OPENROUTER_API_KEY") || "";
      if (openRouterKey) {
        const openRouterFreeProvider = {
          name: "OpenRouter Free",
          key: openRouterKey,
          base: "https://openrouter.ai/api/v1",
          model: "openrouter-free-catalog",
          visionModel: "openrouter-free-catalog",
          imageModel: "",
          speechModel: "",
          openrouterFree: true,
          extraHeaders: {
            "HTTP-Referer": Deno.env.get("OPENROUTER_HTTP_REFERER") || "https://ema.app",
            "X-OpenRouter-Title": "EMA",
          },
        };
        // OpenRouter is deliberately not inserted into the automatic route: Cloudflare is primary and Groq is the fallback.
      }
    }

    // Do not append Z.ai to the free vision fallback: its configured account
    // returned insufficient-balance (HTTP 429) during the latest real request.
    if (!candidates.length) return reply({ error: { code: "FREE_CHAT_NOT_CONFIGURED", message: "کلیدهای سرویس گفت‌وگو روی سرور تنظیم نشده‌اند." } }, 503);

    // Ordinary chat is free: no EMA wallet reservation and no artificial EMA daily cap.
    let freeChatQuotaReserved = false;
    // Groq's free/on-demand tier can have a much smaller TPM budget than the
    // other routes. Keep a compact request copy for Groq only; persisted chat
    // history and the full context sent to later providers remain untouched.
    const compactMessagesForGroq = (messages: any[]) => {
      // Keep the latest prompt AND image_url parts. The old string-only
      // compactor silently dropped multimodal user turns, causing Groq to
      // reject image requests with "No user query found in messages".
      const systems = messages.filter((message: any) => message.role === "system");
      const turns = messages.filter((message: any) => message.role !== "system");
      const compactSystems: any[] = [];
      let systemBudget = 700;
      for (const message of systems) {
        if (systemBudget <= 0) break;
        const raw = typeof message.content === "string" ? message.content : "";
        const kept = raw.slice(0, systemBudget);
        if (kept) compactSystems.push({ role: "system", content: kept });
        systemBudget -= kept.length;
      }
      const compactTurns: any[] = [];
      let turnBudget = 2200;
      for (let index = turns.length - 1; index >= 0 && compactTurns.length < 4; index--) {
        const message = turns[index];
        const content = message?.content;
        if (typeof content === "string") {
          if (!content.trim()) continue;
          const kept = content.length > turnBudget ? content.slice(-turnBudget) : content;
          compactTurns.push({ role: message.role, content: kept });
          turnBudget -= kept.length;
        } else if (Array.isArray(content)) {
          const keptParts: any[] = [];
          for (const part of content) {
            if (part?.type === "image_url" && part.image_url) {
              keptParts.push(part);
            } else if (part?.type === "text" && typeof part.text === "string" && turnBudget > 0) {
              const keptText = part.text.length > turnBudget ? part.text.slice(-turnBudget) : part.text;
              if (keptText.trim()) keptParts.push({ ...part, text: keptText });
              turnBudget -= keptText.length;
            }
          }
          if (keptParts.some((part: any) => part?.type === "image_url") ||
              keptParts.some((part: any) => part?.type === "text" && String(part.text || "").trim())) {
            compactTurns.push({ role: message.role, content: keptParts });
          }
        }
        if (turnBudget <= 0) break;
      }
      return [...compactSystems, ...compactTurns.reverse()];
    };
    const payloadFor = (provider: typeof candidates[number]) => ({
      model: containsImage
        ? provider.visionModel
        : provider.name === "NetArz"
          ? ((!String(body.model || "").trim() || ["default", "gpt-4o-mini"].includes(String(body.model).trim()))
              ? provider.model
              : String(body.model).trim())
          : provider.model,
      messages: provider.name === "Groq" ? compactMessagesForGroq(body.messages) : [
        ...body.messages.filter((message: any) => message?.role === "system"),
        ...body.messages.filter((message: any) => message?.role !== "system"),
      ],
      // Image requests are buffered internally so EMA can detect a model that
      // claims it cannot inspect the image and retry another vision-capable model.
      // The final answer is still returned as SSE when the Android client streams.
      stream: body?.stream === true && !containsImage,
      max_tokens: provider.name === "Groq"
        ? Math.min(384, Math.max(1, Number(body.max_tokens) || 384))
        : Math.min(4096, Math.max(1, Number(body.max_tokens) || 1400)),
      temperature: typeof body.temperature === "number" ? Math.min(1, Math.max(0, body.temperature)) : 0.65,
      ...(provider.name !== "Groq" && Array.isArray(body.tools) && body.tools.length > 0
        ? { tools: body.tools, tool_choice: body.tool_choice === "none" ? "none" : "auto" }
        : {}),
    });

    const resolveExperientialFreeModels = async (
      provider: typeof candidates[number],
      requiresVision: boolean,
    ): Promise<string[]> => {
      const cacheKey = provider.base + "|" + provider.key.slice(-6) + "|" + (requiresVision ? "vision" : "text");
      const cached = experientialFreeModelCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.models;
      const headers = { Authorization: "Bearer " + provider.key, Accept: "application/json" };
      const callableResponse = await fetch(provider.base + "/models", {
        method: "GET", headers, signal: AbortSignal.timeout(12000),
      });
      if (!callableResponse.ok) throw new Error("Experiential_models_http_" + callableResponse.status);
      const callableJson: any = await callableResponse.json();
      const callableIds: string[] = (Array.isArray(callableJson?.data) ? callableJson.data : [])
        .map((item: any) => String(item?.id || "").trim())
        .filter(Boolean);

      // Experiential has two distinct zero-cost lanes:
      // 1) promotional models explicitly exposed as <slug>:free;
      // 2) Free-core models listed in /api/v1/credits. A base slug is safe
      //    only when the account explicitly has continue_on_credits=false.
      // Never send a base slug if the account can continue onto paid credits.
      const freeCoreSlugs = new Set<string>();
      try {
        const creditsResponse = await fetch("https://api.experientiallabs.ai/api/v1/credits", {
          method: "GET", headers, signal: AbortSignal.timeout(12000),
        });
        if (creditsResponse.ok) {
          const creditsJson: any = await creditsResponse.json();
          const freeCore = creditsJson?.data?.plan?.free_core;
          if (freeCore && freeCore.continue_on_credits === false && Array.isArray(freeCore.models)) {
            for (const entry of freeCore.models) {
              const slug = typeof entry === "string" ? entry : String(entry?.slug || entry?.id || "");
              if (slug.trim()) freeCoreSlugs.add(slug.trim());
            }
          }
        } else {
          console.warn("Experiential free-core status unavailable; using explicit :free aliases only.", {
            status: creditsResponse.status,
          });
        }
      } catch {
        console.warn("Experiential free-core status check failed; using explicit :free aliases only.");
      }

      const safeFreeIds = callableIds.filter((id: string) =>
        id.toLowerCase().endsWith(":free") || freeCoreSlugs.has(id)
      );

      let visionSlugs = new Set<string>();
      if (requiresVision) {
        const catalogRows: any[] = [];
        for (let offset = 0, page = 0; page < 4; offset += 500, page++) {
          const catalogResponse = await fetch(
            "https://api.experientiallabs.ai/api/models?limit=500&sort=preferred&offset=" + offset,
            { headers, signal: AbortSignal.timeout(15000) },
          );
          if (!catalogResponse.ok) {
            if (page === 0) throw new Error("Experiential_vision_catalog_http_" + catalogResponse.status);
            break;
          }
          const catalogJson: any = await catalogResponse.json();
          const rows = Array.isArray(catalogJson?.models) ? catalogJson.models : [];
          catalogRows.push(...rows);
          if (!rows.length || catalogRows.length >= Number(catalogJson?.total || 0)) break;
        }
        for (const row of catalogRows) {
          const model = row?.model || row;
          const slug = String(model?.slug || "").trim();
          const modalities = Array.isArray(model?.input_modalities)
            ? model.input_modalities.map((item: unknown) => String(item).toLowerCase())
            : [];
          if (slug && modalities.includes("image")) visionSlugs.add(slug);
        }
      }

      const models: Array<{ id: string; index: number }> = safeFreeIds
        .filter((id: string) => !requiresVision || visionSlugs.has(id.replace(/:free$/i, "")))
        .map((id: string, index: number) => ({ id, index }));
      const rank = (id: string) => {
        if (/gpt-6-luna|luna/i.test(id)) return 0;
        if (/deepseek/i.test(id)) return 1;
        return 2;
      };
      models.sort((a, b) => rank(a.id) - rank(b.id) || a.index - b.index);
      // Luna first, DeepSeek second, then at most one extra free model per request.
      const resolvedModels = models.slice(0, 3).map((item) => item.id);
      experientialFreeModelCache.set(cacheKey, {
        expiresAt: Date.now() + PROVIDER_CATALOG_TTL_MS,
        models: resolvedModels,
      });
      return resolvedModels;
    };


    const resolveOpenRouterFreeModels = async (
      provider: typeof candidates[number],
      requiresVision: boolean,
    ): Promise<string[]> => {
      const cacheKey = provider.base + "|" + provider.key.slice(-6) + "|" + (requiresVision ? "vision" : "text");
      const cached = openrouterFreeModelCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.models;
      const response = await fetch(provider.base + "/models", {
        method: "GET",
        headers: { Authorization: "Bearer " + provider.key, Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("OpenRouter_free_catalog_http_" + response.status);
      const catalog: any = await response.json();
      const rows: any[] = Array.isArray(catalog?.data) ? catalog.data : [];
      const models = rows.filter((item: any) => {
        const id = String(item?.id || "").trim();
        const pricing = item?.pricing || {};
        const modalities = Array.isArray(item?.architecture?.input_modalities)
          ? item.architecture.input_modalities.map((value: unknown) => String(value).toLowerCase())
          : [];
        const promptPrice = Number(pricing.prompt);
        const completionPrice = Number(pricing.completion);
        const imageInputPrice = Number(pricing.image_input || pricing.image_token || pricing.image || 0);
        const imageOutputPrice = Number(pricing.image_output || 0);
        // Some catalogs label tool-only models as free text models. They
        // reject ordinary chat unless a tools array is supplied, so exclude them.
        const toolOnlyModel = /tool.?call|function.?call/i.test(id);
        const isExplicitlyFree = id.toLowerCase().endsWith(":free") &&
          Number.isFinite(promptPrice) && promptPrice === 0 &&
          Number.isFinite(completionPrice) && completionPrice === 0 &&
          (!requiresVision || (
            Number.isFinite(imageInputPrice) && imageInputPrice === 0 &&
            Number.isFinite(imageOutputPrice) && imageOutputPrice === 0
          ));
        return id && isExplicitlyFree && !toolOnlyModel &&
          modalities.includes("text") && (!requiresVision || modalities.includes("image"));
      }).map((item: any) => String(item.id).trim());
      const rank = (id: string) => {
        const value = id.toLowerCase();
        if (requiresVision) {
          if (/nvidia\/nemotron-3\.5-super-vl/.test(value)) return 0;
          if (/nvidia\/nemotron.*(vl|vision|omni)/.test(value)) return 1;
          return 10;
        }
        if (/nvidia\/nemotron-3\.5-lightning/.test(value)) return 0;
        if (/nvidia\/nemotron-3-ultra/.test(value)) return 1;
        if (/nvidia\/nemotron/.test(value)) return 2;
        if (/z-ai\/glm/.test(value)) return 3;
        if (/prime-intellect\/intellect/.test(value)) return 4;
        return 10;
      };
      models.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
      const resolvedModels = models.slice(0, 1);
      openrouterFreeModelCache.set(cacheKey, {
        expiresAt: Date.now() + PROVIDER_CATALOG_TTL_MS,
        models: resolvedModels,
      });
      return resolvedModels;
    };

    const visionModelDeclined = (value: string): boolean =>
      /(?:i\s*(?:cannot|can't|can not|am unable to)\s+(?:see|view|access|analy[sz]e|process)\s+(?:the\s+)?(?:image|picture|photo)|(?:no|there is no)\s+image\s+(?:attached|provided)|image\s+input\s+(?:isn't|is not|isn't currently)\s+supported|unable to (?:view|inspect|analyze) (?:the )?image|نمی‌توانم (?:تصویر|عکس) را (?:ببینم|تحلیل کنم)|امکان (?:مشاهده|تحلیل) (?:تصویر|عکس) را ندارم)/i.test(value);

    let result: any = null;
    let usedProvider = "";
    let usedModel = "";
    let lastFailure = "provider_unavailable";
    let stopFallbacks = false;
    // Bound the entire fallback chain so a dead provider cannot hold the chat open indefinitely.
    const fallbackDeadline = Date.now() + 35000;
    let fallbackAttempts = 0;
    const fallbackSwitches: string[] = [];
    let lastAttemptLabel = "";
    for (const provider of candidates) {
      if (Date.now() >= fallbackDeadline || fallbackAttempts >= 150) break;
      const providerPayload = payloadFor(provider);
      try {
        let modelCandidates = provider.experiential
          ? await resolveExperientialFreeModels(provider, containsImage)
          : provider.openrouterFree
            ? await resolveOpenRouterFreeModels(provider, containsImage)
            : provider.cloudflare
              ? (containsImage
                ? [
                    "@cf/qwen/qwen3.8-27b",
                  ]
                : [
                    "@cf/meta/llama-3.1-8b-instruct-fast",
                    "@cf/zai-org/glm-4.7-flash",
                  ])
              : [String(providerPayload.model || "")].filter(Boolean);
        if (provider.experiential && requestedProvider === "experiential_luna") modelCandidates = modelCandidates.filter((id) => /gpt-6-luna|luna/i.test(id));
        if (provider.experiential && requestedProvider === "experiential_deepseek") modelCandidates = modelCandidates.filter((id) => /deepseek/i.test(id));
        if (provider.experiential && requestedModelId) {
          const selectedFirst = modelCandidates.filter((id) => id === requestedModelId);
          if (selectedFirst.length) {
            modelCandidates = [...selectedFirst, ...modelCandidates.filter((id) => id !== requestedModelId)];
          }
        }
        if (!modelCandidates.length) {
          // Do not overwrite a concrete upstream failure (for example Groq 429)
          // with a secondary "no Experiential model" result from a later lane.
          if (lastFailure === "provider_unavailable") {
            lastFailure = provider.openrouterFree
              ? (containsImage ? "OpenRouter_no_verified_free_vision_model" : "OpenRouter_no_verified_free_text_model")
              : provider.name === "Groq"
                ? "Groq_no_callable_text_model"
                : provider.experiential && containsImage
                  ? "Experiential_no_callable_free_vision_model"
                  : provider.experiential
                    ? "Experiential_no_callable_free_only_model"
                    : "Free_provider_no_compatible_model";
          }
          console.info("EMA skipped free provider because no compatible verified-free model was returned.", {
            modality: containsImage ? "vision" : "text",
            previous_failure: lastFailure,
          });
          continue;
        }

        for (const modelCandidate of modelCandidates) {
          if (Date.now() >= fallbackDeadline || fallbackAttempts >= 150) break;
          fallbackAttempts++;
          const currentAttemptLabel = provider.name + " · " + modelCandidate;
          if (lastAttemptLabel && lastAttemptLabel !== currentAttemptLabel) {
            fallbackSwitches.push("این مدل پاسخ نداد؛ ایما به‌صورت خودکار مدل را به " + currentAttemptLabel + " تغییر داد.");
          }
          lastAttemptLabel = currentAttemptLabel;
          providerPayload.model = modelCandidate;
          const attemptStartedAt = Date.now();
          console.info("EMA free chat attempt started", { provider: provider.name, model: modelCandidate, attempt: fallbackAttempts });
          const providerResponseTimeoutMs = provider.name === "Cloudflare Workers AI" ? 16000 : provider.name === "Groq" ? 8000 : 5000;
          const upstream = await callChatProvider(provider, providerPayload, providerResponseTimeoutMs);
          if (!upstream.ok) {
            const providerText = await upstream.text();
            const providerDetail = providerText.slice(0, 240);
            lastFailure = provider.name + "_http_" + upstream.status;
            const isFreeRoute = provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision;
            // A 413 from a free provider can mean its TPM/context ceiling is lower
            // than this conversation. Do not stop the automatic free chain: try
            // the next verified-free provider/model with the same user request.
            const retryable = upstream.status === 408 || upstream.status === 413 || upstream.status === 425 ||
              upstream.status === 429 || upstream.status >= 500 ||
              (isFreeRoute && [400, 401, 402, 403, 404].includes(upstream.status));
            console.warn(retryable
              ? "EMA free chat provider/model failed; trying the next free route"
              : "EMA chat provider rejected request; paid fallback blocked", {
                provider: provider.name, model: modelCandidate,
                status: upstream.status, detail: providerDetail,
              });
            if (isFreeRoute && retryable) continue;
            if (!retryable) stopFallbacks = true;
            break;
          }
          if (body?.stream === true) {
            let streamBody = upstream.body;
            const upstreamContentType = upstream.headers.get("content-type") || "";
            if (!upstreamContentType.toLowerCase().includes("text/event-stream")) {
              // Some compatible gateways ignore stream=true and return one JSON completion.
              // Normalize that response into SSE so Android still receives incremental events.
              const rawCompletion = await upstream.text();
              let completionJson: any = null;
              try { completionJson = JSON.parse(rawCompletion); } catch { completionJson = null; }
              const completionContent = completionJson?.choices?.[0]?.message?.content;
              const completionText = typeof completionContent === "string"
                ? completionContent
                : Array.isArray(completionContent)
                  ? completionContent.map((part: any) => typeof part?.text === "string" ? part.text : "").join("")
                  : "";
              if (!completionText.trim()) {
                lastFailure = "non_streaming_empty_completion";
                console.warn("EMA provider returned no text for a streaming request; trying the next free model", {
                  provider: provider.name, model: modelCandidate,
                });
                if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
                break;
              }
              const frame1 = "data: " + JSON.stringify({ choices: [{ index: 0, delta: { content: completionText }, finish_reason: null }] }) + "\\n\\n";
              const frame2 = "data: " + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) + "\\n\\n";
              streamBody = new Response(frame1 + frame2 + "data: [DONE]\\n\\n", {
                headers: { "Content-Type": "text/event-stream; charset=utf-8" },
              }).body;
            }
            const upstreamReader = streamBody?.getReader();
            if (!upstreamReader) {
              lastFailure = "empty_stream_body";
              console.warn("EMA provider returned HTTP 200 without a readable stream", { provider: provider.name, model: modelCandidate });
              if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
              break;
            }

            // Do not commit the response to Android until the provider emits a real text token.
            // This lets EMA retry an HTTP-200 stream that is empty, malformed, or stalls before its first token.
            const probeChunks: Uint8Array[] = [];
            const probeDecoder = new TextDecoder();
            let probeRemainder = "";
            let firstTextToken = false;
            let streamEndedBeforeText = false;
            let firstTokenTimedOut = false;
            const inspectSseLine = (line: string): boolean => {
              if (!line.startsWith("data:")) return false;
              const data = line.slice(5).trim();
              if (!data || data === "[DONE]") return false;
              try {
                const packet = JSON.parse(data);
                const choice = packet?.choices?.[0];
                const delta = choice?.delta;
                // Tool-call-only streams are valid first output too. Without this,
                // the first-token probe would discard a Groq function call as empty.
                if (Array.isArray(delta?.tool_calls) && delta.tool_calls.length > 0) return true;
                const value = delta?.content ?? choice?.message?.content;
                const textValue = typeof value === "string"
                  ? value
                  : Array.isArray(value)
                    ? value.map((part: any) => typeof part?.text === "string" ? part.text : "").join("")
                    : "";
                if (textValue.trim()) return true;
                const finishReason = String(choice?.finish_reason || "");
                if (finishReason && finishReason !== "null") streamEndedBeforeText = true;
              } catch {
                // Ignore non-JSON keepalives and continue probing until the first usable token.
              }
              return false;
            };

            while (!firstTextToken && !streamEndedBeforeText && Date.now() < fallbackDeadline) {
              let timer: ReturnType<typeof setTimeout> | undefined;
              const readPromise = upstreamReader.read().then((value) => ({ kind: "read" as const, value }));
              const timeoutPromise = new Promise<{ kind: "timeout" }>((resolve) => {
                const firstTokenWaitMs = provider.cloudflare ? 7000 : provider.apinexFree && /claude-opus-4\.6/i.test(modelCandidate) ? 3500 : 1200;
                timer = setTimeout(() => resolve({ kind: "timeout" }), firstTokenWaitMs);
              });
              const outcome = await Promise.race([readPromise, timeoutPromise]);
              if (timer) clearTimeout(timer);
              if (outcome.kind === "timeout") {
                firstTokenTimedOut = true;
                break;
              }
              if (outcome.value.done) {
                streamEndedBeforeText = true;
                break;
              }
              probeChunks.push(outcome.value.value);
              probeRemainder += probeDecoder.decode(outcome.value.value, { stream: true });
              const lines = probeRemainder.split(/\r?\n/);
              probeRemainder = lines.pop() || "";
              for (const line of lines) {
                if (inspectSseLine(line)) {
                  firstTextToken = true;
                  break;
                }
              }
            }

            if (!firstTextToken && probeRemainder && inspectSseLine(probeRemainder)) firstTextToken = true;
            if (!firstTextToken) {
              await upstreamReader.cancel("Provider produced no usable text before stream handoff").catch(() => undefined);
              lastFailure = firstTokenTimedOut ? "stream_first_token_timeout" : "stream_empty_before_first_token";
              console.warn("EMA provider stream produced no usable first token; trying the next free model", {
                provider: provider.name, model: modelCandidate, timed_out: firstTokenTimedOut,
              });
              if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
              break;
            }

            usedProvider = provider.name;
            usedModel = modelCandidate;
            console.info("EMA free chat provider selected", { provider: usedProvider, model: usedModel, first_token_ms: Date.now() - attemptStartedAt });
            const streamHeaders = {
              ...corsHeaders,
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "Connection": "keep-alive",
              "X-Accel-Buffering": "no",
              "X-EMA-Provider": provider.name,
              "X-EMA-Model": displayModelName(modelCandidate),
            };
            const encoder = new TextEncoder();
            const wrappedStream = new ReadableStream<Uint8Array>({
              async start(controller) {
                for (const message of fallbackSwitches) {
                  controller.enqueue(encoder.encode("data: " + JSON.stringify({ ema_status: { message } }) + "\n\n"));
                }
                controller.enqueue(encoder.encode("data: " + JSON.stringify({
                  ema_provider: { name: usedProvider, model: displayModelName(usedModel) },
                }) + "\n\n"));
                try {
                  for (const chunk of probeChunks) controller.enqueue(chunk);
                  while (true) {
                    const chunk = await upstreamReader.read();
                    if (chunk.done) break;
                    controller.enqueue(chunk.value);
                  }
                  controller.close();
                } catch (error) {
                  controller.error(error);
                }
              },
              cancel(reason) {
                upstreamReader.cancel(reason).catch(() => undefined);
              },
            });
            return new Response(wrappedStream, { status: 200, headers: streamHeaders });
          }
          const providerText = await upstream.text();
          try { result = JSON.parse(providerText); } catch {
            lastFailure = "invalid_json";
            console.warn("EMA chat provider returned invalid JSON", { provider: provider.name, model: modelCandidate });
            if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
            break;
          }
          const firstChoice = result?.choices?.[0];
          const responseContent = firstChoice?.message?.content;
          const hasResponseText = typeof responseContent === "string"
            ? responseContent.trim().length > 0
            : Array.isArray(responseContent)
              ? responseContent.some((part: any) => typeof part?.text === "string" && part.text.trim().length > 0)
              : false;
          const hasToolCalls = Array.isArray(firstChoice?.message?.tool_calls) && firstChoice.message.tool_calls.length > 0;
          if (!Array.isArray(result?.choices) || !result.choices.length || (!hasResponseText && !hasToolCalls)) {
            lastFailure = "empty_choices_or_content";
            console.warn("EMA provider returned an empty completion; trying the next free model", { provider: provider.name, model: modelCandidate });
            if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
            break;
          }
          const responseTextForVision = typeof responseContent === "string"
            ? responseContent
            : Array.isArray(responseContent)
              ? responseContent.map((part: any) => typeof part?.text === "string" ? part.text : "").join("")
              : "";
          if (containsImage && responseTextForVision && visionModelDeclined(responseTextForVision)) {
            lastFailure = "vision_model_declined";
            console.warn("EMA vision model declined image input; trying the next verified-free vision model", {
              provider: provider.name, model: modelCandidate,
            });
            if (provider.apinexFree || provider.experiential || provider.name === "Groq" || provider.name === "Cloudflare Workers AI" || provider.openrouterFree || provider.zaiVision) continue;
            break;
          }
          usedProvider = provider.name;
          usedModel = modelCandidate;
          console.info("EMA free chat provider selected", { provider: usedProvider, model: usedModel, elapsed_ms: Date.now() - attemptStartedAt });
          break;
        }
        if (result || stopFallbacks) break;
      } catch (error) {
        lastFailure = error instanceof Error ? error.message : "network_error";
        console.warn("EMA chat provider unavailable; trying next provider", {
          provider: provider.name, reason: lastFailure,
        });
      }
    }

    if (!result && freeChatQuotaReserved) {
      await serviceFetch("rpc/ema_refund_free_chat_quota", {
        method: "POST",
        body: JSON.stringify({ p_user_id: userId }),
      }).catch((error) => console.error("EMA free chat quota refund failed", error instanceof Error ? error.message : "unknown"));
      freeChatQuotaReserved = false;
    }

    let paidVisionFailure = "";
    const eligibleForAutomaticPaidVision = requestedProvider === "auto" ||
      requestedProvider === "groq" || requestedProvider.startsWith("experiential_");
    if (!result && containsImage && eligibleForAutomaticPaidVision && gisooKey && gisooBaseAllowed) {
      let paidAccess: any = null;
      let paidModel = "";
      try {
        const catalog = await fetchGisooCatalog("chat");
        const models = Array.isArray(catalog?.data) ? catalog.data : [];
        const priceValue = (value: any): number => {
          if (typeof value === "number") return value;
          if (typeof value === "string") return Number(value) || 0;
          if (value && typeof value === "object") return Number(value.per_million || value.usd_per_million || value.price || 0);
          return 0;
        };
        const visionModels = models.map((item: any) => {
          const capabilities = item?.capabilities || {};
          const pricing = item?.pricing || {};
          const inputRate = priceValue(pricing.input_per_million || pricing.text_input_per_million || pricing.input_usd_per_million || pricing.input);
          const outputRate = priceValue(pricing.output_per_million || pricing.output_usd_per_million || pricing.output);
          return { id: String(item?.id || "").trim(), inputRate, outputRate,
            vision: capabilities.vision === true || capabilities.image_input === true ||
              capabilities.input_image === true || capabilities.image === true };
        }).filter((entry: any) => entry.id && entry.vision &&
          entry.inputRate > 0 && entry.outputRate > 0 &&
          entry.inputRate <= 2 && entry.outputRate <= 10);
        const promptJson = JSON.stringify(body.messages);
        const imageCount = Math.max(1, promptJson.split("data:image/").length - 1);
        const safePromptJson = promptJson.replace(new RegExp("data:image/" + "[^;]+;base64,[A-Za-z0-9+/=]+", "g"), "[IMAGE]");
        const estimatedInputTokens = Math.max(1800 * imageCount, Math.ceil(safePromptJson.length / 3) + 1800 * imageCount);
        const maxVisionTokens = Math.min(1200, Math.max(1, Number(body.max_tokens) || 900));
        const costEstimate = (entry: any) =>
          (estimatedInputTokens * entry.inputRate + maxVisionTokens * entry.outputRate) / 1_000_000;
        visionModels.sort((a: any, b: any) => costEstimate(a) - costEstimate(b));
        // Models are sorted by estimated total cost above; always choose the cheapest
        // eligible vision model rather than overriding it with a more expensive preset.
        const selected = visionModels[0];
        if (!selected) throw new Error("GISOO_ECONOMICAL_VISION_MODEL_UNAVAILABLE");
        paidModel = selected.id;
        const estimateUsd = costEstimate(selected);
        paidAccess = await getGisooMediaAccess("gisoo_chat_vision_fallback", paidModel, estimateUsd);
        const upstream = await fetch(gisooBase + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + gisooKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            model: paidModel, messages: body.messages, stream: false,
            max_tokens: maxVisionTokens,
            temperature: typeof body.temperature === "number" ? Math.min(1, Math.max(0, body.temperature)) : 0.4,
          }),
          signal: AbortSignal.timeout(60000),
        });
        const raw = await upstream.text();
        if (!upstream.ok) throw new Error("GISOO_VISION_HTTP_" + upstream.status + ":" + raw.slice(0, 180));
        const paidResult = JSON.parse(raw);
        const paidContent = paidResult?.choices?.[0]?.message?.content;
        const paidText = typeof paidContent === "string" ? paidContent
          : Array.isArray(paidContent) ? paidContent.map((part: any) => typeof part?.text === "string" ? part.text : "").join("") : "";
        if (!paidText.trim()) throw new Error("GISOO_VISION_EMPTY_RESULT");
        const usage = paidResult?.usage || {};
        const inputTokens = Math.max(0, Number(usage.prompt_tokens || usage.input_tokens || estimatedInputTokens));
        const outputTokens = Math.max(0, Number(usage.completion_tokens || usage.output_tokens || maxVisionTokens));
        const actualUsd = (inputTokens * selected.inputRate + outputTokens * selected.outputRate) / 1_000_000;
        await settleGisooReservation(paidAccess, "gisoo_chat_vision_fallback", paidModel, actualUsd, inputTokens, outputTokens);
        result = paidResult;
        usedProvider = "Gisoo";
        usedModel = paidModel;
        console.info("EMA automatic paid vision fallback completed", {
          provider: "Gisoo", model: paidModel, user_id: userId,
          input_tokens: inputTokens, output_tokens: outputTokens,
        });
      } catch (error) {
        paidVisionFailure = error instanceof Error ? error.message.slice(0, 220) : "GISOO_VISION_FALLBACK_FAILED";
        if (paidAccess?.reservationId) {
          await serviceFetch("rpc/ema_release_credits", {
            method: "POST",
            body: JSON.stringify({ p_reservation_id: paidAccess.reservationId, p_reason: "gisoo_chat_vision_fallback_failed" }),
          }).catch((releaseError) => console.error("EMA paid vision fallback reservation release failed",
            releaseError instanceof Error ? releaseError.message.slice(0, 160) : "unknown"));
        }
        console.warn("EMA automatic paid vision fallback unavailable", {
          user_id: userId, model: paidModel || undefined, reason: paidVisionFailure,
        });
      }
    }

    if (!result) {
      if (containsImage && eligibleForAutomaticPaidVision && /INSUFFICIENT_AI_CREDIT|PAID_ACCESS_REQUIRED/.test(paidVisionFailure)) {
        return reply({ error: {
          code: "INSUFFICIENT_AI_CREDIT", source: "ema_wallet",
          message: "مسیرهای رایگان تحلیل تصویر پاسخ ندادند و اعتبار کیف پول ایما برای مدل اقتصادیِ جایگزین کافی نیست؛ لطفاً حساب را شارژ کن.",
        } }, 402);
      }
      console.error("All EMA chat providers failed", { reason: lastFailure, modality: containsImage ? "vision" : "text" });
      const authFailure = /_http_(401|403)$/.test(lastFailure);
      const manualSelection = requestedProvider !== "auto";
      const anyRateLimited = /_http_429$/.test(lastFailure);
      const experientialUnavailable = /Experiential.*_http_503|Experiential_models_http_503/.test(lastFailure);
      const experientialRateLimited = requestedProvider.startsWith("experiential_") && anyRateLimited;
      const experientialNoCallableModel = lastFailure.includes("Experiential_no_callable_free_only_model");
      const publicMessage = containsImage
        ? "در حال حاضر هیچ مسیر رایگانِ سازگار برای تحلیل تصویر پاسخ نداد؛ هیچ هزینه‌ای از کیف پول ایما کسر نشده است."
        : experientialUnavailable
          ? "مسیر Experiential موقتاً در دسترس نیست؛ ایما مسیرهای رایگان دیگر را هم بررسی کرد. کمی بعد دوباره تلاش کن."
          : anyRateLimited
            ? "مسیرهای رایگان فعلاً با محدودیت درخواست روبه‌رو هستند؛ ایما همهٔ مسیرهای مجاز را بررسی کرد و هزینه‌ای از کیف پول EMA کسر نکرد."
            : experientialNoCallableModel
              ? "در حال حاضر مسیر رایگان Experiential مدل قابل‌فراخوانی ندارد؛ مسیرهای رایگان دیگر هم پاسخ ندادند. کمی بعد دوباره تلاش کن."
              : manualSelection
                ? "موتور انتخاب‌شده و مسیرهای رایگان جایگزین پاسخ ندادند؛ هزینه‌ای از کیف پول ایما کسر نشده است."
                : authFailure
                  ? "اتصال یا مجوز یکی از مسیرهای هوش مصنوعی معتبر نیست؛ تنظیم کلید سرور باید بررسی شود."
                  : "همهٔ مسیرهای رایگان هوش مصنوعی ایما بررسی شدند اما در این نوبت پاسخ معتبری ندادند؛ ایما می‌تواند بعداً دوباره تلاش کند.";
      const publicCode = containsImage ? "VISION_MODEL_NOT_AVAILABLE"
        : anyRateLimited ? "FREE_PROVIDERS_RATE_LIMITED"
        : experientialUnavailable ? "EXPERIENTIAL_PROVIDER_UNAVAILABLE"
        : experientialRateLimited ? "EXPERIENTIAL_RATE_LIMITED"
        : experientialNoCallableModel ? "EXPERIENTIAL_MODEL_NOT_CALLABLE"
        : authFailure ? "CHAT_PROVIDER_AUTH_FAILED" : "CHAT_PROVIDERS_UNAVAILABLE";
      return reply({ error: { code: publicCode, message: publicMessage } }, 503);
    }
    console.log("EMA free chat completed", { provider: usedProvider, model: usedModel, user_id: userId });
    const finalProvider = { name: usedProvider, model: displayModelName(usedModel) };
    if (body?.stream === true && containsImage && !Array.isArray(result?.choices?.[0]?.message?.tool_calls)) {
      const content = result?.choices?.[0]?.message?.content;
      const finalText = typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.map((part: any) => typeof part?.text === "string" ? part.text : "").join("")
          : "";
      if (finalText) {
        const encoder = new TextEncoder();
        const frames = [
          "data: " + JSON.stringify({ ema_provider: finalProvider }) + "\n\n",
          "data: " + JSON.stringify({ choices: [{ index: 0, delta: { content: finalText }, finish_reason: null }] }) + "\n\n",
          "data: " + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) + "\n\n",
          "data: [DONE]\\n\\n",
        ].join("");
        return new Response(encoder.encode(frames), {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-EMA-Provider": usedProvider,
            "X-EMA-Model": displayModelName(usedModel),
          },
        });
      }
    }
    return reply({ ...result, ema_provider: finalProvider });

  } catch (error) {
    const code = error instanceof Error ? error.message : "INTERNAL_ERROR";
    const status = code === "ADMIN_REQUIRED" ? 403 : (error as any)?.status || 500;
    const message = code === "ADMIN_REQUIRED" ? "دسترسی مدیر برای این حساب فعال نیست."
      : code === "INVALID_JSON" ? "ساختار درخواست معتبر نیست."
      : "در انجام درخواست خطایی رخ داد؛ دوباره تلاش کن.";
    return reply({ error: { code, message } }, status);
  }
});

// EMA secure gateway: chat + card-to-card billing.
// Provider keys and the Supabase service-role key stay in Edge Function secrets.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });

const jsonBody = async (request: Request) => {
  try { return await request.json(); }
  catch { throw new Error("INVALID_JSON"); }
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const functionMarker = "/smooth-service";
  const functionIndex = pathname.indexOf(functionMarker);
  const route = functionIndex >= 0 ? pathname.slice(functionIndex + functionMarker.length) : pathname;

  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) {
    return reply({ error: { code: "UNAUTHORIZED", message: "برای استفاده از ایما وارد حساب شو." } }, 401);
  }

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return reply({ error: { code: "SERVER_CONFIG_MISSING", message: "پیکربندی امن سرور کامل نیست." } }, 503);
  }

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
  const userId = identity.id as string;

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

  const requireAdmin = async () => {
    const rows = await serviceFetch(`ema_admin_users?select=role&user_id=eq.${userId}&limit=1`);
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("ADMIN_REQUIRED");
    return rows[0].role as string;
  };

  try {
    // Product lens: identify a photographed product using the server-side vision model.
    if (request.method === "POST" && route === "/v1/vision/product") {
      const body = await jsonBody(request);
      const imageData = String(body?.image || "");
      if (!imageData.startsWith("data:image/") || imageData.length > 5_500_000) {
        return reply({ error: { code: "INVALID_PRODUCT_IMAGE", message: "عکس معتبر نیست یا حجم آن زیاد است." } }, 400);
      }
      const providerKey = Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
      const providerBase = (Deno.env.get("CHAT_PRIMARY_BASE_URL") || "https://netarz.ir/api/ai/v1").replace(/\/+$/, "");
      const visionModel = Deno.env.get("CHAT_VISION_MODEL") || "gpt-4o-mini";
      if (!providerKey || !providerBase.startsWith("https://")) {
        return reply({ error: { code: "VISION_NOT_CONFIGURED", message: "سرویس تشخیص تصویر تنظیم نشده است." } }, 503);
      }
      const prompt = "Identify the main commercial product in this photo. Return concise Persian JSON only with keys product_name, brand, model, category, visual_description, search_query, confidence. Do not invent a brand or model; use empty string if uncertain. search_query should be a useful shopping search phrase in Persian and English.";
      const upstream = await fetch(`${providerBase}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${providerKey}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          model: visionModel,
          messages: [{ role: "user", content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageData, detail: "high" } },
          ] }],
          max_tokens: 500,
          temperature: 0.1,
        }),
        signal: AbortSignal.timeout(90000),
      });
      if (!upstream.ok) {
        const detail = (await upstream.text()).slice(0, 500);
        console.error("EMA product vision failed", { status: upstream.status, detail: detail.slice(0, 160) });
        return reply({ error: { code: "VISION_PROVIDER_ERROR", message: `تشخیص تصویر ناموفق بود (HTTP ${upstream.status}).` } }, upstream.status);
      }
      const result = await upstream.json().catch(() => ({}));
      const content = result?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        return reply({ error: { code: "VISION_EMPTY_RESULT", message: "مدل نتوانست محصول را تشخیص دهد." } }, 502);
      }
      return reply({ identification: content });
    }

    // Secure text-to-speech route with primary NetArz and automatic GapGPT fallback.
    if (request.method === "POST" && route === "/v1/audio/speech") {
      const body = await jsonBody(request);
      const input = String(body?.input || "").trim();
      if (!input || input.length > 4096) {
        return reply({ error: { code: "INVALID_SPEECH_INPUT", message: "متن گفتار خالی یا بیش از حد طولانی است." } }, 400);
      }

      const primaryKey = Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
      const primaryBase = (Deno.env.get("CHAT_PRIMARY_BASE_URL") || "https://netarz.ir/api/ai/v1").replace(/\/+$/, "");
      const secondaryKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
      let secondaryBase = Deno.env.get("CHAT_SECONDARY_BASE_URL") || "https://api.gapgpt.app/v1";
      while (secondaryBase.endsWith("/")) secondaryBase = secondaryBase.slice(0, -1);
      const requestedModel = String(body?.model || "gpt-4o-mini-tts");
      const requestedVoice = String(body?.voice || "nova");
      const instructions = String(body?.instructions || "Speak Persian (Farsi) naturally and clearly.");

      const speechProviders = [
        ...(primaryKey && primaryBase.startsWith("https://") ? [{
          name: "NetArz", key: primaryKey, base: primaryBase,
          model: requestedModel, voice: requestedVoice,
        }] : []),
        ...(secondaryKey && secondaryBase.startsWith("https://") ? [{
          name: "GapGPT", key: secondaryKey, base: secondaryBase,
          model: Deno.env.get("CHAT_SECONDARY_TTS_MODEL") || requestedModel,
          voice: Deno.env.get("CHAT_SECONDARY_TTS_VOICE") || requestedVoice,
        }] : []),
      ];
      if (!speechProviders.length) {
        return reply({ error: { code: "SPEECH_GATEWAY_NOT_CONFIGURED", message: "هیچ سرویس ساخت صدایی روی سرور تنظیم نشده است." } }, 503);
      }

      let lastStatus = 502;
      let lastDetail = "";
      for (const provider of speechProviders) {
        try {
          const upstream = await fetch(`${provider.base}/audio/speech`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${provider.key}`,
              "Content-Type": "application/json",
              Accept: "audio/mpeg, application/octet-stream, application/json",
            },
            body: JSON.stringify({
              model: provider.model,
              voice: provider.voice,
              input,
              instructions,
              response_format: "mp3",
            }),
            signal: AbortSignal.timeout(120000),
          });
          if (upstream.ok) {
            console.log("EMA speech generated", { provider: provider.name, status: upstream.status });
            return new Response(await upstream.arrayBuffer(), {
              status: 200,
              headers: {
                ...corsHeaders,
                "Content-Type": upstream.headers.get("Content-Type") || "audio/mpeg",
                "Cache-Control": "no-store",
              },
            });
          }
          lastStatus = upstream.status;
          lastDetail = (await upstream.text()).slice(0, 400);
          console.error("EMA speech provider failed", { provider: provider.name, status: lastStatus, detail: lastDetail.slice(0, 160) });
        } catch (error) {
          lastStatus = 502;
          lastDetail = error instanceof Error ? error.message : "provider request failed";
          console.error("EMA speech provider request failed", { provider: provider.name, detail: lastDetail });
        }
      }
      return reply({
        error: {
          code: "SPEECH_PROVIDERS_UNAVAILABLE",
          message: `ساخت صدا در سرویس‌های اصلی و پشتیبان ناموفق بود (HTTP ${lastStatus}). ${lastDetail.slice(0, 220)}`,
        },
      }, lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502);
    }

    // Explicitly report media/model routes that are not configured rather than returning misleading 404s.
    if (request.method === "GET" && route === "/v1/gisoo/models") {
      const kind = url.searchParams.get("type") || "image";
      return reply({
        data: [],
        type: kind,
        configured: false,
        message: "فهرست مدل‌های GISOO هنوز در درگاه امن وب پیکربندی نشده است.",
      });
    }

    if (request.method === "GET" && route === "/v1/billing/model-prices") {
      const rows = await serviceFetch("ema_pricing_rules?select=model,input_usd_per_million,output_usd_per_million,enabled&enabled=eq.true&order=model.asc");
      const settings = await serviceFetch("ema_billing_settings?select=ai_billing_enabled,usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1");
      return reply({ prices: rows || [], billingEnabled: settings?.[0]?.ai_billing_enabled === true, settings: settings?.[0] || null });
    }

    if (request.method === "POST" && (
      route === "/v1/images/generations" ||
      route === "/v1/ai/paid/chat/completions" ||
      route === "/v1/billing/estimate-chat-model" ||
      route === "/v1/billing/estimate-paid-chat" ||
      route === "/v1/audio/speech/estimate" ||
      route === "/v1/media/music" ||
      route === "/v1/media/videos" ||
      route === "/v1/media/reference-upload" ||
      route === "/v1/media/reference-url"
    )) {
      const settings = await serviceFetch("ema_billing_settings?select=ai_billing_enabled&singleton=eq.true&limit=1");
      if (settings?.[0]?.ai_billing_enabled !== true) {
        return reply({
          error: {
            code: "AI_BILLING_DISABLED",
            message: "این قابلیت به تعرفه فعال و رزرو اعتبار نیاز دارد. در حال حاضر پرداخت هوش مصنوعی در پنل EMA فعال نشده و هیچ هزینه‌ای از کیف پول کسر نشد.",
          },
        }, 503);
      }
      return reply({
        error: {
          code: "FEATURE_PROVIDER_NOT_CONFIGURED",
          message: "تعرفه فعال است، اما اتصال ارائه‌دهنده این قابلیت هنوز در درگاه وب پیکربندی نشده است.",
        },
      }, 503);
    }

    // Read-only provider inventory and capabilities; never expose provider secrets.
    if (request.method === "GET" && route === "/v1/ai/providers") {
      const freeKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
      const freeBase = Deno.env.get("CHAT_SECONDARY_BASE_URL") || "https://api.gapgpt.app/v1";
      const freeModel = Deno.env.get("CHAT_FREE_MODEL") || Deno.env.get("CHAT_SECONDARY_MODEL") || "gpt-4o-mini";
      const configuredModels = (Deno.env.get("CHAT_FREE_MODELS") || "").split(",").map((value) => value.trim()).filter(Boolean);
      const allowedModels = Array.from(new Set([freeModel, ...configuredModels]));
      const primaryKey = Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
      const primaryBase = Deno.env.get("CHAT_PRIMARY_BASE_URL") || "https://netarz.ir/api/ai/v1";
      return reply({
        chat: freeKey && freeBase.startsWith("https://") ? allowedModels.map((model) => ({ id: "auto", model, role: "free", enabled: true })) : [],
        image: primaryKey && primaryBase.startsWith("https://") ? [{ id: "image_gateway", model: Deno.env.get("CHAT_IMAGE_MODEL") || "gpt-image-1-mini", enabled: false, note: "قیمت‌گذاری و رزرو اعتبار هنوز تنظیم نشده است." }] : [],
        speech: Boolean(primaryKey || freeKey),
      });
    }

    if (request.method === "GET" && route === "/v1/ai/capabilities") {
      const freeKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
      const primaryKey = Deno.env.get("CHAT_PRIMARY_API_KEY") || Deno.env.get("Netarz") || "";
      return reply({
        chat: Boolean(freeKey),
        webSearch: true,
        memorySync: true,
        productVision: Boolean(primaryKey),
        imageGeneration: false,
        liveConversation: false,
        videoGeneration: false,
        musicGeneration: false,
        reason: "قابلیت‌های پولی فقط پس از تنظیم تعرفه و مسیر رزرو اعتبار فعال می‌شوند.",
      });
    }

    if (request.method === "POST" && route === "/v1/search/web") {
      const body = await jsonBody(request);
      const query = String(body?.query || "").trim().slice(0, 500);
      const count = Math.min(10, Math.max(1, Number(body?.count) || 8));
      if (!query) return reply({ error: { code: "EMPTY_SEARCH_QUERY", message: "عبارت جست‌وجو را وارد کن." } }, 400);
      const searchUrl = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query);
      const upstream = await fetch(searchUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "fa,en;q=0.8",
        },
        signal: AbortSignal.timeout(22000),
      }).catch(() => null);
      if (!upstream?.ok) return reply({ error: { code: "WEB_SEARCH_UNAVAILABLE", message: "موتور جست‌وجوی وب موقتاً پاسخگو نیست." } }, 503);
      const html = await upstream.text();
      const decode = (value: string) => value
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
        .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
        .replace(/\s+/g, " ").trim();
      const results: Array<{ title: string; url: string; snippet: string }> = [];
      const anchors = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
      let match: RegExpExecArray | null;
      while ((match = anchors.exec(html)) !== null && results.length < count) {
        const attrs = match[1];
        if (!/class=["'][^"']*result__a/i.test(attrs)) continue;
        const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
        if (!hrefMatch) continue;
        let target = decode(hrefMatch[1]);
        try {
          if (target.startsWith("//")) target = "https:" + target;
          const parsed = new URL(target);
          const redirect = parsed.searchParams.get("uddg");
          if (redirect) target = redirect;
        } catch { continue; }
        if (!target.startsWith("https://") || target.includes("duckduckgo.com/l/?")) continue;
        const title = decode(match[2]);
        if (!title) continue;
        const tail = html.slice(anchors.lastIndex, anchors.lastIndex + 1800);
        const snippetMatch = tail.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
        const snippet = snippetMatch ? decode(snippetMatch[1]).slice(0, 700) : "";
        if (!results.some(x => x.url === target)) results.push({ title, url: target, snippet });
      }
      return reply({ query, results });
    }

    // Account profile, explicit memory items and cross-device web workspace data.
    if (route === "/v1/memory/profile" && request.method === "GET") {
      const rows = await serviceFetch(`ema_profiles?select=user_id,email,phone,display_name,preferences,memory_sync_enabled&user_id=eq.${userId}&limit=1`);
      const profile = rows?.[0] || null;
      return reply({ profile: profile ? {
        user_id: profile.user_id, email: profile.email, phone: profile.phone,
        display_name: profile.display_name, preferences: profile.preferences || {},
        memory_sync_enabled: profile.memory_sync_enabled !== false,
      } : null });
    }

    if (route === "/v1/memory/profile" && request.method === "PATCH") {
      const body = await jsonBody(request);
      const current = await serviceFetch(`ema_profiles?select=preferences,display_name,phone,memory_sync_enabled&user_id=eq.${userId}&limit=1`);
      const existing = current?.[0] || {};
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body?.preferences && typeof body.preferences === "object" && !Array.isArray(body.preferences)) {
        const merged = { ...(existing.preferences || {}), ...body.preferences };
        if (JSON.stringify(merged).length > 500_000) return reply({ error: { code: "PROFILE_TOO_LARGE", message: "اطلاعات فضای شخصی بیش از حد مجاز است." } }, 413);
        patch.preferences = merged;
      }
      if (typeof body?.display_name === "string" || typeof body?.displayName === "string") patch.display_name = String(body.display_name ?? body.displayName).trim().slice(0, 100);
      if (typeof body?.phone === "string") patch.phone = body.phone.trim().slice(0, 32);
      if (typeof body?.memory_sync_enabled === "boolean" || typeof body?.memorySyncEnabled === "boolean") patch.memory_sync_enabled = body.memory_sync_enabled ?? body.memorySyncEnabled;
      const rows = await serviceFetch(`ema_profiles?user_id=eq.${userId}&select=user_id,preferences,display_name,phone,memory_sync_enabled`, {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(patch),
      });
      return reply({ profile: rows?.[0] || null });
    }

    if (route === "/v1/workspace/data" && request.method === "GET") {
      const rows = await serviceFetch(`ema_profiles?select=preferences,memory_sync_enabled&user_id=eq.${userId}&limit=1`);
      const profile = rows?.[0] || {};
      return reply({ data: profile.preferences?.web_workspace || {}, syncEnabled: profile.memory_sync_enabled !== false });
    }

    if (route === "/v1/workspace/data" && request.method === "PUT") {
      const body = await jsonBody(request);
      if (!body?.data || typeof body.data !== "object" || Array.isArray(body.data)) {
        return reply({ error: { code: "INVALID_WORKSPACE_DATA", message: "ساختار اطلاعات فضای کاری معتبر نیست." } }, 400);
      }
      if (JSON.stringify(body.data).length > 500_000) return reply({ error: { code: "WORKSPACE_TOO_LARGE", message: "حجم اطلاعات فضای کاری بیش از حد مجاز است." } }, 413);
      const current = await serviceFetch(`ema_profiles?select=preferences,memory_sync_enabled&user_id=eq.${userId}&limit=1`);
      const profile = current?.[0] || {};
      if (profile.memory_sync_enabled === false) return reply({ error: { code: "SYNC_DISABLED", message: "همگام‌سازی فضای شخصی در تنظیمات حساب خاموش است." } }, 409);
      const preferences = { ...(profile.preferences || {}), web_workspace: body.data };
      const rows = await serviceFetch(`ema_profiles?user_id=eq.${userId}&select=user_id`, {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ preferences, updated_at: new Date().toISOString() }),
      });
      return reply({ ok: true, saved: Array.isArray(rows) && rows.length > 0 });
    }

    if (route === "/v1/memory/items" && request.method === "GET") {
      const rows = await serviceFetch(`ema_memory_items?select=id,memory_type,content,normalized_key,confidence,source,sensitivity,pinned,last_used_at,created_at,updated_at&user_id=eq.${userId}&order=pinned.desc,updated_at.desc&limit=200`);
      return reply({ items: rows || [] });
    }

    if (route === "/v1/memory/items" && request.method === "POST") {
      const body = await jsonBody(request);
      const content = String(body?.content || "").trim();
      const allowedTypes = ["preference", "fact", "project", "decision", "note", "correction"];
      const allowedSources = ["user_explicit", "user_correction", "assistant_suggested", "imported"];
      const memoryType = allowedTypes.includes(body?.memoryType) ? body.memoryType : "note";
      const source = allowedSources.includes(body?.source) ? body.source : "user_explicit";
      if (!content || content.length > 4000) return reply({ error: { code: "INVALID_MEMORY", message: "متن حافظه باید بین ۱ تا ۴۰۰۰ نویسه باشد." } }, 400);
      const inserted = await serviceFetch("ema_memory_items?select=id,memory_type,content,confidence,source,sensitivity,pinned,created_at,updated_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId, content, memory_type: memoryType, source,
          normalized_key: String(body?.normalizedKey || "").trim().slice(0, 180),
          confidence: Math.min(1, Math.max(0, Number(body?.confidence ?? 0.8))),
          sensitivity: body?.sensitivity === "sensitive" ? "sensitive" : "normal",
          pinned: body?.pinned === true,
        }),
      });
      return reply({ item: inserted?.[0] || null }, 201);
    }

    const memoryDeleteMatch = route.match(/^\/v1\/memory\/items\/([0-9a-f-]{36})$/i);
    if (request.method === "DELETE" && memoryDeleteMatch) {
      const deleted = await serviceFetch(`ema_memory_items?id=eq.${memoryDeleteMatch[1]}&user_id=eq.${userId}&select=id`, {
        method: "DELETE", headers: { Prefer: "return=representation" },
      });
      if (!deleted?.length) return reply({ error: { code: "MEMORY_NOT_FOUND", message: "یادداشت پیدا نشد." } }, 404);
      return reply({ ok: true, id: memoryDeleteMatch[1] });
    }

    // Account-owned support tickets and replies.
    if (route === "/v1/support/tickets" && request.method === "GET") {
      const rows = await serviceFetch(`ema_support_tickets?select=id,subject,category,status,created_at,updated_at&user_id=eq.${userId}&order=updated_at.desc&limit=100`);
      return reply({ tickets: rows || [] });
    }

    if (route === "/v1/support/tickets" && request.method === "POST") {
      const body = await jsonBody(request);
      const subject = String(body?.subject || "").trim().slice(0, 140);
      const message = String(body?.message || "").trim().slice(0, 6000);
      const categories = ["general", "account", "billing", "technical", "bug", "suggestion"];
      const category = categories.includes(body?.category) ? body.category : "general";
      if (subject.length < 3 || message.length < 1) return reply({ error: { code: "INVALID_SUPPORT_TICKET", message: "عنوان و متن پیام را کامل وارد کن." } }, 400);
      const inserted = await serviceFetch("ema_support_tickets?select=id,subject,category,status,created_at,updated_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ user_id: userId, subject, category }),
      });
      const ticket = inserted?.[0];
      if (!ticket?.id) return reply({ error: { code: "SUPPORT_TICKET_CREATE_FAILED", message: "ثبت درخواست پشتیبانی انجام نشد." } }, 502);
      await serviceFetch("ema_support_messages", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ ticket_id: ticket.id, sender_user_id: userId, sender_role: "user", body: message }),
      });
      return reply({ ticket }, 201);
    }

    const supportTicketMatch = route.match(/^\/v1\/support\/tickets\/([0-9a-f-]{36})$/i);
    if (supportTicketMatch && request.method === "GET") {
      const ticketId = supportTicketMatch[1];
      const tickets = await serviceFetch(`ema_support_tickets?select=id,subject,category,status,created_at,updated_at&user_id=eq.${userId}&id=eq.${ticketId}&limit=1`);
      if (!tickets?.length) return reply({ error: { code: "SUPPORT_TICKET_NOT_FOUND", message: "درخواست پشتیبانی پیدا نشد." } }, 404);
      const messages = await serviceFetch(`ema_support_messages?select=id,sender_user_id,sender_role,body,created_at&ticket_id=eq.${ticketId}&order=created_at.asc&limit=200`);
      return reply({ ticket: tickets[0], messages: messages || [] });
    }

    const supportMessageMatch = route.match(/^\/v1\/support\/tickets\/([0-9a-f-]{36})\/messages$/i);
    if (supportMessageMatch && request.method === "POST") {
      const ticketId = supportMessageMatch[1];
      const body = await jsonBody(request);
      const message = String(body?.body || "").trim().slice(0, 6000);
      if (!message) return reply({ error: { code: "EMPTY_SUPPORT_MESSAGE", message: "متن پیام خالی است." } }, 400);
      const tickets = await serviceFetch(`ema_support_tickets?select=id,status&user_id=eq.${userId}&id=eq.${ticketId}&limit=1`);
      if (!tickets?.length || tickets[0].status === "closed") return reply({ error: { code: "SUPPORT_TICKET_CLOSED", message: "درخواست پیدا نشد یا بسته شده است." } }, 404);
      const inserted = await serviceFetch("ema_support_messages?select=id,sender_user_id,sender_role,body,created_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ ticket_id: ticketId, sender_user_id: userId, sender_role: "user", body: message }),
      });
      await serviceFetch(`ema_support_tickets?id=eq.${ticketId}&user_id=eq.${userId}`, {
        method: "PATCH", body: JSON.stringify({ updated_at: new Date().toISOString() }),
      });
      return reply({ message: inserted?.[0] || null }, 201);
    }

    if (route === "/v1/memory/learning-events" && request.method === "GET") {
      const events = await serviceFetch(`ema_learning_events?select=id,event_type,summary,status,created_at,reviewed_at&user_id=eq.${userId}&order=created_at.desc&limit=100`);
      return reply({ events: events || [] });
    }

    if (route === "/v1/memory/learning-events" && request.method === "POST") {
      const body = await jsonBody(request);
      const types = ["correction", "preference_signal", "task_outcome", "memory_review", "user_feedback"];
      const eventType = types.includes(body?.eventType) ? body.eventType : "";
      const summary = String(body?.summary || "").trim().slice(0, 1800);
      if (!eventType || !summary) return reply({ error: { code: "INVALID_LEARNING_EVENT", message: "نوع و شرح رویداد یادگیری معتبر نیست." } }, 400);
      const rows = await serviceFetch("ema_learning_events?select=id,event_type,summary,status,created_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ user_id: userId, event_type: eventType, summary, status: "pending" }),
      });
      return reply({ event: rows?.[0] || null }, 201);
    }

    // Billing routes are served by this same function so Android can use one secure gateway URL.
    if (route.startsWith("/v1/billing/")) {
      if (request.method === "GET" && route === "/v1/billing/catalog") {
        const [wallets, plans, subscriptions, settings, admins] = await Promise.all([
          serviceFetch(`ema_wallets?select=balance_toman&user_id=eq.${userId}&limit=1`),
          serviceFetch("ema_plans?select=id,name,duration_days,price_toman,ai_credit_percent&enabled=eq.true&order=sort_order.asc"),
          serviceFetch(`ema_subscriptions?select=plan_id,ends_at,ema_plans(name)&user_id=eq.${userId}&ends_at=gt.${new Date().toISOString()}&order=ends_at.desc&limit=1`),
          serviceFetch("ema_payment_settings?select=instructions,min_topup_toman,max_topup_toman&singleton=eq.true&limit=1"),
          serviceFetch(`ema_admin_users?select=user_id&user_id=eq.${userId}&limit=1`),
        ]);
        const setting = settings?.[0] || {};
        const active = subscriptions?.[0] || null;
        return reply({
          balanceToman: Number(wallets?.[0]?.balance_toman || 0),
          plans: plans || [],
          subscription: active ? { plan_name: active.ema_plans?.name || active.plan_id, ends_at: active.ends_at } : null,
          payment: {
            instructions: setting.instructions || "",
            minTopupToman: Number(setting.min_topup_toman || 100000),
            maxTopupToman: Number(setting.max_topup_toman || 50000000),
          },
          isAdmin: Array.isArray(admins) && admins.length > 0,
        });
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

        let amount = 0;
        let planId: string | null = null;
        if (purpose === "wallet_topup") {
          const settings = await serviceFetch("ema_payment_settings?select=min_topup_toman,max_topup_toman&singleton=eq.true&limit=1");
          const value = Number(body.amountToman);
          const min = Number(settings?.[0]?.min_topup_toman || 100000);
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

      const receiptMatch = route.match(/^\/v1\/billing\/orders\/([0-9a-f-]{36})\/receipt$/i);
      if (request.method === "POST" && receiptMatch) {
        const body = await jsonBody(request);
        const reference = String(body?.receiptReference || "").trim();
        if (reference.length < 3 || reference.length > 160) {
          return reply({ error: { code: "INVALID_RECEIPT_REFERENCE", message: "شماره پیگیری معتبر نیست." } }, 400);
        }
        const rows = await serviceFetch(
          `ema_payment_orders?id=eq.${receiptMatch[1]}&user_id=eq.${userId}&status=eq.pending&select=id,status`,
          { method: "PATCH", headers: { Prefer: "return=representation" },
            body: JSON.stringify({ status: "receipt_submitted", payment_reference: reference, receipt_note: reference, receipt_submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }) },
        );
        if (!rows?.length) return reply({ error: { code: "ORDER_NOT_RECEIVABLE", message: "سفارش پیدا نشد یا قبلاً رسید آن ثبت شده است." } }, 409);
        return reply({ ok: true, order: rows[0] });
      }

      if (route === "/v1/billing/admin/orders" && request.method === "GET") {
        await requireAdmin();
        const rows = await serviceFetch("ema_payment_orders?select=id,user_id,amount_toman,order_type,plan_id,status,payment_reference,receipt_note,receipt_submitted_at,created_at&status=eq.receipt_submitted&order=created_at.asc&limit=100");
        return reply({ orders: rows || [] });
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
        return reply(result);
      }

      return reply({ error: { code: "NOT_FOUND", message: "مسیر پرداخت پیدا نشد." } }, 404);
    }

    // Free chat uses GapGPT only; NetArz is reserved for paid features.
    if (request.method !== "POST" || !route.endsWith("/chat/completions")) return reply({ error: { code: "NOT_FOUND", message: "مسیر درخواست معتبر نیست." } }, 404);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 1_500_000) return reply({ error: { code: "REQUEST_TOO_LARGE", message: "حجم درخواست بیش از حد مجاز است." } }, 413);
    let body: any;
    try { body = JSON.parse(raw); } catch { return reply({ error: { code: "INVALID_JSON", message: "ساختار درخواست معتبر نیست." } }, 400); }
    if (!Array.isArray(body?.messages) || body.messages.length < 1 || body.messages.length > 30) return reply({ error: { code: "INVALID_REQUEST", message: "ساختار گفتگو معتبر نیست." } }, 400);
    if (JSON.stringify(body.messages).includes("data:image/")) return reply({ error: { code: "IMAGE_NOT_ENABLED", message: "تحلیل تصویر هنوز در درگاه امن فعال نشده است." } }, 503);

    const freeKey = Deno.env.get("CHAT_SECONDARY_API_KEY") || Deno.env.get("CHAT_SECONDARY_APLIKEY") || "";
    let freeBase = Deno.env.get("CHAT_SECONDARY_BASE_URL") || "https://api.gapgpt.app/v1";
    while (freeBase.endsWith("/")) freeBase = freeBase.slice(0, -1);
    const freeModel = Deno.env.get("CHAT_FREE_MODEL") || Deno.env.get("CHAT_SECONDARY_MODEL") || "gpt-4o-mini";
    const configuredModels = (Deno.env.get("CHAT_FREE_MODELS") || "").split(",").map((value) => value.trim()).filter(Boolean);
    const allowedModels = Array.from(new Set([freeModel, ...configuredModels]));
    const requestedModel = String(body?.model || freeModel).trim();
    if (!allowedModels.includes(requestedModel)) return reply({ error: { code: "CHAT_MODEL_NOT_AVAILABLE", message: "مدل انتخاب‌شده در حال حاضر برای حساب EMA فعال نیست." } }, 400);
    if (!freeKey || !freeBase.startsWith("https://")) return reply({ error: { code: "FREE_CHAT_NOT_CONFIGURED", message: "سرویس چت رایگان هنوز روی سرور تنظیم نشده است." } }, 503);

    const quotaDate = new Date().toISOString().slice(0, 10);
    const quotaResponse = await fetch(supabaseUrl + "/rest/v1/rpc/ema_consume_chat_quota", {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_user_id: userId, p_daily_limit: 50 }),
      signal: AbortSignal.timeout(12000),
    }).catch((error) => { console.error("EMA chat quota check failed", error instanceof Error ? error.message : "network error"); return null; });
    if (!quotaResponse?.ok) return reply({ error: { code: "QUOTA_SERVICE_UNAVAILABLE", message: "سرویس سهمیه چت آماده نیست؛ migration سهمیه را اجرا کن." } }, 503);
    if (await quotaResponse.json().catch(() => null) !== true) return reply({ error: { code: "DAILY_FREE_LIMIT_REACHED", message: "سهمیه رایگان امروز تمام شده است؛ فردا دوباره امتحان کن." } }, 429);

    const refundFreeQuota = async () => {
      const response = await fetch(supabaseUrl + "/rest/v1/rpc/ema_refund_chat_quota", {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_user_id: userId, p_usage_date: quotaDate }),
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (!response?.ok) console.error("EMA failed to refund free chat quota after provider error");
    };

    const payload = { model: requestedModel, messages: body.messages, stream: false, max_tokens: Math.min(1200, Math.max(1, Number(body.max_tokens) || 1200)), temperature: typeof body.temperature === "number" ? Math.min(1, Math.max(0, body.temperature)) : 0.7 };
    let upstream: Response;
    try {
      upstream = await fetch(freeBase + "/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + freeKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      await refundFreeQuota();
      console.error("EMA GapGPT free chat request failed", error instanceof Error ? error.message : "network error");
      return reply({ error: { code: "FREE_CHAT_PROVIDER_UNAVAILABLE", message: "سرویس چت رایگان موقتاً پاسخگو نیست؛ کمی بعد دوباره تلاش کن." } }, 503);
    }
    const providerText = await upstream.text();
    if (!upstream.ok) {
      await refundFreeQuota();
      console.error("EMA GapGPT free chat returned an error", { status: upstream.status, detail: providerText.slice(0, 180) });
      return reply({ error: { code: "FREE_CHAT_PROVIDER_ERROR", message: "سرویس چت رایگان نتوانست پاسخ بدهد؛ کمی بعد دوباره تلاش کن." } }, 503);
    }
    let result: any;
    try { result = JSON.parse(providerText); } catch {
      await refundFreeQuota();
      return reply({ error: { code: "FREE_CHAT_INVALID_RESPONSE", message: "پاسخ سرویس چت معتبر نبود؛ دوباره تلاش کن." } }, 502);
    }
    if (!Array.isArray(result?.choices) || !result.choices.length) {
      await refundFreeQuota();
      return reply({ error: { code: "FREE_CHAT_EMPTY_RESPONSE", message: "پاسخی از سرویس چت دریافت نشد؛ دوباره تلاش کن." } }, 502);
    }
    return reply(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "INTERNAL_ERROR";
    const status = code === "ADMIN_REQUIRED" ? 403 : (error as any)?.status || 500;
    const message = code === "ADMIN_REQUIRED" ? "دسترسی مدیر برای این حساب فعال نیست."
      : code === "INVALID_JSON" ? "ساختار درخواست معتبر نیست."
      : "در انجام درخواست خطایی رخ داد؛ دوباره تلاش کن.";
    return reply({ error: { code, message } }, status);
  }
});

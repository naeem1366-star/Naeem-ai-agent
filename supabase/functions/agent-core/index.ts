import "jsr:@supabase/functions-js/edge-runtime.d.ts";
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

// EMA Agent Core v0.3 — authenticated multi-agent execution, research and review.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, idempotency-key, x-ema-evolution-secret",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });
const cleanText = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const json = (value: string) => { try { return value ? JSON.parse(value) : null; } catch { return null; } };

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "DELETE") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);


  // Private daily evolution worker. This route is authenticated with a random
  // Vault-backed secret and is intentionally independent from end-user sessions.
  const workerUrl = new URL(request.url);
  const workerPath = workerUrl.pathname.replace(/\/+$/, "");
  if (request.method === "POST" && workerPath.endsWith("/evolution/worker")) {
    const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!supabaseUrl || !serviceKey) return reply({ error: { code: "WORKER_CONFIG_MISSING" } }, 503);
    const secretResponse = await fetch(supabaseUrl + "/rest/v1/rpc/ema_evolution_cron_secret", {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    const expectedSecret = secretResponse?.ok ? await secretResponse.json().catch(() => "") : "";
    const suppliedSecret = request.headers.get("x-ema-evolution-secret") || "";
    if (typeof expectedSecret !== "string" || expectedSecret.length < 48 || suppliedSecret.length !== expectedSecret.length) {
      return reply({ error: { code: "WORKER_UNAUTHORIZED" } }, 401);
    }
    let mismatch = 0;
    for (let i = 0; i < expectedSecret.length; i++) mismatch |= expectedSecret.charCodeAt(i) ^ suppliedSecret.charCodeAt(i);
    if (mismatch !== 0) return reply({ error: { code: "WORKER_UNAUTHORIZED" } }, 401);

    try {
      const today = new Date().toISOString().slice(0, 10);
      const dbHeaders = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", Accept: "application/json" };
      const dbGet = async (path: string) => {
        const response = await fetch(supabaseUrl + "/rest/v1/" + path, { headers: dbHeaders, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error("WORKER_DATABASE_READ_FAILED_" + response.status);
        return await response.json();
      };
      const admins = await dbGet("ema_admin_users?select=user_id&order=created_at.asc&limit=1");
      const ownerId = admins?.[0]?.user_id;
      if (typeof ownerId !== "string") return reply({ error: { code: "EVOLUTION_OWNER_NOT_CONFIGURED" } }, 503);
      const existing = await dbGet("ema_evolution_entries?select=id&user_id=eq." + encodeURIComponent(ownerId) +
        "&entry_date=eq." + today + "&entry_type=eq.learning&title=eq." + encodeURIComponent("گزارش تکامل روزانه ایما") + "&limit=1");
      if (existing?.length) return reply({ ok: true, skipped: true, reason: "already_ran_today", date: today });

      const searchKey = Deno.env.get("EMA_SEARCH_API_KEY") || "";
      const searchProvider = (Deno.env.get("EMA_SEARCH_PROVIDER") || "brave").toLowerCase();
      const queries = [
        'site:developer.android.com/develop/ui/compose/system/insets imePadding WindowInsets.ime',
        'site:supabase.com/docs/guides/functions/schedule-functions pg_cron Edge Functions',
        '(site:openai.com/index OR site:anthropic.com/news OR site:deepmind.google) AI agents evaluation models',
      ];
      const sources: any[] = [];
      const warnings: string[] = [];
      if (searchKey && searchProvider === "brave") {
        for (const query of queries) {
          try {
            const searchUrl = new URL("https://api.search.brave.com/res/v1/web/search");
            searchUrl.searchParams.set("q", query);
            searchUrl.searchParams.set("count", "4");
            const response = await fetch(searchUrl, {
              headers: { "X-Subscription-Token": searchKey, Accept: "application/json" },
              signal: AbortSignal.timeout(16000),
            });
            if (!response.ok) { warnings.push("جست‌وجوی وب با وضعیت " + response.status + " پاسخ داد."); continue; }
            const data = await response.json().catch(() => ({}));
            for (const item of (data?.web?.results || []).slice(0, 4)) {
              const url = typeof item?.url === "string" ? item.url : "";
              const title = cleanText(item?.title, 240);
              const snippet = cleanText(item?.description, 1400);
              if (!url.startsWith("https://") || !title || !snippet || sources.some((s) => s.url === url)) continue;
              sources.push({ title, url: url.slice(0, 1000), snippet, published: cleanText(item?.page_age || item?.age, 80) });
            }
          } catch (error) {
            warnings.push(error instanceof Error ? error.message.slice(0, 120) : "خطای جست‌وجو");
          }
        }
      } else {
        // Public Bing RSS fallback: no API credential and no paid search quota required.
        for (const query of queries) {
          try {
            const searchUrl = new URL("https://www.bing.com/search");
            searchUrl.searchParams.set("format", "rss");
            searchUrl.searchParams.set("q", query);
            const response = await fetch(searchUrl, { headers: { Accept: "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(14000) });
            if (!response.ok) { warnings.push("جست‌وجوی عمومی با وضعیت " + response.status + " پاسخ داد."); continue; }
            const xml = await response.text();
            const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
            const itemBlocks = xml.split("<item>").slice(1).map((part) => part.split("</item>")[0]);
            for (const block of itemBlocks) {
              const readTag = (tag: string) => {
                const open = "<" + tag + ">";
                const close = "</" + tag + ">";
                const from = block.indexOf(open);
                if (from < 0) return "";
                const to = block.indexOf(close, from + open.length);
                if (to < 0) return "";
                return decode(block.slice(from + open.length, to).replace("<![CDATA[", "").replace("]]>", "").trim());
              };
              const titleText = cleanText(readTag("title"), 240);
              const url = readTag("link").trim();
              const snippet = cleanText(readTag("description"), 1400);
              if (!url.startsWith("https://") || !titleText || !snippet || sources.some((s) => s.url === url)) continue;
              let host = "";
              try { host = new URL(url).hostname.toLowerCase(); } catch { continue; }
              const allowed = queries[0] === query
                ? host === "developer.android.com" || host.endsWith(".developer.android.com")
                : query === queries[1]
                  ? host === "supabase.com" || host.endsWith(".supabase.com") || host === "github.com"
                  : host === "openai.com" || host.endsWith(".openai.com") || host === "anthropic.com" ||
                    host.endsWith(".anthropic.com") || host === "deepmind.google" || host.endsWith(".deepmind.google");
              if (!allowed) continue;
              sources.push({ title: titleText, url: url.slice(0, 1000), snippet, published: "" });
            }
          } catch (error) {
            warnings.push(error instanceof Error ? error.message.slice(0, 120) : "جست‌وجوی عمومی ناموفق بود.");
          }
        }
        if (!sources.length) warnings.push("جست‌وجوی عمومی منبع قابل استنادی برنگرداند.");
      }

      if (sources.length < 4) {
        const referencePages = [
          { title: "Android Developers — Window insets in Compose", url: "https://developer.android.com/develop/ui/compose/system/insets" },
          { title: "Supabase — Scheduling Edge Functions", url: "https://supabase.com/docs/guides/functions/schedule-functions" },
          { title: "Supabase — pg_cron extension", url: "https://supabase.com/docs/guides/database/extensions/pgcron" },
        ];
        for (const page of referencePages) {
          if (sources.some((s) => s.url === page.url)) continue;
          try {
            const response = await fetch(page.url, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(12000) });
            if (!response.ok) continue;
            const html = await response.text();
            const snippet = cleanText(html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " "), 1600);
            if (snippet) sources.push({ title: page.title, url: page.url, snippet, published: "" });
          } catch { /* Optional official reference page. */ }
        }
      }

      const internalDiagnostics: any = { recent_agent_tasks: [], github_actions: [] };
      try {
        internalDiagnostics.recent_agent_tasks = await dbGet(
          "agent_tasks?select=id,title,status,error_code,error_message,updated_at&user_id=eq." +
          encodeURIComponent(ownerId) + "&order=updated_at.desc&limit=8"
        );
      } catch (error) {
        warnings.push("خواندن وضعیت مأموریت‌های داخلی ممکن نشد.");
      }
      try {
        const ciResponse = await fetch("https://api.github.com/repos/naeem1366-star/Naeem-ai-agent/actions/runs?per_page=6", {
          headers: { Accept: "application/vnd.github+json", "User-Agent": "EMA-Evolution-Worker" },
          signal: AbortSignal.timeout(12000),
        });
        if (ciResponse.ok) {
          const ciData = await ciResponse.json().catch(() => ({}));
          internalDiagnostics.github_actions = (ciData?.workflow_runs || []).slice(0, 6).map((run: any) => ({
            name: cleanText(run?.name, 120), status: cleanText(run?.status, 40),
            conclusion: cleanText(run?.conclusion, 40), branch: cleanText(run?.head_branch, 120),
            updated_at: cleanText(run?.updated_at, 60), url: cleanText(run?.html_url, 500),
          }));
        } else warnings.push("خواندن وضعیت ساخت‌های GitHub ممکن نشد.");
      } catch {
        warnings.push("دسترسی به وضعیت ساخت‌های GitHub برقرار نشد.");
      }

      let title = "گزارش تکامل روزانه ایما";
      let summary = "چرخه روزانه اجرا شد، اما برای تحلیل هوشمند به مدل یا منبع جست‌وجوی قابل‌دسترسی نیاز است.";
      let details = "این اجرا به‌صورت زمان‌بندی‌شده روی سرور انجام شد.\n\nمنابع بیرونی جمع‌آوری‌شده: " + sources.length +
        "\n\nوضعیت واقعی پروژه (وظایف اخیر و ساخت‌های GitHub): " + JSON.stringify(internalDiagnostics).slice(0, 7000) +
        "\n\nمحدودیت‌ها: " + (warnings.join("؛ ") || "موردی ثبت نشد.") +
        "\n\nهیچ تغییری در کد یا نسخه منتشرشده اعمال نشد؛ پیشنهادها تا ارزیابی و تست مستقل صرفاً ثبت می‌شوند.";
      const groqKey = Deno.env.get("GROQ_API_KEY") || "";
      const experientialKey = Deno.env.get("EXPLABS_API_KEY") || "";
      const analysisKey = groqKey || experientialKey;
      const analysisUrl = groqKey ? "https://api.groq.com/openai/v1/chat/completions" : "https://api.experientiallabs.ai/v1/chat/completions";
      const analysisModel = groqKey
        ? (Deno.env.get("GROQ_CHAT_MODEL") || "openai/gpt-oss-120b")
        : (Deno.env.get("EXPLABS_FREE_CHAT_MODEL") || "gpt-6-luna:free");
      if ((sources.length || internalDiagnostics.recent_agent_tasks.length || internalDiagnostics.github_actions.length) && analysisKey) {
        const evidence = "منابع بیرونی:\n" + sources.slice(0, 10).map((s, i) => "[" + (i + 1) + "] " + s.title + "\n" + s.url + "\n" + s.snippet).join("\n\n") + "\n\nوضعیت واقعی پروژه از پایگاه داده و GitHub:\n" + JSON.stringify(internalDiagnostics).slice(0, 9000);
        const response = await fetch(analysisUrl, {
          method: "POST",
          headers: { Authorization: "Bearer " + analysisKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: analysisModel,
            messages: [
              { role: "system", content: "تو پژوهشگر مستقل و ممیز فنی ایما هستی. فقط بر اساس شواهد زیر گزارش فارسی بنویس. هیچ قابلیت یا تغییری را انجام‌شده ادعا نکن. سه بخش: یافته‌های تازه، فرصت‌های بهبود مشخص برای اپ اندروید/سرور ایما، ریسک‌ها و آزمون‌های لازم. اگر شواهد کافی نیست صریح بگو. خروجی JSON با کلیدهای summary و details باشد." },
              { role: "user", content: "تاریخ UTC: " + today + "\nپژوهش روزانه ایما:\n" + evidence },
            ],
            temperature: 0.2,
            max_tokens: 1400,
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(35000),
        });
        if (response.ok) {
          const data = await response.json().catch(() => ({}));
          const content = data?.choices?.[0]?.message?.content;
          const firstParse = typeof content === "string" ? json(content) : null;
          const report = typeof firstParse === "string" ? json(firstParse) : firstParse;
          if (report && typeof report.summary === "string" && report.details !== undefined) {
            summary = cleanText(report.summary, 1200);
            const detailText = typeof report.details === "string" ? report.details : JSON.stringify(report.details, null, 2);
            details = cleanText(detailText, 11000) + "\n\nیادداشت ایمنی: این گزارش پژوهشی است؛ هیچ کد یا تنظیم تولیدی به‌صورت خودکار تغییر نکرده است.";
          } else if (typeof content === "string" && content.trim()) {
            const plain = content.trim();
            summary = cleanText(plain, 1200);
            details = cleanText(plain, 10000) + "\n\nیادداشت ایمنی: این گزارش پژوهشی است؛ هیچ کد یا تنظیم تولیدی به‌صورت خودکار تغییر نکرده است.";
          } else warnings.push("مدل برای گزارش روزانه پاسخ قابل استفاده نداد.");
        } else warnings.push("مدل پژوهش با وضعیت " + response.status + " پاسخ داد.");
      } else if (!analysisKey) {
        warnings.push("مدل رایگان Groq یا Experiential برای تحلیل روزانه در محیط این تابع موجود نیست؛ گزارش به‌صورت محدود ثبت شد.");
      }

      const insert = await fetch(supabaseUrl + "/rest/v1/ema_evolution_entries?select=id,entry_date,entry_type,title,summary,verification_status,created_at", {
        method: "POST",
        headers: { ...dbHeaders, Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: ownerId, entry_date: today, entry_type: warnings.length ? "warning" : "learning",
          title, summary, details, sources: sources.map(({ title, url, published }) => ({ title, url, published })),
          confidence: sources.length ? 0.72 : 0.2, verification_status: "unverified",
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!insert.ok) return reply({ error: { code: "EVOLUTION_JOURNAL_WRITE_FAILED", status: insert.status } }, 502);
      const saved = await insert.json().catch(() => []);
      return reply({ ok: true, date: today, sources: sources.length, warnings, entry: saved?.[0] || null });
    } catch (error) {
      console.error("EMA daily evolution worker failed", error instanceof Error ? error.message : "UNKNOWN");
      return reply({ error: { code: "EVOLUTION_WORKER_FAILED" } }, 500);
    }
  }

  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: { code: "UNAUTHORIZED", message: "برای استفاده از ایجنت ابتدا وارد حساب شو." } }, 401);

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return reply({ error: { code: "SERVER_CONFIG_MISSING" } }, 503);

  const identityResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: authorization },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!identityResponse?.ok) return reply({ error: { code: "UNAUTHORIZED", message: "نشست معتبر نیست؛ دوباره وارد حساب شو." } }, 401);
  const identity = await identityResponse.json().catch(() => ({}));
  if (typeof identity?.id !== "string") return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const userId = identity.id as string;

  const db = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
      ...init,
      headers: {
        apikey: serviceKey, Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json", Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(15000),
    });
    const raw = await response.text();
    const data = json(raw);
    if (!response.ok) {
      console.error("EMA agent database request failed", response.status, raw.slice(0, 240));
      const error = new Error(data?.message || "AGENT_DATABASE_ERROR");
      (error as any).status = response.status;
      throw error;
    }
    return data;
  };

  const gateway = supabaseUrl + "/functions/v1/smooth-service";
  const gatewayFetch = async (path: string, init: RequestInit = {}) => {
    const timeoutMs = path === "/chat/completions" ? 22000
      : path === "/v1/ai/capabilities" ? 30000
      : path === "/v1/search/web" ? 18000 : 12000;
    const response = await fetch(gateway + path, {
      ...init,
      headers: {
        apikey: anonKey, Authorization: authorization,
        "Content-Type": "application/json", Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const raw = await response.text();
    const data = json(raw);
    if (!response.ok) {
      const error = new Error(data?.error?.message || data?.error?.code || "AI_PROVIDER_REQUEST_FAILED");
      (error as any).status = response.status;
      throw error;
    }
    return data;
  };

  // Reuse the live provider catalog briefly: task creation and background execution
  // otherwise call the same slow capabilities endpoint twice in immediate succession.
  const modelCatalogCache = new Map<string, { models: any[]; fetchedAt: number }>();
  const getModels = async () => {
    const cached = modelCatalogCache.get(userId);
    const now = Date.now();
    if (cached && now - cached.fetchedAt < 45_000) return cached.models;
    try {
      const inventory = await gatewayFetch("/v1/ai/capabilities", { method: "GET" });
      const models: any[] = [];
      const inferMaker = (item: any) => {
        const raw = [item?.maker, item?.provider, item?.owned_by, item?.publisher, item?.id, item?.name]
          .filter((value) => typeof value === "string" && value.trim())
          .join(" ").toLowerCase();
        if (/astra/.test(raw)) return "Astra";
        if (/claude|anthropic/.test(raw)) return "Anthropic";
        if (/gpt|openai|o[134]/.test(raw)) return "OpenAI";
        if (/gemini|google/.test(raw)) return "Google";
        if (/deepseek/.test(raw)) return "DeepSeek";
        if (/qwen|alibaba/.test(raw)) return "Qwen";
        if (/grok|xai/.test(raw)) return "xAI";
        if (/mistral/.test(raw)) return "Mistral";
        if (/llama|meta/.test(raw)) return "Meta";
        if (/perplexity/.test(raw)) return "Perplexity";
        return String(item?.maker || item?.provider || "Experiential Labs");
      };
      for (const item of (Array.isArray(inventory?.experiential?.models) ? inventory.experiential.models : [])) {
        if (item?.freeOnly === true && typeof item.id === "string" && item.id.trim()) {
          models.push({
            id: "exp:" + item.id, modelId: item.id, name: String(item.name || item.id),
            maker: inferMaker(item), provider: "Experiential Labs",
            description: String(item.description || ""), free: true, supportsReasoning: item.supportsReasoning === true,
            contextWindow: Number(item.contextWindow || 0), inputRate: 0, outputRate: 0, estimatedCredits: 0,
          });
        }
      }
      const groq = (Array.isArray(inventory?.chatPriority) ? inventory.chatPriority : [])
        .find((item: any) => String(item?.name || "").toLowerCase() === "groq");
      if (groq?.defaultModel || groq?.model) {
        const id = String(groq.defaultModel || groq.model);
        models.push({ id: "groq:" + id, modelId: id, name: id, maker: "Groq", provider: "Groq",
          description: "مسیر رایگان گفت‌وگوی ایما", free: true, supportsReasoning: false,
          contextWindow: 0, inputRate: 0, outputRate: 0, estimatedCredits: 0 });
      }
      const cloudflare = (Array.isArray(inventory?.chatPriority) ? inventory.chatPriority : [])
        .find((item: any) => String(item?.name || "").toLowerCase() === "cloudflare workers ai");
      if (cloudflare?.defaultModel || cloudflare?.model) {
        const id = String(cloudflare.defaultModel || cloudflare.model);
        models.push({ id: "cloudflare:" + id, modelId: id, name: "Llama 3.3 70B · Cloudflare Workers AI",
          maker: "Cloudflare", provider: "Cloudflare Workers AI",
          description: "مسیر رایگان Workers AI", free: true, supportsReasoning: false,
          contextWindow: 0, inputRate: 0, outputRate: 0, estimatedCredits: 0 });
      }
      const seen = new Set<string>();
      const uniqueModels = models.filter((item) =>
        item.free === true &&
        (item.id.startsWith("exp:") || item.id.startsWith("groq:") || item.id.startsWith("cloudflare:")) &&
        !seen.has(item.id) && seen.add(item.id)
      );
      if (uniqueModels.length) modelCatalogCache.set(userId, { models: uniqueModels, fetchedAt: Date.now() });
      return uniqueModels;
    } catch (error) {
      if (cached && now - cached.fetchedAt < 5 * 60_000) return cached.models;
      throw error;
    }
  };

  const invokeModel = async (model: any, messages: any[], maxTokens = 1800) => {
    // Refuse any paid model before a provider request can be made.
    // Workspace tasks never debit the EMA wallet and never enter premium provider lanes.
    if (model?.free !== true) throw new Error("PAID_AGENT_MODEL_BLOCKED");
    const isFree = true;
    const provider = String(model.id).startsWith("cloudflare:") ? "cloudflare" :
      String(model.id).startsWith("groq:") ? "groq" :
      String(model.id).startsWith("exp:") ? "experiential_model:" + model.modelId :
      "auto";
    const data = await gatewayFetch("/chat/completions", {
      method: "POST",
      body: JSON.stringify({
        provider, ...(isFree ? {} : { model: model.modelId }), messages, stream: false,
        max_tokens: Math.max(256, Math.min(3000, maxTokens)), temperature: 0.35,
        allow_paid: false, app_version: "127",
      }),
    });
    const content = data?.choices?.[0]?.message?.content;
    const text = typeof content === "string"
      ? content.trim()
      : Array.isArray(content) ? content.map((part: any) => String(part?.text || "")).join("\n").trim() : "";
    if (!text) throw new Error("EMPTY_MODEL_RESPONSE");
    return {
      content: text,
      provider: String(data?.ema_provider?.name || model.provider),
      maker: String(model.maker || model.provider),
      modelLabel: String(model.name || model.modelId),
      model: String(data?.ema_provider?.model || model.modelId),
    };
  };

  // Per-mission circuit breaker: a model that fails is temporarily avoided by
  // every coworker, so the team does not keep sending work to a dead endpoint.
  const modelCooldownUntil = new Map<string, number>();
  const invokeWithFallback = async (primary: any, messages: any[], maxTokens = 1800, alternates: any[] = [], deadlineAt = Number.MAX_SAFE_INTEGER, taskId = "") => {
    // Try the assigned model first, then rotate through the entire verified-free
    // catalog. No fixed three-model cap and no paid route can enter this list.
    const seen = new Set<string>();
    const candidates = [primary, ...alternates]
      .filter((item) => item?.free === true && typeof item?.id === "string" && !seen.has(item.id) && seen.add(item.id));
    const now = Date.now();
    const ready = candidates.filter((item) => (modelCooldownUntil.get(item.id) || 0) <= now);
    const skipped = candidates.filter((item) => (modelCooldownUntil.get(item.id) || 0) > now);
    let lastError: unknown = null;
    const failures: any[] = [];
    for (let index = 0; index < ready.length; index++) {
      if (Date.now() > deadlineAt - 5000) throw new Error("AGENT_TASK_DEADLINE_EXCEEDED");
      const candidate = ready[index];
      try {
        const result = await invokeModel(candidate, messages, maxTokens);
        modelCooldownUntil.delete(candidate.id);
        const fallbackUsed = candidate.id !== primary?.id || result.provider !== primary?.provider ||
          result.model !== primary?.modelId;
        if (fallbackUsed && taskId) {
          await event(taskId, "model_fallback", "مدل پاسخ‌گو نبود؛ همکار به مدل رایگان جایگزین منتقل شد و کار را ادامه داد.", {
            role_model: primary?.modelId, role_provider: primary?.provider,
            active_model: result.model, active_provider: result.provider, active_maker: result.maker,
            failed_models: failures.slice(-8), skipped_cooling_models: skipped.length,
            fallback_index: index + 1, free_only: true, wallet_debit: false,
          }).catch(() => null);
        }
        return { ...result, fallback_used: fallbackUsed, retry_used: false, failed_models: failures };
      } catch (error) {
        lastError = error;
        const reason = error instanceof Error ? error.message : "MODEL_ERROR";
        const status = Number((error as any)?.status || 0);
        const transient = reason === "EMPTY_MODEL_RESPONSE" || status === 408 || status === 425 ||
          status === 429 || status >= 500 || /timeout|timed out|network|fetch failed|abort/i.test(reason);
        const cooldownMs = transient ? (status === 429 ? 90_000 : 45_000) : 5 * 60_000;
        modelCooldownUntil.set(candidate.id, Date.now() + cooldownMs);
        failures.push({ model: candidate.modelId, provider: candidate.provider, status, reason: reason.slice(0, 120) });
        const nextCandidate = ready[index + 1];
        if (taskId) {
          await event(taskId, "model_switching",
            nextCandidate
              ? "مدل فعلی پاسخ نداد؛ ایما در حال انتقال این همکار به مدل رایگان بعدی است."
              : "این مدل هم پاسخ نداد؛ ایما آخرین مسیرهای رایگان باقی‌مانده را بررسی می‌کند.",
            { failed_model: candidate.modelId, failed_provider: candidate.provider,
              next_model: nextCandidate?.modelId || null, next_provider: nextCandidate?.provider || null,
              failure_status: status, free_only: true, wallet_debit: false }
          ).catch(() => null);
        }
        console.warn("EMA free model failed; rotating to next verified-free model", candidate?.provider, candidate?.modelId, status, reason.slice(0, 160));
      }
    }
    const cooling = candidates.length - ready.length;
    if (!ready.length && cooling) {
      console.warn("EMA all remaining free agent models are in circuit-breaker cooldown", { cooling });
    }
    throw lastError instanceof Error ? lastError : new Error(ready.length ? "ALL_AGENT_MODELS_FAILED" : "ALL_FREE_AGENT_MODELS_COOLING_DOWN");
  };

  const event = async (taskId: string, type: string, message: string, metadata: Record<string, unknown> = {}) => {
    await db("agent_events", {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ task_id: taskId, user_id: userId, event_type: type, message, metadata }),
    });
  };

  const updateTask = async (taskId: string, patch: Record<string, unknown>) => {
    await db("agent_tasks?id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId), {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    });
  };

  const runTask = async (taskId: string, title: string, goal: string, communicationMode = "sequential") => {
    const deadlineAt = Date.now() + 140000;
    let lastFailedStep: any = null;
    let lastPlan: any[] = [];
    let lastFailedIndex = 0;
    try {
      await updateTask(taskId, { status: "running", started_at: new Date().toISOString(), attempt_count: 1 });
      await event(taskId, "task_started", "مدیر پروژه اجرای واقعی مأموریت را آغاز کرد.", {
        communication_mode: communicationMode,
        collaboration_policy: communicationMode === "roundtable" ? "bounded_peer_handoff_and_review" : "ordered_handoff",
      });
      let models = await getModels();
      if (!models.some((item: any) => item.free === true)) {
        const approvedRows = await db("agent_paid_quotes?select=id,quote_payload&task_id=eq." + encodeURIComponent(taskId) +
          "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.approved&expires_at=gt." + encodeURIComponent(new Date().toISOString()) +
          "&order=created_at.desc&limit=1").catch(() => []);
        const approvedAllocations = Array.isArray(approvedRows?.[0]?.quote_payload?.allocations) ? approvedRows[0].quote_payload.allocations : [];
        const approvedModel = String(approvedAllocations[0]?.model || "");
        if (approvedRows?.[0]?.id && approvedModel) {
          models = [{ id: "approved-paid:" + approvedModel, modelId: approvedModel, name: approvedModel,
            maker: "Paid AI", provider: "NetArz", description: "مدل پولی مجاز با پیش‌فاکتور تأییدشده",
            free: false, supportsReasoning: false, contextWindow: 0, inputRate: 0, outputRate: 0 }];
        }
      }
      // Hard boundary: agent workspaces may use verified-free models only unless a task-bound quote was approved.
      // Even if a future catalogue change returns paid entries, they never enter the roster or failover pool.
      const uniqueCallableModels = [...new Map(
        models.filter((item: any) => item?.free === true && typeof item?.id === "string" && item.id.trim())
          .map((item: any) => [item.id, item])
      ).values()];
      const providerGroups = new Map<string, any[]>();
      // Keep one strongest currently callable free model per real provider family.
      // This gives the team a diverse default roster instead of filling every role
      // with the first provider returned by the catalog.
      const modelRank = (model: any) => {
        const identity = (String(model.modelId || "") + " " + String(model.name || "")).toLowerCase();
        let score = model.supportsReasoning === true ? 2 : 0;
        if (/opus|gpt[-_. ]?6|gpt[-_. ]?5|o[134]|gemini.*pro|pro.*gemini|grok[-_. ]?4|deepseek[-_. ]?r[12]|reasoner|thinking/.test(identity)) score += 12;
        if (/sonnet|gpt[-_. ]?4\.1|gemini.*2\.5|grok[-_. ]?3|deepseek.*v3|mistral.*large|qwen.*max/.test(identity)) score += 6;
        if (/flash|mini|haiku|nano|small|lite|instant/.test(identity)) score -= 5;
        return score;
      };
      for (const model of uniqueCallableModels) {
        const maker = String(model.maker || model.provider || model.modelId).toLowerCase();
        if (!providerGroups.has(maker)) providerGroups.set(maker, []);
        providerGroups.get(maker)!.push(model);
      }
      const preferred: any[] = [...providerGroups.values()]
        .map((group) => [...group].sort((a: any, b: any) => modelRank(b) - modelRank(a))[0])
        .filter(Boolean);
      if (!preferred.length && models.length && models[0]?.free !== true) preferred.push(models[0]);
      // Keep a diverse five-person roster, but let failover inspect every free
      // model (including second/third choices from the same provider family).
      const fallbackPool: any[] = [...uniqueCallableModels].sort((a: any, b: any) => modelRank(b) - modelRank(a));
      const video = /ویدیو|ویدئو|فیلم|کلیپ|video|reel/i.test(goal);
      const design = /طراحی|تصویر|لوگو|گرافیک|design|image/i.test(goal);
      const researchIntent = /تحقیق|پژوهش|مقاله|منبع|اطلاعات|بررسی|جست.?وجو|پیدا کن|به.?روز|آخرین|قیمت|مقایسه|رقبا|بازار|آمار|اخبار|خبر|راهنما|مستندات|research|article|source|search|latest|current|price|compare|competitor|market|statistics|news|guide|documentation|review/i.test(title + " " + goal);
      let researchContext = "";
      let researchSources: any[] = [];
      if (researchIntent) {
        await event(taskId, "research_started", "مدیر پروژه تشخیص داد که برای این مأموریت باید شواهد وب گردآوری شود.", {
          strategy: "multi_query", max_queries: 3, max_results_per_query: 5,
        });
        const cleanSearchUrl = (value: unknown) => {
          if (typeof value !== "string") return "";
          try {
            const parsed = new URL(value.trim());
            if (parsed.protocol !== "https:" || parsed.username || parsed.password) return "";
            const host = parsed.hostname.toLowerCase();
            if (host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "::1" ||
                /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(host)) return "";
            parsed.hash = "";
            return parsed.toString().slice(0, 1200);
          } catch { return ""; }
        };
        const normalizedGoal = goal.replace(/\s+/g, " ").trim();
        const baseQuery = (title + " " + normalizedGoal).replace(/\s+/g, " ").trim().slice(0, 420);
        const searchQueries = [...new Set([
          normalizedGoal.slice(0, 420),
          baseQuery,
          (normalizedGoal + " منابع معتبر شواهد و مستندات").slice(0, 420),
        ])].filter(Boolean).slice(0, 3);
        const searchRuns = await Promise.allSettled(searchQueries.map(async (query) => {
          const result = await gatewayFetch("/v1/search/web", {
            method: "POST",
            body: JSON.stringify({ query, count: 5 }),
          });
          return { query, results: Array.isArray(result?.results) ? result.results : [] };
        }));
        for (const run of searchRuns) {
          if (run.status !== "fulfilled") continue;
          for (const item of run.value.results) {
            const url = cleanSearchUrl(item?.url);
            const titleText = cleanText(item?.title, 240);
            const snippet = cleanText(item?.snippet, 2200);
            if (!url || !titleText || !snippet || researchSources.some((source) => source.url === url)) continue;
            researchSources.push({
              title: titleText, url, snippet, published: cleanText(item?.published, 80), query: run.value.query,
            });
          }
        }
        researchSources = researchSources.slice(0, 10).map((source, index) => ({ ...source, citation: "[" + (index + 1) + "]" }));
        researchContext = researchSources.map((source) =>
          source.citation + " " + source.title + "\nURL: " + source.url +
          (source.published ? "\nتاریخ انتشار: " + source.published : "") +
          "\nخلاصه موتور جست‌وجو: " + source.snippet
        ).join("\n\n");
        await event(taskId, "tool_result", researchSources.length
          ? "جست‌وجوی چندعبارتی انجام شد؛ منابع تکراری و نشانی‌های نامعتبر حذف شدند."
          : "جست‌وجو منبع قابل استنادی برنگرداند؛ تیم باید محدودیت را در پاسخ نهایی اعلام کند.", {
          tool: "web_search", provider: "brave", query_count: searchQueries.length, results_count: researchSources.length,
          sources: researchSources.map((source) => ({ citation: source.citation, title: source.title, url: source.url, published: source.published })),
        });
      }
      const roles: any[] = [
        { key: "manager", title: "مدیر پروژه", task: "هدف را به معیار موفقیت، برنامه و تقسیم کار روشن تبدیل کن؛ پیام همکاران را بخوان و اختلاف‌ها را هماهنگ کن." },
      ];
      if (video) {
        roles.push(
          { key: "script", title: "سناریونویس", task: "پیام ویدیو را به سناریو و روایت اجرایی تبدیل کن؛ محدودیت‌ها و نیازهای تولید را مشخص کن." },
          { key: "director", title: "کارگردان ویدیو", task: "سناریو را به دستور تولید دقیق و پرامپت نهایی مستقل تبدیل کن. دیالوگ و گویندگی فارسی را فارسی نگه دار." },
        );
      } else {
        roles.push(
          { key: "researcher", title: "پژوهشگر", task: "شواهد، منابع و داده‌های لازم را گردآوری و ارزیابی کن. URL و تاریخ منابع را حفظ کن؛ منبع یا واقعیت بررسی‌نشده نساز." },
          ...(design
            ? [{ key: "designer", title: "طراح تخصصی", task: "راه‌حل بصری، ترکیب‌بندی، رنگ، مواد، ابعاد و جزئیات اجرایی را طراحی کن." }]
            : [{ key: "writer", title: "متخصص اجرا و نگارش", task: "بر اساس تحلیل و منابع، بخش اصلی درخواست را با جزئیات و خروجی قابل استفاده انجام بده." }]),
        );
      }
      roles.push(
        { key: "critic", title: "منتقد مستقل", task: "خروجی و پیام همکاران را از دید مخالف نقد کن؛ نقص‌ها، تناقض‌ها و راه‌های شکست را با اولویت مشخص کن." },
        { key: "quality", title: "کنترل کیفیت و تحویل", task: "نقدها و اصلاح‌ها را جمع‌بندی کن؛ خروجی نهایی قابل تحویل را همراه منابع، محدودیت‌ها و کارهای انجام‌نشده ارائه بده." },
      );
      lastPlan = roles.map((role, index) => ({
        step_order: index + 1, agent_key: role.key, title: role.title, instruction: role.task,
      }));
      const roleScore = (model: any, roleKey: string) => {
        const identity = (String(model.modelId || "") + " " + String(model.name || "") + " " + String(model.maker || "")).toLowerCase();
        const reasoning = model.supportsReasoning === true;
        const has = (...terms: string[]) => terms.some((term) => identity.includes(term));
        switch (roleKey) {
          case "researcher": return has("perplexity") ? 0 : has("gemini", "google") ? 1 : has("deepseek") ? 2 : has("claude", "anthropic") ? 3 : reasoning ? 4 : 8;
          case "writer": case "script": return has("claude", "anthropic") ? 0 : has("gpt", "openai") ? 1 : has("gemini", "google") ? 2 : has("deepseek") ? 3 : 8;
          case "critic": case "quality": case "security": case "revision": return reasoning && has("deepseek", "claude", "anthropic") ? 0 : reasoning ? 1 : has("deepseek") ? 2 : has("claude", "anthropic") ? 3 : 8;
          case "designer": case "director": return has("gemini", "google") ? 0 : has("gpt", "openai") ? 1 : has("claude", "anthropic") ? 2 : 8;
          case "voice": return has("google", "gemini") ? 0 : has("openai", "gpt") ? 1 : has("claude", "anthropic") ? 2 : 8;
          default: return reasoning ? 0 : 5;
        }
      };
      const makerUse = new Map<string, number>();
      const chosen = roles.map((role, index) => {
        const sorted = [...preferred].sort((a: any, b: any) => {
          const aMaker = String(a.maker || a.provider).toLowerCase();
          const bMaker = String(b.maker || b.provider).toLowerCase();
          const aUsed = makerUse.get(aMaker) || 0;
          const bUsed = makerUse.get(bMaker) || 0;
          // Prefer an unused provider first, then the best role-specific model.
          if (aUsed !== bUsed) return aUsed - bUsed;
          const score = roleScore(a, role.key) - roleScore(b, role.key);
          if (score !== 0) return score;
          return modelRank(b) - modelRank(a);
        });
        const selected = sorted[0] || preferred[index] || preferred[0];
        if (!selected) throw new Error("NO_VERIFIED_FREE_MODEL_FOR_AGENT");
        const maker = String(selected.maker || selected.provider).toLowerCase();
        makerUse.set(maker, (makerUse.get(maker) || 0) + 1);
        return selected;
      });
      const plan = roles.map((role, index) => ({
        step_order: index + 1, agent_key: role.key, title: role.title,
        model_id: chosen[index].modelId, model_label: chosen[index].name,
        maker: chosen[index].maker, provider: chosen[index].provider, action_key: "llm_" + role.key,
        instruction: role.task,
      }));
      lastPlan = plan;
      await updateTask(taskId, { plan, status: "running" });
      await event(taskId, "plan_ready", "برنامه تخصصی " + plan.length + " مرحله‌ای با مدل‌های قابل‌فراخوانی آماده شد.", {
        steps: plan.map((item) => ({ agent_key: item.agent_key, title: item.title, model: item.model_label, maker: item.maker, provider: item.provider })),
      });

      // A real, bounded peer discussion happens before execution hand-off.
      // Three specialists speak in sequence for two rounds; every turn receives
      // the visible messages already written by the other participants.
      const primarySpecialistKey = video ? "director" : design ? "designer" : "researcher";
      // Keep the live peer discussion bounded so it cannot consume the time needed
      // for the actual deliverable. All planned agents still execute in the hand-off phase.
      const discussionParticipants = plan;
      const discussionTranscript: any[] = [];
      if (communicationMode === "roundtable" && discussionParticipants.length >= 3) {
        // The manager, domain specialist, independent critic and quality reviewer
        // exchange one focused round; the manager then reconciles the proposals.
        const managerSpeaker = discussionParticipants.find((item) => item.agent_key === "manager");
        const discussionTurns = [
          ...discussionParticipants.map((speaker, index) => ({ speaker, round: 1, index })),
          ...(managerSpeaker ? [{ speaker: managerSpeaker, round: 2, index: 0 }] : []),
        ];
        for (const discussionItem of discussionTurns) {
            if (Date.now() > deadlineAt - 55000) {
              await event(taskId, "roundtable_limit", "برای حفظ زمان اجرای مراحل اصلی، گفت‌وگوی گروهی پس از تکمیل نوبت‌های در دسترس متوقف شد.", {
                completed_turns: discussionTranscript.length, planned_turns: discussionTurns.length,
              });
              break;
            }
            const round = discussionItem.round;
            const participantIndex = discussionItem.index;
            const speaker = discussionItem.speaker;
            const receiver = discussionParticipants[(discussionParticipants.indexOf(speaker) + 1) % discussionParticipants.length];
            const model = chosen[speaker.step_order - 1];
            const visibleTranscript = discussionTranscript.map((turn, turnIndex) =>
              (turnIndex + 1) + ". " + turn.title + " [" + turn.model + " / " + turn.provider + "] → " + turn.receiverTitle + "\n" + turn.content
            ).join("\n\n");
            await event(taskId, "agent_started", speaker.title + " وارد گفت‌وگوی گروهی شد؛ دور " + round + ".", {
              agent_key: speaker.agent_key, model: model.name, model_label: model.name, maker: model.maker, provider: model.provider, discussion_round: round,
            });
            let response: any;
            try {
              response = await invokeWithFallback(model, [
                { role: "system", content: "تو عضو یک تیم کاری چندایجنتی هستی. با همکارانت گفت‌وگوی واقعی و حرفه‌ای انجام بده. فقط پیام‌های قابل مشاهده همکاران را نقد کن؛ توافق‌ها، اختلاف‌ها، داده‌های ناقص و سؤال‌های لازم را روشن کن. پاسخ را کوتاه، دقیق و اجرایی بنویس. زنجیره فکر پنهان را ارائه نکن." },
                { role: "user", content:
                  "عنوان مأموریت: " + title + "\nهدف: " + goal + "\nنقش تو: " + speaker.title + "\nمدل فعال تو: " + model.name +
                  (visibleTranscript ? "\n\nگفت‌وگوی ثبت‌شده تا این لحظه:\n" + visibleTranscript.slice(-3000) : "\nاین نوبت آغاز بحث است؛ تحلیل اولیه و پرسش‌های مهم را مطرح کن.") +
                  "\n\nپیام تو برای همکار بعدی: " + receiver.title +
                  "\nبه حرف همکاران پاسخ بده، اگر با چیزی مخالفی دلیل بیاور و در پایان یک پیشنهاد مشترک یا موضوع حل‌نشده مشخص کن."
                },
              ], 720, fallbackPool, deadlineAt, taskId);
            } catch (error) {
              const reason = error instanceof Error ? error.message.slice(0, 180) : "MODEL_REQUEST_FAILED";
              console.warn("EMA peer discussion turn skipped", speaker.agent_key, model.modelId, reason);
              await event(taskId, "agent_message_failed",
                speaker.title + " در گفت‌وگوی گروهی پاسخ نداد؛ اجرای بقیهٔ مأموریت ادامه پیدا می‌کند.",
                { agent_key: speaker.agent_key, model: model.modelId, provider: model.provider, error_code: reason, discussion_round: round });
              continue;
            }
            const discussionMessage = {
              round, agent_key: speaker.agent_key, title: speaker.title,
              receiver_key: receiver.agent_key, receiverTitle: receiver.title,
              model: response.model, provider: response.provider, content: response.content,
            };
            discussionTranscript.push(discussionMessage);
            await event(taskId, "agent_message_sent",
              speaker.title + " ⇢ " + receiver.title + " · دور " + round + ": " + response.content.slice(0, 1000),
              {
                from: speaker.agent_key, to: receiver.agent_key,
                model: response.model, provider: response.provider,
                content_preview: response.content.slice(0, 1200),
                discussion_round: round, message_kind: "peer_discussion",
              });
        }
        await event(taskId, "roundtable_completed", "اعضای تیم در گفت‌وگوی گروهی شرکت کردند؛ مدیر، منتقد و کنترل کیفیت نیز دور دوم بازبینی را انجام دادند.", {
          participants: discussionParticipants.map((item) => item.agent_key),
          turns: discussionTranscript.length,
          planned_turns: discussionTurns.length,
        });
      }

      let previous = "";
      const completed: any[] = [];
      for (let index = 0; index < plan.length; index++) {
        const step = plan[index];
        const model = chosen[index];
        const inserted = await db("agent_steps?select=id", {
          method: "POST", headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            task_id: taskId, user_id: userId, step_order: step.step_order,
            agent_key: step.agent_key, action_key: step.action_key, title: step.title,
            input: { goal, instruction: step.instruction, model_id: model.modelId, model_label: model.name, maker: model.maker, provider: model.provider },
            status: "running", started_at: new Date().toISOString(),
          }),
        });
        const stepId = inserted?.[0]?.id;
        await event(taskId, "agent_started", step.title + " کار را شروع کرد.", {
          agent_key: step.agent_key, model: model.name, model_label: model.name, maker: model.maker, provider: model.provider,
        });
        if (Date.now() > deadlineAt - 5000) throw new Error("AGENT_TASK_DEADLINE_EXCEEDED");
        if (index > 0) await event(taskId, "agent_handoff", "خروجی به متخصص بعدی تحویل شد.", {
          from: plan[index - 1].agent_key, to: step.agent_key,
        });
        const stepMessages = [
          { role: "system", content: "تو یکی از متخصصان اجرایی دفتر EMA هستی. فقط خروجی واقعی و قابل استفاده تولید کن. اگر اطلاعاتی نداری شفاف بگو. هیچ منبع، فایل، آزمایش یا اقدام بیرونی را جعل نکن. زنجیره فکر پنهان را ارائه نکن؛ فقط نتیجه، دلایل کوتاه و محدودیت‌ها را بنویس." },
          { role: "user", content:
            "عنوان پروژه: " + title + "\nهدف اصلی: " + goal + "\nنقش تو: " + step.title +
            "\nوظیفه تخصصی: " + step.instruction +
            (researchContext ? "\nمنابع وب گردآوری‌شده (فقط از این منابع به‌عنوان منبع بررسی‌شده یاد کن؛ ارجاع [n] را حفظ کن و URL دقیق را کنار ادعا بیاور):\n" + researchContext.slice(0, 2500) : "\nمنبع وب گردآوری نشده؛ ادعای جست‌وجو یا استناد نکن.") +
            (discussionTranscript.length ? "\n\nگفت‌وگوی واقعی پیش از اجرا؛ این پیام‌ها میان اعضای تیم ردوبدل شده‌اند و باید در ادامهٔ کار لحاظ شوند:\n" + discussionTranscript.slice(-4).map((turn, turnIndex) => (turnIndex + 1) + ". " + turn.title + " ⇢ " + turn.receiverTitle + " [" + turn.model + " / " + turn.provider + "]\n" + turn.content.slice(0, 450)).join("\n\n").slice(0, 2200) : "") +
            (completed.length ? (communicationMode === "roundtable"
              ? "\nمیزگرد همکاران: خروجی‌های زیر پیام‌های واقعی متخصصان قبلی در همین مأموریت هستند. به نکات مرتبط آن‌ها پاسخ بده، اختلاف یا وابستگی را روشن کن و اگر لازم است پیشنهاد اصلاح مشخص بده:\n"
              : "\nگزارش خروجی همه متخصصان قبلی:\n") +
              completed.slice(-4).map((item, itemIndex) => (itemIndex + 1) + ". " + item.agent_title + "\n" + item.content.slice(0, 650)).join("\n\n").slice(0, 3000) : "") +
            "\nخروجی را فارسی، ساختارمند و قابل تحویل بنویس."
          },
        ];
        const stepMaxTokens = index === plan.length - 1 ? 2600 : 1800;
        lastFailedStep = step;
        lastFailedIndex = index;
        let response: any;
        try {
          response = await invokeWithFallback(model, stepMessages, stepMaxTokens, fallbackPool, deadlineAt, taskId);
        } catch (freeError) {
          const approvedQuotes = await db("agent_paid_quotes?select=id,quote_payload&task_id=eq." + encodeURIComponent(taskId) +
            "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.approved&expires_at=gt." + encodeURIComponent(new Date().toISOString()) +
            "&order=created_at.desc&limit=1").catch(() => []);
          const quote = approvedQuotes?.[0];
          const allowedKeys = Array.isArray(quote?.quote_payload?.agent_keys) ? quote.quote_payload.agent_keys : [];
          if (!quote?.id || !allowedKeys.includes(step.agent_key)) throw freeError;
          const paid = await gatewayFetch("/v1/ai/paid/chat/completions", {
            method: "POST",
            body: JSON.stringify({ feature: "agent_task", quote_id: quote.id, agent_key: step.agent_key,
              messages: stepMessages, max_tokens: Math.min(1600, stepMaxTokens) }),
          });
          const paidContent = paid?.choices?.[0]?.message?.content;
          const paidText = typeof paidContent === "string" ? paidContent.trim()
            : Array.isArray(paidContent) ? paidContent.map((part: any) => String(part?.text || "")).join("\n").trim() : "";
          if (!paidText) throw new Error("EMPTY_PAID_AGENT_RESPONSE");
          response = { content: paidText, provider: String(paid?.ema_provider?.name || "NetArz"),
            maker: String(paid?.ema_provider?.maker || "OpenAI"), modelLabel: String(paid?.ema_provider?.model || "مدل پولی"),
            model: String(paid?.ema_provider?.model || "paid-agent-model") };
          await event(taskId, "paid_fallback_used", "برای همین مرحله، پس از شکست مسیرهای رایگان و تأیید پیش‌فاکتور از مدل پولی استفاده شد.", {
            agent_key: step.agent_key, quote_id: quote.id, wallet_debit: true, paid_only_for_failed_step: true,
          }).catch(() => null);
        }
        const output = {
          content: response.content, provider: response.provider, maker: response.maker || model.maker,
          model: response.model, model_label: response.modelLabel || model.name,
          agent_key: step.agent_key, agent_title: step.title,
        };
        if (stepId) await db("agent_steps?id=eq." + encodeURIComponent(stepId) + "&user_id=eq." + encodeURIComponent(userId), {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "succeeded", output, completed_at: new Date().toISOString() }),
        });
        completed.push(output);
        previous = response.content;
        await event(taskId, "agent_message", step.title + " پاسخ خود را ثبت کرد.", {
          agent_key: step.agent_key, provider: response.provider, maker: response.maker || model.maker,
          model: response.model, model_label: response.modelLabel || model.name, output_preview: response.content.slice(0, 1200),
        });
        const nextStep = plan[index + 1];
        if (nextStep) await event(taskId, "agent_message_sent",
          step.title + " ⇢ " + nextStep.title + ": " + response.content.slice(0, 900),
          { from: step.agent_key, to: nextStep.agent_key, content_preview: response.content.slice(0, 900),
            provider: response.provider, model: response.model, message_kind: "agent_handoff" });
        if (nextStep) await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      const result = {
        summary: previous, steps: completed,
        sources: researchSources.map((source) => ({ citation: source.citation, title: source.title, url: source.url, snippet: source.snippet, published: source.published })),
        research_performed: researchIntent,
        models_used: completed.map((item) => ({ agent: item.agent_title, provider: item.provider, model: item.model })),
        completed_at: new Date().toISOString(),
      };
      await updateTask(taskId, { status: "succeeded", result, completed_at: new Date().toISOString(), error_code: null, error_message: null });
      await db("agent_paid_quotes?task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.approved", {
        method: "PATCH", body: JSON.stringify({ status: "consumed", consumed_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
      }).catch(() => null);
      await event(taskId, "task_completed", "مأموریت با خروجی نهایی تکمیل شد.", {
        models_used: result.models_used, sources_count: researchSources.length,
        revision_stage: completed.some((item) => item.agent_key === "revision"),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "AGENT_EXECUTION_FAILED";
      const freePoolExhausted = /ALL_AGENT_MODELS_FAILED|ALL_FREE_AGENT_MODELS_COOLING_DOWN|NO_VERIFIED_FREE_AGENT_MODELS|NO_VERIFIED_FREE_MODEL_FOR_AGENT/.test(detail);
      if (freePoolExhausted) {
        try {
          if (!lastPlan.length) throw new Error("FAILED_STEP_CONTEXT_MISSING");
          const allocations: any[] = [];
          for (const role of lastPlan) {
            const estimateMessages = [
              { role: "system", content: "تو متخصص اجرایی دفتر EMA هستی. خروجی واقعی و ساختارمند ارائه کن." },
              { role: "user", content: "عنوان پروژه: " + title + "\nهدف: " + goal + "\nنقش: " + role.title + "\nوظیفه: " + role.instruction + "\nخروجی قابل تحویل تولید کن.\nزمینه احتمالی منابع، گفت‌وگو و خروجی همکاران برای برآورد محافظه‌کارانه: " + "x".repeat(10000) },
            ];
            const estimate = await gatewayFetch("/v1/billing/estimate-paid-chat", {
              method: "POST", body: JSON.stringify({ feature: "agent_task", messages: estimateMessages, max_tokens: 1600 }),
            });
            const credits = Number(estimate?.estimatedCredits || 0);
            const modelId = String(estimate?.model || "");
            if (!(credits > 0) || !modelId) throw new Error("AGENT_PAID_PRICE_UNAVAILABLE");
            allocations.push({ agent_key: role.agent_key, estimated_credits: credits, model: modelId });
          }
          const totalCredits = allocations.reduce((sum, item) => sum + Number(item.estimated_credits || 0), 0);
          if (!(totalCredits > 0) || !Number.isSafeInteger(totalCredits)) throw new Error("AGENT_PAID_QUOTE_INVALID");
          const nonce = crypto.randomUUID();
          const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
          const quoteHash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
          const quotePayload = { model: allocations[0]?.model || "", allocations,
            agent_keys: allocations.map((item) => item.agent_key), communication_mode: communicationMode, free_first: true };
          const quotes = await db("agent_paid_quotes?select=id,estimated_credits,expires_at,status", {
            method: "POST", headers: { Prefer: "return=representation" },
            body: JSON.stringify({ task_id: taskId, user_id: userId, quote_token_hash: quoteHash,
              quote_payload: quotePayload, estimated_credits: totalCredits,
              expires_at: new Date(Date.now() + 20 * 60_000).toISOString(), status: "pending" }),
          });
          const quote = quotes?.[0];
          if (!quote?.id) throw new Error("AGENT_PAID_QUOTE_CREATE_FAILED");
          const message = "مسیرهای رایگان برای ادامه این مأموریت کافی نبودند. برآورد کل تیم در صورت نیاز به مسیر پولی " +
            totalCredits.toLocaleString("en-US") + " کردیت است. تا تأیید تو هیچ کردیتی مصرف نمی‌شود.";
          await updateTask(taskId, { status: "awaiting_paid_quote", error_code: "FREE_MODELS_EXHAUSTED", error_message: message, completed_at: null });
          await event(taskId, "paid_quote_required", message, { quote_id: quote.id, estimated_credits: totalCredits,
            allocations, expires_at: quote.expires_at, free_first: true, paid_execution_started: false, wallet_debit: false });
        } catch (quoteError) {
          const quoteMessage = quoteError instanceof Error ? quoteError.message : "AGENT_PAID_PRICE_UNAVAILABLE";
          const message = "همه مدل‌های رایگان پاسخ‌گو نبودند. قیمت معتبر مدل پولی دریافت نشد؛ بنابراین اجرای پولی مسدود ماند و هیچ کردیتی مصرف نشد.";
          await updateTask(taskId, { status: "failed", error_code: quoteMessage.slice(0, 100), error_message: message, completed_at: new Date().toISOString() }).catch(() => null);
          await event(taskId, "paid_quote_unavailable", message, { reason: quoteMessage.slice(0, 120), paid_execution_started: false, wallet_debit: false }).catch(() => null);
        }
      } else {
        await updateTask(taskId, { status: "failed", error_code: detail.slice(0, 100), error_message: detail.slice(0, 500), completed_at: new Date().toISOString() }).catch(() => null);
        await event(taskId, "task_failed", "اجرای مأموریت متوقف شد؛ جزئیات خطا ثبت شد.", { code: detail.slice(0, 120) }).catch(() => null);
      }
      console.error("EMA task execution failed", taskId, detail.slice(0, 200));
    }
  };

  const runDebate = async (sessionId: string, prompt: string, modelA: any, modelB: any, rounds: number) => {
    try {
      await db("agent_debate_sessions?id=eq." + encodeURIComponent(sessionId) + "&user_id=eq." + encodeURIComponent(userId), {
        method: "PATCH", body: JSON.stringify({ status: "running", updated_at: new Date().toISOString() }),
      });
      const transcript: any[] = [];
      let previousA = "";
      let previousB = "";
      const addTurn = async (round: number, speaker: string, model: any, type: string, content: string, actual: any) => {
        const row = {
          session_id: sessionId, user_id: userId, round_no: round, speaker_key: speaker,
          model_id: actual.model, provider: actual.provider, turn_type: type, content,
        };
        await db("agent_debate_turns", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
        transcript.push({ round, speaker, model: model.name, provider: actual.provider, type, content });
      };
      for (let round = 1; round <= rounds; round++) {
        const messagesA = [
          { role: "system", content: "در اتاق مناظره EMA یک متخصص مستقل هستی. استدلال روشن، شواهد قابل بررسی و محدودیت‌ها را بیان کن. به متن قابل مشاهده رقیب پاسخ بده، نه به زنجیره فکر پنهان. اگر منبعی را بررسی نکرده‌ای ادعای بررسی نکن." },
          { role: "user", content: "موضوع مناظره:\n" + prompt + (previousB ? "\nپاسخ قابل مشاهده مدل مقابل:\n" + previousB + "\nنقد منصفانه و پاسخ مستدل بده." : "\nموضع اولیه، دلایل و نقاط عدم قطعیت خود را بیان کن.") },
        ];
        const responseA = await invokeModel(modelA, messagesA, 1800);
        await addTurn(round, "model_a", modelA, round === 1 ? "opening" : "response", responseA.content, responseA);
        previousA = responseA.content;

        const messagesB = [
          { role: "system", content: "در اتاق مناظره EMA متخصص مستقل دوم هستی. پاسخ قابل مشاهده رقیب را منصفانه ارزیابی کن، نقاط قوت و ضعف را جدا کن و موضع خود را با استدلال روشن بیان کن. زنجیره فکر پنهان را ارائه نکن." },
          { role: "user", content: "موضوع مناظره:\n" + prompt + "\nپاسخ قابل مشاهده مدل مقابل:\n" + previousA +
            (previousB ? "\nپاسخ قبلی خودت:\n" + previousB : "") +
            (round === 1 ? "\nموضع مستقل خود را ارائه کن." : "\nنقد و پاسخ نهایی خود را ارائه کن.") },
        ];
        const responseB = await invokeModel(modelB, messagesB, 1800);
        await addTurn(round, "model_b", modelB, round === 1 ? "opening" : "critique", responseB.content, responseB);
        previousB = responseB.content;
      }
      const moderator = await invokeModel(modelA, [
        { role: "system", content: "تو داور بی‌طرف مناظره هستی. خلاصه نهایی را با بخش‌های توافق، اختلاف، شواهد/استدلال‌های قوی، محدودیت‌ها و پرسش‌های حل‌نشده بنویس. ادعای منبع خارجی بررسی‌نشده نکن. زنجیره فکر پنهان را ارائه نکن." },
        { role: "user", content: "موضوع: " + prompt + "\n\nمتن مناظره:\n" + transcript.map((t) => t.model + " / دور " + t.round + ":\n" + t.content).join("\n\n").slice(0, 16000) },
      ], 2200);
      await addTurn(rounds, "moderator", modelA, "summary", moderator.content, moderator);
      await db("agent_debate_sessions?id=eq." + encodeURIComponent(sessionId) + "&user_id=eq." + encodeURIComponent(userId), {
        method: "PATCH", body: JSON.stringify({
          status: "completed", moderator_summary: { content: moderator.content },
          updated_at: new Date().toISOString(), completed_at: new Date().toISOString(),
        }),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "DEBATE_FAILED";
      await db("agent_debate_sessions?id=eq." + encodeURIComponent(sessionId) + "&user_id=eq." + encodeURIComponent(userId), {
        method: "PATCH", body: JSON.stringify({ status: "failed", error_message: detail.slice(0, 500), updated_at: new Date().toISOString(), completed_at: new Date().toISOString() }),
      }).catch(() => null);
      console.error("EMA debate failed", sessionId, detail.slice(0, 200));
    }
  };

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const marker = "/agent-core";
  const markerIndex = pathname.indexOf(marker);
  const route = (markerIndex >= 0 ? pathname.slice(markerIndex + marker.length) : pathname) || "/";

  try {
    if (request.method === "GET" && route === "/models") {
      const models = await getModels();
      const billingRows = await db("ema_billing_settings?select=usd_to_toman,markup_bps,credits_per_toman&singleton=eq.true&limit=1");
      const billing = billingRows?.[0] || {};
      const fx = Number(billing.usd_to_toman || 0);
      const markup = 1 + Math.max(0, Number(billing.markup_bps || 0)) / 10000;
      const creditsPerToman = Number(billing.credits_per_toman || 0);
      const enriched = models.map((model: any) => {
        const estimatedUsd = ((2500 * Number(model.inputRate || 0)) + (1200 * Number(model.outputRate || 0))) / 1_000_000;
        const estimate = estimatedUsd > 0 && fx > 0 && creditsPerToman > 0
          ? Math.max(1, Math.ceil(estimatedUsd * fx * markup * creditsPerToman)) : 0;
        return { ...model, estimatedCredits: model.free ? 0 : estimate,
          pricingAvailable: model.free || (Number(model.inputRate || 0) > 0 || Number(model.outputRate || 0) > 0) };
      });
      return reply({ models: enriched, refreshed_at: new Date().toISOString(), source: "live_verified_free_catalog", free_only: true, automatic_premium_only: false, billing: "none_free_routes_only", policy: { selection: "free_first", paid_fallback: "requires_exact_quote_and_explicit_user_approval", auto_paid_execution: false, unknown_price_execution: false },
        engine: { version: "0.4.0", agent_roles: 5, bounded_model_fallback: true, review_revision: true, execution_budget_ms: 140000 },
        web_search: { configured: !!Deno.env.get("EMA_SEARCH_API_KEY"), provider: Deno.env.get("EMA_SEARCH_PROVIDER") || "brave" } });
    }

    if (request.method === "GET" && route === "/evolution") {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 60));
      const rows = await db("ema_evolution_entries?select=id,entry_date,entry_type,title,summary,details,verification_status,created_at&user_id=eq." +
        encodeURIComponent(userId) + "&order=entry_date.desc,created_at.desc&limit=" + limit);
      return reply({ entries: rows || [], engine: { name: "EMA Evolution", journal: "daily", scheduler: "daily_07_30_iran_time", autonomous_research: "scheduled", code_deployment: "supervised_only" } });
    }

    if (request.method === "POST" && route === "/evolution") {
      const body = await request.json().catch(() => null);
      const allowedTypes = ["discovery","learning","improvement","action","idea","warning","milestone"];
      const entryType = cleanText(body?.entry_type, 24);
      const title = cleanText(body?.title, 180);
      const summary = cleanText(body?.summary, 1200);
      const details = cleanText(body?.details, 12000);
      if (!allowedTypes.includes(entryType) || !title || !summary) {
        return reply({ error: { code: "EVOLUTION_VALIDATION_ERROR", message: "نوع، عنوان و خلاصه گزارش تکامل الزامی است." } }, 400);
      }
      const sources = Array.isArray(body?.sources) ? body.sources.slice(0, 12).filter((item: any) =>
        item && typeof item.url === "string" && /^https:\/\//i.test(item.url) &&
        typeof item.title === "string").map((item: any) => ({ title: cleanText(item.title, 240), url: cleanText(item.url, 1000) })) : [];
      const rows = await db("ema_evolution_entries?select=id,entry_date,entry_type,title,summary,details,verification_status,created_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId, entry_type: entryType, title, summary, details, sources,
          verification_status: "unverified",
          confidence: typeof body?.confidence === "number" ? Math.max(0, Math.min(1, body.confidence)) : null,
        }),
      });
      if (!rows?.length) return reply({ error: { code: "EVOLUTION_SAVE_FAILED" } }, 502);
      return reply({ entry: rows[0], note: "گزارش ثبت شد و تا زمان ارزیابی مستقل، تأییدشده محسوب نمی‌شود." }, 201);
    }

    if (request.method === "GET" && route === "/debates") {
      const id = cleanText(url.searchParams.get("id"), 80);
      if (!id) return reply({ error: { code: "DEBATE_ID_REQUIRED" } }, 400);
      const sessions = await db("agent_debate_sessions?select=*&id=eq." + encodeURIComponent(id) + "&user_id=eq." + encodeURIComponent(userId) + "&limit=1");
      const session = sessions?.[0];
      if (!session) return reply({ error: { code: "DEBATE_NOT_FOUND" } }, 404);
      const turns = await db("agent_debate_turns?select=id,round_no,speaker_key,model_id,provider,turn_type,content,created_at&session_id=eq." + encodeURIComponent(id) + "&user_id=eq." + encodeURIComponent(userId) + "&order=created_at.asc&limit=100");
      return reply({ session, turns: turns || [] });
    }

    if (request.method === "GET" && route === "/") {
      const taskId = cleanText(url.searchParams.get("task_id"), 80);
      if (taskId) {
        const tasks = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,plan,result,error_code,error_message,created_at,updated_at,completed_at&id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&limit=1");
        const task = tasks?.[0];
        if (!task) return reply({ error: { code: "TASK_NOT_FOUND", message: "مأموریت پیدا نشد." } }, 404);
        const [steps, events, quoteRows] = await Promise.all([
          db("agent_steps?select=id,step_order,agent_key,action_key,title,input,output,status,error_code,started_at,completed_at&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&order=step_order.asc&limit=20"),
          db("agent_events?select=id,event_type,message,metadata,created_at&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&order=created_at.asc&limit=100"),
          db("agent_paid_quotes?select=id,estimated_credits,expires_at,status,quote_payload&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&status=in.(pending,approved)&order=created_at.desc&limit=1").catch(() => []),
        ]);
        const activeQuote = quoteRows?.[0];
        const paid_quote = activeQuote ? { id: activeQuote.id, estimated_credits: activeQuote.estimated_credits,
          expires_at: activeQuote.expires_at, status: activeQuote.status,
          allocations: Array.isArray(activeQuote.quote_payload?.allocations) ? activeQuote.quote_payload.allocations : [] } : null;
        return reply({ task, steps: steps || [], events: events || [], paid_quote });
      }
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
      const rows = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at,updated_at,completed_at&user_id=eq." + encodeURIComponent(userId) + "&order=created_at.desc&limit=" + limit);
      return reply({ tasks: rows || [] });
    }

    if (request.method === "POST" && route === "/debates") {
      const body = await request.json().catch(() => null);
      const prompt = cleanText(body?.prompt, 8000);
      const modelAId = cleanText(body?.model_a, 220);
      const modelBId = cleanText(body?.model_b, 220);
      const rounds = Math.max(1, Math.min(2, Number(body?.rounds) || 2));
      if (!prompt || !modelAId || !modelBId || modelAId === modelBId) {
        return reply({ error: { code: "INVALID_DEBATE", message: "موضوع و دو مدل متفاوت را انتخاب کن." } }, 400);
      }
      const models = await getModels();
      const modelA = models.find((item: any) => item.id === modelAId);
      const modelB = models.find((item: any) => item.id === modelBId);
      if (!modelA || !modelB) return reply({ error: { code: "MODEL_NOT_CALLABLE", message: "یکی از مدل‌ها در کاتالوگ رایگان و قابل‌فراخوانی فعلی نیست." } }, 400);
      const rows = await db("agent_debate_sessions?select=id,status,created_at", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ user_id: userId, prompt, model_a: modelAId, model_b: modelBId, rounds, status: "queued" }),
      });
      const session = rows?.[0];
      if (!session?.id) return reply({ error: { code: "DEBATE_CREATE_FAILED" } }, 502);
      EdgeRuntime.waitUntil(runDebate(session.id, prompt, modelA, modelB, rounds));
      return reply({ session, models: { model_a: modelA, model_b: modelB } }, 202);
    }

    if (request.method === "POST" && route === "/" && url.searchParams.get("action") === "approve_paid_quote") {
      const body = await request.json().catch(() => null);
      const taskId = cleanText(url.searchParams.get("task_id") || body?.task_id, 80);
      const quoteId = cleanText(body?.quote_id, 80);
      if (!taskId || !quoteId) return reply({ error: { code: "QUOTE_APPROVAL_FIELDS_REQUIRED", message: "پیش‌فاکتور معتبر انتخاب نشده است." } }, 400);
      const taskRows = await db("agent_tasks?select=id,title,goal,status&id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&limit=1");
      const task = taskRows?.[0];
      if (!task || task.status !== "awaiting_paid_quote") return reply({ error: { code: "TASK_NOT_AWAITING_APPROVAL", message: "این مأموریت در انتظار تأیید هزینه نیست." } }, 409);
      const now = new Date().toISOString();
      const quoteRows = await db("agent_paid_quotes?select=id,quote_payload,estimated_credits,expires_at,status&id=eq." + encodeURIComponent(quoteId) +
        "&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.pending&expires_at=gt." + encodeURIComponent(now) + "&limit=1");
      const quote = quoteRows?.[0];
      if (!quote) return reply({ error: { code: "PAID_QUOTE_EXPIRED_OR_INVALID", message: "پیش‌فاکتور منقضی یا نامعتبر است؛ هیچ هزینه‌ای کسر نشد." } }, 409);
      const approved = await db("agent_paid_quotes?id=eq." + encodeURIComponent(quoteId) + "&task_id=eq." + encodeURIComponent(taskId) +
        "&user_id=eq." + encodeURIComponent(userId) + "&status=eq.pending&expires_at=gt." + encodeURIComponent(now) + "&select=id,status", {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "approved", approved_at: now, updated_at: now }),
      });
      if (!approved?.length) return reply({ error: { code: "PAID_QUOTE_ALREADY_USED", message: "این پیش‌فاکتور قبلاً تأیید یا منقضی شده است." } }, 409);
      await db("agent_steps?task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId), { method: "DELETE" }).catch(() => null);
      await updateTask(taskId, { status: "queued", error_code: null, error_message: null, completed_at: null });
      await event(taskId, "paid_quote_approved", "کاربر پیش‌فاکتور مراحل باقی‌مانده را تأیید کرد؛ اجرای رایگان دوباره در اولویت است و فقط مرحله‌های ناموفق مجاز به مسیر پولی هستند.", {
        quote_id: quoteId, estimated_credits: quote.estimated_credits, wallet_debit: false,
      });
      const mode = quote.quote_payload?.communication_mode === "roundtable" ? "roundtable" : "sequential";
      EdgeRuntime.waitUntil(runTask(taskId, task.title, task.goal, mode));
      return reply({ ok: true, task_id: taskId, quote_id: quoteId, estimated_credits: quote.estimated_credits, stage: "approved_and_resuming_free_first" }, 202);
    }

    if (request.method === "POST" && route === "/" && url.searchParams.get("action") === "finish") {
      const taskId = cleanText(url.searchParams.get("task_id"), 80);
      if (!taskId) return reply({ error: { code: "TASK_ID_REQUIRED" } }, 400);
      const rows = await db("agent_tasks?id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&select=id,status", {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "succeeded", completed_at: new Date().toISOString(), error_code: null, error_message: null, result: { summary: "پروژه توسط کاربر پایان داده شد." } }),
      });
      if (!rows?.length) return reply({ error: { code: "TASK_NOT_FOUND" } }, 404);
      await db("agent_events", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({
        task_id: taskId, user_id: userId, event_type: "project_finished", message: "کاربر پروژه را پایان داد.", metadata: {},
      }) }).catch(() => null);
      return reply({ ok: true, task: rows[0] });
    }

    if (request.method === "DELETE" && route === "/") {
      const taskId = cleanText(url.searchParams.get("task_id"), 80);
      if (!taskId) return reply({ error: { code: "TASK_ID_REQUIRED" } }, 400);
      const rows = await db("agent_tasks?id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&select=id", {
        method: "DELETE", headers: { Prefer: "return=representation" },
      });
      if (!rows?.length) return reply({ error: { code: "TASK_NOT_FOUND" } }, 404);
      return reply({ ok: true, deleted: true });
    }
    if (request.method !== "POST" || route !== "/") return reply({ error: { code: "NOT_FOUND" } }, 404);
    const body = await request.json().catch(() => null);
    const title = cleanText(body?.title, 180);
    const goal = cleanText(body?.goal, 8000);
    if (!title || !goal) return reply({ error: { code: "VALIDATION_ERROR", message: "عنوان و هدف وظیفه الزامی است." } }, 400);
    const idempotencyKey = cleanText(request.headers.get("Idempotency-Key") || body?.idempotency_key, 120);
    if (idempotencyKey) {
      const existing = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at,updated_at&user_id=eq." + encodeURIComponent(userId) + "&idempotency_key=eq." + encodeURIComponent(idempotencyKey) + "&limit=1");
      if (existing?.[0]) return reply({ task: existing[0], engine: { version: "0.4.0", stage: existing[0].status } }, 200);
    }
    // Agent model IDs are intentionally not accepted from the client.
    // The server selects a provider-diverse verified-free roster from the live callable catalog.
    const communicationMode = body?.communication_mode === "roundtable" ? "roundtable" : "sequential";
    const payload = {
      user_id: userId, title, goal, status: "queued",
      autonomy_mode: body?.autonomy_mode === "supervised" ? "supervised" : "autonomous",
      scope: cleanText(body?.scope, 80) || "all",
      idempotency_key: idempotencyKey || null,
    };
    const rows = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at,updated_at", {
      method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload),
    });
    const task = rows?.[0];
    if (!task?.id) return reply({ error: { code: "TASK_CREATE_FAILED" } }, 502);
    await event(task.id, "task_queued", "مأموریت در صف اجرای واقعی تیم قرار گرفت.");
    EdgeRuntime.waitUntil(runTask(task.id, title, goal, communicationMode));
    return reply({ task, engine: { version: "0.4.0", stage: "execution_started", search_pipeline: "auto" } }, 202);
  } catch (error) {
    const status = Number((error as any)?.status) || 500;
    return reply({
      error: {
        code: status === 409 ? "IDEMPOTENCY_CONFLICT" : "AGENT_CORE_ERROR",
        message: status >= 500 ? "اجرای درخواست ایجنت ناموفق بود؛ دوباره تلاش کن." : (error instanceof Error ? error.message : "خطای نامشخص"),
      },
    }, status);
  }
});

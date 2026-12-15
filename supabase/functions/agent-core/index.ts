import "jsr:@supabase/functions-js/edge-runtime.d.ts";
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

// EMA Agent Core v0.3 — authenticated multi-agent execution, research and review.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, idempotency-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });
const cleanText = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const json = (value: string) => { try { return value ? JSON.parse(value) : null; } catch { return null; } };

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "GET" && request.method !== "POST") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);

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
    const response = await fetch(gateway + path, {
      ...init,
      headers: {
        apikey: anonKey, Authorization: authorization,
        "Content-Type": "application/json", Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(path === "/v1/ai/capabilities" ? 30000 : path === "/v1/search/web" ? 18000 : path === "/v1/images/generations" ? 150000 : path === "/v1/media/videos" ? 45000 : 12000),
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
  const getModels = async (type = "chat") => {
    const cacheKey = userId + "|" + type;
    const cached = modelCatalogCache.get(cacheKey);
    if (type !== "chat") {
      if (!["image", "video", "music", "audio_tts", "audio_stt", "audio_sts"].includes(type)) throw new Error("UNSUPPORTED_MODEL_CATEGORY");
      if (cached && Date.now() - cached.fetchedAt < 45_000) return cached.models;
      const catalog = await gatewayFetch("/v1/gisoo/models?type=" + encodeURIComponent(type), { method: "GET" });
      const models = (Array.isArray(catalog?.data) ? catalog.data : []).filter((item: any) => typeof item?.id === "string" && item.id.trim()).map((item: any) => ({
        id: type + ":gisoo:" + item.id, modelId: "gisoo:" + item.id,
        name: String(item.name || item.display_name || item.id), maker: String(item.owned_by || item.provider || "Gisoo"),
        provider: "Gisoo", description: String(item.description || ""), free: item.free === true,
        supportsReasoning: item.capabilities?.reasoning === true, type,
      }));
      modelCatalogCache.set(cacheKey, { models, fetchedAt: Date.now() });
      return models;
    }
    const now = Date.now();
    if (cached && now - cached.fetchedAt < 45_000) return cached.models;
    try {
      const inventory = await gatewayFetch("/v1/ai/capabilities", { method: "GET" });
    const models: any[] = [];
    for (const item of (Array.isArray(inventory?.experiential?.models) ? inventory.experiential.models : [])) {
      if (item?.freeOnly === true && typeof item.id === "string" && item.id.trim()) {
        models.push({
          id: "exp:" + item.id,
          modelId: item.id,
          name: String(item.name || item.id),
          maker: String(item.maker || "Experiential Labs"),
          provider: "Experiential Labs",
          description: String(item.description || ""),
          free: true,
          supportsReasoning: item.supportsReasoning === true,
          contextWindow: Number(item.contextWindow || 0), type: "chat",
        });
      }
    }
    const groq = (Array.isArray(inventory?.chatPriority) ? inventory.chatPriority : [])
      .find((item: any) => String(item?.name || "").toLowerCase() === "groq");
    if (groq?.defaultModel || groq?.model) {
      const id = String(groq.defaultModel || groq.model);
      models.push({
        id: "groq:" + id, modelId: id, name: id, maker: "Groq",
        provider: "Groq", description: "مسیر رایگان گفت‌وگوی ایما", free: true,
        supportsReasoning: false, contextWindow: 0, type: "chat",
      });
    }
    const gisooChat = (Array.isArray(inventory?.netarz?.catalogs) ? inventory.netarz.catalogs : [])
      .find((item: any) => item?.type === "chat");
    for (const item of (Array.isArray(gisooChat?.models) ? gisooChat.models : [])) {
      if (item?.free === true && typeof item.id === "string" && item.id.trim()) {
        models.push({
          id: "gisoo:" + item.id, modelId: item.id,
          name: String(item.name || item.id), maker: "Gisoo",
          provider: "Gisoo Free", description: "مدل رایگان تأییدشدهٔ گیسو",
          free: true, supportsReasoning: false, contextWindow: 0,
        });
      }
    }
      try {
      const gisooCatalog = await gatewayFetch("/v1/gisoo/models?type=chat", { method: "GET" });
      for (const item of (Array.isArray(gisooCatalog?.data) ? gisooCatalog.data : [])) {
        if (typeof item?.id !== "string" || !item.id.trim()) continue;
        const isFree = item.free === true;
        models.push({
          id: (isFree ? "gisoo:" : "gisoo_paid:") + item.id,
          modelId: item.id,
          name: String(item.name || item.display_name || item.id),
          maker: String(item.owned_by || item.provider || "Gisoo"),
          provider: "Gisoo",
          description: String(item.description || ""),
          free: isFree,
          supportsReasoning: item.capabilities?.reasoning === true,
          type: "chat",
        });
      }
    } catch (error) {
      console.warn("EMA live Gisoo chat catalog unavailable for agent picker", error instanceof Error ? error.message : "unknown");
    }
    const seen = new Set<string>();
      const uniqueModels = models.filter((item) => !seen.has(item.id) && seen.add(item.id));
      if (uniqueModels.length) modelCatalogCache.set(cacheKey, { models: uniqueModels, fetchedAt: Date.now() });
      return uniqueModels;
    } catch (error) {
      // A brief provider outage should not invalidate a recently verified catalog.
      if (cached && now - cached.fetchedAt < 5 * 60_000) return cached.models;
      throw error;
    }
  };

  const invokeModel = async (model: any, messages: any[], maxTokens = 1800) => {
    const provider = String(model.id).startsWith("groq:") ? "auto" :
      String(model.id).startsWith("gisoo_paid:") ? "gisoo" :
      String(model.id).startsWith("gisoo:") ? "gisoo_free" :
      "experiential_model:" + model.modelId;
    const data = await gatewayFetch("/chat/completions", {
      method: "POST",
      body: JSON.stringify({
        provider, model: model.modelId, messages, stream: false,
        allow_paid: provider === "gisoo",
        max_tokens: Math.max(256, Math.min(3000, maxTokens)), temperature: 0.35,
        app_version: "127",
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
      model: String(data?.ema_provider?.model || model.modelId),
    };
  };

  const invokeWithFallback = async (primary: any, messages: any[], maxTokens = 1800, alternates: any[] = [], deadlineAt = Number.MAX_SAFE_INTEGER) => {
    const candidates = [primary, ...alternates.filter((item) => item?.id && item.id !== primary?.id)].slice(0, 4);
    let lastError: unknown = null;
    for (let index = 0; index < candidates.length; index++) {
      if (Date.now() > deadlineAt - 5000) throw new Error("AGENT_TASK_DEADLINE_EXCEEDED");
      try {
        const result = await invokeModel(candidates[index], messages, maxTokens);
        return { ...result, fallback_used: index > 0 };
      } catch (error) {
        lastError = error;
        console.warn("EMA agent model attempt failed", candidates[index]?.provider, candidates[index]?.modelId,
          error instanceof Error ? error.message.slice(0, 120) : "MODEL_ERROR");
      }
    }
    throw lastError instanceof Error ? lastError : new Error("ALL_AGENT_MODELS_FAILED");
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

  const runTask = async (taskId: string, title: string, goal: string, modelOverrides: Record<string, string> = {}, communicationMode = "sequential", mediaOverrides: Record<string, string> = {}) => {
    const deadlineAt = Date.now() + 140000;
    try {
      await updateTask(taskId, { status: "running", started_at: new Date().toISOString(), attempt_count: 1 });
      await event(taskId, "task_started", "مدیر پروژه اجرای واقعی مأموریت را آغاز کرد.", {
        communication_mode: communicationMode,
        collaboration_policy: communicationMode === "roundtable" ? "bounded_peer_handoff_and_review" : "ordered_handoff",
      });
      const models = await getModels();
      if (!models.length) throw new Error("NO_CALLABLE_FREE_MODELS");
      const uniqueCallableModels = [...new Map(models.map((item: any) => [item.id, item])).values()];
      const providerGroups = new Map<string, any[]>();
      const modelRank = (model: any) => /luna|gpt-6/i.test(String(model.modelId)) ? 0 : /deepseek/i.test(String(model.modelId)) ? 1 : /groq/i.test(String(model.provider)) ? 3 : 2;
      for (const model of uniqueCallableModels.sort((a: any, b: any) => modelRank(a) - modelRank(b))) {
        const maker = String(model.maker || model.provider || model.modelId).toLowerCase();
        if (!providerGroups.has(maker)) providerGroups.set(maker, []);
        providerGroups.get(maker)!.push(model);
      }
      const preferred: any[] = [];
      const modelGroups = [...providerGroups.values()];
      const maxModelsPerMaker = Math.max(0, ...modelGroups.map((group) => group.length));
      for (let modelIndex = 0; modelIndex < maxModelsPerMaker; modelIndex++) {
        for (const group of modelGroups) {
          const candidate = group[modelIndex];
          if (candidate) preferred.push(candidate);
        }
      }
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
        { key: "manager", title: "مدیر پروژه", task: "هدف را به معیار موفقیت، برنامه و تقسیم کار روشن تبدیل کن. خروجی مراحل قبلی را بخوان." },
      ];
      if (!video) {
        roles.push({ key: "researcher", title: "پژوهشگر", task: "شواهد، منابع و داده‌های لازم را بررسی کن. URL و تاریخ منابع را حفظ کن؛ منبع یا واقعیت بررسی‌نشده نساز." });
      }
      if (video) {
        roles.push(
          { key: "script", title: "سناریونویس", task: "پیام ویدیو را به سناریو، صحنه‌ها و روایت اجرایی تبدیل کن." },
          { key: "voice", title: "متخصص صدا", task: "گویندگی، لحن، موسیقی و طراحی صدا را با سناریو هماهنگ کن." },
          { key: "director", title: "کارگردان ویدیو", task: "سناریو را به دستور تولید، نماها، حرکت دوربین و مشخصات خروجی تبدیل کن." },
        );
      } else if (design) {
        roles.push(
          { key: "designer", title: "طراح تخصصی", task: "راه‌حل بصری، ترکیب‌بندی، رنگ، مواد، ابعاد و جزئیات اجرایی را طراحی کن." },
          { key: "editor", title: "ویراستار طراحی", task: "مشخصات و خروجی طراحی را از نظر انسجام، امکان اجرا و جزئیات اصلاح کن." },
        );
      } else {
        roles.push(
          { key: "writer", title: "متخصص اجرا و نگارش", task: "بر اساس تحلیل و منابع، بخش اصلی درخواست را با جزئیات و خروجی قابل استفاده انجام بده." },
          { key: "editor", title: "ویراستار", task: "خروجی را از نظر انسجام، دقت، لحن و کامل بودن یکپارچه و اصلاح کن." },
        );
      }
      roles.push(
        { key: "critic", title: "منتقد مستقل", task: "خروجی را از دید مخالف نقد کن؛ نقص‌ها، تناقض‌ها و راه‌های شکست را دقیق و اولویت‌بندی‌شده بنویس." },
        { key: "revision", title: "متخصص اصلاح و بازنگری", task: "نقد را بخوان و نسخه اصلاح‌شده بساز. برای هر ایراد مهم تغییر انجام‌شده و موارد حل‌نشده را مشخص کن." },
        { key: "security", title: "بازبین امنیت و ریسک", task: "حریم خصوصی، امنیت، ایمنی، هزینه و ریسک‌های حقوقی را بررسی کن و اصلاح‌های لازم را پیشنهاد بده." },
        { key: "quality", title: "کنترل کیفیت و تحویل", task: "همه خروجی‌ها، نقد، اصلاح و ریسک‌ها را جمع‌بندی کن و نسخه نهایی قابل تحویل را همراه منابع، محدودیت‌ها و کارهای انجام‌نشده ارائه بده." },
      );
      const chosen = roles.map((role, index) => {
        const requestedId = cleanText(modelOverrides[role.key], 220);
        return preferred.find((item: any) => item.id === requestedId) || preferred[index] || preferred[0];
      });
      const plan = roles.map((role, index) => ({
        step_order: index + 1, agent_key: role.key, title: role.title,
        model_id: chosen[index].modelId, model_label: chosen[index].name,
        provider: chosen[index].provider, action_key: "llm_" + role.key,
        instruction: role.task,
      }));
      await updateTask(taskId, { plan, status: "running" });
      await event(taskId, "plan_ready", "برنامه تخصصی " + plan.length + " مرحله‌ای با مدل‌های قابل‌فراخوانی آماده شد.", {
        steps: plan.map((item) => ({ agent_key: item.agent_key, title: item.title, model: item.model_label, provider: item.provider })),
      });

      // A real, bounded peer discussion happens before execution hand-off.
      // Three specialists speak in sequence for two rounds; every turn receives
      // the visible messages already written by the other participants.
      const discussionParticipants = plan;
      const discussionTranscript: any[] = [];
      if (communicationMode === "roundtable" && discussionParticipants.length >= 3) {
        // Every member speaks in round one; the manager, critic and final quality reviewer
        // return in round two to challenge and reconcile the team's proposals.
        const secondRoundKeys = new Set(["manager", "critic", "quality"]);
        const discussionTurns = [
          ...discussionParticipants.map((speaker, index) => ({ speaker, round: 1, index })),
          ...discussionParticipants.filter((speaker) => secondRoundKeys.has(speaker.agent_key))
            .map((speaker, index) => ({ speaker, round: 2, index })),
        ];
        for (const turn of discussionTurns) {
            if (Date.now() > deadlineAt - 55000) {
              await event(taskId, "roundtable_limit", "برای حفظ زمان اجرای مراحل اصلی، گفت‌وگوی گروهی پس از تکمیل نوبت‌های در دسترس متوقف شد.", {
                completed_turns: discussionTranscript.length, planned_turns: discussionTurns.length,
              });
              break;
            }
            const round = turn.round;
            const participantIndex = turn.index;
            const speaker = turn.speaker;
            const receiver = discussionParticipants[(discussionParticipants.indexOf(speaker) + 1) % discussionParticipants.length];
            const model = chosen[speaker.step_order - 1];
            const visibleTranscript = discussionTranscript.map((turn, turnIndex) =>
              (turnIndex + 1) + ". " + turn.title + " [" + turn.model + " / " + turn.provider + "] → " + turn.receiverTitle + "\n" + turn.content
            ).join("\n\n");
            await event(taskId, "agent_started", speaker.title + " وارد گفت‌وگوی گروهی شد؛ دور " + round + ".", {
              agent_key: speaker.agent_key, model: model.name, provider: model.provider, discussion_round: round,
            });
            let response = await invokeWithFallback(model, [
              { role: "system", content: "تو عضو یک تیم کاری چندایجنتی هستی. با همکارانت گفت‌وگوی واقعی و حرفه‌ای انجام بده. فقط پیام‌های قابل مشاهده همکاران را نقد کن؛ توافق‌ها، اختلاف‌ها، داده‌های ناقص و سؤال‌های لازم را روشن کن. پاسخ را کوتاه، دقیق و اجرایی بنویس. زنجیره فکر پنهان را ارائه نکن." },
              { role: "user", content:
                "عنوان مأموریت: " + title + "\nهدف: " + goal + "\nنقش تو: " + speaker.title + "\nمدل فعال تو: " + model.name +
                (visibleTranscript ? "\n\nگفت‌وگوی ثبت‌شده تا این لحظه:\n" + visibleTranscript.slice(-1800) : "\nاین نوبت آغاز بحث است؛ تحلیل اولیه و پرسش‌های مهم را مطرح کن.") +
                "\n\nپیام تو برای همکار بعدی: " + receiver.title +
                "\nبه حرف همکاران پاسخ بده، اگر با چیزی مخالفی دلیل بیاور و در پایان یک پیشنهاد مشترک یا موضوع حل‌نشده مشخص کن."
              },
            ], 720, preferred, deadlineAt);
            const turn = {
              round, agent_key: speaker.agent_key, title: speaker.title,
              receiver_key: receiver.agent_key, receiverTitle: receiver.title,
              model: response.model, provider: response.provider, content: response.content,
            };
            discussionTranscript.push(turn);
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
            input: { goal, instruction: step.instruction, model_id: model.modelId, provider: model.provider },
            status: "running", started_at: new Date().toISOString(),
          }),
        });
        const stepId = inserted?.[0]?.id;
        await event(taskId, "agent_started", step.title + " کار را شروع کرد.", {
          agent_key: step.agent_key, model: model.name, provider: model.provider,
        });
        if (Date.now() > deadlineAt - 5000) throw new Error("AGENT_TASK_DEADLINE_EXCEEDED");
        if (index > 0) await event(taskId, "agent_handoff", "خروجی به متخصص بعدی تحویل شد.", {
          from: plan[index - 1].agent_key, to: step.agent_key,
        });
        let response = await invokeWithFallback(model, [
          { role: "system", content: "تو یکی از متخصصان اجرایی دفتر EMA هستی. فقط خروجی واقعی و قابل استفاده تولید کن. اگر اطلاعاتی نداری شفاف بگو. هیچ منبع، فایل، آزمایش یا اقدام بیرونی را جعل نکن. زنجیره فکر پنهان را ارائه نکن؛ فقط نتیجه، دلایل کوتاه و محدودیت‌ها را بنویس." },
          { role: "user", content:
            "عنوان پروژه: " + title + "\nهدف اصلی: " + goal + "\nنقش تو: " + step.title +
            "\nوظیفه تخصصی: " + step.instruction +
            (researchContext ? "\nمنابع وب گردآوری‌شده (فقط از این منابع به‌عنوان منبع بررسی‌شده یاد کن؛ ارجاع [n] را حفظ کن و URL دقیق را کنار ادعا بیاور):\n" + researchContext.slice(0, 3500) : "\nمنبع وب گردآوری نشده؛ ادعای جست‌وجو یا استناد نکن.") +
            (discussionTranscript.length ? "\n\nگفت‌وگوی واقعی پیش از اجرا؛ این پیام‌ها میان اعضای تیم ردوبدل شده‌اند و باید در ادامهٔ کار لحاظ شوند:\n" + discussionTranscript.map((turn, turnIndex) => (turnIndex + 1) + ". " + turn.title + " ⇢ " + turn.receiverTitle + " [" + turn.model + " / " + turn.provider + "]\n" + turn.content).join("\n\n").slice(0, 2200) : "") +
            (completed.length ? (communicationMode === "roundtable"
              ? "\nمیزگرد همکاران: خروجی‌های زیر پیام‌های واقعی متخصصان قبلی در همین مأموریت هستند. به نکات مرتبط آن‌ها پاسخ بده، اختلاف یا وابستگی را روشن کن و اگر لازم است پیشنهاد اصلاح مشخص بده:\n"
              : "\nگزارش خروجی همه متخصصان قبلی:\n") +
              completed.map((item, itemIndex) => (itemIndex + 1) + ". " + item.agent_title + "\n" + item.content).join("\n\n").slice(0, 3800) : "") +
            "\nخروجی را فارسی، ساختارمند و قابل تحویل بنویس."
          },
        ], index === plan.length - 1 ? 1100 : 750, preferred, deadlineAt);
        const mediaModel = mediaOverrides[step.agent_key];
        if (mediaModel && step.agent_key === "designer") {
          const generated = await gatewayFetch("/v1/images/generations", {
            method: "POST",
            body: JSON.stringify({ model: mediaModel, prompt: response.content.slice(0, 3500), n: 1, size: "1024x1024" }),
          });
          const imageUrls = (Array.isArray(generated?.data) ? generated.data : [])
            .map((item: any) => String(item?.url || "")).filter((value: string) => value.startsWith("https://"));
          response = { ...response, content: response.content + "\n\nخروجی تصویرسازی با مدل " + mediaModel + " ثبت شد." +
            (imageUrls.length ? "\n" + imageUrls.map((url: string, index: number) => "تصویر " + (index + 1) + ": " + url).join("\n") : "") };
        }
        if (mediaModel && step.agent_key === "director") {
          const generated = await gatewayFetch("/v1/media/videos", {
            method: "POST",
            body: JSON.stringify({ model: mediaModel, prompt: response.content.slice(0, 3500), seconds: 5, size: "auto" }),
          });
          const jobId = String(generated?.ema_job_id || generated?.id || "");
          response = { ...response, content: response.content + "\n\nدرخواست تولید ویدیو با مدل " + mediaModel + " ثبت شد." +
            (jobId ? "\nشناسهٔ کار ویدیو: " + jobId : "\nوضعیت: " + String(generated?.status || "در صف")) };
        }
        if (response.fallback_used) await event(taskId, "model_fallback", "مدل اصلی پاسخ نداد؛ ایما به مدل جایگزین قابل‌دسترسی منتقل شد.", {
          agent_key: step.agent_key, provider: response.provider, model: response.model,
        });
        const output = {
          content: response.content, provider: response.provider, model: response.model,
          agent_key: step.agent_key, agent_title: step.title,
        };
        if (stepId) await db("agent_steps?id=eq." + encodeURIComponent(stepId) + "&user_id=eq." + encodeURIComponent(userId), {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "succeeded", output, completed_at: new Date().toISOString() }),
        });
        completed.push(output);
        previous = response.content;
        await event(taskId, "agent_message", step.title + " پاسخ خود را ثبت کرد.", {
          agent_key: step.agent_key, provider: response.provider, model: response.model, output_preview: response.content.slice(0, 1200),
        });
        const nextStep = plan[index + 1];
        if (nextStep) await event(taskId, "agent_message_sent",
          step.title + " ⇢ " + nextStep.title + ": " + response.content.slice(0, 900),
          { from: step.agent_key, to: nextStep.agent_key, content_preview: response.content.slice(0, 900),
            provider: response.provider, model: response.model, message_kind: "agent_handoff" });
      }
      const result = {
        summary: previous, steps: completed,
        sources: researchSources.map((source) => ({ citation: source.citation, title: source.title, url: source.url, snippet: source.snippet, published: source.published })),
        research_performed: researchIntent,
        models_used: completed.map((item) => ({ agent: item.agent_title, provider: item.provider, model: item.model })),
        completed_at: new Date().toISOString(),
      };
      await updateTask(taskId, { status: "succeeded", result, completed_at: new Date().toISOString(), error_code: null, error_message: null });
      await event(taskId, "task_completed", "مأموریت با خروجی نهایی تکمیل شد.", {
        models_used: result.models_used, sources_count: researchSources.length,
        revision_stage: completed.some((item) => item.agent_key === "revision"),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "AGENT_EXECUTION_FAILED";
      await updateTask(taskId, { status: "failed", error_code: detail.slice(0, 100), error_message: detail.slice(0, 500), completed_at: new Date().toISOString() }).catch(() => null);
      await event(taskId, "task_failed", "اجرای مأموریت متوقف شد؛ جزئیات خطا ثبت شد.", { code: detail.slice(0, 120) }).catch(() => null);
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
      const modelType = cleanText(url.searchParams.get("type") || "chat", 24);
      const models = await getModels(modelType);
      return reply({ models, type: modelType, refreshed_at: new Date().toISOString(), source: modelType === "chat" ? "live_chat_catalog" : "live_gisoo_media_catalog", free_only: modelType === "chat",
        engine: { version: "0.3.0", agent_roles: 8, bounded_model_fallback: true, review_revision: true, execution_budget_ms: 140000 },
        web_search: { configured: !!Deno.env.get("EMA_SEARCH_API_KEY"), provider: Deno.env.get("EMA_SEARCH_PROVIDER") || "brave" } });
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
        const [steps, events] = await Promise.all([
          db("agent_steps?select=id,step_order,agent_key,action_key,title,input,output,status,error_code,started_at,completed_at&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&order=step_order.asc&limit=20"),
          db("agent_events?select=id,event_type,message,metadata,created_at&task_id=eq." + encodeURIComponent(taskId) + "&user_id=eq." + encodeURIComponent(userId) + "&order=created_at.asc&limit=100"),
        ]);
        return reply({ task, steps: steps || [], events: events || [] });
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

    if (request.method !== "POST" || route !== "/") return reply({ error: { code: "NOT_FOUND" } }, 404);
    const body = await request.json().catch(() => null);
    const title = cleanText(body?.title, 180);
    const goal = cleanText(body?.goal, 8000);
    if (!title || !goal) return reply({ error: { code: "VALIDATION_ERROR", message: "عنوان و هدف وظیفه الزامی است." } }, 400);
    const idempotencyKey = cleanText(request.headers.get("Idempotency-Key") || body?.idempotency_key, 120);
    if (idempotencyKey) {
      const existing = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at,updated_at&user_id=eq." + encodeURIComponent(userId) + "&idempotency_key=eq." + encodeURIComponent(idempotencyKey) + "&limit=1");
      if (existing?.[0]) return reply({ task: existing[0], engine: { version: "0.3.0", stage: existing[0].status } }, 200);
    }
    const rawAgentModels = body?.agent_models && typeof body.agent_models === "object" && !Array.isArray(body.agent_models) ? body.agent_models : {};
    const rawMediaModels = body?.agent_media_models && typeof body.agent_media_models === "object" && !Array.isArray(body.agent_media_models) ? body.agent_media_models : {};
    const allowPaidModels = body?.allow_paid_models === true;
    const requestedDefaultModelId = cleanText(body?.default_model_id, 220);
    const communicationMode = body?.communication_mode === "roundtable" ? "roundtable" : "sequential";
    const agentModels: Record<string, string> = {};
    const callableModels = await getModels();
    for (const [agentKey, requestedModel] of Object.entries(rawAgentModels)) {
      const modelId = cleanText(requestedModel, 220);
      if (modelId && callableModels.some((item: any) => item.id === modelId)) {
        const selected = callableModels.find((item: any) => item.id === modelId);
        if (selected?.free !== true && !allowPaidModels) return reply({ error: { code: "PAID_MODEL_CONFIRMATION_REQUIRED", message: "برای استفاده از مدل پولی، هزینهٔ مصرف باید صریحاً تأیید شود." } }, 409);
        agentModels[cleanText(agentKey, 80)] = modelId;
      } else if (modelId) return({ error: { code: "MODEL_NOT_CALLABLE", message: "مدل انتخاب‌شده دیگر در فهرست مدل‌های قابل‌فراخوانی نیست؛ فهرست را تازه‌سازی کن." } }, 400);
    }
    const agentMediaModels: Record<string, string> = {};
    const mediaCategories: Record<string, string> = { designer: "image", director: "video" };
    for (const [agentKey, requestedModel] of Object.entries(rawMediaModels)) {
      const type = mediaCategories[cleanText(agentKey, 80)];
      const modelId = cleanText(requestedModel, 220);
      if (!type || !modelId.startsWith("gisoo:")) return reply({ error: { code: "MEDIA_MODEL_ROLE_INVALID", message: "مدل رسانه‌ای برای نقش انتخاب‌شده معتبر نیست." } }, 400);
      const compatible = await getModels(type);
      const selectedMediaModel = compatible.find((item: any) => item.modelId === modelId);
      if (!selectedMediaModel) return reply({ error: { code: "MEDIA_MODEL_NOT_CALLABLE", message: "مدل انتخاب‌شده در کاتالوگ زندهٔ گیسو برای این نوع کار وجود ندارد." } }, 400);
      if (selectedMediaModel.free !== true && !allowPaidModels) return reply({ error: { code: "PAID_MODEL_CONFIRMATION_REQUIRED", message: "برای استفاده از مدل رسانه‌ای پولی، هزینهٔ مصرف باید صریحاً تأیید شود." } }, 409);
      agentMediaModels[cleanText(agentKey, 80)] = modelId;
    }
    if (requestedDefaultModelId) {
      const selectedDefaultModel = callableModels.find((item: any) => item.id === requestedDefaultModelId);
      if (!selectedDefaultModel) {
        return reply({ error: { code: "DEFAULT_MODEL_NOT_CALLABLE", message: "مدل پیش‌فرض انتخاب‌شده دیگر قابل‌فراخوانی نیست؛ فهرست مدل‌ها را تازه‌سازی کن." } }, 400);
      }
      if (selectedDefaultModel.free !== true && !allowPaidModels) return reply({ error: { code: "PAID_MODEL_CONFIRMATION_REQUIRED", message: "برای استفاده از مدل پیش‌فرض پولی، هزینهٔ مصرف باید صریحاً تأیید شود." } }, 409);
      // The global default is the project manager's model only. Other agents keep
      // their own manual choices or receive a distinct automatic assignment.
      if (!agentModels.manager) agentModels.manager = requestedDefaultModelId;
    }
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
    EdgeRuntime.waitUntil(runTask(task.id, title, goal, agentModels, communicationMode, agentMediaModels));
    return reply({ task, engine: { version: "0.3.0", stage: "execution_started", search_pipeline: "auto" } }, 202);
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

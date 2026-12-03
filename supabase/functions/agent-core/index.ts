// EMA Agent Core v0.1 — authenticated durable task intake.
// This first slice persists tasks only. Planning/execution are deliberately added
// in later phases; never report a task as completed merely because it was queued.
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

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "GET" && request.method !== "POST") {
    return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  }

  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return reply({ error: { code: "UNAUTHORIZED", message: "برای استفاده از ایجنت وارد حساب شو." } }, 401);
  }

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return reply({ error: { code: "SERVER_CONFIG_MISSING" } }, 503);
  }

  const identityResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!identityResponse?.ok) {
    return reply({ error: { code: "UNAUTHORIZED", message: "نشست معتبر نیست؛ دوباره وارد حساب شو." } }, 401);
  }
  const identity = await identityResponse.json().catch(() => ({}));
  if (typeof identity?.id !== "string") return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const userId = identity.id as string;

  const db = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(12000),
    });
    const raw = await response.text();
    let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
    if (!response.ok) {
      console.error("EMA agent database request failed", response.status, String(raw).slice(0, 300));
      const error = new Error(data?.message || "AGENT_DATABASE_ERROR");
      (error as any).status = response.status;
      throw error;
    }
    return data;
  };

  try {
    if (request.method === "GET") {
      const url = new URL(request.url);
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
      const rows = await db(
        `agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at,updated_at,completed_at&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=${limit}`,
      );
      return reply({ tasks: rows || [] });
    }

    let body: any;
    try { body = await request.json(); } catch { return reply({ error: { code: "INVALID_JSON" } }, 400); }
    const title = cleanText(body?.title, 180);
    const goal = cleanText(body?.goal, 8000);
    if (!title || !goal) {
      return reply({ error: { code: "VALIDATION_ERROR", message: "عنوان و هدف وظیفه الزامی است." } }, 400);
    }
    const idempotencyKey = cleanText(
      request.headers.get("Idempotency-Key") || body?.idempotency_key,
      120,
    ) || null;
    const payload = {
      user_id: userId,
      title,
      goal,
      status: "queued",
      autonomy_mode: body?.autonomy_mode === "supervised" ? "supervised" : "autonomous",
      scope: cleanText(body?.scope, 80) || "all",
      idempotency_key: idempotencyKey,
    };
    const rows = await db("agent_tasks?select=id,title,goal,status,autonomy_mode,scope,created_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    const task = Array.isArray(rows) ? rows[0] : null;
    if (!task?.id) return reply({ error: { code: "TASK_CREATE_FAILED" } }, 502);
    await db("agent_events", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        task_id: task.id,
        user_id: userId,
        event_type: "task_queued",
        message: "وظیفه در صف ایجنت ثبت شد.",
        metadata: { engine_version: "0.1.0" },
      }),
    });
    return reply({ task, engine: { version: "0.1.0", stage: "intake_only" } }, 202);
  } catch (error) {
    const status = Number((error as any)?.status) || 500;
    return reply({
      error: {
        code: status === 409 ? "IDEMPOTENCY_CONFLICT" : "AGENT_CORE_ERROR",
        message: status >= 500 ? "ثبت وظیفه در ایجنت ناموفق بود." : (error instanceof Error ? error.message : "خطای نامشخص"),
      },
    }, status);
  }
});

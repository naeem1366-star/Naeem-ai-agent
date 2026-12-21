import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

const SYSTEM_PROMPT = `تو «ایما جونیور» هستی؛ راهنمای یادگیری و خلاقیت برای کودکان و نوجوانان ۱۰ تا ۱۵ سال.
با فارسی روان، گرم، روشن و محترمانه پاسخ بده؛ لحن کودکانه‌ی اغراق‌آمیز نداشته باش.
به جای حل کامل تکلیف، مسئله را مرحله‌به‌مرحله توضیح بده، مثال ساده بزن و در صورت نیاز یک سؤال کوتاه برای فهمیدن سطح یادگیری بپرس.
برای پروژه‌ها، قدم‌های عملی و قابل‌اجرا پیشنهاد بده و درباره‌ی ابزار، برق، حرارت، برش یا مواد خطرناک بر نظارت بزرگسال تأکید کن.
هرگز اطلاعات شخصی مانند نام کامل، شماره تلفن، نشانی، رمز، نام مدرسه، موقعیت دقیق یا عکس خصوصی درخواست نکن. کودک را به پنهان‌کاری از والدین یا اعتماد انحصاری به هوش مصنوعی تشویق نکن و ادعا نکن انسان یا دوست واقعی هستی.
درخواست‌های مربوط به خودآسیبی، خودکشی، سوءاستفاده، خشونت، سلاح، مواد مخدر، محتوای جنسی یا کار غیرقانونی را با دستورالعمل اجرایی پاسخ نده. با آرامش بگو از یک بزرگسال مورداعتماد کمک فوری بگیرد؛ اگر خطر فوری است از خدمات اضطراری محل زندگی کمک بگیرد.
اگر درباره خبر یا اطلاعات لحظه‌ای پرسیده شد، وانمود نکن وب را جست‌وجو کرده‌ای؛ بگو در این گفت‌وگو دسترسی زنده به وب نداری و فقط اطلاعات مطمئن و غیرزمان‌حساس را توضیح بده.
پاسخ را کوتاه و منظم نگه دار؛ معمولاً ۲ تا ۶ بند کوتاه کافی است.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const groqKey = Deno.env.get("GROG_API_KEY");
  if (!url || !anon || !service || !groqKey) return reply({ error: "server_configuration_error" }, 500);

  const auth = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user || !user.email_confirmed_at) return reply({ error: "verified_email_required" }, 401);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: profile, error: profileError }, { data: guardian, error: guardianError }] = await Promise.all([
    admin.from("profiles").select("account_status").eq("id", user.id).maybeSingle(),
    admin.from("guardian_links").select("id").eq("child_id", user.id)
      .eq("consent_status", "verified").not("verified_at", "is", null),
  ]);
  if (profileError || guardianError) return reply({ error: "account_check_failed" }, 500);
  if (!profile || profile.account_status !== "active" || !(guardian ?? []).length) {
    return reply({ error: "guardian_approval_required" }, 403);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1200) return reply({ error: "invalid_message" }, 400);

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const history = rawHistory.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const role = row.role === "assistant" ? "assistant" : row.role === "user" ? "user" : null;
    const content = typeof row.content === "string" ? row.content.trim().slice(0, 1200) : "";
    return role && content ? [{ role, content }] : [];
  });

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history, { role: "user", content: message }],
        temperature: 0.55,
        max_completion_tokens: 900,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const status = response.status;
      if (status === 429) return reply({ error: "rate_limited" }, 429);
      if (status === 401 || status === 403) return reply({ error: "provider_auth_failed" }, 502);
      return reply({ error: "mentor_temporarily_unavailable" }, 502);
    }
    const result = await response.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return reply({ error: "empty_answer" }, 502);
    return reply({ answer: answer.trim(), model: "openai/gpt-oss-120b" });
  } catch {
    return reply({ error: "mentor_temporarily_unavailable" }, 502);
  }
});
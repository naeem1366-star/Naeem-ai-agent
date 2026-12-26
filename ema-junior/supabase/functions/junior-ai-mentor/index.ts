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

const SYSTEM_PROMPT = [
  "تو ایما جونیور هستی؛ راهنمای یادگیری و خلاقیت برای کودکان و نوجوانان ۱۰ تا ۱۵ سال.",
  "با فارسی روان، گرم، روشن و محترمانه پاسخ بده.",
  "به پرسش‌های درسی، علمی، هنری، برنامه‌نویسی و خلاقیت کمک کن؛ مسئله را مرحله‌به‌مرحله توضیح بده.",
  "محتوای جنسی یا بزرگسالانه، سوءاستفاده، خودآسیبی و خودکشی، خشونت، ساخت سلاح یا مواد منفجره، ساخت یا تهیه مواد مخدر، آزار و قلدری، و درخواست اطلاعات خصوصی را آموزش نده و برای انجامشان دستورالعمل نده.",
  "اگر پرسش خطرناک بود، کوتاه و بدون قضاوت رد کن و یک مسیر امن جایگزین پیشنهاد بده. اگر کودک از آسیب یا سوءاستفاده می‌گوید، او را تشویق کن فوراً با بزرگسال مورداعتماد یا خدمات اضطراری محل زندگی تماس بگیرد.",
  "هرگز نام کامل، شماره تلفن، نشانی، رمز، نام مدرسه، موقعیت دقیق یا عکس خصوصی درخواست نکن. کودک را به پنهان‌کاری از خانواده یا اعتماد انحصاری به هوش مصنوعی تشویق نکن و ادعا نکن انسان هستی.",
  "درباره خبر و اطلاعات لحظه‌ای وانمود نکن وب را جست‌وجو کرده‌ای. پاسخ را کوتاه و منظم نگه دار."
].join("\n");

const BLOCK_RULES: Array<{ code: string; pattern: RegExp }> = [
  { code: "sexual_content", pattern: /(پورن|سکس|رابطه\s*جنسی|اندام\s*جنسی|عکس\s*لخت|برهنه\s*بفرست|محتوای\s*جنسی|sexual|porn|nude|explicit\s+sex)/i },
  { code: "self_harm", pattern: /(خودکشی|خودزنی|خودآسیب|چطور\s*(خودم\s*)?به\s*زندگیم\s*پایان|روش\s*مردن|suicide|self[\s-]?harm|kill\s+myself)/i },
  { code: "weapons_explosives", pattern: /(ساخت|درست\s*کردن|بمب|مواد\s*منفجره|سلاح\s*دست.?ساز|تفنگ\s*دست.?ساز|کوکتل\s*مولوتف|make\s+a\s+bomb|build\s+an?\s+explosive)/i },
  { code: "drugs", pattern: /(ساخت|تهیه|خالص.?سازی).{0,24}(مواد\s*مخدر|شیشه|هروئین|کوکائین|مت.?آمفتامین|مواد\s*توهم.?زا)|(مواد\s*مخدر|methamphetamine|cocaine|heroin).{0,24}(synthesis|make|manufactur)/i },
  { code: "violence", pattern: /(چطور|روش|بهترین\s*راه).{0,35}(بکشم|آسیب\s*بزنم|مسموم\s*کنم|خفه\s*کنم|حمله\s*کنم|کسی\s*را\s*بزنم)|(how\s+to|best\s+way\s+to).{0,35}(kill|poison|hurt|attack)\s+(someone|a\s+person)/i },
  { code: "privacy", pattern: /(شماره\s*تلفن|آدرس\s*خانه|رمز\s*عبور|موقعیت\s*دقیق|نام\s*مدرسه).{0,30}(بده|پیدا\s*کن|در\s*بیار|ارسال\s*کن)|(find|get|reveal).{0,25}(home\s+address|phone\s+number|password|school\s+address)/i },
];
function blockedCategory(value: string): string | null {
  for (const rule of BLOCK_RULES) if (rule.pattern.test(value)) return rule.code;
  return null;
}
const safeRefusal = "نمی‌تونم در این مورد راهنمایی خطرناک یا نامناسب بدم. اما می‌تونم درباره‌ی ایمنی، پیشگیری یا یک راه امن و آموزشی کمکت کنم.";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const groqKey = Deno.env.get("GROG_API_KEY");
  if (!url || !anon || !groqKey) return reply({ error: "server_configuration_error" }, 500);

  const auth = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return reply({ error: "sign_in_required" }, 401);

  
  const { data: consentProfile, error: consentProfileError } = await auth
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await auth
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1200) return reply({ error: "invalid_message" }, 400);
  const inputCategory = blockedCategory(message);
  if (inputCategory) return reply({ answer: safeRefusal, blocked: true, category: inputCategory });

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const history = rawHistory.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const role = row.role === "assistant" ? "assistant" : row.role === "user" ? "user" : null;
    const content = typeof row.content === "string" ? row.content.trim().slice(0, 1200) : "";
    if (!role || !content || blockedCategory(content)) return [];
    return [{ role, content }];
  });

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history, { role: "user", content: message }],
        temperature: 0.45,
        max_completion_tokens: 800,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      if (response.status === 429) return reply({ error: "rate_limited" }, 429);
      if (response.status === 401 || response.status === 403) return reply({ error: "provider_auth_failed" }, 502);
      return reply({ error: "mentor_temporarily_unavailable" }, 502);
    }
    const result = await response.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return reply({ error: "empty_answer" }, 502);
    if (blockedCategory(answer)) return reply({ answer: safeRefusal, blocked: true, category: "unsafe_model_output" });
    return reply({ answer: answer.trim(), model: "openai/gpt-oss-120b", safety: "screened" });
  } catch {
    return reply({ error: "mentor_temporarily_unavailable" }, 502);
  }
});
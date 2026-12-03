// Email remains the signup and password-recovery identity.
// Phone is accepted as an alternate username; password verification stays in Supabase Auth.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });

const normalizePhone = (value: string): string => {
  const ascii = value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const digits = ascii.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 15) return "";
  if (ascii.trim().startsWith("+")) return "+" + digits;
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.startsWith("0")) return "+98" + digits.slice(1);
  return "+" + digits;
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ error: { message: "METHOD_NOT_ALLOWED" } }, 405);
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return reply({ error: { message: "AUTH_SERVICE_UNAVAILABLE" } }, 503);
  try {
    const body = await request.json();
    const identifier = String(body?.identifier || "").trim();
    const password = String(body?.password || "");
    const phone = normalizePhone(identifier);
    if (!identifier || password.length < 1 || !phone) {
      return reply({ error: { message: "ایمیل یا شماره موبایل و رمز عبور معتبر وارد کن." } }, 400);
    }
    const lookup = await fetch(
      `${supabaseUrl}/rest/v1/ema_profiles?select=email&phone=eq.${encodeURIComponent(phone)}&limit=1`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: "application/json" }, signal: AbortSignal.timeout(10000) },
    );
    if (!lookup.ok) return reply({ error: { message: "ورود ناموفق بود؛ اطلاعات را بررسی کن." } }, 401);
    const rows = await lookup.json().catch(() => []);
    const email = Array.isArray(rows) ? String(rows[0]?.email || "") : "";
    if (!email) return reply({ error: { message: "ورود ناموفق بود؛ اطلاعات را بررسی کن." } }, 401);
    const auth = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(15000),
    });
    const raw = await auth.text();
    if (!auth.ok) return reply({ error: { message: "ورود ناموفق بود؛ اطلاعات را بررسی کن." } }, auth.status === 429 ? 429 : 401);
    let session: any;
    try { session = JSON.parse(raw); } catch { return reply({ error: { message: "پاسخ سرویس ورود معتبر نیست." } }, 502); }
    return reply(session);
  } catch {
    return reply({ error: { message: "سرویس ورود موقتاً در دسترس نیست." } }, 503);
  }
});

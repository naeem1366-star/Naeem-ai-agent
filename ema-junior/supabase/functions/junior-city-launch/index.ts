import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cityOrigin = Deno.env.get("IMA_CITY_ORIGIN");
  const cityAppKey = Deno.env.get("IMA_CITY_APP_KEY");

  if (!supabaseUrl || !anonKey || !serviceKey || !cityOrigin || !cityAppKey || cityAppKey.length < 32) {
    return reply({ error: "city_service_not_configured" }, 503);
  }

  let origin: URL;
  try {
    origin = new URL(cityOrigin);
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
      return reply({ error: "city_service_not_configured" }, 503);
    }
  } catch {
    return reply({ error: "city_service_not_configured" }, 503);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user || !user.email_confirmed_at) return reply({ error: "verified_email_required" }, 401);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) return reply({ error: "account_check_failed" }, 500);
  if (!profile) return reply({ error: "profile_setup_required" }, 403);
  if (profile.account_status !== "active") return reply({ error: "account_restricted" }, 403);

  try {
    const response = await fetch(new URL("/v1/launch", origin), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cityAppKey}`,
      },
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        member: user.id,
        room: "main",
        canBuild: true,
        canChat: true,
        allowAI: false,
      }),
    });

    if (!response.ok) {
      console.error("junior-city-launch upstream", response.status);
      return reply({ error: "city_unavailable" }, 503);
    }
    const payload = await response.json();
    if (typeof payload.ticket !== "string" || payload.ticket.length < 20) {
      return reply({ error: "city_ticket_invalid" }, 502);
    }
    const cityUrl = new URL("/", origin);
    cityUrl.hash = "ticket=" + encodeURIComponent(payload.ticket);
    return reply({ url: cityUrl.toString() });
  } catch (error) {
    console.error("junior-city-launch request_failed", error instanceof Error ? error.name : "unknown");
    return reply({ error: "city_unavailable" }, 503);
  }
});

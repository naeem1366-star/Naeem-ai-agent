import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return reply({ error: "method_not_allowed" }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply({ error: "server_configuration_error" }, 500);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return reply({ error: "verified_email_required" }, 401);

  
  const { data: consentProfile, error: consentProfileError } = await userClient
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await userClient
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data, error } = await admin.from("missions")
    .select("id,title,description,category,evidence_type,xp_reward,cp_reward,starts_at,ends_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) return reply({ error: "missions_unavailable" }, 500);
  const now = Date.now();
  const active = (data ?? []).filter((mission: { starts_at: string | null; ends_at: string | null }) =>
    (!mission.starts_at || Date.parse(mission.starts_at) <= now) &&
    (!mission.ends_at || Date.parse(mission.ends_at) >= now)
  );
  return reply({ missions: active });
});
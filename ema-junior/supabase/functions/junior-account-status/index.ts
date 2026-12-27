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
  const key = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) return reply({ error: "server_configuration_error" }, 500);

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await supabase.auth.getUser();
  if (authError || !userData.user) return reply({ error: "invalid_session" }, 401);
  const userId = userData.user.id;

  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("id, display_name, account_status").eq("id", userId).maybeSingle();
  if (profileError) return reply({ error: "profile_lookup_failed" }, 500);
  if (!profile) return reply({ status: "profile_setup_required" });
  if (profile.account_status !== "active") return reply({ status: "account_restricted" });

  const { data: consent, error: consentError } = await supabase
    .from("junior_family_consents").select("consent_version, accepted_at").eq("user_id", userId).maybeSingle();
  if (consentError) return reply({ error: "consent_lookup_failed" }, 500);
  if (!consent) return reply({
    status: "family_consent_required",
    profile: { id: profile.id, display_name: profile.display_name },
    guardian_verified: false,
    parent_identity_verified: false,
    social_features_enabled: false,
  });
  return reply({
    status: "active",
    profile: { id: profile.id, display_name: profile.display_name },
    family_consent: consent,
    guardian_verified: false,
    parent_identity_verified: false,
    social_features_enabled: true,
  });
});
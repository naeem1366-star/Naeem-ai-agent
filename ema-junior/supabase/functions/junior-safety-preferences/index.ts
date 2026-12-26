import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET" && req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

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
  if (req.method === "GET") {
    let { data, error } = await admin.from("safety_preferences")
      .select("discoverable_by_city,allow_friend_requests,allow_group_invites,quiet_hours")
      .eq("user_id", user.id).maybeSingle();
    if (error) return reply({ error: "preferences_unavailable" }, 500);
    if (!data) {
      const inserted = await admin.from("safety_preferences")
        .insert({ user_id: user.id })
        .select("discoverable_by_city,allow_friend_requests,allow_group_invites,quiet_hours")
        .single();
      data = inserted.data;
      error = inserted.error;
      if (error || !data) return reply({ error: "preferences_unavailable" }, 500);
    }
    return reply(data);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
  const keys = ["discoverable_by_city", "allow_friend_requests", "allow_group_invites"] as const;
  const update: Record<string, unknown> = { user_id: user.id };
  for (const key of keys) {
    if (typeof body[key] !== "boolean") return reply({ error: "invalid_preferences" }, 400);
    update[key] = body[key];
  }
  if (body.quiet_hours !== undefined) {
    if (!body.quiet_hours || typeof body.quiet_hours !== "object" || Array.isArray(body.quiet_hours)) {
      return reply({ error: "invalid_preferences" }, 400);
    }
    update.quiet_hours = body.quiet_hours;
  }
  const { data, error } = await admin.from("safety_preferences")
    .upsert(update, { onConflict: "user_id" })
    .select("discoverable_by_city,allow_friend_requests,allow_group_invites,quiet_hours")
    .single();
  if (error || !data) return reply({ error: "preferences_save_failed" }, 500);
  return reply(data);
});

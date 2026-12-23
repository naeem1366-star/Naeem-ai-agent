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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !anonKey) return reply({ error: "server_configuration_error" }, 500);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return reply({ error: "invalid_session" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }

  const handle = typeof body.handle === "string" ? body.handle.trim().toLowerCase() : "";
  const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const birthYear = Number(body.birth_year);
  const cityCode = body.city_code == null ? null : String(body.city_code).trim();

  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return reply({ error: "invalid_handle" }, 400);
  if (displayName.length < 1 || displayName.length > 32) return reply({ error: "invalid_display_name" }, 400);
  if (!Number.isInteger(birthYear) || birthYear < 2011 || birthYear > 2016) return reply({ error: "age_range_not_supported" }, 400);
  if (cityCode !== null && cityCode.length > 32) return reply({ error: "invalid_city_code" }, 400);

  const { data, error } = await userClient.rpc("bootstrap_junior_profile_admin", {
    p_user_id: authData.user.id,
    p_handle: handle,
    p_display_name: displayName,
    p_birth_year: birthYear,
    p_city_code: cityCode,
  });
  if (error) {
    const duplicate = /unique|duplicate/i.test(error.message);
    console.error("junior-bootstrap-profile database error", { code: error.code, message: error.message });
    return reply({ error: duplicate ? "handle_unavailable" : "profile_bootstrap_failed" }, duplicate ? 409 : 400);
  }
  return reply({ result: data, next_step: "local_family_consent" });
});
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

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* Account creation needs no profile payload. */ }

  // Account signup is email/password only. The game asks for the player's name.
  const handle = typeof body.handle === "string" ? body.handle.trim().toLowerCase() : "";
  const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const cityCode = body.city_code == null ? null : String(body.city_code).trim();

  if (handle && !/^[a-z0-9_]{3,24}$/.test(handle)) return reply({ error: "invalid_handle" }, 400);
  if (displayName.length > 32) return reply({ error: "invalid_display_name" }, 400);
  if (cityCode !== null && cityCode.length > 32) return reply({ error: "invalid_city_code" }, 400);

  const { data, error } = await userClient.rpc("bootstrap_junior_profile_admin", {
    p_user_id: authData.user.id,
    p_handle: handle || null,
    p_display_name: displayName || null,
    p_birth_year: null,
    p_city_code: cityCode,
  });
  if (error) {
    const duplicate = /unique|duplicate/i.test(error.message);
    console.error("junior-bootstrap-profile database error", { code: error.code, message: error.message });
    return reply({ error: duplicate ? "handle_unavailable" : "profile_bootstrap_failed" }, duplicate ? 409 : 400);
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
  if (!serviceKey) return reply({ error: "server_configuration_error" }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: wallet, error: walletError } = await admin
    .from("junior_wallets")
    .insert({ user_id: authData.user.id, balance_credits: 300 })
    .select("user_id")
    .maybeSingle();
  if (walletError && !/duplicate|unique/i.test(walletError.message)) {
    console.error("junior-bootstrap-profile welcome wallet error", walletError.message);
    return reply({ error: "welcome_credit_grant_failed" }, 500);
  }
  if (wallet) {
    const { error: ledgerError } = await admin.from("junior_credit_ledger").insert({
      user_id: authData.user.id,
      entry_type: "welcome_grant",
      credits_delta: 300,
      balance_after: 300,
      description: "هدیه خوش‌آمدگویی ایما جونیور",
      idempotency_key: "junior-welcome:" + authData.user.id
    });
    if (ledgerError) {
      await admin.from("junior_wallets").delete().eq("user_id", authData.user.id);
      console.error("junior-bootstrap-profile welcome ledger error", ledgerError.message);
      return reply({ error: "welcome_credit_grant_failed" }, 500);
    }
  }
  return reply({
    result: data,
    welcome_credits: wallet ? 300 : 0,
    next_step: "enter_game",
    guardian_approval_required: false,
    age_collection_required: false
  });
});
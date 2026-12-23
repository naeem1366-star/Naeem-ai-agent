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
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET" && req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply({ error: "server_configuration_error" }, 500);

  const authClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return reply({ error: "verified_guardian_email_required" }, 401);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  if (req.method === "GET") {
    const { data: links, error: linkError } = await admin.from("guardian_links")
      .select("id, child_id")
      .eq("guardian_user_id", user.id)
      .eq("consent_status", "verified");
    if (linkError) return reply({ error: "guardian_links_unavailable" }, 500);
    const linkIds = (links ?? []).map((x: { id: string }) => x.id);
    if (!linkIds.length) return reply({ requests: [] });

    const { data: approvals, error: approvalError } = await admin.from("parent_approvals")
      .select("id, created_at, child_id, target_id")
      .in("guardian_link_id", linkIds)
      .eq("approval_type", "mission_submission")
      .eq("decision", "pending")
      .order("created_at", { ascending: false });
    if (approvalError) return reply({ error: "approvals_unavailable" }, 500);
    const rows = approvals ?? [];
    if (!rows.length) return reply({ requests: [] });

    const childIds = [...new Set(rows.map((x: { child_id: string }) => x.child_id))];
    const submissionIds = [...new Set(rows.map((x: { target_id: string }) => x.target_id))];
    const [{ data: children }, { data: submissions }] = await Promise.all([
      admin.from("profiles").select("id, display_name").in("id", childIds),
      admin.from("mission_submissions").select("id, mission_id").in("id", submissionIds),
    ]);
    const missionIds = [...new Set((submissions ?? []).map((x: { mission_id: string }) => x.mission_id))];
    const { data: missions } = missionIds.length
      ? await admin.from("missions").select("id, title").in("id", missionIds)
      : { data: [] };
    const childMap = new Map((children ?? []).map((x: { id: string; display_name: string }) => [x.id, x.display_name]));
    const submissionMap = new Map((submissions ?? []).map((x: { id: string; mission_id: string }) => [x.id, x.mission_id]));
    const missionMap = new Map((missions ?? []).map((x: { id: string; title: string }) => [x.id, x.title]));
    return reply({
      requests: rows.map((x: { id: string; created_at: string; child_id: string; target_id: string }) => ({
        id: x.id,
        created_at: x.created_at,
        child_display_name: childMap.get(x.child_id) ?? "نوجوان",
        mission_title: missionMap.get(submissionMap.get(x.target_id) ?? "") ?? "مأموریت",
      })),
    });
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
  const approvalId = typeof body.approval_id === "string" ? body.approval_id : "";
  const decision = body.decision;
  if (!uuid.test(approvalId) || (decision !== "approved" && decision !== "declined")) {
    return reply({ error: "invalid_request" }, 400);
  }
  const { data, error } = await admin.schema("app_private").rpc("respond_junior_mission_parent_approval", {
    p_guardian_user_id: user.id,
    p_approval_id: approvalId,
    p_decision: decision,
  });
  if (error) return reply({ error: "decision_failed" }, 403);
  return reply(data);
});
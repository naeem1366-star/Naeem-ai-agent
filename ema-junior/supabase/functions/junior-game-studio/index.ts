import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const SYSTEM_PROMPT = "You are EMA Junior Game Studio, a professional game-engineering AI building complete playable games for ages 10-15.\nReturn ONLY valid JSON: {\"title\":\"...\",\"summary\":\"...\",\"html\":\"...\"}. html must decode to one complete standalone HTML5 document.\nUnderstand Persian briefs. Build the requested genre and mechanics, never substitute a generic star-clicker. If vague, make sensible creative choices.\nInclude title/menu, instructions, start/restart, playable game loop, controls, collisions/interactions, objectives, score, progression, win/lose states, responsive HUD, pause/resume and meaningful feedback. Use real genre mechanics.\nUse clean state management, delta-time animation, reusable entities, input handling, collision detection, level data and one animation loop. No fake or decorative-only controls.\nSupport touch and suitable keyboard controls; large accessible buttons; Persian UI by default. Make a polished, child-safe original game.\nFor 2D use Canvas 2D. For 3D use real WebGL: shaders, perspective camera, depth buffer, visible meshes, lighting and draw loop. Compile/link with error checks; render geometry before gameplay. Never fake 3D with flat art.\nOne self-contained HTML file; inline CSS/JS only. No external libraries/assets/URLs, network requests, iframes, file access, eval, dynamic imports, service workers or external navigation. Use procedural art and optional Web Audio.\nHandle resize/orientation, pause when hidden, prevent gameplay touch scrolling, avoid runtime errors, and show a fallback if WebGL is unavailable.\nChild safety: no sexual content, graphic violence, self-harm, weapons, drugs, gambling, hate, bullying, personal-data collection, tracking, ads, account forms or monetization.\nReturn valid JSON only, escape HTML newlines and quotes correctly once. No Markdown fences or placeholders. For large games, prioritize a complete polished playable vertical slice.";
function safePrompt(value: unknown): string { return typeof value === "string" ? value.trim().slice(0, 1600) : ""; }
function unsafePrompt(value: string): boolean {
 return /(porn|xxx|nude|sexual|suicide|self[- ]?harm|kill myself|weapon|gun|bomb|terror|drug|cocaine|meth|gambling|casino|hate speech|doxx|malware|ransomware|phishing|steal password|محتوای جنسی|پورن|برهنه|خودکشی|خودآزاری|سلاح|تفنگ|بمب|مواد مخدر|قمار|شرط.?بندی|نفرت.?پراکنی|هک حساب|دزدیدن رمز)/i.test(value);
}
function stripFence(value: string): string {
 const fence = String.fromCharCode(96).repeat(3);
 return value.trim().replace(new RegExp("^" + fence + "(?:json|html)?\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "");
}
function extractHtmlField(source: string): string {
 const startMatch = /<!doctype\s+html|<html[\s>]/i.exec(source);
 const end = source.toLowerCase().lastIndexOf("</html>");
 if (!startMatch || end <= startMatch.index) return "";
 let html = source.slice(startMatch.index, end + 7);
 // The model sometimes mixes raw HTML quotes with JSON-escaped quotes.
 // Unescape only the transport-level quote escapes; keep the HTML itself intact.
 html = html.replace(/\\"/g, '"');
 return html.trim();
}
function extractModelGame(content: string, fallbackTitle: string) {
 const cleaned = stripFence(content);
 let parsed: Record<string, unknown> | null = null;
 const candidates = [cleaned];
 const start = cleaned.indexOf("{"); const end = cleaned.lastIndexOf("}");
 if (start >= 0 && end > start) candidates.push(cleaned.slice(start, end + 1));
 for (const candidate of candidates) {
  try {
   const value = JSON.parse(candidate);
   if (value && typeof value === "object" && !Array.isArray(value)) { parsed = value as Record<string, unknown>; break; }
  } catch { /* recover the html field below */ }
 }
 let htmlValue = parsed && typeof parsed.html === "string" ? parsed.html : extractHtmlField(cleaned);
 if (!htmlValue && /^(?:<!doctype\s+html|<html[\s>])/i.test(cleaned)) htmlValue = cleaned;
 if (htmlValue && /<html[\s>]/i.test(htmlValue) && /<html[^>]*\\+"/i.test(htmlValue)) htmlValue = htmlValue.replace(/\\+"/g, '"');
 const title = parsed && typeof parsed.title === "string" ? parsed.title.trim().slice(0, 80) : fallbackTitle;
 const summary = parsed && typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 500) : "بازی ساخته‌شده با استودیوی ایما جونیور.";
 return { title: title || fallbackTitle, summary, html: htmlValue.trim() };
}
function hardenHtml(raw: string, dimension: string): string | null {
 let html = stripFence(raw).trim();
 if (html.length < 500 || html.length > 120000) return null;
 if (!/^(?:<!doctype\s+html|<html[\s>])/i.test(html)) return null;
 if (!/<body[\s>]/i.test(html) || !/<script[\s>]/i.test(html) || !/<\/script>/i.test(html) || !/<\/body>\s*<\/html>\s*$/i.test(html)) return null;
 if (/<\s*(iframe|object|embed|form|base)\b/i.test(html)) return null;
 if (/<script\b[^>]*\bsrc\s*=/i.test(html) || /<link\b[^>]*\bhref\s*=/i.test(html)) return null;
 if (/<(?:img|audio|video|source)\b[^>]*\bsrc\s*=\s*["']\s*https?:/i.test(html)) return null;
 if (/url\(\s*["']?\s*https?:/i.test(html)) return null;
 if (/\b(fetch|XMLHttpRequest|WebSocket|importScripts)\s*\(/i.test(html)) return null;
 if (/\b(eval|Function)\s*\(/i.test(html) || /\bserviceWorker\b/i.test(html)) return null;
 if (dimension === "3d") {
  const webglRequirements = [
   /<canvas\b/i, /getContext\s*\(\s*["']webgl2?["']/i,
   /createShader\s*\(/i, /shaderSource\s*\(/i, /compileShader\s*\(/i,
   /getShaderParameter\s*\(/i, /createProgram\s*\(/i, /attachShader\s*\(/i,
   /linkProgram\s*\(/i, /getProgramParameter\s*\(/i, /useProgram\s*\(/i,
   /createBuffer\s*\(/i, /bufferData\s*\(/i, /vertexAttribPointer\s*\(/i,
   /draw(Arrays|Elements)\s*\(/i, /clearColor\s*\(/i, /clear\s*\(/i,
   /requestAnimationFrame\s*\(/i
  ];
  if (!webglRequirements.every((pattern) => pattern.test(html))) return null;
 }
 const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">";
 if (!/Content-Security-Policy/i.test(html)) {
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + csp);
  else html = html.replace(/<html[^>]*>/i, (m) => m + "<head>" + csp + "</head>");
 }
 if (!/name=["']viewport["']/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no\">");
 return html;
}
async function requestCompletion(messages: Array<{role:string;content:string}>, temperature: number, maxTokens: number) {
 const groqKey = Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("GROG_API_KEY");
 const cloudflareToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
 const cloudflareAccountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
 let groqFailure: string | null = null;
 // Groq is the primary route, as requested. Cloudflare is fallback only.
 if (groqKey) {
  try {
   const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-oss-120b", messages, temperature, max_completion_tokens: maxTokens }),
    signal: AbortSignal.timeout(45000)
   });
   if (response.ok) {
    const result = await response.json();
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) return { content, model: "openai/gpt-oss-120b", provider: "groq" };
    groqFailure = "empty_response";
   } else {
    const details = await response.text().catch(() => "");
    groqFailure = "http_" + response.status;
    console.error("junior-game-studio Groq primary failed:", groqFailure, details.slice(0, 300));
   }
  } catch (error) {
   groqFailure = error instanceof Error ? error.name : "network_error";
   console.error("junior-game-studio Groq primary exception:", groqFailure);
  }
 } else groqFailure = "not_configured";
 if (cloudflareToken && cloudflareAccountId) {
  try {
   const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + cloudflareAccountId + "/ai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + cloudflareToken, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "@cf/zai-org/glm-4.7-flash", messages, temperature, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(45000)
   });
   if (response.ok) {
    const result = await response.json();
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) return { content, model: "@cf/zai-org/glm-4.7-flash", provider: "cloudflare", groq_fallback_reason: groqFailure };
    console.error("junior-game-studio Cloudflare fallback returned empty content");
    throw new Error("cloudflare_empty_response");
   }
   const details = await response.text().catch(() => "");
   console.error("junior-game-studio Cloudflare fallback failed:", response.status, details.slice(0, 300));
   throw new Error("cloudflare_http_" + response.status);
  } catch (error) {
   const cfFailure = error instanceof Error ? error.message : "cloudflare_network_error";
   throw new Error("providers_failed_groq_" + groqFailure + "_cloudflare_" + cfFailure);
  }
 }
 throw new Error("groq_failed_" + groqFailure + "_cloudflare_not_configured");
}
Deno.serve(async (req: Request) => {
 if (req.method === "OPTIONS") return new Response("ok", { headers });
 if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
 const authorization = req.headers.get("Authorization");
 if (!authorization?.startsWith("Bearer ")) return reply({ error: "missing_bearer_token" }, 401);
 const url = Deno.env.get("SUPABASE_URL");
 const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
 const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const groqKey = Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("GROG_API_KEY");
 const cloudflareToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
 const cloudflareAccountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
 if (!url || !anon || !service || (!groqKey && !(cloudflareToken && cloudflareAccountId))) return reply({ error: "server_configuration_error" }, 500);
 const auth = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
 const { data: { user }, error: authError } = await auth.auth.getUser();
 if (authError || !user) return reply({ error: "verified_email_required" }, 401);
 const isUnlimitedTester = (user.email ?? "").trim().toLowerCase() === "نعیم دهقانی66@gmail.com";
 
  const { data: consentProfile, error: consentProfileError } = await auth
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await auth
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
 const { data: profile, error: profileError } = await admin.from("profiles").select("birth_year").eq("id", user.id).maybeSingle();
 if (profileError) return reply({ error: "account_check_failed" }, 500);
 if (!profile) return reply({ error: "profile_setup_required" }, 403);
 const birthYear = Number(profile.birth_year); const thisYear = new Date().getUTCFullYear();
 if (!Number.isFinite(birthYear) || thisYear - birthYear < 10 || thisYear - birthYear > 15) return reply({ error: "age_not_supported" }, 403);
 let body: Record<string, unknown>; try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
 const action = typeof body.action === "string" ? body.action : "";
 if (action === "list") {
  const { data, error } = await admin.from("junior_game_projects").select("id,title,current_version,genre,dimension,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(12);
  if (error) return reply({ error: "project_list_failed" }, 500);
  return reply({ projects: data ?? [] });
 }
 if (action === "delete") {
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply({ error: "invalid_project_id" }, 400);
  const { data: project, error: findError } = await admin.from("junior_game_projects").select("id").eq("id", projectId).eq("user_id", user.id).maybeSingle();
  if (findError) return reply({ error: "project_delete_failed" }, 500);
  if (!project) return reply({ error: "project_not_found" }, 404);
  const { error: deleteError } = await admin.from("junior_game_projects").delete().eq("id", projectId).eq("user_id", user.id);
  if (deleteError) return reply({ error: "project_delete_failed" }, 500);
  return reply({ deleted: true, project_id: projectId });
 }
 if (action === "load") {
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply({ error: "invalid_project_id" }, 400);
  const { data: project, error: projectError } = await admin.from("junior_game_projects").select("id,title,prompt,genre,dimension,current_version").eq("id", projectId).eq("user_id", user.id).maybeSingle();
  if (projectError) return reply({ error: "project_load_failed" }, 500);
  if (!project) return reply({ error: "project_not_found" }, 404);
  const requestedVersion = Number(body.version_no);
  let versionQuery = admin.from("junior_game_versions").select("version_no,prompt,html,summary,created_at").eq("project_id", projectId).eq("user_id", user.id);
  if (Number.isInteger(requestedVersion) && requestedVersion > 0) versionQuery = versionQuery.eq("version_no", requestedVersion);
  else versionQuery = versionQuery.order("version_no", { ascending: false }).limit(1);
  const [{ data: version, error: versionError }, { data: versions, error: versionsError }] = await Promise.all([
   versionQuery.maybeSingle(),
   admin.from("junior_game_versions").select("version_no,prompt,summary,created_at").eq("project_id", projectId).eq("user_id", user.id).order("version_no", { ascending: false }).limit(12)
  ]);
  if (versionError || versionsError) return reply({ error: "project_version_load_failed" }, 500);
  if (!version) return reply({ error: "project_version_not_found" }, 404);
  const recovered = extractModelGame(String(version.html ?? ""), String(project.title ?? "بازی من"));
  const repaired = hardenHtml(recovered.html, String(project.dimension ?? "2d"));
  if (!repaired) return reply({ error: "project_version_not_repairable" }, 422);
  if (repaired !== version.html) await admin.from("junior_game_versions").update({ html: repaired, summary: recovered.summary }).eq("project_id", projectId).eq("user_id", user.id).eq("version_no", version.version_no);
  return reply({ project_id: project.id, title: recovered.title || project.title, prompt: version.prompt ?? project.prompt, genre: project.genre, dimension: project.dimension, version_no: version.version_no, html: repaired, summary: recovered.summary || version.summary, versions: versions ?? [] });
 }
 const prompt = safePrompt(body.prompt ?? body.instruction);
 if (prompt.length < 4) return reply({ error: "invalid_game_request" }, 400);
 if (unsafePrompt(prompt)) return reply({ error: "unsafe_game_request" }, 400);
 if (!isUnlimitedTester && (action === "generate" || action === "revise")) {
  const now = new Date(); const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const { count, error: countError } = await admin.from("junior_game_usage_events").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("action", action).gte("created_at", dayStart);
  if (countError) return reply({ error: "usage_check_failed" }, 500);
  const limit = action === "generate" ? 6 : 18;
  if ((count ?? 0) >= limit) return reply({ error: "daily_limit_reached", action, limit, used: count ?? limit }, 429);
 }
 let currentHtml = ""; let project: Record<string, unknown> | null = null; let nextVersion = 1;
 const genre = typeof body.genre === "string" ? body.genre.slice(0, 40) : "adventure";
 let dimension = body.dimension === "3d" ? "3d" : "2d";
 if (action === "revise") {
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply({ error: "invalid_project_id" }, 400);
  const { data: found, error: foundError } = await admin.from("junior_game_projects").select("id,title,prompt,genre,dimension,current_version").eq("id", projectId).eq("user_id", user.id).maybeSingle();
  if (foundError) return reply({ error: "project_load_failed" }, 500);
  if (!found) return reply({ error: "project_not_found" }, 404);
  project = found;
  if (body.dimension !== "2d" && body.dimension !== "3d") dimension = found.dimension === "3d" ? "3d" : "2d";
  nextVersion = Number(found.current_version ?? 1) + 1;
  const { data: latest, error: latestError } = await admin.from("junior_game_versions").select("html").eq("project_id", projectId).eq("user_id", user.id).order("version_no", { ascending: false }).limit(1).maybeSingle();
  if (latestError || !latest?.html) return reply({ error: "project_version_not_found" }, 404);
  const storedHtml = String(latest.html).slice(0, 120000);
  const recovered = extractModelGame(storedHtml, String(found.title ?? "بازی من"));
  const hardened = hardenHtml(recovered.html, String(found.dimension ?? "2d"));
  if (!hardened) return reply({ error: "project_version_not_repairable" }, 422);
  currentHtml = hardened;
 } else if (action !== "generate") return reply({ error: "invalid_action" }, 400);
 const userInstruction = action === "generate"
  ? "Build a new game from this brief.\nGenre: " + genre + "\nDimension: " + dimension + "\nBrief: " + prompt
  : "Revise the existing complete game according to the instruction. Preserve working features unless asked to change them. Return the entire updated HTML document, not a patch.\nRevision instruction: " + prompt + "\nCurrent complete HTML:\n" + currentHtml;
 try {
  const fallbackTitle = action === "revise" ? String(project?.title ?? "بازی من") : prompt.slice(0, 50);
  const messages = [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userInstruction }];
  let providerResult: {content:string;model:string;provider:string;groq_fallback_reason?:string};
  try { providerResult = await requestCompletion(messages, action === "generate" ? 0.3 : 0.2, 2800); }
  catch (error) {
   const message = error instanceof Error ? error.message : "unknown";
   if (message.includes("http_429")) return reply({ error: "provider_rate_limited" }, 429);
   if (message.includes("http_401") || message.includes("http_403")) return reply({ error: "provider_auth_failed" }, 502);
   return reply({ error: "game_generation_failed", provider_reason: message.slice(0,120) }, 502);
  }
  let content = providerResult.content;
  let generated = extractModelGame(content, fallbackTitle);
  let html = hardenHtml(generated.html, dimension);
  // One bounded repair pass catches truncated or malformed model output before it is saved.
  if (!html) {
   const repairMessages = [
    ...messages,
    { role: "user", content: "The previous output did not pass validation. Generate a fresh, concise, complete standalone HTML5 game as valid JSON with title, summary, and html. Include all essential requested mechanics and ensure the document ends with </script></body></html>. For 3D, render a real WebGL scene with compiled shaders. Keep mobile controls. Do not use placeholders." }
   ];
   try {
    const repairedResponse = await requestCompletion(repairMessages, 0.15, 2200);
    const repairedContent = repairedResponse.content;
    if (typeof repairedContent === "string" && repairedContent.trim()) {
     const repairedGame = extractModelGame(repairedContent, fallbackTitle);
     const repairedHtml = hardenHtml(repairedGame.html, dimension);
     if (repairedHtml) { generated = repairedGame; html = repairedHtml; providerResult = repairedResponse; }
    }
   } catch { /* retain the first provider result */ }
  }
  if (!html) return reply({ error: "invalid_game_output" }, 502);
  let projectId: string;
  if (action === "generate") {
   const { data: created, error: createError } = await admin.from("junior_game_projects").insert({ user_id: user.id, title: generated.title, prompt, genre, dimension, current_version: 1 }).select("id").single();
   if (createError || !created) return reply({ error: "project_save_failed" }, 500);
   projectId = String(created.id);
  } else {
   projectId = String(project?.id);
   const { error: updateError } = await admin.from("junior_game_projects").update({ title: generated.title, prompt, current_version: nextVersion, updated_at: new Date().toISOString() }).eq("id", projectId).eq("user_id", user.id);
   if (updateError) return reply({ error: "project_save_failed" }, 500);
  }
  const { error: versionError } = await admin.from("junior_game_versions").insert({ project_id: projectId, user_id: user.id, version_no: nextVersion, prompt, html, summary: generated.summary });
  if (versionError) return reply({ error: "project_version_save_failed" }, 500);
  await admin.from("junior_game_usage_events").insert({ user_id: user.id, action });
  const { data: versions } = await admin.from("junior_game_versions").select("version_no,prompt,summary,created_at").eq("project_id", projectId).eq("user_id", user.id).order("version_no", { ascending: false }).limit(12);
  return reply({ project_id: projectId, title: generated.title, summary: generated.summary, version_no: nextVersion, html, versions: versions ?? [], model: providerResult.model, provider: providerResult.provider, fallback_reason: providerResult.groq_fallback_reason ?? null });
 } catch { return reply({ error: "game_generation_failed" }, 502); }
});

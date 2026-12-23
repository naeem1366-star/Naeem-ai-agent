import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const SYSTEM_PROMPT = [
"You are EMA Junior Game Studio, a professional game-engineering AI that builds complete playable games for ages 10-15.",
"Return ONLY one JSON object: {\"title\":\"...\",\"summary\":\"...\",\"html\":\"...\"}. The html value must contain a complete standalone HTML5 document.",
"Understand Persian briefs and build the requested game, not a generic demo or star-clicker.",
"Build a genuinely playable game: title screen, instructions, start/restart, game loop, controls, collision/interaction rules, objectives, score, progressive levels/difficulty, win and lose states, responsive HUD, pause, sound toggle and feedback. Implement mechanics matching the requested genre.",
"Use a clean game architecture: explicit menu/playing/paused/won/lost states, delta-time animation, reusable entities, input manager, collision detection, level data, restart/reset logic, and no duplicate animation loops. Avoid fake buttons and decorative-only controls.",
"Match mechanics to the requested genre: platformer gets gravity, jump, platforms, enemies and checkpoints; racing gets steering, speed, track boundaries, opponents, laps or checkpoints; adventure gets exploration, quests, interactions and inventory; puzzle gets real rules, level progression and undo/restart; simulation gets controllable systems and feedback. Do not replace the requested genre with a generic collect-stars demo.",
"Make the game feel complete: coherent art direction, animated player and environment, layered backgrounds or a 3D world, readable HUD, meaningful feedback, multiple stages, difficulty progression, polished menus, responsive touch controls, and pause/resume. Include a short tutorial and clear objectives.",
"Support touch controls for phones and keyboard where suitable. Make buttons large and accessible. Keep UI labels Persian unless requested otherwise.",
"For 2D use Canvas 2D. For 3D use native WebGL with self-contained vertex and fragment shaders, a perspective camera, depth buffer, visible 3D meshes, lighting, and an actual draw loop. Compile shaders and link the program with explicit error checks; clear the canvas and draw visible geometry before the game starts. Never substitute a 2D canvas or flat image for 3D. No internet libraries, fonts, images, scripts, stylesheets or media. Draw original art procedurally and use Web Audio for optional sound.",
"Return JSON with the HTML escaped exactly once. The html field must decode to a document whose first non-whitespace characters are <!doctype html> or <html>; do not return HTML as a quoted JSON string inside another JSON object. Do not double-escape quotes in HTML attributes.",
"All CSS and JavaScript must be inline in one HTML file. No external URLs, fetch/XHR/WebSocket, iframe, file access, external navigation, eval, dynamic imports or service workers.",
"Handle resize/orientation, pause when hidden, prevent touch scrolling while playing, clean animation loops, avoid runtime errors, and show a fallback if WebGL is unavailable.",
"Keep content child-safe and original. No sexual content, graphic violence, self-harm, weapons, drugs, gambling, hate, bullying, personal-data collection, tracking, ads, account forms or monetization.",
"If the request is vague, make sensible creative choices and still build a complete game. For a very large game, build a polished playable vertical slice with the requested core mechanics and progression. Prioritize a reliable running game over decorative code; keep code concise enough to finish the complete document.",
"Output valid JSON only. Escape newlines and quotes inside the html string correctly. No Markdown fences."
].join("\n");
function safePrompt(value: unknown): string { return typeof value === "string" ? value.trim().slice(0, 2200) : ""; }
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
 if (dimension === "3d" && !/(getContext\s*\(\s*["']webgl2?["']|WebGLRenderingContext|WebGL2RenderingContext)/i.test(html)) return null;
 const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">";
 if (!/Content-Security-Policy/i.test(html)) {
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + csp);
  else html = html.replace(/<html[^>]*>/i, (m) => m + "<head>" + csp + "</head>");
 }
 if (!/name=["']viewport["']/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no\">");
 return html;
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
 if (!url || !anon || !service || !groqKey) return reply({ error: "server_configuration_error" }, 500);
 const auth = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
 const { data: { user }, error: authError } = await auth.auth.getUser();
 if (authError || !user || !user.email_confirmed_at) return reply({ error: "verified_email_required" }, 401);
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
 if (action === "generate" || action === "revise") {
  const now = new Date(); const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const { count, error: countError } = await admin.from("junior_game_usage_events").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("action", action).gte("created_at", dayStart);
  if (countError) return reply({ error: "usage_check_failed" }, 500);
  const limit = action === "generate" ? 6 : 18;
  if ((count ?? 0) >= limit) return reply({ error: "daily_limit_reached", action, limit }, 429);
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
  const providerResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
   method: "POST",
   headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
   body: JSON.stringify({ model: "openai/gpt-oss-120b", messages, temperature: action === "generate" ? 0.3 : 0.2, max_completion_tokens: 14000 }),
   signal: AbortSignal.timeout(70000)
  });
  if (!providerResponse.ok) {
   if (providerResponse.status === 429) return reply({ error: "provider_rate_limited" }, 429);
   if (providerResponse.status === 401 || providerResponse.status === 403) return reply({ error: "provider_auth_failed" }, 502);
   return reply({ error: "game_generation_failed", provider_status: providerResponse.status }, 502);
  }
  const result = await providerResponse.json();
  let content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) return reply({ error: "empty_game_response" }, 502);
  let generated = extractModelGame(content, fallbackTitle);
  let html = hardenHtml(generated.html, dimension);
  // One bounded repair pass catches truncated or malformed model output before it is saved.
  if (!html) {
   const repairMessages = [
    ...messages,
    { role: "assistant", content },
    { role: "user", content: "Your previous response was incomplete or malformed. Rebuild and return the ENTIRE finished standalone HTML5 game as one valid JSON object with title, summary, and html. Do not abbreviate, omit code, use placeholders, or stop mid-function. Ensure the document ends with </script></body></html>. For 3D, ensure a visible WebGL scene actually renders before gameplay and all shaders/programs compile. Keep the requested game mechanics and mobile controls." }
   ];
   const repairResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: repairMessages, temperature: 0.15, max_completion_tokens: 14000 }),
    signal: AbortSignal.timeout(45000)
   });
   if (repairResponse.ok) {
    const repairedResult = await repairResponse.json();
    const repairedContent = repairedResult?.choices?.[0]?.message?.content;
    if (typeof repairedContent === "string" && repairedContent.trim()) {
     const repairedGame = extractModelGame(repairedContent, fallbackTitle);
     const repairedHtml = hardenHtml(repairedGame.html, dimension);
     if (repairedHtml) { generated = repairedGame; html = repairedHtml; }
    }
   }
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
  return reply({ project_id: projectId, title: generated.title, summary: generated.summary, version_no: nextVersion, html, versions: versions ?? [], model: "openai/gpt-oss-120b" });
 } catch { return reply({ error: "game_generation_failed" }, 502); }
});

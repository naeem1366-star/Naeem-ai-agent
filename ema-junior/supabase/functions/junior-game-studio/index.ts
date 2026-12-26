import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const SYSTEM_PROMPT = "You are EMA Junior Game Studio, a senior professional game-engineering team creating genuinely polished, original, playable games for ages 10-15.\nReturn ONLY valid JSON: {\"title\":\"...\",\"summary\":\"...\",\"html\":\"...\"}. html must decode to one complete standalone HTML5 document.\nRead Persian briefs accurately. The requested genre, world, player character, mechanics and dimension are mandatory. Never replace the brief with a generic dot, star collector, clicker, empty canvas or unrelated template. Never claim a feature exists unless it works.\nGAME QUALITY: create a visually rich game, not a technical demo. Build a designed title screen, cohesive palette, layered illustrated environment, background depth/parallax, detailed player character drawn from multiple shapes/paths, animated enemies/obstacles, particles, shadows/highlights, responsive HUD, readable Persian typography, sound feedback via optional Web Audio and polished transitions. Use procedural art; no external assets.\nGAMEPLAY: implement the requested core loop with meaningful movement, at least 2 distinct interactions, collision/hit detection, clear objective, score/rewards, increasing difficulty, at least 3 level/wave states or progression, win and lose states, restart, pause/resume, instructions and working touch plus keyboard controls. Controls must fit the genre. No decorative-only controls.\n2D REQUIREMENTS: use Canvas 2D with a full scene, not a single moving point. Draw a recognizable player, environment layers, multiple object/enemy types and animation. Use delta-time updates, camera/world movement where useful, collision geometry, particles and level data.\n3D REQUIREMENTS: use actual WebGL with vertex and fragment shaders, perspective projection matrix, depth testing, camera, 3D vertex/index buffers, lit meshes with normals or equivalent lighting, multiple distinct 3D objects, world coordinates, animated transforms and a real gameplay loop. Player and world must visibly occupy 3D space; include perspective depth and camera motion. A rotating cube, flat sprites, point, or WebGL initialization without 3D gameplay is NOT a game. Compile/link shaders and check errors. If WebGL is unavailable, show a clear compatibility message; do not silently substitute 2D.\nOne self-contained HTML file; inline CSS/JS only. No external libraries/assets/URLs, network requests, iframes, file access, eval, dynamic imports, service workers or external navigation. Handle resize/orientation, pause when hidden, prevent gameplay touch scrolling, avoid runtime errors, and ensure the first visible frame shows a designed scene.\nChild safety: no sexual content, graphic violence, self-harm, weapons, drugs, gambling, hate, bullying, personal-data collection, tracking, ads, account forms or monetization.\nReturn valid JSON only, escape HTML newlines and quotes correctly once. No Markdown fences, pseudo-code, TODOs, placeholders or claims about unimplemented features. Prioritize a complete polished playable vertical slice over shallow feature lists.";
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
 const scriptMatch = html.match(/<script[\s\S]*?>([\s\S]*?)<\/script>/i);
 const gameCode = scriptMatch?.[1] ?? "";
 if (dimension === "2d") {
  const visualOps = [/arc\s*\(/i, /fillRect\s*\(/i, /strokeRect\s*\(/i, /quadraticCurveTo\s*\(/i, /bezierCurveTo\s*\(/i, /createLinearGradient\s*\(/i, /drawImage\s*\(/i, /roundRect\s*\(/i];
  const visualCount = visualOps.filter((pattern) => pattern.test(gameCode)).length;
  const gameplayOps = [/requestAnimationFrame\s*\(/i, /addEventListener\s*\(\s*["'](?:keydown|pointerdown|touchstart|pointermove)["']/i, /(?:collision|intersect|Math\.hypot|distanceTo|overlap)/i, /(?:score|امتیاز)/i, /(?:level|wave|مرحله)/i];
  if (gameCode.length < 2800 || visualCount < 4 || gameplayOps.filter((pattern) => pattern.test(gameCode)).length < 4) return null;
 }
 if (dimension === "3d") {
  const webglRequirements = [
   /<canvas\b/i, /getContext\s*\(\s*["']webgl2?["']/i,
   /createShader\s*\(/i, /shaderSource\s*\(/i, /compileShader\s*\(/i,
   /getShaderParameter\s*\(/i, /createProgram\s*\(/i, /attachShader\s*\(/i,
   /linkProgram\s*\(/i, /getProgramParameter\s*\(/i, /useProgram\s*\(/i,
   /createBuffer\s*\(/i, /bufferData\s*\(/i, /vertexAttribPointer\s*\(/i,
   /draw(Arrays|Elements)\s*\(/i, /clearColor\s*\(/i, /clear\s*\(/i,
   /requestAnimationFrame\s*\(/i, /enable\s*\(\s*gl\.DEPTH_TEST/i,
   /uniformMatrix4fv\s*\(/i, /(?:perspective|Math\.tan|fieldOfView)/i,
   /addEventListener\s*\(\s*["'](?:keydown|pointerdown|touchstart|pointermove)["']/i,
   /(?:collision|intersect|Math\.hypot|distanceTo|overlap)/i
  ];
  if (gameCode.length < 5200 || !webglRequirements.every((pattern) => pattern.test(html))) return null;
 }
 const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">";
 if (!/Content-Security-Policy/i.test(html)) {
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + csp);
  else html = html.replace(/<html[^>]*>/i, (m) => m + "<head>" + csp + "</head>");
 }
 if (!/name=["']viewport["']/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no\">");
 return html;
}
async function requestCompletion(messages: Array<{role:string;content:string}>, temperature: number, maxTokens: number, repairPass = false) {
 const groqKey = Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("GROG_API_KEY");
 const cloudflareToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
 const cloudflareAccountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
 const attempts: string[] = [];
 const startedAt = Date.now();
 async function groqAttempt(model: string, timeoutMs: number, effort: string) {
  const attemptStarted = Date.now();
  try {
   const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature, reasoning_effort: effort, include_reasoning: false, max_completion_tokens: maxTokens }),
    signal: AbortSignal.timeout(timeoutMs)
   });
   if (!response.ok) {
    const details = await response.text().catch(() => "");
    const reason = "http_" + response.status;
    console.error("junior-game-studio provider_attempt", JSON.stringify({ provider:"groq", model, result:reason, duration_ms:Date.now()-attemptStarted, detail:details.slice(0,180) }));
    attempts.push("groq_" + model.replace(/[^a-z0-9]+/gi,"_") + "_" + reason);
    return null;
   }
   const result = await response.json();
   const message = result?.choices?.[0]?.message;
   const rawContent = message?.content;
   const content = typeof rawContent === "string" ? rawContent : Array.isArray(rawContent) ? rawContent.map((part:any) => typeof part?.text === "string" ? part.text : "").join("") : "";
   if (!content.trim()) {
    console.error("junior-game-studio provider_attempt", JSON.stringify({ provider:"groq", model, result:"empty_response", finish_reason:result?.choices?.[0]?.finish_reason ?? null, usage:result?.usage ?? null, message_fields:message ? Object.keys(message) : [], reasoning_chars:typeof message?.reasoning === "string" ? message.reasoning.length : 0, duration_ms:Date.now()-attemptStarted }));
    attempts.push("groq_" + model.replace(/[^a-z0-9]+/gi,"_") + "_empty_response");
    return null;
   }
   console.log("junior-game-studio provider_success", JSON.stringify({ provider:"groq", model, duration_ms:Date.now()-attemptStarted, total_ms:Date.now()-startedAt, repair_pass:repairPass }));
   return { content, model, provider:"groq" };
  } catch (error) {
   const reason = error instanceof Error ? error.name : "network_error";
   console.error("junior-game-studio provider_attempt", JSON.stringify({ provider:"groq", model, result:reason, duration_ms:Date.now()-attemptStarted }));
   attempts.push("groq_" + model.replace(/[^a-z0-9]+/gi,"_") + "_" + reason);
   return null;
  }
 }
 if (groqKey) {
  const primary = await groqAttempt("openai/gpt-oss-20b", repairPass ? 18000 : 24000, "medium");
  if (primary) return primary;
  // A second Groq production model avoids waiting on a broken model route.
  const secondary = await groqAttempt("openai/gpt-oss-120b", repairPass ? 16000 : 20000, "medium");
  if (secondary) return secondary;
 } else attempts.push("groq_not_configured");
 if (cloudflareToken && cloudflareAccountId && !repairPass) {
  const attemptStarted = Date.now();
  try {
   const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + cloudflareAccountId + "/ai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + cloudflareToken, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "@cf/zai-org/glm-4.7-flash", messages, temperature, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(10000)
   });
   if (response.ok) {
    const result = await response.json();
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) {
     console.log("junior-game-studio provider_success", JSON.stringify({ provider:"cloudflare", model:"@cf/zai-org/glm-4.7-flash", duration_ms:Date.now()-attemptStarted, total_ms:Date.now()-startedAt }));
     return { content, model:"@cf/zai-org/glm-4.7-flash", provider:"cloudflare", groq_fallback_reason:attempts.join("|") };
    }
    attempts.push("cloudflare_empty_response");
   } else {
    const details = await response.text().catch(() => "");
    attempts.push("cloudflare_http_" + response.status);
    console.error("junior-game-studio provider_attempt", JSON.stringify({ provider:"cloudflare", result:"http_"+response.status, duration_ms:Date.now()-attemptStarted, detail:details.slice(0,180) }));
   }
  } catch (error) {
   const reason = error instanceof Error ? error.name : "network_error";
   attempts.push("cloudflare_" + reason);
   console.error("junior-game-studio provider_attempt", JSON.stringify({ provider:"cloudflare", result:reason, duration_ms:Date.now()-attemptStarted }));
  }
 }
 console.error("junior-game-studio providers_exhausted", JSON.stringify({ attempts, total_ms:Date.now()-startedAt, repair_pass:repairPass }));
 throw new Error(attempts.join("|") || "no_provider_configured");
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
 const isUnlimitedTester = (user.email ?? "").trim().toLowerCase() === "naeem1366@gmail.com";
 
  // Junior game studio intentionally has no face scan, qualification, or family-consent gate.
const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
 const { data: profile, error: profileError } = await admin.from("profiles").select("id").eq("id", user.id).maybeSingle();
 if (profileError) return reply({ error: "account_check_failed" }, 500);
 if (!profile) return reply({ error: "profile_setup_required" }, 403);
 let body: Record<string, unknown>; try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
 const action = typeof body.action === "string" ? body.action : "";
 if (action === "design3d") {
  const prompt3d = safePrompt(body.prompt ?? body.instruction);
  if (prompt3d.length < 4) return reply({ error: "invalid_game_request" }, 400);
  if (unsafePrompt(prompt3d)) return reply({ error: "unsafe_game_request" }, 400);
  if (!isUnlimitedTester) {
   const now = new Date();
   const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
   const { count, error: countError } = await admin.from("junior_game_usage_events").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("action", "generate").gte("created_at", dayStart);
   if (countError) return reply({ error: "usage_check_failed" }, 500);
   if ((count ?? 0) >= 6) return reply({ error: "daily_limit_reached", action: "generate", limit: 6, used: count ?? 6 }, 429);
  }
  const designPrompt = [
   "You are the AI game designer for EMA Junior's embedded GameMaker3D engine.",
   "Return ONLY one JSON object. No markdown, no explanation, no HTML, no code.",
   "Choose only values from these enums:",
   "mode: jump|drive|run|flight|hunt; hero: fox|rabbit|bot|cat|bear|car|ship;",
   "biome: forest|snow|dunes|city|cosmos; sky: day|dusk|night;",
   "item: coin|gem|star; aim: collect|finish|defeat;",
   "color: orange|white|red|blue|yellow|green|pink|purple|black|cyan;",
   "layout: wave|zigzag|straight|wild.",
   "Also return numeric goal 1..50, lives 1..7, seconds 0..600, speed 0.6..1.7, difficulty 1..3, boolean enemies, and a short Persian title (max 32 chars).",
   "Infer the closest supported gameplay from the child's Persian or English request. Keep the requested character, world, objective and mood. Do not invent unsupported modes or features.",
   "Child safety: do not produce weapons, graphic violence, sexual content, self-harm, drugs, gambling, hate, bullying or personal-data collection. If the brief is unsafe, return {\"error\":\"unsafe_game_request\"}.",
   "User game idea: " + prompt3d
  ].join("\\n");
  try {
   const generated = await requestCompletion([
    { role: "system", content: "Return valid compact JSON only. You configure an existing safe 3D game engine; do not generate code." },
    { role: "user", content: designPrompt }
   ], 0.15, 900);
   const cleaned = stripFence(generated.content);
   const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
   if (start < 0 || end <= start) return reply({ error: "invalid_game_design" }, 502);
   const raw = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
   if (raw.error === "unsafe_game_request") return reply({ error: "unsafe_game_request" }, 400);
   const enums: Record<string,string[]> = {
    mode:["jump","drive","run","flight","hunt"], hero:["fox","rabbit","bot","cat","bear","car","ship"],
    biome:["forest","snow","dunes","city","cosmos"], sky:["day","dusk","night"], item:["coin","gem","star"],
    aim:["collect","finish","defeat"], color:["orange","white","red","blue","yellow","green","pink","purple","black","cyan"],
    layout:["wave","zigzag","straight","wild"]
   };
   const design: Record<string,unknown> = {};
   for (const [key, values] of Object.entries(enums)) design[key] = values.includes(String(raw[key])) ? raw[key] : values[0];
   const bounded = (key:string,min:number,max:number,fallback:number) => {
    const value = Number(raw[key]);
    return Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
   };
   design.goal = bounded("goal",1,50,12);
   design.lives = bounded("lives",1,7,3);
   design.seconds = bounded("seconds",0,600,0);
   design.speed = bounded("speed",0.6,1.7,1);
   design.difficulty = bounded("difficulty",1,3,2);
   design.enemies = Boolean(raw.enemies);
   design.title = typeof raw.title === "string" ? raw.title.replace(/[<>\\x00-\\x1F]/g,"").trim().slice(0,32) : "";
   if (!isUnlimitedTester) await admin.from("junior_game_usage_events").insert({ user_id: user.id, action: "generate" });
   return reply({ design, model: generated.model, provider: generated.provider });
  } catch (error) {
   console.error("junior-game-studio design3d_failed", error instanceof Error ? error.message : "unknown");
   return reply({ error: "game_design_failed" }, 502);
  }
 }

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
 const councilContext = safePrompt(body.council_context ?? "");
 const userInstruction = action === "generate"
  ? "Build the complete requested game. The acceptance requirements are mandatory; do not return a simplified substitute.\\nGenre: " + genre + "\\nDimension: " + dimension + "\\nUser brief: " + prompt + "\\nDesign a coherent game world and implement the requested mechanics as working code. For 3D, visible perspective 3D gameplay is mandatory; for 2D, a richly illustrated Canvas game is mandatory."
  : "Revise the existing complete game according to the instruction. Preserve working features unless asked to change them. Return the entire updated HTML document, not a patch.\nRevision instruction: " + prompt + "\nCurrent complete HTML:\n" + currentHtml;
 try {
  const fallbackTitle = action === "revise" ? String(project?.title ?? "بازی من") : prompt.slice(0, 50);
  const councilAddition = councilContext ? "\\n\\nMULTI-AGENT DESIGN COUNCIL DELIVERABLES (use these as requirements, reconcile contradictions, and implement them):\\n" + councilContext : "";
  const messages = [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userInstruction + councilAddition }];
  let providerResult: {content:string;model:string;provider:string;groq_fallback_reason?:string};
  try { providerResult = await requestCompletion(messages, action === "generate" ? 0.35 : 0.2, 7000); }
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
    const repairedResponse = await requestCompletion(repairMessages, 0.15, 4200, true);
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
  if (versionError) {
   if (action === "generate") {
    await admin.from("junior_game_projects").delete().eq("id", projectId).eq("user_id", user.id);
   } else if (project) {
    await admin.from("junior_game_projects").update({
     title: String(project.title ?? "بازی من"),
     prompt: String(project.prompt ?? ""),
     current_version: Number(project.current_version ?? Math.max(1, nextVersion - 1)),
     updated_at: new Date().toISOString()
    }).eq("id", projectId).eq("user_id", user.id);
   }
   return reply({ error: "project_version_save_failed" }, 500);
  }

  // Charge only after the complete game version is safely stored. The database RPC
  // locks the wallet row and uses a project/version idempotency key to prevent double charging.
  const creditCost = action === "generate" ? 70 : 30;
  const charge = await admin.rpc("junior_charge_game_credits", {
   p_user_id: user.id,
   p_credits: creditCost,
   p_project_id: projectId,
   p_version_no: nextVersion,
   p_action: action
  });
  const chargeResult = charge.data as Record<string, unknown> | null;
  if (charge.error || chargeResult?.ok !== true) {
   if (action === "generate") {
    await admin.from("junior_game_projects").delete().eq("id", projectId).eq("user_id", user.id);
   } else {
    await admin.from("junior_game_versions").delete().eq("project_id", projectId).eq("user_id", user.id).eq("version_no", nextVersion);
    if (project) {
     await admin.from("junior_game_projects").update({
      title: String(project.title ?? "بازی من"),
      prompt: String(project.prompt ?? ""),
      current_version: Number(project.current_version ?? Math.max(1, nextVersion - 1)),
      updated_at: new Date().toISOString()
     }).eq("id", projectId).eq("user_id", user.id);
    }
   }
   const balance = Number(chargeResult?.balance_credits ?? 0);
   if (chargeResult?.error === "insufficient_credits") {
    return reply({ error: "insufficient_credits", balance_credits: balance, required_credits: creditCost }, 402);
   }
   console.error("junior-game-studio credit_charge_failed", JSON.stringify({ action, project_id: projectId, version_no: nextVersion, rpc_error: charge.error?.message ?? null }));
   return reply({ error: "credit_charge_failed" }, 500);
  }
  await admin.from("junior_game_usage_events").insert({ user_id: user.id, action });
  const { data: versions } = await admin.from("junior_game_versions").select("version_no,prompt,summary,created_at").eq("project_id", projectId).eq("user_id", user.id).order("version_no", { ascending: false }).limit(12);
  return reply({ project_id: projectId, title: generated.title, summary: generated.summary, version_no: nextVersion, html, versions: versions ?? [], model: providerResult.model, provider: providerResult.provider, fallback_reason: providerResult.groq_fallback_reason ?? null });
 } catch { return reply({ error: "game_generation_failed" }, 502); }
});

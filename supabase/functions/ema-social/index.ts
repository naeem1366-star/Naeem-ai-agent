const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0,max) : "";
const cleanArray = (v: unknown, maxItems: number, maxLength = 80) =>
  Array.isArray(v) ? [...new Set(v.map(x => clean(x,maxLength)).filter(Boolean))].slice(0,maxItems) : [];
const norm = (v: string) => v.toLocaleLowerCase("fa").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const overlap = (a: string[], b: string[]) => {
  const right = new Set(b.map(norm).filter(Boolean));
  return a.map(norm).filter(x => x && right.has(x));
};
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return reply({ error: { code: "UNAUTHORIZED", message: "برای استفاده از شبکه اجتماعی وارد حساب شو." } }, 401);
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/,"");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return reply({ error: { code: "SERVER_CONFIG_MISSING" } }, 503);
  const identityResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: auth }, signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!identityResponse?.ok) return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const identity = await identityResponse.json().catch(() => ({}));
  if (typeof identity.id !== "string" || !uuid.test(identity.id)) return reply({ error: { code: "UNAUTHORIZED" } }, 401);
  const userId = identity.id as string;
  const db = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
      ...init,
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
      signal: AbortSignal.timeout(15000),
    });
    const raw = await response.text(); let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
    if (!response.ok) { console.error("EMA social DB error",response.status,String(raw).slice(0,250)); throw new Error("SOCIAL_DATABASE_ERROR"); }
    return data;
  };
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/,"");
  const marker = "/ema-social";
  const markerIndex = pathname.indexOf(marker);
  const route = markerIndex >= 0 ? pathname.slice(markerIndex + marker.length) : pathname;
  const settings = async () => {
    const rows = await db("ema_social_settings?select=enabled,maintenance_message,updated_at&singleton=eq.true&limit=1");
    return rows?.[0] || { enabled: false, maintenance_message: "تنظیمات شبکه اجتماعی هنوز آماده نیست." };
  };
  const admin = async () => {
    const rows = await db("ema_admin_users?select=user_id,role&user_id=eq." + encodeURIComponent(userId) + "&role=eq.superadmin&limit=1");
    if (!rows?.length) throw new Error("ADMIN_REQUIRED");
  };
  const ensureEnabled = async () => {
    const state = await settings();
    if (!state.enabled) throw new Error(state.maintenance_message || "شبکه اجتماعی ایما موقتاً غیرفعال است.");
    return state;
  };
  const ownProfile = async () => {
    const rows = await db("ema_social_profiles?select=*&user_id=eq." + encodeURIComponent(userId) + "&limit=1");
    return rows?.[0] || null;
  };
  const visibleProfile = (p: any) => Boolean(p?.discoverable && p.visibility === "public" && p.ai_matching_consent && p.profile_processing_consent && p.semantic_matching_consent);
  const person = (p: any, own: any) => {
    const interests = overlap(own?.interests || [], p.interests || []);
    const skills = overlap(own?.skills || [], p.skills || []);
    const goals = overlap(own?.goals || [], p.goals || []);
    const modes = overlap(own?.collaboration_modes || [], p.collaboration_modes || []);
    const sameCity = Boolean(norm(own?.city || "") && norm(own.city) === norm(p.city || ""));
    const score = Math.min(100, interests.length*8 + skills.length*12 + goals.length*7 + modes.length*5 + (sameCity?4:0));
    const reasons = [];
    if (skills.length) reasons.push("مهارت مشترک: " + skills.slice(0,3).join("، "));
    if (interests.length) reasons.push("علاقه مشترک: " + interests.slice(0,3).join("، "));
    if (goals.length) reasons.push("هدف مشترک: " + goals.slice(0,2).join("، "));
    if (sameCity) reasons.push("شهر یکسان");
    return {
      user_id: p.user_id, display_name: p.display_name, headline: p.headline, bio: p.bio, city: p.city,
      interests: p.interests || [], skills: p.skills || [], goals: p.goals || [],
      score, matchType: skills.length ? "skills" : interests.length ? "interests" : "goals", reasons,
    };
  };
  try {
    if (route === "/v1/social/status" && request.method === "GET") {
      const s = await settings();
      return reply({ enabled: s.enabled, maintenanceMessage: s.maintenance_message || "", checkedAt: s.updated_at || new Date().toISOString() });
    }
    if (route === "/v1/social/profile" && request.method === "GET") {
      const profile = await ownProfile();
      return reply({ profile, consent: profile ? {
        profile_processing: profile.profile_processing_consent,
        semantic_matching: profile.semantic_matching_consent,
      } : { profile_processing: false, semantic_matching: false } });
    }
    if (route === "/v1/social/profile" && request.method === "PUT") {
      const body = await request.json().catch(() => ({}));
      const displayName = clean(body?.displayName,100);
      const headline = clean(body?.headline,160);
      const bio = clean(body?.bio,2400);
      const city = clean(body?.city,120);
      const languages = cleanArray(body?.languages,20,40);
      const interests = cleanArray(body?.interests,40);
      const skills = cleanArray(body?.skills,40);
      const goals = cleanArray(body?.goals,30);
      const experience = clean(body?.experienceSummary,2400);
      const modes = cleanArray(body?.collaborationModes,20);
      const availability = ["not_set","open","limited","unavailable","learning","busy"].includes(body?.availability) ? body.availability : "not_set";
      const visibility = ["private","public","connections"].includes(body?.visibility) ? body.visibility : "private";
      const aiConsent = body?.aiMatchingConsent === true;
      const profileConsent = body?.profileProcessingConsent === true;
      const semanticConsent = body?.semanticMatchingConsent === true;
      const discoverable = body?.discoverable === true;
      if (discoverable && !(aiConsent && profileConsent && semanticConsent && visibility === "public")) {
        return reply({ error: { code: "CONSENT_REQUIRED", message: "برای قابل‌کشف شدن پروفایل، رضایت پردازش پروفایل، تطبیق هوشمند و تطبیق معنایی را جداگانه تأیید و نمایش عمومی را انتخاب کن." } }, 400);
      }
      const payload = {
        user_id:userId, display_name:displayName, headline, bio, city, languages, interests, skills, goals,
        experience_summary:experience, collaboration_modes:modes, availability, visibility,
        discoverable, ai_matching_consent:aiConsent, profile_processing_consent:profileConsent,
        semantic_matching_consent:semanticConsent, updated_at:new Date().toISOString(),
      };
      const rows = await db("ema_social_profiles?on_conflict=user_id&select=*", {
        method:"POST", headers:{Prefer:"resolution=merge-duplicates,return=representation"}, body:JSON.stringify(payload),
      });
      return reply({ ok:true, profile:rows?.[0] || payload, consent:{profile_processing:profileConsent,semantic_matching:semanticConsent} });
    }
    if ((route === "/v1/social/discover" || route === "/v1/social/matches") && request.method === "GET") {
      const state = await ensureEnabled();
      const own = await ownProfile();
      if (!own || !visibleProfile(own)) return reply({ error:{code:"PROFILE_NOT_DISCOVERABLE",message:"برای دیدن پیشنهادها، پروفایل خودت را تکمیل کن و با رضایت روشن قابل‌کشف کن."} },403);
      const candidates = await db("ema_social_profiles?select=user_id,display_name,headline,bio,city,interests,skills,goals,collaboration_modes,availability&discoverable=eq.true&visibility=eq.public&ai_matching_consent=eq.true&profile_processing_consent=eq.true&semantic_matching_consent=eq.true&user_id=neq."+encodeURIComponent(userId)+"&limit=200");
      const blockedRows = await db("ema_social_blocks?select=blocker_user_id,blocked_user_id&or=(blocker_user_id.eq."+userId+",blocked_user_id.eq."+userId+")");
      const blockedIds = new Set((blockedRows||[]).map((r:any)=>r.blocker_user_id===userId?r.blocked_user_id:r.blocker_user_id));
      const people = (candidates||[]).filter((p:any)=>!blockedIds.has(p.user_id)).map((p:any)=>person(p,own)).filter((p:any)=>route==="/v1/social/discover" || p.score>0).sort((a:any,b:any)=>b.score-a.score).slice(0,50);
      return reply({ people: route==="/v1/social/discover" ? people : undefined, matches: route==="/v1/social/matches" ? people.slice(0,20) : undefined, enabled:state.enabled });
    }
    if (route === "/v1/social/connections/requests" && request.method === "GET") {
      await ensureEnabled();
      const rows = await db("ema_social_connection_requests?select=id,requester_user_id,recipient_user_id,message,status,created_at,updated_at&or=(requester_user_id.eq."+userId+",recipient_user_id.eq."+userId+")&order=created_at.desc&limit=100");
      return reply({ requests: (rows || []).map((r:any) => ({ ...r, sender_user_id:r.requester_user_id, direction:r.recipient_user_id===userId?"incoming":"outgoing", status:r.status==="rejected"?"declined":r.status })) });
    }
    if (route === "/v1/social/connections/requests" && request.method === "POST") {
      await ensureEnabled();
      const body = await request.json().catch(() => ({}));
      const recipient = clean(body?.recipientUserId,64);
      const message = clean(body?.message,1000);
      if (!uuid.test(recipient) || recipient===userId) return reply({ error:{code:"INVALID_RECIPIENT",message:"مخاطب درخواست معتبر نیست."} },400);
      const profiles = await db("ema_social_profiles?select=user_id,discoverable,visibility,ai_matching_consent,profile_processing_consent,semantic_matching_consent&user_id=eq."+encodeURIComponent(recipient)+"&limit=1");
      if (!profiles?.length || !visibleProfile(profiles[0])) return reply({ error:{code:"RECIPIENT_NOT_AVAILABLE",message:"این کاربر برای دریافت درخواست قابل‌کشف نیست."} },404);
      const blocked = await db("ema_social_blocks?select=blocker_user_id&or=(and(blocker_user_id.eq."+userId+",blocked_user_id.eq."+recipient+"),and(blocker_user_id.eq."+recipient+",blocked_user_id.eq."+userId+"))&limit=1");
      if (blocked?.length) return reply({ error:{code:"CONNECTION_NOT_ALLOWED",message:"امکان ارسال درخواست ارتباط وجود ندارد."} },403);
      const existing = await db("ema_social_connection_requests?select=id,status&or=(and(requester_user_id.eq."+userId+",recipient_user_id.eq."+recipient+"),and(requester_user_id.eq."+recipient+",recipient_user_id.eq."+userId+"))&status=eq.pending&limit=1");
      if (existing?.length) return reply({ error:{code:"REQUEST_ALREADY_PENDING",message:"درخواست قبلی هنوز در انتظار پاسخ است."} },409);
      const inserted = await db("ema_social_connection_requests?select=id,requester_user_id,recipient_user_id,message,status,created_at",{
        method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({requester_user_id:userId,recipient_user_id:recipient,message,status:"pending"}),
      });
      return reply({ request:inserted?.[0]||null },201);
    }
    const requestMatch = route.match(/^\/v1\/social\/connections\/requests\/([0-9a-f-]{36})$/i);
    if (requestMatch && request.method === "PATCH") {
      await ensureEnabled();
      const body = await request.json().catch(() => ({}));
      const decision = body?.decision;
      if (!["accepted","declined","rejected","cancelled"].includes(decision)) return reply({ error:{code:"INVALID_DECISION",message:"تصمیم درخواست معتبر نیست."} },400);
      const rows = await db("ema_social_connection_requests?select=id,requester_user_id,recipient_user_id,status&id=eq."+requestMatch[1]+"&limit=1");
      const item = rows?.[0];
      if (!item || item.status!=="pending") return reply({ error:{code:"REQUEST_NOT_PENDING",message:"درخواست پیدا نشد یا قبلاً تعیین تکلیف شده است."} },404);
      const finalDecision = decision==="rejected" ? "declined" : decision;
      const canDecide = item.recipient_user_id===userId && ["accepted","declined"].includes(finalDecision);
      const canCancel = item.requester_user_id===userId && finalDecision==="cancelled";
      if (!canDecide && !canCancel) return reply({ error:{code:"FORBIDDEN",message:"اجازه تغییر این درخواست را نداری."} },403);
      const updated = await db("ema_social_connection_requests?id=eq."+requestMatch[1]+"&select=id,requester_user_id,recipient_user_id,status,updated_at",{
        method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:finalDecision,updated_at:new Date().toISOString()}),
      });
      const saved = updated?.[0];
      if (saved && finalDecision==="accepted") {
        const low = saved.requester_user_id < saved.recipient_user_id ? saved.requester_user_id : saved.recipient_user_id;
        const high = saved.requester_user_id < saved.recipient_user_id ? saved.recipient_user_id : saved.requester_user_id;
        await db("ema_social_connections?on_conflict=user_low,user_high",{
          method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},
          body:JSON.stringify({user_low:low,user_high:high}),
        });
      }
      return reply({ request:saved ? {...saved,sender_user_id:saved.requester_user_id,direction:saved.recipient_user_id===userId?"incoming":"outgoing"} : null });
    }
    if (route === "/v1/social/admin/control" && request.method === "GET") {
      await admin();
      const s=await settings();
      return reply({control:{enabled:s.enabled,maintenance_message:s.maintenance_message,updated_at:s.updated_at}});
    }
    if (route === "/v1/social/admin/control" && request.method === "PATCH") {
      await admin();
      const body=await request.json().catch(()=>({}));
      const patch:any={updated_at:new Date().toISOString()};
      if(typeof body?.enabled==="boolean")patch.enabled=body.enabled;
      if(typeof body?.maintenanceMessage==="string")patch.maintenance_message=clean(body.maintenanceMessage,500);
      const rows=await db("ema_social_settings?singleton=eq.true&select=enabled,maintenance_message,updated_at",{
        method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(patch),
      });
      const s=rows?.[0]||{};
      return reply({control:{enabled:s.enabled,maintenance_message:s.maintenance_message,updated_at:s.updated_at}});
    }
    return reply({error:{code:"NOT_FOUND",message:"مسیر شبکه اجتماعی پیدا نشد."}},404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "SOCIAL_SERVICE_ERROR";
    const status = message === "ADMIN_REQUIRED" ? 403 : 500;
    return reply({error:{code:message==="ADMIN_REQUIRED"?"ADMIN_REQUIRED":"SOCIAL_SERVICE_ERROR",message:status===403?"دسترسی مدیر لازم است.":"ارتباط با شبکه اجتماعی ایما ناموفق بود."}},status);
  }
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { CAP, STEP, center, profile, starter, phrases, challenges } from "./shared/city.js";
import { check, number, shape, looks, transform } from "./server/rules.mjs";
import { planner } from "./server/planner.mjs";
import { fresh as freshField, evolve as evolveField, kick as kickField, onPitch } from "./shared/field.js";
import { trails, seals, festivalAt, inRange, blankLog } from "./shared/trails.js";
import { tasks, dayOf, coords } from "./shared/life.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SECRET_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const APP_KEY = Deno.env.get("IMA_CITY_APP_KEY") || SERVICE_KEY;
const AI_URL = Deno.env.get("IMA_AI_URL") || (SUPABASE_URL + "/functions/v1/junior-city-ai");
const AI_MODEL = Deno.env.get("IMA_AI_MODEL") || "openai/gpt-oss-20b";
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const ai = planner({ IMA_AI_URL: AI_URL, IMA_AI_MODEL: AI_MODEL, IMA_AI_KEY: APP_KEY, IMA_APP_KEY: APP_KEY });
const ROOM = "main";
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const token = () => {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
};
async function hash(value: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("");
}
function safeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let v = 0; for (let i=0;i<a.length;i++) v |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return v === 0;
}
async function query<T=any>(q: PromiseLike<{data:T,error:any}>) {
  const {data,error}=await q;
  if(error) { console.error("city_db",error.code || "db_error"); throw new Error("database_error"); }
  return data;
}
async function hit(bucket: string, max: number, windowSeconds = 60) {
  const n = await query<number>(db.rpc("city_rate_hit",{p_bucket:bucket,p_max:max,p_window_seconds:windowSeconds}));
  check(n <= max, "کمی صبر کن و دوباره امتحان کن.", 429);
}
async function bump() { await query(db.rpc("city_bump_room",{p_room:ROOM})); }
async function resident(userId: string) {
  return await query<any>(db.from("city_residents").select("*").eq("room_key",ROOM).eq("user_id",userId).maybeSingle());
}
async function residentNo(no: number) {
  return await query<any>(db.from("city_residents").select("*").eq("room_key",ROOM).eq("resident_no",no).maybeSingle());
}
async function joinResident(userId: string) {
  let r = await resident(userId);
  if (!r) {
    const rows = await query<any[]>(db.from("city_residents").select("resident_no").eq("room_key",ROOM).order("resident_no",{ascending:false}).limit(1));
    const id = (rows[0]?.resident_no || 0) + 1;
    check(id <= CAP, "ظرفیت این شهر پر شده است.", 409);
    const look = profile(id), bp = starter(id);
    const ins = await db.from("city_residents").insert({room_key:ROOM,user_id:userId,resident_no:id,look,version:0,cursor:0});
    if (ins.error) {
      r = await resident(userId);
      if (!r) throw new Error("resident_create_failed");
    } else {
      await query(db.from("city_designs").insert({room_key:ROOM,user_id:userId,step:0,body:bp}));
      await bump();
      r = await resident(userId);
    }
  }
  check(r && !r.banned,"دسترسی به این شهر متوقف شده است.",403);
  return r;
}
async function mine(userId: string) {
  const r = await resident(userId);
  check(r && !r.banned,"زمین پیدا نشد.",404);
  const design = await query<any>(db.from("city_designs").select("body").eq("room_key",ROOM).eq("user_id",userId).eq("step",r.cursor).maybeSingle());
  check(design,"نسخهٔ زمین پیدا نشد.",500);
  const steps = await query<any[]>(db.from("city_designs").select("step").eq("room_key",ROOM).eq("user_id",userId));
  const low = Math.min(...steps.map(x=>x.step)), high = Math.max(...steps.map(x=>x.step));
  return {id:r.resident_no,version:r.version,profile:r.look,bp:design.body,undo:low<r.cursor,redo:high>r.cursor};
}
async function blocks(userId: string) {
  const a = await query<any[]>(db.from("city_reactions").select("target_resident_no").eq("room_key",ROOM).eq("viewer_user_id",userId).eq("kind","block"));
  const b = await query<any[]>(db.from("city_reactions").select("viewer_user_id").eq("room_key",ROOM).eq("target_resident_no",(await resident(userId)).resident_no).eq("kind","block"));
  const ids = new Set<number>(a.map(x=>x.target_resident_no));
  for (const x of b) {
    const r=await resident(x.viewer_user_id); if(r) ids.add(r.resident_no);
  }
  return ids;
}
async function permissions(s: any) {
  const [room,life] = await Promise.all([query<any>(db.from("city_rooms").select("locked").eq("room_key",ROOM).maybeSingle()),query<any>(db.from("city_life_config").select("enabled,stage").eq("room_key",ROOM).maybeSingle())]);
  return {build:s.can_build && !room?.locked,chat:s.can_chat,ai:s.allow_ai && ai.active,life:life?.enabled?Number(life.stage):0};
}
async function atlas(userId: string) {
  const residents = await query<any[]>(db.from("city_residents").select("user_id,resident_no,look,version,cursor,banned").eq("room_key",ROOM).eq("banned",false).order("resident_no"));
  const designs = await query<any[]>(db.from("city_designs").select("user_id,step,body").eq("room_key",ROOM).in("user_id",residents.map(x=>x.user_id)));
  const current = new Map(designs.map(x=>[x.user_id+":"+x.step,x.body]));
  const likes = await query<any[]>(db.from("city_reactions").select("viewer_user_id,target_resident_no,kind").eq("room_key",ROOM).in("kind",["like","block"]));
  const counts = new Map<number,number>();
  for(const x of likes) if(x.kind==="like") counts.set(x.target_resident_no,(counts.get(x.target_resident_no)||0)+1);
  const own = residents.find(x=>x.user_id===userId);
  const liked = likes.filter(x=>x.viewer_user_id===userId && x.kind==="like").map(x=>x.target_resident_no);
  const muted = likes.filter(x=>x.viewer_user_id===userId && x.kind==="block").map(x=>x.target_resident_no);
  const lots = residents.map(p=>{
    const bp=current.get(p.user_id+":"+p.cursor) || {items:[]};
    return {id:p.resident_no,profile:p.look,version:p.version,playable:bp.items.some((o:any)=>challenges.includes(o.kind)),likes:counts.get(p.resident_no)||0};
  });
  const room = await query<any>(db.from("city_rooms").select("locked").eq("room_key",ROOM).maybeSingle());
  return {lots,liked,muted,locked:!!room?.locked};
}
async function snapshot(s: any, rev: number) {
  const now=Date.now();
  const room=await query<any>(db.from("city_rooms").select("epoch").eq("room_key",ROOM).maybeSingle());
  const epoch=Number(room?.epoch||1);
  const hidden=await blocks(s.user_id);
  const online=await query<any[]>(db.from("city_sessions").select("user_id,resident_no,position,last_seen,speech,can_chat").eq("room_key",ROOM).gt("expires_at",new Date().toISOString()).gt("last_seen",new Date(now-11500).toISOString()));
  const players=online.filter(v=>v.user_id!==s.user_id && !hidden.has(v.resident_no)).map(v=>({id:v.resident_no,...(v.position||{}),...(s.can_chat&&v.can_chat&&v.speech&&now-Date.parse(v.speech.time)<7000?{speech:v.speech}:{})}));
  const out:any={now,players,epoch,permissions:await permissions(s)};
  if(epoch!==rev) { out.atlas=await atlas(s.user_id); out.me=await mine(s.user_id); }
  return out;
}
async function getSession(raw: string) {
  check(raw && raw.length>=20,"ورود منقضی شد؛ از برنامه دوباره وارد شو.",401);
  const tokenHash=await hash(raw);
  const s=await query<any>(db.from("city_sessions").select("*").eq("token_hash",tokenHash).gt("expires_at",new Date().toISOString()).maybeSingle());
  check(s,"ورود منقضی شد؛ از برنامه دوباره وارد شو.",401);
  const r=await resident(s.user_id);
  check(r && !r.banned,"دسترسی متوقف است.",403);
  await query(db.from("city_sessions").update({last_seen:new Date().toISOString()}).eq("token_hash",tokenHash));
  s.token=raw; s.id=s.resident_no; s.room=ROOM; s.expires=Date.parse(s.expires_at);
  s.pos=s.position||{}; s.draft=s.draft||null; s.speech=s.speech||null;
  return {s,r};
}

const LIFE_DEFAULT = {intro:0,notify:true,interest:0,rank:2,finish:0,theme:0,slots:[0,1,null,null,null,null],bag:[0,0,0,0,0,0,1,1],shop:1,helper:false,sales:0,skills:{},real:[0,0,0,0,0],team:0,help:0,work:null,trade:false,showRoom:false};

const LIFE_JOBS:any = {
  post:{x:-10,z:-5,correct:2,product:2},
  garden:{x:-10,z:-4,correct:0,product:1},
  clinic:{x:-10,z:-3,correct:1,product:4},
  school:{x:-10,z:-2,correct:2,product:4},
  lab:{x:-10,z:-1,correct:1,product:3},
  cafe:{x:-10,z:0,correct:0,product:1},
  art:{x:-10,z:1,correct:2,product:5},
  garage:{x:-10,z:2,correct:0,product:3},
  fire:{x:-10,z:4,correct:2,product:3}
};

async function lifeAccount(userId:string, residentNo:number) {
  let row=await query<any>(db.from("city_life_users").select("*").eq("room_key",ROOM).eq("user_id",userId).maybeSingle());
  if(!row) {
    const ins=await db.from("city_life_users").insert({room_key:ROOM,user_id:userId,resident_no:residentNo,state:LIFE_DEFAULT,pocket:80,vault:0,bought:0});
    if(ins.error && ins.error.code!=="23505") throw new Error("city_life_enroll_failed");
    row=await query<any>(db.from("city_life_users").select("*").eq("room_key",ROOM).eq("user_id",userId).single());
  }
  const ref="welcome:"+userId;
  const entry=await query<any>(db.from("city_life_ledger").select("id").eq("room_key",ROOM).eq("user_id",userId).eq("request_ref",ref).maybeSingle());
  if(!entry) {
    const ins=await db.from("city_life_ledger").insert({room_key:ROOM,user_id:userId,request_ref:ref,kind:"start",amount:80,saved:0,pocket_balance:row.pocket,vault_balance:row.vault,source:"system"});
    if(ins.error && ins.error.code!=="23505") throw new Error("city_life_ledger_init_failed");
  }
  return row;
}
async function actLife(s:any,b:any) {
  const cfg=await query<any>(db.from("city_life_config").select("enabled,stage").eq("room_key",ROOM).single());
  check(cfg.enabled && cfg.stage>=1,"زندگی شهری ۴.۱ هنوز برای این شهر فعال نشده است.",403);
  let a=await lifeAccount(s.user_id,s.id);
  const now=Date.now(), day=dayOf(now), age=10;
  const available=tasks.filter((v:any)=>age>=v.age);
  const daily=[0,1,2,3,4].map(group=>{
    const choices=available.filter((v:any)=>v.group===group);
    return choices[(day+s.id+group*2)%choices.length];
  });
  const d=b.data||{};
  if(!b.action || b.action==="state") {
    const [today,ledger]=await Promise.all([
      query<any[]>(db.from("city_life_reports").select("day,task,report,decision,reply,pay,submitted_at").eq("room_key",ROOM).eq("user_id",s.user_id).eq("day",day)),
      query<any[]>(db.from("city_life_ledger").select("request_ref,kind,amount,saved,pocket_balance,vault_balance,created_at").eq("room_key",ROOM).eq("user_id",s.user_id).order("id",{ascending:false}).limit(50))
    ]);
    const m=await mine(s.user_id);
    const building=m.bp.items.some((o:any)=>["house","villa","tower","castle","cafe","shop","hospital","school","library"].includes(o.kind));
    const totals={income:ledger.reduce((n:any,x:any)=>n+Math.max(x.amount+x.saved,0),0),cost:ledger.reduce((n:any,x:any)=>n+Math.max(-x.amount-x.saved,0),0)};
    return {ref:"",duplicate:false,now,orders:[],neighbors:[],day,age,list:daily.map((v:any)=>v.id),stage:cfg.stage,cycle:0,building,profile:a.state,priceList:[],rows:today,linked:false,pocket:a.pocket,vault:a.vault,bought:a.bought,ledger:ledger.map((x:any)=>({ref:x.request_ref,kind:x.kind,amount:x.amount,saved:x.saved,balance:x.pocket_balance,bank:x.vault_balance,at:Date.parse(x.created_at),peer:null})),totals,deals:[],history:[],eligible:[],offers:[],board:[],garden:0,planted:false,reportLimit:3,realMoney:false};
  }
  if(b.action==="save" || b.action==="take") {
    shape(d,["amount"]);
    const amount=number(d.amount,1,10000);
    check(typeof b.key==="string" && /^[a-zA-Z0-9_-]{16,80}$/.test(b.key),"شناسهٔ درخواست معتبر نیست.");
    const ref="life:"+s.user_id+":"+b.key;
    const moved=await db.rpc("city_life_bank_move",{p_room:ROOM,p_user:s.user_id,p_request_ref:ref,p_kind:b.action,p_amount:amount});
    if(moved.error) { const msg=String(moved.error.message||""); if(msg.includes("insufficient_pocket")) check(false,"موجودی کیف کافی نیست.",409); if(msg.includes("insufficient_vault")) check(false,"موجودی پس‌انداز کافی نیست.",409); throw new Error("city_life_bank_failed"); }
    a=await lifeAccount(s.user_id,s.id);

  } else if(b.action==="begin") {
    shape(d,["job"]);
    const job=LIFE_JOBS[d.job];
    check(job,"این شغل در دسترس نیست.",404);
    check(!a.state.work,"اول کار قبلی را تمام یا لغو کن.",409);
    const shifts=a.state.lastDay===day?Number(a.state.shifts||0):0;
    check(shifts<3,"برای امروز سه کار کافی است.",429);
    const next={...a.state,work:{job:d.job,step:0,at:now}};
    const changed=await query<any[]>(db.from("city_life_users").update({state:next,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version).select("user_id"));
    check(changed.length===1,"وضعیت شغلت هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
    a={...a,state:next,version:a.version+1};
  } else if(b.action==="checkpoint") {
    shape(d,["step","x","z"]);
    const work=a.state.work, job=work&&LIFE_JOBS[work.job];
    check(work&&job,"اول یک شغل انتخاب کن.");
    const step=number(d.step,0,2);
    check(work.step===step,"مرحله عوض شده است.",409);
    const offset=coords[step];
    const targetX=job.x*46+offset[0], targetZ=job.z*46+offset[1];
    check(Number.isFinite(s.pos?.x)&&Number.isFinite(s.pos?.z)&&Math.hypot(s.pos.x-targetX,s.pos.z-targetZ)<=2.6,"به حلقهٔ فیروزه‌ای نزدیک‌تر شو.");
    check(now-work.at>=600,"کمی صبر کن.",429);
    const next={...a.state,work:{...work,step:step+1,at:now}};
    const changed=await query<any[]>(db.from("city_life_users").update({state:next,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version).select("user_id"));
    check(changed.length===1,"مرحله هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
    a={...a,state:next,version:a.version+1};
  } else if(b.action==="answer") {
    shape(d,["answer"]);
    const work=a.state.work, job=work&&LIFE_JOBS[work.job];
    check(work&&job&&work.step===3,"اول سه مرحلهٔ شغل را کامل کن.");
    const answer=number(d.answer,0,2);
    check(answer===job.correct,"پاسخ درست نبود؛ یک بار دیگر فکر کن.");
    check(typeof b.key==="string"&&/^[a-zA-Z0-9_-]{16,80}$/.test(b.key),"شناسهٔ درخواست معتبر نیست.");
    const shifts=a.state.lastDay===day?Number(a.state.shifts||0):0;
    check(shifts<3,"برای امروز سه کار کافی است.",429);
    const skill=Number(a.state.skills?.[work.job]||0);
    const amount=12+Math.min(6,Math.floor(skill/2)*2);
    const bag=Array.isArray(a.state.bag)?[...a.state.bag]:[0,0,0,0,0,0,1,1];
    bag[job.product]=Number(bag[job.product]||0)+1;
    const next={...a.state,work:null,bag,skills:{...(a.state.skills||{}),[work.job]:skill+1},lastDay:day,shifts:shifts+1,intro:Math.max(Number(a.state.intro||0),4)};
    const paid=await db.rpc("city_life_job_finish",{p_room:ROOM,p_user:s.user_id,p_request_ref:"job:"+s.user_id+":"+b.key,p_job_key:work.job,p_amount:amount,p_state:next});
    if(paid.error){const msg=String(paid.error.message||"");if(msg.includes("city_life_wallet_limit"))check(false,"کیف پول به سقف مجاز رسیده است.",409);throw new Error("city_life_job_payout_failed");}
    a=await lifeAccount(s.user_id,s.id);
  } else if(b.action==="quit") {
    shape(d,[]);
    check(a.state.work,"کار فعالی برای لغو نداری.",409);
    const next={...a.state,work:null};
    const changed=await query<any[]>(db.from("city_life_users").update({state:next,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version).select("user_id"));
    check(changed.length===1,"وضعیت شغلت هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
    a={...a,state:next,version:a.version+1};
  } else if(b.action==="report") {
    shape(d,["task","report","day"]);
    check(day===d.day && daily.some((v:any)=>v.id===d.task),"فهرست امروز عوض شده است.",409);
    number(d.report,0,3);
    const today=await query<any[]>(db.from("city_life_reports").select("id").eq("room_key",ROOM).eq("user_id",s.user_id).eq("day",day));
    check(today.length<3,"سه گزارش برای امروز کافی است.",409);
    const ins=await db.from("city_life_reports").insert({room_key:ROOM,user_id:s.user_id,day,task:d.task,report:d.report,decision:"practice",pay:0});
    check(!ins.error,ins.error?.code==="23505"?"قبلاً ثبت شده است.":"ثبت گزارش انجام نشد.",409);
  } else if(b.action==="intro") {
    shape(d,["step"]); a.state={...a.state,intro:number(d.step,0,10)};
    await query(db.from("city_life_users").update({state:a.state,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version));
  } else if(b.action==="notify") {
    shape(d,["on"]); check(typeof d.on==="boolean");
    a.state={...a.state,notify:d.on};
    await query(db.from("city_life_users").update({state:a.state,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version));
  } else if(b.action==="theme") {
    shape(d,["color"]); a.state={...a.state,theme:number(d.color,0,3)};
    const changed=await query<any[]>(db.from("city_life_users").update({state:a.state,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version).select("user_id"));
    check(changed.length===1,"وضعیت خانه هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
  } else if(b.action==="upgrade" || b.action==="collect" || b.action==="speed") {
    shape(d,["rank","useBrick"]);
    const m=await mine(s.user_id);
    const building=m.bp.items.some((o:any)=>["house","villa","tower","castle","cafe","shop","hospital","school","library"].includes(o.kind));
    check(building,"اول در کارگاه یک ساختمان بساز.");
    check(a.state.rank<5 && a.state.rank===d.rank,"سطح فعلی را بررسی کن.",409);
    if(b.action==="upgrade") {
      check(!a.state.finish,"ارتقا آغاز شده است.",409);
      const real=(a.state.real||[]).reduce((x:number,y:number)=>x+y,0);
      check(a.state.rank===2 || real >= (a.state.rank===3?1:3),"برای این سطح به فعالیت واقعی بیشتری نیاز داری.");
      if(d.useBrick) { check(a.state.bag?.[6]>0,"مصالح کافی نداری."); a.state.bag[6]--; }
      a.state.finish=now+(d.useBrick?43200000:86400000);
    } else {
      check(a.state.finish>0,"ارتقایی برای تحویل وجود ندارد.",409);
      if(b.action==="speed") {
        check(now<a.state.finish,"می‌توانی بدون هزینه تحویل بگیری.");
        check(typeof b.key==="string" && /^[a-zA-Z0-9_-]{16,80}$/.test(b.key),"شناسهٔ درخواست معتبر نیست.");
        const ref="life:"+s.user_id+":"+b.key;
        const spent=await db.rpc("city_life_spend",{p_room:ROOM,p_user:s.user_id,p_request_ref:ref,p_kind:"speed",p_amount:10});
        if(spent.error) { const msg=String(spent.error.message||""); if(msg.includes("insufficient_pocket")) check(false,"موجودی کیف برای تکمیل زودتر کافی نیست.",409); throw new Error("city_life_spend_failed"); }
        a=await lifeAccount(s.user_id,s.id);
      } else check(now>=a.state.finish,"هنوز آماده نشده.",409);
      a.state.finish=0; a.state.rank++; a.state.bag[(a.state.rank+1)%6]=(a.state.bag[(a.state.rank+1)%6]||0)+1;
    }
    const changed=await query<any[]>(db.from("city_life_users").update({state:a.state,version:a.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",a.version).select("user_id"));
    check(changed.length===1,"وضعیت خانه هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
  } else {
    check(false,"این قابلیت هنوز در مرحلهٔ بعدی اتصال موتور فعال می‌شود.",403);
  }
  const [fresh,today,ledger]=await Promise.all([
    query<any>(db.from("city_life_users").select("*").eq("room_key",ROOM).eq("user_id",s.user_id).single()),
    query<any[]>(db.from("city_life_reports").select("day,task,report,decision,reply,pay,submitted_at").eq("room_key",ROOM).eq("user_id",s.user_id).eq("day",day)),
    query<any[]>(db.from("city_life_ledger").select("request_ref,kind,amount,saved,pocket_balance,vault_balance,created_at").eq("room_key",ROOM).eq("user_id",s.user_id).order("id",{ascending:false}).limit(50))
  ]);
  a=fresh;
  const m=await mine(s.user_id), building=m.bp.items.some((o:any)=>["house","villa","tower","castle","cafe","shop","hospital","school","library"].includes(o.kind));
  const totals={income:ledger.reduce((n:any,x:any)=>n+Math.max(x.amount+x.saved,0),0),cost:ledger.reduce((n:any,x:any)=>n+Math.max(-x.amount-x.saved,0),0)};
  return {ref:b.key||"",duplicate:false,now,orders:[],neighbors:[],day,age,list:daily.map((v:any)=>v.id),stage:cfg.stage,cycle:0,building,profile:a.state,priceList:[],rows:today,linked:false,pocket:a.pocket,vault:a.vault,bought:a.bought,ledger:ledger.map((x:any)=>({ref:x.request_ref,kind:x.kind,amount:x.amount,saved:x.saved,balance:x.pocket_balance,bank:x.vault_balance,at:Date.parse(x.created_at),peer:null})),totals,deals:[],history:[],eligible:[],offers:[],board:[],garden:0,planted:false,reportLimit:3,realMoney:false};
}
async function issue(userId:string, opts:any) {
  const r=await joinResident(userId);
  const raw=token(), tokenHash=await hash(raw), c=center(r.resident_no);
  const position={x:c.x+0.5,z:c.z+6,y:0,a:0,car:false,speed:0};
  await query(db.from("city_sessions").delete().eq("room_key",ROOM).eq("user_id",userId));
  await query(db.from("city_sessions").insert({token_hash:tokenHash,room_key:ROOM,user_id:userId,resident_no:r.resident_no,can_build:opts.build,can_chat:opts.chat,allow_ai:opts.ai,position,last_seen:new Date().toISOString(),expires_at:new Date(Date.now()+4*3600*1000).toISOString()}));
  return {token:raw,user_id:userId,id:r.resident_no,room:ROOM,can_build:opts.build,can_chat:opts.chat,allow_ai:opts.ai,pos:position};
}
async function init(s:any) {
  const journey=await journeyRow(s.user_id);
  return {token:s.token,book:journey.body,mode:"app",...await snapshot(s,-1)};
}
async function publish(s:any,r:any,what:string,body:any) {
  const next=r.cursor+(what==="undo"?-1:1);
  if(what==="commit") {
    await query(db.from("city_designs").delete().eq("room_key",ROOM).eq("user_id",s.user_id).gt("step",r.cursor));
    await query(db.from("city_designs").delete().eq("room_key",ROOM).eq("user_id",s.user_id).lt("step",next-20));
    await query(db.from("city_designs").insert({room_key:ROOM,user_id:s.user_id,step:next,body}));
  } else {
    const existing=await query(db.from("city_designs").select("step").eq("room_key",ROOM).eq("user_id",s.user_id).eq("step",next).maybeSingle());
    check(existing,"این مرحله در تاریخچه نیست.");
  }
  const changed=await query<any[]>(db.from("city_residents").update({cursor:next,version:r.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id).eq("version",r.version).select("user_id"));
  check(changed.length===1,"نسخهٔ زمین عوض شده؛ دوباره تلاش کن.",409);
  await bump();
  return await mine(s.user_id);
}

async function journeyRow(userId:string) {
  let row=await query<any>(db.from("city_journey_state").select("*").eq("room_key",ROOM).eq("user_id",userId).maybeSingle());
  if(!row) {
    const body=blankLog();
    const ins=await db.from("city_journey_state").insert({room_key:ROOM,user_id:userId,body,race:null,version:0});
    if(ins.error && ins.error.code!=="23505") throw new Error("journey_state_create_failed");
    row=await query<any>(db.from("city_journey_state").select("*").eq("room_key",ROOM).eq("user_id",userId).single());
  }
  return row;
}
async function saveJourney(userId:string,row:any,body:any,race:any) {
  const changed=await query<any[]>(db.from("city_journey_state").update({body,race,version:row.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",userId).eq("version",row.version).select("user_id"));
  check(changed.length===1,"وضعیت سفر هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
}
async function actJourney(s:any,b:any) {
  shape(b,["action","id","step","pos"]);
  const row=await journeyRow(s.user_id), book=row.body||blankLog();
  let race=row.race||null, changed=false, now=Date.now();
  const index=(n:number)=>number(b.id,0,n-1);
  if(b.action==="start") {
    const tr=trails[index(trails.length)];
    check(inRange(s.pos,tr.pts[0],4.5),"به نشان شروع نزدیک‌تر شو.");
    race={id:tr.id,next:1,start:now,last:now,until:now+tr.seconds*1000}; changed=true;
  } else if(b.action==="stop") {
    if(!race||b.step===undefined||(race.id===b.id&&race.start===b.step)){race=null;changed=true;}
  } else if(b.action==="gate") {
    check(race&&race.id===b.id,"مسیر را از ابتدا شروع کن.",409);
    if(Number.isInteger(b.step)&&b.step<race.next) return {run:{...race}};
    check(now<=race.until&&b.step===race.next,"زمان یا ترتیب مسیر تغییر کرده است.",409);
    const tr=trails[race.id],point=tr.pts[race.next];
    check(inRange(point,s.pos,3.75),"به حلقه نزدیک‌تر شو.");
    check(!tr.mode||s.pos.car===(tr.mode==="car"),"وسیلهٔ مناسب را انتخاب کن.");
    check(now-race.last>=140,"کمی صبر کن.",429);
    race={...race,last:now,next:race.next+1}; changed=true;
    if(race.next>=tr.pts.length) {
      const elapsed=now-race.start, first=!book.scores[race.id], reward=first?tr.reward:10;
      book.scores={...book.scores,[race.id]:Math.min(book.scores[race.id]??Infinity,elapsed)};
      book.points+=reward; race=null;
      await saveJourney(s.user_id,row,book,race);
      return {book,reward,elapsed};
    }
  } else if(b.action==="seal") {
    const id=index(seals.length),event=festivalAt(now);
    check(inRange(seals[id],s.pos,4.8),"به ستون نور نزدیک شو.");
    let reward=0;
    if(!book.seals.includes(id)){book.seals=[...book.seals,id];reward+=25;}
    if(event.site===id&&book.event!==event.epoch){reward+=40;book.event=event.epoch;book.stars++;}
    book.points+=reward; changed=reward>0;
  } else check(false);
  if(changed) await saveJourney(s.user_id,row,book,race);
  return {book,...(race?{run:{...race}}:{})};
}
async function ballRow() {
  let row=await query<any>(db.from("city_field_state").select("*").eq("room_key",ROOM).maybeSingle());
  if(!row) {
    const body=freshField(Date.now());
    const ins=await db.from("city_field_state").insert({room_key:ROOM,body,version:0});
    if(ins.error&&ins.error.code!=="23505") throw new Error("field_state_create_failed");
    row=await query<any>(db.from("city_field_state").select("*").eq("room_key",ROOM).single());
  }
  return row;
}
async function saveBall(row:any,body:any) {
  const changed=await query<any[]>(db.from("city_field_state").update({body,version:row.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("version",row.version).select("room_key"));
  return changed.length===1;
}
async function liveBall() {
  const row=await ballRow(), body=evolveField({...row.body},Date.now());
  if(JSON.stringify(body)!==JSON.stringify(row.body)) {
    if(!await saveBall(row,body)) return (await ballRow()).body;
  }
  return body;
}
async function setBall(s:any,b:any) {
  const row=await ballRow(), body=evolveField({...row.body},Date.now());
  check(kickField(body,s.pos,b.yaw,Date.now()),"برای شوت، پیاده به توپ نزدیک شو.");
  check(await saveBall(row,body),"توپ هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);
  return body;
}

async function api(path:string,b:any,auth:string,peer:string) {
  check(b && typeof b==="object" && !Array.isArray(b));
  if(path==="/launch") {
    check(safeEqual(auth,APP_KEY) && APP_KEY.length>=32,"Backend authorization required.",403);
    shape(b,["room","member","canBuild","canChat","allowAI"]);
    check(typeof b.member==="string" && /^[0-9a-f-]{36}$/i.test(b.member) && b.room==="main","Invalid member or room.");
    for(const k of ["canBuild","canChat","allowAI"]) check(b[k]===undefined || typeof b[k]==="boolean");
    await hit("launch:"+b.member,8);
    const t=token(), th=await hash(t);
    await query(db.from("city_tickets").insert({token_hash:th,room_key:ROOM,user_id:b.member,can_build:b.canBuild!==false,can_chat:b.canChat===true,allow_ai:b.allowAI===true,expires_at:new Date(Date.now()+60000).toISOString()}));
    return {ticket:t,expiresIn:60};
  }
  if(path==="/join") {
    shape(b,["ticket"]);
    check(typeof b.ticket==="string" && b.ticket.length>=20,"مجوز ورود معتبر نیست.",401);
    const th=await hash(b.ticket);
    const t=await query<any>(db.from("city_tickets").select("*").eq("token_hash",th).gt("expires_at",new Date().toISOString()).maybeSingle());
    check(t,"مجوز ورود استفاده شده یا منقضی است.",401);
    await query(db.from("city_tickets").delete().eq("token_hash",th));
    return await init(await issue(t.user_id,{build:t.can_build,chat:t.can_chat,ai:t.allow_ai}));
  }
  const {s,r}=await getSession(auth);
  await hit("req:"+s.user_id,750);
  if(path==="/logout") { await query(db.from("city_sessions").delete().eq("token_hash",await hash(auth))); return {ok:true}; }
  if(path==="/life") { await hit("life:"+s.user_id,90); return await actLife(s,b); }
  if(path==="/sync") {
    if(b.pos) {
      const p=shape(b.pos,["x","z","y","a","car","speed"]);
      const limit=STEP*(Math.ceil(Math.sqrt(CAP+4)/2)+1);
      check([p.x,p.z,p.y,p.a,p.speed].every(Number.isFinite)&&typeof p.car==="boolean"&&Math.max(Math.abs(p.x),Math.abs(p.z))<=limit&&p.y>=-1&&p.y<=10&&Math.abs(p.a)<=1e6&&Math.abs(p.speed)<=32);
      s.pos={x:p.x,z:p.z,y:p.y,a:p.a,car:p.car,speed:p.speed};
    }
    await query(db.from("city_sessions").update({position:s.pos,last_seen:new Date().toISOString()}).eq("token_hash",await hash(auth)));
    const out=await snapshot(s,Number(b.epoch??-1));
    if(onPitch(s.pos)) out.ball=await liveBall();
    return out;
  }
  if(path==="/journey") {
    if(b.pos) {
      const p=shape(b.pos,["x","z","y","a","car","speed"]);
      const limit=STEP*(Math.ceil(Math.sqrt(CAP+4)/2)+1);
      check([p.x,p.z,p.y,p.a,p.speed].every(Number.isFinite)&&typeof p.car==="boolean"&&Math.max(Math.abs(p.x),Math.abs(p.z))<=limit&&p.y>=-1&&p.y<=10&&Math.abs(p.a)<=1e6&&Math.abs(p.speed)<=32);
      s.pos={x:p.x,z:p.z,y:p.y,a:p.a,car:p.car,speed:p.speed};
      await query(db.from("city_sessions").update({position:s.pos,last_seen:new Date().toISOString()}).eq("token_hash",await hash(auth)));
    }
    await hit("journey:"+s.user_id,100);
    return await actJourney(s,b);
  }
  if(path==="/kick") {
    shape(b,["pos","yaw"]);
    if(b.pos) {
      const p=shape(b.pos,["x","z","y","a","car","speed"]);
      const limit=STEP*(Math.ceil(Math.sqrt(CAP+4)/2)+1);
      check([p.x,p.z,p.y,p.a,p.speed].every(Number.isFinite)&&typeof p.car==="boolean"&&Math.max(Math.abs(p.x),Math.abs(p.z))<=limit&&p.y>=-1&&p.y<=10&&Math.abs(p.a)<=1e6&&Math.abs(p.speed)<=32);
      s.pos={x:p.x,z:p.z,y:p.y,a:p.a,car:p.car,speed:p.speed};
      await query(db.from("city_sessions").update({position:s.pos,last_seen:new Date().toISOString()}).eq("token_hash",await hash(auth)));
    }
    await hit("kick:"+s.user_id,3,2);
    return {ball:await setBall(s,b)};
  }
  if(path==="/lots") {
    check(Array.isArray(b.ids)&&b.ids.length<=14);
    const designs=[];
    for(const i of new Set(b.ids)) {
      number(i,1,CAP); const p=await residentNo(i);
      if(p&&!p.banned) { const m=await mine(p.user_id); designs.push({id:i,bp:m.bp,version:m.version}); }
    }
    return {designs};
  }
  if(path==="/profile") {
    shape(b,["profile"]);
    const p=looks(r.look,b.profile);
    await query(db.from("city_residents").update({look:p,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id));
    await bump(); return await snapshot(s,-1);
  }
  if(path==="/say") {
    check(s.can_chat,"گفت‌وگو غیرفعال است.",403);
    number(b.line,0,phrases.length-1); await hit("say:"+s.user_id,2,3600);
    const speech={line:b.line,time:Date.now()};
    await query(db.from("city_sessions").update({speech}).eq("token_hash",await hash(auth)));
    return {speech};
  }
  if(path==="/reaction") {
    number(b.target,1,CAP);
    const target=await residentNo(b.target);
    check(target&&b.target!==s.id,"بازیکن پیدا نشد.");
    check(["like","block","flag"].includes(b.kind)&&typeof b.on==="boolean");
    if(b.kind==="flag") {
      await hit("reports:"+s.user_id,4);
      number(b.reason,0,2);
      await query(db.from("city_flags").insert({room_key:ROOM,author_user_id:s.user_id,target_resident_no:b.target,reason:b.reason}));
      b.kind="block"; b.on=true;
    }
    const existing=await query(db.from("city_reactions").select("kind").eq("room_key",ROOM).eq("viewer_user_id",s.user_id).eq("target_resident_no",b.target).eq("kind",b.kind).maybeSingle());
    if(b.on&&!existing) await query(db.from("city_reactions").insert({room_key:ROOM,viewer_user_id:s.user_id,target_resident_no:b.target,kind:b.kind}));
    if(!b.on&&existing) await query(db.from("city_reactions").delete().eq("room_key",ROOM).eq("viewer_user_id",s.user_id).eq("target_resident_no",b.target).eq("kind",b.kind));
    await bump(); return await snapshot(s,-1);
  }
  await hit("edit:"+s.user_id,100);
  check(["/plan","/commit","/undo","/redo"].includes(path),"مسیر پیدا نشد.",404);
  check((await permissions(s)).build,"ساخت در این لحظه بسته است.",403);
  check(b.plot===s.id,"تنها در زمین خودت می‌توانی بسازی.",403);
  check(b.version===r.version,"زمین عوض شده؛ دوباره تلاش کن.",409);
  if(path==="/plan") {
    await hit("plan:"+s.user_id,36);
    shape(b,["plot","version","text","point","selected","op","strict","remix"]);
    check(!s.busy,"پیش‌نمایش قبلی هنوز آماده نیست.",409);
    await query(db.from("city_sessions").update({busy:true}).eq("token_hash",await hash(auth)));
    try {
      if(b.text&&(await permissions(s)).ai) { await hit("allAI",80); await hit("model:"+s.user_id,12); }
      let candidate:any;
      if(b.remix!==undefined) {
        shape(b,["plot","version","remix"]);
        const source=number(b.remix,1,CAP), owner=await residentNo(source);
        check(source!==s.id&&owner&&!owner.banned&&!(await blocks(s.user_id)).has(source),"چالش این شهروند در دسترس نیست.",403);
        const shared=(await mine(owner.user_id)).bp;
        const playable=shared.items.filter((o:any)=>challenges.includes(o.kind));
        check(playable.length&&playable.length<=10,"برای کپی، بازی باید ۱ تا ۱۰ هدف داشته باشد.");
        const boosts=shared.items.filter((o:any)=>["boost","pad"].includes(o.kind));
        const take=playable.concat(boosts.slice(0,10-playable.length));
        const parts=take.map((o:any)=>({kind:o.kind,color:o.color,scale:o.scale,turn:o.turn,dx:Math.round(o.x),dz:Math.round(o.z)}));
        candidate={...transform((await mine(s.user_id)).bp,{action:"add",parts,rule:shared.rule},{x:0,z:0},null,false),engine:"remix"};
      } else candidate=await ai.make((await mine(s.user_id)).bp,b,s.allow_ai);
      const fresh=await resident(s.user_id);
      check(fresh.version===r.version&&(await permissions(s)).build,"زمین تغییر کرده است.",409);
      const draft={token:token(),version:r.version,expires:Date.now()+120000,bp:candidate.bp};
      await query(db.from("city_sessions").update({draft,busy:false}).eq("token_hash",await hash(auth)));
      return {...candidate,ticket:draft.token};
    } catch(e) { await query(db.from("city_sessions").update({busy:false}).eq("token_hash",await hash(auth))); throw e; }
  }
  shape(b,path==="/commit"?["plot","version","ticket"]:["plot","version"]);
  const latest=await query<any>(db.from("city_sessions").select("draft").eq("token_hash",await hash(auth)).maybeSingle());
  const draft=latest?.draft;
  if(path==="/commit") check(draft&&draft.version===r.version&&draft.token===b.ticket&&draft.expires>Date.now(),"پیش‌نمایش منقضی شده. دوباره طرح بگیر.",409);
  await publish(s,r,path.slice(1),path==="/commit"?draft.bp:null);
  await query(db.from("city_sessions").update({draft:null}).eq("token_hash",await hash(auth)));
  return await snapshot(s,-1);
}
Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(req.method!=="POST") return reply({error:"method_not_allowed"},405);
  let b:any={}; try { b=await req.json(); } catch { return reply({error:"invalid_json"},400); }
  const url=new URL(req.url), at=url.pathname.lastIndexOf("/v1/");
  if(at<0) return reply({error:"not_found"},404);
  const path=url.pathname.slice(at+3);
  const auth=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  try { return reply(await api(path,b,auth,req.headers.get("cf-connecting-ip")||"edge")); }
  catch(e:any) {
    const status=Number.isInteger(e?.status)?e.status:500;
    if(status===500) console.error("junior-city-api",e?.message||"internal_error");
    return reply({error:status===500?"شهر موقتاً با مشکل روبه‌رو شده است.":String(e.message||"درخواست انجام نشد.")},status);
  }
});
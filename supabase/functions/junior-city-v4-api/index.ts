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

async function issue(userId:string, opts:any) {
  const r=await joinResident(userId);
  const raw=token(), tokenHash=await hash(raw), c=center(r.resident_no);
  const position={x:c.x+0.5,z:c.z+6,y:0,a:0,car:false,speed:0};
  await query(db.from("city_sessions").delete().eq("room_key",ROOM).eq("user_id",userId));
  await query(db.from("city_sessions").insert({token_hash:tokenHash,room_key:ROOM,user_id:userId,resident_no:r.resident_no,can_build:opts.build,can_chat:opts.chat,allow_ai:opts.ai,position,last_seen:new Date().toISOString(),expires_at:new Date(Date.now()+4*3600*1000).toISOString()}));
  return {token:raw,user_id:userId,id:r.resident_no,room:ROOM,can_build:opts.build,can_chat:opts.chat,allow_ai:opts.ai,pos:position};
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
async function init(s:any) {
  const journey=await journeyRow(s.user_id);
  return {token:s.token,book:journey.body,mode:"app",...await snapshot(s,-1)};
}

async function mine(userId: string) {
  const r = await resident(userId);
  check(r && !r.banned,"زمین پیدا نشد.",404);
  const design = await query<any>(db.from("city_designs").select("body").eq("room_key",ROOM).eq("user_id",userId).eq("step",r.cursor).maybeSingle());
  check(design,"نسخهٔ زمین پیدا نشد.",500);
  const steps = await query<any[]>(db.from("city_designs").select("step").eq("room_key",ROOM).eq("user_id",userId));
  const low = Math.min(...steps.map(x=>x.step)), high = Math.max(...steps.map(x=>x.step));
  return {id:r.resident_no,version:r.version,profile:r.look,name:r.display_name||null,bp:design.body,undo:low<r.cursor,redo:high>r.cursor};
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
  const residents = await query<any[]>(db.from("city_residents").select("user_id,resident_no,look,display_name,version,cursor,banned").eq("room_key",ROOM).eq("banned",false).order("resident_no"));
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
    return {id:p.resident_no,profile:p.look,name:p.display_name||null,version:p.version,playable:bp.items.some((o:any)=>challenges.includes(o.kind)),likes:counts.get(p.resident_no)||0};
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
  shop:{x:-10,z:-6,correct:1,product:0},
  post:{x:-10,z:-5,correct:2,product:2},
  garden:{x:-10,z:-4,correct:0,product:1},
  clinic:{x:-10,z:-3,correct:1,product:4},
  school:{x:-10,z:-2,correct:2,product:4},
  library:{x:-10,z:-1,correct:0,product:4},
  lab:{x:-10,z:0,correct:1,product:3},
  cafe:{x:-10,z:1,correct:0,product:1},
  art:{x:-10,z:2,correct:2,product:5},
  garage:{x:-10,z:3,correct:0,product:3},
  hotel:{x:-10,z:4,correct:1,product:0},
  fire:{x:-10,z:5,correct:2,product:3},
  build:{x:-10,z:6,correct:0,product:2},
  sports:{x:-10,z:7,correct:1,product:0},
  hall:{x:-10,z:8,correct:2,product:5}
};

async function lifeAccount(userId:string, residentNo:number) {
  let row=await query<any>(db.from("city_life_users").select("*").eq("room_key",ROOM).eq("user_id",userId).maybeSingle());
  if(!row) {
    const initial={...LIFE_DEFAULT,trade:true};
    const ins=await db.from("city_life_users").insert({room_key:ROOM,user_id:userId,resident_no:residentNo,state:initial,pocket:80,vault:0,bought:0});
    if(ins.error && ins.error.code!=="23505") throw new Error("city_life_enroll_failed");
    row=await query<any>(db.from("city_life_users").select("*").eq("room_key",ROOM).eq("user_id",userId).single());
  }
  if(!row.state.trade) {
    const state={...row.state,trade:true};
    const changed=await query<any[]>(db.from("city_life_users").update({state,version:row.version+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",userId).eq("version",row.version).select("user_id"));
    if(changed.length===1) row={...row,state,version:row.version+1};
  }
  const ref="welcome:"+userId;
  const entry=await query<any>(db.from("city_life_ledger").select("id").eq("room_key",ROOM).eq("user_id",userId).eq("request_ref",ref).maybeSingle());
  if(!entry) {
    const ins=await db.from("city_life_ledger").insert({room_key:ROOM,user_id:userId,request_ref:ref,kind:"start",amount:80,saved:0,pocket_balance:row.pocket,vault_balance:row.vault,source:"system"});
    if(ins.error && ins.error.code!=="23505") throw new Error("city_life_ledger_init_failed");
  }
  const cfg=await query<any>(db.from("city_life_config").select("stage").eq("room_key",ROOM).single());
  if(cfg.stage>=2) {
    const seed=Array.from({length:12},(_,i)=>({room_key:ROOM,property_id:i+1,rank:1,mode:"sale",price:35+(i%4)*10}));
    const ins=await db.from("city_life_properties").upsert(seed,{onConflict:"room_key,property_id",ignoreDuplicates:true});
    if(ins.error) throw new Error("city_life_property_seed_failed");
  }
  return row;
}
async function actLife(s:any,b:any) {
  const cfg=await query<any>(db.from("city_life_config").select("enabled,stage").eq("room_key",ROOM).single());
  check(cfg.enabled && cfg.stage>=1,"زندگی شهری ۴.۱ هنوز برای این شهر فعال نشده است.",403);
  let a=await lifeAccount(s.user_id,s.id);
  const now=Date.now(), day=dayOf(now), age=10, stage=Number(cfg.stage), cycle=stage>=4?Math.floor(day/28):0;
  const available=tasks.filter((v:any)=>age>=v.age);
  const daily=[0,1,2,3,4].map(group=>{const choices=available.filter((v:any)=>v.group===group);return choices[(day+s.id+group*2)%choices.length];});
  if(stage>=4) daily.sort((x:any,y:any)=>Number(y.group===a.state.interest)-Number(x.group===a.state.interest));
  const d=b.data||{};
  const reqRef=()=>{check(typeof b.key==="string"&&/^[a-zA-Z0-9_-]{16,80}$/.test(b.key),"شناسهٔ درخواست معتبر نیست.");return "life:"+s.user_id+":"+b.key;};
  const allowedWithoutBuild=["state","save","take","report","intro","notify"];
  if(!allowedWithoutBuild.includes(b.action||"state")) check((await permissions(s)).build,"این بخش برای این حساب فعال نیست.",403);
  const apply=async(state:any,kind:string|null=null,amount=0,peer:string|null=null,peerState:any=null,userId=s.user_id,version=a.version)=>{
    const ref=reqRef();
    const out=await db.rpc("city_life_state_apply",{p_room:ROOM,p_user:userId,p_request_ref:ref,p_expected_version:version,p_state:state,p_kind:kind,p_amount:amount,p_peer:peer,p_peer_state:peerState});
    if(out.error){const msg=String(out.error.message||"");if(msg.includes("life_wallet_balance")||msg.includes("life_transfer_balance"))check(false,"موجودی کیف برای این کار کافی نیست.",409);if(msg.includes("life_state_conflict"))check(false,"وضعیت هم‌زمان تغییر کرد؛ دوباره تلاش کن.",409);throw new Error("city_life_action_failed");}
    return out.data;
  };
  const loadView=async(ref="",duplicate=false)=>{
    a=await lifeAccount(s.user_id,s.id);
    const [today,ledger,propertyRows,offerRows,orderRows,allUsers,gardenRows,historyRows]=await Promise.all([
      query<any[]>(db.from("city_life_reports").select("day,task,report,decision,reply,pay,submitted_at").eq("room_key",ROOM).eq("user_id",s.user_id).order("submitted_at",{ascending:false}).limit(30)),
      query<any[]>(db.from("city_life_ledger").select("request_ref,kind,peer_user_id,amount,saved,pocket_balance,vault_balance,created_at").eq("room_key",ROOM).eq("user_id",s.user_id).order("id",{ascending:false}).limit(50)),
      stage>=2?query<any[]>(db.from("city_life_properties").select("*").eq("room_key",ROOM).order("property_id")):Promise.resolve([]),
      stage>=2?query<any[]>(db.from("city_life_offers").select("*").eq("room_key",ROOM).gt("qty",0)):Promise.resolve([]),
      stage>=2?query<any[]>(db.from("city_life_orders").select("*").eq("room_key",ROOM).eq("is_open",true)):Promise.resolve([]),
      stage>=2?query<any[]>(db.from("city_life_users").select("user_id,resident_no,state").eq("room_key",ROOM)):Promise.resolve([]),
      stage>=3?query<any[]>(db.from("city_life_gardens").select("team,user_id").eq("room_key",ROOM).eq("cycle",cycle)):Promise.resolve([]),
      stage>=2?query<any[]>(db.from("city_life_titles").select("*").eq("room_key",ROOM).or("seller_user_id.eq."+s.user_id+",buyer_user_id.eq."+s.user_id).order("id",{ascending:false}).limit(30)):Promise.resolve([])
    ]);
    const ids=[...new Set([...propertyRows.map((x:any)=>x.owner_user_id),...propertyRows.map((x:any)=>x.tenant_user_id),...offerRows.map((x:any)=>x.user_id),...orderRows.map((x:any)=>x.customer_user_id),...allUsers.map((x:any)=>x.user_id),...ledger.map((x:any)=>x.peer_user_id)].filter(Boolean))];
    const residents=ids.length?await query<any[]>(db.from("city_residents").select("user_id,resident_no,banned").eq("room_key",ROOM).in("user_id",ids)): [];
    const no=(id:string|null)=>id?residents.find((x:any)=>x.user_id===id)?.resident_no||0:0;
    const myDesign=await mine(s.user_id);
    const building=myDesign.bp.items.some((o:any)=>["house","villa","tower","castle","cafe","shop","hospital","school","library"].includes(o.kind));
    const totals={income:ledger.reduce((n:number,x:any)=>n+Math.max(x.amount+x.saved,0),0),cost:ledger.reduce((n:number,x:any)=>n+Math.max(-x.amount-x.saved,0),0)};
    const deals=propertyRows.map((x:any)=>({pid:x.property_id,owner:no(x.owner_user_id),tenant:no(x.tenant_user_id),until:x.lease_until?Date.parse(x.lease_until):0,rank:x.rank,finish:x.finish_at?Date.parse(x.finish_at):0,mode:x.mode,price:x.price,want:x.want,rev:x.revision,allowed:!x.owner_user_id||x.owner_user_id===s.user_id||!!residents.find((r:any)=>r.user_id===x.owner_user_id&&!r.banned)}));
    const offers=offerRows.filter((x:any)=>x.user_id===s.user_id||!!residents.find((r:any)=>r.user_id===x.user_id&&!r.banned)).map((x:any)=>({uid:no(x.user_id),sku:x.sku,qty:x.qty,price:x.price,rev:x.revision}));
    const orders=orderRows.filter((x:any)=>x.customer_user_id===s.user_id||!!residents.find((r:any)=>r.user_id===x.customer_user_id&&!r.banned)).map((x:any)=>({customer:no(x.customer_user_id),job:x.job_key,fee:x.fee,rev:x.revision}));
    const neighbors=allUsers.filter((x:any)=>x.user_id!==s.user_id&&x.state?.showRoom&&residents.find((r:any)=>r.user_id===x.user_id&&!r.banned)).map((x:any)=>({uid:x.resident_no,theme:x.state.theme,slots:x.state.slots,rank:x.state.rank}));
    const eligible=allUsers.filter((x:any)=>x.user_id!==s.user_id&&x.state?.trade&&residents.find((r:any)=>r.user_id===x.user_id&&!r.banned)).map((x:any)=>x.resident_no);
    const board=[0,1,2].map(team=>({team,n:gardenRows.filter((x:any)=>x.team===team).length})).filter((x:any)=>x.n>0);
    const planted=gardenRows.some((x:any)=>x.user_id===s.user_id);
    return {ref,duplicate,now,orders,neighbors,day,age,list:daily.map((v:any)=>v.id),stage,cycle,building,profile:a.state,priceList:[14,6,12,8,15,10,5,3].map((n,i)=>stage>=4?n+((i+day)%3)-1:n),rows:today,linked:false,pocket:a.pocket,vault:a.vault,bought:a.bought,ledger:ledger.map((x:any)=>({ref:x.request_ref,kind:x.kind,amount:x.amount,saved:x.saved,balance:x.pocket_balance,bank:x.vault_balance,at:Date.parse(x.created_at),peer:no(x.peer_user_id)})),totals,deals,history:historyRows.map((x:any)=>({pid:x.property_id,kind:x.kind,seller:no(x.seller_user_id),buyer:no(x.buyer_user_id),at:Date.parse(x.created_at),amount:x.amount,ref:x.request_ref})),eligible,offers,board,garden:gardenRows.length,planted,reportLimit:3,realMoney:false};
  };
  if(!b.action||b.action==="state") return await loadView();
  if(b.action==="save"||b.action==="take") {
    shape(d,["amount"]);const amount=number(d.amount,1,10000),ref=reqRef();
    const moved=await db.rpc("city_life_bank_move",{p_room:ROOM,p_user:s.user_id,p_request_ref:ref,p_kind:b.action,p_amount:amount});
    if(moved.error){const msg=String(moved.error.message||"");if(msg.includes("insufficient_pocket"))check(false,"موجودی کیف کافی نیست.",409);if(msg.includes("insufficient_vault"))check(false,"موجودی پس‌انداز کافی نیست.",409);throw new Error("city_life_bank_failed");}
  } else if(b.action==="begin") {
    shape(d,["job"]);const job=LIFE_JOBS[d.job];check(job,"این شغل در دسترس نیست.",404);check(!a.state.work,"اول کار قبلی را تمام یا لغو کن.",409);
    const shifts=a.state.lastDay===day?Number(a.state.shifts||0):0;check(shifts<3,"برای امروز سه کار کافی است.",429);
    await apply({...a.state,work:{job:d.job,step:0,at:now}});
  } else if(b.action==="checkpoint") {
    shape(d,["step","x","z"]);const w=a.state.work,job=w&&LIFE_JOBS[w.job];check(w&&job,"اول یک شغل انتخاب کن.");
    const step=number(d.step,0,2);check(w.step===step,"مرحله عوض شده است.",409);const offset=coords[step];
    const tx=job.x*46+offset[0],tz=job.z*46+offset[1];check(Number.isFinite(s.pos?.x)&&Number.isFinite(s.pos?.z)&&Math.hypot(s.pos.x-tx,s.pos.z-tz)<=2.6,"به حلقهٔ فیروزه‌ای نزدیک‌تر شو.");
    check(now-w.at>=600,"کمی صبر کن.",429);await apply({...a.state,work:{...w,step:step+1,at:now}});
  } else if(b.action==="answer") {
    shape(d,["answer"]);reqRef();const w=a.state.work,job=w&&LIFE_JOBS[w.job];check(w&&job&&w.step===3,"اول سه مرحلهٔ شغل را کامل کن.");
    check(number(d.answer,0,2)===job.correct,"پاسخ درست نبود؛ یک بار دیگر فکر کن.");const shifts=a.state.lastDay===day?Number(a.state.shifts||0):0;check(shifts<3,"برای امروز سه کار کافی است.",429);
    const skill=Number(a.state.skills?.[w.job]||0),owned=await query<any[]>(db.from("city_life_properties").select("rank").eq("room_key",ROOM).eq("owner_user_id",s.user_id)),propertyBonus=owned.reduce((m:number,x:any)=>Math.max(m,Number(x.rank||0)),0),amount=12+Math.min(6,Math.floor(skill/2)*2)+(a.state.helper?4:0)+propertyBonus;
    const bag=Array.isArray(a.state.bag)?[...a.state.bag]:[0,0,0,0,0,0,1,1];bag[job.product]=Number(bag[job.product]||0)+1;
    const next={...a.state,work:null,bag,skills:{...(a.state.skills||{}),[w.job]:skill+1},lastDay:day,shifts:shifts+1,intro:Math.max(Number(a.state.intro||0),4)};
    const paid=await db.rpc("city_life_job_finish",{p_room:ROOM,p_user:s.user_id,p_request_ref:"job:"+s.user_id+":"+b.key,p_job_key:w.job,p_amount:amount,p_state:next});
    if(paid.error){const msg=String(paid.error.message||"");if(msg.includes("city_life_wallet_limit"))check(false,"کیف پول به سقف مجاز رسیده است.",409);throw new Error("city_life_job_payout_failed");}
  } else if(b.action==="quit") {
    shape(d,[]);check(a.state.work,"کار فعالی برای لغو نداری.",409);await apply({...a.state,work:null});
  } else if(b.action==="intro") {
    shape(d,["step"]);await apply({...a.state,intro:number(d.step,0,10)});
  } else if(b.action==="notify") {
    shape(d,["on"]);check(typeof d.on==="boolean");await apply({...a.state,notify:d.on});
  } else if(b.action==="interest") {
    shape(d,["group"]);check(stage>=4);await apply({...a.state,interest:number(d.group,0,4)});
  } else if(b.action==="theme") {
    shape(d,["color"]);await apply({...a.state,theme:number(d.color,0,3)});
  } else if(b.action==="shareRoom"||b.action==="hideRoom") {
    shape(d,[]);if(b.action==="shareRoom")check(stage>=2&&a.state.trade,"اشتراک خانه در دسترس نیست.",403);
    await apply({...a.state,showRoom:b.action==="shareRoom"});
  } else if(b.action==="place") {
    shape(d,["slot","sku","was"]);const slot=number(d.slot,0,Math.min(5,a.state.rank)),slots=[...a.state.slots],bag=[...a.state.bag],old=slots[slot];
    check(old===d.was,"چیدمان تغییر کرده است.",409);if(d.sku!==null){const sku=number(d.sku,0,5);check(bag[sku]>0,"وسیله در کوله نیست.");bag[sku]--;}if(old!==null)bag[old]++;slots[slot]=d.sku;
    await apply({...a.state,slots,bag});
  } else if(b.action==="upgrade"||b.action==="collect"||b.action==="speed") {
    shape(d,["rank","useBrick"]);const m=await mine(s.user_id),building=m.bp.items.some((o:any)=>["house","villa","tower","castle","cafe","shop","hospital","school","library"].includes(o.kind));
    check(building,"اول در کارگاه یک ساختمان بساز.");check(a.state.rank<5&&a.state.rank===d.rank,"سطح فعلی را بررسی کن.",409);
    const next={...a.state,bag:[...a.state.bag]};
    if(b.action==="upgrade"){check(!next.finish,"ارتقا آغاز شده است.",409);if(d.useBrick){check(next.bag[6]>0,"مصالح کافی نداری.");next.bag[6]--;}next.finish=now+(d.useBrick?43200000:86400000);}
    else {check(next.finish>0,"ارتقایی برای تحویل وجود ندارد.",409);if(b.action==="speed"){check(now<next.finish,"بدون هزینه تحویل بگیر.");next.finish=now+1;}else check(now>=next.finish,"هنوز آماده نشده.",409);next.finish=0;next.rank++;next.bag[(next.rank+1)%6]=(next.bag[(next.rank+1)%6]||0)+1;}
    if(b.action==="speed") await apply(next,"speed",10); else await apply(next);
  } else if(b.action==="supply") {
    shape(d,["sku","price"]);const sku=number(d.sku,0,7),base=[14,6,12,8,15,10,5,3][sku],price=stage>=4?base+((sku+day)%3)-1:base;check(d.price===price,"قیمت امروز عوض شده است.",409);
    const bag=[...a.state.bag];check(bag[sku]<99,"ظرفیت این وسیله پر است.");bag[sku]++;await apply({...a.state,bag},"supply",price);
  } else if(b.action==="grow"||b.action==="helper") {
    shape(d,["rank"]);const next={...a.state};check(next.shop===d.rank&&next.shop<=next.rank,"سطح فروشگاه را بررسی کن.",409);
    if(b.action==="grow"){check(next.shop<5&&next.shop<next.rank,"اول خانه‌ات را ارتقا بده.");next.shop++;await apply(next,"grow",12*(next.shop-1));}
    else {check(!next.helper&&next.shop>=2,"برای دستیار به فروشگاه سطح دو نیاز داری.");next.helper=true;await apply(next,"helper",18);}
  } else if(b.action==="gift") {
    shape(d,["to","amount"]);check(stage>=2);const amount=number(d.amount,1,15);const since=new Date(day*86400000-12600000).toISOString(),sent=await query<any[]>(db.from("city_life_ledger").select("amount").eq("room_key",ROOM).eq("user_id",s.user_id).eq("kind","gift").lt("amount",0).gte("created_at",since));check(sent.reduce((n:number,x:any)=>n+Math.abs(x.amount),0)+amount<=30,"سقف هدیهٔ روزانه ۳۰ کردیت است.",429);const recipient=await residentNo(number(d.to,1,CAP));check(recipient&&!recipient.banned&&recipient.user_id!==s.user_id,"بازیکن پیدا نشد.");const peerLife=await lifeAccount(recipient.user_id,recipient.resident_no);check(peerLife.state.trade,"معامله با این شهروند فعال نیست.",403);
    await apply(a.state,"gift",amount,recipient.user_id);
  } else if(b.action==="list"||b.action==="develop"||b.action==="completeProperty"||b.action==="buyProperty"||b.action==="swap") {
    check(stage>=2,"املاک هنوز باز نشده است.",403);shape(d,b.action==="list"?["pid","rev","mode","price","want"]:["pid","rev",...(b.action==="swap"?["otherRev"]:b.action==="buyProperty"?["price","mode"]:[])]);
    const pid=number(d.pid,1,12),prop=await query<any>(db.from("city_life_properties").select("*").eq("room_key",ROOM).eq("property_id",pid).single());
    check(prop.revision===d.rev,"فهرست تغییر کرده؛ تازه‌سازی کن.",409);const lease=prop.lease_until?Date.parse(prop.lease_until):0,finish=prop.finish_at?Date.parse(prop.finish_at):0;
    if(b.action==="list"){
      check(prop.owner_user_id===s.user_id&&!finish,"مالک نیستی یا ارتقا در جریان است.",403);
      check(["","sale","rent","swap"].includes(d.mode));if(d.mode)check(a.state.trade,"تبادل فعال نیست.",403);
      const price=(d.mode==="sale"||d.mode==="rent")?number(d.price,1,d.mode==="rent"?25:1000):0;
      const updated=await query<any[]>(db.from("city_life_properties").update({mode:d.mode,price,want:d.mode==="swap"?number(d.want,1,12):0,revision:prop.revision+1}).eq("room_key",ROOM).eq("property_id",pid).eq("revision",d.rev).select("property_id"));
      check(updated.length===1,"ملک هم‌زمان تغییر کرد.",409);
    } else if(b.action==="develop"||b.action==="completeProperty"){
      check(prop.owner_user_id===s.user_id&&!prop.mode&&prop.rank<5,"ملک باید آزاد و متعلق به تو باشد.");
      const next={...a.state,bag:[...a.state.bag]};let finishAt:any=null,rank=prop.rank;
      if(b.action==="develop"){check(!finish&&next.bag[6]>0,"یک بسته مصالح لازم داری.");next.bag[6]--;finishAt=new Date(now+86400000).toISOString();}
      else {check(finish&&finish<=now,"هنوز آماده نیست.");rank++;finishAt=null;}
      await apply(next);
      const changed=await query<any[]>(db.from("city_life_properties").update({rank,finish_at:finishAt,revision:prop.revision+1}).eq("room_key",ROOM).eq("property_id",pid).eq("revision",d.rev).select("property_id"));
      check(changed.length===1,"ملک هم‌زمان تغییر کرد.",409);
    } else if(b.action==="buyProperty"){
      check(!finish&&prop.owner_user_id!==s.user_id&&lease<=now,"ملک فعلاً آزاد نیست.",409);
      check(["sale","rent"].includes(prop.mode)&&prop.mode===d.mode&&prop.price===d.price,"قرارداد عوض شده است.",409);
      const owner=prop.owner_user_id;let peer=null,peerState=null;
      if(owner){const peerRow=await lifeAccount(owner,(await resident(owner)).resident_no);peer=owner;peerState={...peerRow.state,sales:Number(peerRow.state.sales||0)+1};}
      const updated=await query<any[]>(db.from("city_life_properties").update(d.mode==="rent"?{tenant_user_id:s.user_id,lease_until:new Date(now+86400000).toISOString(),mode:"",price:0,want:0,revision:prop.revision+1}:{owner_user_id:s.user_id,tenant_user_id:null,lease_until:null,mode:"",price:0,want:0,revision:prop.revision+1}).eq("room_key",ROOM).eq("property_id",pid).eq("revision",d.rev).select("property_id"));
      check(updated.length===1,"ملک هم‌زمان تغییر کرد.",409);
      try { await apply(a.state,d.mode,prop.price,peer,peerState); } catch(e) { await db.from("city_life_properties").update({owner_user_id:prop.owner_user_id,tenant_user_id:prop.tenant_user_id,lease_until:prop.lease_until,mode:prop.mode,price:prop.price,want:prop.want,revision:prop.revision+2}).eq("room_key",ROOM).eq("property_id",pid); throw e; }
      await query(db.from("city_life_titles").insert({room_key:ROOM,property_id:pid,kind:d.mode,seller_user_id:owner,buyer_user_id:s.user_id,amount:prop.price,request_ref:reqRef()}));
    } else {
      check(prop.mode==="swap"&&prop.owner_user_id&&prop.owner_user_id!==s.user_id&&!finish&&lease<=now,"این ملک برای معاوضه آزاد نیست.");
      const mineProp=await query<any>(db.from("city_life_properties").select("*").eq("room_key",ROOM).eq("property_id",number(prop.want,1,12)).single());
      check(mineProp.owner_user_id===s.user_id&&mineProp.revision===d.otherRev&&!mineProp.mode&&!mineProp.finish_at,"ملک پیشنهادی آزاد نیست.");
      const peerOwner=prop.owner_user_id;
      const up1=await query<any[]>(db.from("city_life_properties").update({owner_user_id:s.user_id,mode:"",price:0,want:0,revision:prop.revision+1}).eq("room_key",ROOM).eq("property_id",pid).eq("revision",d.rev).select("property_id"));
      check(up1.length===1,"ملک هم‌زمان تغییر کرد.",409);
      const up2=await db.from("city_life_properties").update({owner_user_id:peerOwner,revision:mineProp.revision+1}).eq("room_key",ROOM).eq("property_id",mineProp.property_id).eq("revision",mineProp.revision);
      if(up2.error){await db.from("city_life_properties").update({owner_user_id:peerOwner,mode:"swap",want:prop.want,revision:prop.revision+2}).eq("room_key",ROOM).eq("property_id",pid);throw new Error("city_life_swap_conflict");}
      await query(db.from("city_life_titles").insert([{room_key:ROOM,property_id:pid,kind:"swap",seller_user_id:peerOwner,buyer_user_id:s.user_id,amount:0,request_ref:reqRef()},{room_key:ROOM,property_id:mineProp.property_id,kind:"swap",seller_user_id:s.user_id,buyer_user_id:peerOwner,amount:0,request_ref:reqRef()+":2"}]));
    }
  } else if(b.action==="offer") {
    check(stage>=2&&a.state.trade);shape(d,["sku","price","qty","rev"]);const sku=number(d.sku,0,7),qty=number(d.qty,0,Math.max(1,2*a.state.shop)),price=number(d.price,1,30);
    const old=await query<any>(db.from("city_life_offers").select("*").eq("room_key",ROOM).eq("user_id",s.user_id).eq("sku",sku).maybeSingle());
    if(old?.qty)check(old.revision===d.rev,"موجودی تغییر کرده است.",409);else check(!d.rev&&qty>0);
    const bag=[...a.state.bag];bag[sku]+=Number(old?.qty||0)-qty;check(bag[sku]>=0,"موجودی کافی نیست.");
    await apply({...a.state,bag});
    const up=await db.from("city_life_offers").upsert({room_key:ROOM,user_id:s.user_id,sku,qty,price,revision:(old?.revision||0)+1},{onConflict:"room_key,user_id,sku"});
    if(up.error)throw new Error("city_life_offer_failed");
  } else if(b.action==="buy") {
    check(stage>=2);shape(d,["seller","sku","price","rev"]);const seller=await residentNo(number(d.seller,1,CAP));check(seller&&!seller.banned&&seller.user_id!==s.user_id);
    const sku=number(d.sku,0,7),offer=await query<any>(db.from("city_life_offers").select("*").eq("room_key",ROOM).eq("user_id",seller.user_id).eq("sku",sku).single());
    check(offer.qty>0&&offer.revision===d.rev&&offer.price===d.price,"آگهی تغییر کرده است.",409);
    const sellerLife=await lifeAccount(seller.user_id,seller.resident_no),buyerBag=[...a.state.bag],sellerState={...sellerLife.state,sales:Number(sellerLife.state.sales||0)+1};buyerBag[sku]++;
    const updated=await query<any[]>(db.from("city_life_offers").update({qty:offer.qty-1,revision:offer.revision+1}).eq("room_key",ROOM).eq("user_id",seller.user_id).eq("sku",sku).eq("revision",offer.revision).select("sku"));
    check(updated.length===1,"آگهی هم‌زمان تغییر کرد.",409);
    await apply({...a.state,bag:buyerBag},"trade",offer.price,seller.user_id,sellerState);
  } else if(b.action==="request") {
    check(stage>=2&&a.state.trade);shape(d,["job","fee"]);check(LIFE_JOBS[d.job],"این سفارش شناخته‌شده نیست.");const fee=number(d.fee,1,20);
    const old=await query<any>(db.from("city_life_orders").select("*").eq("room_key",ROOM).eq("customer_user_id",s.user_id).maybeSingle());
    check(!old?.is_open,"از قبل سفارش فعالی داری.",409);
    const up=await db.from("city_life_orders").upsert({room_key:ROOM,customer_user_id:s.user_id,job_key:d.job,fee,revision:(old?.revision||0)+1,is_open:true,updated_at:new Date().toISOString()},{onConflict:"room_key,customer_user_id"});
    if(up.error)throw new Error("city_life_order_failed");
    await apply(a.state);
  } else if(b.action==="withdrawOrder") {
    shape(d,["rev"]);const old=await query<any>(db.from("city_life_orders").select("*").eq("room_key",ROOM).eq("customer_user_id",s.user_id).single());
    check(old.is_open&&old.revision===d.rev,"سفارش دیگر باز نیست.",409);
    await query(db.from("city_life_orders").update({is_open:false,revision:old.revision+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("customer_user_id",s.user_id).eq("revision",d.rev));
    await apply(a.state);
  } else if(b.action==="fulfill") {
    check(stage>=2&&a.state.trade);shape(d,["customer","rev","fee","job"]);const customer=await residentNo(number(d.customer,1,CAP));check(customer&&!customer.banned&&customer.user_id!==s.user_id);
    const order=await query<any>(db.from("city_life_orders").select("*").eq("room_key",ROOM).eq("customer_user_id",customer.user_id).single());
    check(order.is_open&&order.revision===d.rev&&order.job_key===d.job&&order.fee===d.fee,"سفارش دیگر باز نیست.",409);
    const sku=({shop:0,post:2,garden:1,clinic:4,school:4,library:4,lab:3,cafe:1,art:5,garage:3,hotel:0,fire:3,build:2,sports:0,hall:5} as any)[d.job];
    const sellerBag=[...a.state.bag];check((a.state.skills?.[d.job]||0)>0&&sellerBag[sku]>0,"اول این شغل را انجام بده و محصولش را بردار.");
    const customerLife=await lifeAccount(customer.user_id,customer.resident_no),customerState={...customerLife.state,bag:[...customerLife.state.bag]};customerState.bag[sku]++;
    sellerBag[sku]--;const sellerState={...a.state,bag:sellerBag,sales:Number(a.state.sales||0)+1};
    await apply(customerState,"order",order.fee,s.user_id,sellerState,customer.user_id,customerLife.version);
    await query(db.from("city_life_orders").update({is_open:false,revision:order.revision+1,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("customer_user_id",customer.user_id).eq("revision",order.revision));
  } else if(b.action==="plant") {
    check(stage>=3);shape(d,["team"]);const team=number(d.team,0,2),bag=[...a.state.bag];check(bag[7]>0,"یک بذر لازم داری.");bag[7]--;
    const ins=await db.from("city_life_gardens").insert({room_key:ROOM,cycle,user_id:s.user_id,team,day});
    if(ins.error)check(false,"امروز یک بذر کاشته‌ای.",409);
    await apply({...a.state,bag,team,help:Number(a.state.help||0)+1});
  } else if(b.action==="report") {
    shape(d,["task","report","day"]);check(day===d.day&&daily.some((v:any)=>v.id===d.task),"فهرست امروز عوض شده است.",409);number(d.report,0,3);
    const today=await query<any[]>(db.from("city_life_reports").select("id").eq("room_key",ROOM).eq("user_id",s.user_id).eq("day",day));check(today.length<3,"سه گزارش برای امروز کافی است.",409);
    const ins=await db.from("city_life_reports").insert({room_key:ROOM,user_id:s.user_id,day,task:d.task,report:d.report,decision:"practice",pay:0});
    check(!ins.error,"ثبت گزارش انجام نشد.",409);
    await apply(a.state);
  } else {
    check(false,"این قابلیت هنوز در دسترس نیست.",403);
  }
  const ref=b.key?("life:"+s.user_id+":"+b.key):"";
  return await loadView(ref,false);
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
  if(path==="/client-error") {
    await hit("client-error:"+peer,8,60);
    const message=String(b.message||"client_error").slice(0,400);
    const stack=String(b.stack||"").slice(0,1200);
    console.error("client_runtime",JSON.stringify({kind:String(b.kind||"error").slice(0,30),message,stack,source:String(b.source||"").slice(0,160),line:Number(b.line||0),column:Number(b.column||0),ua:String(b.ua||"").slice(0,140)}));
    return {ok:true};
  }
  const {s,r}=await getSession(auth);
  await hit("req:"+s.user_id,750);
  if(path==="/name") {
    const name=String(b.name||"").normalize("NFC").trim();
    check([...name].length>=2 && [...name].length<=24 && /^[\p{L}\p{M}][\p{L}\p{M}\s‌-]*$/u.test(name),"نام باید ۲ تا ۲۴ حرف باشد و فقط از حروف تشکیل شود.",400);
    const duplicate=await query<any>(db.from("city_residents").select("user_id").eq("room_key",ROOM).ilike("display_name",name).neq("user_id",s.user_id).maybeSingle());
    check(!duplicate,"این نام قبلاً در شهر انتخاب شده است.",409);
    await query(db.from("city_residents").update({display_name:name,updated_at:new Date().toISOString()}).eq("room_key",ROOM).eq("user_id",s.user_id));
    await bump();
    return {ok:true,name,...await snapshot(s,-1)};
  }
  if(path==="/reset") {
    await hit("reset:"+s.user_id,2,60);
    const look=profile(s.id), design=starter(s.id), c=center(s.id);
    const position={x:c.x+0.5,z:c.z+6,y:0,a:0,car:false,speed:0};
    await query(db.rpc("city_player_reset",{
      p_room:ROOM,p_user:s.user_id,p_look:look,p_design:design,
      p_journey:blankLog(),p_life_state:{...LIFE_DEFAULT,trade:true},p_position:position
    }));
    await bump();
    return await snapshot({...s,pos:position},-1);
  }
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
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { DEFAULT_ROLES, discoverModels, rankForRole, completeWithFallback } from "./_shared/ai-orchestrator.ts";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"server_configuration_error"},500);
 const auth=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return reply({error:"verified_email_required"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileError}=await admin.from("profiles").select("id").eq("id",user.id).maybeSingle();
 if(profileError||!profile)return reply({error:"profile_setup_required"},403);
 let body:any;try{body=await req.json();}catch{return reply({error:"invalid_json"},400);}
 const action=String(body.action??"");
 if(action==="discover"){
  const models=await discoverModels();
  return reply({models:models.map(m=>({provider:m.provider,id:m.id,score:m.score})),roles:DEFAULT_ROLES.map(r=>({key:r.key,title:r.title}))});
 }
 if(action==="start"){
  const engineKey=String(body.engine_key??"").slice(0,80),taskType=String(body.task_type??"").slice(0,80);
  const input=body.input&&typeof body.input==="object"?body.input:{};
  if(!engineKey||!taskType)return reply({error:"invalid_job"},400);
  const roles=DEFAULT_ROLES;
  const {data:job,error}=await admin.from("junior_ai_jobs").insert({user_id:user.id,engine_key:engineKey,task_type:taskType,input,roles,status:"queued"}).select("id,status,current_stage,progress,created_at").single();
  if(error||!job)return reply({error:"job_create_failed"},500);
  await admin.from("junior_ai_job_events").insert({job_id:job.id,user_id:user.id,stage:0,role:"system",event_type:"queued",message:"درخواست در صف موتور هوشمند قرار گرفت."});
  return reply({job});
 }
 const jobId=String(body.job_id??"");
 if(!/^[0-9a-f-]{36}$/i.test(jobId))return reply({error:"invalid_job_id"},400);
 const {data:job,error:jobError}=await admin.from("junior_ai_jobs").select("*").eq("id",jobId).eq("user_id",user.id).maybeSingle();
 if(jobError||!job)return reply({error:"job_not_found"},404);
 if(action==="status"){
  const {data:events}=await admin.from("junior_ai_job_events").select("stage,role,event_type,provider,model,message,created_at").eq("job_id",jobId).eq("user_id",user.id).order("id",{ascending:true}).limit(80);
  return reply({job,events:events??[]});
 }
 if(action!=="advance")return reply({error:"invalid_action"},400);
 if(job.status==="completed"||job.status==="failed"||job.status==="cancelled")return reply({job});
 const now=Date.now();
 if(job.lease_until&&new Date(job.lease_until).getTime()>now)return reply({error:"job_already_running",job},409);
 const leaseUntil=new Date(now+45000).toISOString();
 const {data:claimed,error:claimError}=await admin.from("junior_ai_jobs").update({status:"running",lease_until:leaseUntil,started_at:job.started_at??new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",jobId).eq("user_id",user.id).or("lease_until.is.null,lease_until.lt."+new Date(now).toISOString()).select("id").maybeSingle();
 if(claimError||!claimed)return reply({error:"job_already_running"},409);
 try{
  const roles=Array.isArray(job.roles)?job.roles:DEFAULT_ROLES;
  const outputs=Array.isArray(job.outputs)?job.outputs:[];
  const stage=Number(job.current_stage??0);
  if(stage>=roles.length){
   const result={task_type:job.task_type,deliverables:outputs};
   await admin.from("junior_ai_jobs").update({status:"completed",progress:100,result,completed_at:new Date().toISOString(),lease_until:null,updated_at:new Date().toISOString()}).eq("id",jobId);
   await admin.from("junior_ai_job_events").insert({job_id:jobId,user_id:user.id,stage,role:"system",event_type:"completed",message:"همه نقش‌ها کارشان را تکمیل کردند."});
   return reply({job_id:jobId,status:"completed",progress:100,result});
  }
  const role=roles[stage],models=await discoverModels(),ranked=rankForRole(models,role);
  if(!ranked.length)throw new Error("no_models_available");
  const prior=outputs.map((o:any)=>"["+o.role+"] "+o.deliverable).join("\n\n");
  const brief=JSON.stringify(job.input).slice(0,12000);
  const messages=[
   {role:"system",content:"You are a role in a multi-agent product engine. Return a concise, useful deliverable for your assigned role. You may critique prior deliverables. Do not reveal private chain-of-thought."},
   {role:"user",content:"Task type: "+job.task_type+"\nYour role: "+role.title+"\nRole instructions: "+role.instruction+"\nUser brief JSON: "+brief+"\nPrior team deliverables:\n"+prior+"\nReturn the role's concrete deliverable only."}
  ];
  const answer=await completeWithFallback(messages,roleModels,1600);
  const nextOutputs=[...outputs,{role:role.key,title:role.title,deliverable:answer.content,provider:answer.provider,model:answer.model}];
  const nextStage=stage+1,done=nextStage>=roles.length;
  const result=done?{task_type:job.task_type,deliverables:nextOutputs}:null;
  await admin.from("junior_ai_jobs").update({outputs:nextOutputs,current_stage:nextStage,progress:Math.round(nextStage/roles.length*95),status:done?"completed":"queued",result,completed_at:done?new Date().toISOString():null,lease_until:null,last_error:null,updated_at:new Date().toISOString()}).eq("id",jobId);
  await admin.from("junior_ai_job_events").insert({job_id:jobId,user_id:user.id,stage,role:role.key,event_type:"role_completed",provider:answer.provider,model:answer.model,message:role.title+" کارش را تحویل داد.",payload:{fallbacks:answer.attempts}});
  return reply({job_id:jobId,status:done?"completed":"queued",progress:done?100:Math.round(nextStage/roles.length*95),completed_role:role.key,provider:answer.provider,model:answer.model,result});
 }catch(e){
  const message=e instanceof Error?e.message:"provider_error";
  const waiting=/429|quota|rate|timeout|5dd|no_models|not_configured/i.test(message);
  await admin.from("junior_ai_jobs").update({status:waiting?"waiting_for_provider":"failed",last_error:message.slice(0,500),lease_until:null,updated_at:new Date().toISOString()}).eq("id",jobId);
  await admin.from("junior_ai_job_events").insert({job_id:jobId,user_id:user.id,stage:Number(job.current_stage??0),role:"system",event_type:waiting?"waiting_for_provider":"failed",message:waiting?"سرویس‌های فعلی موقتاً در دسترس نیستند؛ کار ذخیره شد.":"اجرای مرحله با خطا متوقف شد.",payload:{reason:message.slice(0,240)}});
  return reply({error:waiting?"waiting_for_provider":"job_step_failed",job_id:jobId},waiting?202:502);
 }
});

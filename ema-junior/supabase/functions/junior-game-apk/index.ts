import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
async function hash(value:string){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");}
function absoluteStorageUrl(base:string,value:string){return /^https?:\/\//i.test(value)?value:base.replace(/\/$/,"")+"/storage/v1"+(value.startsWith("/")?value:"/"+value);}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 let body:any;try{body=await req.json();}catch{return reply({error:"invalid_json"},400);}
 const action=String(body.action??"");
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"server_configuration_error"},500);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const auth=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return reply({error:"verified_email_required"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 if(action==="start"){
  const projectId=String(body.project_id??""),versionNo=Number(body.version_no);
  if(!/^[0-9a-f-]{36}$/i.test(projectId)||!Number.isInteger(versionNo)||versionNo<1)return reply({error:"invalid_game_version"},400);
  const [{data:project,error:projectError},{data:version,error:versionError}]=await Promise.all([
   admin.from("junior_game_projects").select("id,title,user_id").eq("id",projectId).eq("user_id",user.id).maybeSingle(),
   admin.from("junior_game_versions").select("html").eq("project_id",projectId).eq("user_id",user.id).eq("version_no",versionNo).maybeSingle()
  ]);
  if(projectError||versionError)return reply({error:"game_version_lookup_failed"},500);
  if(!project||!version?.html)return reply({error:"game_version_not_found"},404);
  const {data:activeJob}=await admin.from("junior_game_apk_builds").select("id,status,version_no").eq("user_id",user.id).eq("project_id",projectId).eq("version_no",versionNo).in("status",["queued","building"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(activeJob)return reply({job_id:activeJob.id,status:activeJob.status,version_no:activeJob.version_no,message:"ساخت APK این نسخه از قبل در صف است."});
  const html=String(version.html);
  if(html.length<500||html.length>120000||!/<html[\s>]/i.test(html))return reply({error:"game_html_invalid"},422);
  const jobId=crypto.randomUUID(),sourcePath="source/"+user.id+"/"+jobId+"/index.html",apkPath="apks/"+user.id+"/"+projectId+"/v"+versionNo+".apk",keystorePath="signing/"+user.id+"/"+projectId+"/game.keystore";
  const sourceUpload=await admin.storage.from("junior-game-builds").upload(sourcePath,new Blob([html],{type:"text/html"}),{contentType:"text/html",upsert:true});
  if(sourceUpload.error)return reply({error:"game_source_store_failed"},500);
  let keystorePassword="";
  const {data:signing,error:signingError}=await admin.from("junior_game_apk_signing").select("keystore_path,keystore_password").eq("project_id",projectId).eq("user_id",user.id).maybeSingle();
  if(signingError)return reply({error:"apk_signing_lookup_failed"},500);
  if(signing){keystorePassword=String(signing.keystore_password);}
  else{
   keystorePassword=randomToken()+randomToken().slice(0,16);
   const {error:insertKeyError}=await admin.from("junior_game_apk_signing").insert({project_id:projectId,user_id:user.id,keystore_path:keystorePath,keystore_password:keystorePassword,key_alias:"ema-game"});
   if(insertKeyError)return reply({error:"apk_signing_key_record_failed"},500);
  }
  const appLabel=(String(project.title??"بازی ایما").replace(/[^A-Za-z0-9\u0600-\u06FF\s._-]/g,"").replace(/\s+/g," ").trim().slice(0,38)||"بازی ایما");
  const packageId="com.ema.junior.game.g"+projectId.replace(/-/g,"").slice(0,12);
  const {data:job,error:jobError}=await admin.from("junior_game_apk_builds").insert({
   id:jobId,user_id:user.id,project_id:projectId,version_no:versionNo,status:"queued",
   apk_path:apkPath,source_path:sourcePath,keystore_path:keystorePath,
   app_label:appLabel,package_id:packageId,version_code:versionNo,callback_token_hash:await hash(randomToken())
  }).select("id,status,version_no,created_at").single();
  if(jobError||!job)return reply({error:"apk_job_create_failed"},500);
  return reply({job_id:job.id,status:job.status,version_no:job.version_no,message:"درخواست ساخت APK در صف قرار گرفت."});
 }
 if(action==="status"){
  const jobId=String(body.job_id??"");
  if(!/^[0-9a-f-]{36}$/i.test(jobId))return reply({error:"invalid_job_id"},400);
  const {data:job,error}=await admin.from("junior_game_apk_builds").select("id,status,version_no,error_message,apk_path,created_at,completed_at").eq("id",jobId).eq("user_id",user.id).maybeSingle();
  if(error||!job)return reply({error:"apk_job_not_found"},404);
  let downloadUrl=null;
  if(job.status==="completed"){
   const signed=await admin.storage.from("junior-game-builds").createSignedUrl(job.apk_path,3600,{download:"game-v"+job.version_no+".apk"});
   if(!signed.error)downloadUrl=absoluteStorageUrl(url,signed.data.signedUrl);
  }
  return reply({job:{id:job.id,status:job.status,version_no:job.version_no,error_message:job.error_message,download_url:downloadUrl,created_at:job.created_at,completed_at:job.completed_at}});
 }
 return reply({error:"invalid_action"},400);
});

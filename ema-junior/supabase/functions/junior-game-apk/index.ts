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
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 if(action==="complete"){
  const jobId=String(body.job_id??""),token=String(body.callback_token??"");
  if(!/^[0-9a-f-]{36}$/i.test(jobId)||token.length<32)return reply({error:"invalid_callback"},400);
  const {data:job,error}=await admin.from("junior_game_apk_builds").select("id,callback_token_hash").eq("id",jobId).maybeSingle();
  if(error||!job||job.callback_token_hash!==await hash(token))return reply({error:"callback_unauthorized"},401);
  const status=body.status==="completed"?"completed":"failed";
  const {error:updateError}=await admin.from("junior_game_apk_builds").update({status,error_message:status==="failed"?String(body.error_message??"APK build failed").slice(0,500):null,completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",jobId);
  if(updateError)return reply({error:"callback_update_failed"},500);
  return reply({ok:true});
 }
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const auth=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return reply({error:"verified_email_required"},401);
 if(action==="start"){
  const githubToken=Deno.env.get("GITHUB_ACTIONS_TOKEN");
  if(!githubToken)return reply({error:"apk_builder_not_configured",message:"سامانه ساخت APK هنوز به مجوز اجرای GitHub Actions متصل نشده است."},503);
  const projectId=String(body.project_id??""),versionNo=Number(body.version_no);
  if(!/^[0-9a-f-]{36}$/i.test(projectId)||!Number.isInteger(versionNo)||versionNo<1)return reply({error:"invalid_game_version"},400);
  const [{data:project,error:projectError},{data:version,error:versionError}]=await Promise.all([
   admin.from("junior_game_projects").select("id,title,user_id").eq("id",projectId).eq("user_id",user.id).maybeSingle(),
   admin.from("junior_game_versions").select("html").eq("project_id",projectId).eq("user_id",user.id).eq("version_no",versionNo).maybeSingle()
  ]);
  if(projectError||versionError)return reply({error:"game_version_lookup_failed"},500);
  if(!project||!version?.html)return reply({error:"game_version_not_found"},404);
  const html=String(version.html);
  if(html.length<500||html.length>120000||!/<html[\s>]/i.test(html))return reply({error:"game_html_invalid"},422);
  const jobId=crypto.randomUUID(),sourcePath="source/"+user.id+"/"+jobId+"/index.html",apkPath="apks/"+user.id+"/"+projectId+"/v"+versionNo+".apk";
  const sourceUpload=await admin.storage.from("junior-game-builds").upload(sourcePath,new Blob([html],{type:"text/html"}),{contentType:"text/html",upsert:true});
  if(sourceUpload.error)return reply({error:"game_source_store_failed"},500);
  const sourceSigned=await admin.storage.from("junior-game-builds").createSignedUrl(sourcePath,7200);
  const apkSigned=await admin.storage.from("junior-game-builds").createSignedUploadUrl(apkPath);
  if(sourceSigned.error||apkSigned.error)return reply({error:"apk_storage_prepare_failed"},500);
  let keystoreDownloadUrl="",keystoreUploadUrl="",keystorePassword="";
  const keystorePath="signing/"+user.id+"/"+projectId+"/game.keystore";
  const {data:signing,error:signingError}=await admin.from("junior_game_apk_signing").select("keystore_path,keystore_password").eq("project_id",projectId).eq("user_id",user.id).maybeSingle();
  if(signingError)return reply({error:"apk_signing_lookup_failed"},500);
  if(signing){
   keystorePassword=String(signing.keystore_password);
   const signed=await admin.storage.from("junior-game-builds").createSignedUrl(String(signing.keystore_path),7200);
   if(signed.error)return reply({error:"apk_signing_key_unavailable"},500);
   keystoreDownloadUrl=absoluteStorageUrl(url,signed.data.signedUrl);
  }else{
   keystorePassword=randomToken()+randomToken().slice(0,16);
   const signed=await admin.storage.from("junior-game-builds").createSignedUploadUrl(keystorePath);
   if(signed.error)return reply({error:"apk_signing_key_prepare_failed"},500);
   keystoreUploadUrl=absoluteStorageUrl(url,signed.data.signedUrl);
   const {error:insertKeyError}=await admin.from("junior_game_apk_signing").insert({project_id:projectId,user_id:user.id,keystore_path:keystorePath,keystore_password:keystorePassword,key_alias:"ema-game"});
   if(insertKeyError)return reply({error:"apk_signing_key_record_failed"},500);
  }
  const callbackToken=randomToken();
  const {error:jobError}=await admin.from("junior_game_apk_builds").insert({id:jobId,user_id:user.id,project_id:projectId,version_no:versionNo,status:"building",apk_path:apkPath,callback_token_hash:await hash(callbackToken)});
  if(jobError)return reply({error:"apk_job_create_failed"},500);
  const appLabel=(String(project.title??"بازی ایما").replace(/[^A-Za-z0-9\u0600-\u06FF\s._-]/g,"").trim().slice(0,38)||"بازی ایما");
  const packageId="com.ema.junior.game.g"+projectId.replace(/-/g,"").slice(0,12);
  const callbackUrl=url.replace(/\/$/,"")+"/functions/v1/junior-game-apk";
  const inputs={job_id:jobId,callback_token:callbackToken,callback_url:callbackUrl,source_url:absoluteStorageUrl(url,sourceSigned.data.signedUrl),apk_upload_url:absoluteStorageUrl(url,apkSigned.data.signedUrl),keystore_download_url:keystoreDownloadUrl,keystore_upload_url:keystoreUploadUrl,keystore_password:keystorePassword,app_label:appLabel,package_id:packageId,version_code:String(versionNo)};
  const dispatch=await fetch("https://api.github.com/repos/naeem1366-star/Naeem-ai-agent/actions/workflows/junior-game-apk.yml/dispatches",{method:"POST",headers:{Authorization:"Bearer "+githubToken,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},body:JSON.stringify({ref:"ema-junior-development",inputs})});
  if(!dispatch.ok){
   const reason=(await dispatch.text().catch(()=>"")).slice(0,300);
   await admin.from("junior_game_apk_builds").update({status:"failed",error_message:"github_dispatch_http_"+dispatch.status,completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",jobId);
   console.error("APK workflow dispatch failed",dispatch.status,reason);
   return reply({error:"apk_build_dispatch_failed"},502);
  }
  return reply({job_id:jobId,status:"building",message:"ساخت APK شروع شد."});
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

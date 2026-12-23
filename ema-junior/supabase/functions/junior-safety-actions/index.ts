import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"server_configuration_error"},500);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await userClient.auth.getUser();
 if(authError||!user)return reply({error:"sign_in_required"},401);
 const {data:consentProfile,error:consentProfileError}=await userClient.from("profiles").select("account_status").eq("id",user.id).maybeSingle();
 const {data:familyConsent,error:familyConsentError}=await userClient.from("junior_family_consents").select("user_id").eq("user_id",user.id).maybeSingle();
 if(consentProfileError||familyConsentError)return reply({error:"account_status_unavailable"},500);
 if(!consentProfile||consentProfile.account_status!=="active"||!familyConsent)return reply({error:"family_consent_required"},403);

 let body:Record<string,unknown>;try{body=await req.json();}catch{return reply({error:"invalid_json"},400);}
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const action=body.action;
 if(action==="block"||action==="unblock"){
  const target=body.target_user_id;
  if(!uuid(target)||target===user.id)return reply({error:"invalid_target"},400);
  const {data:other,error:oe}=await admin.from("profiles").select("id,account_status").eq("id",target).maybeSingle();
  if(oe)return reply({error:"safety_action_failed"},500);
  if(!other||other.account_status!=="active")return reply({error:"target_unavailable"},404);
  if(action==="block"){
   const {error}=await admin.from("user_blocks").upsert({blocker_id:user.id,blocked_id:target},{onConflict:"blocker_id,blocked_id",ignoreDuplicates:true});
   if(error)return reply({error:"safety_action_failed"},500);
  }else{
   const {error}=await admin.from("user_blocks").delete().eq("blocker_id",user.id).eq("blocked_id",target);
   if(error)return reply({error:"safety_action_failed"},500);
  }
  return reply({success:true,action});
 }
 if(action==="report"){
  const reason=String(body.reason??""),kind=String(body.content_kind??""),id=body.content_id;
  if(!["bullying","harassment","unsafe_contact","personal_information","inappropriate_content","spam","other"].includes(reason)||!["post","comment","message","user"].includes(kind)||!uuid(id))return reply({error:"invalid_report"},400);
  const {count,error:rateError}=await admin.from("safety_reports").select("id",{count:"exact",head:true}).eq("reporter_id",user.id).gte("created_at",new Date(Date.now()-86400000).toISOString());
  if(rateError)return reply({error:"report_unavailable"},500);
  if((count??0)>=10)return reply({error:"daily_report_limit"},429);
  let reported_user_id:string|null=null,post_id:string|null=null,comment_id:string|null=null,message_id:string|null=null;
  if(kind==="user"){
   const {data,error}=await admin.from("profiles").select("id").eq("id",id).maybeSingle();
   if(error)return reply({error:"report_unavailable"},500);if(!data)return reply({error:"content_not_found"},404);reported_user_id=id;
  }
  if(kind==="post"){
   const {data,error}=await admin.from("posts").select("id,author_id").eq("id",id).maybeSingle();
   if(error)return reply({error:"report_unavailable"},500);if(!data)return reply({error:"content_not_found"},404);post_id=id;reported_user_id=data.author_id;
  }
  if(kind==="comment"){
   const {data,error}=await admin.from("post_comments").select("id,author_id").eq("id",id).maybeSingle();
   if(error)return reply({error:"report_unavailable"},500);if(!data)return reply({error:"content_not_found"},404);comment_id=id;reported_user_id=data.author_id;
  }
  if(kind==="message"){
   const {data,error}=await admin.from("messages").select("id,sender_id,conversation_id").eq("id",id).maybeSingle();
   if(error)return reply({error:"report_unavailable"},500);if(!data)return reply({error:"content_not_found"},404);
   const {data:membership,error:membershipError}=await admin.from("conversation_members").select("conversation_id").eq("conversation_id",data.conversation_id).eq("user_id",user.id).maybeSingle();
   if(membershipError)return reply({error:"report_unavailable"},500);if(!membership)return reply({error:"content_not_found"},404);
   message_id=id;reported_user_id=data.sender_id;
  }
  if(reported_user_id===user.id)return reply({error:"cannot_report_self"},400);
  const details=typeof body.details==="string"?body.details.trim().slice(0,1500):null;
  const {data,error}=await admin.from("safety_reports").insert({reporter_id:user.id,reported_user_id,post_id,comment_id,message_id,reason,details,status:"open"}).select("id,status,created_at").single();
  if(error)return reply({error:"report_submission_failed"},500);
  return reply({success:true,report:data},201);
 }
 return reply({error:"unsupported_action"},400);
});
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"server_configuration_error"},500);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await userClient.auth.getUser();
 if(authError||!user)return reply({error:"verified_email_required"},401);
 
  const { data: consentProfile, error: consentProfileError } = await userClient
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await userClient
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
let payload:Record<string,unknown>;try{payload=await req.json();}catch{return reply({error:"invalid_json"},400);}
 const post_type=payload.post_type,body=payload.body,topic=payload.topic??null;
 if(!(["question","project","achievement","discussion"].includes(String(post_type)))||typeof body!=="string"||body.trim().length<1||body.length>3000||(topic!==null&&(typeof topic!=="string"||topic.length>48)))return reply({error:"invalid_post_payload"},400);
 const contactPattern=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?\d[\d\s().-]{7,}\d)/i;
 if(contactPattern.test(body))return reply({error:"personal_contact_details_not_allowed"},422);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.schema("app_private").rpc("submit_junior_post",{p_user_id:user.id,p_post_type:post_type,p_body:body,p_topic:topic});
 if(error){if(error.message.includes("family_consent_required"))return reply({error:"family_consent_required"},403);if(error.message.includes("daily_post_limit"))return reply({error:"daily_post_limit"},429);if(error.message.includes("invalid_"))return reply({error:"invalid_post_payload"},400);return reply({error:"post_submission_failed"},500);}
 return reply(data,201);
});
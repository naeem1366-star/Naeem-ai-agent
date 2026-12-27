import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers});
 if(req.method!=="POST") return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer ")) return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service) return reply({error:"server_configuration_error"},500);
 const auth=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user) return reply({error:"verified_email_required"},401);
 
  const { data: consentProfile, error: consentProfileError } = await auth
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await auth
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
let body:Record<string,unknown>; try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const lessonId=typeof body.lesson_id==="string"?body.lesson_id:"", answerIndex=body.answer_index;
 if(!uuid.test(lessonId)||!Number.isInteger(answerIndex)||(answerIndex as number)<0||(answerIndex as number)>5) return reply({error:"invalid_completion_payload"},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.schema("app_private").rpc("complete_junior_lesson",{p_user_id:user.id,p_lesson_id:lessonId,p_answer_index:answerIndex});
 if(error){const message=error.message.split(":")[0].trim(),allowed=new Set(["account_not_active","invalid_answer","lesson_unavailable","lesson_quiz_unavailable"]);return reply({error:allowed.has(message)?message:"lesson_completion_failed"},400)}
 return reply(data);
});
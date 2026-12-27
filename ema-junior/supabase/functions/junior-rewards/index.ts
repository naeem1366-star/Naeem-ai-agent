import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="GET")return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"server_configuration_error"},500);
 const auth=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await auth.auth.getUser();
 if(error||!user)return reply({error:"verified_email_required"},401);
 
  const { data: consentProfile, error: consentProfileError } = await auth
    .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: familyConsent, error: familyConsentError } = await auth
    .from("junior_family_consents").select("user_id").eq("user_id", user.id).maybeSingle();
  if (consentProfileError || familyConsentError) return reply({ error: "account_status_unavailable" }, 500);
  if (!consentProfile || consentProfile.account_status !== "active" || !familyConsent) {
    return reply({ error: "family_consent_required" }, 403);
  }
const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const [{data:wallet,error:walletError},{data:earned,error:badgeError}]=await Promise.all([
  admin.from("reward_wallets").select("xp,cp,stars,level").eq("user_id",user.id).maybeSingle(),
  admin.from("user_badges").select("awarded_at,badges(code,title,description,icon_key)").eq("user_id",user.id).order("awarded_at",{ascending:false})
 ]);
 if(walletError||badgeError)return reply({error:"rewards_unavailable"},500);
 return reply({wallet:wallet??{xp:0,cp:0,stars:0,level:1},badges:earned??[],xp_per_level:100});
});
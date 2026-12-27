import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="GET")return reply({error:"method_not_allowed"},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization?.startsWith("Bearer "))return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
 if(!url||!key)return reply({error:"server_configuration_error"},500);
 const auth=createClient(url,key,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return reply({error:"invalid_session"},401);
 const {data:profile,error}=await auth.from("profiles").select("id,display_name,account_status").eq("id",user.id).maybeSingle();
 if(error)return reply({error:"profile_lookup_failed"},500);
 // A profile is not required for account creation or city entry.
 if(!profile)return reply({status:"active",profile:null,guardian_verified:false,parent_identity_verified:false,social_features_enabled:true,parental_consent_required:false,profile_setup_required:false});
 if(profile.account_status!=="active")return reply({status:"account_restricted"});
 return reply({status:"active",profile:{id:profile.id,display_name:profile.display_name},guardian_verified:false,parent_identity_verified:false,social_features_enabled:true,parental_consent_required:false,profile_setup_required:false});
});
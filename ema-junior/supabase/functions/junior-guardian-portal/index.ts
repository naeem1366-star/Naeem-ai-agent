import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"GET, POST, OPTIONS", "Content-Type":"application/json" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers});
 if(req.method!=="GET"&&req.method!=="POST") return reply({error:"method_not_allowed"},405);
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer ")) return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service) return reply({error:"server_configuration_error"},500);
 const authClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await authClient.auth.getUser();
 if(authError||!user) return reply({error:"verified_guardian_email_required"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 if(req.method==="GET"){
   const {data,error}=await admin.from("guardian_links").select("id,created_at,consent_status,child_id,profiles!guardian_links_child_id_fkey(display_name)").eq("guardian_user_id",user.id).eq("consent_status","pending").order("created_at",{ascending:false});
   if(error) return reply({error:"requests_unavailable"},500);
   return reply({requests:(data??[]).map((x:any)=>({id:x.id,created_at:x.created_at,child_display_name:x.profiles?.display_name??"نوجوان"}))});
 }
 let body:Record<string,unknown>;try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const linkId=typeof body.link_id==="string"?body.link_id:"";
 const decision=body.decision;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(linkId)||!(decision==="approved"||decision==="declined")) return reply({error:"invalid_request"},400);
 const {data,error}=await admin.schema("app_private").rpc("respond_junior_guardian_request",{p_guardian_user_id:user.id,p_link_id:linkId,p_decision:decision});
 if(error) return reply({error:"decision_failed"},403);
 return reply(data);
});
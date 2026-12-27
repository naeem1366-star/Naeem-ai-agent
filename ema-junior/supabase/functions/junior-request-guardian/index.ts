import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Content-Type":"application/json" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers});
 if(req.method!=="POST") return reply({error:"method_not_allowed"},405);
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer ")) return reply({error:"missing_bearer_token"},401);
 const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service) return reply({error:"server_configuration_error"},500);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await userClient.auth.getUser();
 if(authError||!user) return reply({error:"verified_child_email_required"},401);
 let body:Record<string,unknown>; try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const email=typeof body.guardian_email==="string"?body.guardian_email.trim().toLowerCase():"";
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({error:"invalid_guardian_email"},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.schema("app_private").rpc("request_junior_guardian",{p_child_id:user.id,p_guardian_email:email});
 if(error) return reply({error:"guardian_request_failed"},400);
 return reply(data);
});
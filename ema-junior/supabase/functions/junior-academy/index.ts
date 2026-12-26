import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers});
 if(req.method!=="GET") return reply({error:"method_not_allowed"},405);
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
const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const [{data:courses,error:courseError},{data:progress,error:progressError}]=await Promise.all([
  admin.from("courses").select("id,title,description,subject,language_code,difficulty").eq("is_published",true).order("created_at",{ascending:true}),
  admin.from("learning_progress").select("lesson_id,status,score,completed_at").eq("user_id",user.id)
 ]);
 if(courseError||progressError) return reply({error:"academy_unavailable"},500);
 const ids=(courses??[]).map((x:{id:string})=>x.id);
 const {data:lessons,error:lessonError}=ids.length?await admin.from("lessons").select("id,course_id,title,content,sort_order,xp_reward").in("course_id",ids).order("sort_order",{ascending:true}):{data:[],error:null};
 if(lessonError) return reply({error:"lessons_unavailable"},500);
 const progressMap=new Map((progress??[]).map((x:{lesson_id:string})=>[x.lesson_id,x]));
 const rows=lessons??[];
 const safeLessons=rows.map((lesson:{id:string;course_id:string;content:Record<string,unknown>})=>{
  const blocks=Array.isArray(lesson.content?.blocks)?lesson.content.blocks:[];
  const safeBlocks=blocks.map((raw:unknown)=>{
   if(!raw||typeof raw!=="object") return raw;
   const {answer_index,explanation,...publicBlock}=raw as Record<string,unknown>;
   return publicBlock;
  });
  return {...lesson,content:{...lesson.content,blocks:safeBlocks},progress:progressMap.get(lesson.id)??null};
 });
 return reply({
  courses:(courses??[]).map((course:{id:string})=>({...course,lessons:safeLessons.filter((lesson:{course_id:string})=>lesson.course_id===course.id)})),
  summary:{completed_lessons:safeLessons.filter((lesson:{id:string})=>progressMap.get(lesson.id)?.status==="completed").length,total_lessons:safeLessons.length}
 });
});
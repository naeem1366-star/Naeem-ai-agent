// Reusable EMA Junior multi-model orchestration primitives.
// Provider credentials are read only from server environment variables.
export type EngineRole = { key: string; title: string; instruction: string };
export type ModelCandidate = { provider: "groq" | "cloudflare"; id: string; score: number; context?: number };
export const DEFAULT_ROLES: EngineRole[] = [
 { key:"planner", title:"طراح و برنامه‌ریز", instruction:"Define the solution architecture, requirements and acceptance criteria. Return concise structured deliverables, not private reasoning." },
 { key:"designer", title:"طراح تجربه و محتوا", instruction:"Create the visual, interaction and content design using the task brief and planner deliverable. Return concrete specifications." },
 { key:"builder", title:"مهندس اجرا", instruction:"Produce the implementation plan or artifact using the brief and previous deliverables. Be specific and complete." },
 { key:"critic", title:"بازبین و تضمین کیفیت", instruction:"Critique previous deliverables, identify concrete defects and provide a corrected acceptance checklist. Do not expose private chain-of-thought." }
];
export function classifyModel(id: string): number {
 const s=id.toLowerCase(); let score=0;
 if (/70b|120b|405b|opus|sonnet|reason|glm-4|qwen.*(coder|72b)/.test(s)) score+=30;
 if (/coder|code|instruct|gpt-oss/.test(s)) score+=20;
 if (/flash|fast|instant|8b|20b/.test(s)) score+=5;
 if (/preview|deprecated|guard|whisper|embed|tts|image|vision/.test(s)) score-=50;
 return score;
}
export async function discoverModels(): Promise<ModelCandidate[]> {
 const found: ModelCandidate[]=[];
 const groqKey=Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("GROG_API_KEY");
 if(groqKey) {
  try {
   const r=await fetch("https://api.groq.com/openai/v1/models",{headers:{Authorization:"Bearer "+groqKey},signal:AbortSignal.timeout(7000)});
   if(r.ok){const j=await r.json(); for(const m of (j.data??[])){const id=String(m.id??"");const score=classifyModel(id);if(score>-20)found.push({provider:"groq",id,score});}}
  } catch(e){console.warn("engine discovery groq",e instanceof Error?e.name:"error");}
 }
 const token=Deno.env.get("CLOUDFLARE_API_TOKEN"), account=Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
 if(token&&account){
  try{
   const u="https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/models/search?per_page=100";
   const r=await fetch(u,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(7000)});
   if(r.ok){const j=await r.json();for(const m of (j.result??[])){const id=String(m.name??m.id??"");if(!id)continue;const score=classifyModel(id);if(score>-20)found.push({provider:"cloudflare",id,score});}}
  }catch(e){console.warn("engine discovery cloudflare",e instanceof Error?e.name:"error");}
 }
 return found.sort((a,b)=>b.score-a.score);
}
export function rankForRole(models:ModelCandidate[], role:EngineRole):ModelCandidate[]{
 const roleBoost=(m:ModelCandidate)=>role.key==="builder"&&/coder|gpt-oss|instruct/i.test(m.id)?20:role.key==="critic"&&/70b|120b|glm|reason/i.test(m.id)?20:role.key==="designer"&&/llama|qwen|glm/i.test(m.id)?10:0;
 return [...models].sort((a,b)=>(b.score+roleBoost(b))-(a.score+roleBoost(a)));
}
export async function completeWithFallback(messages:{role:string;content:string}[], models:ModelCandidate[], maxTokens=1800){
 const attempts:string[]=[];
 for(const m of models){
  const started=Date.now();
  try{
   const url=m.provider==="groq"?"https://api.groq.com/openai/v1/chat/completions":"https://api.cloudflare.com/client/v4/accounts/"+Deno.env.get("CLOUDFLARE_ACCOUNT_ID")+"/ai/v1/chat/completions";
   const key=m.provider==="groq"?(Deno.env.get("GROQ_API_KEY")??Deno.env.get("GROG_API_KEY")):Deno.env.get("CLOUDFLARE_API_TOKEN");
   if(!key){attempts.push(m.provider+"_not_configured");continue;}
   const body=m.provider==="groq"?{model:m.id,messages,temperature:0.25,max_completion_tokens:maxTokens,include_reasoning:false}:{model:m.id,messages,temperature:0.25,max_tokens:maxTokens};
   const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(22000)});
   if(!r.ok){const detail=(await r.text().catch(()=>"")).slice(0,120);attempts.push(m.provider+":"+m.id+":http_"+r.status);console.warn("engine model fallback",JSON.stringify({provider:m.provider,model:m.id,status:r.status,detail,elapsed:Date.now()-started}));continue;}
   const j=await r.json();const raw=j?.choices?.[0]?.message?.content;
   const content=typeof raw==="string"?raw:Array.isArray(raw)?raw.map((x:any)=>x?.text??"").join(""):"";
   if(!content.trim()){attempts.push(m.provider+":"+m.id+":empty");continue;}
   return {content,provider:m.provider,model:m.id,attempts};
  }catch(e){attempts.push(m.provider+":"+m.id+":"+(e instanceof Error?e.name:"network_error"));}
 }
 throw new Error(attempts.join("|")||"no_models_available");
}

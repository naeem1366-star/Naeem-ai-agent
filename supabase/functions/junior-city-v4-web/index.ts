import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const RAW = "https://raw.githubusercontent.com/naeem1366-star/Naeem-ai-agent/ed9e284c43b0f040e1f0b1af989c489e5d502ccf/ema-junior/city-engine-v41-source/public/";
const BASE = "/functions/v1/junior-city-v4-web";
const API = "/functions/v1/junior-city-v4-api/v1/";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const cache = new Map<string, {at:number, body:Uint8Array, type:string}>();
async function asset(name:string) {
  const cacheKey=RAW+name;
  const prior=cache.get(cacheKey);
  if(prior && Date.now()-prior.at<300000) return prior;
  const response=await fetch(RAW+name,{redirect:"error"});
  if(!response.ok) throw new Error("asset_unavailable:"+name);
  let body=new Uint8Array(await response.arrayBuffer());
  let type=name.endsWith(".css")?"text/css; charset=utf-8":name.endsWith(".js")?"text/javascript; charset=utf-8":name.endsWith(".woff2")?"font/woff2":"text/html; charset=utf-8";
  if(name==="index.html") {
    let html=new TextDecoder().decode(body);
    html=html.replace('href="/skin.css"', 'href="'+BASE+'/skin.css?v=14"').replace('src="/city.js"', 'src="'+BASE+'/city.js?v=14"');
    body=new TextEncoder().encode(html);
  } else if(name==="city.js") {
    let js=new TextDecoder().decode(body);
    js=js.replaceAll('fetch("/v1/', 'fetch("'+API);
    body=new TextEncoder().encode(js);
  } else if(name==="skin.css") {
    let css=new TextDecoder().decode(body);
    css=css.replaceAll("url(/font.woff2)", "url("+BASE+"/font.woff2)");
    body=new TextEncoder().encode(css);
  }
  const value={at:Date.now(),body,type}; cache.set(cacheKey,value); return value;
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(req.method!=="GET"&&req.method!=="HEAD") return new Response("method_not_allowed",{status:405,headers});
  const path=new URL(req.url).pathname;
  const name=path.endsWith("/skin.css")?"skin.css":path.endsWith("/city.js")?"city.js":path.endsWith("/font.woff2")?"font.woff2":"index.html";
  try {
    const file=await asset(name);
    return new Response(req.method==="HEAD"?null:file.body,{headers:{...headers,"Content-Type":file.type}});
  } catch(e) {
    console.error("junior-city-v4-web",String(e));
    return new Response("نسخهٔ شهر در دسترس نیست.",{status:502,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});
  }
});

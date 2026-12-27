import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const RAW = "https://raw.githubusercontent.com/naeem1366-star/Naeem-ai-agent/df03f543548458001e0415db61cfe5163261b0f3/ema-junior/city-engine-v41-source/public/";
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
    html=html.replace('href="/skin.css"', 'href="'+BASE+'/skin.css?v=15"').replace('src="/city.js"', 'src="'+BASE+'/city.js?v=15"');
    html=html.replace("</head>", "<style>@media(max-width:700px){header{min-height:48px!important;padding:4px 7px!important;gap:6px!important}.brand.panel{padding:5px 7px!important;gap:7px!important;min-height:38px!important}.brand .emblem{width:27px!important;height:27px!important;flex:0 0 27px!important}.brand h1{font-size:13px!important;line-height:1.15!important;margin:0!important}#population{font-size:10px!important;line-height:1.1!important;margin-top:1px!important}.profileBox{gap:4px!important}.profileBox .circle{width:30px!important;height:30px!important;min-width:30px!important;padding:5px!important}.profileBox .person{min-height:34px!important;padding:3px 6px!important;gap:5px!important}.profileBox .person img{width:26px!important;height:26px!important}.profileBox .person b{font-size:11px!important}.profileBox .person small{font-size:9px!important}}</style></head>");

    const diagnostic = `<script>
(() => {
  const send = (kind, e) => {
    try {
      const reason = e && (e.reason || e.error || e);
      fetch("${API}client-error", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind,
          message: String(reason && reason.message || reason || "unknown").slice(0, 400),
          stack: String(reason && reason.stack || "").slice(0, 1200),
          source: String(e && e.filename || "").slice(0, 160),
          line: Number(e && e.lineno || 0),
          column: Number(e && e.colno || 0),
          ua: String(navigator.userAgent || "").slice(0, 140)
        })
      }).catch(() => {});
    } catch (_) {}
  };
  addEventListener("error", e => send("error", e));
  addEventListener("unhandledrejection", e => send("rejection", e));
})();
</script>`;
    html=html.replace("</body>", diagnostic+"</body>");
    body=new TextEncoder().encode(html);
  } else if(name==="city.js") {
    let js=new TextDecoder().decode(body);
    js=js.replaceAll('fetch("/v1/', 'fetch("'+API);
    js=js.replace('function gi(s){return s.profile.alias+" "+se(s.id)}','function gi(s){return s.name||s.profile.alias+" "+se(s.id)}');
    js=js.replace('(s.atlas.lots.find(t=>t.id===e)?.profile.alias||"شهروند")+" "+se(e)', '(s.atlas.lots.find(t=>t.id===e)?.name||s.atlas.lots.find(t=>t.id===e)?.profile.alias||"شهروند")');
    js=js.replace('f("سلام، "+_.me.profile.alias+"!",B)','f("سلام، "+(_.me.name||_.me.profile.alias)+"!",B)');
    js=js.replace('f||gt(s,"خروج از شهر",t.logout,"secondary")', 'f||gt(s,"خروج از حساب",t.logout,"secondary"),gt(s,"تغییر نام",t.rename,"secondary"),gt(s,"شروع از صفر",()=>{const c=ge(s,"div","accountResetConfirm");ge(c,"p","info","آموزش، طراحی زمین، پیشرفت، موجودی مجازی و املاک این حساب از ابتدا تنظیم می‌شوند. حساب ورود و شهر مشترک دست‌نخورده می‌مانند.");gt(c,"بله، شروع از صفر",t.reset,"danger");gt(c,"انصراف",()=>c.remove(),"soft")},"secondary")');
    js=js.replace('logout:async()=>{await e.call("logout"),sessionStorage.removeItem("ima.session"),location.replace("/")}})', 'logout:async()=>{await e.call("logout"),sessionStorage.removeItem("ima.session"),location.replace("/")},rename:()=>window.__emaNameDialog?.(),reset:async()=>{try{await e.call("reset",{});location.reload()}catch(k){Xc(k)}}})');
    js=js.replace('fe("splash").hidden=!0,t?.init()', 'fe("splash").hidden=!0,(()=>{const force=!e.me?.name;const openNameDialog=()=>{const overlay=document.createElement("div");overlay.style.cssText="position:fixed;inset:0;z-index:99999;background:rgba(5,9,22,.86);display:grid;place-items:center;padding:18px";const card=document.createElement("div");card.dir="rtl";card.style.cssText="width:min(92vw,380px);background:#151d31;color:#fff;border:1px solid #53688f;border-radius:20px;padding:22px;box-shadow:0 20px 70px #0009;font-family:inherit";const title=document.createElement("h2");title.textContent="اسم خودت را در شهر انتخاب کن";title.style.cssText="font-size:19px;margin:0 0 9px";const desc=document.createElement("p");desc.textContent="نامی بنویس که دوستانت تو را با آن در شهر ایما جونیور بشناسند.";desc.style.cssText="font-size:13px;line-height:1.8;color:#c5d0e5;margin:0 0 14px";const input=document.createElement("input");input.maxLength=24;input.autocomplete="nickname";input.placeholder="نام و نام خانوادگی یا نام دلخواه";input.value=e.me?.name||"";input.style.cssText="box-sizing:border-box;width:100%;height:46px;border-radius:11px;border:1px solid #52678b;background:#0b1222;color:white;padding:0 12px;font:inherit";const msg=document.createElement("p");msg.style.cssText="min-height:22px;color:#ffb6a4;font-size:12px";const save=document.createElement("button");save.textContent="ثبت نام و ورود به شهر";save.style.cssText="width:100%;height:44px;border:0;border-radius:11px;background:#5b78e8;color:white;font:inherit;font-weight:700";save.onclick=async()=>{save.disabled=true;msg.textContent="در حال ثبت…";try{await e.call("name",{name:input.value});location.reload()}catch(err){msg.textContent=err.message||"ثبت نام انجام نشد؛ دوباره تلاش کن.";save.disabled=false}};card.append(title,desc,input,msg,save);if(!force){const cancel=document.createElement("button");cancel.textContent="انصراف";cancel.style.cssText="width:100%;height:38px;margin-top:8px;border:0;border-radius:10px;background:transparent;color:#c5d0e5;font:inherit";cancel.onclick=()=>overlay.remove();card.append(cancel)}overlay.append(card);document.body.append(overlay);input.focus()};window.__emaNameDialog=openNameDialog;if(force)openNameDialog()})(),t?.init()');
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

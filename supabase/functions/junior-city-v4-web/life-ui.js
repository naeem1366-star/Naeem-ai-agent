(()=>{"use strict";
const API="/functions/v1/junior-city-v4-api/v1/life";
const reports=["انجام دادم و دوست دارم دوباره امتحانش کنم.","انجام دادم و یک چیز جدید یاد گرفتم.","با کمک بزرگ‌ترم انجام دادم.","انجام دادم؛ کمی سخت بود ولی تلاش کردم."];
let panel=null,busy=false;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
function styles(){if(document.getElementById("ima-life-style"))return;const s=el("style");s.id="ima-life-style";s.textContent=`
#ima-life-open{position:fixed;z-index:9998;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));border:1px solid #65d9c7;background:#142b31;color:#eafffb;border-radius:16px;padding:12px 17px;font:700 14px system-ui;box-shadow:0 8px 28px #0006}
#ima-life-panel{position:fixed;z-index:9999;inset:auto 12px calc(72px + env(safe-area-inset-bottom)) 12px;max-height:min(72vh,620px);overflow:auto;background:#111b23;color:#f3f7fa;border:1px solid #36515b;border-radius:20px;padding:16px;box-shadow:0 16px 50px #0009;font:14px/1.8 system-ui}
#ima-life-panel h2{font-size:18px;margin:0 0 6px}#ima-life-panel p{color:#c3d0d5;margin:5px 0}
#ima-life-panel .ima-task{background:#1b2b34;border:1px solid #304650;border-radius:14px;padding:12px;margin:10px 0}
#ima-life-panel button,#ima-life-panel select{font:inherit;border-radius:10px;padding:8px 12px;border:1px solid #52717c;background:#203d46;color:#fff}
#ima-life-panel .ima-row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
#ima-life-panel .ima-muted{font-size:12px;color:#a8b8bf}#ima-life-panel .ima-close{float:left}
`;document.head.append(s)}
async function call(body){let token="";try{token=sessionStorage.getItem("ima.session")||""}catch{}if(!token)throw Error("نشست شهر پیدا نشد؛ یک‌بار شهر را تازه‌سازی کن.");const r=await fetch(API,{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+token},body:JSON.stringify(body),cache:"no-store"});const data=await r.json();if(!r.ok)throw Error(data.error||"ارتباط با شهر برقرار نشد.");return data}
function openPanel(){if(panel){panel.remove();panel=null;return}panel=el("section");panel.id="ima-life-panel";const head=el("div","ima-row");head.append(el("h2","","زندگی در شهر ۴.۱"));const close=el("button","ima-close","بستن");close.onclick=()=>{panel?.remove();panel=null};head.append(close);panel.append(head,el("p","","پیشنهادهای روزانه برای ورزش، طبیعت، خانواده، یادگیری و مهربانی. فعالیت‌ها اختیاری‌اند و ثبت گزارش به‌تنهایی کردیت یا پاداش ایجاد نمی‌کند."));
const body=el("div");body.textContent="در حال دریافت فعالیت‌های امروز…";panel.append(body);document.body.append(panel);
call({action:"state"}).then(data=>{body.replaceChildren();if(!data.enabled){body.textContent="این بخش هنوز برای شهر فعال نشده است.";return}
const tasks=data.daily||[];const count=(data.reports||[]).length;body.append(el("p","ima-muted","گزارش‌های امروز: "+count+" از "+(data.reportLimit||3)));
for(const task of tasks){const card=el("article","ima-task");card.append(el("b","",task.title));card.append(el("p","",task.about));card.append(el("div","ima-muted","زمان پیشنهادی: "+task.min+" دقیقه"));
const row=el("div","ima-row");const select=el("select");reports.forEach((v,i)=>{const opt=el("option","",v);opt.value=String(i);select.append(opt)});const btn=el("button","","ثبت گزارش");btn.onclick=async()=>{if(busy)return;busy=true;btn.disabled=true;try{const out=await call({action:"report",task:task.id,report:Number(select.value)});btn.textContent="ثبت شد";btn.disabled=true;row.append(el("span","ima-muted",out.message||"گزارش ثبت شد."))}catch(e){btn.disabled=false;alert(e.message)}finally{busy=false}};row.append(select,btn);card.append(row);body.append(card)}
}).catch(e=>{body.textContent=e.message});
}
function boot(){if(document.getElementById("ima-life-open"))return;styles();const b=el("button","","زندگی شهر ۴.۱");b.id="ima-life-open";b.onclick=openPanel;document.body.append(b)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
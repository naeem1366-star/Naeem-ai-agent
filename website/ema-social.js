(() => {
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const original=window.emaOpenTool;
let activeTab="profile",currentUser="";
async function call(path,method,body){
const session=await sb.auth.getSession(),token=session.data?.session?.access_token;currentUser=session.data?.session?.user?.id||"";
if(!token)throw new Error("برای استفاده از شبکه اجتماعی وارد حساب شو.");
const res=await fetch(SUPABASE_URL+"/functions/v1/ema-social"+path,{method:method||"GET",headers:{Authorization:"Bearer "+token,apikey:SUPABASE_KEY,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
const raw=await res.text();let data={};try{data=JSON.parse(raw)}catch{}
if(!res.ok)throw new Error(data.error?.message||data.error?.code||"ارتباط با شبکه اجتماعی برقرار نشد ("+res.status+")");
return data;
}
function shell(){
const root=$("emaToolContent");
root.innerHTML='<div class="ema-tool-head"><div><div class="tag">EMA · CONSENT-BASED NETWORK</div><h2>شبکه اجتماعی EMA</h2><p>پروفایل حرفه‌ای، کشف افراد هم‌مسیر و درخواست ارتباط؛ نمایش اطلاعات فقط با رضایت روشن تو انجام می‌شود.</p></div><span class="ema-sync" id="emaSocialStatus">در حال بررسی وضعیت</span></div><div class="ema-social-tabs"><button class="btn secondary" onclick="emaSocialTab(\\'profile\\')">پروفایل من</button><button class="btn secondary" onclick="emaSocialTab(\\'discover\\')">کشف افراد</button><button class="btn secondary" onclick="emaSocialTab(\\'matches\\')">پیشنهادهای سازگار</button><button class="btn secondary" onclick="emaSocialTab(\\'requests\\')">درخواست‌های ارتباط</button></div><section class="card ema-social-panel" id="emaSocialPanel"></section>';
}
function setStatus(text){const e=$("emaSocialStatus");if(e)e.textContent=text}
async function open(){
go("tool-workspace");$("pageTitle").textContent="شبکه اجتماعی EMA";$("pageSub").textContent="پروفایل، کشف و ارتباط با رضایت دوطرفه";shell();
try{const s=await call("/v1/social/status");if(!s.enabled){setStatus("غیرفعال");$("emaSocialPanel").textContent=s.maintenanceMessage||"شبکه اجتماعی موقتاً غیرفعال است.";return}setStatus("سرویس فعال");await profile()}catch(e){setStatus("خطا");$("emaSocialPanel").textContent=e.message}
}
async function tab(id){activeTab=id;const panel=$("emaSocialPanel");if(!panel)return;panel.textContent="در حال بارگیری…";try{if(id==="profile")await profile();if(id==="discover")await people("discover");if(id==="matches")await people("matches");if(id==="requests")await requests()}catch(e){panel.textContent=e.message}}
async function profile(){
const d=await call("/v1/social/profile"),p=d.profile||{},c=d.consent||{};
$("emaSocialPanel").innerHTML=
'<div class="ema-section-title">پروفایل حرفه‌ای و علایق</div>'+
field("نام نمایشی","socialName",p.display_name)+field("عنوان حرفه‌ای","socialHeadline",p.headline)+
field("شهر","socialCity",p.city)+area("معرفی کوتاه","socialBio",p.bio)+
field("علایق (با ویرگول جدا کن)","socialInterests",(p.interests||[]).join("، "))+field("مهارت‌ها","socialSkills",(p.skills||[]).join("، "))+field("هدف‌ها","socialGoals",(p.goals||[]).join("، "))+area("خلاصه تجربه","socialExperience",p.experience_summary)+
field("روش‌های همکاری (با ویرگول)","socialModes",(p.collaboration_modes||[]).join("، "))+select("آمادگی ارتباط","socialAvailability",[["not_set","مشخص نشده"],["open","آماده ارتباط و همکاری"],["learning","یادگیری و شبکه‌سازی"],["busy","فعلاً در دسترس نیست"]],p.availability)+
select("نمایش پروفایل","socialVisibility",[["private","خصوصی"],["public","عمومی و قابل مشاهده"],["connections","فقط ارتباط‌های تأییدشده"]],p.visibility)+
'<div class="ema-consent-box"><b>کنترل حریم خصوصی و رضایت</b><label><input id="socialProfileConsent" type="checkbox" '+(c.profile_processing?"checked":"")+'> اجازه پردازش اطلاعات پروفایل برای پیشنهاد ارتباط</label><label><input id="socialSemanticConsent" type="checkbox" '+(c.semantic_matching?"checked":"")+'> اجازه تطبیق معنایی علایق، مهارت‌ها و هدف‌ها</label><label><input id="socialAiConsent" type="checkbox" '+(p.ai_matching_consent?"checked":"")+'> اجازه استفاده از تطبیق هوشمند برای پیشنهاد افراد</label><label><input id="socialDiscoverable" type="checkbox" '+(p.discoverable?"checked":"")+'> پروفایل من در جست‌وجوی افراد قابل کشف باشد</label><p class="hint">برای قابل‌کشف شدن، باید نمایش عمومی و هر سه رضایت را فعال کنی. هر زمان بخواهی می‌توانی کشف‌پذیری را خاموش یا پروفایل را خصوصی کنی.</p></div>'+
'<button class="btn" onclick="emaSocialSave()">ذخیره پروفایل و رضایت‌ها</button>';
}
function field(label,id,value){return '<label class="ema-field"><span>'+esc(label)+'</span><input id="'+id+'" value="'+esc(value||"")+'"></label>'}
function area(label,id,value){return '<label class="ema-field"><span>'+esc(label)+'</span><textarea id="'+id+'" rows="3">'+esc(value||"")+'</textarea></label>'}
function select(label,id,opts,value){return '<label class="ema-field"><span>'+esc(label)+'</span><select id="'+id+'">'+opts.map(o=>'<option value="'+o[0]+'" '+(o[0]===(value||opts[0][0])?"selected":"")+'>'+o[1]+'</option>').join("")+'</select></label>'}
function split(id){return ($(id)?.value||"").split(/[,،\n]/).map(x=>x.trim()).filter(Boolean)}
async function save(){
const body={displayName:$("socialName").value,headline:$("socialHeadline").value,city:$("socialCity").value,bio:$("socialBio").value,interests:split("socialInterests"),skills:split("socialSkills"),goals:split("socialGoals"),experienceSummary:$("socialExperience").value,collaborationModes:split("socialModes"),availability:$("socialAvailability").value,visibility:$("socialVisibility").value,discoverable:$("socialDiscoverable").checked,aiMatchingConsent:$("socialAiConsent").checked,profileProcessingConsent:$("socialProfileConsent").checked,semanticMatchingConsent:$("socialSemanticConsent").checked};
try{await call("/v1/social/profile","PUT",body);setStatus("پروفایل ذخیره شد");toast("پروفایل و تنظیمات رضایت ذخیره شد.");await profile()}catch(e){toast(e.message);setStatus("ذخیره ناموفق")}
}
async function people(kind){
const d=await call("/v1/social/"+(kind==="matches"?"matches":"discover"));const rows=d[kind==="matches"?"matches":"people"]||[];
const panel=$("emaSocialPanel");panel.innerHTML='<div class="ema-section-title">'+(kind==="matches"?"پیشنهادهای سازگار":"افراد قابل کشف")+'</div>';
if(!rows.length){panel.innerHTML+='<div class="ema-empty">فعلاً موردی پیدا نشد. پروفایل خودت و رضایت‌های لازم را بررسی کن.</div>';return}
rows.forEach(p=>{
const card=document.createElement("article");card.className="ema-social-person";
const h=document.createElement("b");h.textContent=p.display_name||"کاربر EMA";
const sub=document.createElement("small");sub.textContent=[p.headline,p.city].filter(Boolean).join(" · ");
const bio=document.createElement("p");bio.textContent=p.bio||"";
const score=document.createElement("span");score.className="ema-social-score";score.textContent="سازگاری "+(p.score||0)+"٪";
const reasons=document.createElement("small");reasons.textContent=(p.reasons||[]).join(" · ");
const send=document.createElement("button");send.className="btn secondary small";send.textContent="درخواست ارتباط";send.onclick=()=>sendRequest(p.user_id);
card.append(h,sub,bio,score,reasons,send);panel.appendChild(card);
});
}
async function sendRequest(id){const message=prompt("پیام کوتاه برای شروع ارتباط (اختیاری):")||"";try{await call("/v1/social/connections/requests","POST",{recipientUserId:id,message});toast("درخواست ارتباط ارسال شد.");await tab("requests")}catch(e){toast(e.message)}}
async function requests(){
const d=await call("/v1/social/connections/requests"),rows=d.requests||[],panel=$("emaSocialPanel");panel.innerHTML='<div class="ema-section-title">درخواست‌های ارتباط</div>';
if(!rows.length){panel.innerHTML+='<div class="ema-empty">درخواستی وجود ندارد.</div>';return}
rows.forEach(r=>{
const incoming=r.recipient_user_id===currentUser,card=document.createElement("article");card.className="ema-social-person";
const title=document.createElement("b");title.textContent=(incoming?"درخواست دریافتی":"درخواست ارسالی")+" · "+r.status;
const msg=document.createElement("p");msg.textContent=r.message||"بدون پیام";
card.append(title,msg);
if(r.status==="pending"){if(incoming){const a=document.createElement("button");a.className="btn";a.textContent="پذیرفتن";a.onclick=()=>updateRequest(r.id,"accepted");const b=document.createElement("button");b.className="btn secondary";b.textContent="رد درخواست";b.onclick=()=>updateRequest(r.id,"rejected");card.append(a,b)}else{const b=document.createElement("button");b.className="btn secondary";b.textContent="لغو درخواست";b.onclick=()=>updateRequest(r.id,"cancelled");card.appendChild(b)}}
panel.appendChild(card);
});
}
async function updateRequest(id,decision){try{await call("/v1/social/connections/requests/"+id,"PATCH",{decision});toast("وضعیت درخواست به‌روزرسانی شد.");await requests()}catch(e){toast(e.message)}}
function wrap(id){if(id==="emasocial"){open();return}return original(id)}
window.emaOpenTool=wrap;window.emaSocialTab=tab;window.emaSocialSave=save;
window.emaSocialUpdateRequest=updateRequest;
window.emaSocialSendRequest=sendRequest;
window.emaSocialOpen= open;
window.emaSocialUpdateRequest=updateRequest;
window.emaSocialTab=tab;
window.emaSocialSave=save;
window.emaSocialOpenTicket=undefined;
window.emaSocialSendRequest=sendRequest;
window.emaSocialRequestAction=updateRequest;
window.emaSocialUpdateRequest=updateRequest;
window.emaSocialRun=save;
window.emaSocialSend=sendRequest;
window.emaSocialRequest=updateRequest;
window.emaSocialOpenProfile=profile;
window.emaSocialLoad=tab;
window.emaSocialShow=people;
window.emaSocialRefresh= open;
window.emaSocialSaveProfile=save;
window.emaSocialAccept=updateRequest;
window.emaSocialReject=updateRequest;
window.emaSocialCancel=updateRequest;
window.emaSocialLoadRequests=requests;
window.emaSocialDiscover=()=>people("discover");
window.emaSocialMatches=()=>people("matches");
window.emaSocialTab=tab;
window.emaSocialSave=save;
window.emaSocialOpen= open;
window.emaSocialUpdate=updateRequest;
window.emaSocialSend=sendRequest;
window.emaSocialRun=save;
window.emaSocialOpenTool=open;
window.emaSocialSubmit=save;
window.emaSocialClose=()=>{};
window.emaSocialSetTab=tab;
window.emaSocialRequest=updateRequest;
window.emaSocialRequestSend=sendRequest;
window.emaSocialRequestUpdate=updateRequest;
window.emaSocialLoadProfile=profile;
window.emaSocialLoadDiscover=()=>people("discover");
window.emaSocialLoadMatches=()=>people("matches");
window.emaSocialLoadRequests=requests;
window.emaSocialSaveProfile=save;
window.emaSocialShowTab=tab;
window.emaSocialRunAction=save;
window.emaSocialGetProfile=profile;
window.emaSocialCreateRequest=sendRequest;
window.emaSocialUpdateConnection=updateRequest;
window.emaSocialSetActiveTab=tab;
window.emaSocialLoadView=tab;
window.emaSocialSubmitProfile=save;
window.emaSocialView=tab;
window.emaSocialSetView=tab;
window.emaSocialRefreshProfile=profile;
window.emaSocialLoadPeople=()=>people("discover");
window.emaSocialLoadMatches=()=>people("matches");
window.emaSocialLoadRequests=requests;
window.emaSocialSendConnection=sendRequest;
window.emaSocialDecideConnection=updateRequest;
})();
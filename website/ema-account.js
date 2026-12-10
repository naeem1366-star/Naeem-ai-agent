(() => {
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const extras=new Set(["wallet","support","agent","profile","adminbilling","conversations","digitaltwin","dailypulse","gisoostudio"]);
let active="",cachedWorkspace=null;
const title={wallet:"کیف پول و اشتراک",support:"پشتیبانی EMA",agent:"ایجنت هوشمند EMA",profile:"پروفایل حساب",adminbilling:"مدیریت پرداخت‌ها",conversations:"مدیریت گفت‌وگوها",digitaltwin:"دوقلوی دیجیتال",dailypulse:"نبض روزانه",gisoostudio:"استودیوی خلاقیت GISOO"};
async function api(route,opts){return emaRequest(route,opts||{})}
function shell(id,form,desc){const root=$("emaToolContent");root.innerHTML='<div class="ema-tool-head"><div><div class="tag">EMA · ACCOUNT SERVICES</div><h2>'+esc(title[id])+'</h2><p>'+esc(desc)+'</p></div><span class="ema-sync" id="emaAccountStatus">اتصال امن حساب EMA</span></div><div class="ema-tool-layout"><section class="card ema-tool-form"><div class="ema-section-title">اطلاعات و عملیات</div>'+form+'</section><section class="card ema-tool-result"><div class="ema-section-title">وضعیت و نتیجه</div><div id="emaAccountResult" class="ema-result-body">در انتظار اقدام</div></section></div>'}
function field(label,id,ph,type){return '<label class="ema-field"><span>'+esc(label)+'</span><input id="'+id+'" type="'+(type||"text")+'" placeholder="'+esc(ph||"")+'"></label>'}
function area(label,id,ph){return '<label class="ema-field"><span>'+esc(label)+'</span><textarea id="'+id+'" rows="5" placeholder="'+esc(ph||"")+'"></textarea></label>'}
function select(label,id,opts){return '<label class="ema-field"><span>'+esc(label)+'</span><select id="'+id+'">'+opts.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("")+'</select></label>'}
function val(id){return $(id)?.value?.trim()||""}
function button(label,fn){return '<button class="btn" type="button" onclick="'+fn+'">'+label+'</button>'}
async function open(id){
active=id;
if(id==="wallet"){shell(id,field("مبلغ شارژ به تومان","emaTopupAmount","مبلغ را به تومان وارد کن","number")+button("ایجاد سفارش شارژ","emaAccountRun()"),"موجودی، پلن‌ها و سفارش‌های پرداخت از سرور امن EMA دریافت می‌شوند.");await wallet();return}
if(id==="support"){shell(id,field("عنوان درخواست","emaSupportTitle","موضوع درخواست")+select("دسته‌بندی","emaSupportCategory",[["general","عمومی"],["account","حساب"],["billing","پرداخت"],["technical","فنی"],["bug","گزارش خطا"],["suggestion","پیشنهاد"]])+area("شرح درخواست","emaSupportBody","مشکل یا سؤال را توضیح بده…")+button("ثبت درخواست پشتیبانی","emaAccountRun()"),"تیکت‌ها و پاسخ‌ها فقط برای حساب واردشده قابل مشاهده‌اند.");await support();return}
if(id==="agent"){shell(id,field("عنوان وظیفه","emaAgentTitle","عنوان")+area("هدف و جزئیات","emaAgentGoal","چه کاری باید انجام شود و چه خروجی می‌خواهی؟")+button("ثبت وظیفه در صف ایجنت","emaAccountRun()"),"ایجنت فعلاً وظایف را ثبت و در صف نگهداری می‌کند؛ ثبت وظیفه به‌معنی اجرای خودکار آن نیست.");await agent();return}
if(id==="profile"){shell(id,field("نام نمایشی","emaDisplayName","نام")+field("شماره تماس","emaPhone","شماره با کد کشور")+button("ذخیره پروفایل","emaAccountRun()"),"اطلاعات پروفایل از حساب EMA بارگیری و در همان حساب ذخیره می‌شود.");await profile();return}
if(id==="adminbilling"){shell(id,"<p class='hint'>این صفحه فقط برای حسابی فعال است که نقش مدیر آن در سرور تأیید شده باشد.</p>"+button("بارگیری سفارش‌های رسیددار","emaAccountRun()"),"رسیدها را بررسی کن؛ تأیید یا رد پرداخت روی موجودی حساب اثر می‌گذارد.");await adminBilling();return}
if(id==="conversations"){shell(id,button("بارگیری گفت‌وگوهای حساب","emaAccountRun()"),"فهرست گفت‌وگوهای همگام‌شده از سرویس امن ema-sync.");await conversations();return}
if(id==="digitaltwin"){shell(id,area("اطلاعات و اهدافی که می‌خواهی تحلیل شوند","emaTwinInput","اهداف، عادت‌ها، پروژه‌ها و ترجیحات خودت…")+button("تحلیل دوقلوی دیجیتال","emaAccountRun()"),"فقط اطلاعاتی که خودت وارد می‌کنی تحلیل می‌شود؛ هیچ داده پنهانی از دستگاه استخراج نمی‌شود.");return}
if(id==="dailypulse"){shell(id,select("حال امروز","emaPulseMood",[["great","عالی"],["good","خوب"],["neutral","معمولی"],["tired","خسته"],["hard","سخت"]])+field("انرژی از ۱ تا ۱۰","emaPulseEnergy","مثلاً ۷","number")+area("اتفاق‌های مهم امروز","emaPulseNotes","امروز چه گذشت؟")+button("ثبت و تحلیل نبض روزانه","emaAccountRun()"),"خلاصه روزانه بر اساس ورودی خودت تهیه می‌شود.");return}
if(id==="gisoostudio"){shell(id,'<p class="hint">دسترسی به ابزارهای خلاقانه EMA. ابزارهایی که موتور وب ندارند با وضعیت مشخص باز می‌شوند.</p><div class="ema-inline-actions"><button class="btn" onclick="emaOpenTool(\'image\')">استودیوی تصویر</button><button class="btn secondary" onclick="emaOpenTool(\'professionalvideo\')">ویدیوی حرفه‌ای</button><button class="btn secondary" onclick="emaOpenTool(\'freevideo\')">ویدیوی ساده</button><button class="btn secondary" onclick="emaOpenTool(\'musiccreation\')">ساخت موسیقی</button><button class="btn secondary" onclick="emaOpenTool(\'voicechanger\')">تغییر صدا</button></div>',"مرکز ورود به ابزارهای ساخت رسانه.");}
}
async function wallet(){
const box=$("emaAccountResult");box.textContent="در حال دریافت کیف پول و پلن‌ها…";
try{const [cat,orders]=await Promise.all([api("/v1/billing/catalog"),api("/v1/billing/orders")]);
let html='<div class="ema-wallet-balance"><small>موجودی کیف پول</small><strong>'+Number(cat.balanceToman||0).toLocaleString("fa-IR")+' تومان</strong></div><h4>پلن‌ها</h4>';
html+=(cat.plans||[]).map(p=>'<div class="ema-record"><div><b>'+esc(p.name)+'</b><small>'+p.duration_days+' روز · '+Number(p.price_toman).toLocaleString("fa-IR")+' تومان · '+p.ai_credit_percent+'٪ اعتبار</small></div><button class="btn secondary small" onclick="emaBuyPlan(\''+esc(p.id)+'\')">سفارش پلن</button></div>').join("")||'<p class="hint">پلن فعالی در سرور ثبت نشده است.</p>';
html+='<h4>دستورالعمل پرداخت</h4><p class="hint">'+esc(cat.payment?.instructions||"دستورالعمل پرداخت هنوز در پنل مدیریت تنظیم نشده است.")+'</p><h4>سفارش‌های اخیر</h4>';
html+=(orders.orders||[]).map(o=>'<div class="ema-record"><div><b>'+Number(o.amount_toman).toLocaleString("fa-IR")+' تومان</b><small>'+esc(o.purpose)+' · '+esc(o.status)+'</small></div><button class="btn secondary small" onclick="emaSubmitReceipt(\''+o.id+'\')">ثبت رسید</button></div>').join("")||'<p class="hint">سفارشی وجود ندارد.</p>';
box.innerHTML=html;window.emaWalletCatalog=cat;
}catch(e){box.textContent="دریافت کیف پول ناموفق بود: "+e.message}
}
async function createWallet(){
const amount=Number(val("emaTopupAmount"));if(!Number.isSafeInteger(amount)||amount<=0)return toast("مبلغ معتبر وارد کن.");
try{const r=await api("/v1/billing/orders",{method:"POST",body:JSON.stringify({purpose:"wallet_topup",amountToman:amount,idempotencyKey:crypto.randomUUID()})});$("emaAccountResult").textContent="سفارش ثبت شد: "+(r.order?.id||"")+"؛ پرداخت را طبق دستورالعمل حساب انجام بده و سپس رسید را ثبت کن.";await wallet()}catch(e){$("emaAccountResult").textContent=e.message}
}
async function buyPlan(id){try{const r=await api("/v1/billing/orders",{method:"POST",body:JSON.stringify({purpose:"subscription",planId:id,idempotencyKey:crypto.randomUUID()})});$("emaAccountResult").textContent="سفارش اشتراک ثبت شد: "+(r.order?.id||"")+"؛ پس از پرداخت، شماره پیگیری را ثبت کن.";await wallet()}catch(e){toast(e.message)}}
async function submitReceipt(id){const ref=prompt("شماره پیگیری پرداخت را وارد کن:");if(!ref)return;try{await api("/v1/billing/orders/"+id+"/receipt",{method:"POST",body:JSON.stringify({receiptReference:ref})});toast("رسید برای بررسی ارسال شد.");await wallet()}catch(e){toast(e.message)}}
async function support(){
const box=$("emaAccountResult");box.textContent="در حال بارگیری تیکت‌ها…";
try{const d=await api("/v1/support/tickets");box.innerHTML='<h4>درخواست‌های من</h4>'+(d.tickets||[]).map(t=>'<button class="ema-record ema-ticket" onclick="emaOpenTicket(\''+t.id+'\')"><span><b>'+esc(t.subject)+'</b><small>'+esc(t.category)+' · '+esc(t.status)+'</small></span></button>').join("")||'<p class="hint">درخواستی ثبت نشده است.</p>'}catch(e){box.textContent=e.message}
}
async function createSupport(){
const subject=val("emaSupportTitle"),message=val("emaSupportBody"),category=val("emaSupportCategory");if(subject.length<3||!message)return toast("عنوان و متن درخواست را کامل کن.");
try{const d=await api("/v1/support/tickets",{method:"POST",body:JSON.stringify({subject,message,category})});$("emaAccountResult").textContent="درخواست ثبت شد: "+(d.ticket?.id||"");await support()}catch(e){$("emaAccountResult").textContent=e.message}
}
async function openTicket(id){
const box=$("emaAccountResult");box.textContent="در حال دریافت گفتگو…";
try{const d=await api("/v1/support/tickets/"+id);box.innerHTML='<h4>'+esc(d.ticket.subject)+'</h4>'+(d.messages||[]).map(m=>'<div class="ema-record"><div><b>'+(m.sender_role==="support"?"پشتیبانی":"شما")+'</b><small>'+esc(m.body)+'</small></div></div>').join("")+'<textarea id="emaTicketReply" rows="3" placeholder="پیام جدید…"></textarea><button class="btn" onclick="emaReplyTicket(\''+id+'\')">ارسال پاسخ</button>'}catch(e){box.textContent=e.message}
}
async function replyTicket(id){const body=val("emaTicketReply");if(!body)return;try{await api("/v1/support/tickets/"+id+"/messages",{method:"POST",body:JSON.stringify({body})});openTicket(id)}catch(e){toast(e.message)}}
async function agentRequest(method,body){
const s=await sb.auth.getSession(),token=s.data?.session?.access_token;if(!token)throw new Error("برای استفاده از ایجنت وارد حساب شو.");
const res=await fetch(SUPABASE_URL+"/functions/v1/agent-core",{method,headers:{Authorization:"Bearer "+token,apikey:SUPABASE_KEY,"Content-Type":"application/json"},body:method==="POST"?JSON.stringify(body||{}):undefined});
const raw=await res.text();let d={};try{d=JSON.parse(raw)}catch{}if(!res.ok)throw new Error(d.error?.message||"خطای ایجنت "+res.status);return d;
}
async function agent(){const box=$("emaAccountResult");box.textContent="در حال بارگیری وظایف…";try{const d=await agentRequest("GET");box.innerHTML='<p class="hint">وظیفه‌ها در صف ثبت می‌شوند؛ این نسخه هنوز اجرای خودکار را انجام نمی‌دهد.</p>'+(d.tasks||[]).map(t=>'<div class="ema-record"><div><b>'+esc(t.title)+'</b><small>'+esc(t.status)+' · '+esc(t.autonomy_mode)+'</small><small>'+esc(t.goal)+'</small></div></div>').join("")||'<p class="hint">وظیفه‌ای وجود ندارد.</p>'}catch(e){box.textContent=e.message}}
async function createAgent(){const title=val("emaAgentTitle"),goal=val("emaAgentGoal");if(!title||!goal)return toast("عنوان و هدف را کامل کن.");try{const d=await agentRequest("POST",{title,goal,autonomy_mode:"supervised",scope:"all"});$("emaAccountResult").textContent="وظیفه با وضعیت "+d.task.status+" در صف ثبت شد؛ این به معنی انجام خودکار کار نیست.";await agent()}catch(e){$("emaAccountResult").textContent=e.message}}
async function profile(){try{const d=await api("/v1/memory/profile"),p=d.profile||{};$("emaDisplayName").value=p.display_name||"";$("emaPhone").value=p.phone||"";$("emaAccountResult").textContent="اطلاعات حساب بارگیری شد."}catch(e){$("emaAccountResult").textContent=e.message}}
async function saveProfile(){try{const d=await api("/v1/memory/profile",{method:"PATCH",body:JSON.stringify({display_name:val("emaDisplayName"),phone:val("emaPhone")})});$("emaAccountResult").textContent=d.profile?"پروفایل ذخیره شد.":"پاسخ پروفایل خالی بود."}catch(e){$("emaAccountResult").textContent=e.message}}
async function adminBilling(){
const box=$("emaAccountResult");box.textContent="در حال بررسی مجوز مدیر…";
try{const d=await api("/v1/billing/admin/orders");box.innerHTML=(d.orders||[]).map(o=>'<div class="ema-record"><div><b>'+Number(o.amount_toman).toLocaleString("fa-IR")+' تومان</b><small>'+esc(o.order_type)+' · '+esc(o.payment_reference||"بدون شماره پیگیری")+'</small></div><span><button class="btn small" onclick="emaReviewOrder(\''+o.id+'\',\'approve\')">تأیید</button><button class="btn secondary small" onclick="emaReviewOrder(\''+o.id+'\',\'reject\')">رد</button></span></div>').join("")||"سفارش در انتظار بررسی وجود ندارد."}catch(e){box.textContent="دسترسی مدیر یا دریافت سفارش‌ها ناموفق بود: "+e.message}
}
async function reviewOrder(id,decision){const reason=decision==="reject"?prompt("دلیل رد رسید:")||"":"";try{await api("/v1/billing/admin/orders/"+id+"/review",{method:"POST",body:JSON.stringify({decision,reason})});adminBilling()}catch(e){toast(e.message)}}
async function conversations(){
const box=$("emaAccountResult");try{const session=await sb.auth.getSession();if(!session.data?.session)throw new Error("وارد حساب شو.");const {data,error}=await sb.from("ema_conversations").select("id,title,messages,updated_at,archived_at").eq("user_id",session.data.session.user.id).order("updated_at",{ascending:false}).limit(100);if(error)throw error;const rows=data||[],activeRows=rows.filter(x=>!x.archived_at),archivedRows=rows.filter(x=>!!x.archived_at);const card=x=>'<div class="ema-record"><div><b>'+esc(x.title||"گفت‌وگوی بدون عنوان")+'</b><small>'+(x.messages||[]).length+' پیام · '+esc(new Date(x.updated_at).toLocaleString("fa-IR"))+'</small></div><div class="ema-inline-actions"><button class="btn small" onclick="emaResumeConversation(\''+x.id+'\')">ادامه</button><button class="btn secondary small" onclick="emaConversationAction(\''+x.id+'\',\'rename\')">تغییر نام</button><button class="btn secondary small" onclick="emaConversationAction(\''+x.id+'\',\''+(x.archived_at?"restore":"archive")+'\')">'+(x.archived_at?"بازگردانی":"بایگانی")+'</button><button class="btn secondary small" onclick="emaConversationAction(\''+x.id+'\',\'delete\')">حذف</button></div></div>';box.innerHTML='<h4>گفت‌وگوهای فعال ('+activeRows.length+')</h4>'+(activeRows.map(card).join("")||'<p class="hint">گفت‌وگوی فعالی وجود ندارد.</p>')+'<h4 style="margin-top:18px">بایگانی ('+archivedRows.length+')</h4>'+(archivedRows.map(card).join("")||'<p class="hint">بایگانی خالی است.</p>')}catch(e){box.textContent=e.message}
}
async function conversationAction(id,action){try{if(action==="delete"&&!confirm("این گفت‌وگو برای همیشه حذف شود؟"))return;let q=sb.from("ema_conversations");if(action==="rename"){const title=prompt("نام تازه گفت‌وگو را وارد کن:");if(!title?.trim())return;q=q.update({title:title.trim().slice(0,80),updated_at:new Date().toISOString()})}else if(action==="archive")q=q.update({archived_at:new Date().toISOString()});else if(action==="restore")q=q.update({archived_at:null});else if(action==="delete")q=q.delete();const {error}=await q.eq("id",id);if(error)throw error;toast(action==="delete"?"گفت‌وگو حذف شد.":"تغییرات گفت‌وگو ذخیره شد.");await conversations()}catch(e){toast("عملیات گفت‌وگو ناموفق بود: "+e.message)}}

async function savePersonalData(key,obj){try{const d=await api("/v1/workspace/data");const all=d.data||{};all[key]=[{id:crypto.randomUUID(),createdAt:new Date().toISOString(),...obj},...(all[key]||[])].slice(0,200);await api("/v1/workspace/data",{method:"PUT",body:JSON.stringify({data:all})});return true}catch(e){throw e}}
async function ai(prompt){const d=await api("/v1/chat/completions",{method:"POST",body:JSON.stringify({provider:"auto",messages:[{role:"system",content:"تو دستیار تخصصی EMA هستی. فارسی دقیق بنویس. داده یا اقدام انجام‌نشده را جعل نکن."},{role:"user",content:prompt}],temperature:.35,max_tokens:1300})});return d.choices?.[0]?.message?.content||"پاسخی دریافت نشد."}
async function run(){
if(active==="wallet")return createWallet();
if(active==="support")return createSupport();
if(active==="agent")return createAgent();
if(active==="profile")return saveProfile();
if(active==="adminbilling")return adminBilling();
if(active==="conversations")return conversations();
const box=$("emaAccountResult");box.textContent="در حال پردازش…";
try{
if(active==="digitaltwin"){const v=val("emaTwinInput");if(!v)return toast("اطلاعات را وارد کن.");const out=await ai("اطلاعات زیر را فقط به‌عنوان داده‌ای که خود کاربر ارائه کرده تحلیل کن. اهداف، نقاط قوت، عادت‌ها، تضادها، پرسش‌های باز و پیشنهادهای قابل سنجش را جدا کن:\n"+v);await savePersonalData("digitaltwin",{input:v,output:out});box.textContent=out;return}
if(active==="dailypulse"){const mood=val("emaPulseMood"),energy=Number(val("emaPulseEnergy")),notes=val("emaPulseNotes");if(!notes)return toast("اتفاق‌های امروز را وارد کن.");const out=await ai("نبض روزانه کاربر را بر اساس اطلاعات ارائه‌شده خلاصه کن و یک پیشنهاد واقع‌بینانه بده. حال: "+mood+"، انرژی: "+energy+"/10، اتفاق‌ها: "+notes);await savePersonalData("dailypulse",{mood,energy,notes,output:out});box.textContent=out;return}
}catch(e){box.textContent="خطا: "+e.message}
}
function runClick(){run()}
function wrapOpen(id){if(extras.has(id))return open(id);return original(id)}
const original=window.emaOpenTool;
window.emaOpenTool=wrapOpen;
window.emaAccountRun=runClick;
window.emaBuyPlan=buyPlan;
window.emaSubmitReceipt=submitReceipt;
window.emaConversationAction=conversationAction;
window.emaOpenTicket=openTicket;
window.emaReplyTicket=replyTicket;
window.emaReviewOrder=reviewOrder;
})();
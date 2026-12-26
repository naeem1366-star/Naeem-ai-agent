(() => {
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const extras=new Set(["wallet","support","agent","profile","adminbilling","conversations","digitaltwin","dailypulse","gisoostudio"]);
let active="",cachedWorkspace=null;
const title={wallet:"کیف پول و اشتراک",support:"پشتیبانی EMA",agent:"ایما اینتلیجنت",profile:"پروفایل حساب",adminbilling:"مدیریت پرداخت‌ها",conversations:"مدیریت گفت‌وگوها",digitaltwin:"دوقلوی دیجیتال",dailypulse:"نبض روزانه",gisoostudio:"استودیوی خلاقیت"};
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
if(id==="agent"){shell(id,field("عنوان مأموریت","emaAgentTitle","مثلاً بررسی بازار یا طراحی یک محصول")+area("هدف و جزئیات","emaAgentGoal","چه کاری باید انجام شود و چه خروجی قابل تحویلی می‌خواهی؟")+select("شیوه همکاری تیم","emaAgentMode",[["sequential","اجرای مرحله‌ای؛ کنترل‌شده‌تر"],["roundtable","میزگرد چندایجنتی؛ بحث و بازبینی بیشتر"]])+button("شروع مأموریت در ایما اینتلیجنت","emaAccountRun()"),"پس از تأیید تو، ایما اینتلیجنت مأموریت را واقعاً اجرا می‌کند: مدیر پروژه، پژوهشگر، متخصصان و بازبین کیفیت. برای تحقیق، جست‌وجوی وب هم انجام می‌شود. اجرای مأموریت از مدل‌های پولی استفاده می‌کند و هزینه بر اساس مصرف از کیف پول کم می‌شود؛ مبلغ دقیق به حجم کار وابسته است. اقدامات بیرونی مثل ارسال ایمیل یا تغییر مخزن در این صفحه انجام نمی‌شود.");await agent();return}
if(id==="profile"){shell(id,field("نام نمایشی","emaDisplayName","نام")+field("شماره تماس","emaPhone","شماره با کد کشور")+button("ذخیره پروفایل","emaAccountRun()"),"اطلاعات پروفایل از حساب EMA بارگیری و در همان حساب ذخیره می‌شود.");await profile();return}
if(id==="adminbilling"){shell(id,"<p class='hint'>ورود مدیریت فقط با نقش مدیر تأییدشده در سرور ممکن است. این پنل وضعیت کاربران، کیف پول، پرداخت‌ها و سرویس‌های متصل را نمایش می‌دهد.</p>"+button("به‌روزرسانی داشبورد مدیریت","emaAccountRun()"),"مرکز کنترل جریان‌های حساب، پرداخت و سرویس‌های هوش مصنوعی EMA.");await adminDashboard();return}
if(id==="conversations"){shell(id,button("بارگیری گفت‌وگوهای حساب","emaAccountRun()"),"فهرست گفت‌وگوهای همگام‌شده از سرویس امن ema-sync.");await conversations();return}
if(id==="digitaltwin"){shell(id,area("اطلاعات و اهدافی که می‌خواهی تحلیل شوند","emaTwinInput","اهداف، عادت‌ها، پروژه‌ها و ترجیحات خودت…")+button("تحلیل دوقلوی دیجیتال","emaAccountRun()"),"فقط اطلاعاتی که خودت وارد می‌کنی تحلیل می‌شود؛ هیچ داده پنهانی از دستگاه استخراج نمی‌شود.");return}
if(id==="dailypulse"){shell(id,select("حال امروز","emaPulseMood",[["great","عالی"],["good","خوب"],["neutral","معمولی"],["tired","خسته"],["hard","سخت"]])+field("انرژی از ۱ تا ۱۰","emaPulseEnergy","مثلاً ۷","number")+area("اتفاق‌های مهم امروز","emaPulseNotes","امروز چه گذشت؟")+button("ثبت و تحلیل نبض روزانه","emaAccountRun()"),"خلاصه روزانه بر اساس ورودی خودت تهیه می‌شود.");return}
if(id==="gisoostudio"){shell(id,'<p class="hint">دسترسی به ابزارهای خلاقانه EMA. ابزارهایی که موتور وب ندارند با وضعیت مشخص باز می‌شوند.</p><div class="ema-inline-actions"><button class="btn" onclick="emaOpenTool(\'image\')">استودیوی تصویر</button><button class="btn secondary" onclick="emaOpenTool(\'professionalvideo\')">ویدیوی حرفه‌ای</button><button class="btn secondary" onclick="emaOpenTool(\'freevideo\')">ویدیوی ساده</button><button class="btn secondary" onclick="emaOpenTool(\'musiccreation\')">ساخت موسیقی</button><button class="btn secondary" onclick="emaOpenTool(\'voicechanger\')">تغییر صدا</button></div>',"مرکز ورود به ابزارهای ساخت رسانه.");}
}
async function wallet(){
const box=$("emaAccountResult");box.textContent="در حال دریافت کیف پول و سوابق کردیت…";
try{
 const [cat,orders,ledger]=await Promise.all([api("/v1/billing/catalog"),api("/v1/billing/orders"),api("/v1/billing/ledger")]);
 const credits=Number(cat.balanceCredits||0),rate=Number(cat.creditsPerToman||0),payment=cat.payment||{};
 let html='<div class="ema-wallet-balance"><small>موجودی کردیت EMA</small><strong>'+credits.toLocaleString("fa-IR")+' کردیت</strong><span class="hint">اعتبار هدیه و خریداری‌شده در همین کیف پول ثبت می‌شود.</span></div>';
 html+='<h4>شارژ حساب و خرید کردیت</h4><div class="ema-topup-box"><label class="ema-field"><span>مبلغ شارژ به تومان</span><input id="emaTopupAmount" type="number" min="'+Math.max(500000,Number(payment.minTopupToman||500000))+'" max="'+Number(payment.maxTopupToman||50000000)+'" step="10000" placeholder="مثلاً ۵۰۰۰۰۰"></label><p class="hint">'+(rate>0?('با نرخ فعلی، به ازای هر تومان '+rate.toLocaleString("fa-IR")+' کردیت محاسبه می‌شود.'):'خرید کردیت تا زمان تعیین نرخ تبدیل توسط مدیریت فعال نیست.')+'</p><button class="btn" type="button" '+(payment.creditPurchaseEnabled?'':'disabled')+' onclick="emaAccountRun()">ایجاد سفارش شارژ</button></div>';
 html+='<h4>پلن‌ها و اشتراک‌ها</h4>';
 html+=(cat.plans||[]).map(p=>'<div class="ema-record"><div><b>'+esc(p.name)+'</b><small>'+Number(p.duration_days||0).toLocaleString("fa-IR")+' روز · '+Number(p.price_toman||0).toLocaleString("fa-IR")+' تومان · '+Number(p.ai_credit_percent||0).toLocaleString("fa-IR")+'٪ اعتبار</small></div><button class="btn secondary small" onclick="emaBuyPlan(\''+esc(p.id)+'\')">سفارش پلن</button></div>').join("")||'<p class="hint">پلن فعالی در سرور ثبت نشده است.</p>';
 html+='<h4>دستورالعمل پرداخت</h4><p class="hint">'+esc(payment.instructions||"اطلاعات پرداخت هنوز توسط مدیریت تنظیم نشده است.")+'</p><h4>سفارش‌های شارژ</h4>';
 html+=(orders.orders||[]).map(o=>'<div class="ema-record"><div><b>'+Number(o.amount_toman||0).toLocaleString("fa-IR")+' تومان</b><small>'+esc(o.purpose||o.order_type||"شارژ")+' · '+esc(o.status)+'</small></div><div class="ema-inline-actions">'+(o.status==="pending"?('<label class="ema-field"><span>تصویر رسید</span><input id="emaReceipt_'+esc(o.id)+'" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="btn secondary small" onclick="emaSubmitReceipt(\''+esc(o.id)+'\')">ارسال رسید</button>'):'<span class="hint">'+(o.status==="receipt_submitted"?"رسید ارسال شده؛ در انتظار بررسی":o.status==="paid"?"پرداخت تأیید شد":o.status==="rejected"?"رسید رد شد":"وضعیت: "+esc(o.status))+'</span>')+'</div></div>').join("")||'<p class="hint">هنوز سفارش شارژی ثبت نشده است.</p>';
 html+='<h4>تاریخچه کردیت</h4>';
 html+=(ledger.entries||[]).map(e=>'<div class="ema-record"><div><b>'+esc(e.description||e.feature||"تراکنش")+'</b><small>'+new Date(e.created_at).toLocaleString("fa-IR")+'</small></div><strong class="'+(Number(e.amount_credits)>=0?'ema-credit-plus':'ema-credit-minus')+'">'+(Number(e.amount_credits)>0?'+':'')+Number(e.amount_credits||0).toLocaleString("fa-IR")+'</strong></div>').join("")||'<p class="hint">تراکنشی در دفتر کردیت ثبت نشده است.</p>';
 box.innerHTML=html;window.emaWalletCatalog=cat;
}catch(e){box.textContent="دریافت کیف پول ناموفق بود: "+e.message}
}
async function createWallet(){
const amount=Number(val("emaTopupAmount")),cat=window.emaWalletCatalog||{},payment=cat.payment||{},min=Math.max(500000,Number(payment.minTopupToman||500000)),max=Number(payment.maxTopupToman||50000000);
if(!Number.isSafeInteger(amount)||amount<min||amount>max)return toast("مبلغ شارژ باید بین "+min.toLocaleString("fa-IR")+" و "+max.toLocaleString("fa-IR")+" تومان باشد.");
if(!payment.creditPurchaseEnabled)return toast("خرید کردیت هنوز توسط مدیریت فعال نشده است.");
try{const r=await api("/v1/billing/orders",{method:"POST",body:JSON.stringify({purpose:"wallet_topup",amountToman:amount,idempotencyKey:crypto.randomUUID()})});$("emaAccountResult").textContent="سفارش شارژ ثبت شد: "+(r.order?.id||"")+"؛ مبلغ را طبق دستور پرداخت واریز کن و تصویر رسید را در همین صفحه ارسال کن.";await wallet()}catch(e){$("emaAccountResult").textContent=e.message}
}
async function buyPlan(id){try{const r=await api("/v1/billing/orders",{method:"POST",body:JSON.stringify({purpose:"subscription",planId:id,idempotencyKey:crypto.randomUUID()})});$("emaAccountResult").textContent="سفارش اشتراک ثبت شد: "+(r.order?.id||"")+"؛ پس از پرداخت، شماره پیگیری را ثبت کن.";await wallet()}catch(e){toast(e.message)}}
async function submitReceipt(id){const input=$("emaReceipt_"+id),file=input?.files?.[0];if(!file)return toast("تصویر رسید را انتخاب کن.");if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)return toast("رسید باید JPG، PNG یا WebP و حداکثر ۵ مگابایت باشد.");try{const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path=id+"/receipt-"+crypto.randomUUID()+"."+ext;const {error}=await sb.storage.from("ema-payment-receipts").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;await api("/v1/billing/orders/"+id+"/receipt",{method:"POST",body:JSON.stringify({receiptImagePath:path})});toast("رسید برای بررسی مدیریت ارسال شد.");await wallet()}catch(e){toast("ارسال رسید ناموفق بود: "+e.message)}}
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
async function agentRequest(method,body,query=""){
 const s=await sb.auth.getSession(),token=s.data?.session?.access_token;if(!token)throw new Error("برای استفاده از ایجنت وارد حساب شو.");
 const headers={Authorization:"Bearer "+token,apikey:SUPABASE_KEY,"Content-Type":"application/json"};
 if(method==="POST"&&body?.idempotency_key)headers["Idempotency-Key"]=body.idempotency_key;
 const res=await fetch(SUPABASE_URL+"/functions/v1/agent-core"+(query||""),{method,headers,body:method==="POST"?JSON.stringify(body||{}):undefined});
 const raw=await res.text();let d={};try{d=JSON.parse(raw)}catch{}if(!res.ok)throw new Error(d.error?.message||d.error||"خطای ایجنت "+res.status);return d;
}
function agentStatus(value){return ({queued:"در صف اجرا",running:"در حال اجرا",succeeded:"با موفقیت تکمیل شد",failed:"ناموفق",cancelled:"لغو شده"})[String(value||"").toLowerCase()]||String(value||"نامشخص")}
async function agent(){
 const box=$("emaAccountResult");box.textContent="در حال دریافت مأموریت‌ها…";
 try{
  const d=await agentRequest("GET"),tasks=d.tasks||[];
  box.innerHTML='<div class="ema-agent-toolbar"><b>مأموریت‌های ایما اینتلیجنت</b><button class="btn secondary small" type="button" onclick="emaAgentRefresh()">به‌روزرسانی</button></div>'+
   (tasks.map(t=>'<article class="ema-record ema-agent-task"><div><b>'+esc(t.title)+'</b><small>'+esc(agentStatus(t.status))+' · '+esc(t.autonomy_mode==="supervised"?"ثبت با تأیید کاربر":"اجرای خودکار تحلیل")+'</small><small>'+esc(t.goal)+'</small><small>آخرین تغییر: '+esc(t.updated_at?new Date(t.updated_at).toLocaleString("fa-IR"):"—")+'</small></div><button class="btn secondary small" type="button" onclick="emaAgentDetails(\''+esc(t.id)+'\')">جزئیات اجرا</button></article>').join("")||'<p class="hint">هنوز مأموریتی ثبت نشده است. اولین مأموریت را از فرم بالا شروع کن.</p>');
 }catch(e){box.textContent=e.message}
}
async function agentDetails(id){
 const box=$("emaAccountResult");box.textContent="در حال دریافت جزئیات اجرای مأموریت…";
 try{
  const d=await agentRequest("GET",null,"?task_id="+encodeURIComponent(id)),t=d.task||{},steps=d.steps||[],events=d.events||[],result=t.result||{};
  const sources=Array.isArray(result.sources)?result.sources:[];
  box.innerHTML='<div class="ema-agent-toolbar"><b>'+esc(t.title||"جزئیات مأموریت")+'</b><div class="ema-inline-actions"><button class="btn secondary small" type="button" onclick="emaAgentRefresh()">فهرست</button><button class="btn secondary small" type="button" onclick="emaAgentDetails(\''+esc(id)+'\')">به‌روزرسانی</button></div></div>'+
   '<div class="ema-agent-status-line"><span>'+esc(agentStatus(t.status))+'</span><small>'+esc(t.autonomy_mode==="supervised"?"ثبت با تأیید کاربر":"اجرای خودکار تحلیل")+'</small></div>'+
   '<p>'+esc(t.goal||"")+'</p>'+
   (t.error_message?'<div class="ema-agent-error">'+esc(t.error_message)+'</div>':"")+
   (result.summary?'<section class="ema-agent-output"><h4>خروجی نهایی</h4><div>'+esc(result.summary)+'</div></section>':"")+
   (steps.length?'<h4>مراحل و متخصصان</h4>'+steps.map(s=>'<details class="ema-agent-step" '+(s.status==="running"?"open":"")+'><summary><b>'+esc(s.title||s.agent_key)+'</b><span>'+esc(agentStatus(s.status))+'</span></summary><div>'+esc(s.output?.content||s.output?.summary||s.error_code||"خروجی این مرحله هنوز ثبت نشده است.")+'</div></details>').join(""):"")+
   (sources.length?'<h4>منابع تحقیق</h4><div class="ema-agent-sources">'+sources.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.citation||"منبع")+' · '+esc(s.title)+'</a>').join("")+'</div>':"")+
   (events.length?'<h4>گزارش اجرای تیم</h4><div class="ema-agent-events">'+events.map(e=>'<div class="ema-agent-event"><small>'+esc(e.created_at?new Date(e.created_at).toLocaleString("fa-IR"):"")+' · '+esc(e.event_type)+'</small><div>'+esc(e.message)+'</div></div>').join("")+'</div>':"");
 }catch(e){box.textContent=e.message}
}
async function createAgent(){
 const title=val("emaAgentTitle"),goal=val("emaAgentGoal"),communicationMode=val("emaAgentMode")||"sequential";
 if(!title||!goal)return toast("عنوان و هدف مأموریت را کامل کن.");
 const idempotency_key=crypto.randomUUID();
 const buttonEl=document.querySelector("#emaToolContent .ema-tool-form .btn");
 const resultBox=$("emaAccountResult");
 if(buttonEl){buttonEl.disabled=true;buttonEl.textContent="در حال برآورد و آماده‌سازی مأموریت…"}
 if(resultBox)resultBox.textContent="در حال ثبت اولیه و دریافت برآورد معتبر از سرور؛ هنوز اجازهٔ اجرای پولی صادر نشده است…";
 try{
  const d=await agentRequest("POST",{title,goal,autonomy_mode:"supervised",scope:"all",communication_mode:communicationMode,idempotency_key});
  const taskId=d.task?.id;
  if(!taskId)throw new Error("سرور شناسهٔ مأموریت را برنگرداند؛ اجرا متوقف شد.");
  const detail=await agentRequest("GET",null,"?task_id="+encodeURIComponent(taskId));
  const quote=detail.paid_quote||null;
  if(!quote||!quote.id||!Number.isFinite(Number(quote.estimated_credits))||Number(quote.estimated_credits)<=0){
   await agent();
   throw new Error("سرور برای این مأموریت برآورد پولی معتبر و قابل‌تأیید برنگرداند. هیچ تأیید پولی ارسال نشد. مأموریت در فهرست ذخیره شده؛ وضعیت آن را بررسی کن و تا روشن‌شدن وضعیت، مأموریت دیگری با همین درخواست نساز.");
  }
  const amount=Number(quote.estimated_credits);
  const expiry=quote.expires_at?new Date(quote.expires_at).toLocaleString("fa-IR"):"—";
  const approved=String(quote.status||"").toLowerCase()==="approved";
  if(!approved){
   const accepted=confirm("برآورد هزینهٔ مأموریت ایما اینتلیجنت\n\nهزینهٔ تخمینی کل: "+amount.toLocaleString("fa-IR")+" کردیت\nاعتبار تا: "+expiry+"\n\nبا تأیید تو، سرور اجازهٔ اجرای این مأموریت را دریافت می‌کند. بدون تأیید، اجرا نباید آغاز شود.\n\nتأیید و ادامه می‌دهی؟");
   if(!accepted){
    await agentDetails(taskId);
    toast("مأموریت بدون تأیید هزینه باقی ماند.");
    return;
   }
   await agentRequest("POST",{"task_id":taskId,"quote_id":quote.id},"?action=approve_paid_quote&task_id="+encodeURIComponent(taskId));
  }
  toast("برآورد تأیید شد؛ وضعیت اجرای مأموریت از سرور دریافت می‌شود.");
  await agentDetails(taskId);
 }catch(e){if(resultBox)resultBox.textContent=e.message||"آماده‌سازی مأموریت ناموفق بود."}
 finally{if(buttonEl){buttonEl.disabled=false;buttonEl.textContent="شروع مأموریت در ایما اینتلیجنت"}}
}
async function profile(){try{const d=await api("/v1/memory/profile"),p=d.profile||{};$("emaDisplayName").value=p.display_name||"";$("emaPhone").value=p.phone||"";$("emaAccountResult").textContent="اطلاعات حساب بارگیری شد."}catch(e){$("emaAccountResult").textContent=e.message}}
async function saveProfile(){try{const d=await api("/v1/memory/profile",{method:"PATCH",body:JSON.stringify({display_name:val("emaDisplayName"),phone:val("emaPhone")})});$("emaAccountResult").textContent=d.profile?"پروفایل ذخیره شد.":"پاسخ پروفایل خالی بود."}catch(e){$("emaAccountResult").textContent=e.message}}
async function adminDashboard(){
const box=$("emaAccountResult");box.textContent="در حال بارگیری پنل مدیریت امن…";
try{
 const [dash,settings,waiting]=await Promise.all([api("/v1/billing/admin/dashboard"),api("/v1/billing/admin/payment-settings"),api("/v1/billing/admin/orders")]);
 const s=dash.summary||{},providers=dash.provider_accounts||[],users=dash.users||[],orders=dash.orders||[];
 const stat=(label,value)=>'<div class="ema-admin-stat"><small>'+esc(label)+'</small><b>'+esc(String(value??0))+'</b></div>';
 let html='<div class="ema-admin-stats">'+stat("کل کاربران",Number(s.users_total||0).toLocaleString("fa-IR"))+stat("کاربران ویژه",Number(s.special_users_total||0).toLocaleString("fa-IR"))+stat("اشتراک فعال",Number(s.subscriptions_active||0).toLocaleString("fa-IR"))+stat("رسیدهای در انتظار",Number(s.receipts_waiting_count||0).toLocaleString("fa-IR"))+stat("درآمد تأییدشده",Number(s.paid_revenue_total_toman||0).toLocaleString("fa-IR")+" تومان")+stat("هزینه سرویس‌ها",Number(s.provider_cost_total_usd||0).toFixed(2)+" USD")+'</div>';
 html+='<h4>وضعیت سرویس‌های متصل</h4>';
 html+=providers.map(p=>'<div class="ema-record"><div><b>'+esc(p.provider)+'</b><small>'+esc(p.status)+' · بررسی '+new Date(p.checked_at||Date.now()).toLocaleString("fa-IR")+'</small></div><div><b>'+(p.balance_usd!=null?Number(p.balance_usd).toFixed(2)+" USD":p.balance_display?esc(p.balance_display):"—")+'</b><small>'+(p.usage_30d_usd!=null?"مصرف ۳۰ روز: "+Number(p.usage_30d_usd).toFixed(2)+" USD":"")+'</small></div></div>').join("")||'<p class="hint">وضعیت سرویس‌ها دریافت نشد.</p>';
 const set=settings.settings||{};
 html+='<h4>تنظیم خرید و شارژ کردیت</h4><div class="ema-admin-settings"><label class="ema-field"><span>نرخ کردیت به ازای هر تومان</span><input id="emaAdminCreditsRate" type="number" min="0.000001" step="0.01" value="'+Number(set.credits_per_toman||0)+'"></label><label class="ema-field"><span>دستورالعمل پرداخت برای کاربران</span><textarea id="emaAdminPaymentInstructions" rows="4">'+esc(set.instructions||"")+'</textarea></label><button class="btn" type="button" onclick="emaSaveAdminBillingSettings()">ذخیره تنظیمات خرید</button></div>';
 html+='<h4>رسیدهای منتظر بررسی</h4>';
 html+=(waiting.orders||[]).map(o=>'<div class="ema-record"><div><b>'+Number(o.amount_toman||0).toLocaleString("fa-IR")+' تومان</b><small>'+esc(o.order_type)+' · '+esc(o.user_id)+' · '+new Date(o.created_at).toLocaleString("fa-IR")+'</small></div><span><button class="btn small" onclick="emaReviewOrder(\''+o.id+'\',\'approve\')">تأیید</button><button class="btn secondary small" onclick="emaReviewOrder(\''+o.id+'\',\'reject\')">رد</button></span></div>').join("")||'<p class="hint">رسید در انتظار بررسی وجود ندارد.</p>';
 html+='<h4>کاربران اخیر</h4>';
 html+=users.slice(0,20).map(u=>'<div class="ema-record"><div><b>'+esc(u.display_name||u.email||"کاربر")+'</b><small>'+esc(u.email||"بدون ایمیل")+' · '+esc(u.account_type_label||"کاربر عادی")+'</small></div><div><b>'+Number(u.balance_credits||0).toLocaleString("fa-IR")+' کردیت</b><small>'+Number(u.total_paid_toman||0).toLocaleString("fa-IR")+' تومان پرداخت‌شده</small></div></div>').join("")||'<p class="hint">کاربری ثبت نشده است.</p>';
 html+='<h4>رویدادهای مدیریتی اخیر</h4>';
 html+=(dash.recent_audit||[]).slice(0,12).map(x=>'<div class="ema-record"><div><b>'+esc(x.action)+'</b><small>'+new Date(x.created_at).toLocaleString("fa-IR")+'</small></div></div>').join("")||'<p class="hint">رویداد مدیریتی ثبت نشده است.</p>';
 box.innerHTML=html;window.emaAdminSnapshot=dash;
}catch(e){box.textContent="دسترسی مدیریت یا بارگیری داشبورد ناموفق بود: "+e.message}
}
async function saveAdminBillingSettings(){const creditsPerToman=Number(val("emaAdminCreditsRate")),instructions=val("emaAdminPaymentInstructions");if(!(creditsPerToman>0)||instructions.length<10)return toast("نرخ تبدیل مثبت و دستورالعمل پرداخت کامل را وارد کن.");try{await api("/v1/billing/admin/payment-settings",{method:"PATCH",body:JSON.stringify({creditsPerToman,instructions})});toast("تنظیمات خرید و شارژ ذخیره شد.");await adminDashboard()}catch(e){toast("ذخیره تنظیمات ناموفق بود: "+e.message)}}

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
if(active==="adminbilling")return adminDashboard();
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
window.emaSaveAdminBillingSettings=saveAdminBillingSettings;
window.emaAgentDetails=agentDetails;
window.emaAgentRefresh=agent;
})();
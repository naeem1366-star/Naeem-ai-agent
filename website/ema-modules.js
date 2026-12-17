(() => {
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const defs={
music:["گوش دادن به موسیقی","جست‌وجوی آهنگ و هنرمند و شنیدن پیش‌نمایش‌های مجاز از کاتالوگ iTunes.","نام آهنگ، هنرمند یا آلبوم","نتایج جست‌وجو و پیش‌نمایش"],
thinkroom:["اتاق فکر","جست‌وجوی منابع وب، تحلیل چندجانبه، نقد فرض‌ها و تبدیل ایده به برنامه اجرایی","ایده یا مسئله","تحلیل، برنامه اجرایی و منابع مرتبط"],
appbuilder:["ساخت اپلیکیشن","طراحی نیازمندی، نقشه صفحات، مدل داده و معماری اولیه اپلیکیشن","شرح اپلیکیشن و کاربران هدف","سند محصول و فنی؛ نه انتشار خودکار اپ"],
semantic:["جست‌وجوی معنایی","تحلیل مفهومی پرسش و استخراج مفاهیم مرتبط؛ بدون ادعای اتصال به ایندکس اختصاصی","عبارت یا پرسش معنایی","پاسخ مفهومی و مفاهیم مرتبط"],
safety:["بررسی ایمنی محتوا","بررسی ریسک، حریم خصوصی، فریب، امنیت و پیشنهاد اصلاح","متن مورد بررسی","گزارش ریسک"],
markets:["نبض بازار","دریافت قیمت و تغییر ۲۴ساعته رمزارزهای منتخب از منبع عمومی؛ پوشش سایر بازارها در حال تکمیل است","نماد رمزارز مانند BTC یا ETH","قیمت، تغییر ۲۴ساعته، سقف و کف و حجم معاملات"],
instagram:["تحلیل اینستاگرام","تحلیل دستی آمار پیج؛ اتصال رسمی Meta هنوز برقرار نیست","نام حساب و آمار پیج","نرخ تعامل و پیشنهاد رشد"],
dna:["DNA من","ثبت علایق، مهارت‌ها و هدف‌ها با کنترل خود کاربر","علایق، مهارت‌ها، هدف‌ها و ترجیحات","پروفایل شخصی"],
planner:["نوت‌بوک و برنامه‌ریز","ثبت کار، موعد و اولویت؛ اعلان مرورگر با اجازه کاربر","عنوان کار، تاریخ و ساعت و اولویت","فهرست کارها"],
future:["آزمایشگاه آینده","۱۲ تمرین فکری برای نقد، خلاقیت و تصمیم‌گیری","تمرین و مسئله","خروجی تمرین"],
productlens:["Real Price؛ لنز محصول","شناسایی محصول از تصویر با درگاه امن بینایی","عکس واضح محصول","مشخصات شناسایی‌شده؛ مقایسه فروشگاه‌ها نیازمند اتصال جداگانه"],
pccontrol:["اتصال به کامپیوتر","آماده‌سازی تنظیم Desktop Bridge؛ اجرای فرمان از وب هنوز فعال نیست","آدرس Bridge و نام رایانه","تنظیمات اتصال"],
podcast:["پادکست","ذخیره فید RSS و بازکردن آن؛ پخش داخلی به CORS وابسته است","نام پادکست و نشانی RSS","فهرست پادکست‌ها"],
professionalvideo:["ساخت ویدیوی پیشرفته","تولید واقعی ویدئو با انتخاب مدل زنده از کاتالوگ؛ مدل‌های رایگان و پولی طبق دسترسی ارائه‌دهنده","شرح صحنه، سبک، نسبت تصویر و مدت","پرامپت تولید"],
freevideo:["ساخت ویدیوی رایگان مبتدی","فقط مدل‌های رایگان قابل‌استفاده Experiential؛ نمایش فقط در صورت وجود سهمیه و مدل رایگان فعال","شرح ویدئو و نسبت تصویر","پرامپت تولید"],
video:["استودیو ایما؛ تدوین ویدئو","انتخاب و پیش‌نمایش کلیپ‌ها؛ ترکیب و خروجی MP4 چندکلیپی هنوز فعال نیست","فایل‌های ویدئویی","پیش‌نمایش کلیپ‌ها"],
musiccreation:["ساخت موسیقی با هوش مصنوعی","ساخت موسیقی از طریق کاتالوگ زنده مدل‌های NetArz؛ هزینه مدل پولی از کیف پول EMA بررسی می‌شود","سبک، حس، سازها و تمپو","پرامپت موسیقی"],
live:["مکالمه زنده","دیکته پیام با میکروفون و ارسال به گفت‌وگو؛ تماس زنده دوطرفه هنوز فعال نیست","متن یا گفتار برای ارسال","گفت‌وگو"],
stt:["تبدیل گفتار به متن","تشخیص گفتار در مرورگرهای پشتیبانی‌شده","صدای گفتاری","متن پیاده‌سازی‌شده"],
tts:["تبدیل متن به گفتار","خواندن متن با صدای مرورگر","متن برای خواندن","پخش گفتار"],
voicechanger:["تغییر و پردازش صدا","تبدیل فایل صوتی با مدل‌های مجاز گیسو؛ هزینه و اعتبار پیش از اجرا بررسی می‌شود","نوع تغییر صدا","وضعیت سرویس"],
medication:["یادآور دارو","ثبت برنامه مصرف؛ اعلان وب به اجازه مرورگر و فعال بودن آن وابسته است","نام دارو، مقدار و ساعت مصرف","برنامه یادآوری"],
sport:["باشگاه ورزش","ثبت تمرین و سابقه فعالیت","نوع فعالیت، مدت، مسافت و شرح","گزارش تمرین"],
travel:["سفر و هم‌سفرها","ثبت مقصد، تاریخ، همراهان و بودجه و ساخت برنامه اولیه","مقصد، تاریخ، همراهان و بودجه","برنامه سفر"],
trail:["Naeem Trail؛ طبیعت‌گردی","ثبت مسیر GPS در زمان باز بودن صفحه و ذخیره نقاط مسیر؛ GPS پس‌زمینه و نقشه آفلاین هنوز در وب فعال نیست","مبدأ، مقصد و نقاط توقف","مسیر ضبط‌شده، تعداد نقاط و مسافت تقریبی"],
journal:["روزنگار من","ثبت رویداد و یادداشت روزانه به ترتیب زمان","عنوان و شرح اتفاق","روزنگار"],
emasocial:["شبکه اجتماعی EMA","ساخت پروفایل همکاری؛ تطبیق واقعی نیازمند پایگاه کاربران و رضایت دوطرفه است","مهارت‌ها، علایق و هدف ارتباط","پروفایل همکاری"],
wrapped:["روایت هفته و ماه","گزارش از داده‌های ثبت‌شده؛ داده‌های ناموجود حدس زده نمی‌شوند","بازه گزارش","خلاصه عملکرد"],
news:["اخبار مهم","جست‌وجوی وب برای خبرهای موضوعی همراه لینک منبع و امکان خلاصه‌سازی","موضوع و بازه زمانی","نتایج جست‌وجو و خلاصه منابع"]
};
const ai=new Set(["thinkroom","appbuilder","semantic","safety","markets","instagram","future","news","travel","sport","journal","emasocial","wrapped","musiccreation","professionalvideo","freevideo"]);
const prompts={
thinkroom:"ایده را از منظر فرصت، ریسک، کاربر، اجرا، هزینه و دیدگاه مخالف بررسی کن. فرض‌ها را جدا کن و در پایان تصمیم پیشنهادی، جایگزین و برنامه ۵ مرحله‌ای بده.",
appbuilder:"سند محصول و فنی کامل آماده کن: مسئله، کاربران، سناریوها، نقشه صفحات، جزئیات صفحات، مدل داده، API، امنیت، MVP، تست‌ها و انتشار. ادعای ساخت یا انتشار واقعی نکن.",
semantic:"پرسش را مفهومی تحلیل کن و مفاهیم مرتبط را استخراج کن. اگر پایگاه داده یا منبع بیرونی متصل نیست، صریح اعلام کن.",
safety:"متن را از نظر حریم خصوصی، فریب، کلاهبرداری، خشونت، خودآسیبی، نفرت‌پراکنی و ریسک قانونی بررسی کن. شدت، دلیل و اصلاح پیشنهادی را جدا بنویس.",
markets:"داده‌های قیمت دریافت‌شده را با ذکر منبع و زمان تحلیل کن. تغییرات گذشته را پیش‌بینی قطعی تلقی نکن و توصیه قطعی خرید یا فروش نده.",
instagram:"از اعداد ورودی نرخ تعامل تقریبی را محاسبه کن؛ محدودیت داده را توضیح بده و پیشنهاد رشد بده. ادعای اتصال به Meta نکن.",
future:"تمرین فکری را اجرا کن: فرضیه‌ها، پرسش‌های کلیدی، سناریوها، خطاهای شناختی، ریسک و اقدام کوچک.",
news:"نتایج جست‌وجوی وب را با تفکیک واقعیت، ادعا و ابهام خلاصه کن. لینک‌ها و محدودیت اعتبار منابع را حفظ کن.",
travel:"برنامه اولیه روزبه‌روز، چک‌لیست و دسته‌های هزینه را بساز. قیمت، ساعت باز بودن یا رزرو را حدس نزن.",
sport:"تمرین را مرتب کن و حجم تمرین و نکات عمومی را توضیح بده. کالری یا داده پزشکی را بدون داده کافی قطعی نگو.",
journal:"یادداشت را بدون افزودن واقعیت یا احساس نگفته، مرتب و خوانا کن.",
emasocial:"از روی پروفایل، حوزه‌های مکمل همکاری، پرسش شروع گفتگو و نشانه‌های سازگاری پیشنهاد بده. افراد واقعی یا تطبیق کاربران را جعل نکن.",
wrapped:"فقط داده‌های ارائه‌شده را جمع‌بندی کن؛ موارد خالی را خالی اعلام کن و فعالیت حدس نزن.",
musiccreation:"شرح را به پرامپت حرفه‌ای موسیقی تبدیل کن: سبک، تمپو، سازها، ساختار، حس و کیفیت میکس.",
professionalvideo:"شرح را به پرامپت ویدیویی تبدیل کن: سوژه، حرکت، قاب، لنز، نور، محیط، تداوم، زمان‌بندی و صدا. فایل تولیدشده ادعا نکن.",
freevideo:"شرح را به پرامپت ویدیویی ساده تبدیل کن؛ فایل تولیدشده ادعا نکن."
};
let active="",data={},loaded=false,recognition=null,productMarket="iran",productResults={iran:[],global:[]},productInfo=null,journalEditingId=null,mediaModelCache={video:[],music:[],audio_sts:[]},trailWatchId=null,trailCurrentPoints=[],trailStartedAt=null;
const localKey="ema_web_workspace_backup";
async function load(){if(loaded)return;try{const r=await emaRequest("/v1/workspace/data");data=r.data||{};window.emaWorkspaceSync=r.syncEnabled===false?"همگام‌سازی خاموش است":"از حساب EMA بارگیری شد";}catch(e){try{data=JSON.parse(localStorage.getItem(localKey)||"{}")}catch{data={}}window.emaWorkspaceSync="ذخیره محلی؛ همگام‌سازی ناموفق: "+e.message}loaded=true;}
async function sync(){try{await emaRequest("/v1/workspace/data",{method:"PUT",body:JSON.stringify({data})});window.emaWorkspaceSync="همگام‌سازی ابری انجام شد";return true}catch(e){try{localStorage.setItem(localKey,JSON.stringify(data))}catch{}window.emaWorkspaceSync="فقط پشتیبان محلی؛ خطای همگام‌سازی: "+e.message;return false}}
function records(id){return Array.isArray(data[id])?data[id]:[]}
function val(id){return $(id)?.value?.trim()||""}
function input(label,id,placeholder,type){return '<label class="ema-field"><span>'+esc(label)+'</span><input id="'+id+'" type="'+(type||"text")+'" placeholder="'+esc(placeholder||"")+'"></label>'}
function area(label,id,placeholder){return '<label class="ema-field"><span>'+esc(label)+'</span><textarea id="'+id+'" rows="5" placeholder="'+esc(placeholder||"")+'"></textarea></label>'}
function select(label,id,opts){return '<label class="ema-field"><span>'+esc(label)+'</span><select id="'+id+'">'+opts.map(x=>'<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>').join("")+'</select></label>'}
function form(id){
switch(id){
case "music":return input("نام آهنگ یا هنرمند","emaMusicQuery","مثلاً Coldplay یا نام آهنگ");
case "thinkroom":case "semantic":case "safety":return area("ورودی","emaInput","ایده، پرسش یا متن را با جزئیات بنویس…");
case "appbuilder":return area("ایده اپلیکیشن","emaInput","چه مشکلی را برای چه کسانی حل می‌کند؟") + select("پلتفرم","emaPlatform",[["android","اندروید"],["web","وب"],["both","اندروید و وب"]])+area("امکانات ضروری","emaFeatures","هر امکان در یک خط…");
case "markets":return input("نماد دارایی","emaAsset","BTC، ETH، طلا…")+area("داده قیمت و بازار","emaInput","قیمت و تغییرات در صورت دسترسی…")+select("افق","emaHorizon",[["day","کوتاه‌مدت"],["week","میان‌مدت"],["long","بلندمدت"]]);
case "instagram":return input("نام حساب","emaAccount","@username")+input("دنبال‌کننده","emaFollowers","عدد","number")+input("بازدید میانگین","emaViews","عدد","number")+input("لایک میانگین","emaLikes","عدد","number")+input("کامنت میانگین","emaComments","عدد","number")+input("بازه","emaPeriod","مثلاً ۳۰ روز");
case "dna":return area("علایق","emaInterests","علایق مهم…")+area("مهارت‌ها","emaSkills","مهارت‌ها…")+area("هدف‌ها","emaGoals","هدف‌ها…")+area("ترجیحات","emaPrefs","ترجیحات ارتباط و همکاری…");
case "planner":return input("عنوان کار","emaTitle","عنوان")+input("موعد","emaDue","","datetime-local")+select("اولویت","emaPriority",[["low","کم"],["normal","معمولی"],["high","زیاد"]])+area("توضیحات","emaNotes","جزئیات…");
case "future":return select("تمرین","emaExperiment",[["premortem","پیش‌مرگ پروژه"],["inversion","تفکر معکوس"],["first-principles","اصول اولیه"],["second-order","پیامدهای مرتبه دوم"],["scenario","سناریونویسی"],["red-team","تیم قرمز"],["opportunity","کشف فرصت"],["decision","تصمیم‌گیری"],["creative","ترکیب خلاقانه"],["assumption","آزمون فرضیه"],["risk","نقشه ریسک"],["vision","چشم‌انداز ده‌ساله"]])+area("مسئله","emaInput","موضوع را شرح بده…");
case "productlens":return '<label class="ema-field"><span>تصویر محصول</span><input id="emaProductImage" type="file" accept="image/*"></label><div id="emaProductPreview" class="ema-preview"></div>';
case "pccontrol":return input("نشانی Desktop Bridge","emaBridgeUrl","http://192.168.1.x:PORT")+input("نام رایانه","emaPcName","کامپیوتر شخصی");
case "podcast":return input("جست‌وجوی نام پادکست","emaTitle","نام پادکست یا موضوع")+input("نشانی RSS (اختیاری)","emaRss","https://example.com/feed.xml","url")+'<p class="hint">می‌توانی در کاتالوگ عمومی جست‌وجو کنی یا فید RSS خودت را ذخیره کنی.</p><div id="emaPodcastResults" class="ema-preview"></div>';
case "professionalvideo":case "freevideo":return select("مدل تولید ویدئو","emaMediaModel",[["","در حال دریافت مدل‌ها…"]])+area("شرح ویدئو","emaInput","صحنه، حرکت دوربین، نور و سوژه…")+select("نسبت تصویر","emaRatio",[["9:16","عمودی 9:16"],["16:9","افقی 16:9"],["1:1","مربع"]])+select("مدت","emaDuration",[["5","۵ ثانیه"],["8","۸ ثانیه"],["10","۱۰ ثانیه"]])+'<label class="ema-field"><span>تصویر آغازین (اختیاری)</span><input id="emaVideoImage" type="file" accept="image/jpeg,image/png,image/webp"></label>';
case "video":return '<label class="ema-field"><span>فایل‌های ویدئویی</span><input id="emaVideoFiles" type="file" accept="video/*" multiple></label><div id="emaVideoList" class="ema-preview"></div>';
case "musiccreation":return select("مدل ساخت موسیقی","emaMediaModel",[["","در حال دریافت مدل‌ها…"]])+area("شرح موسیقی","emaInput","سبک، حس، ساز، تمپو و کاربرد…")+select("حال‌وهوا","emaMood",[["cinematic","سینمایی"],["calm","آرام"],["energetic","انرژی‌بخش"],["ambient","امبینت"],["pop","پاپ"]])+select("مدت خروجی","emaMusicSeconds",[["30","۳۰ ثانیه"],["60","۶۰ ثانیه"],["120","۱۲۰ ثانیه"]]);
case "live":return '<p class="hint">مکالمه صوتی مرورگر با تشخیص گفتار و خواندن پاسخ؛ برای کارکرد باید این صفحه باز بماند.</p><div class="ema-form-actions"><button class="btn" type="button" onclick="emaLiveVoiceStart()">شروع مکالمه صوتی</button><button class="btn secondary" type="button" onclick="emaLiveVoiceStop()">توقف مکالمه</button></div><div id="emaLiveStatus" class="hint">آماده شروع</div>'+area("متن گفتار و پاسخ‌ها","emaInput","گفت‌وگو اینجا نمایش داده می‌شود…");
case "stt":return '<button class="btn" type="button" onclick="emaStartSpeech()">شروع تشخیص گفتار</button><button class="btn secondary" type="button" onclick="emaStopSpeech()">توقف</button>'+area("متن تشخیص داده‌شده","emaInput","متن…");
case "tts":return area("متن برای خواندن","emaInput","متن فارسی یا انگلیسی…");
case "voicechanger":return '<label class="ema-field"><span>فایل صوتی (MP3، WAV یا M4A)</span><input id="emaVoiceFile" type="file" accept="audio/*"></label>'+select("مدل تغییر صدا","emaMediaModel",[["","در حال دریافت مدل‌ها…"]])+input("شناسه صدای خروجی","emaVoicePreset","مثلاً george")+'<label class="ema-field"><span><input id="emaDenoise" type="checkbox"> کاهش نویز پس‌زمینه</span></label>';
case "medication":return input("نام دارو","emaTitle","نام دارو")+input("مقدار یا دوز","emaDose","طبق نسخه")+input("ساعت","emaTime","08:00","time")+input("تاریخ شروع","emaStartDate","","date")+input("تاریخ پایان","emaEndDate","","date")+area("یادداشت","emaNotes","توضیحات");
case "sport":return select("فعالیت","emaActivity",[["gym","باشگاه"],["walking","پیاده‌روی"],["running","دویدن"],["cycling","دوچرخه‌سواری"],["swimming","شنا"],["other","سایر"]])+input("مدت (دقیقه)","emaDuration","45","number")+input("مسافت (کیلومتر)","emaDistance","اختیاری","number")+area("شرح تمرین","emaNotes","ست‌ها، تکرارها و توضیحات…");
case "travel":return input("مقصد","emaDestination","شهر یا کشور")+input("تاریخ رفت","emaStartDate","","date")+input("تاریخ برگشت","emaEndDate","","date")+input("همراهان","emaCompanions","تعداد","number")+input("بودجه (تومان)","emaBudget","اختیاری","number")+area("جزئیات","emaNotes","علایق و خواسته‌ها…");
case "trail":return input("نام مسیر","emaTitle","مثلاً دراک تا باباکوهی")+input("مبدأ","emaOrigin","نقطه شروع")+input("مقصد","emaDestination","نقطه پایان")+area("نقاط توقف و نکات ایمنی","emaNotes","نقاط توقف، آب، سختی مسیر…")+'<div class="ema-form-actions"><button class="btn" type="button" onclick="emaTrailStart()">شروع ضبط مسیر</button><button class="btn secondary" type="button" onclick="emaTrailStop()">توقف و ذخیره مسیر</button><button class="btn secondary" type="button" onclick="emaGetLocation()">دریافت موقعیت فعلی</button></div><div id="emaTrailStatus" class="hint">ضبط مسیر فقط تا وقتی این صفحه باز و فعال است ادامه دارد.</div><div id="emaLocationResult" class="hint"></div>';
case "journal":return input("عنوان","emaTitle","عنوان اتفاق")+select("دسته‌بندی","emaJournalCategory",[["روزمره","روزمره"],["کار","کار"],["ورزش","ورزش"],["تغذیه","تغذیه"],["خواب و استراحت","خواب و استراحت"],["یادگیری","یادگیری"],["ارتباط انسانی","ارتباط انسانی"],["هنر و خلاقیت","هنر و خلاقیت"],["مالی و خرید","مالی و خرید"],["سفر و طبیعت","سفر و طبیعت"],["ذهن‌آگاهی","ذهن‌آگاهی"],["سایر","سایر"]])+input("تاریخ و ساعت رویداد","emaJournalDate",new Date().toISOString().slice(0,16),"datetime-local")+area("شرح","emaInput","امروز چه اتفاقی افتاد؟")+select("حال و هوا","emaMood",[["great","عالی"],["good","خوب"],["neutral","معمولی"],["hard","سخت"],["sad","غمگین"]]);
case "emasocial":return input("نام نمایشی","emaName","نام")+input("عنوان حرفه‌ای","emaHeadline","مثلاً طراح محصول")+input("شهر","emaCity","شهر محل فعالیت")+area("معرفی کوتاه","emaBio","درباره خودت…")+area("مهارت‌ها","emaSkills","هر مهارت در یک خط…")+area("علایق","emaInterests","هر علاقه در یک خط…")+area("هدف‌ها","emaGoals","دوستی، یادگیری، همکاری…")+area("تجربه","emaExperience","خلاصه تجربه کاری…")+area("روش‌های همکاری","emaModes","حضوری، دورکاری، پروژه‌ای…")+select("آمادگی","emaAvailability",[["not_set","تعیین نشده"],["open","آماده همکاری"],["limited","محدود"],["learning","یادگیری"],["busy","مشغول"],["unavailable","فعلاً در دسترس نیست"]])+select("نمایش پروفایل","emaVisibility",[["private","خصوصی"],["connections","فقط ارتباط‌ها"],["public","عمومی"]])+'<div class="ema-consents"><label><input id="emaConsentProfile" type="checkbox"> رضایت پردازش پروفایل</label><label><input id="emaConsentSemantic" type="checkbox"> رضایت تطبیق معنایی</label><label><input id="emaConsentAI" type="checkbox"> رضایت تطبیق هوشمند</label><label><input id="emaDiscoverable" type="checkbox"> قابل‌کشف شدن پروفایل</label></div><p class="hint">قابل‌کشف شدن فقط با نمایش عمومی و تأیید جداگانه هر سه رضایت ممکن است.</p>';
case "wrapped":return select("بازه","emaPeriod",[["week","هفت روز اخیر"],["month","ماه جاری"]])+area("یادداشت","emaNotes","توضیحات تکمیلی…");
case "news":return input("موضوع","emaTopic","مثلاً فناوری")+select("بازه زمانی","emaPeriod",[["today","امروز"],["week","هفته اخیر"],["month","ماه اخیر"]])+area("متن یا لینک منبع","emaInput","در صورت وجود…");
default:return area("ورودی","emaInput","اطلاعات موردنیاز…");
}}
function render(){
const root=$("emaToolContent");if(!root)return;
const d=defs[active]||[active,"ابزار EMA","ورودی","نتیجه"];
let html='<div class="ema-tool-head"><div><div class="tag">EMA · PERSONAL WORKSPACE</div><h2>'+esc(d[0])+'</h2><p>'+esc(d[1])+'</p></div><span class="ema-sync" id="emaSyncStatus">'+esc(window.emaWorkspaceSync||"")+'</span></div>';
html+='<div class="ema-tool-layout"><section class="card ema-tool-form"><div class="ema-section-title">اطلاعات و ورودی</div>'+form(active)+'<div class="ema-form-actions"><button class="btn" type="button" onclick="emaRunTool()">'+esc(buttonLabel(active))+'</button><button class="btn secondary" type="button" onclick="emaSaveTool()">ذخیره</button></div><p class="hint ema-platform-note">'+esc(note(active))+'</p></section><section class="card ema-tool-result"><div class="ema-section-title">'+esc(d[3])+'</div><div id="emaToolResult" class="ema-result-body"><div class="ema-empty">برای شروع اطلاعات را وارد کن.</div></div></section></div>';
html+='<section class="card ema-tool-history"><div class="ema-section-title">سوابق ذخیره‌شده</div><div id="emaToolRecords">'+list(active)+'</div></section>';
root.innerHTML=html;
if(active==="emasocial")loadSocial();
if(active==="professionalvideo")loadMediaModels("video");
if(active==="freevideo")loadMediaModels("video",true);
if(active==="musiccreation")loadMediaModels("music");
if(active==="voicechanger")loadMediaModels("audio_sts");
if(active==="productlens")$("emaProductImage").addEventListener("change",previewProduct);
if(active==="video")$("emaVideoFiles").addEventListener("change",previewVideos);
}
function buttonLabel(id){return ({productlens:"شناسایی محصول",podcast:"ذخیره فید",planner:"ثبت برنامه",medication:"ثبت یادآور",sport:"ثبت تمرین",travel:"ساخت برنامه سفر",trail:"ذخیره مسیر",journal:"ثبت روزنگار",dna:"ذخیره پروفایل",emasocial:"ذخیره پروفایل",wrapped:"ساخت گزارش",markets:"دریافت قیمت‌های بازار",news:"جست‌وجوی خبرها",pccontrol:"ذخیره تنظیم اتصال",stt:"شروع تشخیص گفتار",tts:"پخش متن",live:"شروع مکالمه صوتی",video:"بررسی کلیپ‌ها",professionalvideo:"ساخت ویدئو",freevideo:"ساخت ویدئو",musiccreation:"ساخت موسیقی",voicechanger:"تغییر صدا"})[id]||"اجرای ابزار"}
function note(id){if(id==="planner"||id==="medication")return "یادآوری وب فقط وقتی سایت باز و فعال باشد اجرا می‌شود؛ برای اعلان قابل اتکا در پس‌زمینه، نسخه اندروید را استفاده کن.";if(["professionalvideo","freevideo"].includes(id))return "تولید ویدئو از کاتالوگ مدل‌های مجاز؛ مدل رایگان فقط در صورت نمایش در فهرست و سهمیه فعال، و مدل پولی با تأیید هزینه کیف پول اجرا می‌شود.";if(id==="musiccreation")return "مدل‌های ساخت موسیقی از کاتالوگ زنده NetArz دریافت می‌شوند؛ اجرای مدل پولی ممکن است از کیف پول EMA اعتبار کم کند.";if(id==="voicechanger")return "تغییر صدا از مدل‌های مجاز گیسو استفاده می‌کند و پیش از اجرا هزینه از کیف پول EMA بررسی می‌شود.";if(["live","pccontrol","video"].includes(id))return "این قابلیت هنوز محدودیت‌های نسخه وب را دارد.";if(id==="markets")return "قیمت رمزارزها از منبع عمومی دریافت می‌شود؛ پوشش همه دارایی‌ها و داده‌های بازار ایران هنوز کامل نیست. این داده‌ها توصیه سرمایه‌گذاری نیستند.";if(id==="news")return "خبرها از جست‌وجوی وب و همراه لینک منبع دریافت می‌شوند؛ این ابزار هنوز فید خبری دائمی و اعلان پس‌زمینه ندارد.";if(["semantic","instagram"].includes(id))return "اتصال ایندکس معنایی اختصاصی یا حساب رسمی Meta هنوز فعال نیست؛ ورودی و محدودیت داده را بررسی کن.";return "اطلاعات در فضای شخصی حساب EMA ذخیره می‌شود؛ وضعیت همگام‌سازی بالای صفحه نمایش داده می‌شود."}
function list(id){const a=records(id);if(!a.length)return '<div class="ema-empty">هنوز موردی ثبت نشده است.</div>';return '<div class="ema-records">'+a.map(r=>'<article class="ema-record"><div><b>'+esc(r.title||r.name||r.text||r.destination||"ثبت جدید")+'</b><small>'+esc(r.detail||r.description||r.due||r.createdAt||"")+'</small><small>'+new Date(r.createdAt||Date.now()).toLocaleString("fa-IR")+'</small></div><button class="btn secondary small" onclick="emaDeleteRecord(\''+id+'\',\''+r.id+'\')">حذف</button></article>').join("")+'</div>'}
async function add(id,obj){data[id]=[{id:crypto.randomUUID(),createdAt:new Date().toISOString(),...obj},...records(id)].slice(0,500);const ok=await sync();render();if(typeof toast==="function")toast(ok?"در فضای شخصی EMA ذخیره شد.":"پشتیبان محلی ذخیره شد؛ همگام‌سازی ابری ناموفق بود.")}
async function del(id,rid){data[id]=records(id).filter(x=>x.id!==rid);await sync();render()}
function editJournal(id){const r=records("journal").find(x=>x.id===id);if(!r)return;journalEditingId=id;const set=(k,v)=>{const e=$(k);if(e)e.value=v||""};set("emaTitle",r.title);set("emaJournalCategory",r.category||"روزمره");set("emaInput",r.text||r.detail);set("emaMood",r.mood||"neutral");set("emaJournalDate",new Date(r.occurredAt||r.createdAt||Date.now()).toISOString().slice(0,16));const b=document.querySelector(".ema-form-actions .btn");if(b)b.textContent="به‌روزرسانی";document.querySelector(".ema-tool-form")?.scrollIntoView({behavior:"smooth",block:"start"});$("emaToolResult").textContent="رویداد برای ویرایش بارگذاری شد."}
async function ask(prompt){const d=await emaRequest("/v1/chat/completions",{method:"POST",body:JSON.stringify({provider:"auto",messages:[{role:"system",content:"تو دستیار تخصصی EMA هستی. فارسی دقیق و ساختاریافته پاسخ بده. واقعیت و فرض را جدا کن. هیچ اقدام یا داده زنده‌ای را که انجام نشده ادعا نکن."},{role:"user",content:prompt}],temperature:.35,max_tokens:1600})});return d.choices?.[0]?.message?.content||"پاسخی دریافت نشد."}
async function result(text){const box=$("emaToolResult");box.textContent=text;const b=document.createElement("button");b.className="btn secondary small";b.textContent="کپی نتیجه";b.onclick=()=>navigator.clipboard?.writeText(text).then(()=>toast("کپی شد."));box.appendChild(document.createElement("br"));box.appendChild(b)}
function buildPrompt(id){
const v=k=>val(k);
const map={
thinkroom:v("emaInput"),
appbuilder:"ایده: "+v("emaInput")+"\nپلتفرم: "+v("emaPlatform")+"\nامکانات: "+v("emaFeatures"),
semantic:v("emaInput"),safety:v("emaInput"),
markets:"دارایی: "+v("emaAsset")+"\nداده: "+v("emaInput")+"\nافق: "+v("emaHorizon"),
instagram:"حساب: "+v("emaAccount")+"\nفالوئر: "+v("emaFollowers")+"\nبازدید: "+v("emaViews")+"\nلایک: "+v("emaLikes")+"\nکامنت: "+v("emaComments")+"\nبازه: "+v("emaPeriod"),
future:"تمرین: "+v("emaExperiment")+"\nموضوع: "+v("emaInput"),
news:"موضوع: "+v("emaTopic")+"\nبازه: "+v("emaPeriod")+"\nمنبع: "+v("emaInput"),
musiccreation:"شرح: "+v("emaInput")+"\nحال‌وهوا: "+v("emaMood"),
professionalvideo:"شرح: "+v("emaInput")+"\nنسبت: "+v("emaRatio")+"\nمدت: "+v("emaDuration"),
freevideo:"شرح: "+v("emaInput")+"\nنسبت: "+v("emaRatio"),
travel:"مقصد: "+v("emaDestination")+"\nرفت: "+v("emaStartDate")+"\nبرگشت: "+v("emaEndDate")+"\nهمراهان: "+v("emaCompanions")+"\nبودجه: "+v("emaBudget")+"\nجزئیات: "+v("emaNotes"),
sport:"فعالیت: "+v("emaActivity")+"\nمدت: "+v("emaDuration")+"\nمسافت: "+v("emaDistance")+"\nشرح: "+v("emaNotes"),
journal:"عنوان: "+v("emaTitle")+"\nشرح: "+v("emaInput")+"\nحال: "+v("emaMood"),
emasocial:"نام: "+v("emaName")+"\nمهارت: "+v("emaSkills")+"\nعلایق: "+v("emaInterests")+"\nهدف: "+v("emaGoals")
};
return map[id]||v("emaInput");
}
function collect(id){
const v=k=>val(k),o={};
if(id==="planner"){o.title=v("emaTitle");o.due=v("emaDue");o.priority=v("emaPriority");o.detail=v("emaNotes");if(!o.title||!o.due)return null}
if(id==="medication"){o.title=v("emaTitle");o.dose=v("emaDose");o.time=v("emaTime");o.start=v("emaStartDate");o.end=v("emaEndDate");o.detail=v("emaNotes");if(!o.title||!o.time)return null}
if(id==="sport"){o.title=v("emaActivity");o.duration=Number(v("emaDuration")||0);o.distance=Number(v("emaDistance")||0);o.detail=v("emaNotes");if(!o.duration&&!o.detail)return null}
if(id==="travel"){o.title=v("emaDestination");o.destination=v("emaDestination");o.start=v("emaStartDate");o.end=v("emaEndDate");o.companions=Number(v("emaCompanions")||0);o.budget=Number(v("emaBudget")||0);o.detail=v("emaNotes");if(!o.destination)return null}
if(id==="trail"){o.title=v("emaTitle");o.origin=v("emaOrigin");o.destination=v("emaDestination");o.detail=v("emaNotes");if(!o.title)return null}
if(id==="journal"){o.title=v("emaTitle");o.category=v("emaJournalCategory")||"روزمره";o.text=v("emaInput");o.mood=v("emaMood");o.occurredAt=v("emaJournalDate")?new Date(v("emaJournalDate")).toISOString():new Date().toISOString();o.detail=o.text;if(!o.title||!o.text)return null}
if(id==="dna"){o.title="DNA من";o.interests=v("emaInterests");o.skills=v("emaSkills");o.goals=v("emaGoals");o.preferences=v("emaPrefs");o.detail="پروفایل ثبت‌شده با ورودی مستقیم کاربر";if(!o.interests&&!o.skills&&!o.goals)return null}
if(id==="emasocial"){o.title=v("emaName")||"پروفایل اجتماعی";o.skills=v("emaSkills");o.interests=v("emaInterests");o.goals=v("emaGoals");o.availability=v("emaAvailability");o.detail="هنوز در شبکه کاربران منتشر نشده است.";if(!o.skills&&!o.interests)return null}
if(id==="pccontrol"){o.title=v("emaPcName")||"Desktop Bridge";o.url=v("emaBridgeUrl");o.detail="آدرس ذخیره شد؛ اتصال واقعی هنوز فعال نیست.";if(!o.url)return null}
return o;
}
function wrapped(){
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||"[]")}catch{return[]}};
const days=val("emaPeriod")==="week"?7:31,from=Date.now()-days*86400000;
return {days,finance:read("finance").filter(x=>new Date(x.date).getTime()>=from),health:read("health").filter(x=>new Date(x.date).getTime()>=from),planner:records("planner").filter(x=>new Date(x.createdAt).getTime()>=from),sport:records("sport").filter(x=>new Date(x.createdAt).getTime()>=from),journal:records("journal").filter(x=>new Date(x.createdAt).getTime()>=from)};
}
async function loadMediaModels(type,freeOnly=false){
 const selectEl=$("emaMediaModel");if(!selectEl)return;
 selectEl.innerHTML='<option value="">در حال دریافت مدل‌ها…</option>';
 try{
  let d;
  if(type==="audio_sts")d=await emaRequest("/v1/gisoo/models?type=audio_sts");
  else d=await emaRequest("/v1/media/models?type="+encodeURIComponent(type));
  const rows=Array.isArray(d.data)?d.data:[];
  mediaModelCache[type]=rows;
  const usable=rows.filter(x=>x&&x.id&&(!freeOnly||(x.free===true||String(x.id).endsWith(":free"))));
  selectEl.innerHTML=usable.map(x=>'<option value="'+esc(type==="audio_sts"?"gisoo:"+x.id:x.id)+'">'+esc(x.name||x.display_name||x.id)+(x.free?' · رایگان':'')+'</option>').join("")||'<option value="">مدلی در دسترس نیست</option>';
  if(!usable.length)throw new Error("در حال حاضر مدلی برای این ابزار از سرویس دریافت نشد.");
 }catch(e){selectEl.innerHTML='<option value="">دریافت مدل ناموفق بود</option>';const box=$("emaToolResult");if(box)box.textContent="فهرست مدل‌ها دریافت نشد: "+e.message}
}
function fileAsDataUrl(file){
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("خواندن فایل ناموفق بود."));reader.readAsDataURL(file)});
}
function showMediaAudio(data,label){
 const box=$("emaToolResult");box.innerHTML="";
 let candidate="";
 const walk=(value,depth=0)=>{if(depth>5||!value)return"";if(typeof value==="string"&&/^(https:\/\/|data:audio\/)/i.test(value))return value;if(Array.isArray(value)){for(const x of value){const found=walk(x,depth+1);if(found)return found}}else if(typeof value==="object"){for(const k of ["audio_url","url","output_url","download_url","audio","output","data","result"]){const found=walk(value[k],depth+1);if(found)return found}}return""};
 candidate=walk(data);
 if(candidate){const audio=document.createElement("audio");audio.controls=true;audio.src=candidate;audio.style.width="100%";box.appendChild(audio);const link=document.createElement("a");link.className="btn secondary";link.textContent="دریافت فایل صوتی";link.href=candidate;link.target="_blank";link.rel="noopener";box.appendChild(link)}
 else{const p=document.createElement("p");p.textContent=label+" انجام شد؛ پاسخ سرویس دریافت شد، اما نشانی فایل صوتی در پاسخ قابل تشخیص نبود.";box.appendChild(p);const pre=document.createElement("pre");pre.textContent=JSON.stringify(data,null,2).slice(0,5000);box.appendChild(pre)}
}
async function generateMusic(){
 const prompt=buildPrompt("musiccreation");const model=val("emaMediaModel");
 if(!val("emaInput"))return toast("شرح موسیقی را وارد کن.");
 if(!model)return toast("یک مدل ساخت موسیقی انتخاب کن.");
 const box=$("emaToolResult");box.textContent="در حال ساخت موسیقی؛ هزینه احتمالی طبق تعرفه مدل از کیف پول EMA محاسبه می‌شود…";
 try{
  const selected=(mediaModelCache.music||[]).find(x=>x.id===model)||{};
  const body={model,prompt};
  const pricing=selected.pricing||{},caps=selected.capabilities||{};
  if(Number(pricing.per_minute||0)>0||Number(pricing.per_second||0)>0||Array.isArray(caps.seconds)&&caps.seconds.length){
   const wanted=Number(val("emaMusicSeconds")||30);
   const allowed=Array.isArray(caps.seconds)?caps.seconds.map(Number):[];
   body.seconds=allowed.length?(allowed.includes(wanted)?wanted:allowed[0]):wanted;
  }
  const d=await emaRequest("/v1/media/music",{method:"POST",body:JSON.stringify(body)});
  showMediaAudio(d,"ساخت موسیقی");
  await addQuietRecord("musiccreation",{title:"ساخت موسیقی",detail:prompt.slice(0,240),model,provider:d.ema_provider?.name||"NetArz"});
 }catch(e){box.textContent="ساخت موسیقی انجام نشد: "+e.message}
}
function clearToolError(box){
 const form=box?.closest(".ema-tool-layout")?.querySelector(".ema-tool-form");
 form?.querySelector(".ema-inline-error")?.remove();
}
function showToolError(box,message){
 if(!box)return;
 const alert=document.createElement("div");
 alert.className="ema-tool-error";
 alert.setAttribute("role","alert");
 alert.setAttribute("aria-live","assertive");
 alert.textContent=message;
 box.replaceChildren(alert);
 const form=box.closest(".ema-tool-layout")?.querySelector(".ema-tool-form");
 if(form){
  let inline=form.querySelector(".ema-inline-error");
  if(!inline){
   inline=document.createElement("div");
   inline.className="ema-inline-error";
   inline.setAttribute("role","alert");
   inline.setAttribute("aria-live","assertive");
   const actions=form.querySelector(".ema-form-actions");
   form.insertBefore(inline,actions||null);
  }
  inline.textContent=message;
  inline.scrollIntoView({behavior:"smooth",block:"center"});
 }else{
  alert.scrollIntoView({behavior:"smooth",block:"center"});
 }
}
async function generateVideo(){
 const prompt=val("emaInput"),model=val("emaMediaModel");
 if(!prompt)return toast("شرح ویدئو را وارد کن.");
 if(!model)return toast("یک مدل تولید ویدئو انتخاب کن.");
 const box=$("emaToolResult");clearToolError(box);box.textContent="در حال ارسال درخواست تولید ویدئو…";
 try{
  const ratio=val("emaRatio"),size=ratio==="16:9"?"1280x720":ratio==="1:1"?"1024x1024":"720x1280";
  const body={model,prompt,seconds:Number(val("emaDuration")||5),size};
  const imageFile=$("emaVideoImage")?.files?.[0];if(imageFile){if(imageFile.size>5*1024*1024)throw new Error("تصویر آغازین باید کمتر از ۵ مگابایت باشد.");body.image=await fileAsDataUrl(imageFile)}
  const job=await emaRequest("/v1/media/videos",{method:"POST",body:JSON.stringify(body)});
  const id=String(job.id||job.ema_job_id||"");if(!id)throw new Error("شناسه کار تولید ویدئو از سرور دریافت نشد.");
  box.textContent="درخواست ثبت شد ("+id+")؛ وضعیت تولید بررسی می‌شود…";
  let latest=job;
  for(let attempt=0;attempt<36;attempt++){
   await new Promise(resolve=>setTimeout(resolve,5000));
   latest=await emaRequest("/v1/media/videos/"+encodeURIComponent(id));
   const status=String(latest.status||"").toLowerCase();
   box.textContent="وضعیت تولید: "+(status||"در صف")+" · لطفاً صفحه را باز نگه دار.";
   if(["completed","succeeded","success"].includes(status))break;
   if(["failed","cancelled","canceled","error"].includes(status))throw new Error(latest.error?.message||"سرویس تولید ویدئو با خطا متوقف شد.");
   if(attempt===35)throw new Error("تولید هنوز تمام نشده است؛ بعداً دوباره همین درخواست را پیگیری کن.");
  }
  const response=await fetch(EDGE_BASE+"/v1/media/videos/"+encodeURIComponent(id)+"/content",{headers:{Authorization:"Bearer "+(await sb.auth.getSession()).data.session.access_token,apikey:SUPABASE_KEY}});
  if(!response.ok){let detail="دریافت فایل ویدئو ناموفق بود.";try{const err=await response.json();detail=err.error?.message||detail}catch{}throw new Error(detail)}
  const blob=await response.blob(),url=URL.createObjectURL(blob);box.innerHTML="";
  const video=document.createElement("video");video.controls=true;video.playsInline=true;video.src=url;video.style.width="100%";video.style.borderRadius="14px";
  const link=document.createElement("a");link.className="btn";link.href=url;link.download="EMA-video.mp4";link.textContent="دریافت ویدئوی ساخته‌شده";
  box.append(video,link);
  if(window.emaSaveGalleryMedia)await window.emaSaveGalleryMedia({kind:"video",blob,name:"ویدئوی ساخته‌شده",detail:prompt.slice(0,240)});
  await addQuietRecord(active,{title:"ویدئوی ساخته‌شده",detail:prompt.slice(0,240),jobId:id,provider:job.provider||"Media provider"});
 }catch(e){showToolError(box,"تولید ویدئو انجام نشد: "+(e?.message||"خطای نامشخص"))}
}
async function changeVoice(){
 const file=$("emaVoiceFile")?.files?.[0],model=val("emaMediaModel");
 if(!file)return toast("فایل صوتی را انتخاب کن.");
 if(file.size>24*1024*1024)return toast("حجم فایل صوتی باید کمتر از ۲۴ مگابایت باشد.");
 if(!model)return toast("یک مدل تغییر صدا انتخاب کن.");
 const box=$("emaToolResult");box.textContent="در حال پردازش صدا؛ پیش از اجرا تعرفه و اعتبار حساب بررسی می‌شود…";
 try{
  const form=new FormData();form.append("file",file,file.name);form.append("model",model);form.append("voice",val("emaVoicePreset")||"george");form.append("remove_background_noise",String(!!$("emaDenoise")?.checked));
  const session=(await sb.auth.getSession()).data.session;
  const response=await fetch(EDGE_BASE+"/v1/audio/voice-change",{method:"POST",headers:{Authorization:"Bearer "+session.access_token,apikey:SUPABASE_KEY},body:form});
  if(!response.ok){let err={};try{err=await response.json()}catch{}throw new Error(err.error?.message||"پردازش صدا ناموفق بود ("+response.status+").")}
  const blob=await response.blob(),url=URL.createObjectURL(blob);box.innerHTML="";
  const audio=document.createElement("audio");audio.controls=true;audio.src=url;audio.style.width="100%";
  const link=document.createElement("a");link.className="btn";link.href=url;link.download="EMA-voice.mp3";link.textContent="دریافت صدای پردازش‌شده";box.append(audio,link);
  await addQuietRecord("voicechanger",{title:"تغییر صدا",detail:file.name,model});
 }catch(e){box.textContent="تغییر صدا انجام نشد: "+e.message}
}


async function addQuietRecord(id,obj){
 data[id]=[{id:crypto.randomUUID(),createdAt:new Date().toISOString(),...obj},...records(id)].slice(0,500);
 const ok=await sync();
 const history=$("emaToolRecords");if(history&&active===id)history.innerHTML=list(id);
 const status=$("emaSyncStatus");if(status)status.textContent=window.emaWorkspaceSync||"";
 if(typeof toast==="function")toast(ok?"در فضای شخصی EMA ذخیره شد.":"پشتیبان محلی ذخیره شد؛ همگام‌سازی ابری ناموفق بود.");
}


async function runThinkRoom(){
 const question=val("emaInput"),box=$("emaToolResult");
 if(!question)return toast("ایده یا مسئله را وارد کن.");
 box.textContent="در حال جست‌وجوی منابع و آماده‌سازی میز تحلیل…";
 let sources=[];
 try{
  const d=await emaRequest("/v1/search/web",{method:"POST",body:JSON.stringify({query:question,count:8})});
  sources=(Array.isArray(d.results)?d.results:[]).filter(x=>x.url).slice(0,8);
 }catch(e){sources=[]}
 const research=sources.length?sources.map((x,i)=>(i+1)+". "+(x.title||"منبع")+"\nURL: "+x.url+"\nخلاصه: "+(x.snippet||"")).join("\n\n"):"جست‌وجوی وب در دسترس نبود؛ فقط تحلیل ورودی کاربر را انجام بده و هیچ منبعی جعل نکن.";
 try{
  const answer=await ask("تو اتاق فکر EMA هستی. مسئله را از منظر فرصت، کاربر، اجرا، هزینه، ریسک و دیدگاه مخالف بررسی کن. فرض‌ها را از واقعیت جدا کن و در پایان تصمیم پیشنهادی، جایگزین و برنامه ۵ مرحله‌ای بده. اگر از منابع استفاده می‌کنی، شماره منبع را در متن مشخص کن و ادعای بدون منبع نساز.\n\nموضوع:\n"+question+"\n\nیافته‌های وب:\n"+research);
  box.replaceChildren();
  const heading=document.createElement("h4");heading.textContent="نتیجه میز تحلیل";box.appendChild(heading);
  const output=document.createElement("p");output.style.whiteSpace="pre-wrap";output.textContent=answer;box.appendChild(output);
  if(sources.length){
   const sourceTitle=document.createElement("h4");sourceTitle.textContent="منابع بررسی‌شده";box.appendChild(sourceTitle);
   sources.forEach((x,i)=>{const a=document.createElement("a");a.className="ema-record";a.href=x.url;a.target="_blank";a.rel="noopener noreferrer";const info=document.createElement("div"),title=document.createElement("b"),snippet=document.createElement("small");title.textContent=(i+1)+". "+(x.title||"منبع");snippet.textContent=x.snippet||x.url;info.append(title,snippet);a.appendChild(info);box.appendChild(a)});
  }else{const p=document.createElement("p");p.className="hint";p.textContent="این پاسخ بدون منبع وب و صرفاً بر پایه ورودی تو تهیه شده است.";box.appendChild(p)}
  await addQuietRecord("thinkroom",{title:question.slice(0,100),detail:"تحلیل چندجانبه و جست‌وجوی منابع",output:answer,sources:sources.map(x=>({title:x.title,url:x.url})),createdAt:new Date().toISOString()});
 }catch(e){box.textContent="تحلیل اتاق فکر انجام نشد: "+e.message}
}

async function loadMarketPulse(){
 const box=$("emaToolResult");if(!box)return;
 const entered=val("emaAsset").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const allowed=["BTC","ETH","BNB","SOL","XRP","DOGE"];
 const symbols=entered?[entered.replace(/USDT$/,"")]:allowed;
 if(symbols.some(x=>!allowed.includes(x))){box.textContent="فعلاً این نمادها پشتیبانی می‌شوند: "+allowed.join("، ");return}
 box.textContent="در حال دریافت داده‌های عمومی بازار…";
 const rows=await Promise.allSettled(symbols.map(async symbol=>{
  const response=await fetch("https://data-api.binance.vision/api/v3/ticker/24hr?symbol="+symbol+"USDT");
  if(!response.ok)throw new Error(symbol+" · HTTP "+response.status);
  const q=await response.json();
  return {symbol,price:Number(q.lastPrice),change:Number(q.priceChangePercent),high:Number(q.highPrice),low:Number(q.lowPrice),volume:Number(q.quoteVolume)};
 }));
 const good=rows.filter(x=>x.status==="fulfilled").map(x=>x.value);
 const failed=rows.filter(x=>x.status==="rejected");
 let fxRates=null;
 try{
  const fxResponse=await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,CHF,JPY");
  if(fxResponse.ok){const fx=await fxResponse.json();fxRates={date:fx.date,rates:fx.rates||{}}}
 }catch{}
 box.replaceChildren();
 const stamp=document.createElement("p");stamp.className="hint";stamp.textContent="منابع: Binance public market API و Frankfurter / ECB · دریافت: "+new Date().toLocaleString("fa-IR");box.appendChild(stamp);
 if(!good.length&&!fxRates){const p=document.createElement("p");p.className="ema-tool-error";p.textContent="دریافت قیمت‌ها ناموفق بود. اتصال اینترنت یا دسترسی به منبع عمومی بازار را بررسی کن.";box.appendChild(p);return}
 good.forEach(q=>{
  const card=document.createElement("article");card.className="ema-record";
  const info=document.createElement("div");
  const title=document.createElement("b");title.textContent=q.symbol+" / USDT";
  const price=document.createElement("small");price.textContent=q.price.toLocaleString("en-US",{maximumFractionDigits:8})+" USDT";
  const meta=document.createElement("small");meta.textContent="تغییر ۲۴ ساعت: "+q.change.toFixed(2)+"٪ · سقف: "+q.high.toLocaleString("en-US",{maximumFractionDigits:6})+" · کف: "+q.low.toLocaleString("en-US",{maximumFractionDigits:6});
  const vol=document.createElement("small");vol.textContent="حجم معاملات ۲۴ساعته: "+q.volume.toLocaleString("en-US",{maximumFractionDigits:0})+" USDT";
  info.append(title,price,meta,vol);card.appendChild(info);box.appendChild(card);
 });
 if(fxRates&&fxRates.rates){
  const fxTitle=document.createElement("h4");fxTitle.textContent="نرخ ارز مرجع (USD)";box.appendChild(fxTitle);
  Object.entries(fxRates.rates).forEach(([currency,value])=>{
   const card=document.createElement("article");card.className="ema-record";
   const info=document.createElement("div"),title=document.createElement("b"),price=document.createElement("small");
   title.textContent="۱ دلار آمریکا به "+currency;price.textContent=Number(value).toLocaleString("en-US",{maximumFractionDigits:4})+" "+currency;
   info.append(title,price);card.appendChild(info);box.appendChild(card);
  });
  const fxNote=document.createElement("p");fxNote.className="hint";fxNote.textContent="تاریخ مرجع نرخ ارز: "+(fxRates.date||"نامشخص")+" · منبع Frankfurter / ECB";box.appendChild(fxNote);
 }
 if(failed.length){const p=document.createElement("p");p.className="hint";p.textContent="برخی نمادها دریافت نشدند: "+failed.length;box.appendChild(p)}
 const analysisData={crypto:good,fx:fxRates};
 const analyze=document.createElement("button");analyze.className="btn secondary";analyze.textContent="تحلیل این داده‌ها با EMA";
 analyze.onclick=()=>runAI("داده‌های عمومی زیر را با ذکر منبع و تاریخ تحلیل کن. نرخ ارز Frankfurter نرخ مرجع است نه نرخ بازار آزاد ایران. تغییرات گذشته را پیش‌بینی قطعی تلقی نکن و توصیه قطعی خرید/فروش نده:\n"+JSON.stringify(analysisData)+"\nافق موردنظر: "+val("emaHorizon"));
 box.appendChild(analyze);
 await addQuietRecord("markets",{title:"گزارش قیمت بازار",detail:good.map(q=>q.symbol+" "+q.price+" USDT ("+q.change+"%)").join(" · "),source:"Binance + Frankfurter / ECB",fxDate:fxRates?.date||null,capturedAt:new Date().toISOString()});
}
async function searchNews(){
 const topic=val("emaTopic")||val("emaInput");if(!topic)return toast("موضوع خبر را وارد کن.");
 const period=val("emaPeriod")||"today",box=$("emaToolResult");
 box.textContent="در حال جست‌وجوی خبرها و منابع…";
 try{
  const d=await emaRequest("/v1/search/web",{method:"POST",body:JSON.stringify({query:topic+" اخبار "+({today:"امروز",week:"هفته اخیر",month:"ماه اخیر"}[period]||"جدید")+" news source",count:10})});
  const rows=Array.isArray(d.results)?d.results:[];
  box.replaceChildren();
  if(!rows.length){box.textContent="نتیجه خبری دریافت نشد؛ موضوع دیگری را امتحان کن.";return}
  const heading=document.createElement("p");heading.className="hint";heading.textContent="نتایج جست‌وجوی وب برای «"+topic+"» · "+new Date().toLocaleString("fa-IR");box.appendChild(heading);
  rows.forEach(item=>{
   if(!item.url)return;
   const a=document.createElement("a");a.className="ema-record";a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";
   const info=document.createElement("div"),title=document.createElement("b"),snippet=document.createElement("small");
   title.textContent=item.title||"خبر بدون عنوان";snippet.textContent=item.snippet||item.domain||item.url;
   info.append(title,snippet);a.appendChild(info);box.appendChild(a);
  });
  const summarize=document.createElement("button");summarize.className="btn secondary";summarize.textContent="خلاصه و مقایسه منابع با EMA";
  summarize.onclick=()=>runAI("خبرهای زیر را با تفکیک واقعیت، ادعا و ابهام خلاصه کن. فقط بر اساس همین منابع بنویس و زمان انتشار را اگر موجود نیست حدس نزن:\n"+JSON.stringify(rows.slice(0,8)));
  box.appendChild(summarize);
  await addQuietRecord("news",{title:"جست‌وجوی خبر: "+topic,detail:rows.slice(0,5).map(x=>x.title||x.url).join(" · "),sources:rows.map(x=>x.url),searchedAt:new Date().toISOString()});
 }catch(e){box.textContent="جست‌وجوی خبر ناموفق بود: "+e.message}
}
function trailStatus(message){const box=$("emaTrailStatus");if(box)box.textContent=message}
function startTrailRecording(){
 if(!navigator.geolocation){trailStatus("مرورگر از GPS پشتیبانی نمی‌کند.");return}
 if(trailWatchId!==null){trailStatus("ضبط مسیر در حال انجام است.");return}
 trailCurrentPoints=[];trailStartedAt=new Date().toISOString();
 trailStatus("در حال دریافت موقعیت؛ اجازه GPS را تأیید کن…");
 trailWatchId=navigator.geolocation.watchPosition(position=>{
  const c=position.coords;
  const last=trailCurrentPoints[trailCurrentPoints.length-1];
  const moved=last?trailDistanceKm([last,{lat:c.latitude,lon:c.longitude}])*1000:Infinity;
  if((!last||position.timestamp-Date.parse(last.time)>=5000||moved>=5)&&trailCurrentPoints.length<5000){
   trailCurrentPoints.push({lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,altitude:c.altitude,time:new Date(position.timestamp).toISOString()});
  }
  trailStatus("ضبط مسیر فعال است · "+trailCurrentPoints.length+" نقطه ذخیره شد · دقت آخرین موقعیت "+Math.round(c.accuracy)+" متر");
 },error=>trailStatus("خطای GPS: "+error.message),{enableHighAccuracy:true,maximumAge:1000,timeout:15000});
}
function trailDistanceKm(points){
 let total=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],rad=x=>x*Math.PI/180,R=6371,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon),h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;total+=2*R*Math.asin(Math.sqrt(h))}
 return total;
}
async function stopTrailRecording(){
 if(trailWatchId!==null){navigator.geolocation.clearWatch(trailWatchId);trailWatchId=null}
 const points=trailCurrentPoints.slice();trailCurrentPoints=[];
 if(!points.length){trailStatus("هیچ نقطه‌ای ثبت نشد.");return}
 const km=trailDistanceKm(points);
 await add("trail",{title:val("emaTitle")||"مسیر ثبت‌شده",origin:val("emaOrigin"),destination:val("emaDestination"),detail:val("emaNotes"),points,distanceKm:Number(km.toFixed(3)),startedAt:trailStartedAt,endedAt:new Date().toISOString()});
 trailStatus("مسیر ذخیره شد · "+points.length+" نقطه · "+km.toFixed(2)+" کیلومتر. برای ثبت مسیر بعدی دوباره شروع کن.");
}

async function run(){
const id=active,v=k=>val(k);
if(id==="emasocial"){await saveSocialProfile();return}
if(id==="music"){await searchMusic();return}
if(id==="professionalvideo"||id==="freevideo"){await generateVideo();return}
if(id==="musiccreation"){await generateMusic();return}
if(id==="voicechanger"){await changeVoice();return}
if(id==="thinkroom"){await runThinkRoom();return}
if(id==="markets"){await loadMarketPulse();return}
if(id==="news"){await searchNews();return}
if(id==="stt"){startSpeech();return}
if(id==="tts"){const t=v("emaInput");if(!t)return toast("متن را وارد کن.");if(typeof window.emaSpeakPersian!=="function")return toast("سرویس صدای فارسی بارگذاری نشده است؛ صفحه را تازه‌سازی کن.");const box=$("emaToolResult");box.innerHTML="";const b=document.createElement("button");b.className="btn";b.textContent="پخش صدای فارسی";b.onclick=async()=>{b.disabled=true;b.textContent="در حال ساخت و پخش صدا…";try{await window.emaSpeakPersian(t);b.textContent="پخش دوباره";}catch(e){b.textContent="تلاش دوباره";toast("صدای فارسی: "+e.message)}finally{b.disabled=false}};box.appendChild(b);await addQuietRecord(id,{title:t.slice(0,60),detail:"آماده‌سازی گفتار فارسی از سرویس امن EMA"});return}
if(id==="productlens"){
const f=$("emaProductImage")?.files?.[0];if(!f)return toast("تصویر محصول را انتخاب کن.");if(f.size>4*1024*1024)return toast("حجم تصویر بیش از ۴ مگابایت است.");
$("emaToolResult").textContent="در حال شناسایی تصویر از درگاه امن…";
try{const image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)});const d=await emaRequest("/v1/vision/product",{method:"POST",body:JSON.stringify({image})});let obj={};try{obj=JSON.parse(d.identification||"{}")}catch{obj={visual_description:d.identification||""}}productInfo=obj;const query=obj.search_query||[obj.brand,obj.product_name,obj.model].filter(Boolean).join(" ")||obj.visual_description||f.name;productResults.iran=[];productResults.global=[];$("emaToolResult").textContent="محصول شناسایی شد؛ در حال جست‌وجوی قیمت بازار ایران و جهان…";await compareProductMarkets(query);await addQuietRecord(id,{title:obj.product_name||"شناسایی محصول",detail:query,output:JSON.stringify(obj)})}catch(e){$("emaToolResult").textContent="شناسایی ناموفق: "+e.message}return;
}
if(id==="podcast"){const title=v("emaTitle"),url=v("emaRss");if(url){if(!title)return toast("نام پادکست را وارد کن.");if(!/^https?:\/\//i.test(url))return toast("نشانی RSS باید با http یا https شروع شود.");await add(id,{title,detail:url,url});$("emaToolResult").textContent="فید پادکست ذخیره شد؛ برای دریافت قسمت‌ها از دکمه جست‌وجو استفاده کن.";return}if(!title)return toast("نام یا موضوع پادکست را وارد کن.");await searchPodcast(title);return}
if(["planner","medication","sport","travel","trail","journal","dna","emasocial","pccontrol"].includes(id)){const o=collect(id);if(!o)return toast("فیلدهای ضروری را کامل کن.");if(id==="journal"&&journalEditingId){data.journal=records("journal").map(x=>x.id===journalEditingId?{...x,...o}:x);journalEditingId=null;await sync();render()}else await add(id,o);if((id==="planner"||id==="medication")&&"Notification"in window&&Notification.permission==="default")o.notificationPermission=await Notification.requestPermission();if(id==="planner")schedulePlanner(o);if(id==="medication")scheduleMedication(o);$("emaToolResult").textContent=id==="journal"?"رویداد روزنگار ذخیره شد.":"اطلاعات ثبت شد.";return}
if(id==="wrapped"){const p="گزارش دوره‌ای را با اعداد دقیق و بدون حدس تحلیل کن:\n"+JSON.stringify(wrapped())+"\n"+v("emaNotes");return runAI(p)}
if(id==="live"){startLiveVoice();return}
if(id==="video"){const files=[...($("emaVideoFiles")?.files||[])];if(!files.length)return toast("کلیپ انتخاب کن.");await addQuietRecord(id,{title:files.length+" کلیپ",detail:files.map(f=>f.name).join("، ")});$("emaToolResult").textContent="پیش‌نمایش محلی فعال است؛ ترکیب و خروجی MP4 چندکلیپی هنوز پیاده‌سازی نشده است.";return}
const p=buildPrompt(id);if(!p)return toast("ورودی لازم را کامل کن.");
if(ai.has(id)){return runAI(prompts[id]+"\n\nورودی کاربر:\n"+p)}
$("emaToolResult").textContent="این عملیات هنوز به سرویس وب متصل نشده است.";
}
async function runAI(p){$("emaToolResult").textContent="در حال پردازش توسط هسته امن EMA…";try{const answer=await ask(p);await result(answer);await addQuietRecord(active,{title:defs[active]?.[0]||active,detail:p.slice(0,220),output:answer})}catch(e){$("emaToolResult").textContent="خطا: "+e.message}}
function extractProductPrice(text){
const normalized=String(text||"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const m=normalized.match(/([0-9][0-9,٬. ]{1,15})\s*(تومان|تومن|ریال|rial|irr|usd|eur|دلار|\$|€)|(\$|€)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);if(!m)return null;
const raw=(m[2]||m[3]||"").toLowerCase(),num=(m[1]||m[4]||"").trim().replace(/[ ,٬]/g,"");
let currency="";if(raw.includes("ریال")||raw==="rial"||raw==="irr"||raw.includes("تومان")||raw.includes("تومن"))currency="تومان";else if(raw==="usd"||raw==="دلار"||raw==="$")currency="USD";else if(raw==="eur"||raw==="€")currency="EUR";else return null;
let amount=Number(currency==="تومان"?num.replace(/\./g,""):num);if(raw.includes("ریال")||raw==="rial"||raw==="irr")amount/=10;if(!Number.isFinite(amount)||amount<=0)return null;
return {amount,currency,label:currency==="تومان"?Math.round(amount).toLocaleString("fa-IR")+" تومان":amount.toLocaleString("en-US",{maximumFractionDigits:2})+" "+currency};
}
async function searchProductMarket(query,market){
const phrase=market==="iran"?query+" قیمت خرید تومان ترب ایمالز دیجی‌کالا فروشگاه ایرانی":query+" price buy USD EUR Amazon eBay official store";
const d=await emaRequest("/v1/search/web",{method:"POST",body:JSON.stringify({query:phrase,count:10})});
return (d.results||[]).map(x=>({title:x.title,url:x.url,snippet:x.snippet,price:extractProductPrice(x.title+" "+x.snippet)}));
}
async function compareProductMarkets(query){
const results=await Promise.allSettled([searchProductMarket(query,"iran"),searchProductMarket(query,"global")]);
productResults.iran=results[0].status==="fulfilled"?results[0].value:[];
productResults.global=results[1].status==="fulfilled"?results[1].value:[];
productMarket=productResults.iran.length?"iran":"global";
renderProductCompare(query);
}
function renderProductCompare(query){
const box=$("emaToolResult");box.innerHTML="";
const h=document.createElement("h4");h.textContent=[productInfo?.brand,productInfo?.product_name,productInfo?.model].filter(Boolean).join(" ")||"محصول شناسایی‌شده";box.appendChild(h);
const p=document.createElement("p");p.className="hint";p.textContent="عبارت جست‌وجو: "+query;box.appendChild(p);
const tabs=document.createElement("div");tabs.className="ema-inline-actions";
[["iran","بازار ایران"],["global","بازار جهانی"]].forEach(([id,label])=>{const b=document.createElement("button");b.className="btn "+(productMarket===id?"":"secondary");b.textContent=label;b.onclick=()=>{productMarket=id;renderProductCompare(query)};tabs.appendChild(b)});box.appendChild(tabs);
const rows=productResults[productMarket]||[];
const prices=rows.filter(x=>x.price);const currency=productMarket==="iran"?"تومان":(prices.some(x=>x.price.currency==="USD")?"USD":"EUR");
const comparable=prices.filter(x=>x.price.currency===currency).sort((a,b)=>a.price.amount-b.price.amount);
if(comparable.length){const best=document.createElement("div");best.className="ema-success";best.textContent="کمترین قیمت قابل استخراج از متن نتایج: "+comparable[0].price.label+" · قیمت را در فروشنده کنترل کن.";box.appendChild(best)}
if(!rows.length){const empty=document.createElement("p");empty.className="hint";empty.textContent="نتیجه‌ای از این بازار دریافت نشد؛ عبارت جست‌وجو را تغییر بده.";box.appendChild(empty)}
rows.forEach(x=>{const a=document.createElement("a");a.className="ema-record";a.href=x.url;a.target="_blank";a.rel="noopener";const d=document.createElement("div");const b=document.createElement("b");b.textContent=x.title;const s=document.createElement("small");s.textContent=x.price?.label||x.snippet||x.url;d.append(b,s);a.appendChild(d);box.appendChild(a)});
const foot=document.createElement("p");foot.className="hint";foot.textContent="قیمت‌ها از متن نتایج وب استخراج شده‌اند و ممکن است قدیمی یا مربوط به مدل دیگری باشند. قیمت نهایی، موجودی، هزینه ارسال و اصالت کالا را در سایت فروشنده بررسی کن.";box.appendChild(foot);
}
async function searchPodcast(query){const box=$("emaToolResult");box.textContent="در حال جست‌وجوی پادکست‌ها…";try{const r=await fetch("https://itunes.apple.com/search?term="+encodeURIComponent(query)+"&entity=podcast&limit=18");if(!r.ok)throw new Error("کاتالوگ پادکست پاسخ نداد.");const d=await r.json(),rows=d.results||[];box.innerHTML="";if(!rows.length){box.textContent="پادکستی پیدا نشد؛ نام دیگری را امتحان کن.";return}rows.forEach(p=>{const card=document.createElement("article");card.className="ema-record";const info=document.createElement("div");const title=document.createElement("b");title.textContent=p.collectionName||"پادکست";const sub=document.createElement("small");sub.textContent=(p.artistName||"ناشر نامشخص")+" · "+(p.trackCount||0)+" قسمت";info.append(title,sub);card.appendChild(info);const actions=document.createElement("div");actions.className="ema-inline-actions";const episodes=document.createElement("button");episodes.className="btn small";episodes.textContent="قسمت‌ها";episodes.onclick=()=>loadPodcastEpisodes(p.collectionId,p.collectionName||query,card);actions.appendChild(episodes);if(p.feedUrl){const save=document.createElement("button");save.className="btn secondary small";save.textContent="ذخیره فید";save.onclick=()=>addQuietRecord("podcast",{title:p.collectionName||query,detail:p.feedUrl,url:p.feedUrl});actions.appendChild(save)}card.appendChild(actions);box.appendChild(card)})}catch(e){box.textContent="جست‌وجوی پادکست ناموفق بود: "+e.message}}
async function loadPodcastEpisodes(id,title,container){try{const r=await fetch("https://itunes.apple.com/lookup?id="+encodeURIComponent(id)+"&entity=podcastEpisode&limit=30");if(!r.ok)throw new Error("دریافت قسمت‌ها ناموفق بود.");const d=await r.json(),eps=(d.results||[]).filter(x=>x.wrapperType==="podcastEpisode");let wrap=container.querySelector(".ema-podcast-episodes");if(!wrap){wrap=document.createElement("div");wrap.className="ema-podcast-episodes";container.appendChild(wrap)}wrap.innerHTML="";if(!eps.length){wrap.textContent="قسمت قابل نمایشی در کاتالوگ پیدا نشد.";return}eps.forEach(ep=>{const row=document.createElement("div");row.className="rowitem";const info=document.createElement("div");const b=document.createElement("b");b.textContent=ep.trackName||"قسمت بدون عنوان";const small=document.createElement("small");small.textContent=ep.releaseDate?new Date(ep.releaseDate).toLocaleDateString("fa-IR"):title;info.append(b,small);row.appendChild(info);if(ep.episodeUrl){const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=ep.episodeUrl;audio.style.maxWidth="100%";row.appendChild(audio)}else if(ep.trackViewUrl){const a=document.createElement("a");a.href=ep.trackViewUrl;a.target="_blank";a.rel="noopener";a.textContent="باز کردن قسمت ↗";row.appendChild(a)}wrap.appendChild(row)})}catch(e){toast("دریافت قسمت‌ها ناموفق بود: "+e.message)}}
async function searchMusic(){
const q=val("emaMusicQuery");if(!q)return toast("نام آهنگ یا هنرمند را وارد کن.");
const box=$("emaToolResult");box.textContent="در حال جست‌وجو در کاتالوگ موسیقی…";
try{
const url="https://itunes.apple.com/search?term="+encodeURIComponent(q)+"&entity=song&limit=24";
const response=await fetch(url);if(!response.ok)throw new Error("موتور جست‌وجوی موسیقی پاسخ نداد.");
const d=await response.json();const tracks=d.results||[];box.innerHTML="";
if(!tracks.length){box.textContent="نتیجه‌ای پیدا نشد.";return}
tracks.forEach(t=>{
const card=document.createElement("article");card.className="ema-record";
const left=document.createElement("div");left.className="ema-track-info";
if(t.artworkUrl100){const img=document.createElement("img");img.src=t.artworkUrl100;img.alt="";left.appendChild(img)}
const details=document.createElement("div");const title=document.createElement("b");title.textContent=t.trackName||"بدون نام";const artist=document.createElement("small");artist.textContent=(t.artistName||"هنرمند نامشخص")+" · "+(t.collectionName||"");details.append(title,artist);left.appendChild(details);card.appendChild(left);
const right=document.createElement("div");right.className="ema-track-actions";
if(t.previewUrl){const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=t.previewUrl;right.appendChild(audio)}
const save=document.createElement("button");save.className="btn secondary small";save.textContent="ذخیره";save.onclick=()=>addQuietRecord("music",{title:t.trackName||"آهنگ",artist:t.artistName||"",album:t.collectionName||"",preview:t.previewUrl||"",detail:t.artistName||""});right.appendChild(save);card.appendChild(right);box.appendChild(card);
});
}catch(e){box.textContent="جست‌وجوی موسیقی ناموفق بود: "+e.message}
}
const reminderTimers=window.emaReminderTimers||(window.emaReminderTimers={});
function notify(title,body){if("Notification"in window&&Notification.permission==="granted")new Notification(title,{body,icon:"ema-mark.svg"})}
function schedulePlanner(o){if(!o.due||!("Notification"in window)||Notification.permission!=="granted")return;const ms=new Date(o.due).getTime()-Date.now();if(ms<=0||ms>2147480000)return;const key="planner:"+o.id;if(reminderTimers[key])clearTimeout(reminderTimers[key]);reminderTimers[key]=setTimeout(()=>notify("یادآوری EMA",o.title),ms)}
function scheduleMedication(o){if(!o.time||!("Notification"in window)||Notification.permission!=="granted")return;const [h,m]=o.time.split(":").map(Number);if(!Number.isFinite(h)||!Number.isFinite(m))return;let next=new Date();next.setHours(h,m,0,0);if(next.getTime()<=Date.now())next.setDate(next.getDate()+1);const key="medication:"+o.id;if(reminderTimers[key])clearTimeout(reminderTimers[key]);const ms=next.getTime()-Date.now();if(ms>2147480000)return;reminderTimers[key]=setTimeout(()=>{notify("یادآور داروی EMA",o.title+(o.dose?" · "+o.dose:""));scheduleMedication(o)},ms)}
function scheduleSavedReminders(id){if(!["planner","medication"].includes(id)||!("Notification"in window)||Notification.permission!=="granted")return;records(id).forEach(o=>id==="planner"?schedulePlanner(o):scheduleMedication(o))}
function previewProduct(e){const f=e.target.files?.[0];if(!f)return;if(f.size>4*1024*1024){toast("حجم تصویر کمتر از ۴ مگابایت باشد.");return}const r=new FileReader();r.onload=()=>{$("emaProductPreview").innerHTML='<img src="'+r.result+'" alt="پیش‌نمایش محصول">'};r.readAsDataURL(f)}
function previewVideos(e){const box=$("emaVideoList");box.innerHTML="";[...e.target.files].slice(0,12).forEach(f=>{const u=URL.createObjectURL(f),el=document.createElement("div");el.className="ema-video-item";el.innerHTML="<b></b><small></small><video controls></video>";el.querySelector("b").textContent=f.name;el.querySelector("small").textContent=(f.size/1048576).toFixed(1)+" MB";el.querySelector("video").src=u;box.appendChild(el)})}
let liveActive=false,liveBusy=false,liveRecognition=null,liveHistory=[];
function liveStatus(text){const e=$("emaLiveStatus");if(e)e.textContent=text}
function liveRestart(){if(!liveActive||liveBusy||!liveRecognition)return;try{liveRecognition.start()}catch{}}
function startLiveVoice(){
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR){liveStatus("مرورگر از تشخیص گفتار پشتیبانی نمی‌کند؛ از دکمه میکروفون در چت استفاده کن.");return toast("تشخیص گفتار در این مرورگر پشتیبانی نمی‌شود.")}
if(typeof window.emaSpeakPersian!=="function"){liveStatus("سرویس صدای فارسی در دسترس نیست؛ صفحه را تازه‌سازی کن.");return}
if(liveActive)return;
liveActive=true;liveBusy=false;liveHistory=[];liveRecognition=new SR();liveRecognition.lang="fa-IR";liveRecognition.continuous=true;liveRecognition.interimResults=false;
liveRecognition.onresult=async e=>{if(liveBusy)return;let spoken="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)spoken+=e.results[i][0].transcript.trim()+" ";spoken=spoken.trim();if(!spoken)return;liveBusy=true;try{liveRecognition.stop()}catch{}const areaBox=$("emaInput");if(areaBox)areaBox.value+=(areaBox.value?"\n":"")+"تو: "+spoken;liveStatus("در حال دریافت پاسخ ایما…");
try{liveHistory.push({role:"user",content:spoken});const d=await emaRequest("/v1/chat/completions",{method:"POST",body:JSON.stringify({provider:"auto",model:window.emaSelectedChatModel||"auto",messages:[{role:"system",content:"تو ایما هستی. فارسی طبیعی و کوتاه پاسخ بده؛ در مکالمه صوتی پاسخ‌ها را موجز و محاوره‌ای نگه دار."},...liveHistory.slice(-12)],temperature:.65,max_tokens:900})});let answer=d.choices?.[0]?.message?.content||"پاسخی دریافت نشد.";if(Array.isArray(answer))answer=answer.map(x=>x.text||"").join("");liveHistory.push({role:"assistant",content:answer});if(areaBox)areaBox.value+="\nایما: "+answer;liveStatus("ایما پاسخ می‌دهد…");await window.emaSpeakPersian(answer);liveBusy=false;if(liveActive){liveStatus("گوش می‌دهم…");liveRestart()}}
catch(err){if(areaBox)areaBox.value+="\nخطا: "+err.message;liveStatus("خطا در دریافت یا پخش پاسخ: "+err.message);liveBusy=false;if(liveActive)liveRestart()}}
liveRecognition.onerror=e=>{if(e.error==="not-allowed"){liveActive=false;liveStatus("اجازه میکروفون داده نشد.");return}liveStatus("خطای میکروفون: "+e.error)};
liveRecognition.onend=()=>{if(liveActive&&!liveBusy)liveRestart()};
liveStatus("گوش می‌دهم…");try{liveRecognition.start()}catch(e){liveStatus("شروع میکروفون ناموفق بود: "+e.message);liveActive=false}
}
function stopLiveVoice(){liveActive=false;liveBusy=false;try{liveRecognition?.stop()}catch{}liveRecognition=null;window.emaStopPersianSpeech?.();liveStatus("مکالمه متوقف شد.")}
function startSpeech(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return toast("تشخیص گفتار در این مرورگر پشتیبانی نمی‌شود.");recognition=new SR();recognition.lang="fa-IR";recognition.interimResults=true;recognition.onresult=e=>{let s="";for(let i=e.resultIndex;i<e.results.length;i++)s+=e.results[i][0].transcript;$("emaInput").value=s};recognition.onerror=()=>toast("دریافت صدا ناموفق بود.");recognition.start()}
function stopSpeech(){recognition?.stop();recognition=null}
function getLocation(){const box=$("emaLocationResult");if(!navigator.geolocation){box.textContent="موقعیت مکانی پشتیبانی نمی‌شود.";return}box.textContent="در حال دریافت موقعیت…";navigator.geolocation.getCurrentPosition(p=>box.textContent="عرض: "+p.coords.latitude.toFixed(5)+" · طول: "+p.coords.longitude.toFixed(5)+" · دقت: "+Math.round(p.coords.accuracy)+" متر",e=>box.textContent="خطا: "+e.message,{enableHighAccuracy:true,timeout:12000})}
async function save(){const id=active;if(["planner","medication","sport","travel","trail","journal","dna","emasocial","pccontrol"].includes(id)){const o=collect(id);if(!o)return toast("فیلدهای ضروری را کامل کن.");if(id==="journal"&&journalEditingId){data.journal=records("journal").map(x=>x.id===journalEditingId?{...x,...o}:x);journalEditingId=null;const ok=await sync();render();if(typeof toast==="function")toast(ok?"ویرایش روزنگار همگام شد.":"ویرایش فقط در پشتیبان محلی ذخیره شد.")}else await add(id,o);return}const p=buildPrompt(id);if(!p)return toast("ورودی برای ذخیره وارد کن.");await add(id,{title:defs[id]?.[0]||id,detail:p.slice(0,300),text:p})}
async function socialRequest(path,options={}){const session=await sb.auth.getSession(),token=session.data?.session?.access_token;if(!token)throw new Error("برای استفاده از شبکه اجتماعی وارد حساب شو.");const res=await fetch(SUPABASE_URL+"/functions/v1/ema-social"+path,{...options,headers:{Authorization:"Bearer "+token,apikey:SUPABASE_KEY,"Content-Type":"application/json",...(options.headers||{})}});const raw=await res.text();let d={};try{d=JSON.parse(raw)}catch{}if(!res.ok)throw new Error(d.error?.message||"خطای شبکه اجتماعی: "+res.status);return d}
function socialSplit(id){return val(id).split(/[،,؛;\n]+/).map(x=>x.trim()).filter(Boolean)}
async function loadSocial(){const box=$("emaToolResult");box.textContent="در حال بارگیری وضعیت شبکه اجتماعی و پروفایل…";try{const [s,d]=await Promise.all([socialRequest("/v1/social/status"),socialRequest("/v1/social/profile")]);if(!s.enabled){box.textContent=s.maintenanceMessage||"شبکه اجتماعی ایما موقتاً غیرفعال است.";return}const p=d.profile||{};const fields={emaName:p.display_name,emaHeadline:p.headline,emaCity:p.city,emaBio:p.bio,emaSkills:(p.skills||[]).join("، "),emaInterests:(p.interests||[]).join("، "),emaGoals:(p.goals||[]).join("، "),emaExperience:p.experience_summary,emaModes:(p.collaboration_modes||[]).join("، ")};Object.entries(fields).forEach(([id,v])=>{if($(id))$(id).value=v||""});$("emaAvailability").value=p.availability||"not_set";$("emaVisibility").value=p.visibility||"private";$("emaConsentProfile").checked=!!p.profile_processing_consent;$("emaConsentSemantic").checked=!!p.semantic_matching_consent;$("emaConsentAI").checked=!!p.ai_matching_consent;$("emaDiscoverable").checked=!!p.discoverable;box.innerHTML='<p class="ema-success">شبکه اجتماعی فعال است؛ پروفایل حساب بارگیری شد.</p><div class="ema-inline-actions"><button class="btn secondary" onclick="emaSocialDiscover()">پیدا کردن افراد مناسب</button><button class="btn secondary" onclick="emaSocialMatches()">تطبیق‌های نزدیک</button><button class="btn secondary" onclick="emaSocialRequests()">درخواست‌های ارتباط</button></div><p class="hint">نمایش عمومی و رضایت‌های پردازش و تطبیق، کنترل جداگانه خودت هستند.</p>'}catch(e){box.textContent="بارگیری پروفایل ناموفق بود: "+e.message}}
async function saveSocialProfile(){const body={displayName:val("emaName"),headline:val("emaHeadline"),city:val("emaCity"),bio:val("emaBio"),skills:socialSplit("emaSkills"),interests:socialSplit("emaInterests"),goals:socialSplit("emaGoals"),experienceSummary:val("emaExperience"),collaborationModes:socialSplit("emaModes"),availability:val("emaAvailability"),visibility:val("emaVisibility"),profileProcessingConsent:$("emaConsentProfile").checked,semanticMatchingConsent:$("emaConsentSemantic").checked,aiMatchingConsent:$("emaConsentAI").checked,discoverable:$("emaDiscoverable").checked};try{await socialRequest("/v1/social/profile",{method:"PUT",body:JSON.stringify(body)});$("emaToolResult").innerHTML='<p class="ema-success">پروفایل در حساب EMA ذخیره شد.</p><div class="ema-inline-actions"><button class="btn secondary" onclick="emaSocialDiscover()">افراد مناسب</button><button class="btn secondary" onclick="emaSocialMatches()">تطبیق‌ها</button><button class="btn secondary" onclick="emaSocialRequests()">درخواست‌ها</button></div>'}catch(e){$("emaToolResult").textContent=e.message}}
async function socialPeople(path,title){const box=$("emaToolResult");box.textContent="در حال دریافت پیشنهادها…";try{const d=await socialRequest(path),people=d.people||d.matches||[];box.innerHTML='<h4>'+title+'</h4>'+(people.map(p=>'<article class="ema-record"><div><b>'+esc(p.display_name||"کاربر EMA")+'</b><small>'+esc(p.headline||"")+' · '+esc(p.city||"")+'</small><small>'+esc((p.reasons||[]).join("؛ "))+'</small><small>امتیاز تطبیق: '+Number(p.score||0)+'/100</small></div><button class="btn secondary small" onclick="emaSocialConnect(\''+p.user_id+'\')">درخواست ارتباط</button></article>').join("")||'<p class="hint">فعلاً فردی مطابق معیارها پیدا نشد.</p>')}catch(e){box.textContent=e.message}}
async function socialRequests(){const box=$("emaToolResult");box.textContent="در حال دریافت درخواست‌ها…";try{const d=await socialRequest("/v1/social/connections/requests"),rows=d.requests||[];box.innerHTML='<h4>درخواست‌های ارتباط</h4>'+(rows.map(r=>'<article class="ema-record"><div><b>'+esc(r.direction==="incoming"?"درخواست دریافتی":"درخواست ارسالی")+'</b><small>'+esc(r.message||"بدون پیام")+' · '+esc(r.status)+'</small></div>'+(r.status==="pending"&&r.direction==="incoming"?'<span><button class="btn small" onclick="emaSocialDecision(\''+r.id+'\',\'accepted\')">پذیرش</button> <button class="btn secondary small" onclick="emaSocialDecision(\''+r.id+'\',\'declined\')">رد</button></span>':r.status==="pending"?'<button class="btn secondary small" onclick="emaSocialDecision(\''+r.id+'\',\'cancelled\')">لغو</button>':"")+'</article>').join("")||'<p class="hint">درخواستی ثبت نشده است.</p>')}catch(e){box.textContent=e.message}}
async function socialConnect(id){const message=prompt("پیام کوتاه برای درخواست ارتباط:")||"";try{await socialRequest("/v1/social/connections/requests",{method:"POST",body:JSON.stringify({recipientUserId:id,message})});toast("درخواست ارتباط ارسال شد.");socialRequests()}catch(e){toast(e.message)}}
async function socialDecision(id,decision){try{await socialRequest("/v1/social/connections/requests/"+id,{method:"PATCH",body:JSON.stringify({decision})});socialRequests()}catch(e){toast(e.message)}}

function open(id){active=id;load().then(()=>{if(id==="chat"||id==="finance"||id==="health"||id==="memory"||id==="album"||id==="studio"||id==="research"||id==="games"||id==="settings"||id==="discover"){go(id);return}if(id==="cinema"){go("discover");if($("discoverType"))$("discoverType").value="movie";return}go("tool-workspace");if($("pageTitle"))$("pageTitle").textContent=defs[id]?.[0]||id;if($("pageSub"))$("pageSub").textContent="ابزار نسخه اندروید · فضای وب EMA";render();scheduleSavedReminders(id)})}
window.emaLiveVoiceStart=startLiveVoice;window.emaLiveVoiceStop=stopLiveVoice;
window.emaSocialDiscover=()=>socialPeople("/v1/social/discover","افراد پیشنهادی");window.emaSocialMatches=()=>socialPeople("/v1/social/matches","تطبیق‌های نزدیک");window.emaSocialRequests=socialRequests;window.emaSocialConnect=socialConnect;window.emaSocialDecision=socialDecision;
window.emaTrailStart=startTrailRecording;window.emaTrailStop=stopTrailRecording;window.emaOpenTool=open;window.emaRunTool=run;window.emaSaveTool=save;window.emaDeleteRecord=del;window.emaEditJournal=editJournal;window.emaStartSpeech=startSpeech;window.emaStopSpeech=stopSpeech;window.emaGetLocation=getLocation;
})();
package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.content.Context
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring

private data class EmaPlusTool(val id:String,val fa:String,val en:String,val hintFa:String,val hintEn:String,val paid:Boolean=false)

private fun domainColor(id:String):Color = when(id) {
    "leisure" -> Color(0xFFFFB86B)
    "smart" -> Color(0xFFB69CFF)
    "create" -> Color(0xFFFF9DAD)
    "voice" -> Color(0xFF75C9FF)
    else -> Color(0xFF65D99A)
}
private fun domainIcon(id:String) = when(id) {
    "leisure" -> Icons.Default.SportsEsports
    "smart" -> Icons.Default.Psychology
    "create" -> Icons.Default.Palette
    "voice" -> Icons.Default.GraphicEq
    else -> Icons.Default.Favorite
}
private fun toolIcon(id:String) = when(id) {
    "thinkroom" -> Icons.Default.Lightbulb
    "appbuilder" -> Icons.Default.Build
    "semantic" -> Icons.Default.Search
    "safety" -> Icons.Default.Security
    "markets" -> Icons.Default.TrendingUp
    "finance" -> Icons.Default.AccountBalanceWallet
    "instagram" -> Icons.Default.CameraAlt
    "news" -> Icons.Default.Newspaper
    "settings" -> Icons.Default.Settings
    "dna" -> Icons.Default.Fingerprint
    "planner" -> Icons.Default.EventNote
    "future" -> Icons.Default.AutoAwesome
    "productlens" -> Icons.Default.ShoppingBag
    "pccontrol" -> Icons.Default.Computer
    "image" -> Icons.Default.Image
    "professionalvideo","freevideo" -> Icons.Default.Videocam
    "video" -> Icons.Default.Movie
    "musiccreation" -> Icons.Default.MusicNote
    "music" -> Icons.Default.Headphones
    "cinema" -> Icons.Default.LocalMovies
    "album" -> Icons.Default.PhotoLibrary
    "podcast" -> Icons.Default.Podcasts
    "chat" -> Icons.Default.Chat
    "live" -> Icons.Default.Mic
    "stt" -> Icons.Default.RecordVoiceOver
    "tts" -> Icons.Default.TextFields
    "voicechanger" -> Icons.Default.GraphicEq
    "health" -> Icons.Default.Favorite
    "medication" -> Icons.Default.Medication
    "sport" -> Icons.Default.FitnessCenter
    "travel" -> Icons.Default.Flight
    "trail" -> Icons.Default.Terrain
    "journal" -> Icons.Default.MenuBook
    "memory" -> Icons.Default.Psychology
    "emasocial" -> Icons.Default.Groups
    "wrapped" -> Icons.Default.CalendarMonth
    "games" -> Icons.Default.SportsEsports
    else -> Icons.Default.AutoAwesome
}
private data class EmaPlusDomain(val id:String,val fa:String,val en:String,val hintFa:String,val hintEn:String,val tools:List<EmaPlusTool>)

@Composable
fun EmaPlusUnifiedHub(isEnglish:Boolean,onClose:()->Unit,onWallet:()->Unit,accessToken:String,gatewayUrl:String,onOpenTool:(String)->Unit) {
    val domains = remember {
        listOf(
            EmaPlusDomain("leisure","اوقات فراغت","Leisure","موسیقی، فیلم، پادکست و بازی؛ برای وقت آزاد و سرگرمی","Music, movies, podcasts and games for your free time", listOf(
                EmaPlusTool("music","گوش دادن به موسیقی","Listen to music","کشف آهنگ و هنرمند، جست‌وجو و پیش‌نمایش موسیقی","Discover songs and artists, search and preview tracks"),
                EmaPlusTool("cinema","فیلم و سینما","Movies & cinema","مرور فیلم و سریال و پخش عنوان‌های رایگان و قانونی","Browse movies and series and stream free legal titles"),
                EmaPlusTool("podcast","پادکست","Podcasts","کشف پادکست رایگان، افزودن RSS و پخش قسمت‌ها","Discover podcasts, add RSS feeds and play episodes"),
                EmaPlusTool("games","بازی‌ها و سرگرمی","Games & entertainment","پانتومیم و سرگرمی تعاملی؛ بازی‌های داستانی بیشتر در حال توسعه","Charades and interactive fun; more story games in development")
            )),
            EmaPlusDomain("smart","هوشمندی و ابزارهای فکری","Smart tools & intelligence","تحلیل، برنامه‌ریزی، شناخت و تصمیم‌سازی","Analysis, planning and decisions", listOf(
                EmaPlusTool("thinkroom","اتاق فکر","Think room","ایده‌پردازی، نقد چندجانبه و تبدیل ایده به پروژه","Brainstorming, critique and project planning",true),
                EmaPlusTool("appbuilder","ساخت اپلیکیشن","App builder","طراحی و ساخت اپلیکیشن با ابزارهای هوشمند","Design and build apps with AI tools"),
                EmaPlusTool("semantic","جست‌وجوی معنایی","Semantic search","پیدا کردن اطلاعات بر اساس مفهوم و معنا","Find information by meaning and context"),
                EmaPlusTool("safety","بررسی ایمنی محتوا","Content safety","بررسی و پالایش محتوای متنی و چندرسانه‌ای","Review and moderate text and media"),
                EmaPlusTool("markets","نبض بازار","Market pulse","قیمت‌ها، روند ۲۴ساعته و هفتگی، حجم و ریسک دارایی‌ها","Prices, trends, volume and asset risk",true),
                EmaPlusTool("finance","دفتر مالی","Finance","ثبت درآمد و هزینه، دسته‌بندی و گزارش مالی","Track income, expenses and reports"),
                EmaPlusTool("instagram","تحلیل اینستاگرام","Instagram analytics","تحلیل بازدید، تعامل و عملکرد محتوا و پیشنهاد رشد","Analyze reach, engagement and content",true),
                EmaPlusTool("news","اخبار مهم","Important news","پیگیری خبرهای ایران و جهان همراه منبع و زمان انتشار","Follow news with sources and timestamps"),
                EmaPlusTool("settings","تنظیمات EMA","EMA settings","مدیریت اتصال‌ها، مدل‌ها و حریم خصوصی","Manage connections, models and privacy"),
                EmaPlusTool("dna","DNA من","My digital identity","شناخت علایق و ترجیحات و ساخت پروفایل شخصی با تأیید کاربر","User-approved profile of interests and preferences"),
                EmaPlusTool("planner","نوت‌بوک و برنامه‌ریز","Notebook & planner","ثبت کارها، تاریخ و ساعت و دریافت اعلان یادآوری","Save tasks, dates and reminders"),
                EmaPlusTool("future","آزمایشگاه آینده","Future lab","۱۲ تجربه فکری برای نقد، خلاقیت و تصمیم‌گیری","12 thought experiments",true),
                EmaPlusTool("productlens","Real Price؛ لنز محصول","Real Price · Product lens","شناسایی کالا از تصویر و مقایسه قیمت فروشگاه‌های ایران و جهان","Identify products and compare prices"),
                EmaPlusTool("pccontrol","اتصال به کامپیوتر","Connect to computer","اتصال امن به Desktop Bridge و اجرای فرمان‌های مجاز از گوشی","Secure Desktop Bridge and approved remote actions")
            )),
            EmaPlusDomain("create","خلق محتوا و رسانه","Create & media","تصویر، ویدئو، موسیقی و آرشیو آثار","Images, video, music and media", listOf(
                EmaPlusTool("image","استودیوی تصویر","Image studio","ساخت و ویرایش تصویر با مدل‌های تصویری","Create and edit images"),
                EmaPlusTool("professionalvideo","ساخت ویدیوی پیشرفته","Advanced video studio","تولید ویدئو با مدل‌های حرفه‌ای و ورودی‌های مرجع","Generate video with advanced models",true),
                EmaPlusTool("freevideo","ساخت ویدیو رایگان مبتدی","Free beginner video","ساخت ویدئوی ساده از متن یا تصویر با سهمیه محدود","Create simple videos from text or images"),
                EmaPlusTool("video","استودیو ایما؛ تدوین ویدئو","EMA video editor","وارد کردن چند کلیپ، پیش‌نمایش، جابه‌جایی و خروجی MP4","Import, preview, reorder and export MP4"),
                EmaPlusTool("musiccreation","ساخت موسیقی با هوش مصنوعی","AI music creation","ساخت قطعه موسیقی و جلوه‌های صوتی با مدل‌های هوشمند","Create music and sound effects",true),
                EmaPlusTool("album","آلبوم تصاویر من","My image album","نگهداری و مدیریت تصاویر و آثار ساخته‌شده","Store and manage generated images")
            )),
            EmaPlusDomain("voice","گفت‌وگو و ابزارهای صدا","Conversation & voice","چت، مکالمه زنده و پردازش گفتار","Chat, live conversation and speech", listOf(
                EmaPlusTool("chat","گفت‌وگوی متنی","Text chat","گفت‌وگو با مدل‌های متصل به EMA","Chat with EMA models"),
                EmaPlusTool("live","مکالمه زنده","Live conversation","گفت‌وگوی صوتی زنده و دوطرفه","Two-way live voice"),
                EmaPlusTool("stt","تبدیل گفتار به متن","Speech to text","تبدیل فایل یا صدای گفتاری به نوشته","Transcribe spoken audio"),
                EmaPlusTool("tts","تبدیل متن به گفتار","Text to speech","خواندن متن با صدای مصنوعی","Read text aloud"),
                EmaPlusTool("voicechanger","تغییر و پردازش صدا","Voice changer","تغییر، تبدیل و پردازش صدای ورودی","Transform and process voice")
            )),
            EmaPlusDomain("life","زندگی و فضای شخصی","Personal life & workspaces","سلامت، ورزش، سفر، سرگرمی، خاطرات و ارتباطات","Health, fitness, travel, entertainment and memories", listOf(
                EmaPlusTool("health","سلامت و تغذیه","Health & nutrition","ثبت وعده و مقدار غذا، کالری و مراقبت‌های روزانه؛ بدون حدس‌زدن اطلاعات نامشخص","Log meals, portions, calories and daily care"),
                EmaPlusTool("medication","یادآور دارو","Medication reminders","ثبت دارو و ساعت مصرف و دریافت اعلان روزانه روی گوشی","Medication schedules and phone reminders"),
                EmaPlusTool("sport","باشگاه ورزش","Sports & fitness","ثبت تمرین با متن یا صدا، نوع فعالیت، مدت، مسافت و سوابق","Log workouts, activity, duration, distance and history"),
                EmaPlusTool("travel","سفر و هم‌سفرها","Travel & companions","ثبت مقصد، تاریخ، همراهان و هزینه‌ها و آماده‌سازی برنامه سفر","Plan destinations, dates, companions and expenses"),
                EmaPlusTool("trail","Naeem Trail؛ طبیعت‌گردی","Naeem Trail · Outdoors","برنامه مسیر و مقصد طبیعت‌گردی؛ ثبت خودکار GPS و نقشه آفلاین در حال تکمیل","Plan outdoor routes; GPS and offline maps in progress"),
                EmaPlusTool("journal","روزنگار من","My journal","مرور اتفاق‌ها و ثبت‌های روزانه به ترتیب زمان","Review daily events chronologically"),
                EmaPlusTool("memory","حافظه هوشمند","Smart memory","ثبت نکته‌های مهم با تأیید کاربر و استفاده در گفت‌وگوهای بعدی","Save approved notes for future conversations"),
                EmaPlusTool("emasocial","شبکه اجتماعی EMA","EMA social network","شناخت علایق و مهارت‌ها و پیشنهاد ارتباط و همکاری با رضایت کاربران","Match people for connection and collaboration"),
                EmaPlusTool("wrapped","روایت هفته و ماه","Weekly & monthly recap","گزارش هفتگی و ماهانه از داده‌های مالی، ورزشی و روزنگار","Weekly and monthly summaries from saved data"),
            ))
        )
    }
    val detailsFa = remember { mapOf(
        "health" to "امکانات: ثبت غذا و مقدار مصرف، محاسبه و ثبت کالری، مرور سوابق تغذیه و پیگیری مراقبت‌های روزانه. برای موارد نامشخص، سیستم نباید مقدار یا کالری را حدس بزند.",
        "games" to "امکانات: بازی پانتومیم و هدایت بازی با کمک دستیار؛ ساخت معما و چالش. بازی‌های داستانی و چندنفره پیشرفته هنوز در حال توسعه‌اند.",
        "cinema" to "امکانات: مرور فیلم و سریال، انتخاب عنوان و پخش در پلیر درون‌برنامه‌ای و تمام‌صفحه؛ دسترسی هر عنوان به کشور و مجوز پخش وابسته است.",
        "podcast" to "امکانات: جست‌وجوی پادکست رایگان، افزودن فید RSS عمومی، مرور قسمت‌ها، پخش درون‌برنامه‌ای و نگه‌داشتن موارد دلخواه.",
        "sport" to "امکانات: ثبت تمرین از متن یا گفتار، تشخیص نوع فعالیت و مدت و مسافت، تأیید جزئیات و نگهداری سوابق ورزشی.",
        "travel" to "امکانات: ثبت مقصد، تاریخ، همراهان و بودجه؛ استخراج جزئیات از گفت‌وگو، پرسیدن اطلاعات ناقص و نمایش خلاصه برنامه برای تأیید.",
        "trail" to "امکانات: برنامه‌ریزی مسیر و مقصد طبیعت‌گردی؛ ثبت خودکار مسیر GPS و نقشه آفلاین هنوز کامل نشده است.",
        "finance" to "امکانات: ثبت درآمد و هزینه از گفت‌وگو، استخراج مبلغ و تاریخ و دسته‌بندی، پرسیدن ابهام‌ها و ثبت پس از تأیید کاربر.",
        "wrapped" to "امکانات: مرور گزارش هفت روز اخیر یا ماه جاری بر اساس اطلاعات ذخیره‌شده در دفتر مالی، ورزش و روزنگار؛ گزارش داده ساختگی تولید نمی‌کند.",
        "journal" to "امکانات: مرور اتفاق‌ها و مواردی که در گفت‌وگو یا فضاهای تخصصی ثبت شده‌اند، به ترتیب زمان.",
        "medication" to "امکانات: تعریف دارو و ساعت مصرف و دریافت یادآوری محلی روزانه از اعلان‌های گوشی.",
        "memory" to "امکانات: آماده‌سازی نکته برای ذخیره، نمایش به کاربر و ثبت پس از اجازه؛ استفاده از یادداشت‌های ذخیره‌شده در گفتگوهای بعدی.",
        "dna" to "امکانات: ثبت شناخت‌های پایدار از گفته‌های خود کاربر همراه با منبع و درجه اطمینان؛ بدون ذخیره حدس‌های بی‌پایه.",
        "album" to "امکانات: نگهداری و مرور تصاویر تولیدشده و مدیریت آرشیو آثار.",
        "productlens" to "امکانات: دریافت عکس محصول، شناسایی کالا و جست‌وجوی جداگانه فروشگاه‌های ایرانی و خارجی برای مقایسه قیمت؛ قیمت نهایی را در سایت فروشنده بررسی کن.",
        "video" to "امکانات: وارد کردن چند ویدئو، پیش‌نمایش، تغییر ترتیب کلیپ‌ها و ترکیب محلی آن‌ها در خروجی MP4؛ ابزارهای پیشرفته‌تر در حال توسعه‌اند.",
        "freevideo" to "امکانات: تولید ویدئوی ساده از متن یا تصویر در مسیر رایگان و با سهمیه محدود سرویس.",
        "professionalvideo" to "امکانات: تولید ویدئو با مدل‌های حرفه‌ای از متن، تصویر یا ویدئوی مرجع؛ هزینه به مدل و مدت خروجی وابسته است.",
        "musiccreation" to "امکانات: ساخت قطعه موسیقی و جلوه صوتی با مدل‌های هوش مصنوعی پولی؛ جدا از بخش جست‌وجو و شنیدن موسیقی.",
        "music" to "امکانات: کشف آهنگ و هنرمند، جست‌وجو و پیش‌نمایش موسیقی؛ پیشنهادها می‌توانند از گفت‌وگو با دستیار شروع شوند.",
        "instagram" to "امکانات: بررسی دستی آمار، نرخ تعامل، بازدید و عملکرد محتوا و ارائه پیشنهاد رشد؛ تحلیل خودکار نیازمند اتصال رسمی و مجوزهای Meta است.",
        "thinkroom" to "امکانات: بررسی ایده با چند زاویه فکری، جست‌وجوی وب و تبدیل نتیجه به پروژه و قدم‌های اجرایی.",
        "future" to "امکانات: ۱۲ تجربه فکری برای نقد، خلاقیت و تصمیم‌گیری؛ حافظه پایدار و زمان‌بندی مستقل همه تجربه‌ها هنوز کامل نیست.",
        "news" to "امکانات برنامه‌ریزی‌شده: گردآوری خبر از منابع معتبر، حذف تکراری‌ها، دسته‌بندی و خلاصه همراه منبع و زمان انتشار؛ دریافت زنده خبر هنوز فعال نشده است.",
        "pccontrol" to "امکانات: اتصال به برنامه Desktop Bridge روی رایانه، مشاهده وضعیت اتصال و ارسال فرمان‌های مجاز از گوشی."
    ) }
    val context = LocalContext.current
    val orderPreferences = remember(context) { context.getSharedPreferences("ema_hub_preferences", Context.MODE_PRIVATE) }
    var domainOrder by remember {
        mutableStateOf(orderPreferences.getString("domain_order", "").orEmpty().split(",").filter { id -> id.isNotBlank() && domains.any { it.id == id } })
    }
    val orderedDomains = remember(domains, domainOrder) {
        domainOrder.mapNotNull { id -> domains.firstOrNull { it.id == id } } + domains.filterNot { domain -> domainOrder.contains(domain.id) }
    }
    val currentOrderedDomains by rememberUpdatedState(orderedDomains)
    val domainListState = rememberLazyListState()
    var draggingDomainId by remember { mutableStateOf<String?>(null) }
    var dragOffsetY by remember { mutableStateOf(0f) }
    var query by remember { mutableStateOf("") }
    var priceFilter by remember { mutableStateOf("all") }
    var selectedDomainId by remember { mutableStateOf<String?>(null) }
    var paidAccess by remember { mutableStateOf(false) }
    LaunchedEffect(accessToken,gatewayUrl) {
        paidAccess=false
        if(accessToken.isNotBlank() && gatewayUrl.isNotBlank()) {
            paidAccess=runCatching { BillingClient(gatewayUrl).hasPaidAccess(accessToken) }.getOrDefault(false)
        }
    }
    val allTools=domains.flatMap { d -> d.tools.map { d to it } }
    val q=query.trim()
    val selectedDomain=domains.firstOrNull { it.id==selectedDomainId }
    val visible=allTools.filter { (d,t) ->
        (selectedDomainId==null || d.id==selectedDomainId) &&
            (q.isEmpty() || listOf(t.fa,t.en,t.hintFa,t.hintEn,d.fa,d.en,detailsFa[t.id].orEmpty()).any { it.contains(q,true) }) &&
            (priceFilter == "all" || (priceFilter == "free" && !t.paid) || (priceFilter == "paid" && t.paid))
    }

    Box(
        Modifier.fillMaxSize()
            .background(Brush.verticalGradient(listOf(SupraGlass.Night,SupraGlass.Deep,SupraGlass.Night)))
            .padding(horizontal=16.dp,vertical=12.dp)
    ) {
        Column(Modifier.fillMaxSize(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically) {
                if(selectedDomain!=null) {
                    IconButton(onClick={ selectedDomainId=null; query="" }) {
                        Icon(Icons.Default.ArrowBack,null,tint=Color.White)
                    }
                } else {
                    Surface(shape=RoundedCornerShape(13.dp),color=SupraGlass.GlassStrong,
                        border=androidx.compose.foundation.BorderStroke(1.dp,SupraGlass.Blue)) {
                        Icon(Icons.Default.AutoAwesome,null,tint=SupraGlass.Ice,modifier=Modifier.padding(9.dp).size(23.dp))
                    }
                }
                Column(Modifier.weight(1f).padding(start=8.dp),verticalArrangement=Arrangement.spacedBy(2.dp)) {
                    Text("EMA PLUS",color=SupraGlass.Ice,fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.8.sp)
                    Text(
                        if(selectedDomain==null) { if(isEnglish) "Your creative & intelligent space" else "فضای خلاقیت و هوشمندی ایما" }
                        else if(isEnglish) selectedDomain.en else selectedDomain.fa,
                        color=Color.White,fontSize=18.sp,fontWeight=FontWeight.Bold,maxLines=1
                    )
                    Text(
                        if(selectedDomain==null) { if(isEnglish) "Choose a category to see its tools" else "یک دسته را انتخاب کن تا ابزارهایش را ببینی" }
                        else if(isEnglish) selectedDomain.hintEn else "برای جابه‌جایی، کارت را چند لحظه نگه دار و بکش",
                        color=SupraGlass.Muted,fontSize=10.sp,maxLines=1
                    )
                }
                TextButton(onClick=onWallet) { Text(if(isEnglish) "Wallet" else "کیف پول",color=SupraGlass.Ice) }
                IconButton(onClick=onClose) { Icon(Icons.Default.Close,null,tint=Color.White) }
            }
            if(selectedDomain==null) {
                Surface(
                    modifier=Modifier.fillMaxWidth(),
                    color=SupraGlass.GlassStrong,
                    shape=RoundedCornerShape(18.dp),
                    border=androidx.compose.foundation.BorderStroke(1.dp,SupraGlass.Blue.copy(alpha=.55f))
                ) {
                    Row(
                        Modifier.fillMaxWidth().background(Brush.horizontalGradient(listOf(SupraGlass.Blue.copy(alpha=.22f), SupraGlass.GlassStrong, Color(0xFF29233A)))).padding(horizontal=15.dp,vertical=13.dp),
                        verticalAlignment=Alignment.CenterVertically,
                        horizontalArrangement=Arrangement.spacedBy(12.dp)
                    ) {
                        Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                            Text(if(isEnglish) "CREATE · THINK · DO" else "خلق کن · فکر کن · اجرا کن",color=SupraGlass.Ice,fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.1.sp)
                            Text(if(isEnglish) "One space for all your tools" else "همه ابزارهای ایما، یک‌جا و منظم",color=Color.White,fontSize=14.sp,fontWeight=FontWeight.Bold)
                            Text(if(isEnglish) "Free and paid features are clearly separated." else "ابزارهای رایگان و پولی را جداگانه ببین و انتخاب کن.",color=SupraGlass.Muted,fontSize=10.sp)
                        }
                        Surface(shape=RoundedCornerShape(15.dp),color=SupraGlass.Blue.copy(alpha=.18f)) {
                            Icon(Icons.Default.AutoAwesome,null,tint=SupraGlass.Ice,modifier=Modifier.padding(13.dp).size(28.dp))
                        }
                    }
                }
            }
            OutlinedTextField(
                value=query,onValueChange={query=it},modifier=Modifier.fillMaxWidth(),singleLine=true,
                placeholder={Text(if(isEnglish) "Search tools" else "نام ابزار را جست‌وجو کن")},
                leadingIcon={Icon(Icons.Default.Search,null)},
                trailingIcon={ if(query.isNotBlank()) IconButton(onClick={query=""}) { Icon(Icons.Default.Close,null) } },
                shape=RoundedCornerShape(15.dp),
                colors=OutlinedTextFieldDefaults.colors(
                    focusedBorderColor=SupraGlass.Blue,unfocusedBorderColor=SupraGlass.Edge,
                    focusedTextColor=Color.White,unfocusedTextColor=Color.White,
                    focusedPlaceholderColor=SupraGlass.Muted,unfocusedPlaceholderColor=SupraGlass.Muted
                )
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                listOf("all" to (if(isEnglish) "All tools" else "همه ابزارها"), "free" to (if(isEnglish) "Free" else "رایگان"), "paid" to (if(isEnglish) "Paid" else "پولی")).forEach { (key, label) ->
                    FilterChip(
                        selected = priceFilter == key,
                        onClick = { priceFilter = key },
                        label = { Text(label, fontSize = 11.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = SupraGlass.GlassStrong,
                            selectedLabelColor = SupraGlass.Ice,
                            labelColor = SupraGlass.Muted
                        )
                    )
                }
                Spacer(Modifier.weight(1f))
                Text(visible.size.toString() + " " + (if(isEnglish) "tools" else "ابزار"), color = SupraGlass.Muted, fontSize = 10.sp, modifier = Modifier.align(Alignment.CenterVertically))
            }
            if(selectedDomain==null && q.isBlank() && priceFilter=="all") {
                LazyColumn(state=domainListState,modifier=Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(12.dp),
                    contentPadding=PaddingValues(bottom=10.dp)) {
                    items(orderedDomains,key={it.id}) { domain ->
                        val accent=domainColor(domain.id)
                        val isDragging = draggingDomainId == domain.id
                        val cardScale by animateFloatAsState(
                            targetValue = if (isDragging) 1.035f else 1f,
                            animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
                            label = "domain-card-scale"
                        )
                        Surface(
                            onClick={ if (draggingDomainId == null) { selectedDomainId=domain.id; query="" } },
                            modifier=Modifier.fillMaxWidth()
                                .graphicsLayer {
                                    scaleX = cardScale
                                    scaleY = cardScale
                                    translationY = if (isDragging) dragOffsetY else 0f
                                    shadowElevation = if (isDragging) 24.dp.toPx() else 2.dp.toPx()
                                }
                                .pointerInput(domain.id) {
                                    detectDragGesturesAfterLongPress(
                                        onDragStart = { draggingDomainId = domain.id; dragOffsetY = 0f },
                                        onDragEnd = { draggingDomainId = null; dragOffsetY = 0f },
                                        onDragCancel = { draggingDomainId = null; dragOffsetY = 0f },
                                        onDrag = { change, amount ->
                                            change.consume()
                                            if (draggingDomainId == domain.id) {
                                                dragOffsetY += amount.y
                                                val visibleItems = domainListState.layoutInfo.visibleItemsInfo
                                                val draggedInfo = visibleItems.firstOrNull { it.key == domain.id }
                                                val fromIndex = currentOrderedDomains.indexOfFirst { it.id == domain.id }
                                                if (draggedInfo != null && fromIndex >= 0) {
                                                    val draggedCenter = draggedInfo.offset + draggedInfo.size / 2 + dragOffsetY
                                                    val targetInfo = visibleItems.firstOrNull { info ->
                                                        info.key != domain.id && if (dragOffsetY > 0f) {
                                                            info.index > draggedInfo.index && draggedCenter > info.offset + info.size / 2
                                                        } else {
                                                            info.index < draggedInfo.index && draggedCenter < info.offset + info.size / 2
                                                        }
                                                    }
                                                    if (targetInfo != null) {
                                                        val mutable = currentOrderedDomains.toMutableList()
                                                        val moved = mutable.removeAt(fromIndex)
                                                        mutable.add(targetInfo.index.coerceIn(0, mutable.size), moved)
                                                        domainOrder = mutable.map { it.id }
                                                        orderPreferences.edit().putString("domain_order", domainOrder.joinToString(",")).apply()
                                                        dragOffsetY = 0f
                                                    }
                                                }
                                            }
                                        }
                                    )
                                },
                            color=if(isDragging) SupraGlass.GlassStrong else SupraGlass.Glass,shape=RoundedCornerShape(20.dp),
                            border=androidx.compose.foundation.BorderStroke(if(isDragging) 2.dp else 1.dp,accent.copy(alpha=if(isDragging) .85f else .42f)),
                            shadowElevation=if(isDragging) 18.dp else 2.dp
                        ) {
                            Row(Modifier.fillMaxWidth().padding(15.dp),verticalAlignment=Alignment.CenterVertically,
                                horizontalArrangement=Arrangement.spacedBy(13.dp)) {
                                Surface(shape=RoundedCornerShape(15.dp),color=accent.copy(alpha=.16f)) {
                                    Icon(domainIcon(domain.id),null,tint=accent,modifier=Modifier.padding(13.dp).size(28.dp))
                                }
                                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                                    Text(if(isEnglish) domain.en else domain.fa,color=Color.White,fontSize=14.sp,fontWeight=FontWeight.Bold)
                                    Text(if(isEnglish) domain.hintEn else domain.hintFa,color=SupraGlass.Ice,fontSize=10.sp,maxLines=2)
                                    Text(domain.tools.size.toString()+" "+(if(isEnglish) "tools" else "ابزار"),
                                        color=accent,fontSize=10.sp,fontWeight=FontWeight.Bold)
                                }
                                Icon(Icons.Default.DragHandle,null,tint=accent.copy(alpha=.9f),modifier=Modifier.size(23.dp))
                                Icon(Icons.Default.ChevronLeft,null,tint=accent,modifier=Modifier.size(24.dp))
                            }
                        }
                    }
                }
            } else {
                LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(9.dp),
                    contentPadding=PaddingValues(bottom=10.dp)) {
                    if(visible.isEmpty()) {
                        item { Text(if(isEnglish) "No matching tools" else "ابزاری پیدا نشد",
                            color=SupraGlass.Muted,modifier=Modifier.padding(16.dp)) }
                    } else {
                        items(visible,key={it.second.id}) { (domain,tool) ->
                            val accent=domainColor(domain.id)
                            val locked=tool.paid && !paidAccess
                            Surface(
                                onClick={ if(locked) onWallet() else onOpenTool(tool.id) },
                                modifier=Modifier.fillMaxWidth(),
                                color=SupraGlass.Glass,shape=RoundedCornerShape(15.dp),
                                border=androidx.compose.foundation.BorderStroke(1.dp,accent.copy(alpha=.24f))
                            ) {
                                Row(Modifier.fillMaxWidth().padding(horizontal=12.dp,vertical=11.dp),
                                    verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                                    Surface(shape=RoundedCornerShape(11.dp),color=accent.copy(alpha=.14f)) {
                                        Icon(toolIcon(tool.id),null,tint=accent,modifier=Modifier.padding(9.dp).size(20.dp))
                                    }
                                    Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)) {
                                        Text(if(isEnglish) tool.en else tool.fa,color=Color.White,fontSize=13.sp,fontWeight=FontWeight.SemiBold)
                                        Text(
                                            if(isEnglish) tool.hintEn else (detailsFa[tool.id] ?: tool.hintFa),
                                            color=SupraGlass.Muted,fontSize=10.sp,maxLines=2
                                        )
                                        if(q.isNotBlank() && selectedDomain==null) {
                                            Text(if(isEnglish) domain.en else domain.fa,color=accent,fontSize=9.sp)
                                        }
                                    }
                                    if(locked) Text(if(isEnglish) "PAID" else "پولی",color=SupraGlass.Violet,fontSize=9.sp,fontWeight=FontWeight.Bold)
                                    Icon(Icons.Default.ChevronLeft,null,tint=accent,modifier=Modifier.size(20.dp))
                                }
                            }
                        }
                    }
                }
            }
            Text(
                if(isEnglish) "Tap a category, then tap a tool to open it."
                else "یک‌بار روی دسته و بعد روی ابزار بزن تا مستقیم باز شود.",
                color=SupraGlass.Muted,style=MaterialTheme.typography.labelSmall
            )
        }
    }
}

@Composable
private fun ToolRow(tool:EmaPlusTool,isEnglish:Boolean,detail:String,locked:Boolean,accent:Color,selected:Boolean,onToggle:()->Unit,onOpen:()->Unit) {
    Surface(onClick=onToggle,modifier=Modifier.fillMaxWidth(),color=if(selected) SupraGlass.GlassStrong else SupraGlass.Glass,shape=RoundedCornerShape(11.dp),border=androidx.compose.foundation.BorderStroke(1.dp,accent.copy(alpha=if(selected).42f else .18f))) {
        Column(Modifier.fillMaxWidth().padding(horizontal=9.dp,vertical=7.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                Surface(shape=RoundedCornerShape(8.dp),color=accent.copy(alpha=.13f)) { Icon(toolIcon(tool.id),null,tint=accent,modifier=Modifier.padding(6.dp).size(17.dp)) }
                Text(if(isEnglish) tool.en else tool.fa,color=Color.White,fontSize=12.sp,fontWeight=FontWeight.SemiBold,modifier=Modifier.weight(1f))
                if(tool.paid) Text(if(isEnglish) "PAID" else "پولی",color=SupraGlass.Violet,fontSize=9.sp,fontWeight=FontWeight.Bold)
                Icon(if(selected) Icons.Default.ExpandLess else Icons.Default.ExpandMore,null,tint=SupraGlass.Blue,modifier=Modifier.size(19.dp))
            }
            if(selected) {
                Text(detail,color=SupraGlass.Ice,fontSize=10.sp,lineHeight=14.sp)
                if(locked) Text(if(isEnglish) "Wallet or active subscription required" else "برای استفاده، اعتبار یا اشتراک لازم است",color=SupraGlass.Violet,fontSize=9.sp)
                Button(onClick=onOpen,modifier=Modifier.align(Alignment.End),contentPadding=PaddingValues(horizontal=13.dp,vertical=5.dp),shape=RoundedCornerShape(9.dp),colors=ButtonDefaults.buttonColors(containerColor=accent.copy(alpha=.2f),contentColor=Color.White)) {
                    Text(if(locked) { if(isEnglish) "Open wallet" else "رفتن به کیف پول" } else { if(isEnglish) "Open tool" else "ورود به ابزار" },fontSize=10.sp)
                }
            }
        }
    }
}

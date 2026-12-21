package com.ema.junior

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.JuniorNewsItem

private val DiscoveryCanvas = Color(0xFF08090C)
private val DiscoveryPanel = Color(0xFF17181E)
private val DiscoveryText = Color(0xFFF0EFF3)
private val DiscoveryMuted = Color(0xFFB4B2BC)
private val DiscoveryCyan = Color(0xFFB7C7DC)
private val DiscoveryGold = Color(0xFFE5C995)
private val DiscoveryViolet = Color(0xFFB5A2C9)

private data class JuniorStory(val category:String,val title:String,val summary:String,val detail:String,val readTime:String)
private val juniorStories = listOf(
 JuniorStory("فناوری","هوش مصنوعی چطور تصویر می‌سازد؟","مدل‌های تصویری از الگوهای فراوان یاد می‌گیرند و از توضیح تو تصویر تازه‌ای می‌سازند.","هوش مصنوعی مولد با دیدن نمونه‌های بسیار، رابطه‌ی میان واژه‌ها و ویژگی‌های تصویری را یاد می‌گیرد. وقتی تو می‌نویسی «یک شهر شناور روی ابرها»، مدل تلاش می‌کند تصویری بسازد که با این توصیف هماهنگ باشد. این تصویر الزاماً عکس واقعی نیست؛ ممکن است کاملاً خیالی باشد. همیشه درباره‌ی تصویرهای ساختگی سؤال بپرس و آن‌ها را با واقعیت اشتباه نگیر.","۳ دقیقه"),
 JuniorStory("فضا","چرا ماه شکل‌های متفاوتی دارد؟","ماهِ هلالی، نیمه و کامل در واقع با نور خورشید و جایگاه ماه ارتباط دارند.","ماه خودش نور تولید نمی‌کند؛ نور خورشید را بازتاب می‌دهد. از زمین، بخش روشن‌شده‌ی ماه را در زاویه‌های مختلف می‌بینیم. به این تغییرها فازهای ماه می‌گویند. یک ماه قمری تقریباً ۲۹٫۵ روز طول می‌کشد. می‌توانی طی یک ماه، هر شب شکل ماه را نقاشی کنی و تغییرش را دنبال کنی.","۲ دقیقه"),
 JuniorStory("طبیعت","درخت‌ها چگونه آب را بالا می‌برند؟","ریشه‌ها آب را جذب می‌کنند و مسیرهای باریک در تنه، آن را به برگ‌ها می‌رسانند.","آب از خاک وارد ریشه می‌شود و در لوله‌های بسیار باریکی به نام آوند چوبی حرکت می‌کند. تبخیر آب از سطح برگ‌ها به کشیده‌شدن آب به سمت بالا کمک می‌کند. این فرایند بخشی از چرخه‌ی آب در گیاه است. برای دیدن رگبرگ‌ها، یک برگ افتاده را با دقت نگاه کن؛ لازم نیست به گیاه زنده آسیب بزنی.","۳ دقیقه"),
 JuniorStory("بازی و طراحی","بازی خوب فقط گرافیک قشنگ نیست","قانون‌های روشن، بازخورد خوب و چالش منصفانه بازی را جذاب می‌کنند.","یک بازی خوب معمولاً هدف روشن، قانون قابل فهم، بازخورد سریع و درجه‌ی سختی مناسب دارد. اگر مرحله خیلی آسان باشد، خسته‌کننده می‌شود؛ اگر بیش از حد سخت باشد، بازیکن ناامید می‌شود. طراح بازی با آزمایش و گرفتن نظر بازیکنان، تعادل را پیدا می‌کند. یک بازی کاغذی کوچک طراحی کن و از دوست یا خانواده بخواه امتحانش کنند.","۴ دقیقه"),
 JuniorStory("علوم","چرا آسمان روز آبی دیده می‌شود؟","مولکول‌های هوا نور آبی خورشید را بیشتر از رنگ‌های دیگر پراکنده می‌کنند.","نور خورشید ترکیبی از رنگ‌های گوناگون است. وقتی نور وارد جو زمین می‌شود، مولکول‌های کوچک هوا طول موج‌های کوتاه‌تر، مثل آبی، را بیشتر در جهت‌های مختلف پخش می‌کنند. به این پدیده پراکندگی رایلی می‌گویند. نزدیک غروب، نور مسیر طولانی‌تری در جو می‌پیماید و رنگ‌های گرم بیشتر به چشم می‌آیند.","۳ دقیقه"),
 JuniorStory("زندگی و مهارت","چطور یک خبر را بررسی کنیم؟","قبل از بازنشر، منبع، تاریخ و شواهد خبر را بررسی کن.","برای بررسی یک خبر، اول ببین چه کسی آن را منتشر کرده و آیا منبع اصلی مشخص است. تاریخ انتشار را نگاه کن؛ گاهی خبر قدیمی دوباره پخش می‌شود. سپس همان موضوع را در چند منبع معتبر و مستقل بررسی کن. تیتر هیجان‌انگیز به‌تنهایی مدرک نیست. اگر مطمئن نیستی، آن را بازنشر نکن و از یک بزرگ‌تر قابل اعتماد کمک بگیر.","۳ دقیقه")
)


@Composable
fun JuniorNewsScreen(
 items: List<JuniorNewsItem>,
 loading: Boolean,
 error: String?,
 lastUpdated: String?,
 onRefresh: () -> Unit,
 onBack: () -> Unit
) {
 var category by remember { mutableStateOf("همه") }
 var selected by remember { mutableStateOf<JuniorNewsItem?>(null) }
 val categories=listOf("همه","science","technology","sports","space","gaming","طبیعت","فناوری")
 val visible=items.filter { category=="همه" || it.category.equals(category,true) }
 Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(DiscoveryCanvas).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
  DiscoveryHeader("مجله‌ی کاوش","خبرهای تازه‌ی علم، فناوری، بازی، فضا و ورزش",onBack)
  Row(verticalAlignment=Alignment.CenterVertically) {
   Column(Modifier.weight(1f)) {
    Text(if(lastUpdated==null) "در انتظار دریافت نخستین به‌روزرسانی" else "آخرین دریافت: "+lastUpdated.take(16).replace("T"," "),color=DiscoveryMuted,fontSize=10.sp)
    Text("جمع‌آوری خودکار هر دو دقیقه؛ نمایش فقط پس از تأیید تحریریه",color=DiscoveryCyan,fontSize=10.sp)
   }
   IconButton(onClick=onRefresh,enabled=!loading){Icon(Icons.Rounded.Refresh,null,tint=DiscoveryGold)}
  }
  if(loading) LinearProgressIndicator(Modifier.fillMaxWidth(),color=DiscoveryCyan)
  if(!error.isNullOrBlank()) DiscoveryPanelCard("دریافت خبرها",error,Icons.Rounded.Info)
  if(items.isEmpty() && !loading) DiscoveryPanelCard(
    "خبرهای تازه در صف بررسی‌اند",
    "خبرها از منابع خبری دریافت می‌شوند، اما تا بررسی صحت، تناسب سنی و آماده‌سازی فارسی در فهرست عمومی نمایش داده نمی‌شوند. این کار از نمایش تیترهای تأییدنشده به کودکان جلوگیری می‌کند.",
    Icons.Rounded.VerifiedUser
  )
  androidx.compose.foundation.lazy.LazyRow(horizontalArrangement=Arrangement.spacedBy(7.dp)) {
   items(categories){ c -> FilterChip(selected=category==c,onClick={category=c;selected=null},label={Text(when(c){"science"->"علوم";"technology"->"فناوری";"sports"->"ورزش";"space"->"فضا";"gaming"->"بازی";else->c})},colors=FilterChipDefaults.filterChipColors(selectedContainerColor=Color(0xFFDCE7F7),labelColor=DiscoveryText,selectedLabelColor=DiscoveryText)) }
  }
  if(selected==null) {
   visible.forEach { item ->
    val cleanSummary = item.summary.replace(Regex("<[^>]*>"), "").replace(Regex("\\s+"), " ").trim()
    val teaser = cleanSummary.take(155).let { if(cleanSummary.length>155) "$it…" else it }
    val greeting = when(item.category.lowercase()) {
     "gaming" -> "بچه‌ها، یه خبر تازه از دنیای بازی‌ها پیدا کردم! 🎮"
     "technology" -> "بچه‌ها، ببینید توی دنیای فناوری چه خبره! 🤖"
     "science" -> "یه کشف علمی جالب دارم براتون! 🔬"
     "space" -> "بچه‌ها، بریم یه سر به دنیای فضا بزنیم! 🚀"
     "sports" -> "یه خبر ورزشی تازه براتون دارم! ⚽"
     else -> "سلام بچه‌ها! یه خبر جالب براتون پیدا کردم! ✨"
    }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(Color(0xFFE7EEFA),Color(0xFFF5EAF1)))).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
     Row(verticalAlignment=Alignment.CenterVertically) {
      Box(Modifier.size(34.dp).clip(CircleShape).background(Color(0xFFD7E5F5)),contentAlignment=Alignment.Center) { Icon(Icons.Rounded.AutoAwesome,null,tint=DiscoveryGold,modifier=Modifier.size(20.dp)) }
      Spacer(Modifier.width(9.dp))
      Column(Modifier.weight(1f)) {
       Text("ایما جونیور",color=DiscoveryCyan,fontSize=12.sp,fontWeight=FontWeight.Black)
       Text("همراه کنجکاو تو",color=DiscoveryMuted,fontSize=9.sp)
      }
      Text(item.category,color=DiscoveryGold,fontSize=10.sp)
     }
     Text(greeting,color=DiscoveryText,fontSize=15.sp,fontWeight=FontWeight.Bold,lineHeight=23.sp)
     Text(item.title,color=DiscoveryText,fontSize=17.sp,fontWeight=FontWeight.ExtraBold,lineHeight=25.sp)
     if(teaser.isNotBlank()) Text(teaser,color=DiscoveryMuted,fontSize=12.sp,lineHeight=20.sp)
     Row(verticalAlignment=Alignment.CenterVertically) {
      Text("منبع: "+item.sourceName,color=DiscoveryMuted,fontSize=9.sp,modifier=Modifier.weight(1f))
      TextButton(onClick={selected=item}) { Text("بیا با هم ببینیم ←",color=DiscoveryGold,fontSize=11.sp,fontWeight=FontWeight.Bold) }
     }
    }
   }
  } else {
   TextButton(onClick={selected=null}){Text("← بازگشت به فهرست",color=DiscoveryCyan)}
   Text(selected!!.sourceName+" · "+selected!!.category,color=DiscoveryCyan,fontWeight=FontWeight.Bold)
   Text(selected!!.title,color=DiscoveryText,fontSize=23.sp,fontWeight=FontWeight.Black)
   Text(selected!!.summary.replace(Regex("<[^>]*>"),""),color=DiscoveryText,fontSize=14.sp,lineHeight=25.sp)
   Text("این خبر از منبع اصلی دریافت شده است. برای متن کامل و جزئیات بیشتر، منبع اصلی را از مسیر امن مرورگر باز کن.",color=DiscoveryMuted,fontSize=11.sp)
   Text(selected!!.sourceUrl,color=DiscoveryGold,fontSize=10.sp)
  }
  Text("مطالب آموزشی منتخب",color=DiscoveryText,fontSize=16.sp,fontWeight=FontWeight.Bold)
  juniorStories.take(3).forEach { story ->
   Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(17.dp)).background(DiscoveryPanel).padding(14.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
    Text(story.category,color=DiscoveryCyan,fontSize=10.sp)
    Text(story.title,color=DiscoveryText,fontSize=14.sp,fontWeight=FontWeight.Bold)
    Text(story.summary,color=DiscoveryMuted,fontSize=11.sp,lineHeight=18.sp)
   }
  }
 }
}

@Composable
fun JuniorMakerScreen(onBack:()->Unit) {
 val context = LocalContext.current
 data class BuildTrack(val category:String,val title:String,val intro:String,val difficulty:String,val time:String,val materials:String,val steps:List<String>,val outcome:String)
 val tracks=listOf(
  BuildTrack("ربات و اختراع","ربات نقاش کوچولو","یک وسیله‌ی ساده طراحی کن که با حرکت دست یا چرخاندن چرخ، مسیرهای رنگی بکشد.","شروع","۴۵ تا ۶۰ دقیقه","مقوا، ماژیک، لیوان کاغذی، چسب کاغذی؛ بدون موتور یا برق در نسخه‌ی اول.",listOf("بدنه‌ی ربات را با لیوان یا مقوا طراحی کن.","برای حرکتش یک روش مکانیکی ساده بساز؛ مثلاً چرخ یا دسته‌ی دستی.","روی کاغذ مسیر بکش، آزمایش کن و طرح را بهتر کن."),"یک نمونه‌ی اولیه‌ی دست‌ساز و نقشه‌ی نسخه‌ی بعدی"),
  BuildTrack("ربات و اختراع","بازوی مکانیکی مقوایی","با اهرم‌ها و مفصل‌های ساده یک بازوی مقوایی بساز و ببین چطور می‌تواند یک شیء سبک را جابه‌جا کند.","متوسط","۶۰ تا ۹۰ دقیقه","مقوای محکم، نی کاغذی، نخ، چسب و قیچی با نظارت بزرگسال.",listOf("طرح بازو و محل مفصل‌ها را روی کاغذ بکش.","قطعه‌ها را ببُر و با اتصال‌های ساده به هم وصل کن.","با یک شیء خیلی سبک آزمایش کن و نقطه‌های ضعف را یادداشت کن."),"مدل مکانیکی و توضیح عملکرد اهرم‌ها"),
  BuildTrack("اپلیکیشن موبایل","اپلیکیشن برنامه‌ریز روزانه","یک نمونه‌ی اولیه‌ی اپلیکیشن برای برنامه‌ریزی درس، ورزش، سرگرمی و استراحت طراحی کن.","شروع","۴۵ دقیقه","کاغذ و مداد یا ابزار طراحی رابط کاربری؛ بدون نیاز به انتشار یا ساخت حساب عمومی.",listOf("مشکل کاربر را در یک جمله تعریف کن.","سه صفحه‌ی خانه، برنامه و یادآور را طراحی کن.","مسیر حرکت بین صفحه‌ها را با لینک نمونه بساز و از یک نفر بازخورد بگیر."),"نمونه‌ی قابل کلیک یا طرح کامل اپ"),
  BuildTrack("اپلیکیشن موبایل","اپلیکیشن معرفی کتاب و فیلم","یک اپلیکیشن کوچک با دسته‌بندی، جست‌وجو و صفحه‌ی معرفی آثار مناسب سن طراحی کن.","متوسط","۲ تا ۳ جلسه","ابزار طراحی نمونه‌ی اولیه یا محیط آموزشی ساخت اپ؛ اطلاعات ساختگی و بدون اطلاعات شخصی.",listOf("سه دسته و شش کارت نمونه انتخاب کن.","صفحه‌ی جزئیات و جست‌وجو را طراحی کن.","نمونه را آزمایش کن؛ هیچ نام، عکس یا اطلاعات واقعی دوستان را وارد نکن."),"نمونه‌ی اولیه‌ی اپلیکیشن با چند صفحه"),
  BuildTrack("بازی‌سازی","بازی ماجراجویی دو‌بُعدی","یک بازی مرحله‌ای طراحی کن که قهرمان با حل معما راهش را پیدا می‌کند.","شروع","۲ تا ۳ جلسه","کاغذ برای نقشه‌ی مرحله یا محیط آموزشی ساخت بازی دو‌بعدی.",listOf("قهرمان، هدف و مانع را مشخص کن.","یک مرحله با شروع، چالش و پایان طراحی کن.","قانون برد و باخت را بساز و بازی را با یک نفر آزمایش کن."),"یک مرحله‌ی قابل بازی و قوانین روشن"),
  BuildTrack("هنر و طراحی","استودیوی طراحی لباس و کفش","برای یک شخصیت خیالی مجموعه‌ای از لباس، کفش و اکسسوری با هویت بصری هماهنگ طراحی کن.","شروع","۶۰ دقیقه","کاغذ، مداد رنگی یا ابزار طراحی دیجیتال.",listOf("برای شخصیتت یک داستان و سبک انتخاب کن.","سه طرح متفاوت با رنگ و بافت بساز.","یک طرح را انتخاب کن و جزئیات، کاربرد و مواد آن را توضیح بده."),"کالکشن کوچک و شیت طراحی"),
  BuildTrack("هنر و طراحی","اتاق رؤیایی من","یک اتاق کوچک را با توجه به نور، رنگ، کاربرد و بودجه طراحی کن.","شروع","۶۰ تا ۹۰ دقیقه","کاغذ شطرنجی، خط‌کش، مداد رنگی یا ابزار طراحی سه‌بعدی ساده.",listOf("ابعاد فرضی اتاق را مشخص کن.","جای میز، تخت، نور و فضای نگهداری را بچین.","یک نسخه‌ی کم‌هزینه‌تر و سازگار با محیط زیست پیشنهاد بده."),"نقشه‌ی چیدمان و moodboard"),
  BuildTrack("انیمیشن و داستان","انیمیشن ۱۰ ثانیه‌ای","یک داستان کوتاه را با چند فریم ساده به انیمیشن تبدیل کن.","شروع","۲ جلسه","کاغذ و مداد یا ابزار انیمیشن فریم‌به‌فریم.",listOf("یک اتفاق ساده با شروع و پایان انتخاب کن.","۸ تا ۱۲ فریم کلیدی طراحی کن.","فریم‌ها را پشت سر هم پخش کن و زمان‌بندی را اصلاح کن."),"انیمیشن کوتاه با داستان مشخص"),
  BuildTrack("علوم و طبیعت","گلخانه‌ی کوچک مشاهده‌ای","شرایط رشد یک گیاه را بررسی کن و نتیجه‌ها را در دفترچه‌ی آزمایش ثبت کن.","شروع","چند روز مشاهده","ظرف مناسب، پنبه یا خاک، چند دانه‌ی مجاز و آب؛ با همراهی بزرگسال.",listOf("یک پرسش قابل آزمایش بنویس.","دو شرایط متفاوت و امن برای مشاهده انتخاب کن.","هر روز تغییرها را ثبت و در پایان مقایسه کن."),"گزارش مشاهده و نمودار ساده"),
  BuildTrack("ساخت و کاردستی","چراغ کاغذی بدون برق","یک چراغ تزئینی کاغذی بساز که با نور محیط و سایه‌ها بازی می‌کند؛ بدون شعله و برق.","شروع","۴۵ دقیقه","کاغذ نیمه‌شفاف، مقوا، چسب و قیچی با نظارت بزرگسال.",listOf("شکل و الگوی برش را طراحی کن.","سازه را با اتصال‌های کاغذی بساز.","کنار پنجره امتحان کن و شکل سایه‌ها را تغییر بده."),"چراغ تزئینی ایمن و الگوی ساخت"),
  BuildTrack("موسیقی و صدا","ساز ریتم‌ساز خانگی","یک ساز ساده‌ی ضربی بساز و برای آن یک الگوی ریتم طراحی کن.","شروع","۳۰ تا ۴۵ دقیقه","ظرف سبک و تمیز، کاغذ، برنج یا حبوبات در ظرف کاملاً دربسته؛ قطعات ریز دور از کودکان کوچک.",listOf("صدای مورد نظرت را انتخاب کن.","یک ساز ساده با ظرف دربسته بساز.","یک ریتم چهار ضربی طراحی و ضبط یا اجرا کن."),"ساز دست‌ساز و الگوی ریتم"),
  BuildTrack("هوش مصنوعی و خلاقیت","کتاب مصور تعاملی","با کمک هوش مصنوعی ایده‌پردازی کن، اما داستان و انتخاب‌های نهایی را خودت بساز.","متوسط","۲ جلسه","دفتر یا ابزار طراحی؛ فقط از ابزارهای مجاز سن و با نظارت لازم استفاده کن.",listOf("شخصیت و مسئله‌ی داستان را خودت تعریف کن.","سه صحنه و دو انتخاب برای خواننده طراحی کن.","متن و تصویرها را بازبینی کن؛ اطلاعات شخصی یا تصویر افراد واقعی را وارد نکن."),"کتابچه‌ی کوتاه با مسیرهای انتخاب"),
  BuildTrack("طراحی و کارآفرینی","برند خیالی خودت","برای یک محصول خیالی نام، لوگو، بسته‌بندی و معرفی کوتاه بساز.","شروع","۶۰ دقیقه","کاغذ، مداد و ابزار طراحی؛ از لوگوها و نام‌های ثبت‌شده کپی نکن.",listOf("یک محصول خیالی و مخاطب آن را مشخص کن.","نام و نشانه‌ی اختصاصی طراحی کن.","بسته‌بندی و یک پوستر معرفی بساز."),"هویت بصری و بسته‌بندی نمونه")
 )
 val categories=listOf("همه","ربات و اختراع","اپلیکیشن موبایل","بازی‌سازی","هنر و طراحی","انیمیشن و داستان","علوم و طبیعت","ساخت و کاردستی","موسیقی و صدا","هوش مصنوعی و خلاقیت","طراحی و کارآفرینی")
 var category by remember { mutableStateOf("همه") }
 var selected by remember { mutableIntStateOf(0) }
 var notes by remember { mutableStateOf("") }
 var gamePrompt by remember { mutableStateOf("") }
 var gameCreated by remember { mutableStateOf(false) }
 var gameScore by remember { mutableIntStateOf(0) }
 val filtered=tracks.filter { category=="همه" || it.category==category || (category=="اپلیکیشن موبایل" && it.category=="اپلیکیشن موبایل") }
 val project=filtered.getOrNull(selected.coerceIn(0,(filtered.size-1).coerceAtLeast(0)))
 Column(Modifier.fillMaxWidth().padding(bottom=18.dp),verticalArrangement=Arrangement.spacedBy(13.dp)) {
  DiscoveryHeader("استودیو ساخت و خلاقیت","ایده انتخاب کن؛ بساز، امتحان کن و بهترش کن.",onBack)
  Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(23.dp)).background(Brush.linearGradient(listOf(Color(0xFF293C5D),Color(0xFF3C3152)))).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
   Row(verticalAlignment=Alignment.CenterVertically) {
    Icon(Icons.Rounded.AutoAwesome,null,tint=DiscoveryGold,modifier=Modifier.size(28.dp))
    Spacer(Modifier.width(9.dp))
    Column(Modifier.weight(1f)) {
     Text("بازی‌ساز ایما",color=DiscoveryText,fontSize=18.sp,fontWeight=FontWeight.Black)
     Text("ایده‌ات را بنویس؛ بازی‌ات را داخل ایما طراحی و امتحان کن.",color=DiscoveryMuted,fontSize=11.sp,lineHeight=18.sp)
    }
   }
   OutlinedTextField(value=gamePrompt,onValueChange={gamePrompt=it.take(500);gameCreated=false;gameScore=0},modifier=Modifier.fillMaxWidth(),label={Text("چه بازی‌ای دوست داری بسازی؟")},placeholder={Text("مثلاً یک بازی فضایی که سفینه ستاره‌ها را جمع می‌کند…")},minLines=3,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=DiscoveryText,unfocusedTextColor=DiscoveryText,focusedBorderColor=DiscoveryCyan,unfocusedBorderColor=DiscoveryMuted,focusedLabelColor=DiscoveryCyan,unfocusedLabelColor=DiscoveryMuted))
   Button(onClick={gameCreated=true;gameScore=0},enabled=gamePrompt.isNotBlank(),modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFFB7C7DC),contentColor=Color(0xFF151923))) {
    Icon(Icons.Rounded.SportsEsports,null);Spacer(Modifier.width(7.dp));Text("ساخت نمونه‌ی بازی",fontWeight=FontWeight.Bold)
   }
   if(gameCreated) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(17.dp)).background(Color(0xFF101A2C)).padding(14.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
     Text("پیش‌نمایش تعاملی بازی",color=DiscoveryCyan,fontWeight=FontWeight.Bold,fontSize=13.sp)
     Text(gamePrompt,color=DiscoveryText,fontSize=12.sp,lineHeight=19.sp)
     Text("امتیاز: $gameScore",color=DiscoveryGold,fontWeight=FontWeight.Black,fontSize=16.sp)
     Button(onClick={gameScore++},modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368D9))) {
      Icon(Icons.Rounded.Star,null);Spacer(Modifier.width(6.dp));Text("ستاره را بگیر!")
     }
     Text("این یک نمونه‌ی آزمایشی داخل برنامه است؛ تولید خودکار بازی با هوش مصنوعی و ذخیره‌سازی پروژه هنوز به موتور و سرویس ساخت بازی متصل نشده است.",color=DiscoveryMuted,fontSize=10.sp,lineHeight=16.sp)
    }
   } else {
    Text("فعلاً می‌توانیم مسیر ساخت و پیش‌نمایش را در خود ایما آزمایش کنیم. موتور هوش مصنوعی بازی‌ساز باید در مرحله‌ی بعد به این صفحه وصل شود.",color=DiscoveryMuted,fontSize=10.sp,lineHeight=16.sp)
   }
  }
  Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(DiscoveryPanel).padding(16.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
   Row(verticalAlignment=Alignment.CenterVertically) {
    Icon(Icons.Rounded.Download,null,tint=DiscoveryGold,modifier=Modifier.size(26.dp))
    Spacer(Modifier.width(9.dp))
    Column(Modifier.weight(1f)) {
     Text("دانلود Aippy",color=DiscoveryText,fontSize=16.sp,fontWeight=FontWeight.Black)
     Text("اگر خواستی از یک بازی‌ساز آماده‌ی دیگر هم استفاده کنی، Aippy را نصب کن.",color=DiscoveryMuted,fontSize=11.sp,lineHeight=18.sp)
    }
   }
   Button(onClick={context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://play.google.com/store/apps/details?id=com.nadaai.aippy")))},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF303D59),contentColor=DiscoveryText)) {
    Icon(Icons.Rounded.Shop,null);Spacer(Modifier.width(7.dp));Text("دانلود Aippy از گوگل‌پلی",fontWeight=FontWeight.Bold)
   }
   OutlinedButton(onClick={
    val launchIntent=context.packageManager.getLaunchIntentForPackage("com.nadaai.aippy")
    if(launchIntent!=null) context.startActivity(launchIntent)
    else context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://play.google.com/store/apps/details?id=com.nadaai.aippy")))
   },modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp),colors=ButtonDefaults.outlinedButtonColors(contentColor=DiscoveryCyan)) {
    Icon(Icons.Rounded.OpenInNew,null);Spacer(Modifier.width(7.dp));Text("ورود به Aippy")
   }
   Text("Aippy یک برنامه‌ی جداگانه است. رده‌بندی فروشگاه آن ۱۳+ است؛ پیش از استفاده‌ی کودک، سرپرست باید تناسب سنی و شرایط استفاده را بررسی کند.",color=DiscoveryMuted,fontSize=10.sp,lineHeight=16.sp)
  }
  Text("برای همه‌ی سلیقه‌ها؛ از ربات و اپ تا طراحی، هنر و داستان.",color=DiscoveryMuted,fontSize=11.sp)
  androidx.compose.foundation.lazy.LazyRow(horizontalArrangement=Arrangement.spacedBy(7.dp)) {
   items(categories){ c -> FilterChip(selected=category==c,onClick={category=c;selected=0;notes=""},label={Text(c,fontSize=10.sp)},colors=FilterChipDefaults.filterChipColors(selectedContainerColor=Color(0xFF39313F),selectedLabelColor=DiscoveryText,labelColor=DiscoveryMuted,containerColor=DiscoveryPanel)) }
  }
  Text("${filtered.size} پروژه برای انتخاب",color=DiscoveryGold,fontSize=11.sp,fontWeight=FontWeight.Bold)
  filtered.forEachIndexed { i,t ->
   Surface(onClick={selected=i;notes=""},shape=RoundedCornerShape(18.dp),color=if(selected==i)Color(0xFF28232D) else DiscoveryPanel,border=androidx.compose.foundation.BorderStroke(1.dp,if(selected==i)DiscoveryViolet else Color(0xFF303039)),modifier=Modifier.fillMaxWidth()) {
    Row(Modifier.padding(13.dp),verticalAlignment=Alignment.CenterVertically) {
     Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
      Text(t.title,color=DiscoveryText,fontSize=13.sp,fontWeight=FontWeight.Bold)
      Text("${t.category}  •  ${t.difficulty}  •  ${t.time}",color=DiscoveryMuted,fontSize=10.sp)
     }
     Icon(if(selected==i)Icons.Rounded.ExpandLess else Icons.Rounded.ChevronLeft,null,tint=DiscoveryCyan)
    }
   }
  }
  if(project!=null) {
   Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(23.dp)).background(DiscoveryPanel).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
    Text("پروژه‌ی انتخابی",color=DiscoveryGold,fontSize=10.sp,fontWeight=FontWeight.Bold)
    Text(project.title,color=DiscoveryText,fontSize=20.sp,fontWeight=FontWeight.Black)
    Text(project.intro,color=DiscoveryMuted,fontSize=12.sp,lineHeight=20.sp)
    Text("وسایل و ابزار",color=DiscoveryText,fontSize=13.sp,fontWeight=FontWeight.Bold)
    Text(project.materials,color=DiscoveryMuted,fontSize=11.sp,lineHeight=19.sp)
    Text("مراحل ساخت",color=DiscoveryText,fontSize=13.sp,fontWeight=FontWeight.Bold)
    project.steps.forEachIndexed { i,step ->
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp)).background(Color(0xFF202027)).padding(11.dp),verticalAlignment=Alignment.Top) {
      Text("${i+1}",color=DiscoveryGold,fontSize=12.sp,fontWeight=FontWeight.Black)
      Spacer(Modifier.width(9.dp))
      Text(step,color=DiscoveryText,fontSize=11.sp,lineHeight=18.sp)
     }
    }
    Text("خروجی پروژه",color=DiscoveryText,fontSize=13.sp,fontWeight=FontWeight.Bold)
    Text(project.outcome,color=DiscoveryCyan,fontSize=11.sp)
    OutlinedTextField(value=notes,onValueChange={notes=it.take(1200)},modifier=Modifier.fillMaxWidth(),label={Text("ایده‌ها و یادداشت‌های من")},minLines=3,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=DiscoveryText,unfocusedTextColor=DiscoveryText,focusedBorderColor=DiscoveryCyan,unfocusedBorderColor=DiscoveryMuted))
    Text("یادداشت‌ها فعلاً فقط در همین صفحه نگه داشته می‌شوند؛ هنوز ذخیره‌ی دائمی یا ارسال پروژه فعال نیست.",color=DiscoveryMuted,fontSize=10.sp,lineHeight=16.sp)
   }
  }
  Text("ایمنی کارگاه",color=DiscoveryText,fontSize=13.sp,fontWeight=FontWeight.Bold)
  Text("برای برش، ابزار تیز، قطعات ریز، مواد خوراکی یا هر وسیله‌ی برقی از بزرگسال کمک بگیر. پروژه‌ها بدون نیاز به انتشار چهره، صدا، نشانی یا اطلاعات مدرسه طراحی شده‌اند.",color=DiscoveryMuted,fontSize=10.sp,lineHeight=17.sp)
 }
}

@Composable
fun JuniorSkillsScreen(onBack:()->Unit) {
 val tracks=listOf(
  Triple("زبان‌های دنیا","شنیدن، گفتن، خواندن و نوشتن؛ از جمله‌های ساده تا گفت‌وگوی واقعی.","امروز: سه جمله درباره‌ی علایقت بنویس."),
  Triple("علوم و آزمایش","پرسش بساز، فرضیه بده، مشاهده کن و نتیجه را توضیح بده.","امروز: سایه‌ی یک شیء را در دو زمان مقایسه کن."),
  Triple("برنامه‌نویسی و بازی‌سازی","الگوریتم، شرط، حلقه و طراحی مرحله را با پروژه تمرین کن.","امروز: مراحل یک بازی ساده را روی کاغذ رسم کن."),
  Triple("هنر و طراحی","ترکیب‌بندی، رنگ، روایت تصویری و ساخت نمونه‌ی اولیه.","امروز: برای یک داستان سه قاب تصویری بکش."),
  Triple("ریاضی و منطق","الگوها، اندازه‌گیری، احتمال و حل مسئله‌ی چندمرحله‌ای.","امروز: یک مسئله را با دو روش حل کن."),
  Triple("تاریخ و جغرافیا","زمان، نقشه، فرهنگ‌ها و ارتباط رویدادها را کشف کن.","امروز: مسیر یک رود مهم را روی نقشه پیدا کن."),
  Triple("رسانه و زندگی","سواد دیجیتال، تشخیص اطلاعات نادرست، همکاری و تصمیم‌گیری.","امروز: منبع یک ادعای اینترنتی را بررسی کن.")
 )
 Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(DiscoveryCanvas).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
  DiscoveryHeader("نقشه‌ی مهارت‌ها","هفت مسیر برای یادگیری پیوسته و پروژه‌محور",onBack)
  tracks.forEachIndexed { i,t ->
   Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(19.dp)).background(DiscoveryPanel).padding(15.dp),verticalArrangement=Arrangement.spacedBy(6.dp)) {
    Row(verticalAlignment=Alignment.CenterVertically){ Text("${i+1}".padStart(2,'0'),color=DiscoveryGold,fontSize=12.sp,fontWeight=FontWeight.Black); Spacer(Modifier.width(10.dp)); Text(t.first,color=DiscoveryText,fontSize=15.sp,fontWeight=FontWeight.Bold) }
    Text(t.second,color=DiscoveryMuted,fontSize=11.sp,lineHeight=18.sp)
    Text(t.third,color=DiscoveryCyan,fontSize=11.sp,fontWeight=FontWeight.SemiBold)
   }
  }
  Text("این نقشه مسیرهای پیشنهادی است؛ تکمیل درس و پیشرفت رسمی فقط با دوره‌های منتشرشده و ثبت معتبر سرور محاسبه می‌شود.",color=DiscoveryMuted,fontSize=10.sp)
 }
}

@Composable
fun JuniorProfileSetupScreen(
    busy: Boolean,
    error: String?,
    onSubmit: (String, String, Int) -> Unit
) {
    var displayName by remember { mutableStateOf("") }
    var handle by remember { mutableStateOf("") }
    var birthYear by remember { mutableStateOf("2014") }
    val year = birthYear.toIntOrNull()
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp))
            .background(DiscoveryCanvas).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("ساخت حساب کودک", color = DiscoveryText, fontSize = 23.sp, fontWeight = FontWeight.Black)
        Text("برای شروع، یک نام نمایشی و شناسه انتخاب کن. نام خانوادگی، مدرسه و شماره تماس لازم نیست.", color = DiscoveryMuted, fontSize = 12.sp, lineHeight = 19.sp)
        OutlinedTextField(
            value = displayName, onValueChange = { displayName = it.take(32) },
            modifier = Modifier.fillMaxWidth(), singleLine = true,
            label = { Text("نام نمایشی") },
            colors = OutlinedTextFieldDefaults.colors(focusedTextColor = DiscoveryText, unfocusedTextColor = DiscoveryText, focusedBorderColor = DiscoveryCyan, unfocusedBorderColor = DiscoveryMuted)
        )
        OutlinedTextField(
            value = handle, onValueChange = { handle = it.lowercase().filter { ch -> ch.isLetterOrDigit() || ch == '_' }.take(20) },
            modifier = Modifier.fillMaxWidth(), singleLine = true,
            label = { Text("شناسه انگلیسی (۳ تا ۲۰ حرف)") },
            colors = OutlinedTextFieldDefaults.colors(focusedTextColor = DiscoveryText, unfocusedTextColor = DiscoveryText, focusedBorderColor = DiscoveryCyan, unfocusedBorderColor = DiscoveryMuted)
        )
        OutlinedTextField(
            value = birthYear, onValueChange = { birthYear = it.filter(Char::isDigit).take(4) },
            modifier = Modifier.fillMaxWidth(), singleLine = true,
            label = { Text("سال تولد (شمسی وارد نکن؛ میلادی)") },
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Number),
            colors = OutlinedTextFieldDefaults.colors(focusedTextColor = DiscoveryText, unfocusedTextColor = DiscoveryText, focusedBorderColor = DiscoveryCyan, unfocusedBorderColor = DiscoveryMuted)
        )
        if (!error.isNullOrBlank()) Text(error, color = Color(0xFFFF9A9A), fontSize = 12.sp)
        Button(
            onClick = { if (year != null) onSubmit(handle, displayName.trim(), year) },
            enabled = !busy && displayName.isNotBlank() && handle.length in 3..20 && year != null && year in 2011..2016,
            modifier = Modifier.fillMaxWidth()
        ) { Text(if (busy) "در حال ساخت حساب…" else "ساخت پروفایل و ادامه") }
        Text("پس از ساخت پروفایل، اتصال سرپرست و تأیید او برای فعال شدن امکانات حساب لازم است.", color = DiscoveryGold, fontSize = 10.sp, lineHeight = 16.sp)
    }
}

@Composable
fun JuniorFamilyScreen(onBack:()->Unit, requesting:Boolean, onRequestGuardian:(String)->Unit) {
 var expanded by remember { mutableStateOf(0) }
 var guardianEmail by remember { mutableStateOf("") }
 val topics=listOf(
  "حساب و تأیید سرپرست" to "برای فعال شدن امکانات اجتماعی و بعضی مأموریت‌ها، حساب باید به سرپرست قانونی متصل و توسط او تأیید شود.",
  "حریم خصوصی کودک" to "آدرس خانه، مدرسه، شماره تماس و موقعیت مکانی را منتشر نکن. برای مأموریت‌ها ارسال چهره یا ویدئوی بدن لازم نیست.",
  "گزارش و مسدودسازی" to "اگر محتوایی ناراحتت کرد، آن را گزارش کن، ارتباط را متوقف کن و با بزرگ‌تر مورد اعتماد صحبت کن.",
  "زمان استفاده و تعادل" to "بین زمان صفحه، خواب، حرکت، بازی آزاد و گفت‌وگو با خانواده تعادل نگه دار. هیچ امتیازی نباید تو را مجبور به آنلاین ماندن کند.",
  "داده‌ها و هوش مصنوعی" to "صدای کودک یا تصویر چهره نباید بدون رضایت روشن و ضرورت واقعی جمع‌آوری شود. اطلاعات خصوصی را در گفت‌وگو با ابزارهای هوشمند ننویس."
 )
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
  DiscoveryHeader("همراه خانواده","اتصال امن سرپرست و راهنمای ایمنی",onBack)
  DiscoveryPanelCard("درخواست اتصال سرپرست","ایمیل سرپرست را وارد کن. درخواست برای او ارسال می‌شود و فقط پس از ورود و تأیید از حساب خودش فعال خواهد شد.",Icons.Rounded.FamilyRestroom)
  OutlinedTextField(value=guardianEmail,onValueChange={guardianEmail=it.trim().take(254)},modifier=Modifier.fillMaxWidth(),label={Text("ایمیل سرپرست")},singleLine=true,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Email),colors=OutlinedTextFieldDefaults.colors(focusedTextColor=DiscoveryText,unfocusedTextColor=DiscoveryText,focusedBorderColor=DiscoveryCyan,unfocusedBorderColor=DiscoveryMuted))
  Button(onClick={onRequestGuardian(guardianEmail)},enabled=guardianEmail.contains("@")&&!requesting,modifier=Modifier.fillMaxWidth()) { Text(if(requesting)"در حال ارسال درخواست…" else "ارسال درخواست برای سرپرست") }
  Text("ایما رمز عبور یا کد ورود سرپرست را از تو نمی‌خواهد. تأیید فقط در حساب خود سرپرست انجام می‌شود.",color=DiscoveryMuted,fontSize=10.sp)
  topics.forEachIndexed { i,p ->
   Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(17.dp)).background(DiscoveryPanel).clickable{expanded=if(expanded==i)-1 else i}.padding(15.dp)) {
    Row(verticalAlignment=Alignment.CenterVertically){ Text(p.first,color=DiscoveryText,fontWeight=FontWeight.Bold,fontSize=14.sp,modifier=Modifier.weight(1f)); Icon(if(expanded==i)Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,null,tint=DiscoveryCyan) }
    if(expanded==i){ Spacer(Modifier.height(8.dp)); Text(p.second,color=DiscoveryMuted,fontSize=12.sp,lineHeight=21.sp) }
   }
  }
  Text("کنترل‌های والدین، گزارش و تنظیمات زمانی باید از پنل سرپرست تکمیل شوند؛ این صفحه جایگزین آن پنل نیست.",color=DiscoveryGold,fontSize=11.sp)
 }
}
@Composable
private fun DiscoveryHeader(title:String,subtitle:String,onBack:()->Unit) {
 Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
  IconButton(onClick=onBack){Icon(Icons.Rounded.ArrowBack,null,tint=DiscoveryText)}
  Column(Modifier.weight(1f)){Text(title,color=DiscoveryText,fontSize=23.sp,fontWeight=FontWeight.Black);Text(subtitle,color=DiscoveryMuted,fontSize=11.sp,lineHeight=17.sp)}
 }
}

@Composable
private fun DiscoveryPanelCard(title:String,body:String,icon:androidx.compose.ui.graphics.vector.ImageVector) {
 Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(19.dp)).background(DiscoveryPanel).padding(15.dp),verticalAlignment=Alignment.Top) {
  Icon(icon,null,tint=DiscoveryCyan,modifier=Modifier.size(25.dp))
  Spacer(Modifier.width(10.dp))
  Column(Modifier.weight(1f)){Text(title,color=DiscoveryText,fontWeight=FontWeight.Bold,fontSize=14.sp);Spacer(Modifier.height(5.dp));Text(body,color=DiscoveryMuted,fontSize=11.sp,lineHeight=19.sp)}
 }
}


@Composable
fun JuniorRewardsScreen(wallet:org.json.JSONObject?,loading:Boolean,error:String?) {
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(13.dp)) {
  Text("گنجینه‌ی پیشرفت",color=DiscoveryText,fontSize=24.sp,fontWeight=FontWeight.Black)
  Text("امتیازهای واقعی از حساب امن دریافت می‌شوند؛ هیچ عدد آزمایشی نمایش داده نمی‌شود.",color=DiscoveryMuted,fontSize=11.sp)
  if(loading) CircularProgressIndicator(color=DiscoveryCyan,modifier=Modifier.align(Alignment.CenterHorizontally))
  if(!error.isNullOrBlank()) DiscoveryPanelCard("دریافت اطلاعات ممکن نشد",error,Icons.Rounded.Lock)
  if(wallet!=null) {
   Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
    listOf(Triple("XP",wallet.optInt("xp"),Icons.Rounded.Bolt),Triple("ستاره",wallet.optInt("stars"),Icons.Rounded.Star),Triple("سطح",wallet.optInt("level",1),Icons.Rounded.EmojiEvents)).forEach { stat ->
     Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(DiscoveryPanel).padding(13.dp),horizontalAlignment=Alignment.CenterHorizontally) {
      Icon(stat.third,null,tint=DiscoveryGold,modifier=Modifier.size(23.dp))
      Text(stat.second.toString(),color=DiscoveryText,fontSize=20.sp,fontWeight=FontWeight.Black)
      Text(stat.first,color=DiscoveryMuted,fontSize=10.sp)
     }
    }
   }
   val xp=wallet.optInt("xp").coerceAtLeast(0)
   val levelTarget=100
   Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(DiscoveryPanel).padding(15.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
    Text("مسیر سطح بعدی",color=DiscoveryText,fontWeight=FontWeight.Bold)
    LinearProgressIndicator(progress={((xp%levelTarget)/levelTarget.toFloat()).coerceIn(0f,1f)},modifier=Modifier.fillMaxWidth().height(7.dp).clip(CircleShape),color=DiscoveryCyan,trackColor=Color(0xFFDCE3EF))
    Text("${xp%levelTarget} از ۱۰۰ XP تا گام بعدی",color=DiscoveryMuted,fontSize=10.sp)
   }
   val badges=wallet.optJSONArray("badges") ?: org.json.JSONArray()
   Text("نشان‌های دریافت‌شده",color=DiscoveryText,fontSize=17.sp,fontWeight=FontWeight.Bold)
   if(badges.length()==0) DiscoveryPanelCard("اولین نشان در راه است","با یادگیری و انجام مأموریت‌های تأییدشده، نشان‌های واقعی در اینجا ظاهر می‌شوند.",Icons.Rounded.EmojiEvents)
   else for(i in 0 until badges.length()) {
    val row=badges.optJSONObject(i) ?: continue
    val badge=row.optJSONObject("badges") ?: continue
    DiscoveryPanelCard(badge.optString("title","نشان ایما"),badge.optString("description","نشان ثبت‌شده در حساب"),Icons.Rounded.EmojiEvents)
   }
   Text("فروشگاه جایزه در حال حاضر جایزه‌ی فعال قابل دریافت ندارد؛ خرید یا خرج‌کردن CP نمایش داده نمی‌شود تا فهرست واقعی منتشر شود.",color=DiscoveryMuted,fontSize=10.sp)
  }
 }
}

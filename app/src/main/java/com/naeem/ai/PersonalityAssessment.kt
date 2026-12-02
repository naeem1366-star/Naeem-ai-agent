package com.naeem.ai
import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.cos
import kotlin.math.sin

private data class SelfQuestion(val text:String,val dimension:Int=0,val reverse:Boolean=false)
private data class SelfTest(val id:String,val title:String,val subtitle:String,val questions:List<SelfQuestion>,val dimensions:Int=1)
private data class SelfResult(val scores:List<Int>,val savedAt:Long)
private val bigFiveNames=listOf("برون‌گرایی","همدلی","وظیفه‌شناسی","ثبات هیجانی","گشودگی")
private val selfTests=listOf(
 SelfTest("big5","شخصیت پنج‌عاملی","پنج بُعد اصلی شخصیت · ۲۵ پرسش",listOf(
 SelfQuestion("در جمع‌های تازه معمولاً سر صحبت را باز می‌کنم.",0),SelfQuestion("از بودن در جمع‌های پرانرژی لذت می‌برم.",0),SelfQuestion("ترجیح می‌دهم بیشتر شنونده باشم تا آغازگر گفتگو.",0,true),SelfQuestion("به‌راحتی با افراد جدید ارتباط می‌گیرم.",0),SelfQuestion("در فعالیت‌های گروهی نقش فعالی دارم.",0),
 SelfQuestion("احساسات و نیازهای دیگران را جدی می‌گیرم.",1),SelfQuestion("برای فهم دیدگاه مخالف وقت می‌گذارم.",1),SelfQuestion("در همکاری گاهی نیازهای دیگران را نادیده می‌گیرم.",1,true),SelfQuestion("در اختلاف‌ها تلاش می‌کنم منصف بمانم.",1),SelfQuestion("به دیگران فرصت کافی برای بیان نظرشان می‌دهم.",1),
 SelfQuestion("کارهایم را طبق برنامه پیش می‌برم.",2),SelfQuestion("برای هدف‌های بلندمدت قدم‌های منظم برمی‌دارم.",2),SelfQuestion("کارهای نیمه‌تمام زیادی روی هم جمع می‌کنم.",2,true),SelfQuestion("به جزئیات مهم کارم توجه می‌کنم.",2),SelfQuestion("وقتی انگیزه‌ام کم می‌شود باز هم ادامه می‌دهم.",2),
 SelfQuestion("در موقعیت‌های پراسترس معمولاً آرامشم را حفظ می‌کنم.",3),SelfQuestion("نگرانی‌ها مدت زیادی ذهنم را درگیر می‌کنند.",3,true),SelfQuestion("پس از ناکامی می‌توانم تعادلم را پیدا کنم.",3),SelfQuestion("تغییرات کوچک گاهی بیش از اندازه مضطربم می‌کنند.",3,true),SelfQuestion("پیش از واکنش، احساساتم را بررسی می‌کنم.",3),
 SelfQuestion("از یادگیری موضوعات تازه لذت می‌برم.",4),SelfQuestion("برای ایده‌پردازی و خلق‌کردن وقت می‌گذارم.",4),SelfQuestion("ترجیح می‌دهم فقط روش‌های آشنای قبلی را به‌کار ببرم.",4,true),SelfQuestion("از دیدن مسائل از زاویه‌های تازه استقبال می‌کنم.",4),SelfQuestion("به هنر، فرهنگ یا پرسش‌های عمیق علاقه دارم.",4)),5),
 SelfTest("emotion","هوش هیجانی و همدلی","آگاهی هیجانی، بیان احساس و درک دیگران · ۱۲ پرسش",listOf(
 SelfQuestion("می‌توانم احساس فعلی خودم را دقیق نام‌گذاری کنم."),SelfQuestion("متوجه می‌شوم چه چیزی احساساتم را تغییر داده است."),SelfQuestion("تشخیص احساساتم برایم دشوار است.",0,true),SelfQuestion("تفاوت خشم، ناراحتی و ناامیدی را تشخیص می‌دهم."),
 SelfQuestion("وقتی کسی ناراحت است نشانه‌های احساسی او را متوجه می‌شوم."),SelfQuestion("می‌توانم خودم را جای فردی با تجربه‌ای متفاوت بگذارم."),SelfQuestion("احساسات دیگران معمولاً برایم اهمیتی ندارد.",0,true),SelfQuestion("هنگام گفتگو به لحن و حالت چهره توجه می‌کنم."),
 SelfQuestion("می‌توانم احساساتم را بدون آسیب‌زدن به دیگران بیان کنم."),SelfQuestion("در زمان تنش برای آرام‌شدن راهی پیدا می‌کنم."),SelfQuestion("هنگام ناراحتی بدون فکر واکنش نشان می‌دهم.",0,true),SelfQuestion("بعد از واکنش هیجانی می‌توانم رفتارم را مرور و اصلاح کنم."))),
 SelfTest("esteem","عزت‌نفس و ارزشمندی","پذیرش توانایی‌ها و اعتماد به ارزش شخصی · ۱۰ پرسش",listOf(
 SelfQuestion("در مجموع از خودم احساس رضایت دارم."),SelfQuestion("توانایی‌ها و نقاط قوتم را می‌شناسم."),SelfQuestion("اغلب احساس می‌کنم به اندازه دیگران ارزشمند نیستم.",0,true),SelfQuestion("می‌توانم اشتباهاتم را بپذیرم بدون اینکه ارزش خودم را انکار کنم."),SelfQuestion("برای تصمیم‌گیری به قضاوت خودم اعتماد دارم."),SelfQuestion("انتقاد دیگران به‌سرعت تصویرم از خودم را خراب می‌کند.",0,true),SelfQuestion("احساس می‌کنم شایسته احترام و رفتار منصفانه هستم."),SelfQuestion("برای دوست‌داشتن خودم بیش از حد به تأیید دیگران وابسته‌ام.",0,true),SelfQuestion("می‌توانم موفقیت‌های خودم را به رسمیت بشناسم."),SelfQuestion("در مواجهه با شکست همچنان برای خودم احترام قائلم."))),
 SelfTest("control","خودکنترلی و پیگیری هدف","مدیریت تکانه، استمرار و نظم فردی · ۱۲ پرسش",listOf(
 SelfQuestion("پیش از تصمیم‌های مهم پیامدهایشان را بررسی می‌کنم."),SelfQuestion("می‌توانم در برابر وسوسه‌های کوتاه‌مدت مقاومت کنم."),SelfQuestion("اغلب کاری را که شروع کرده‌ام نیمه‌تمام می‌گذارم.",0,true),SelfQuestion("برای هدف‌هایم برنامه عملی می‌سازم."),SelfQuestion("وقتی نتیجه فوری نمی‌بینم به‌سختی ادامه می‌دهم.",0,true),SelfQuestion("حواس‌پرتی‌ها را هنگام انجام کار مهم مدیریت می‌کنم."),SelfQuestion("در شرایط هیجانی قبل از عمل کمی مکث می‌کنم."),SelfQuestion("به تعهدهایی که به خودم می‌دهم پایبند می‌مانم."),SelfQuestion("برای انجام کارهای ضروری منتظر انگیزه نمی‌مانم."),SelfQuestion("عادت‌های مفید را در روزهای شلوغ حفظ می‌کنم."),SelfQuestion("گاهی تصمیم لحظه‌ای برخلاف هدف بلندمدتم است.",0,true),SelfQuestion("بعد از وقفه یا شکست دوباره به مسیر برمی‌گردم.")))
)
private val answerLabels=listOf("کاملاً مخالفم","مخالفم","نه موافق نه مخالف","موافقم","کاملاً موافقم")
private val panel=Color(0xFF101F32)
private val panelAlt=Color(0xFF172A40)
private val mint=Color(0xFF55E6A5)
private val muted=Color(0xFF91A9BE)
private class SelfKnowledgeStore(context:Context) {
 private val prefs=context.applicationContext.getSharedPreferences("ema_self_knowledge_v2",Context.MODE_PRIVATE)
 fun all():Map<String,SelfResult> = runCatching {
  val root=JSONObject(prefs.getString("results","{}") ?: "{}")
  selfTests.mapNotNull { t -> val o=root.optJSONObject(t.id) ?: return@mapNotNull null
   val s=o.optString("scores").split(",").mapNotNull{it.toIntOrNull()}
   if(s.isEmpty()) null else t.id to SelfResult(s,o.optLong("savedAt"))
  }.toMap()
 }.getOrDefault(emptyMap())
 fun save(id:String,scores:List<Int>) {
  val root=runCatching{JSONObject(prefs.getString("results","{}") ?: "{}")}.getOrDefault(JSONObject())
  root.put(id,JSONObject().put("scores",scores.joinToString(",")).put("savedAt",System.currentTimeMillis()))
  check(prefs.edit().putString("results",root.toString()).commit()){"ذخیره نتیجه آزمون ناموفق بود."}
 }
}
private fun scoreTest(t:SelfTest,a:List<Int?>): List<Int> = (0 until t.dimensions).map{d->
 val values=t.questions.mapIndexedNotNull{i,q->val v=a.getOrNull(i)?:return@mapIndexedNotNull null;if(q.dimension!=d)null else if(q.reverse)4-v else v}
 if(values.isEmpty())0 else (values.average()*25).toInt().coerceIn(0,100)
}

@Composable
fun PersonalityAssessmentSection() {
 val context=LocalContext.current
 val store=remember{SelfKnowledgeStore(context)}
 var results by remember{mutableStateOf(store.all())}
 var active by remember{mutableStateOf<SelfTest?>(null)}
 val answers=remember{mutableStateListOf<Int?>()}
 var index by remember{mutableIntStateOf(0)}
 var notice by remember{mutableStateOf("")}
 var showAnalysis by remember{mutableStateOf(true)}
 val completed=selfTests.count{results.containsKey(it.id)}
 Column(Modifier.fillMaxWidth().background(panel,RoundedCornerShape(22.dp)).border(1.dp,Color(0x335CE1E6),RoundedCornerShape(22.dp)).padding(14.dp),verticalArrangement=Arrangement.spacedBy(11.dp)){
  Row(verticalAlignment=Alignment.CenterVertically){Icon(Icons.Default.Psychology,null,tint=mint,modifier=Modifier.size(27.dp));Spacer(Modifier.width(8.dp));Column(Modifier.weight(1f)){Text("آزمایشگاه خودشناسی ایما",color=Color.White,fontWeight=FontWeight.Bold);Text("چهار ارزیابی مستقل با تحلیل یکپارچه",color=muted,fontSize=11.sp)};Text("$completed از ۴",color=mint,fontWeight=FontWeight.Bold,fontSize=12.sp)}
  Column(Modifier.fillMaxWidth().background(panelAlt,RoundedCornerShape(15.dp)).padding(12.dp),verticalArrangement=Arrangement.spacedBy(7.dp)){
   Text("چرا این آزمون‌ها را انجام می‌دهیم؟",color=mint,fontWeight=FontWeight.Bold,fontSize=14.sp)
   Text("لطفاً هر چهار آزمون خودشناسی را با دقت و بر اساس احساسات، رفتارها و شخصیت واقعی خودتان تکمیل کنید. ایما پس از تکمیل آن‌ها، نتایج را در ارتباط با یکدیگر تحلیل می‌کند و تصویر جامع‌تری از ویژگی‌های شخصیتی، الگوهای رفتاری، نقاط قوت، شیوه تصمیم‌گیری، کنترل احساسات و نحوه ارتباط شما با دیگران می‌سازد.",color=Color(0xFFB7C7D5),fontSize=12.sp,lineHeight=19.sp)
   Text("نتیجه در قالب نمودار و گزارش اختصاصی نمایش داده می‌شود تا ایما بتواند لحن، پاسخ‌ها، پیشنهادها و شیوه تعامل خود را با شخصیت، روحیات، علایق و شرایط احساسی شما هماهنگ کند.",color=Color(0xFFB7C7D5),fontSize=12.sp,lineHeight=19.sp)
   Text("پاسخ درست یا غلطی وجود ندارد؛ فقط خود واقعی‌تان باشید.",color=mint,fontSize=11.sp)
  }
  LinearProgressIndicator(progress={completed/4f},modifier=Modifier.fillMaxWidth().height(7.dp),color=mint,trackColor=Color(0xFF26384B))
  selfTests.forEach{t->
   val result=results[t.id]
   Row(Modifier.fillMaxWidth().background(panelAlt,RoundedCornerShape(14.dp)).border(1.dp,if(result!=null)Color(0x6655E6A5)else Color(0x224A7894),RoundedCornerShape(14.dp)).clickable{active=t;answers.clear();repeat(t.questions.size){answers.add(null)};index=0}.padding(12.dp),verticalAlignment=Alignment.CenterVertically){
    Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)){Text(t.title,color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=13.sp);Text(t.subtitle,color=muted,fontSize=10.sp);Text(if(result==null)"هنوز تکمیل نشده · برای شروع لمس کن" else "تکمیل شده · آخرین نتیجه: "+result.scores.average().toInt()+" از ۱۰۰",color=if(result==null)muted else mint,fontSize=10.sp)}
    Icon(if(result!=null)Icons.Default.CheckCircle else Icons.Default.PlayArrow,null,tint=mint)
   }
  }
  if(completed==4){
   Button(onClick={showAnalysis=!showAnalysis},modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=mint,contentColor=Color(0xFF062018))){Text(if(showAnalysis)"بستن تحلیل جامع" else "تحلیل جامع شخصیت من",fontWeight=FontWeight.Bold)}
   if(showAnalysis) PersonalityIntegratedResults(results)
  }
  else Text("پس از تکمیل هر چهار آزمون، نمودار شخصیت و تحلیل ارتباطی فعال می‌شود. نتایج هر آزمون جداگانه ذخیره می‌شوند.",color=muted,fontSize=11.sp,lineHeight=17.sp)
  if(notice.isNotBlank())Text(notice,color=mint,fontSize=11.sp)
  Text("این نسخه فارسی، ارزیابی اکتشافی ایما بر پایه سازه‌های شناخته‌شده روان‌شناسی است؛ نسخه هنجاریابی‌شده یا ابزار تشخیص بالینی محسوب نمی‌شود.",color=muted,fontSize=10.sp,lineHeight=15.sp)
 }
 val t=active
 if(t!=null)androidx.compose.ui.window.Dialog(onDismissRequest={active=null},properties=androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth=false)){
  Surface(Modifier.fillMaxSize(),color=Color(0xFF081522),shape=RoundedCornerShape(0.dp)){
   Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Row(verticalAlignment=Alignment.CenterVertically){Column(Modifier.weight(1f)){Text(t.title,color=Color.White,fontWeight=FontWeight.Bold,fontSize=19.sp);Text("پرسش ${index+1} از ${t.questions.size}",color=mint,fontSize=12.sp)};TextButton(onClick={active=null}){Text("خروج",color=Color(0xFFD8B77D))}}
    LinearProgressIndicator(progress={answers.count{it!=null}.toFloat()/t.questions.size},modifier=Modifier.fillMaxWidth().height(7.dp),color=mint,trackColor=Color(0xFF26384B))
    Text(t.questions[index].text,color=Color.White,fontSize=19.sp,fontWeight=FontWeight.SemiBold,lineHeight=29.sp)
    Column(Modifier.weight(1f).fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(9.dp)){answerLabels.forEachIndexed{n,label->Surface(onClick={answers[index]=n},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp),color=if(answers[index]==n)Color(0x334FE3A2)else panelAlt,border=androidx.compose.foundation.BorderStroke(1.dp,if(answers[index]==n)mint else Color(0x224A7894))){Row(Modifier.padding(horizontal=10.dp,vertical=8.dp),verticalAlignment=Alignment.CenterVertically){RadioButton(selected=answers[index]==n,onClick={answers[index]=n},colors=RadioButtonDefaults.colors(selectedColor=mint));Text(label,color=Color.White,fontSize=13.sp)}}}}
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(9.dp)){OutlinedButton(onClick={if(index>0)index--},enabled=index>0,modifier=Modifier.weight(1f).height(50.dp)){Text("قبلی")};Button(onClick={if(index<t.questions.lastIndex)index++ else{store.save(t.id,scoreTest(t,answers.toList()));results=store.all();notice="نتیجه «"+t.title+"» ذخیره شد.";active=null}},enabled=answers[index]!=null,modifier=Modifier.weight(1.3f).height(50.dp),colors=ButtonDefaults.buttonColors(containerColor=mint,contentColor=Color(0xFF062018))){Text(if(index==t.questions.lastIndex)"ثبت نتیجه آزمون" else "سؤال بعدی")}}
    Text("پاسخ‌ها روی همین دستگاه ذخیره می‌شوند و می‌توانید آزمون را دوباره انجام دهید.",color=muted,fontSize=10.sp)
   }
  }
 }
}

@Composable
private fun PersonalityIntegratedResults(results:Map<String,SelfResult>){
 val big=results["big5"]?.scores?:return
 val emotion=results["emotion"]?.scores?.firstOrNull()?:return
 val esteem=results["esteem"]?.scores?.firstOrNull()?:return
 val control=results["control"]?.scores?.firstOrNull()?:return
 Column(Modifier.fillMaxWidth().background(panelAlt,RoundedCornerShape(16.dp)).padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Text("تصویر یکپارچه شخصیت",color=Color.White,fontWeight=FontWeight.Bold,fontSize=15.sp);Text("نمودار پنج‌عاملی بر اساس پاسخ‌های شما",color=muted,fontSize=11.sp);PersonalityRadar(big)
  bigFiveNames.forEachIndexed{i,n->ScoreLine(n,big.getOrElse(i){0})}
  Divider(color=Color(0x334A7894));ScoreLine("هوش هیجانی و همدلی",emotion);ScoreLine("عزت‌نفس",esteem);ScoreLine("خودکنترلی و پیگیری",control)
  Text("تحلیل ارتباطی نتایج",color=mint,fontWeight=FontWeight.Bold,fontSize=13.sp)
  val conscientious=big[2];val stability=big[3];val openness=big[4];val social=big[0]
  val links=listOf(
   if(conscientious>=60&&control>=60)"نظم شخصیتی و خودکنترلی هر دو پررنگ‌اند؛ این هم‌جهتی می‌تواند به استمرار در هدف‌ها کمک کند."else if(conscientious<40&&control<40)"هر دو نمره نظم و خودکنترلی پایین‌تر گزارش شده‌اند؛ برنامه‌های کوچک و یادآورها ممکن است کمک‌کننده باشند."else"بین نظم شخصیتی و خودکنترلی تفاوت دیده می‌شود؛ برنامه‌ریزی و اجرای برنامه لزوماً یکسان نیستند.",
   if(stability>=60&&emotion>=60)"ثبات هیجانی و مهارت‌های هیجانی هر دو پررنگ‌اند؛ ایما می‌تواند پاسخ‌های آرام و همراه با تأمل را در اولویت بگذارد."else if(stability<40||emotion<40)"در مدیریت فشار یا آگاهی هیجانی، همراهی آرام و بدون قضاوت می‌تواند مفید باشد."else"ثبات هیجانی و آگاهی از احساسات دو مهارت مرتبط اما متفاوت‌اند.",
   if(esteem>=60)"پاسخ‌های عزت‌نفس نشان‌دهنده نگاه حمایتگرتر به خود است؛ بازخورد ایما بهتر است توانمندی‌ها را واقع‌بینانه بازتاب دهد."else"ایما بهتر است از مقایسه و قضاوت دوری کند و بر پیشرفت‌های کوچک و نقاط قوت قابل مشاهده تمرکز کند.",
   if(social>=60&&openness>=60)"ترکیب برون‌گرایی و گشودگی بالاتر می‌تواند با استقبال از تجربه‌های تازه و تعامل اجتماعی همراه باشد."else"پیشنهادهای اجتماعی و تجربه‌های تازه باید با ترجیح‌های واقعی شما تنظیم شوند، نه یک برچسب ثابت."
  )
  links.forEach{Text("• "+it,color=Color(0xFFB7C7D5),fontSize=11.sp,lineHeight=17.sp)}
  Text("این تفسیرها توصیفی و غیرتشخیصی‌اند و رابطه علت‌ومعلولی را اثبات نمی‌کنند.",color=muted,fontSize=10.sp)
 }
}
@Composable
private fun ScoreLine(title:String,score:Int){Column(verticalArrangement=Arrangement.spacedBy(3.dp)){Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text(title,color=Color(0xFFEAF5FF),fontSize=11.sp);Text("$score / 100",color=mint,fontSize=11.sp,fontWeight=FontWeight.Bold)};LinearProgressIndicator(progress={score/100f},modifier=Modifier.fillMaxWidth().height(6.dp),color=Color(0xFF5CE1E6),trackColor=Color(0xFF26384B))}}
@Composable
private fun PersonalityRadar(scores:List<Int>,compact:Boolean=false){
 Canvas(Modifier.fillMaxWidth().height(if(compact)108.dp else 190.dp)){val c=Offset(size.width/2f,size.height/2f);val radius=size.minDimension*.38f;val n=5
  for(ring in 1..4){val r=radius*ring/4f;val pts=(0 until n).map{i->val a=-Math.PI/2+i*2*Math.PI/n;Offset(c.x+cos(a).toFloat()*r,c.y+sin(a).toFloat()*r)};pts.indices.forEach{drawLine(Color(0x334A7894),pts[it],pts[(it+1)%n],1.dp.toPx())}}
  val pts=(0 until n).map{i->val a=-Math.PI/2+i*2*Math.PI/n;val r=radius*scores.getOrElse(i){0}.coerceIn(0,100)/100f;Offset(c.x+cos(a).toFloat()*r,c.y+sin(a).toFloat()*r)}
  val p=Path().apply{moveTo(pts.first().x,pts.first().y);pts.drop(1).forEach{lineTo(it.x,it.y)};close()};drawPath(p,Color(0x6655E6A5));drawPath(p,mint,style=Stroke(2.dp.toPx()));pts.forEach{drawCircle(Color(0xFFBDFBFF),3.dp.toPx(),it)}
 }
}
@Composable
fun PersonalityHomeMiniCard(){
 val context=LocalContext.current;val results=remember{SelfKnowledgeStore(context).all()};val scores=results["big5"]?.scores
 Column(Modifier.fillMaxWidth().background(panel,RoundedCornerShape(16.dp)).padding(9.dp),verticalArrangement=Arrangement.spacedBy(3.dp)){
  Row(verticalAlignment=Alignment.CenterVertically){Text("نقشه شخصیت من",color=Color.White,fontWeight=FontWeight.Bold,fontSize=12.sp);Spacer(Modifier.weight(1f));Text("${results.size} از ۴ آزمون",color=mint,fontSize=10.sp)}
  if(scores==null)Text("با تکمیل آزمون‌ها، نمودار شخصیت اینجا نمایش داده می‌شود.",color=muted,fontSize=10.sp)else{PersonalityRadar(scores,true);Text("پنج بُعد شخصیتی بر اساس پاسخ‌های ثبت‌شده",color=muted,fontSize=9.sp)}
 }
}


@Composable
fun MentalHealthProfileSection() {
    val context = LocalContext.current
    val results = remember { SelfKnowledgeStore(context).all() }
    val big = results["big5"]?.scores
    val emotion = results["emotion"]?.scores?.firstOrNull()
    val esteem = results["esteem"]?.scores?.firstOrNull()
    val control = results["control"]?.scores?.firstOrNull()
    val complete = big != null && emotion != null && esteem != null && control != null

    Column(
        Modifier.fillMaxWidth().background(panel, RoundedCornerShape(22.dp))
            .border(1.dp, Color(0x335CE1E6), RoundedCornerShape(22.dp)).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("نقشه سلامت روان و تعادل هیجانی", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
        Text(
            "این نما از پاسخ‌های آزمون‌های فعلی خودشناسی ساخته می‌شود؛ شاخص‌های خودگزارشی‌اند و تشخیص پزشکی یا روان‌پزشکی نیستند.",
            color = muted, fontSize = 11.sp, lineHeight = 17.sp
        )
        if (!complete) {
            Text(
                "برای نمایش نمودار، ابتدا هر چهار آزمون بخش «شخصیت و خودشناسی» را تکمیل کن. نتایج قبلی همان‌جا ذخیره می‌شوند.",
                color = Color(0xFFE9D29A), fontSize = 12.sp, lineHeight = 19.sp
            )
            Text("آزمون‌های تکمیل‌شده: ${results.size} از ۴", color = mint, fontSize = 11.sp)
        } else {
            val fiveFactor = big!!
            val emotionalSkills = emotion!!
            val selfEsteem = esteem!!
            val selfControl = control!!
            val scores = listOf(
                (100 - fiveFactor[3]) to "حساسیت به فشار هیجانی",
                emotionalSkills to "آگاهی هیجانی و همدلی",
                (100 - selfEsteem) to "آسیب‌پذیری عزت‌نفس",
                (100 - selfControl) to "دشواری در خودکنترلی",
                fiveFactor[0] to "گرایش به تعامل اجتماعی"
            )
            Text("نمودار پنج‌محوری", color = mint, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
            PersonalityRadar(scores.map { it.first })
            scores.forEach { (score, label) -> ScoreLine(label, score) }
            Text(
                "بالا بودن هر محور الزاماً خوب یا بد نیست؛ جهت تفسیر هر شاخص با محور دیگر فرق دارد. این نمره‌ها فقط بازتاب پاسخ‌های ثبت‌شده‌اند.",
                color = muted, fontSize = 10.sp, lineHeight = 16.sp
            )
            Divider(color = Color(0x334A7894))
            Text("چه چیزهایی هنوز سنجیده نشده‌اند؟", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
            Text(
                "خودشیفتگی، بدگمانی و اعتماد، حساسیت به طرد و سایر الگوهای تخصصی در آزمون‌های فعلی پرسش‌نامه مستقل ندارند؛ بنابراین برایشان عدد یا برچسب نمی‌سازیم. اگر اضافه شوند، باید با پرسش‌های جداگانه، توضیح محدودیت و بدون تشخیص‌گذاری باشند.",
                color = Color(0xFFB7C7D5), fontSize = 11.sp, lineHeight = 18.sp
            )
        }
    }
}

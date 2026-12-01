package com.naeem.ai

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private data class PersonalityItem(val text: String, val trait: Int, val reverse: Boolean = false)
private val personalityTraits = listOf("برون‌گرایی", "همدلی و توافق", "نظم و پیگیری", "ثبات هیجانی", "گشودگی و خلاقیت", "توجه به خود و نیاز به تأیید")
private val personalityQuestions = listOf(
PersonalityItem("در جمع‌های تازه معمولاً خودم سر صحبت را باز می‌کنم.",0),
PersonalityItem("بعد از معاشرت با دیگران معمولاً انرژی می‌گیرم.",0),
PersonalityItem("از بیان نظر خود در گروه پرهیز می‌کنم.",0,true),
PersonalityItem("دوست دارم در فعالیت‌های گروهی نقش فعالی داشته باشم.",0),
PersonalityItem("برای شارژ شدن به زمان زیادی در تنهایی نیاز دارم.",0,true),
PersonalityItem("به‌راحتی با افراد جدید ارتباط برقرار می‌کنم.",0),
PersonalityItem("احساسات و نیازهای دیگران را جدی می‌گیرم.",1),
PersonalityItem("وقتی اختلافی پیش می‌آید، تلاش می‌کنم دیدگاه طرف مقابل را بفهمم.",1),
PersonalityItem("در همکاری، سهم و زحمت دیگران را نادیده می‌گیرم.",1,true),
PersonalityItem("اگر اشتباه کنم، پذیرفتن آن برایم دشوار نیست.",1),
PersonalityItem("معمولاً پیش از قضاوت، اطلاعات بیشتری جمع می‌کنم.",1),
PersonalityItem("در گفت‌وگوها به دیگران فرصت کافی برای حرف‌زدن می‌دهم.",1),
PersonalityItem("کارهایم را معمولاً طبق برنامه پیش می‌برم.",2),
PersonalityItem("برای هدف‌های بلندمدت قدم‌های کوچک و منظم برمی‌دارم.",2),
PersonalityItem("کارهای نیمه‌تمام زیادی روی هم جمع می‌کنم.",2,true),
PersonalityItem("به جزئیات مهم کارم توجه می‌کنم.",2),
PersonalityItem("وقتی انگیزه اولیه کم می‌شود، باز هم ادامه می‌دهم.",2),
PersonalityItem("در مدیریت زمان معمولاً قابل اتکا هستم.",2),
PersonalityItem("در موقعیت‌های پراسترس می‌توانم تا حدی آرام بمانم.",3),
PersonalityItem("نگرانی‌ها مدت زیادی ذهنم را درگیر می‌کنند.",3,true),
PersonalityItem("پس از یک ناکامی، به‌تدریج تعادلم را پیدا می‌کنم.",3),
PersonalityItem("تغییرات کوچک گاهی بیش از اندازه مضطربم می‌کنند.",3,true),
PersonalityItem("می‌توانم احساساتم را پیش از واکنش بررسی کنم.",3),
PersonalityItem("در بیشتر روزها نوسان هیجانی شدیدی تجربه می‌کنم.",3,true),
PersonalityItem("از یادگیری موضوعات تازه و تجربه‌های متفاوت لذت می‌برم.",4),
PersonalityItem("برای ایده‌پردازی و خلق‌کردن وقت می‌گذارم.",4),
PersonalityItem("ترجیح می‌دهم همیشه فقط روش‌های آشنای قبلی را به‌کار ببرم.",4,true),
PersonalityItem("به هنر، فرهنگ یا پرسش‌های عمیق علاقه دارم.",4),
PersonalityItem("از دیدن یک مسئله از زاویه‌های تازه استقبال می‌کنم.",4),
PersonalityItem("کنجکاوی، من را به تجربه‌کردن چیزهای تازه می‌کشاند.",4),
PersonalityItem("وقتی تحسین نمی‌شوم، ارزش خودم را زیر سؤال می‌برم.",5),
PersonalityItem("گاهی نیاز دارم در مرکز توجه باشم تا احساس خوبی داشته باشم.",5),
PersonalityItem("موفقیت دیگران را می‌توانم بدون مقایسه منفی تحسین کنم.",5,true),
PersonalityItem("گاهی خواسته خودم را حتی با نادیده‌گرفتن نیاز دیگران جلو می‌برم.",5),
PersonalityItem("بازخورد انتقادی را بدون حمله به منتقد بررسی می‌کنم.",5,true),
PersonalityItem("توجه و تأیید دیگران برای احساس ارزشمندی من تعیین‌کننده است.",5)
)

private class PersonalityLocalStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("ema_personality_assessment_v1", Context.MODE_PRIVATE)
    fun save(scores: List<Int>) {
        val now = System.currentTimeMillis()
        val json = JSONObject().put("scores", scores.joinToString(",")).put("savedAt", now)
        val history = runCatching { JSONArray(prefs.getString("history", "[]")) }.getOrDefault(JSONArray())
        history.put(json)
        val trimmed = JSONArray()
        for (i in maxOf(0, history.length() - 12) until history.length()) trimmed.put(history.getJSONObject(i))
        check(prefs.edit().putString("latest", json.toString()).putString("history", trimmed.toString()).commit()) {
            "ذخیره نتیجه آزمون ناموفق بود."
        }
    }
    fun latest(): List<Int>? = runCatching {
        JSONObject(prefs.getString("latest", null) ?: return null).getString("scores").split(",").map { it.toInt() }
    }.getOrNull()
    fun history(): List<Pair<Long, List<Int>>> = runCatching {
        val items = JSONArray(prefs.getString("history", "[]"))
        (0 until items.length()).mapNotNull { i ->
            val item = items.optJSONObject(i) ?: return@mapNotNull null
            val scores = item.optString("scores").split(",").mapNotNull { it.toIntOrNull() }
            if (scores.size != 6) null else item.optLong("savedAt") to scores
        }.sortedByDescending { it.first }
    }.getOrDefault(emptyList())
}

@Composable
fun PersonalityAssessmentSection() {
    val context = LocalContext.current
    val store = remember { PersonalityLocalStore(context) }
    val answers = remember { mutableStateListOf<Int?>().apply { repeat(personalityQuestions.size) { add(null) } } }
    var questionIndex by remember { mutableIntStateOf(0) }
    var showTestPage by remember { mutableStateOf(false) }
    var savedScores by remember { mutableStateOf(store.latest()) }
    var status by remember { mutableStateOf("") }
    val answered = answers.count { it != null }
    val scores = (0..5).map { trait ->
        val items = personalityQuestions.mapIndexedNotNull { index, item ->
            if (item.trait != trait || answers[index] == null) null else if (item.reverse) 4 - answers[index]!! else answers[index]!!
        }
        if (items.isEmpty()) 0 else (items.average() * 25).toInt()
    }
    Column(
        Modifier.fillMaxWidth().background(Color(0xFF101F32), RoundedCornerShape(22.dp))
            .border(1.dp, Color(0x335CE1E6), RoundedCornerShape(22.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(42.dp).background(Color(0x2255E6A5), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.Psychology, null, tint = Color(0xFF65E9B2), modifier = Modifier.size(25.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("آزمایشگاه خودشناسی", color = Color.White, fontWeight = FontWeight.Bold)
                Text("۳۶ پرسش برای شناخت الگوهای شخصیتی", color = Color(0xFF91A9BE), fontSize = 11.sp)
            }
            Surface(color = Color(0x223FE3A0), shape = RoundedCornerShape(20.dp)) {
                Text("آفلاین", color = Color(0xFF78E8B7), fontSize = 10.sp, modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp))
            }
        }
        Column(
            Modifier.fillMaxWidth().background(Color(0xFF172A40), RoundedCornerShape(16.dp))
                .border(1.dp, Color(0x334FE3A2), RoundedCornerShape(16.dp)).padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("چرا این آزمون‌ها را انجام می‌دهیم؟", color = Color(0xFF78E8B7), fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text(
                "لطفاً هر چهار آزمون خودشناسی را با دقت و بر اساس احساسات، رفتارها و شخصیت واقعی خودتان تکمیل کنید. ایما پس از تکمیل آن‌ها، نتایج را به‌صورت یکپارچه و در ارتباط با یکدیگر تحلیل می‌کند و تصویر جامع‌تری از ویژگی‌های شخصیتی، الگوهای رفتاری، نقاط قوت، شیوه تصمیم‌گیری، کنترل احساسات و نحوه ارتباط شما با دیگران می‌سازد.",
                color = Color(0xFFB7C7D5), fontSize = 12.sp, lineHeight = 19.sp
            )
            Text(
                "نتیجه در قالب نمودارهای تصویری و گزارش اختصاصی نمایش داده می‌شود تا ایما بتواند به‌مرور شما را بهتر بشناسد و لحن، پاسخ‌ها، پیشنهادها و شیوه تعامل خود را با شخصیت، روحیات، علایق و شرایط احساسی شما هماهنگ کند.",
                color = Color(0xFFB7C7D5), fontSize = 12.sp, lineHeight = 19.sp
            )
            Text(
                "هدف، شناخت بهتر شما و شخصی‌سازی تجربه ایماست؛ نه تشخیص پزشکی یا روان‌شناختی. پاسخ درست یا غلطی وجود ندارد؛ فقط خود واقعی‌تان باشید.",
                color = Color(0xFF78E8B7), fontSize = 11.sp, lineHeight = 17.sp
            )
        }
        if (savedScores != null) {
            PersonalityBars(savedScores!!)
            PersonalityHistory(store.history())
        } else {
            Text("هنوز ارزیابی‌ای انجام نداده‌ای.", color = Color(0xFF91A9BE), fontSize = 11.sp)
        }
        Button(
            onClick = {
                answers.indices.forEach { answers[it] = null }
                questionIndex = 0
                status = ""
                showTestPage = true
            },
            modifier = Modifier.fillMaxWidth().height(62.dp),
            shape = RoundedCornerShape(18.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF55E6A5), contentColor = Color(0xFF062018))
        ) {
            Icon(Icons.Default.PlayArrow, null, modifier = Modifier.size(25.dp))
            Spacer(Modifier.width(10.dp))
            Text(if (savedScores == null) "شروع ارزیابی شخصیتی" else "شروع ارزیابی دوباره", fontWeight = FontWeight.Bold, fontSize = 16.sp)
        }
        Text("این پرسش‌نامه اکتشافی و اختصاصی ایماست؛ ابزار تشخیصی یا آزمون بالینی اعتبارسنجی‌شده نیست.", color = Color(0xFF91A9BE), fontSize = 10.sp, lineHeight = 15.sp)
        if (status.isNotBlank()) Text(status, color = Color(0xFF55E6A5), fontSize = 11.sp)
    }

    if (showTestPage) {
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { showTestPage = false },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Color(0xFF081522)) {
                Column(
                    Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()
                        .padding(horizontal = 20.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(15.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("ارزیابی شخصیت", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 21.sp)
                            Text("آزمایشگاه خودشناسی ایما", color = Color(0xFF75DDB5), fontSize = 11.sp)
                        }
                        TextButton(onClick = { showTestPage = false }) { Text("خروج", color = Color(0xFFD8B77D)) }
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("پیشرفت ارزیابی", color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text((questionIndex + 1).toString() + " از " + personalityQuestions.size, color = Color(0xFF55E6A5))
                    }
                    LinearProgressIndicator(
                        progress = { answered.toFloat() / personalityQuestions.size },
                        modifier = Modifier.fillMaxWidth().height(7.dp),
                        color = Color(0xFF55E6A5), trackColor = Color(0xFF24384D)
                    )
                    val q = personalityQuestions[questionIndex]
                    Text("سؤال " + (questionIndex + 1), color = Color(0xFF91A9BE), fontSize = 12.sp)
                    Text(q.text, color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.SemiBold, lineHeight = 29.sp)
                    Column(Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        listOf("کاملاً مخالفم", "مخالفم", "نه موافق نه مخالف", "موافقم", "کاملاً موافقم").forEachIndexed { index, label ->
                            Surface(
                                onClick = { answers[questionIndex] = index },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(15.dp),
                                color = if (answers[questionIndex] == index) Color(0x334FE3A2) else Color(0xFF172A40),
                                border = androidx.compose.foundation.BorderStroke(
                                    1.dp, if (answers[questionIndex] == index) Color(0xFF55E6A5) else Color(0x224A7894)
                                )
                            ) {
                                Row(Modifier.padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                                    RadioButton(
                                        selected = answers[questionIndex] == index,
                                        onClick = { answers[questionIndex] = index },
                                        colors = RadioButtonDefaults.colors(selectedColor = Color(0xFF55E6A5))
                                    )
                                    Text(label, color = Color.White, fontSize = 14.sp)
                                }
                            }
                        }
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(
                            onClick = { if (questionIndex > 0) questionIndex-- },
                            enabled = questionIndex > 0,
                            modifier = Modifier.weight(1f).height(50.dp)
                        ) { Text("قبلی") }
                        Button(
                            onClick = {
                                if (questionIndex < personalityQuestions.lastIndex) questionIndex++
                                else if (answered == personalityQuestions.size) {
                                    store.save(scores)
                                    savedScores = scores
                                    status = "نتیجه با موفقیت روی همین دستگاه ذخیره شد."
                                    showTestPage = false
                                }
                            },
                            enabled = if (questionIndex == personalityQuestions.lastIndex) answered == personalityQuestions.size else answers[questionIndex] != null,
                            modifier = Modifier.weight(1.4f).height(50.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF55E6A5), contentColor = Color(0xFF062018))
                        ) { Text(if (questionIndex == personalityQuestions.lastIndex) "محاسبه نتیجه" else "سؤال بعدی") }
                    }
                    Text(
                        "این پرسش‌نامه تشخیص پزشکی یا روان‌شناختی ارائه نمی‌کند. پاسخ‌ها از گوشی خارج نمی‌شوند.",
                        color = Color(0xFF91A9BE), fontSize = 10.sp, lineHeight = 15.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun PersonalityBars(scores: List<Int>) {
    Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
        personalityTraits.forEachIndexed { index, name ->
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(name, color = Color(0xFFEAF5FF), fontSize = 11.sp)
                        Text(scores.getOrElse(index) { 0 }.toString() + " / 100", color = Color(0xFF55E6A5), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                val score = scores.getOrElse(index) { 0 }
                LinearProgressIndicator(progress = { score / 100f }, modifier = Modifier.fillMaxWidth().height(7.dp), color = if (index == 5) Color(0xFF9D8BFF) else Color(0xFF5CE1E6), trackColor = Color(0xFF26384B))
                val level = if (score < 35) "کمتر گزارش شده" else if (score < 66) "در محدوده میانی" else "بیشتر گزارش شده"
                val explanation = if (index == 5) {
                    "نیاز به توجه یا تأیید: $level؛ این نمره به‌تنهایی نشانه خودشیفتگی یا اختلال شخصیت نیست."
                } else {
                    "این ویژگی در پاسخ‌های فعلی $level است؛ نتیجه توصیفی است، نه برچسب ثابت شخصیتی."
                }
                Text(explanation, color = Color(0xFF91A9BE), fontSize = 10.sp, lineHeight = 15.sp)
            }
        }
    }
}

@Composable
private fun PersonalityHistory(history: List<Pair<Long, List<Int>>>) {
    if (history.isEmpty()) return
    Column(
        Modifier.fillMaxWidth().background(Color(0xFF172A40), RoundedCornerShape(14.dp)).padding(11.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Text("روند آزمون‌های قبلی", color = Color(0xFFEAF5FF), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        history.take(5).forEach { (time, scores) ->
            val average = scores.average().toInt()
            val date = SimpleDateFormat("yyyy/MM/dd", Locale.getDefault()).format(Date(time))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(date, color = Color(0xFF91A9BE), fontSize = 10.sp)
                Text("میانگین توصیفی: $average از ۱۰۰", color = Color(0xFF55E6A5), fontSize = 10.sp)
            }
        }
        Text("تغییر نمره‌ها را در کنار شرایط و زمان پاسخ‌گویی تفسیر کن؛ این آزمون ابزار تشخیصی نیست.", color = Color(0xFF91A9BE), fontSize = 10.sp)
    }
}

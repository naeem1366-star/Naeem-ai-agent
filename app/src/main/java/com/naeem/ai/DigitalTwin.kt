package com.naeem.ai

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

private val TwinBg = Color(0xFF101116)
private val TwinCard = Color(0xFF1D2028)
private val TwinGold = Color(0xFFD8B77D)
private val TwinMint = Color(0xFF8DD9BA)
private val TwinMuted = Color(0xFFA8ABB5)

data class TwinProfile(
    val name: String = "",
    val age: String = "",
    val heightCm: String = "",
    val weightKg: String = "",
    val sex: String = "",
    val activity: String = "",
    val goals: String = "",
    val interests: String = "",
    val likes: String = "",
    val dislikes: String = "",
    val style: String = "هوشمند و مینیمال",
    val facePath: String = ""
)

data class TwinInsight(
    val title: String,
    val detail: String,
    val category: String,
    val confidence: Int,
    val source: String,
    val createdAt: Long = System.currentTimeMillis()
)

class DigitalTwinStore(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences("naeem_digital_twin_v1", Context.MODE_PRIVATE)

    fun profile(): TwinProfile = TwinProfile(
        name = prefs.getString("name", "").orEmpty(),
        age = prefs.getString("age", "").orEmpty(),
        heightCm = prefs.getString("height", "").orEmpty(),
        weightKg = prefs.getString("weight", "").orEmpty(),
        sex = prefs.getString("sex", "").orEmpty(),
        activity = prefs.getString("activity", "").orEmpty(),
        goals = prefs.getString("goals", "").orEmpty(),
        interests = prefs.getString("interests", "").orEmpty(),
        likes = prefs.getString("likes", "").orEmpty(),
        dislikes = prefs.getString("dislikes", "").orEmpty(),
        style = prefs.getString("style", "هوشمند و مینیمال").orEmpty(),
        facePath = prefs.getString("face_path", "").orEmpty()
    )

    fun saveProfile(p: TwinProfile) {
        prefs.edit()
            .putString("name", p.name).putString("age", p.age)
            .putString("height", p.heightCm).putString("weight", p.weightKg)
            .putString("sex", p.sex).putString("activity", p.activity)
            .putString("goals", p.goals).putString("interests", p.interests)
            .putString("likes", p.likes).putString("dislikes", p.dislikes)
            .putString("style", p.style).putString("face_path", p.facePath).apply()
    }

    fun saveFace(uri: Uri): String {
        val target = File(app.filesDir, "digital_twin_face.jpg")
        app.contentResolver.openInputStream(uri).use { input ->
            requireNotNull(input) { "خواندن تصویر انتخاب‌شده ممکن نشد." }
            target.outputStream().use { output -> input.copyTo(output) }
        }
        prefs.edit().putString("face_path", target.absolutePath).apply()
        return target.absolutePath
    }

    fun insights(): List<TwinInsight> = runCatching {
        val a = JSONArray(prefs.getString("insights", "[]"))
        (0 until a.length()).mapNotNull { i ->
            a.optJSONObject(i)?.let { o ->
                TwinInsight(o.optString("title"), o.optString("detail"), o.optString("category"),
                    o.optInt("confidence", 50), o.optString("source"), o.optLong("createdAt"))
            }
        }.sortedByDescending { it.createdAt }
    }.getOrDefault(emptyList())

    @Synchronized
    fun addInsight(item: TwinInsight) {
        // A new version of the same named insight replaces the old one instead of
        // leaving contradictory copies. Keep the newest 120 records.
        val all = (insights().filterNot { it.title.trim().equals(item.title.trim(), true) } + item)
            .sortedByDescending { it.createdAt }
            .take(120)
        val a = JSONArray()
        all.forEach { a.put(JSONObject().put("title", it.title).put("detail", it.detail)
            .put("category", it.category).put("confidence", it.confidence.coerceIn(0, 100))
            .put("source", it.source).put("createdAt", it.createdAt)) }
        check(prefs.edit().putString("insights", a.toString()).commit()) { "ذخیره در DNA انجام نشد." }
    }

    fun removeInsight(item: TwinInsight) {
        val a = JSONArray()
        insights().filterNot { it.createdAt == item.createdAt && it.title == item.title }.forEach {
            a.put(JSONObject().put("title", it.title).put("detail", it.detail).put("category", it.category)
                .put("confidence", it.confidence).put("source", it.source).put("createdAt", it.createdAt))
        }
        prefs.edit().putString("insights", a.toString()).apply()
    }

    fun conversationContext(query: String = ""): String {
        val p = profile()
        val allFacts = insights()
        val normalizedQuery = query.lowercase().replace('ي', 'ی').replace('ك', 'ک')
        val tokens = normalizedQuery.split(Regex("[^\\p{L}\\p{N}]+"))
            .filter { it.length >= 3 }.toSet()

        val relevantFacts = if (tokens.isEmpty()) {
            allFacts.take(8)
        } else {
            allFacts.map { fact ->
                val searchable = "${fact.title} ${fact.detail} ${fact.category}".lowercase()
                    .replace('ي', 'ی').replace('ك', 'ک')
                val matches = tokens.count { searchable.contains(it) }
                val preferenceBoost = if (fact.category.contains("ترجیح") || fact.category.contains("سبک")) 1 else 0
                fact to (matches * 10 + preferenceBoost + fact.confidence / 100)
            }.filter { it.second > 0 }
                .sortedWith(compareByDescending<Pair<TwinInsight, Int>> { it.second }
                    .thenByDescending { it.first.createdAt })
                .take(10).map { it.first }
        }

        // Body measurements and other personal profile fields are sent only when
        // the question is clearly about health, fitness or nutrition.
        val bodyRelated = listOf("سلامت", "تغذیه", "کالری", "وزن", "قد", "شاخص توده", "ورزش",
            "تمرین", "بدن", "bmi", "nutrition", "fitness", "health", "weight", "height")
            .any { normalizedQuery.contains(it) }
        val profileText = buildList {
            if (p.name.isNotBlank()) add("نام: ${p.name}")
            if (p.goals.isNotBlank()) add("هدف‌ها: ${p.goals}")
            if (p.interests.isNotBlank()) add("علایق: ${p.interests}")
            if (p.style.isNotBlank()) add("استایل: ${p.style}")
            if (bodyRelated) {
                if (p.age.isNotBlank()) add("سن: ${p.age}")
                if (p.heightCm.isNotBlank()) add("قد: ${p.heightCm} سانتی‌متر")
                if (p.weightKg.isNotBlank()) add("وزن: ${p.weightKg} کیلوگرم")
                if (p.sex.isNotBlank()) add("جنسیت: ${p.sex}")
                if (p.activity.isNotBlank()) add("فعالیت: ${p.activity}")
            }
        }
        if (profileText.isEmpty() && relevantFacts.isEmpty()) return ""
        return buildString {
            append("\n\n[DNA و شناخت مرتبط کاربر]")
            profileText.forEach { append("\n- ").append(it) }
            relevantFacts.forEach { append("\n- [").append(it.category).append(" | اطمینان ")
                .append(it.confidence).append("% | ").append(it.source).append("] ")
                .append(it.title).append(": ").append(it.detail) }
            append("\nاز این شناخت برای بهتر کردن تصمیم، مثال، پیشنهاد و لحن استفاده کن؛ آن را بی‌دلیل تکرار نکن. برداشت را حقیقت قطعی فرض نکن و گفتهٔ تازه و صریح کاربر را بر شناخت قبلی مقدم بدان.")
        }
    }

    fun learnExplicitPreference(userMessage: String): TwinInsight? {
        val original = userMessage.trim().replace(Regex("\\s+"), " ")
        val normalized = original.lowercase().replace('ي', 'ی').replace('ك', 'ک')
        if (normalized.length < 7) return null

        val patterns = listOf(
            Regex("""(?:من\s+)?(?:عاشق|شیفته)\s+(.+?)[.!؟،؛]*$"""),
            Regex("""(?:من\s+)?دوست\s+دارم\s+(.+?)[.!؟،؛]*$"""),
            Regex("""(?:من\s+)?علاقه(?:‌مند)?\s*(?:دارم|هستم)?\s*(?:به\s+)?(.+?)[.!؟،؛]*$"""),
            Regex("""از\s+(.+?)\s+خوشم\s+می(?:‌|\s)?(?:آید|اد|اومد|میاد)[.!؟،؛]*$"""),
            Regex("""(.+?)\s+(?:رو|را)\s+دوست\s+دارم[.!؟،؛]*$""")
        )
        val subject = patterns.firstNotNullOfOrNull { it.find(normalized)?.groupValues?.getOrNull(1)?.trim() }
            ?.trim(' ', '.', '!', '؟', '،', '؛', '"')
            ?.takeIf { it.length >= 2 } ?: return null

        val cleanSubject = if ((normalized.contains("عاشق") || normalized.contains("شیفته")) &&
            subject.endsWith("م") && subject.length > 4) subject.dropLast(1) else subject
        val title = "علاقه: " + cleanSubject.take(55)
        val existing = insights().firstOrNull { it.title.equals(title, ignoreCase = true) }
        if (existing != null && existing.detail == "کاربر به‌صراحت گفته است: $original") return existing

        val saved = TwinInsight(
            title = title,
            detail = "کاربر به‌صراحت گفته است: $original",
            category = "علاقه",
            confidence = 96,
            source = "گفته صریح کاربر"
        )
        addInsight(saved)
        return saved
    }

    fun shouldAnalyze(userMessage: String): Boolean {
        val message = userMessage.trim().lowercase().replace('ي', 'ی').replace('ك', 'ک')
        if (message.length < 20) return false
        val durableSignals = listOf(
            "دوست دارم", "ترجیح می", "ترجیح", "از این به بعد", "همیشه", "معمولاً", "معمولا",
            "نمی‌خوام", "نمی خواهم", "نمیخوام", "سبک من", "روش کار", "برای پروژه",
            "هدفم", "برنامه‌ام", "برنامه ام", "اصلاح کن", "اشتباهه", "اشتباه است",
            "یادت باشه", "به خاطر بسپار", "من معمولاً", "من معمولا"
        )
        return durableSignals.any { message.contains(it) } || message.length >= 90
    }

    fun lastAnalysisDay(): String = prefs.getString("last_analysis_day", "").orEmpty()
    fun markAnalysisDay(day: String) { prefs.edit().putString("last_analysis_day", day).apply() }
}

@Composable
fun DigitalTwinScreen(store: DigitalTwinStore, onClose: () -> Unit) {
    val context = LocalContext.current
    var profile by remember { mutableStateOf(store.profile()) }
    var insights by remember { mutableStateOf(store.insights()) }
    val pulseEntries = remember { DailyPulseStore(context).latest() }
    var showEdit by remember { mutableStateOf(profile.name.isBlank()) }
    var showAll by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("شناخت تو به‌مرور و بر اساس گفتگوها تکمیل می‌شود.") }
    Column(Modifier.fillMaxSize().background(TwinBg)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            DnaGlyph(Modifier.size(34.dp), TwinMint)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("MY DNA  /  DIGITAL IDENTITY", color = TwinMint, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Text("DNA من", color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black)
                Text("شناختی که هر روز دقیق‌تر می‌شود", color = TwinMuted, style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = onClose) { Icon(Icons.Default.Close, null, tint = TwinGold) }
        }
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(13.dp)) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(26.dp)) {
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        DnaAnimatedVisual(Modifier.size(142.dp))
                        Column(Modifier.weight(1f), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Text("نسخه دیجیتال تو", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                            Text("در حال تکامل", color = TwinMint, style = MaterialTheme.typography.labelSmall)
                            Text(profile.name.ifBlank { "هنوز در حال آشنایی…" }, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            Text(profile.style, color = TwinGold, style = MaterialTheme.typography.bodySmall)
                            Text("هویت زنده؛ ساخته‌شده از تجربه‌های خودت", color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    TwinMetric("نکته‌های شناخت", insights.size.toString(), Modifier.weight(1f))
                    TwinMetric("اطلاعات پایه", if (profile.age.isNotBlank() && profile.heightCm.isNotBlank() && profile.weightKg.isNotBlank()) "تکمیل" else "ناقص", Modifier.weight(1f))
                    TwinMetric("رشد امروز", insights.count { android.text.format.DateFormat.format("yyyyMMdd", it.createdAt).toString() == android.text.format.DateFormat.format("yyyyMMdd", System.currentTimeMillis()).toString() }.toString(), Modifier.weight(1f))
                }
            }
            item {
                TwinSection("نقشه ابعاد زندگی", "چند زاویه از سبک زندگی، فقط بر اساس داده‌های ثبت‌شده", Icons.Default.Insights) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            Text("تعادل", color = TwinMint, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelMedium)
                            DnaLifeBalanceChart(pulseEntries)
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            Text("ابعاد روزمره", color = TwinGold, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelMedium)
                            DnaLifeDomainsChart(pulseEntries)
                        }
                    }
                }
            }
            item {
                TwinSection("روندهای زندگی", "تغییرات ثبت‌شده در بازه‌های ۷، ۳۰ و ۹۰ روزه", Icons.Default.ShowChart) {
                    DnaTrendChart(pulseEntries)
                }
            }
            item {
                TwinSection("اطلاعات پایه", "اطلاعاتی که خودت وارد کرده‌ای", Icons.Default.Person) {
                    val basics = listOf("سن" to profile.age, "قد" to profile.heightCm + if (profile.heightCm.isNotBlank()) " سانتی‌متر" else "",
                        "وزن" to profile.weightKg + if (profile.weightKg.isNotBlank()) " کیلوگرم" else "", "فعالیت" to profile.activity)
                    basics.forEach { (k, v) -> if (v.isNotBlank()) TwinLine(k, v) }
                    TextButton(onClick = { showEdit = true }) { Text("ویرایش اطلاعات", color = TwinGold) }
                }
            }
            item {
                TwinSection("شخصیت و خودشناسی", "ارزیابی آفلاین و نمودار ویژگی‌های شخصیتی", Icons.Default.Psychology) {
                    PersonalityAssessmentSection()
                }
            }
            item {
                TwinSection("شخصیت و سلیقه", "شناخت از علایق و الگوهای رفتاری", Icons.Default.Psychology) {
                    TwinLine("علایق", profile.interests.ifBlank { "هنوز ثبت نشده" })
                    TwinLine("دوست دارم", profile.likes.ifBlank { "با گفتگوها تکمیل می‌شود" })
                    TwinLine("دوست ندارم", profile.dislikes.ifBlank { "با گفتگوها تکمیل می‌شود" })
                    TwinLine("هدف‌ها", profile.goals.ifBlank { "هنوز ثبت نشده" })
                }
            }
            item {
                TwinSection("چیزهایی که از تو یاد گرفته‌ام", "هر نکته با منبع و میزان اطمینان نمایش داده می‌شود", Icons.Default.AutoAwesome) {
                    if (insights.isEmpty()) {
                        Text("هنوز شناخت خودکار ثبت نشده. بعد از چند گفتگوی معنادار، اولین برداشت‌ها اینجا ظاهر می‌شوند.", color = TwinMuted, style = MaterialTheme.typography.bodySmall)
                    } else {
                        (if (showAll) insights else insights.take(5)).forEach { insight ->
                            Column(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(insight.title, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                    Text("${insight.confidence}٪", color = if (insight.confidence >= 75) TwinMint else TwinGold, style = MaterialTheme.typography.labelSmall)
                                    IconButton(onClick = { store.removeInsight(insight); insights = store.insights() }) { Icon(Icons.Default.Close, null, tint = TwinMuted) }
                                }
                                Text(insight.detail, color = TwinMuted, style = MaterialTheme.typography.bodySmall)
                                Text("${insight.category} • ${insight.source}", color = TwinGold, style = MaterialTheme.typography.labelSmall)
                                HorizontalDivider(color = Color(0xFF343843))
                            }
                        }
                        if (insights.size > 5) TextButton(onClick = { showAll = !showAll }) { Text(if (showAll) "نمایش کمتر" else "نمایش همه", color = TwinGold) }
                    }
                }
            }
            item {
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF182A27)), shape = RoundedCornerShape(20.dp)) {
                    Column(Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("شفافیت حافظه", color = TwinMint, fontWeight = FontWeight.Bold)
                        Text("اطلاعات پایه را خودت وارد می‌کنی. شناخت‌های گفتگو با برچسب «برداشت هوش مصنوعی» ثبت می‌شوند، میزان اطمینان دارند و هر زمان بخواهی می‌توانی حذفشان کنی.", color = Color.White, style = MaterialTheme.typography.bodySmall)
                        Text(status, color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }
    }

    if (showEdit) {
        var name by remember { mutableStateOf(profile.name) }
        var age by remember { mutableStateOf(profile.age) }
        var height by remember { mutableStateOf(profile.heightCm) }
        var weight by remember { mutableStateOf(profile.weightKg) }
        var sex by remember { mutableStateOf(profile.sex) }
        var activity by remember { mutableStateOf(profile.activity) }
        var goals by remember { mutableStateOf(profile.goals) }
        var interests by remember { mutableStateOf(profile.interests) }
        var likes by remember { mutableStateOf(profile.likes) }
        var dislikes by remember { mutableStateOf(profile.dislikes) }
        var style by remember { mutableStateOf(profile.style) }
        AlertDialog(
            onDismissRequest = { showEdit = false },
            containerColor = TwinCard,
            title = { Text("بذار بهتر بشناسمت", color = TwinGold) },
            text = {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.heightIn(max = 520.dp)) {
                    item { TwinInput("نام یا نام مستعار", name, { name = it }) }
                    item { Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        TwinInput("سن", age, { age = it }, Modifier.weight(1f))
                        TwinInput("جنسیت (اختیاری)", sex, { sex = it }, Modifier.weight(1f))
                    } }
                    item { Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        TwinInput("قد (سانتی‌متر)", height, { height = it }, Modifier.weight(1f))
                        TwinInput("وزن (کیلوگرم)", weight, { weight = it }, Modifier.weight(1f))
                    } }
                    item { TwinInput("میزان فعالیت روزانه", activity, { activity = it }) }
                    item { TwinInput("هدف‌ها و برنامه‌ها", goals, { goals = it }) }
                    item { TwinInput("علایق و موضوعات محبوب", interests, { interests = it }) }
                    item { TwinInput("چه چیزهایی را دوست داری؟", likes, { likes = it }) }
                    item { TwinInput("چه چیزهایی را دوست نداری؟", dislikes, { dislikes = it }) }
                    item { TwinInput("استایل دلخواه آواتار", style, { style = it }) }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    profile = profile.copy(name=name, age=age, heightCm=height, weightKg=weight, sex=sex,
                        activity=activity, goals=goals, interests=interests, likes=likes, dislikes=dislikes, style=style)
                    store.saveProfile(profile)
                    showEdit = false
                }) { Text("ذخیره اطلاعات", color = TwinGold) }
            },
            dismissButton = { TextButton(onClick = { showEdit = false }) { Text("بعداً", color = TwinMuted) } }
        )
    }
}


@Composable
fun DnaGlyph(modifier: Modifier = Modifier, color: Color = TwinMint) {
    Canvas(modifier) {
        val mid = size.width / 2f
        val top = size.height * 0.08f
        val bottom = size.height * 0.92f
        val steps = 12
        var leftPrevious: Offset? = null
        var rightPrevious: Offset? = null
        for (i in 0..steps) {
            val t = i.toFloat() / steps
            val y = top + (bottom - top) * t
            val wave = kotlin.math.sin(t * Math.PI * 2.0).toFloat() * size.width * 0.25f
            val left = Offset(mid - wave, y)
            val right = Offset(mid + wave, y)
            leftPrevious?.let { drawLine(color.copy(alpha = 0.9f), it, left, strokeWidth = size.width * 0.075f) }
            rightPrevious?.let { drawLine(color.copy(alpha = 0.55f), it, right, strokeWidth = size.width * 0.075f) }
            if (i % 2 == 0) drawLine(color.copy(alpha = 0.45f), left, right, strokeWidth = size.width * 0.045f)
            drawCircle(color, radius = size.width * 0.055f, center = left)
            drawCircle(color.copy(alpha = 0.75f), radius = size.width * 0.055f, center = right)
            leftPrevious = left
            rightPrevious = right
        }
    }
}

@Composable
private fun TwinAvatar(facePath: String, modifier: Modifier = Modifier) {
    val bitmap = remember(facePath) { if (facePath.isNotBlank()) runCatching { BitmapFactory.decodeFile(facePath)?.asImageBitmap() }.getOrNull() else null }
    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val floorY = size.height * .91f
            drawOval(Color.Black.copy(alpha = .38f), topLeft = Offset(cx - 78.dp.toPx(), floorY - 5.dp.toPx()), size = androidx.compose.ui.geometry.Size(156.dp.toPx(), 17.dp.toPx()))
            drawCircle(Brush.radialGradient(listOf(Color(0x553F9E85), Color.Transparent)), size.minDimension * .44f, Offset(cx, size.height * .49f))
            val skin = Brush.linearGradient(listOf(Color(0xFFFFE2C0), Color(0xFFB87953), Color(0xFF694532)), start = Offset(cx - 70f, 0f), end = Offset(cx + 70f, size.height))
            val cloth = Brush.linearGradient(listOf(Color(0xFF6D7186), Color(0xFF272B3B), Color(0xFF11141D)), start = Offset(cx - 90f, 0f), end = Offset(cx + 90f, size.height))
            // Stylized full-body 3D mannequin. The face image is a local reference shown above the neck.
            drawRoundRect(cloth, Offset(cx - 43.dp.toPx(), size.height * .39f), androidx.compose.ui.geometry.Size(86.dp.toPx(), 112.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(28.dp.toPx()))
            drawRoundRect(cloth, Offset(cx - 76.dp.toPx(), size.height * .42f), androidx.compose.ui.geometry.Size(34.dp.toPx(), 105.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(18.dp.toPx()))
            drawRoundRect(cloth, Offset(cx + 42.dp.toPx(), size.height * .42f), androidx.compose.ui.geometry.Size(34.dp.toPx(), 105.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(18.dp.toPx()))
            drawRoundRect(Brush.verticalGradient(listOf(Color(0xFF454A5A), Color(0xFF171A24))), Offset(cx - 39.dp.toPx(), size.height * .73f), androidx.compose.ui.geometry.Size(34.dp.toPx(), 75.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(14.dp.toPx()))
            drawRoundRect(Brush.verticalGradient(listOf(Color(0xFF454A5A), Color(0xFF171A24))), Offset(cx + 5.dp.toPx(), size.height * .73f), androidx.compose.ui.geometry.Size(34.dp.toPx(), 75.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(14.dp.toPx()))
            drawOval(skin, Offset(cx - 13.dp.toPx(), size.height * .28f), androidx.compose.ui.geometry.Size(26.dp.toPx(), 20.dp.toPx()))
        }
        Box(Modifier.align(Alignment.TopCenter).padding(top = 35.dp).size(74.dp).clip(CircleShape)
            .background(Brush.radialGradient(listOf(Color(0xFFFFDDBB), Color(0xFF8C5C43))))
            .border(2.dp, TwinGold, CircleShape), contentAlignment = Alignment.Center) {
            if (bitmap != null) Image(bitmap, null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
            else Icon(Icons.Default.Person, null, tint = Color.White, modifier = Modifier.size(42.dp))
        }
    }
}

@Composable
private fun TwinMetric(title: String, value: String, modifier: Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(17.dp)) {
        Column(Modifier.padding(11.dp)) {
            Text(title, color = TwinMuted, style = MaterialTheme.typography.labelSmall)
            Text(value, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun TwinSection(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, content: @Composable ColumnScope.() -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(21.dp)) {
        Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, tint = TwinGold)
                Spacer(Modifier.width(8.dp))
                Column {
                    Text(title, color = Color.White, fontWeight = FontWeight.Bold)
                    Text(subtitle, color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                }
            }
            content()
        }
    }
}

@Composable
private fun TwinLine(label: String, value: String) {
    Column(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(label, color = TwinGold, style = MaterialTheme.typography.labelSmall)
        Text(value, color = Color.White, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun TwinInput(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    OutlinedTextField(value, onChange, modifier = modifier.fillMaxWidth(), label = { Text(label) },
        shape = RoundedCornerShape(14.dp), singleLine = true,
        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = TwinGold, unfocusedBorderColor = Color(0xFF454954)))
}

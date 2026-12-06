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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.unit.sp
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

data class DnaLifeAxis(
    val key: String,
    val label: String,
    val keywords: List<String>,
    val journalCategories: List<String>
)

internal val DnaLifeAxes = listOf(
    DnaLifeAxis("nature", "طبیعت‌گردی", listOf("طبیعت", "طبیعتگردی", "کوه", "جنگل", "کمپ", "دریا", "کویر", "گردش", "سفر"), listOf("سفر و طبیعت")),
    DnaLifeAxis("art", "هنر و خلاقیت", listOf("هنر", "طراحی", "نقاشی", "عکاسی", "معماری", "موسیقی", "خلاق"), listOf("هنر و خلاقیت", "موسیقی")),
    DnaLifeAxis("health", "سلامت و ورزش", listOf("سلامت", "ورزش", "باشگاه", "دویدن", "دوچرخه", "تناسب", "تغذیه", "بدن"), listOf("ورزش", "تغذیه", "خواب و استراحت")),
    DnaLifeAxis("work", "کار و رشد", listOf("کار", "کسب", "تجارت", "مدیریت", "پروژه", "موفقیت", "پیشرفت"), listOf("کار", "مالی و خرید")),
    DnaLifeAxis("mind", "یوگا و آرامش", listOf("یوگا", "مدیتیشن", "مراقبه", "ذهنآگاهی", "آرامش", "تنفس"), listOf("ذهن‌آگاهی")),
    DnaLifeAxis("social", "روابط و یادگیری", listOf("روابط", "دوست", "خانواده", "ارتباط", "یادگیری", "کتاب", "مطالعه", "آموزش"), listOf("ارتباط انسانی", "یادگیری"))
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
        val bitmap = decodeSampledImage(app, uri, 1200)
            ?: throw IllegalStateException("خواندن تصویر انتخاب‌شده ممکن نشد؛ تصویر دیگری انتخاب کن.")
        target.outputStream().buffered().use { output ->
            check(bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 88, output)) {
                "ذخیره تصویر چهره ناموفق بود."
            }
        }
        if (!bitmap.isRecycled) bitmap.recycle()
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

    fun interestEvidenceCounts(): Map<String, Int> = runCatching {
        val stored = JSONObject(prefs.getString("interest_evidence_counts", "{}"))
        DnaLifeAxes.associate { axis ->
            val hasLegacyEvidence = insights().any { item ->
                item.category.contains("علاقه") &&
                    (axis.keywords.any { keyword -> "${item.title} ${item.detail}".contains(keyword, ignoreCase = true) })
            }
            axis.key to maxOf(stored.optInt(axis.key, 0).coerceAtLeast(0), if (hasLegacyEvidence) 1 else 0)
        }
    }.getOrDefault(DnaLifeAxes.associate { it.key to 0 })

    private fun recordInterestEvidence(subject: String) {
        val normalized = subject.lowercase().replace('ي', 'ی').replace('ك', 'ک')
            .replace("‌", "").replace(" ", "")
        val matching = DnaLifeAxes.filter { axis ->
            axis.keywords.any { keyword ->
                val key = keyword.replace("‌", "").replace(" ", "")
                normalized.contains(key)
            }
        }
        if (matching.isEmpty()) return
        val counts = runCatching { JSONObject(prefs.getString("interest_evidence_counts", "{}")) }
            .getOrDefault(JSONObject())
        matching.forEach { axis -> counts.put(axis.key, counts.optInt(axis.key, 0) + 1) }
        prefs.edit().putString("interest_evidence_counts", counts.toString()).commit()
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
        recordInterestEvidence(cleanSubject)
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

private enum class DnaPage(val title: String, val subtitle: String) {
    HOME("DNA من", "داشبورد هویت دیجیتال"),
    PROFILE("پروفایل پایه", "اطلاعاتی که خودت ثبت کرده‌ای"),
    PERSONALITY("شخصیت و خودشناسی", "ارزیابی و شناخت ویژگی‌ها"),
    MENTAL_HEALTH("سلامت روان", "تعادل هیجانی و شاخص‌های خودگزارشی"),
    BEHAVIOR("الگوهای زندگی", "روندها و ارتباط میان داده‌ها"),
    PREFERENCES("علایق و سلیقه", "ترجیحات و سبک شخصی"),
    INSIGHTS("شناخت‌های آموخته‌شده", "آنچه از گفتگوها یاد گرفته شده"),
    GOALS("هدف‌ها و مسیر رشد", "هدف‌های شخصی و پیشرفت"),
    WEEKLY("گزارش و مرور", "مرور داده‌های ثبت‌شده")
}

@Composable
fun DigitalTwinScreen(store: DigitalTwinStore, onClose: () -> Unit) {
    val context = LocalContext.current
    var profile by remember { mutableStateOf(store.profile()) }
    var insights by remember { mutableStateOf(store.insights()) }
    val interestCounts = remember(insights) { store.interestEvidenceCounts() }
    val pulseEntries = remember { DailyPulseStore(context).latest() }
    val journalEntries = remember { DailyJournalStore(context).entries() }
    var showEdit by remember { mutableStateOf(profile.name.isBlank()) }
    var selectedPage by remember { mutableStateOf(DnaPage.HOME) }
    var status by remember { mutableStateOf("شناخت تو به‌مرور و بر اساس داده‌های ثبت‌شده تکمیل می‌شود.") }

    Column(Modifier.fillMaxSize().background(TwinBg).navigationBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
            if (selectedPage == DnaPage.HOME) DnaGlyph(Modifier.size(32.dp), TwinMint)
            else IconButton(onClick = { selectedPage = DnaPage.HOME }) { Icon(Icons.Default.ArrowBack, "بازگشت", tint = TwinMint) }
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text("EMA  /  DIGITAL DNA", color = TwinMint, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Text(selectedPage.title, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(selectedPage.subtitle, color = TwinMuted, style = MaterialTheme.typography.labelSmall)
            }
            if (selectedPage == DnaPage.HOME) IconButton(onClick = onClose) { Icon(Icons.Default.Close, null, tint = TwinGold) }
            else IconButton(onClick = { selectedPage = DnaPage.HOME }) { Icon(Icons.Default.Home, "خانه DNA", tint = TwinGold) }
        }

        when (selectedPage) {
            DnaPage.HOME -> {
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 2.dp).padding(bottom = 104.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Card(colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(20.dp)) {
                        Row(Modifier.fillMaxWidth().height(91.dp).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            DnaAnimatedVisual(Modifier.size(88.dp))
                            Column(Modifier.weight(1f), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("نسخه دیجیتال تو", color = Color.White, fontWeight = FontWeight.Bold)
                                Text("هویت زنده · در حال تکامل", color = TwinMint, style = MaterialTheme.typography.labelSmall)
                                Text(profile.name.ifBlank { "هنوز در حال آشنایی…" }, color = TwinGold, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text("${insights.size} شناخت  •  ${journalEntries.size} رویداد روزنگار", color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                    Card(
                        Modifier.fillMaxWidth().clickable { selectedPage = DnaPage.PERSONALITY },
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF152D32)),
                        shape = RoundedCornerShape(22.dp)
                    ) {
                        Column(Modifier.fillMaxWidth().border(1.dp, TwinMint.copy(alpha = 0.55f), RoundedCornerShape(22.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Psychology, null, tint = TwinMint, modifier = Modifier.size(25.dp))
                                Spacer(Modifier.width(8.dp))
                                Column(Modifier.weight(1f)) {
                                    Text("خودشناسی و تست شخصیت", color = Color.White, fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold)
                                    Text("۴ آزمون مستقل برای شناخت عمیق‌تر تو", color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                                }
                                Button(
                                    onClick = { selectedPage = DnaPage.PERSONALITY },
                                    contentPadding = PaddingValues(horizontal = 13.dp, vertical = 7.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = TwinMint, contentColor = TwinBg)
                                ) { Text("شروع / ادامه", fontWeight = FontWeight.Bold) }
                            }
                            DnaCompactRadarOverview(pulseEntries)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        TwinMetric("شناخت‌ها", insights.size.toString(), Modifier.weight(1f))
                        TwinMetric("نبض روزانه", pulseEntries.size.toString(), Modifier.weight(1f))
                        TwinMetric("هدف‌ها", if (profile.goals.isBlank()) "—" else "ثبت‌شده", Modifier.weight(1f))
                    }
                    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(20.dp)) {
                        Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Insights, null, tint = TwinMint, modifier = Modifier.size(20.dp))
                                Spacer(Modifier.width(7.dp))
                                Column(Modifier.weight(1f)) {
                                    Text("علایق در برابر فعالیت‌ها", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                    Text("چه چیزهایی را دوست داری و چقدر در زندگی‌ات انجامشان می‌دهی؟", color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                                }
                                TextButton(onClick = { selectedPage = DnaPage.BEHAVIOR }, contentPadding = PaddingValues(4.dp)) {
                                    Text("جزئیات", color = TwinMint)
                                }
                            }
                            DnaInterestActivityOverview(
                                interestCounts = interestCounts,
                                profileText = "${profile.interests} ${profile.likes} ${profile.goals}",
                                journalEntries = journalEntries,
                                pulseEntries = pulseEntries
                            )
                        }
                    }
                    Card(Modifier.fillMaxWidth().height(190.dp), colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxSize().padding(horizontal = 10.dp, vertical = 5.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.ShowChart, null, tint = TwinGold, modifier = Modifier.size(17.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("روندهای اخیر", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { selectedPage = DnaPage.BEHAVIOR }, contentPadding = PaddingValues(3.dp)) {
                                    Text("جزئیات", color = TwinMint, style = MaterialTheme.typography.labelSmall)
                                }
                            }
                            Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                                DnaTrendChart(pulseEntries, compact = true)
                            }
                        }
                    }
                    Text("دسترسی مستقیم به بخش‌ها", color = TwinMuted, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    val shortcuts = listOf(
                        Triple(DnaPage.PERSONALITY, "شخصیت", Icons.Default.Psychology),
                        Triple(DnaPage.MENTAL_HEALTH, "سلامت روان", Icons.Default.FavoriteBorder),
                        Triple(DnaPage.BEHAVIOR, "الگوها", Icons.Default.AutoGraph),
                        Triple(DnaPage.PROFILE, "پروفایل", Icons.Default.Person),
                        Triple(DnaPage.PREFERENCES, "علایق", Icons.Default.Favorite),
                        Triple(DnaPage.GOALS, "هدف‌ها", Icons.Default.Flag),
                        Triple(DnaPage.INSIGHTS, "شناخت‌ها", Icons.Default.AutoAwesome)
                    )
                    shortcuts.chunked(3).forEach { group ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            group.forEach { (page, label, icon) ->
                                DnaShortcut(label, icon, Modifier.weight(1f)) { selectedPage = page }
                            }
                        }
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        TextButton(onClick = { selectedPage = DnaPage.WEEKLY }) {
                            Text("گزارش هفتگی و مرور کامل", color = TwinGold, style = MaterialTheme.typography.labelSmall)
                            Icon(Icons.Default.ChevronLeft, null, tint = TwinGold, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
            DnaPage.PROFILE -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 104.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item { TwinSection("اطلاعات پایه", "اطلاعاتی که خودت وارد کرده‌ای", Icons.Default.Person) {
                        TwinLine("نام", profile.name.ifBlank { "ثبت نشده" })
                        TwinLine("سن", profile.age.ifBlank { "ثبت نشده" })
                        TwinLine("قد", profile.heightCm.ifBlank { "ثبت نشده" } + if (profile.heightCm.isNotBlank()) " سانتی‌متر" else "")
                        TwinLine("وزن", profile.weightKg.ifBlank { "ثبت نشده" } + if (profile.weightKg.isNotBlank()) " کیلوگرم" else "")
                        TwinLine("فعالیت روزانه", profile.activity.ifBlank { "ثبت نشده" })
                        TwinLine("استایل آواتار", profile.style)
                        Button(onClick = { showEdit = true }, colors = ButtonDefaults.buttonColors(containerColor = TwinMint, contentColor = TwinBg)) {
                            Icon(Icons.Default.Edit, null); Spacer(Modifier.width(6.dp)); Text("ویرایش پروفایل")
                        }
                    } }
                }
            }
            DnaPage.PERSONALITY -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp)) {
                    item { TwinSection("شخصیت و خودشناسی", "ارزیابی آفلاین و نمودار ویژگی‌های شخصیتی", Icons.Default.Psychology, compactTitle = true) { PersonalityAssessmentSection() } }
                }
            }
            DnaPage.MENTAL_HEALTH -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp)) {
                    item { TwinSection("سلامت روان و تعادل هیجانی", "نمایی توصیفی بر اساس پاسخ‌های آزمون‌های خودشناسی", Icons.Default.FavoriteBorder) { MentalHealthProfileSection() } }
                }
            }
            DnaPage.BEHAVIOR -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item { TwinSection("علایق و فعالیت‌ها", "مقایسه علاقه‌های ثبت‌شده با رفتارهای واقعی", Icons.Default.Favorite) {
                        DnaInterestActivityOverview(
                            interestCounts = interestCounts,
                            profileText = "${profile.interests} ${profile.likes} ${profile.goals}",
                            journalEntries = journalEntries,
                            pulseEntries = pulseEntries
                        )
                    } }
                    item { TwinSection("شاخص‌های نبض روزانه", "ابعاد زندگی بر پایه ثبت‌های روزانه", Icons.Default.Insights) { DnaLifeBalanceChart(pulseEntries, journalEntries) } }
                    item { TwinSection("روندهای زندگی", "مقایسه بازه‌های ۷، ۳۰ و ۹۰ روزه", Icons.Default.ShowChart) { DnaTrendChart(pulseEntries) } }
                    item { TwinSection("ثبت‌های روزانه", "داده‌های ثبت‌شده", Icons.Default.CalendarMonth) {
                        TwinLine("روزهای دارای نبض", pulseEntries.size.toString())
                        TwinLine("رویدادهای روزنگار", journalEntries.size.toString())
                    } }
                }
            }
            DnaPage.PREFERENCES -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp)) {
                    item { TwinSection("شخصیت و سلیقه", "ترجیحات ثبت‌شده از پروفایل و گفتگوها", Icons.Default.Favorite) {
                        TwinLine("علایق", profile.interests.ifBlank { "هنوز ثبت نشده" })
                        TwinLine("دوست دارم", profile.likes.ifBlank { "با گفتگوها تکمیل می‌شود" })
                        TwinLine("دوست ندارم", profile.dislikes.ifBlank { "با گفتگوها تکمیل می‌شود" })
                        TwinLine("سبک شخصی", profile.style)
                    } }
                }
            }
            DnaPage.INSIGHTS -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item { TwinSection("چیزهایی که از تو یاد گرفته‌ام", "هر نکته با منبع و میزان اطمینان؛ قابل حذف توسط خودت", Icons.Default.AutoAwesome) {
                        if (insights.isEmpty()) Text("هنوز شناخت خودکار ثبت نشده. با گفتگوهای معنادار این بخش تکمیل می‌شود.", color = TwinMuted)
                        else insights.forEach { insight ->
                            Column(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(insight.title, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                    Text("${insight.confidence}٪", color = if (insight.confidence >= 75) TwinMint else TwinGold, style = MaterialTheme.typography.labelSmall)
                                    IconButton(onClick = { store.removeInsight(insight); insights = store.insights() }) { Icon(Icons.Default.DeleteOutline, "حذف شناخت", tint = TwinMuted) }
                                }
                                Text(insight.detail, color = TwinMuted, style = MaterialTheme.typography.bodySmall)
                                Text("${insight.category} • ${insight.source}", color = TwinGold, style = MaterialTheme.typography.labelSmall)
                                HorizontalDivider(color = Color(0xFF343843))
                            }
                        }
                    } }
                    item { TwinSection("شفافیت حافظه", "کنترل و آگاهی", Icons.Default.Security) {
                        Text("شناخت‌های گفتگو با منبع و میزان اطمینان نمایش داده می‌شوند. هر زمان بخواهی می‌توانی هر مورد را جداگانه حذف کنی.", color = Color.White, style = MaterialTheme.typography.bodySmall)
                        Text(status, color = TwinMuted, style = MaterialTheme.typography.labelSmall)
                    } }
                }
            }
            DnaPage.GOALS -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp)) {
                    item { TwinSection("هدف‌ها و مسیر رشد", "هدف‌هایی که خودت در پروفایل ثبت کرده‌ای", Icons.Default.Flag) {
                        Text(profile.goals.ifBlank { "هنوز هدفی ثبت نشده است." }, color = Color.White)
                        Button(onClick = { showEdit = true }, colors = ButtonDefaults.buttonColors(containerColor = TwinMint, contentColor = TwinBg)) { Text("ثبت یا ویرایش هدف‌ها") }
                        Text("پیشنهادها و سناریوهای آینده در نسخه بعد، فقط با داده کافی و با برچسب سناریو نمایش داده می‌شوند.", color = TwinMuted, style = MaterialTheme.typography.bodySmall)
                    } }
                }
            }
            DnaPage.WEEKLY -> {
                LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 15.dp, top = 15.dp, end = 15.dp, bottom = 36.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item { TwinSection("مرور داده‌ها", "خلاصه ثبت‌های موجود؛ بدون ساختن داده فرضی", Icons.Default.CalendarViewWeek) {
                        TwinLine("نبض‌های روزانه", pulseEntries.size.toString())
                        TwinLine("رویدادهای روزنگار", journalEntries.size.toString())
                        TwinLine("شناخت‌های ثبت‌شده", insights.size.toString())
                        TwinLine("هدف‌های ثبت‌شده", profile.goals.ifBlank { "هنوز ثبت نشده" })
                    } }
                    item { TwinSection("نمودار روند", "داده‌های موجود در بازه‌های مختلف", Icons.Default.ShowChart) { DnaTrendChart(pulseEntries) } }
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
            onDismissRequest = { showEdit = false }, containerColor = TwinCard,
            title = { Text("ویرایش اطلاعات DNA", color = TwinGold) },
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
            confirmButton = { TextButton(onClick = {
                profile = profile.copy(name=name, age=age, heightCm=height, weightKg=weight, sex=sex,
                    activity=activity, goals=goals, interests=interests, likes=likes, dislikes=dislikes, style=style)
                store.saveProfile(profile); showEdit = false
            }) { Text("ذخیره اطلاعات", color = TwinGold) } },
            dismissButton = { TextButton(onClick = { showEdit = false }) { Text("بعداً", color = TwinMuted) } }
        )
    }
}

@Composable
private fun DnaShortcut(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(modifier.clickable(onClick = onClick), colors = CardDefaults.cardColors(containerColor = Color(0xFF202833)), shape = RoundedCornerShape(13.dp)) {
        Row(Modifier.fillMaxWidth().height(39.dp).padding(horizontal = 5.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
            Icon(icon, null, tint = TwinMint, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(4.dp))
            Text(label, color = Color.White, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
        }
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
private fun TwinSection(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, compactTitle: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = TwinCard), shape = RoundedCornerShape(21.dp)) {
        Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, tint = TwinGold)
                Spacer(Modifier.width(8.dp))
                Column {
                    Text(title, color = Color.White, fontWeight = if (compactTitle) FontWeight.SemiBold else FontWeight.Bold, fontSize = if (compactTitle) 14.sp else MaterialTheme.typography.titleMedium.fontSize, lineHeight = if (compactTitle) 18.sp else MaterialTheme.typography.titleMedium.lineHeight)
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


@Composable
private fun DnaCompactRadarOverview(pulseEntries: List<DailyPulseEntry>) {
    val context = LocalContext.current
    // Read the same locally stored assessment JSON without crossing the
    // file-private SelfKnowledgeStore/SelfResult declarations.
    val assessmentPrefs = remember(context) {
        context.applicationContext.getSharedPreferences("ema_self_knowledge_v2", Context.MODE_PRIVATE)
    }
    val assessmentRoot = remember(assessmentPrefs) {
        runCatching { JSONObject(assessmentPrefs.getString("results", "{}") ?: "{}") }.getOrDefault(JSONObject())
    }
    fun assessmentScores(testId: String): List<Int> {
        val raw = assessmentRoot.optJSONObject(testId)?.optString("scores").orEmpty()
        return raw.split(",").mapNotNull { it.trim().toIntOrNull() }
    }
    val bigFive = assessmentScores("big5").takeIf { it.size >= 5 }
    val emotion = assessmentScores("emotion").firstOrNull()
    val esteem = assessmentScores("esteem").firstOrNull()
    val control = assessmentScores("control").firstOrNull()
    val mental = if (bigFive != null && emotion != null && esteem != null && control != null) {
        listOf((100 - bigFive[3]), emotion, (100 - esteem), (100 - control), bigFive[0]).map { it.coerceIn(0, 100) / 100f }
    } else null

    val activitySources: List<List<Float>> = listOf(
        pulseEntries.mapNotNull { it.exercise?.toFloat() },
        pulseEntries.mapNotNull { it.mealRhythm?.toFloat() },
        pulseEntries.mapNotNull { it.workHours?.let { hours -> hours.coerceIn(0f, 12f) / 12f * 5f } },
        pulseEntries.mapNotNull { it.outdoors?.toFloat() },
        pulseEntries.mapNotNull { it.social?.toFloat() },
        pulseEntries.mapNotNull { it.rest?.toFloat() }
    )
    val activityScores = activitySources.map { values ->
        values.takeIf { it.isNotEmpty() }?.average()?.toFloat()?.div(5f)?.coerceIn(0f, 1f)
    }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("سه نمای سریع از DNA تو", color = TwinMuted, style = MaterialTheme.typography.labelSmall)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            DnaMiniRadarCard(
                title = "شخصیت",
                values = bigFive?.map { it.coerceIn(0, 100) / 100f },
                axisCount = 5,
                accent = Color(0xFFB69CFF),
                caption = if (bigFive == null) "پس از آزمون شخصیت" else "۵ بُعد آزمون شخصیت",
                modifier = Modifier.weight(1f)
            )
            DnaMiniRadarCard(
                title = "تعادل روان",
                values = mental,
                axisCount = 5,
                accent = Color(0xFF65D7C2),
                caption = if (mental == null) "با تکمیل ۴ آزمون" else "هیجان، عزت‌نفس و خودکنترلی",
                modifier = Modifier.weight(1f)
            )
            DnaMiniRadarCard(
                title = "سبک زندگی",
                values = activityScores,
                axisCount = 6,
                accent = Color(0xFFFFC77A),
                caption = if (activityScores.count { it != null } < 3) "با ثبت نبض روزانه" else "بر پایه ثبت‌های واقعی",
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun DnaMiniRadarCard(
    title: String,
    values: List<Float?>?,
    axisCount: Int,
    accent: Color,
    caption: String,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier.heightIn(min = 142.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF171D27)),
        shape = RoundedCornerShape(15.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = 0.34f))
    ) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 5.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 10.sp, maxLines = 1)
            Canvas(Modifier.fillMaxWidth().height(78.dp)) {
                val center = Offset(size.width / 2f, size.height / 2f)
                val radius = size.minDimension * 0.39f
                for (ring in 1..4) {
                    val r = radius * ring / 4f
                    val grid = (0 until axisCount).map { index ->
                        val angle = -Math.PI / 2.0 + index * 2.0 * Math.PI / axisCount
                        Offset(center.x + kotlin.math.cos(angle).toFloat() * r, center.y + kotlin.math.sin(angle).toFloat() * r)
                    }
                    val gridPath = Path().apply {
                        moveTo(grid.first().x, grid.first().y)
                        grid.drop(1).forEach { lineTo(it.x, it.y) }
                        close()
                    }
                    drawPath(gridPath, Color.White.copy(alpha = if (ring == 4) 0.20f else 0.09f),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(0.8.dp.toPx()))
                }
                for (index in 0 until axisCount) {
                    val angle = -Math.PI / 2.0 + index * 2.0 * Math.PI / axisCount
                    val edge = Offset(center.x + kotlin.math.cos(angle).toFloat() * radius, center.y + kotlin.math.sin(angle).toFloat() * radius)
                    drawLine(Color.White.copy(alpha = 0.12f), center, edge, 0.8.dp.toPx())
                }
                val valid = values.orEmpty().mapIndexedNotNull { index, value ->
                    value?.let {
                        val angle = -Math.PI / 2.0 + index * 2.0 * Math.PI / axisCount
                        index to Offset(center.x + kotlin.math.cos(angle).toFloat() * radius * it.coerceIn(0f, 1f),
                            center.y + kotlin.math.sin(angle).toFloat() * radius * it.coerceIn(0f, 1f))
                    }
                }
                if (valid.size >= 3) {
                    val points = valid.map { it.second }
                    val shadow = Path().apply {
                        moveTo(points.first().x, points.first().y + 2.5.dp.toPx())
                        points.drop(1).forEach { lineTo(it.x, it.y + 2.5.dp.toPx()) }
                        close()
                    }
                    drawPath(shadow, Color.Black.copy(alpha = 0.30f))
                    val polygon = Path().apply {
                        moveTo(points.first().x, points.first().y)
                        points.drop(1).forEach { lineTo(it.x, it.y) }
                        close()
                    }
                    drawPath(polygon, Brush.linearGradient(listOf(accent.copy(alpha = 0.42f), accent.copy(alpha = 0.10f))))
                    drawPath(polygon, accent, style = androidx.compose.ui.graphics.drawscope.Stroke(2.dp.toPx(), cap = androidx.compose.ui.graphics.StrokeCap.Round))
                    points.forEach { point ->
                        drawCircle(accent.copy(alpha = 0.18f), 5.dp.toPx(), point)
                        drawCircle(Color.White, 1.8.dp.toPx(), point)
                    }
                }
            }
            Text(caption, color = TwinMuted, fontSize = 8.sp, lineHeight = 11.sp, maxLines = 2, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        }
    }
}

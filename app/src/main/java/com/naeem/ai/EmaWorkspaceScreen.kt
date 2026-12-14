package com.naeem.ai

import android.content.Context
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray

private val WorkspaceBg = Color(0xFF101317)
private val WorkspacePanel = Color(0xFF1A2027)
private val WorkspacePanelAlt = Color(0xFF222A33)
private val WorkspaceGold = Color(0xFFD8B77A)
private val WorkspacePurple = Color(0xFF9B8CFF)
private val WorkspaceMuted = Color(0xFFAAB4C0)
private val WorkspaceGreen = Color(0xFF79D6A4)

private data class WorkspaceAgent(
    val key: String,
    val name: String,
    val role: String,
    val emoji: String,
    val capabilities: List<String>,
    val modelMark: String = "AUTO",
    val modelLabel: String = "انتخاب خودکار مدل"
)

private fun buildWorkspaceTeam(goal: String): List<WorkspaceAgent> {
    val video = listOf("ویدیو", "ویدئو", "فیلم", "تبلیغ", "کلیپ", "video", "reel").any { goal.contains(it, true) }
    val article = listOf("مقاله", "تحقیق", "پژوهش", "منبع", "article", "research").any { goal.contains(it, true) }
    val design = listOf("طراحی", "تصویر", "لوگو", "گرافیک", "design", "image").any { goal.contains(it, true) }
    val base = mutableListOf(
        WorkspaceAgent("manager", "مدیر پروژه", "هماهنگی و تقسیم وظایف", "🧑🏻‍💼", listOf("برنامه‌ریزی پروژه", "تقسیم کار", "پیگیری پیشرفت", "جمع‌بندی خروجی")),
    )
    if (article || !video) {
        base += WorkspaceAgent("researcher", "پژوهشگر", "جست‌وجو و گردآوری اطلاعات", "🧑🏽‍🔬", listOf("جست‌وجوی وب", "یافتن مقاله و منابع", "استخراج اطلاعات"))
        base += WorkspaceAgent("reviewer", "ارزیاب منابع", "بررسی اعتبار و صحت", "🧑🏼‍⚖️", listOf("اعتبارسنجی منابع", "مقایسه ادعاها", "تشخیص اطلاعات ضعیف"))
        base += WorkspaceAgent("writer", "نویسنده", "نگارش و آماده‌سازی محتوا", "🧑🏻‍💻", listOf("نگارش فارسی", "خلاصه‌سازی", "ساختاردهی محتوا"))
        base += WorkspaceAgent("editor", "ویراستار", "بازبینی و اصلاح نهایی", "👩🏻‍💻", listOf("ویرایش متن", "اصلاح لحن", "کنترل انسجام"))
    }
    if (video) {
        base += WorkspaceAgent("script", "سناریونویس", "متن و روایت ویدیو", "🧑🏻‍🎨", listOf("ایده‌پردازی", "سناریو", "تقسیم‌بندی صحنه‌ها"))
        base += WorkspaceAgent("voice", "متخصص صدا", "گویندگی و طراحی صدا", "🎙️", listOf("آماده‌سازی متن گویندگی", "انتخاب صدای مناسب", "تولید یا پردازش صدا"), "VOICE", "موتور صوتی متناسب با پروژه")
        base += WorkspaceAgent("director", "کارگردان ویدیو", "طراحی نماها و دستور تولید", "🎬", listOf("استوری‌بورد", "پرامپت ویدیو", "هماهنگی صحنه‌ها"), "VIDEO", "موتور ویدیویی متناسب با پروژه")
        base += WorkspaceAgent("editor", "تدوینگر", "ترکیب و آماده‌سازی خروجی", "🧑🏽‍💻", listOf("تدوین", "هماهنگی صدا و تصویر", "زیرنویس و خروجی"))
    }
    if (design && !video) {
        base += WorkspaceAgent("designer", "طراح خلاق", "طراحی بصری و ایده‌پردازی", "👩🏽‍🎨", listOf("طراحی گرافیک", "ایده بصری", "تولید تصویر"), "IMAGE", "موتور تصویر متناسب با پروژه")
    }
    base += WorkspaceAgent("quality", "کنترل کیفیت", "بازبینی خروجی نهایی", "🧑🏼‍🔍", listOf("بررسی کیفیت", "کنترل کامل بودن خروجی", "گزارش ایرادها"))
    base += WorkspaceAgent("delivery", "مسئول تحویل", "آماده‌سازی و تحویل پروژه", "🧑🏻‍💼", listOf("بسته‌بندی فایل‌ها", "تهیه گزارش", "آماده‌سازی انتشار"))
    return base.distinctBy { it.key }.take(10)
}

private class WorkspaceMemoryStore(context: Context) {
    private val prefs = context.getSharedPreferences("ema_workspace_memory_v1", Context.MODE_PRIVATE)

    fun read(): List<String> {
        val raw = prefs.getString("items", "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { array.optString(it).takeIf(String::isNotBlank) }
        }.getOrDefault(emptyList())
    }

    fun add(value: String): List<String> {
        val next = (read() + value.trim()).takeLast(100)
        val array = JSONArray()
        next.forEach(array::put)
        prefs.edit().putString("items", array.toString()).apply()
        return next
    }

    fun remove(index: Int): List<String> {
        val next = read().filterIndexed { i, _ -> i != index }
        val array = JSONArray()
        next.forEach(array::put)
        prefs.edit().putString("items", array.toString()).apply()
        return next
    }
}

@Composable
fun EmaWorkspaceScreen(
    accessToken: String,
    accessTokenProvider: suspend () -> String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    onRequestLogin: () -> Unit
) {
    val context = LocalContext.current
    val memoryStore = remember(context) { WorkspaceMemoryStore(context) }
    val client = remember { AgentClient() }
    val scope = rememberCoroutineScope()

    var wizardStep by remember { mutableIntStateOf(0) }
    var projectType by remember { mutableStateOf("ساخت ویدیوی تبلیغاتی") }
    var projectTitle by remember { mutableStateOf("") }
    var projectGoal by remember { mutableStateOf("یک ویدیوی حرفه‌ای با متن، گویندگی فارسی، تصویر و تدوین نهایی آماده کن.") }
    var outputType by remember { mutableStateOf("فایل نهایی و قابل دریافت") }
    var autonomy by remember { mutableStateOf("با تأیید من در مراحل حساس") }
    var team by remember { mutableStateOf<List<WorkspaceAgent>>(emptyList()) }
    var selectedAgent by remember { mutableStateOf<WorkspaceAgent?>(null) }
    var selectedTab by remember { mutableStateOf("office") }
    var memoryItems by remember { mutableStateOf(memoryStore.read()) }
    var memoryDraft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var taskSaved by remember { mutableStateOf(false) }

    val suggestedTeam = remember(projectGoal, projectType) { buildWorkspaceTeam("$projectType $projectGoal") }

    Column(
        Modifier.fillMaxSize().background(WorkspaceBg).verticalScroll(rememberScrollState())
            .imePadding().navigationBarsPadding().padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) {
                Icon(Icons.Default.ArrowBack, contentDescription = if (isEnglish) "Back" else "بازگشت", tint = WorkspaceGold)
            }
            Column(Modifier.weight(1f)) {
                Text("EMA WORKSPACE", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, letterSpacing = 1.sp)
                Text("دفتر کار هوشمند و تیم چندایجنتی", color = WorkspaceMuted, fontSize = 11.sp)
            }
            Surface(color = WorkspacePanelAlt, shape = RoundedCornerShape(14.dp)) {
                Row(Modifier.padding(horizontal = 9.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Memory, null, tint = WorkspacePurple, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("حافظه", color = Color.White, fontSize = 11.sp)
                }
            }
        }

        WorkspaceSectionTitle("دفتر زنده EMA", "فضای کار همیشه جلوی چشم می‌ماند؛ پنل‌های حافظه و اعضا در همین صفحه باز می‌شوند.")
        OfficeFloor(
            team = team.ifEmpty { suggestedTeam },
            onAgentClick = { selectedAgent = it },
            communicationActive = false,
            workingAgentKey = if (busy) "manager" else null
        )

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            WorkspaceTab("میز کار", selectedTab == "office", Modifier.weight(1f)) { selectedTab = "office" }
            WorkspaceTab("حافظه", selectedTab == "memory", Modifier.weight(1f)) { selectedTab = "memory" }
            WorkspaceTab("اعضا", selectedTab == "team", Modifier.weight(1f)) { selectedTab = "team" }
        }

        when (selectedTab) {
            "memory" -> {
                WorkspaceSectionTitle("حافظهٔ دفتر کار", "اطلاعاتی که برای پروژه‌های بعدی نگه می‌داری")
                Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Text("حافظهٔ محلی این دستگاه", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text("یادداشت‌ها در فضای خصوصی برنامه ذخیره می‌شوند و فعلاً با دستگاه‌های دیگر همگام نیستند.", color = WorkspaceMuted, fontSize = 11.sp)
                        OutlinedTextField(
                            value = memoryDraft, onValueChange = { memoryDraft = it.take(1200) },
                            modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 4,
                            label = { Text("چه چیزی باید در حافظه بماند؟") },
                            colors = workspaceFieldColors()
                        )
                        Button(
                            onClick = {
                                if (memoryDraft.isNotBlank()) {
                                    memoryItems = memoryStore.add(memoryDraft)
                                    memoryDraft = ""
                                }
                            },
                            enabled = memoryDraft.isNotBlank(),
                            colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF17191D))
                        ) { Icon(Icons.Default.Storage, null); Spacer(Modifier.width(6.dp)); Text("ذخیره در حافظه") }
                        HorizontalDivider(color = Color(0x334A5663))
                        if (memoryItems.isEmpty()) {
                            Text("هنوز یادداشتی ذخیره نشده است.", color = WorkspaceMuted, fontSize = 12.sp)
                        } else {
                            memoryItems.forEachIndexed { index, item ->
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Icon(Icons.Default.Memory, null, tint = WorkspacePurple, modifier = Modifier.size(17.dp))
                                    Text(item, color = Color.White, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                    TextButton(onClick = { memoryItems = memoryStore.remove(index) }) { Text("حذف", color = Color(0xFFFFA5A0), fontSize = 11.sp) }
                                }
                            }
                        }
                    }
                }
            }
            "team" -> {
                WorkspaceSectionTitle("اعضای دفتر", "حداکثر ۱۰ جایگاه تخصصی؛ اعضای لازم برای هر پروژه فعال می‌شوند.")
                if (team.isEmpty()) {
                    EmptyWorkspaceCard("هنوز تیمی تشکیل نشده است", "یک پروژه تعریف کن تا EMA اعضای مناسب را پیشنهاد دهد.")
                    Button(onClick = { selectedTab = "office"; wizardStep = 0 }, colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF17191D))) {
                        Text("ساخت پروژه و تشکیل تیم")
                    }
                } else {
                    team.forEach { agent ->
                        AgentDetailRow(agent) { selectedAgent = agent }
                    }
                }
            }
            else -> {
                if (team.isEmpty()) {
                    WorkspaceSectionTitle("چه کاری می‌خواهی انجام بدهیم؟", "هدف را بگو؛ EMA تیم مناسب را برایت می‌چیند.")
                    if (wizardStep == 0) {
                        Text("۱. نوع پروژه را انتخاب کن", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        listOf("ساخت ویدیوی تبلیغاتی", "تحقیق و آماده‌سازی مقاله", "طراحی و تولید تصویر", "ساخت وب‌سایت یا اپلیکیشن", "پروژه اختصاصی دیگر").forEach { option ->
                            WorkspaceChoice(option, projectType == option) {
                                projectType = option
                                projectGoal = when (option) {
                                    "ساخت ویدیوی تبلیغاتی" -> "یک ویدیوی حرفه‌ای با متن، گویندگی فارسی، تصویر و تدوین نهایی آماده کن."
                                    "تحقیق و آماده‌سازی مقاله" -> "یک موضوع معتبر پیدا کن، منابع را بررسی کن، مقاله را بنویس و برای انتشار آماده کن."
                                    "طراحی و تولید تصویر" -> "برای موضوع موردنظر یک طرح بصری حرفه‌ای بساز و فایل خروجی را آماده کن."
                                    "ساخت وب‌سایت یا اپلیکیشن" -> "نیازمندی‌ها را تحلیل کن، طراحی و پیاده‌سازی را برنامه‌ریزی کن و خروجی قابل اجرا تحویل بده."
                                    else -> ""
                                }
                            }
                        }
                    } else if (wizardStep == 1) {
                        Text("۲. دقیقاً چه نتیجه‌ای می‌خواهی؟", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        OutlinedTextField(
                            value = projectTitle, onValueChange = { projectTitle = it.take(140) },
                            modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("نام پروژه") },
                            colors = workspaceFieldColors()
                        )
                        OutlinedTextField(
                            value = projectGoal, onValueChange = { projectGoal = it.take(5000) },
                            modifier = Modifier.fillMaxWidth(), minLines = 4, maxLines = 7,
                            label = { Text("شرح کاری که باید انجام شود") }, colors = workspaceFieldColors()
                        )
                    } else {
                        Text("۳. نحوهٔ تحویل و میزان اختیار", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        listOf("فایل نهایی و قابل دریافت", "فایل‌ها و گزارش کامل", "خروجی قابل ویرایش").forEach { option ->
                            WorkspaceChoice(option, outputType == option) { outputType = option }
                        }
                        Spacer(Modifier.height(3.dp))
                        Text("میزان اختیار دفتر", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                        listOf("خودکار؛ تأیید فقط برای انتشار و هزینه", "با تأیید من در مراحل حساس", "تأیید قبل از هر مرحله").forEach { option ->
                            WorkspaceChoice(option, autonomy == option) { autonomy = option }
                        }
                    }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFFFA5A0), fontSize = 12.sp)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (wizardStep > 0) {
                            OutlinedButton(onClick = { wizardStep-- }, modifier = Modifier.weight(1f)) { Text("قبلی") }
                        }
                        Button(
                            onClick = {
                                if (wizardStep < 2) {
                                    if (wizardStep == 1 && projectGoal.isBlank()) error = "شرح پروژه را وارد کن."
                                    else { error = ""; wizardStep++ }
                                } else {
                                    if (accessToken.isBlank()) {
                                        onRequestLogin()
                                    } else {
                                        scope.launch {
                                            busy = true
                                            error = ""
                                            notice = ""
                                            try {
                                                val token = accessTokenProvider().ifBlank { accessToken }
                                                val title = projectTitle.ifBlank { projectType }
                                                val result = client.createTask(token, title, "$projectType. $projectGoal خروجی مورد انتظار: $outputType. سطح اختیار: $autonomy.", autonomy != "خودکار؛ تأیید فقط برای انتشار و هزینه")
                                                team = suggestedTeam
                                                taskSaved = true
                                                notice = "مأموریت با موفقیت در حساب ثبت شد. شناسه: ${result.task.id.take(8)}"
                                                memoryItems = memoryStore.add("پروژه: $title — هدف: $projectGoal")
                                                selectedTab = "office"
                                            } catch (failure: Exception) {
                                                error = failure.message ?: "ثبت پروژه ناموفق بود."
                                            } finally {
                                                busy = false
                                            }
                                        }
                                    }
                                }
                            },
                            enabled = !busy && (wizardStep != 1 || projectGoal.isNotBlank()),
                            modifier = Modifier.weight(2f),
                            colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF17191D))
                        ) {
                            if (busy) CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color(0xFF17191D))
                            else {
                                Icon(if (wizardStep == 2) Icons.Default.Groups else Icons.Default.PlayArrow, null)
                                Spacer(Modifier.width(6.dp))
                                Text(if (wizardStep == 2) "تشکیل تیم و دفتر کار" else "ادامه")
                            }
                        }
                    }
                } else {
                    WorkspaceSectionTitle(projectTitle.ifBlank { projectType }, "تیم پیشنهادی EMA · ${team.size} متخصص از حداکثر ۱۰ جایگاه")
                    if (notice.isNotBlank()) {
                        Text(notice, color = WorkspaceGreen, fontSize = 11.sp)
                    }
                    Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt), shape = RoundedCornerShape(16.dp)) {
                        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.AutoAwesome, null, tint = WorkspaceGold, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(7.dp))
                                Text("وضعیت کار", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Spacer(Modifier.weight(1f))
                                Text(if (taskSaved) "ثبت‌شده" else "در حال آماده‌سازی", color = if (taskSaved) WorkspaceGreen else WorkspaceGold, fontSize = 10.sp)
                            }
                            Text(
                                when {
                                    busy -> "در حال ثبت مأموریت در سرور؛ نمایشگر مدیر پروژه روشن است."
                                    taskSaved -> "مأموریت ثبت شده است؛ موتور اجرای چندایجنتی هنوز فعال نشده."
                                    else -> "در انتظار تعریف پروژه…"
                                },
                                color = WorkspaceMuted, fontSize = 12.sp
                            )
                            if (taskSaved) {
                                Text("ثبت مأموریت با اجرای واقعی وظایف متفاوت است؛ تا زمان اتصال موتور اجرایی، هیچ فعالیت ساختگی نمایش داده نمی‌شود.", color = WorkspaceMuted, fontSize = 10.sp)
                            }
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { selectedTab = "team" }, modifier = Modifier.weight(1f)) { Text("مشاهده اعضا") }
                        Button(onClick = { selectedTab = "memory" }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = WorkspacePurple)) {
                            Icon(Icons.Default.Memory, null); Spacer(Modifier.width(5.dp)); Text("حافظه پروژه")
                        }
                    }
                }
            }
        }
    }

    if (selectedAgent != null) {
        val agent = selectedAgent!!
        AlertDialog(
            onDismissRequest = { selectedAgent = null },
            containerColor = WorkspacePanel,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(agent.name, color = Color.White, fontWeight = FontWeight.Bold)
                    Text(agent.role, color = WorkspaceMuted, fontSize = 11.sp)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("قابلیت‌های این متخصص", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    agent.capabilities.forEach { Text("• $it", color = Color.White, fontSize = 12.sp) }
                    HorizontalDivider(color = Color(0x334A5663))
                    Text("مدل: ${agent.modelLabel}", color = WorkspaceMuted, fontSize = 11.sp)
                    Text("نشان مدل: ${agent.modelMark} · انتخاب نهایی موتور در مرحلهٔ اجرای واقعی انجام می‌شود.", color = WorkspaceMuted, fontSize = 10.sp)
                }
            },
            confirmButton = { TextButton(onClick = { selectedAgent = null }) { Text("بستن", color = WorkspaceGold) } }
        )
    }
}

@Composable
private fun WorkspaceTab(label: String, selected: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Surface(
        modifier = modifier.clickable(onClick = onClick),
        color = if (selected) Color(0xFF3A344E) else WorkspacePanel,
        shape = RoundedCornerShape(13.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) WorkspacePurple.copy(alpha = 0.7f) else Color(0x334A5663))
    ) {
        Text(label, modifier = Modifier.padding(vertical = 10.dp), color = if (selected) Color.White else WorkspaceMuted, textAlign = TextAlign.Center, fontSize = 11.sp, fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal)
    }
}

@Composable
private fun WorkspaceSectionTitle(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
        Text(subtitle, color = WorkspaceMuted, fontSize = 11.sp)
    }
}

@Composable
private fun WorkspaceChoice(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        color = if (selected) Color(0xFF302B42) else WorkspacePanel,
        shape = RoundedCornerShape(13.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) WorkspacePurple else Color(0x334A5663))
    ) {
        Row(Modifier.padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(label, color = Color.White, fontSize = 12.sp, modifier = Modifier.weight(1f))
            if (selected) Icon(Icons.Default.CheckCircle, null, tint = WorkspacePurple, modifier = Modifier.size(18.dp))
        }
    }
}

@Composable
private fun EmptyWorkspaceCard(title: String, description: String) {
    Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold)
            Text(description, color = WorkspaceMuted, fontSize = 12.sp)
        }
    }
}

@Composable
private fun AgentDetailRow(agent: WorkspaceAgent, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = WorkspacePanel),
        shape = RoundedCornerShape(15.dp)
    ) {
        Row(Modifier.padding(11.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(agent.emoji, fontSize = 27.sp)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(agent.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Text(agent.role, color = WorkspaceMuted, fontSize = 10.sp)
                Text(agent.capabilities.take(3).joinToString(" · "), color = WorkspaceMuted, fontSize = 9.sp)
            }
            Surface(color = Color(0xFF34304A), shape = RoundedCornerShape(8.dp)) {
                Text(agent.modelMark, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp), color = WorkspacePurple, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun OfficeFloor(team: List<WorkspaceAgent>, onAgentClick: (WorkspaceAgent) -> Unit, communicationActive: Boolean, workingAgentKey: String? = null) {
    val transition = rememberInfiniteTransition()
    val dashPhase by transition.animateFloat(
        initialValue = 0f, targetValue = 24f,
        animationSpec = infiniteRepeatable(tween(900, easing = LinearEasing), repeatMode = RepeatMode.Restart)
    )
    val rows = (team.size + 1) / 2
    val officeHeight = (rows * 126).dp
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, WorkspacePurple.copy(alpha = 0.30f), RoundedCornerShape(20.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF151B22)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(
            Modifier.fillMaxWidth()
                .background(Brush.linearGradient(listOf(Color(0xFF202B38), Color(0xFF111820), Color(0xFF252036))), RoundedCornerShape(20.dp))
                .padding(9.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("دفتر مجازی EMA", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text(if (communicationActive) "اعضا در حال تبادل اطلاعات هستند" else "مسیرهای ارتباطی تیم؛ هنگام گفت‌وگوی واقعی خط‌ها متحرک می‌شوند", color = WorkspaceMuted, fontSize = 9.sp)
                }
                Surface(color = Color(0xFF25352E), shape = RoundedCornerShape(9.dp)) {
                    Text("${team.size}/10", modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp), color = WorkspaceGreen, fontWeight = FontWeight.Bold, fontSize = 10.sp)
                }
            }
            Box(Modifier.fillMaxWidth().height(officeHeight)) {
                Canvas(Modifier.fillMaxSize()) {
                    val floorGlow = Brush.radialGradient(
                        colors = listOf(WorkspacePurple.copy(alpha = 0.17f), Color.Transparent),
                        center = androidx.compose.ui.geometry.Offset(size.width * 0.5f, size.height * 0.48f),
                        radius = size.width * 0.75f
                    )
                    drawRect(floorGlow)
                    val gridStep = 28.dp.toPx()
                    var gx = -size.height
                    while (gx < size.width + size.height) {
                        drawLine(Color(0x224F5B70), androidx.compose.ui.geometry.Offset(gx, 0f), androidx.compose.ui.geometry.Offset(gx + size.height * 0.55f, size.height), 1.dp.toPx())
                        gx += gridStep
                    }
                    var gy = 0f
                    while (gy < size.height) {
                        drawLine(Color(0x1C8790A8), androidx.compose.ui.geometry.Offset(0f, gy), androidx.compose.ui.geometry.Offset(size.width, gy), 1.dp.toPx())
                        gy += gridStep
                    }
                    val cellW = size.width / 2f
                    val rowH = size.height / rows.coerceAtLeast(1)
                    val edges = listOf(0 to 1, 0 to 2, 1 to 3, 2 to 3, 3 to 4, 4 to 5).filter { it.first < team.size && it.second < team.size }
                    edges.forEachIndexed { index, edge ->
                        val fromRow = edge.first / 2
                        val fromCol = edge.first % 2
                        val toRow = edge.second / 2
                        val toCol = edge.second % 2
                        val start = androidx.compose.ui.geometry.Offset(cellW * (fromCol + 0.5f), rowH * (fromRow + 0.5f))
                        val end = androidx.compose.ui.geometry.Offset(cellW * (toCol + 0.5f), rowH * (toRow + 0.5f))
                        val path = Path().apply {
                            moveTo(start.x, start.y)
                            cubicTo(start.x, start.y + rowH * 0.35f, end.x, end.y - rowH * 0.35f, end.x, end.y)
                        }
                        drawPath(path, WorkspacePurple.copy(alpha = 0.28f), style = Stroke(width = 2.dp.toPx()))
                        if (communicationActive) {
                            drawPath(
                                path, if (index % 2 == 0) WorkspacePurple.copy(alpha = 0.9f) else WorkspaceGold.copy(alpha = 0.8f),
                                style = Stroke(width = 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(9.dp.toPx(), 12.dp.toPx()), dashPhase))
                            )
                        }
                    }
                }
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    team.chunked(2).forEach { rowAgents ->
                        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                            rowAgents.forEach { agent ->
                                AgentDeskCard(agent, Modifier.weight(1f), isWorking = agent.key == workingAgentKey) { onAgentClick(agent) }
                            }
                            if (rowAgents.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AgentDeskCard(agent: WorkspaceAgent, modifier: Modifier = Modifier, isWorking: Boolean = false, onClick: () -> Unit) {
    val glow by animateFloatAsState(targetValue = if (isWorking) 1f else 0.08f, animationSpec = tween(500), label = "agent-monitor-glow")
    Card(
        modifier = modifier.fillMaxHeight().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt.copy(alpha = 0.96f)),
        shape = RoundedCornerShape(14.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x445D6673))
    ) {
        Column(
            Modifier.fillMaxSize().padding(horizontal = 5.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Surface(color = Color(0xFF39334F), shape = RoundedCornerShape(6.dp)) {
                Row(Modifier.padding(horizontal = 5.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(agent.modelMark, color = WorkspacePurple, fontSize = 8.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
            Box(contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Box(
                        Modifier.width(48.dp).height(25.dp).clip(RoundedCornerShape(5.dp))
                            .background(Color(0xFF090E16))
                            .border(1.dp, if (isWorking) WorkspacePurple.copy(alpha = 0.9f) else Color(0x665D6673), RoundedCornerShape(5.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            Modifier.fillMaxSize().padding(3.dp).clip(RoundedCornerShape(3.dp))
                                .background(Brush.radialGradient(listOf(
                                    WorkspacePurple.copy(alpha = 0.16f + 0.72f * glow),
                                    Color(0xFF17223A),
                                    Color(0xFF0C111A)
                                )))
                        )
                        if (isWorking) Text("●  ●  ●", color = Color.White.copy(alpha = 0.95f), fontSize = 6.sp)
                    }
                    Box(Modifier.width(9.dp).height(4.dp).background(Color(0xFF69717D)))
                }
                Box(Modifier.size(43.dp).clip(CircleShape).background(Color(0xFF343B46)).border(1.dp, WorkspaceGold.copy(alpha = 0.6f), CircleShape), contentAlignment = Alignment.Center) {
                    Text(agent.emoji, fontSize = 24.sp)
                }
                Box(Modifier.align(Alignment.BottomEnd).size(10.dp).clip(CircleShape).background(WorkspaceGreen).border(1.dp, WorkspacePanelAlt, CircleShape))
            }
            Text(agent.name, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            Text(agent.role, color = WorkspaceMuted, fontSize = 8.sp, maxLines = 1, textAlign = TextAlign.Center)
            Text(if (isWorking) "در حال کار · نمایشگر روشن" else "آماده‌به‌کار", color = if (isWorking) WorkspaceGreen else WorkspaceGold, fontSize = 8.sp, maxLines = 1)
        }
    }
}

@Composable
private fun workspaceFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = Color.White,
    unfocusedTextColor = Color.White,
    focusedBorderColor = WorkspacePurple,
    unfocusedBorderColor = Color(0x665D6673),
    focusedLabelColor = WorkspacePurple,
    unfocusedLabelColor = WorkspaceMuted,
    cursorColor = WorkspaceGold
)

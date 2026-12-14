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
private val WorkspacePanel = Color(0xFF20252B)
private val WorkspacePanelAlt = Color(0xFF2A3037)
private val WorkspaceGold = Color(0xFFC9C2B5)
private val WorkspacePurple = Color(0xFF9AA9A0)
private val WorkspaceMuted = Color(0xFFADB4B8)
private val WorkspaceGreen = Color(0xFF9BC4AD)

private data class WorkspaceAgent(
    val key: String,
    val name: String,
    val role: String,
    val emoji: String,
    val capabilities: List<String>,
    val modelMark: String = "AUTO",
    val modelLabel: String = "انتخاب خودکار مدل",
    val modelId: String = "",
    val provider: String = ""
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
    val memoryClient = remember { EmaMemoryClient() }
    val scope = rememberCoroutineScope()

    var wizardStep by remember { mutableIntStateOf(0) }
    var projectType by remember { mutableStateOf("ساخت ویدیوی تبلیغاتی") }
    var projectTitle by remember { mutableStateOf("") }
    var projectGoal by remember { mutableStateOf("یک ویدیوی حرفه‌ای با متن، گویندگی فارسی، تصویر و تدوین نهایی آماده کن.") }
    var outputType by remember { mutableStateOf("فایل نهایی و قابل دریافت") }
    var autonomy by remember { mutableStateOf("با تأیید من در مراحل حساس") }
    var team by remember { mutableStateOf<List<WorkspaceAgent>>(emptyList()) }
    var selectedAgent by remember { mutableStateOf<WorkspaceAgent?>(null) }
    val manualAgentModels = remember { mutableStateMapOf<String, String>() }
    var agentModelExpanded by remember { mutableStateOf(false) }
    var selectedTab by remember { mutableStateOf("office") }
    var memoryItems by remember { mutableStateOf(memoryStore.read()) }
    var memoryDraft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var taskSaved by remember { mutableStateOf(false) }
    var availableModels by remember { mutableStateOf<List<EmaAgentModel>>(emptyList()) }
    var activeTaskId by remember { mutableStateOf("") }
    var taskDetail by remember { mutableStateOf<EmaAgentTaskDetail?>(null) }
    var activeAgentKey by remember { mutableStateOf<String?>(null) }
    var memorySyncMessage by remember { mutableStateOf("") }
    var debatePrompt by remember { mutableStateOf("") }
    var debateRounds by remember { mutableIntStateOf(2) }
    var modelAId by remember { mutableStateOf("") }
    var modelBId by remember { mutableStateOf("") }
    var modelAExpanded by remember { mutableStateOf(false) }
    var modelBExpanded by remember { mutableStateOf(false) }
    var debateSession by remember { mutableStateOf<EmaDebateSession?>(null) }
    var debateDetail by remember { mutableStateOf<EmaDebateDetail?>(null) }
    var debateBusy by remember { mutableStateOf(false) }
    var debateError by remember { mutableStateOf("") }

    val suggestedTeam = remember(projectGoal, projectType) { buildWorkspaceTeam("$projectType $projectGoal") }
    val assignedTeam = remember(suggestedTeam, availableModels, manualAgentModels.toMap()) {
        if (availableModels.isEmpty()) suggestedTeam else suggestedTeam.mapIndexed { index, agent ->
            val smartModels = availableModels.sortedBy { model ->
                when {
                    Regex("luna|gpt-6", RegexOption.IGNORE_CASE).containsMatchIn(model.modelId) -> 0
                    Regex("deepseek", RegexOption.IGNORE_CASE).containsMatchIn(model.modelId) -> 1
                    model.provider.equals("Groq", true) -> 3
                    else -> 2
                }
            }
            val preferredIndex = when (agent.key) {
                "manager", "script", "researcher" -> 0
                "director", "designer", "writer" -> 1
                "editor", "quality" -> 2
                else -> index % smartModels.size
            }
            val model = availableModels.firstOrNull { it.id == manualAgentModels[agent.key] } ?: smartModels[preferredIndex.coerceAtMost(smartModels.lastIndex)]
            agent.copy(
                modelMark = (model.maker.ifBlank { model.provider }).take(12),
                modelLabel = model.name,
                modelId = model.id,
                provider = model.provider
            )
        }
    }

    LaunchedEffect(accessToken) {
        val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
        if (token.isNotBlank()) {
            runCatching { availableModels = client.loadModels(token) }
            runCatching {
                val cloud = memoryClient.listMemories(BuildConfig.CHAT_GATEWAY_URL, token)
                val merged = (memoryStore.read() + cloud.map { it.content }).distinct().takeLast(100)
                memoryItems = merged
                merged.forEach { item -> if (item !in memoryStore.read()) memoryStore.add(item) }
                memorySyncMessage = "حافظهٔ حساب با این دستگاه همگام شد."
            }.onFailure { memorySyncMessage = "حافظهٔ محلی فعال است؛ همگام‌سازی ابری در دسترس نیست." }
        }
    }

    LaunchedEffect(activeTaskId, accessToken) {
        if (activeTaskId.isBlank()) return@LaunchedEffect
        while (true) {
            val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
            if (token.isBlank()) break
            val detail = runCatching { client.loadTaskDetail(token, activeTaskId) }.getOrNull()
            if (detail != null) {
                taskDetail = detail
                activeAgentKey = if (detail.task.status == "running" && (detail.events.lastOrNull()?.type == "agent_started" || detail.events.lastOrNull()?.type == "agent_handoff")) {
                    detail.events.lastOrNull()?.agentKey
                } else null
                if (detail.task.status == "completed" || detail.task.status == "failed") {
                    taskSaved = detail.task.status == "completed"
                    break
                }
            }
            delay(2200)
        }
    }

    LaunchedEffect(debateSession?.id, accessToken) {
        val sessionId = debateSession?.id ?: return@LaunchedEffect
        while (true) {
            val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
            if (token.isBlank()) break
            val detail = runCatching { client.loadDebate(token, sessionId) }.getOrNull()
            if (detail != null) {
                debateDetail = detail
                debateSession = detail.session
                if (detail.session.status == "completed" || detail.session.status == "failed") break
            }
            delay(2200)
        }
    }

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

        if (selectedTab == "office") {
            WorkspaceSectionTitle("دفتر زنده EMA", "نمای سه‌بعدی دفتر؛ برای دیدن جزئیات هر میز، روی آن بزن.")
            OfficeFloor(
            team = team.ifEmpty { assignedTeam },
            onAgentClick = { selectedAgent = it },
            communicationActive = taskDetail?.task?.status == "running" && taskDetail?.events?.lastOrNull()?.type == "agent_handoff",
            workingAgentKey = activeAgentKey
            )
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            WorkspaceTab("میز کار", selectedTab == "office", Modifier.weight(1f)) { selectedTab = "office" }
            WorkspaceTab("حافظه", selectedTab == "memory", Modifier.weight(1f)) { selectedTab = "memory" }
            WorkspaceTab("اعضا", selectedTab == "team", Modifier.weight(1f)) { selectedTab = "team" }
            WorkspaceTab("مناظره", selectedTab == "debate", Modifier.weight(1f)) { selectedTab = "debate" }
        }

        when (selectedTab) {
            "debate" -> {
                WorkspaceSectionTitle("اتاق مناظرهٔ دو مدل", "دو مدل واقعی از کاتالوگ زنده انتخاب می‌شوند؛ پاسخ‌ها به‌ترتیب ثبت و داور جمع‌بندی می‌کند.")
                if (availableModels.size < 2) {
                    EmptyWorkspaceCard("دو مدل رایگان قابل‌فراخوانی در دسترس نیست", "فهرست مدل‌های متصل فعلاً کمتر از دو گزینه دارد. مدل پولی بدون تأیید هزینه وارد مناظره نمی‌شود.")
                } else {
                    OutlinedTextField(
                        value = debatePrompt, onValueChange = { debatePrompt = it.take(5000) },
                        modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 5,
                        label = { Text("موضوع یا پرسش مناظره") }, colors = workspaceFieldColors()
                    )
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.weight(1f)) {
                            OutlinedButton(onClick = { modelAExpanded = true }, modifier = Modifier.fillMaxWidth()) {
                                Text(availableModels.firstOrNull { it.id == modelAId }?.name ?: "انتخاب مدل اول", maxLines = 1)
                            }
                            DropdownMenu(expanded = modelAExpanded, onDismissRequest = { modelAExpanded = false }) {
                                availableModels.forEach { model ->
                                    DropdownMenuItem(text = { Text(model.name + " · " + model.provider) }, onClick = { modelAId = model.id; if (modelBId == model.id) modelBId = ""; modelAExpanded = false })
                                }
                            }
                        }
                        Box(Modifier.weight(1f)) {
                            OutlinedButton(onClick = { modelBExpanded = true }, modifier = Modifier.fillMaxWidth()) {
                                Text(availableModels.firstOrNull { it.id == modelBId }?.name ?: "انتخاب مدل دوم", maxLines = 1)
                            }
                            DropdownMenu(expanded = modelBExpanded, onDismissRequest = { modelBExpanded = false }) {
                                availableModels.filter { it.id != modelAId }.forEach { model ->
                                    DropdownMenuItem(text = { Text(model.name + " · " + model.provider) }, onClick = { modelBId = model.id; modelBExpanded = false })
                                }
                            }
                        }
                    }
                    Text("تعداد دورها: $debateRounds", color = WorkspaceMuted, fontSize = 11.sp)
                    Slider(value = debateRounds.toFloat(), onValueChange = { debateRounds = it.toInt().coerceIn(1, 4) }, valueRange = 1f..2f, steps = 0)
                    if (debateError.isNotBlank()) Text(debateError, color = Color(0xFFFFA5A0), fontSize = 12.sp)
                    Button(
                        onClick = {
                            if (accessToken.isBlank()) onRequestLogin()
                            else scope.launch {
                                debateBusy = true
                                debateError = ""
                                try {
                                    val token = accessTokenProvider().ifBlank { accessToken }
                                    debateSession = client.startDebate(token, debatePrompt, modelAId, modelBId, debateRounds)
                                    debateDetail = null
                                } catch (failure: Exception) {
                                    debateError = failure.message ?: "شروع مناظره ناموفق بود."
                                } finally { debateBusy = false }
                            }
                        },
                        enabled = !debateBusy && debatePrompt.isNotBlank() && modelAId.isNotBlank() && modelBId.isNotBlank() && modelAId != modelBId,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF17191D))
                    ) {
                        if (debateBusy) CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color(0xFF17191D))
                        else { Icon(Icons.Default.PlayArrow, null); Spacer(Modifier.width(6.dp)); Text("شروع مناظرهٔ واقعی") }
                    }
                    debateSession?.let { session ->
                        Text("وضعیت: " + when (session.status) { "queued" -> "در صف"; "running" -> "در حال مناظره"; "completed" -> "تکمیل‌شده"; "failed" -> "ناموفق"; else -> session.status }, color = if (session.status == "completed") WorkspaceGreen else WorkspaceGold, fontSize = 12.sp)
                        debateDetail?.turns?.forEach { turn ->
                            val displayModel = availableModels.firstOrNull { it.modelId == turn.model }?.name ?: turn.model
                            Card(colors = CardDefaults.cardColors(containerColor = if (turn.speaker == "model_a") WorkspacePanel else WorkspacePanelAlt), shape = RoundedCornerShape(14.dp)) {
                                Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Text((if (turn.speaker == "moderator") "داور EMA" else if (turn.speaker == "model_a") "مدل اول" else "مدل دوم") + " · " + displayModel + " · دور " + turn.round, color = WorkspaceGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                    Text(turn.content, color = Color.White, fontSize = 12.sp)
                                }
                            }
                        }
                        if (session.summary.isNotBlank()) {
                            WorkspaceSectionTitle("جمع‌بندی داور", "توافق‌ها، اختلاف‌ها و نکات حل‌نشده")
                            Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(14.dp)) {
                                Text(session.summary, modifier = Modifier.padding(12.dp), color = Color.White, fontSize = 12.sp)
                            }
                        }
                        if (session.errorMessage.isNotBlank()) Text(session.errorMessage, color = Color(0xFFFFA5A0), fontSize = 11.sp)
                    }
                }
            }
            "memory" -> {
                WorkspaceSectionTitle("حافظهٔ دفتر کار", "اطلاعاتی که برای پروژه‌های بعدی نگه می‌داری")
                Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Text("حافظهٔ محلی این دستگاه", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text(memorySyncMessage.ifBlank { "یادداشت‌ها در دستگاه ذخیره می‌شوند و در صورت ورود به حساب، با حافظهٔ ابری همگام خواهند شد." }, color = WorkspaceMuted, fontSize = 11.sp)
                        OutlinedTextField(
                            value = memoryDraft, onValueChange = { memoryDraft = it.take(1200) },
                            modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 4,
                            label = { Text("چه چیزی باید در حافظه بماند؟") },
                            colors = workspaceFieldColors()
                        )
                        Button(
                            onClick = {
                                if (memoryDraft.isNotBlank()) {
                                    val saved = memoryDraft.trim()
                                    memoryItems = memoryStore.add(saved)
                                    memoryDraft = ""
                                    scope.launch {
                                        val token = accessTokenProvider().ifBlank { accessToken }
                                        if (token.isNotBlank()) {
                                            runCatching { memoryClient.saveMemory(BuildConfig.CHAT_GATEWAY_URL, token, saved) }
                                                .onSuccess { memorySyncMessage = "یادداشت در حافظهٔ حساب ذخیره شد." }
                                                .onFailure { memorySyncMessage = "یادداشت روی دستگاه ذخیره شد؛ همگام‌سازی ابری ناموفق بود." }
                                        }
                                    }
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
                                                val result = client.createTask(token, title, "$projectType. $projectGoal خروجی مورد انتظار: $outputType. سطح اختیار: $autonomy.", autonomy != "خودکار؛ تأیید فقط برای انتشار و هزینه", manualAgentModels.toMap())
                                                team = assignedTeam
                                                activeTaskId = result.task.id
                                                taskDetail = null
                                                taskSaved = false
                                                notice = "مأموریت ثبت شد؛ اجرای سه مرحله‌ای تیم آغاز شد. شناسه: ${result.task.id.take(8)}"
                                                val projectMemory = "پروژه: $title — هدف: $projectGoal"
                                                memoryItems = memoryStore.add(projectMemory)
                                                scope.launch {
                                                    runCatching { memoryClient.saveMemory(BuildConfig.CHAT_GATEWAY_URL, token, projectMemory, type = "project") }
                                                }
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
                                val taskStatus = taskDetail?.task?.status.orEmpty()
                                Text(
                                    when { taskStatus == "running" -> "در حال اجرا"; taskStatus == "completed" -> "تکمیل‌شده"; taskStatus == "failed" -> "دارای خطا"; busy -> "در حال ثبت"; else -> "آماده‌سازی" },
                                    color = if (taskStatus == "completed") WorkspaceGreen else if (taskStatus == "failed") Color(0xFFFFA5A0) else WorkspaceGold,
                                    fontSize = 10.sp
                                )
                            }
                            Text(
                                when {
                                    busy -> "در حال ثبت مأموریت در سرور؛ هنوز اجرای مدل شروع نشده است."
                                    taskDetail?.task?.status == "running" -> "تیم در حال اجرای واقعی مراحل مأموریت است."
                                    taskDetail?.task?.status == "completed" -> "مأموریت با خروجی نهایی تکمیل شد."
                                    taskDetail?.task?.status == "failed" -> "اجرای مأموریت با خطا متوقف شد."
                                    taskSaved -> "مأموریت تکمیل شده است."
                                    else -> "در انتظار تعریف پروژه…"
                                },
                                color = WorkspaceMuted, fontSize = 12.sp
                            )
                            taskDetail?.events?.takeLast(5)?.forEach { event ->
                                Text(
                                    "• " + event.message + listOf(event.provider, event.model).filter { it.isNotBlank() }.joinToString(" · ", prefix = if (event.provider.isNotBlank() || event.model.isNotBlank()) " — " else ""),
                                    color = WorkspaceMuted, fontSize = 9.sp
                                )
                            }
                            taskDetail?.steps?.forEach { step ->
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(if (step.status == "completed") Icons.Default.CheckCircle else Icons.Default.SmartToy, null, tint = if (step.status == "completed") WorkspaceGreen else WorkspaceGold, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Column(Modifier.weight(1f)) {
                                        Text(step.title, color = Color.White, fontSize = 11.sp)
                                        Text(listOf(step.provider, step.model).filter { it.isNotBlank() }.joinToString(" · "), color = WorkspaceMuted, fontSize = 9.sp)
                                    }
                                    Text(when (step.status) { "completed" -> "تمام شد"; "running" -> "در حال اجرا"; "failed" -> "خطا"; else -> "در صف" }, color = WorkspaceMuted, fontSize = 9.sp)
                                }
                            }
                            taskDetail?.finalOutput?.takeIf { it.isNotBlank() }?.let { output ->
                                HorizontalDivider(color = Color(0x334A5663))
                                Text("خروجی نهایی", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Text(output, color = Color.White, fontSize = 12.sp)
                            }
                            taskDetail?.errorMessage?.takeIf { it.isNotBlank() }?.let { Text(it, color = Color(0xFFFFA5A0), fontSize = 10.sp) }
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
                    Text("مدل فعلی: ${agent.modelLabel}", color = WorkspaceMuted, fontSize = 11.sp)
                    Text("ارائه‌دهنده: ${agent.provider.ifBlank { agent.modelMark }}", color = WorkspaceMuted, fontSize = 10.sp)
                    if (availableModels.isNotEmpty()) {
                        OutlinedButton(onClick = { agentModelExpanded = true }, modifier = Modifier.fillMaxWidth()) { Text("تغییر مدل این متخصص") }
                        DropdownMenu(expanded = agentModelExpanded, onDismissRequest = { agentModelExpanded = false }) {
                            DropdownMenuItem(text = { Text("انتخاب هوشمند EMA · پیش‌فرض") }, onClick = {
                                manualAgentModels.remove(agent.key)
                                selectedAgent = null
                                agentModelExpanded = false
                            })
                            availableModels.forEach { model ->
                                DropdownMenuItem(text = { Text(model.name + " · " + model.provider, maxLines = 1) }, onClick = {
                                    manualAgentModels[agent.key] = model.id
                                    selectedAgent = null
                                    agentModelExpanded = false
                                })
                            }
                        }
                    }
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
    val officeHeight = (rows * 180).dp
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, WorkspacePurple.copy(alpha = 0.30f), RoundedCornerShape(20.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF151B22)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(
            Modifier.fillMaxWidth()
                .background(Brush.linearGradient(listOf(Color(0xFF354044), Color(0xFF20292C), Color(0xFF303A3C))), RoundedCornerShape(20.dp))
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
                    val w = size.width
                    val h = size.height
                    val horizon = h * 0.19f
                    val center = w * 0.5f
                    // Back wall, side walls and a broad perspective floor plane.
                    val backWall = Path().apply {
                        moveTo(w*.07f,h*.05f); lineTo(w*.93f,h*.05f); lineTo(w*.93f,horizon); lineTo(w*.07f,horizon); close()
                    }
                    drawPath(backWall, Brush.verticalGradient(listOf(Color(0xFF66716E),Color(0xFF394542))))
                    val leftWall = Path().apply {
                        moveTo(w*.07f,h*.05f); lineTo(center,h*.22f); lineTo(center,h*.38f); lineTo(w*.07f,horizon); close()
                    }
                    drawPath(leftWall, Color(0xFF303B38))
                    val rightWall = Path().apply {
                        moveTo(w*.93f,h*.05f); lineTo(center,h*.22f); lineTo(center,h*.38f); lineTo(w*.93f,horizon); close()
                    }
                    drawPath(rightWall, Color(0xFF46524E))
                    val floor = Path().apply {
                        moveTo(w*.07f,horizon); lineTo(center,h*.29f); lineTo(w*.97f,horizon); lineTo(w*.97f,h*.96f); lineTo(center,h); lineTo(w*.03f,h*.96f); close()
                    }
                    drawPath(floor, Brush.linearGradient(listOf(Color(0xFF68736C),Color(0xFF35413D),Color(0xFF202A28))))
                    val grid = Color(0x447F8C82)
                    for (i in 1..11) {
                        val t = i / 12f
                        val y = horizon + (h - horizon) * t * t
                        drawLine(grid, androidx.compose.ui.geometry.Offset(w*.03f,y), androidx.compose.ui.geometry.Offset(w*.97f,y), 1.dp.toPx())
                    }
                    for (i in 0..12) {
                        val xBottom = w*.03f + w*.94f*i/12f
                        drawLine(grid, androidx.compose.ui.geometry.Offset(center,h*.29f), androidx.compose.ui.geometry.Offset(xBottom,h*.96f), 1.dp.toPx())
                    }
                    // Window panels and a muted architectural light strip.
                    for (i in 0..2) {
                        val x = w * (0.18f + i * .24f)
                        drawRoundRect(Color(0xFF9BAAA0).copy(alpha=.20f), androidx.compose.ui.geometry.Offset(x,h*.075f), androidx.compose.ui.geometry.Size(w*.15f,h*.075f), androidx.compose.ui.geometry.CornerRadius(5.dp.toPx()))
                    }
                    drawLine(Color(0xFFB7C0B5).copy(alpha=.65f), androidx.compose.ui.geometry.Offset(w*.12f,h*.055f), androidx.compose.ui.geometry.Offset(w*.88f,h*.055f), 2.dp.toPx())
                    val cellW = w / 2f
                    val rowH = h / rows.coerceAtLeast(1)
                    val edges = listOf(0 to 1, 0 to 2, 1 to 3, 2 to 3, 3 to 4, 4 to 5).filter { it.first < team.size && it.second < team.size }
                    edges.forEachIndexed { index, edge ->
                        val fromRow = edge.first / 2
                        val fromCol = edge.first % 2
                        val toRow = edge.second / 2
                        val toCol = edge.second % 2
                        val start = androidx.compose.ui.geometry.Offset(cellW * (fromCol + .5f), rowH * (fromRow + .5f))
                        val end = androidx.compose.ui.geometry.Offset(cellW * (toCol + .5f), rowH * (toRow + .5f))
                        val path = Path().apply { moveTo(start.x,start.y); cubicTo(start.x,start.y+rowH*.35f,end.x,end.y-rowH*.35f,end.x,end.y) }
                        drawPath(path, Color(0x558E9F93), style=Stroke(width=1.5.dp.toPx()))
                        if (communicationActive) drawPath(path, Color(0xFFD8E1D2), style=Stroke(width=2.dp.toPx(),pathEffect=PathEffect.dashPathEffect(floatArrayOf(8.dp.toPx(),10.dp.toPx()),dashPhase)))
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
    val glow by animateFloatAsState(if (isWorking) 1f else 0.10f, tween(650), label = "monitor-glow")
    val idle = rememberInfiniteTransition(label = "office-idle")
    val bob by idle.animateFloat(-1.5f, 1.5f, infiniteRepeatable(tween(1900), RepeatMode.Reverse), label = "avatar-idle")
    val pulse by idle.animateFloat(0.35f, 1f, infiniteRepeatable(tween(720), RepeatMode.Reverse), label = "screen-pulse")
    Card(modifier = modifier.fillMaxHeight().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF293236)),
        shape = RoundedCornerShape(15.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF63716F).copy(alpha = 0.65f))) {
        Column(Modifier.fillMaxSize().padding(horizontal = 5.dp, vertical = 5.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(agent.modelMark, color = Color(0xFFD4D9D0), fontSize = 7.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                Box(Modifier.size(6.dp).clip(CircleShape).background(if (isWorking) Color(0xFFC9E2CC) else Color(0xFF82968B)))
            }
            Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val w = size.width
                    val h = size.height
                    val cx = w / 2f
                    drawOval(Color(0x660A1011), androidx.compose.ui.geometry.Offset(w*.12f,h*.70f), androidx.compose.ui.geometry.Size(w*.76f,h*.22f))
                    val chair = Path().apply { moveTo(cx-w*.13f,h*.48f); lineTo(cx,h*.40f); lineTo(cx+w*.14f,h*.48f); lineTo(cx,h*.57f); close() }
                    drawPath(chair, Brush.linearGradient(listOf(Color(0xFF89958D),Color(0xFF4D5C57))))
                    drawLine(Color(0xFF89958D), androidx.compose.ui.geometry.Offset(cx,h*.55f), androidx.compose.ui.geometry.Offset(cx,h*.78f), 2.dp.toPx())
                    val top = Path().apply { moveTo(cx-w*.40f,h*.55f); lineTo(cx,h*.34f); lineTo(cx+w*.40f,h*.55f); lineTo(cx,h*.76f); close() }
                    drawPath(top, Brush.linearGradient(listOf(Color(0xFFB4B9AE),Color(0xFF737F78),Color(0xFF9AA59B))))
                    val front = Path().apply { moveTo(cx-w*.40f,h*.55f); lineTo(cx,h*.76f); lineTo(cx,h*.84f); lineTo(cx-w*.40f,h*.63f); close() }
                    drawPath(front,Color(0xFF56645E))
                    val side = Path().apply { moveTo(cx,h*.76f); lineTo(cx+w*.40f,h*.55f); lineTo(cx+w*.40f,h*.63f); lineTo(cx,h*.84f); close() }
                    drawPath(side,Color(0xFF3D4A45))
                    val screen = Path().apply { moveTo(cx-w*.20f,h*.25f); lineTo(cx,h*.15f); lineTo(cx+w*.20f,h*.25f); lineTo(cx,h*.36f); close() }
                    drawPath(screen,Color(0xFF10191B))
                    val display = Path().apply { moveTo(cx-w*.17f,h*.25f); lineTo(cx,h*.17f); lineTo(cx+w*.17f,h*.25f); lineTo(cx,h*.33f); close() }
                    drawPath(display,Brush.linearGradient(listOf(Color(0xFFB9C9BE).copy(alpha=.18f+glow*.78f),Color(0xFF38514A),Color(0xFF172321))))
                    drawLine(Color(0xFFADB8AF), androidx.compose.ui.geometry.Offset(cx,h*.36f), androidx.compose.ui.geometry.Offset(cx,h*.43f), 2.dp.toPx())
                    drawLine(Color(0xFFADB8AF), androidx.compose.ui.geometry.Offset(cx-w*.07f,h*.44f), androidx.compose.ui.geometry.Offset(cx+w*.07f,h*.44f), 2.dp.toPx())
                    drawLine(Color(0xFFBAC2B8), androidx.compose.ui.geometry.Offset(cx+w*.29f,h*.49f), androidx.compose.ui.geometry.Offset(cx+w*.29f,h*.34f), 2.dp.toPx())
                    drawLine(Color(0xFFBAC2B8), androidx.compose.ui.geometry.Offset(cx+w*.29f,h*.34f), androidx.compose.ui.geometry.Offset(cx+w*.36f,h*.30f), 2.dp.toPx())
                    drawCircle(Color(0xFF9EAD9E), 3.dp.toPx(), androidx.compose.ui.geometry.Offset(cx-w*.29f,h*.49f))
                    drawLine(Color(0xFF9EAD9E), androidx.compose.ui.geometry.Offset(cx-w*.29f,h*.49f), androidx.compose.ui.geometry.Offset(cx-w*.29f,h*.40f), 1.5.dp.toPx())
                }
                Text(agent.emoji, modifier = Modifier.align(Alignment.BottomCenter).offset(y=bob.dp), fontSize = 25.sp)
                if (isWorking) Text("● ● ●", modifier = Modifier.align(Alignment.TopCenter).padding(top=2.dp), color = Color.White.copy(alpha=pulse), fontSize = 8.sp)
            }
            Text(agent.name, color = Color(0xFFF0F1EB), fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            Text(agent.role, color = Color(0xFFB9C2BE), fontSize = 8.sp, maxLines = 1, textAlign = TextAlign.Center)
            Text(agent.modelLabel, color = Color(0xFFD0D8D0), fontSize = 7.sp, maxLines = 1, textAlign = TextAlign.Center)
            Text(if (isWorking) "در حال اجرا" else "آماده‌به‌کار", color = if (isWorking) Color(0xFFC7E0CA) else Color(0xFFBAC5BD), fontSize = 8.sp)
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

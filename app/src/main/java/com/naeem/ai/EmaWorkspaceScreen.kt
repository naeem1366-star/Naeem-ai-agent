package com.naeem.ai

import android.content.Context
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.zIndex
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray

private val WorkspaceBg = Color(0xFF0C1018)
private val WorkspacePanel = Color(0xFF1A2030)
private val WorkspacePanelAlt = Color(0xFF252D40)
private val WorkspaceGold = Color(0xFFD6B77A)
private val WorkspacePurple = Color(0xFFA98BFF)
private val WorkspaceMuted = Color(0xFFA7B0C2)
private val WorkspaceGreen = Color(0xFF8AD5AE)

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
    val design = listOf("طراحی", "تصویر", "لوگو", "گرافیک", "design", "image").any { goal.contains(it, true) }
    val team = mutableListOf(
        WorkspaceAgent("manager", "مدیر پروژه", "هماهنگی و تقسیم وظایف", "🧑🏻‍💼", listOf("برنامه‌ریزی پروژه", "تقسیم کار", "پیگیری پیشرفت", "جمع‌بندی خروجی"))
    )
    if (video) {
        team += WorkspaceAgent("script", "سناریونویس", "متن و روایت ویدیو", "🧑🏻‍🎨", listOf("ایده‌پردازی", "سناریو", "تقسیم‌بندی صحنه‌ها"))
        team += WorkspaceAgent("voice", "متخصص صدا", "گویندگی و طراحی صدا", "🎙️", listOf("آماده‌سازی متن گویندگی", "انتخاب صدای مناسب", "طراحی صدا"), "VOICE", "موتور صوتی متناسب با پروژه")
        team += WorkspaceAgent("director", "کارگردان ویدیو", "طراحی نماها و دستور تولید", "🎬", listOf("استوری‌بورد", "پرامپت ویدیو", "هماهنگی صحنه‌ها"), "VIDEO", "موتور ویدیویی متناسب با پروژه")
    } else {
        team += WorkspaceAgent("researcher", "پژوهشگر", "جست‌وجو و گردآوری اطلاعات", "🧑🏽‍🔬", listOf("جست‌وجوی وب", "یافتن منابع", "استخراج اطلاعات"))
        if (design) {
            team += WorkspaceAgent("designer", "طراح تخصصی", "طراحی بصری و ایده‌پردازی", "👩🏽‍🎨", listOf("ترکیب‌بندی", "رنگ و متریال", "جزئیات اجرایی"), "IMAGE", "موتور تصویر متناسب با پروژه")
        } else {
            team += WorkspaceAgent("writer", "متخصص اجرا و نگارش", "تولید محتوای اصلی", "🧑🏻‍💻", listOf("نگارش فارسی", "تحلیل", "ساختاردهی خروجی"))
        }
        team += WorkspaceAgent("editor", if (design) "ویراستار طراحی" else "ویراستار", "بازبینی و اصلاح خروجی", "🧑🏻‍💻", listOf("انسجام", "دقت", "اصلاح جزئیات"))
    }
    team += WorkspaceAgent("critic", "منتقد مستقل", "نقد و یافتن نقص‌ها", "🧑🏼‍🔬", listOf("یافتن تناقض", "نقد خروجی", "اولویت‌بندی ایرادها"))
    team += WorkspaceAgent("revision", "متخصص اصلاح", "اصلاح خروجی پس از نقد", "🧑🏻‍🔧", listOf("رفع ایرادها", "بازنگری", "ثبت موارد حل‌نشده"))
    team += WorkspaceAgent("security", "بازبین امنیت و ریسک", "بررسی امنیت، حریم خصوصی و هزینه", "🛡️", listOf("امنیت", "حریم خصوصی", "ارزیابی ریسک"))
    team += WorkspaceAgent("quality", "کنترل کیفیت", "بازبینی خروجی نهایی", "🧑🏼‍🔍", listOf("بررسی کیفیت", "کنترل کامل بودن", "گزارش ایرادها"))
    return team.take(8)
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
    val uriHandler = LocalUriHandler.current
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
    var modelPickerAgentKey by remember { mutableStateOf<String?>(null) }
    var selectedTab by remember { mutableStateOf("setup") }
    var defaultAgentModelId by remember { mutableStateOf("") }
    var defaultModelExpanded by remember { mutableStateOf(false) }
    var communicationMode by remember { mutableStateOf("roundtable") }
    var memoryItems by remember { mutableStateOf(memoryStore.read()) }
    var memoryDraft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var taskSaved by remember { mutableStateOf(false) }
    var availableModels by remember { mutableStateOf<List<EmaAgentModel>>(emptyList()) }
    var modelsLoading by remember { mutableStateOf(false) }
    var modelsError by remember { mutableStateOf("") }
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
        val providerPriority = listOf("openai", "qwen", "deepseek", "anthropic", "claude", "google", "gemini", "xai", "grok", "mistral", "moonshot")
        val uniqueModels = availableModels.distinctBy { it.modelId }
        val sortedModels = uniqueModels.sortedWith(
            compareBy<EmaAgentModel> {
                val key = (it.provider + " " + it.maker + " " + it.name).lowercase()
                providerPriority.indexOfFirst { provider -> key.contains(provider) }.let { rank -> if (rank < 0) providerPriority.size else rank }
            }.thenBy { it.name }
        )
        val providerGroups = sortedModels.groupBy { it.maker.ifBlank { it.provider }.ifBlank { it.name }.lowercase() }.values.toList()
        val orderedModels = buildList {
            val maxPerProvider = providerGroups.maxOfOrNull { it.size } ?: 0
            for (modelIndex in 0 until maxPerProvider) {
                providerGroups.forEach { group -> group.getOrNull(modelIndex)?.let(::add) }
            }
        }
        var nextAutomaticIndex = 0
        suggestedTeam.map { agent ->
            if (agent.key == "manager") {
                agent.copy(
                    modelMark = "EMA",
                    modelLabel = "مدیریت و تأیید نهایی",
                    modelId = "",
                    provider = "EMA"
                )
            } else {
                val chosen = availableModels.firstOrNull { it.id == manualAgentModels[agent.key] }
                    ?: orderedModels.getOrNull(nextAutomaticIndex % orderedModels.size.coerceAtLeast(1))
                nextAutomaticIndex++
                if (chosen == null) agent else agent.copy(
                    modelMark = (chosen.maker.ifBlank { chosen.provider }).take(12),
                    modelLabel = chosen.name,
                    modelId = chosen.id,
                    provider = chosen.provider
                )
            }
        }
    }


    suspend fun refreshWorkspaceModels() {
        modelsLoading = true
        modelsError = ""
        try {
            val token = accessTokenProvider().ifBlank { accessToken }
            if (token.isBlank()) throw IllegalStateException("برای دریافت مدل‌ها ابتدا وارد حساب شو.")
            val loaded = client.loadModels(token)
            if (loaded.isEmpty()) throw IllegalStateException("فهرست مدل‌های ایجنت خالی است؛ سرویس مدل‌ها پاسخی نداد.")
            availableModels = loaded
        } catch (failure: Exception) {
            modelsError = failure.message ?: "دریافت مدل‌های ایجنت ناموفق بود."
        } finally {
            modelsLoading = false
        }
    }

    LaunchedEffect(accessToken) {
        refreshWorkspaceModels()
        val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
        if (token.isNotBlank()) {
            runCatching {
                val cloud = memoryClient.listMemories(BuildConfig.CHAT_GATEWAY_URL, token)
                val merged = (memoryStore.read() + cloud.map { it.content }).distinct().takeLast(100)
                memoryItems = merged
                merged.forEach { item -> if (item !in memoryStore.read()) memoryStore.add(item) }
                memorySyncMessage = "حافظهٔ حساب با این دستگاه همگام شد."
            }.onFailure { memorySyncMessage = "حافظهٔ محلی فعال است؛ همگام‌سازی ابری در دسترس نیست." }
        }
    }

    LaunchedEffect(availableModels) {
        if (defaultAgentModelId.isBlank() && availableModels.isNotEmpty()) {
            defaultAgentModelId = availableModels.firstOrNull { it.modelId.contains("luna", true) || it.modelId.contains("gpt-6", true) }?.id
                ?: availableModels.firstOrNull { it.modelId.contains("deepseek", true) }?.id
                ?: availableModels.first().id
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
                activeAgentKey = if (detail.task.status == "running") {
                    detail.events.lastOrNull { it.type == "agent_started" || it.type == "agent_handoff" || it.type == "agent_message_sent" }
                        ?.let { it.toAgentKey.ifBlank { it.agentKey } }
                } else null
                if (detail.task.status == "succeeded" || detail.task.status == "completed" || detail.task.status == "failed") {
                    taskSaved = detail.task.status == "succeeded" || detail.task.status == "completed"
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

    Column(Modifier.fillMaxSize().background(WorkspaceBg).imePadding()) {
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 10.dp).padding(bottom = 100.dp),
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
            WorkspaceSectionTitle("حلقه همکاری EMA", "هر عضو با مدل مستقل خودش کار می‌کند؛ فلش‌ها مسیر ارسال و دریافت را نشان می‌دهند.")
            AgentCircleNetwork(
                team = team.ifEmpty { assignedTeam },
                onAgentClick = { selectedAgent = it },
                communicationFromKey = taskDetail?.events?.lastOrNull { it.type == "agent_handoff" || it.type == "agent_message_sent" }?.fromAgentKey,
                communicationToKey = taskDetail?.events?.lastOrNull { it.type == "agent_handoff" || it.type == "agent_message_sent" }?.toAgentKey,
                workingAgentKey = activeAgentKey
            )
            AgentThinkingIndicator(
                taskStatus = taskDetail?.task?.status.orEmpty(),
                eventCount = taskDetail?.events?.size ?: 0
            )
        }

        if (team.isNotEmpty()) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                WorkspaceTab("میز کار", selectedTab == "office", Modifier.weight(1f)) { selectedTab = "office" }
                WorkspaceTab("اعضا", selectedTab == "team", Modifier.weight(1f)) { selectedTab = "team" }
            }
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
                WorkspaceSectionTitle("اعضای دفتر", "هشت جایگاه تخصصی؛ اعضای لازم برای هر پروژه فعال می‌شوند.")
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
                    WorkspaceSectionTitle("شروع مأموریت جدید", "سه مرحلهٔ کوتاه را کامل کن؛ سپس وارد دفتر زندهٔ ایجنت‌ها می‌شوی.")
                    Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt), shape = RoundedCornerShape(14.dp)) {
                        Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            Text("مرحله ${wizardStep + 1} از ۲", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            LinearProgressIndicator(
                                progress = { (wizardStep + 1) / 2f },
                                modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(8.dp)),
                                color = WorkspaceGold,
                                trackColor = Color(0xFF3B414A)
                            )
                        }
                    }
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
                        Spacer(Modifier.height(4.dp))
                        Text("مدل مستقل هر ایجنت", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        Text("برای هر نقش می‌توانی مدل متفاوت انتخاب کنی؛ حالت خودکار هم تا حد امکان مدل‌ها و سازنده‌های متفاوت را پخش می‌کند.", color = WorkspaceMuted, fontSize = 9.sp, lineHeight = 14.sp)
                        if (modelsLoading && availableModels.isEmpty()) {
                            LinearProgressIndicator(Modifier.fillMaxWidth(), color = WorkspacePurple)
                        } else if (availableModels.isEmpty()) {
                            Text(modelsError.ifBlank { "فهرست مدل‌ها هنوز بارگذاری نشده است." }, color = Color(0xFFFFA5A0), fontSize = 10.sp)
                            TextButton(onClick = { scope.launch { refreshWorkspaceModels() } }) { Text("بارگذاری دوباره مدل‌ها") }
                        } else {
                            assignedTeam.filter { it.key != "manager" }.forEach { agent ->
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Column(Modifier.weight(1f)) {
                                        Text(agent.name, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                                        Text(agent.modelLabel, color = Color(0xFFD8C7F5), fontSize = 8.sp, maxLines = 1)
                                    }
                                    Box {
                                        OutlinedButton(
                                            onClick = { modelPickerAgentKey = agent.key },
                                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 5.dp),
                                            modifier = Modifier.widthIn(min = 88.dp)
                                        ) {
                                            Text("تغییر مدل", fontSize = 9.sp)
                                            Icon(Icons.Default.ExpandMore, null, modifier = Modifier.size(13.dp))
                                        }
                                        DropdownMenu(expanded = modelPickerAgentKey == agent.key, onDismissRequest = { modelPickerAgentKey = null }) {
                                            DropdownMenuItem(
                                                text = { Text("انتخاب خودکار متنوع") },
                                                onClick = { manualAgentModels.remove(agent.key); modelPickerAgentKey = null }
                                            )
                                            availableModels.filter { model -> model.id == agent.modelId || assignedTeam.none { member -> member.key != agent.key && member.modelId == model.id } }.forEach { model ->
                                                DropdownMenuItem(
                                                    text = { Text(model.name + " · " + model.provider, maxLines = 1) },
                                                    onClick = { manualAgentModels[agent.key] = model.id; modelPickerAgentKey = null }
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFFFA5A0), fontSize = 12.sp)
                } else {
                    WorkspaceSectionTitle(projectTitle.ifBlank { projectType }, "تیم پیشنهادی EMA · ${team.size} متخصص از ۸ جایگاه")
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
                                    when { taskStatus == "running" -> "در حال اجرا"; taskStatus == "succeeded" || taskStatus == "completed" -> "تکمیل‌شده"; taskStatus == "failed" -> "دارای خطا"; busy -> "در حال ثبت"; else -> "آماده‌سازی" },
                                    color = if (taskStatus == "succeeded" || taskStatus == "completed") WorkspaceGreen else if (taskStatus == "failed") Color(0xFFFFA5A0) else WorkspaceGold,
                                    fontSize = 10.sp
                                )
                            }
                            Text(
                                when {
                                    busy -> "در حال ثبت مأموریت در سرور؛ هنوز اجرای مدل شروع نشده است."
                                    taskDetail?.task?.status == "running" -> "تیم در حال اجرای واقعی مراحل مأموریت است."
                                    (taskDetail?.task?.status == "succeeded" || taskDetail?.task?.status == "completed") -> "مأموریت با خروجی نهایی تکمیل شد."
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
                                    Icon(if (step.status == "succeeded" || step.status == "completed") Icons.Default.CheckCircle else Icons.Default.SmartToy, null, tint = if (step.status == "succeeded" || step.status == "completed") WorkspaceGreen else WorkspaceGold, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Column(Modifier.weight(1f)) {
                                        Text(step.title, color = Color.White, fontSize = 11.sp)
                                        Text(listOf(step.provider, step.model).filter { it.isNotBlank() }.joinToString(" · "), color = WorkspaceMuted, fontSize = 9.sp)
                                    }
                                    Text(when (step.status) { "succeeded", "completed" -> "تمام شد"; "running" -> "در حال اجرا"; "failed" -> "خطا"; else -> "در صف" }, color = WorkspaceMuted, fontSize = 9.sp)
                                }
                            }
                            taskDetail?.finalOutput?.takeIf { it.isNotBlank() }?.let { output ->
                                HorizontalDivider(color = Color(0x334A5663))
                                Text("خروجی نهایی", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Text(output, color = Color.White, fontSize = 12.sp)
                            }
                            taskDetail?.sources?.takeIf { it.isNotEmpty() }?.let { sources ->
                                HorizontalDivider(color = Color(0x334A5663))
                                Text("منابع بررسی‌شده وب", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                sources.forEachIndexed { index, source ->
                                    Column(
                                        Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable { runCatching { uriHandler.openUri(source.url) } }.padding(vertical = 5.dp),
                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        Text("[${index + 1}] ${source.title}", color = Color(0xFFB8D5F2), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                        Text(source.url, color = WorkspaceMuted, fontSize = 9.sp, maxLines = 1)
                                    }
                                }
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
        if (team.isEmpty() && selectedTab == "setup") {
                            Surface(
                                modifier = Modifier.fillMaxWidth().padding(bottom = 116.dp).zIndex(2f),
                                color = WorkspaceBg,
                                tonalElevation = 8.dp,
                                shadowElevation = 8.dp
                            ) {
                            Row(
                                Modifier.fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                if (wizardStep > 0) {
                                    OutlinedButton(onClick = { wizardStep-- }, modifier = Modifier.weight(1f)) { Text("قبلی") }
                                }
                                Button(
                                    onClick = {
                                        if (wizardStep < 1) {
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
                                                        val resolvedAgentModels = assignedTeam.filter { it.key != "manager" && it.modelId.isNotBlank() }.associate { it.key to it.modelId }
                                                        val result = client.createTask(token, title, "$projectType. $projectGoal", true, resolvedAgentModels, defaultAgentModelId, "roundtable")
                                                        team = assignedTeam
                                                        activeTaskId = result.task.id
                                                        taskDetail = null
                                                        taskSaved = false
                                                        notice = "مأموریت ثبت شد؛ گردش‌کار تخصصی تیم آغاز شد. شناسه: ${result.task.id.take(8)}"
                                                        val projectMemory = "پروژه: $title — هدف: $projectGoal"
                                                        memoryItems = memoryStore.add(projectMemory)
                                                        scope.launch {
                                                            runCatching { memoryClient.saveMemory(BuildConfig.CHAT_GATEWAY_URL, token, projectMemory, type = "project") }
                                                        }
                                                        wizardStep = 0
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
                                        Icon(if (wizardStep == 1) Icons.Default.Groups else Icons.Default.PlayArrow, null)
                                        Spacer(Modifier.width(6.dp))
                                        Text(if (wizardStep == 1) "ساخت تیم و ورود به دفتر" else "مرحله بعد")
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
                        OutlinedButton(onClick = { agentModelExpanded = true }, modifier = Modifier.fillMaxWidth()) {
                            Text("انتخاب مدل برای این ایجنت")
                        }
                        DropdownMenu(expanded = agentModelExpanded, onDismissRequest = { agentModelExpanded = false }) {
                            DropdownMenuItem(text = { Text("انتخاب خودکار ایما") }, onClick = {
                                manualAgentModels.remove(agent.key)
                                val fallbackModel = availableModels.firstOrNull { it.id == defaultAgentModelId } ?: availableModels.firstOrNull()
                                team = team.map { member -> if (member.key == agent.key && fallbackModel != null) member.copy(modelMark = (fallbackModel.maker.ifBlank { fallbackModel.provider }).take(12), modelLabel = fallbackModel.name, modelId = fallbackModel.id, provider = fallbackModel.provider) else member }
                                agentModelExpanded = false
                                selectedAgent = null
                            })
                            availableModels.forEach { model ->
                                DropdownMenuItem(text = { Text(model.name + " · " + model.provider, maxLines = 1) }, onClick = {
                                    manualAgentModels[agent.key] = model.id
                                    team = team.map { member -> if (member.key == agent.key) member.copy(modelMark = (model.maker.ifBlank { model.provider }).take(12), modelLabel = model.name, modelId = model.id, provider = model.provider) else member }
                                    agentModelExpanded = false
                                    selectedAgent = null
                                })
                            }
                        }
                    } else {
                        Text(
                            if (modelsLoading) "در حال بارگذاری مدل‌ها…" else modelsError.ifBlank { "مدل‌ها بارگذاری نشده‌اند." },
                            color = if (modelsLoading) WorkspaceMuted else Color(0xFFFFA5A0),
                            fontSize = 11.sp
                        )
                        TextButton(onClick = { scope.launch { refreshWorkspaceModels() } }, enabled = !modelsLoading) {
                            Text("بارگذاری دوباره مدل‌ها", color = WorkspaceGold)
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
            Box(
                Modifier.size(28.dp).clip(CircleShape)
                    .background(Color(0xFF3B4052))
                    .border(1.dp, Color(0xFFBFA5E8).copy(alpha = .55f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Text(providerGlyph(agent), color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(agent.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Text(agent.role, color = WorkspaceMuted, fontSize = 10.sp)
                Text(agent.capabilities.take(3).joinToString(" · "), color = WorkspaceMuted, fontSize = 9.sp)
                Text("مدل: " + agent.modelLabel, color = Color(0xFFD8C7F5), fontSize = 9.sp, maxLines = 1)
                Text("ارائه‌دهنده: " + agent.provider.ifBlank { agent.modelMark }, color = WorkspaceMuted, fontSize = 8.sp, maxLines = 1)
            }
            Surface(color = Color(0xFF34304A), shape = RoundedCornerShape(8.dp)) {
                Text(agent.modelMark, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp), color = WorkspacePurple, fontSize = 8.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun RobotTeamBanner(agentCount: Int) {
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF9B83C7).copy(alpha = .55f), RoundedCornerShape(20.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF202633)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("EMA · اتاق همکاری هوشمند", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Canvas(Modifier.fillMaxWidth().height(132.dp).clip(RoundedCornerShape(14.dp))) {
                drawRect(Brush.verticalGradient(listOf(Color(0xFF34445A), Color(0xFF171F2C))), size = size)
                val table = Path().apply {
                    moveTo(size.width * .08f, size.height * .69f)
                    lineTo(size.width * .92f, size.height * .61f)
                    lineTo(size.width * .99f, size.height * .87f)
                    lineTo(size.width * .15f, size.height * .98f)
                    close()
                }
                drawPath(table, Brush.verticalGradient(listOf(Color(0xFFC5A77D), Color(0xFF59483C))))
                for (i in 0..2) {
                    val cx = size.width * (.22f + i * .28f)
                    val headY = size.height * .30f
                    val robot = Color(0xFFB7C7D9)
                    drawRoundRect(Color(0xFF27384A),
                        androidx.compose.ui.geometry.Offset(cx - size.width * .075f, size.height * .43f),
                        androidx.compose.ui.geometry.Size(size.width * .15f, size.height * .29f),
                        androidx.compose.ui.geometry.CornerRadius(12.dp.toPx()))
                    drawRoundRect(robot,
                        androidx.compose.ui.geometry.Offset(cx - size.width * .055f, headY - size.height * .10f),
                        androidx.compose.ui.geometry.Size(size.width * .11f, size.height * .19f),
                        androidx.compose.ui.geometry.CornerRadius(12.dp.toPx()))
                    drawCircle(Color(0xFF8BE0D0), size.width * .012f, androidx.compose.ui.geometry.Offset(cx - size.width * .022f, headY))
                    drawCircle(Color(0xFF8BE0D0), size.width * .012f, androidx.compose.ui.geometry.Offset(cx + size.width * .022f, headY))
                    drawRoundRect(Color(0xFF101A27),
                        androidx.compose.ui.geometry.Offset(cx - size.width * .07f, size.height * .51f),
                        androidx.compose.ui.geometry.Size(size.width * .14f, size.height * .10f),
                        androidx.compose.ui.geometry.CornerRadius(4.dp.toPx()))
                    drawLine(Color(0xFF9AB4CA), androidx.compose.ui.geometry.Offset(cx - size.width * .07f, size.height * .56f),
                        androidx.compose.ui.geometry.Offset(cx - size.width * .13f, size.height * .69f), 5.dp.toPx(),
                        cap = androidx.compose.ui.graphics.StrokeCap.Round)
                    drawLine(Color(0xFF9AB4CA), androidx.compose.ui.geometry.Offset(cx + size.width * .07f, size.height * .56f),
                        androidx.compose.ui.geometry.Offset(cx + size.width * .13f, size.height * .69f), 5.dp.toPx(),
                        cap = androidx.compose.ui.graphics.StrokeCap.Round)
                    drawRoundRect(Color(0xFF101A27),
                        androidx.compose.ui.geometry.Offset(cx - size.width * .105f, size.height * .62f),
                        androidx.compose.ui.geometry.Size(size.width * .07f, size.height * .10f),
                        androidx.compose.ui.geometry.CornerRadius(3.dp.toPx()))
                }
                drawLine(Color(0xFFE0C18F).copy(alpha = .65f),
                    androidx.compose.ui.geometry.Offset(size.width * .08f, size.height * .70f),
                    androidx.compose.ui.geometry.Offset(size.width * .92f, size.height * .62f), 2.dp.toPx())
            }
            Text("$agentCount متخصص · یک مأموریت مشترک · ارتباط و تحویل کار قابل مشاهده",
                color = WorkspaceMuted, fontSize = 9.sp)
        }
    }
}

@Composable
private fun AgentFlowDiagram(
    team: List<WorkspaceAgent>,
    onAgentClick: (WorkspaceAgent) -> Unit,
    communicationFromKey: String? = null,
    communicationToKey: String? = null,
    workingAgentKey: String? = null
) {
    val fromName = team.firstOrNull { it.key == communicationFromKey }?.name
    val toName = team.firstOrNull { it.key == communicationToKey }?.name
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF8E79B7).copy(alpha = .5f), RoundedCornerShape(20.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF191F2B)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("نقشهٔ جریان همکاری ایجنت‌ها", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text("هر کارت یک عضو واقعی تیم است؛ نام مدل و ارائه‌دهندهٔ فعال زیر نام او نمایش داده می‌شود.",
                color = WorkspaceMuted, fontSize = 10.sp)
            if (!fromName.isNullOrBlank() && !toName.isNullOrBlank()) {
                Surface(color = Color(0xFF342A45), shape = RoundedCornerShape(10.dp)) {
                    Text("ارتباط فعلی: $fromName  ⇢  $toName",
                        Modifier.fillMaxWidth().padding(9.dp), color = Color(0xFFE0C5FF),
                        fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
            team.forEachIndexed { index, agent ->
                val isActive = agent.key == workingAgentKey
                val isSending = agent.key == communicationFromKey
                val isReceiving = agent.key == communicationToKey
                Surface(
                    modifier = Modifier.fillMaxWidth().clickable { onAgentClick(agent) },
                    color = when {
                        isActive || isReceiving -> Color(0xFF283D3A)
                        isSending -> Color(0xFF352C45)
                        else -> Color(0xFF242D3A)
                    },
                    shape = RoundedCornerShape(13.dp),
                    border = androidx.compose.foundation.BorderStroke(
                        if (isActive || isSending || isReceiving) 1.5.dp else .7.dp,
                        when {
                            isActive || isReceiving -> Color(0xFF8BE0B0)
                            isSending -> Color(0xFFD1A8FF)
                            else -> Color(0xFF566174)
                        }
                    )
                ) {
                    Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        Surface(color = Color(0xFF3B4052), shape = CircleShape, modifier = Modifier.size(34.dp)) {
                            Box(contentAlignment = Alignment.Center) { Text(agent.emoji, fontSize = 18.sp) }
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(agent.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            Text(agent.role, color = WorkspaceMuted, fontSize = 9.sp, maxLines = 1)
                            Text("مدل: " + agent.modelLabel, color = Color(0xFFD9C7F5), fontSize = 9.sp, maxLines = 1)
                            Text("ارائه‌دهنده: " + agent.provider.ifBlank { agent.modelMark },
                                color = WorkspaceMuted, fontSize = 8.sp, maxLines = 1)
                        }
                        Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(if (isSending) "در حال ارسال" else if (isReceiving) "دریافت پیام" else if (isActive) "در حال کار" else "آماده",
                                color = if (isActive || isSending || isReceiving) WorkspaceGreen else WorkspaceMuted,
                                fontSize = 8.sp, fontWeight = FontWeight.Bold)
                            Text("جزئیات", color = WorkspacePurple, fontSize = 8.sp)
                        }
                    }
                }
                if (index < team.lastIndex) {
                    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(1.dp)) {
                        Text("↓", color = if (agent.key == communicationFromKey) Color(0xFFD7B5FF) else Color(0xFF8794A8),
                            fontSize = 17.sp, fontWeight = FontWeight.Bold)
                        Text("تحویل به ${team[index + 1].name}", color = WorkspaceMuted, fontSize = 8.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun OfficeFloor(
    team: List<WorkspaceAgent>,
    onAgentClick: (WorkspaceAgent) -> Unit,
    communicationActive: Boolean,
    communicationFromKey: String? = null,
    communicationToKey: String? = null,
    workingAgentKey: String? = null
) {
    val transition = rememberInfiniteTransition(label = "round-table-links")
    val dashPhase by transition.animateFloat(0f, 30f,
        infiniteRepeatable(tween(850, easing = LinearEasing), RepeatMode.Restart), label = "round-table-dash")
    val visibleTeam = team.take(8)
    val positions = listOf(
        .31f to .02f, .61f to .17f, .61f to .39f, .61f to .63f,
        .31f to .76f, .02f to .63f, .02f to .39f, .02f to .17f
    )
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF9C83CE).copy(alpha=.55f), RoundedCornerShape(24.dp)),
        colors = CardDefaults.cardColors(containerColor=Color(0xFF171B25)),
        shape=RoundedCornerShape(24.dp)
    ) {
        Column(
            Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(Color(0xFF292B39),Color(0xFF151A24)))).padding(8.dp),
            verticalArrangement=Arrangement.spacedBy(7.dp)
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment=Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("دفتر حلقه‌ای EMA",color=Color.White,fontWeight=FontWeight.Bold,fontSize=14.sp)
                    Text("نمای کاملاً از بالا · اعضا دور میز مرکزی",color=Color(0xFFB7B7C7),fontSize=9.sp)
                }
                Surface(color=Color(0xFF27382F),shape=RoundedCornerShape(10.dp)) {
                    Text("${visibleTeam.size} عضو",Modifier.padding(horizontal=9.dp,vertical=6.dp),color=Color(0xFFB5E5C5),fontSize=10.sp)
                }
            }
            BoxWithConstraints(
                Modifier.fillMaxWidth().height(510.dp).clip(RoundedCornerShape(19.dp))
                    .background(Color(0xFF252A35))
            ) {
                val cardWidth=maxWidth*.37f
                val cardHeight=112.dp
                Canvas(Modifier.fillMaxSize()) {
                    val cx = size.width / 2f
                    val cy = size.height / 2f
                    val radius = size.minDimension * .39f
                    val tableWidth = radius * 2.22f
                    val tableHeight = radius * 1.28f
                    val tableTop = cy - tableHeight * .50f

                    // Isometric floor: subtle perspective grid and a soft pool of light.
                    drawRect(Brush.verticalGradient(listOf(Color(0xFF303946), Color(0xFF1A222D))), size = size)
                    for (row in 0..8) {
                        val y = size.height * (row / 8f)
                        drawLine(Color(0xFF9EACC0).copy(alpha = .055f), androidx.compose.ui.geometry.Offset(0f, y),
                            androidx.compose.ui.geometry.Offset(size.width, y), 1.dp.toPx())
                    }
                    for (col in 0..6) {
                        val x = size.width * (col / 6f)
                        drawLine(Color(0xFF9EACC0).copy(alpha = .045f), androidx.compose.ui.geometry.Offset(x, 0f),
                            androidx.compose.ui.geometry.Offset(cx + (x - cx) * .78f, size.height), 1.dp.toPx())
                    }
                    drawOval(Color.Black.copy(alpha = .42f),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth * .53f, tableTop + tableHeight * .13f),
                        size = androidx.compose.ui.geometry.Size(tableWidth * 1.06f, tableHeight * 1.08f))
                    // Thick lower rim gives the round table a visible 3D edge.
                    drawOval(Brush.verticalGradient(listOf(Color(0xFF82715E), Color(0xFF302B32))),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth / 2f, tableTop + tableHeight * .10f),
                        size = androidx.compose.ui.geometry.Size(tableWidth, tableHeight))
                    drawOval(Brush.verticalGradient(listOf(Color(0xFFE0C9A6), Color(0xFF8C735E), Color(0xFF4A3F42))),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth / 2f, tableTop),
                        size = androidx.compose.ui.geometry.Size(tableWidth, tableHeight))
                    drawOval(Color(0xFFD8B98D).copy(alpha = .78f),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth / 2f + 2.dp.toPx(), tableTop + 2.dp.toPx()),
                        size = androidx.compose.ui.geometry.Size(tableWidth - 4.dp.toPx(), tableHeight - 4.dp.toPx()),
                        style = Stroke(1.5.dp.toPx()))
                    drawOval(Brush.radialGradient(listOf(Color(0xFF4B5664), Color(0xFF242D38))),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth * .43f, tableTop + tableHeight * .14f),
                        size = androidx.compose.ui.geometry.Size(tableWidth * .86f, tableHeight * .73f))
                    drawOval(Color(0xFFB9C9D8).copy(alpha = .22f),
                        topLeft = androidx.compose.ui.geometry.Offset(cx - tableWidth * .39f, tableTop + tableHeight * .18f),
                        size = androidx.compose.ui.geometry.Size(tableWidth * .78f, tableHeight * .64f),
                        style = Stroke(1.dp.toPx()))
                    val from = visibleTeam.indexOfFirst { it.key == communicationFromKey }
                    val to = visibleTeam.indexOfFirst { it.key == communicationToKey }
                    if (communicationActive && from >= 0 && to >= 0 && from != to) {
                        fun point(i: Int): androidx.compose.ui.geometry.Offset {
                            val angle = (-90.0 + i * 45.0) * Math.PI / 180.0
                            return androidx.compose.ui.geometry.Offset(
                                cx + kotlin.math.cos(angle).toFloat() * radius,
                                cy + kotlin.math.sin(angle).toFloat() * radius * .62f
                            )
                        }
                        val a = point(from)
                        val b = point(to)
                        val path = Path().apply { moveTo(a.x, a.y); lineTo(cx, cy); lineTo(b.x, b.y) }
                        drawPath(path, Color(0xFFE0B9FF), style = Stroke(4.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(10.dp.toPx(), 7.dp.toPx()), dashPhase)))
                        drawCircle(Color(0xFFFFD18B), 6.dp.toPx(), a)
                        drawCircle(Color(0xFF8EF0B2), 6.dp.toPx(), b)
                    }
                }
                // The central table remains open in the middle so the EMA floor emblem is visible.
                Box(
                    Modifier.align(Alignment.Center).size(130.dp).clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF5A466F),Color(0xFF292535))))
                        .border(2.dp,Color(0xFFB99AE9).copy(alpha=.75f),CircleShape),
                    contentAlignment=Alignment.Center
                ) {
                    Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(2.dp)) {
                        Text("∞",color=Color(0xFFD8B8FF),fontSize=37.sp,fontWeight=FontWeight.Black)
                        Text("EMA",color=Color.White,fontSize=19.sp,fontWeight=FontWeight.Black,letterSpacing=3.sp)
                        Text("AI COLLABORATION",color=Color(0xFFCFC1E5),fontSize=6.sp,letterSpacing=1.sp)
                    }
                }
                visibleTeam.forEachIndexed { index, agent ->
                    val (x,y)=positions[index]
                    AgentTopDownDesk(
                        agent=agent,
                        modifier=Modifier.offset(x=maxWidth*x,y=maxHeight*y).width(cardWidth).height(cardHeight),
                        isWorking=agent.key==workingAgentKey,
                        isTalking=communicationActive&&(agent.key==communicationFromKey||agent.key==communicationToKey),
                        onClick={onAgentClick(agent)}
                    )
                }
            }
            Text(
                if(communicationActive) "خط نورانی، تحویل واقعی کار بین دو ایجنت را نشان می‌دهد."
                else "با شروع تحویل کار، مسیر ارتباط از وسط سالن روشن می‌شود.",
                color=Color(0xFFAEB4C2),fontSize=9.sp,textAlign=TextAlign.Center,modifier=Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun AgentThinkingPanel(
    team: List<WorkspaceAgent>,
    steps: List<EmaAgentStep>,
    events: List<EmaAgentEvent>,
    taskStatus: String
) {
    val scroll=rememberScrollState()
    val names=remember(team){team.associate{it.key to it.name}}
    Card(
        modifier=Modifier.fillMaxWidth().border(1.dp,Color(0xFF8F7AB8).copy(alpha=.45f),RoundedCornerShape(20.dp)),
        colors=CardDefaults.cardColors(containerColor=Color(0xFF1D222C)),
        shape=RoundedCornerShape(20.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically) {
                Icon(Icons.Default.Memory,null,tint=Color(0xFFD2B4FF),modifier=Modifier.size(19.dp))
                Spacer(Modifier.width(7.dp))
                Column(Modifier.weight(1f)) {
                    Text("Thinking · گفت‌وگوی کاری تیم",color=Color.White,fontSize=14.sp,fontWeight=FontWeight.Bold)
                    Text("گزارش زندهٔ تحویل‌ها و خروجی‌های قابل مرور",color=Color(0xFFADB4C2),fontSize=9.sp)
                }
                Surface(color=Color(0xFF30283D),shape=RoundedCornerShape(9.dp)) {
                    Text("${steps.size + events.count { it.type == "agent_message_sent" }} پیام",Modifier.padding(horizontal=8.dp,vertical=5.dp),color=Color(0xFFD9C4F4),fontSize=9.sp)
                }
            }
            if(steps.isEmpty()) {
                Text(
                    if(taskStatus=="running") "به‌محض اینکه اولین ایجنت خروجی‌اش را ثبت کند، پیامش همین‌جا ظاهر می‌شود."
                    else "بعد از شروع مأموریت، متن خروجی هر ایجنت و مسیر تحویل به نفر بعدی در این بخش ثبت می‌شود.",
                    color=Color(0xFFB7BEC9),fontSize=11.sp,lineHeight=18.sp
                )
            } else {
                Column(
                    Modifier.fillMaxWidth().heightIn(max=430.dp).verticalScroll(scroll),
                    verticalArrangement=Arrangement.spacedBy(9.dp)
                ) {
                    steps.forEachIndexed { index, step ->
                        val sender=names[step.agentKey]?:step.title.ifBlank{step.agentKey}
                        val modelName = team.firstOrNull { it.key == step.agentKey }?.modelLabel?.takeIf { it.isNotBlank() } ?: step.model.ifBlank { step.provider }
                        val receiver=steps.getOrNull(index+1)?.let{names[it.agentKey]?:it.title}
                        Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                            Row(verticalAlignment=Alignment.CenterVertically) {
                                Surface(color=Color(0xFF343044),shape=RoundedCornerShape(8.dp)) {
                                    Text(sender,Modifier.padding(horizontal=8.dp,vertical=5.dp),color=Color(0xFFE3D4F8),fontSize=10.sp,fontWeight=FontWeight.Bold)
                                }
                                Spacer(Modifier.width(6.dp))
                                Text(if(step.status=="succeeded" || step.status=="completed") "پاسخ ثبت شد" else if(step.status=="running") "در حال نوشتن…" else step.status,
                                    color=if(step.status=="succeeded" || step.status=="completed") Color(0xFF9ED7B4) else Color(0xFFE4C68D),fontSize=9.sp)
                                Spacer(Modifier.weight(1f))
                                Text(modelName,color=Color(0xFF929BAA),fontSize=8.sp,maxLines=1)
                            }
                            Surface(
                                color=Color(0xFF282F3B),
                                shape=RoundedCornerShape(topStart=4.dp,topEnd=13.dp,bottomEnd=13.dp,bottomStart=13.dp),
                                border=androidx.compose.foundation.BorderStroke(1.dp,Color(0xFF596274).copy(alpha=.45f))
                            ) {
                                Text(
                                    step.output.ifBlank{if(step.status=="running") "این ایجنت در حال پردازش مأموریت است…" else "هنوز خروجی متنی برای این مرحله ثبت نشده است."},
                                    Modifier.fillMaxWidth().padding(10.dp),
                                    color=Color(0xFFE3E6ED),fontSize=10.sp,lineHeight=17.sp
                                )
                            }
                            if(receiver!=null) {
                                Row(Modifier.fillMaxWidth().padding(start=8.dp),verticalAlignment=Alignment.CenterVertically) {
                                    Icon(Icons.Default.Send,null,tint=Color(0xFFBFA0E8),modifier=Modifier.size(12.dp))
                                    Spacer(Modifier.width(5.dp))
                                    Text("تحویل خروجی به $receiver",color=Color(0xFFBFA0E8),fontSize=9.sp)
                                }
                            }
                        }
                    }
                    events.filter { it.type in setOf("task_started", "plan_ready", "research_started", "tool_result", "tool_unavailable", "model_fallback", "task_completed", "task_failed") }.forEach { event ->
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(9.dp)).background(Color(0xFF252C36)).padding(horizontal = 9.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                when (event.type) {
                                    "research_started", "tool_result" -> Icons.Default.Search
                                    "model_fallback", "tool_unavailable", "task_failed" -> Icons.Default.Warning
                                    "task_completed" -> Icons.Default.CheckCircle
                                    else -> Icons.Default.AutoAwesome
                                },
                                null,
                                tint = if (event.type == "task_completed") WorkspaceGreen else WorkspaceGold,
                                modifier = Modifier.size(13.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(event.message, color = Color(0xFFC8D0DB), fontSize = 9.sp, lineHeight = 14.sp, modifier = Modifier.weight(1f))
                        }
                    }
                    events.filter { it.type == "agent_message_sent" }.forEach { event ->
                        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Send, null, tint = Color(0xFFBFA0E8), modifier = Modifier.size(12.dp))
                                Spacer(Modifier.width(5.dp))
                                Text(
                                    "${names[event.fromAgentKey] ?: event.fromAgentKey}  ⇢  ${names[event.toAgentKey] ?: event.toAgentKey}",
                                    color = Color(0xFFBFA0E8), fontSize = 9.sp, fontWeight = FontWeight.Bold
                                )
                            }
                            Surface(
                                color = Color(0xFF202A37),
                                shape = RoundedCornerShape(11.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF8F7AB8).copy(alpha = .35f))
                            ) {
                                Text(
                                    event.message,
                                    Modifier.fillMaxWidth().padding(10.dp),
                                    color = Color(0xFFDCE4F0), fontSize = 9.sp, lineHeight = 16.sp
                                )
                            }
                        }
                    }
                    events.filter { it.type == "agent_handoff" }.forEach { event ->
                        Text(
                            "اتصال فعال ثبت‌شده: ${names[event.fromAgentKey] ?: event.fromAgentKey}  ⇢  ${names[event.toAgentKey] ?: event.toAgentKey}",
                            color = Color(0xFFB5D9C2), fontSize = 9.sp
                        )
                    }
                }
            }
            Text("این بخش خروجی‌ها و پیام‌های کاری ثبت‌شده را نشان می‌دهد، نه زنجیرهٔ فکر خصوصی مدل‌ها.",
                color=Color(0xFF8993A2),fontSize=8.sp,lineHeight=13.sp)
        }
    }
}

@Composable
private fun AgentTopDownDesk(
    agent: WorkspaceAgent,
    modifier: Modifier = Modifier,
    isWorking: Boolean = false,
    isTalking: Boolean = false,
    onClick: () -> Unit
) {
    val pulse = rememberInfiniteTransition(label = "agent-scene-status")
    val glow by pulse.animateFloat(.35f, 1f,
        infiniteRepeatable(tween(850), RepeatMode.Reverse), label = "agent-scene-glow")
    val active = if (isTalking) Color(0xFFD8B5FF) else Color(0xFF91E5B5)
    Card(
        modifier = modifier.clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = Color(0xE9232D3B)),
        shape = RoundedCornerShape(15.dp),
        border = androidx.compose.foundation.BorderStroke(
            if (isTalking || isWorking) 1.5.dp else .8.dp,
            if (isTalking) Color(0xFFD8B5FF) else if (isWorking) Color(0xFF91E5B5) else Color(0xFF596879)
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 7.dp)
    ) {
        Column(
            Modifier.fillMaxSize().padding(horizontal = 7.dp, vertical = 5.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(1.dp)
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(agent.name, color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                Spacer(Modifier.weight(1f))
                Box(Modifier.size(6.dp).clip(CircleShape).background(
                    if (isWorking || isTalking) active.copy(alpha = glow) else Color(0xFF8DAE9A)
                ))
            }
            Canvas(Modifier.fillMaxWidth().weight(1f)) {
                val w = size.width
                val h = size.height
                val cx = w * .50f
                // Isometric workstation: angled monitor, desk surface and front fascia.
                val desk = Path().apply {
                    moveTo(w * .08f, h * .53f); lineTo(w * .88f, h * .43f)
                    lineTo(w * .98f, h * .72f); lineTo(w * .18f, h * .84f); close()
                }
                drawPath(desk, Brush.linearGradient(listOf(Color(0xFFB99A78), Color(0xFF675342))))
                val fascia = Path().apply {
                    moveTo(w * .18f, h * .84f); lineTo(w * .98f, h * .72f)
                    lineTo(w * .96f, h * .91f); lineTo(w * .20f, h * .99f); close()
                }
                drawPath(fascia, Brush.verticalGradient(listOf(Color(0xFF594638), Color(0xFF292D37))))
                // Monitor angled toward the seated teammate.
                val screen = Path().apply {
                    moveTo(w * .30f, h * .10f); lineTo(w * .69f, h * .06f)
                    lineTo(w * .73f, h * .39f); lineTo(w * .32f, h * .43f); close()
                }
                drawPath(screen, Color(0xFF0D1722))
                val glass = Path().apply {
                    moveTo(w * .335f, h * .14f); lineTo(w * .655f, h * .11f)
                    lineTo(w * .685f, h * .34f); lineTo(w * .35f, h * .38f); close()
                }
                drawPath(glass, Brush.linearGradient(listOf(
                    if (isWorking || isTalking) active.copy(alpha = .92f) else Color(0xFF52718C),
                    Color(0xFF26394D)
                )))
                drawLine(Color(0xFF9EB6C9).copy(alpha = .65f),
                    androidx.compose.ui.geometry.Offset(w * .50f, h * .40f),
                    androidx.compose.ui.geometry.Offset(w * .50f, h * .50f), 3.dp.toPx())
                // Seated person in three-quarter view: shoulders, neck, head and hair.
                drawRoundRect(Color(0xFF26394C),
                    androidx.compose.ui.geometry.Offset(cx - w * .22f, h * .48f),
                    androidx.compose.ui.geometry.Size(w * .44f, h * .34f),
                    androidx.compose.ui.geometry.CornerRadius(w * .12f))
                drawRoundRect(Color(0xFF526C83),
                    androidx.compose.ui.geometry.Offset(cx - w * .16f, h * .51f),
                    androidx.compose.ui.geometry.Size(w * .32f, h * .25f),
                    androidx.compose.ui.geometry.CornerRadius(w * .10f))
                drawRoundRect(Color(0xFFB88968),
                    androidx.compose.ui.geometry.Offset(cx - w * .055f, h * .40f),
                    androidx.compose.ui.geometry.Size(w * .11f, h * .12f),
                    androidx.compose.ui.geometry.CornerRadius(4.dp.toPx()))
                drawCircle(Color(0xFFC99776), w * .105f,
                    androidx.compose.ui.geometry.Offset(cx + w * .015f, h * .35f))
                drawArc(Color(0xFF2A2528), 185f, 175f, false,
                    androidx.compose.ui.geometry.Offset(cx - w * .09f, h * .245f),
                    androidx.compose.ui.geometry.Size(w * .22f, h * .18f), style = Stroke(5.dp.toPx()))
                drawLine(Color(0xFFCA9877),
                    androidx.compose.ui.geometry.Offset(cx - w * .16f, h * .58f),
                    androidx.compose.ui.geometry.Offset(w * .20f, h * .62f), 5.dp.toPx(),
                    cap = androidx.compose.ui.graphics.StrokeCap.Round)
                drawLine(Color(0xFFCA9877),
                    androidx.compose.ui.geometry.Offset(cx + w * .16f, h * .58f),
                    androidx.compose.ui.geometry.Offset(w * .78f, h * .58f), 5.dp.toPx(),
                    cap = androidx.compose.ui.graphics.StrokeCap.Round)
                drawCircle(active.copy(alpha = if (isWorking || isTalking) glow else .55f),
                    3.dp.toPx(), androidx.compose.ui.geometry.Offset(w * .83f, h * .18f))
            }
            Text(agent.role, color = Color(0xFFD1D9E4), fontSize = 7.sp, maxLines = 1, textAlign = TextAlign.Center)
            Text(
                if (isTalking) "در حال گفت‌وگو" else if (isWorking) "در حال انجام کار" else "آماده",
                color = if (isTalking || isWorking) active else Color(0xFF9FB5A8),
                fontSize = 7.sp, maxLines = 1
            )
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

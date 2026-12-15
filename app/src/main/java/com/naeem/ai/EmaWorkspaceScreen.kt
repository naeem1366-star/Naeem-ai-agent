package com.naeem.ai

import android.graphics.RectF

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
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import com.caverock.androidsvg.SVG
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

private fun modelTypeForAgent(key: String): String = when (key) {
    "designer" -> "image"
    "director" -> "video"
    "voice" -> "chat"
    else -> "chat"
}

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
    val manualAgentRoles = remember { mutableStateMapOf<String, String>() }
    val manualAgentCapabilities = remember { mutableStateMapOf<String, List<String>>() }
    var agentRoleDraft by remember { mutableStateOf("") }
    var agentCapabilitiesDraft by remember { mutableStateOf("") }
    var modelPickerAgentKey by remember { mutableStateOf<String?>(null) }
    var modelSearchQuery by remember { mutableStateOf("") }
    var selectedTab by remember { mutableStateOf("setup") }
    var defaultAgentModelId by remember { mutableStateOf("") }
    var communicationMode by remember { mutableStateOf("roundtable") }
    var memoryItems by remember { mutableStateOf(memoryStore.read()) }
    var memoryDraft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var paidModelsApproved by remember { mutableStateOf(false) }
    var showPaidModelConfirmation by remember { mutableStateOf(false) }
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
    val assignedTeam = remember(suggestedTeam, availableModels, manualAgentModels.toMap(), manualAgentRoles.toMap(), manualAgentCapabilities.toMap()) {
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
                    provider = "EMA",
                    role = manualAgentRoles[agent.key] ?: agent.role,
                    capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
                )
            } else {
                val compatibleModels = orderedModels.filter { it.type == modelTypeForAgent(agent.key) && it.free }
                val chosen = availableModels.firstOrNull { it.id == manualAgentModels[agent.key] && it.type == modelTypeForAgent(agent.key) }
                    ?: compatibleModels.getOrNull(nextAutomaticIndex % compatibleModels.size.coerceAtLeast(1))
                nextAutomaticIndex++
                if (chosen == null) agent.copy(
                    role = manualAgentRoles[agent.key] ?: agent.role,
                    capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
                ) else agent.copy(
                    modelMark = (chosen.maker.ifBlank { chosen.provider }).take(12),
                    modelLabel = chosen.name,
                    modelId = chosen.id,
                    provider = chosen.provider,
                    role = manualAgentRoles[agent.key] ?: agent.role,
                    capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
                )
            }
        }
    }

    
    LaunchedEffect(manualAgentModels.toMap(), assignedTeam) {
        if (team.isNotEmpty()) team = assignedTeam
    }


    suspend fun refreshWorkspaceModels() {
        modelsLoading = true
        modelsError = ""
        try {
            val token = accessTokenProvider().ifBlank { accessToken }
            if (token.isBlank()) throw IllegalStateException("برای دریافت مدل‌ها ابتدا وارد حساب شو.")
            val types = listOf("chat", "image", "video", "music", "audio_tts", "audio_stt", "audio_sts")
            val loadedByType = types.map { type -> type to runCatching { client.loadModels(token, type) }.getOrDefault(emptyList()) }
            val loaded = loadedByType.flatMap { it.second }.distinctBy { it.id }
            if (loaded.none { it.type == "chat" }) throw IllegalStateException("فهرست مدل‌های چت گیسو/ایما دریافت نشد؛ اتصال حساب را بررسی کن.")
            availableModels = loaded
            val unavailable = loadedByType.filter { it.second.isEmpty() }.map { it.first }
            if (unavailable.isNotEmpty()) modelsError = "برخی دسته‌ها فعلاً خالی‌اند: " + unavailable.joinToString(", ")
        } catch (failure: Exception) {
            modelsError = failure.message ?: "دریافت مدل‌های ایجنت ناموفق بود."
        } finally {
            modelsLoading = false
        }
    }

    LaunchedEffect(modelPickerAgentKey) {
        if (modelPickerAgentKey != null && availableModels.isEmpty() && !modelsLoading) refreshWorkspaceModels()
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
            defaultAgentModelId = availableModels.firstOrNull { it.type == "chat" && it.free && (it.modelId.contains("luna", true) || it.modelId.contains("gpt-6", true)) }?.id
                ?: availableModels.firstOrNull { it.type == "chat" && it.free && it.modelId.contains("deepseek", true) }?.id
                ?: availableModels.firstOrNull { it.type == "chat" && it.free }?.id.orEmpty()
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
                .padding(horizontal = 14.dp, vertical = 10.dp).padding(bottom = 124.dp),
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
                onAgentClick = { modelSearchQuery = ""; modelPickerAgentKey = it.key },
                onManagerClick = { modelSearchQuery = ""; modelPickerAgentKey = "manager" },
                communicationFromKey = taskDetail?.events?.lastOrNull { it.type == "agent_handoff" || it.type == "agent_message_sent" }?.fromAgentKey,
                communicationToKey = taskDetail?.events?.lastOrNull { it.type == "agent_handoff" || it.type == "agent_message_sent" }?.toAgentKey,
                workingAgentKey = activeAgentKey,
                managerModelLabel = availableModels.firstOrNull { it.id == defaultAgentModelId }?.name ?: "انتخاب خودکار"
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
                        AgentDetailRow(agent) { agentRoleDraft = agent.role; agentCapabilitiesDraft = agent.capabilities.joinToString("\n"); selectedAgent = agent }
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
                        Text("انتخاب دستی مدل برای اعضای تیم", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        Text("روی «انتخاب مدل» بزن و مدل واقعی هر نقش را جداگانه تعیین کن. مدل‌های این فهرست از کاتالوگ قابل‌فراخوانی حساب می‌آیند؛ مدل پولی بدون تأیید هزینه وارد اجرای رایگان نمی‌شود.", color = WorkspaceMuted, fontSize = 9.sp, lineHeight = 14.sp)
                        if (modelsLoading && availableModels.isEmpty()) {
                            LinearProgressIndicator(Modifier.fillMaxWidth(), color = WorkspacePurple)
                        } else if (availableModels.isEmpty()) {
                            Text(modelsError.ifBlank { "فهرست مدل‌های قابل‌فراخوانی هنوز بارگذاری نشده است." }, color = Color(0xFFFFA5A0), fontSize = 10.sp)
                            TextButton(onClick = { scope.launch { refreshWorkspaceModels() } }) { Text("بارگذاری دوباره مدل‌ها") }
                        } else {
                            assignedTeam.forEach { agent ->
                                val shownModel = if (agent.key == "manager") {
                                    availableModels.firstOrNull { it.id == defaultAgentModelId }?.name ?: "انتخاب خودکار"
                                } else agent.modelLabel
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Column(Modifier.weight(1f)) {
                                        Text(agent.name, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                                        Text(shownModel, color = Color(0xFFD8C7F5), fontSize = 8.sp, maxLines = 1)
                                    }
                                    OutlinedButton(
                                        onClick = { modelPickerAgentKey = agent.key },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 5.dp),
                                        modifier = Modifier.widthIn(min = 96.dp)
                                    ) {
                                        Text("انتخاب مدل", fontSize = 9.sp)
                                        Icon(Icons.Default.ExpandMore, null, modifier = Modifier.size(13.dp))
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
                                modifier = Modifier.fillMaxWidth().padding(bottom = 144.dp).zIndex(2f),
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
                                                val selectedIds = assignedTeam.mapNotNull { it.modelId.takeIf(String::isNotBlank) } + defaultAgentModelId
                                                val paidSelected = availableModels.any { it.id in selectedIds && !it.free }
                                                if (paidSelected && !paidModelsApproved) {
                                                    showPaidModelConfirmation = true
                                                } else {
                                                scope.launch {
                                                    busy = true
                                                    error = ""
                                                    notice = ""
                                                    try {
                                                        val token = accessTokenProvider().ifBlank { accessToken }
                                                        val title = projectTitle.ifBlank { projectType }
                                                        val resolvedAgentModels = assignedTeam.filter { it.key != "manager" && it.modelId.isNotBlank() && modelTypeForAgent(it.key) == "chat" }.associate { it.key to it.modelId }
                                                        val resolvedMediaModels = assignedTeam.filter { it.modelId.isNotBlank() && modelTypeForAgent(it.key) != "chat" }
                                                            .associate { member -> member.key to (availableModels.firstOrNull { it.id == member.modelId }?.modelId ?: "") }
                                                            .filterValues { it.isNotBlank() }
                                                        val result = client.createTask(token, title, "$projectType. $projectGoal", true, resolvedAgentModels, defaultAgentModelId, "roundtable", resolvedMediaModels, paidModelsApproved)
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
                                                        paidModelsApproved = false
                                                    } catch (failure: Exception) {
                                                        error = failure.message ?: "ثبت پروژه ناموفق بود."
                                                    } finally {
                                                        busy = false
                                                    }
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

    if (showPaidModelConfirmation) {
        AlertDialog(
            onDismissRequest = { showPaidModelConfirmation = false; paidModelsApproved = false },
            containerColor = WorkspacePanel,
            title = { Text("تأیید استفاده از مدل پولی", color = Color.White, fontWeight = FontWeight.Bold) },
            text = { Text("در این مأموریت حداقل یک مدل پولی گیسو انتخاب شده است. هنگام اجرای ایجنت‌ها، هزینهٔ واقعی طبق تعرفه و مصرف از کیف پول EMA کسر می‌شود. هیچ مدل پولی بدون این تأیید اجرا نخواهد شد.", color = WorkspaceMuted, fontSize = 12.sp) },
            confirmButton = {
                TextButton(onClick = { paidModelsApproved = true; showPaidModelConfirmation = false }) {
                    Text("تأیید هزینه و ادامه", color = WorkspaceGold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showPaidModelConfirmation = false; paidModelsApproved = false }) {
                    Text("انصراف", color = WorkspaceMuted)
                }
            }
        )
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
                    Text("شرح نقش (قابل ویرایش)", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    OutlinedTextField(value = agentRoleDraft, onValueChange = { agentRoleDraft = it.take(240) }, modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 3, colors = workspaceFieldColors())
                    Text("وظایف و توضیحات", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    OutlinedTextField(value = agentCapabilitiesDraft, onValueChange = { agentCapabilitiesDraft = it.take(700) }, modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 5, colors = workspaceFieldColors())
                    OutlinedButton(onClick = {
                        manualAgentRoles[agent.key] = agentRoleDraft.trim().ifBlank { agent.role }
                        manualAgentCapabilities[agent.key] = agentCapabilitiesDraft.lines().map { it.trim() }.filter { it.isNotBlank() }.take(8)
                        team = assignedTeam
                        selectedAgent = null
                    }, modifier = Modifier.fillMaxWidth()) { Text("ذخیرهٔ توضیحات عضو") }
                    Text("قابلیت‌های فعلی: ${agent.capabilities.size} مورد", color = WorkspaceMuted, fontSize = 9.sp)
                    HorizontalDivider(color = Color(0x334A5663))
                    Text("مدل فعلی: ${agent.modelLabel}", color = WorkspaceMuted, fontSize = 11.sp)
                    Text("ارائه‌دهنده: ${agent.provider.ifBlank { agent.modelMark }}", color = WorkspaceMuted, fontSize = 10.sp)
                    if (availableModels.isNotEmpty()) {
                        OutlinedButton(onClick = {
                            modelPickerAgentKey = agent.key
                            selectedAgent = null
                        }, modifier = Modifier.fillMaxWidth()) {
                            Text("انتخاب دستی مدل برای این ایجنت")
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

    if (modelPickerAgentKey != null) {
        val agentKey = modelPickerAgentKey!!
        val compatibleModels = availableModels.filter { it.type == modelTypeForAgent(agentKey) }
        val currentModelId = if (agentKey == "manager") defaultAgentModelId else manualAgentModels[agentKey].orEmpty()
        val targetAgent = (team.ifEmpty { assignedTeam }).firstOrNull { it.key == agentKey }
        AlertDialog(
            onDismissRequest = { modelPickerAgentKey = null; modelSearchQuery = "" },
            containerColor = WorkspacePanel,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("انتخاب مدل", color = Color.White, fontWeight = FontWeight.Bold)
                    Text(if (agentKey == "manager") "مدیر EMA" else targetAgent?.name ?: "عضو تیم", color = WorkspaceMuted, fontSize = 11.sp)
                }
            },
            text = {
                Column(
                    Modifier.fillMaxWidth().heightIn(max = 430.dp).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    Text("مدل‌های دستهٔ " + when (modelTypeForAgent(agentKey)) { "image" -> "تصویرسازی"; "video" -> "ویدیوسازی"; "audio_tts" -> "تولید صدا"; else -> "گفت‌وگو" } + " از کاتالوگ زندهٔ گیسو", color = WorkspaceMuted, fontSize = 10.sp)
                    OutlinedTextField(value = modelSearchQuery, onValueChange = { modelSearchQuery = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("جست‌وجوی نام مدل یا سازنده") }, colors = workspaceFieldColors())
                    if (modelsLoading && availableModels.isEmpty()) LinearProgressIndicator(Modifier.fillMaxWidth(), color = WorkspacePurple)
                    Surface(
                        modifier = Modifier.fillMaxWidth().clickable {
                            if (agentKey == "manager") defaultAgentModelId = ""
                            else manualAgentModels.remove(agentKey)
                            modelPickerAgentKey = null
                        },
                        color = WorkspacePanelAlt,
                        shape = RoundedCornerShape(11.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x665D6673))
                    ) {
                        Row(Modifier.padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("انتخاب خودکار", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                Text("EMA مدل در دسترس را انتخاب می‌کند", color = WorkspaceMuted, fontSize = 9.sp)
                            }
                            if (currentModelId.isBlank()) Icon(Icons.Default.CheckCircle, null, tint = WorkspaceGreen, modifier = Modifier.size(17.dp))
                        }
                    }
                    compatibleModels.filter { modelSearchQuery.isBlank() || it.name.contains(modelSearchQuery, true) || it.modelId.contains(modelSearchQuery, true) || it.provider.contains(modelSearchQuery, true) || it.maker.contains(modelSearchQuery, true) }.forEach { model ->
                        val isSelected = currentModelId == model.id ||
                            (agentKey != "manager" && currentModelId.isBlank() && targetAgent?.modelId == model.id)
                        Surface(
                            modifier = Modifier.fillMaxWidth().clickable {
                                if (agentKey == "manager") {
                                    defaultAgentModelId = model.id
                                } else {
                                    manualAgentModels[agentKey] = model.id
                                    val currentTeam = team.ifEmpty { assignedTeam }
                                    team = currentTeam.map { member ->
                                        if (member.key == agentKey) member.copy(
                                            modelMark = (model.maker.ifBlank { model.provider }).take(12),
                                            modelLabel = model.name,
                                            modelId = model.id,
                                            provider = model.provider
                                        ) else member
                                    }
                                }
                                modelPickerAgentKey = null
                                modelSearchQuery = ""
                            },
                            color = if (isSelected) Color(0xFF302B42) else WorkspacePanelAlt,
                            shape = RoundedCornerShape(11.dp),
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp,
                                if (isSelected) WorkspacePurple else Color(0x335D6673)
                            )
                        ) {
                            Row(Modifier.padding(11.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                Box(Modifier.size(28.dp).clip(CircleShape).background(Color.White).padding(4.dp), contentAlignment = Alignment.Center) {
                                    ProviderLogo(
                                        WorkspaceAgent("picker", model.name, "", "", emptyList(), model.maker, model.name, model.id, model.provider),
                                        Modifier.fillMaxSize()
                                    )
                                }
                                Column(Modifier.weight(1f)) {
                                    Text(model.name, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 2)
                                    Text(model.provider + if (model.free) " · رایگان" else " · پرداختی", color = WorkspaceMuted, fontSize = 9.sp)
                                }
                                if (isSelected) Icon(Icons.Default.CheckCircle, null, tint = WorkspaceGreen, modifier = Modifier.size(17.dp))
                            }
                        }
                    }
                    if (compatibleModels.isNotEmpty() && compatibleModels.none { modelSearchQuery.isBlank() || it.name.contains(modelSearchQuery, true) || it.modelId.contains(modelSearchQuery, true) || it.provider.contains(modelSearchQuery, true) || it.maker.contains(modelSearchQuery, true) }) Text("مدلی با این عبارت پیدا نشد.", color = WorkspaceMuted, fontSize = 10.sp)
                    if (compatibleModels.isEmpty() && !modelsLoading) Text("برای این نقش هنوز مدل سازگار در کاتالوگ گیسو پیدا نشد.", color = Color(0xFFFFA5A0), fontSize = 10.sp)
                    if (availableModels.isEmpty()) {
                        Text(if (modelsLoading) "در حال دریافت فهرست مدل‌ها…" else modelsError.ifBlank { "مدلی در فهرست قابل‌فراخوانی حساب پیدا نشد." }, color = Color(0xFFFFA5A0), fontSize = 10.sp)
                        TextButton(onClick = { scope.launch { refreshWorkspaceModels() } }, enabled = !modelsLoading) {
                            Text("بارگذاری دوباره مدل‌ها", color = WorkspaceGold)
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { modelPickerAgentKey = null }) { Text("بستن", color = WorkspaceGold) } }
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
                ProviderLogo(agent, Modifier.fillMaxSize().padding(5.dp))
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

private fun providerGlyph(agent: WorkspaceAgent): String {
    val provider = (agent.provider + " " + agent.modelMark).lowercase()
    return when {
        "openai" in provider -> "◎"
        "qwen" in provider || "alibaba" in provider -> "Q"
        "deepseek" in provider -> "D"
        "anthropic" in provider || "claude" in provider -> "A"
        "google" in provider || "gemini" in provider -> "G"
        "grok" in provider || "xai" in provider -> "X"
        "mistral" in provider -> "M"
        "kimi" in provider || "moonshot" in provider -> "K"
        "glm" in provider || "z.ai" in provider -> "Z"
        else -> agent.provider.firstOrNull()?.uppercase() ?: "AI"
    }
}

private fun providerLogoAsset(agent: WorkspaceAgent): String? {
    val provider = (agent.provider + " " + agent.modelMark + " " + agent.modelLabel).lowercase()
    return when {
        "groq" in provider -> "groq"
        "openai" in provider -> "openai"
        "qwen" in provider || "alibaba" in provider -> "qwen"
        "deepseek" in provider -> "deepseek"
        "anthropic" in provider || "claude" in provider -> "anthropic"
        "google" in provider || "gemini" in provider -> "google"
        "grok" in provider || "xai" in provider -> "x"
        "mistral" in provider -> "mistralai"
        "kimi" in provider -> "kimi"
        "moonshot" in provider -> "moonshotai"
        "perplexity" in provider -> "perplexity"
        "meta" in provider || "llama" in provider -> "meta"
        else -> null
    }
}

@Composable
private fun ProviderLogo(agent: WorkspaceAgent, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val asset = providerLogoAsset(agent)
    val logo = remember(asset) {
        asset?.let { name -> runCatching { SVG.getFromAsset(context.assets, "provider-logos/$name.svg") }.getOrNull() }
    }
    Box(modifier, contentAlignment = Alignment.Center) {
        if (logo != null) {
            androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                drawIntoCanvas { canvas ->
                    val native = canvas.nativeCanvas
                    val checkpoint = native.save()
                    logo.renderToCanvas(native, RectF(0f, 0f, size.width, size.height))
                    native.restoreToCount(checkpoint)
                }
            }
        } else {
            Text(providerGlyph(agent), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
private fun AgentCircleNetwork(
    team: List<WorkspaceAgent>,
    onAgentClick: (WorkspaceAgent) -> Unit,
    onManagerClick: () -> Unit,
    communicationFromKey: String? = null,
    communicationToKey: String? = null,
    workingAgentKey: String? = null,
    managerModelLabel: String = ""
) {
    val members = team.filter { it.key != "manager" }.take(8)
    val centerY = 170.dp
    val nodeWidth = 82.dp
    val nodeHeight = 76.dp
    val pulse = rememberInfiniteTransition(label = "ema-network-pulse")
    val glow by pulse.animateFloat(.35f, 1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "ema-network-glow")
    val transferProgress by pulse.animateFloat(0f, 1f, infiniteRepeatable(tween(1250), RepeatMode.Restart), label = "ema-message-transfer")
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF8E79B7).copy(alpha = .45f), RoundedCornerShape(22.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF171D29)),
        shape = RoundedCornerShape(22.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(7.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("شبکهٔ زندهٔ ایجنت‌ها", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Spacer(Modifier.weight(1f))
                Text("ارسال  ↔  دریافت", color = Color(0xFFCAB2F0), fontSize = 9.sp)
            }
            BoxWithConstraints(Modifier.fillMaxWidth().height(340.dp)) {
                val cx = maxWidth / 2f
                val rx = maxWidth * .345f
                val ry = 112.dp
                Canvas(Modifier.fillMaxSize()) {
                    val center = androidx.compose.ui.geometry.Offset(size.width / 2f, centerY.toPx())
                    val radiusX = rx.toPx()
                    val radiusY = ry.toPx()
                    val count = members.size.coerceAtLeast(1)
                    members.forEachIndexed { index, agent ->
                        val angle = (-90.0 + index * 360.0 / count) * Math.PI / 180.0
                        val endPoint = androidx.compose.ui.geometry.Offset(
                            center.x + kotlin.math.cos(angle).toFloat() * radiusX,
                            center.y + kotlin.math.sin(angle).toFloat() * radiusY
                        )
                        val active = agent.key == communicationFromKey || agent.key == communicationToKey || agent.key == workingAgentKey
                        val lineColor = if (active) Color(0xFFD6B5FF).copy(alpha = glow) else Color(0xFF8794AA).copy(alpha = .42f)
                        drawLine(lineColor, center, endPoint, strokeWidth = if (active) 2.dp.toPx() else 1.dp.toPx())
                        val dx = endPoint.x - center.x
                        val dy = endPoint.y - center.y
                        val length = kotlin.math.sqrt(dx * dx + dy * dy).coerceAtLeast(1f)
                        val ux = dx / length
                        val uy = dy / length
                        val arrow = 5.dp.toPx()
                        fun arrowHead(tip: androidx.compose.ui.geometry.Offset, direction: Float) {
                            val dirX = ux * direction
                            val dirY = uy * direction
                            val baseX = tip.x - dirX * arrow
                            val baseY = tip.y - dirY * arrow
                            val px = -dirY * arrow * .58f
                            val py = dirX * arrow * .58f
                            val path = Path().apply {
                                moveTo(tip.x, tip.y)
                                lineTo(baseX + px, baseY + py)
                                moveTo(tip.x, tip.y)
                                lineTo(baseX - px, baseY - py)
                            }
                            drawPath(path, lineColor, style = Stroke(1.5.dp.toPx()))
                        }
                        arrowHead(androidx.compose.ui.geometry.Offset(center.x + dx * .63f, center.y + dy * .63f), 1f)
                        arrowHead(androidx.compose.ui.geometry.Offset(center.x + dx * .42f, center.y + dy * .42f), -1f)
                        if (agent.key == communicationFromKey || agent.key == communicationToKey) {
                            val t = if (agent.key == communicationToKey) transferProgress else 1f - transferProgress
                            val packet = androidx.compose.ui.geometry.Offset(center.x + dx * t, center.y + dy * t)
                            drawCircle(Color(0xFFFFDFA1), 4.dp.toPx(), packet)
                            drawCircle(Color(0xFFFFDFA1).copy(alpha = .28f), 8.dp.toPx(), packet)
                        }
                    }
                    val fromIndex = members.indexOfFirst { it.key == communicationFromKey }
                    val toIndex = members.indexOfFirst { it.key == communicationToKey }
                    if (fromIndex >= 0 && toIndex >= 0 && fromIndex != toIndex) {
                        fun memberCenter(index: Int): androidx.compose.ui.geometry.Offset {
                            val angle = (-90.0 + index * 360.0 / members.size.coerceAtLeast(1)) * Math.PI / 180.0
                            return androidx.compose.ui.geometry.Offset(
                                center.x + kotlin.math.cos(angle).toFloat() * radiusX,
                                center.y + kotlin.math.sin(angle).toFloat() * radiusY
                            )
                        }
                        val fromPoint = memberCenter(fromIndex)
                        val toPoint = memberCenter(toIndex)
                        drawLine(Color(0xFFFFDFA1).copy(alpha = glow), fromPoint, toPoint, strokeWidth = 2.4.dp.toPx())
                        val packet = androidx.compose.ui.geometry.Offset(
                            fromPoint.x + (toPoint.x - fromPoint.x) * transferProgress,
                            fromPoint.y + (toPoint.y - fromPoint.y) * transferProgress
                        )
                        drawCircle(Color(0xFFFFDFA1), 4.dp.toPx(), packet)
                        drawCircle(Color(0xFFFFDFA1).copy(alpha = .28f), 8.dp.toPx(), packet)
                    }
                    drawCircle(Color(0xFFB89AE8).copy(alpha = .22f), 54.dp.toPx(), center)
                    drawCircle(Color(0xFFB89AE8).copy(alpha = .72f), 48.dp.toPx(), center, style = Stroke(1.3.dp.toPx()))
                }
                members.forEachIndexed { index, agent ->
                    val angle = (-90.0 + index * 360.0 / members.size.coerceAtLeast(1)) * Math.PI / 180.0
                    val x = cx + rx * kotlin.math.cos(angle).toFloat() - nodeWidth / 2f
                    val y = centerY + ry * kotlin.math.sin(angle).toFloat() - nodeHeight / 2f
                    val active = agent.key == workingAgentKey || agent.key == communicationFromKey || agent.key == communicationToKey
                    Surface(
                        modifier = Modifier.offset(x = x, y = y).size(nodeWidth, nodeHeight).clickable { onAgentClick(agent) },
                        color = if (active) Color(0xFF303047) else Color(0xE9212937),
                        shape = RoundedCornerShape(12.dp),
                        border = androidx.compose.foundation.BorderStroke(
                            if (active) 1.4.dp else .7.dp,
                            if (active) Color(0xFFD1B1FF).copy(alpha = glow) else Color(0xFF596477)
                        )
                    ) {
                        Column(
                            Modifier.fillMaxSize().padding(horizontal = 2.dp, vertical = 3.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.SpaceEvenly
                        ) {
                            Text(agent.name, color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                            Box(
                                Modifier.size(31.dp).clip(CircleShape)
                                    .background(Color.White)
                                    .border(1.dp, Color(0xFFC9B0F0).copy(alpha = .8f), CircleShape)
                                    .padding(3.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                ProviderLogo(agent, Modifier.fillMaxSize())
                            }
                            Text(agent.modelLabel, color = Color(0xFFD7C5F1), fontSize = 7.5.sp, maxLines = 1)
                        }
                    }
                }
                Box(
                    Modifier.offset(x = cx - 47.dp, y = centerY - 47.dp).size(94.dp)
                        .clip(CircleShape)
                        .clickable(onClick = onManagerClick)
                        .background(Brush.radialGradient(listOf(Color(0xFF58466F), Color(0xFF222535))))
                        .border(2.dp, Color(0xFFC3A5F0), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(1.dp)) {
                        Text("EMA", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
                        Text("مدیر", color = Color(0xFFE2D3F8), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        Text("تأیید نهایی", color = Color(0xFFC5B1E4), fontSize = 8.sp)
                        if (managerModelLabel.isNotBlank()) {
                            Text(managerModelLabel, color = Color(0xFFE7DDF5), fontSize = 6.5.sp, maxLines = 1)
                        }
                    }
                }
            }
            Text("برای دیدن یا تغییر مدل هر عضو، روی آیکون او بزن. خطوط دوطرفه، تبادل پیام با مدیر EMA را نشان می‌دهند.",
                color = WorkspaceMuted, fontSize = 8.sp, textAlign = TextAlign.Center, lineHeight = 12.sp)
        }
    }
}

@Composable
private fun AgentThinkingIndicator(taskStatus: String, eventCount: Int) {
    var visible by remember { mutableStateOf(false) }
    val pulse = rememberInfiniteTransition(label = "thinking-indicator")
    val dotAlpha by pulse.animateFloat(.25f, 1f, infiniteRepeatable(tween(650), RepeatMode.Reverse), label = "thinking-dot")
    LaunchedEffect(taskStatus, eventCount) {
        when (taskStatus) {
            "running" -> visible = true
            "succeeded", "completed", "failed" -> {
                visible = true
                delay(1800)
                visible = false
            }
            else -> visible = false
        }
    }
    AnimatedVisibility(visible = visible, enter = fadeIn(tween(180)), exit = fadeOut(tween(650))) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            color = Color(0xFF202633),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF8F7AB8).copy(alpha = .28f))
        ) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFFD4B7FF).copy(alpha = dotAlpha)))
                Spacer(Modifier.width(7.dp))
                Text(
                    if (taskStatus == "running") "ایجنت‌ها در حال فکر کردن و همکاری‌اند…" else "مرحلهٔ همکاری تمام شد",
                    color = Color(0xFFD9C9EF), fontSize = 9.sp
                )
            }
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

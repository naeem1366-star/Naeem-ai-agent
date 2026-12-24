package com.naeem.ai

import android.graphics.RectF
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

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
import androidx.compose.material.icons.filled.Delete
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.zIndex
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import com.caverock.androidsvg.SVG
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray

private val WorkspaceBg = Color(0xFF0A0A0A)
private val WorkspacePanel = Color(0xFF171717)
private val WorkspacePanelAlt = Color(0xFF242424)
private val WorkspaceGold = Color(0xFFB9B9B9)
private val WorkspacePurple = Color(0xFFB9B9B9)
private val WorkspaceMuted = Color(0xFFAFAFAF)
private val WorkspaceGreen = Color(0xFFC2C2C2)

private data class WorkspaceAgent(
    val key: String,
    val name: String,
    val role: String,
    val emoji: String,
    val capabilities: List<String>,
    val modelMark: String = "AUTO",
    val modelLabel: String = "انتخاب خودکار مدل",
    val modelId: String = "",
    val provider: String = "",
    val catalogModelId: String = "",
    val mediaModelLabel: String = "",
    val mediaProvider: String = ""
)

private fun buildWorkspaceTeam(goal: String): List<WorkspaceAgent> {
    val video = listOf("ویدیو", "ویدئو", "فیلم", "تبلیغ", "کلیپ", "video", "reel").any { goal.contains(it, true) }
    val design = listOf("طراحی", "تصویر", "لوگو", "گرافیک", "design", "image").any { goal.contains(it, true) }
    val manager = WorkspaceAgent(
        "manager", "مدیر پروژه", "هماهنگی، تقسیم وظایف و جمع‌بندی", "🧑🏻‍💼",
        listOf("برنامه‌ریزی", "تقسیم کار", "هماهنگی گفت‌وگو", "جمع‌بندی")
    )
    val researcher = WorkspaceAgent(
        "researcher", "پژوهشگر", "تحقیق و گردآوری شواهد", "🧑🏽‍🔬",
        listOf("جست‌وجوی وب", "بررسی منابع", "استخراج شواهد")
    )
    val specialist = if (video) WorkspaceAgent(
        "script", "سناریونویس", "طراحی روایت و ساختار ویدیو", "🧑🏻‍🎨",
        listOf("ایده‌پردازی", "سناریو", "ساختار صحنه‌ها")
    ) else if (design) WorkspaceAgent(
        "designer", "طراح تخصصی", "طراحی بصری و جزئیات اجرایی", "👩🏽‍🎨",
        listOf("ترکیب‌بندی", "رنگ و متریال", "جزئیات اجرایی")
    ) else WorkspaceAgent(
        "writer", "متخصص اجرا و نگارش", "تبدیل تحقیق به خروجی کاربردی", "🧑🏻‍💻",
        listOf("تحلیل", "نگارش", "ساختاردهی خروجی")
    )
    val critic = WorkspaceAgent(
        "critic", "منتقد مستقل", "نقد و یافتن تناقض‌ها", "🧑🏼‍🔬",
        listOf("نقد مستقل", "یافتن نقص‌ها", "ارزیابی شواهد")
    )
    val quality = WorkspaceAgent(
        "quality", "کنترل کیفیت و تحویل", "بازبینی نهایی و جمع‌بندی", "🧑🏼‍🔍",
        listOf("کنترل کیفیت", "بررسی کامل بودن", "تحویل نتیجه")
    )
    return if (video) listOf(manager, specialist.copy(
        key = "script", name = "سناریونویس", role = "طراحی روایت و ساختار ویدیو"
    ), WorkspaceAgent(
        "director", "کارگردان ویدیو", "تبدیل سناریو به دستور تولید", "🎬",
        listOf("استوری‌بورد", "طراحی نماها", "هماهنگی تولید"), "VIDEO", "موتور ویدیویی متناسب با پروژه"
    ), critic, quality)
    else listOf(manager, researcher, specialist, critic, quality)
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

    fun saveProject(taskId: String, title: String, type: String, goal: String) {
        prefs.edit()
            .putString("active_task_id", taskId)
            .putString("active_project_title", title)
            .putString("active_project_type", type)
            .putString("active_project_goal", goal)
            .apply()
    }

    fun readProject(): org.json.JSONObject? = runCatching {
        org.json.JSONObject().apply {
            put("taskId", prefs.getString("active_task_id", "").orEmpty())
            put("title", prefs.getString("active_project_title", "").orEmpty())
            put("type", prefs.getString("active_project_type", "").orEmpty())
            put("goal", prefs.getString("active_project_goal", "").orEmpty())
        }.takeIf { it.optString("title").isNotBlank() || it.optString("taskId").isNotBlank() }
    }.getOrNull()

    fun clearProject() {
        prefs.edit().remove("active_task_id").remove("active_project_title")
            .remove("active_project_type").remove("active_project_goal").apply()
    }

    fun videoJobId(taskId: String): String = prefs.getString("auto_video_job_$taskId", "").orEmpty()
    fun videoModelName(taskId: String): String = prefs.getString("auto_video_model_$taskId", "").orEmpty()
    fun videoSaved(taskId: String): Boolean = prefs.getBoolean("auto_video_saved_$taskId", false)

    fun saveVideoJob(taskId: String, jobId: String, modelName: String) {
        if (taskId.isBlank() || jobId.isBlank()) return
        prefs.edit()
            .putString("auto_video_job_$taskId", jobId)
            .putString("auto_video_model_$taskId", modelName)
            .apply()
    }

    fun markVideoSaved(taskId: String) {
        if (taskId.isNotBlank()) prefs.edit().putBoolean("auto_video_saved_$taskId", true).apply()
    }

    fun markCloudDelete(id: String) {
        if (id.isBlank()) return
        val ids = prefs.getStringSet("pending_cloud_memory_deletes", mutableSetOf<String>()).orEmpty().toMutableSet()
        ids.add(id)
        prefs.edit().putStringSet("pending_cloud_memory_deletes", ids).apply()
    }

    fun pendingCloudDeletes(): Set<String> =
        prefs.getStringSet("pending_cloud_memory_deletes", mutableSetOf<String>()).orEmpty().toSet()

    fun clearCloudDelete(id: String) {
        val ids = pendingCloudDeletes().toMutableSet()
        ids.remove(id)
        prefs.edit().putStringSet("pending_cloud_memory_deletes", ids).apply()
    }
}

private fun videoProviderLabel(modelName: String): String {
    val key = modelName.lowercase()
    return when {
        "veo" in key || "gemini" in key -> "Google"
        "sora" in key || "openai" in key -> "OpenAI"
        "seedance" in key || "dreamina" in key -> "ByteDance"
        "kling" in key -> "Kuaishou"
        "wan" in key -> "Alibaba"
        else -> "Gisoo"
    }
}

@Composable
fun EmaWorkspaceScreen(
    accessToken: String,
    accessTokenProvider: suspend () -> String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    onRequestLogin: () -> Unit,
    onVideoCreated: suspend (ByteArray, String, String) -> Unit = { _, _, _ -> }
) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val clipboardManager = LocalClipboardManager.current
    val memoryStore = remember(context) { WorkspaceMemoryStore(context) }
    val client = remember { AgentClient() }
    val memoryClient = remember { EmaMemoryClient() }
    val scope = rememberCoroutineScope()

    var wizardStep by remember { mutableIntStateOf(0) }
    val restoredProject = remember(memoryStore) { memoryStore.readProject() }
    var hasRestoredProject by remember { mutableStateOf(restoredProject != null) }
    var projectType by remember { mutableStateOf(restoredProject?.optString("type")?.takeIf { it.isNotBlank() } ?: "ساخت ویدیوی تبلیغاتی") }
    var projectTitle by remember { mutableStateOf(restoredProject?.optString("title").orEmpty()) }
    var projectGoal by remember { mutableStateOf(restoredProject?.optString("goal")?.takeIf { it.isNotBlank() } ?: "یک ویدیوی حرفه‌ای با متن و گویندگی فارسی بساز و فایل MP4 نهایی را تحویل بده.") }
    var outputType by remember { mutableStateOf("فایل نهایی و قابل دریافت") }
    var autonomy by remember { mutableStateOf("با تأیید من در مراحل حساس") }
    var team by remember { mutableStateOf(restoredProject?.let { buildWorkspaceTeam(it.optString("type") + " " + it.optString("goal")) }.orEmpty()) }
    var selectedAgent by remember { mutableStateOf<WorkspaceAgent?>(null) }
    val manualAgentRoles = remember { mutableStateMapOf<String, String>() }
    val manualAgentCapabilities = remember { mutableStateMapOf<String, List<String>>() }
    var expandedModelAgentKey by remember { mutableStateOf<String?>(null) }
    var agentRoleDraft by remember { mutableStateOf("") }
    var agentCapabilitiesDraft by remember { mutableStateOf("") }
    var selectedTab by remember { mutableStateOf(if (restoredProject != null) "office" else "setup") }
    var defaultAgentModelId by remember { mutableStateOf("") }
    var communicationMode by remember { mutableStateOf("roundtable") }
    var memoryItems by remember { mutableStateOf(memoryStore.read()) }
    val memoryCloudIds = remember { mutableStateMapOf<String, String>() }
    var memoryDraft by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var taskSaved by remember { mutableStateOf(false) }
    var showDeleteProjectDialog by remember { mutableStateOf(false) }
    var projectActionBusy by remember { mutableStateOf(false) }
    var autoVideoGenerationTaskId by remember { mutableStateOf("") }
    var autoVideoBusy by remember { mutableStateOf(false) }
    var autoVideoProgress by remember { mutableIntStateOf(0) }
    var availableModels by remember { mutableStateOf<List<EmaAgentModel>>(emptyList()) }
    var modelsLoading by remember { mutableStateOf(false) }
    var modelsError by remember { mutableStateOf("") }
    var activeTaskId by remember { mutableStateOf(restoredProject?.optString("taskId").orEmpty()) }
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

    fun startFreshWorkspace() {
        memoryStore.clearProject()
        hasRestoredProject = false
        projectType = "ساخت ویدیوی تبلیغاتی"
        projectTitle = ""
        projectGoal = "یک ویدیوی حرفه‌ای با متن و گویندگی فارسی بساز و فایل MP4 نهایی را تحویل بده."
        team = emptyList()
        selectedAgent = null
        activeTaskId = ""
        taskDetail = null
        activeAgentKey = null
        taskSaved = false
        error = ""
        notice = ""
        modelsError = ""
        selectedTab = "setup"
        wizardStep = 0
        memorySyncMessage = "پروژهٔ قبلی از این دستگاه پاک شد؛ می‌توانی از صفر شروع کنی."
    }

    val suggestedTeam = remember(projectGoal, projectType) { buildWorkspaceTeam("$projectType $projectGoal") }
    val assignedTeam = remember(suggestedTeam, availableModels, manualAgentRoles.toMap(), manualAgentCapabilities.toMap()) {
        fun score(model: EmaAgentModel, agentKey: String): Int {
            val id = (model.modelId + " " + model.name + " " + model.maker + " " + model.provider).lowercase()
            return when (agentKey) {
                "researcher" -> when { "perplexity" in id -> 0; "google" in id || "gemini" in id -> 1; "deepseek" in id -> 2; "claude" in id || "anthropic" in id -> 3; model.supportsReasoning -> 4; else -> 8 }
                "writer", "script" -> when { "claude" in id || "anthropic" in id -> 0; "openai" in id || "gpt" in id -> 1; "google" in id || "gemini" in id -> 2; "deepseek" in id -> 3; else -> 8 }
                "critic", "quality", "security", "revision", "editor" -> when { model.supportsReasoning && ("deepseek" in id || "claude" in id) -> 0; model.supportsReasoning -> 1; "deepseek" in id -> 2; "claude" in id || "anthropic" in id -> 3; else -> 8 }
                "designer", "director" -> when { "google" in id || "gemini" in id -> 0; "openai" in id || "gpt" in id -> 1; "claude" in id || "anthropic" in id -> 2; else -> 8 }
                "voice" -> when { "google" in id || "gemini" in id -> 0; "openai" in id || "gpt" in id -> 1; "claude" in id || "anthropic" in id -> 2; else -> 8 }
                else -> if (model.supportsReasoning) 0 else 5
            }
        }
        fun modelRank(model: EmaAgentModel): Int {
            val id = (model.modelId + " " + model.name).lowercase()
            var rank = if (model.supportsReasoning) 2 else 0
            if (listOf("opus", "gpt-6", "gpt-5", "o1", "o3", "o4", "gemini-pro", "gemini 2.5 pro", "grok-4", "deepseek-r1", "deepseek-r2", "reasoner", "thinking").any { it in id }) rank += 12
            if (listOf("sonnet", "gpt-4.1", "gemini-2.5", "grok-3", "deepseek-v3", "mistral-large", "qwen-max").any { it in id }) rank += 6
            if (listOf("flash", "mini", "haiku", "nano", "small", "lite", "instant").any { it in id }) rank -= 5
            return rank
        }
        val makerUse = mutableMapOf<String, Int>()
        suggestedTeam.map { agent ->
            if (agent.key == "manager") agent.copy(
                modelMark = "EMA", modelLabel = "انتخاب خودکار مدیر پروژه", modelId = "", provider = "EMA",
                role = manualAgentRoles[agent.key] ?: agent.role,
                capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
            ) else {
                val automaticPool = availableModels.filter { it.free }.distinctBy { it.id }
                val sortedPool = automaticPool.sortedWith(
                    compareBy<EmaAgentModel> { score(it, agent.key) }
                        .thenByDescending { modelRank(it) }
                )
                val chosen = sortedPool.firstOrNull { model ->
                    val maker = model.maker.ifBlank { model.provider }.lowercase()
                    (makerUse[maker] ?: 0) == 0
                } ?: sortedPool.firstOrNull()
                if (chosen == null) agent.copy(
                    modelMark = "AUTO", modelLabel = "مدل خودکار پس از اتصال",
                    role = manualAgentRoles[agent.key] ?: agent.role,
                    capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
                ) else {
                    val makerKey = chosen.maker.ifBlank { chosen.provider }.lowercase()
                    makerUse[makerKey] = (makerUse[makerKey] ?: 0) + 1
                    agent.copy(
                        modelMark = makerKey.take(12), modelLabel = chosen.name, modelId = chosen.modelId,
                        provider = chosen.provider, catalogModelId = chosen.id,
                        role = manualAgentRoles[agent.key] ?: agent.role,
                        capabilities = manualAgentCapabilities[agent.key] ?: agent.capabilities
                    )
                }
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

    suspend fun startWorkspaceMission() {
        if (accessToken.isBlank()) {
            onRequestLogin()
            return
        }
        if (activeTaskId.isNotBlank()) {
            selectedTab = "office"
            return
        }
        val effectiveGoal = projectGoal.ifBlank { projectTitle.ifBlank { projectType } }
        if (effectiveGoal.isBlank()) {
            error = "نام پروژه یا شرح کار را وارد کن."
            return
        }
        projectGoal = effectiveGoal
        busy = true
        error = ""
        notice = ""
        try {
            val token = accessTokenProvider().ifBlank { accessToken }
            if (token.isBlank()) throw IllegalStateException("نشست ورود معتبر نیست؛ دوباره وارد حساب شو.")
            // The server performs verified-free model selection and automatic failover.
            // A temporary client catalog outage must not block a valid project submission.
            team = assignedTeam
            val title = projectTitle.ifBlank { projectType }
            val result = client.createTask(token, title, "$projectType. $effectiveGoal", false, emptyMap(), "", "roundtable")
            activeTaskId = result.task.id
            memoryStore.saveProject(result.task.id, title, projectType, effectiveGoal)
            taskDetail = null
            activeAgentKey = null
            taskSaved = false
            selectedAgent = null
            wizardStep = 0
            selectedTab = "office"
            hasRestoredProject = true
            notice = "پنج همکار هوشمند مأموریت را به‌صورت خودکار شروع کردند. شناسه: ${result.task.id.take(8)}"
            val projectMemory = "پروژه: $title — هدف: $effectiveGoal — task_id: ${result.task.id}"
            memoryItems = memoryStore.add(projectMemory)
            runCatching { memoryClient.saveMemory(BuildConfig.CHAT_GATEWAY_URL, token, projectMemory, type = "project") }
        } catch (failure: Exception) {
            error = failure.message ?: "شروع مأموریت ناموفق بود."
        } finally {
            busy = false
        }
    }

    LaunchedEffect(accessToken) {
        refreshWorkspaceModels()
        val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
        if (token.isNotBlank()) {
            runCatching {
                memoryStore.pendingCloudDeletes().forEach { id ->
                    runCatching {
                        memoryClient.deleteMemory(BuildConfig.CHAT_GATEWAY_URL, token, id)
                        memoryStore.clearCloudDelete(id)
                    }
                }
                val cloud = memoryClient.listMemories(BuildConfig.CHAT_GATEWAY_URL, token)
                val pendingDeletes = memoryStore.pendingCloudDeletes()
                memoryCloudIds.clear()
                cloud.filterNot { it.id in pendingDeletes }.forEach { memoryCloudIds[it.content] = it.id }
                val cloudItems = cloud.filterNot { it.id in pendingDeletes }.map { it.content }
                val merged = (memoryStore.read() + cloudItems).distinct().takeLast(100)
                memoryItems = merged
                merged.forEach { item -> if (item !in memoryStore.read()) memoryStore.add(item) }
                memorySyncMessage = "حافظهٔ حساب همگام شد؛ موارد حذف‌شده دوباره برنمی‌گردند."
            }.onFailure { memorySyncMessage = "حافظهٔ محلی فعال است؛ همگام‌سازی ابری در دسترس نیست." }
        }
    }

    LaunchedEffect(availableModels) {
        val managerPool = availableModels.filter { it.free }
        val managerRank: (EmaAgentModel) -> Int = { model ->
            val id = (model.modelId + " " + model.name).lowercase()
            var rank = if (model.supportsReasoning) 2 else 0
            if (listOf("opus", "gpt-6", "gpt-5", "o1", "o3", "o4", "gemini-pro", "gemini 2.5 pro", "grok-4", "deepseek-r1", "deepseek-r2", "reasoner", "thinking").any { it in id }) rank += 12
            if (listOf("sonnet", "gpt-4.1", "gemini-2.5", "grok-3", "deepseek-v3", "mistral-large", "qwen-max").any { it in id }) rank += 6
            if (listOf("flash", "mini", "haiku", "nano", "small", "lite", "instant").any { it in id }) rank -= 5
            rank
        }
        val chosenManager = managerPool.sortedWith(
            compareByDescending<EmaAgentModel> { it.supportsReasoning }
                .thenByDescending { managerRank(it) }
        ).firstOrNull()
        defaultAgentModelId = chosenManager?.id.orEmpty()
    }

    LaunchedEffect(activeTaskId, accessToken, taskDetail?.task?.status) {
        if (activeTaskId.isBlank()) return@LaunchedEffect
        var completedDetail: EmaAgentTaskDetail? = null
        var sessionToken = accessToken
        while (true) {
            val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
            if (token.isBlank()) break
            sessionToken = token
            val detail = runCatching { client.loadTaskDetail(token, activeTaskId) }.getOrNull()
            if (detail != null) {
                taskDetail = detail
                activeAgentKey = if (detail.task.status == "running") {
                    detail.events.lastOrNull { it.type == "agent_started" || it.type == "agent_handoff" || it.type == "agent_message_sent" }
                        ?.let { it.toAgentKey.ifBlank { it.agentKey } }
                } else null
                if (detail.task.status == "awaiting_paid_quote") {
                    selectedTab = "result"
                    completedDetail = detail
                    break
                }
                if (detail.task.status == "succeeded" || detail.task.status == "completed" || detail.task.status == "failed") {
                    taskSaved = detail.task.status == "succeeded" || detail.task.status == "completed"
                    completedDetail = detail
                    break
                }
            }
            delay(2200)
        }

        val finished = completedDetail
        val taskText = projectGoal.lowercase()
        val videoProject = Regex("ویدیو|ویدئو|فیلم|کلیپ|video|reel").containsMatchIn((projectType + " " + projectGoal).lowercase())
        val explicitlyRequestsVideoFile = !Regex("فقط|صرفاً|تنها").containsMatchIn(taskText) &&
            Regex("بساز|تولید کن|تولیدش کن|فایل mp4|خروجی ویدیو|create|generate|render|make a video").containsMatchIn(taskText)
        val isVideoRequest = videoProject && explicitlyRequestsVideoFile
        if (finished != null &&
            finished.task.status in setOf("succeeded", "completed") &&
            isVideoRequest &&
            !memoryStore.videoSaved(activeTaskId) &&
            autoVideoGenerationTaskId != activeTaskId
        ) {
            autoVideoGenerationTaskId = activeTaskId
            autoVideoBusy = true
            autoVideoProgress = 0
            error = ""
            notice = "تیم سناریو را آماده کرد؛ در حال انتخاب خودکار بهترین مدل ویدیویی…"
            try {
                val directorOutput = finished.steps.firstOrNull { it.agentKey == "director" }?.output.orEmpty()
                val markerStart = directorOutput.indexOf("VIDEO_PROMPT_START")
                val markerEnd = if (markerStart >= 0) directorOutput.indexOf("VIDEO_PROMPT_END", markerStart) else -1
                val videoPrompt = if (markerStart >= 0 && markerEnd > markerStart) {
                    directorOutput.substring(markerStart + "VIDEO_PROMPT_START".length, markerEnd).trim()
                } else directorOutput.trim()
                require(videoPrompt.isNotBlank()) { "پرامپت نهایی ویدیو از کارگردان دریافت نشد." }

                val api = NetArzMediaGatewayClient(BuildConfig.CHAT_GATEWAY_URL, sessionToken)
                var jobId = memoryStore.videoJobId(activeTaskId)
                var modelName = memoryStore.videoModelName(activeTaskId)
                if (jobId.isBlank()) {
                    val pricedModels = api.videoModelCatalog().filter { model ->
                        model.id.startsWith("gisoo:") &&
                            (model.pricePerSecondCredits > 0.0 || model.pricePerMinuteCredits > 0.0 || model.pricePerRequestCredits > 0.0)
                    }
                    val selectedModel = pricedModels.maxByOrNull { model ->
                        val key = (model.name + " " + model.id).lowercase()
                        when {
                            key.contains("veo 3.1") || key.contains("veo3.1") || key.contains("veo-3.1") -> 100
                            key.contains("seedance 2.5") || key.contains("seedance25") -> 95
                            key.contains("kling 3") -> 90
                            key.contains("gemini omni") -> 88
                            key.contains("seedance 2") -> 85
                            key.contains("veo") -> 80
                            key.contains("sora") -> 78
                            key.contains("kling") -> 70
                            else -> 50
                        }
                    } ?: throw IllegalStateException("هیچ مدل ویدیویی پولی با قیمت معتبر در کاتالوگ زنده پیدا نشد.")
                    modelName = selectedModel.name
                    team = team.map { agent ->
                        if (agent.key == "director") agent.copy(mediaModelLabel = modelName, mediaProvider = videoProviderLabel(modelName)) else agent
                    }
                    val seconds = selectedModel.seconds.firstOrNull() ?: 4
                    val size = selectedModel.sizes.firstOrNull() ?: "720x1280"
                    val job = api.createVideo(selectedModel.id, videoPrompt.take(3900), seconds, size)
                    jobId = job.id
                    require(jobId.isNotBlank()) { "شناسه درخواست ساخت ویدیو از سرور دریافت نشد." }
                    memoryStore.saveVideoJob(activeTaskId, jobId, modelName)
                    notice = "ویدیو با مدل $modelName ثبت شد؛ در حال تولید…"
                } else {
                    modelName = modelName.ifBlank { "مدل ویدیویی EMA" }
                    team = team.map { agent ->
                        if (agent.key == "director") agent.copy(mediaModelLabel = modelName, mediaProvider = "Gisoo") else agent
                    }
                    notice = "در حال ادامه تولید ویدیوی ثبت‌شده با مدل $modelName…"
                }

                val videoBytes = api.waitForVideo(jobId) { progress ->
                    autoVideoProgress = progress.progress
                    notice = "در حال تولید ویدیو با $modelName… ${progress.progress}%"
                }
                onVideoCreated(videoBytes, videoPrompt.take(3900), modelName)
                memoryStore.markVideoSaved(activeTaskId)
                notice = "ویدیو با مدل $modelName ساخته و در گالری EMA ذخیره شد."
            } catch (failure: Exception) {
                error = failure.message ?: "تولید خودکار ویدیو ناموفق بود."
                notice = "ساخت متن و سناریو تمام شد؛ تولید فایل ویدیو نیاز به بررسی دارد."
            } finally {
                autoVideoBusy = false
            }
        }
    }

    LaunchedEffect(taskDetail?.task?.status, taskDetail?.finalOutput) {
        val status = taskDetail?.task?.status.orEmpty()
        if (status == "succeeded" || status == "completed" || status == "failed") {
            selectedTab = "result"
        }
    }

    LaunchedEffect(taskDetail?.steps) {
        val actualSteps = taskDetail?.steps.orEmpty()
        if (actualSteps.isNotEmpty() && team.isNotEmpty()) {
            team = team.map { agent ->
                val actual = actualSteps.firstOrNull { it.agentKey == agent.key }
                if (actual == null) agent else agent.copy(
                    modelMark = actual.maker.ifBlank { actual.provider }.ifBlank { agent.modelMark }.take(12),
                    modelLabel = actual.model.ifBlank { agent.modelLabel },
                    provider = actual.maker.ifBlank { actual.provider }.ifBlank { agent.provider }
                )
            }
        }
    }

    // Show server-assigned models as soon as the roundtable starts.
    LaunchedEffect(taskDetail?.events) {
        val started = taskDetail?.events.orEmpty().filter { it.type == "agent_started" && it.agentKey.isNotBlank() }.groupBy { it.agentKey }
        if (started.isNotEmpty() && team.isNotEmpty()) {
            team = team.map { agent ->
                val event = started[agent.key]?.lastOrNull()
                if (event == null) agent else agent.copy(
                    modelLabel = event.model.ifBlank { agent.modelLabel },
                    provider = event.maker.ifBlank { event.provider }.ifBlank { agent.provider },
                    modelMark = event.maker.ifBlank { event.provider }.ifBlank { agent.modelMark }.take(12)
                )
            }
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

    Box(Modifier.fillMaxSize().background(WorkspaceBg)) {
    Column(Modifier.fillMaxSize().imePadding()) {
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 10.dp).padding(bottom = 124.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            if (selectedTab == "setup" && team.isEmpty()) {
                Spacer(Modifier.width(48.dp))
            } else {
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.ArrowBack, contentDescription = if (isEnglish) "Back" else "بازگشت", tint = WorkspaceGold)
                }
            }
            Column(Modifier.weight(1f)) {
                Text("INTELLIGENCE", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, letterSpacing = 1.sp)
                Text("دفتر هوشمند و تیم پنج‌همکار", color = WorkspaceMuted, fontSize = 11.sp)
            }
            Surface(
                modifier = Modifier.clickable { selectedTab = "memory" },
                color = WorkspacePanelAlt, shape = RoundedCornerShape(14.dp)
            ) {
                Row(Modifier.padding(horizontal = 9.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Memory, null, tint = WorkspacePurple, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("حافظه", color = Color.White, fontSize = 11.sp)
                }
            }
        }

        if (selectedTab == "office") {
            WorkspaceSectionTitle("Intelligence", "پنج همکار هوشمند؛ جریان زندهٔ تبادل داده میان مدل‌ها.")
            EmaHtmlOffice(
                team = team.ifEmpty { assignedTeam },
                onAgentClick = { selectedAgent = it; agentRoleDraft = it.role; agentCapabilitiesDraft = it.capabilities.joinToString("\n") },
                activeAgentKey = activeAgentKey,
                taskStatus = taskDetail?.task?.status.orEmpty(),
                managerModelLabel = taskDetail?.steps?.firstOrNull { it.agentKey == "manager" }?.model
                    ?: availableModels.firstOrNull { it.id == defaultAgentModelId }?.name ?: "انتخاب خودکار",
                taskEvents = taskDetail?.events.orEmpty(),
                taskSteps = taskDetail?.steps.orEmpty()
            )

            Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("آماده‌سازی مأموریت", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text(
                        "پروژه: ${projectTitle.ifBlank { projectType }}\nهدف: ${projectGoal}",
                        color = WorkspaceMuted, fontSize = 10.sp, lineHeight = 15.sp
                    )
                    Text("این مأموریت فقط از مدل‌ها و مسیرهای رایگان استفاده می‌کند؛ هیچ کردیتی از کیف پول ایما کسر نمی‌شود.", color = WorkspaceGreen, fontSize = 10.sp)
                    if (notice.isNotBlank()) Text(notice, color = WorkspaceGreen, fontSize = 10.sp)
                    if (autoVideoBusy) {
                        Text("تولید خودکار ویدیو · $autoVideoProgress%", color = Color(0xFFD1D1D1), fontSize = 9.sp)
                        LinearProgressIndicator(
                            progress = { autoVideoProgress.coerceIn(0, 100) / 100f },
                            modifier = Modifier.fillMaxWidth(),
                            color = WorkspaceGold,
                            trackColor = Color(0xFF333333)
                        )
                    }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFB8B8B8), fontSize = 10.sp)
                    Button(
                        onClick = { scope.launch { startWorkspaceMission() } },
                        enabled = !busy && activeTaskId.isBlank() && team.isNotEmpty(),
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))
                    ) {
                        if (busy) CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color(0xFF191919))
                        else { Icon(Icons.Default.PlayArrow, null); Spacer(Modifier.width(7.dp)); Text(if (activeTaskId.isNotBlank()) "پنج همکار مشغول مأموریت‌اند" else "شروع کار گروه") }
                    }
                }
            }
        }

        AgentThinkingIndicator(
            taskStatus = taskDetail?.task?.status.orEmpty(),
            eventCount = taskDetail?.events?.size ?: 0
        )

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
                    if (debateError.isNotBlank()) Text(debateError, color = Color(0xFFB8B8B8), fontSize = 12.sp)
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
                        colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))
                    ) {
                        if (debateBusy) CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color(0xFF191919))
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
                        if (session.errorMessage.isNotBlank()) Text(session.errorMessage, color = Color(0xFFB8B8B8), fontSize = 11.sp)
                    }
                }
            }
            "result" -> {
                val finalText = taskDetail?.finalOutput.orEmpty()
                val resultError = taskDetail?.errorMessage.orEmpty()
                val taskStatus = taskDetail?.task?.status.orEmpty()
                val isComplete = taskStatus == "succeeded" || taskStatus == "completed" || finalText.isNotBlank()
                val isAwaitingPaidQuote = taskStatus == "awaiting_paid_quote"
                val isFailed = !isAwaitingPaidQuote && (taskStatus == "failed" || resultError.isNotBlank())
                Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    // Layered command-center header: visual depth without changing task data or status.
                    Box(
                        Modifier.fillMaxWidth()
                            .shadow(18.dp, RoundedCornerShape(28.dp))
                            .clip(RoundedCornerShape(28.dp))
                            .background(Brush.linearGradient(listOf(Color(0xFF272727), Color(0xFF181818), Color(0xFF151515))))
                            .border(1.dp, Brush.linearGradient(listOf(Color(0x66CBCBCB), Color(0x228A8A8A), Color(0x44727272))), RoundedCornerShape(28.dp))
                            .padding(18.dp)
                    ) {
                        Canvas(Modifier.matchParentSize()) {
                            drawCircle(Color(0x227E7E7E), radius = size.minDimension * 0.43f, center = androidx.compose.ui.geometry.Offset(size.width * 0.92f, size.height * 0.06f))
                            drawCircle(Color(0x1CACACAC), radius = size.minDimension * 0.30f, center = androidx.compose.ui.geometry.Offset(size.width * 0.08f, size.height * 0.96f))
                            drawCircle(Color(0x66B9B9B9), radius = size.minDimension * 0.19f, center = androidx.compose.ui.geometry.Offset(size.width * 0.83f, size.height * 0.18f), style = Stroke(width = 1.2.dp.toPx()))
                            drawCircle(Color(0x33FFFFFF), radius = size.minDimension * 0.25f, center = androidx.compose.ui.geometry.Offset(size.width * 0.83f, size.height * 0.18f), style = Stroke(width = 1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 7.dp.toPx()))))
                        }
                        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    Modifier.size(54.dp).shadow(12.dp, CircleShape).clip(CircleShape)
                                        .background(Brush.radialGradient(listOf(Color(0xFFE7E7E7), Color(0xFF919191), Color(0xFF474747)))),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFF131313), modifier = Modifier.size(27.dp))
                                }
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text("EMA · MISSION CONTROL", color = Color(0xFFCBCBCB), fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp)
                                    Text("مرکز فرماندهی مأموریت", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                                }
                                Box(
                                    Modifier.clip(RoundedCornerShape(50)).background(if (isComplete) Color(0x339B9B9B) else if (isFailed) Color(0x338E8E8E) else Color(0x33B9B9B9))
                                        .border(1.dp, if (isComplete) Color(0x77C2C2C2) else if (isFailed) Color(0x778E8E8E) else Color(0x77B9B9B9), RoundedCornerShape(50))
                                        .padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Text(if (isComplete) "تکمیل‌شده" else if (isAwaitingPaidQuote) "نیازمند برآورد هزینه" else if (isFailed) "نیازمند بررسی" else "در انتظار", color = if (isComplete) WorkspaceGreen else if (isFailed) Color(0xFFC4C4C4) else WorkspaceGold, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                            Text(projectTitle.ifBlank { projectType }.ifBlank { "مأموریت هوشمند ایما" }, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            Text("خروجی نهایی، گزارش مسیر اجرا و نتیجهٔ تیم ایجنت‌ها در یک فضای یکپارچه.", color = Color(0xFFBFBFBF), fontSize = 11.sp, lineHeight = 18.sp)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                listOf("تیم چندایجنتی", "گزارش اجرا", "خروجی مستقل").forEach { label ->
                                    Box(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(Color(0x22FFFFFF)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(12.dp)).padding(vertical = 9.dp), contentAlignment = Alignment.Center) {
                                        Text(label, color = Color(0xFFDCDCDC), fontSize = 9.sp, textAlign = TextAlign.Center)
                                    }
                                }
                            }
                        }
                    }

                    if (finalText.isBlank()) {
                        Box(
                            Modifier.fillMaxWidth().shadow(12.dp, RoundedCornerShape(22.dp)).clip(RoundedCornerShape(22.dp))
                                .background(Brush.linearGradient(listOf(Color(0xFF262626), Color(0xFF181818))))
                                .border(1.dp, Color(0x338E8E8E), RoundedCornerShape(22.dp)).padding(18.dp)
                        ) {
                            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Box(Modifier.size(76.dp).shadow(14.dp, CircleShape).clip(CircleShape).background(Brush.radialGradient(listOf(Color(0xFF525252), Color(0xFF272727), Color(0xFF171717)))), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Default.Memory, null, tint = Color(0xFFCBCBCB), modifier = Modifier.size(34.dp))
                                }
                                Text("خروجی نهایی هنوز آماده نیست", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                                Text("به‌محض ثبت نتیجهٔ معتبر از سوی تیم، گزارش نهایی اینجا نمایش داده می‌شود.", color = WorkspaceMuted, fontSize = 11.sp, lineHeight = 18.sp, textAlign = TextAlign.Center)
                            }
                        }
                    } else {
                        Card(
                            modifier = Modifier.fillMaxWidth().shadow(14.dp, RoundedCornerShape(22.dp)).border(1.dp, Color(0x44B5B5B5), RoundedCornerShape(22.dp)),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFF1C1C1C)), shape = RoundedCornerShape(22.dp)
                        ) {
                            Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                                Text("خروجی تأییدشدهٔ مأموریت", color = WorkspaceGreen, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Text(finalText, color = Color.White, fontSize = 12.sp, lineHeight = 20.sp)
                                OutlinedButton(onClick = { clipboardManager.setText(AnnotatedString(finalText)) }, modifier = Modifier.fillMaxWidth()) {
                                    Icon(Icons.Default.Storage, null); Spacer(Modifier.width(6.dp)); Text("کپی متن نتیجه")
                                }
                            }
                        }
                        taskDetail?.steps?.filter { it.output.isNotBlank() }?.forEach { step ->
                            Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth().border(1.dp, Color(0x228A8A8A), RoundedCornerShape(16.dp))) {
                                Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                    Text(step.title, color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                    Text(step.output, color = Color.White, fontSize = 11.sp, lineHeight = 18.sp)
                                    OutlinedButton(onClick = { clipboardManager.setText(AnnotatedString(step.output)) }, modifier = Modifier.fillMaxWidth()) {
                                        Icon(Icons.Default.Storage, null); Spacer(Modifier.width(5.dp)); Text("کپی خروجی این ایجنت")
                                    }
                                }
                            }
                        }
                        taskDetail?.sources?.takeIf { it.isNotEmpty() }?.let { sources ->
                            WorkspaceSectionTitle("منابع و مراجع", "منابع استفاده‌شده در تهیهٔ نتیجه")
                            sources.forEach { source ->
                                OutlinedButton(onClick = { uriHandler.openUri(source.url) }, modifier = Modifier.fillMaxWidth()) { Text(source.title, maxLines = 2) }
                            }
                        }
                    }

                    if (resultError.isNotBlank()) {
                        Box(
                            Modifier.fillMaxWidth().shadow(10.dp, RoundedCornerShape(20.dp)).clip(RoundedCornerShape(20.dp))
                                .background(Brush.linearGradient(listOf(Color(0xFF282828), Color(0xFF202020))))
                                .border(1.dp, Color(0x66A4A4A4), RoundedCornerShape(20.dp)).padding(15.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Warning, null, tint = Color(0xFFCDCDCD), modifier = Modifier.size(20.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("گزارش وضعیت مسیر اجرا", color = Color(0xFFD8D8D8), fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                }
                                Text(resultError, color = Color(0xFFDFDFDF), fontSize = 11.sp, lineHeight = 19.sp)
                                Text("هیچ وضعیت یا هزینه‌ای در این بخش حدس زده نمی‌شود؛ این پیام بر اساس گزارش واقعی سرور نمایش داده شده است.", color = Color(0xFFB1B1B1), fontSize = 9.sp, lineHeight = 15.sp)
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { selectedTab = "office" }, modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(18.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFD1D1D1))
                    ) { Text("بازگشت به دفتر ایجنت‌ها", fontWeight = FontWeight.Bold) }
                }
            }
            "memory" -> {
                WorkspaceSectionTitle("حافظهٔ دفتر کار", "اطلاعاتی که برای پروژه‌های بعدی نگه می‌داری")
                Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanel), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Text("حافظهٔ محلی این دستگاه", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        if (hasRestoredProject || projectTitle.isNotBlank() || activeTaskId.isNotBlank()) {
                            OutlinedButton(
                                onClick = { selectedTab = "office"; if (team.isEmpty()) team = buildWorkspaceTeam("$projectType $projectGoal") },
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (activeTaskId.isBlank()) "بازگشت به پروژهٔ آماده و شروع‌نشده" else "بازگشت به پروژه و ادامهٔ مأموریت") }
                        }
                        Text(memorySyncMessage.ifBlank { "یادداشت‌ها در دستگاه ذخیره می‌شوند و در صورت ورود به حساب، با حافظهٔ ابری همگام خواهند شد." }, color = WorkspaceMuted, fontSize = 11.sp)
                        OutlinedButton(
                            onClick = { startFreshWorkspace() },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFC7C7C7))
                        ) { Text("پاک‌سازی پروژه و خطاهای قبلی · شروع از صفر") }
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
                                                .onSuccess { cloudItem ->
                                                    memoryCloudIds[saved] = cloudItem.id
                                                    memorySyncMessage = "یادداشت در حافظهٔ حساب ذخیره شد."
                                                }
                                                .onFailure { memorySyncMessage = "یادداشت روی دستگاه ذخیره شد؛ همگام‌سازی ابری ناموفق بود." }
                                        }
                                    }
                                }
                            },
                            enabled = memoryDraft.isNotBlank(),
                            colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))
                        ) { Icon(Icons.Default.Storage, null); Spacer(Modifier.width(6.dp)); Text("ذخیره در حافظه") }
                        HorizontalDivider(color = Color(0x33545454))
                        if (memoryItems.isEmpty()) {
                            Text("هنوز یادداشتی ذخیره نشده است.", color = WorkspaceMuted, fontSize = 12.sp)
                        } else {
                            memoryItems.forEachIndexed { index, item ->
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Icon(Icons.Default.Memory, null, tint = WorkspacePurple, modifier = Modifier.size(17.dp))
                                    Text(item, color = Color.White, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                    TextButton(onClick = {
                                        val cloudId = memoryCloudIds[item]
                                        if (cloudId != null) memoryStore.markCloudDelete(cloudId)
                                        memoryItems = memoryStore.remove(index)
                                        memoryCloudIds.remove(item)
                                        scope.launch {
                                            val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
                                            if (cloudId != null && token.isNotBlank()) {
                                                runCatching {
                                                    memoryClient.deleteMemory(BuildConfig.CHAT_GATEWAY_URL, token, cloudId)
                                                    memoryStore.clearCloudDelete(cloudId)
                                                }.onSuccess {
                                                    memorySyncMessage = "یادداشت از حافظهٔ گوشی و حساب حذف شد."
                                                }.onFailure {
                                                    memorySyncMessage = "حذف برای همگام‌سازی بعدی ثبت شد؛ این یادداشت دوباره نمایش داده نمی‌شود."
                                                }
                                            } else if (cloudId != null) {
                                                memorySyncMessage = "حذف ثبت شد و هنگام اتصال بعدی از حافظهٔ ابری هم پاک می‌شود."
                                            }
                                        }
                                    }) { Text("حذف", color = Color(0xFFB8B8B8), fontSize = 11.sp) }
                                }
                            }
                        }
                    }
                }
            }
            "team" -> {
                WorkspaceSectionTitle("اعضای دفتر", "پنج همکار هوشمند با نقش‌های مکمل؛ هر پنج نفر در گفت‌وگو و اجرای مأموریت شرکت می‌کنند.")
                if (team.isEmpty()) {
                    EmptyWorkspaceCard("هنوز تیمی تشکیل نشده است", "یک پروژه تعریف کن تا EMA اعضای مناسب را پیشنهاد دهد.")
                    Button(onClick = { selectedTab = "office"; wizardStep = 0 }, colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))) {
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
                    WorkspaceSectionTitle("شروع مأموریت جدید", "دو مرحلهٔ کوتاه را کامل کن؛ سپس وارد دفتر زندهٔ ایجنت‌ها می‌شوی.")
                    Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt), shape = RoundedCornerShape(14.dp)) {
                        Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            Text("مرحله ${wizardStep + 1} از ۲", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            LinearProgressIndicator(
                                progress = { (wizardStep + 1) / 2f },
                                modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(8.dp)),
                                color = WorkspaceGold,
                                trackColor = Color(0xFF404040)
                            )
                        }
                    }
                    if (wizardStep == 0) {
                        Text("۱. نوع پروژه را انتخاب کن", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        listOf("ساخت ویدیوی تبلیغاتی", "تحقیق و آماده‌سازی مقاله", "طراحی و تولید تصویر", "ساخت وب‌سایت یا اپلیکیشن", "پروژه اختصاصی دیگر").forEach { option ->
                            WorkspaceChoice(option, projectType == option) {
                                projectType = option
                                projectGoal = when (option) {
                                    "ساخت ویدیوی تبلیغاتی" -> "یک ویدیوی حرفه‌ای با متن و گویندگی فارسی بساز و فایل MP4 نهایی را تحویل بده."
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
                            label = { Text("شرح کاری که باید انجام شود (اختیاری اگر نام پروژه را نوشته‌ای)") }, colors = workspaceFieldColors()
                        )

                        Card(colors = CardDefaults.cardColors(containerColor = WorkspacePanelAlt), shape = RoundedCornerShape(14.dp)) {
                            Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                Text("Intelligence · پنج همکار هوشمند", color = WorkspaceGold, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                Text("ایما برای هر نقش از مدل‌های رایگانِ تأییدشده استفاده می‌کند و اگر مدلی پاسخ ندهد، خودکار به مدل رایگان بعدی می‌رود. هیچ کردیتی از کیف پول ایما کسر نمی‌شود و مدل پولی جایگزین نخواهد شد.", color = WorkspaceMuted, fontSize = 10.sp, lineHeight = 16.sp)
                                Text("فقط هدف پروژه را توضیح بده؛ تیم پنج‌نفره خودش کار را آغاز و هماهنگ می‌کند.", color = WorkspaceGreen, fontSize = 10.sp)
                            }
                        }

                    }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFB8B8B8), fontSize = 12.sp)
                } else {
                    WorkspaceSectionTitle(projectTitle.ifBlank { projectType }, "تیم پنج‌نفرهٔ EMA · پنج نقش مکمل برای اجرای پروژه")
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
                                    when { taskStatus == "running" -> "در حال اجرا"; taskStatus == "succeeded" || taskStatus == "completed" -> "تکمیل‌شده"; taskStatus == "awaiting_paid_quote" -> "منتظر برآورد هزینه"; taskStatus == "failed" -> "دارای خطا"; busy -> "در حال ثبت"; else -> "آماده‌سازی" },
                                    color = if (taskStatus == "succeeded" || taskStatus == "completed") WorkspaceGreen else if (taskStatus == "failed") Color(0xFFB8B8B8) else WorkspaceGold,
                                    fontSize = 10.sp
                                )
                            }
                            Text(
                                when {
                                    busy -> "در حال ثبت مأموریت در سرور؛ هنوز اجرای مدل شروع نشده است."
                                    taskDetail?.task?.status == "running" -> "تیم در حال اجرای واقعی مراحل مأموریت است."
                                    (taskDetail?.task?.status == "succeeded" || taskDetail?.task?.status == "completed") -> "مأموریت با خروجی نهایی تکمیل شد."
                                    taskDetail?.task?.status == "awaiting_paid_quote" -> "مسیرهای رایگان پاسخ‌گو نبودند؛ هیچ کردیتی مصرف نشده و مأموریت تا مشخص‌شدن هزینه معتبر متوقف است."
                                    taskDetail?.task?.status == "failed" -> "اجرای مأموریت با خطا متوقف شد."
                                    taskSaved -> "مأموریت تکمیل شده است."
                                    else -> "در انتظار تعریف پروژه…"
                                },
                                color = WorkspaceMuted, fontSize = 12.sp
                            )
                            if (!taskDetail?.events.isNullOrEmpty() || !taskDetail?.steps.isNullOrEmpty()) {
                                Card(
                                    modifier = Modifier.fillMaxWidth().heightIn(max = 154.dp),
                                    colors = CardDefaults.cardColors(containerColor = Color(0xFF141414)),
                                    shape = RoundedCornerShape(11.dp)
                                ) {
                                    Column(
                                        Modifier.fillMaxWidth().heightIn(max = 154.dp).verticalScroll(rememberScrollState()).padding(8.dp),
                                        verticalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        Text("آخرین گفت‌وگوها و رویدادهای گروه · برای خواندن بیشتر اسکرول کن", color = WorkspaceGold, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                                        taskDetail?.events?.takeLast(30)?.forEach { event ->
                                            Text(
                                                "• " + event.message + listOf(event.provider, event.model).filter { it.isNotBlank() }.joinToString(" · ", prefix = if (event.provider.isNotBlank() || event.model.isNotBlank()) " — " else ""),
                                                color = WorkspaceMuted, fontSize = 9.sp, lineHeight = 13.sp
                                            )
                                        }
                                        taskDetail?.steps?.forEach { step ->
                                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(if (step.status == "succeeded" || step.status == "completed") Icons.Default.CheckCircle else Icons.Default.SmartToy, null, tint = if (step.status == "succeeded" || step.status == "completed") WorkspaceGreen else WorkspaceGold, modifier = Modifier.size(14.dp))
                                                Spacer(Modifier.width(5.dp))
                                                Column(Modifier.weight(1f)) {
                                                    Text(step.title, color = Color.White, fontSize = 10.sp)
                                                    Text(listOf(step.provider, step.model).filter { it.isNotBlank() }.joinToString(" · "), color = WorkspaceMuted, fontSize = 8.sp)
                                                }
                                                Text(when (step.status) { "succeeded", "completed" -> "تمام شد"; "running" -> "در حال اجرا"; "failed" -> "خطا"; else -> "در صف" }, color = WorkspaceMuted, fontSize = 8.sp)
                                            }
                                        }
                                    }
                                }
                            }
                            taskDetail?.finalOutput?.takeIf { it.isNotBlank() }?.let { output ->
                                HorizontalDivider(color = Color(0x33545454))
                                Text("خروجی نهایی", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Text(output, color = Color.White, fontSize = 12.sp)
                            }
                            taskDetail?.sources?.takeIf { it.isNotEmpty() }?.let { sources ->
                                HorizontalDivider(color = Color(0x33545454))
                                Text("منابع بررسی‌شده وب", color = WorkspaceGold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                sources.forEachIndexed { index, source ->
                                    Column(
                                        Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable { runCatching { uriHandler.openUri(source.url) } }.padding(vertical = 5.dp),
                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        Text("[${index + 1}] ${source.title}", color = Color(0xFFD1D1D1), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                        Text(source.url, color = WorkspaceMuted, fontSize = 9.sp, maxLines = 1)
                                    }
                                }
                            }
                            taskDetail?.errorMessage?.takeIf { it.isNotBlank() }?.let { Text(it, color = Color(0xFFB8B8B8), fontSize = 10.sp) }
                            taskDetail?.paidQuote?.takeIf { it.status == "pending" }?.let { quote ->
                                Card(
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = CardDefaults.cardColors(containerColor = Color(0xFF242424)),
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text("پیش‌فاکتور ادامه مأموریت", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                        Text("برآورد کل تیم در صورت نیاز به مسیر پولی: ${quote.estimatedCredits} کردیت", color = WorkspaceGold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                        Text("ابتدا مسیرهای رایگان دوباره امتحان می‌شوند؛ فقط مرحله‌ای که رایگان جواب ندهد از مسیر پولی استفاده می‌کند. هزینه واقعی بر اساس مصرف ثبت می‌شود.", color = WorkspaceMuted, fontSize = 10.sp)
                                        Button(
                                            onClick = {
                                                scope.launch {
                                                    projectActionBusy = true
                                                    error = ""
                                                    runCatching {
                                                        val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
                                                        client.approvePaidQuote(token, activeTaskId, quote.id)
                                                        taskDetail = client.loadTaskDetail(token, activeTaskId)
                                                        notice = "پیش‌فاکتور تأیید شد؛ اجرای رایگان در اولویت ادامه پیدا می‌کند."
                                                    }.onFailure { error = it.message ?: "تأیید پیش‌فاکتور انجام نشد." }
                                                    projectActionBusy = false
                                                }
                                            },
                                            enabled = !projectActionBusy,
                                            modifier = Modifier.fillMaxWidth(),
                                            colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF171717))
                                        ) {
                                            if (projectActionBusy) CircularProgressIndicator(Modifier.size(15.dp), strokeWidth = 2.dp)
                                            else Icon(Icons.Default.CheckCircle, null)
                                            Spacer(Modifier.width(6.dp))
                                            Text("تأیید هزینه و ادامه مأموریت")
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (activeTaskId.isNotBlank() || team.isNotEmpty()) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (activeTaskId.isNotBlank()) {
                            OutlinedButton(
                                onClick = {
                                    scope.launch {
                                        projectActionBusy = true
                                        error = ""
                                        runCatching {
                                            val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
                                            client.finishTask(token, activeTaskId)
                                            taskDetail = client.loadTaskDetail(token, activeTaskId)
                                            taskSaved = true
                                            notice = "پروژه با موفقیت پایان یافت."
                                        }.onFailure { error = it.message ?: "پایان پروژه انجام نشد." }
                                        projectActionBusy = false
                                    }
                                },
                                enabled = !projectActionBusy && taskDetail?.task?.status !in setOf("succeeded", "completed"),
                                modifier = Modifier.weight(1f)
                            ) {
                                if (projectActionBusy) CircularProgressIndicator(Modifier.size(15.dp), strokeWidth = 2.dp)
                                else Icon(Icons.Default.CheckCircle, null)
                                Spacer(Modifier.width(5.dp)); Text("پایان پروژه")
                            }
                            }
                            OutlinedButton(
                                onClick = { showDeleteProjectDialog = true },
                                enabled = !projectActionBusy,
                                modifier = Modifier.weight(1f),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFB8B8B8))
                            ) {
                                Icon(Icons.Default.Delete, null); Spacer(Modifier.width(5.dp)); Text("حذف پروژه")
                            }
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { selectedTab = "team" }, modifier = Modifier.weight(1f)) { Text("مشاهده اعضا") }
                        if (taskDetail?.task?.status == "succeeded" || taskDetail?.task?.status == "completed") {
                            Button(onClick = { selectedTab = "result" }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))) {
                                Icon(Icons.Default.CheckCircle, null); Spacer(Modifier.width(5.dp)); Text("نتیجه نهایی")
                            }
                        } else {
                            Button(onClick = { selectedTab = "memory" }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = WorkspacePurple)) {
                                Icon(Icons.Default.Memory, null); Spacer(Modifier.width(5.dp)); Text("حافظه پروژه")
                            }
                        }
                    }
                }
            }
        }
        }
        if (showDeleteProjectDialog) {
        AlertDialog(
            onDismissRequest = { if (!projectActionBusy) showDeleteProjectDialog = false },
            title = { Text("حذف کامل پروژه؟") },
            text = { Text("پروژه و سوابق مأموریت آن از حساب و این دستگاه حذف می‌شود. این کار قابل بازگشت نیست.") },
            confirmButton = {
                TextButton(
                    enabled = !projectActionBusy,
                    onClick = {
                        scope.launch {
                            projectActionBusy = true
                            error = ""
                            runCatching {
                                val token = runCatching { accessTokenProvider().ifBlank { accessToken } }.getOrDefault(accessToken)
                                if (activeTaskId.isNotBlank()) client.deleteTask(token, activeTaskId)
                                memoryStore.clearProject()
                                activeTaskId = ""
                                taskDetail = null
                                activeAgentKey = null
                                team = emptyList()
                                selectedAgent = null
                                taskSaved = false
                                projectTitle = ""
                                projectGoal = "یک ویدیوی حرفه‌ای با متن و گویندگی فارسی بساز و فایل MP4 نهایی را تحویل بده."
                                selectedTab = "setup"
                                wizardStep = 0
                                hasRestoredProject = false
                                notice = "پروژه حذف شد؛ می‌توانی از صفر شروع کنی."
                                showDeleteProjectDialog = false
                            }.onFailure { error = it.message ?: "حذف پروژه انجام نشد." }
                            projectActionBusy = false
                        }
                    }
                ) { Text("حذف دائمی", color = Color(0xFFA6A6A6)) }
            },
            dismissButton = { TextButton(onClick = { showDeleteProjectDialog = false }) { Text("انصراف") } }
        )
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
                                        if (wizardStep == 0) {
                                            error = ""
                                            wizardStep = 1
                                        } else if (projectGoal.isBlank() && projectTitle.isBlank() && projectType.isBlank()) {
                                            error = "نام پروژه یا شرح کار را وارد کن."
                                        } else {
                                            scope.launch { startWorkspaceMission() }
                                        }
                                    },
                                    enabled = !busy && (wizardStep == 0 || projectGoal.isNotBlank() || projectTitle.isNotBlank()),
                                    modifier = Modifier.weight(2f),
                                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceGold, contentColor = Color(0xFF191919))
                                ) {
                                    if (busy) CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color(0xFF191919))
                                    else {
                                        Icon(if (wizardStep == 1) Icons.Default.Groups else Icons.Default.PlayArrow, null)
                                        Spacer(Modifier.width(6.dp))
                                        Text(if (wizardStep == 1) "ثبت پروژه و شروع کار پنج همکار" else "مرحله بعد")
                                    }
                                }
                            }
                            }
        
        }
        Row(
            Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 8.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(Modifier.size(28.dp), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.SmartToy, null, tint = Color(0xFFE5E5E5), modifier = Modifier.size(25.dp))
                Text("+", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Black,
                    modifier = Modifier.align(Alignment.TopEnd).offset(x = 2.dp, y = (-2).dp))
                Text("+", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Black,
                    modifier = Modifier.align(Alignment.BottomEnd).offset(x = 3.dp, y = 2.dp))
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
                    HorizontalDivider(color = Color(0x33545454))
                    Text("مدل فعلی: ${agent.modelLabel}", color = WorkspaceMuted, fontSize = 11.sp)
                    Text("مدل: ${agent.modelLabel}", color = WorkspaceMuted, fontSize = 10.sp)
                    Text("مدل این عضو به‌صورت خودکار و بر اساس نقش و مدل‌های فعال حساب تعیین می‌شود.", color = WorkspaceMuted, fontSize = 10.sp)
                    Text("مدل فعلی: ${agent.modelLabel}", color = Color(0xFFCECECE), fontSize = 10.sp)

                }
            },
            confirmButton = { TextButton(onClick = { selectedAgent = null }) { Text("بستن", color = WorkspaceGold) } }
        )
    }

    }
}


@Composable
private fun WorkspaceTab(label: String, selected: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Surface(
        modifier = modifier.clickable(onClick = onClick),
        color = if (selected) Color(0xFF252525) else WorkspacePanel,
        shape = RoundedCornerShape(13.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) WorkspacePurple.copy(alpha = 0.7f) else Color(0x33545454))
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
        color = if (selected) Color(0xFF232323) else WorkspacePanel,
        shape = RoundedCornerShape(13.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) WorkspacePurple else Color(0x33545454))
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
                Modifier.size(34.dp).clip(CircleShape)
                    .background(Color(0xFF404040))
                    .border(1.dp, Color(0xFFAFAFAF).copy(alpha = .55f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                ProviderLogo(agent, Modifier.fillMaxSize().padding(5.dp))
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(agent.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Text(agent.role, color = WorkspaceMuted, fontSize = 10.sp)
                Text(agent.capabilities.take(3).joinToString(" · "), color = WorkspaceMuted, fontSize = 9.sp)
                Text("مدل: " + agent.modelLabel, color = Color(0xFFCECECE), fontSize = 9.sp, maxLines = 1)
                Text("مدل: " + agent.modelLabel, color = WorkspaceMuted, fontSize = 8.sp, maxLines = 1)
            }
            Surface(color = Color(0xFF272727), shape = RoundedCornerShape(8.dp)) {
                Text(agent.modelMark, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp), color = WorkspacePurple, fontSize = 8.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

private fun providerGlyph(agent: WorkspaceAgent): String {
    val provider = (agent.provider + " " + agent.modelMark + " " + agent.modelLabel + " " + agent.modelId).lowercase()
    return when {
        "openai" in provider || "gpt" in provider -> "◎"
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

private fun providerLogoName(agent: WorkspaceAgent): String? {
    val provider = (agent.provider + " " + agent.modelMark + " " + agent.modelLabel + " " + agent.modelId).lowercase()
    return when {
        "groq" in provider -> "groq"
        "openai" in provider || "gpt" in provider -> "openai"
        "qwen" in provider || "alibaba" in provider -> "qwen"
        "deepseek" in provider -> "deepseek"
        "anthropic" in provider || "claude" in provider -> "anthropic"
        "google" in provider || "gemini" in provider -> "google"
        "grok" in provider || "xai" in provider -> "ema"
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
    val asset = providerLogoName(agent)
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

private fun providerLogoAsset(agent: WorkspaceAgent): String {
    val value = (agent.provider + " " + agent.modelMark + " " + agent.modelLabel + " " + agent.modelId).lowercase()
    return when {
        "anthropic" in value || "claude" in value -> "provider-logos/anthropic.svg"
        "openai" in value || "gpt" in value -> "provider-logos/openai.svg"
        "google" in value || "gemini" in value -> "provider-logos/google.svg"
        "deepseek" in value -> "provider-logos/deepseek.svg"
        "qwen" in value || "alibaba" in value -> "provider-logos/qwen.svg"
        "groq" in value -> "provider-logos/groq.svg"
        "kimi" in value || "moonshot" in value -> "provider-logos/moonshotai.svg"
        "mistral" in value -> "provider-logos/mistralai.svg"
        "perplexity" in value -> "provider-logos/perplexity.svg"
        "meta" in value || "llama" in value -> "provider-logos/meta.svg"
        "grok" in value || "xai" in value -> "provider-logos/ema.svg"
        else -> ""
    }
}

@Composable
private fun EmaHtmlOffice(
    team: List<WorkspaceAgent>,
    onAgentClick: (WorkspaceAgent) -> Unit,
    activeAgentKey: String?,
    taskStatus: String,
    managerModelLabel: String,
    taskEvents: List<EmaAgentEvent>,
    taskSteps: List<EmaAgentStep>
) {
    val latestTeam by rememberUpdatedState(team)
    val latestCallback by rememberUpdatedState(onAgentClick)
    var officeHeight by remember { mutableStateOf(380) }
    val colors = listOf("#a5a5a5", "#999999", "#939393", "#afafaf", "#a2a2a2", "#a1a1a1", "#909090", "#b8b8b8")
    val workingStepKeys = remember(taskSteps) {
        taskSteps.filter { it.status.lowercase() in setOf("running", "working", "in_progress", "in-progress") }
            .map { it.agentKey }.filter { it.isNotBlank() }.toSet()
    }
    val activeEventAgent = remember(taskEvents) {
        taskEvents.lastOrNull { it.type in setOf("agent_started", "agent_handoff") }
            ?.let { it.toAgentKey.ifBlank { it.agentKey } }.orEmpty()
    }
    val safeLinks = remember(taskEvents, team) {
        val known = team.map { it.key }.toSet()
        JSONArray().apply {
            taskEvents.filter { it.type in setOf("agent_handoff", "agent_message_sent") }.forEach { event ->
                val from = event.fromAgentKey
                val to = event.toAgentKey.ifBlank { event.agentKey }
                if (from in known && to in known && from != to) {
                    put(org.json.JSONObject().put("from", from).put("to", to).put("active", true))
                }
            }
        }.toString().replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    }
    val payload = remember(team, activeAgentKey, taskStatus, managerModelLabel, workingStepKeys, activeEventAgent) {
        JSONArray().apply {
            team.forEachIndexed { index, agent ->
                val isManager = agent.key == "manager"
                val isActive = if (isManager) taskStatus == "running" || taskStatus == "queued"
                    else agent.key in workingStepKeys || agent.key == activeEventAgent
                val capabilities = JSONArray().apply { agent.capabilities.forEach { put(it) } }
                put(
                    org.json.JSONObject()
                        .put("id", agent.key)
                        .put("key", agent.key)
                        .put("name", agent.name)
                        .put("role", agent.role)
                        .put("modelLabel", if (isManager) managerModelLabel.ifBlank { agent.modelLabel } else agent.modelLabel)
                        .put("modelId", agent.modelId)
                        .put("provider", agent.provider)
                        .put("providerLogo", providerLogoAsset(agent))
                        .put("task", if (isManager) "هماهنگی، تقسیم وظایف و جمع‌بندی خروجی اعضای تیم" else agent.capabilities.joinToString("، "))
                        .put("capabilities", capabilities)
                        .put("status", if (isActive) "working" else "idle")
                        .put("active", isActive)
                        .put("progress", if (isActive) 48 else 0)
                        .put("color", if (isManager) "#c1c1c1" else colors[(index - 1).coerceIn(0, colors.lastIndex)])
                )
            }
        }.toString()
    }
    val safePayload = remember(payload) {
        payload.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    }

    AndroidView(
        modifier = Modifier.fillMaxWidth().height(officeHeight.dp),
        factory = { context ->
            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = true
                settings.allowContentAccess = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                setBackgroundColor(android.graphics.Color.TRANSPARENT)
                val hostWebView = this
                addJavascriptInterface(object {
                    @JavascriptInterface
                    fun selectAgent(key: String) {
                        hostWebView.post {
                            latestTeam.firstOrNull { it.key == key }?.let(latestCallback)
                        }
                    }
                    @JavascriptInterface
                    fun setOfficeHeight(height: Int) {
                        hostWebView.post {
                            officeHeight = height.coerceIn(360, 1800)
                        }
                    }
                }, "EmaBridge")
                webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView, url: String?) {
                        (view.tag as? Pair<*, *>)?.let { cached ->
                            val data = cached.first as? String ?: return@let
                            val links = cached.second as? String ?: "[]"
                            view.evaluateJavascript(
                                "window.EMA_AGENTS = $data; (function(){var p=$data;var links=$links;if(window.NaeemOffice&&document.getElementById('naeem-office')){if(!window.emaOfficeInstance){window.emaOfficeInstance=window.NaeemOffice.mount(document.getElementById('naeem-office'),{agents:p,links:links,onSelect:function(a){if(window.EmaBridge){window.EmaBridge.selectAgent(a.id);}}});}else{window.emaOfficeInstance.update({agents:p,links:links});}}else if(typeof window.emaSetAgents==='function'){window.emaSetAgents(p);}p.forEach(function(a){if(!a.providerLogo)return;var label=Array.prototype.find.call(document.querySelectorAll('.nof-label[data-nof-id]'),function(x){return x.getAttribute('data-nof-id')===a.id;});if(label&&!label.querySelector('.nof-provider-logo')){var img=document.createElement('img');img.className='nof-provider-logo';img.alt='';img.src='file:///android_asset/'+a.providerLogo;img.style.cssText='width:17px;height:17px;object-fit:contain;flex:none;margin-inline-start:3px;';label.appendChild(img);}});})();",
                                null
                            )
                        }
                    }
                }
                // Load the original file as an Android asset. Do not decode/re-encode it
                // through a UTF-8 String: the supplied source contains legacy byte sequences.
                // Direct file loading lets WebView honor the document's own charset and parse
                // its <style>/<script> blocks instead of accidentally treating source text as HTML data.
                setTag(Pair(safePayload, safeLinks))
                loadUrl("file:///android_asset/ema_agents_office.html")
            }
        },
        update = { webView ->
            webView.tag = Pair(safePayload, safeLinks)
            webView.evaluateJavascript(
                "window.EMA_AGENTS = $safePayload; (function(){var p=$safePayload;var links=$safeLinks;if(window.NaeemOffice&&document.getElementById('naeem-office')){if(!window.emaOfficeInstance){window.emaOfficeInstance=window.NaeemOffice.mount(document.getElementById('naeem-office'),{agents:p,links:links,onSelect:function(a){if(window.EmaBridge){window.EmaBridge.selectAgent(a.id);}}});}else{window.emaOfficeInstance.update({agents:p,links:links});}}else if(typeof window.emaSetAgents==='function'){window.emaSetAgents(p);}p.forEach(function(a){if(!a.providerLogo)return;var label=Array.prototype.find.call(document.querySelectorAll('.nof-label[data-nof-id]'),function(x){return x.getAttribute('data-nof-id')===a.id;});if(label&&!label.querySelector('.nof-provider-logo')){var img=document.createElement('img');img.className='nof-provider-logo';img.alt='';img.src='file:///android_asset/'+a.providerLogo;img.style.cssText='width:17px;height:17px;object-fit:contain;flex:none;margin-inline-start:3px;';label.appendChild(img);}});})();",
                null
            )
        }
    )
}


@Composable
private fun CompactWorkspaceAgentCard(
    agent: WorkspaceAgent,
    models: List<EmaAgentModel>,
    chosenModel: EmaAgentModel?,
    isManual: Boolean,
    modifier: Modifier = Modifier,
    onAuto: () -> Unit,
    onChoose: (EmaAgentModel) -> Unit
) {
    var expanded by remember(agent.key) { mutableStateOf(false) }
    Card(
        modifier = modifier.heightIn(min = 98.dp),
        colors = CardDefaults.cardColors(containerColor = WorkspacePanel),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 3.dp, vertical = 5.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Box(Modifier.size(23.dp).clip(CircleShape).background(Color.White).padding(4.dp), contentAlignment = Alignment.Center) {
                ProviderLogo(agent, Modifier.fillMaxSize())
            }
            Text(agent.name, color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold, maxLines = 1, textAlign = TextAlign.Center)
            Text(chosenModel?.name ?: "مدل انتخاب نشده", color = Color(0xFFCECECE), fontSize = 7.sp, maxLines = 2, lineHeight = 8.sp, textAlign = TextAlign.Center, minLines = 2)
            Text(
                when {
                    chosenModel == null -> "هزینه نامشخص"
                    chosenModel.free -> "رایگان"
                    chosenModel.estimatedCredits > 0L -> "${chosenModel.estimatedCredits * 4} کردیت"
                    else -> "قیمت نامشخص"
                },
                color = if (chosenModel?.free == true) WorkspaceGreen else WorkspaceMuted,
                fontSize = 7.sp,
                maxLines = 1
            )
            Box {
                OutlinedButton(
                    onClick = { expanded = true },
                    modifier = Modifier.fillMaxWidth().height(27.dp),
                    contentPadding = PaddingValues(horizontal = 2.dp, vertical = 0.dp)
                ) { Text(if (isManual) "دستی" else "خودکار", fontSize = 8.sp, maxLines = 1) }
                DropdownMenu(
                    expanded = expanded,
                    onDismissRequest = { expanded = false },
                    modifier = Modifier.heightIn(max = 340.dp).background(WorkspacePanel)
                ) {
                    DropdownMenuItem(
                        text = { Text("انتخاب خودکار", color = Color.White, fontSize = 11.sp) },
                        onClick = { onAuto(); expanded = false }
                    )
                    models.forEach { model ->
                        DropdownMenuItem(
                            text = {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Box(Modifier.size(22.dp).clip(CircleShape).background(Color.White).padding(3.dp), contentAlignment = Alignment.Center) {
                                        ProviderLogo(
                                            agent.copy(key = "model-picker", modelMark = model.maker, modelLabel = model.name, modelId = model.modelId, provider = model.provider),
                                            Modifier.fillMaxSize()
                                        )
                                    }
                                    Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                        Text(model.name, color = Color.White, fontSize = 10.sp)
                                        Text(if (model.free) "رایگان" else if (model.estimatedCredits > 0L) "${model.estimatedCredits * 4} کردیت" else "قیمت نامشخص", color = WorkspaceMuted, fontSize = 8.sp)
                                    }
                                }
                            },
                            onClick = { onChoose(model); expanded = false }
                        )
                    }
                }
            }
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
    val pulse = rememberInfiniteTransition(label = "ema-office-pulse")
    val glow by pulse.animateFloat(.35f, 1f, infiniteRepeatable(tween(1000), RepeatMode.Reverse), label = "ema-office-glow")
    val transferProgress by pulse.animateFloat(0f, 1f, infiniteRepeatable(tween(1450), RepeatMode.Restart), label = "ema-office-transfer")
    val slots = listOf(0 to 0, 1 to 0, 2 to 0, 0 to 1, 2 to 1, 0 to 2, 1 to 2, 2 to 2)
    Card(
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF9C9C9C).copy(alpha = .52f), RoundedCornerShape(22.dp)),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF131313)),
        shape = RoundedCornerShape(22.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(8.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                    Text("دفتر کار سه‌بعدی ایجنت‌ها", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    Text("هر ایجنت پشت میز اختصاصی خودش", color = WorkspaceMuted, fontSize = 8.sp)
                }
                Spacer(Modifier.weight(1f))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFFBEBEBE)))
                    Text("اتصال زنده", color = Color(0xFFBCBCBC), fontSize = 8.sp)
                }
            }
            BoxWithConstraints(Modifier.fillMaxWidth().height(390.dp)) {
                val cellWidth = maxWidth / 3f
                val nodeWidth = cellWidth - 4.dp
                val nodeHeight = 118.dp
                val rowGap = 9.dp
                val rowStep = nodeHeight + rowGap
                val centerX = maxWidth / 2f
                val centerY = 195.dp
                Canvas(Modifier.fillMaxSize()) {
                    val w = size.width
                    val h = size.height
                    drawRect(Brush.verticalGradient(listOf(Color(0xFF1C1C1C), Color(0xFF111111), Color(0xFF1A1A1A))))
                    val floor = Path().apply {
                        moveTo(w * .03f, h * .30f)
                        lineTo(w * .97f, h * .30f)
                        lineTo(w, h)
                        lineTo(0f, h)
                        close()
                    }
                    drawPath(floor, Color(0xFF272727).copy(alpha = .78f))
                    val horizonY = h * .30f
                    for (i in 0..8) {
                        val bottomX = w * i / 8f
                        drawLine(Color(0xFF878787).copy(alpha = .13f), androidx.compose.ui.geometry.Offset(w * .5f, horizonY), androidx.compose.ui.geometry.Offset(bottomX, h), 1.dp.toPx())
                    }
                    for (i in 1..5) {
                        val y = horizonY + (h - horizonY) * i / 6f
                        drawLine(Color(0xFF878787).copy(alpha = .12f), androidx.compose.ui.geometry.Offset(0f, y), androidx.compose.ui.geometry.Offset(w, y), 1.dp.toPx())
                    }
                    val hub = androidx.compose.ui.geometry.Offset(centerX.toPx(), centerY.toPx())
                    members.forEachIndexed { index, agent ->
                        val (col, row) = slots[index]
                        val target = androidx.compose.ui.geometry.Offset(
                            (cellWidth * col + cellWidth / 2f).toPx(),
                            (8.dp + rowStep * row + nodeHeight / 2f).toPx()
                        )
                        val active = agent.key == communicationFromKey || agent.key == communicationToKey || agent.key == workingAgentKey
                        val line = if (active) Color(0xFFDBDBDB).copy(alpha = glow) else Color(0xFFA8A8A8).copy(alpha = .23f)
                        drawLine(line, hub, target, strokeWidth = if (active) 2.dp.toPx() else 1.dp.toPx())
                        if (agent.key == communicationFromKey || agent.key == communicationToKey) {
                            val t = if (agent.key == communicationToKey) transferProgress else 1f - transferProgress
                            val packet = androidx.compose.ui.geometry.Offset(
                                hub.x + (target.x - hub.x) * t,
                                hub.y + (target.y - hub.y) * t
                            )
                            drawCircle(Color(0xFFE4E4E4), 4.dp.toPx(), packet)
                            drawCircle(Color(0xFFE4E4E4).copy(alpha = .25f), 9.dp.toPx(), packet)
                        }
                        // Isometric workstation: tabletop, front fascia, legs, monitor and chair.
                        val dx = target.x
                        val dy = target.y
                        val desk = Path().apply {
                            moveTo(dx - 31.dp.toPx(), dy + 17.dp.toPx())
                            lineTo(dx, dy + 3.dp.toPx())
                            lineTo(dx + 31.dp.toPx(), dy + 17.dp.toPx())
                            lineTo(dx, dy + 32.dp.toPx())
                            close()
                        }
                        drawPath(desk, Color(0xFF626262).copy(alpha = .74f))
                        drawLine(Color(0xFFA8A8A8).copy(alpha = .65f), androidx.compose.ui.geometry.Offset(dx - 31.dp.toPx(), dy + 17.dp.toPx()), androidx.compose.ui.geometry.Offset(dx, dy + 32.dp.toPx()), 1.dp.toPx())
                        drawLine(Color(0xFFA8A8A8).copy(alpha = .65f), androidx.compose.ui.geometry.Offset(dx, dy + 32.dp.toPx()), androidx.compose.ui.geometry.Offset(dx + 31.dp.toPx(), dy + 17.dp.toPx()), 1.dp.toPx())
                        drawLine(Color(0xFF787878), androidx.compose.ui.geometry.Offset(dx - 18.dp.toPx(), dy + 26.dp.toPx()), androidx.compose.ui.geometry.Offset(dx - 18.dp.toPx(), dy + 40.dp.toPx()), 2.dp.toPx())
                        drawLine(Color(0xFF787878), androidx.compose.ui.geometry.Offset(dx + 18.dp.toPx(), dy + 26.dp.toPx()), androidx.compose.ui.geometry.Offset(dx + 18.dp.toPx(), dy + 40.dp.toPx()), 2.dp.toPx())
                        val screenColor = if (active) Color(0xFFA9A9A9).copy(alpha = .9f) else Color(0xFF4D4D4D)
                        drawRoundRect(screenColor.copy(alpha = if (active) .25f else .18f), androidx.compose.ui.geometry.Offset(dx - 15.dp.toPx(), dy - 31.dp.toPx()), androidx.compose.ui.geometry.Size(30.dp.toPx(), 23.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(3.dp.toPx()))
                        drawRoundRect(if (active) Color(0xFFDBDBDB).copy(alpha = glow) else Color(0xFF7E7E7E).copy(alpha = .8f), androidx.compose.ui.geometry.Offset(dx - 13.dp.toPx(), dy - 29.dp.toPx()), androidx.compose.ui.geometry.Size(26.dp.toPx(), 19.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(2.dp.toPx()), style = Stroke(1.dp.toPx()))
                        drawLine(Color(0xFF9B9B9B), androidx.compose.ui.geometry.Offset(dx, dy - 8.dp.toPx()), androidx.compose.ui.geometry.Offset(dx, dy - 1.dp.toPx()), 2.dp.toPx())
                        drawCircle(Color(0xFF767676), 8.dp.toPx(), androidx.compose.ui.geometry.Offset(dx, dy + 46.dp.toPx()))
                        if (active) drawCircle(Color(0xFFDBDBDB).copy(alpha = .18f * glow), 23.dp.toPx(), target)
                    }
                    // Central coordinator station and the illuminated shared work surface.
                    drawCircle(Color(0xFFDBDBDB).copy(alpha = .10f), 45.dp.toPx(), hub)
                    drawCircle(Color(0xFFBEBEBE).copy(alpha = .75f), 39.dp.toPx(), hub, style = Stroke(1.3.dp.toPx()))
                    val hubDesk = Path().apply {
                        moveTo(hub.x - 39.dp.toPx(), hub.y + 7.dp.toPx())
                        lineTo(hub.x, hub.y - 12.dp.toPx())
                        lineTo(hub.x + 39.dp.toPx(), hub.y + 7.dp.toPx())
                        lineTo(hub.x, hub.y + 27.dp.toPx())
                        close()
                    }
                    drawPath(hubDesk, Color(0xFF737373).copy(alpha = .45f))
                }
                members.forEachIndexed { index, agent ->
                    val (col, row) = slots[index]
                    val active = agent.key == workingAgentKey || agent.key == communicationFromKey || agent.key == communicationToKey
                    AgentDeskStation(
                        agent = agent,
                        active = active,
                        glow = glow,
                        modifier = Modifier.offset(x = cellWidth * col + 2.dp, y = 8.dp + rowStep * row)
                            .width(nodeWidth).height(nodeHeight),
                        onClick = { onAgentClick(agent) }
                    )
                }
                Surface(
                    modifier = Modifier.offset(x = centerX - 49.dp, y = centerY - 49.dp).size(98.dp, 98.dp)
                        .clickable(onClick = onManagerClick),
                    color = Color(0xF01B1B1B),
                    shape = RoundedCornerShape(18.dp),
                    border = androidx.compose.foundation.BorderStroke(1.8.dp, Color(0xFFC6C6C6).copy(alpha = glow))
                ) {
                    Column(Modifier.fillMaxSize().padding(5.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                        Text("EMA", color = Color(0xFFE4E4E4), fontSize = 21.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
                        Text("هماهنگ‌کننده", color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold)
                        Text("مدیر پروژه", color = Color(0xFFC7C7C7), fontSize = 7.sp)
                        if (managerModelLabel.isNotBlank()) Text(managerModelLabel, color = Color(0xFFBCBCBC), fontSize = 6.sp, maxLines = 1)
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                Text("مانیتور ایجنت فعال روشن می‌شود؛ خطوط نورانی، رفت‌وبرگشت پیام‌ها را نشان می‌دهند.", color = WorkspaceMuted, fontSize = 8.sp, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
private fun AgentDeskStation(
    agent: WorkspaceAgent,
    active: Boolean,
    glow: Float,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        modifier = modifier.clickable(onClick = onClick),
        color = Color(0xD9191919),
        shape = RoundedCornerShape(13.dp),
        border = androidx.compose.foundation.BorderStroke(
            if (active) 1.4.dp else .7.dp,
            if (active) Color(0xFFDBDBDB).copy(alpha = glow) else Color(0x66666666)
        ),
        shadowElevation = if (active) 8.dp else 2.dp
    ) {
        Box(Modifier.fillMaxSize()) {
            Canvas(Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height
                val top = Path().apply {
                    moveTo(w * .13f, h * .70f)
                    lineTo(w * .50f, h * .56f)
                    lineTo(w * .87f, h * .70f)
                    lineTo(w * .50f, h * .86f)
                    close()
                }
                drawPath(top, Color(0xFF6B6B6B).copy(alpha = .8f))
                drawLine(Color(0xFFB5B5B5).copy(alpha = .75f), androidx.compose.ui.geometry.Offset(w * .13f, h * .70f), androidx.compose.ui.geometry.Offset(w * .50f, h * .86f), 1.dp.toPx())
                drawLine(Color(0xFFB5B5B5).copy(alpha = .75f), androidx.compose.ui.geometry.Offset(w * .50f, h * .86f), androidx.compose.ui.geometry.Offset(w * .87f, h * .70f), 1.dp.toPx())
                drawLine(Color(0xFF979797), androidx.compose.ui.geometry.Offset(w * .29f, h * .77f), androidx.compose.ui.geometry.Offset(w * .29f, h * .92f), 2.dp.toPx())
                drawLine(Color(0xFF979797), androidx.compose.ui.geometry.Offset(w * .71f, h * .77f), androidx.compose.ui.geometry.Offset(w * .71f, h * .92f), 2.dp.toPx())
                val screen = if (active) Color(0xFFDBDBDB).copy(alpha = .32f) else Color(0xFF404040)
                drawRoundRect(screen, androidx.compose.ui.geometry.Offset(w * .34f, h * .05f), androidx.compose.ui.geometry.Size(w * .32f, h * .25f), androidx.compose.ui.geometry.CornerRadius(4.dp.toPx()))
                drawRoundRect(if (active) Color(0xFFDBDBDB).copy(alpha = glow) else Color(0xFF838383), androidx.compose.ui.geometry.Offset(w * .34f, h * .05f), androidx.compose.ui.geometry.Size(w * .32f, h * .25f), androidx.compose.ui.geometry.CornerRadius(4.dp.toPx()), style = Stroke(1.dp.toPx()))
                drawLine(Color(0xFF9B9B9B), androidx.compose.ui.geometry.Offset(w * .50f, h * .30f), androidx.compose.ui.geometry.Offset(w * .50f, h * .39f), 2.dp.toPx())
                if (active) drawCircle(Color(0xFFDBDBDB).copy(alpha = .15f * glow), w * .28f, androidx.compose.ui.geometry.Offset(w * .5f, h * .18f))
            }
            Column(
                Modifier.fillMaxWidth().padding(top = 5.dp, start = 2.dp, end = 2.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(1.dp)
            ) {
                Box(Modifier.size(25.dp).clip(CircleShape).background(Color.White).padding(2.dp), contentAlignment = Alignment.Center) {
                    ProviderLogo(agent, Modifier.fillMaxSize())
                }
                Text(agent.name, color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold, maxLines = 1, textAlign = TextAlign.Center)
                Text(agent.modelLabel, color = Color(0xFFD9D9D9), fontSize = 7.sp, maxLines = 2, lineHeight = 8.sp, textAlign = TextAlign.Center, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                if (agent.mediaModelLabel.isNotBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                        Box(Modifier.size(11.dp).clip(CircleShape).background(Color.White).padding(1.dp), contentAlignment = Alignment.Center) {
                            ProviderLogo(agent.copy(modelMark = agent.mediaProvider, modelLabel = agent.mediaModelLabel, provider = agent.mediaProvider), Modifier.fillMaxSize())
                        }
                        Spacer(Modifier.width(2.dp))
                        Text("ویدیو · " + agent.mediaModelLabel, color = Color(0xFFD1D1D1), fontSize = 5.5.sp, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                    }
                }
                Text(if (active) "در حال کار" else "آماده‌به‌کار", color = if (active) Color(0xFFDBDBDB) else WorkspaceMuted, fontSize = 6.5.sp)
            }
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
            "queued", "running" -> visible = true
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
            color = Color(0xFF262626),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF838383).copy(alpha = .28f))
        ) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFFC2C2C2).copy(alpha = dotAlpha)))
                Spacer(Modifier.width(7.dp))
                Text(
                    if (taskStatus == "running" || taskStatus == "queued") "در حال فکر کردن… ایجنت‌ها مشغول همکاری‌اند" else "مرحلهٔ همکاری تمام شد",
                    color = Color(0xFFCFCFCF), fontSize = 9.sp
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
    unfocusedBorderColor = Color(0x66656565),
    focusedLabelColor = WorkspacePurple,
    unfocusedLabelColor = WorkspaceMuted,
    cursorColor = WorkspaceGold
)

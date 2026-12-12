package com.naeem.ai

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.os.Bundle
import android.media.MediaPlayer
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.animation.core.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Collections
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.CompletableDeferred
import java.io.File

private fun isImageGenerationRequest(text: String): Boolean {
    val normalized = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    val imageWords = "(?:تصویر|عکس|عکسی|image|picture|photo)"
    val generationVerbs = "(?:بساز|بسازید|تولید\\s*کن|ایجاد\\s*کن|خلق\\s*کن|generate|create|make)"
    return Regex("$imageWords.{0,45}$generationVerbs|$generationVerbs.{0,35}$imageWords")
        .containsMatchIn(normalized)
}

data class ChatMessage(val text: String, val fromUser: Boolean, val image: androidx.compose.ui.graphics.ImageBitmap? = null)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        val store = SecureConfigStore(this)
        setContent { NaeemApp(store) }
    }
}

private val Ink = Color(0xFF101114)
private val Panel = Color(0xFF1B1D22)
private val Gold = Color(0xFFD1B078)
private val Muted = Color(0xFF9A9DA6)


@Composable
private fun HomeShortcut(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, accent: Color, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Card(modifier = modifier.height(112.dp).clickable { onClick() }, shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFF202329)), elevation = CardDefaults.cardElevation(defaultElevation = 3.dp)) {
        Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(accent.copy(alpha = 0.19f), Color(0xFF202329)))).padding(13.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Box(Modifier.size(36.dp).background(accent.copy(alpha = 0.18f), RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                    Icon(icon, null, tint = accent, modifier = Modifier.size(21.dp))
                }
                Text(title, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)
                Text(subtitle, color = Color(0xFFADB3BA), style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NaeemApp(store: SecureConfigStore) {
    val context = LocalContext.current
    var showSettings by remember { mutableStateOf(false) }
    var baseUrl by remember { mutableStateOf(store.baseUrl()) }
    var model by remember { mutableStateOf(store.model()) }
    var modelCapabilitiesText by remember { mutableStateOf("") }
    var capabilityChecking by remember { mutableStateOf(false) }
    var apiKey by remember { mutableStateOf(store.apiKey()) }
    var imageModel by remember { mutableStateOf(store.imageModel()) }
    var selectedImageBase64 by remember { mutableStateOf<String?>(null) }
    var selectedImage by remember { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
    var showAttachMenu by remember { mutableStateOf(false) }
    var imageMode by remember { mutableStateOf(false) }
    var prompt by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var listening by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var modelPickerOpen by remember { mutableStateOf(false) }
    var modelPickerLoading by remember { mutableStateOf(false) }
    var modelPickerError by remember { mutableStateOf("") }
    var modelPickerTitle by remember { mutableStateOf("انتخاب مدل") }
    var modelPickerOptions by remember { mutableStateOf<List<EmaModelOption>>(emptyList()) }
    var modelPickerConfirmed by remember { mutableStateOf(false) }
    var selectedTaskModel by remember { mutableStateOf<EmaModelOption?>(null) }
    var paidModelPending by remember { mutableStateOf<EmaModelOption?>(null) }
    var selectedTaskType by remember { mutableStateOf("chat") }
    var authSession by remember { mutableStateOf<SupabaseSession?>(null) }
    var authDisplayName by remember { mutableStateOf("") }
    var showAuthDialog by remember { mutableStateOf(false) }
    var authEmail by remember { mutableStateOf("") }
    var authPassword by remember { mutableStateOf("") }
    var authBusy by remember { mutableStateOf(false) }
    var authMessage by remember { mutableStateOf("") }
    val conversationStore = remember { ConversationStore(context) }
    var conversationId by remember { mutableStateOf(conversationStore.conversationId()) }
    val conversationSyncClient = remember { ConversationSyncClient() }
    val messages = remember { mutableStateListOf<ChatMessage>().apply { addAll(conversationStore.load().map { ChatMessage(it.text, it.fromUser) }) } }
    val dataStore = remember { AssistantDataStore(context) }
    val deepSearchClient = remember { DeepSearchClient() }
    var memories by remember { mutableStateOf(dataStore.memories()) }
    var albumImages by remember { mutableStateOf(dataStore.images()) }
    val ledgerStore = remember { LedgerStore(context) }
    var ledgerEntries by remember { mutableStateOf(ledgerStore.entries()) }
    var showFinance by remember { mutableStateOf(false) }
    var showHub by remember { mutableStateOf(false) }
    var showHealth by remember { mutableStateOf(false) }
    var showGames by remember { mutableStateOf(false) }
    var showDiscover by remember { mutableStateOf(false) }
    var showMusic by remember { mutableStateOf(false) }
    var showMemory by remember { mutableStateOf(false) }
    var showAlbum by remember { mutableStateOf(false) }
    var memoryDraft by remember { mutableStateOf("") }
    var searchMode by remember { mutableStateOf(false) }
    var speechPaused by remember { mutableStateOf(false) }
    var speechJob by remember { mutableStateOf<Job?>(null) }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()
    val client = remember { ChatClient() }
    val authClient = remember { SupabaseAuthClient(context) }
    val imageClient = remember { ImageGenerationClient() }
    val modelCapabilityClient = remember { ModelCapabilityClient() }
    LaunchedEffect(Unit) {
        val restored = authClient.restoreSession()
        authSession = restored
        if (restored != null) {
            authDisplayName = client.loadDisplayName(restored.accessToken)
            runCatching {
                val cloud = conversationSyncClient.loadRecent(restored.accessToken, limit = 5)
                val matching = cloud.firstOrNull { it.id == conversationId }
                if (messages.any { it.fromUser }) {
                    if (matching != null) {
                        val cloudMessages = conversationSyncClient.restoreMessages(matching)
                        if (cloudMessages.size > messages.size) {
                            messages.clear()
                            messages.addAll(cloudMessages)
                        } else {
                            conversationSyncClient.save(restored.accessToken, restored.userId, conversationId, messages.toList())
                        }
                    } else {
                        conversationSyncClient.save(restored.accessToken, restored.userId, conversationId, messages.toList())
                    }
                } else if (cloud.isNotEmpty()) {
                    val latest = cloud.first()
                    conversationId = latest.id
                    conversationStore.setConversationId(latest.id)
                    messages.clear()
                    messages.addAll(conversationSyncClient.restoreMessages(latest))
                }
            }.onFailure { error = "همگام‌سازی تاریخچه انجام نشد: ${it.message}" }
        }
    }
    fun attachBitmap(source: Bitmap) {
        try {
            val scale = minOf(1f, 1280f / maxOf(source.width, source.height).toFloat())
            val resized = if (scale < 1f) Bitmap.createScaledBitmap(source, (source.width * scale).toInt(), (source.height * scale).toInt(), true) else source
            val output = ByteArrayOutputStream()
            resized.compress(Bitmap.CompressFormat.JPEG, 82, output)
            selectedImageBase64 = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
            selectedImage = resized.asImageBitmap()
            imageMode = false
            error = ""
        } catch (e: Exception) {
            selectedImageBase64 = null
            selectedImage = null
            error = e.message ?: "خطا در آماده‌سازی تصویر"
        }
    }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            try {
                val bitmap = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
                    ?: throw IllegalStateException("خواندن تصویر انتخاب‌شده ممکن نشد.")
                attachBitmap(bitmap)
            } catch (e: Exception) {
                error = e.message ?: "خطا در خواندن تصویر از گالری"
            }
        }
    }
    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap ->
        if (bitmap != null) attachBitmap(bitmap)
        else error = "تصویری از دوربین دریافت نشد؛ دوباره تلاش کن."
    }
    val audioClient = remember { AudioSpeechClient() }
    var mediaPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var speechPlaying by remember { mutableStateOf(false) }
    var conversationMode by remember { mutableStateOf(false) }
    val currentConversationMode by rememberUpdatedState(conversationMode)
    var startVoiceCapture by remember { mutableStateOf<(() -> Unit)?>(null) }

    fun stopSpeech() {
        speechJob?.cancel()
        speechJob = null
        mediaPlayer?.runCatching { stop() }
        mediaPlayer?.runCatching { release() }
        mediaPlayer = null
        speechPlaying = false
        speechPaused = false
    }

    fun playAnswer(text: String, continueListening: Boolean = false) {
        stopSpeech()
        speechJob = scope.launch {
            speechPlaying = true
            speechPaused = false
            try {
                val textChunks = audioClient.splitText(text)
                for (textChunk in textChunks) {
                    if (!isActive) break
                    val audioBytes = audioClient.synthesize(baseUrl, apiKey, textChunk)
                    val generatedFile = File(context.cacheDir, "naeem_tts_${System.currentTimeMillis()}.mp3")
                    generatedFile.writeBytes(audioBytes)
                    val player = MediaPlayer()
                    mediaPlayer = player
                    suspendCancellableCoroutine<Unit> { continuation ->
                        player.setDataSource(generatedFile.absolutePath)
                        player.setOnCompletionListener { completed ->
                            if (mediaPlayer === completed) mediaPlayer = null
                            completed.release()
                            generatedFile.delete()
                            if (continuation.isActive) continuation.resume(Unit)
                        }
                        player.setOnErrorListener { failed, _, _ ->
                            if (mediaPlayer === failed) mediaPlayer = null
                            failed.release()
                            generatedFile.delete()
                            if (continuation.isActive) continuation.resumeWithException(IllegalStateException("پخش یکی از بخش‌های صدای فارسی ناموفق بود."))
                            true
                        }
                        player.setOnPreparedListener { prepared -> if (continuation.isActive) prepared.start() }
                        continuation.invokeOnCancellation {
                            runCatching { player.release() }
                            generatedFile.delete()
                            if (mediaPlayer === player) mediaPlayer = null
                        }
                        player.prepareAsync()
                    }
                }
                if (continueListening && currentConversationMode && !busy) startVoiceCapture?.invoke()
            } catch (e: Exception) {
                if (isActive) error = e.message ?: "ساخت یا پخش صدای فارسی ناموفق بود."
            } finally {
                mediaPlayer?.runCatching { release() }
                mediaPlayer = null
                speechPlaying = false
                speechPaused = false
                speechJob = null
            }
        }
    }

    fun pauseOrResumeSpeech() {
        val player = mediaPlayer ?: return
        runCatching {
            if (speechPaused) { player.start(); speechPaused = false }
            else if (player.isPlaying) { player.pause(); speechPaused = true }
        }
    }


    fun recordFinanceCommand(question: String): String? {
        val transaction = LedgerStore.parseVoiceCommand(question) ?: return null
        ledgerStore.add(transaction.amountToman, transaction.category, transaction.note, transaction.isIncome)
        ledgerEntries = ledgerStore.entries()
        val formatted = java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(transaction.amountToman)
        return if (transaction.isIncome) "درآمد $formatted تومان ثبت شد؛ دسته‌بندی: ${transaction.category}."
        else "هزینهٔ $formatted تومان ثبت شد؛ دسته‌بندی: ${transaction.category}."
    }

    val speechLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        listening = false
        val spoken = result.data?.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS)
            ?.firstOrNull().orEmpty()
        if (spoken.isNotBlank()) {
            prompt = spoken
            val question = spoken.trim()
            prompt = ""
            messages.add(ChatMessage(question, true))
            busy = true
            error = ""
            scope.launch {
                try {
                    val financeReply = recordFinanceCommand(question)
                    if (financeReply != null) {
                        messages.add(ChatMessage(financeReply, false))
                        playAnswer(financeReply, continueListening = true)
                        return@launch
                    }
                    val session = authSession ?: authClient.restoreSession()
                    if (session == null) {
                        showAuthDialog = true
                        error = "برای گفت‌وگوی رایگان وارد حساب EMA شو یا ورود مهمان را انتخاب کن."
                        return@launch
                    }
                    authSession = session
                    val answer = client.sendFreeEma(session.accessToken, question)
                    messages.add(ChatMessage(answer, false))
                    playAnswer(answer, continueListening = true)
                } catch (e: Exception) {
                    error = e.message ?: "خطای نامشخص"
                } finally { busy = false }
            }
        }
    }

    fun launchSpeechRecognizer() {
        listening = true
        val intent = Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
            putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fa-IR")
            putExtra(android.speech.RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false)
            putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, "صحبت کن؛ بعد از تشخیص، پیام خودکار ارسال می‌شود.")
        }
        try { speechLauncher.launch(intent) }
        catch (_: Exception) { listening = false; error = "سرویس تشخیص گفتار روی گوشی در دسترس نیست." }
    }
    val microphonePermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) launchSpeechRecognizer()
        else { listening = false; error = "برای ارسال پیام صوتی، اجازهٔ میکروفون را فعال کن." }
    }
    val beginListening = remember(speechLauncher) {
        {
            if (context.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                launchSpeechRecognizer()
            } else {
                microphonePermissionLauncher.launch(android.Manifest.permission.RECORD_AUDIO)
            }
        }
    }
    SideEffect { startVoiceCapture = beginListening }

    fun startNewChat() {
        if (busy) return
        val previousMessages = messages.toList()
        val previousId = conversationId
        scope.launch {
            if (previousMessages.any { it.fromUser }) {
                val session = authSession ?: authClient.restoreSession()
                if (session == null) {
                    error = "برای حفظ گفت‌وگوی قبلی، ابتدا وارد حساب EMA شو و دوباره گفت‌وگوی تازه را بزن."
                    return@launch
                }
                val saved = runCatching {
                    conversationSyncClient.save(session.accessToken, session.userId, previousId, previousMessages)
                }
                if (saved.isFailure) {
                    error = "گفت‌وگوی قبلی ذخیره نشد؛ برای جلوگیری از گم‌شدن تاریخچه، چت تازه باز نشد: ${saved.exceptionOrNull()?.message}"
                    return@launch
                }
            }
            val nextId = java.util.UUID.randomUUID().toString()
            conversationId = nextId
            conversationStore.setConversationId(nextId)
            messages.clear()
            conversationStore.clear()
            error = ""
        }
    }

    fun sendMessage(speakAnswer: Boolean = false) {
        val question = prompt.trim()
        val imageToSend = selectedImageBase64
        val imagePreview = selectedImage
        if ((question.isBlank() && imageToSend.isNullOrBlank()) || busy) return
        val normalizedQuestion = question.lowercase().replace('ي', 'ی').replace('ك', 'ک')
        val isReferenceEdit = imageToSend != null && Regex("(?:ادیت|ویرایش|تغییر|اصلاح|بازساز|بساز|نور|روشن|تیره|پس.?زمینه|لباس|موها|حذف|اضافه|سافت.?لایت|soft\\s*light|edit|retouch|modify|change|transform|recreate|relight|replace|remove|add)").containsMatchIn(normalizedQuestion)
        val taskType = when {
            imageToSend != null && isReferenceEdit -> "image_edit"
            imageToSend != null -> "image_analysis"
            imageMode || isImageGenerationRequest(question) -> "image_generate"
            else -> "chat"
        }
        if (!modelPickerConfirmed) {
            selectedTaskType = taskType
            modelPickerTitle = when (taskType) {
                "image_edit" -> "انتخاب مدل ویرایش عکس"
                "image_analysis" -> "انتخاب مدل تحلیل تصویر"
                "image_generate" -> "انتخاب مدل ساخت تصویر"
                else -> "انتخاب مدل گفت‌وگو"
            }
            modelPickerOptions = if (taskType == "chat") listOf(EmaModelOption("auto", "چت رایگان ایما", "auto", true)) else emptyList()
            modelPickerError = ""
            modelPickerLoading = true
            modelPickerOpen = true
            scope.launch {
                try {
                    val session = authSession ?: authClient.restoreSession()
                    if (session == null) {
                        showAuthDialog = true
                        throw IllegalStateException("برای دریافت فهرست مدل‌ها ابتدا وارد حساب EMA شو.")
                    }
                    authSession = session
                    val catalogType = if (taskType == "image_analysis") "chat" else if (taskType == "image_edit" || taskType == "image_generate") "image" else "chat"
                    val fetched = client.loadGisooModels(session.accessToken, catalogType)
                    val usable = fetched.filter { option ->
                        val priceExists = option.pricing.length() > 0
                        val caps = option.capabilities
                        when (taskType) {
                            "image_analysis" -> priceExists && (caps.optBoolean("vision") || caps.optBoolean("image_input") || caps.optBoolean("input_image") || caps.optBoolean("image"))
                            "image_edit" -> priceExists && (caps.optBoolean("image_input") || caps.optBoolean("input_image") || caps.optBoolean("reference_images") || caps.optBoolean("supports_reference_images") ||
                                option.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"))
                            "image_generate" -> priceExists
                            else -> priceExists
                        }
                    }
                    modelPickerOptions = modelPickerOptions + usable
                    if (modelPickerOptions.isEmpty()) {
                        modelPickerError = when (taskType) {
                            "image_analysis" -> "در حال حاضر هیچ مدل بیناییِ قابل‌استفاده‌ای در فهرست EMA نیست؛ درخواست ارسال نمی‌شود و هزینه‌ای کسر نخواهد شد."
                            "image_edit" -> "مدل دارای قابلیت دریافت عکس مرجع پیدا نشد؛ برای جلوگیری از خطا و هزینه نامعلوم، تصویر ارسال نشد."
                            "image_generate" -> "مدل فعال ساخت تصویر در فهرست گیسو پیدا نشد."
                            else -> "مدل فعالی پیدا نشد."
                        }
                    }
                } catch (e: Exception) {
                    modelPickerError = e.message ?: "دریافت فهرست مدل‌ها ناموفق بود."
                } finally {
                    modelPickerLoading = false
                }
            }
            return
        }
        modelPickerConfirmed = false
        val chosenModel = selectedTaskModel ?: EmaModelOption("auto", "چت رایگان ایما", "auto", true)
        val finalQuestion = question.ifBlank { "این تصویر را با جزئیات بررسی و تحلیل کن." }
        val shouldGenerateImage = taskType == "image_generate" || taskType == "image_edit"
        prompt = ""
        if (shouldGenerateImage) imageMode = false
        selectedImageBase64 = null
        selectedImage = null
        messages.add(ChatMessage(if (shouldGenerateImage) (if (taskType == "image_edit") "ویرایش تصویر: " else "ساخت تصویر: ") + finalQuestion else finalQuestion, true, imagePreview))
        busy = true
        error = ""
        scope.launch {
            try {
                if (shouldGenerateImage) {
                    val imageSession = authSession ?: authClient.restoreSession()
                        ?: throw IllegalStateException("نشست EMA منقضی شده است؛ دوباره وارد حساب شو.")
                    authSession = imageSession
                    val bitmap = imageClient.generateViaEma(
                        imageSession.accessToken,
                        "gisoo:" + chosenModel.id.removePrefix("gisoo:"),
                        finalQuestion,
                        if (taskType == "image_edit") imageToSend else null
                    )
                    dataStore.saveImage(bitmap, finalQuestion)
                    albumImages = dataStore.images()
                    messages.add(ChatMessage(if (taskType == "image_edit") "ویرایش تصویر انجام شد و در آلبوم ذخیره شد." else "تصویر ساخته شد و در آلبوم ذخیره شد.", false, bitmap.asImageBitmap()))
                    conversationSyncClient.save(imageSession.accessToken, imageSession.userId, conversationId, messages.toList())
                } else {
                    val financeReply = recordFinanceCommand(finalQuestion)
                    if (financeReply != null) {
                        messages.add(ChatMessage(financeReply, false))
                        val financeSession = authSession ?: authClient.restoreSession()
                        if (financeSession != null) {
                            authSession = financeSession
                            conversationSyncClient.save(financeSession.accessToken, financeSession.userId, conversationId, messages.toList())
                        }
                        if (speakAnswer) playAnswer(financeReply)
                        return@launch
                    }
                    val savedChatContext = if (messages.count { it.fromUser } == 1) runCatching {
                        val session = authSession ?: authClient.restoreSession()
                        if (session == null) "" else conversationSyncClient.buildContext(
                            conversationSyncClient.loadRecent(session.accessToken, excludeId = conversationId, limit = 5)
                        )
                    }.getOrDefault("") else ""
                    val memoryContext = memories.takeIf { it.isNotEmpty() }?.joinToString("\n") { "- $it" }?.let { "\n\nاطلاعاتی که کاربر قبلاً برای یادآوری ذخیره کرده:\n$it" }.orEmpty() + savedChatContext
                    val answer = if (searchMode) {
                        val findings = deepSearchClient.search(finalQuestion, 8)
                        val sourceText = findings.mapIndexed { index, item -> "[$index] ${item.title}\n${item.snippet}\nURL: ${item.url}" }.joinToString("\n\n")
                        val researchPrompt = "برای پرسش زیر یک گزارش پژوهشی دقیق و فارسی بنویس. از منابع زیر استفاده کن، ادعاها را به شماره منبع ارجاع بده، اختلاف اطلاعات را مشخص کن و در پایان فهرست منابع را با URL کامل بیاور. اگر منابع کافی نیستند صادقانه بگو.\n\nپرسش: $finalQuestion\n\nمنابع وب:\n$sourceText$memoryContext"
                        val researchSession = authSession ?: authClient.restoreSession()
                            ?: throw IllegalStateException("برای پژوهش عمیق ابتدا وارد حساب EMA شو.")
                        authSession = researchSession
                        val report = client.sendFreeEma(researchSession.accessToken, researchPrompt, provider = chosenModel.provider, model = chosenModel.id, allowPaid = chosenModel.provider == "gisoo")
                        report + "\n\nمنابع بررسی‌شده:\n" + findings.mapIndexed { index, item -> "[${index + 1}] ${item.title} — ${item.url}" }.joinToString("\n")
                    } else {
                        val memoryAwarePrompt = finalQuestion + memoryContext
                        if (finalQuestion.contains("به خاطر بسپار") || finalQuestion.contains("یادت باشه")) {
                            val note = finalQuestion.replace("به خاطر بسپار", "").replace("یادت باشه", "").trim()
                            if (note.isNotBlank()) { dataStore.addMemory(note); memories = dataStore.memories() }
                        }
                        val session = authSession ?: authClient.restoreSession()
                        if (session == null) {
                            showAuthDialog = true
                            throw IllegalStateException("برای گفت‌وگوی رایگان وارد حساب EMA شو یا ورود مهمان را انتخاب کن.")
                        }
                        authSession = session
                        conversationSyncClient.save(session.accessToken, session.userId, conversationId, messages.toList())
                        client.sendFreeEma(session.accessToken, memoryAwarePrompt, imageToSend, chosenModel.provider, chosenModel.id, chosenModel.provider == "gisoo")
                    }
                    messages.add(ChatMessage(answer, false))
                    val syncSession = authSession ?: authClient.restoreSession()
                    if (syncSession != null) {
                        authSession = syncSession
                        conversationSyncClient.save(syncSession.accessToken, syncSession.userId, conversationId, messages.toList())
                    }
                    if (speakAnswer) playAnswer(answer)
                }
            } catch (e: Exception) {
                error = e.message ?: "خطای نامشخص"
            } finally { busy = false }
        }
    }

    LaunchedEffect(messages.size) {
        conversationStore.save(messages)
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Gold, onPrimary = Ink, background = Ink, onBackground = Color(0xFFF2F0EA),
            surface = Panel, onSurface = Color(0xFFF2F0EA), surfaceVariant = Color(0xFF292C33),
            onSurfaceVariant = Color(0xFFE0DED8), secondary = Color(0xFFB7A17C)
        )
    ) {
        Scaffold(
            containerColor = Ink,
            topBar = {
                TopAppBar(
                    title = {
                        Column {
                            Text("Naeem AI", fontWeight = FontWeight.SemiBold)
                            Text("دستیار هوشمند شخصی", style = MaterialTheme.typography.labelSmall, color = Muted)
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = { showHub = true }) { Icon(Icons.Default.Menu, contentDescription = "همه قابلیت‌ها", tint = Gold) }
                    },
                    actions = {
                        IconButton(onClick = { startNewChat() }, enabled = !busy) {
                            Icon(Icons.Default.AddComment, contentDescription = "گفت‌وگوی تازه", tint = Gold)
                        }
                        IconButton(onClick = { showAlbum = true; albumImages = dataStore.images() }) {
                            Icon(Icons.Default.Collections, contentDescription = "آلبوم تصاویر", tint = Gold)
                        }
                        IconButton(onClick = { showFinance = true; ledgerEntries = ledgerStore.entries() }) {
                            Icon(Icons.Default.AccountBalanceWallet, contentDescription = "دفتر مالی", tint = Gold)
                        }
                        IconButton(onClick = { showMemory = true; memories = dataStore.memories() }) {
                            Icon(Icons.Default.Bookmark, contentDescription = "حافظه", tint = Gold)
                        }
                        IconButton(onClick = { authMessage = ""; showAuthDialog = true }) {
                            Icon(Icons.Default.AccountCircle, contentDescription = "حساب EMA", tint = if (authSession != null) Color(0xFF8FE2B1) else Gold)
                        }
                        IconButton(onClick = { showSettings = true }) {
                            Icon(Icons.Default.Settings, contentDescription = "تنظیمات", tint = Gold)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Ink)
                )
            },
            bottomBar = {
                Surface(color = Ink, tonalElevation = 8.dp) {
                    Column(
                        Modifier.fillMaxWidth().navigationBarsPadding().imePadding()
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (selectedImage != null) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                Image(bitmap = selectedImage!!, contentDescription = "تصویر انتخاب‌شده", modifier = Modifier.size(58.dp).background(Panel, RoundedCornerShape(12.dp)), contentScale = ContentScale.Crop)
                                Text("تصویر برای تحلیل آماده است", color = Muted, style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
                                TextButton(onClick = { selectedImage = null; selectedImageBase64 = null }) { Text("حذف", color = Gold) }
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().background(Panel, RoundedCornerShape(30.dp))
                                .border(1.dp, Color(0xFF41444C), RoundedCornerShape(30.dp)),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box {
                                IconButton(onClick = { showAttachMenu = true }, enabled = !busy) {
                                    Icon(Icons.Default.Add, contentDescription = "افزودن فایل یا عکس", tint = Gold, modifier = Modifier.size(29.dp))
                                }
                                DropdownMenu(expanded = showAttachMenu, onDismissRequest = { showAttachMenu = false }) {
                                    DropdownMenuItem(
                                        text = { Text("انتخاب از گالری") },
                                        leadingIcon = { Icon(Icons.Default.PhotoLibrary, null) },
                                        onClick = { showAttachMenu = false; imagePicker.launch("image/*") }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("گرفتن عکس با دوربین") },
                                        leadingIcon = { Icon(Icons.Default.CameraAlt, null) },
                                        onClick = { showAttachMenu = false; cameraLauncher.launch(null) }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(if (imageMode) "خروج از ساخت تصویر" else "ساخت تصویر با هوش مصنوعی") },
                                        leadingIcon = { Icon(Icons.Default.AutoAwesome, null) },
                                        onClick = {
                                            showAttachMenu = false
                                            imageMode = !imageMode
                                            if (imageMode) { selectedImage = null; selectedImageBase64 = null }
                                        }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(if (searchMode) "خاموش‌کردن پژوهش عمیق" else "پژوهش عمیق") },
                                        leadingIcon = { Icon(Icons.Default.Search, null) },
                                        onClick = { showAttachMenu = false; searchMode = !searchMode }
                                    )
                                }
                            }
                            BasicTextField(
                                value = prompt,
                                onValueChange = { prompt = it },
                                modifier = Modifier.weight(1f).padding(vertical = 14.dp, horizontal = 5.dp),
                                textStyle = MaterialTheme.typography.bodyLarge.copy(color = Color.White),
                                cursorBrush = SolidColor(Gold),
                                maxLines = 4,
                                decorationBox = { innerTextField ->
                                    Box {
                                        if (prompt.isBlank()) Text(
                                            when {
                                                imageMode -> "توضیح تصویر برای ساخت…"
                                                selectedImage != null -> "درباره این عکس بپرس…"
                                                conversationMode -> "حالت مکالمه صوتی فعاله…"
                                                else -> "پیامت رو بنویس…"
                                            },
                                            color = Muted,
                                            style = MaterialTheme.typography.bodyLarge
                                        )
                                        innerTextField()
                                    }
                                }
                            )
                            IconButton(onClick = { beginListening() }, enabled = !busy && !listening) {
                                Icon(Icons.Default.Mic, contentDescription = "گفتن پیام و ارسال خودکار", tint = if (listening) Gold else Color(0xFFE7E7E7), modifier = Modifier.size(25.dp))
                            }
                            Button(
                                onClick = {
                                    if (conversationMode) {
                                        conversationMode = false
                                        listening = false
                                        stopSpeech()
                                    } else {
                                        conversationMode = true
                                        startVoiceCapture?.invoke()
                                    }
                                },
                                enabled = !busy || conversationMode,
                                shape = RoundedCornerShape(28.dp),
                                contentPadding = PaddingValues(horizontal = 15.dp, vertical = 10.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF3267E9),
                                    contentColor = Color.White,
                                    disabledContainerColor = Color(0xFF30343B),
                                    disabledContentColor = Muted
                                )
                            ) {
                                Icon(if (conversationMode) Icons.Default.CallEnd else Icons.Default.Call, contentDescription = null, modifier = Modifier.size(19.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(if (conversationMode) "پایان" else "Voice", fontWeight = FontWeight.SemiBold)
                            }
                        }
                        if (prompt.isNotBlank() || selectedImageBase64 != null) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                                TextButton(onClick = { sendMessage(false) }, enabled = !busy) {
                                    Icon(Icons.Default.Send, null, tint = Gold)
                                    Spacer(Modifier.width(5.dp))
                                    Text(if (imageMode) "ساخت تصویر" else if (selectedImageBase64 != null) "تحلیل عکس و ارسال" else "ارسال پیام", color = Gold)
                                }
                            }
                        }
                    }
                }
            }
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp)) {
                if (messages.isEmpty()) {
                    Spacer(Modifier.height(12.dp))
                    Card(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(30.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFF1C2428)), elevation = CardDefaults.cardElevation(defaultElevation = 5.dp)) {
                        Box(Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Color(0xFF263F3C), Color(0xFF202B37), Color(0xFF252331)))).padding(20.dp)) {
                            Column(verticalArrangement = Arrangement.spacedBy(13.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) {
                                        Text("YOUR PERSONAL AI STUDIO", color = Color(0xFF9BE5C4), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                        Spacer(Modifier.height(9.dp))
                                        Text(if (authDisplayName.isNotBlank()) "سلام $authDisplayName" else "سلام!", color = Color.White, style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Black)
                                        Text("امروز چی توی ذهنته؟", color = Color(0xFFC4D1CD), style = MaterialTheme.typography.titleMedium)
                                    }
                                    Box(Modifier.size(94.dp).background(Brush.radialGradient(listOf(Color(0xFF7DE0B1), Color(0xFF285E50), Color.Transparent)), CircleShape), contentAlignment = Alignment.Center) {
                                        Box(Modifier.size(66.dp).background(Color(0xFF24483F), CircleShape), contentAlignment = Alignment.Center) {
                                            Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFFB5F4D5), modifier = Modifier.size(34.dp))
                                        }
                                    }
                                }
                                Text("دستیار هوشمند و فضای شخصی تو؛ برای فکر کردن، ساختن و مدیریت روزمره.", color = Color(0xFFD5DFDC), style = MaterialTheme.typography.bodyMedium)
                                Button(onClick = { showHub = true }, modifier = Modifier.fillMaxWidth().height(54.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9BE5C4), contentColor = Color(0xFF10251D)), shape = RoundedCornerShape(18.dp), elevation = ButtonDefaults.buttonElevation(defaultElevation = 4.dp)) {
                                    Icon(Icons.Default.GridView, null); Spacer(Modifier.width(9.dp)); Text("ورود به فضای برنامه‌ها", fontWeight = FontWeight.Bold); Spacer(Modifier.weight(1f)); Icon(Icons.Default.ArrowForward, null)
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(18.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("دسترسی سریع", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                        Text("YOUR APPS", color = Color(0xFF82918E), style = MaterialTheme.typography.labelSmall)
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        HomeShortcut("سلامت", "تغذیه و تندرستی", Icons.Default.Favorite, Color(0xFF77D7A8), Modifier.weight(1f)) { showHealth = true }
                        HomeShortcut("بازی‌ها", "چالش و سرگرمی", Icons.Default.SportsEsports, Color(0xFF9D9BFF), Modifier.weight(1f)) { showGames = true }
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        HomeShortcut("سینما", "فیلم و پوستر", Icons.Default.Movie, Color(0xFFFFBD78), Modifier.weight(1f)) { showDiscover = true }
                        HomeShortcut("موسیقی", "کشف و شنیدن", Icons.Default.MusicNote, Color(0xFF80C9F0), Modifier.weight(1f)) { showMusic = true }
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SuggestionChip(onClick = { prompt = "امروز چه کاری انجام بدم؟" }, label = { Text("برنامه‌ریزی روز") })
                        SuggestionChip(onClick = { prompt = "یک ایده خلاقانه بهم بده" }, label = { Text("ایده‌پردازی") })
                    }
                }
                if (error.isNotBlank()) {
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF3A2425)), modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Text(error, color = Color(0xFFFFC4C4), modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                    }
                }
                if (conversationMode || listening || speechPlaying) {
                    Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                        ThinkingOrb()
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(if (speechPlaying) "در حال صحبت با تو" else if (listening) "در حال شنیدن صدای تو" else if (busy) "در حال فکر کردن" else "حالت مکالمه فعال است", color = Gold, fontWeight = FontWeight.SemiBold)
                            Text("گوی زندهٔ Naeem AI", color = Muted, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
                if (busy) {
                    Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        ThinkingOrb()
                        Spacer(Modifier.height(6.dp))
                        Text(if (searchMode) "در حال جست‌وجو و بررسی منابع…" else if (imageMode) "در حال ساخت تصویر…" else "دارم فکر می‌کنم…", color = Gold, style = MaterialTheme.typography.labelMedium)
                        LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp), color = Gold, trackColor = Panel)
                    }
                }
                LazyColumn(
                    state = listState, modifier = Modifier.weight(1f).fillMaxWidth(),
                    contentPadding = PaddingValues(vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(messages) { msg ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = if (msg.fromUser) Arrangement.End else Arrangement.Start) {
                            Card(
                                modifier = Modifier.fillMaxWidth(0.88f),
                                shape = RoundedCornerShape(18.dp),
                                colors = CardDefaults.cardColors(containerColor = if (msg.fromUser) Color(0xFF34302A) else Panel)
                            ) {
                                Column(Modifier.padding(14.dp)) {
                                    Text(if (msg.fromUser) "شما" else "Naeem AI", color = Gold, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                                    Spacer(Modifier.height(5.dp))
                                    Text(msg.text, color = Color(0xFFF2F0EA), style = MaterialTheme.typography.bodyLarge)
                                    msg.image?.let { image ->
                                        Spacer(Modifier.height(8.dp))
                                        Image(bitmap = image, contentDescription = "تصویر گفتگو", modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp), contentScale = ContentScale.Fit)
                                    }
                                    if (!msg.fromUser && msg.image == null) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            TextButton(onClick = { playAnswer(msg.text) }) {
                                                Icon(Icons.Default.VolumeUp, contentDescription = null, tint = Gold)
                                                Spacer(Modifier.width(5.dp))
                                                Text("پخش کامل", color = Gold)
                                            }
                                            if (speechPlaying) {
                                                IconButton(onClick = { pauseOrResumeSpeech() }) {
                                                    Icon(if (speechPaused) Icons.Default.PlayArrow else Icons.Default.Pause, contentDescription = if (speechPaused) "ادامه صدا" else "مکث صدا", tint = Gold)
                                                }
                                                IconButton(onClick = { stopSpeech() }) {
                                                    Icon(Icons.Default.Stop, contentDescription = "توقف صدا", tint = Color(0xFFFF8B80))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if (showHub) {
            Dialog(onDismissRequest = { showHub = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Box(Modifier.fillMaxSize()) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    FeatureHub(
                        onClose = { showHub = false },
                        onFinance = { showHub = false; showFinance = true; ledgerEntries = ledgerStore.entries() },
                        onHealth = { showHub = false; showHealth = true },
                        onGames = { showHub = false; showGames = true },
                        onDiscover = { showHub = false; showDiscover = true },
                        onMusic = { showHub = false; showMusic = true },
                        onMemory = { showHub = false; showMemory = true; memories = dataStore.memories() },
                        onAlbum = { showHub = false; showAlbum = true; albumImages = dataStore.images() },
                        onSettings = { showHub = false; showSettings = true }
                    )
                }
                }
            }
        }
        if (showHealth) {
            Dialog(onDismissRequest = { showHealth = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    HealthDashboard(onClose = { showHealth = false })
                }
            }
        }
        if (showGames) {
            Dialog(onDismissRequest = { showGames = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    GamesHub(onClose = { showGames = false })
                }
            }
        }
        if (showDiscover) {
            Dialog(onDismissRequest = { showDiscover = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    DiscoverDashboard(onClose = { showDiscover = false }, onAskAi = { question -> showDiscover = false; prompt = question })
                }
            }
        }
        if (showMusic) {
            Dialog(onDismissRequest = { showMusic = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    MusicDashboard(onClose = { showMusic = false }, onAskAi = { question -> showMusic = false; prompt = question })
                }
            }
        }
        if (showFinance) {
            Dialog(onDismissRequest = { showFinance = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize(), shape = RoundedCornerShape(0.dp), color = Ink) {
                    FinanceDashboard(
                        entries = ledgerEntries,
                        onAdd = { amount, category, note, income -> ledgerStore.add(amount, category, note, income); ledgerEntries = ledgerStore.entries() },
                        onDelete = { id -> ledgerStore.delete(id); ledgerEntries = ledgerStore.entries() },
                        onClose = { showFinance = false }
                    )
                }
            }
        }

        if (showMemory) {
            AlertDialog(
                onDismissRequest = { showMemory = false },
                containerColor = Panel,
                title = { Text("حافظه Naeem AI", color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("نکته‌هایی که اینجا ذخیره می‌کنی، در گفت‌وگوهای بعدی برای پاسخ بهتر استفاده می‌شوند.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        OutlinedTextField(value = memoryDraft, onValueChange = { memoryDraft = it }, modifier = Modifier.fillMaxWidth(), placeholder = { Text("مثلاً ترجیح می‌دهم پاسخ‌ها فارسی باشند") })
                        memories.forEach { item ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(item, modifier = Modifier.weight(1f), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                TextButton(onClick = { dataStore.deleteMemory(item); memories = dataStore.memories() }) { Text("حذف", color = Color(0xFFFF8B80)) }
                            }
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        if (memoryDraft.isNotBlank()) { dataStore.addMemory(memoryDraft); memories = dataStore.memories(); memoryDraft = "" }
                    }) { Text("ذخیره نکته", color = Gold) }
                },
                dismissButton = { TextButton(onClick = { showMemory = false }) { Text("بستن", color = Muted) } }
            )
        }

        if (showAlbum) {
            AlertDialog(
                onDismissRequest = { showAlbum = false },
                containerColor = Panel,
                title = { Text("آلبوم تصاویر ساخته‌شده", color = Gold) },
                text = {
                    if (albumImages.isEmpty()) {
                        Text("هنوز تصویری نساخته‌ای. تصاویر بعدی به‌صورت خودکار اینجا ذخیره می‌شوند.", color = Muted)
                    } else {
                        LazyVerticalGrid(columns = GridCells.Fixed(2), modifier = Modifier.heightIn(max = 440.dp), verticalArrangement = Arrangement.spacedBy(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            gridItems(albumImages) { item ->
                                val bitmap = remember(item.file.absolutePath) { BitmapFactory.decodeFile(item.file.absolutePath)?.asImageBitmap() }
                                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF292C33))) {
                                    Column {
                                        bitmap?.let { Image(bitmap = it, contentDescription = item.prompt, modifier = Modifier.fillMaxWidth().height(120.dp), contentScale = ContentScale.Crop) }
                                        Text(item.prompt, color = Color.White, maxLines = 2, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(6.dp))
                                        TextButton(onClick = { dataStore.deleteImage(item); albumImages = dataStore.images() }) { Text("حذف از آلبوم", color = Color(0xFFFF8B80)) }
                                    }
                                }
                            }
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { showAlbum = false }) { Text("بستن", color = Gold) } }
            )
        }

        if (showAuthDialog) {
            AlertDialog(
                onDismissRequest = { if (!authBusy) showAuthDialog = false },
                containerColor = Panel,
                title = { Text(if (authSession == null) "ورود به حساب EMA" else "حساب EMA", color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        if (authSession != null) {
                            Text("واردشده با: " + authSession?.email.orEmpty(), color = Color.White)
                            Text("گفت‌وگوی رایگان فعال است؛ کیف پول کردیت برای چت استفاده نمی‌شود.", color = Color(0xFF9BE5C4), style = MaterialTheme.typography.bodySmall)
                        } else {
                            Text("با همان حسابی که در نسخه وب استفاده می‌کنی وارد شو.", color = Muted, style = MaterialTheme.typography.bodySmall)
                            OutlinedTextField(
                                value = authEmail, onValueChange = { authEmail = it },
                                modifier = Modifier.fillMaxWidth(), singleLine = true,
                                label = { Text("ایمیل حساب EMA") }
                            )
                            OutlinedTextField(
                                value = authPassword, onValueChange = { authPassword = it },
                                modifier = Modifier.fillMaxWidth(), singleLine = true,
                                label = { Text("رمز عبور") },
                                visualTransformation = PasswordVisualTransformation()
                            )
                        }
                        if (authMessage.isNotBlank()) Text(authMessage, color = Color(0xFFFF9B91), style = MaterialTheme.typography.bodySmall)
                    }
                },
                confirmButton = {
                    if (authSession != null) {
                        TextButton(onClick = {
                            scope.launch {
                                authBusy = true
                                try {
                                    authClient.signOut()
                                    authSession = null
                                    authDisplayName = ""
                                    authMessage = ""
                                    showAuthDialog = false
                                } catch (e: Exception) {
                                    authMessage = e.message ?: "خروج از حساب ناموفق بود."
                                } finally { authBusy = false }
                            }
                        }, enabled = !authBusy) { Text("خروج از حساب", color = Color(0xFFFF9B91)) }
                    } else {
                        TextButton(onClick = {
                            scope.launch {
                                authBusy = true
                                authMessage = ""
                                try {
                                    val result = authClient.signIn(authEmail, authPassword)
                                    authSession = result.session
                                    authDisplayName = result.session?.let { client.loadDisplayName(it.accessToken) }.orEmpty()
                                    showAuthDialog = false
                                    authPassword = ""
                                } catch (e: Exception) {
                                    authMessage = e.message ?: "ورود ناموفق بود."
                                } finally { authBusy = false }
                            }
                        }, enabled = !authBusy && authEmail.isNotBlank() && authPassword.isNotBlank()) {
                            Text(if (authBusy) "در حال ورود…" else "ورود", color = Gold)
                        }
                    }
                },
                dismissButton = {
                    if (authSession == null) {
                        Row {
                            TextButton(onClick = {
                                scope.launch {
                                    authBusy = true
                                    authMessage = ""
                                    try {
                                        val result = authClient.signInAnonymously()
                                        authSession = result.session
                                        authDisplayName = ""
                                        showAuthDialog = false
                                    } catch (e: Exception) {
                                        authMessage = e.message ?: "ورود مهمان فعال نیست."
                                    } finally { authBusy = false }
                                }
                            }, enabled = !authBusy) { Text("ادامه به‌عنوان مهمان", color = Muted) }
                            TextButton(onClick = { showAuthDialog = false }) { Text("بستن", color = Muted) }
                        }
                    } else {
                        TextButton(onClick = { showAuthDialog = false }) { Text("بستن", color = Muted) }
                    }
                }
            )
        }


        if (modelPickerOpen) {
            AlertDialog(
                onDismissRequest = { if (!modelPickerLoading) modelPickerOpen = false },
                containerColor = Panel,
                title = { Text(modelPickerTitle, color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Text(
                            when (selectedTaskType) {
                                "image_edit" -> "مدلی انتخاب کن که عکس مرجع را دریافت و بر اساس توضیحت ویرایش کند."
                                "image_analysis" -> "فقط مدل‌هایی نمایش داده می‌شوند که ورودی تصویر را پشتیبانی می‌کنند."
                                "image_generate" -> "مدل‌های فعال ساخت تصویر از فهرست زنده EMA دریافت می‌شوند."
                                else -> "می‌توانی از چت رایگان ایما استفاده کنی یا مدل پولی را خودت انتخاب کنی."
                            },
                            color = Muted,
                            style = MaterialTheme.typography.bodySmall
                        )
                        if (modelPickerLoading) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Gold, strokeWidth = 2.dp)
                                Text("در حال دریافت مدل‌های سازگار…", color = Muted)
                            }
                        }
                        if (modelPickerOptions.isNotEmpty()) {
                            LazyColumn(modifier = Modifier.heightIn(max = 340.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                items(modelPickerOptions) { option ->
                                    Card(
                                        modifier = Modifier.fillMaxWidth().clickable(enabled = !modelPickerLoading) {
                                            if (option.free) {
                                                selectedTaskModel = option
                                                modelPickerConfirmed = true
                                                modelPickerOpen = false
                                                sendMessage(false)
                                            } else {
                                                paidModelPending = option
                                            }
                                        },
                                        colors = CardDefaults.cardColors(containerColor = Color(0xFF292C33))
                                    ) {
                                        Row(Modifier.fillMaxWidth().padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
                                            Column(Modifier.weight(1f)) {
                                                Text(option.name, color = Color.White, fontWeight = FontWeight.SemiBold)
                                                Text(
                                                    if (option.free) "رایگان · بدون کسر کردیت" else "مدل پولی · برای ادامه لمس کن و هزینه را تأیید کن",
                                                    color = if (option.free) Color(0xFF9BE5C4) else Muted,
                                                    style = MaterialTheme.typography.labelSmall
                                                )
                                            }
                                            Icon(Icons.Default.ChevronRight, null, tint = Gold)
                                        }
                                    }
                                }
                            }
                        }
                        if (modelPickerError.isNotBlank()) Text(modelPickerError, color = Color(0xFFFF9B91), style = MaterialTheme.typography.bodySmall)
                    }
                },
                confirmButton = {
                    TextButton(onClick = { modelPickerOpen = false }) { Text("بستن", color = Gold) }
                }
            )
        }


        if (paidModelPending != null) {
            AlertDialog(
                onDismissRequest = { paidModelPending = null },
                containerColor = Panel,
                title = { Text("تأیید مدل پولی", color = Gold) },
                text = {
                    Text(
                        "مدل «" + paidModelPending!!.name + "» رایگان نیست. هزینه بر اساس تعرفه فعال و مصرف واقعی از کیف پول EMA محاسبه می‌شود. هیچ درخواستی تا تأیید تو ارسال نخواهد شد. ادامه می‌دهی؟",
                        color = Color.White
                    )
                },
                confirmButton = {
                    TextButton(onClick = {
                        selectedTaskModel = paidModelPending
                        paidModelPending = null
                        modelPickerConfirmed = true
                        modelPickerOpen = false
                        sendMessage(false)
                    }) { Text("تأیید و ادامه", color = Gold) }
                },
                dismissButton = {
                    TextButton(onClick = { paidModelPending = null }) { Text("انصراف", color = Muted) }
                }
            )
        }

        if (showSettings) {
            AlertDialog(
                onDismissRequest = { showSettings = false },
                containerColor = Panel,
                title = { Text("تنظیمات اتصال", color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("نشانی سرویس (Base URL)")
                        OutlinedTextField(baseUrl, { baseUrl = it }, singleLine = true)
                        Text("نام مدل گفتگو")
                        OutlinedTextField(model, { model = it; modelCapabilitiesText = "" }, singleLine = true)
                        Button(
                            onClick = {
                                scope.launch {
                                    capabilityChecking = true
                                    modelCapabilitiesText = ""
                                    try {
                                        val session = authSession ?: authClient.restoreSession()
                                        if (session == null) throw IllegalStateException("برای بررسی کاتالوگ زنده، ابتدا وارد حساب EMA شو.")
                                        authSession = session
                                        val verified = modelCapabilityClient.inspect(session.accessToken, model)
                                        modelCapabilitiesText = "قابلیت‌های تأییدشده برای ${verified.name}: ${verified.summary()}\nدسته‌های تأییدشده در کاتالوگ: ${verified.verifiedTypes.joinToString("، ")}"
                                    } catch (e: Exception) {
                                        modelCapabilitiesText = e.message ?: "بررسی قابلیت‌ها ناموفق بود."
                                    } finally { capabilityChecking = false }
                                }
                            },
                            enabled = !capabilityChecking && model.isNotBlank(),
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF315A4A))
                        ) {
                            Text(if (capabilityChecking) "در حال بررسی کاتالوگ زنده…" else "بررسی قابلیت‌های واقعی این مدل")
                        }
                        if (modelCapabilitiesText.isNotBlank()) {
                            Text(modelCapabilitiesText, color = Color(0xFF9BE5C4), style = MaterialTheme.typography.bodySmall)
                        }
                        Text("مدل ساخت تصویر در GapGPT")
                        OutlinedTextField(imageModel, { imageModel = it }, singleLine = true)
                        Text("کلید API")
                        OutlinedTextField(apiKey, { apiKey = it }, singleLine = true, visualTransformation = PasswordVisualTransformation())
                        Text("گفت‌وگوی عادی رایگان است و از مسیر امن EMA با اولویت Groq و جایگزین رایگان گیسو انجام می‌شود؛ برای چت نیازی به کلید API یا کردیت نیست.", style = MaterialTheme.typography.bodySmall, color = Color(0xFF9BE5C4))
                        Text("کلید فعلی فقط برای ابزارهای مستقلی مثل ساخت تصویر و صدا استفاده می‌شود و به چت عادی ارتباطی ندارد.", style = MaterialTheme.typography.bodySmall, color = Muted)
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        store.save(baseUrl.trim(), model.trim(), apiKey.trim())
                        store.saveImageModel(imageModel)
                        showSettings = false
                    }) { Text("ذخیره", color = Gold) }
                },
                dismissButton = { TextButton(onClick = { showSettings = false }) { Text("انصراف") } }
            )
        }
    }
}


@Composable
private fun ThinkingOrb() {
    AndroidView(
        modifier = Modifier.size(132.dp),
        factory = { context ->
            WebView(context).apply {
                setBackgroundColor(android.graphics.Color.TRANSPARENT)
                setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                overScrollMode = android.view.View.OVER_SCROLL_NEVER
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = false
                settings.allowFileAccess = true
                settings.mediaPlaybackRequiresUserGesture = false
                webViewClient = WebViewClient()
                loadUrl("file:///android_asset/ema-particle-orb.html")
            }
        }
    )
}

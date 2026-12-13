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


private fun isResearchRequest(text: String): Boolean {
    val value = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    return Regex("(جستجو\\s*کن|جست‌وجو\\s*کن|تحقیق\\s*کن|پژوهش\\s*عمیق|در\\s*اینترنت\\s*بررسی|deep\\s*research|search\\s+the\\s+web|look\\s+up\\s+online)").containsMatchIn(value)
}

private fun isAppBuildRequest(text: String): Boolean {
    val value = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    val app = Regex("(?:^|\\s)(?:اپلیکیشن|اپ|برنامه\\s*اندروید|android\\s*app|mobile\\s*app)(?:$|\\s)")
    val action = Regex("(بساز|ساخت|ایجاد|طراحی|توسعه|build|create|make|develop)")
    return app.containsMatchIn(value) && action.containsMatchIn(value)
}

private fun detectMediaTaskType(text: String, hasReferenceImage: Boolean = false): String? {
    val value = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    val create = Regex("(بساز|تولید\\s*کن|ایجاد\\s*کن|ساخت|تبدیل|بخوان|بخون|کوتاه|بلند|حذف|پاک\\s*کن|generate|create|make|edit|remove|erase|replace|cartoon|anime|کارتونی|انیمه|ویرایش|تغییر|عوض)")
    val video = Regex("(ویدیو|ویدئو|کلیپ|video)")
    val music = Regex("(موسیقی|آهنگ|ملودی|موزیک|music|song|soundtrack)")
    val speech = Regex("(صدا|گفتار|voice|speech|tts)")
    val image = Regex("(تصویر|عکس|image|photo|picture)")
    if (video.containsMatchIn(value) && create.containsMatchIn(value)) return "video"
    if (music.containsMatchIn(value) && create.containsMatchIn(value)) return "music"
    if (speech.containsMatchIn(value) && create.containsMatchIn(value)) return "audio_tts"
    if (isImageGenerationRequest(value)) return "image"
    if (hasReferenceImage && create.containsMatchIn(value)) return "image"
    return null
}

data class ChatMessage(val text: String, val fromUser: Boolean, val image: androidx.compose.ui.graphics.ImageBitmap? = null, val filePath: String? = null, val fileMimeType: String? = null)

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
    var cloudConversations by remember { mutableStateOf<List<CloudConversation>>(emptyList()) }
    var baseUrl by remember { mutableStateOf(store.baseUrl()) }
    var model by remember { mutableStateOf(store.model()) }
    var modelCapabilitiesText by remember { mutableStateOf("") }
    var capabilityChecking by remember { mutableStateOf(false) }
    var loadingGisooModels by remember { mutableStateOf(false) }
    var showGisooModelPicker by remember { mutableStateOf(false) }
    var gisooChatModels by remember { mutableStateOf<List<GisooChatModel>>(emptyList()) }
    var useSelectedGisooModel by remember { mutableStateOf(store.useSelectedGisooModel()) }
    var showPaidChatConfirmation by remember { mutableStateOf(false) }
    var paidChatEstimate by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    var apiKey by remember { mutableStateOf(store.apiKey()) }
    var imageModel by remember { mutableStateOf(store.imageModel()) }
    val mediaTaskClient = remember { MediaTaskClient() }
    var mediaTaskType by remember { mutableStateOf("") }
    var mediaTaskPrompt by remember { mutableStateOf("") }
    var mediaTaskModels by remember { mutableStateOf<List<EmaMediaModel>>(emptyList()) }
    var selectedMediaTaskModel by remember { mutableStateOf<EmaMediaModel?>(null) }
    var showMediaModelPicker by remember { mutableStateOf(false) }
    var showMediaCostConfirmation by remember { mutableStateOf(false) }
    var loadingMediaModels by remember { mutableStateOf(false) }
    var mediaTaskSeconds by remember { mutableStateOf("5") }
    var mediaSpeechEstimate by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    var selectedAudioBytes by remember { mutableStateOf<ByteArray?>(null) }
    var selectedAudioName by remember { mutableStateOf("ema-audio.m4a") }
    var selectedAudioMime by remember { mutableStateOf("audio/mp4") }
    var selectedAudioSeconds by remember { mutableStateOf(60) }
    var showAudioActionPicker by remember { mutableStateOf(false) }
    var showAppBuilderPanel by remember { mutableStateOf(false) }
    var appBuilderBrief by remember { mutableStateOf("") }

    var selectedImageBase64 by remember { mutableStateOf<String?>(null) }
    var selectedImage by remember { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
    var showAttachMenu by remember { mutableStateOf(false) }
    var imageMode by remember { mutableStateOf(false) }
    var prompt by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var listening by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var authSession by remember { mutableStateOf<SupabaseSession?>(null) }
    var authDisplayName by remember { mutableStateOf("") }
    var showAuthDialog by remember { mutableStateOf(false) }
    var authEmail by remember { mutableStateOf("") }
    var authPassword by remember { mutableStateOf("") }
    var authBusy by remember { mutableStateOf(false) }
    var authMessage by remember { mutableStateOf("") }
    val conversationStore = remember { ConversationStore(context) }
    var conversationId by remember { mutableStateOf(java.util.UUID.randomUUID().toString()) }
    val conversationSyncClient = remember { ConversationSyncClient() }
    val messages = remember { mutableStateListOf<ChatMessage>() }
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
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
    val appProjectBuilderClient = remember { AppProjectBuilderClient(client) }
    fun loadMediaModelsForTask(taskType: String) {
        mediaTaskType = taskType
        mediaTaskPrompt = when (taskType) {
            "audio_stt" -> "تبدیل فایل صوتی $selectedAudioName به متن"
            "audio_sts" -> "تغییر صدای فایل $selectedAudioName"
            else -> selectedAudioName
        }
        val audioBillingMinutes = selectedAudioBytes?.size?.let { ((it + 479999) / 480000).coerceAtLeast(1) } ?: 1
        mediaTaskSeconds = if (taskType == "audio_stt" || taskType == "audio_sts") (audioBillingMinutes * 60).toString()
            else selectedAudioSeconds.coerceIn(1, 3600).toString()
        scope.launch {
            loadingMediaModels = true
            error = ""
            try {
                val session = authSession ?: authClient.restoreSession()
                    ?: throw IllegalStateException("برای استفاده از ابزار صوتی ابتدا وارد حساب EMA شو.")
                authSession = session
                mediaTaskModels = mediaTaskClient.listModels(session.accessToken, taskType)
                if (mediaTaskModels.isEmpty()) throw IllegalStateException("مدل قابل‌استفاده‌ای برای این ابزار پیدا نشد.")
                val selectedCapability = if (useSelectedGisooModel && model.isNotBlank()) {
                    runCatching { modelCapabilityClient.inspect(session.accessToken, model.trim()) }.getOrNull()
                } else null
                val sameModelSupported = when (taskType) {
                    "audio_stt" -> selectedCapability != null && selectedCapability.speechToText && "audioStt" in selectedCapability.catalogTypes
                    "audio_sts" -> selectedCapability != null && selectedCapability.speechToSpeech && "audioSts" in selectedCapability.catalogTypes
                    else -> false
                }
                val sameModel = if (sameModelSupported) mediaTaskModels.firstOrNull {
                    it.id.removePrefix("gisoo:") == model.trim()
                } else null
                if (sameModel != null) {
                    selectedMediaTaskModel = sameModel
                    showMediaCostConfirmation = true
                } else {
                    showMediaModelPicker = true
                }
            } catch (e: Exception) {
                error = e.message ?: "دریافت مدل‌های ابزار صوتی ناموفق بود."
            } finally { loadingMediaModels = false }
        }
    }

    fun selectMediaModel(item: EmaMediaModel) {
        selectedMediaTaskModel = item
        showMediaModelPicker = false
        if (mediaTaskType == "audio_tts") {
            scope.launch {
                try {
                    val session = authSession ?: authClient.restoreSession()
                        ?: throw IllegalStateException("برای ساخت صدا وارد حساب EMA شو.")
                    authSession = session
                    mediaSpeechEstimate = mediaTaskClient.estimateSpeech(session.accessToken, item.id, mediaTaskPrompt)
                    showMediaCostConfirmation = true
                } catch (e: Exception) {
                    selectedMediaTaskModel = null
                    error = e.message ?: "برآورد هزینه گفتار ناموفق بود."
                }
            }
        } else {
            showMediaCostConfirmation = true
        }
    }

    LaunchedEffect(Unit) {
        // Persist the fresh launch conversation ID without restoring the previous chat.
        conversationStore.setConversationId(conversationId)
        val restored = authClient.restoreSession()
        authSession = restored
        if (restored != null) {
            authDisplayName = client.loadDisplayName(restored.accessToken)
            runCatching {
                // A new blank chat is created on every app launch. History is restored
                // only after the user explicitly selects an item in the history drawer.
                cloudConversations = conversationSyncClient.loadRecent(restored.accessToken, limit = 10)
            }.onFailure { error = "دریافت فهرست تاریخچه انجام نشد: ${it.message}" }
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
    val audioFilePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            try {
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("خواندن فایل صوتی ممکن نشد.")
                if (bytes.size !in 1024..(24 * 1024 * 1024)) throw IllegalStateException("حجم فایل باید بین ۱ کیلوبایت و ۲۴ مگابایت باشد.")
                selectedAudioBytes = bytes
                selectedAudioMime = context.contentResolver.getType(uri) ?: "audio/mpeg"
                selectedAudioName = uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() } ?: "ema-audio.m4a"
                val duration = runCatching {
                    val retriever = android.media.MediaMetadataRetriever()
                    retriever.setDataSource(context, uri)
                    val value = retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 60000L
                    retriever.release()
                    (value / 1000L).toInt().coerceIn(1, 3600)
                }.getOrDefault(60)
                selectedAudioSeconds = duration
                showAudioActionPicker = true
                error = ""
            } catch (e: Exception) {
                error = e.message ?: "خواندن فایل صوتی ناموفق بود."
            }
        }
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

    fun playGeneratedMedia(path: String, mimeType: String?) {
        val file = File(path)
        if (!file.exists()) {
            error = "فایل خروجی دیگر در حافظهٔ برنامه وجود ندارد."
            return
        }
        if (mimeType?.startsWith("video/") == true) {
            runCatching {
                val uri = androidx.core.content.FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                context.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, mimeType).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            }.onFailure { error = "برای پخش ویدئو، یک پخش‌کنندهٔ ویدئو روی گوشی لازم است." }
            return
        }
        stopSpeech()
        try {
            val player = MediaPlayer()
            mediaPlayer = player
            speechPlaying = true
            player.setDataSource(file.absolutePath)
            player.setOnPreparedListener { prepared -> if (mediaPlayer === prepared) prepared.start() }
            player.setOnCompletionListener { completed ->
                if (mediaPlayer === completed) mediaPlayer = null
                completed.release()
                speechPlaying = false
                speechPaused = false
            }
            player.setOnErrorListener { failed, _, _ ->
                if (mediaPlayer === failed) mediaPlayer = null
                failed.release()
                speechPlaying = false
                speechPaused = false
                error = "پخش فایل خروجی ناموفق بود."
                true
            }
            player.prepareAsync()
        } catch (e: Exception) {
            mediaPlayer?.runCatching { release() }
            mediaPlayer = null
            speechPlaying = false
            error = e.message ?: "پخش فایل خروجی ناموفق بود."
        }
    }

    fun shareGeneratedMedia(path: String, mimeType: String?) {
        val file = File(path)
        if (!file.exists()) {
            error = "فایل خروجی دیگر در حافظهٔ برنامه وجود ندارد."
            return
        }
        runCatching {
            val uri = androidx.core.content.FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).setType(mimeType ?: "*/*")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            context.startActivity(Intent.createChooser(intent, "اشتراک‌گذاری خروجی EMA"))
        }.onFailure { error = it.message ?: "اشتراک‌گذاری فایل ناموفق بود." }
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
            runCatching {
                val session = authSession ?: authClient.restoreSession()
                if (session != null) {
                    authSession = session
                    cloudConversations = conversationSyncClient.loadRecent(session.accessToken, limit = 10)
                }
            }
            val nextId = java.util.UUID.randomUUID().toString()
            conversationId = nextId
            conversationStore.setConversationId(nextId)
            messages.clear()
            error = ""
        }
    }

    fun openPreviousConversation(conversation: CloudConversation) {
        if (busy) return
        scope.launch {
            messages.clear()
            messages.addAll(conversationSyncClient.restoreMessages(conversation))
            conversationId = conversation.id
            conversationStore.setConversationId(conversation.id)
            conversationStore.save(messages)
            error = ""
            drawerState.close()
        }
    }

    fun executeMediaTask(modelChoice: EmaMediaModel) {
        val taskType = mediaTaskType
        val taskPrompt = mediaTaskPrompt.trim().ifBlank {
            when (taskType) {
                "audio_stt" -> "تبدیل فایل صوتی $selectedAudioName به متن"
                "audio_sts" -> "تغییر صدای فایل $selectedAudioName"
                else -> ""
            }
        }
        val reference = selectedImageBase64
        val seconds = if (taskType == "audio_stt" || taskType == "audio_sts") selectedAudioSeconds.coerceIn(1, 3600) else mediaTaskSeconds.toIntOrNull()?.coerceIn(1, 60) ?: 5
        if (taskType in setOf("audio_stt", "audio_sts") && selectedAudioBytes == null) {
            error = "ابتدا فایل صوتی را انتخاب کن."
            return
        }
        if (taskPrompt.isBlank()) {
            error = "توضیح ساخت رسانه را بنویس."
            return
        }
        showMediaCostConfirmation = false
        showMediaModelPicker = false
        prompt = ""
        selectedImageBase64 = null
        selectedImage = null
        imageMode = false
        messages.add(ChatMessage(taskPrompt, true))
        busy = true
        error = ""
        scope.launch {
            try {
                val session = authSession ?: authClient.restoreSession()
                    ?: throw IllegalStateException("نشست EMA منقضی شده است؛ دوباره وارد شو.")
                authSession = session
                when (taskType) {
                    "image" -> {
                        val generated = mediaTaskClient.generateImage(session.accessToken, modelChoice.id, taskPrompt, reference)
                        val bytes = generated.bytes ?: throw IllegalStateException("فایل تصویر تولیدشده دریافت نشد.")
                        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                            ?: throw IllegalStateException("تصویر تولیدشده قابل نمایش نیست.")
                        dataStore.saveImage(bitmap, taskPrompt)
                        albumImages = dataStore.images()
                        messages.add(ChatMessage("تصویر ساخته شد و در آلبوم EMA ذخیره شد.", false, bitmap.asImageBitmap()))
                    }
                    "music" -> {
                        val generated = mediaTaskClient.generateMusic(session.accessToken, modelChoice.id, taskPrompt, seconds)
                        if (generated.bytes != null) {
                            val folder = context.getExternalFilesDir(android.os.Environment.DIRECTORY_MUSIC) ?: context.cacheDir
                            val output = File(folder, "EMA_music_${System.currentTimeMillis()}.mp3")
                            output.writeBytes(generated.bytes)
                            messages.add(ChatMessage("🎵 موسیقی ساخته شد و ذخیره شد: ${output.name}", false, filePath = output.absolutePath, fileMimeType = "audio/mpeg"))
                        } else {
                            val detail = generated.url?.let { "\nلینک فایل: $it" } ?: generated.text
                            messages.add(ChatMessage("🎵 موسیقی: $detail", false))
                        }
                    }
                    "audio_tts" -> {
                        val bytes = mediaTaskClient.synthesizeSpeech(session.accessToken, modelChoice.id, taskPrompt)
                        val folder = context.getExternalFilesDir(android.os.Environment.DIRECTORY_MUSIC) ?: context.cacheDir
                        val output = File(folder, "EMA_voice_${System.currentTimeMillis()}.mp3")
                        output.writeBytes(bytes)
                        messages.add(ChatMessage("صدای فارسی ساخته شد و ذخیره شد: ${output.name}", false, filePath = output.absolutePath, fileMimeType = "audio/mpeg"))
                    }
                    "audio_stt" -> {
                        val bytes = selectedAudioBytes ?: throw IllegalStateException("ابتدا فایل صوتی را انتخاب کن.")
                        val transcript = mediaTaskClient.transcribeAudio(session.accessToken, modelChoice.id, bytes, selectedAudioName, selectedAudioMime)
                        messages.add(ChatMessage("متن تشخیص‌داده‌شده از فایل صوتی:\n\n$transcript", false))
                    }
                    "audio_sts" -> {
                        val bytes = selectedAudioBytes ?: throw IllegalStateException("ابتدا فایل صوتی را انتخاب کن.")
                        val converted = mediaTaskClient.changeVoice(session.accessToken, modelChoice.id, bytes, selectedAudioName, selectedAudioMime)
                        val folder = context.getExternalFilesDir(android.os.Environment.DIRECTORY_MUSIC) ?: context.cacheDir
                        val output = File(folder, "EMA_voice_changed_${System.currentTimeMillis()}.mp3")
                        output.writeBytes(converted)
                        messages.add(ChatMessage("تغییر صدا انجام شد و فایل ذخیره شد: ${output.name}", false, filePath = output.absolutePath, fileMimeType = "audio/mpeg"))
                    }
                    "video" -> {
                        val job = mediaTaskClient.createVideo(session.accessToken, modelChoice.id, taskPrompt, seconds, reference)
                        messages.add(ChatMessage("درخواست ویدئو ثبت شد. شناسه پیگیری: ${job.id}\nوضعیت: ${job.status}", false))
                        var latest = job
                        var attempts = 0
                        while (attempts < 90 && latest.status.lowercase() !in listOf("completed", "succeeded", "success", "failed", "cancelled", "error")) {
                            kotlinx.coroutines.delay(8000)
                            latest = mediaTaskClient.checkVideo(session.accessToken, job.id)
                            attempts++
                        }
                        if (latest.status.lowercase() in listOf("completed", "succeeded", "success")) {
                            val bytes = mediaTaskClient.downloadVideo(session.accessToken, job.id)
                            val folder = context.getExternalFilesDir(android.os.Environment.DIRECTORY_MOVIES) ?: context.cacheDir
                            val output = File(folder, "EMA_${System.currentTimeMillis()}.mp4")
                            output.writeBytes(bytes)
                            messages.add(ChatMessage("ویدئو آماده شد و در حافظهٔ برنامه ذخیره شد: ${output.name}", false, filePath = output.absolutePath, fileMimeType = "video/mp4"))
                        } else if (latest.status.lowercase() in listOf("failed", "cancelled", "error")) {
                            throw IllegalStateException("ساخت ویدئو با وضعیت ${latest.status} متوقف شد.")
                        } else {
                            messages.add(ChatMessage("ساخت ویدئو هنوز ادامه دارد. شناسه پیگیری: ${job.id}", false))
                        }
                    }
                }
                conversationSyncClient.save(session.accessToken, session.userId, conversationId, messages.toList())
            } catch (e: Exception) {
                error = e.message ?: "اجرای ابزار رسانه‌ای ناموفق بود."
            } finally { busy = false }
        }
    }

    fun executeAppBuild(brief: String) {
        val requestText = brief.trim()
        if (requestText.isBlank() || busy) return
        showAppBuilderPanel = false
        prompt = ""
        mediaTaskType = "app_builder"
        messages.add(ChatMessage("درخواست ساخت پروژه اندروید: $requestText", true))
        busy = true
        error = ""
        scope.launch {
            try {
                val session = authSession ?: authClient.restoreSession()
                    ?: throw IllegalStateException("برای ساخت پروژه ابتدا وارد حساب EMA شو.")
                authSession = session
                val zip = appProjectBuilderClient.generateAndroidProject(context, session.accessToken, requestText)
                messages.add(ChatMessage(
                    "پروژهٔ سورس آماده شد: ${zip.name}\nاین فایل ZIP پروژهٔ Android Studio است؛ هنوز APK نهاییِ کامپایل و امضاشده نیست.",
                    false,
                    filePath = zip.absolutePath,
                    fileMimeType = "application/zip"
                ))
                conversationSyncClient.save(session.accessToken, session.userId, conversationId, messages.toList())
            } catch (e: Exception) {
                error = e.message ?: "ساخت پروژهٔ اندروید ناموفق بود."
            } finally {
                busy = false
                mediaTaskType = ""
            }
        }
    }

    fun sendMessage(speakAnswer: Boolean = false, paidConfirmed: Boolean = false) {
        val question = prompt.trim()
        val imageToSend = selectedImageBase64
        val imagePreview = selectedImage
        if ((question.isBlank() && imageToSend.isNullOrBlank()) || busy) return
        if (question.isNotBlank() && isAppBuildRequest(question) && !paidConfirmed) {
            appBuilderBrief = question
            showAppBuilderPanel = true
            prompt = ""
            return
        }
        val explicitResearchRequest = isResearchRequest(question)
        if (explicitResearchRequest) searchMode = true
        val detectedMediaTask = detectMediaTaskType(question, imageToSend != null) ?: if (imageMode) "image" else null
        if (detectedMediaTask != null && !paidConfirmed) {
            mediaTaskType = detectedMediaTask
            mediaTaskPrompt = question.ifBlank {
                if (detectedMediaTask == "image") "این تصویر را مطابق توضیحات ویرایش کن." else ""
            }
            mediaTaskSeconds = Regex("(\\d{1,2})\\s*(?:ثانیه|second|seconds)").find(question)?.groupValues?.get(1) ?: if (detectedMediaTask == "music") "30" else "5"
            scope.launch {
                loadingMediaModels = true
                error = ""
                try {
                    val session = authSession ?: authClient.restoreSession()
                        ?: throw IllegalStateException("برای استفاده از ابزارهای ساخت رسانه ابتدا وارد حساب EMA شو.")
                    authSession = session
                    mediaTaskModels = mediaTaskClient.listModels(session.accessToken, detectedMediaTask)
                    if (mediaTaskModels.isEmpty()) throw IllegalStateException("برای این بخش فعلاً مدل قابل‌استفاده‌ای در کاتالوگ زنده پیدا نشد.")
                    val selectedCapability = if (useSelectedGisooModel && model.isNotBlank()) {
                        runCatching { modelCapabilityClient.inspect(session.accessToken, model.trim()) }.getOrNull()
                    } else null
                    val capabilityAndCatalogMatch = when (detectedMediaTask) {
                        "image" -> selectedCapability != null && selectedCapability.imageGeneration && "image" in selectedCapability.catalogTypes
                        "video" -> selectedCapability != null && selectedCapability.videoGeneration && "video" in selectedCapability.catalogTypes
                        "music" -> selectedCapability != null && selectedCapability.musicGeneration && "music" in selectedCapability.catalogTypes
                        "audio_tts" -> selectedCapability != null && selectedCapability.textToSpeech && "audioTts" in selectedCapability.catalogTypes
                        else -> false
                    }
                    val sameModelExecutor = if (capabilityAndCatalogMatch) {
                        mediaTaskModels.firstOrNull { it.id.removePrefix("gisoo:") == model.trim() }
                    } else null
                    if (sameModelExecutor != null) {
                        selectedMediaTaskModel = sameModelExecutor
                        if (detectedMediaTask == "audio_tts") {
                            mediaSpeechEstimate = mediaTaskClient.estimateSpeech(session.accessToken, sameModelExecutor.id, mediaTaskPrompt)
                        }
                        showMediaCostConfirmation = true
                    } else {
                        showMediaModelPicker = true
                    }
                } catch (e: Exception) {
                    error = e.message ?: "دریافت مدل‌های رسانه‌ای ناموفق بود."
                } finally { loadingMediaModels = false }
            }
            return
        }
        if (useSelectedGisooModel && !paidConfirmed && !searchMode) {
            scope.launch {
                try {
                    val session = authSession ?: authClient.restoreSession()
                        ?: throw IllegalStateException("برای استفاده از مدل انتخابی ابتدا وارد حساب EMA شو.")
                    authSession = session
                    paidChatEstimate = client.estimatePaidGisooChat(session.accessToken, model.trim(), question.ifBlank { "تحلیل تصویر پیوست‌شده" })
                    showPaidChatConfirmation = true
                } catch (e: Exception) { error = e.message ?: "برآورد هزینه مدل ناموفق بود." }
            }
            return
        }
        val finalQuestion = question.ifBlank { "این تصویر را با جزئیات بررسی و تحلیل کن." }
        val shouldGenerateImage = imageMode || isImageGenerationRequest(finalQuestion)
        prompt = ""
        selectedImageBase64 = null
        selectedImage = null
        messages.add(ChatMessage(if (shouldGenerateImage) "ساخت تصویر: $finalQuestion" else finalQuestion, true, imagePreview))
        busy = true
        error = ""
        scope.launch {
            try {
                if (shouldGenerateImage) {
                    val bitmap = imageClient.generate(baseUrl, apiKey, imageModel, finalQuestion)
                    dataStore.saveImage(bitmap, finalQuestion)
                    albumImages = dataStore.images()
                    messages.add(ChatMessage("تصویر ساخته شد و در آلبوم ذخیره شد.", false, bitmap.asImageBitmap()))
                    val imageSession = authSession ?: authClient.restoreSession()
                    if (imageSession != null) {
                        authSession = imageSession
                        conversationSyncClient.save(imageSession.accessToken, imageSession.userId, conversationId, messages.toList())
                    }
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
                            ?: throw IllegalStateException("برای پژوهش عمیق رایگان ابتدا وارد حساب EMA شو.")
                        authSession = researchSession
                        val report = client.sendFreeEma(researchSession.accessToken, researchPrompt)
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
                        if (useSelectedGisooModel) {
                            client.sendPaidGisooChat(session.accessToken, model.trim(), memoryAwarePrompt, imageToSend)
                        } else {
                            client.sendFreeEma(session.accessToken, memoryAwarePrompt, imageToSend)
                        }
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
            } finally {
                busy = false
                if (explicitResearchRequest) searchMode = false
            }
        }
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            conversationStore.save(messages)
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Gold, onPrimary = Ink, background = Ink, onBackground = Color(0xFFF2F0EA),
            surface = Panel, onSurface = Color(0xFFF2F0EA), surfaceVariant = Color(0xFF292C33),
            onSurfaceVariant = Color(0xFFE0DED8), secondary = Color(0xFFB7A17C)
        )
    ) {
        ModalNavigationDrawer(
            drawerState = drawerState,
            gesturesEnabled = true,
            drawerContent = {
                ModalDrawerSheet(drawerContainerColor = Panel, drawerContentColor = Color.White) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("گفت‌وگوهای قبلی", color = Gold, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        Text("با باز کردن برنامه، یک گفت‌وگوی تازه می‌بینی. مکالمه‌های قبلی اینجا باقی می‌مانند.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        Button(
                            onClick = {
                                scope.launch { drawerState.close() }
                                startNewChat()
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.AddComment, null)
                            Spacer(Modifier.width(8.dp))
                            Text("گفت‌وگوی جدید")
                        }
                        HorizontalDivider(color = Color(0xFF383B42))
                        if (cloudConversations.isEmpty()) {
                            Text("هنوز گفت‌وگوی ابری‌ای پیدا نشد. برای همگام‌سازی تاریخچه وارد حساب EMA شو.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        } else {
                            LazyColumn(
                                modifier = Modifier.fillMaxWidth().weight(1f, fill = false),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                items(cloudConversations, key = { it.id }) { conversation ->
                                    NavigationDrawerItem(
                                        label = {
                                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                                Text(conversation.title.ifBlank { "گفت‌وگوی قبلی" }, maxLines = 2)
                                                Text("باز کردن مکالمه", color = Muted, style = MaterialTheme.typography.labelSmall)
                                            }
                                        },
                                        selected = conversation.id == conversationId,
                                        onClick = { openPreviousConversation(conversation) },
                                        icon = { Icon(Icons.Default.ChatBubbleOutline, null) },
                                        colors = NavigationDrawerItemDefaults.colors(
                                            selectedContainerColor = Color(0xFF34302A),
                                            selectedTextColor = Gold,
                                            selectedIconColor = Gold,
                                            unselectedTextColor = Color.White,
                                            unselectedIconColor = Muted
                                        )
                                    )
                                }
                            }
                        }
                    }
                }
            }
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
                        IconButton(onClick = {
                            scope.launch {
                                val session = authSession ?: authClient.restoreSession()
                                if (session != null) {
                                    authSession = session
                                    runCatching { cloudConversations = conversationSyncClient.loadRecent(session.accessToken, limit = 10) }
                                        .onFailure { error = "تاریخچه دریافت نشد: ${it.message}" }
                                }
                                drawerState.open()
                            }
                        }) {
                            Icon(Icons.Default.History, contentDescription = "تاریخچه گفتگوها", tint = Gold)
                        }
                        IconButton(onClick = {
                            scope.launch {
                                loadingGisooModels = true
                                try {
                                    val session = authSession ?: authClient.restoreSession()
                                        ?: throw IllegalStateException("برای دریافت مدل‌های زنده وارد حساب EMA شو.")
                                    authSession = session
                                    gisooChatModels = modelCapabilityClient.listChatModels(session.accessToken)
                                    showGisooModelPicker = true
                                } catch (e: Exception) {
                                    error = e.message ?: "دریافت فهرست مدل‌ها ناموفق بود."
                                    // Keep the picker available so EMA Free remains selectable
                                    // even before sign-in or when the paid catalog is unavailable.
                                    showGisooModelPicker = true
                                } finally { loadingGisooModels = false }
                            }
                        }, enabled = !loadingGisooModels) {
                            Icon(Icons.Default.Tune, contentDescription = "انتخاب مدل گفتگو", tint = Gold)
                        }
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
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                    Image(bitmap = selectedImage!!, contentDescription = "تصویر انتخاب‌شده", modifier = Modifier.size(58.dp).background(Panel, RoundedCornerShape(12.dp)), contentScale = ContentScale.Crop)
                                    Text("عکس آماده است؛ انتخاب کن چه کاری انجام بدهم.", color = Muted, style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
                                    TextButton(onClick = { selectedImage = null; selectedImageBase64 = null }) { Text("حذف", color = Gold) }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    TextButton(onClick = { prompt = "این تصویر را با جزئیات تحلیل کن." }) { Text("تحلیل عکس", color = Gold) }
                                    TextButton(onClick = { prompt = "این تصویر را ویرایش کن و کیفیت آن را بهتر کن." }) { Text("ویرایش تصویر", color = Gold) }
                                    TextButton(onClick = { prompt = "پس‌زمینه این تصویر را حذف کن و خروجی شفاف بده." }) { Text("حذف پس‌زمینه", color = Gold) }
                                }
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
                                        text = { Text("انتخاب فایل صوتی؛ تبدیل به متن یا تغییر صدا") },
                                        leadingIcon = { Icon(Icons.Default.AudioFile, null) },
                                        onClick = { showAttachMenu = false; audioFilePicker.launch(arrayOf("audio/*")) }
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
                        Text(
                            when {
                                searchMode -> "در حال جست‌وجو و بررسی منابع…"
                                imageMode -> "در حال ساخت تصویر…"
                                mediaTaskType == "image" -> "در حال ساخت یا ویرایش تصویر…"
                                mediaTaskType == "video" -> "در حال ساخت و دریافت ویدئو…"
                                mediaTaskType == "music" -> "در حال ساخت موسیقی…"
                                mediaTaskType == "audio_tts" -> "در حال ساخت صدای فارسی…"
                                mediaTaskType == "audio_stt" -> "در حال تبدیل گفتار به متن…"
                                mediaTaskType == "audio_sts" -> "در حال تغییر صدا…"
                                mediaTaskType == "app_builder" -> "در حال تولید فایل‌های پروژهٔ اندروید…"
                                else -> "دارم فکر می‌کنم…"
                            },
                            color = Gold,
                            style = MaterialTheme.typography.labelMedium
                        )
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
                                    msg.filePath?.let { path ->
                                        Spacer(Modifier.height(6.dp))
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Icon(
                                                when {
                                                    msg.fileMimeType?.startsWith("video/") == true -> Icons.Default.Movie
                                                    msg.fileMimeType == "application/zip" -> Icons.Default.FolderZip
                                                    else -> Icons.Default.AudioFile
                                                },
                                                contentDescription = null,
                                                tint = Gold
                                            )
                                            if (msg.fileMimeType != "application/zip") {
                                                TextButton(onClick = { playGeneratedMedia(path, msg.fileMimeType) }) {
                                                    Icon(Icons.Default.PlayArrow, contentDescription = null, tint = Gold)
                                                    Text(if (msg.fileMimeType?.startsWith("video/") == true) "پخش ویدئو" else "پخش فایل صوتی", color = Gold)
                                                }
                                            }
                                            TextButton(onClick = { shareGeneratedMedia(path, msg.fileMimeType) }) {
                                                Icon(Icons.Default.Share, contentDescription = null, tint = Gold)
                                                Text(if (msg.fileMimeType == "application/zip") "اشتراک پروژه ZIP" else "اشتراک‌گذاری", color = Gold)
                                            }
                                        }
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
                    item(key = "ema-audio-action-panel") {
                        if (showAudioActionPicker) {
                            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("فایل صوتی آماده است", color = Gold, fontWeight = FontWeight.Bold)
                                    Text(selectedAudioName, color = Color.White)
                                    Text("مدت تقریبی: $selectedAudioSeconds ثانیه", color = Muted)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(onClick = { showAudioActionPicker = false; loadMediaModelsForTask("audio_stt") }) { Text("تبدیل به متن") }
                                        OutlinedButton(onClick = { showAudioActionPicker = false; loadMediaModelsForTask("audio_sts") }) { Text("تغییر صدا") }
                                        TextButton(onClick = { showAudioActionPicker = false }) { Text("انصراف") }
                                    }
                                }
                            }
                        }
                    }
                    item(key = "ema-app-builder-panel") {
                        if (showAppBuilderPanel) {
                            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                                    Text("سازندهٔ اپلیکیشن اندروید", color = Gold, fontWeight = FontWeight.Bold)
                                    Text("ایما ساختار پروژه و فایل‌های Kotlin را تولید و در یک فایل ZIP بسته‌بندی می‌کند.", color = Muted, style = MaterialTheme.typography.bodySmall)
                                    OutlinedTextField(
                                        value = appBuilderBrief,
                                        onValueChange = { appBuilderBrief = it },
                                        modifier = Modifier.fillMaxWidth(),
                                        minLines = 3,
                                        maxLines = 7,
                                        label = { Text("توضیح اپلیکیشن") },
                                        placeholder = { Text("مثلاً یک اپ مدیریت هزینه با ثبت درآمد، نمودار ماهانه و ذخیره اطلاعات روی گوشی…") }
                                    )
                                    Text("خروجی فعلی سورس پروژهٔ Android Studio است، نه APK آمادهٔ نصب. ساخت ابری APK هنوز به سرویس Build متصل نشده است.", color = Color(0xFFFFC58A), style = MaterialTheme.typography.bodySmall)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(onClick = { executeAppBuild(appBuilderBrief) }, enabled = appBuilderBrief.isNotBlank() && !busy) {
                                            Text("تولید پروژه و ZIP")
                                        }
                                        TextButton(onClick = { showAppBuilderPanel = false }) { Text("انصراف", color = Muted) }
                                    }
                                }
                            }
                        }
                    }
                    item(key = "ema-media-model-picker") {
                        if (showMediaModelPicker) {
                            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("انتخاب مدل ${when (mediaTaskType) { "image" -> "تصویر"; "video" -> "ویدئو"; "music" -> "موسیقی"; "audio_tts" -> "صدای فارسی"; "audio_stt" -> "تبدیل گفتار به متن"; "audio_sts" -> "تغییر صدا"; else -> "رسانه" }}", color = Gold, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                        TextButton(onClick = { showMediaModelPicker = false }) { Text("بستن") }
                                    }
                                    if (mediaTaskType == "video" || mediaTaskType == "music") {
                                        OutlinedTextField(
                                            value = mediaTaskSeconds,
                                            onValueChange = { mediaTaskSeconds = it.filter(Char::isDigit).take(2) },
                                            label = { Text("مدت خروجی به ثانیه") },
                                            singleLine = true,
                                            modifier = Modifier.fillMaxWidth()
                                        )
                                    }
                                    if (loadingMediaModels) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Gold)
                                    mediaTaskModels.forEach { item ->
                                        Column(Modifier.fillMaxWidth().clickable { selectMediaModel(item) }.padding(vertical = 9.dp)) {
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Text(item.name, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                                if (item.free) Text("رایگان", color = Color(0xFF9BE5C4), style = MaterialTheme.typography.labelSmall)
                                            }
                                            Text("${item.provider} · ${item.id}", color = Muted, style = MaterialTheme.typography.labelSmall)
                                            if (item.description.isNotBlank()) Text(item.description, color = Muted, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                                            Divider(color = Color(0xFF383B42))
                                        }
                                    }
                                }
                            }
                        }
                    }
                    item(key = "ema-media-cost-confirmation") {
                        if (showMediaCostConfirmation) {
                            val chosen = selectedMediaTaskModel
                            val estimate = if (mediaTaskType == "audio_tts") mediaSpeechEstimate?.first
                                else chosen?.let { mediaTaskClient.estimateCredits(mediaTaskType, it, mediaTaskSeconds.toIntOrNull() ?: 5) }
                            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("تأیید اجرای ابزار", color = Gold, fontWeight = FontWeight.Bold)
                                    Text(chosen?.name.orEmpty(), color = Color.White, fontWeight = FontWeight.SemiBold)
                                    if (estimate == 0) {
                                        Text("این مدل رایگان است؛ از کیف پول EMA کردیتی کسر نمی‌شود.", color = Color(0xFF9BE5C4), fontWeight = FontWeight.Bold)
                                    } else if (estimate != null) {
                                        Text("برآورد هزینه: حدود $estimate کردیت", color = Color(0xFF9BE5C4), fontWeight = FontWeight.Bold)
                                        if (mediaTaskType == "audio_tts") Text("موجودی کیف پول: ${mediaSpeechEstimate?.second ?: 0} کردیت", color = Muted)
                                        Text("هزینه نهایی طبق مصرف واقعی سرور محاسبه می‌شود.", color = Muted, style = MaterialTheme.typography.bodySmall)
                                    } else {
                                        Text("تعرفه قابل محاسبه دریافت نشد؛ برای جلوگیری از هزینه نامعلوم اجرا غیرفعال است.", color = Color(0xFFFF9B91))
                                    }
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(
                                            enabled = chosen != null && estimate != null &&
                                                (estimate == 0 || mediaTaskType != "audio_tts" || (mediaSpeechEstimate?.second ?: 0) >= estimate) && !busy,
                                            onClick = { chosen?.let { executeMediaTask(it) }; selectedMediaTaskModel = null; mediaSpeechEstimate = null }
                                        ) { Text("تأیید و اجرا") }
                                        TextButton(onClick = { showMediaCostConfirmation = false; selectedMediaTaskModel = null; mediaSpeechEstimate = null }) { Text("انصراف", color = Muted) }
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

        if (showGisooModelPicker) {
            AlertDialog(
                onDismissRequest = { showGisooModelPicker = false },
                containerColor = Panel,
                title = { Text("انتخاب مدل گفتگو", color = Gold) },
                text = {
                    LazyColumn(modifier = Modifier.heightIn(max = 420.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        item {
                            Column(
                                Modifier.fillMaxWidth().clickable {
                                    useSelectedGisooModel = false
                                    store.saveUseSelectedGisooModel(false)
                                    showGisooModelPicker = false
                                }.padding(vertical = 10.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text("EMA رایگان", color = Color.White, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                    Text("پیشنهادی", color = Color(0xFF9BE5C4), style = MaterialTheme.typography.labelSmall)
                                }
                                Text("چت عادی رایگان EMA؛ انتخاب مدل‌های دیگر همچنان در دسترس است.", color = Muted, style = MaterialTheme.typography.bodySmall)
                            }
                            Divider(color = Color(0xFF383B42))
                        }
                        items(gisooChatModels) { item ->
                            Column(
                                Modifier.fillMaxWidth().clickable {
                                    model = item.id
                                    useSelectedGisooModel = true
                                    store.saveUseSelectedGisooModel(true)
                                    modelCapabilitiesText = ""
                                    showGisooModelPicker = false
                                }.padding(vertical = 9.dp)
                            ) {
                                Text(item.name, color = Color.White, fontWeight = FontWeight.SemiBold)
                                Text(item.id, color = Color(0xFF9BE5C4), style = MaterialTheme.typography.labelSmall)
                                if (item.description.isNotBlank()) Text(item.description, color = Muted, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                            }
                            Divider(color = Color(0xFF383B42))
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { showGisooModelPicker = false }) { Text("بستن", color = Gold) } }
            )
        }

        if (showPaidChatConfirmation) {
            val estimate = paidChatEstimate
            AlertDialog(
                onDismissRequest = { showPaidChatConfirmation = false; paidChatEstimate = null },
                containerColor = Panel,
                title = { Text("تأیید هزینه مدل انتخابی", color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("این پیام با مدل گیسوی انتخاب‌شده اجرا می‌شود و از چت رایگان استفاده نمی‌کند.", color = Color.White)
                        if (estimate != null) {
                            Text("برآورد هزینه: ${estimate.first} کردیت", color = Color(0xFF9BE5C4), fontWeight = FontWeight.Bold)
                            Text("موجودی کیف پول: ${estimate.second} کردیت", color = Muted)
                            if (estimate.second < estimate.first) Text("موجودی برای این درخواست کافی نیست.", color = Color(0xFFFF9A9A))
                        }
                        Text("هزینه نهایی بر اساس مصرف واقعی محاسبه می‌شود. بدون تأیید، هیچ درخواست پولی ارسال نمی‌شود.", color = Muted, style = MaterialTheme.typography.bodySmall)
                    }
                },
                confirmButton = {
                    TextButton(
                        enabled = estimate != null && estimate.second >= estimate.first && !busy,
                        onClick = { showPaidChatConfirmation = false; paidChatEstimate = null; sendMessage(paidConfirmed = true) }
                    ) { Text("تأیید و اجرا", color = Gold) }
                },
                dismissButton = {
                    TextButton(onClick = { showPaidChatConfirmation = false; paidChatEstimate = null }) { Text("انصراف", color = Muted) }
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
                        OutlinedButton(
                            onClick = {
                                scope.launch {
                                    loadingGisooModels = true
                                    try {
                                        val session = authSession ?: authClient.restoreSession()
                                            ?: throw IllegalStateException("برای دریافت مدل‌ها ابتدا وارد حساب EMA شو.")
                                        authSession = session
                                        gisooChatModels = modelCapabilityClient.listChatModels(session.accessToken)
                                        if (gisooChatModels.isEmpty()) throw IllegalStateException("مدلی در کاتالوگ زنده گیسو پیدا نشد.")
                                        showGisooModelPicker = true
                                    } catch (e: Exception) { modelCapabilitiesText = e.message ?: "دریافت مدل‌ها ناموفق بود." }
                                    finally { loadingGisooModels = false }
                                }
                            },
                            enabled = !loadingGisooModels,
                            modifier = Modifier.fillMaxWidth()
                        ) { Text(if (loadingGisooModels) "در حال دریافت فهرست زنده…" else "انتخاب از مدل‌های زنده گیسو") }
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
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("استفاده از مدل انتخابی گیسو برای چت", color = Color.White, fontWeight = FontWeight.SemiBold)
                                Text("فقط پس از نمایش هزینه و تأیید تو؛ چت رایگان پیش‌فرض خاموش می‌ماند.", color = Muted, style = MaterialTheme.typography.bodySmall)
                            }
                            Switch(checked = useSelectedGisooModel, onCheckedChange = { useSelectedGisooModel = it })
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
                        store.saveUseSelectedGisooModel(useSelectedGisooModel)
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

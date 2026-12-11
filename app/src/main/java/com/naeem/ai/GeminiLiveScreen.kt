package com.naeem.ai

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.sqrt

private fun safeLiveText(value: String): String = value.replace(Regex("(?i)gemini|gisoo(?:\\.pro)?"), "ایما")

private data class GeminiLiveGrant(
    val model: String,
    val sessionLimitSeconds: Int,
    val sessionsRemainingToday: Int,
    val unlimited: Boolean,
    val provider: String,
    val ephemeralToken: String = "",
    val fallbackReason: String = ""
)

private class GeminiLiveClient(private val context: Context) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()
    @Volatile private var socket: WebSocket? = null
    @Volatile private var recorder: AudioRecord? = null
    @Volatile private var player: AudioTrack? = null
    @Volatile private var echoCanceler: AcousticEchoCanceler? = null
    @Volatile private var noiseSuppressor: NoiseSuppressor? = null
    @Volatile private var recording = false
    @Volatile private var playbackRunning = false
    @Volatile private var outputPlaying = false
    @Volatile var onAudioLevel: ((Float, Boolean) -> Unit)? = null
    private val audioQueue = ArrayBlockingQueue<ByteArray>(64)
    @Volatile private var ready = false
    private val mainHandler = Handler(Looper.getMainLooper())
    @Volatile private var setupTimeout: Runnable? = null

    suspend fun requestGrant(gateway: String, accessToken: String, modelId: String): GeminiLiveGrant =
        if (modelId.startsWith("gemini-", ignoreCase = true)) {
            requestGeminiGrant(gateway, accessToken, modelId)
        } else {
            requestGisooGrant(gateway, accessToken, modelId)
        }

    private suspend fun requestGeminiGrant(gateway: String, accessToken: String, modelId: String): GeminiLiveGrant = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(gateway.trimEnd('/') + "/v1/live/gemini/token")
            .header("Authorization", "Bearer $accessToken")
            .post(JSONObject().put("model", modelId).toString().toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }.getOrNull()
                throw IllegalStateException(message?.takeIf { it.isNotBlank() } ?: "دریافت دسترسی گفت‌وگوی زنده ناموفق بود.")
            }
            val json = JSONObject(raw)
            val token = json.optString("token")
            check(token.startsWith("auth_tokens/")) { "توکن موقت Gemini معتبر نیست." }
            GeminiLiveGrant(
                model = json.optString("model", "gemini-3.8-live"),
                sessionLimitSeconds = json.optInt("session_limit_seconds", 600).coerceIn(30, 3600),
                sessionsRemainingToday = json.optInt("sessions_remaining_today", 999).coerceIn(0, 999),
                unlimited = false,
                provider = "gemini",
                ephemeralToken = token
            )
        }
    }

    suspend fun requestGisooGrant(gateway: String, accessToken: String, modelId: String): GeminiLiveGrant = withContext(Dispatchers.IO) {
        val payload = JSONObject().put("model", modelId)
        val request = Request.Builder()
            .url(gateway.trimEnd('/') + "/v1/live/token")
            .header("Authorization", "Bearer $accessToken")
            .post(payload.toString().toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }.getOrNull()
                throw IllegalStateException(message?.takeIf { it.isNotBlank() } ?: "سهمیه یا اتصال ایما لایو در دسترس نیست.")
            }
            val json = JSONObject(raw)
            GeminiLiveGrant(
                model = json.optString("model", "gemini-3.8-live"),
                sessionLimitSeconds = json.optInt("session_limit_seconds", 300).coerceIn(30, 86400),
                sessionsRemainingToday = json.optInt("sessions_remaining_today", 0).coerceIn(0, 999),
                unlimited = json.optBoolean("unlimited", false),
                provider = "gisoo"
            )
        }
    }

    fun connect(
        gateway: String,
        accessToken: String,
        grant: GeminiLiveGrant,
        onStatus: (String) -> Unit,
        onReady: () -> Unit,
        onTranscript: (String, Boolean) -> Unit,
        onError: (String) -> Unit,
        onFinished: () -> Unit
    ) {
        val request = if (grant.provider == "gemini") {
            Request.Builder()
                .url("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + Uri.encode(grant.ephemeralToken))
                .build()
        } else {
            val wsGateway = gateway.trimEnd('/')
                .replaceFirst("https://", "wss://")
                .replaceFirst("http://", "ws://") + "/v1/live/socket"
            Request.Builder()
                .url(wsGateway + "?model=" + Uri.encode(grant.model))
                .header("Authorization", "Bearer $accessToken")
                .build()
        }
        setupTimeout?.let(mainHandler::removeCallbacks)
        val timeout = Runnable {
            if (!ready) {
                onError("سرویس مکالمه زنده طی ۲۵ ثانیه نشست صوتی را تأیید نکرد. اتصال WebSocket یا دسترسی مدل را بررسی می‌کنیم.")
                socket?.cancel()
                stopAudio()
                onFinished()
            }
        }
        setupTimeout = timeout
        mainHandler.postDelayed(timeout, 25_000)
        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (grant.provider == "gemini") {
                    val setup = JSONObject()
                        .put("model", "models/" + grant.model)
                        .put("generationConfig", JSONObject()
                            .put("responseModalities", org.json.JSONArray().put("AUDIO"))
                            .put("speechConfig", JSONObject().put("voiceConfig",
                                JSONObject().put("prebuiltVoiceConfig", JSONObject().put("voiceName", "Charon")))))
                        .put("inputAudioTranscription", JSONObject())
                        .put("outputAudioTranscription", JSONObject())
                        .put("systemInstruction", JSONObject().put("parts", org.json.JSONArray().put(JSONObject().put(
                            "text", "تو دستیار صوتی فارسی ایما هستی. با فارسی طبیعی، روشن، صمیمی و کوتاه صحبت کن. پاسخ‌ها را دقیق و کاربردی بده؛ حدس را حقیقت قطعی بیان نکن. اگر چیزی را نمی‌دانی، صادقانه بگو. از تکرار بی‌دلیل پرهیز کن. اگر کاربر انگلیسی صحبت کرد، به همان زبان پاسخ بده."
                        ))))
                        .put("realtimeInputConfig", JSONObject().put("automaticActivityDetection",
                            JSONObject().put("disabled", false).put("silenceDurationMs", 450).put("prefixPaddingMs", 300)))
                    if (!webSocket.send(JSONObject().put("setup", setup).toString())) {
                        onError("آماده‌سازی گفت‌وگوی زنده انجام نشد.")
                    } else {
                        onStatus("اتصال برقرار شد؛ در انتظار آماده‌سازی گفت‌وگو هستم…")
                    }
                    return
                }
                val session = JSONObject()
                    .put("output_modalities", org.json.JSONArray().put("audio"))
                    .put("instructions", "تو دستیار صوتی فارسی ایما هستی. با فارسی طبیعی، روشن، صمیمی و کوتاه صحبت کن. پاسخ‌ها را دقیق و کاربردی بده؛ حدس را حقیقت قطعی بیان نکن. اگر چیزی را نمی‌دانی، صادقانه بگو. از تکرار بی‌دلیل و پاسخ‌های نمایشی پرهیز کن. اگر کاربر انگلیسی صحبت کرد، به همان زبان پاسخ بده.")
                    .put("audio", JSONObject()
                        .put("input", JSONObject()
                            .put("format", JSONObject().put("type", "audio/pcm").put("rate", 16000))
                            .put("turn_detection", JSONObject()
                                .put("type", "server_vad")
                                .put("threshold", 0.5)
                                .put("prefix_padding_ms", 300)
                                .put("silence_duration_ms", 450)
                                .put("create_response", true)
                                .put("interrupt_response", true)))
                        .put("output", JSONObject()
                            .put("format", JSONObject().put("type", "audio/pcm").put("rate", 24000))
                            .apply {
                                // Cedar is supported by Gisoo's GPT Realtime model.
                                // Qwen keeps its own native default voice in economic mode.
                                if (grant.model.equals("gpt-realtime-2.1", ignoreCase = true)) {
                                    put("voice", "cedar")
                                }
                            }))
                    // GPT Realtime rejects session.temperature; omit it for both live modes.
                    .put("max_output_tokens", 1024)
                    .put("reasoning", JSONObject().put("effort", "none"))
                if (!webSocket.send(JSONObject().put("type", "session.update").put("session", session).toString())) {
                    onError("ارسال تنظیمات اولیه مکالمه زنده انجام نشد.")
                } else {
                    onStatus("در حال آماده‌سازی مکالمه زنده EMA…")
                }
            }

            override fun onMessage(webSocket: WebSocket, bytes: okio.ByteString) {
                // Some WebSocket relays forward JSON frames as binary payloads.
                // Decode them as UTF-8 so the same event parser handles both frame types.
                onMessage(webSocket, bytes.utf8())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                runCatching {
                    val root = JSONObject(text)
                    val eventType = root.optString("type")
                    if (eventType == "session.created" && !ready) {
                        onStatus("اتصال برقرار شد؛ نشست صوتی در حال آماده‌سازی است…")
                    }
                    if (eventType == "error") {
                        val serverError = root.optJSONObject("error")
                        val message = serverError?.optString("message").orEmpty()
                        val code = serverError?.optString("code").orEmpty()
                        ready = false
                        recording = false
                        onError(safeLiveText("سرویس مکالمه زنده خطا داد${if (code.isNotBlank()) " ($code)" else ""}: ${message.ifBlank { "تنظیم نشست پذیرفته نشد." }}"))
                        stopAudio()
                        return
                    }
                    if (grant.provider == "gemini") {
                        if (root.has("setupComplete") && !ready) {
                            setupTimeout?.let(mainHandler::removeCallbacks)
                            setupTimeout = null
                            ready = true
                            onStatus("گفت‌وگو آماده شد؛ میکروفون در حال فعال‌شدن است…")
                            onReady()
                            startAudioCapture(webSocket, onError, true)
                            onStatus("به ایما وصل شدی؛ صحبت کن")
                        }
                        val content = root.optJSONObject("serverContent")
                        val inputText = content?.optJSONObject("inputTranscription")?.optString("text").orEmpty()
                        if (inputText.isNotBlank()) onTranscript(inputText, true)
                        val outputText = content?.optJSONObject("outputTranscription")?.optString("text").orEmpty()
                        if (outputText.isNotBlank()) onTranscript(outputText, false)
                        val parts = content?.optJSONObject("modelTurn")?.optJSONArray("parts")
                        if (parts != null) {
                            for (i in 0 until parts.length()) {
                                val part = parts.optJSONObject(i)
                                val inlineData = part?.optJSONObject("inlineData") ?: part?.optJSONObject("inline_data")
                                val encoded = inlineData?.optString("data").orEmpty()
                                if (encoded.isNotBlank()) {
                                    val audioBytes = runCatching { Base64.decode(encoded, Base64.DEFAULT) }.getOrNull()
                                    if (audioBytes != null && audioBytes.isNotEmpty()) {
                                        if (player?.state == AudioTrack.STATE_INITIALIZED) playAudio(audioBytes, onError)
                                        else onError("پاسخ دریافت شد، اما خروجی صوتی آماده نیست.")
                                    }
                                }
                            }
                        }
                        if (content?.optBoolean("turnComplete", false) == true) onStatus("گوش می‌دم…")
                        val serverError = root.optJSONObject("error")
                        if (serverError != null) {
                            ready = false
                            recording = false
                            onError(safeLiveText("گفت‌وگوی زنده خطا داد: " + serverError.optString("message", "تنظیم نشست پذیرفته نشد.")))
                            stopAudio()
                            webSocket.close(1011, "EMA Live error")
                        }
                        return
                    }
                    if (eventType == "session.updated" && !ready) {
                        ready = true
                        onReady()
                        startAudioCapture(webSocket, onError, false)
                        onStatus("به EMA وصل شدی؛ صحبت کن")
                    }
                    // Half-duplex audio is intentional: the microphone stays gated
                    // during EMA playback, preventing echo-triggered false interruptions.
                    val inputText = when (eventType) {
                        "conversation.item.input_audio_transcription.completed",
                        "input_audio_transcription.completed" -> root.optString("transcript")
                        else -> ""
                    }
                    if (inputText.isNotBlank()) onTranscript(inputText, true)
                    val outputText = when (eventType) {
                        "response.output_audio_transcript.delta",
                        "response.output_audio_transcript.done",
                        "response.audio_transcript.delta",
                        "response.audio_transcript.done" -> root.optString("delta").ifBlank { root.optString("transcript") }
                        else -> ""
                    }
                    if (outputText.isNotBlank()) onTranscript(outputText, false)
                    // Gisoo's realtime-compatible providers can emit either OpenAI's
                    // output_audio event name or the shorter audio event name.
                    val encodedAudio = when (eventType) {
                        "response.output_audio.delta", "response.audio.delta" -> root.optString("delta")
                        else -> ""
                    }
                    if (encodedAudio.isNotBlank()) {
                        val audioBytes = runCatching { Base64.decode(encodedAudio, Base64.DEFAULT) }.getOrNull()
                        if (audioBytes == null || audioBytes.isEmpty()) {
                            onError("داده صوتی EMA دریافت شد، اما قالب آن قابل رمزگشایی نبود.")
                        } else if (player == null || player?.state != AudioTrack.STATE_INITIALIZED) {
                            onError("متن پاسخ رسید، اما بلندگوی مکالمه آماده نیست؛ پخش صدا انجام نشد.")
                        } else {
                            playAudio(audioBytes, onError)
                        }
                    }
                    if (eventType == "response.done") onStatus("گوش می‌دم…")
                }.onFailure {
                    val detail = it.message ?: "دریافت پاسخ صوتی ناموفق بود."
                    onError(safeLiveText("پاسخ صوتی قابل پردازش نبود: $detail"))
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                setupTimeout?.let(mainHandler::removeCallbacks)
                setupTimeout = null
                ready = false
                recording = false
                // Preserve the complete exception chain: "Socket closed" alone
                // can hide the actual TLS/DNS/handshake failure underneath it.
                val causes = generateSequence(t as Throwable?) { it.cause }
                    .take(6)
                    .map { cause ->
                        cause.javaClass.simpleName + cause.message?.takeIf { it.isNotBlank() }?.let { ": $it" }.orEmpty()
                    }
                    .joinToString(" <- ")
                val responseInfo = response?.let {
                    val server = it.header("Server").orEmpty()
                    val contentType = it.header("Content-Type").orEmpty()
                    " HTTP ${it.code} ${it.message}" +
                        if (server.isNotBlank() || contentType.isNotBlank()) " [server=$server; type=$contentType]" else ""
                }.orEmpty()
                val serverBody = response?.body?.string()?.take(900).orEmpty()
                val detail = causes.ifBlank { "UnknownSocketFailure" }
                onError(safeLiveText("خطای اتصال زنده: $detail$responseInfo${if (serverBody.isNotBlank()) " · $serverBody" else ""}"))
                stopAudio()
                onFinished()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                setupTimeout?.let(mainHandler::removeCallbacks)
                setupTimeout = null
                val wasReady = ready
                ready = false
                if (!wasReady) onError(safeLiveText("اتصال پیش از آماده‌شدن نشست بسته شد؛ کد $code · ${reason.ifBlank { "بدون توضیح سرور" }}"))
                stopAudio()
                onFinished()
            }
        })
    }

    private fun pcm16Level(bytes: ByteArray): Float {
        var sum = 0.0
        var samples = 0
        var i = 0
        while (i + 1 < bytes.size) {
            val value = ((bytes[i + 1].toInt() shl 8) or (bytes[i].toInt() and 0xff)).toShort().toInt()
            sum += value.toDouble() * value
            samples++
            i += 2
        }
        return if (samples == 0) 0f else (sqrt(sum / samples) / 32768.0 * 5.0).toFloat().coerceIn(0f, 1f)
    }

    private fun startAudioCapture(webSocket: WebSocket, onFailure: (String) -> Unit, gemini: Boolean) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            onFailure("دسترسی میکروفون داده نشده است.")
            return
        }
        // Keep EMA Live in the normal media-audio route (not phone-call mode).
        // The output track is explicitly preferred on the built-in loudspeaker below.
        // Voice recognition capture plus the available platform AEC/NS effects handle echo.
        val minBuffer = AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (minBuffer <= 0) { onFailure("میکروفون این دستگاه در دسترس نیست."); return }
        val audioRecord = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION, 16000,
            AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, max(minBuffer, 6400)
        )
        if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
            audioRecord.release()
            onFailure("راه‌اندازی میکروفون ناموفق بود.")
            return
        }
        recorder = audioRecord
        // Hardware AEC/NS suppress the assistant's loudspeaker audio before it reaches
        // the microphone, preventing the live model from transcribing its own voice.
        if (AcousticEchoCanceler.isAvailable()) {
            echoCanceler = runCatching { AcousticEchoCanceler.create(audioRecord.audioSessionId)?.also { it.enabled = true } }.getOrNull()
        }
        if (NoiseSuppressor.isAvailable()) {
            noiseSuppressor = runCatching { NoiseSuppressor.create(audioRecord.audioSessionId)?.also { it.enabled = true } }.getOrNull()
        }
        val outMin = AudioTrack.getMinBufferSize(24000, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (outMin <= 0) {
            onFailure("خروجی صوتی این دستگاه در دسترس نیست.")
            audioRecord.release()
            recorder = null
            return
        }
        val outputTrack = runCatching {
            AudioTrack.Builder()
                .setAudioAttributes(AudioAttributes.Builder()
                    // Normal media playback keeps EMA on the phone's loudspeaker,
                    // rather than the earpiece used by communication/phone-call routing.
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build())
                .setAudioFormat(AudioFormat.Builder()
                    .setSampleRate(24000)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build())
                .setBufferSizeInBytes(max(outMin * 4, 48000))
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()
        }.getOrElse {
            onFailure("راه‌اندازی بلندگوی مکالمه ناموفق بود: ${it.message ?: "AudioTrack"}")
            audioRecord.release()
            recorder = null
            return
        }
        if (outputTrack.state != AudioTrack.STATE_INITIALIZED) {
            outputTrack.release()
            onFailure("پخش‌کننده صدای EMA روی این دستگاه آماده نشد.")
            audioRecord.release()
            recorder = null
            return
        }
        outputTrack.setVolume(1.0f)
        // Prefer the built-in loudspeaker without switching AudioManager into
        // MODE_IN_COMMUNICATION or changing the phone's global communication route.
        runCatching {
            val speaker = (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager)
                .getDevices(AudioManager.GET_DEVICES_OUTPUTS)
                .firstOrNull { it.type == android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
            if (speaker != null) outputTrack.setPreferredDevice(speaker)
        }
        outputTrack.play()
        player = outputTrack
        audioQueue.clear()
        outputPlaying = false
        playbackRunning = true
        // Keep WebSocket callbacks free: blocking AudioTrack writes here used to
        // stall incoming audio deltas and create audible gaps/cut-offs.
        Thread({
            var totalFramesWritten = 0L
            while (playbackRunning) {
                val chunk = try { audioQueue.poll(100, TimeUnit.MILLISECONDS) } catch (_: InterruptedException) { null }
                if (chunk != null) {
                    outputPlaying = true
                    // Drive Amin from the actual EMA playback PCM, not a simulated animation.
                    onAudioLevel?.invoke(pcm16Level(chunk), true)
                    var offset = 0
                    while (playbackRunning && offset < chunk.size) {
                        val written = outputTrack.write(chunk, offset, chunk.size - offset, AudioTrack.WRITE_BLOCKING)
                        if (written <= 0) {
                            playbackRunning = false
                            audioQueue.clear()
                            onFailure("پخش صدای EMA با وقفه روبه‌رو شد (کد $written).")
                            break
                        }
                        offset += written
                        totalFramesWritten += written / 2L // mono PCM16: two bytes per frame
                    }
                    continue
                }

                val playedFrames = outputTrack.playbackHeadPosition.toLong() and 0xFFFFFFFFL
                if (playedFrames >= totalFramesWritten && outputPlaying) {
                    outputPlaying = false
                    onAudioLevel?.invoke(0f, false)
                }
            }
        }, "EMA-Live-Playback").start()
        recording = true
        audioRecord.startRecording()
        Thread({
            val samples = ShortArray(1600) // 100 ms at 16 kHz
            while (recording && ready) {
                val count = audioRecord.read(samples, 0, samples.size, AudioRecord.READ_BLOCKING)
                if (count > 0) {
                    // While the user speaks, the face subtly reacts in listening mode.
                    // Do not analyze the microphone while EMA is speaking: avoid echo animation.
                    if (!outputPlaying) {
                        var sum = 0.0
                        for (i in 0 until count) sum += samples[i].toDouble() * samples[i]
                        val level = (sqrt(sum / count) / 32768.0 * 6.0).toFloat().coerceIn(0f, 1f)
                        onAudioLevel?.invoke(level, false)
                    }
                    // Do not feed EMA's own loudspeaker voice back to server VAD.
                    // Capture continues locally; only uplink pauses until playback drains.
                    if (outputPlaying) continue
                    val bytes = ByteArray(count * 2)
                    for (i in 0 until count) {
                        bytes[i * 2] = (samples[i].toInt() and 0xff).toByte()
                        bytes[i * 2 + 1] = (samples[i].toInt() shr 8).toByte()
                    }
                    val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    val audio = if (gemini) {
                        JSONObject().put("realtimeInput", JSONObject().put("audio",
                            JSONObject().put("data", encoded).put("mimeType", "audio/pcm;rate=16000")))
                    } else {
                        JSONObject().put("type", "input_audio_buffer.append").put("audio", encoded)
                    }
                    // Forward microphone frames only after EMA output has drained.
                    // This avoids echo-triggered VAD interruptions without changing speaker routing.
                    if (!webSocket.send(audio.toString())) break
                }
            }
        }, "EMA-GisooLive-Mic").start()
    }

    private fun playAudio(bytes: ByteArray, onFailure: (String) -> Unit) {
        if (player?.state != AudioTrack.STATE_INITIALIZED || !playbackRunning) {
            onFailure("داده صوتی EMA دریافت شد، اما پخش‌کننده فعال نیست.")
            return
        }
        if (bytes.isNotEmpty()) {
            // Queue chunks off the WebSocket callback thread to avoid starving network reads.
            // The playback worker reopens the mic only after AudioTrack has actually drained.
            if (!audioQueue.offer(bytes.copyOf())) {
                onFailure("صف پخش صوتی پر شد؛ مکالمه را دوباره شروع کن.")
            } else {
                outputPlaying = true
            }
        }
    }

    fun stop() {
        setupTimeout?.let(mainHandler::removeCallbacks)
        setupTimeout = null
        ready = false
        recording = false
        socket?.close(1000, "User ended live session")
        socket = null
        stopAudio()
    }

    private fun stopAudio() {
        recording = false
        playbackRunning = false
        outputPlaying = false
        audioQueue.clear()
        runCatching { recorder?.stop() }
        runCatching { recorder?.release() }
        recorder = null
        runCatching { echoCanceler?.enabled = false }
        runCatching { echoCanceler?.release() }
        echoCanceler = null
        runCatching { noiseSuppressor?.enabled = false }
        runCatching { noiseSuppressor?.release() }
        noiseSuppressor = null
        runCatching { player?.pause() }
        runCatching { player?.flush() }
        runCatching { player?.stop() }
        runCatching { player?.release() }
        player = null
    }
}

@Composable
fun GeminiLiveScreen(
    gatewayUrl: String,
    accessTokenProvider: suspend () -> String,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val client = remember { GeminiLiveClient(context.applicationContext) }
    var running by remember { mutableStateOf(false) }
    var connecting by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("برای شروع گفتگوی زنده، دکمه میکروفون را بزن.") }
    var selectedLiveModel by remember {
        mutableStateOf(
            context.getSharedPreferences("ema_live_preferences", Context.MODE_PRIVATE)
                .getString("selected_model", "qwen3.8-omni-flash-realtime")
                ?: "qwen3.8-omni-flash-realtime"
        )
    }
    LaunchedEffect(selectedLiveModel) {
        context.getSharedPreferences("ema_live_preferences", Context.MODE_PRIVATE)
            .edit().putString("selected_model", selectedLiveModel).apply()
    }
    var error by remember { mutableStateOf("") }
    var secondsLeft by remember { mutableIntStateOf(0) }
    var remainingSessions by remember { mutableIntStateOf(2) }
    var unlimitedAccess by remember { mutableStateOf(false) }
    var activeProvider by remember { mutableStateOf("gisoo") }
    var transcript by remember { mutableStateOf("") }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startLiveSession(context, client, scope, gatewayUrl, accessTokenProvider, selectedLiveModel,
            { connecting = it }, { running = it }, { status = it }, { error = it },
            { secondsLeft = it }, { remainingSessions = it }, { transcript = it }, { unlimitedAccess = it }, { activeProvider = it })
        else error = "برای مکالمه زنده باید اجازه استفاده از میکروفون را بدهی."
    }
    DisposableEffect(Unit) { onDispose { client.stop() } }
    LaunchedEffect(running, unlimitedAccess) {
        while (running && !unlimitedAccess && secondsLeft > 0) { delay(1000); secondsLeft-- }
        if (running && !unlimitedAccess && secondsLeft <= 0) {
            client.stop()
            running = false
            status = "زمان این نوبت تمام شد."
        }
    }
    val pulse = rememberInfiniteTransition(label = "livePulse")
    val scale by pulse.animateFloat(1f, 1.035f, infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "orbScale")
    var particleOrbWebView by remember { mutableStateOf<WebView?>(null) }
    val particleOrbUiHandler = remember { Handler(Looper.getMainLooper()) }

    // Drive the same particle orb with real microphone input and EMA speaker audio.
    DisposableEffect(client) {
        client.onAudioLevel = { level, assistantSpeaking ->
            val safeLevel = level.coerceIn(0f, 1f)
            particleOrbUiHandler.post {
                particleOrbWebView?.evaluateJavascript(
                    "window.emaSetEnergy && window.emaSetEnergy($safeLevel);",
                    null
                )
            }
        }
        onDispose {
            client.onAudioLevel = null
            particleOrbWebView?.stopLoading()
            particleOrbWebView = null
        }
    }

    Column(
        Modifier.fillMaxSize()
            .windowInsetsPadding(WindowInsets.navigationBars)
            .background(Brush.verticalGradient(listOf(Color(0xFF07131C), Color(0xFF102B31), Color(0xFF07111B))))
            .padding(start = 16.dp, top = 4.dp, end = 16.dp, bottom = 88.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Header stays at the top.
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("ایما لایو", color = Color(0xFFB7F6D6), fontSize = 17.sp, fontWeight = FontWeight.Bold)
                Text("EMA Live", color = Color(0xFF839D9C), fontSize = 10.sp, fontWeight = FontWeight.Medium, letterSpacing = 1.2.sp)
            }
            IconButton(onClick = { client.stop(); onClose() }) {
                Icon(Icons.Default.Close, contentDescription = "بستن", tint = Color.White)
            }
        }

        // Main call action is centered and does not move when an error is shown.
        Spacer(Modifier.weight(0.02f))
        Box(
            Modifier.size(320.dp).scale(if (running || connecting) scale else 1f),
            contentAlignment = Alignment.Center
        ) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { viewContext ->
                    WebView(viewContext).apply {
                        setBackgroundColor(android.graphics.Color.TRANSPARENT)
                        isVerticalScrollBarEnabled = false
                        isHorizontalScrollBarEnabled = false
                        settings.javaScriptEnabled = true
                        settings.allowFileAccess = true
                        webViewClient = object : WebViewClient() {
                            override fun onPageFinished(view: WebView, url: String) {
                                view.evaluateJavascript(
                                    "window.emaSetEnergy && window.emaSetEnergy(0);",
                                    null
                                )
                            }
                        }
                        particleOrbWebView = this
                        loadUrl("file:///android_asset/ema_particle_orb.html")
                    }
                },
                update = { particleOrbWebView = it }
            )
        }
        Spacer(Modifier.height(10.dp))
        Text(
            if (running) "در حال گفتگوی زنده" else if (connecting) "در حال اتصال" else "گفتگوی زنده با ایما",
            color = Color.White,
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(5.dp))
        Text(status, color = Color(0xFFB7C9C8), style = MaterialTheme.typography.bodySmall, maxLines = 1)
        if (running && !unlimitedAccess) {
            Spacer(Modifier.height(8.dp))
            Text("%02d:%02d".format(secondsLeft / 60, secondsLeft % 60), color = Color(0xFFB6FFE1), fontSize = 26.sp, fontWeight = FontWeight.Light)
        }
        if (error.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(
                error,
                color = Color(0xFFFFB6A8),
                style = MaterialTheme.typography.bodySmall,
                maxLines = 1
            )
        }
        if (transcript.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Surface(color = Color(0x221A3940), shape = RoundedCornerShape(14.dp)) {
                Text(
                    transcript,
                    color = Color(0xFFE6F4F0),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                    style = MaterialTheme.typography.bodySmall,
                    maxLines = 1
                )
            }
        }
        Spacer(Modifier.height(10.dp))
        Button(
            onClick = {
                if (running || connecting) {
                    client.stop()
                    running = false
                    connecting = false
                    status = "مکالمه پایان یافت."
                } else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    startLiveSession(context, client, scope, gatewayUrl, accessTokenProvider, selectedLiveModel,
                        { connecting = it }, { running = it }, { status = it }, { error = it },
                        { secondsLeft = it }, { remainingSessions = it }, { transcript = it }, { unlimitedAccess = it }, { activeProvider = it })
                } else permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            },
            enabled = !connecting || running,
            colors = ButtonDefaults.buttonColors(
                containerColor = if (running || connecting) Color(0xFF9A4A4A) else Color(0xFF39C995),
                disabledContainerColor = Color(0xFF24413F)
            ),
            modifier = Modifier.fillMaxWidth().height(46.dp),
            shape = RoundedCornerShape(18.dp)
        ) {
            Icon(if (running || connecting) Icons.Default.Stop else Icons.Default.Mic, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text(if (running || connecting) "پایان مکالمه" else "شروع مکالمه زنده", fontWeight = FontWeight.Bold, fontSize = 16.sp)
        }
        Spacer(Modifier.weight(0.04f))

        // All quality choices and quota details are grouped at the bottom.
        Surface(
            color = Color(0x332D6558),
            shape = RoundedCornerShape(18.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x4457D6A8)),
            modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp)
        ) {
            Column(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("انتخاب قدرت مکالمه", color = Color(0xFFE6FFF4), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Button(
                        onClick = { selectedLiveModel = "qwen3.8-omni-flash-realtime" },
                        enabled = !running && !connecting,
                        modifier = Modifier.weight(1f).height(32.dp),
                        contentPadding = PaddingValues(horizontal = 2.dp, vertical = 0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (selectedLiveModel == "qwen3.8-omni-flash-realtime") Color(0xFF39C995) else Color(0xFF24413F),
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("اقتصادی", fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1) }
                    Button(
                        onClick = { selectedLiveModel = "gpt-realtime-2.1" },
                        enabled = !running && !connecting,
                        modifier = Modifier.weight(1f).height(32.dp),
                        contentPadding = PaddingValues(horizontal = 2.dp, vertical = 0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (selectedLiveModel == "gpt-realtime-2.1") Color(0xFF5369A8) else Color(0xFF26334F),
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("پیشرفته", fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1) }
                    Button(
                        onClick = { selectedLiveModel = "gemini-4-live" },
                        enabled = !running && !connecting,
                        modifier = Modifier.weight(1f).height(32.dp),
                        contentPadding = PaddingValues(horizontal = 2.dp, vertical = 0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (selectedLiveModel.startsWith("gemini-")) Color(0xFF8A65C7) else Color(0xFF3A2D50),
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) { Text("فوق‌پیشرفته", fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1) }
                }
                Text(
                    "توجه: ممکن است به‌دلیل محدودیت دسترسی، فعال‌سازی بعضی از بخش‌های ایما به VPN نیاز داشته باشد.",
                    color = Color(0xFFFFD18B),
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                    maxLines = 2
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(if (unlimitedAccess) "دسترسی نامحدود مدیر" else "نوبت باقی‌مانده: $remainingSessions", color = Color(0xFFB6FFE1), style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp))
                    Text("میکروفون با اجازه شما", color = Color(0xFF839D9C), style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp))
                }
            }
        }
    }
}

private fun startLiveSession(
    context: Context,
    client: GeminiLiveClient,
    scope: kotlinx.coroutines.CoroutineScope,
    gatewayUrl: String,
    accessTokenProvider: suspend () -> String,
    modelId: String,
    setConnecting: (Boolean) -> Unit,
    setRunning: (Boolean) -> Unit,
    setStatus: (String) -> Unit,
    setError: (String) -> Unit,
    setSeconds: (Int) -> Unit,
    setRemaining: (Int) -> Unit,
    setTranscript: (String) -> Unit,
    setUnlimited: (Boolean) -> Unit,
    setProvider: (String) -> Unit
) {
    scope.launch {
        setError("")
        setConnecting(true)
        setStatus("در حال دریافت دسترسی امن مکالمه زنده…")
        try {
            val token = accessTokenProvider()
            check(token.isNotBlank()) { "برای مکالمه زنده ابتدا وارد حساب EMA شو." }
            val grant = client.requestGrant(gatewayUrl, token, modelId)
            setSeconds(grant.sessionLimitSeconds)
            setRemaining(grant.sessionsRemainingToday)
            setUnlimited(grant.unlimited)
            setProvider(grant.provider)
            setStatus("در حال اتصال به مکالمه زنده EMA…")
            client.connect(gatewayUrl, token, grant,
                onStatus = { setStatus(it) },
                onReady = {
                    setConnecting(false)
                    setRunning(true)
                    setStatus("به EMA وصل شدی؛ صحبت کن")
                },
                onTranscript = { spoken, isUser ->
                    setTranscript((if (isUser) "تو: " else "EMA: ") + spoken)
                },
                onError = { message ->
                    setError(message)
                    setConnecting(false)
                    setRunning(false)
                },
                onFinished = {
                    setRunning(false)
                    setConnecting(false)
                }
            )

        } catch (e: Exception) {
            setConnecting(false)
            setRunning(false)
            setError(e.message ?: "شروع مکالمه زنده ناموفق بود.")
        }
    }
}

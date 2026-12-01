package com.naeem.ai

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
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
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import kotlin.math.max

private data class GeminiLiveGrant(
    val token: String,
    val model: String,
    val sessionLimitSeconds: Int,
    val sessionsRemainingToday: Int
)

private class GeminiLiveClient(private val context: Context) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()
    @Volatile private var socket: WebSocket? = null
    @Volatile private var recorder: AudioRecord? = null
    @Volatile private var player: AudioTrack? = null
    @Volatile private var recording = false
    @Volatile private var ready = false

    suspend fun requestGrant(gateway: String, accessToken: String): GeminiLiveGrant = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(gateway.trimEnd('/') + "/v1/live/token")
            .header("Authorization", "Bearer $accessToken")
            .post("{}".toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }.getOrNull()
                throw IllegalStateException(message?.takeIf { it.isNotBlank() } ?: "سهمیه یا اتصال ایما لایو در دسترس نیست.")
            }
            val json = JSONObject(raw)
            GeminiLiveGrant(
                token = json.getString("token"),
                model = json.optString("model", "gemini-3.1-flash-live-preview"),
                sessionLimitSeconds = json.optInt("session_limit_seconds", 300).coerceIn(30, 300),
                sessionsRemainingToday = json.optInt("sessions_remaining_today", 0).coerceIn(0, 2)
            )
        }
    }

    fun connect(
        token: String,
        model: String,
        onStatus: (String) -> Unit,
        onReady: () -> Unit,
        onTranscript: (String, Boolean) -> Unit,
        onError: (String) -> Unit,
        onFinished: () -> Unit
    ) {
        // Google recommends the Token authorization header for ephemeral Live API tokens.
        // Keep the token out of the URL to avoid query-string rewriting by VPNs/proxies.
        val url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained"
        val request = Request.Builder()
            .url(url)
            .header("Authorization", "Token $token")
            .build()
        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val setup = JSONObject().put("setup", JSONObject()
                    .put("model", if (model.startsWith("models/")) model else "models/$model")
                    .put("generationConfig", JSONObject()
                        .put("responseModalities", org.json.JSONArray().put("AUDIO"))
                        .put("speechConfig", JSONObject().put("voiceConfig", JSONObject()
                            .put("prebuiltVoiceConfig", JSONObject().put("voiceName", "Aoede")))))
                    .put("inputAudioTranscription", JSONObject())
                    .put("outputAudioTranscription", JSONObject())
                    .put("systemInstruction", JSONObject().put("parts", org.json.JSONArray().put(JSONObject().put("text", "تو دستیار صوتی فارسی ایما هستی. با فارسی طبیعی، روشن و کوتاه صحبت کن. لحن دوستانه و آرام داشته باش. پاسخ‌ها را دقیق بده و حدس را حقیقت قطعی بیان نکن. اگر چیزی را نمی‌دانی، صادقانه بگو."))))
                    .put("realtimeInputConfig", JSONObject().put("automaticActivityDetection", JSONObject())))
                if (!webSocket.send(setup.toString())) {
                    onError("ارسال تنظیمات اولیه به Gemini انجام نشد.")
                } else {
                    onStatus("در انتظار تأیید راه‌اندازی از Gemini…")
                }
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                runCatching {
                    val root = JSONObject(text)
                    if (root.has("error")) {
                        val serverError = root.optJSONObject("error")
                        val message = serverError?.optString("message").orEmpty()
                        val code = serverError?.optInt("code", 0) ?: 0
                        ready = false
                        recording = false
                        onError("Gemini خطا داد${if (code > 0) " ($code)" else ""}: ${message.ifBlank { "تنظیم نشست پذیرفته نشد." }}")
                        stopAudio()
                        return
                    }
                    if (root.has("setupComplete")) {
                        if (!ready) {
                            ready = true
                            onReady()
                            startAudioCapture(webSocket, onError)
                            onStatus("متصل شدی؛ صحبت کن")
                        }
                    }
                    val serverContent = root.optJSONObject("serverContent")
                    val inputText = serverContent?.optJSONObject("inputTranscription")?.optString("text").orEmpty()
                    if (inputText.isNotBlank()) onTranscript(inputText, true)
                    val outputText = serverContent?.optJSONObject("outputTranscription")?.optString("text").orEmpty()
                    if (outputText.isNotBlank()) onTranscript(outputText, false)
                    val parts = serverContent?.optJSONObject("modelTurn")?.optJSONArray("parts")
                    if (parts != null) {
                        for (i in 0 until parts.length()) {
                            val inline = parts.optJSONObject(i)?.optJSONObject("inlineData") ?: continue
                            val encodedAudio = inline.optString("data")
                            if (encodedAudio.isNotBlank()) playAudio(Base64.decode(encodedAudio, Base64.DEFAULT))
                        }
                    }
                    if (serverContent?.optBoolean("turnComplete") == true) onStatus("گوش می‌دم…")
                }.onFailure { onError(it.message ?: "دریافت پاسخ صوتی ناموفق بود.") }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                ready = false
                val rootCause = generateSequence(t as Throwable?) { it.cause }.lastOrNull()
                val detail = listOfNotNull(
                    t.javaClass.simpleName,
                    t.message?.takeIf { it.isNotBlank() },
                    rootCause?.message?.takeIf { it.isNotBlank() && it != t.message }
                ).distinct().joinToString(" → ")
                val httpError = response?.let { " HTTP ${it.code}: ${it.message} · protocol=${it.protocol}" }.orEmpty()
                val serverBody = response?.body?.string()?.take(700).orEmpty()
                onError("اتصال صوتی قطع شد: ${detail.ifBlank { "خطای شبکه بدون جزئیات" }}$httpError${if (serverBody.isNotBlank()) " · $serverBody" else ""}")
                stopAudio()
                onFinished()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                val wasReady = ready
                ready = false
                if (!wasReady) onError("Gemini پیش از آماده‌شدن نشست، اتصال را بست؛ کد $code · ${reason.ifBlank { "بدون توضیح سرور" }}")
                stopAudio()
                onFinished()
            }
        })
    }

    private fun startAudioCapture(webSocket: WebSocket, onFailure: (String) -> Unit) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            onFailure("دسترسی میکروفون داده نشده است.")
            return
        }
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
        val outMin = AudioTrack.getMinBufferSize(24000, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (outMin > 0) {
            player = AudioTrack.Builder()
                .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setAudioFormat(AudioFormat.Builder().setSampleRate(24000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(max(outMin, 9600))
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build().also { it.play() }
        }
        recording = true
        audioRecord.startRecording()
        Thread({
            val samples = ShortArray(1600) // 100 ms at 16 kHz
            while (recording && ready) {
                val count = audioRecord.read(samples, 0, samples.size, AudioRecord.READ_BLOCKING)
                if (count > 0) {
                    val bytes = ByteArray(count * 2)
                    for (i in 0 until count) {
                        bytes[i * 2] = (samples[i].toInt() and 0xff).toByte()
                        bytes[i * 2 + 1] = (samples[i].toInt() shr 8).toByte()
                    }
                    val audio = JSONObject().put("realtimeInput", JSONObject().put("audio",
                        JSONObject().put("mimeType", "audio/pcm;rate=16000")
                            .put("data", Base64.encodeToString(bytes, Base64.NO_WRAP))))
                    if (!webSocket.send(audio.toString())) break
                }
            }
        }, "EMA-GeminiLive-Mic").start()
    }

    private fun playAudio(bytes: ByteArray) {
        val track = player ?: return
        if (bytes.isNotEmpty()) track.write(bytes, 0, bytes.size, AudioTrack.WRITE_BLOCKING)
    }

    fun stop() {
        ready = false
        recording = false
        socket?.close(1000, "User ended live session")
        socket = null
        stopAudio()
    }

    private fun stopAudio() {
        recording = false
        runCatching { recorder?.stop() }
        runCatching { recorder?.release() }
        recorder = null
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
    var status by remember { mutableStateOf("مکالمه زنده فارسی با Gemini") }
    var error by remember { mutableStateOf("") }
    var secondsLeft by remember { mutableIntStateOf(0) }
    var remainingSessions by remember { mutableIntStateOf(2) }
    var transcript by remember { mutableStateOf("") }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startLiveSession(context, client, scope, gatewayUrl, accessTokenProvider,
            { connecting = it }, { running = it }, { status = it }, { error = it },
            { secondsLeft = it }, { remainingSessions = it }, { transcript = it })
        else error = "برای مکالمه زنده باید اجازه استفاده از میکروفون را بدهی."
    }
    DisposableEffect(Unit) { onDispose { client.stop() } }
    LaunchedEffect(running) {
        while (running && secondsLeft > 0) { delay(1000); secondsLeft-- }
        if (running && secondsLeft <= 0) {
            client.stop()
            running = false
            status = "زمان این نوبت تمام شد."
        }
    }
    val pulse = rememberInfiniteTransition(label = "livePulse")
    val scale by pulse.animateFloat(1f, 1.08f, infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "orbScale")

    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF07131C), Color(0xFF102B31), Color(0xFF07111B))))
            .padding(22.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text("ایما لایو", color = Color(0xFFB7F6D6), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            IconButton(onClick = { client.stop(); onClose() }) { Icon(Icons.Default.Close, contentDescription = "بستن", tint = Color.White) }
        }
        Spacer(Modifier.height(36.dp))
        Box(Modifier.size(220.dp).scale(if (running || connecting) scale else 1f)
            .background(Brush.radialGradient(listOf(Color(0xAA54F0B0), Color(0x5545BFA2), Color(0x0020A080))), CircleShape),
            contentAlignment = Alignment.Center) {
            Box(Modifier.size(132.dp).background(Brush.radialGradient(listOf(Color(0xFFB6FFE1), Color(0xFF2AB88B), Color(0xFF0D5B53))), CircleShape))
            Box(Modifier.size(94.dp).background(Color(0xFF0D292D), CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.Mic, contentDescription = null, tint = Color(0xFFB6FFE1), modifier = Modifier.size(42.dp))
            }
        }
        Spacer(Modifier.height(26.dp))
        Text(if (running) "در حال مکالمه" else if (connecting) "در حال اتصال" else "ایما لایو",
            color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text(status, color = Color(0xFFB7C9C8), style = MaterialTheme.typography.bodyMedium)
        if (running) {
            Spacer(Modifier.height(12.dp))
            Text("%02d:%02d".format(secondsLeft / 60, secondsLeft % 60), color = Color(0xFFB6FFE1), fontSize = 30.sp, fontWeight = FontWeight.Light)
        }
        Spacer(Modifier.height(22.dp))
        Surface(color = Color(0x332D6558), shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x4457D6A8))) {
            Column(Modifier.fillMaxWidth().padding(16.dp)) {
                Text("سهمیه روزانه", color = Color.White, fontWeight = FontWeight.SemiBold)
                Text("حداکثر ۱۰ دقیقه در روز · دو نوبت ۵ دقیقه‌ای", color = Color(0xFFB7C9C8), style = MaterialTheme.typography.bodySmall)
                Text("نوبت باقی‌مانده امروز: $remainingSessions", color = Color(0xFFB6FFE1), style = MaterialTheme.typography.labelMedium)
            }
        }
        Spacer(Modifier.height(18.dp))
        if (transcript.isNotBlank()) {
            Surface(color = Color(0x221A3940), shape = RoundedCornerShape(16.dp)) {
                Text(transcript, color = Color(0xFFE6F4F0), modifier = Modifier.fillMaxWidth().padding(14.dp), style = MaterialTheme.typography.bodyMedium)
            }
        }
        if (error.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            Text(error, color = Color(0xFFFFB6A8), style = MaterialTheme.typography.bodySmall)
        }
        Spacer(Modifier.weight(1f))
        Button(
            onClick = {
                if (running || connecting) {
                    client.stop()
                    running = false
                    connecting = false
                    status = "مکالمه پایان یافت."
                } else if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    startLiveSession(context, client, scope, gatewayUrl, accessTokenProvider,
                        { connecting = it }, { running = it }, { status = it }, { error = it },
                        { secondsLeft = it }, { remainingSessions = it }, { transcript = it })
                } else permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            },
            enabled = !connecting || running,
            colors = ButtonDefaults.buttonColors(containerColor = if (running || connecting) Color(0xFF9A4A4A) else Color(0xFF39C995)),
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(18.dp)
        ) {
            Icon(if (running || connecting) Icons.Default.Stop else Icons.Default.Mic, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text(if (running || connecting) "پایان مکالمه" else "شروع مکالمه زنده", fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(12.dp))
        Text("صدای زنده فقط با اجازه میکروفون فعال می‌شود.", color = Color(0xFF839D9C), style = MaterialTheme.typography.labelSmall)
    }
}

private fun startLiveSession(
    context: Context,
    client: GeminiLiveClient,
    scope: kotlinx.coroutines.CoroutineScope,
    gatewayUrl: String,
    accessTokenProvider: suspend () -> String,
    setConnecting: (Boolean) -> Unit,
    setRunning: (Boolean) -> Unit,
    setStatus: (String) -> Unit,
    setError: (String) -> Unit,
    setSeconds: (Int) -> Unit,
    setRemaining: (Int) -> Unit,
    setTranscript: (String) -> Unit
) {
    scope.launch {
        setError("")
        setConnecting(true)
        setStatus("در حال دریافت دسترسی امن…")
        try {
            val token = accessTokenProvider()
            check(token.isNotBlank()) { "برای مکالمه زنده ابتدا وارد حساب EMA شو." }
            val grant = client.requestGrant(gatewayUrl, token)
            setSeconds(grant.sessionLimitSeconds)
            setRemaining(grant.sessionsRemainingToday)
            client.connect(grant.token, grant.model,
                onStatus = { setStatus(it) },
                onReady = {
                    setConnecting(false)
                    setRunning(true)
                    setStatus("متصل شدی؛ صحبت کن")
                },
                onTranscript = { text, isUser -> setTranscript((if (isUser) "تو: " else "EMA: ") + text) },
                onError = { setError(it); setConnecting(false); setRunning(false) },
                onFinished = { setRunning(false); setConnecting(false) }
            )
            setStatus("در حال برقراری اتصال امن…")
        } catch (e: Exception) {
            setConnecting(false)
            setRunning(false)
            setError(e.message ?: "شروع مکالمه زنده ناموفق بود.")
        }
    }
}

package com.naeem.ai

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.app.NotificationCompat
import java.util.Locale

/**
 * Foreground Persian speech listener. It only captures and transcribes speech;
 * chat, assistant actions and spoken replies remain owned by MainActivity.
 */
class VoiceWakeService : Service() {
    companion object {
        const val ACTION_STOP = "com.naeem.ai.action.STOP_VOICE_WAKE"
        const val ACTION_PAUSE = "com.naeem.ai.action.PAUSE_VOICE_WAKE"
        const val ACTION_RESUME = "com.naeem.ai.action.RESUME_VOICE_WAKE"
        const val ACTION_TRANSCRIPT = "com.naeem.ai.action.VOICE_TRANSCRIPT"
        const val EXTRA_TRANSCRIPT = "transcript"
        private const val CHANNEL_ID = "ema_voice_listener_v3"
        private const val NOTIFICATION_ID = 7312
        private const val PREFS = "ima_voice_wake"
    }

    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var listening = false
    private var startPending = false
    private var paused = false
    private var destroyed = false
    private var retryCount = 0

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent?.action == ACTION_PAUSE || intent?.action == ACTION_RESUME) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                setState("error", 0f)
                stopSelf()
                return START_NOT_STICKY
            }
            startForeground(NOTIFICATION_ID, buildNotification("سرویس شنود ایما فعال است."))
        }
        when (intent?.action) {
            ACTION_PAUSE -> {
                paused = true
                listening = false
                startPending = false
                main.removeCallbacksAndMessages(null)
                runCatching { recognizer?.cancel() }
                runCatching { recognizer?.destroy() }
                recognizer = null
                setState("paused", 0f)
                updateNotification("میکروفون هنگام پاسخ ایما موقتاً مکث کرده است.")
                return START_NOT_STICKY
            }
            ACTION_RESUME -> {
                paused = false
                startListening()
                return START_STICKY
            }
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            setState("error", 0f)
            stopSelf()
            return START_NOT_STICKY
        }

        startForeground(NOTIFICATION_ID, buildNotification("در حال آماده‌سازی تشخیص گفتار فارسی…"))
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("enabled", true)
            .putBoolean("ready", false)
            .putBoolean("smart_listening", false)
            .putFloat("rms", 0f)
            .putString("state", "starting")
            .apply()
        paused = false
        startListening()
        return START_STICKY
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID, "شنود صوتی ایما", NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "وضعیت شنود صوتی که کاربر به‌صورت دستی فعال کرده است."
                setShowBadge(false)
                setSound(null, null)
                enableVibration(false)
                enableLights(false)
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun buildNotification(message: String): Notification {
        val openApp = PendingIntent.getActivity(
            this, 7313, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val stopService = PendingIntent.getService(
            this, 7314, Intent(this, VoiceWakeService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("شنود صوتی ایما")
            .setContentText(message)
            .setContentIntent(openApp)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .addAction(android.R.drawable.ic_media_pause, "خاموش‌کردن", stopService)
            .build()
    }

    private fun updateNotification(message: String) {
        getSystemService(NotificationManager::class.java)
            .notify(NOTIFICATION_ID, buildNotification(message))
    }

    private fun ensureRecognizer(): Boolean {
        if (recognizer != null) return true
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            setState("error", 0f)
            updateNotification("موتور تشخیص گفتار روی این گوشی در دسترس نیست.")
            stopSelf()
            return false
        }
        recognizer = runCatching { SpeechRecognizer.createSpeechRecognizer(this) }
            .getOrElse {
                setState("error", 0f)
                updateNotification("راه‌اندازی موتور تشخیص گفتار ناموفق بود.")
                stopSelf()
                null
            }
        val engine = recognizer ?: return false
        engine.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                startPending = false
                listening = true
                retryCount = 0
                setState("listening", 0f)
                updateNotification("ایما آماده شنیدن صحبت توست.")
            }

            override fun onBeginningOfSpeech() {
                setState("hearing", 0.08f)
            }

            override fun onRmsChanged(rmsdB: Float) {
                if (paused || destroyed) return
                val level = ((rmsdB + 2f) / 14f).coerceIn(0f, 1f)
                getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putFloat("rms", level)
                    .apply()
                if (level > 0.10f) setState("hearing", level)
                else if (listening) setState("listening", level)
            }

            override fun onBufferReceived(buffer: ByteArray?) = Unit

            override fun onEndOfSpeech() {
                listening = false
                startPending = false
                setState("processing", 0f)
            }

            override fun onError(error: Int) {
                listening = false
                startPending = false
                if (destroyed || paused) {
                    if (paused) setState("paused", 0f)
                    return
                }
                if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    setState("error", 0f)
                    updateNotification("اجازه میکروفون داده نشده است. دسترسی میکروفون را بررسی کن.")
                    stopSelf()
                    return
                }
                retryCount++
                setState("retrying", 0f)
                val detail = when (error) {
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
                        "اینترنت یا سرویس تشخیص گفتار پاسخ نمی‌دهد."
                    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE ->
                        "تشخیص فارسی fa-IR در سرویس گفتار این گوشی فعال نیست."
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
                        "صدایی تشخیص داده نشد؛ دوباره گوش می‌دهم."
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY ->
                        "موتور تشخیص مشغول است؛ دوباره تلاش می‌کنم."
                    else -> "خطای تشخیص گفتار (کد $error). در حال تلاش مجدد."
                }
                updateNotification(detail)
                runCatching { recognizer?.cancel() }
                runCatching { recognizer?.destroy() }
                recognizer = null
                val delayMs = (if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ||
                    error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) 7000L else 900L shl retryCount.coerceAtMost(4))
                    .coerceAtMost(15000L)
                main.postDelayed({ startListening() }, delayMs)
            }

            override fun onResults(results: Bundle?) {
                listening = false
                startPending = false
                if (paused || destroyed) return
                val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()?.trim().orEmpty()
                if (spoken.isBlank()) {
                    setState("listening", 0f)
                    main.postDelayed({ startListening() }, 350)
                    return
                }
                setState("processing", 0f)
                val message = Intent(ACTION_TRANSCRIPT)
                    .setPackage(packageName)
                    .putExtra(EXTRA_TRANSCRIPT, spoken)
                sendBroadcast(message)
                updateNotification("گفتار دریافت شد؛ ایما در حال آماده‌کردن پاسخ است.")
                // MainActivity pauses the service as soon as it receives this transcript.
                main.postDelayed({ startListening() }, 900)
            }

            override fun onPartialResults(partialResults: Bundle?) = Unit
            override fun onEvent(eventType: Int, params: Bundle?) = Unit
        })
        return true
    }

    private fun startListening() {
        if (destroyed || paused || listening || startPending) return
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            setState("error", 0f)
            updateNotification("اجازه دسترسی به میکروفون لازم است.")
            stopSelf()
            return
        }
        if (!ensureRecognizer()) return
        val engine = recognizer ?: return
        startPending = true
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fa-IR")
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 5000L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L)
        }
        runCatching { engine.startListening(intent) }
            .onFailure {
                startPending = false
                listening = false
                setState("retrying", 0f)
                runCatching { recognizer?.destroy() }
                recognizer = null
                main.postDelayed({ startListening() }, 1200)
            }
    }

    private fun setState(state: String, level: Float) {
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("state", state)
            .putBoolean("ready", state == "listening" || state == "hearing")
            .putBoolean("enabled", state != "error" && state != "stopped")
            .putFloat("rms", level)
            .apply()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        destroyed = true
        paused = true
        listening = false
        startPending = false
        main.removeCallbacksAndMessages(null)
        runCatching { recognizer?.cancel() }
        runCatching { recognizer?.destroy() }
        recognizer = null
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("ready", false)
            .putBoolean("enabled", false)
            .putBoolean("smart_listening", false)
            .putFloat("rms", 0f)
            .putString("state", "stopped")
            .apply()
        super.onDestroy()
    }
}

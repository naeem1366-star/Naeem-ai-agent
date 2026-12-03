package com.naeem.ai

import android.media.MediaRecorder
import android.content.Context
import java.io.File

/**
 * One-shot microphone capture for Groq Whisper transcription.
 * Recording starts only after the user taps the microphone.
 */
class EmaVoiceRecorder(context: Context) {
    private val cacheDir = context.cacheDir
    private var recorder: MediaRecorder? = null
    private var output: File? = null

    @Suppress("DEPRECATION")
    @Synchronized
    fun start(): File {
        cancel()
        val target = File(cacheDir, "ema_voice_${System.currentTimeMillis()}.m4a")
        val active = MediaRecorder()
        try {
            active.setAudioSource(MediaRecorder.AudioSource.MIC)
            active.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            active.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            active.setAudioChannels(1)
            active.setAudioSamplingRate(16000)
            active.setAudioEncodingBitRate(64000)
            active.setOutputFile(target.absolutePath)
            active.prepare()
            active.start()
            recorder = active
            output = target
            return target
        } catch (error: Exception) {
            runCatching { active.release() }
            target.delete()
            throw IllegalStateException("شروع ضبط صدا ممکن نشد؛ دسترسی میکروفون را بررسی کن.", error)
        }
    }

    @Synchronized
    fun currentAmplitude(): Int = runCatching { recorder?.maxAmplitude ?: 0 }.getOrDefault(0)

    @Synchronized
    fun stop(): File {
        val active = recorder ?: throw IllegalStateException("ضبط صدا فعال نیست.")
        val target = output ?: throw IllegalStateException("فایل ضبط صدا پیدا نشد.")
        try {
            active.stop()
        } catch (error: Exception) {
            target.delete()
            throw IllegalStateException("صدای ضبط‌شده کوتاه یا نامعتبر است؛ دوباره صحبت کن.", error)
        } finally {
            runCatching { active.reset() }
            runCatching { active.release() }
            recorder = null
            output = null
        }
        if (!target.exists() || target.length() < 1024L) {
            target.delete()
            throw IllegalStateException("صدای ضبط‌شده خالی است؛ دوباره تلاش کن.")
        }
        return target
    }

    @Synchronized
    fun cancel() {
        val active = recorder
        recorder = null
        runCatching { active?.stop() }
        runCatching { active?.reset() }
        runCatching { active?.release() }
        output?.delete()
        output = null
    }
}

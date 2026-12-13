package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Generates Persian speech through the configured OpenAI-compatible provider.
 * This avoids relying on a Persian voice pack installed on the Android device.
 */
class AudioSpeechClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(120, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    /** Keep ordinary answers in one synthesis request to avoid audible gaps between separately generated sentences. */
    fun splitText(text: String): List<String> = splitForSpeech(text)

    suspend fun estimateViaGateway(
        gatewayUrl: String, accessToken: String, text: String, model: String = "gpt-4o-mini-tts"
    ): JSONObject = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن گفتار تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای برآورد هزینه گفتار وارد حساب ایما شو." }
        val payload = JSONObject().put("model", model.trim()).put("input", text.take(4096))
        val request = Request.Builder()
            .url("$root/v1/audio/speech/estimate")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val detail = json.optJSONObject("error")?.optString("message")
                    ?.takeIf { it.isNotBlank() } ?: "برآورد هزینه صدای فارسی دریافت نشد."
                throw IllegalStateException(detail)
            }
            json
        }
    }

    suspend fun synthesizeViaGateway(
        gatewayUrl: String,
        accessToken: String,
        text: String,
        model: String = "gpt-4o-mini-tts",
        voice: String = "Charon",
        approvedMaxCredits: Long = 0L
    ): ByteArray = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن گفتار تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "نشست ورود منقضی شده است؛ دوباره وارد حساب شو." }
        require(text.isNotBlank()) { "متنی برای تبدیل به صدا وجود ندارد." }
        val payload = JSONObject()
            .put("model", model.trim().ifBlank { "gpt-4o-mini-tts" })
            .put("voice", voice.trim().ifBlank { "Charon" })
            .put("input", text.take(4096))
            .put("instructions", "Speak in fluent, natural Iranian Persian (fa-IR), like a friendly person having a relaxed live conversation. Connect words and phrases smoothly; do not read word by word, do not insert pauses between words, and do not sound like a text reader. Use accurate Persian pronunciation, natural sentence rhythm, expressive but subtle intonation, and short pauses only at commas and sentence boundaries. Keep a steady, comfortable conversational pace. Read numbers and common Persian expressions naturally.")
            .put("response_format", "mp3")
            .put("allow_paid", approvedMaxCredits > 0L)
            .put("approved_max_credits", approvedMaxCredits)
        val request = Request.Builder()
            .url("$root/v1/audio/speech")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "audio/mpeg, application/octet-stream, application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val bytes = response.body?.bytes() ?: ByteArray(0)
            if (!response.isSuccessful) {
                val raw = bytes.toString(Charsets.UTF_8)
                val detail = runCatching {
                    val json = JSONObject(raw)
                    json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: json.optString("message").ifBlank { raw }
                }.getOrDefault(raw).replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "سرویس مدل").take(600)
                throw IllegalStateException("خطای ساخت صدای فارسی (HTTP ${response.code}): $detail")
            }
            require(bytes.isNotEmpty()) { "درگاه گفتار فایل صوتی خالی برگرداند." }
            val contentType = response.header("Content-Type").orEmpty().lowercase()
            val isMp3 = bytes.size >= 3 && (
                (bytes[0] == 0x49.toByte() && bytes[1] == 0x44.toByte() && bytes[2] == 0x33.toByte()) ||
                (bytes[0] == 0xFF.toByte() && (bytes[1].toInt() and 0xE0) == 0xE0)
            )
            val isWav = bytes.size >= 12 && bytes.copyOfRange(0,4).toString(Charsets.US_ASCII) == "RIFF"
            val isOgg = bytes.size >= 4 && bytes.copyOfRange(0,4).toString(Charsets.US_ASCII) == "OggS"
            require(contentType.startsWith("audio/") || isMp3 || isWav || isOgg) {
                "پاسخ سرور فایل صوتی معتبر نیست؛ به‌جای صدا، داده غیرصوتی دریافت شد."
            }
            require(isMp3 || isWav || isOgg) { "قالب فایل صوتی دریافتی پشتیبانی نمی‌شود." }
            bytes
        }
    }

    suspend fun synthesizeChunks(baseUrl: String, apiKey: String, text: String): List<ByteArray> {
        return splitForSpeech(text).map { part -> synthesize(baseUrl, apiKey, part) }
    }

    private fun splitForSpeech(text: String, maxChars: Int = 3600): List<String> {
        val sentences = text.replace("\r\n", "\n")
            .split(Regex("(?<=[.!?؟؛])\\s+|\\n+"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
        val result = mutableListOf<String>()
        val current = StringBuilder()

        fun flush() {
            if (current.isNotEmpty()) {
                result.add(current.toString().trim())
                current.setLength(0)
            }
        }

        for (sentence in sentences) {
            if (sentence.length <= maxChars) {
                if (current.isNotEmpty() && current.length + sentence.length + 1 > maxChars) flush()
                if (current.isNotEmpty()) current.append(' ')
                current.append(sentence)
            } else {
                flush()
                for (word in sentence.split(Regex("\\s+"))) {
                    if (current.isNotEmpty() && current.length + word.length + 1 > maxChars) flush()
                    if (current.isNotEmpty()) current.append(' ')
                    current.append(word)
                }
                flush()
            }
        }
        flush()
        return result.ifEmpty { listOf(text.take(maxChars)) }
    }

    suspend fun synthesize(baseUrl: String, apiKey: String, text: String, model: String = "gpt-4o-mini-tts"): ByteArray =
        withContext(Dispatchers.IO) {
            val cleanKey = apiKey.trim().let { value ->
                if (value.startsWith("Bearer ", ignoreCase = true)) value.substringAfter(' ').trim()
                else value
            }
            require(cleanKey.isNotBlank()) { "کلید API در تنظیمات وارد نشده است." }
            require(cleanKey.all { it.code in 0x21..0x7E }) {
                "مقدار فیلد کلید API معتبر نیست؛ فقط کلید اصلی انگلیسی را از پنل GapGPT کپی کن. متن فارسی، فاصله یا توضیحات را وارد نکن."
            }
            require(text.isNotBlank()) { "متنی برای تبدیل به صدا وجود ندارد." }

            var root = baseUrl.trim().trimEnd('/')
            require(root.startsWith("https://", ignoreCase = true)) {
                "نشانی سرویس باید با https:// شروع شود."
            }
            if (root.endsWith("/audio/speech", ignoreCase = true)) {
                root = root.removeSuffix("/audio/speech")
            }
            val endpoint = "$root/audio/speech"
            val payload = JSONObject()
                .put("model", model.trim().ifBlank { "gpt-4o-mini-tts" })
                .put("voice", "nova")
                .put("input", text.take(4096))
                .put("instructions", "Speak in fluent, natural Iranian Persian (fa-IR), like a friendly person having a relaxed live conversation. Connect words and phrases smoothly; do not read word by word, do not insert pauses between words, and do not sound like a text reader. Use accurate Persian pronunciation, natural sentence rhythm, expressive but subtle intonation, and short pauses only at commas and sentence boundaries. Keep a steady, comfortable conversational pace. Read numbers and common Persian expressions naturally.")
                .put("response_format", "mp3")

            val request = Request.Builder()
                .url(endpoint)
                .header("Authorization", "Bearer $cleanKey")
                .header("Accept", "audio/mpeg, application/octet-stream")
                .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()

            http.newCall(request).execute().use { response ->
                val bytes = response.body?.bytes() ?: ByteArray(0)
                if (!response.isSuccessful) {
                    val responseText = bytes.toString(Charsets.UTF_8)
                    val detail = runCatching {
                        val json = JSONObject(responseText)
                        val err = json.opt("error")
                        if (err is JSONObject) err.optString("message").ifBlank { err.toString() }
                        else if (err is String) err
                        else json.optString("message").ifBlank { responseText }
                    }.getOrDefault(responseText).take(700)
                    val hint = when (response.code) {
                        401 -> "\nکلید API را در تنظیمات برنامه بررسی کن."
                        403 -> "\nدسترسی یا اعتبار حساب سرویس را بررسی کن."
                        404 -> "\nممکن است مدل انتخاب‌شده برای متن‌به‌گفتار در سرویس فعال نباشد."
                        429 -> "\nمحدودیت درخواست یا اعتبار API را بررسی کن."
                        else -> ""
                    }
                    throw IllegalStateException("خطای ساخت صدای فارسی (HTTP ${response.code}): $detail$hint")
                }
                require(bytes.isNotEmpty()) { "سرویس صوتی فایل خالی برگرداند." }
                val contentType = response.header("Content-Type").orEmpty()
                require(!contentType.contains("application/json", ignoreCase = true)) {
                    "سرویس به‌جای فایل صوتی، پاسخ JSON فرستاد: ${bytes.toString(Charsets.UTF_8).take(400)}"
                }
                bytes
            }
        }
}

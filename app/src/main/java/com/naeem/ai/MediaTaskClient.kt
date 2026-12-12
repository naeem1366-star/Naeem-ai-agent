package com.naeem.ai

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class EmaMediaModel(
    val id: String,
    val name: String,
    val description: String,
    val provider: String,
    val free: Boolean,
    val capabilities: JSONObject,
    val pricingCredits: JSONObject
)

data class EmaMediaJob(
    val id: String,
    val status: String,
    val provider: String,
    val free: Boolean,
    val raw: JSONObject
)

data class EmaGeneratedMedia(
    val text: String,
    val bytes: ByteArray? = null,
    val mimeType: String? = null,
    val url: String? = null,
    val job: EmaMediaJob? = null,
    val raw: JSONObject = JSONObject()
)

/**
 * Authenticated Android bridge to EMA's existing media executors.
 * All paid execution remains behind the server's wallet reservation/settlement.
 */
class MediaTaskClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(25, TimeUnit.SECONDS)
        .readTimeout(240, TimeUnit.SECONDS)
        .writeTimeout(90, TimeUnit.SECONDS)
        .build()

    suspend fun listModels(accessToken: String, type: String): List<EmaMediaModel> =
        withContext(Dispatchers.IO) {
            require(type in setOf("image", "video", "music", "audio_tts", "audio_stt", "audio_sts")) {
                "نوع ابزار رسانه‌ای معتبر نیست."
            }
            val merged = linkedMapOf<String, EmaMediaModel>()
            if (type !in setOf("image", "audio_tts", "audio_stt", "audio_sts")) {
                try {
                    val publicResponse = http.newCall(request(accessToken, "/v1/media/models?type=$type").get().build()).execute()
                    publicResponse.use { response ->
                        val json = readJson(response, "دریافت فهرست مدل‌های $type")
                        val data = json.optJSONArray("data") ?: JSONArray()
                        for (i in 0 until data.length()) {
                            val item = data.optJSONObject(i) ?: continue
                            val rawId = item.optString("id").trim()
                            if (rawId.isBlank()) continue
                            val id = if (item.optBoolean("free") || rawId.endsWith(":free")) rawId else if (rawId.startsWith("netarz:")) rawId else "netarz:$rawId"
                            merged[id] = EmaMediaModel(
                                id = id,
                                name = item.optString("name").ifBlank { item.optString("display_name").ifBlank { id } },
                                description = item.optString("description"),
                                provider = item.optString("provider").ifBlank { "NetArz" },
                                free = item.optBoolean("free") || id.endsWith(":free"),
                                capabilities = item.optJSONObject("capabilities") ?: JSONObject(),
                                pricingCredits = item.optJSONObject("ema_pricing_credits") ?: JSONObject()
                            )
                        }
                    }
                } catch (_: Exception) {
                    // Keep the Gisoo catalog available if NetArz/Experiential is temporarily offline.
                }
            }
            try {
                val gisooResponse = http.newCall(request(accessToken, "/v1/gisoo/models?type=$type").get().build()).execute()
                gisooResponse.use { response ->
                    val json = readJson(response, "دریافت فهرست زنده مدل‌های گیسو")
                    val data = json.optJSONArray("data") ?: JSONArray()
                    for (i in 0 until data.length()) {
                        val item = data.optJSONObject(i) ?: continue
                        val rawId = item.optString("id").trim()
                        if (rawId.isBlank()) continue
                        val id = if (rawId.startsWith("gisoo:")) rawId else "gisoo:$rawId"
                        merged[id] = EmaMediaModel(
                            id = id,
                            name = item.optString("name").ifBlank { item.optString("display_name").ifBlank { rawId } },
                            description = item.optString("description"),
                            provider = "Gisoo",
                            free = false,
                            capabilities = item.optJSONObject("capabilities") ?: JSONObject(),
                            pricingCredits = item.optJSONObject("ema_pricing_credits") ?: JSONObject()
                        )
                    }
                }
            } catch (_: Exception) {
                // Keep any free/NetArz choices already loaded if Gisoo is unavailable.
            }
            if (type == "audio_stt") {
                merged["groq:whisper-large-v3-turbo"] = EmaMediaModel(
                    id = "groq:whisper-large-v3-turbo",
                    name = "Whisper Large v3 Turbo (رایگان)",
                    description = "تبدیل گفتار فارسی به متن با سرویس رایگان EMA",
                    provider = "Groq",
                    free = true,
                    capabilities = JSONObject().put("speech_to_text", true),
                    pricingCredits = JSONObject()
                )
            }
            if (merged.isEmpty()) throw IllegalStateException("هیچ مدل قابل‌استفاده‌ای از کاتالوگ‌های زنده دریافت نشد.")
            merged.values.toList()
        }

    fun estimateCredits(type: String, model: EmaMediaModel, seconds: Int = 5): Int? {
        if (model.free) return 0
        val p = model.pricingCredits
        val candidates = when (type) {
            "image" -> listOf(p.optDouble("per_image", 0.0), p.optDouble("per_request", 0.0), p.optDouble("price", 0.0))
            "video", "music" -> listOf(
                p.optDouble("per_second", 0.0) * seconds,
                p.optDouble("per_minute", 0.0) * seconds / 60.0,
                p.optDouble("per_request", 0.0)
            )
            "audio_stt", "audio_sts" -> listOf(
                p.optDouble("per_second", 0.0) * seconds,
                p.optDouble("per_minute", 0.0) * seconds / 60.0
            )
            else -> emptyList()
        }
        val amount = candidates.firstOrNull { it.isFinite() && it > 0.0 } ?: return null
        return kotlin.math.ceil(amount).toInt().coerceAtLeast(1)
    }

    suspend fun transcribeAudio(accessToken: String, model: String, audioBytes: ByteArray, fileName: String, mimeType: String): String = withContext(Dispatchers.IO) {
        require(audioBytes.size in 1024..(24 * 1024 * 1024)) { "حجم فایل صوتی باید بین ۱ کیلوبایت و ۲۴ مگابایت باشد." }
        val body = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("model", model)
            .addFormDataPart("file", fileName, audioBytes.toRequestBody(mimeType.toMediaType()))
            .build()
        val response = http.newCall(request(accessToken, "/v1/audio/transcriptions").post(body).build()).execute()
        response.use {
            val json = readJson(it, "تبدیل گفتار به متن")
            json.optString("text").trim().takeIf { value -> value.isNotBlank() }
                ?: throw IllegalStateException("متنی از فایل صوتی تشخیص داده نشد.")
        }
    }

    suspend fun changeVoice(accessToken: String, model: String, audioBytes: ByteArray, fileName: String, mimeType: String, voice: String = "george"): ByteArray = withContext(Dispatchers.IO) {
        require(model.startsWith("gisoo:")) { "تغییر صدا در حال حاضر فقط با مدل‌های مجاز گیسو انجام می‌شود." }
        require(audioBytes.size in 1024..(24 * 1024 * 1024)) { "حجم فایل صوتی باید بین ۱ کیلوبایت و ۲۴ مگابایت باشد." }
        val body = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("model", model)
            .addFormDataPart("voice", voice)
            .addFormDataPart("file", fileName, audioBytes.toRequestBody(mimeType.toMediaType()))
            .build()
        val response = http.newCall(request(accessToken, "/v1/audio/voice-change").header("Accept", "audio/mpeg, application/octet-stream").post(body).build()).execute()
        response.use {
            if (!it.isSuccessful) {
                val raw = it.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                val message = json.optJSONObject("error")?.optString("message")?.takeIf { value -> value.isNotBlank() } ?: raw.take(500)
                throw IllegalStateException("تغییر صدای فایل ناموفق بود: $message (HTTP ${it.code})")
            }
            val bytes = it.body?.bytes() ?: ByteArray(0)
            require(bytes.isNotEmpty()) { "فایل صوتی تبدیل‌شده خالی است." }
            bytes
        }
    }

    suspend fun estimateSpeech(accessToken: String, model: String, input: String): Pair<Int, Int> =
        withContext(Dispatchers.IO) {
            val payload = JSONObject()
                .put("model", model.removePrefix("gisoo:"))
                .put("input", input.take(4096))
            val response = http.newCall(
                request(accessToken, "/v1/audio/speech/estimate")
                    .post(payload.toString().toRequestBody(JSON))
                    .build()
            ).execute()
            response.use {
                val json = readJson(it, "برآورد هزینه ساخت صدا")
                Pair(json.optInt("estimatedCredits", -1), json.optInt("balanceCredits", 0))
            }
        }

    suspend fun synthesizeSpeech(accessToken: String, model: String, input: String): ByteArray =
        withContext(Dispatchers.IO) {
            val payload = JSONObject()
                .put("model", model.removePrefix("gisoo:"))
                .put("input", input.take(4096))
                .put("gender", "male")
            val response = http.newCall(
                request(accessToken, "/v1/audio/speech")
                    .header("Accept", "audio/mpeg, application/octet-stream")
                    .post(payload.toString().toRequestBody(JSON))
                    .build()
            ).execute()
            response.use {
                if (!it.isSuccessful) {
                    val raw = it.body?.string().orEmpty()
                    val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                    val message = json.optJSONObject("error")?.optString("message")
                        ?.takeIf { value -> value.isNotBlank() } ?: raw.take(500)
                    throw IllegalStateException("ساخت صدای فارسی ناموفق بود: $message (HTTP ${it.code})")
                }
                val bytes = it.body?.bytes() ?: ByteArray(0)
                require(bytes.isNotEmpty()) { "فایل صوتی تولیدشده خالی است." }
                val contentType = it.header("Content-Type").orEmpty()
                require(!contentType.contains("application/json", true)) {
                    "سرویس به‌جای فایل صوتی، پاسخ JSON فرستاد."
                }
                bytes
            }
        }

    suspend fun generateImage(
        accessToken: String,
        model: String,
        prompt: String,
        referenceImageBase64: String? = null,
        size: String = "1024x1024"
    ): EmaGeneratedMedia = withContext(Dispatchers.IO) {
        val payload = JSONObject()
            .put("model", normalizeGisooId(model))
            .put("prompt", prompt.take(4000))
            .put("n", 1)
            .put("size", size)
            .put("output_format", "png")
        if (!referenceImageBase64.isNullOrBlank()) {
            payload.put("image", JSONArray().put(asImageDataUri(referenceImageBase64)))
        }
        val response = http.newCall(
            request(accessToken, "/v1/images/generations")
                .post(payload.toString().toRequestBody(JSON))
                .build()
        ).execute()
        response.use {
            val json = readJson(it, "ساخت تصویر")
            val item = findImageItem(json)
                ?: throw IllegalStateException("سرویس تصویر پاسخ داد اما فایل تصویر در خروجی پیدا نشد.")
            val encoded = listOf("b64_json", "image_base64", "base64")
                .firstNotNullOfOrNull { key -> item.optString(key).takeIf { value -> value.isNotBlank() && value != "null" } }
            val url = listOf("url", "image_url", "imageUrl")
                .firstNotNullOfOrNull { key -> item.optString(key).takeIf { value -> value.startsWith("https://") || value.startsWith("http://") } }
            val bytes = when {
                !encoded.isNullOrBlank() -> Base64.decode(encoded.substringAfter("base64,", encoded), Base64.DEFAULT)
                !url.isNullOrBlank() -> download(url)
                else -> throw IllegalStateException("خروجی مدل تصویر نه فایل Base64 دارد و نه لینک تصویر.")
            }
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                ?: throw IllegalStateException("فایل برگشتی مدل تصویر قابل نمایش نیست.")
            EmaGeneratedMedia("تصویر با موفقیت ساخته شد.", bytes, "image/png", url, raw = json)
        }
    }

    suspend fun generateMusic(
        accessToken: String,
        model: String,
        prompt: String,
        seconds: Int? = null
    ): EmaGeneratedMedia = withContext(Dispatchers.IO) {
        val payload = JSONObject()
            .put("model", normalizeGisooId(model))
            .put("prompt", prompt.take(4000))
        if (seconds != null) payload.put("seconds", seconds)
        val response = http.newCall(
            request(accessToken, "/v1/media/music")
                .post(payload.toString().toRequestBody(JSON))
                .build()
        ).execute()
        response.use {
            val json = readJson(it, "ساخت موسیقی")
            val url = findString(json, listOf("url", "audio_url", "download_url", "output_url"))
            val b64 = findString(json, listOf("b64_json", "audio_base64", "base64"))
            val bytes = b64?.let { value -> runCatching { Base64.decode(value.substringAfter("base64,", value), Base64.DEFAULT) }.getOrNull() }
                ?: url?.takeIf { it.startsWith("https://") || it.startsWith("http://") }?.let { download(it) }
            EmaGeneratedMedia(
                text = if (url != null || bytes != null) "موسیقی ساخته شد." else "درخواست موسیقی ثبت شد؛ پاسخ سرویس دریافت شد.",
                bytes = bytes,
                mimeType = "audio/mpeg",
                url = url,
                raw = json
            )
        }
    }

    suspend fun createVideo(
        accessToken: String,
        model: String,
        prompt: String,
        seconds: Int,
        referenceImageBase64: String? = null,
        size: String = "auto"
    ): EmaMediaJob = withContext(Dispatchers.IO) {
        val payload = JSONObject()
            .put("model", normalizeGisooId(model))
            .put("prompt", prompt.take(4000))
            .put("seconds", seconds.coerceIn(1, 60))
            .put("size", size)
        if (!referenceImageBase64.isNullOrBlank()) payload.put("image", asImageDataUri(referenceImageBase64))
        val response = http.newCall(
            request(accessToken, "/v1/media/videos")
                .post(payload.toString().toRequestBody(JSON))
                .build()
        ).execute()
        response.use {
            val json = readJson(it, "شروع ساخت ویدئو")
            val id = json.optString("id").ifBlank { json.optJSONObject("data")?.optString("id").orEmpty() }
            require(id.isNotBlank()) { "سرویس ویدئو شناسهٔ پیگیری برنگرداند." }
            EmaMediaJob(id, json.optString("status", "queued"), json.optString("provider", "EMA"), json.optBoolean("free"), json)
        }
    }

    suspend fun checkVideo(accessToken: String, jobId: String): EmaMediaJob =
        withContext(Dispatchers.IO) {
            val response = http.newCall(request(accessToken, "/v1/media/videos/${jobId}").get().build()).execute()
            response.use {
                val json = readJson(it, "بررسی وضعیت ویدئو")
                EmaMediaJob(
                    json.optString("id", jobId),
                    json.optString("status", "unknown"),
                    json.optString("provider", "EMA"),
                    json.optBoolean("free"),
                    json
                )
            }
        }

    suspend fun downloadVideo(accessToken: String, jobId: String): ByteArray =
        withContext(Dispatchers.IO) {
            val response = http.newCall(
                request(accessToken, "/v1/media/videos/${jobId}/content")
                    .header("Accept", "video/mp4, application/octet-stream")
                    .get().build()
            ).execute()
            response.use {
                if (!it.isSuccessful) throw IllegalStateException("دریافت فایل ویدئو ناموفق بود (HTTP ${it.code}).")
                it.body?.bytes()?.takeIf { bytes -> bytes.isNotEmpty() }
                    ?: throw IllegalStateException("فایل ویدئوی نهایی خالی است.")
            }
        }

    private fun request(token: String, path: String): Request.Builder {
        require(token.isNotBlank()) { "برای استفاده از ابزارهای رسانه‌ای وارد حساب EMA شو." }
        return Request.Builder()
            .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service" + path)
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + token)
            .header("Accept", "application/json")
    }

    private fun readJson(response: okhttp3.Response, action: String): JSONObject {
        val raw = response.body?.string().orEmpty()
        val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
        if (!response.isSuccessful) {
            val message = json.optJSONObject("error")?.optString("message")
                ?.takeIf { it.isNotBlank() } ?: raw.take(500).ifBlank { "پاسخ خالی از سرور" }
            throw IllegalStateException("$action انجام نشد: $message (HTTP ${response.code})")
        }
        return json
    }

    private fun normalizeGisooId(model: String): String = when {
        model.startsWith("netarz:") -> model.removePrefix("netarz:")
        model.startsWith("gisoo:") || model.startsWith("groq:") || model.endsWith(":free") -> model
        else -> "gisoo:$model"
    }

    private fun asImageDataUri(value: String): String =
        if (value.startsWith("data:image/")) value else "data:image/jpeg;base64,$value"

    private fun findImageItem(root: JSONObject): JSONObject? {
        val data = root.optJSONArray("data")
        if (data != null) {
            for (i in 0 until data.length()) {
                val item = data.optJSONObject(i)
                if (item != null && findString(item, listOf("b64_json", "image_base64", "base64", "url", "image_url")) != null) return item
            }
        }
        return root.optJSONObject("image") ?: root
    }

    private fun findString(root: JSONObject, keys: List<String>): String? {
        for (key in keys) {
            val value = root.optString(key)
            if (value.isNotBlank() && value != "null") return value
        }
        val data = root.optJSONArray("data")
        if (data != null) {
            for (i in 0 until data.length()) {
                val item = data.optJSONObject(i) ?: continue
                for (key in keys) {
                    val value = item.optString(key)
                    if (value.isNotBlank() && value != "null") return value
                }
            }
        }
        return null
    }

    private fun download(url: String): ByteArray {
        val response = http.newCall(Request.Builder().url(url).get().build()).execute()
        response.use {
            if (!it.isSuccessful) throw IllegalStateException("دانلود خروجی تصویر ناموفق بود (HTTP ${it.code}).")
            return it.body?.bytes()?.takeIf { bytes -> bytes.isNotEmpty() }
                ?: throw IllegalStateException("فایل تصویر خالی است.")
        }
    }

    companion object {
        private val JSON = "application/json; charset=utf-8".toMediaType()
    }
}

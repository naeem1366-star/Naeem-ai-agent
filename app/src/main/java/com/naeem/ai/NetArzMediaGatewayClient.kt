package com.naeem.ai

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import org.json.JSONArray
import java.util.concurrent.TimeUnit

/**
 * Paid media requests go through the authenticated EMA Edge Function.
 * Gisoo credentials are never sent to or stored by the Android client.
 */
class NetArzMediaGatewayClient(
    private val gatewayUrl: String,
    private val accessToken: String
) {
    private val root = gatewayUrl.trim().trimEnd('/')
    private val http = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(180, TimeUnit.SECONDS)
        .writeTimeout(120, TimeUnit.SECONDS)
        .build()

    private fun publicText(value: String): String = value
        .replace(Regex("\\s{2,}"), " ")
        .trim(' ', '·', '-', '—')

    private fun request(path: String): Request.Builder {
        require(root.startsWith("https://", true)) { "درگاه امن EMA تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای استفاده از ابزار پولی ابتدا وارد حساب ایما شو." }
        return Request.Builder().url(root + path)
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
    }

    private fun errorMessage(code: Int, body: String): String {
        val detail = runCatching {
            val json = JSONObject(body)
            val error = json.optJSONObject("error")
            error?.optString("message")?.takeIf { it.isNotBlank() }
                ?: json.optString("message").ifBlank { body.take(400) }
        }.getOrDefault(body.take(400))
        return "درخواست رسانه‌ای ناموفق بود (HTTP $code): ${publicText(detail)}"
    }

    private fun parseJob(json: JSONObject) = NetArzVideoJob(
        id = json.optString("id"),
        status = json.optString("status", "unknown"),
        progress = json.optInt("progress", 0).coerceIn(0, 100),
        model = json.optString("model"),
        estimatedUsd = json.optString("usd", ""),
        error = publicText(json.optJSONObject("error")?.optString("message")
            ?: json.optString("error").takeIf { it.isNotBlank() && it != "null" }.orEmpty())
    )

    suspend fun freeVideoModelCatalog(): List<NetArzVideoModel> = withContext(Dispatchers.IO) {
        http.newCall(request("/v1/media/models?type=video").get().build()).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            val data = JSONObject(body).optJSONArray("data") ?: return@withContext emptyList()
            (0 until data.length()).mapNotNull { index ->
                val item = data.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id").takeIf { it.endsWith(":free", true) } ?: return@mapNotNull null
                val caps = item.optJSONObject("capabilities") ?: JSONObject()
                fun strings(key: String) = caps.optJSONArray(key)?.let { array ->
                    (0 until array.length()).mapNotNull { array.optString(it).toIntOrNull() }
                }.orEmpty()
                NetArzVideoModel(
                    id = id,
                    name = publicText(item.optString("name")).ifBlank { id },
                    description = publicText(item.optString("description")),
                    seconds = strings("seconds"),
                    sizes = caps.optJSONArray("sizes")?.let { array ->
                        (0 until array.length()).mapNotNull { array.optString(it).takeIf(String::isNotBlank) }
                    }.orEmpty(),
                    imageInput = caps.optBoolean("image_input"),
                    videoInput = caps.optBoolean("video_input"),
                    audio = caps.optBoolean("audio"),
                    pricePerSecondCredits = 0.0,
                    pricePerMinuteCredits = 0.0,
                    pricePerRequestCredits = 0.0,
                    referenceImages = caps.optBoolean("reference_images"),
                    referenceVideo = caps.optBoolean("video_input"),
                    referenceAudio = caps.optBoolean("audio_input"),
                    maxReferenceImages = caps.optInt("max_reference_images", 0).coerceIn(0, 20),
                    maxReferenceAudio = caps.optInt("max_reference_audio", 0).coerceIn(0, 20),
                    supportsNegativePrompt = caps.optBoolean("negative_prompt")
                )
            }
        }
    }

    suspend fun videoModelCatalog(): List<NetArzVideoModel> = withContext(Dispatchers.IO) {
        http.newCall(request("/v1/gisoo/models?type=video").get().build()).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            val data = JSONObject(body).optJSONArray("data") ?: return@withContext emptyList()
            (0 until data.length()).mapNotNull { index ->
                val item = data.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                val caps = item.optJSONObject("capabilities") ?: JSONObject()
                fun strings(key: String) = caps.optJSONArray(key)?.let { array ->
                    (0 until array.length()).mapNotNull { array.optString(it).takeIf(String::isNotBlank) }
                }.orEmpty()
                // Prefer the live capability metadata returned by Gisoo. The Seedance
                // fallback is only for older catalog responses that omit these fields;
                // Gisoo's current video guide documents reference media for Seedance 2.x.
                val seedanceReferenceFallback = id.contains("seedance-2", ignoreCase = true)
                fun capabilityFlag(vararg keys: String, fallback: Boolean = false): Boolean {
                    for (key in keys) if (caps.has(key) && !caps.isNull(key)) return caps.optBoolean(key, fallback)
                    return fallback
                }
                fun capabilityLimit(vararg keys: String, fallback: Int): Int {
                    for (key in keys) {
                        if (caps.has(key) && !caps.isNull(key)) {
                            val value = caps.optInt(key, fallback)
                            return value.coerceIn(0, 20)
                        }
                    }
                    return fallback
                }
                val creditPricing = item.optJSONObject("ema_pricing_credits") ?: JSONObject()
                val sizeMultipliers = caps.optJSONObject("size_multipliers")?.let { obj -> obj.keys().asSequence().associateWith { key -> obj.optDouble(key, 1.0) } }.orEmpty()
                val supportsReferenceImages = capabilityFlag("reference_images", "referenceImages", "supports_reference_images", fallback = seedanceReferenceFallback)
                val supportsReferenceVideo = capabilityFlag("reference_video", "referenceVideo", "supports_reference_video", fallback = seedanceReferenceFallback)
                val supportsReferenceAudio = capabilityFlag("reference_audio", "referenceAudio", "supports_reference_audio", fallback = seedanceReferenceFallback)
                NetArzVideoModel(
                    id = "gisoo:" + id,
                    name = publicText(item.optString("name")).ifBlank { id.substringAfterLast('/') },
                    description = publicText(item.optString("description")),
                    seconds = strings("seconds").mapNotNull { it.toIntOrNull() },
                    sizes = strings("sizes"),
                    imageInput = capabilityFlag("image_input", "imageInput", "input_image", fallback = id.contains("veo", true)),
                    videoInput = capabilityFlag("video_input", "videoInput", "input_video", fallback = false),
                    audio = capabilityFlag("audio", "audio_output", "output_audio", fallback = false),
                    pricePerSecondCredits = creditPricing.optDouble("per_second", 0.0),
                    pricePerMinuteCredits = creditPricing.optDouble("per_minute", 0.0),
                    pricePerRequestCredits = creditPricing.optDouble("per_request", 0.0),
                    sizeMultipliers = sizeMultipliers,
                    referenceImages = supportsReferenceImages,
                    referenceVideo = supportsReferenceVideo,
                    referenceAudio = supportsReferenceAudio,
                    maxReferenceImages = if (supportsReferenceImages) capabilityLimit("max_reference_images", "maxReferenceImages", fallback = 3) else 0,
                    maxReferenceAudio = if (supportsReferenceAudio) capabilityLimit("max_reference_audio", "maxReferenceAudio", fallback = 3) else 0,
                    supportsNegativePrompt = capabilityFlag("negative_prompt", "supports_negative_prompt", fallback = id.contains("veo", ignoreCase = true))
                )
            }
        }
    }

    suspend fun uploadReferenceMedia(fileName: String, mimeType: String, bytes: ByteArray): String = withContext(Dispatchers.IO) {
        val normalizedType = mimeType.lowercase()
        val limit = when {
            normalizedType == "video/mp4" || normalizedType == "video/quicktime" -> 50L * 1024L * 1024L
            normalizedType == "audio/mpeg" || normalizedType == "audio/mp3" || normalizedType == "audio/wav" || normalizedType == "audio/x-wav" -> 15L * 1024L * 1024L
            normalizedType == "image/jpeg" || normalizedType == "image/png" || normalizedType == "image/webp" -> 16L * 1024L * 1024L
            else -> throw IllegalArgumentException("فرمت فایل مرجع پشتیبانی نمی‌شود.")
        }
        require(bytes.isNotEmpty() && bytes.size.toLong() <= limit) { "حجم فایل مرجع از سقف مجاز بیشتر است." }
        val safeName = fileName.substringAfterLast('/').substringAfterLast('\\').replace(Regex("[^A-Za-z0-9._-]"), "_").take(100).ifBlank { "reference-media" }
        val initBody = JSONObject()
            .put("file_name", safeName)
            .put("content_type", normalizedType)
            .put("file_size", bytes.size)
        val initRequest = request("/v1/media/reference-upload")
            .header("Content-Type", "application/json")
            .post(initBody.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        val uploadInfo = http.newCall(initRequest).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
            JSONObject(raw)
        }
        val uploadUrl = uploadInfo.optString("upload_url").takeIf { it.startsWith("https://") }
            ?: throw IllegalStateException("نشانی بارگذاری امن از سرور دریافت نشد.")
        val objectPath = uploadInfo.optString("path").takeIf { it.isNotBlank() }
            ?: throw IllegalStateException("مسیر فایل مرجع از سرور دریافت نشد.")
        val uploadRequest = Request.Builder()
            .url(uploadUrl)
            .header("Content-Type", normalizedType)
            .header("x-upsert", "false")
            .put(bytes.toRequestBody(normalizedType.toMediaType()))
            .build()
        http.newCall(uploadRequest).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
        }
        val signBody = JSONObject().put("path", objectPath)
        val signRequest = request("/v1/media/reference-url")
            .header("Content-Type", "application/json")
            .post(signBody.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(signRequest).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
            JSONObject(raw).optString("url").takeIf { it.startsWith("https://") }
                ?: throw IllegalStateException("نشانی امن فایل مرجع از سرور دریافت نشد.")
        }
    }

    suspend fun uploadReferenceVideo(fileName: String, mimeType: String, bytes: ByteArray): String =
        uploadReferenceMedia(fileName, mimeType, bytes)

    suspend fun musicModels(): List<String> = withContext(Dispatchers.IO) {
        http.newCall(request("/v1/media/models?type=music").get().build()).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            val data = JSONObject(body).optJSONArray("data") ?: return@withContext emptyList()
            (0 until data.length()).mapNotNull { index ->
                data.optJSONObject(index)?.optString("id")?.trim()?.takeIf(String::isNotBlank)
            }.distinct()
        }
    }

    suspend fun musicModelPricing(): List<NetArzMusicPrice> = withContext(Dispatchers.IO) {
        val priceRequest = request("/v1/billing/model-prices?type=music").get().build()
        val billingRequest = request("/v1/billing/catalog").get().build()
        val priceJson = http.newCall(priceRequest).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            JSONObject(body)
        }
        val billingJson = http.newCall(billingRequest).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            JSONObject(body)
        }
        val creditsPerToman = billingJson.optDouble("creditsPerToman", 0.0)
        if (creditsPerToman <= 0.0) throw IllegalStateException("نرخ تبدیل قیمت به کردیت در تنظیمات ایما فعال نیست.")
        val models = priceJson.optJSONArray("models") ?: return@withContext emptyList()
        (0 until models.length()).mapNotNull { index ->
            val item = models.optJSONObject(index) ?: return@mapNotNull null
            val id = item.optString("id").trim().takeIf(String::isNotBlank) ?: return@mapNotNull null
            val toman = item.optJSONObject("customer_pricing_toman") ?: JSONObject()
            fun credits(key: String): Double =
                kotlin.math.ceil(toman.optDouble(key, 0.0).coerceAtLeast(0.0) * creditsPerToman)
            NetArzMusicPrice(
                id = id,
                perRequestCredits = credits("per_request"),
                perSecondCredits = credits("per_second"),
                perMinuteCredits = credits("per_minute"),
                pricingUnit = item.optString("pricing_unit")
            )
        }
    }

    suspend fun generateMusic(
        model: String,
        prompt: String,
        seconds: Double? = null,
        temperature: Double? = null,
        seed: Long? = null,
        approvedMaxCredits: Long = 0L
    ): NetArzMusicResult = withContext(Dispatchers.IO) {
        require(prompt.isNotBlank()) { "توضیح موسیقی را بنویس." }
        require(prompt.length <= 4000) { "توضیح موسیقی نباید بیشتر از ۴۰۰۰ نویسه باشد." }
        val payload = JSONObject().put("model", model).put("prompt", prompt.trim())
        if (seconds != null) payload.put("seconds", seconds)
        if (temperature != null) payload.put("temperature", temperature)
        if (seed != null) payload.put("seed", seed)
        payload.put("allow_paid", approvedMaxCredits > 0L)
            .put("approved_max_credits", approvedMaxCredits)
        val req = request("/v1/media/music").header("Content-Type", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType())).build()
        http.newCall(req).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            val json = JSONObject(body)
            val clip = json.optJSONArray("data")?.optJSONObject(0)
                ?: throw IllegalStateException("پاسخ سرویس فایل موسیقی نداشت.")
            val encoded = clip.optString("b64_json").takeIf { it.isNotBlank() }
                ?: throw IllegalStateException("فایل موسیقی در پاسخ API خالی بود.")
            val format = clip.optString("format", "mp3").lowercase().filter { it.isLetterOrDigit() }.ifBlank { "mp3" }
            val bytes = Base64.decode(encoded, Base64.DEFAULT)
            require(bytes.isNotEmpty()) { "فایل موسیقی دریافتی خالی است." }
            NetArzMusicResult(bytes, format, json.optString("text", ""), json.optString("model", model),
                clip.optDouble("seconds").takeIf { clip.has("seconds") && it > 0.0 }, json.optString("id", ""))
        }
    }

    suspend fun createVideo(
        model: String,
        prompt: String,
        seconds: Int,
        size: String,
        imageBase64: String? = null,
        referenceImages: List<String> = emptyList(),
        referenceVideoUrl: String? = null,
        referenceAudio: List<String> = emptyList(),
        negativePrompt: String = "",
        approvedMaxCredits: Long = 0L
    ): NetArzVideoJob = withContext(Dispatchers.IO) {
        require(prompt.isNotBlank()) { "توضیح ویدیو را بنویس." }
        require(prompt.length <= 4000) { "توضیح ویدیو نباید بیشتر از ۴۰۰۰ نویسه باشد." }
        require(referenceImages.size <= 3) { "حداکثر سه تصویر مرجع مجاز است." }
        require(referenceAudio.size <= 3) { "حداکثر سه فایل صوتی مرجع مجاز است." }
        require(referenceVideoUrl.isNullOrBlank() || referenceVideoUrl.startsWith("https://")) { "ویدیوی مرجع باید نشانی HTTPS معتبر داشته باشد." }
        require(imageBase64.isNullOrBlank() || (referenceImages.isEmpty() && referenceVideoUrl.isNullOrBlank() && referenceAudio.isEmpty())) {
            "فریم آغازین را نمی‌توان هم‌زمان با فایل‌های مرجع ارسال کرد؛ یکی از دو روش ورودی را انتخاب کن."
        }
        require(referenceAudio.isEmpty() || referenceImages.isNotEmpty() || !referenceVideoUrl.isNullOrBlank()) {
            "صدای مرجع به‌تنهایی قابل استفاده نیست؛ همراه آن دست‌کم یک تصویر یا ویدیوی مرجع انتخاب کن."
        }
        val payload = JSONObject().put("model", model).put("prompt", prompt.trim())
            .put("seconds", seconds.toString()).put("size", size)
            .put("allow_paid", approvedMaxCredits > 0L)
            .put("approved_max_credits", approvedMaxCredits)
        if (!imageBase64.isNullOrBlank()) payload.put("image", "data:image/jpeg;base64,$imageBase64")
        if (referenceImages.isNotEmpty()) payload.put("reference_images", JSONArray().apply {
            referenceImages.forEach { put(if (it.startsWith("https://") || it.startsWith("data:image/")) it else "data:image/jpeg;base64,$it") }
        })
        if (!referenceVideoUrl.isNullOrBlank()) payload.put("reference_video", referenceVideoUrl)
        if (referenceAudio.isNotEmpty()) payload.put("reference_audio", JSONArray().apply {
            referenceAudio.forEach { put(it) }
        })
        if (negativePrompt.isNotBlank()) payload.put("negative_prompt", negativePrompt.trim().take(2000))
        val req = request("/v1/media/videos").header("Content-Type", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType())).build()
        http.newCall(req).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
            parseJob(JSONObject(body))
        }
    }

    suspend fun waitForVideo(jobId: String, onProgress: suspend (NetArzVideoJob) -> Unit): ByteArray =
        withContext(Dispatchers.IO) {
            require(jobId.matches(Regex("[A-Za-z0-9_-]{1,160}"))) { "شناسه درخواست ویدیو معتبر نیست." }
            val deadline = System.currentTimeMillis() + 25L * 60L * 1000L
            while (System.currentTimeMillis() < deadline) {
                val job = http.newCall(request("/v1/media/videos/$jobId").get().build()).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, body))
                    parseJob(JSONObject(body))
                }
                onProgress(job)
                when (job.status) {
                    "completed" -> return@withContext http.newCall(
                        request("/v1/media/videos/$jobId/content")
                            .header("Accept", "video/mp4, application/octet-stream, */*").get().build()
                    ).execute().use { response ->
                        if (!response.isSuccessful) throw IllegalStateException("دریافت MP4 ناموفق بود (HTTP ${response.code}).")
                        val bytes = response.body?.bytes() ?: ByteArray(0)
                        require(bytes.isNotEmpty()) { "فایل ویدیوی نهایی خالی است." }
                        bytes
                    }
                    "failed", "cancelled" -> throw IllegalStateException(job.error ?: "ساخت ویدیو با وضعیت ${job.status} متوقف شد.")
                }
                delay(5000)
            }
            throw IllegalStateException("پردازش بیش از ۲۵ دقیقه طول کشید. وضعیت درخواست را از پشتیبانی پیگیری کن.")
        }
}

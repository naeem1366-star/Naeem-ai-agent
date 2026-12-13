package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class GisooVoiceChangeClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(180, TimeUnit.SECONDS)
        .writeTimeout(90, TimeUnit.SECONDS)
        .build()

    suspend fun convert(
        gatewayUrl: String,
        accessToken: String,
        model: String,
        voice: String,
        fileName: String,
        mimeType: String,
        audioBytes: ByteArray,
        removeBackgroundNoise: Boolean,
        approvedMaxCredits: Long = 0L
    ): ByteArray = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", true)) { "درگاه امن EMA تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای تغییر صدا ابتدا وارد حساب ایما شو." }
        require(model.isNotBlank()) { "مدل تغییر صدا انتخاب نشده است." }
        require(audioBytes.size in 1024..(24 * 1024 * 1024)) { "حجم فایل صوتی باید کمتر از ۲۴ مگابایت باشد." }
        val safeModel = if (model.startsWith("gisoo:")) model else "gisoo:$model"
        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("file", fileName.ifBlank { "voice-input.mp3" },
                audioBytes.toRequestBody(mimeType.ifBlank { "audio/mpeg" }.toMediaType()))
            .addFormDataPart("model", safeModel)
            .addFormDataPart("voice", voice.ifBlank { "george" })
            .addFormDataPart("remove_background_noise", removeBackgroundNoise.toString())
            .build()
        val request = Request.Builder()
            .url("$root/v1/audio/voice-change")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .post(body)
            .build()
        http.newCall(request).execute().use { response ->
            val bytes = response.body?.bytes() ?: ByteArray(0)
            if (!response.isSuccessful) {
                val detail = runCatching {
                    JSONObject(bytes.toString(Charsets.UTF_8)).optJSONObject("error")?.optString("message")
                }.getOrNull().orEmpty()
                val publicDetail = detail.replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "سرویس مدل")
                throw IllegalStateException(publicDetail.ifBlank { "تبدیل صدا ناموفق بود (HTTP ${response.code})." })
            }
            require(bytes.isNotEmpty()) { "فایل صوتی تبدیل‌شده خالی است." }
            bytes
        }
    }
}

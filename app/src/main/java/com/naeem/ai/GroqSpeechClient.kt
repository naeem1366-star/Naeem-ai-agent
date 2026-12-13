package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

/** Sends one user-approved Persian recording to the authenticated EMA gateway. */
class GroqSpeechClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(25, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .build()

    suspend fun transcribeViaGateway(
        gatewayUrl: String,
        accessToken: String,
        audioFile: File,
        model: String = "",
        allowPaid: Boolean = false,
        approvedMaxCredits: Long = 0L
    ): String =
        withContext(Dispatchers.IO) {
            val root = gatewayUrl.trim().trimEnd('/')
            require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن تشخیص گفتار تنظیم نشده است." }
            require(accessToken.isNotBlank()) { "نشست ورود منقضی شده است؛ دوباره وارد حساب شو." }
            require(audioFile.exists() && audioFile.length() in 1024L..(24L * 1024L * 1024L)) {
                "حجم یا فایل صدای ضبط‌شده معتبر نیست."
            }
            val body = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart("file", audioFile.name, audioFile.asRequestBody("audio/mp4".toMediaType()))
                .apply {
                    if (model.isNotBlank()) addFormDataPart("model", model.trim())
                    if (model.startsWith("gisoo:") && allowPaid && approvedMaxCredits > 0L) {
                        addFormDataPart("allow_paid", "true")
                        addFormDataPart("approved_max_credits", approvedMaxCredits.toString())
                    }
                }
                .build()
            val request = Request.Builder()
                .url("$root/v1/audio/transcriptions")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer $accessToken")
                .post(body)
                .build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val detail = runCatching {
                        val json = JSONObject(raw)
                        json.optJSONObject("error")?.optString("message")
                            ?.takeIf { it.isNotBlank() } ?: json.optString("message").ifBlank { raw }
                    }.getOrDefault(raw).replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "سرویس مدل").take(500)
                    throw IllegalStateException("خطای تشخیص گفتار فارسی (HTTP ${response.code}): ${detail.ifBlank { "سرویس موقتاً در دسترس نیست." }}")
                }
                val transcript = runCatching { JSONObject(raw).optString("text").trim() }.getOrDefault("")
                require(transcript.isNotBlank()) { "صدای ضبط‌شده به متن قابل‌استفاده تبدیل نشد؛ واضح‌تر صحبت کن." }
                transcript
            }
        }
}

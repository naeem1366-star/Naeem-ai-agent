package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class EmaModelOption(
    val id: String,
    val name: String,
    val provider: String = "gisoo",
    val free: Boolean = false,
    val capabilities: JSONObject = JSONObject(),
    val pricing: JSONObject = JSONObject()
)

class ChatClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    suspend fun send(baseUrl: String, model: String, apiKey: String, prompt: String, imageBase64: String? = null): String =
        withContext(Dispatchers.IO) {
            val cleanKey = apiKey.trim().let { value ->
                if (value.startsWith("Bearer ", ignoreCase = true)) value.substringAfter(' ').trim()
                else value
            }
            require(cleanKey.isNotBlank()) { "کلید API در تنظیمات وارد نشده است." }
            require(cleanKey.all { it.code in 0x21..0x7E }) {
                "مقدار فیلد کلید API معتبر نیست؛ فقط کلید اصلی انگلیسی را از پنل GapGPT کپی کن. متن فارسی، فاصله یا توضیحات را وارد نکن."
            }
            require(model.isNotBlank()) { "شناسه مدل در تنظیمات خالی است. نام مدل را دقیقاً از پنل GapGPT کپی کنید." }

            var root = baseUrl.trim().trimEnd('/')
            require(root.startsWith("https://", ignoreCase = true)) {
                "نشانی سرویس باید با https:// شروع شود. اتصال ناامن HTTP مجاز نیست."
            }
            // Accept either the base URL or a full chat-completions URL.
            if (root.endsWith("/chat/completions", ignoreCase = true)) {
                root = root.removeSuffix("/chat/completions")
            }
            val endpoint = "$root/chat/completions"
            val userContent: Any = if (imageBase64.isNullOrBlank()) {
                prompt
            } else {
                JSONArray()
                    .put(JSONObject().put("type", "text").put("text", prompt.ifBlank { "این تصویر را بررسی و تحلیل کن." }))
                    .put(JSONObject().put("type", "image_url").put(
                        "image_url",
                        JSONObject().put("url", "data:image/jpeg;base64,$imageBase64").put("detail", "auto")
                    ))
            }
            val payload = JSONObject()
                .put("model", model.trim())
                .put("messages", JSONArray().put(
                    JSONObject().put("role", "user").put("content", userContent)
                ))
            val body = payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType())
            val request = Request.Builder()
                .url(endpoint)
                .header("Authorization", "Bearer $cleanKey")
                .header("Accept", "application/json")
                .post(body)
                .build()

            http.newCall(request).execute().use { response ->
                val responseText = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val parsed = runCatching {
                        val json = JSONObject(responseText)
                        val error = json.opt("error")
                        when (error) {
                            is JSONObject -> error.optString("message").ifBlank { error.toString() }
                            is String -> error
                            else -> json.optString("message").ifBlank { json.toString() }
                        }
                    }.getOrNull()
                    val detail = parsed?.takeIf { it.isNotBlank() }
                        ?: responseText.take(700).ifBlank { response.message }
                    val hint = when (response.code) {
                        401 -> "\nراهنما: کلید باید از پنل GapGPT باشد؛ آن را بدون Bearer وارد کنید و اعتبار/وضعیت کلید را در پنل بررسی کنید."
                        403 -> "\nراهنما: دسترسی کلید یا اعتبار حساب GapGPT را بررسی کنید."
                        404 -> "\nراهنما: آدرس Base URL و شناسه مدل را بررسی کنید."
                        429 -> "\nراهنما: محدودیت درخواست یا اعتبار API را بررسی کنید."
                        else -> ""
                    }
                    throw IllegalStateException(
                        "HTTP ${response.code} در آدرس:\n$endpoint\nجزئیات سرور: $detail$hint"
                    )
                }

                val json = JSONObject(responseText)
                val content = json.getJSONArray("choices").getJSONObject(0)
                    .getJSONObject("message").opt("content")
                when (content) {
                    is String -> content
                    is JSONArray -> buildString {
                        for (i in 0 until content.length()) {
                            val part = content.optJSONObject(i)
                            if (part != null) append(part.optString("text"))
                        }
                    }.ifBlank { "پاسخی دریافت نشد." }
                    else -> "پاسخی دریافت نشد."
                }
            }
        }

    // Ordinary EMA chat uses the secure server gateway: the app never stores provider API keys.
    // The gateway selects Groq first and falls back only to explicitly free Gisoo chat models.
    suspend fun sendFreeEma(accessToken: String, prompt: String, imageBase64: String? = null, provider: String = "auto", model: String = "auto", allowPaid: Boolean = false): String =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای گفت‌وگو ابتدا وارد حساب EMA شو." }
            val userContent: Any = if (imageBase64.isNullOrBlank()) {
                prompt
            } else {
                JSONArray()
                    .put(JSONObject().put("type", "text").put("text", prompt.ifBlank { "این تصویر را بررسی و تحلیل کن." }))
                    .put(JSONObject().put("type", "image_url").put(
                        "image_url",
                        JSONObject().put("url", "data:image/jpeg;base64,$imageBase64").put("detail", "auto")
                    ))
            }
            val messages = JSONArray()
                .put(JSONObject().put("role", "system").put(
                    "content",
                    "تو ایما هستی؛ دستیار هوشمند زندگی، کار و تصمیم‌گیری. به زبان پیام کاربر پاسخ بده و اگر فارسی می‌نویسد، فارسی طبیعی و صمیمی استفاده کن."
                ))
                .put(JSONObject().put("role", "user").put("content", userContent))
            val payload = JSONObject()
                .put("provider", provider)
                .put("model", model)
                .put("allow_paid", allowPaid)
                .put("messages", messages)
                .put("temperature", 0.65)
                .put("max_tokens", 1800)
                .put("app_version", "android-free-chat")
            val request = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/chat/completions")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/json")
                .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val err = json.optJSONObject("error")
                    val message = err?.optString("message")?.takeIf { it.isNotBlank() }
                        ?: json.optString("message").ifBlank { "سرویس چت رایگان EMA پاسخ نداد." }
                    throw IllegalStateException(message + " (HTTP " + response.code + ")")
                }
                val content = json.optJSONArray("choices")?.optJSONObject(0)
                    ?.optJSONObject("message")?.opt("content")
                when (content) {
                    is String -> content
                    is JSONArray -> buildString {
                        for (i in 0 until content.length()) append(content.optJSONObject(i)?.optString("text").orEmpty())
                    }.ifBlank { "پاسخی دریافت نشد." }
                    else -> "پاسخی دریافت نشد."
                }
            }
        }

    suspend fun estimatePaidGisooChat(accessToken: String, model: String, prompt: String): Pair<Int, Int> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای بررسی هزینه ابتدا وارد حساب EMA شو." }
            require(model.isNotBlank() && prompt.isNotBlank()) { "مدل و متن درخواست الزامی است." }
            val payload = JSONObject().put("model", model).put("prompt", prompt)
            val request = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/billing/estimate-chat-model")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/json")
                .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val message = json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: "برآورد هزینه مدل انجام نشد."
                    throw IllegalStateException(message + " (HTTP " + response.code + ")")
                }
                json.optInt("estimatedCredits") to json.optInt("balanceCredits")
            }
        }

    suspend fun sendPaidGisooChat(
        accessToken: String,
        model: String,
        prompt: String,
        imageBase64: String? = null
    ): String = withContext(Dispatchers.IO) {
        require(accessToken.isNotBlank()) { "برای گفت‌وگو ابتدا وارد حساب EMA شو." }
        require(model.isNotBlank()) { "مدل پولی انتخاب نشده است." }
        val userContent: Any = if (imageBase64.isNullOrBlank()) prompt else JSONArray()
            .put(JSONObject().put("type", "text").put("text", prompt.ifBlank { "این تصویر را بررسی و تحلیل کن." }))
            .put(JSONObject().put("type", "image_url").put("image_url",
                JSONObject().put("url", "data:image/jpeg;base64,$imageBase64").put("detail", "auto")))
        val messages = JSONArray()
            .put(JSONObject().put("role", "system").put("content",
                "تو ایما هستی؛ دستیار هوشمند زندگی، کار و تصمیم‌گیری. به زبان پیام کاربر پاسخ بده و فارسی را طبیعی بنویس."))
            .put(JSONObject().put("role", "user").put("content", userContent))
        val payload = JSONObject()
            .put("provider", "gisoo")
            .put("model", model)
            .put("allow_paid", true)
            .put("messages", messages)
            .put("temperature", 0.65)
            .put("max_tokens", 1800)
            .put("app_version", "android-selected-gisoo-model")
        val request = Request.Builder()
            .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/chat/completions")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val err = json.optJSONObject("error")
                val message = err?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: json.optString("message").ifBlank { "مدل انتخاب‌شده پاسخ نداد." }
                throw IllegalStateException(message + " (HTTP " + response.code + ")")
            }
            val content = json.optJSONArray("choices")?.optJSONObject(0)
                ?.optJSONObject("message")?.opt("content")
            when (content) {
                is String -> content
                is JSONArray -> buildString {
                    for (i in 0 until content.length()) append(content.optJSONObject(i)?.optString("text").orEmpty())
                }.ifBlank { "پاسخی دریافت نشد." }
                else -> "پاسخی دریافت نشد."
            }
        }
    }

    suspend fun loadDisplayName(accessToken: String): String = withContext(Dispatchers.IO) {
        if (accessToken.isBlank()) return@withContext ""
        val request = Request.Builder()
            .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/memory/profile")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
            .get()
            .build()
        runCatching {
            http.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return@use ""
                JSONObject(response.body?.string().orEmpty())
                    .optJSONObject("profile")?.optString("display_name").orEmpty().trim()
            }
        }.getOrDefault("")
    }

    suspend fun loadGisooModels(accessToken: String, type: String): List<EmaModelOption> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای دریافت فهرست مدل‌ها ابتدا وارد حساب EMA شو." }
            val allowed = setOf("chat", "image", "video", "music", "audio_tts")
            require(type in allowed) { "دسته مدل معتبر نیست." }
            val request = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/gisoo/models?type=" + type)
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/json")
                .get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val message = json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: "دریافت فهرست مدل‌ها ناموفق بود."
                    throw IllegalStateException(message + " (HTTP " + response.code + ")")
                }
                val data = json.optJSONArray("data") ?: JSONArray()
                buildList {
                    for (i in 0 until data.length()) {
                        val item = data.optJSONObject(i) ?: continue
                        val id = item.optString("id").trim()
                        if (id.isBlank()) continue
                        val caps = item.optJSONObject("capabilities") ?: JSONObject()
                        val pricing = item.optJSONObject("ema_pricing_credits") ?: item.optJSONObject("pricing") ?: JSONObject()
                        add(EmaModelOption(id, item.optString("name").ifBlank { id }, "gisoo", item.optBoolean("free", false), caps, pricing))
                    }
                }
            }
        }

}

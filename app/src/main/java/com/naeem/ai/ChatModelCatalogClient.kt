package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import kotlin.math.ceil

data class PaidChatModel(
    val id: String,
    val name: String,
    val description: String,
    val inputCreditsPerMillion: Double,
    val outputCreditsPerMillion: Double,
    val supportsVision: Boolean,
    val contextLength: Long
) {
    fun estimateCredits(prompt: String, hasImage: Boolean = false, maxOutputTokens: Int = 1800): Long {
        val system = "تو ایما هستی؛ دستیار هوشمند زندگی، کار و تصمیم‌گیری. به زبان پیام کاربر پاسخ بده و اگر فارسی می‌نویسد، فارسی طبیعی و صمیمی استفاده کن."
        val user = if (hasImage) prompt.ifBlank { "این تصویر را بررسی و تحلیل کن." } else prompt
        val messages = org.json.JSONArray()
            .put(JSONObject().put("role", "system").put("content", system))
            .put(JSONObject().put("role", "user").put("content", user))
        val estimatedInputTokens = ceil(messages.toString().length / 3.0).toLong() + 64L
        val credits = (estimatedInputTokens * inputCreditsPerMillion +
            maxOutputTokens * outputCreditsPerMillion) / 1_000_000.0
        return ceil(credits).toLong().coerceAtLeast(1L)
    }
}

class ChatModelCatalogClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    suspend fun loadPaidModels(accessToken: String): List<PaidChatModel> = withContext(Dispatchers.IO) {
        require(accessToken.isNotBlank()) { "برای دریافت مدل‌ها ابتدا وارد حساب EMA شو." }
        val url = EmaSupabaseConfig.URL.trimEnd('/') + "/functions/v1/smooth-service/v1/gisoo/models?type=chat"
        val request = Request.Builder()
            .url(url)
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .get()
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                throw IllegalStateException("دریافت فهرست زندهٔ مدل‌های گفتگو ناموفق بود (HTTP ${response.code}). اتصال سرویس را بررسی کن.")
            }
            val rows = json.optJSONArray("data") ?: org.json.JSONArray()
            (0 until rows.length()).mapNotNull { index ->
                val item = rows.optJSONObject(index) ?: return@mapNotNull null
                if (item.optBoolean("free", false)) return@mapNotNull null
                val pricing = item.optJSONObject("ema_pricing_credits") ?: return@mapNotNull null
                val input = firstPositive(pricing, "input_per_million", "input_usd_per_million", "prompt_per_million")
                val output = firstPositive(pricing, "output_per_million", "output_usd_per_million", "completion_per_million")
                // A model is not selectable unless both rates are available for a safe pre-charge estimate.
                if (input <= 0.0 || output <= 0.0) return@mapNotNull null
                val capabilities = item.optJSONObject("capabilities") ?: JSONObject()
                val vision = capabilities.optBoolean("vision") ||
                    capabilities.optBoolean("image_input") ||
                    capabilities.optBoolean("input_image") ||
                    capabilities.optBoolean("image")
                PaidChatModel(
                    id = item.optString("id"),
                    name = hideProviderName(item.optString("name").ifBlank { item.optString("id") }),
                    description = hideProviderName(item.optString("description")),
                    inputCreditsPerMillion = input,
                    outputCreditsPerMillion = output,
                    supportsVision = vision,
                    contextLength = item.optLong("context_length")
                ).takeIf { it.id.isNotBlank() && it.name.isNotBlank() }
            }
        }
    }

    private fun hideProviderName(value: String): String =
        value.replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "")
            .replace(Regex("\\s{2,}"), " ")
            .trim(' ', '•', '-', '—')

    private fun firstPositive(json: JSONObject, vararg keys: String): Double {
        for (key in keys) {
            val value = json.optDouble(key, 0.0)
            if (value.isFinite() && value > 0.0) return value
        }
        return 0.0
    }
}

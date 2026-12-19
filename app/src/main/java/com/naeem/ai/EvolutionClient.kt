package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class EmaEvolutionEntry(
    val id: String, val date: String, val type: String, val title: String,
    val summary: String, val details: String, val status: String, val createdAt: String
)

class EvolutionClient {
    private val http = OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS).callTimeout(35, TimeUnit.SECONDS).build()

    suspend fun load(token: String, limit: Int = 60): List<EmaEvolutionEntry> = withContext(Dispatchers.IO) {
        require(token.isNotBlank()) { "برای دیدن گزارش تکامل ایما ابتدا وارد حساب شو." }
        val request = Request.Builder()
            .url(EmaSupabaseConfig.URL + "/functions/v1/agent-core/evolution?limit=" + limit.coerceIn(1, 100))
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $token")
            .header("Accept", "application/json").get().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) throw IllegalStateException(
                json.optJSONObject("error")?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: "دریافت گزارش تکامل ناموفق بود (HTTP ${response.code})."
            )
            val rows = json.optJSONArray("entries") ?: JSONArray()
            (0 until rows.length()).mapNotNull { index ->
                val row = rows.optJSONObject(index) ?: return@mapNotNull null
                EmaEvolutionEntry(row.optString("id"), row.optString("entry_date"), row.optString("entry_type"),
                    row.optString("title"), row.optString("summary"), row.optString("details"),
                    row.optString("verification_status"), row.optString("created_at"))
            }
        }
    }
}

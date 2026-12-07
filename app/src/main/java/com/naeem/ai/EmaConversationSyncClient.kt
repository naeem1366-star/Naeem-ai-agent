package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.TimeUnit

/** Account-scoped conversation sync shared by EMA Android and Web. */
class EmaConversationSyncClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .callTimeout(45, TimeUnit.SECONDS)
        .build()

    suspend fun list(gatewayUrl: String, accessToken: String): List<StoredConversation> = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(endpoint(gatewayUrl))
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .get().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
            val rows = JSONObject(raw).optJSONArray("conversations") ?: JSONArray()
            (0 until rows.length()).mapNotNull { index ->
                val item = rows.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id")
                if (id.isBlank()) return@mapNotNull null
                val messagesJson = item.optJSONArray("messages") ?: JSONArray()
                val messages = (0 until messagesJson.length()).mapNotNull { messageIndex ->
                    val message = messagesJson.optJSONObject(messageIndex) ?: return@mapNotNull null
                    val text = message.optString("text")
                    if (text.isBlank()) null else StoredChatMessage(text, message.optBoolean("fromUser"))
                }
                StoredConversation(
                    id = id,
                    title = item.optString("title").ifBlank { "گفت‌وگوی تازه" },
                    createdAt = parseTime(item.optString("created_at")),
                    updatedAt = parseTime(item.optString("updated_at")),
                    archivedAt = item.optString("archived_at").takeIf { it.isNotBlank() && it != "null" }?.let(::parseTime),
                    messages = messages
                )
            }
        }
    }

    suspend fun save(gatewayUrl: String, accessToken: String, conversations: List<StoredConversation>) = withContext(Dispatchers.IO) {
        val rows = JSONArray()
        conversations.take(100).forEach { thread ->
            val messages = JSONArray()
            thread.messages.takeLast(500).forEach { message ->
                messages.put(JSONObject().put("text", message.text.take(12000)).put("fromUser", message.fromUser))
            }
            rows.put(JSONObject()
                .put("id", thread.id)
                .put("title", thread.title.take(180).ifBlank { "گفت‌وگوی تازه" })
                .put("createdAt", thread.createdAt)
                .put("updatedAt", thread.updatedAt)
                .put("archivedAt", thread.archivedAt ?: JSONObject.NULL)
                .put("messages", messages))
        }
        val body = JSONObject().put("conversations", rows).toString()
            .toRequestBody("application/json; charset=utf-8".toMediaType())
        val request = Request.Builder()
            .url(endpoint(gatewayUrl))
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .put(body).build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
        }
    }

    suspend fun delete(gatewayUrl: String, accessToken: String, id: String) = withContext(Dispatchers.IO) {
        require(id.matches(Regex("[0-9a-fA-F-]{36}")))
        val request = Request.Builder()
            .url(endpoint(gatewayUrl) + "/" + id)
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .delete().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException(errorMessage(response.code, raw))
        }
    }

    private fun endpoint(gatewayUrl: String): String {
        val root = gatewayUrl.trim().trimEnd('/').removeSuffix("/functions/v1/smooth-service")
        require(root.startsWith("https://") && root.contains("supabase.co")) { "نشانی همگام‌سازی ایما معتبر نیست." }
        return root + "/functions/v1/ema-sync/v1/conversations"
    }

    private fun parseTime(value: String): Long = runCatching { Instant.parse(value).toEpochMilli() }.getOrDefault(System.currentTimeMillis())

    private fun errorMessage(code: Int, raw: String): String = when (code) {
        401 -> "برای همگام‌سازی گفت‌وگوها دوباره وارد حساب شو."
        413 -> "حجم تاریخچه گفت‌وگوها بیش از حد مجاز است."
        else -> runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }
            .getOrNull()?.takeIf { it.isNotBlank() } ?: "همگام‌سازی گفت‌وگوها ناموفق بود (HTTP $code)."
    }
}

package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.MediaType.Companion.toMediaType
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.time.Instant
import java.util.concurrent.TimeUnit

data class CloudConversation(
    val id: String,
    val title: String,
    val messages: JSONArray
)

class ConversationSyncClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private fun endpoint(path: String) = EmaSupabaseConfig.URL + path
    private fun requestBuilder(url: String, token: String) = Request.Builder()
        .url(url)
        .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
        .header("Authorization", "Bearer $token")
        .header("Accept", "application/json")

    suspend fun loadRecent(accessToken: String, excludeId: String? = null, limit: Int = 5): List<CloudConversation> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای همگام‌سازی گفت‌وگو وارد حساب EMA شو." }
            val safeLimit = limit.coerceIn(1, 10)
            val query = StringBuilder("/rest/v1/ema_conversations?select=id,title,messages")
                .append("&archived_at=is.null")
                .append("&order=updated_at.desc")
                .append("&limit=").append(safeLimit)
            if (!excludeId.isNullOrBlank()) query.append("&id=neq.").append(URLEncoder.encode(excludeId, "UTF-8"))
            val request = requestBuilder(endpoint(query.toString()), accessToken).get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IllegalStateException("دریافت تاریخچهٔ ابری ناموفق بود (HTTP ${response.code}): ${raw.take(300)}")
                val array = JSONArray(raw)
                (0 until array.length()).mapNotNull { i ->
                    val item = array.optJSONObject(i) ?: return@mapNotNull null
                    val id = item.optString("id")
                    if (id.isBlank()) null else CloudConversation(
                        id = id,
                        title = item.optString("title", "گفت‌وگوی قبلی"),
                        messages = item.optJSONArray("messages") ?: JSONArray()
                    )
                }
            }
        }

    suspend fun save(accessToken: String, userId: String, conversationId: String, messages: List<ChatMessage>) =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank() && userId.isNotBlank() && conversationId.isNotBlank()) {
                "اطلاعات حساب برای ذخیرهٔ تاریخچه کامل نیست."
            }
            val stored = JSONArray()
            messages.filter { it.image == null && it.text.isNotBlank() }.takeLast(300).forEach { message ->
                stored.put(JSONObject()
                    .put("role", if (message.fromUser) "user" else "assistant")
                    .put("content", message.text.take(12000)))
            }
            val title = messages.firstOrNull { it.fromUser }?.text?.take(60)?.ifBlank { "گفت‌وگوی تازه" } ?: "گفت‌وگوی تازه"
            val payload = JSONObject()
                .put("user_id", userId)
                .put("id", conversationId)
                .put("title", title)
                .put("messages", stored)
                .put("updated_at", Instant.now().toString())
            val request = requestBuilder(endpoint("/rest/v1/ema_conversations?on_conflict=user_id,id"), accessToken)
                .header("Content-Type", "application/json")
                .header("Prefer", "resolution=merge-duplicates,return=minimal")
                .post(payload.toString().toRequestBody(jsonType))
                .build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IllegalStateException("ذخیرهٔ تاریخچهٔ ابری ناموفق بود (HTTP ${response.code}): ${raw.take(300)}")
            }
        }

    fun restoreMessages(conversation: CloudConversation): List<ChatMessage> {
        val result = mutableListOf<ChatMessage>()
        for (i in 0 until conversation.messages.length()) {
            val item = conversation.messages.optJSONObject(i) ?: continue
            val role = item.optString("role")
            if (role != "user" && role != "assistant") continue
            val content = item.opt("content")
            val text = when (content) {
                is String -> content
                is JSONArray -> buildString {
                    for (j in 0 until content.length()) append(content.optJSONObject(j)?.optString("text").orEmpty())
                }
                else -> ""
            }
            if (text.isNotBlank()) result.add(ChatMessage(text, role == "user"))
        }
        return result
    }

    fun buildContext(conversations: List<CloudConversation>): String {
        if (conversations.isEmpty()) return ""
        val sections = conversations.take(4).mapNotNull { conversation ->
            val recent = mutableListOf<String>()
            for (i in 0 until conversation.messages.length()) {
                val item = conversation.messages.optJSONObject(i) ?: continue
                val role = item.optString("role")
                if (role != "user" && role != "assistant") continue
                val content = item.opt("content")
                val text = when (content) {
                    is String -> content
                    is JSONArray -> buildString {
                        for (j in 0 until content.length()) append(content.optJSONObject(j)?.optString("text").orEmpty())
                    }
                    else -> ""
                }.trim()
                if (text.isNotBlank()) recent.add((if (role == "user") "کاربر" else "ایما") + ": " + text.take(420))
            }
            if (recent.isEmpty()) null else "موضوع: ${conversation.title}\n" + recent.takeLast(4).joinToString("\n")
        }
        return sections.takeIf { it.isNotEmpty() }?.joinToString("\n\n")?.take(2600)
            ?.let { "\n\nپیشینهٔ مرتبط گفت‌وگوهای قبلی کاربر (برای حفظ پیوستگی؛ اگر موضوع فعلی متفاوت است، این پیشینه را تحمیل نکن):\n$it" }.orEmpty()
    }
}

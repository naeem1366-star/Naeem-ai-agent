package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.time.Instant
import java.util.concurrent.TimeUnit

data class CloudConversation(
    val id: String,
    val title: String,
    val createdAt: Long,
    val updatedAt: Long,
    val archivedAt: Long?,
    val messages: List<StoredChatMessage>
) {
    fun toStoredConversation() = StoredConversation(id, title, createdAt, updatedAt, archivedAt, messages)
}

class ConversationSyncClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private fun builder(path: String, token: String) = Request.Builder()
        .url(EmaSupabaseConfig.URL + path)
        .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
        .header("Authorization", "Bearer $token")
        .header("Accept", "application/json")

    private fun parseTime(value: String?): Long =
        value?.let { raw -> runCatching { Instant.parse(raw).toEpochMilli() }.getOrNull() } ?: System.currentTimeMillis()

    private fun textContent(value: Any?): String = when (value) {
        is String -> value
        is JSONArray -> buildString {
            for (i in 0 until value.length()) append(value.optJSONObject(i)?.optString("text").orEmpty())
        }
        else -> ""
    }

    private fun parseMessages(array: JSONArray?): List<StoredChatMessage> {
        if (array == null) return emptyList()
        return (0 until array.length()).mapNotNull { i ->
            val item = array.optJSONObject(i) ?: return@mapNotNull null
            val role = item.optString("role")
            if (role != "user" && role != "assistant") return@mapNotNull null
            val text = textContent(item.opt("content")).trim()
            if (text.isBlank()) null else StoredChatMessage(
                text.take(12000), role == "user",
                provider = item.optString("provider").takeIf { it.isNotBlank() && it != "null" }
            )
        }
    }

    suspend fun loadAll(accessToken: String, limit: Int = 100): List<CloudConversation> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای همگام‌سازی گفت‌وگوها وارد حساب EMA شو." }
            val safeLimit = limit.coerceIn(1, 200)
            val path = "/rest/v1/ema_conversations?select=id,title,messages,created_at,updated_at,archived_at&order=updated_at.desc&limit=$safeLimit"
            val request = builder(path, accessToken).get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IllegalStateException("دریافت تاریخچهٔ ابری ناموفق بود (HTTP ${response.code}): ${raw.take(300)}")
                val array = JSONArray(raw)
                (0 until array.length()).mapNotNull { i ->
                    val item = array.optJSONObject(i) ?: return@mapNotNull null
                    val id = item.optString("id")
                    if (id.isBlank()) return@mapNotNull null
                    CloudConversation(
                        id = id,
                        title = item.optString("title", "گفت‌وگوی تازه").ifBlank { "گفت‌وگوی تازه" },
                        createdAt = parseTime(item.optString("created_at")),
                        updatedAt = parseTime(item.optString("updated_at")),
                        archivedAt = if (item.isNull("archived_at")) null else parseTime(item.optString("archived_at")),
                        messages = parseMessages(item.optJSONArray("messages"))
                    )
                }
            }
        }

    suspend fun loadRecent(accessToken: String, excludeId: String, limit: Int = 5): List<CloudConversation> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای بازیابی پیشینه وارد حساب EMA شو." }
            val safeLimit = limit.coerceIn(1, 10)
            val excluded = URLEncoder.encode(excludeId, "UTF-8")
            val path = "/rest/v1/ema_conversations?select=id,title,messages,created_at,updated_at,archived_at&archived_at=is.null&id=neq.$excluded&order=updated_at.desc&limit=$safeLimit"
            val request = builder(path, accessToken).get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IllegalStateException("دریافت پیشینهٔ چت‌ها ناموفق بود (HTTP ${response.code}): ${raw.take(250)}")
                val array = JSONArray(raw)
                (0 until array.length()).mapNotNull { i ->
                    val item = array.optJSONObject(i) ?: return@mapNotNull null
                    val id = item.optString("id")
                    if (id.isBlank()) return@mapNotNull null
                    CloudConversation(
                        id, item.optString("title", "گفت‌وگوی قبلی").ifBlank { "گفت‌وگوی قبلی" },
                        parseTime(item.optString("created_at")),
                        parseTime(item.optString("updated_at")),
                        if (item.isNull("archived_at")) null else parseTime(item.optString("archived_at")),
                        parseMessages(item.optJSONArray("messages"))
                    )
                }
            }
        }

    suspend fun save(accessToken: String, userId: String, thread: StoredConversation) =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank() && userId.isNotBlank() && thread.id.isNotBlank()) {
                "اطلاعات حساب برای ذخیرهٔ تاریخچه کامل نیست."
            }
            val messages = JSONArray()
            thread.messages.takeLast(300).forEach { message ->
                if (message.text.isNotBlank()) {
                    messages.put(JSONObject()
                        .put("role", if (message.fromUser) "user" else "assistant")
                        .put("content", message.text.take(12000))
                        .put("provider", message.provider ?: JSONObject.NULL))
                }
            }
            val payload = JSONObject()
                .put("user_id", userId)
                .put("id", thread.id)
                .put("title", thread.title.take(180).ifBlank { "گفت‌وگوی تازه" })
                .put("created_at", Instant.ofEpochMilli(thread.createdAt).toString())
                .put("updated_at", Instant.ofEpochMilli(thread.updatedAt).toString())
                .put("archived_at", thread.archivedAt?.let { Instant.ofEpochMilli(it).toString() } ?: JSONObject.NULL)
                .put("messages", messages)
            val request = builder("/rest/v1/ema_conversations?on_conflict=user_id,id", accessToken)
                .header("Content-Type", "application/json")
                .header("Prefer", "resolution=merge-duplicates,return=minimal")
                .post(payload.toString().toRequestBody(jsonType))
                .build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IllegalStateException("ذخیرهٔ گفت‌وگو ناموفق بود (HTTP ${response.code}): ${raw.take(250)}")
            }
        }

    suspend fun deleteOlderThan(accessToken: String, cutoffMillis: Long) = withContext(Dispatchers.IO) {
        require(accessToken.isNotBlank()) { "برای پاک‌سازی تاریخچه وارد حساب EMA شو." }
        val cutoff = URLEncoder.encode(Instant.ofEpochMilli(cutoffMillis).toString(), "UTF-8")
        val request = builder("/rest/v1/ema_conversations?updated_at=lt.$cutoff", accessToken).delete().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("پاک‌سازی تاریخچهٔ قدیمی ناموفق بود (HTTP ${response.code}): ${raw.take(250)}")
        }
    }

    suspend fun delete(accessToken: String, conversationId: String) = withContext(Dispatchers.IO) {
        val id = URLEncoder.encode(conversationId, "UTF-8")
        val request = builder("/rest/v1/ema_conversations?id=eq.$id", accessToken).delete().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("حذف گفت‌وگوی ابری ناموفق بود (HTTP ${response.code}): ${raw.take(250)}")
        }
    }

    fun buildContext(conversations: List<CloudConversation>): String {
        if (conversations.isEmpty()) return ""
        val sections = conversations.take(5).mapNotNull { conversation ->
            val turns = conversation.messages.takeLast(4).map { message ->
                (if (message.fromUser) "کاربر: " else "ایما: ") + message.text.take(420)
            }.filter { it.isNotBlank() }
            if (turns.isEmpty()) null else "موضوع: ${conversation.title}\n" + turns.joinToString("\n")
        }
        return sections.takeIf { it.isNotEmpty() }?.joinToString("\n\n")?.take(2600)
            ?.let { "\n\nپیشینهٔ مرتبط گفت‌وگوهای قبلی کاربر (برای حفظ پیوستگی؛ اگر موضوع فعلی متفاوت است، این پیشینه را تحمیل نکن):\n$it" }.orEmpty()
    }
}

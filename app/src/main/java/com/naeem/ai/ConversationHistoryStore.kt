package com.naeem.ai

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class ConversationHistoryItem(
    val id: String,
    val title: String,
    val preview: String,
    val updatedAt: Long,
    val messages: List<StoredChatMessage>
)

class ConversationHistoryStore(context: Context) {
    private val prefs = context.getSharedPreferences("ema_conversation_history_v1", Context.MODE_PRIVATE)

    @Synchronized
    fun list(): List<ConversationHistoryItem> {
        val raw = prefs.getString("items", "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id")
                if (id.isBlank()) return@mapNotNull null
                val stored = item.optJSONArray("messages") ?: JSONArray()
                val messages = (0 until stored.length()).mapNotNull { messageIndex ->
                    val message = stored.optJSONObject(messageIndex) ?: return@mapNotNull null
                    val text = message.optString("text")
                    if (text.isBlank()) null else StoredChatMessage(text, message.optBoolean("fromUser"))
                }
                ConversationHistoryItem(
                    id = id,
                    title = item.optString("title").ifBlank { "گفت‌وگوی قبلی" },
                    preview = item.optString("preview"),
                    updatedAt = item.optLong("updatedAt"),
                    messages = messages
                )
            }.sortedByDescending { it.updatedAt }
        }.getOrDefault(emptyList())
    }

    @Synchronized
    fun upsert(id: String, messages: List<ChatMessage>) {
        if (id.isBlank() || messages.none { it.text.isNotBlank() }) return
        val current = list().filterNot { it.id == id }.toMutableList()
        val saved = messages.filter { it.text.isNotBlank() && it.image == null }.takeLast(300)
        val title = saved.firstOrNull { it.fromUser }?.text
            ?.replace(Regex("\\s+"), " ")?.trim()?.take(56)
            ?.ifBlank { "گفت‌وگوی تازه" } ?: "گفت‌وگوی تازه"
        val preview = saved.lastOrNull()?.text?.replace(Regex("\\s+"), " ")?.take(100).orEmpty()
        current.add(
            ConversationHistoryItem(
                id = id,
                title = title,
                preview = preview,
                updatedAt = System.currentTimeMillis(),
                messages = saved.map { StoredChatMessage(it.text, it.fromUser) }
            )
        )
        val array = JSONArray()
        current.sortedByDescending { it.updatedAt }.take(100).forEach { item ->
            val stored = JSONArray()
            item.messages.forEach { message ->
                stored.put(JSONObject().put("text", message.text).put("fromUser", message.fromUser))
            }
            array.put(
                JSONObject()
                    .put("id", item.id)
                    .put("title", item.title)
                    .put("preview", item.preview)
                    .put("updatedAt", item.updatedAt)
                    .put("messages", stored)
            )
        }
        prefs.edit().putString("items", array.toString()).apply()
    }

    fun messages(id: String): List<StoredChatMessage> =
        list().firstOrNull { it.id == id }?.messages.orEmpty()
}

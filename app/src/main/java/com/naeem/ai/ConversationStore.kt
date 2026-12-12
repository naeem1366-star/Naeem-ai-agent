package com.naeem.ai

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

data class StoredChatMessage(val text: String, val fromUser: Boolean, val filePath: String? = null, val fileMimeType: String? = null)

class ConversationStore(context: Context) {
    private val prefs = context.getSharedPreferences("naeem_ai_conversation", Context.MODE_PRIVATE)

    fun load(): List<StoredChatMessage> {
        val raw = prefs.getString("history", "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val text = item.optString("text")
                if (text.isBlank()) null else StoredChatMessage(
                    text,
                    item.optBoolean("fromUser"),
                    item.optString("filePath").takeIf { it.isNotBlank() && it != "null" },
                    item.optString("fileMimeType").takeIf { it.isNotBlank() && it != "null" }
                )
            }
        }.getOrDefault(emptyList())
    }

    fun save(messages: List<ChatMessage>) {
        val array = JSONArray()
        messages.filter { it.image == null }.takeLast(300).forEach { message ->
            array.put(JSONObject()
                .put("text", message.text)
                .put("fromUser", message.fromUser)
                .put("filePath", message.filePath)
                .put("fileMimeType", message.fileMimeType))
        }
        prefs.edit().putString("history", array.toString()).apply()
    }

    fun conversationId(): String {
        val existing = prefs.getString("conversation_id", null)
        if (!existing.isNullOrBlank()) return existing
        val created = UUID.randomUUID().toString()
        prefs.edit().putString("conversation_id", created).apply()
        return created
    }

    fun setConversationId(id: String) {
        prefs.edit().putString("conversation_id", id).apply()
    }

    fun clear() = prefs.edit().remove("history").apply()
}

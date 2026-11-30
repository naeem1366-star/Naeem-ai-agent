package com.naeem.ai

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class StoredChatMessage(val text: String, val fromUser: Boolean, val dnaCandidates: List<TwinInsight> = emptyList())

class ConversationStore(context: Context) {
    private val prefs = context.getSharedPreferences("naeem_ai_conversation", Context.MODE_PRIVATE)

    fun load(): List<StoredChatMessage> {
        val raw = prefs.getString("history", "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val text = item.optString("text")
                if (text.isBlank()) null else {
                    val dna = item.optJSONArray("dnaCandidates")
                    val candidates = if (dna == null) emptyList() else (0 until dna.length()).mapNotNull { i ->
                        dna.optJSONObject(i)?.let { o ->
                            TwinInsight(o.optString("title"), o.optString("detail"), o.optString("category"),
                                o.optInt("confidence", 50), o.optString("source"), o.optLong("createdAt"))
                        }
                    }
                    StoredChatMessage(text, item.optBoolean("fromUser"), candidates)
                }
            }
        }.getOrDefault(emptyList())
    }

    fun save(messages: List<ChatMessage>) {
        val array = JSONArray()
        messages.filter { it.image == null }.takeLast(300).forEach { message ->
            val item = JSONObject().put("text", message.text).put("fromUser", message.fromUser)
            val dna = JSONArray()
            message.dnaCandidates.forEach { insight ->
                dna.put(JSONObject().put("title", insight.title).put("detail", insight.detail)
                    .put("category", insight.category).put("confidence", insight.confidence)
                    .put("source", insight.source).put("createdAt", insight.createdAt))
            }
            item.put("dnaCandidates", dna)
            array.put(item)
        }
        prefs.edit().putString("history", array.toString()).apply()
    }

    fun clear() = prefs.edit().remove("history").apply()
}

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

data class EmaAgentTask(
    val id: String,
    val title: String,
    val goal: String,
    val status: String,
    val autonomyMode: String,
    val scope: String,
    val createdAt: String,
    val updatedAt: String
)

data class EmaAgentSubmitResult(val task: EmaAgentTask, val stage: String)

class AgentClient {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(35, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .callTimeout(50, TimeUnit.SECONDS)
        .build()

    private suspend fun call(token: String, method: String, body: JSONObject? = null): JSONObject =
        withContext(Dispatchers.IO) {
            require(token.isNotBlank()) { "برای استفاده از ایجنت ابتدا وارد حساب شو." }
            val builder = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/agent-core")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + token)
                .header("Accept", "application/json")
            if (method == "POST") {
                builder.post((body ?: JSONObject()).toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            } else {
                builder.get()
            }
            http.newCall(builder.build()).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val parsed = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val error = parsed.optJSONObject("error")
                    val message = error?.optString("message")?.takeIf { it.isNotBlank() }
                        ?: error?.optString("code")?.takeIf { it.isNotBlank() }
                        ?: "خطای ایجنت EMA (HTTP ${response.code})"
                    throw IllegalStateException(message)
                }
                parsed
            }
        }

    private fun parseTask(item: JSONObject): EmaAgentTask = EmaAgentTask(
        id = item.optString("id"),
        title = item.optString("title"),
        goal = item.optString("goal"),
        status = item.optString("status", "queued"),
        autonomyMode = item.optString("autonomy_mode", "supervised"),
        scope = item.optString("scope", "all"),
        createdAt = item.optString("created_at"),
        updatedAt = item.optString("updated_at")
    )

    suspend fun loadTasks(token: String): List<EmaAgentTask> {
        val result = call(token, "GET")
        val array: JSONArray = result.optJSONArray("tasks") ?: JSONArray()
        return (0 until array.length()).mapNotNull { array.optJSONObject(it)?.let(::parseTask) }
    }

    suspend fun createTask(token: String, title: String, goal: String, supervised: Boolean): EmaAgentSubmitResult {
        val result = call(token, "POST", JSONObject()
            .put("title", title.trim())
            .put("goal", goal.trim())
            .put("autonomy_mode", if (supervised) "supervised" else "autonomous")
            .put("scope", "all"))
        val task = result.optJSONObject("task") ?: throw IllegalStateException("وظیفه در پاسخ سرور وجود ندارد.")
        return EmaAgentSubmitResult(parseTask(task), result.optJSONObject("engine")?.optString("stage").orEmpty())
    }
}

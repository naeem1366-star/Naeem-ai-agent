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

data class EmaSupportTicket(
    val id: String, val userId: String, val subject: String, val category: String,
    val status: String, val createdAt: String, val updatedAt: String,
    val email: String, val phone: String, val displayName: String
)

data class EmaSupportMessage(
    val id: String, val senderUserId: String, val senderRole: String,
    val body: String, val createdAt: String
)

data class EmaSupportThread(
    val ticket: EmaSupportTicket, val messages: List<EmaSupportMessage>, val isAdmin: Boolean
)

class SupportClient(private val gatewayUrl: String) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS).build()

    private suspend fun call(path: String, token: String, method: String = "GET", body: JSONObject? = null): JSONObject =
        withContext(Dispatchers.IO) {
            val root = gatewayUrl.trim().trimEnd('/')
            require(root.startsWith("https://", true)) { "درگاه امن EMA تنظیم نشده است." }
            require(token.isNotBlank()) { "برای استفاده از پشتیبانی ابتدا وارد حساب شو." }
            val builder = Request.Builder().url(root + path)
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + token)
                .header("Accept", "application/json")
            val requestBody = body?.toString()?.toRequestBody("application/json; charset=utf-8".toMediaType())
            when (method) {
                "POST" -> builder.post(requestBody ?: "{}".toRequestBody("application/json".toMediaType()))
                else -> builder.get()
            }
            http.newCall(builder.build()).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val parsed = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val error = parsed.optJSONObject("error")
                    val message = error?.optString("message")?.takeIf { it.isNotBlank() }
                        ?: error?.optString("code")?.takeIf { it.isNotBlank() }
                        ?: "خطای پشتیبانی (HTTP " + response.code + ")"
                    throw IllegalStateException(message)
                }
                parsed
            }
        }

    private fun ticket(item: JSONObject): EmaSupportTicket {
        val profile = item.optJSONObject("ema_profiles") ?: JSONObject()
        return EmaSupportTicket(
            item.optString("id"), item.optString("user_id"), item.optString("subject"),
            item.optString("category", "general"), item.optString("status", "open"),
            item.optString("created_at"), item.optString("updated_at"),
            profile.optString("email"), profile.optString("phone"), profile.optString("display_name")
        )
    }

    private fun ticketsArray(array: JSONArray?): List<EmaSupportTicket> =
        (0 until (array?.length() ?: 0)).mapNotNull { i -> array?.optJSONObject(i)?.let(::ticket) }

    suspend fun loadTickets(token: String, admin: Boolean): List<EmaSupportTicket> {
        val response = call(if (admin) "/v1/support/admin/tickets" else "/v1/support/tickets", token)
        return ticketsArray(response.optJSONArray("tickets"))
    }

    suspend fun createTicket(token: String, subject: String, category: String, message: String) {
        call("/v1/support/tickets", token, "POST",
            JSONObject().put("subject", subject).put("category", category).put("message", message))
    }

    suspend fun loadThread(token: String, ticketId: String): EmaSupportThread {
        val response = call("/v1/support/tickets/" + ticketId, token)
        val items = response.optJSONArray("messages") ?: JSONArray()
        val messages = (0 until items.length()).mapNotNull { i -> items.optJSONObject(i)?.let { item ->
            EmaSupportMessage(item.optString("id"), item.optString("sender_user_id"),
                item.optString("sender_role"), item.optString("body"), item.optString("created_at"))
        } }
        return EmaSupportThread(ticket(response.optJSONObject("ticket") ?: JSONObject()), messages,
            response.optBoolean("isAdmin"))
    }

    suspend fun sendMessage(token: String, ticketId: String, message: String) {
        call("/v1/support/tickets/" + ticketId + "/messages", token, "POST",
            JSONObject().put("message", message))
    }
}

package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class VerifiedModelCapabilities(
    val model: String,
    val name: String,
    val verifiedTypes: List<String>,
    val chat: Boolean,
    val imageInput: Boolean,
    val imageGeneration: Boolean,
    val videoGeneration: Boolean,
    val musicGeneration: Boolean,
    val textToSpeech: Boolean,
    val speechToText: Boolean,
    val speechToSpeech: Boolean,
    val tools: Boolean,
    val reasoning: Boolean,
    val catalogTypes: List<String>
) {
    fun summary(): String = buildList {
        add("چت")
        if (imageInput) add("ورودی تصویر")
        if (imageGeneration) add("تولید تصویر" + if ("image" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (videoGeneration) add("تولید ویدیو" + if ("video" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (musicGeneration) add("تولید موسیقی" + if ("music" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (textToSpeech) add("تبدیل متن به صدا" + if ("audioTts" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (speechToText) add("تبدیل صدا به متن" + if ("audioStt" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (speechToSpeech) add("تبدیل صدا به صدا" + if ("audioSts" in catalogTypes) " (مدل در کاتالوگ هست)" else " (اعلام قابلیت مدل)")
        if (tools) add("فراخوانی ابزار")
        if (reasoning) add("استدلال")
    }.joinToString("، ")
}

data class GisooChatModel(val id: String, val name: String, val description: String)

class ModelCapabilityClient {
    suspend fun listChatModels(accessToken: String): List<GisooChatModel> =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای دریافت مدل‌ها ابتدا وارد حساب EMA شو." }
            val request = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/gisoo/models?type=chat")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/json")
                .get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val message = json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: "فهرست زنده مدل‌های چت دریافت نشد."
                    throw IllegalStateException(message + " (HTTP " + response.code + ")")
                }
                val data = json.optJSONArray("data") ?: return@use emptyList<GisooChatModel>()
                buildList {
                    for (i in 0 until data.length()) {
                        val item = data.optJSONObject(i) ?: continue
                        val id = item.optString("id").trim()
                        if (id.isBlank()) continue
                        val name = item.optString("name").ifBlank { item.optString("display_name").ifBlank { id } }
                        val description = item.optString("description")
                        add(GisooChatModel(id, name, description))
                    }
                }
            }
        }
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    suspend fun inspect(accessToken: String, model: String): VerifiedModelCapabilities =
        withContext(Dispatchers.IO) {
            require(accessToken.isNotBlank()) { "برای بررسی مدل ابتدا وارد حساب EMA شو." }
            require(model.isNotBlank()) { "شناسه دقیق مدل را وارد کن." }
            val encoded = URLEncoder.encode(model.trim(), "UTF-8")
            val request = Request.Builder()
                .url(EmaSupabaseConfig.URL + "/functions/v1/smooth-service/v1/gisoo/model-capabilities?model=" + encoded)
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/json")
                .get().build()
            http.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                if (!response.isSuccessful) {
                    val message = json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: "بررسی قابلیت‌های مدل انجام نشد."
                    throw IllegalStateException(message + " (HTTP " + response.code + ")")
                }
                val caps = json.optJSONObject("capabilities") ?: JSONObject()
                val types = json.optJSONArray("verifiedCatalogTypes")
                val verified = buildList {
                    if (types != null) for (i in 0 until types.length()) add(types.optString(i))
                }
                VerifiedModelCapabilities(
                    model = json.optString("model", model),
                    name = json.optString("name", model),
                    verifiedTypes = verified,
                    chat = caps.optBoolean("chat"),
                    imageInput = caps.optBoolean("imageInput"),
                    imageGeneration = caps.optBoolean("imageGeneration"),
                    videoGeneration = caps.optBoolean("videoGeneration"),
                    musicGeneration = caps.optBoolean("musicGeneration"),
                    textToSpeech = caps.optBoolean("textToSpeech"),
                    speechToText = caps.optBoolean("speechToText"),
                    speechToSpeech = caps.optBoolean("speechToSpeech"),
                    tools = caps.optBoolean("tools"),
                    reasoning = caps.optBoolean("reasoning"),
                    catalogTypes = buildList {
                        val executable = caps.optJSONObject("catalogPresence") ?: JSONObject()
                        if (executable.optBoolean("image")) add("image")
                        if (executable.optBoolean("video")) add("video")
                        if (executable.optBoolean("music")) add("music")
                        if (executable.optBoolean("audioTts")) add("audioTts")
                        if (executable.optBoolean("audioStt")) add("audioStt")
                        if (executable.optBoolean("audioSts")) add("audioSts")
                    }
                )
            }
        }
}

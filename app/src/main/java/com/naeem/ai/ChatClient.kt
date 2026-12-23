package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.ConnectionSpec
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.net.UnknownHostException

class ChatGatewayException(val statusCode: Int, message: String) : IllegalStateException(message)

data class ChatModelOption(
    val id: String,
    val name: String,
    val maker: String,
    val description: String,
    val inputModalities: List<String>,
    val outputModalities: List<String>,
    val supportsTools: Boolean,
    val supportsReasoning: Boolean,
    val contextWindow: Int,
    val inputPriceUsdPerMillion: Double?,
    val outputPriceUsdPerMillion: Double?,
    val freeOnly: Boolean,
    val freeCore: Boolean
)

data class EmaMcpToolCall(val id: String, val name: String, val arguments: JSONObject)

class ChatClient {
    @Volatile var lastProviderLabel: String = ""
        private set
    private val http = OkHttpClient.Builder()
        .connectTimeout(60, TimeUnit.SECONDS)
        .readTimeout(130, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .callTimeout(160, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        // Some mobile VPN/proxy routes reset HTTP/2 streams; force broadly compatible HTTP/1.1.
        .protocols(listOf(Protocol.HTTP_1_1))
        .connectionSpecs(listOf(ConnectionSpec.MODERN_TLS))
        .build()

    suspend fun fetchModels(baseUrl: String, apiKey: String, type: String? = null): List<String> = withContext(Dispatchers.IO) {
        val cleanKey = apiKey.trim().removePrefix("Bearer ").removePrefix("bearer ").trim()
        require(cleanKey.isNotBlank()) { "کلید API در تنظیمات وارد نشده است." }
        require(cleanKey.all { it.code in 0x21..0x7E }) { "کلید API باید فقط شامل نویسه‌های انگلیسی معتبر باشد." }
        var root = baseUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی سرویس باید با https:// شروع شود." }
        if (root.endsWith("/models", ignoreCase = true)) root = root.removeSuffix("/models")
        val request = Request.Builder()
            .url("$root/models" + type?.takeIf { it.isNotBlank() }?.let { "?type=$it" }.orEmpty())
            .header("Authorization", "Bearer $cleanKey")
            .header("Accept", "application/json")
            .get()
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val detail = runCatching {
                    val json = JSONObject(raw)
                    val err = json.opt("error")
                    if (err is JSONObject) err.optString("message").ifBlank { err.toString() }
                    else json.optString("message").ifBlank { raw.take(500) }
                }.getOrDefault(raw.take(500))
                throw IllegalStateException("آزمایش اتصال ناموفق بود (HTTP ${response.code}): $detail")
            }
            val data = JSONObject(raw).optJSONArray("data") ?: throw IllegalStateException("سرور پاسخ داد اما فهرست مدل‌ها در قالب استاندارد نبود.")
            val models = (0 until data.length()).mapNotNull { i ->
                data.optJSONObject(i)?.optString("id")?.takeIf { it.isNotBlank() }
            }.distinct().sorted()
            if (models.isEmpty()) throw IllegalStateException("اتصال برقرار شد اما مدلی از سرویس دریافت نشد.")
            models
        }
    }


    suspend fun fetchExperientialModels(gatewayUrl: String, accessToken: String): List<ChatModelOption> = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن چت تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای دریافت فهرست مدل‌ها باید وارد حساب شوی." }
        val request = Request.Builder()
            .url("$root/v1/ai/capabilities")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .get()
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val detail = runCatching {
                    JSONObject(raw).optJSONObject("error")?.optString("message").orEmpty()
                }.getOrDefault("")
                throw ChatGatewayException(response.code, detail.ifBlank { "دریافت فهرست مدل‌های Experiential ناموفق بود." })
            }
            val exp = JSONObject(raw).optJSONObject("experiential")
                ?: throw IllegalStateException("فهرست Experiential در پاسخ سرور وجود ندارد.")
            if (!exp.optBoolean("connected")) {
                throw IllegalStateException(exp.optString("error").ifBlank { "اتصال به فهرست مدل‌های Experiential برقرار نشد." })
            }
            val data = exp.optJSONArray("models") ?: JSONArray()
            (0 until data.length()).mapNotNull { index ->
                val item = data.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id").trim()
                if (id.isBlank()) return@mapNotNull null
                fun optionalPrice(key: String): Double? {
                    if (item.isNull(key) || !item.has(key)) return null
                    val value = item.optDouble(key, Double.NaN)
                    return value.takeIf { it.isFinite() && it >= 0.0 }
                }
                fun stringList(key: String): List<String> {
                    val array = item.optJSONArray(key) ?: return emptyList()
                    return (0 until array.length()).mapNotNull { i ->
                        array.optString(i).takeIf { it.isNotBlank() }
                    }
                }
                ChatModelOption(
                    id = id,
                    name = item.optString("name").ifBlank { id },
                    maker = item.optString("maker"),
                    description = item.optString("description"),
                    inputModalities = stringList("inputModalities"),
                    outputModalities = stringList("outputModalities"),
                    supportsTools = item.optBoolean("supportsTools"),
                    supportsReasoning = item.optBoolean("supportsReasoning"),
                    contextWindow = item.optInt("contextWindow"),
                    inputPriceUsdPerMillion = optionalPrice("inputPriceUsdPerMillion"),
                    outputPriceUsdPerMillion = optionalPrice("outputPriceUsdPerMillion"),
                    freeOnly = item.optBoolean("freeOnly"),
                    freeCore = item.optBoolean("freeCore")
                )
            }.sortedWith(compareByDescending<ChatModelOption> { it.freeOnly }.thenBy { it.name.lowercase() })
        }
    }

    private fun boundedHistory(
        history: List<Pair<Boolean, String>>,
        maxChars: Int = 14000
    ): List<Pair<Boolean, String>> {
        var remaining = maxChars
        val newestFirst = mutableListOf<Pair<Boolean, String>>()
        for ((fromUser, raw) in history.asReversed()) {
            if (remaining <= 0) break
            val clean = raw.trim()
            if (clean.isBlank()) continue
            val clipped = clean.take(remaining)
            newestFirst += fromUser to clipped
            remaining -= clipped.length
        }
        return newestFirst.asReversed()
    }

    suspend fun sendViaGateway(
        gatewayUrl: String,
        accessToken: String,
        model: String,
        prompt: String,
        imageBase64: String? = null,
        imageBase64List: List<String> = emptyList(),
        history: List<Pair<Boolean, String>> = emptyList(),
        providerId: String = "auto",
        allowPaid: Boolean = false,
        approvedMaxCredits: Long = 0L,
        mcpTools: JSONArray? = null,
        onMcpToolCall: (suspend (EmaMcpToolCall) -> String)? = null,
        onTextDelta: suspend (String) -> Unit = {},
        onProviderSwitch: suspend (String) -> Unit = {}
    ): String = withContext(Dispatchers.IO) {
        lastProviderLabel = ""
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن چت تنظیم نشده است." }
        require(accessToken.isNotBlank() && accessToken.count { it == '.' } == 2 && accessToken.none { it.isWhitespace() }) {
            "نشست ورود معتبر نیست؛ دوباره وارد حساب شو."
        }
        val imageParts = imageBase64List.filter { it.isNotBlank() }.ifEmpty { listOfNotNull(imageBase64?.takeIf { it.isNotBlank() }) }
        require(prompt.isNotBlank() || imageParts.isNotEmpty()) { "متن یا تصویر برای ارسال وجود ندارد." }

        val userContent: Any = if (imageParts.isEmpty()) {
            prompt
        } else {
            JSONArray().put(JSONObject().put("type", "text").put("text", prompt.ifBlank { "همه فایل‌های پیوست‌شده را به‌عنوان یک مجموعه مرتبط بررسی و تحلیل کن." })).apply {
                imageParts.forEach { image ->
                    put(JSONObject().put("type", "image_url").put(
                        "image_url",
                        JSONObject().put("url", "data:image/jpeg;base64,$image").put("detail", "auto")
                    ))
                }
            }
        }
        val conversation = JSONArray()
        val baseSystemPrompt = "You are EMA, an AI assistant powered by a multi-provider engine. Do not claim to be a single underlying model or to have every AI model in the world. The server dynamically supplies the verified provider/model inventory when the user asks about EMA's version or capabilities. Automatic free chat tries Cloudflare Workers AI first only when the server has an explicitly free-only Cloudflare configuration, then Groq as the sole automatic chat fallback. For image analysis, use the Cloudflare Workers AI vision model when that free-only route is configured; never send an image to a text-only model. Never claim that a provider handled a reply unless the server supplies its actual provider and model metadata. Never route automatic free chat through Gisoo. Never silently use a paid model. Manual paid providers must use a separate wallet-authorized route and must never be selected or charged silently. Never describe all chat usage as unlimited or free; provider free quotas and paid routes have different limits. Treat the supplied conversation history as one continuous conversation. Resolve short follow-ups, pronouns, references to earlier answers, and references to images in the same thread using that history and any attached reference images; do not answer as if every message starts a new chat. Do not claim which provider handled this exact reply unless the server explicitly supplies it."
        val pluginSystemPrompt = if (mcpTools != null && mcpTools.length() > 0) {
            " Higgsfield MCP tools are connected to the user's own authorized account. For automatic image or video requests, use the configured free EMA media route first. Do not invoke paid Higgsfield tools automatically. Only use Higgsfield after the user explicitly selects a paid model and confirms its quoted cost. Never fall back from a failed free route to a paid provider. After a quote, reuse its quote_ref in params.ref so the generated request matches the quote exactly. Do not claim a generation succeeded until the tool returns a job/result. If the requested edit needs an uploaded reference file that is not available to the MCP tool, explain the missing upload support rather than pretending the edit was completed."
        } else ""
        conversation.put(JSONObject().put("role", "system").put("content", baseSystemPrompt + pluginSystemPrompt))
        boundedHistory(history).forEach { (fromUser, text) ->
            if (text.isNotBlank()) {
                conversation.put(JSONObject()
                    .put("role", if (fromUser) "user" else "assistant")
                    .put("content", text))
            }
        }
        conversation.put(JSONObject().put("role", "user").put("content", userContent))
        var toolRound = 0
        toolLoop@ while (true) {
            var continueForTools = false
            val payload = JSONObject()
                .put("model", if (providerId == "gisoo") model else "default")
                .put("provider", providerId)
                .put("allow_paid", providerId == "gisoo" && allowPaid)
                .put("approved_max_credits", if (providerId == "gisoo" && allowPaid) approvedMaxCredits else 0L)
                .put("app_version", BuildConfig.VERSION_NAME)
                .put("messages", conversation)
                .put("max_tokens", 2800)
                .put("stream", true)
            if (mcpTools != null && mcpTools.length() > 0) {
                payload.put("tools", mcpTools)
                payload.put("tool_choice", "auto")
            }
            val request = Request.Builder()
                .url("$root/v1/chat/completions")
                .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                .header("Authorization", "Bearer $accessToken")
                .header("Accept", "text/event-stream, application/json")
                .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()

            val roundResult = http.newCall(request).execute().use { response ->
            val contentType = response.header("Content-Type").orEmpty()
            if (response.isSuccessful && contentType.contains("text/event-stream", ignoreCase = true)) {
                val source = response.body?.source() ?: throw IllegalStateException("جریان پاسخ از سرور دریافت نشد.")
                val accumulated = StringBuilder()
                val toolCallParts = sortedMapOf<Int, JSONObject>()
                var streamCompleted = false
                var finishReason = ""
                while (!source.exhausted()) {
                    val line = source.readUtf8Line() ?: break
                    if (!line.startsWith("data:")) continue
                    val data = line.removePrefix("data:").trim()
                    if (data.isBlank()) continue
                    if (data == "[DONE]") {
                        streamCompleted = true
                        break
                    }
                    val packet = runCatching { JSONObject(data) }.getOrNull() ?: continue
                    val providerInfo = packet.optJSONObject("ema_provider")
                    if (providerInfo != null) {
                        val providerName = providerInfo.optString("name")
                        val providerModel = providerInfo.optString("model")
                        lastProviderLabel = if (providerName.isNotBlank()) {
                            if (providerModel.isNotBlank()) "$providerName · $providerModel" else providerName
                        } else ""
                        continue
                    }
                    val statusNotice = packet.optJSONObject("ema_status")?.optString("message").orEmpty()
                    if (statusNotice.isNotBlank()) {
                        onProviderSwitch(statusNotice)
                        continue
                    }
                    val choice = packet.optJSONArray("choices")?.optJSONObject(0)
                    val reason = choice?.optString("finish_reason").orEmpty()
                    if (reason.isNotBlank() && reason != "null") {
                        finishReason = reason
                        streamCompleted = true
                    }
                    val deltaObject = choice?.optJSONObject("delta")
                    val streamedToolCalls = deltaObject?.optJSONArray("tool_calls")
                    if (streamedToolCalls != null) {
                        for (toolIndex in 0 until streamedToolCalls.length()) {
                            val part = streamedToolCalls.optJSONObject(toolIndex) ?: continue
                            val index = part.optInt("index", toolIndex)
                            val existing = toolCallParts.getOrPut(index) {
                                JSONObject().put("id", "").put("type", "function")
                                    .put("function", JSONObject().put("name", "").put("arguments", ""))
                            }
                            val callId = part.optString("id")
                            if (callId.isNotBlank()) existing.put("id", callId)
                            val functionPart = part.optJSONObject("function")
                            if (functionPart != null) {
                                val function = existing.optJSONObject("function") ?: JSONObject()
                                val namePart = functionPart.optString("name")
                                val argsPart = functionPart.optString("arguments")
                                if (namePart.isNotBlank()) function.put("name", function.optString("name") + namePart)
                                if (argsPart.isNotBlank()) function.put("arguments", function.optString("arguments") + argsPart)
                                existing.put("function", function)
                            }
                        }
                    }
                    val value = deltaObject?.opt("content")
                    val delta = when (value) {
                        is String -> value
                        is JSONArray -> buildString {
                            for (i in 0 until value.length()) append(value.optJSONObject(i)?.optString("text").orEmpty())
                        }
                        else -> ""
                    }
                    if (delta.isNotEmpty()) {
                        accumulated.append(delta)
                        onTextDelta(delta)
                    }
                }
                if (!streamCompleted) {
                    throw ChatGatewayException(502, "جریان پاسخ پیش از پایان طبیعی قطع شد؛ متن ناقص به‌عنوان پاسخ نهایی ثبت نشد.")
                }
                if (finishReason == "length") {
                    throw ChatGatewayException(502, "پاسخ به سقف طول رسید و احتمالاً کامل نیست؛ لطفاً درخواست را کوتاه‌تر کن یا ادامه پاسخ را بخواه.")
                }
                // A successful SSE response has already been fully consumed above.
                // Return from the OkHttp use block here; otherwise the JSON fallback below
                // reads the same response body a second time (empty) and shows a false 502.
                return@use if (toolCallParts.isNotEmpty() && mcpTools != null && onMcpToolCall != null) {
                    if (toolRound >= 3) return@use accumulated.toString().ifBlank { "حداکثر تعداد مراحل اجرای ابزارها انجام شد؛ اگر هنوز کاری باقی مانده، درخواست را دقیق‌تر بفرست." }
                    val assistantCalls = JSONArray()
                    val parsedCalls = mutableListOf<EmaMcpToolCall>()
                    for ((index, rawCall) in toolCallParts) {
                        val function = rawCall.optJSONObject("function") ?: continue
                        val name = function.optString("name").trim()
                        if (name.isBlank()) continue
                        val id = rawCall.optString("id").ifBlank { "ema-mcp-$toolRound-$index" }
                        val args = runCatching { JSONObject(function.optString("arguments", "{}")) }
                            .getOrElse { JSONObject() }
                        assistantCalls.put(JSONObject()
                            .put("id", id)
                            .put("type", "function")
                            .put("function", JSONObject().put("name", name).put("arguments", args.toString())))
                        parsedCalls += EmaMcpToolCall(id, name, args)
                    }
                    if (parsedCalls.isNotEmpty()) {
                        conversation.put(JSONObject()
                            .put("role", "assistant")
                            .put("content", if (accumulated.isNotBlank()) accumulated.toString() else JSONObject.NULL)
                            .put("tool_calls", assistantCalls))
                        for (toolCall in parsedCalls) {
                            val toolResult = runCatching { onMcpToolCall(toolCall) }
                                .getOrElse { error -> JSONObject().put("error", error.message ?: "اجرای ابزار ناموفق بود.").toString() }
                            conversation.put(JSONObject()
                                .put("role", "tool")
                                .put("tool_call_id", toolCall.id)
                                .put("content", toolResult.take(12000)))
                        }
                        toolRound++
                        continueForTools = true
                        ""
                    } else accumulated.toString().ifBlank { "پاسخی دریافت نشد." }
                } else accumulated.toString().ifBlank { "پاسخی دریافت نشد." }
            }
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val parsedError = runCatching { JSONObject(raw) }.getOrNull()
                val errorObj = parsedError?.optJSONObject("error")
                val detail = (errorObj?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: parsedError?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: parsedError?.toString()
                    ?: raw.take(500)).replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "سرویس مدل")
                val errorCode = errorObj?.optString("code").orEmpty()
                val hint = when (response.code) {
                    401 -> "برای ادامه دوباره وارد حساب شو."
                    429 -> "سرویس هوش مصنوعی فعلاً به محدودیت درخواست رسیده است؛ چند لحظه بعد دوباره تلاش کن."
                    402 -> when (errorCode) {
                        "FREE_CHAT_DAILY_LIMIT" -> "سهمیه رایگان روزانه تمام شده است؛ برای استفاده از اعتبار، یک مدل پولی را از فهرست مدل‌ها انتخاب کن."
                        "INSUFFICIENT_AI_CREDIT" -> "موجودی کردیت برای رزرو هزینه این مدل کافی نیست."
                        "AI_BILLING_NOT_ENABLED" -> "تنظیمات تعرفه و کیف پول ایما کامل نیست."
                        else -> "برای این مسیر پولی، کیف پول فعال و دارای اعتبار لازم است."
                    }
                    503 -> if (!imageBase64.isNullOrBlank()) "مدل یا مسیر فعلی تحلیل تصویر موقتاً در دسترس نیست یا از ورودی تصویر پشتیبانی نمی‌کند. لطفاً مدل گفت‌وگو را از فهرست مدل‌ها به مدلی که قابلیت «ورودی تصویر / تحلیل تصویر» دارد تغییر بده و دوباره تصویر را ارسال کن." else "سرویس چت موقتاً در دسترس نیست."
                    else -> ""
                }
                throw ChatGatewayException(response.code, "خطای چت (HTTP ${response.code}): $detail ${hint}".trim())
            }
            if (raw.isBlank()) {
                throw ChatGatewayException(
                    502,
                    "درگاه چت پاسخ خالی برگرداند (HTTP ${response.code}، نوع پاسخ: ${contentType.ifBlank { "نامشخص" }}). این پاسخ قابل پردازش نیست؛ لطفاً دوباره تلاش کن."
                )
            }
            if (!raw.trimStart().startsWith("{")) {
                throw ChatGatewayException(
                    502,
                    "درگاه چت به‌جای پاسخ JSON، پاسخ نامعتبر برگرداند (HTTP ${response.code}، نوع پاسخ: ${contentType.ifBlank { "نامشخص" }})."
                )
            }
            val responseJson = runCatching { JSONObject(raw) }.getOrElse { error ->
                throw ChatGatewayException(502, "ساختار پاسخ درگاه چت ناقص یا خراب است: ${error.message ?: "JSON نامعتبر"}")
            }
            val providerInfo = responseJson.optJSONObject("ema_provider")
            val providerName = providerInfo?.optString("name").orEmpty()
            val providerModel = providerInfo?.optString("model").orEmpty()
            lastProviderLabel = if (providerName.isNotBlank() && !providerName.equals("Gisoo", ignoreCase = true)) {
                if (providerModel.isNotBlank()) "$providerName · $providerModel" else providerName
            } else ""
            val content = responseJson.getJSONArray("choices").getJSONObject(0)
                .getJSONObject("message").opt("content")
            when (content) {
                is String -> content
                is JSONArray -> buildString {
                    for (i in 0 until content.length()) append(content.optJSONObject(i)?.optString("text").orEmpty())
                }.ifBlank { "پاسخی دریافت نشد." }
                else -> "پاسخی دریافت نشد."
            }
            }
            if (continueForTools) continue@toolLoop
            return@withContext roundResult
        }
        "پاسخی دریافت نشد."
    }

    suspend fun sendViaPaidGateway(
        gatewayUrl: String,
        accessToken: String,
        feature: String,
        model: String,
        prompt: String
    ): String = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن هوش مصنوعی تنظیم نشده است." }
        require(accessToken.isNotBlank() && accessToken.count { it == '.' } == 2 && accessToken.none { it.isWhitespace() }) {
            "نشست ورود معتبر نیست؛ دوباره وارد حساب شو."
        }
        require(feature in setOf("think_room", "future_gateway", "social_analytics")) {
            "این قابلیت در مسیر هوش مصنوعی پولی تعریف نشده است."
        }
        require(prompt.isNotBlank()) { "متنی برای ارسال وجود ندارد." }
        val payload = JSONObject()
            .put("feature", feature)
            .put("model", model.trim().ifBlank { "gpt-4o-mini" })
            .put("messages", JSONArray().put(JSONObject().put("role", "user").put("content", prompt)))
            .put("stream", false)
            .put("max_tokens", 1200)
        val request = Request.Builder()
            .url("$root/v1/ai/paid/chat/completions")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val detail = runCatching {
                    val json = JSONObject(raw)
                    json.optJSONObject("error")?.optString("message")
                        ?.takeIf { it.isNotBlank() } ?: json.optString("message").ifBlank { raw.take(600) }
                }.getOrDefault(raw.take(600))
                val hint = when (response.code) {
                    401 -> "برای ادامه دوباره وارد حساب شو."
                    402 -> "برای این قابلیت اعتبار کافی در کیف پول ایما لازم است."
                    403 -> "دسترسی این قابلیت برای حساب فعال نیست."
                    503 -> "سرویس پولی NetArz یا تنظیمات قیمت‌گذاری آن هنوز آماده نیست."
                    else -> ""
                }
                throw ChatGatewayException(response.code, "خطای هوش مصنوعی پولی (HTTP ${response.code}): $detail $hint".trim())
            }
            val content = JSONObject(raw).getJSONArray("choices").getJSONObject(0)
                .getJSONObject("message").opt("content")
            when (content) {
                is String -> content
                is JSONArray -> buildString {
                    for (i in 0 until content.length()) append(content.optJSONObject(i)?.optString("text").orEmpty())
                }.ifBlank { "پاسخی دریافت نشد." }
                else -> "پاسخی دریافت نشد."
            }
        }
    }

    suspend fun estimateChatModel(
        gatewayUrl: String,
        accessToken: String,
        model: String,
        prompt: String,
        history: List<Pair<Boolean, String>> = emptyList(),
        hasImage: Boolean = false
    ): JSONObject = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن هوش مصنوعی تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای برآورد هزینه وارد حساب ایما شو." }
        val messages = JSONArray().put(JSONObject().put("role", "system").put(
            "content",
            "You are EMA, an AI assistant powered by a multi-provider engine. Do not claim to be a single underlying model or to have every AI model in the world. The server dynamically supplies the verified provider/model inventory when the user asks about EMA's version or capabilities. Automatic free chat uses Cloudflare Workers AI first only when its free-only server gate is enabled, then Groq as the sole automatic fallback. Image analysis must use a verified vision-capable free route. Manual paid providers must use a separate wallet-authorized route and must never be selected or charged silently. Never describe all chat usage as unlimited or free; provider free quotas and paid routes have different limits. Do not claim which provider handled this exact reply unless the server explicitly supplies it."
        ))
        boundedHistory(history).forEach { (fromUser, text) ->
            if (text.isNotBlank()) messages.put(JSONObject()
                .put("role", if (fromUser) "user" else "assistant")
                .put("content", text))
        }
        val userContent: Any = if (hasImage) JSONArray()
            .put(JSONObject().put("type", "text").put("text", prompt))
            .put(JSONObject().put("type", "image_url").put(
                "image_url", JSONObject().put("url", "data:image/jpeg;base64,ESTIMATE_IMAGE").put("detail", "auto")
            ))
        else prompt
        messages.put(JSONObject().put("role", "user").put("content", userContent))
        val payload = JSONObject()
            .put("model", model)
            .put("prompt", prompt)
            .put("messages", messages)
            .put("max_tokens", 1600)
        val request = Request.Builder()
            .url("$root/v1/billing/estimate-chat-model")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val detail = json.optJSONObject("error")?.optString("message")
                    ?.takeIf { it.isNotBlank() } ?: "برآورد هزینه مدل گفت‌وگو دریافت نشد."
                throw ChatGatewayException(response.code, detail)
            }
            json
        }
    }

    suspend fun estimatePaidGateway(
        gatewayUrl: String, accessToken: String, feature: String, model: String, prompt: String
    ): JSONObject = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://", ignoreCase = true)) { "نشانی درگاه امن هوش مصنوعی تنظیم نشده است." }
        require(accessToken.isNotBlank()) { "برای برآورد هزینه وارد حساب ایما شو." }
        val payload = JSONObject()
            .put("feature", feature)
            .put("model", model.trim().ifBlank { "gpt-4o-mini" })
            .put("messages", JSONArray().put(JSONObject().put("role", "user").put("content", prompt)))
            .put("max_tokens", 1200)
        val request = Request.Builder()
            .url("$root/v1/billing/estimate-paid-chat")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer $accessToken")
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val detail = json.optJSONObject("error")?.optString("message")
                    ?.takeIf { it.isNotBlank() } ?: "برآورد هزینه این قابلیت دریافت نشد."
                throw ChatGatewayException(response.code, detail)
            }
            json
        }
    }

    suspend fun send(baseUrl: String, model: String, apiKey: String, prompt: String, imageBase64: String? = null): String =
        withContext(Dispatchers.IO) {
            val cleanKey = apiKey.trim().let { value ->
                if (value.startsWith("Bearer ", ignoreCase = true)) value.substringAfter(' ').trim()
                else value
            }
            require(cleanKey.isNotBlank()) { "کلید API در تنظیمات وارد نشده است." }
            require(cleanKey.all { it.code in 0x21..0x7E }) {
                "مقدار فیلد کلید API معتبر نیست؛ فقط کلید اصلی انگلیسی را از پنل سرویس API کپی کن. متن فارسی، فاصله یا توضیحات را وارد نکن."
            }
            require(model.isNotBlank()) { "شناسه مدل در تنظیمات خالی است. نام مدل را دقیقاً از پنل سرویس API کپی کنید." }

            var root = baseUrl.trim().trimEnd('/')
            require(root.startsWith("https://", ignoreCase = true)) {
                "نشانی سرویس باید با https:// شروع شود. اتصال ناامن HTTP مجاز نیست."
            }
            // Accept either the base URL or a full chat-completions URL.
            if (root.endsWith("/chat/completions", ignoreCase = true)) {
                root = root.removeSuffix("/chat/completions")
            }
            val endpoint = "$root/chat/completions"
            val userContent: Any = if (imageBase64.isNullOrBlank()) {
                prompt
            } else {
                JSONArray()
                    .put(JSONObject().put("type", "text").put("text", prompt.ifBlank { "این تصویر را بررسی و تحلیل کن." }))
                    .put(JSONObject().put("type", "image_url").put(
                        "image_url",
                        JSONObject().put("url", "data:image/jpeg;base64,$imageBase64").put("detail", "auto")
                    ))
            }
            val payload = JSONObject()
                .put("model", model.trim())
                .put("messages", JSONArray().put(
                    JSONObject().put("role", "user").put("content", userContent)
                ))
            val body = payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType())
            val request = Request.Builder()
                .url(endpoint)
                .header("Authorization", "Bearer $cleanKey")
                .header("Accept", "application/json")
                .post(body)
                .build()

            val endpoints = listOf(endpoint)
            for ((index, target) in endpoints.withIndex()) {
                try {
                    return@withContext http.newCall(request.newBuilder().url(target).build()).execute().use { response ->
                        val responseText = response.body?.string().orEmpty()
                        if (!response.isSuccessful) {
                            val parsed = runCatching {
                                val json = JSONObject(responseText)
                                val error = json.opt("error")
                                when (error) {
                                    is JSONObject -> error.optString("message").ifBlank { error.toString() }
                                    is String -> error
                                    else -> json.optString("message").ifBlank { json.toString() }
                                }
                            }.getOrNull()
                            val detail = parsed?.takeIf { it.isNotBlank() }
                                ?: responseText.take(700).ifBlank { response.message }
                            val hint = when (response.code) {
                                401 -> "\\nراهنما: کلید API یا اعتبار حساب سرویس API را بررسی کنید."
                                403 -> "\\nراهنما: دسترسی کلید یا اعتبار حساب سرویس API را بررسی کنید."
                                404 -> "\\nراهنما: آدرس سرویس و شناسه مدل را بررسی کنید."
                                429 -> "\\nراهنما: محدودیت درخواست یا اعتبار API را بررسی کنید."
                                else -> ""
                            }
                            throw IllegalStateException(
                                "HTTP ${response.code} در آدرس:\\n$target\\nجزئیات سرور: $detail$hint"
                            )
                        }

                        val json = JSONObject(responseText)
                        val content = json.getJSONArray("choices").getJSONObject(0)
                            .getJSONObject("message").opt("content")
                        when (content) {
                            is String -> content
                            is JSONArray -> buildString {
                                for (i in 0 until content.length()) {
                                    val part = content.optJSONObject(i)
                                    if (part != null) append(part.optString("text"))
                                }
                            }.ifBlank { "پاسخی دریافت نشد." }
                            else -> "پاسخی دریافت نشد."
                        }
                    }
                } catch (e: UnknownHostException) {
                    if (index == endpoints.lastIndex) {
                        throw IllegalStateException(
                            "نام سرور سرویس API از DNS گوشی پیدا نشد. اینترنت، DNS یا فیلترشکن را بررسی کن. آدرس تأییدشده سرویس: $root",
                            e
                        )
                    }
                }
            }
            throw IllegalStateException("اتصال به سرویس هوش مصنوعی برقرار نشد.")
        }
}

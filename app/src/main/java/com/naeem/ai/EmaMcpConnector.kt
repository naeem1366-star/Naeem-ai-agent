package com.naeem.ai

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import okhttp3.FormBody
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.UUID
import java.io.File
import java.util.concurrent.TimeUnit

data class EmaMcpDownloadedMedia(val path: String, val kind: String)

data class EmaMcpConnectState(
    val connected: Boolean = false,
    val busy: Boolean = false,
    val message: String = "هنوز متصل نشده",
    val tools: List<String> = emptyList()
)

/**
 * First production connector for EMA Plugin Center.
 *
 * Uses the MCP OAuth protected-resource metadata + authorization-server discovery,
 * Dynamic Client Registration, Authorization Code + PKCE, encrypted local token
 * storage, and Streamable HTTP MCP initialize/tools/list verification.
 *
 * This deliberately does not call any generation tool: connecting and discovering
 * tools must never spend Higgsfield credits.
 */
object EmaMcpConnector {
    private const val HIGGSFIELD_SERVER = "https://mcp.higgsfield.ai/mcp"
    private const val PROTECTED_RESOURCE_METADATA =
        "https://mcp.higgsfield.ai/.well-known/oauth-protected-resource/mcp"
    private val REDIRECT_URI: String get() = BuildConfig.APPLICATION_ID + "://plugin-callback/higgsfield"
    private const val PREFS_NAME = "ema_mcp_secure_v1"
    private const val KEY_STATE = "higgsfield_state"
    private const val KEY_VERIFIER = "higgsfield_verifier"
    private const val KEY_CLIENT_ID = "higgsfield_client_id"
    private const val KEY_AUTH_ENDPOINT = "higgsfield_auth_endpoint"
    private const val KEY_TOKEN_ENDPOINT = "higgsfield_token_endpoint"
    private const val KEY_RESOURCE = "higgsfield_resource"
    private const val KEY_ISSUER = "higgsfield_issuer"
    private const val KEY_ACCESS_TOKEN = "higgsfield_access_token"
    private const val KEY_REFRESH_TOKEN = "higgsfield_refresh_token"
    private const val KEY_EXPIRES_AT = "higgsfield_expires_at"
    private const val KEY_TOOLS = "higgsfield_tools"
    private const val KEY_SESSION = "higgsfield_mcp_session"
    private const val KEY_SAVED_CLIENT_ID = "higgsfield_saved_client_id"
    private const val KEY_SAVED_TOKEN_ENDPOINT = "higgsfield_saved_token_endpoint"
    private const val KEY_SAVED_RESOURCE = "higgsfield_saved_resource"

    private val http = OkHttpClient.Builder()
        .dns(EmaFallbackDns)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val mutableState = MutableStateFlow(EmaMcpConnectState())
    val state: StateFlow<EmaMcpConnectState> = mutableState

    private fun securePrefs(context: Context) =
        EncryptedSharedPreferences.create(
            context,
            PREFS_NAME,
            MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )

    fun reportFailure(message: String) {
        mutableState.value = EmaMcpConnectState(message = message)
    }

    fun disconnectHiggsfield(context: Context) {
        runCatching {
            securePrefs(context).edit()
                .remove(KEY_ACCESS_TOKEN).remove(KEY_REFRESH_TOKEN).remove(KEY_EXPIRES_AT)
                .remove(KEY_TOOLS).remove(KEY_SESSION)
                .remove(KEY_SAVED_CLIENT_ID).remove(KEY_SAVED_TOKEN_ENDPOINT).remove(KEY_SAVED_RESOURCE)
                .apply()
            mutableState.value = EmaMcpConnectState(message = "اتصال Higgsfield قطع شد.")
        }.onFailure {
            mutableState.value = EmaMcpConnectState(message = "قطع اتصال انجام نشد: ${it.message ?: "خطای نامشخص"}")
        }
    }

    fun refreshStatus(context: Context) {
        runCatching {
            val prefs = securePrefs(context)
            val token = prefs.getString(KEY_ACCESS_TOKEN, null)
            val names = prefs.getString(KEY_TOOLS, "[]") ?: "[]"
            val tools = runCatching {
                val array = JSONArray(names)
                (0 until array.length()).mapNotNull { index ->
                    val item = array.opt(index)
                    when (item) {
                        is JSONObject -> item.optString("name").takeIf { it.isNotBlank() }
                        is String -> item.takeIf { it.isNotBlank() }
                        else -> null
                    }
                }
            }.getOrDefault(emptyList())
            mutableState.value = EmaMcpConnectState(
                connected = !token.isNullOrBlank() && tools.isNotEmpty(),
                message = if (!token.isNullOrBlank() && tools.isNotEmpty())
                    "حساب Higgsfield متصل است؛ ${tools.size} ابزار شناسایی شد."
                else "هنوز متصل نشده",
                tools = tools
            )
        }.onFailure {
            mutableState.value = EmaMcpConnectState(message = "ذخیره‌سازی امن در این دستگاه در دسترس نیست.")
        }
    }

    suspend fun beginHiggsfieldConnect(context: Context) = withContext(Dispatchers.IO) {
        mutableState.value = EmaMcpConnectState(busy = true, message = "در حال آماده‌سازی ورود امن Higgsfield…")
        val protected = getJson(PROTECTED_RESOURCE_METADATA)
        val issuers = protected.optJSONArray("authorization_servers")
            ?: throw IllegalStateException("سرور OAuth رسمی Higgsfield در دسترس نیست.")
        if (issuers.length() == 0) throw IllegalStateException("Higgsfield هیچ سرور مجوزی اعلام نکرده است.")
        val issuer = issuers.optString(0).trimEnd('/')
        val metadataUrl = authorizationMetadataUrl(issuer)
        val metadata = getJson(metadataUrl)
        val registrationEndpoint = metadata.optString("registration_endpoint")
        val authorizationEndpoint = metadata.optString("authorization_endpoint")
        val tokenEndpoint = metadata.optString("token_endpoint")
        if (registrationEndpoint.isBlank() || authorizationEndpoint.isBlank() || tokenEndpoint.isBlank()) {
            throw IllegalStateException("اطلاعات OAuth سرور Higgsfield کامل نیست؛ اتصال خودکار فعلاً ممکن نشد.")
        }

        val redirect = REDIRECT_URI
        val supportedScopes = protected.optJSONArray("scopes_supported") ?: JSONArray()
        val requestedScopes = (0 until supportedScopes.length())
            .map { supportedScopes.optString(it) }
            .filter { it.isNotBlank() }
        val registration = JSONObject()
            .put("client_name", "EMA Android")
            .put("redirect_uris", JSONArray().put(redirect))
            .put("grant_types", JSONArray().put("authorization_code").put("refresh_token"))
            .put("response_types", JSONArray().put("code"))
            .put("token_endpoint_auth_method", "none")
            .put("application_type", "native")
            .apply { if (requestedScopes.isNotEmpty()) put("scope", requestedScopes.joinToString(" ")) }
        val registered = postJson(registrationEndpoint, registration)
        val clientId = registered.optString("client_id")
        if (clientId.isBlank()) throw IllegalStateException("ثبت کلاینت OAuth در Higgsfield شناسه‌ای برنگرداند.")

        val state = randomUrlSafe(32)
        val verifier = randomUrlSafe(64)
        val challenge = Base64.encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
            Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP
        )
        val resource = protected.optString("resource").ifBlank { HIGGSFIELD_SERVER }
        val prefs = securePrefs(context)
        prefs.edit()
            .putString(KEY_STATE, state)
            .putString(KEY_VERIFIER, verifier)
            .putString(KEY_CLIENT_ID, clientId)
            .putString(KEY_AUTH_ENDPOINT, authorizationEndpoint)
            .putString(KEY_TOKEN_ENDPOINT, tokenEndpoint)
            .putString(KEY_RESOURCE, resource)
            .putString(KEY_ISSUER, issuer)
            .apply()

        val authUri = Uri.parse(authorizationEndpoint).buildUpon()
            .appendQueryParameter("response_type", "code")
            .appendQueryParameter("client_id", clientId)
            .appendQueryParameter("redirect_uri", redirect)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "S256")
            .appendQueryParameter("state", state)
            .appendQueryParameter("resource", resource)
            .apply { if (requestedScopes.isNotEmpty()) appendQueryParameter("scope", requestedScopes.joinToString(" ")) }
            .build()
        withContext(Dispatchers.Main) {
            val intent = Intent(Intent.ACTION_VIEW, authUri)
            if (context !is android.app.Activity) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            mutableState.value = EmaMcpConnectState(busy = true, message = "صفحه ورود Higgsfield باز شد؛ ورود و اجازه دسترسی را کامل کن.")
        }
    }

    suspend fun handleOAuthCallback(context: Context, callback: Uri) = withContext(Dispatchers.IO) {
        if (callback.scheme != BuildConfig.APPLICATION_ID || callback.host != "plugin-callback" ||
            callback.pathSegments.firstOrNull() != "higgsfield") return@withContext
        val prefs = securePrefs(context)
        val error = callback.getQueryParameter("error")
        if (!error.isNullOrBlank()) {
            clearPending(prefs)
            mutableState.value = EmaMcpConnectState(message = "ورود لغو شد: " + (callback.getQueryParameter("error_description") ?: error))
            return@withContext
        }
        val expectedState = prefs.getString(KEY_STATE, null)
        val returnedState = callback.getQueryParameter("state")
        if (expectedState.isNullOrBlank() || returnedState != expectedState) {
            clearPending(prefs)
            mutableState.value = EmaMcpConnectState(message = "اعتبارسنجی امنیتی ورود ناموفق بود؛ دوباره تلاش کن.")
            return@withContext
        }
        val code = callback.getQueryParameter("code")
        val verifier = prefs.getString(KEY_VERIFIER, null)
        val clientId = prefs.getString(KEY_CLIENT_ID, null)
        val tokenEndpoint = prefs.getString(KEY_TOKEN_ENDPOINT, null)
        val resource = prefs.getString(KEY_RESOURCE, null)
        val expectedIssuer = prefs.getString(KEY_ISSUER, null)
        val returnedIssuer = callback.getQueryParameter("iss")
        if (!returnedIssuer.isNullOrBlank() && !expectedIssuer.isNullOrBlank() && returnedIssuer.trimEnd('/') != expectedIssuer.trimEnd('/')) {
            clearPending(prefs)
            mutableState.value = EmaMcpConnectState(message = "شناسه صادرکننده OAuth با سرور مجوز مطابقت ندارد؛ برای امنیت اتصال متوقف شد.")
            return@withContext
        }
        if (code.isNullOrBlank() || verifier.isNullOrBlank() || clientId.isNullOrBlank() || tokenEndpoint.isNullOrBlank()) {
            clearPending(prefs)
            mutableState.value = EmaMcpConnectState(message = "اطلاعات بازگشت از ورود کامل نیست؛ دوباره متصل شو.")
            return@withContext
        }
        val tokenBody = FormBody.Builder()
            .add("grant_type", "authorization_code")
            .add("client_id", clientId)
            .add("code", code)
            .add("redirect_uri", REDIRECT_URI)
            .add("code_verifier", verifier)
            .apply { if (!resource.isNullOrBlank()) add("resource", resource) }
            .build()
        val tokenResponse = postForm(tokenEndpoint, tokenBody)
        val accessToken = tokenResponse.optString("access_token")
        if (accessToken.isBlank()) {
            clearPending(prefs)
            mutableState.value = EmaMcpConnectState(message = "Higgsfield ورود را پذیرفت اما توکن دسترسی برنگرداند.")
            return@withContext
        }
        prefs.edit()
            .putString(KEY_ACCESS_TOKEN, accessToken)
            .putString(KEY_REFRESH_TOKEN, tokenResponse.optString("refresh_token").takeIf { it.isNotBlank() })
            .putString(KEY_SAVED_CLIENT_ID, clientId)
            .putString(KEY_SAVED_TOKEN_ENDPOINT, tokenEndpoint)
            .putString(KEY_SAVED_RESOURCE, resource)
            .putLong(KEY_EXPIRES_AT, System.currentTimeMillis() + tokenResponse.optLong("expires_in", 3600L) * 1000L)
            .apply()
        clearPending(prefs)
        try {
            val discovery = discoverTools(accessToken)
            val toolNames = (0 until discovery.first.length()).mapNotNull { index ->
                discovery.first.optJSONObject(index)?.optString("name")?.takeIf { it.isNotBlank() }
            }
            prefs.edit()
                .putString(KEY_TOOLS, discovery.first.toString())
                .putString(KEY_SESSION, discovery.second.orEmpty())
                .apply()
            mutableState.value = EmaMcpConnectState(
                connected = toolNames.isNotEmpty(),
                message = if (toolNames.isNotEmpty()) "حساب متصل و آزمایش MCP موفق بود؛ ${toolNames.size} ابزار شناسایی شد."
                    else "ورود انجام شد، اما سرور هنوز ابزاری برنگردانده است.",
                tools = toolNames
            )
        } catch (failure: Exception) {
            mutableState.value = EmaMcpConnectState(
                connected = false,
                message = "ورود انجام شد، اما آزمایش فهرست ابزارها ناموفق بود: ${failure.message ?: "خطای نامشخص"}"
            )
        }
    }

    private suspend fun discoverTools(accessToken: String): Pair<JSONArray, String?> {
        val init = JSONObject()
            .put("jsonrpc", "2.0")
            .put("id", 1)
            .put("method", "initialize")
            .put("params", JSONObject()
                .put("protocolVersion", "2025-03-26")
                .put("capabilities", JSONObject())
                .put("clientInfo", JSONObject().put("name", "EMA Android").put("version", "154")))
        val initialized = postMcp(HIGGSFIELD_SERVER, accessToken, init, null)
        val sessionId = initialized.second
        val notification = JSONObject()
            .put("jsonrpc", "2.0")
            .put("method", "notifications/initialized")
        postMcp(HIGGSFIELD_SERVER, accessToken, notification, sessionId, allowEmpty = true)
        val list = JSONObject().put("jsonrpc", "2.0").put("id", 2)
            .put("method", "tools/list").put("params", JSONObject())
        val result = postMcp(HIGGSFIELD_SERVER, accessToken, list, sessionId).first
        val tools = result.optJSONObject("result")?.optJSONArray("tools") ?: JSONArray()
        return tools to sessionId
    }

    /**
     * Return the exact MCP tool descriptors advertised by the authenticated server.
     * Input schemas are retained so the assistant can construct valid calls rather
     * than guessing provider-specific argument names.
     */
    fun isHiggsfieldConnected(context: Context): Boolean = runCatching {
        val prefs = securePrefs(context)
        !prefs.getString(KEY_ACCESS_TOKEN, null).isNullOrBlank() &&
            JSONArray(prefs.getString(KEY_TOOLS, "[]") ?: "[]").length() > 0
    }.getOrDefault(false)

    fun availableToolSchemas(context: Context): JSONArray {
        val raw = runCatching { securePrefs(context).getString(KEY_TOOLS, "[]") }.getOrNull() ?: "[]"
        return runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
    }

    /**
     * Execute one tool from the authenticated Higgsfield MCP server.
     * Write/generation tools are blocked unless the caller has collected explicit
     * user approval. The caller must show any quoted credit cost before approval.
     */
    private val chatToolAllowlist = setOf(
        "balance",
        "estimate_image_cost",
        "generate_image",
        "estimate_video_cost",
        "generate_video",
        "models_list",
        "jobs_wait",
        "show_result",
        "show_generations",
        "show_generation_by_ids"
    )

    fun isHiggsfieldWriteTool(toolName: String): Boolean =
        Regex("(?i)(generate|create|send|publish|delete|update|upload|register|remove|execute|render)")
            .containsMatchIn(toolName)

    fun openAiToolDefinitionsForChat(context: Context): JSONArray {
        val descriptors = availableToolSchemas(context)
        val output = JSONArray()
        for (index in 0 until descriptors.length()) {
            val descriptor = descriptors.optJSONObject(index) ?: continue
            val name = descriptor.optString("name")
            if (name !in chatToolAllowlist) continue
            val schema = descriptor.optJSONObject("inputSchema") ?: continue
            val function = JSONObject()
                .put("name", name)
                .put("description", descriptor.optString("description").take(1200))
                .put("parameters", schema)
            output.put(JSONObject().put("type", "function").put("function", function))
        }
        return output
    }

    suspend fun callHiggsfieldTool(
        context: Context,
        toolName: String,
        arguments: JSONObject,
        userApprovedWrite: Boolean = false
    ): JSONObject = withContext(Dispatchers.IO) {
        require(toolName.matches(Regex("[A-Za-z0-9_.-]{1,128}"))) { "نام ابزار MCP معتبر نیست." }
        val writeOperation = isHiggsfieldWriteTool(toolName)
        if (writeOperation && !userApprovedWrite) {
            throw IllegalStateException("برای اجرای این ابزار باید ابتدا جزئیات و هزینه احتمالی را به کاربر نشان بدهی و تأیید صریح بگیری.")
        }
        val prefs = securePrefs(context)
        val schemas = availableToolSchemas(context)
        val known = (0 until schemas.length()).any { schemas.optJSONObject(it)?.optString("name") == toolName }
        require(known) { "این ابزار در فهرست مجاز Higgsfield پیدا نشد؛ اتصال را دوباره آزمایش کن." }
        var token = validAccessToken(prefs)
        var sessionId = prefs.getString(KEY_SESSION, null)
        if (sessionId.isNullOrBlank()) {
            sessionId = initializeMcpSession(token)
            prefs.edit().putString(KEY_SESSION, sessionId.orEmpty()).apply()
        }
        val payload = JSONObject()
            .put("jsonrpc", "2.0")
            .put("id", System.currentTimeMillis())
            .put("method", "tools/call")
            .put("params", JSONObject().put("name", toolName).put("arguments", arguments))
        try {
            postMcp(HIGGSFIELD_SERVER, token, payload, sessionId).first
        } catch (failure: Exception) {
            if (!failure.message.orEmpty().contains("HTTP 401")) throw failure
            token = refreshAccessToken(prefs)
            sessionId = initializeMcpSession(token)
            prefs.edit().putString(KEY_SESSION, sessionId.orEmpty()).apply()
            postMcp(HIGGSFIELD_SERVER, token, payload, sessionId).first
        }
    }

    suspend fun quoteHiggsfieldImage(
        context: Context,
        prompt: String,
        useCase: String = "other",
        aspectRatio: String = "auto"
    ): JSONObject {
        require(prompt.isNotBlank()) { "برای برآورد تصویر، توضیح تصویر لازم است." }
        require(useCase in setOf("ugc", "ads_social", "info_ui", "product", "characters", "illustration", "portrait_fashion", "people_lifestyle", "film_story", "places", "nature_animals", "other")) {
            "نوع کاربرد تصویر معتبر نیست."
        }
        val args = JSONObject().put("params", JSONObject()
            .put("model", "auto")
            .put("prompt", prompt)
            .put("use_case", useCase)
            .put("aspect_ratio", aspectRatio))
        return callHiggsfieldTool(context, "estimate_image_cost", args)
    }

    suspend fun generateHiggsfieldImage(
        context: Context,
        prompt: String,
        useCase: String = "other",
        aspectRatio: String = "auto",
        approved: Boolean
    ): JSONObject {
        require(approved) { "ساخت تصویر فقط پس از تأیید صریح کاربر مجاز است." }
        val args = JSONObject().put("params", JSONObject()
            .put("model", "auto")
            .put("prompt", prompt)
            .put("use_case", useCase)
            .put("aspect_ratio", aspectRatio))
        return callHiggsfieldTool(context, "generate_image", args, userApprovedWrite = true)
    }

    suspend fun quoteHiggsfieldVideo(
        context: Context,
        prompt: String,
        durationSeconds: Int? = null,
        aspectRatio: String = "auto"
    ): JSONObject {
        require(prompt.isNotBlank()) { "برای برآورد ویدئو، توضیح ویدئو لازم است." }
        val params = JSONObject()
            .put("model", "auto")
            .put("prompt", prompt)
            .put("aspect_ratio", aspectRatio)
        if (durationSeconds != null) params.put("duration", durationSeconds)
        return callHiggsfieldTool(context, "estimate_video_cost", JSONObject().put("params", params))
    }

    suspend fun generateHiggsfieldVideo(
        context: Context,
        prompt: String,
        durationSeconds: Int? = null,
        aspectRatio: String = "auto",
        approved: Boolean
    ): JSONObject {
        require(approved) { "ساخت ویدئو فقط پس از تأیید صریح کاربر مجاز است." }
        val params = JSONObject()
            .put("model", "auto")
            .put("prompt", prompt)
            .put("aspect_ratio", aspectRatio)
        if (durationSeconds != null) params.put("duration", durationSeconds)
        return callHiggsfieldTool(context, "generate_video", JSONObject().put("params", params), userApprovedWrite = true)
    }

    suspend fun saveMediaFromToolResult(
        context: Context,
        response: JSONObject
    ): List<EmaMcpDownloadedMedia> = withContext(Dispatchers.IO) {
        val candidates = linkedMapOf<String, String>()
        fun scan(value: Any?, keyHint: String = "") {
            when (value) {
                is JSONObject -> {
                    val keys = value.keys()
                    while (keys.hasNext()) {
                        val key = keys.next()
                        scan(value.opt(key), key)
                    }
                }
                is JSONArray -> {
                    for (index in 0 until value.length()) scan(value.opt(index), keyHint)
                }
                is String -> {
                    val clean = value.trim()
                    if (clean.startsWith("https://", true)) {
                        val lower = keyHint.lowercase()
                        val kind = when {
                            lower.contains("video") || lower.contains("mp4") -> "video"
                            lower.contains("image") || lower.contains("thumbnail") || lower.contains("preview") -> "image"
                            clean.substringBefore('?').matches(Regex("(?i).*\\.(mp4|mov|webm|m4v)$")) -> "video"
                            clean.substringBefore('?').matches(Regex("(?i).*\\.(png|jpe?g|webp|gif)$")) -> "image"
                            else -> ""
                        }
                        candidates[clean] = kind.ifBlank { "unknown" }
                    } else if (clean.startsWith("{") || clean.startsWith("[")) {
                        runCatching {
                            if (clean.startsWith("{")) scan(JSONObject(clean), keyHint)
                            else scan(JSONArray(clean), keyHint)
                        }
                    }
                }
            }
        }
        scan(response)
        val output = mutableListOf<EmaMcpDownloadedMedia>()
        val directory = File(context.filesDir, "ema-mcp-media").apply { mkdirs() }
        for ((url, hintedKind) in candidates.entries.take(5)) {
            try {
                val request = Request.Builder().url(url).header("Accept", "image/*,video/*").get().build()
                http.newCall(request).execute().use { result ->
                    if (!result.isSuccessful) return@use
                    val body = result.body ?: return@use
                    val mime = result.header("Content-Type").orEmpty().substringBefore(';').lowercase()
                    val kind = when {
                        mime.startsWith("video/") -> "video"
                        mime.startsWith("image/") -> "image"
                        else -> hintedKind
                    }
                    if (kind !in setOf("image", "video")) return@use
                    val ext = when (mime) {
                        "image/jpeg" -> "jpg"
                        "image/png" -> "png"
                        "image/webp" -> "webp"
                        "image/gif" -> "gif"
                        "video/mp4" -> "mp4"
                        "video/webm" -> "webm"
                        "video/quicktime" -> "mov"
                        else -> if (kind == "video") "mp4" else "jpg"
                    }
                    val length = body.contentLength()
                    if (length > 120L * 1024L * 1024L) return@use
                    val file = File(directory, "higgsfield-${UUID.randomUUID()}.$ext")
                    body.byteStream().use { input ->
                        file.outputStream().use { outputStream ->
                            val buffer = ByteArray(64 * 1024)
                            var total = 0L
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                total += count
                                if (total > 120L * 1024L * 1024L) throw IllegalStateException("فایل خروجی بیش از حد بزرگ است.")
                                outputStream.write(buffer, 0, count)
                            }
                        }
                    }
                    if (file.length() > 0L) output += EmaMcpDownloadedMedia(file.absolutePath, kind)
                    else file.delete()
                }
            } catch (_: Exception) {
                // A failed media download should not discard the MCP text result.
            }
        }
        output
    }

    private suspend fun validAccessToken(prefs: android.content.SharedPreferences): String {
        val token = prefs.getString(KEY_ACCESS_TOKEN, null)
        val expiry = prefs.getLong(KEY_EXPIRES_AT, 0L)
        return if (!token.isNullOrBlank() && expiry > System.currentTimeMillis() + 60_000L) {
            token
        } else {
            refreshAccessToken(prefs)
        }
    }

    private suspend fun refreshAccessToken(prefs: android.content.SharedPreferences): String {
        val refresh = prefs.getString(KEY_REFRESH_TOKEN, null)
            ?: throw IllegalStateException("نشست Higgsfield منقضی شده؛ دوباره حساب را متصل کن.")
        val clientId = prefs.getString(KEY_SAVED_CLIENT_ID, null)
            ?: throw IllegalStateException("شناسه کلاینت OAuth پیدا نشد؛ دوباره متصل شو.")
        val tokenEndpoint = prefs.getString(KEY_SAVED_TOKEN_ENDPOINT, null)
            ?: throw IllegalStateException("نشانی توکن OAuth پیدا نشد؛ دوباره متصل شو.")
        val resource = prefs.getString(KEY_SAVED_RESOURCE, null)
        val body = FormBody.Builder()
            .add("grant_type", "refresh_token")
            .add("client_id", clientId)
            .add("refresh_token", refresh)
            .apply { if (!resource.isNullOrBlank()) add("resource", resource) }
            .build()
        val response = postForm(tokenEndpoint, body)
        val access = response.optString("access_token")
        if (access.isBlank()) throw IllegalStateException("تازه‌سازی نشست Higgsfield توکن معتبر برنگرداند.")
        prefs.edit()
            .putString(KEY_ACCESS_TOKEN, access)
            .putString(KEY_REFRESH_TOKEN, response.optString("refresh_token").takeIf { it.isNotBlank() } ?: refresh)
            .putLong(KEY_EXPIRES_AT, System.currentTimeMillis() + response.optLong("expires_in", 3600L) * 1000L)
            .apply()
        return access
    }

    private suspend fun initializeMcpSession(accessToken: String): String? {
        val init = JSONObject()
            .put("jsonrpc", "2.0")
            .put("id", System.currentTimeMillis())
            .put("method", "initialize")
            .put("params", JSONObject()
                .put("protocolVersion", "2025-03-26")
                .put("capabilities", JSONObject())
                .put("clientInfo", JSONObject().put("name", "EMA Android").put("version", "155")))
        val initialized = postMcp(HIGGSFIELD_SERVER, accessToken, init, null)
        val sessionId = initialized.second
        val notification = JSONObject().put("jsonrpc", "2.0").put("method", "notifications/initialized")
        postMcp(HIGGSFIELD_SERVER, accessToken, notification, sessionId, allowEmpty = true)
        return sessionId
    }

    private suspend fun postMcp(
        url: String,
        token: String,
        payload: JSONObject,
        sessionId: String?,
        allowEmpty: Boolean = false
    ): Pair<JSONObject, String?> = withContext(Dispatchers.IO) {
        val method = payload.optString("method")
        val toolName = payload.optJSONObject("params")?.optString("name").orEmpty()
        // Retry only operations that cannot create billable media. A generation call
        // is never retried automatically because a 503 may arrive after the provider
        // accepted the job, and retrying could create a duplicate charge.
        val safeToRetryUnavailable = method != "tools/call" ||
            toolName in setOf("balance", "estimate_image_cost", "estimate_video_cost", "models_list", "show_result", "show_generations", "show_generation_by_ids")
        val builder = Request.Builder().url(url)
            .header("Authorization", "Bearer $token")
            .header("Content-Type", "application/json")
            .header("Accept", "application/json, text/event-stream")
            .header("MCP-Protocol-Version", "2025-03-26")
            .post(payload.toString().toRequestBody(jsonType))
        if (!sessionId.isNullOrBlank()) builder.header("Mcp-Session-Id", sessionId)

        var unavailableAttempts = 0
        while (true) {
            var retryUnavailable = false
            val parsedResult = http.newCall(builder.build()).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (response.code == 503 && safeToRetryUnavailable && unavailableAttempts < 2) {
                    retryUnavailable = true
                    null
                } else {
                    if (!response.isSuccessful) {
                        val hint = if (response.code == 503) {
                            "سرویس Higgsfield موقتاً در دسترس نیست (503). عملیات تولید دوباره‌فرستاده نشد تا هزینه تکراری ایجاد نشود."
                        } else {
                            "MCP HTTP ${response.code}: ${raw.take(220)}"
                        }
                        throw IllegalStateException(hint)
                    }
                    val parsed = parseJsonOrSse(raw)
                    if (parsed == null && !allowEmpty) throw IllegalStateException("پاسخ MCP قابل خواندن نبود.")
                    val body = parsed ?: JSONObject()
                    body.optJSONObject("error")?.let {
                        throw IllegalStateException(it.optString("message", "MCP request failed"))
                    }
                    body to (response.header("Mcp-Session-Id") ?: sessionId)
                }
            }
            if (!retryUnavailable) return@withContext parsedResult!!
            unavailableAttempts += 1
            Thread.sleep(700L * unavailableAttempts)
        }
        @Suppress("UNREACHABLE_CODE")
        JSONObject() to sessionId
    }

    private fun parseJsonOrSse(raw: String): JSONObject? {
        val trimmed = raw.trim()
        if (trimmed.startsWith("{")) return runCatching { JSONObject(trimmed) }.getOrNull()
        val dataLines = trimmed.lineSequence()
            .map { it.trim() }
            .filter { it.startsWith("data:") }
            .map { it.removePrefix("data:").trim() }
            .filter { it.startsWith("{") }
            .toList()
        return dataLines.asReversed().firstNotNullOfOrNull { line ->
            runCatching { JSONObject(line) }.getOrNull()
        }
    }

    private suspend fun getJson(url: String): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).header("Accept", "application/json").get().build()
        http.newCall(request).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("OAuth discovery HTTP ${response.code}")
            JSONObject(body)
        }
    }

    private suspend fun postJson(url: String, payload: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url)
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody(jsonType)).build()
        http.newCall(request).execute().use { response ->
            val body = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("OAuth client registration HTTP ${response.code}: ${body.take(180)}")
            JSONObject(body)
        }
    }

    private suspend fun postForm(url: String, body: okhttp3.RequestBody): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url)
            .header("Accept", "application/json")
            .post(body).build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("OAuth token HTTP ${response.code}: ${raw.take(180)}")
            JSONObject(raw)
        }
    }

    private fun authorizationMetadataUrl(issuer: String): String {
        val uri = Uri.parse(issuer)
        val path = uri.encodedPath.orEmpty().trimEnd('/')
        val origin = "${uri.scheme}://${uri.authority}"
        return if (path.isBlank()) "$origin/.well-known/oauth-authorization-server"
        else "$origin/.well-known/oauth-authorization-server$path"
    }

    private fun randomUrlSafe(bytes: Int): String {
        val random = ByteArray(bytes)
        SecureRandom().nextBytes(random)
        return Base64.encodeToString(random, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }

    private fun clearPending(prefs: android.content.SharedPreferences) {
        prefs.edit()
            .remove(KEY_STATE).remove(KEY_VERIFIER).remove(KEY_CLIENT_ID)
            .remove(KEY_AUTH_ENDPOINT).remove(KEY_TOKEN_ENDPOINT).remove(KEY_RESOURCE).remove(KEY_ISSUER).remove(KEY_SESSION)
            .apply()
    }
}

package com.naeem.ai

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import okhttp3.FormBody
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.TimeUnit

enum class EmaRemoteMcpProvider(
    val id: String,
    val title: String,
    val serverUrl: String
) {
    GITHUB("github", "GitHub", "https://api.githubcopilot.com/mcp/"),
    WHATSAPP("whatsapp", "WhatsApp Business", "https://mcp.facebook.com/whatsapp_business_tools");

    companion object {
        fun fromId(id: String): EmaRemoteMcpProvider? = entries.firstOrNull { it.id == id }
    }
}

data class EmaRemoteMcpState(
    val connected: Boolean = false,
    val busy: Boolean = false,
    val message: String = "هنوز متصل نشده",
    val tools: List<String> = emptyList()
)

/**
 * Generic OAuth + Streamable HTTP MCP connector for providers that advertise
 * OAuth protected-resource metadata and support Dynamic Client Registration.
 * It never falls back to personal access tokens or embedded API keys.
 */
object EmaRemoteMcpConnector {
    private const val PREFS_NAME = "ema_remote_mcp_secure_v1"
    private val http = OkHttpClient.Builder()
        .dns(EmaFallbackDns)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private val mutableGithub = MutableStateFlow(EmaRemoteMcpState())
    private val mutableWhatsapp = MutableStateFlow(EmaRemoteMcpState())
    val githubState: StateFlow<EmaRemoteMcpState> = mutableGithub
    val whatsappState: StateFlow<EmaRemoteMcpState> = mutableWhatsapp

    private fun state(provider: EmaRemoteMcpProvider): MutableStateFlow<EmaRemoteMcpState> =
        if (provider == EmaRemoteMcpProvider.GITHUB) mutableGithub else mutableWhatsapp

    private fun key(provider: EmaRemoteMcpProvider, suffix: String) = "mcp_${provider.id}_$suffix"

    private fun prefs(context: Context) =
        EncryptedSharedPreferences.create(
            context,
            PREFS_NAME,
            MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )

    fun refreshStatus(context: Context) {
        EmaRemoteMcpProvider.entries.forEach { provider ->
            runCatching {
                val store = prefs(context)
                val token = store.getString(key(provider, "access_token"), null)
                val raw = store.getString(key(provider, "tools"), "[]") ?: "[]"
                val tools = runCatching {
                    val array = JSONArray(raw)
                    (0 until array.length()).mapNotNull { array.optJSONObject(it)?.optString("name")?.takeIf(String::isNotBlank) }
                }.getOrDefault(emptyList())
                state(provider).value = EmaRemoteMcpState(
                    connected = !token.isNullOrBlank() && tools.isNotEmpty(),
                    message = if (!token.isNullOrBlank() && tools.isNotEmpty())
                        "حساب ${provider.title} متصل است؛ ${tools.size} ابزار شناسایی شد."
                    else "هنوز متصل نشده",
                    tools = tools
                )
            }.onFailure {
                state(provider).value = EmaRemoteMcpState(message = "ذخیره‌سازی امن در دسترس نیست.")
            }
        }
    }

    suspend fun beginConnect(context: Context, provider: EmaRemoteMcpProvider) = withContext(Dispatchers.IO) {
        state(provider).value = EmaRemoteMcpState(busy = true, message = "در حال آماده‌سازی ورود امن ${provider.title}…")
        try {
            val resourceMetadataUrl = discoverProtectedResourceMetadata(provider.serverUrl)
            val protected = getJson(resourceMetadataUrl)
            val issuers = protected.optJSONArray("authorization_servers")
                ?: throw IllegalStateException("سرور OAuth برای ${provider.title} معرفی نشده است.")
            if (issuers.length() == 0) throw IllegalStateException("سرور OAuth برای ${provider.title} معرفی نشده است.")
            val issuer = issuers.optString(0).trimEnd('/')
            val metadata = getJson(authorizationMetadataUrl(issuer))
            val registrationEndpoint = metadata.optString("registration_endpoint")
            val authorizationEndpoint = metadata.optString("authorization_endpoint")
            val tokenEndpoint = metadata.optString("token_endpoint")
            if (registrationEndpoint.isBlank() || authorizationEndpoint.isBlank() || tokenEndpoint.isBlank()) {
                throw IllegalStateException("سرور ${provider.title} ثبت خودکار OAuth را اعلام نکرده است؛ برای اتصال، تنظیم یک‌باره OAuth App لازم است.")
            }

            val redirect = "com.naeem.ai://plugin-callback/${provider.id}"
            val registration = JSONObject()
                .put("client_name", "EMA Android")
                .put("redirect_uris", JSONArray().put(redirect))
                .put("grant_types", JSONArray().put("authorization_code").put("refresh_token"))
                .put("response_types", JSONArray().put("code"))
                .put("token_endpoint_auth_method", "none")
                .put("application_type", "native")
            val registered = postJson(registrationEndpoint, registration)
            val clientId = registered.optString("client_id")
            if (clientId.isBlank()) throw IllegalStateException("ثبت کلاینت OAuth برای ${provider.title} موفق نبود.")

            val stateValue = randomUrlSafe(32)
            val verifier = randomUrlSafe(64)
            val challenge = Base64.encodeToString(
                MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
                Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP
            )
            val resource = protected.optString("resource").ifBlank { provider.serverUrl }
            val store = prefs(context)
            store.edit()
                .putString(key(provider, "state"), stateValue)
                .putString(key(provider, "verifier"), verifier)
                .putString(key(provider, "client_id_pending"), clientId)
                .putString(key(provider, "issuer"), issuer)
                .putString(key(provider, "authorization_endpoint"), authorizationEndpoint)
                .putString(key(provider, "token_endpoint_pending"), tokenEndpoint)
                .putString(key(provider, "resource_pending"), resource)
                .apply()

            val authUri = Uri.parse(authorizationEndpoint).buildUpon()
                .appendQueryParameter("response_type", "code")
                .appendQueryParameter("client_id", clientId)
                .appendQueryParameter("redirect_uri", redirect)
                .appendQueryParameter("code_challenge", challenge)
                .appendQueryParameter("code_challenge_method", "S256")
                .appendQueryParameter("state", stateValue)
                .appendQueryParameter("resource", resource)
                .build()
            withContext(Dispatchers.Main) {
                val intent = Intent(Intent.ACTION_VIEW, authUri)
                if (context !is android.app.Activity) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                state(provider).value = EmaRemoteMcpState(busy = true, message = "ورود ${provider.title} باز شد؛ مجوز دسترسی را تأیید کن.")
            }
        } catch (failure: Exception) {
            state(provider).value = EmaRemoteMcpState(message = failure.message ?: "شروع اتصال ${provider.title} ناموفق بود.")
            throw failure
        }
    }

    suspend fun handleOAuthCallback(context: Context, callback: Uri) = withContext(Dispatchers.IO) {
        if (callback.scheme != "com.naeem.ai" || callback.host != "plugin-callback") return@withContext
        val provider = EmaRemoteMcpProvider.fromId(callback.pathSegments.firstOrNull().orEmpty()) ?: return@withContext
        val store = prefs(context)
        val stateValue = store.getString(key(provider, "state"), null)
        if (stateValue.isNullOrBlank() || callback.getQueryParameter("state") != stateValue) {
            clearPending(store, provider)
            state(provider).value = EmaRemoteMcpState(message = "اعتبارسنجی امنیتی ورود ${provider.title} ناموفق بود.")
            return@withContext
        }
        val error = callback.getQueryParameter("error")
        if (!error.isNullOrBlank()) {
            clearPending(store, provider)
            state(provider).value = EmaRemoteMcpState(message = "ورود لغو شد: " + (callback.getQueryParameter("error_description") ?: error))
            return@withContext
        }
        val code = callback.getQueryParameter("code")
        val verifier = store.getString(key(provider, "verifier"), null)
        val clientId = store.getString(key(provider, "client_id_pending"), null)
        val tokenEndpoint = store.getString(key(provider, "token_endpoint_pending"), null)
        val resource = store.getString(key(provider, "resource_pending"), null)
        val issuer = store.getString(key(provider, "issuer"), null)
        val returnedIssuer = callback.getQueryParameter("iss")
        if (!returnedIssuer.isNullOrBlank() && !issuer.isNullOrBlank() && returnedIssuer.trimEnd('/') != issuer.trimEnd('/')) {
            clearPending(store, provider)
            state(provider).value = EmaRemoteMcpState(message = "صادرکننده OAuth با ${provider.title} مطابقت ندارد.")
            return@withContext
        }
        if (code.isNullOrBlank() || verifier.isNullOrBlank() || clientId.isNullOrBlank() || tokenEndpoint.isNullOrBlank()) {
            clearPending(store, provider)
            state(provider).value = EmaRemoteMcpState(message = "اطلاعات بازگشت از ورود ${provider.title} کامل نیست.")
            return@withContext
        }
        val form = FormBody.Builder()
            .add("grant_type", "authorization_code")
            .add("client_id", clientId)
            .add("code", code)
            .add("redirect_uri", "com.naeem.ai://plugin-callback/${provider.id}")
            .add("code_verifier", verifier)
            .apply { if (!resource.isNullOrBlank()) add("resource", resource) }
            .build()
        val tokenResponse = postForm(tokenEndpoint, form)
        val accessToken = tokenResponse.optString("access_token")
        if (accessToken.isBlank()) {
            clearPending(store, provider)
            state(provider).value = EmaRemoteMcpState(message = "سرور ${provider.title} توکن دسترسی برنگرداند.")
            return@withContext
        }
        store.edit()
            .putString(key(provider, "access_token"), accessToken)
            .putString(key(provider, "refresh_token"), tokenResponse.optString("refresh_token").takeIf(String::isNotBlank))
            .putString(key(provider, "saved_client_id"), clientId)
            .putString(key(provider, "saved_token_endpoint"), tokenEndpoint)
            .putString(key(provider, "saved_resource"), resource)
            .putLong(key(provider, "expires_at"), System.currentTimeMillis() + tokenResponse.optLong("expires_in", 3600L) * 1000L)
            .apply()
        clearPending(store, provider)
        try {
            val discovery = discoverTools(provider.serverUrl, accessToken)
            store.edit()
                .putString(key(provider, "tools"), discovery.first.toString())
                .putString(key(provider, "session_id"), discovery.second.orEmpty())
                .apply()
            val names = (0 until discovery.first.length()).mapNotNull {
                discovery.first.optJSONObject(it)?.optString("name")?.takeIf(String::isNotBlank)
            }
            state(provider).value = EmaRemoteMcpState(
                connected = names.isNotEmpty(),
                message = if (names.isNotEmpty()) "${provider.title} متصل شد؛ ${names.size} ابزار شناسایی شد."
                else "ورود انجام شد، اما ابزار MCP دریافت نشد.",
                tools = names
            )
        } catch (failure: Exception) {
            state(provider).value = EmaRemoteMcpState(message = "ورود انجام شد، اما آزمایش MCP ناموفق بود: ${failure.message ?: "خطای نامشخص"}")
        }
    }

    fun availableToolSchemas(context: Context, provider: EmaRemoteMcpProvider): JSONArray =
        runCatching { JSONArray(prefs(context).getString(key(provider, "tools"), "[]") ?: "[]") }
            .getOrDefault(JSONArray())

    fun openAiToolDefinitionsForChat(context: Context): JSONArray {
        val output = JSONArray()
        val writeOperation = Regex("(?i)(?:^|_)(?:create|update|delete|send|publish|upload|merge|close|comment|commit|push|execute|write|submit|add|remove|fork|dispatch|release|review|star|unstar|enable|disable|archive|restore|rename|transfer|assign)(?:_|$)")
        EmaRemoteMcpProvider.entries.filter { isConnected(context, it) }.forEach { provider ->
            val descriptors = availableToolSchemas(context, provider)
            for (index in 0 until descriptors.length()) {
                val descriptor = descriptors.optJSONObject(index) ?: continue
                val name = descriptor.optString("name")
                val schema = descriptor.optJSONObject("inputSchema") ?: continue
                // First release exposes read-only tools in chat. Mutating tools remain
                // hidden until the shared per-action approval UI is wired.
                if (name.isBlank() || name.length > 58 || writeOperation.containsMatchIn(name)) continue
                val function = JSONObject()
                    .put("name", provider.id + "__" + name)
                    .put("description", "[" + provider.title + "] " + descriptor.optString("description").take(1000))
                    .put("parameters", schema)
                output.put(JSONObject().put("type", "function").put("function", function))
            }
        }
        return output
    }

    fun isConnected(context: Context, provider: EmaRemoteMcpProvider): Boolean = runCatching {
        !prefs(context).getString(key(provider, "access_token"), null).isNullOrBlank() &&
            availableToolSchemas(context, provider).length() > 0
    }.getOrDefault(false)

    fun disconnect(context: Context, provider: EmaRemoteMcpProvider) {
        runCatching {
            val store = prefs(context)
            listOf("access_token", "refresh_token", "expires_at", "tools", "session_id", "saved_client_id", "saved_token_endpoint", "saved_resource")
                .forEach { store.edit().remove(key(provider, it)).apply() }
            state(provider).value = EmaRemoteMcpState(message = "اتصال ${provider.title} قطع شد.")
        }
    }

    suspend fun callTool(
        context: Context,
        provider: EmaRemoteMcpProvider,
        toolName: String,
        arguments: JSONObject,
        userApprovedWrite: Boolean = false
    ): JSONObject = withContext(Dispatchers.IO) {
        val writeOperation = Regex("(?i)(?:^|_)(create|update|delete|send|publish|upload|merge|close|comment|commit|push|execute|write|submit|add|remove|fork|dispatch|release|review|star|unstar|enable|disable|archive|restore|rename|transfer|assign)(?:_|$)")
            .containsMatchIn(toolName)
        if (writeOperation && !userApprovedWrite) {
            throw IllegalStateException("این عملیات ${provider.title} باید قبل از اجرا تأیید شود.")
        }
        val schemas = availableToolSchemas(context, provider)
        require((0 until schemas.length()).any { schemas.optJSONObject(it)?.optString("name") == toolName }) {
            "ابزار ${provider.title} در فهرست مجاز پیدا نشد."
        }
        val store = prefs(context)
        val token = validAccessToken(store, provider)
        var session = store.getString(key(provider, "session_id"), null)
        if (session.isNullOrBlank()) {
            session = initializeSession(provider.serverUrl, token)
            store.edit().putString(key(provider, "session_id"), session.orEmpty()).apply()
        }
        val request = JSONObject().put("jsonrpc", "2.0").put("id", System.currentTimeMillis())
            .put("method", "tools/call")
            .put("params", JSONObject().put("name", toolName).put("arguments", arguments))
        postMcp(provider.serverUrl, token, request, session).first
    }

    private suspend fun validAccessToken(store: android.content.SharedPreferences, provider: EmaRemoteMcpProvider): String {
        val token = store.getString(key(provider, "access_token"), null)
        val expires = store.getLong(key(provider, "expires_at"), 0L)
        if (!token.isNullOrBlank() && expires > System.currentTimeMillis() + 60_000L) return token
        val refresh = store.getString(key(provider, "refresh_token"), null)
            ?: throw IllegalStateException("نشست ${provider.title} منقضی شده؛ دوباره متصل شو.")
        val clientId = store.getString(key(provider, "saved_client_id"), null)
            ?: throw IllegalStateException("شناسه OAuth ${provider.title} پیدا نشد.")
        val endpoint = store.getString(key(provider, "saved_token_endpoint"), null)
            ?: throw IllegalStateException("نشانی توکن ${provider.title} پیدا نشد.")
        val resource = store.getString(key(provider, "saved_resource"), null)
        val form = FormBody.Builder().add("grant_type", "refresh_token")
            .add("client_id", clientId).add("refresh_token", refresh)
            .apply { if (!resource.isNullOrBlank()) add("resource", resource) }.build()
        val refreshed = postForm(endpoint, form)
        val next = refreshed.optString("access_token")
        if (next.isBlank()) throw IllegalStateException("تازه‌سازی نشست ${provider.title} ناموفق بود.")
        store.edit()
            .putString(key(provider, "access_token"), next)
            .putString(key(provider, "refresh_token"), refreshed.optString("refresh_token").takeIf(String::isNotBlank) ?: refresh)
            .putLong(key(provider, "expires_at"), System.currentTimeMillis() + refreshed.optLong("expires_in", 3600L) * 1000L)
            .apply()
        return next
    }

    private suspend fun discoverTools(serverUrl: String, token: String): Pair<JSONArray, String?> {
        val session = initializeSession(serverUrl, token)
        val list = JSONObject().put("jsonrpc", "2.0").put("id", 2)
            .put("method", "tools/list").put("params", JSONObject())
        val result = postMcp(serverUrl, token, list, session).first
        return (result.optJSONObject("result")?.optJSONArray("tools") ?: JSONArray()) to session
    }

    private suspend fun initializeSession(serverUrl: String, token: String): String? {
        val init = JSONObject().put("jsonrpc", "2.0").put("id", 1).put("method", "initialize")
            .put("params", JSONObject().put("protocolVersion", "2025-03-26")
                .put("capabilities", JSONObject())
                .put("clientInfo", JSONObject().put("name", "EMA Android").put("version", "156")))
        val initialized = postMcp(serverUrl, token, init, null)
        val session = initialized.second
        val notification = JSONObject().put("jsonrpc", "2.0").put("method", "notifications/initialized")
        postMcp(serverUrl, token, notification, session, allowEmpty = true)
        return session
    }

    private suspend fun discoverProtectedResourceMetadata(serverUrl: String): String = withContext(Dispatchers.IO) {
        val init = JSONObject().put("jsonrpc", "2.0").put("id", 0).put("method", "initialize")
            .put("params", JSONObject().put("protocolVersion", "2025-03-26")
                .put("capabilities", JSONObject())
                .put("clientInfo", JSONObject().put("name", "EMA Android").put("version", "156")))
        val request = Request.Builder().url(serverUrl)
            .header("Content-Type", "application/json")
            .header("Accept", "application/json, text/event-stream")
            .post(init.toString().toRequestBody(jsonType)).build()
        val challenge = http.newCall(request).execute().use { response ->
            response.header("WWW-Authenticate").orEmpty()
        }
        val advertised = Regex("(?i)resource_metadata=\"?([^\" ,]+)").find(challenge)?.groupValues?.getOrNull(1)
        if (!advertised.isNullOrBlank()) return@withContext advertised
        val uri = Uri.parse(serverUrl)
        val origin = "${uri.scheme}://${uri.authority}"
        val path = uri.encodedPath.orEmpty().trimEnd('/')
        val candidate = if (path.isBlank()) "$origin/.well-known/oauth-protected-resource"
            else "$origin/.well-known/oauth-protected-resource$path"
        runCatching { getJson(candidate); candidate }.getOrElse {
            val rootCandidate = "$origin/.well-known/oauth-protected-resource"
            getJson(rootCandidate)
            rootCandidate
        }
    }

    private suspend fun postMcp(
        url: String,
        token: String,
        payload: JSONObject,
        sessionId: String?,
        allowEmpty: Boolean = false
    ): Pair<JSONObject, String?> = withContext(Dispatchers.IO) {
        val builder = Request.Builder().url(url)
            .header("Authorization", "Bearer $token")
            .header("Content-Type", "application/json")
            .header("Accept", "application/json, text/event-stream")
            .header("MCP-Protocol-Version", "2025-03-26")
            .post(payload.toString().toRequestBody(jsonType))
        if (!sessionId.isNullOrBlank()) builder.header("Mcp-Session-Id", sessionId)
        http.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("MCP HTTP ${response.code}: ${raw.take(220)}")
            val parsed = parseJsonOrSse(raw)
            if (parsed == null && !allowEmpty) throw IllegalStateException("پاسخ MCP قابل خواندن نبود.")
            val body = parsed ?: JSONObject()
            body.optJSONObject("error")?.let { throw IllegalStateException(it.optString("message", "MCP request failed")) }
            body to (response.header("Mcp-Session-Id") ?: sessionId)
        }
    }

    private fun parseJsonOrSse(raw: String): JSONObject? {
        val trimmed = raw.trim()
        if (trimmed.startsWith("{")) return runCatching { JSONObject(trimmed) }.getOrNull()
        return trimmed.lineSequence().map { it.trim() }.filter { it.startsWith("data:") }
            .map { it.removePrefix("data:").trim() }.filter { it.startsWith("{") }
            .toList().asReversed().firstNotNullOfOrNull { runCatching { JSONObject(it) }.getOrNull() }
    }

    private suspend fun getJson(url: String): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).header("Accept", "application/json").get().build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("OAuth discovery HTTP ${response.code}")
            JSONObject(raw)
        }
    }

    private suspend fun postJson(url: String, payload: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).header("Accept", "application/json")
            .post(payload.toString().toRequestBody(jsonType)).build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("OAuth registration HTTP ${response.code}: ${raw.take(180)}")
            JSONObject(raw)
        }
    }

    private suspend fun postForm(url: String, body: okhttp3.RequestBody): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).header("Accept", "application/json").post(body).build()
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

    private fun clearPending(store: android.content.SharedPreferences, provider: EmaRemoteMcpProvider) {
        listOf("state", "verifier", "client_id_pending", "issuer", "authorization_endpoint", "token_endpoint_pending", "resource_pending")
            .forEach { store.edit().remove(key(provider, it)).apply() }
    }
}

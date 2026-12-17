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
import java.util.concurrent.TimeUnit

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
    private const val REDIRECT_URI = "com.naeem.ai://plugin-callback/higgsfield"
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

    private val http = OkHttpClient.Builder()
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
                .remove(KEY_TOOLS).apply()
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
                (0 until array.length()).map { array.optString(it) }.filter { it.isNotBlank() }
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
        if (callback.scheme != "com.naeem.ai" || callback.host != "plugin-callback" ||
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
            .putLong(KEY_EXPIRES_AT, System.currentTimeMillis() + tokenResponse.optLong("expires_in", 3600L) * 1000L)
            .apply()
        clearPending(prefs)
        try {
            val toolNames = discoverTools(accessToken)
            prefs.edit().putString(KEY_TOOLS, JSONArray(toolNames).toString()).apply()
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

    private suspend fun discoverTools(accessToken: String): List<String> {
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
        return (0 until tools.length()).mapNotNull { index ->
            tools.optJSONObject(index)?.optString("name")?.takeIf { !it.isNullOrBlank() }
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
            body.optJSONObject("error")?.let {
                throw IllegalStateException(it.optString("message", "MCP request failed"))
            }
            body to (response.header("Mcp-Session-Id") ?: sessionId)
        }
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
            .remove(KEY_AUTH_ENDPOINT).remove(KEY_TOKEN_ENDPOINT).remove(KEY_RESOURCE).remove(KEY_ISSUER)
            .apply()
    }
}

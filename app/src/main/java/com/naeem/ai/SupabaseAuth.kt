package com.naeem.ai

import android.content.Context
import android.net.Uri
import android.util.Base64
import java.security.MessageDigest
import java.security.SecureRandom
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.ConnectionSpec
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

internal object EmaSupabaseConfig {
    const val URL = "https://ifloyzpvgjgmneqgcggu.supabase.co"
    const val PUBLISHABLE_KEY = "sb_publishable_Vq7VJtBwR8azcEKsIOmc-Q_aqO-fzSh"
}

data class SupabaseSession(val userId: String, val email: String, val accessToken: String, val refreshToken: String, val expiresAt: Long)
data class SupabaseAuthResult(val session: SupabaseSession? = null, val needsEmailConfirmation: Boolean = false)

private class SupabaseAuthHttpException(val statusCode: Int, message: String) : IOException(message)

class SupabaseAuthClient(context: Context) {
    // EmaSupabaseConfig contains only the public client URL and publishable key.
    private val http = OkHttpClient.Builder()
        .connectTimeout(45, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .callTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        // Some mobile VPN/proxy routes reset HTTP/2 streams; force broadly compatible HTTP/1.1.
        .protocols(listOf(Protocol.HTTP_1_1))
        .connectionSpecs(listOf(ConnectionSpec.MODERN_TLS))
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    // Avoid a launch crash if Android Keystore is unavailable on a device.
    private val preferences: SharedPreferences = runCatching {
        EncryptedSharedPreferences.create(
            context, "supabase_auth_session",
            MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }.getOrElse {
        context.getSharedPreferences("supabase_auth_session_fallback", Context.MODE_PRIVATE)
    }

    companion object {
        val GOOGLE_REDIRECT_URI: String get() = BuildConfig.APPLICATION_ID + "://login-callback"
        private const val GOOGLE_PKCE_VERIFIER = "google_oauth_code_verifier"
    }

    fun googleOAuthUrl(): Uri {
        val verifierBytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val verifier = Base64.encodeToString(verifierBytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        val challenge = Base64.encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
            Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP
        )
        preferences.edit().putString(GOOGLE_PKCE_VERIFIER, verifier).apply()
        return Uri.parse(EmaSupabaseConfig.URL).buildUpon()
            .appendPath("auth").appendPath("v1").appendPath("authorize")
            .appendQueryParameter("provider", "google")
            .appendQueryParameter("redirect_to", GOOGLE_REDIRECT_URI)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "s256")
            .build()
    }

    suspend fun completeGoogleOAuthCallback(callback: Uri): SupabaseSession = withContext(Dispatchers.IO) {
        val fragmentParams = callback.fragment?.let { Uri.parse("https://ema.invalid/?$it") }
        fun parameter(name: String): String =
            callback.getQueryParameter(name).orEmpty().ifBlank { fragmentParams?.getQueryParameter(name).orEmpty() }
        val oauthError = parameter("error_description").ifBlank { parameter("error") }
        if (oauthError.isNotBlank()) {
            preferences.edit().remove(GOOGLE_PKCE_VERIFIER).apply()
            throw IOException("ورود با گوگل انجام نشد: $oauthError")
        }

        val code = callback.getQueryParameter("code").orEmpty()
        if (code.isNotBlank()) {
            val verifier = preferences.getString(GOOGLE_PKCE_VERIFIER, "").orEmpty()
            if (verifier.isBlank()) throw IOException("کد امنیتی ورود گوگل پیدا نشد؛ دوباره تلاش کن.")
            val data = post("/auth/v1/token?grant_type=pkce",
                JSONObject().put("auth_code", code).put("code_verifier", verifier))
            val session = parseSession(data) ?: throw IOException("تبادل امن کد گوگل نشست معتبری برنگرداند.")
            save(session)
            preferences.edit().remove(GOOGLE_PKCE_VERIFIER).apply()
            return@withContext session
        }

        val accessToken = parameter("access_token")
        val refreshToken = parameter("refresh_token")
        if (accessToken.isBlank() || refreshToken.isBlank()) {
            throw IOException("پاسخ ورود گوگل فاقد کد یا توکن نشست بود؛ تنظیم OAuth در Supabase را بررسی کن.")
        }
        val request = Request.Builder()
            .url(EmaSupabaseConfig.URL + "/auth/v1/user")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
            .get().build()
        val user = http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IOException("اعتبارسنجی حساب گوگل در Supabase ناموفق بود (HTTP " + response.code + ").")
            JSONObject(raw)
        }
        val userId = user.optString("id")
        if (userId.isBlank()) throw IOException("شناسه حساب از گوگل دریافت نشد.")
        val now = System.currentTimeMillis() / 1000
        val session = SupabaseSession(userId = userId, email = user.optString("email"),
            accessToken = accessToken, refreshToken = refreshToken,
            expiresAt = now + (parameter("expires_in").toLongOrNull() ?: 3600L))
        save(session)
        session
    }

    suspend fun claimLoginGift(accessToken: String): JSONObject = withContext(Dispatchers.IO) {
        require(accessToken.isNotBlank()) { "برای دریافت هدیه باید وارد حساب شوی." }
        post("/rest/v1/rpc/ema_claim_login_gift", JSONObject(), accessToken)
    }

    suspend fun signIn(identifier: String, password: String): SupabaseAuthResult = withContext(Dispatchers.IO) {
        val clean = identifier.trim()
        val isEmail = android.util.Patterns.EMAIL_ADDRESS.matcher(clean).matches()
        val payload = if (isEmail) JSONObject().put("email", clean).put("password", password)
            else JSONObject().put("identifier", normalizePhone(clean)).put("password", password)
        val endpoint = if (isEmail) "/auth/v1/token?grant_type=password" else "/functions/v1/ema-auth/sign-in"
        val data = post(endpoint, payload)
        val session = parseSession(data) ?: throw IOException("ورود انجام شد اما نشست کاربر از سرور دریافت نشد.")
        save(session)
        SupabaseAuthResult(session = session)
    }

    private fun normalizePhone(value: String): String {
        val ascii = value.map { ch -> when (ch) {
            '۰' -> '0'; '۱' -> '1'; '۲' -> '2'; '۳' -> '3'; '۴' -> '4'
            '۵' -> '5'; '۶' -> '6'; '۷' -> '7'; '۸' -> '8'; '۹' -> '9'
            '٠' -> '0'; '١' -> '1'; '٢' -> '2'; '٣' -> '3'; '٤' -> '4'
            '٥' -> '5'; '٦' -> '6'; '٧' -> '7'; '٨' -> '8'; '٩' -> '9'
            else -> ch
        } }.joinToString("")
        val digits = ascii.filter { it in '0'..'9' }
        val normalized = when {
            ascii.trim().startsWith("+") -> "+$digits"
            digits.startsWith("00") -> "+${digits.drop(2)}"
            digits.startsWith("0") -> "+98${digits.drop(1)}"
            digits.startsWith("98") -> "+$digits"
            else -> "+$digits"
        }
        require(digits.length in 8..15 && normalized.length >= 9) { "شماره موبایل معتبر وارد کن." }
        return normalized
    }

    suspend fun signInAnonymously(): SupabaseAuthResult = withContext(Dispatchers.IO) {
        // Supabase anonymous sign-in creates a real short-lived Auth session, allowing
        // the secure gateway to apply its normal per-user quota without collecting an email.
        val data = post("/auth/v1/signup", JSONObject())
        val session = parseSession(data)
            ?: throw IOException("ورود مهمان انجام نشد؛ سرویس ورود مهمان در تنظیمات سرور فعال نیست.")
        save(session)
        SupabaseAuthResult(session = session)
    }

    suspend fun signUp(email: String, password: String, phone: String): SupabaseAuthResult = withContext(Dispatchers.IO) {
        val metadata = JSONObject().put("phone_number", normalizePhone(phone))
        val data = post("/auth/v1/signup", JSONObject().put("email", email.trim()).put("password", password).put("data", metadata))
        val session = parseSession(data)
        if (session != null) save(session)
        SupabaseAuthResult(session = session, needsEmailConfirmation = session == null)
    }

    suspend fun profileName(accessToken: String): String = withContext(Dispatchers.IO) {
        if (accessToken.isBlank()) return@withContext ""
        val request = Request.Builder().url(EmaSupabaseConfig.URL + "/auth/v1/user")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json").get().build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) return@withContext ""
            val user = runCatching { JSONObject(response.body?.string().orEmpty()) }.getOrDefault(JSONObject())
            val metadata = user.optJSONObject("user_metadata") ?: JSONObject()
            val first = metadata.optString("first_name").trim()
            val last = metadata.optString("last_name").trim()
            listOf(first, last).filter { it.isNotBlank() }.joinToString(" ")
                .ifBlank { metadata.optString("full_name").trim() }
        }
    }

    suspend fun updateProfileName(accessToken: String, firstName: String, lastName: String) = withContext(Dispatchers.IO) {
        if (accessToken.isBlank() || firstName.isBlank()) return@withContext
        val fullName = listOf(firstName.trim(), lastName.trim()).filter { it.isNotBlank() }.joinToString(" ")
        val body = JSONObject().put("data", JSONObject()
            .put("first_name", firstName.trim())
            .put("last_name", lastName.trim())
            .put("full_name", fullName))
        val request = Request.Builder().url(EmaSupabaseConfig.URL + "/auth/v1/user")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
            .patch(body.toString().toRequestBody(jsonType)).build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                val detail = response.body?.string().orEmpty().take(180)
                throw IOException(if (detail.isBlank()) "ذخیره نام در حساب انجام نشد." else "ذخیره نام در حساب انجام نشد: " + detail)
            }
        }
    }

    suspend fun sendPasswordReset(email: String) = withContext(Dispatchers.IO) {
        post("/auth/v1/recover", JSONObject().put("email", email.trim()))
    }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        val session = readSavedSession()
        if (session != null) runCatching { post("/auth/v1/logout", JSONObject(), session.accessToken) }
        clear()
    }

    suspend fun restoreSession(forceRefresh: Boolean = false): SupabaseSession? = withContext(Dispatchers.IO) {
        val saved = readSavedSession() ?: return@withContext null
        if (!forceRefresh && saved.expiresAt > System.currentTimeMillis() / 1000 + 90) return@withContext saved
        if (saved.refreshToken.isBlank()) { clear(); return@withContext null }
        try {
            val data = post("/auth/v1/token?grant_type=refresh_token", JSONObject().put("refresh_token", saved.refreshToken))
            val refreshed = parseSession(data) ?: throw IOException("نشست قابل تمدید نیست.")
            save(refreshed)
            refreshed
        } catch (failure: SupabaseAuthHttpException) {
            // A rejected refresh token is no longer usable. Clear it only for explicit
            // invalid-credential responses; rate limits and server errors are temporary.
            if (failure.statusCode == 400 || failure.statusCode == 401) {
                clear()
                null
            } else {
                // Keep the encrypted refresh token so the next chat attempt can retry
                // session renewal instead of silently logging the user out.
                saved
            }
        } catch (_: Exception) {
            // Network/DNS/TLS failures must not destroy a valid refresh token.
            saved
        }
    }

    private fun post(path: String, body: JSONObject, accessToken: String? = null): JSONObject {
        val builder = Request.Builder().url(EmaSupabaseConfig.URL + path)
            // Publishable keys are API keys, not JWTs. Keep them only in the apikey header.
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Accept", "application/json")
            .post(body.toString().toRequestBody(jsonType))
        if (!accessToken.isNullOrBlank()) {
            builder.header("Authorization", "Bearer " + accessToken)
        }
        try {
            http.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val parsed = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val serverMessage = parsed.optString("msg").ifBlank { parsed.optString("message") }
                    .ifBlank { parsed.optString("error_description") }.ifBlank { parsed.optString("error") }
                val message = if (serverMessage.contains("invalid api key", ignoreCase = true) ||
                    serverMessage.contains("invalid_api_key", ignoreCase = true)) {
                    "کلید اتصال سرویس حساب کاربری معتبر نیست. باید کلید Publishable همین پروژه در تنظیمات Supabase بررسی و در نسخه برنامه جایگزین شود."
                } else {
                    serverMessage.ifBlank { "خطای ارتباط با سرویس ورود (HTTP " + response.code + ")" }
                }
                throw SupabaseAuthHttpException(response.code, message)
            }
            return parsed
            }
        } catch (failure: java.net.SocketTimeoutException) {
            throw IOException("ارتباط با سرور EMA زمان‌بر شد. اینترنت یا مسیر دسترسی به Supabase را بررسی کن و دوباره تلاش کن.", failure)
        } catch (failure: java.net.ConnectException) {
            throw IOException("گوشی نتوانست به سرور EMA وصل شود. ممکن است مسیر شبکه یا دسترسی به Supabase موقتاً قطع باشد.", failure)
        } catch (failure: java.net.UnknownHostException) {
            throw IOException("آدرس سرور EMA پیدا نشد. اتصال اینترنت و DNS شبکه را بررسی کن.", failure)
        }
    }

    private fun parseSession(data: JSONObject): SupabaseSession? {
        val access = data.optString("access_token")
        val refresh = data.optString("refresh_token")
        val user = data.optJSONObject("user") ?: return null
        val id = user.optString("id")
        val email = user.optString("email")
        if (access.isBlank() || refresh.isBlank() || id.isBlank()) return null
        val now = System.currentTimeMillis() / 1000
        val expiresAt = data.optLong("expires_at", now + data.optLong("expires_in", 3600))
        return SupabaseSession(id, email, access, refresh, expiresAt)
    }

    private fun save(session: SupabaseSession) {
        preferences.edit().putString("user_id", session.userId).putString("email", session.email)
            .putString("access_token", session.accessToken).putString("refresh_token", session.refreshToken)
            .putLong("expires_at", session.expiresAt).apply()
    }

    private fun readSavedSession(): SupabaseSession? {
        val id = preferences.getString("user_id", null) ?: return null
        val access = preferences.getString("access_token", null) ?: return null
        return SupabaseSession(id, preferences.getString("email", "").orEmpty(), access,
            preferences.getString("refresh_token", "").orEmpty(), preferences.getLong("expires_at", 0L))
    }

    private fun clear() { preferences.edit().clear().apply() }
}

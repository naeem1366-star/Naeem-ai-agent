package com.ema.junior.data

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.ema.junior.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

class AuthRepository(context: Context) {
    private val client = OkHttpClient.Builder().callTimeout(25, TimeUnit.SECONDS).build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val prefs by lazy {
        runCatching {
            EncryptedSharedPreferences.create(
                context,
                "ema_junior_secure_session",
                MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrNull()
    }

    data class Result(val ok: Boolean, val message: String)
    val configured: Boolean get() = BuildConfig.SUPABASE_URL.startsWith("https://") && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()
    val hasSession: Boolean get() = runCatching { !prefs?.getString("access_token", null).isNullOrBlank() }.getOrDefault(false)
    val accessToken: String? get() = runCatching { prefs?.getString("access_token", null) }.getOrNull()
    val userEmail: String get() = runCatching { prefs?.getString("user_email", "").orEmpty() }.getOrDefault("")
    val managerModeEnabled: Boolean get() = runCatching { prefs?.getBoolean("manager_mode_enabled", false) ?: false }.getOrDefault(false)
    fun setManagerModeEnabled(enabled: Boolean) { runCatching { prefs?.edit()?.putBoolean("manager_mode_enabled", enabled)?.apply() } }

    suspend fun signIn(email: String, password: String): Result = requestAuth(
        "/auth/v1/token?grant_type=password", JSONObject().put("email", email).put("password", password), true
    )

    suspend fun signUp(email: String, password: String): Result = requestAuth(
        "/auth/v1/signup", JSONObject().put("email", email).put("password", password), true
    )

    suspend fun recover(email: String): Result = requestAuth(
        "/auth/v1/recover", JSONObject().put("email", email), false
    )

    suspend fun resendSignupConfirmation(email: String): Result = withContext(Dispatchers.IO) {
        if (!configured) return@withContext Result(false, "اتصال سرور هنوز تنظیم نشده است.")
        try {
            val request = Request.Builder()
                .url(BuildConfig.SUPABASE_URL.trimEnd('/') + "/auth/v1/resend")
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Content-Type", "application/json")
                .post(JSONObject().put("type", "signup").put("email", email.trim()).toString().toRequestBody(jsonType))
                .build()
            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val data = runCatching { JSONObject(body) }.getOrNull()
                if (response.isSuccessful) Result(true, "درخواست ارسال دوباره ایمیل تأیید ثبت شد؛ پوشه هرزنامه را هم بررسی کن.")
                else Result(false, data?.optString("msg")?.takeIf { it.isNotBlank() } ?: "ارسال مجدد ایمیل انجام نشد (" + response.code + ").")
            }
        } catch (_: IOException) {
            Result(false, "ارتباط با سرویس ایمیل برقرار نشد؛ اتصال اینترنت را بررسی کن.")
        } catch (_: Exception) {
            Result(false, "ارسال مجدد ایمیل با خطا روبه‌رو شد.")
        }
    }

    suspend fun signOut(): Result = withContext(Dispatchers.IO) {
        val token = runCatching { prefs?.getString("access_token", null) }.getOrNull()
        if (token != null && configured) {
            runCatching {
                val request = Request.Builder().url(BuildConfig.SUPABASE_URL.trimEnd('/') + "/auth/v1/logout")
                    .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                    .addHeader("Authorization", "Bearer $token").post("".toRequestBody(null)).build()
                client.newCall(request).execute().close()
            }
        }
        runCatching { prefs?.edit()?.clear()?.apply() }
        Result(true, "از حساب خارج شدی.")
    }

    private suspend fun requestAuth(path: String, payload: JSONObject, expectSession: Boolean): Result = withContext(Dispatchers.IO) {
        if (!configured) return@withContext Result(false, "اتصال سرور هنوز در نسخه آزمایشی تنظیم نشده است.")
        try {
            val request = Request.Builder()
                .url(BuildConfig.SUPABASE_URL.trimEnd('/') + path)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Content-Type", "application/json")
                .post(payload.toString().toRequestBody(jsonType)).build()
            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val data = runCatching { JSONObject(body) }.getOrNull()
                if (!response.isSuccessful) {
                    val msg = data?.optString("msg")?.takeIf { it.isNotBlank() }
                        ?: data?.optString("message")?.takeIf { it.isNotBlank() }
                        ?: "درخواست انجام نشد (${response.code})."
                    return@withContext Result(false, msg)
                }
                if (expectSession) {
                    val access = data?.optString("access_token").orEmpty()
                    if (access.isNotBlank()) {
                        val store = prefs ?: return@withContext Result(false, "حافظه امن برنامه در دسترس نیست؛ داده‌های برنامه را پاک کن و دوباره وارد شو.")
                        store.edit().putString("access_token", access)
                            .putString("refresh_token", data?.optString("refresh_token"))
                            .putString("user_email", payload.optString("email")).apply()
                        Result(true, "ورود با موفقیت انجام شد.")
                    } else Result(true, "حساب ساخته شد. ایمیلت را برای تأیید بررسی کن.")
                } else Result(true, "اگر این ایمیل ثبت شده باشد، لینک بازیابی برایت ارسال می‌شود.")
            }
        } catch (_: IOException) {
            Result(false, "ارتباط با سرور برقرار نشد. اینترنت را بررسی کن و دوباره تلاش کن.")
        } catch (_: Exception) {
            Result(false, "مشکلی در انجام درخواست پیش آمد. دوباره تلاش کن.")
        }
    }
}

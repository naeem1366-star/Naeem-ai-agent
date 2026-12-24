package com.naeem.ai

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class JuniorAdminBillingClient {
    private val endpoint = "https://slfvjrekgomgilbbiyed.supabase.co/functions/v1/junior-admin-billing"
    private val publishableKey = "sb_publishable_iIcseg4lJ876pwpixiRVsQ_RazqY8Cp"
    private val http = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(25, TimeUnit.SECONDS)
        .build()

    private suspend fun call(token: String, payload: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        require(token.isNotBlank()) { "نشست مدیریت ایما منقضی شده است؛ دوباره وارد شو." }
        val request = Request.Builder()
            .url(endpoint)
            .header("apikey", publishableKey)
            .header("Authorization", "Bearer $token")
            .header("Accept", "application/json")
            .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (!response.isSuccessful) {
                val reason = json.optString("error").ifBlank { "HTTP ${response.code}" }
                throw IllegalStateException(when (reason) {
                    "manager_auth_required", "manager_only" -> "دسترسی مدیر اصلی تأیید نشد."
                    "payment_list_failed" -> "فهرست پرداخت‌های جونیور دریافت نشد."
                    "receipt_missing" -> "رسید این سفارش هنوز ثبت نشده است."
                    "order_already_reviewed" -> "این سفارش قبلاً بررسی شده است."
                    else -> "عملیات پرداخت جونیور انجام نشد ($reason)."
                })
            }
            json
        }
    }

    suspend fun list(token: String): List<JSONObject> {
        val root = call(token, JSONObject().put("action", "admin_list"))
        val rows = root.optJSONArray("orders") ?: JSONArray()
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
    }

    suspend fun paymentInstructions(token: String): String =
        call(token, JSONObject().put("action", "admin_list"))
            .optJSONObject("settings")?.optString("instructions").orEmpty()

    suspend fun savePaymentInstructions(token: String, instructions: String) {
        call(token, JSONObject().put("action", "admin_save_settings").put("instructions", instructions))
    }

    suspend fun review(token: String, orderId: String, decision: String, reason: String = ""): JSONObject =
        call(token, JSONObject().put("action", if (decision == "approve") "admin_approve" else "admin_reject")
            .put("order_id", orderId).put("reason", reason))

    suspend fun downloadReceipt(signedUrl: String): Bitmap = withContext(Dispatchers.IO) {
        require(signedUrl.startsWith("https://")) { "لینک امن رسید معتبر نیست." }
        val request = Request.Builder().url(signedUrl).get().build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IllegalStateException("دریافت تصویر رسید ناموفق بود.")
            val bytes = response.body?.bytes() ?: throw IllegalStateException("تصویر رسید خالی است.")
            if (bytes.size > 5 * 1024 * 1024) throw IllegalStateException("حجم رسید بیش از حد مجاز است.")
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: throw IllegalStateException("فایل رسید معتبر نیست.")
        }
    }
}

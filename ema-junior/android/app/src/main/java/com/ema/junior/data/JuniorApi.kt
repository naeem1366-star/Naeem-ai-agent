package com.ema.junior.data

import com.ema.junior.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class JuniorLesson(
    val id: String,
    val title: String,
    val content: JSONObject,
    val progress: JSONObject?,
    val languageCode: String?
)

data class JuniorCourse(
    val id: String,
    val title: String,
    val description: String,
    val subject: String,
    val languageCode: String?,
    val difficulty: String,
    val lessons: List<JuniorLesson>
)

data class JuniorMission(
    val id: String,
    val title: String,
    val description: String,
    val category: String,
    val evidenceType: String,
    val xpReward: Int
)

data class JuniorPost(
    val id: String,
    val postType: String,
    val body: String,
    val topic: String,
    val createdAt: String,
    val authorName: String,
    val authorHandle: String
)

data class JuniorApiResult<T>(val data: T? = null, val error: String? = null) {
    val ok: Boolean get() = data != null && error == null
}

class JuniorApi(private val auth: AuthRepository) {
    private val client = OkHttpClient.Builder().callTimeout(120, TimeUnit.SECONDS).readTimeout(110, TimeUnit.SECONDS).build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    suspend fun academy(): JuniorApiResult<List<JuniorCourse>> = request("junior-academy", null) { root ->
        val courses = mutableListOf<JuniorCourse>()
        val rows = root.optJSONArray("courses") ?: JSONArray()
        for (i in 0 until rows.length()) {
            val row = rows.optJSONObject(i) ?: continue
            val lessons = mutableListOf<JuniorLesson>()
            val lessonRows = row.optJSONArray("lessons") ?: JSONArray()
            for (j in 0 until lessonRows.length()) {
                val lesson = lessonRows.optJSONObject(j) ?: continue
                lessons += JuniorLesson(
                    id = lesson.optString("id"),
                    title = lesson.optString("title"),
                    content = lesson.optJSONObject("content") ?: JSONObject(),
                    progress = lesson.optJSONObject("progress"),
                    languageCode = row.optString("language_code").takeIf { it.isNotBlank() && it != "null" }
                )
            }
            courses += JuniorCourse(
                id = row.optString("id"),
                title = row.optString("title"),
                description = row.optString("description"),
                subject = row.optString("subject"),
                languageCode = row.optString("language_code").takeIf { it.isNotBlank() && it != "null" },
                difficulty = row.optString("difficulty"),
                lessons = lessons
            )
        }
        courses
    }

    suspend fun missions(): JuniorApiResult<List<JuniorMission>> = request("junior-missions", null) { root ->
        val rows = root.optJSONArray("missions") ?: JSONArray()
        (0 until rows.length()).mapNotNull { i ->
            val row = rows.optJSONObject(i) ?: return@mapNotNull null
            JuniorMission(
                id = row.optString("id"),
                title = row.optString("title"),
                description = row.optString("description"),
                category = row.optString("category"),
                evidenceType = row.optString("evidence_type"),
                xpReward = row.optInt("xp_reward")
            )
        }
    }


    // Account gating must fail fast: the general API client has long timeouts for AI/game jobs.
    // A cold or unreachable account-status function must not leave login hanging for 40+ seconds.
    suspend fun accountStatus(managerMode: Boolean = false): JuniorApiResult<JSONObject> = withContext(Dispatchers.IO) {
        val token = auth.accessToken
        if (token.isNullOrBlank()) return@withContext JuniorApiResult(error = "برای دریافت وضعیت حساب، ابتدا وارد شو.")
        if (!BuildConfig.SUPABASE_URL.startsWith("https://") || BuildConfig.SUPABASE_ANON_KEY.isBlank()) {
            return@withContext JuniorApiResult(error = "تنظیمات اتصال سرور موجود نیست.")
        }
        try {
            val fastClient = OkHttpClient.Builder()
                .connectTimeout(5, TimeUnit.SECONDS)
                .readTimeout(8, TimeUnit.SECONDS)
                .writeTimeout(5, TimeUnit.SECONDS)
                .callTimeout(12, TimeUnit.SECONDS)
                .build()
            val suffix = if (managerMode) "?manager_mode=true" else ""
            val req = Request.Builder()
                .url(BuildConfig.SUPABASE_URL.trimEnd('/') + "/functions/v1/junior-account-status" + suffix)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Authorization", "Bearer $token")
                .addHeader("Accept", "application/json")
                .get().build()
            fastClient.newCall(req).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(body) }.getOrNull()
                if (!response.isSuccessful) {
                    val code = json?.optString("error")?.takeIf { it.isNotBlank() } ?: "account_status_unavailable"
                    return@withContext JuniorApiResult(error = "بررسی وضعیت حساب انجام نشد ($code).")
                }
                if (json == null) JuniorApiResult(error = "پاسخ وضعیت حساب قابل خواندن نبود.")
                else JuniorApiResult(data = json)
            }
        } catch (_: IOException) {
            JuniorApiResult(error = "بررسی حساب بیش از ۱۲ ثانیه طول کشید؛ اتصال را بررسی و دوباره تلاش کن.")
        } catch (_: Exception) {
            JuniorApiResult(error = "در بررسی وضعیت حساب مشکلی پیش آمد؛ دوباره تلاش کن.")
        }
    }

    suspend fun acceptFamilyConsent(): JuniorApiResult<JSONObject> = request(
        "junior-family-consent",
        JSONObject().put("accepted", true).put("consent_version", "ema-junior-family-consent-v2-live-scan")
    ) { it }

    suspend fun safetyPreferences(): JuniorApiResult<JSONObject> =
        request("junior-safety-preferences", null) { it }

    suspend fun updateSafetyPreferences(preferences: JSONObject): JuniorApiResult<JSONObject> =
        request("junior-safety-preferences", JSONObject(preferences.toString())) { it }

    suspend fun bootstrapProfile(
        handle: String,
        displayName: String,
        birthYear: Int
    ): JuniorApiResult<JSONObject> = request(
        "junior-bootstrap-profile",
        JSONObject()
            .put("handle", handle.trim().lowercase())
            .put("display_name", displayName.trim())
            .put("birth_year", birthYear)
    ) { it }

    suspend fun rewards(): JuniorApiResult<JSONObject> = request("junior-rewards", null) { it }

    suspend fun socialFeed(): JuniorApiResult<List<JuniorPost>> = request("junior-social-feed", null) { root ->
        val rows = root.optJSONArray("posts") ?: JSONArray()
        (0 until rows.length()).mapNotNull { i ->
            val row = rows.optJSONObject(i) ?: return@mapNotNull null
            val author = row.optJSONObject("author") ?: JSONObject()
            JuniorPost(
                id = row.optString("id"),
                postType = row.optString("post_type"),
                body = row.optString("body"),
                topic = row.optString("topic"),
                createdAt = row.optString("created_at"),
                authorName = author.optString("display_name").ifBlank { "عضو ایما" },
                authorHandle = author.optString("handle")
            )
        }
    }

    suspend fun submitPost(postType: String, body: String, topic: String): JuniorApiResult<JSONObject> =
        request("junior-social-submit", JSONObject().put("post_type", postType).put("body", body).put("topic", topic)) { it }

    suspend fun submitMission(missionId: String, reflection: String): JuniorApiResult<JSONObject> =
        request("junior-mission-submit", JSONObject().put("mission_id", missionId).put("reflection", reflection)) { it }

    suspend fun completeLesson(lessonId: String, answerIndex: Int): JuniorApiResult<JSONObject> =
        request("junior-lesson-complete", JSONObject().put("lesson_id", lessonId).put("answer_index", answerIndex)) { it }

    suspend fun walletAction(action: String, payload: JSONObject = JSONObject()): JuniorApiResult<JSONObject> =
        request("junior-admin-billing", JSONObject(payload.toString()).put("action", action)) { it }

    suspend fun gameStudio(action: String, payload: JSONObject = JSONObject()): JuniorApiResult<JSONObject> =
        request("junior-game-studio", JSONObject(payload.toString()).put("action", action)) { it }

    suspend fun aiEngine(action: String, payload: JSONObject = JSONObject()): JuniorApiResult<JSONObject> =
        request("junior-ai-engine", JSONObject(payload.toString()).put("action", action)) { it }

    suspend fun gameApk(action: String, payload: JSONObject = JSONObject()): JuniorApiResult<JSONObject> =
        request("junior-game-apk", JSONObject(payload.toString()).put("action", action)) { it }

    suspend fun cityLaunch(): JuniorApiResult<String> =
        request("junior-city-launch", JSONObject()) { root ->
            root.optString("url").takeIf { it.startsWith("https://") && it.length <= 2048 }
                ?: throw IllegalStateException("invalid_city_url")
        }

    suspend fun askMentor(question: String, history: JSONArray): JuniorApiResult<String> =
        request(
            "junior-ai-mentor",
            JSONObject().put("message", question.trim()).put("history", history)
        ) { root -> root.optString("answer").takeIf { it.isNotBlank() } ?: throw IllegalStateException("empty_answer") }

    private suspend fun <T> request(
        function: String,
        payload: JSONObject?,
        parse: (JSONObject) -> T
    ): JuniorApiResult<T> = withContext(Dispatchers.IO) {
        val token = auth.accessToken
        if (token.isNullOrBlank()) return@withContext JuniorApiResult(error = "برای دریافت محتوای حساب، ابتدا وارد شو.")
        if (!BuildConfig.SUPABASE_URL.startsWith("https://") || BuildConfig.SUPABASE_ANON_KEY.isBlank()) {
            return@withContext JuniorApiResult(error = "تنظیمات اتصال سرور موجود نیست.")
        }
        try {
            val builder = Request.Builder()
                .url(BuildConfig.SUPABASE_URL.trimEnd('/') + "/functions/v1/" + function)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Authorization", "Bearer $token")
                .addHeader("Accept", "application/json")
            if (payload == null) builder.get()
            else builder.post(payload.toString().toRequestBody(jsonType)).addHeader("Content-Type", "application/json")
            client.newCall(builder.build()).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(body) }.getOrNull()
                if (!response.isSuccessful) {
                    val code = json?.optString("error")?.takeIf { it.isNotBlank() }
                        ?: if (function == "junior-game-studio" && response.code == 504) "provider_timeout" else "request_failed"
                    val message = when (code) {
                        "verified_email_required" -> "ابتدا ایمیل حسابت را تأیید کن و دوباره وارد شو."
                        "invalid_reflection" -> "توضیح مأموریت باید بین ۱ تا ۱۰۰۰ نویسه باشد."
                        "personal_contact_details_not_allowed" -> "ایمیل، شماره تلفن یا اطلاعات تماس را از نوشته حذف کن."
                        "daily_post_limit" -> "سقف ارسال نوشته برای امروز تکمیل شده است."
                        "invalid_post_payload" -> "متن یا دسته‌بندی نوشته معتبر نیست."
                        "mission_submission_failed" -> "ثبت مأموریت انجام نشد؛ دوباره تلاش کن."
                        "feed_unavailable" -> "دریافت نوشته‌های تأییدشده موقتاً ممکن نیست."
                        "rate_limited" -> "فعلاً تعداد درخواست‌ها زیاد شده؛ کمی بعد دوباره امتحان کن."
                        "provider_auth_failed" -> "اتصال هوش مصنوعی نیاز به بررسی کلید سرور دارد."
                        "server_configuration_error" -> "تنظیمات امن هوش مصنوعی روی سرور کامل نیست."
                        "mentor_temporarily_unavailable" -> "ایما فعلاً در دسترس نیست؛ کمی بعد دوباره تلاش کن."
                        "daily_limit_reached" -> {
                            val used = json?.optInt("used", 6) ?: 6
                            val limit = json?.optInt("limit", 6) ?: 6
                            if (json?.optString("action") == "generate") {
                                "سهمیه‌ی ساخت بازی امروز تکمیل شده است ($used از $limit بازی). فردا دوباره می‌توانی بازی تازه بسازی."
                            } else {
                                "سهمیه‌ی اصلاح بازی امروز تکمیل شده است ($used از $limit اصلاح). فردا دوباره امتحان کن."
                            }
                        }
                        "insufficient_credits" -> "کردیت کافی نیست؛ موجودی: ${json?.optLong("balance_credits") ?: 0}، موردنیاز: ${json?.optLong("required_credits") ?: 0}. از کیف پول شارژ کن."
                        "wallet_check_failed" -> "بررسی موجودی کیف پول انجام نشد؛ دوباره تلاش کن."
                        "game_charge_failed" -> "ثبت هزینه ساخت بازی انجام نشد؛ هیچ اعتباری نباید کم شده باشد."
                        "invalid_package" -> "بسته‌ی انتخاب‌شده معتبر نیست."
                        "pending_order_exists" -> "یک درخواست پرداخت باز داری؛ اول همان را تکمیل کن."
                        "receipt_too_large" -> "حجم تصویر رسید باید کمتر از ۵ مگابایت باشد."
                        "invalid_receipt_type" -> "فرمت تصویر رسید پشتیبانی نمی‌شود."
                        "receipt_upload_failed", "receipt_submit_failed" -> "بارگذاری رسید انجام نشد؛ دوباره تلاش کن."
                        "order_already_reviewed" -> "این سفارش قبلاً بررسی شده است."
                        "invalid_game_request" -> "توضیح بازی خیلی کوتاه است؛ کمی بیشتر توضیح بده."
                        "unsafe_game_request" -> "این ایده برای ساخت بازی در ایما جونیور مناسب نیست."
                        "age_not_supported" -> "این قابلیت برای گروه سنی ۱۰ تا ۱۵ سال طراحی شده است."
                        "profile_setup_required" -> "اول پروفایل ایما جونیور را کامل کن."
                        "account_restricted" -> "این حساب فعلاً اجازه ورود به شهر را ندارد."
                        "city_service_not_configured" -> "شهر سه‌بعدی هنوز روی سرور نهایی راه‌اندازی نشده است."
                        "city_unavailable" -> "سرور شهر فعلاً پاسخ‌گو نیست؛ کمی بعد دوباره تلاش کن."
                        "city_ticket_invalid" -> "مجوز ورود شهر معتبر نبود؛ دوباره تلاش کن."
                        "family_consent_required" -> "برای ادامه، رضایت خانواده را در همین دستگاه ثبت کن."
                        "family_consent_save_failed" -> "ثبت رضایت خانواده روی سرور انجام نشد؛ دوباره تلاش کن."
                        "project_not_found" -> "این بازی در حساب تو پیدا نشد."
                        "project_delete_failed" -> "حذف بازی انجام نشد؛ کمی بعد دوباره تلاش کن."
                        "apk_builder_not_configured" -> "سامانه ساخت APK هنوز به سرویس ساخت اندروید متصل نشده است."
                        "apk_build_dispatch_failed" -> "درخواست ساخت APK به صف ساخت نرسید؛ دوباره تلاش کن."
                        "game_version_lookup_failed", "game_version_not_found" -> "نسخهٔ بازی برای ساخت APK پیدا نشد."
                        "game_html_invalid" -> "فایل بازی کامل نیست و نمی‌توان از آن APK ساخت."
                        "game_source_store_failed", "apk_storage_prepare_failed" -> "آماده‌سازی فایل‌های ساخت APK انجام نشد."
                        "apk_signing_lookup_failed", "apk_signing_key_unavailable", "apk_signing_key_prepare_failed", "apk_signing_key_record_failed" -> "کلید امضای امن APK آماده نشد؛ پشتیبانی باید بررسی کند."
                        "apk_job_create_failed" -> "درخواست ساخت APK ذخیره نشد؛ دوباره تلاش کن."
                        "apk_job_not_found" -> "درخواست ساخت APK پیدا نشد."
                        "project_version_not_repairable" -> "نسخهٔ قبلی ناقص ذخیره شده است؛ این نسخه قابل اجرا نیست. یک بازی تازه بساز تا نسخهٔ کامل ذخیره شود."
                        "invalid_game_output" -> "کد بازی قابل اجرا تولید نشد یا خروجی سه‌بعدی ناقص بود؛ دوباره با توضیح دقیق‌تر امتحان کن."
                        "provider_rate_limited" -> "سرویس ساخت بازی فعلاً شلوغ است؛ کمی بعد دوباره تلاش کن."
                        "provider_timeout" -> "سرویس ساخت بازی این بار دیر پاسخ داد؛ هیچ کردیتی کسر نشده است. درخواست کوتاه‌تر یا دوباره تلاش کن."
                        "provider_unavailable" -> "سرویس‌های ساخت بازی فعلاً پاسخ‌گو نیستند؛ هیچ کردیتی کسر نشده است. کمی بعد دوباره تلاش کن."
                        "game_generation_failed" -> "ساخت بازی موقتاً با خطا روبه‌رو شد؛ دوباره تلاش کن."
                        "project_save_failed", "project_version_save_failed" -> "بازی تولید شد اما ذخیره‌ی نسخه انجام نشد؛ دوباره تلاش کن."
                        else -> "درخواست به سرور انجام نشد ($code)."
                    }
                    return@withContext JuniorApiResult(error = message)
                }
                if (json == null) return@withContext JuniorApiResult(error = "پاسخ سرور قابل خواندن نبود.")
                JuniorApiResult(data = parse(json))
            }
        } catch (_: IOException) {
            JuniorApiResult(error = "ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کن.")
        } catch (_: Exception) {
            JuniorApiResult(error = "در پردازش پاسخ سرور مشکلی پیش آمد.")
        }
    }
}

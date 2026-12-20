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
    private val client = OkHttpClient.Builder().callTimeout(25, TimeUnit.SECONDS).build()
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
                    val code = json?.optString("error")?.takeIf { it.isNotBlank() } ?: "request_failed"
                    val message = when (code) {
                        "guardian_approval_required" -> "برای دیدن محتوای حساب، تأیید سرپرست لازم است."
                        "verified_email_required" -> "ابتدا ایمیل حسابت را تأیید کن و دوباره وارد شو."
                        "invalid_reflection" -> "توضیح مأموریت باید بین ۱ تا ۱۰۰۰ نویسه باشد."
                        "personal_contact_details_not_allowed" -> "ایمیل، شماره تلفن یا اطلاعات تماس را از نوشته حذف کن."
                        "daily_post_limit" -> "سقف ارسال نوشته برای امروز تکمیل شده است."
                        "invalid_post_payload" -> "متن یا دسته‌بندی نوشته معتبر نیست."
                        "mission_submission_failed" -> "ثبت مأموریت انجام نشد؛ دوباره تلاش کن."
                        "feed_unavailable" -> "دریافت نوشته‌های تأییدشده موقتاً ممکن نیست."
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

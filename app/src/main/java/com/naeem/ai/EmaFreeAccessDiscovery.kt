package com.naeem.ai

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class EmaFreeModel(
    val id: String,
    val name: String,
    val provider: String
)

data class EmaFreeAccessState(
    val models: List<EmaFreeModel> = emptyList(),
    val checkedAt: Long = 0L,
    val loading: Boolean = false,
    val message: String = "هنوز بررسی نشده"
)

/**
 * Reads public provider catalog metadata only. It never sends user prompts,
 * account credentials, or private content to discovery sources.
 */
object EmaFreeAccessDiscovery {
    private const val PREFS = "ema_free_access_discovery_v1"
    private const val KEY_MODELS = "openrouter_free_models"
    private const val KEY_CHECKED = "checked_at"
    private const val ENDPOINT = "https://openrouter.ai/api/v1/models"

    private val lock = Mutex()
    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(18, TimeUnit.SECONDS)
        .callTimeout(22, TimeUnit.SECONDS)
        .build()
    private val mutableState = MutableStateFlow(EmaFreeAccessState())
    val state: StateFlow<EmaFreeAccessState> = mutableState

    fun restore(context: Context) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_MODELS, "[]") ?: "[]"
        val models = runCatching {
            val array = org.json.JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                val item = array.optJSONObject(index) ?: return@mapNotNull null
                val id = item.optString("id")
                if (id.isBlank()) null else EmaFreeModel(
                    id = id,
                    name = item.optString("name", id),
                    provider = item.optString("provider", id.substringBefore('/'))
                )
            }
        }.getOrDefault(emptyList())
        val checked = prefs.getLong(KEY_CHECKED, 0L)
        mutableState.value = EmaFreeAccessState(
            models = models,
            checkedAt = checked,
            loading = false,
            message = if (checked > 0L) "آخرین فهرست ذخیره‌شده آماده است؛ در حال بررسی تازه‌ترین وضعیت…" else "در انتظار اولین بررسی"
        )
    }

    suspend fun refresh(context: Context) = lock.withLock {
        val app = context.applicationContext
        restore(app)
        val lastCheck = mutableState.value.checkedAt
        if (lastCheck > 0L && System.currentTimeMillis() - lastCheck < TimeUnit.DAYS.toMillis(1)) {
            mutableState.value = mutableState.value.copy(
                loading = false,
                message = "فهرست امروز به‌روز است؛ بررسی بعدی حداکثر تا ۲۴ ساعت آینده انجام می‌شود."
            )
            return@withLock
        }
        mutableState.value = mutableState.value.copy(loading = true, message = "در حال بررسی مدل‌های رایگان فعال…")
        val result = withContext(Dispatchers.IO) {
            runCatching {
                val request = Request.Builder()
                    .url(ENDPOINT)
                    .header("Accept", "application/json")
                    .header("User-Agent", "EMA-Android-FreeAccessDiscovery/1.0")
                    .get()
                    .build()
                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) error("HTTP ${response.code}")
                    val array = JSONObject(body).optJSONArray("data") ?: error("فهرست مدل‌ها دریافت نشد")
                    val found = ArrayList<EmaFreeModel>()
                    for (i in 0 until array.length()) {
                        val item = array.optJSONObject(i) ?: continue
                        val pricing = item.optJSONObject("pricing") ?: continue
                        val input = pricing.optString("prompt", "")
                        val output = pricing.optString("completion", "")
                        val requestPrice = pricing.optString("request", "0")
                        val isFree = input.toDoubleOrNull() == 0.0 &&
                            output.toDoubleOrNull() == 0.0 &&
                            (requestPrice.isBlank() || requestPrice.toDoubleOrNull() == 0.0)
                        if (!isFree) continue
                        val id = item.optString("id")
                        if (id.isBlank()) continue
                        val name = item.optString("name").ifBlank { id }
                        found.add(EmaFreeModel(id, name, id.substringBefore('/')))
                    }
                    found.distinctBy { it.id }.sortedBy { it.name.lowercase() }.take(12)
                }
            }
        }
        val checkedAt = System.currentTimeMillis()
        result.onSuccess { models ->
            models.forEach { model ->
                EmaCapabilityInstaller.registerDiscovered(
                    app, "openrouter:${model.id}", model.name, "model",
                    "https://openrouter.ai/models/${model.id}",
                    "مدل رایگان شناسایی‌شده از کاتالوگ عمومی OpenRouter"
                )
            }
            val array = org.json.JSONArray()
            models.forEach { model ->
                array.put(JSONObject().put("id", model.id).put("name", model.name).put("provider", model.provider))
            }
            app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY_MODELS, array.toString())
                .putLong(KEY_CHECKED, checkedAt)
                .apply()
            mutableState.value = EmaFreeAccessState(
                models = models,
                checkedAt = checkedAt,
                loading = false,
                message = if (models.isEmpty()) "در بررسی فعلی، مدل رایگان قابل استفاده‌ای اعلام نشد." else "${models.size} مدل با قیمت ورودی و خروجی صفر پیدا شد."
            )
        }.onFailure { failure ->
            val cached = mutableState.value
            mutableState.value = cached.copy(
                loading = false,
                message = if (cached.models.isNotEmpty())
                    "اتصال برقرار نشد؛ فهرست قبلی نمایش داده می‌شود. ${failure.message ?: ""}"
                else "بررسی آنلاین ناموفق بود؛ بعداً دوباره تلاش کن."
            )
        }
    }

    fun formatCheckedAt(timestamp: Long): String {
        if (timestamp <= 0L) return "هنوز بررسی نشده"
        return java.text.SimpleDateFormat("yyyy/MM/dd  HH:mm", java.util.Locale("fa")).format(java.util.Date(timestamp))
    }
}

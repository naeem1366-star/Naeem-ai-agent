package com.naeem.ai

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * Safe capability installation registry.
 *
 * Discovery is never treated as installation. Only reviewed adapters may be activated.
 * Registry metadata is declarative; this class never downloads or executes third-party code.
 * A capability is READY only after a provider-specific verifier has succeeded.
 */
enum class EmaCapabilityState {
    DISCOVERED, VALIDATING, REVIEW_REQUIRED, AUTH_REQUIRED, VERIFYING,
    READY, FAILED, REAUTH_REQUIRED, DISABLED
}

data class EmaCapabilityRecord(
    val id: String,
    val name: String,
    val kind: String,
    val source: String,
    val state: EmaCapabilityState,
    val adapterId: String = "",
    val endpoint: String = "",
    val description: String = "",
    val updatedAt: Long = System.currentTimeMillis(),
    val diagnostic: String = ""
)

object EmaCapabilityInstaller {
    private const val PREFS = "ema_capability_installer_v1"
    private const val KEY_RECORDS = "capability_records"

    // Adapter IDs are code-owned and reviewed. Registry entries cannot add executable adapters.
    private val reviewedAdapters = setOf(
        "ema.openrouter.models",
        "ema.higgsfield.mcp"
    )

    fun records(context: Context): List<EmaCapabilityRecord> {
        val raw = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_RECORDS, "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { i ->
                val o = array.optJSONObject(i) ?: return@mapNotNull null
                val id = o.optString("id")
                val state = runCatching { EmaCapabilityState.valueOf(o.optString("state")) }.getOrNull()
                if (id.isBlank() || state == null) null else EmaCapabilityRecord(
                    id = id,
                    name = o.optString("name"),
                    kind = o.optString("kind"),
                    source = o.optString("source"),
                    state = state,
                    adapterId = o.optString("adapterId"),
                    endpoint = o.optString("endpoint"),
                    description = o.optString("description"),
                    updatedAt = o.optLong("updatedAt"),
                    diagnostic = o.optString("diagnostic")
                )
            }
        }.getOrDefault(emptyList())
    }

    private fun save(context: Context, record: EmaCapabilityRecord) {
        val app = context.applicationContext
        val all = records(app).associateBy { it.id }.toMutableMap()
        all[record.id] = record
        val array = JSONArray()
        all.values.sortedBy { it.name.lowercase() }.forEach { r ->
            array.put(JSONObject()
                .put("id", r.id).put("name", r.name).put("kind", r.kind)
                .put("source", r.source).put("state", r.state.name)
                .put("adapterId", r.adapterId).put("endpoint", r.endpoint)
                .put("description", r.description).put("updatedAt", r.updatedAt)
                .put("diagnostic", r.diagnostic))
        }
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_RECORDS, array.toString()).apply()
    }

    /** Register a discovered candidate only. No connection or code execution occurs here. */
    fun registerDiscovered(
        context: Context,
        id: String,
        name: String,
        kind: String,
        source: String,
        description: String = "",
        endpoint: String = ""
    ): EmaCapabilityRecord {
        require(id.isNotBlank() && name.isNotBlank())
        require(kind == "model" || kind == "connector" || kind == "tool")
        val record = EmaCapabilityRecord(
            id = id.take(240), name = name.take(160), kind = kind,
            source = source.take(500), state = EmaCapabilityState.DISCOVERED,
            endpoint = endpoint.take(1000), description = description.take(500)
        )
        save(context, record)
        return record
    }

    /**
     * Move a candidate through the safe install lifecycle. The adapter verifier is supplied
     * by EMA code, never by a remote registry. Unknown adapters remain REVIEW_REQUIRED.
     */
    suspend fun prepare(
        context: Context,
        id: String,
        adapterId: String,
        requiresUserAuth: Boolean,
        verifier: (suspend (EmaCapabilityRecord) -> Boolean)? = null
    ): EmaCapabilityRecord = withContext(Dispatchers.IO) {
        val current = records(context).firstOrNull { it.id == id }
            ?: throw IllegalArgumentException("قابلیت کشف‌شده پیدا نشد.")
        val validating = current.copy(state = EmaCapabilityState.VALIDATING, diagnostic = "")
        save(context, validating)

        if (adapterId !in reviewedAdapters) {
            return@withContext current.copy(
                state = EmaCapabilityState.REVIEW_REQUIRED,
                adapterId = adapterId,
                diagnostic = "برای این سرویس هنوز آداپتور رسمی و بررسی‌شده در ایما وجود ندارد."
            ).also { save(context, it) }
        }

        val bound = validating.copy(adapterId = adapterId)
        if (requiresUserAuth) {
            return@withContext bound.copy(
                state = EmaCapabilityState.AUTH_REQUIRED,
                diagnostic = "اتصال رسمی حساب کاربر و تأیید مجوزها لازم است."
            ).also { save(context, it) }
        }

        val verifying = bound.copy(state = EmaCapabilityState.VERIFYING)
        save(context, verifying)
        val verified = runCatching { verifier?.invoke(verifying) == true }.getOrDefault(false)
        val final = if (verified) verifying.copy(
            state = EmaCapabilityState.READY,
            diagnostic = "آماده استفاده؛ بررسی اتصال با موفقیت انجام شد."
        ) else verifying.copy(
            state = EmaCapabilityState.FAILED,
            diagnostic = "بررسی اتصال ناموفق بود؛ قابلیت برای چت و ایجنت‌ها فعال نشد."
        )
        save(context, final)
        final
    }

    fun setState(
        context: Context,
        id: String,
        state: EmaCapabilityState,
        diagnostic: String = ""
    ): EmaCapabilityRecord? {
        val current = records(context).firstOrNull { it.id == id } ?: return null
        // Never allow callers to mark a candidate READY without the verification pipeline.
        if (state == EmaCapabilityState.READY && current.state != EmaCapabilityState.VERIFYING) return current
        return current.copy(state = state, diagnostic = diagnostic.take(600), updatedAt = System.currentTimeMillis())
            .also { save(context, it) }
    }

    fun disable(context: Context, id: String): EmaCapabilityRecord? =
        setState(context, id, EmaCapabilityState.DISABLED, "به درخواست کاربر غیرفعال شد.")

    fun isReady(context: Context, id: String): Boolean =
        records(context).any { it.id == id && it.state == EmaCapabilityState.READY }
}

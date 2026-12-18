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
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

data class EmaDiscoveredMcpServer(
    val id: String,
    val description: String
)

data class EmaMcpRegistryState(
    val servers: List<EmaDiscoveredMcpServer> = emptyList(),
    val checkedAt: Long = 0L,
    val loading: Boolean = false,
    val message: String = "هنوز بررسی نشده"
)

/**
 * Daily read-only discovery from the official MCP Registry.
 * Registry entries are suggestions only: they are never auto-installed or trusted
 * as executable code. A connector must pass EMA compatibility/security review
 * and implement its own authorized account connection before it can be used.
 */
object EmaMcpRegistryDiscovery {
    private const val PREFS = "ema_mcp_registry_discovery_v1"
    private const val KEY_SERVERS = "servers"
    private const val KEY_CHECKED = "checked_at"
    private const val ENDPOINT = "https://registry.modelcontextprotocol.io/v0.1/servers"
    private val lock = Mutex()
    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(25, TimeUnit.SECONDS)
        .build()
    private val mutableState = MutableStateFlow(EmaMcpRegistryState())
    val state: StateFlow<EmaMcpRegistryState> = mutableState

    fun restore(context: Context) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_SERVERS, "[]") ?: "[]"
        val servers = runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { i ->
                val item = array.optJSONObject(i) ?: return@mapNotNull null
                val id = item.optString("id")
                if (id.isBlank()) null else EmaDiscoveredMcpServer(id, item.optString("description"))
            }
        }.getOrDefault(emptyList())
        val checked = prefs.getLong(KEY_CHECKED, 0L)
        mutableState.value = EmaMcpRegistryState(
            servers = servers,
            checkedAt = checked,
            message = if (checked > 0L) "فهرست آخرین بررسی آماده است." else "در انتظار اولین بررسی"
        )
    }

    suspend fun refresh(context: Context) = lock.withLock {
        val app = context.applicationContext
        restore(app)
        val lastCheck = mutableState.value.checkedAt
        if (lastCheck > 0L && System.currentTimeMillis() - lastCheck < TimeUnit.DAYS.toMillis(1)) {
            mutableState.value = mutableState.value.copy(
                loading = false,
                message = "فهرست ابزارها امروز بررسی شده است."
            )
            return@withLock
        }
        mutableState.value = mutableState.value.copy(loading = true, message = "در حال جست‌وجوی ابزارهای تازه…")
        val result = withContext(Dispatchers.IO) {
            runCatching {
                val since = if (lastCheck > 0L) lastCheck - TimeUnit.HOURS.toMillis(2)
                    else System.currentTimeMillis() - TimeUnit.DAYS.toMillis(7)
                val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }.format(Date(since))
                val url = "$ENDPOINT?limit=100&updated_since=$timestamp"
                val request = Request.Builder().url(url).header("Accept", "application/json")
                    .header("User-Agent", "EMA-Android-PluginDiscovery/1.0").get().build()
                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) error("HTTP ${response.code}")
                    val array = JSONObject(body).optJSONArray("servers") ?: error("فهرست ابزارها دریافت نشد")
                    val found = LinkedHashMap<String, EmaDiscoveredMcpServer>()
                    for (i in 0 until array.length()) {
                        val item = array.optJSONObject(i) ?: continue
                        val server = item.optJSONObject("server") ?: continue
                        val meta = item.optJSONObject("_meta")
                        val official = meta?.optJSONObject("io.modelcontextprotocol.registry/official")
                        if (official != null && official.optString("status").equals("deleted", true)) continue
                        val id = server.optString("name")
                        if (id.isBlank()) continue
                        val description = server.optString("description").trim().take(240)
                        found[id] = EmaDiscoveredMcpServer(id, description)
                    }
                    found.values.take(30)
                }
            }
        }
        val checkedAt = System.currentTimeMillis()
        result.onSuccess { servers ->
            servers.forEach { server ->
                EmaCapabilityInstaller.registerDiscovered(
                    app, "mcp:${server.id}", server.id, "connector",
                    "https://registry.modelcontextprotocol.io/",
                    server.description
                )
            }
            val array = JSONArray()
            servers.forEach { array.put(JSONObject().put("id", it.id).put("description", it.description)) }
            app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY_SERVERS, array.toString())
                .putLong(KEY_CHECKED, checkedAt)
                .apply()
            mutableState.value = EmaMcpRegistryState(
                servers = servers,
                checkedAt = checkedAt,
                loading = false,
                message = if (servers.isEmpty()) "ابزار تازه‌ای در بازه بررسی پیدا نشد." else "${servers.size} ابزار تازه برای بررسی پیدا شد."
            )
        }.onFailure { failure ->
            mutableState.value = mutableState.value.copy(
                loading = false,
                message = if (mutableState.value.servers.isNotEmpty())
                    "اتصال برقرار نشد؛ فهرست قبلی حفظ شد."
                else "جست‌وجوی ابزارهای تازه فعلاً ممکن نشد."
            )
        }
    }

    fun formatCheckedAt(timestamp: Long): String {
        if (timestamp <= 0L) return "هنوز بررسی نشده"
        return SimpleDateFormat("yyyy/MM/dd  HH:mm", Locale("fa")).format(Date(timestamp))
    }
}

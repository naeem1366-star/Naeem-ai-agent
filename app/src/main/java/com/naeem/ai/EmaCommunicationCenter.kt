package com.naeem.ai

import androidx.compose.foundation.layout.*
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit
import org.json.JSONObject

@Composable
fun EmaCommunicationCenter(accessToken: String, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val http = remember { OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(20, TimeUnit.SECONDS).build() }
    var busy by remember { mutableStateOf(false) }
    var connected by remember { mutableStateOf(false) }
    var botUsername by remember { mutableStateOf("") }
    var aiReady by remember { mutableStateOf(false) }
    var accountLinked by remember { mutableStateOf(false) }
    var adminLinked by remember { mutableStateOf(false) }
    var adminChatConfigured by remember { mutableStateOf(false) }
    var webhookStatus by remember { mutableStateOf("not_configured") }
    var linkCode by remember { mutableStateOf("") }
    var inbox by remember { mutableStateOf(emptyList<String>()) }
    var message by remember { mutableStateOf("در حال بررسی وضعیت اتصال…") }

    suspend fun request(path: String, post: Boolean): JSONObject = withContext(Dispatchers.IO) {
        val builder = Request.Builder()
            .url(EmaSupabaseConfig.URL.trimEnd('/') + "/functions/v1/ema-telegram/" + path)
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
        if (post) builder.post(ByteArray(0).toRequestBody(null)) else builder.get()
        http.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val data = runCatching { JSONObject(raw) }.getOrElse { JSONObject().put("message", raw.take(200)) }
            if (!response.isSuccessful) throw IllegalStateException(
                data.optString("message").ifBlank { data.optString("error").ifBlank { "خطای سرور: HTTP ${response.code}" } }
            )
            data
        }
    }

    fun refresh() {
        if (accessToken.isBlank()) { message = "ابتدا وارد حساب ایما شو."; return }
        scope.launch {
            busy = true
            try {
                val data = request("status", false)
                connected = data.optBoolean("connected")
                botUsername = data.optJSONObject("bot")?.optString("username").orEmpty()
                aiReady = data.optString("ai") == "configured"
                accountLinked = data.optBoolean("accountLinked")
                adminLinked = data.optBoolean("adminLinked")
                adminChatConfigured = data.optBoolean("adminChatConfigured")
                webhookStatus = data.optString("webhook", "not_configured")
                val rows = data.optJSONArray("messages") ?: org.json.JSONArray()
                inbox = (0 until rows.length()).mapNotNull { i -> rows.optJSONObject(i)?.let { row ->
                    val sender = row.optString("sender_name").ifBlank { "مخاطب تلگرام" }
                    val direction = if (row.optString("direction") == "outbound") "ایما" else sender
                    val body = row.optString("text_body").take(260)
                    if (body.isBlank()) null else "$direction: $body"
                } }
                message = when { !connected -> "ربات هنوز در تنظیمات ایما فعال نشده است."; webhookStatus == "active" -> "ربات و وب‌هوک تلگرام فعال هستند."; webhookStatus == "different_url" -> "وب‌هوک به نشانی دیگری اشاره می‌کند؛ اتصال را نوسازی کن."; webhookStatus == "check_failed" -> "تنظیم ربات ثبت شده، اما بررسی مستقیم وب‌هوک انجام نشد."; else -> "ربات ثبت شده، اما وب‌هوک هنوز فعال نیست؛ اتصال را نوسازی کن." }
            } catch (e: Exception) { message = e.message ?: "بررسی اتصال تلگرام ناموفق بود." }
            finally { busy = false }
        }
    }

    LaunchedEffect(accessToken) { refresh() }

    Surface(Modifier.fillMaxSize(), color = Color(0xFF101722)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("اتصال ربات به ایما", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                    Text("مرکز ارتباطات تلگرام", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = onClose) { Text("بستن", color = Color(0xFFE7C77B)) }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635)), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Telegram Bot API", color = Color.White, style = MaterialTheme.typography.titleMedium)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Surface(color = if (connected) Color(0xFF1B5948) else Color(0xFF4A3A28), shape = RoundedCornerShape(50)) {
                            Text(if (connected) "متصل" else "متصل نیست", color = Color.White, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                        }
                        if (botUsername.isNotBlank()) Text("  @$botUsername", color = Color(0xFFADB8C8))
                    }
                    Text(message, color = if (connected && webhookStatus == "active") Color(0xFF9AD9C2) else Color(0xFFFFC98A), style = MaterialTheme.typography.bodyMedium)
                    Text(if (!accountLinked) "حساب ایما: هنوز به تلگرام وصل نشده" else if (adminLinked && adminChatConfigured) "حساب مدیر متصل است؛ اعلان رسید آماده است" else if (adminLinked) "حساب مدیر متصل است؛ مقصد اعلان ثبت نشده" else "حساب تلگرام متصل است", color = if (adminLinked && adminChatConfigured) Color(0xFF9AD9C2) else Color(0xFFFFC98A), style = MaterialTheme.typography.bodySmall)
                    if (connected) Text(
                        if (aiReady) "پاسخ‌گویی هوشمند سرور آماده است." else "اتصال برقرار است؛ کلید مدل هوشمند سرور هنوز تنظیم نشده است.",
                        color = if (aiReady) Color(0xFF9AD9C2) else Color(0xFFFFC98A),
                        style = MaterialTheme.typography.bodySmall
                    )
                    Button(onClick = {
                        scope.launch {
                            busy = true
                            message = "در حال اتصال ربات و ثبت وب‌هوک امن…"
                            try {
                                val setupData = request("setup", true)
                                connected = setupData.optBoolean("connected")
                                botUsername = setupData.optJSONObject("bot")?.optString("username").orEmpty()
                                aiReady = setupData.optString("ai") == "configured"
                                val data = request("status", false)
                                accountLinked = data.optBoolean("accountLinked")
                                adminLinked = data.optBoolean("adminLinked")
                                adminChatConfigured = data.optBoolean("adminChatConfigured")
                                webhookStatus = data.optString("webhook", "not_configured")
                                val rows = data.optJSONArray("messages") ?: org.json.JSONArray()
                                inbox = (0 until rows.length()).mapNotNull { i -> rows.optJSONObject(i)?.let { row ->
                                    val sender = row.optString("sender_name").ifBlank { "مخاطب تلگرام" }
                                    val direction = if (row.optString("direction") == "outbound") "ایما" else sender
                                    val body = row.optString("text_body").take(260)
                                    if (body.isBlank()) null else "$direction: $body"
                                } }
                                message = if (connected && webhookStatus == "active") "ربات و وب‌هوک با موفقیت فعال شدند." else "تنظیم ربات انجام شد؛ وضعیت وب‌هوک را بررسی کن."
                            } catch (e: Exception) { message = e.message ?: "اتصال ربات ناموفق بود." }
                            finally { busy = false }
                        }
                    }, enabled = !busy && accessToken.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                        if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                        else Text(if (connected) "بررسی و نوسازی اتصال" else "اتصال ربات تلگرام")
                    }
                    OutlinedButton(onClick = { refresh() }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("بررسی وضعیت اتصال و حساب مدیر") }
                    OutlinedButton(onClick = { val target = if (botUsername.isNotBlank()) "https://t.me/" + botUsername else "https://t.me/EMA_AI_Assistant_Bot"; context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target))) }, modifier = Modifier.fillMaxWidth()) { Text("باز کردن ربات تلگرام ایما") }
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                busy = true
                                linkCode = ""
                                try {
                                    val result = withContext(Dispatchers.IO) {
                                        val request = Request.Builder()
                                            .url(BuildConfig.CHAT_GATEWAY_URL.trimEnd('/') + "/v1/billing/telegram-link-code")
                                            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                                            .header("Authorization", "Bearer " + accessToken)
                                            .header("Content-Type", "application/json")
                                            .post(ByteArray(0).toRequestBody(null))
                                            .build()
                                        http.newCall(request).execute().use { response ->
                                            val raw = response.body?.string().orEmpty()
                                            val data = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
                                            if (!response.isSuccessful) throw IllegalStateException(data.optJSONObject("error")?.optString("message") ?: data.optString("message").ifBlank { "ساخت کد اتصال ناموفق بود." })
                                            data
                                        }
                                    }
                                    linkCode = result.optString("code")
                                } catch (e: Exception) {
                                    message = e.message ?: "ساخت کد اتصال ناموفق بود."
                                } finally { busy = false }
                            }
                        },
                        enabled = !busy && accessToken.isNotBlank(),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("دریافت کد اتصال حساب تلگرام") }
                    if (linkCode.isNotBlank()) {
                        Surface(color = Color(0xFF243448), shape = RoundedCornerShape(12.dp)) {
                            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("این کد را در گفت‌وگوی خصوصی ربات بفرست:", color = Color.White, style = MaterialTheme.typography.bodySmall)
                                Text("/link $linkCode", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                                Text("اعتبار کد: ۱۰ دقیقه", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                                Text("این دستور را در گفت‌وگوی خصوصی ربات بفرست؛ سپس به ایما برگرد و وضعیت را تازه‌سازی کن.", color = Color(0xFFD8E0EA), style = MaterialTheme.typography.bodySmall)
                                OutlinedButton(onClick = { val target = if (botUsername.isNotBlank()) "https://t.me/" + botUsername else "https://t.me/EMA_AI_Assistant_Bot"; context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target))) }, modifier = Modifier.fillMaxWidth()) { Text("رفتن به ربات و ارسال کد") }
                            }
                        }
                    }
                }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635)), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("پیام‌های اخیر تلگرام", color = Color.White, style = MaterialTheme.typography.titleMedium)
                    if (inbox.isEmpty()) {
                        Text("هنوز پیامی از طریق ربات دریافت نشده است.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                    } else {
                        inbox.take(12).forEach { item ->
                            Text(item, color = Color(0xFFD8E0EA), style = MaterialTheme.typography.bodySmall)
                            HorizontalDivider(color = Color(0x224C617A))
                        }
                    }
                }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635)), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("نحوهٔ کار", color = Color.White, style = MaterialTheme.typography.titleMedium)
                    Text("• پیام‌های خصوصی کاربران به ربات در سرور ایما دریافت و ثبت می‌شوند.", color = Color(0xFFADB8C8))
                    Text("• پاسخ‌ها از سمت سرور ارسال می‌شوند؛ توکن ربات داخل برنامهٔ اندروید ذخیره نمی‌شود.", color = Color(0xFFADB8C8))
                    Text("• موضوعات حساس مثل پرداخت و شکایت به پشتیبان انسانی ارجاع می‌شوند.", color = Color(0xFFADB8C8))
                    Text("• بعد از ارسال /link کد، همین صفحه را تازه‌سازی کن تا اتصال مدیر و اعلان رسید تأیید شود.", color = Color(0xFFADB8C8))
                    Text("• برای فعال شدن پاسخ هوشمند، کلید مدل باید در Secrets سرور تنظیم شده باشد.", color = Color(0xFFADB8C8))
                }
            }
        }
    }
}

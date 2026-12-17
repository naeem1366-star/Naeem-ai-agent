package com.naeem.ai

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import android.graphics.drawable.PictureDrawable
import android.widget.ImageView
import com.caverock.androidsvg.SVG
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

private data class EmaChannelMessageUi(
    val provider: String, val sender: String, val direction: String,
    val body: String, val status: String, val receivedAt: String
)

@Composable
fun EmaCommunicationCenter(accessToken: String, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    val http = remember { OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(20, TimeUnit.SECONDS).build() }
    val jsonType = remember { "application/json; charset=utf-8".toMediaType() }
    var loading by remember { mutableStateOf(true) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var whatsappConnected by remember { mutableStateOf(false) }
    var instagramConnected by remember { mutableStateOf(false) }
    var whatsappEnabled by remember { mutableStateOf(false) }
    var instagramEnabled by remember { mutableStateOf(false) }
    var autoReply by remember { mutableStateOf(false) }
    var mode by remember { mutableStateOf("review") }
    var businessName by remember { mutableStateOf("Jstyle") }
    var disclosure by remember { mutableStateOf("سلام، من ایما هستم؛ دستیار هوشمند این حساب.") }
    var businessContext by remember { mutableStateOf("") }
    var messages by remember { mutableStateOf(emptyList<EmaChannelMessageUi>()) }

    suspend fun api(method: String, payload: JSONObject? = null): JSONObject = withContext(Dispatchers.IO) {
        val builder = Request.Builder()
            .url(EmaSupabaseConfig.URL + "/functions/v1/ema-channel-api/settings")
            .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization", "Bearer " + accessToken)
            .header("Accept", "application/json")
        if (method == "GET") builder.get() else builder.patch(
            (payload ?: JSONObject()).toString().toRequestBody(jsonType)
        ).header("Content-Type", "application/json")
        http.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) throw IllegalStateException("HTTP ${response.code}: " + raw.take(180))
            JSONObject(raw)
        }
    }

    fun load() {
        scope.launch {
            loading = true; error = ""
            try {
                val data = api("GET")
                val settings = data.optJSONObject("settings")
                if (settings != null) {
                    whatsappEnabled = settings.optBoolean("whatsapp_enabled")
                    instagramEnabled = settings.optBoolean("instagram_enabled")
                    autoReply = settings.optBoolean("auto_reply_enabled")
                    mode = settings.optString("auto_reply_mode", "review")
                    businessName = settings.optString("business_name", "Jstyle")
                    disclosure = settings.optString("assistant_disclosure", disclosure)
                    businessContext = settings.optString("business_context", "")
                }
                val accounts = data.optJSONArray("accounts") ?: JSONArray()
                whatsappConnected = false; instagramConnected = false
                for (i in 0 until accounts.length()) {
                    val account = accounts.optJSONObject(i) ?: continue
                    if (!account.optBoolean("enabled")) continue
                    when (account.optString("provider")) {
                        "whatsapp" -> whatsappConnected = true
                        "instagram" -> instagramConnected = true
                    }
                }
                val rows = data.optJSONArray("messages") ?: JSONArray()
                messages = (0 until rows.length()).mapNotNull { i ->
                    rows.optJSONObject(i)?.let { row ->
                        EmaChannelMessageUi(
                            row.optString("provider"), row.optString("sender_id"),
                            row.optString("direction"), row.optString("text_body"),
                            row.optString("status"), row.optString("received_at")
                        )
                    }
                }
            } catch (e: Exception) {
                error = e.message ?: "دریافت اطلاعات مرکز ارتباطات ناموفق بود."
            } finally { loading = false }
        }
    }

    LaunchedEffect(accessToken) { if (accessToken.isNotBlank()) load() else { loading = false; error = "برای استفاده از مرکز ارتباطات ابتدا وارد حساب ایما شو." } }

    Surface(Modifier.fillMaxSize(), color = Color(0xFF101722)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("مرکز ارتباطات ایما", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                    Text("مدیریت پیام‌های واتساپ و اینستاگرام", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = onClose) { Text("بستن", color = Color(0xFFE7C77B)) }
            }
            if (loading) {
                Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Color(0xFFE7C77B)) }
            } else {
                if (error.isNotBlank()) Text(error, color = Color(0xFFFF9C9C), style = MaterialTheme.typography.bodySmall)
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("وضعیت اتصال حساب‌ها", color = Color.White, style = MaterialTheme.typography.titleMedium)
                        ChannelStatusRow("WhatsApp Business", whatsappConnected, whatsappEnabled)
                        HorizontalDivider(color = Color(0x334C617A))
                        ChannelStatusRow("Instagram Professional", instagramConnected, instagramEnabled)
                        Text("اتصال حساب‌های Meta هنوز نیازمند مجوز OAuth صاحب حساب و تنظیم برنامه Meta است. هیچ حسابی بدون تأیید تو متصل یا تغییر داده نمی‌شود.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                    }
                }
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("هویت و اطلاعات کسب‌وکار", color = Color.White, style = MaterialTheme.typography.titleMedium)
                        OutlinedTextField(value = businessName, onValueChange = { businessName = it }, label = { Text("نام کسب‌وکار") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                        OutlinedTextField(value = disclosure, onValueChange = { disclosure = it }, label = { Text("معرفی ایما به مخاطب") }, modifier = Modifier.fillMaxWidth(), minLines = 2)
                        OutlinedTextField(value = businessContext, onValueChange = { businessContext = it }, label = { Text("اطلاعات معتبر محصولات، قیمت‌ها، ارسال و قوانین") }, modifier = Modifier.fillMaxWidth(), minLines = 4)
                    }
                }
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("کنترل پاسخ‌گویی", color = Color.White, style = MaterialTheme.typography.titleMedium)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("دریافت پیام واتساپ", color = Color.White)
                                Text("پس از اتصال رسمی حساب", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                            }
                            Switch(checked = whatsappEnabled, onCheckedChange = { whatsappEnabled = it }, enabled = whatsappConnected)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("دریافت پیام اینستاگرام", color = Color.White)
                                Text("پس از اتصال رسمی حساب", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                            }
                            Switch(checked = instagramEnabled, onCheckedChange = { instagramEnabled = it }, enabled = instagramConnected)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("پاسخ‌گویی خودکار", color = Color.White)
                                Text("فقط برای موضوعات مجاز و کم‌خطر", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                            }
                            Switch(checked = autoReply, onCheckedChange = { autoReply = it }, enabled = (whatsappConnected || instagramConnected) && mode == "safe_auto")
                        }
                        Text("حالت پاسخ‌گویی", color = Color.White)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(selected = mode == "off", onClick = { mode = "off"; autoReply = false }, label = { Text("خاموش") })
                            FilterChip(selected = mode == "review", onClick = { mode = "review"; autoReply = false }, label = { Text("تأیید دستی") })
                            FilterChip(selected = mode == "safe_auto", onClick = { mode = "safe_auto" }, enabled = whatsappConnected || instagramConnected, label = { Text("خودکار امن") })
                        }
                        Text("شکایت، پرداخت، مرجوعی و اطلاعات حساس باید به خودت ارجاع شوند.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                        Button(onClick = {
                            scope.launch {
                                saving = true; error = ""; notice = ""
                                try {
                                    val payload = JSONObject()
                                        .put("whatsapp_enabled", whatsappEnabled)
                                        .put("instagram_enabled", instagramEnabled)
                                        .put("auto_reply_enabled", autoReply && mode == "safe_auto")
                                        .put("auto_reply_mode", mode)
                                        .put("business_name", businessName)
                                        .put("assistant_disclosure", disclosure)
                                        .put("business_context", businessContext)
                                    api("PATCH", payload)
                                    notice = "تنظیمات با موفقیت ذخیره شد."
                                } catch (e: Exception) { error = e.message ?: "ذخیره تنظیمات انجام نشد." }
                                finally { saving = false }
                            }
                        }, modifier = Modifier.fillMaxWidth(), enabled = !saving) {
                            if (saving) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp) else Text("ذخیره تنظیمات")
                        }
                        if (notice.isNotBlank()) Text(notice, color = Color(0xFF8DD9B0), style = MaterialTheme.typography.bodySmall)
                    }
                }
                Card(Modifier.weight(1f, fill = false), colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("پیام‌های اخیر", color = Color.White, style = MaterialTheme.typography.titleMedium)
                            TextButton(onClick = { load() }) { Text("به‌روزرسانی", color = Color(0xFFE7C77B)) }
                        }
                        if (messages.isEmpty()) Text("هنوز پیامی از کانال‌های متصل دریافت نشده است.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                        else LazyColumn(Modifier.heightIn(max = 220.dp)) {
                            items(messages) { msg ->
                                Column(Modifier.fillMaxWidth().padding(vertical = 7.dp)) {
                                    Text("${if (msg.provider == "whatsapp") "WhatsApp" else "Instagram"} · ${msg.sender} · ${if (msg.direction == "inbound") "ورودی" else "خروجی"}", color = Color(0xFFE7C77B), style = MaterialTheme.typography.labelSmall)
                                    Text(msg.body.ifBlank { "پیام غیرمتنی یا پیوست" }, color = Color.White, style = MaterialTheme.typography.bodyMedium, maxLines = 3)
                                    Text(msg.receivedAt, color = Color(0xFF8794A5), style = MaterialTheme.typography.labelSmall)
                                    HorizontalDivider(color = Color(0x334C617A))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChannelStatusRow(name: String, connected: Boolean, enabled: Boolean) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        Column(Modifier.weight(1f)) {
            Text(name, color = Color.White)
            Text(if (connected) if (enabled) "متصل و فعال" else "متصل، غیرفعال" else "هنوز متصل نشده", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
        }
        AssistChip(onClick = {}, enabled = false, label = { Text(if (connected) "متصل" else "قطع") })
    }
}

@Composable
fun EmaPluginCenter(onClose: () -> Unit) {
    Surface(Modifier.fillMaxSize(), color = Color(0xFF101722)) {
        Column(
            Modifier.fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(Modifier.weight(1f)) {
                    Text("مرکز پلاگین‌های ایما", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                    Text("اتصال‌های واقعی و قابل استفاده", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = onClose) { Text("بستن", color = Color(0xFFE7C77B)) }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
                Column(
                    Modifier.fillMaxWidth().padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    Text("فهرست اتصال‌های فعال", color = Color.White, style = MaterialTheme.typography.titleMedium)
                    Text(
                        "در حال حاضر هیچ اتصال خارجی از داخل این فروشگاه به‌صورت کامل نصب و آزمایش نشده است؛ بنابراین مورد نمایشی یا دکمهٔ نصبِ غیرواقعی نشان داده نمی‌شود.",
                        color = Color(0xFFADB8C8),
                        style = MaterialTheme.typography.bodyMedium
                    )
                    HorizontalDivider(color = Color(0x334C617A))
                    Text("اتصال بعدی: Google Drive", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleSmall)
                    Text(
                        "در مرحلهٔ اول، ورود امن گوگل حفظ می‌شود؛ سپس مجوز جداگانهٔ دسترسی به فایل‌های Drive، ذخیرهٔ امن توکن و عملیات جست‌وجو و خواندن فایل‌ها پیاده‌سازی و آزمایش می‌شود. تا قبل از تکمیل این مراحل، Google Drive به‌عنوان پلاگین نصب‌شده نمایش داده نخواهد شد.",
                        color = Color(0xFFADB8C8),
                        style = MaterialTheme.typography.bodySmall
                    )
                    Text(
                        "بعد از تأیید اتصال واقعی، هر پلاگین با وضعیت اتصال، نام حساب و گزینهٔ قطع اتصال در همین فهرست ظاهر می‌شود.",
                        color = Color(0xFF91A9C6),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }
    }
}

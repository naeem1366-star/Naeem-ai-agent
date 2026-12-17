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
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val higgsfieldState by EmaMcpConnector.state.collectAsState()
    val githubState by EmaRemoteMcpConnector.githubState.collectAsState()
    val whatsappMcpState by EmaRemoteMcpConnector.whatsappState.collectAsState()
    LaunchedEffect(Unit) {
        EmaMcpConnector.refreshStatus(context)
        EmaRemoteMcpConnector.refreshStatus(context)
    }
    Surface(Modifier.fillMaxSize(), color = Color(0xFF101722)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("مرکز پلاگین‌های ایما", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                    Text("نصب، حذف و مدیریت ابزارهای متصل به ایما", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = onClose) { Text("بستن", color = Color(0xFFE7C77B)) }
            }
            Text("هر سرویس فقط پس از تکمیل اتصال رسمی و مجوزهای لازم قابل استفاده خواهد بود؛ انتخاب از فهرست به‌تنهایی به معنی اتصال حساب نیست.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
            PluginCatalogSection(
                higgsfieldState = higgsfieldState,
                githubState = githubState,
                whatsappState = whatsappMcpState,
                onConnectHiggsfield = {
                    scope.launch {
                        runCatching { EmaMcpConnector.beginHiggsfieldConnect(context) }
                            .onFailure { EmaMcpConnector.reportFailure(it.message ?: "شروع ورود Higgsfield ناموفق بود.") }
                    }
                },
                onDisconnectHiggsfield = { EmaMcpConnector.disconnectHiggsfield(context) },
                onConnectGitHub = {
                    scope.launch {
                        runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.GITHUB) }
                            .onFailure { /* StateFlow shows the exact connection error in the card. */ }
                    }
                },
                onDisconnectGitHub = { EmaRemoteMcpConnector.disconnect(context, EmaRemoteMcpProvider.GITHUB) },
                onConnectWhatsApp = {
                    scope.launch {
                        runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.WHATSAPP) }
                            .onFailure { /* StateFlow shows the exact connection error in the card. */ }
                    }
                },
                onDisconnectWhatsApp = { EmaRemoteMcpConnector.disconnect(context, EmaRemoteMcpProvider.WHATSAPP) }
            )
        }
    }
}

private fun pluginLogoFile(pluginId: String): String = when (pluginId) {
    "chatgpt" -> "openai.svg"
    "gmail" -> "gmail.svg"
    "google-drive" -> "googledrive.svg"
    "google-docs" -> "googledocs.svg"
    "google-sheets" -> "googlesheets.svg"
    "google-slides" -> "googleslides.svg"
    "youtube" -> "youtube.svg"
    "canva" -> "canva.svg"
    "github" -> "github.svg"
    "notion" -> "notion.svg"
    "slack" -> "slack.svg"
    "figma" -> "figma.svg"
    "whatsapp" -> "whatsapp.svg"
    "instagram" -> "instagram.svg"
    "meta" -> "meta.svg"
    "guitar" -> "guitar.svg"
    "hoosha" -> "hoosha.svg"
    "higgsfield" -> "higgsfield.svg"
    "claude" -> "anthropic.svg"
    else -> "$pluginId.svg"
}

@Composable
private fun RemoteMcpConnectionControls(
    state: EmaRemoteMcpState,
    connectLabel: String,
    onConnect: () -> Unit,
    onDisconnect: () -> Unit
) {
    Text(
        state.message,
        color = if (state.connected) Color(0xFF8DD9B0) else Color(0xFFFFC98B),
        style = MaterialTheme.typography.labelSmall
    )
    if (state.tools.isNotEmpty()) {
        Text(
            "ابزارهای شناسایی‌شده: " + state.tools.joinToString("، "),
            color = Color(0xFFB7C9E2),
            style = MaterialTheme.typography.labelSmall
        )
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Button(onClick = onConnect, enabled = !state.busy) {
            if (state.busy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
            else Text(if (state.connected) "اتصال مجدد" else connectLabel)
        }
        if (state.connected) {
            TextButton(onClick = onDisconnect) { Text("قطع اتصال", color = Color(0xFFFFA6A6)) }
        }
    }
    Text(
        "پس از ورود، فهرست ابزارهای رسمی سرور بررسی می‌شود؛ اتصال حساب به‌تنهایی مجوز اجرای عملیات نوشتنی نیست.",
        color = Color(0xFFADB8C8),
        style = MaterialTheme.typography.labelSmall
    )
}

@Composable
private fun PluginBrandLogo(pluginId: String, displayName: String) {
    val context = LocalContext.current
    val drawable = remember(pluginId) {
        runCatching {
            context.assets.open("provider-logos/" + pluginLogoFile(pluginId)).use { input ->
                PictureDrawable(SVG.getFromInputStream(input).renderToPicture())
            }
        }.getOrNull()
    }
    Surface(
        color = Color.White,
        shape = RoundedCornerShape(13.dp),
        modifier = Modifier.size(46.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            if (drawable != null) {
                AndroidView(
                    factory = { ImageView(it).apply { scaleType = ImageView.ScaleType.FIT_CENTER; setImageDrawable(drawable) } },
                    modifier = Modifier.size(34.dp)
                )
            } else {
                Text(displayName.take(1).uppercase(), color = Color(0xFF202938), style = MaterialTheme.typography.titleMedium)
            }
        }
    }
}

private data class EmaPluginEntry(
    val id: String,
    val name: String,
    val category: String,
    val description: String,
    val setup: String,
    val capability: String
)

@Composable
private fun PluginCatalogSection(
    higgsfieldState: EmaMcpConnectState,
    githubState: EmaRemoteMcpState,
    whatsappState: EmaRemoteMcpState,
    onConnectHiggsfield: () -> Unit,
    onDisconnectHiggsfield: () -> Unit,
    onConnectGitHub: () -> Unit,
    onDisconnectGitHub: () -> Unit,
    onConnectWhatsApp: () -> Unit,
    onDisconnectWhatsApp: () -> Unit
) {
    // Official OAuth/MCP connectors are listed separately from internal tools and web search.
    val plugins = remember {
        listOf(
            EmaPluginEntry("higgsfield", "Higgsfield", "تولید تصویر و ویدئو",
                "تولید تصویر و ویدئو، تبلیغات محصول، تغییر و بازسازی ویدئو، upscale، بررسی اعتبار و دارایی‌های حساب.",
                "MCP رسمی + ورود OAuth؛ https://mcp.higgsfield.ai/mcp؛ بدون API Key",
                "اتصال OAuth/MCP و مسیر ابزارهای تصویر و ویدئو در نسخه آزمایشی ایما پیاده‌سازی شده و باید با حساب واقعی آزمایش شود. هر تولید MCP از اعتبار حساب کم می‌کند؛ Unlimited وب‌سایت شامل MCP نیست."),
            EmaPluginEntry("gmail", "Gmail", "ایمیل و مکاتبات",
                "جست‌وجو و خلاصه ایمیل‌ها، نوشتن پیش‌نویس، پاسخ و ارسال ایمیل با تأیید کاربر.",
                "Google Workspace MCP + OAuth؛ https://gmailmcp.googleapis.com/mcp/v1",
                "اتصال رسمی موجود است؛ OAuth Client ایما و کلاینت MCP لازم است. مجوز خواندن و ارسال جداگانه و حداقلی درخواست می‌شود."),
            EmaPluginEntry("google-drive", "Google Drive", "فایل‌ها و اسناد",
                "جست‌وجو، خواندن، بارگذاری، ویرایش و مدیریت فایل‌های مجاز.",
                "Google Workspace MCP + OAuth؛ https://drivemcp.googleapis.com/mcp/v1",
                "اتصال رسمی موجود است؛ ورود گوگل به‌تنهایی مجوز Drive نیست و اتصال MCP باید تکمیل شود."),
            EmaPluginEntry("google-docs", "Google Docs", "اسناد متنی",
                "خواندن، ایجاد و ویرایش سندها و آماده‌سازی گزارش و متن.",
                "Google Workspace MCP + OAuth؛ https://docsmcp.googleapis.com/mcp/v1",
                "اتصال رسمی موجود است؛ نیازمند OAuth و ابزارهای MCP در ایما."),
            EmaPluginEntry("google-sheets", "Google Sheets", "صفحه‌گسترده",
                "خواندن و به‌روزرسانی جدول‌ها، تحلیل داده و ساخت گزارش.",
                "Google Workspace MCP + OAuth؛ https://sheetsmcp.googleapis.com/mcp/v1",
                "اتصال رسمی موجود است؛ نیازمند OAuth و ابزارهای MCP در ایما."),
            EmaPluginEntry("google-slides", "Google Slides", "ارائه و اسلاید",
                "ساخت و ویرایش ارائه‌ها و آماده‌سازی اسلاید از متن و گزارش.",
                "Google Workspace MCP + OAuth؛ https://slidesmcp.googleapis.com/mcp/v1",
                "اتصال رسمی موجود است؛ نیازمند OAuth و ابزارهای MCP در ایما."),
            EmaPluginEntry("canva", "Canva", "طراحی و تولید محتوا",
                "ساخت طرح از توضیح متنی، جست‌وجوی طرح‌ها، ویرایش، مدیریت فایل‌ها و خروجی PDF/PNG/MP4.",
                "Canva MCP + OAuth؛ https://api.canva.com/connect/v1/mcp",
                "اتصال رسمی موجود است؛ یک‌بار باید اپ Canva Developer و OAuth client ایما ثبت شود؛ کاربر با حساب خودش وارد می‌شود."),
            EmaPluginEntry("github", "GitHub", "توسعه و برنامه‌نویسی",
                "مرور مخازن، فایل‌ها، Issue و Pull Request و اجرای عملیات مجاز با تأیید.",
                "GitHub MCP رسمی + OAuth؛ https://api.githubcopilot.com/mcp/",
                "ورود OAuth و دریافت فهرست ابزارها از داخل ایما پیاده‌سازی شده؛ اجرای عملیات مخزن باید با مجوز و تأیید کاربر آزمایش شود."),
            EmaPluginEntry("whatsapp", "WhatsApp Business", "پیام‌رسانی کسب‌وکار",
                "مدیریت پیام‌های مشتریان، قالب‌ها، صندوق ورودی و ارسال پاسخ با تأیید.",
                "Meta WhatsApp Business Tools MCP + OAuth؛ https://mcp.facebook.com/whatsapp_business_tools",
                "ورود OAuth و دریافت فهرست ابزارها از داخل ایما در حال پیاده‌سازی است؛ دسترسی حساب تجاری و مجوزهای Meta باید با حساب واقعی آزمایش شود."),
            EmaPluginEntry("instagram", "Instagram Professional", "شبکه اجتماعی و مشتریان",
                "مدیریت پیام‌ها و تعاملات حساب حرفه‌ای و گردش‌کارهای مجاز Meta.",
                "Meta OAuth و Instagram Messaging API؛ حساب Professional واجد شرایط",
                "نیازمند اتصال رسمی Meta و تأیید دسترسی حساب؛ با WhatsApp یکی فرض نمی‌شود."),
            EmaPluginEntry("notion", "Notion", "دانش و یادداشت‌ها",
                "جست‌وجو در صفحات و پایگاه‌های داده، خلاصه‌سازی، ایجاد و به‌روزرسانی محتوای مجاز.",
                "Notion MCP + OAuth؛ https://mcp.notion.com/mcp",
                "سرور رسمی در دسترس است؛ اتصال OAuth و انتخاب صفحات/فضاهای مجاز باید تکمیل شود."),
            EmaPluginEntry("slack", "Slack", "تیم و همکاری",
                "جست‌وجوی پیام‌ها، خلاصه کانال‌ها، پیگیری گفتگو و ارسال پیام با تأیید.",
                "Slack MCP + OAuth؛ https://mcp.slack.com/mcp",
                "اتصال رسمی موجود است؛ مجوزهای فضای کاری و OAuth لازم است."),
            EmaPluginEntry("figma", "Figma", "طراحی رابط و نمونه‌سازی",
                "جست‌وجو و بررسی فایل‌های طراحی، استخراج اطلاعات و همکاری روی طرح‌ها.",
                "Figma MCP + OAuth؛ https://mcp.figma.com/mcp",
                "اتصال رسمی موجود است؛ دسترسی حساب و فایل‌های انتخاب‌شده باید تأیید شود."),
            EmaPluginEntry("youtube", "YouTube", "جست‌وجو و تحلیل ویدئو",
                "جست‌وجوی عمومی ویدئوها و خلاصه‌سازی محتوای قابل‌دسترسی با جست‌وجوی وب ایما.",
                "فعلاً جست‌وجوی وب عمومی؛ اتصال رسمی حساب/MCP برای این کاربرد تأیید نشده",
                "قابلیت جست‌وجوی عمومی است، نه اتصال حساب YouTube؛ آپلود یا مدیریت کانال فعال نیست."),
            EmaPluginEntry("guitar", "Guitar & Music Assistant", "موسیقی و گیتار",
                "تیونر، مترونوم، تمرین، تحلیل صوت و تشخیص آکورد در فایل‌های انتخابی کاربر.",
                "ابزار داخلی ایما؛ بدون حساب یا API خارجی برای تیونر و مترونوم",
                "قابلیت داخلی است؛ تحلیل صوت و تشخیص آکورد باید جداگانه پیاده‌سازی و آزمایش شود."),
            EmaPluginEntry("hoosha", "Hoosha", "تولید محتوای هوش مصنوعی",
                "دسترسی به امکانات تولید تصویر، ویدئو، موسیقی و گفتار هوشا.",
                "فقط در صورت ارائه MCP/OAuth رسمی و قابل استفاده برای اپ ثالث",
                "فعلاً روش اتصال رسمی مناسب برای ایما تأیید نشده؛ در وضعیت آماده اتصال قرار نمی‌گیرد.")
        )
    }
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("پلاگین‌ها و اتصال‌ها", color = Color.White, style = MaterialTheme.typography.titleMedium)
            Text(
                "لوگوی اختصاصی هر سرویس نمایش داده می‌شود. فقط وقتی ورود حساب و آزمایش ابزار موفق باشد، وضعیت «متصل» نمایش داده می‌شود؛ بعضی عملیات نوشتنی همچنان تأیید جداگانه می‌خواهند.",
                color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall
            )
            plugins.forEach { plugin ->
                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.Top) {
                    PluginBrandLogo(plugin.id, plugin.name)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(plugin.name, color = Color.White, style = MaterialTheme.typography.titleSmall)
                        Text(plugin.category, color = Color(0xFFE7C77B), style = MaterialTheme.typography.labelSmall)
                        Text(plugin.description, color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                        Text("روش اتصال: " + plugin.setup, color = Color(0xFFB7C9E2), style = MaterialTheme.typography.labelSmall)
                        Text(plugin.capability, color = Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall)
                        if (plugin.id == "github") {
                            RemoteMcpConnectionControls(
                                state = githubState,
                                connectLabel = "اتصال حساب GitHub",
                                onConnect = onConnectGitHub,
                                onDisconnect = onDisconnectGitHub
                            )
                        }
                        if (plugin.id == "whatsapp") {
                            RemoteMcpConnectionControls(
                                state = whatsappState,
                                connectLabel = "اتصال WhatsApp Business",
                                onConnect = onConnectWhatsApp,
                                onDisconnect = onDisconnectWhatsApp
                            )
                        }
                        if (plugin.id == "higgsfield") {
                            Text(
                                higgsfieldState.message,
                                color = if (higgsfieldState.connected) Color(0xFF8DD9B0) else Color(0xFFFFC98B),
                                style = MaterialTheme.typography.labelSmall
                            )
                            if (higgsfieldState.tools.isNotEmpty()) {
                                Text(
                                    "ابزارهای شناسایی‌شده: " + higgsfieldState.tools.joinToString("، "),
                                    color = Color(0xFFB7C9E2),
                                    style = MaterialTheme.typography.labelSmall
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Button(onClick = onConnectHiggsfield, enabled = !higgsfieldState.busy) {
                                    if (higgsfieldState.busy) {
                                        CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                                    } else {
                                        Text(if (higgsfieldState.connected) "اتصال مجدد" else "اتصال حساب Higgsfield")
                                    }
                                }
                                if (higgsfieldState.connected) {
                                    TextButton(onClick = onDisconnectHiggsfield) { Text("قطع اتصال", color = Color(0xFFFFA6A6)) }
                                }
                            }
                            Text(
                                "این مرحله فقط ورود و فهرست ابزارها را آزمایش می‌کند و هیچ تصویر یا ویدئویی تولید نمی‌کند؛ تولید از MCP اعتبار Higgsfield مصرف می‌کند.",
                                color = Color(0xFFADB8C8),
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                    }
                }
                HorizontalDivider(color = Color(0x334C617A))
            }
        }
    }
}

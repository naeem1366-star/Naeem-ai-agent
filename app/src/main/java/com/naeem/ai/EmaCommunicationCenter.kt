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
import androidx.compose.ui.text.font.FontWeight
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
fun EmaPluginCenter(accessToken: String, onClose: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val higgsfieldState by EmaMcpConnector.state.collectAsState()
    var higgsfieldBalanceText by remember { mutableStateOf("") }
    var higgsfieldBalanceBusy by remember { mutableStateOf(false) }
    val githubState by EmaRemoteMcpConnector.githubState.collectAsState()
    val whatsappState by EmaRemoteMcpConnector.whatsappState.collectAsState()
    val freeAccessState by EmaFreeAccessDiscovery.state.collectAsState()
    val registryState by EmaMcpRegistryDiscovery.state.collectAsState()
    var telegramConnected by remember { mutableStateOf(false) }
    var telegramBusy by remember { mutableStateOf(false) }
    var telegramStatus by remember { mutableStateOf("هنوز متصل نشده") }
    var telegramBotUsername by remember { mutableStateOf("") }
    val telegramHttp = remember { OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).build() }
    LaunchedEffect(Unit) {
        EmaMcpConnector.refreshStatus(context)
        EmaRemoteMcpConnector.refreshStatus(context)
        EmaFreeAccessDiscovery.restore(context)
        EmaMcpRegistryDiscovery.restore(context)
    }
    LaunchedEffect(accessToken) {
        if (accessToken.isBlank()) return@LaunchedEffect
        runCatching {
            withContext(Dispatchers.IO) {
                val request = Request.Builder()
                    .url(EmaSupabaseConfig.URL + "/functions/v1/ema-channel-api/settings")
                    .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                    .header("Authorization", "Bearer " + accessToken)
                    .get().build()
                telegramHttp.newCall(request).execute().use { response ->
                    val raw = response.body?.string().orEmpty()
                    if (!response.isSuccessful) throw IllegalStateException("HTTP ${response.code}")
                    JSONObject(raw)
                }
            }
        }.onSuccess { data ->
            val accounts = data.optJSONArray("accounts") ?: JSONArray()
            for (i in 0 until accounts.length()) {
                val item = accounts.optJSONObject(i) ?: continue
                if (item.optString("provider") == "telegram" && item.optBoolean("enabled")) {
                    telegramConnected = true
                    telegramBotUsername = item.optString("display_name")
                    telegramStatus = "بات تلگرام در سرور ثبت شده است."
                }
            }
        }.onFailure { telegramStatus = "وضعیت بات دریافت نشد؛ برای راه‌اندازی دوباره تلاش کن." }
    }
    Surface(Modifier.fillMaxSize(), color = Color(0xFF101722)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("کانکتور پلاگین", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleLarge)
                    Text("ابزارها را ببین و حساب خودت را متصل کن.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                }
                TextButton(onClick = onClose) { Text("بستن", color = Color(0xFFE7C77B)) }
            }
            FreeAccessMarketplace(state = freeAccessState)
            NewlyDiscoveredPlugins(state = registryState)
            PluginCatalogSection(
                accessToken = accessToken,
                higgsfieldState = higgsfieldState,
                telegramConnected = telegramConnected,
                telegramBusy = telegramBusy,
                telegramStatus = telegramStatus,
                telegramBotUsername = telegramBotUsername,
                onConnectTelegram = {
                    scope.launch {
                        telegramBusy = true
                        telegramStatus = "در حال اعتبارسنجی بات و ثبت Webhook امن…"
                        runCatching {
                            withContext(Dispatchers.IO) {
                                val body = "{}".toRequestBody("application/json; charset=utf-8".toMediaType())
                                val request = Request.Builder()
                                    .url(EmaSupabaseConfig.URL + "/functions/v1/ema-telegram/setup")
                                    .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                                    .header("Authorization", "Bearer " + accessToken)
                                    .post(body).build()
                                telegramHttp.newCall(request).execute().use { response ->
                                    val raw = response.body?.string().orEmpty()
                                    val result = runCatching { JSONObject(raw) }.getOrDefault(JSONObject())
                                    if (!response.isSuccessful || !result.optBoolean("ok")) {
                                        throw IllegalStateException(result.optString("message").ifBlank { result.optString("error", "راه‌اندازی بات ناموفق بود.") })
                                    }
                                    result
                                }
                            }
                        }.onSuccess { result ->
                            telegramConnected = true
                            telegramBotUsername = "@" + result.optJSONObject("bot")?.optString("username").orEmpty()
                            telegramStatus = "اتصال برقرار شد؛ Webhook فعال است و پاسخ‌گوی هوشمند آماده است."
                        }.onFailure { telegramStatus = it.message ?: "راه‌اندازی بات ناموفق بود." }
                        telegramBusy = false
                    }
                },
                githubState = githubState,
                whatsappState = whatsappState,
                onConnectHiggsfield = {
                    scope.launch {
                        runCatching { EmaMcpConnector.beginHiggsfieldConnect(context) }
                            .onFailure { EmaMcpConnector.reportFailure(it.message ?: "شروع ورود Higgsfield ناموفق بود.") }
                    }
                },
                onDisconnectHiggsfield = { EmaMcpConnector.disconnectHiggsfield(context); higgsfieldBalanceText = "" },
                onCheckHiggsfieldBalance = {
                    scope.launch {
                        higgsfieldBalanceBusy = true
                        runCatching { EmaMcpConnector.callHiggsfieldTool(context, "balance", JSONObject()) }
                            .onSuccess { result ->
                                val body = result.optJSONObject("result")
                                val structured = body?.optJSONObject("structuredContent")
                                val textValue = body?.optJSONArray("content")?.optJSONObject(0)?.optString("text").orEmpty()
                                higgsfieldBalanceText = (structured?.toString() ?: textValue.ifBlank { result.toString() }).take(1200)
                            }
                            .onFailure { higgsfieldBalanceText = "دریافت اعتبار ناموفق بود: ${it.message ?: "خطای نامشخص"}" }
                        higgsfieldBalanceBusy = false
                    }
                },
                higgsfieldBalanceText = higgsfieldBalanceText,
                higgsfieldBalanceBusy = higgsfieldBalanceBusy,
                onConnectGitHub = {
                    scope.launch { runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.GITHUB) } }
                },
                onDisconnectGitHub = { EmaRemoteMcpConnector.disconnect(context, EmaRemoteMcpProvider.GITHUB) },
                onConnectWhatsApp = {
                    scope.launch { runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.WHATSAPP) } }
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
private fun FreeAccessMarketplace(state: EmaFreeAccessState) {
    val freeAccounts = listOf(
        Triple("Google AI Studio", "سهمیه رایگان مدل‌های Gemini برای توسعه‌دهندگان", "محدودیت‌ها و مدل‌های مجاز ممکن است تغییر کنند."),
        Triple("Groq", "دسترسی رایگان محدود به برخی مدل‌ها", "سهمیه به مدل، حساب و محدودیت سرویس بستگی دارد."),
        Triple("Hugging Face", "اعتبار محدود استنتاج برای حساب‌های رایگان", "مقدار اعتبار با وضعیت حساب و ارائه‌دهنده تغییر می‌کند.")
    )
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("دسترسی رایگان و اعتبارهای هدیه", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleMedium)
            Text(
                "ایما هنگام شروع برنامه فهرست عمومی مدل‌های رایگان را بررسی می‌کند. سهمیه حساب، اعتبار آزمایشی و هدیه جداگانه‌اند؛ فقط وقتی موجودی یا سهمیه از خود سرویس قابل تأیید باشد، عدد دقیق نمایش داده می‌شود.",
                color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall
            )
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (state.loading) CircularProgressIndicator(Modifier.size(15.dp), strokeWidth = 2.dp, color = Color(0xFFE7C77B))
                Text(state.message, color = if (state.models.isNotEmpty()) Color(0xFF8DD9B0) else Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall)
            }
            Text("مدل‌های رایگان شناسایی‌شده", color = Color.White, fontWeight = FontWeight.SemiBold)
            if (state.models.isEmpty()) {
                Text("پس از بررسی آنلاین، مدل‌هایی که قیمت ورودی و خروجی آن‌ها صفر باشد اینجا نمایش داده می‌شوند.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
            } else {
                state.models.forEach { model ->
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(model.name, color = Color.White, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                            Text(model.id, color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                        }
                        Text("رایگان", color = Color(0xFF8DD9B0), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            Text("آخرین بررسی: " + EmaFreeAccessDiscovery.formatCheckedAt(state.checkedAt), color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
            HorizontalDivider(color = Color(0x334C617A))
            Text("سهمیه رایگان حساب‌ها", color = Color.White, fontWeight = FontWeight.SemiBold)
            freeAccounts.forEach { item ->
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(item.first, color = Color(0xFFE7C77B), style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                    Text(item.second, color = Color.White, style = MaterialTheme.typography.bodySmall)
                    Text(item.third, color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                }
            }
            Text(
                "اعتبار هدیه یا آزمایشی سرویس‌های پولی: پس از اتصال حساب، ایما فقط اعتبار واقعی و قابل‌تأیید همان حساب را نشان می‌دهد؛ داشتن اشتراک به‌تنهایی به معنی قابل‌استفاده‌بودن اعتبار در ایما نیست.",
                color = Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall
            )
        }
    }
}


private fun discoveredPluginIdentity(rawId: String): Pair<String, String> {
    val tail = rawId.substringAfterLast('/').substringAfterLast(':')
        .substringBefore('@').trim()
    val key = tail.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')
    val known = mapOf(
        "github" to ("GitHub" to "github"),
        "gmail" to ("Gmail" to "gmail"),
        "google-drive" to ("Google Drive" to "google-drive"),
        "google-maps" to ("Google Maps" to "google"),
        "slack" to ("Slack" to "slack"),
        "notion" to ("Notion" to "notion"),
        "figma" to ("Figma" to "figma"),
        "canva" to ("Canva" to "canva"),
        "linear" to ("Linear" to "linear"),
        "stripe" to ("Stripe" to "stripe"),
        "cloudflare" to ("Cloudflare" to "cloudflare"),
        "playwright" to ("Playwright" to "playwright"),
        "filesystem" to ("مدیریت فایل" to "filesystem"),
        "brave-search" to ("Brave Search" to "brave"),
        "fetch" to ("ابزار وب" to "web")
    )
    return known[key] ?: (tail.replace('-', ' ').replace('_', ' ')
        .split(' ').filter { it.isNotBlank() }.joinToString(" ") { it.replaceFirstChar { c -> c.uppercase() } }
        .ifBlank { "ابزار تازه" } to key)
}

@Composable
private fun NewlyDiscoveredPlugins(state: EmaMcpRegistryState) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF1A2635))) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
            Text("سرویس‌های شناسایی‌شده", color = Color(0xFFE7C77B), style = MaterialTheme.typography.titleMedium)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (state.loading) CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 2.dp, color = Color(0xFFE7C77B))
                Text(
                    if (state.loading) "در حال بررسی موارد تازه…" else state.message,
                    color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall
                )
            }
            if (state.servers.isEmpty()) {
                Text("این فهرست فقط گزینه‌های پیدا‌شده برای بررسی را نشان می‌دهد؛ نمایش نام به معنی نصب یا فعال بودن نیست.", color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
            } else {
                state.servers.take(12).forEach { server ->
                    val (displayName, logoId) = discoveredPluginIdentity(server.id)
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        PluginBrandLogo(logoId, displayName)
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                                Text(displayName, color = Color.White, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                Text("کشف‌شده", color = Color(0xFF8DD9B0), style = MaterialTheme.typography.labelSmall)
                            }
                            if (server.description.isNotBlank()) {
                                Text(server.description, color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall, maxLines = 2)
                            }
                            Text(
                                "وضعیت: فقط در فهرست عمومی پیدا شده؛ هنوز به ایما وصل یا قابل اجرا نیست. برای استفاده، اتصال رسمی، مجوز حساب و آداپتور تأییدشده لازم است.",
                                color = Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall
                            )
                        }
                    }
                    HorizontalDivider(color = Color(0x334C617A))
                }
            }
        }
    }
}

@Composable
private fun PluginCatalogSection(
    accessToken: String,
    higgsfieldState: EmaMcpConnectState,
    telegramConnected: Boolean,
    telegramBusy: Boolean,
    telegramStatus: String,
    telegramBotUsername: String,
    onConnectTelegram: () -> Unit,
    githubState: EmaRemoteMcpState,
    whatsappState: EmaRemoteMcpState,
    onConnectHiggsfield: () -> Unit,
    onDisconnectHiggsfield: () -> Unit,
    onCheckHiggsfieldBalance: () -> Unit,
    higgsfieldBalanceText: String,
    higgsfieldBalanceBusy: Boolean,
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
                "اتصال MCP حساب؛ نمایش اعتبار از ابزار balance و اجرای تولید فقط پس از تأیید هزینه. اعتبار وب‌سایت با اعتبار مصرف MCP یکی فرض نمی‌شود."),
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
                "سرور رسمی موجود است؛ احراز هویت و مجوز مخزن‌ها باید در کلاینت ایما تکمیل شود."),
            EmaPluginEntry("telegram", "Telegram Bot", "چت‌بات و پیام‌رسانی",
                "دریافت پیام از مخاطبان، ثبت گفتگوها و پاسخ‌گویی فارسی با هوش مصنوعی ایما.",
                "Telegram Bot API + Webhook امن؛ توکن فقط در Secrets سرور نگهداری می‌شود.",
                "اتصال اولیه بات مدیر ایما از توکن ثبت‌شده در سرور انجام می‌شود؛ اتصال بات اختصاصی هر کاربر در مرحله بعدی افزوده می‌شود."),
            EmaPluginEntry("whatsapp", "WhatsApp Business", "پیام‌رسانی کسب‌وکار",
                "مدیریت پیام‌های مشتریان، قالب‌ها، صندوق ورودی و ارسال پاسخ با تأیید.",
                "Meta WhatsApp Business Tools MCP + OAuth؛ https://mcp.facebook.com/whatsapp_business_tools",
                "سرور رسمی Meta موجود است؛ دسترسی حساب تجاری، OAuth و بررسی مجوزهای Meta لازم است."),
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
            Text("کانکتورهای ایما", color = Color.White, style = MaterialTheme.typography.titleMedium)
            plugins.forEach { plugin ->
                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.Top) {
                    PluginBrandLogo(plugin.id, plugin.name)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(plugin.name, color = Color.White, style = MaterialTheme.typography.titleSmall)
                        Text(plugin.category, color = Color(0xFFE7C77B), style = MaterialTheme.typography.labelSmall)
                        Text(plugin.description, color = Color(0xFFADB8C8), style = MaterialTheme.typography.bodySmall)
                        if (plugin.id == "higgsfield") {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    if (higgsfieldState.connected) "● متصل" else "○ آماده اتصال",
                                    color = if (higgsfieldState.connected) Color(0xFF8DD9B0) else Color(0xFFFFC98B),
                                    style = MaterialTheme.typography.labelSmall
                                )
                                if (higgsfieldState.connected) {
                                    Text(
                                        "وضعیت ذخیره‌شده؛ برای بررسی زنده، اعتبار حساب را بزن.",
                                        color = Color(0xFFADB8C8),
                                        style = MaterialTheme.typography.labelSmall
                                    )
                                }
                            }
                            if (higgsfieldState.connected) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    OutlinedButton(
                                        onClick = onCheckHiggsfieldBalance,
                                        enabled = !higgsfieldBalanceBusy,
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        if (higgsfieldBalanceBusy) CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 2.dp)
                                        else Text("بررسی اتصال و اعتبار")
                                    }
                                    TextButton(onClick = onDisconnectHiggsfield) {
                                        Text("قطع اتصال", color = Color(0xFFFFA6A6))
                                    }
                                }
                            } else {
                                Button(onClick = onConnectHiggsfield, enabled = !higgsfieldState.busy) {
                                    if (higgsfieldState.busy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                                    else Text("اتصال Higgsfield")
                                }
                            }
                            if (higgsfieldBalanceText.isNotBlank()) {
                                Text("اعتبار واقعی حساب Higgsfield:", color = Color(0xFFE7C77B), style = MaterialTheme.typography.labelSmall)
                                Text(higgsfieldBalanceText, color = Color(0xFFBFD3EA), style = MaterialTheme.typography.bodySmall)
                            }
                        } else if (plugin.id == "telegram") {
                            Text(telegramStatus, color = if (telegramConnected) Color(0xFF8DD9B0) else Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall)
                            if (telegramBotUsername.isNotBlank()) Text(telegramBotUsername, color = Color(0xFFBFD3EA), style = MaterialTheme.typography.labelSmall)
                            Button(onClick = onConnectTelegram, enabled = !telegramBusy && accessToken.isNotBlank()) {
                                if (telegramBusy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                                else Text(if (telegramConnected) "بررسی و فعال‌سازی مجدد" else "اتصال و فعال‌سازی بات")
                            }
                        } else if (plugin.id == "github" || plugin.id == "whatsapp") {
                            val remoteState = if (plugin.id == "github") githubState else whatsappState
                            val connect = if (plugin.id == "github") onConnectGitHub else onConnectWhatsApp
                            val disconnect = if (plugin.id == "github") onDisconnectGitHub else onDisconnectWhatsApp
                            Text(remoteState.message, color = if (remoteState.connected) Color(0xFF8DD9B0) else Color(0xFFFFC98B), style = MaterialTheme.typography.labelSmall)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Button(onClick = connect, enabled = !remoteState.busy) {
                                    if (remoteState.busy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                                    else Text(if (remoteState.connected) "اتصال مجدد" else "نصب و اتصال")
                                }
                                if (remoteState.connected) TextButton(onClick = disconnect) { Text("قطع اتصال", color = Color(0xFFFFA6A6)) }
                            }
                            if (remoteState.connected) Text("${remoteState.tools.size} ابزار آماده از حساب متصل", color = Color(0xFF8DD9B0), style = MaterialTheme.typography.labelSmall)
                        } else {
                            Text("اتصال نیازمند پیکربندی رسمی سرویس است", color = Color(0xFFADB8C8), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
                HorizontalDivider(color = Color(0x334C617A))
            }
        }
    }
}

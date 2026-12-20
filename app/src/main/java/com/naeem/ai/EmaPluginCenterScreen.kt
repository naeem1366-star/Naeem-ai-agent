package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Extension
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.LinkOff
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView
import android.widget.ImageView
import android.graphics.drawable.PictureDrawable
import com.caverock.androidsvg.SVG
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

private data class EmaPluginCatalogEntry(
    val id: String,
    val title: String,
    val description: String,
    val logo: String
)

@Composable
fun EmaPluginCenterScreen(
    isEnglish: Boolean,
    onClose: () -> Unit,
    onOpenTelegram: () -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    val higgsfield by EmaMcpConnector.state.collectAsState()
    val github by EmaRemoteMcpConnector.githubState.collectAsState()
    val registry by EmaMcpRegistryDiscovery.state.collectAsState()
    var actionError by remember { mutableStateOf("") }
    var search by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        EmaMcpConnector.refreshStatus(context)
        EmaRemoteMcpConnector.refreshStatus(context)
        EmaMcpRegistryDiscovery.restore(context)
        EmaMcpRegistryDiscovery.refresh(context)
    }

    val panel = Color(0xFF1B1D22)
    val border = Color(0xFF5B5F66)
    val silver = Color(0xFFF2F0EA)
    val muted = Color(0xFF9A9DA6)
    val accent = Color(0xFFE4B66D)
    val morePlugins = listOf(
        EmaPluginCatalogEntry("canva", "Canva", "طراحی و ویرایش پوستر، ارائه و محتوای شبکه‌های اجتماعی", "canva.svg"),
        EmaPluginCatalogEntry("hoosha", "Hoosha", "تولید تصویر، ویدئو، موسیقی و گفتار", "hoosha.svg"),
        EmaPluginCatalogEntry("whatsapp", "WhatsApp Business", "صندوق پیام کسب‌وکار و پاسخ‌گویی به مشتریان", "whatsapp.svg"),
        EmaPluginCatalogEntry("instagram", "Instagram Professional", "مدیریت پیام‌ها و ارتباطات حساب حرفه‌ای", "instagram.svg"),
        EmaPluginCatalogEntry("slack", "Slack", "پیام‌ها و همکاری تیمی", "slack.svg"),
        EmaPluginCatalogEntry("discord", "Discord", "مدیریت انجمن و پیام‌های سرور", "discord.svg"),
        EmaPluginCatalogEntry("drive", "Google Drive", "جست‌وجو و مدیریت فایل‌های ابری", "googledrive.svg"),
        EmaPluginCatalogEntry("gmail", "Gmail", "جست‌وجو، پیش‌نویس و ارسال ایمیل", "gmail.svg"),
        EmaPluginCatalogEntry("calendar", "Google Calendar", "مدیریت رویدادها و برنامه‌ها", "google.svg"),
        EmaPluginCatalogEntry("microsoft", "Microsoft 365", "Outlook، OneDrive و تقویم", "microsoft.svg"),
        EmaPluginCatalogEntry("dropbox", "Dropbox", "دسترسی به فایل‌های ابری", "dropbox.svg"),
        EmaPluginCatalogEntry("notion", "Notion", "جست‌وجو و مدیریت صفحه‌ها و پایگاه‌های داده", "notion.svg")
    )

    @Composable
    fun LogoMark(assetName: String, fallback: String, tint: Color, modifier: Modifier = Modifier) {
        val drawable = remember(assetName) {
            if (assetName.isBlank()) null else runCatching {
                context.assets.open("provider-logos/$assetName").use { input ->
                    PictureDrawable(SVG.getFromInputStream(input).renderToPicture())
                }
            }.getOrNull()
        }
        Surface(
            modifier = modifier.size(46.dp),
            color = Color.White,
            shape = RoundedCornerShape(14.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, tint.copy(alpha = 0.35f))
        ) {
            if (drawable != null) {
                AndroidView(
                    factory = { ImageView(it).apply { scaleType = ImageView.ScaleType.FIT_CENTER; setImageDrawable(drawable) } },
                    modifier = Modifier.padding(7.dp).fillMaxSize()
                )
            } else {
                Box(contentAlignment = Alignment.Center) {
                    Text(fallback, color = tint, fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }

    @Composable
    fun ConnectorCard(
        logo: String,
        logoColor: Color,
        title: String,
        subtitle: String,
        connected: Boolean,
        busy: Boolean,
        status: String,
        toolCount: Int,
        onConnect: () -> Unit,
        onDisconnect: () -> Unit
    ) {
        Surface(
            color = panel,
            shape = RoundedCornerShape(18.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                Modifier.fillMaxWidth().padding(15.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    LogoMark(logo, title.take(2).uppercase(), logoColor)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(title, color = silver, fontWeight = FontWeight.Bold)
                        Text(subtitle, color = muted, style = MaterialTheme.typography.bodySmall)
                    }
                    Surface(
                        color = if (connected) Color(0xFF1E493B) else Color(0xFF292C33),
                        shape = RoundedCornerShape(20.dp)
                    ) {
                        Text(
                            if (connected) (if (isEnglish) "Connected" else "متصل") else (if (isEnglish) "Not connected" else "متصل نیست"),
                            color = if (connected) Color(0xFF9BE0BC) else silver,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
                Text(status, color = muted, style = MaterialTheme.typography.bodySmall)
                if (connected) {
                    Text(
                        if (isEnglish) "$toolCount tools discovered" else "$toolCount ابزار شناسایی‌شده",
                        color = Color(0xFF9BE0BC),
                        style = MaterialTheme.typography.labelMedium
                    )
                    OutlinedButton(onClick = onDisconnect, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.LinkOff, null)
                        Spacer(Modifier.width(7.dp))
                        Text(if (isEnglish) "Disconnect" else "قطع اتصال")
                    }
                } else {
                    Button(
                        onClick = onConnect,
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF292C33))
                    ) {
                        if (busy) {
                            CircularProgressIndicator(Modifier.size(17.dp), strokeWidth = 2.dp, color = Color.White)
                            Spacer(Modifier.width(9.dp))
                        } else {
                            Icon(Icons.Default.Link, null)
                            Spacer(Modifier.width(7.dp))
                        }
                        Text(if (isEnglish) "Connect account" else "اتصال حساب")
                    }
                }
            }
        }
    }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF101114)).padding(horizontal = 16.dp, vertical = 12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) {
                Icon(Icons.Default.ArrowBack, contentDescription = if (isEnglish) "Back" else "بازگشت", tint = silver)
            }
            Column(Modifier.weight(1f)) {
                Text(if (isEnglish) "Plugin connectors" else "کانکتور پلاگین", color = silver, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text(if (isEnglish) "Find, connect and manage services" else "جست‌وجو، اتصال و مدیریت سرویس‌ها", color = muted, style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = {
                EmaMcpConnector.refreshStatus(context)
                EmaRemoteMcpConnector.refreshStatus(context)
                scope.launch { EmaMcpRegistryDiscovery.refresh(context) }
            }) {
                if (registry.loading) CircularProgressIndicator(Modifier.size(19.dp), strokeWidth = 2.dp, color = accent)
                else Icon(Icons.Default.Refresh, contentDescription = if (isEnglish) "Refresh" else "تازه‌سازی", tint = accent)
            }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = muted) },
            placeholder = { Text(if (isEnglish) "Search plugins and services" else "نام پلاگین یا سرویس را جست‌وجو کن", color = muted) },
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = silver,
                unfocusedTextColor = silver,
                focusedBorderColor = accent,
                unfocusedBorderColor = border,
                cursorColor = accent
            ),
            shape = RoundedCornerShape(14.dp)
        )
        Spacer(Modifier.height(12.dp))
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(11.dp),
            contentPadding = PaddingValues(bottom = 28.dp)
        ) {
            item {
                Text(if (isEnglish) "Your connected services" else "سرویس‌های ایما", color = accent, fontWeight = FontWeight.SemiBold)
            }
            if ("telegram".contains(search.trim(), true) || "تلگرام".contains(search.trim(), true) || search.isBlank()) {
                item {
                    Surface(color = panel, shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, border), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                            LogoMark("telegram.svg", "TG", Color(0xFFD1B078))
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text("Telegram", color = silver, fontWeight = FontWeight.Bold)
                                Text(if (isEnglish) "EMA bot, account linking and payment notifications" else "ربات ایما، اتصال حساب و اعلان رسید پرداخت", color = muted, style = MaterialTheme.typography.bodySmall)
                            }
                            TextButton(onClick = onOpenTelegram) { Text(if (isEnglish) "Manage" else "مدیریت", color = accent) }
                        }
                    }
                }
            }
            if ("higgsfield".contains(search.trim(), true) || search.isBlank()) {
                item {
                    ConnectorCard(
                        logo = "higgsfield.svg", logoColor = Color(0xFFE7B56D),
                        title = "Higgsfield",
                        subtitle = if (isEnglish) "Image and video creation tools" else "ابزارهای ساخت تصویر و ویدئو",
                        connected = higgsfield.connected, busy = higgsfield.busy, status = higgsfield.message,
                        toolCount = higgsfield.tools.size,
                        onConnect = {
                            actionError = ""
                            scope.launch {
                                runCatching { EmaMcpConnector.beginHiggsfieldConnect(context) }
                                    .onFailure { actionError = it.message ?: "خطای اتصال" }
                                EmaMcpConnector.refreshStatus(context)
                            }
                        },
                        onDisconnect = { EmaMcpConnector.disconnectHiggsfield(context); EmaMcpConnector.refreshStatus(context) }
                    )
                }
            }
            if ("github".contains(search.trim(), true) || "گیت".contains(search.trim(), true) || search.isBlank()) {
                item {
                    ConnectorCard(
                        logo = "github.svg", logoColor = Color(0xFF252525),
                        title = "GitHub",
                        subtitle = if (isEnglish) "Repositories, issues and pull requests" else "مخزن کد، درخواست تغییر و مسئله‌ها",
                        connected = github.connected, busy = github.busy, status = github.message,
                        toolCount = github.tools.size,
                        onConnect = {
                            actionError = ""
                            scope.launch {
                                runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.GITHUB) }
                                    .onFailure { actionError = it.message ?: "خطای اتصال" }
                                EmaRemoteMcpConnector.refreshStatus(context)
                            }
                        },
                        onDisconnect = { EmaRemoteMcpConnector.disconnect(context, EmaRemoteMcpProvider.GITHUB); EmaRemoteMcpConnector.refreshStatus(context) }
                    )
                }
            }
            if (actionError.isNotBlank()) {
                item { Text(actionError, color = Color(0xFFFF9B91), style = MaterialTheme.typography.bodySmall) }
            }
            item {
                Text(if (isEnglish) "More integrations" else "سرویس‌های دیگر برای اضافه‌کردن", color = accent, fontWeight = FontWeight.SemiBold)
                Text(if (isEnglish) "These integrations are listed with their logos; connection buttons appear only when their secure adapters are ready." else "لوگوی سرویس‌ها از همین حالا نمایش داده می‌شود؛ دکمه اتصال هرکدام بعد از آماده‌شدن مسیر امن آن فعال خواهد شد.", color = muted, style = MaterialTheme.typography.bodySmall)
            }
            val filteredMore = morePlugins.filter { search.isBlank() || it.title.contains(search, true) || it.description.contains(search, true) }
            items(filteredMore, key = { "catalog:" + it.id }) { plugin ->
                Surface(color = panel, shape = RoundedCornerShape(15.dp), border = androidx.compose.foundation.BorderStroke(1.dp, border), modifier = Modifier.fillMaxWidth()) {
                    Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                        LogoMark(plugin.logo, plugin.title.take(2).uppercase(), Color(0xFFB7B9BE), Modifier.size(40.dp))
                        Spacer(Modifier.width(11.dp))
                        Column(Modifier.weight(1f)) {
                            Text(plugin.title, color = silver, fontWeight = FontWeight.SemiBold)
                            Text(plugin.description, color = muted, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                        }
                        Surface(color = Color(0xFF292C33), shape = RoundedCornerShape(20.dp)) {
                            Text(if (isEnglish) "Coming soon" else "به‌زودی", color = silver, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                        }
                    }
                }
            }
            item {
                Text(if (isEnglish) "Discover new plugins" else "پلاگین‌های تازه کشف‌شده", color = accent, fontWeight = FontWeight.SemiBold)
                Text(registry.message, color = muted, style = MaterialTheme.typography.bodySmall)
            }
            val candidates = registry.servers.filter {
                search.isBlank() || it.id.contains(search, true) || it.description.contains(search, true)
            }
            if (candidates.isEmpty()) {
                item {
                    Text(
                        if (isEnglish) "No matching discoveries. Refresh to check the official MCP Registry." else "موردی مطابق جست‌وجو پیدا نشد. برای بررسی فهرست رسمی، تازه‌سازی را بزن.",
                        color = muted, style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(vertical = 8.dp)
                    )
                }
            } else {
                items(candidates, key = { it.id }) { candidate ->
                    val normalized = candidate.id.lowercase()
                    val logoAsset = when {
                        "github" in normalized -> "github.svg"
                        "higgsfield" in normalized -> "higgsfield.svg"
                        "anthropic" in normalized || "claude" in normalized -> "anthropic.svg"
                        "openai" in normalized || "chatgpt" in normalized -> "openai.svg"
                        "google" in normalized || "gemini" in normalized -> "google.svg"
                        "deepseek" in normalized -> "deepseek.svg"
                        "canva" in normalized -> "canva.svg"
                        "figma" in normalized -> "figma.svg"
                        "gmail" in normalized -> "gmail.svg"
                        "drive" in normalized -> "googledrive.svg"
                        "notion" in normalized -> "notion.svg"
                        "slack" in normalized -> "slack.svg"
                        "whatsapp" in normalized -> "whatsapp.svg"
                        "instagram" in normalized -> "instagram.svg"
                        "youtube" in normalized -> "youtube.svg"
                        "telegram" in normalized -> "telegram.svg"
                        else -> ""
                    }
                    Surface(color = panel, shape = RoundedCornerShape(15.dp), border = androidx.compose.foundation.BorderStroke(1.dp, border), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                            LogoMark(logoAsset, "✣", Color(0xFFB7B9BE), Modifier.size(40.dp))
                            Spacer(Modifier.width(11.dp))
                            Column(Modifier.weight(1f)) {
                                Text(candidate.id.substringAfterLast('/'), color = silver, fontWeight = FontWeight.SemiBold)
                                if (candidate.description.isNotBlank()) Text(candidate.description, color = muted, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                                Text(if (isEnglish) "Discovered · adapter review required" else "پیدا شده · نیازمند بررسی و ساخت اتصال اختصاصی", color = Color(0xFFE4B66D), style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
            item {
                Surface(color = Color(0xFF202329), shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                    Text(
                        if (isEnglish)
                            "Discovery does not install or run third-party code. A service becomes connectable only after EMA implements and verifies its secure adapter."
                        else
                            "پلاگین‌های تازه به‌صورت خودکار کد اجرا نمی‌کنند. هر سرویس پس از ساخت آداپتور امن و آزمایش اتصال در ایما، قابل اتصال می‌شود.",
                        color = muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }
    }
}

package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Extension
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.LinkOff
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

@Composable
fun EmaPluginCenterScreen(
    isEnglish: Boolean,
    onClose: () -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    val higgsfield by EmaMcpConnector.state.collectAsState()
    val github by EmaRemoteMcpConnector.githubState.collectAsState()
    var actionError by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        EmaMcpConnector.refreshStatus(context)
        EmaRemoteMcpConnector.refreshStatus(context)
    }

    val panel = Color(0xFF171D25)
    val border = Color(0xFF344252)
    val silver = Color(0xFFE0E6ED)
    val muted = Color(0xFF9BA8B7)
    val accent = Color(0xFFE4B66D)

    @Composable
    fun ConnectorCard(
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
                Modifier.fillMaxWidth().padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(9.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Extension, null, tint = accent)
                    Spacer(Modifier.width(9.dp))
                    Column(Modifier.weight(1f)) {
                        Text(title, color = silver, fontWeight = FontWeight.Bold)
                        Text(subtitle, color = muted, style = MaterialTheme.typography.bodySmall)
                    }
                    Surface(
                        color = if (connected) Color(0xFF1E493B) else Color(0xFF343B45),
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
                    OutlinedButton(
                        onClick = onDisconnect,
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.LinkOff, null)
                        Spacer(Modifier.width(7.dp))
                        Text(if (isEnglish) "Disconnect" else "قطع اتصال")
                    }
                } else {
                    Button(
                        onClick = onConnect,
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF34485F))
                    ) {
                        if (busy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(17.dp),
                                strokeWidth = 2.dp,
                                color = Color.White
                            )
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
        Modifier.fillMaxSize().background(Color(0xFF0D1117)).padding(horizontal = 16.dp, vertical = 12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) {
                Icon(Icons.Default.ArrowBack, contentDescription = if (isEnglish) "Back" else "بازگشت", tint = silver)
            }
            Column(Modifier.weight(1f)) {
                Text(if (isEnglish) "Plugin connectors" else "کانکتور پلاگین", color = silver, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text(if (isEnglish) "Connect external services to EMA" else "اتصال سرویس‌های بیرونی به ایما", color = muted, style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = {
                EmaMcpConnector.refreshStatus(context)
                EmaRemoteMcpConnector.refreshStatus(context)
            }) {
                Icon(Icons.Default.Refresh, contentDescription = if (isEnglish) "Refresh" else "تازه‌سازی", tint = accent)
            }
        }
        Spacer(Modifier.height(12.dp))
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(bottom = 24.dp)
        ) {
            item {
                Text(
                    if (isEnglish) "Available connectors" else "اتصال‌های آماده",
                    color = accent,
                    fontWeight = FontWeight.SemiBold
                )
            }
            item {
                ConnectorCard(
                    title = "Higgsfield",
                    subtitle = if (isEnglish) "Image and video creation tools" else "ابزارهای ساخت تصویر و ویدئو",
                    connected = higgsfield.connected,
                    busy = higgsfield.busy,
                    status = higgsfield.message,
                    toolCount = higgsfield.tools.size,
                    onConnect = {
                        actionError = ""
                        scope.launch {
                            runCatching { EmaMcpConnector.beginHiggsfieldConnect(context) }
                                .onFailure { actionError = it.message ?: "خطای اتصال" }
                            EmaMcpConnector.refreshStatus(context)
                        }
                    },
                    onDisconnect = {
                        EmaMcpConnector.disconnectHiggsfield(context)
                        EmaMcpConnector.refreshStatus(context)
                    }
                )
            }
            item {
                ConnectorCard(
                    title = "GitHub",
                    subtitle = if (isEnglish) "Repository, issues and pull requests" else "مخزن کد، درخواست‌های تغییر و مسئله‌ها",
                    connected = github.connected,
                    busy = github.busy,
                    status = github.message,
                    toolCount = github.tools.size,
                    onConnect = {
                        actionError = ""
                        scope.launch {
                            runCatching { EmaRemoteMcpConnector.beginConnect(context, EmaRemoteMcpProvider.GITHUB) }
                                .onFailure { actionError = it.message ?: "خطای اتصال" }
                            EmaRemoteMcpConnector.refreshStatus(context)
                        }
                    },
                    onDisconnect = {
                        EmaRemoteMcpConnector.disconnect(context, EmaRemoteMcpProvider.GITHUB)
                        EmaRemoteMcpConnector.refreshStatus(context)
                    }
                )
            }
            item {
                if (actionError.isNotBlank()) {
                    Text(actionError, color = Color(0xFFFF9B91), style = MaterialTheme.typography.bodySmall)
                }
                Surface(
                    color = Color(0xFF202833),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        if (isEnglish)
                            "Only connectors with an implemented and reviewed secure login are shown as available. More services can be added here after their connection flow is implemented."
                        else
                            "در این صفحه فقط سرویس‌هایی نمایش داده می‌شوند که مسیر اتصال امن آن‌ها در برنامه پیاده‌سازی شده است. سرویس‌های دیگر پس از آماده‌شدن اتصال، به همین فهرست اضافه می‌شوند.",
                        color = muted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }
    }
}

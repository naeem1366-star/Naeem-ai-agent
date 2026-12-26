package com.ema.junior

import android.annotation.SuppressLint
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ema.junior.data.JuniorApi
import kotlinx.coroutines.launch
import org.json.JSONObject

private val Maker3dBg = Color(0xFF080A0F)
private val Maker3dCard = Color(0xFF141B25)
private val Maker3dText = Color(0xFFE7EEF2)
private val Maker3dMuted = Color(0xFF9FB5C5)
private val Maker3dCyan = Color(0xFF58D9E7)
private val Maker3dGold = Color(0xFFE8B95D)

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun GameMaker3DScreen(api: JuniorApi, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var prompt by remember { mutableStateOf("") }
    var revision by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var summary by remember { mutableStateOf("") }
    var projectId by remember { mutableStateOf("") }
    var version by remember { mutableIntStateOf(0) }
    var html by remember { mutableStateOf("") }
    var showPreview by remember { mutableStateOf(true) }
    var runtimeError by remember { mutableStateOf("") }

    fun generate() {
        if (busy || prompt.trim().length < 4) return
        scope.launch {
            busy = true
            error = ""
            runtimeError = ""
            status = "هوش مصنوعی در حال طراحی و برنامه‌نویسی بازی سه‌بعدی توست…"
            val result = api.gameStudio(
                "generate",
                JSONObject()
                    .put("prompt", prompt.trim())
                    .put("genre", "آزاد")
                    .put("dimension", "3d")
            )
            busy = false
            val root = result.data
            if (root == null) {
                error = result.error ?: "ساخت بازی انجام نشد؛ دوباره تلاش کن."
                status = ""
                return@launch
            }
            projectId = root.optString("project_id")
            title = root.optString("title", "بازی سه‌بعدی من")
            summary = root.optString("summary")
            version = root.optInt("version_no", 1)
            html = root.optString("html")
            revision = ""
            showPreview = true
            status = "بازی ساخته و در حساب جونیور ذخیره شد؛ حالا اجراش کن!"
        }
    }

    fun revise() {
        if (busy || projectId.isBlank() || revision.trim().length < 4) return
        scope.launch {
            busy = true
            error = ""
            runtimeError = ""
            status = "در حال اعمال تغییرات در نسخه جدید بازی…"
            val result = api.gameStudio(
                "revise",
                JSONObject()
                    .put("project_id", projectId)
                    .put("instruction", revision.trim())
                    .put("dimension", "3d")
                    .put("genre", "آزاد")
            )
            busy = false
            val root = result.data
            if (root == null) {
                error = result.error ?: "اصلاح بازی انجام نشد."
                status = ""
                return@launch
            }
            title = root.optString("title", title)
            summary = root.optString("summary", summary)
            version = root.optInt("version_no", version + 1)
            html = root.optString("html")
            revision = ""
            showPreview = true
            status = "نسخه جدید ساخته و در حساب تو ذخیره شد."
        }
    }

    val gameView = remember {
        WebView(context).apply {
            setBackgroundColor(android.graphics.Color.rgb(8, 10, 16))
            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            settings.setSupportZoom(false)
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.mediaPlaybackRequiresUserGesture = true
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                    if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                        runtimeError = message.message().take(180)
                    }
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true
                override fun onReceivedError(view: WebView?, request: WebResourceRequest?, failure: android.webkit.WebResourceError?) {
                    if (request?.isForMainFrame == true) {
                        runtimeError = failure?.description?.toString()?.take(180) ?: "صفحه بازی بارگذاری نشد."
                    }
                }
            }
        }
    }
    DisposableEffect(gameView) {
        onDispose {
            gameView.stopLoading()
            gameView.loadUrl("about:blank")
            gameView.destroy()
        }
    }
    BackHandler { onBack() }

    Column(
        Modifier.fillMaxSize().background(Maker3dBg).padding(horizontal = 10.dp, vertical = 5.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            Modifier.fillMaxWidth().background(Maker3dCard, RoundedCornerShape(14.dp)).padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("بازی‌ساز سه‌بعدی هوشمند", color = Color.White, fontWeight = FontWeight.Black, fontSize = 15.sp)
                Text("ساخت آزاد بازی با هوش مصنوعی · اجرای WebGL", color = Maker3dMuted, fontSize = 10.sp)
            }
            Icon(Icons.Rounded.AutoAwesome, null, tint = Maker3dCyan)
        }

        if (html.isBlank()) {
            Column(
                Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState())
                    .background(Maker3dCard, RoundedCornerShape(18.dp)).padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("بازی دلخواهت را با زبان خودت تعریف کن", color = Maker3dText, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text("فقط به چند قالب آماده محدود نیستی؛ شخصیت‌ها، دنیا، مراحل، قوانین و روش بازی را توضیح بده تا هوش مصنوعی کد کامل بازی سه‌بعدی را بسازد.", color = Maker3dMuted, fontSize = 12.sp, lineHeight = 19.sp)
                OutlinedTextField(
                    value = prompt,
                    onValueChange = { prompt = it.take(2200) },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 5,
                    placeholder = { Text("مثلاً یک بازی ماجراجویی سه‌بعدی بساز که در یک شهر شناور اتفاق می‌افتد؛ شخصیت اصلی یک ربات کوچک باشد، بتواند پرواز کند، معما حل کند، سکه جمع کند و ۵ مرحله با محیط‌های متفاوت داشته باشد…") },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Maker3dText, unfocusedTextColor = Maker3dText,
                        focusedBorderColor = Maker3dCyan, unfocusedBorderColor = Maker3dMuted
                    )
                )
                Button(
                    onClick = { generate() },
                    enabled = !busy && prompt.trim().length >= 4,
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Maker3dCyan, contentColor = Maker3dBg)
                ) {
                    if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                    else Icon(Icons.Rounded.AutoAwesome, null)
                    Spacer(Modifier.width(8.dp))
                    Text(if (busy) "در حال ساخت بازی…" else "طراحی و ساخت بازی سه‌بعدی", fontWeight = FontWeight.Black)
                }
                Text("هزینه ساخت: ۷۰ کردیت · هر اصلاح: ۳۰ کردیت", color = Maker3dGold, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        } else {
            Row(
                Modifier.fillMaxWidth().background(Maker3dCard, RoundedCornerShape(12.dp)).padding(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text(title, color = Maker3dText, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("نسخه $version · ذخیره‌شده در حساب جونیور", color = Maker3dMuted, fontSize = 10.sp)
                }
                IconButton(onClick = { showPreview = !showPreview }) {
                    Icon(Icons.Rounded.PlayArrow, null, tint = Maker3dGold)
                }
            }
            if (summary.isNotBlank()) Text(summary, color = Maker3dMuted, fontSize = 11.sp)
            if (showPreview) {
                AndroidView(
                    factory = { gameView },
                    modifier = Modifier.fillMaxWidth().weight(1f),
                    update = { view ->
                        if (view.tag != html) {
                            view.tag = html
                            runtimeError = ""
                            view.loadDataWithBaseURL("https://ema-junior.local/", html, "text/html", "UTF-8", null)
                        }
                    }
                )
                if (runtimeError.isNotBlank()) Text("خطای اجرای بازی: $runtimeError", color = Maker3dGold, fontSize = 10.sp)
            } else {
                Spacer(Modifier.weight(1f))
            }
            OutlinedTextField(
                value = revision,
                onValueChange = { revision = it.take(1200) },
                modifier = Modifier.fillMaxWidth(),
                minLines = 2,
                placeholder = { Text("چه چیزی را تغییر بدهم؟ مثلاً دو مرحله تازه، دشمن‌های هوشمند و کنترل لمسی اضافه کن…") },
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Maker3dText, unfocusedTextColor = Maker3dText)
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { revise() },
                    enabled = !busy && revision.trim().length >= 4,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = Maker3dCyan, contentColor = Maker3dBg)
                ) {
                    Icon(Icons.Rounded.Refresh, null)
                    Spacer(Modifier.width(5.dp))
                    Text("اصلاح · ۳۰ کردیت")
                }
                OutlinedButton(
                    onClick = {
                        html = ""
                        projectId = ""
                        title = ""
                        summary = ""
                        version = 0
                        prompt = ""
                        revision = ""
                        status = ""
                        error = ""
                    },
                    enabled = !busy
                ) { Text("بازی تازه") }
            }
        }
        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Maker3dGold)
        if (status.isNotBlank()) Text(status, color = Maker3dCyan, fontSize = 11.sp)
        if (error.isNotBlank()) Text(error, color = Maker3dGold, fontSize = 11.sp)
    }
}

package com.ema.junior

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

data class MentorMessage(val role: String, val text: String)

private val JuniorCyan = Color(0xFF4A9DFF)
private val JuniorGold = Color(0xFFE8B95D)

@Composable
fun JuniorAiMentorScreen(
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var animatedAnswer by remember { mutableStateOf("") }
    val latestAnswer = messages.lastOrNull { it.role != "user" }?.text.orEmpty()

    LaunchedEffect(latestAnswer, busy) {
        if (latestAnswer.isBlank()) animatedAnswer = ""
        else if (!busy) {
            animatedAnswer = ""
            latestAnswer.forEachIndexed { index, _ ->
                animatedAnswer = latestAnswer.substring(0, index + 1)
                delay(24)
            }
        }
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    val robotView = remember { mutableStateOf<android.webkit.WebView?>(null) }
    val robotLoaded = remember { mutableStateOf(false) }
    val robotLoadError = remember { mutableStateOf<String?>(null) }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> robotView.value?.onResume()
                Lifecycle.Event.ON_PAUSE -> robotView.value?.onPause()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            robotView.value?.onPause()
            robotView.value?.destroy()
            robotView.value = null
        }
    }

    val answerIsAnimating = latestAnswer.isNotBlank() && animatedAnswer.length < latestAnswer.length
    val robotState = when {
        busy -> "think"
        answerIsAnimating -> "talk"
        messages.isEmpty() -> "greet"
        else -> "idle"
    }
    LaunchedEffect(robotState, robotLoaded.value) {
        if (robotLoaded.value) {
            robotView.value?.evaluateJavascript(
                "window.naeemRobot && window.naeemRobot.setState('$robotState')", null
            )
        }
    }

    val visibleMessages = messages.takeLast(30)

    Box(Modifier.fillMaxSize().padding(horizontal = 2.dp)) {
        AndroidView(
            factory = { ctx ->
                android.webkit.WebView(ctx).apply {
                    setBackgroundColor(android.graphics.Color.TRANSPARENT)
                    setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.allowFileAccess = false
                    settings.allowContentAccess = true
                    val assetLoader = androidx.webkit.WebViewAssetLoader.Builder()
                        .addPathHandler("/assets/", androidx.webkit.WebViewAssetLoader.AssetsPathHandler(ctx)).build()
                    isVerticalScrollBarEnabled = false
                    isHorizontalScrollBarEnabled = false
                    webChromeClient = object : android.webkit.WebChromeClient() {
                        override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                            if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) robotLoadError.value = "خطای اجرای نیک: ${message.message().take(150)}"
                            return true
                        }
                    }
                    webViewClient = object : android.webkit.WebViewClient() {
                        override fun shouldInterceptRequest(view: android.webkit.WebView?, request: android.webkit.WebResourceRequest?): android.webkit.WebResourceResponse? =
                            request?.url?.let { assetLoader.shouldInterceptRequest(it) }
                        override fun onPageFinished(view: android.webkit.WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            robotLoaded.value = true
                            view?.postDelayed({
                                view.evaluateJavascript("(!!(window.naeemRobot && window.naeemRobot.setState))") { result ->
                                    if (result != "true") robotLoadError.value = "موتور تصویری نیک اجرا نشد."
                                }
                            }, 1200)
                        }
                        override fun onReceivedError(view: android.webkit.WebView?, request: android.webkit.WebResourceRequest?, error: android.webkit.WebResourceError?) {
                            if (request?.isForMainFrame == true) robotLoadError.value = "بارگذاری نیک ناموفق بود."
                        }
                    }
                    loadUrl("https://appassets.androidplatform.net/assets/naeem-robot-v2.html")
                    robotView.value = this
                }
            },
            update = { view -> if (robotLoaded.value) view.evaluateJavascript("window.naeemRobot && window.naeemRobot.setState('$robotState')", null) },
            modifier = Modifier.fillMaxSize()
        )
        Surface(
            modifier = Modifier.align(Alignment.TopCenter).padding(top = 14.dp).widthIn(max = 300.dp).fillMaxWidth(.82f),
            color = Color(0xDDE9E7FF), shape = RoundedCornerShape(28.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = .8f))
        ) {
            Column(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(when { busy -> "نیک داره فکر می‌کنه…"; latestAnswer.isBlank() -> "سلام! من نیک هستم."; else -> "نیک داره صحبت می‌کنه" },
                    color = Color(0xFF20304B), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                Text(when { busy -> "یک لحظه بهم فرصت بده…"; latestAnswer.isBlank() -> "هر چیزی دوست داری از ایما بپرس."; else -> animatedAnswer },
                    color = Color(0xFF17243A), fontSize = 12.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold)
            }
        }
        if (!robotLoadError.value.isNullOrBlank()) {
            Text(robotLoadError.value.orEmpty(), color = Color(0xFFFFB86B), fontSize = 10.sp, modifier = Modifier.align(Alignment.Center))
        }
        Surface(
            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 7.dp, vertical = 8.dp),
            color = Color(0xDDE9E7F5), shape = RoundedCornerShape(28.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = .78f))
        ) {
            Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (visibleMessages.isNotEmpty()) {
                    LazyColumn(Modifier.fillMaxWidth().heightIn(max = 112.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        itemsIndexed(visibleMessages) { _, message ->
                            val isUser = message.role == "user"
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start) {
                                Text((if (isUser) "تو: " else "ایما: ") + message.text,
                                    color = Color(0xFF17243A), fontSize = 11.sp, lineHeight = 16.sp,
                                    modifier = Modifier.widthIn(max = 290.dp).clip(RoundedCornerShape(14.dp))
                                        .background(if (isUser) Color(0x333A72B8) else Color(0x22FFFFFF)).padding(horizontal = 9.dp, vertical = 6.dp))
                            }
                        }
                    }
                } else Text("پیامت را بنویس…", color = Color(0xFF5C6680), fontSize = 11.sp, modifier = Modifier.padding(start = 4.dp))
                if (!error.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(error, color = Color(0xFF9B2F38), fontSize = 10.sp, modifier = Modifier.weight(1f))
                        TextButton(onClick = onRetry) { Text("تلاش دوباره", color = Color(0xFF315FA5), fontSize = 10.sp) }
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedTextField(
                        value = draft, onValueChange = { if (it.length <= 1200) draft = it },
                        modifier = Modifier.weight(1f), placeholder = { Text("پیامت را بنویس…", color = Color(0xFF66718B), fontSize = 11.sp) },
                        shape = CircleShape, minLines = 1, maxLines = 2, enabled = !busy,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color(0xFF17243A), unfocusedTextColor = Color(0xFF17243A),
                            focusedBorderColor = JuniorCyan, unfocusedBorderColor = Color(0x55445A80),
                            cursorColor = JuniorCyan, focusedContainerColor = Color(0x22FFFFFF), unfocusedContainerColor = Color(0x22FFFFFF))
                    )
                    IconButton(onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                        enabled = draft.isNotBlank() && !busy,
                        modifier = Modifier.size(46.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF4A9DFF), Color(0xFF2B70C9))))) {
                        Icon(Icons.Rounded.Send, contentDescription = "ارسال پیام", tint = Color.White)
                    }
                }
            }
        }
    }
    }
}

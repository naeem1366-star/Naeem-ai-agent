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

    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // The existing Nik asset stays untouched; it is now the main visual, not a side widget.
        Box(
            modifier = Modifier.fillMaxWidth().height(330.dp),
            contentAlignment = Alignment.TopCenter
        ) {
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
                            .addPathHandler(
                                "/assets/",
                                androidx.webkit.WebViewAssetLoader.AssetsPathHandler(ctx)
                            ).build()
                        isVerticalScrollBarEnabled = false
                        isHorizontalScrollBarEnabled = false
                        webChromeClient = object : android.webkit.WebChromeClient() {
                            override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                                if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                                    robotLoadError.value = "خطای اجرای نیک: ${message.message().take(150)}"
                                }
                                return true
                            }
                        }
                        webViewClient = object : android.webkit.WebViewClient() {
                            override fun shouldInterceptRequest(
                                view: android.webkit.WebView?,
                                request: android.webkit.WebResourceRequest?
                            ): android.webkit.WebResourceResponse? {
                                return request?.url?.let { assetLoader.shouldInterceptRequest(it) }
                            }
                            override fun onPageFinished(view: android.webkit.WebView?, url: String?) {
                                super.onPageFinished(view, url)
                                robotLoaded.value = true
                                view?.postDelayed({
                                    view.evaluateJavascript(
                                        "(!!(window.naeemRobot && window.naeemRobot.setState))"
                                    ) { result ->
                                        if (result != "true") {
                                            robotLoadError.value = "موتور تصویری نیک اجرا نشد."
                                        }
                                    }
                                }, 1200)
                            }
                            override fun onReceivedError(
                                view: android.webkit.WebView?,
                                request: android.webkit.WebResourceRequest?,
                                error: android.webkit.WebResourceError?
                            ) {
                                if (request?.isForMainFrame == true) {
                                    robotLoadError.value = "بارگذاری نیک ناموفق بود."
                                }
                            }
                        }
                        loadUrl("https://appassets.androidplatform.net/assets/naeem-robot-v2.html")
                        robotView.value = this
                    }
                },
                update = { view ->
                    if (robotLoaded.value) {
                        view.evaluateJavascript(
                            "window.naeemRobot && window.naeemRobot.setState('$robotState')", null
                        )
                    }
                },
                modifier = Modifier.fillMaxSize()
            )

            // Assistant speech is layered over the face/mouth area; the backdrop remains clear.
            Surface(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 116.dp)
                    .widthIn(max = 270.dp)
                    .fillMaxWidth(.78f),
                color = Color(0xB8172028),
                shape = RoundedCornerShape(18.dp),
                border = androidx.compose.foundation.BorderStroke(
                    1.dp, JuniorCyan.copy(alpha = .62f)
                )
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(
                        when {
                            busy -> "نیک داره فکر می‌کنه…"
                            latestAnswer.isBlank() -> "سلام! من نیک هستم. چی دوست داری بدونی؟"
                            else -> "نیک داره صحبت می‌کنه"
                        },
                        color = JuniorCyan,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        when {
                            busy -> "یک لحظه بهم فرصت بده…"
                            latestAnswer.isBlank() -> "هر چیزی دوست داری از ایما بپرس."
                            else -> animatedAnswer
                        },
                        color = Color.White,
                        fontSize = 12.sp,
                        lineHeight = 18.sp,
                        fontWeight = FontWeight.Medium
                    )
                    if (busy || answerIsAnimating) {
                        Text("•••", color = JuniorCyan, fontSize = 12.sp)
                    }
                }
            }
        }

        if (!robotLoadError.value.isNullOrBlank()) {
            Text(robotLoadError.value.orEmpty(), color = Color(0xFFFFB86B), fontSize = 10.sp)
        }

        // Only the chat glass is translucent. The page/background itself is not faded.
        Surface(
            modifier = Modifier.fillMaxWidth(),
            color = Color(0xA8172028),
            shape = RoundedCornerShape(22.dp),
            border = androidx.compose.foundation.BorderStroke(
                1.dp, Color.White.copy(alpha = .16f)
            )
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "گفت‌وگوی ایما",
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(Modifier.weight(1f))
                    Text("پیام‌های تو و نیک", color = Color(0xFFB8C7D1), fontSize = 9.sp)
                }

                if (visibleMessages.isEmpty()) {
                    Box(
                        Modifier.fillMaxWidth().height(94.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            "گفت‌وگو از اینجا شروع می‌شه… ✨",
                            color = Color(0xFFD4DEE5),
                            fontSize = 11.sp
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxWidth().heightIn(min = 70.dp, max = 180.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        itemsIndexed(visibleMessages) { _, message ->
                            val isUser = message.role == "user"
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start
                            ) {
                                Column(
                                    Modifier.widthIn(max = 300.dp)
                                        .clip(
                                            RoundedCornerShape(
                                                topStart = 14.dp, topEnd = 14.dp,
                                                bottomEnd = if (isUser) 5.dp else 14.dp,
                                                bottomStart = if (isUser) 14.dp else 5.dp
                                            )
                                        )
                                        .background(
                                            if (isUser) Color(0xAA31547A) else Color(0xAA26333E)
                                        )
                                        .padding(horizontal = 10.dp, vertical = 7.dp),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        if (isUser) "تو" else "ایما",
                                        color = if (isUser) JuniorGold else JuniorCyan,
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        message.text,
                                        color = Color.White,
                                        fontSize = 11.sp,
                                        lineHeight = 16.sp
                                    )
                                }
                            }
                        }
                    }
                }

                if (!error.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            error, color = Color(0xFFFFD6B0), fontSize = 10.sp,
                            modifier = Modifier.weight(1f)
                        )
                        TextButton(onClick = onRetry) {
                            Icon(
                                Icons.Rounded.Refresh, null, tint = Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                            Text("تلاش دوباره", color = Color.White, fontSize = 9.sp)
                        }
                    }
                }

                Row(
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    OutlinedTextField(
                        value = draft,
                        onValueChange = { if (it.length <= 1200) draft = it },
                        modifier = Modifier.weight(1f),
                        placeholder = {
                            Text("اینجا پیام بنویس…", color = Color(0xFFB8C7D1), fontSize = 11.sp)
                        },
                        shape = RoundedCornerShape(16.dp),
                        minLines = 1,
                        maxLines = 3,
                        enabled = !busy,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = JuniorCyan,
                            unfocusedBorderColor = Color.White.copy(alpha = .35f),
                            cursorColor = JuniorGold,
                            focusedContainerColor = Color(0x66313B45),
                            unfocusedContainerColor = Color(0x66313B45)
                        )
                    )
                    IconButton(
                        onClick = {
                            val q = draft.trim()
                            if (q.isNotEmpty() && !busy) {
                                draft = ""
                                onSend(q)
                            }
                        },
                        enabled = draft.isNotBlank() && !busy,
                        modifier = Modifier.size(48.dp).clip(CircleShape)
                            .background(
                                Brush.linearGradient(
                                    listOf(Color(0xFF4A9DFF), Color(0xFF2B70C9))
                                )
                            )
                    ) {
                        Icon(Icons.Rounded.Send, contentDescription = "ارسال پیام", tint = Color.White)
                    }
                }
            }
        }
    }
}

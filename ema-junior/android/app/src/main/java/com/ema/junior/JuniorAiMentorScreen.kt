package com.ema.junior

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

data class MentorMessage(val role: String, val text: String)

private val JuniorNavy = Color(0xFF171D23)
private val JuniorPanel = Color(0xFF252D35)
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
        if (latestAnswer.isBlank()) {
            animatedAnswer = ""
        } else if (!busy) {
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

    val speechScrollState = rememberLazyListState()
    LaunchedEffect(animatedAnswer, busy) {
        if (animatedAnswer.isNotBlank()) speechScrollState.animateScrollToItem(0)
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
            robotView.value?.evaluateJavascript("window.naeemRobot && window.naeemRobot.setState('$robotState')", null)
        }
    }
    // Keep the complete assistant reply in chat even while the speech bubble animates.
    val visibleMessages = messages.takeLast(30)

    Column(
        Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("ایما جونیور", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.weight(1f))
            Text("نیک، ربات ایما جونیور", color = JuniorCyan, fontSize = 10.sp)
        }

        // Nick is rendered over the screen itself, without a separate dark card.
        Row(
            Modifier.fillMaxWidth().padding(vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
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
                            .addPathHandler("/assets/", androidx.webkit.WebViewAssetLoader.AssetsPathHandler(ctx))
                            .build()
                        isVerticalScrollBarEnabled = false
                        isHorizontalScrollBarEnabled = false
                        webChromeClient = object : android.webkit.WebChromeClient() {
                            override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                                if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                                    robotLoadError.value = "خطای اجرای ربات: ${message.message().take(180)}"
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
                                    view.evaluateJavascript("(!!(window.naeemRobot && window.naeemRobot.setState))") { result ->
                                        if (result != "true") robotLoadError.value = "فایل ربات باز شد، اما موتور سه‌بعدی آن اجرا نشد."
                                    }
                                }, 1200)
                            }
                            override fun onReceivedError(
                                view: android.webkit.WebView?,
                                request: android.webkit.WebResourceRequest?,
                                error: android.webkit.WebResourceError?
                            ) {
                                if (request?.isForMainFrame == true) {
                                    robotLoadError.value = "بارگذاری ربات ناموفق بود: ${error?.description ?: "خطای ناشناخته"}"
                                }
                            }
                        }
                        loadUrl("https://appassets.androidplatform.net/assets/naeem-robot-v2.html")
                        robotView.value = this
                    }
                },
                update = { view ->
                    if (robotLoaded.value) {
                        view.evaluateJavascript("window.naeemRobot && window.naeemRobot.setState('$robotState')", null)
                    }
                },
                modifier = Modifier.size(width = 190.dp, height = 220.dp)
            )
            Box(Modifier.weight(1f)) {
                Surface(
                    color = Color(0xFF20272E),
                    shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomEnd = 20.dp, bottomStart = 5.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, JuniorCyan.copy(alpha = .8f))
                ) {
                    Column(
                        Modifier.fillMaxWidth().heightIn(min = 86.dp, max = 154.dp)
                            .padding(horizontal = 11.dp, vertical = 9.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Text(
                            if (latestAnswer.isBlank()) "سلام، من نیک هستم، ربات ایما جونیور."
                            else if (busy) "دارم به سؤالت فکر می‌کنم…"
                            else "نیک در حال صحبت",
                            color = Color(0xFF4A9DFF),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold
                        )
                        LazyColumn(
                            state = speechScrollState,
                            modifier = Modifier.fillMaxWidth().weight(1f, fill = false)
                                .heightIn(max = 116.dp),
                            reverseLayout = true
                        ) {
                            item {
                                Text(
                                    if (latestAnswer.isBlank()) "سلام، من نیک هستم، ربات ایما جونیور."
                                    else if (busy) "دارم به سؤالت فکر می‌کنم…"
                                    else animatedAnswer,
                                    color = Color(0xFFE7EEF2),
                                    fontSize = 12.sp,
                                    lineHeight = 19.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                        if (busy || answerIsAnimating) {
                            Text("•••", color = Color(0xFF4A9DFF), fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        if (!robotLoadError.value.isNullOrBlank()) {
            Text(robotLoadError.value.orEmpty(), color = Color(0xFFFFB86B), fontSize = 10.sp)
        }

        Text("گفت‌وگو با نیک", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)

        if (visibleMessages.isEmpty()) {
            Text("پیام‌ها و جواب‌های نیک اینجا نمایش داده می‌شوند.", color = Color(0xFFAAB8C1), fontSize = 10.sp)
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxWidth().heightIn(min = 70.dp, max = 270.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                itemsIndexed(visibleMessages) { _, message ->
                    val isUser = message.role == "user"
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp))
                            .background(if (isUser) Color(0xFF26364A) else Color(0xFF243B5C))
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(if (isUser) "بچه‌ها" else "نیک", color = if (isUser) Color(0xFFE8B95D) else JuniorCyan,
                            fontSize = 9.sp, fontWeight = FontWeight.Bold)
                        Text(message.text, color = Color(0xFFE7EEF2), fontSize = 11.sp, lineHeight = 16.sp)
                    }
                }
            }
        }

        if (!error.isNullOrBlank()) {
            Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFF24364D)) {
                Row(Modifier.padding(9.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(error, color = Color(0xFFE7EEF2), fontSize = 10.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = onRetry) {
                        Icon(Icons.Rounded.Refresh, null, tint = Color.White, modifier = Modifier.size(14.dp))
                        Text("تلاش دوباره", color = Color.White, fontSize = 9.sp)
                    }
                }
            }
        }

        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            OutlinedTextField(
                value = draft,
                onValueChange = { if (it.length <= 1200) draft = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text("پیامت رو بنویس…", color = Color(0xFFA5B2BC), fontSize = 11.sp) },
                shape = RoundedCornerShape(16.dp),
                minLines = 1,
                maxLines = 3,
                enabled = !busy,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = JuniorCyan, unfocusedBorderColor = Color(0xFF8798A2),
                    cursorColor = JuniorGold, focusedContainerColor = Color(0xDD171D23),
                    unfocusedContainerColor = Color(0xDD171D23)
                )
            )
            IconButton(
                onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                enabled = draft.isNotBlank() && !busy,
                modifier = Modifier.size(48.dp).clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFF4A9DFF), Color(0xFF2B70C9))))
            ) {
                Icon(Icons.Rounded.Send, contentDescription = "ارسال پیام", tint = Color.White)
            }
        }
    }
}

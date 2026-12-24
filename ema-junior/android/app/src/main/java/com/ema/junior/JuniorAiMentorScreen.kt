package com.ema.junior

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.delay

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JuniorAiMentorScreen(
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    val lifecycleOwner = LocalLifecycleOwner.current
    val robotView = remember { mutableStateOf<android.webkit.WebView?>(null) }
    var robotError by remember { mutableStateOf<String?>(null) }
    var chatOpen by remember { mutableStateOf(false) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val welcome = "سلام! من نیک هستم. آماده‌ای با هم چیزهای تازه کشف کنیم؟"
    var spokenText by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        spokenText = ""
        welcome.forEachIndexed { index, _ ->
            spokenText = welcome.substring(0, index + 1)
            delay(24)
        }
    }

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

    Box(Modifier.fillMaxSize()) {
        AndroidView(
            factory = { ctx ->
                android.webkit.WebView(ctx).apply {
                    setBackgroundColor(android.graphics.Color.TRANSPARENT)
                    setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.allowFileAccess = false
                    settings.allowContentAccess = true
                    val loader = androidx.webkit.WebViewAssetLoader.Builder()
                        .addPathHandler("/assets/", androidx.webkit.WebViewAssetLoader.AssetsPathHandler(ctx)).build()
                    isVerticalScrollBarEnabled = false
                    isHorizontalScrollBarEnabled = false
                    webViewClient = object : android.webkit.WebViewClient() {
                        override fun shouldInterceptRequest(view: android.webkit.WebView?, request: android.webkit.WebResourceRequest?) =
                            request?.url?.let { loader.shouldInterceptRequest(it) }
                        override fun onPageFinished(view: android.webkit.WebView?, url: String?) {
                            view?.evaluateJavascript("window.naeemRobot && window.naeemRobot.setState('greet')", null)
                        }
                        override fun onReceivedError(view: android.webkit.WebView?, request: android.webkit.WebResourceRequest?, error: android.webkit.WebResourceError?) {
                            if (request?.isForMainFrame == true) robotError = "بارگذاری نیک ناموفق بود."
                        }
                    }
                    loadUrl("https://appassets.androidplatform.net/assets/naeem-robot-v2.html")
                    robotView.value = this
                }
            },
            modifier = Modifier.fillMaxSize()
        )

        // Nik's own speech bubble stays attached to the character area.
        Surface(
            modifier = Modifier.align(Alignment.TopEnd).padding(top = 34.dp, end = 12.dp).widthIn(max = 178.dp),
            color = Color(0xEAF0F5FA),
            shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp, bottomStart = 22.dp, bottomEnd = 5.dp),
            shadowElevation = 12.dp
        ) {
            Text(
                spokenText,
                modifier = Modifier.padding(horizontal = 13.dp, vertical = 11.dp),
                color = Color(0xFF1D2D40),
                fontSize = 12.sp,
                lineHeight = 18.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        Surface(
            onClick = { chatOpen = true },
            modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp).height(58.dp),
            color = Color(0xF01A2633),
            shape = RoundedCornerShape(19.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x884A9DFF)),
            shadowElevation = 18.dp
        ) {
            Row(
                Modifier.fillMaxSize().padding(horizontal = 18.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Rounded.Chat, contentDescription = null, tint = Color(0xFF77C5FF))
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text("گفت‌وگو با ایما", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("برای نوشتن پیام لمس کن", color = Color(0xFFB8C5CF), fontSize = 10.sp)
                }
                Text("شروع چت", color = Color(0xFFFFD27A), fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }

        if (!robotError.isNullOrBlank()) {
            Text(robotError.orEmpty(), color = Color(0xFFFFB86B), fontSize = 11.sp,
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 82.dp))
        }
    }

    if (chatOpen) {
        ModalBottomSheet(
            onDismissRequest = { chatOpen = false },
            sheetState = sheetState,
            containerColor = Color(0xFF111820),
            contentColor = Color.White,
            dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0xFF7C8D9A)) }
        ) {
            JuniorChatScreen(
                messages = messages,
                busy = busy,
                error = error,
                onSend = onSend,
                onRetry = onRetry
            )
        }
    }
}

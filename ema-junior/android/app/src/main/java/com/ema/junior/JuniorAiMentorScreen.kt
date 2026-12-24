package com.ema.junior

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

@Composable
fun JuniorAiMentorScreen() {
    val lifecycleOwner = LocalLifecycleOwner.current
    val robotView = remember { mutableStateOf<android.webkit.WebView?>(null) }
    var robotError by remember { mutableStateOf<String?>(null) }
    var robotLoaded by remember { mutableStateOf(false) }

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
                            robotLoaded = true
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
        Surface(
            modifier = Modifier.align(Alignment.TopCenter).padding(top = 18.dp).widthIn(max = 300.dp).fillMaxWidth(.84f),
            color = Color(0xDDE9E7F5), shape = RoundedCornerShape(24.dp)
        ) {
            Column(Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                Text("سلام! من نیک هستم 🤖", color = Color(0xFF20304B), fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("همراه یادگیری و ماجراجویی‌هاتم. برای گفت‌وگوی هوش مصنوعی ایما، بخش «چت ایما» رو از منو باز کن.",
                    color = Color(0xFF17243A), fontSize = 12.sp, lineHeight = 18.sp)
            }
        }
        if (!robotError.isNullOrBlank()) {
            Text(robotError.orEmpty(), color = Color(0xFFFFB86B), fontSize = 11.sp,
                modifier = Modifier.align(Alignment.BottomCenter).padding(18.dp))
        }
    }
}

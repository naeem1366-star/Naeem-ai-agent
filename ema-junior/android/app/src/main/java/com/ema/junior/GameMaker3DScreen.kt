package com.ema.junior

import android.annotation.SuppressLint
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun GameMaker3DScreen(api: JuniorApi, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val webView = remember {
        WebView(context).apply {
            setBackgroundColor(android.graphics.Color.rgb(8, 10, 15))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = false
            settings.allowFileAccess = true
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
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val url = request?.url?.toString().orEmpty()
                    return !url.startsWith("file:///android_asset/") &&
                        !url.startsWith("data:") && !url.startsWith("blob:")
                }
            }
        }
    }
    DisposableEffect(webView, api) {
        webView.addJavascriptInterface(object {
            @JavascriptInterface
            fun request(prompt: String, requestId: String) {
                scope.launch {
                    val result = api.gameStudio(
                        "design3d",
                        JSONObject().put("prompt", prompt.take(1600))
                    )
                    val response = result.data?.toString()
                        ?: JSONObject().put("error", result.error ?: "مدل هوش مصنوعی پاسخ نداد.").toString()
                    val script = "window.JuniorGameAI&&window.JuniorGameAI.resolve(" +
                        JSONObject.quote(requestId) + ",JSON.parse(" + JSONObject.quote(response) + "));"
                    webView.post { webView.evaluateJavascript(script, null) }
                }
            }
        }, "AndroidDesign")
        webView.loadUrl("file:///android_asset/game-maker-3d.html")
        onDispose {
            webView.removeJavascriptInterface("AndroidDesign")
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.destroy()
        }
    }
    BackHandler { onBack() }
    Column(
        Modifier.fillMaxSize().background(Color(0xFF080A0F)).padding(horizontal = 10.dp, vertical = 5.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Row(
            Modifier.fillMaxWidth().background(Color(0xFF141B25), RoundedCornerShape(14.dp)).padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("بازی‌ساز سه‌بعدی هوشمند", color = Color.White, fontWeight = FontWeight.Black, fontSize = 15.sp)
                Text("طراحی با Groq و Cloudflare · اجرای موتور WebGL", color = Color(0xFF9FB5C5), fontSize = 10.sp)
            }
            Icon(Icons.Rounded.AutoAwesome, null, tint = Color(0xFF58D9E7))
        }
        AndroidView(factory = { webView }, modifier = Modifier.fillMaxSize().weight(1f))
        Spacer(Modifier.height(2.dp))
    }
}

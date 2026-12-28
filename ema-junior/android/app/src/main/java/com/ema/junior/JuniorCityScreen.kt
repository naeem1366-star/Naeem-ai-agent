package com.ema.junior

import android.graphics.Bitmap
import android.net.Uri
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.View
import android.view.ViewGroup
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.unit.dp
import com.ema.junior.data.JuniorApi
import kotlinx.coroutines.launch

@Composable
fun JuniorCityScreen(api: JuniorApi, onBack: () -> Unit) {
    var cityUrl by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var pageLoading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var webView by remember { mutableStateOf<WebView?>(null) }
    val scope = rememberCoroutineScope()

    BackHandler(enabled = true) {
        val view = webView
        if (view?.canGoBack() == true) view.goBack() else onBack()
    }

    LaunchedEffect(Unit) {
        loading = true
        error = null
        val result = api.cityLaunch()
        loading = false
        if (result.data != null) {
            val parsed = runCatching { Uri.parse(result.data) }.getOrNull()
            if (parsed?.scheme == "https" && !parsed.host.isNullOrBlank() && parsed.userInfo == null) {
                cityUrl = result.data
            } else {
                error = "نشانی امن شهر از سرور دریافت نشد."
            }
        } else {
            error = result.error ?: "ورود به شهر فعلاً ممکن نیست."
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            webView?.apply {
                stopLoading()
                loadUrl("about:blank")
                clearHistory()
                removeAllViews()
                destroy()
            }
            webView = null
        }
    }

    Box(Modifier.fillMaxSize().background(Color(0xFF090D13))) {
        Box(Modifier.fillMaxSize()) {
            val target = cityUrl
            if (target != null && error.isNullOrBlank()) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { context ->
                        object : WebView(context) {
                    override fun onTouchEvent(event: android.view.MotionEvent): Boolean {
                        when (event.actionMasked) {
                            android.view.MotionEvent.ACTION_DOWN,
                            android.view.MotionEvent.ACTION_POINTER_DOWN ->
                                parent?.requestDisallowInterceptTouchEvent(true)
                        }
                        val handled = super.onTouchEvent(event)
                        if (event.actionMasked == android.view.MotionEvent.ACTION_UP ||
                            event.actionMasked == android.view.MotionEvent.ACTION_CANCEL || !handled) {
                            parent?.requestDisallowInterceptTouchEvent(false)
                        }
                        return handled
                    }

                    override fun onDetachedFromWindow() {
                        parent?.requestDisallowInterceptTouchEvent(false)
                        super.onDetachedFromWindow()
                    }

                    override fun onSizeChanged(width: Int, height: Int, oldWidth: Int, oldHeight: Int) {
                                super.onSizeChanged(width, height, oldWidth, oldHeight)
                                if (width > 0 && height > 0) {
                                    post {
                                        val density = resources.displayMetrics.density.coerceAtLeast(1f)
                                        val cssWidth = width / density
                                        val cssHeight = height / density
                                        val fixViewport = "(function(){var s=document.getElementById('studio');if(!s)return; s.style.setProperty('position','fixed','important');s.style.setProperty('top','0','important');s.style.setProperty('left','0','important');s.style.setProperty('right','0','important');s.style.setProperty('bottom','auto','important');s.style.setProperty('width','${cssWidth}px','important');s.style.setProperty('height','${cssHeight}px','important');s.style.setProperty('min-height','0','important');var c=document.getElementById('world');if(c){c.style.setProperty('width','100%','important');c.style.setProperty('height','100%','important');}window.dispatchEvent(new Event('resize'));return {nativeWidth:${width},nativeHeight:${height},cssWidth:${cssWidth},cssHeight:${cssHeight}};})()"
                                        evaluateJavascript(fixViewport, null)
                                    }
                                }
                            }
                        }.apply {
                            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                            webView = this
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.useWideViewPort = true
                            settings.loadWithOverviewMode = false
                            settings.databaseEnabled = false
                            settings.allowFileAccess = false
                            settings.allowContentAccess = false
                            settings.javaScriptCanOpenWindowsAutomatically = false
                            settings.setSupportMultipleWindows(false)
                            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
                            settings.safeBrowsingEnabled = true
                            webChromeClient = WebChromeClient()
                            setOnTouchListener { touchedView, event ->
                                when (event.actionMasked) {
                                    android.view.MotionEvent.ACTION_DOWN,
                                    android.view.MotionEvent.ACTION_MOVE,
                                    android.view.MotionEvent.ACTION_POINTER_DOWN -> touchedView.parent?.requestDisallowInterceptTouchEvent(true)
                                    android.view.MotionEvent.ACTION_UP,
                                    android.view.MotionEvent.ACTION_CANCEL -> touchedView.parent?.requestDisallowInterceptTouchEvent(false)
                                }
                                false
                            }
                            webViewClient = object : WebViewClient() {
                                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                                    val uri = request?.url ?: return null
                                    val base = Uri.parse(target)
                                    val isCityDocument = request.isForMainFrame &&
                                        uri.scheme == "https" &&
                                        uri.host == base.host &&
                                        (uri.path == base.path || uri.path == base.path.orEmpty().trimEnd('/') + "/index.html")
                                    if (!isCityDocument) return null
                                    return try {
                                        val connection = java.net.URL(uri.toString()).openConnection() as java.net.HttpURLConnection
                                        connection.connectTimeout = 20000
                                        connection.readTimeout = 30000
                                        connection.instanceFollowRedirects = false
                                        connection.setRequestProperty("Accept", "text/html,application/xhtml+xml")
                                        connection.setRequestProperty("Cache-Control", "no-cache")
                                        val code = connection.responseCode
                                        val stream = if (code in 200..299) connection.inputStream else (connection.errorStream ?: connection.inputStream)
                                        WebResourceResponse(
                                            "text/html",
                                            "UTF-8",
                                            code,
                                            if (code in 200..299) "OK" else "City page unavailable",
                                            mapOf("Cache-Control" to "no-store"),
                                            stream
                                        )
                                    } catch (_: Exception) {
                                        WebResourceResponse(
                                            "text/plain",
                                            "UTF-8",
                                            502,
                                            "City page fetch failed",
                                            mapOf("Cache-Control" to "no-store"),
                                            "بارگذاری شهر انجام نشد.".byteInputStream(Charsets.UTF_8)
                                        )
                                    }
                                }
                                override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                    pageLoading = true
                                }
                                override fun onPageFinished(view: WebView?, url: String?) {
                                    pageLoading = false
                                    view?.let { w ->
                                        val nativeLayout = "window.__IMA_NATIVE_LAYOUT__={width:" + w.getWidth() + ",height:" + w.getHeight() + ",measuredWidth:" + w.measuredWidth + ",measuredHeight:" + w.measuredHeight + ",parentWidth:" + ((w.parent as? View)?.getWidth() ?: -1) + ",parentHeight:" + ((w.parent as? View)?.getHeight() ?: -1) + "}"
                                        w.evaluateJavascript(nativeLayout, null)
                                        w.evaluateJavascript("(function(){var s=document.getElementById('EMA_NATIVE_CITY_TOUCH_FIX');if(!s){s=document.createElement('style');s.id='EMA_NATIVE_CITY_TOUCH_FIX';(document.head||document.documentElement).appendChild(s);}s.textContent='#studio>header{display:none!important}#walkTools .dpad{display:grid!important;left:max(12px,env(safe-area-inset-left))!important;right:auto!important;z-index:50!important;pointer-events:auto!important;touch-action:none!important}#walkTools .dpad button{pointer-events:auto!important;touch-action:none!important;position:relative!important;z-index:51!important}#walkTools #walkActions{left:auto!important;right:max(12px,env(safe-area-inset-right))!important;z-index:49!important;pointer-events:auto!important}#walkTools #walkActions button{pointer-events:auto!important;touch-action:none!important}#walkTools #radar{pointer-events:auto!important;z-index:20!important}';document.querySelectorAll('[data-key]').forEach(function(b){b.style.setProperty('touch-action','none','important');b.style.setProperty('pointer-events','auto','important');});return true;})();", null)
                                    }
                                }
                                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                                    val uri = request?.url ?: return true
                                    return uri.scheme != "https" || uri.host != Uri.parse(target).host
                                }
                                override fun onReceivedError(
                                    view: WebView?, request: WebResourceRequest?, webError: android.webkit.WebResourceError?
                                ) {
                                    if (request?.isForMainFrame == true) {
                                        pageLoading = false
                                        error = "ارتباط با شهر برقرار نشد؛ اتصال اینترنت را بررسی کن."
                                    }
                                }
                            }
                            tag = target
                            loadUrl(target)
                        }
                    },
                    update = { view ->
                        if (view.tag != target) {
                            view.tag = target
                            view.loadUrl(target)
                        }
                    }
                )
            } else if (loading) {
                CircularProgressIndicator(Modifier.align(Alignment.Center), color = Color(0xFF69D8FF))
            } else if (!error.isNullOrBlank()) {
                Column(
                    Modifier.align(Alignment.Center).padding(28.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(Icons.Rounded.CloudOff, null, tint = Color(0xFFFFD37B), modifier = Modifier.size(42.dp))
                    Spacer(Modifier.height(12.dp))
                    Text("شهر فعلاً در دسترس نیست", color = Color.White, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    Text(error.orEmpty(), color = Color(0xFFB8C5D0), style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(16.dp))
                    Button(onClick = {
                        scope.launch {
                            loading = true
                            error = null
                            val result = api.cityLaunch()
                            loading = false
                            if (result.data != null) {
                                val parsed = runCatching { Uri.parse(result.data) }.getOrNull()
                                if (parsed?.scheme == "https" && !parsed.host.isNullOrBlank() && parsed.userInfo == null) {
                                    cityUrl = result.data
                                } else error = "نشانی امن شهر از سرور دریافت نشد."
                            } else error = result.error ?: "ورود به شهر انجام نشد."
                        }
                    }) { Text("تلاش دوباره") }
                }
            }
        }
        IconButton(
            onClick = onBack,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(8.dp)
                .size(40.dp)
                .background(Color(0xB817202B), RoundedCornerShape(14.dp))
        ) {
            Icon(Icons.Rounded.ArrowBack, contentDescription = "بازگشت", tint = Color.White)
        }
        if (pageLoading || loading) {
            CircularProgressIndicator(
                Modifier.align(Alignment.TopEnd).padding(12.dp).size(18.dp),
                color = Color(0xFF69D8FF),
                strokeWidth = 2.dp
            )
        }
    }
}

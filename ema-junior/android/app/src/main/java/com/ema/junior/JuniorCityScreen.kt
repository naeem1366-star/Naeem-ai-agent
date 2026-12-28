package com.ema.junior

import android.graphics.Bitmap
import android.content.Intent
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.ema.junior.data.JuniorApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

@Composable
fun JuniorCityScreen(api: JuniorApi, onBack: () -> Unit) {
    var cityUrl by remember { mutableStateOf<String?>(null) }
    var cityHtml by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var pageLoading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var webView by remember { mutableStateOf<WebView?>(null) }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    fun openCityInBrowser(url: String): String? {
        val uri = Uri.parse(url)
        val chromeIntent = Intent(Intent.ACTION_VIEW, uri).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
            setPackage("com.android.chrome")
        }
        val browserIntent = Intent(Intent.ACTION_VIEW, uri).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            if (chromeIntent.resolveActivity(context.packageManager) != null) {
                context.startActivity(chromeIntent)
            } else if (browserIntent.resolveActivity(context.packageManager) != null) {
                context.startActivity(browserIntent)
            } else {
                return "هیچ مرورگری روی گوشی برای بازکردن لینک پیدا نشد."
            }
            null
        } catch (e: Exception) {
            try {
                if (browserIntent.resolveActivity(context.packageManager) != null) {
                    context.startActivity(browserIntent)
                    null
                } else {
                    e.message ?: "مرورگر قابل اجرا نیست."
                }
            } catch (fallbackError: Exception) {
                fallbackError.message ?: e.message ?: "اجرای مرورگر ناموفق بود."
            }
        }
    }

    BackHandler(enabled = true) {
        val view = webView
        if (view?.canGoBack() == true) view.goBack() else onBack()
    }

    LaunchedEffect(Unit) {
        loading = true
        error = null
        var fallbackUrl: String? = null
        try {
            val result = api.cityLaunch()
            val target = result.data
            if (target.isNullOrBlank()) {
                error = result.error ?: "ورود به شهر فعلاً ممکن نیست."
            } else {
                val parsed = Uri.parse(target)
                if (parsed.scheme != "https" || parsed.host.isNullOrBlank() || parsed.userInfo != null) {
                    error = "نشانی امن شهر از سرور دریافت نشد."
                } else {
                    fallbackUrl = target
                    // Supabase's edge response is being labeled text/plain on Android WebView.
                    // Fetch the document natively, then load it as text/html while preserving
                    // the HTTPS base URL and ticket fragment for relative assets and API calls.
                    val html = withContext(Dispatchers.IO) {
                        val documentUrl = target.substringBefore("#")
                        val connection = (URL(documentUrl).openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 20000
                            readTimeout = 30000
                            instanceFollowRedirects = true
                            setRequestProperty("Accept", "text/html,application/xhtml+xml")
                            setRequestProperty("Accept-Encoding", "identity")
                            setRequestProperty("Cache-Control", "no-cache")
                        }
                        try {
                            val status = connection.responseCode
                            val finalUri = Uri.parse(connection.url.toString())
                            require(status in 200..299) { "دریافت صفحهٔ شهر ناموفق بود (HTTP $status)." }
                            require(finalUri.scheme == "https" && finalUri.host == parsed.host) {
                                "مسیر امن دریافت صفحهٔ شهر تغییر کرد."
                            }
                            val body = connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                            require(body.contains("<html", ignoreCase = true) || body.contains("<!doctype html", ignoreCase = true)) {
                                "سرور به‌جای صفحهٔ HTML، محتوای قابل‌نمایش شهر را نفرستاد."
                            }
                            body
                        } finally {
                            connection.disconnect()
                        }
                    }
                    cityUrl = target
                    cityHtml = html
                }
            }
        } catch (e: Exception) {
            error = e.message ?: "دریافت صفحهٔ شهر ناموفق بود."
            fallbackUrl?.let {
                val browserError = openCityInBrowser(it)
                if (browserError != null) error = "${error.orEmpty()}\n$browserError"
            }
        } finally {
            loading = false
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
            val document = cityHtml
            if (target != null && document != null && error.isNullOrBlank()) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { context ->
                        object : WebView(context) {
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
                                // Let WebView perform the main-document request itself. A custom
                                // HttpURLConnection interceptor can swallow redirects and omit
                                // response headers (especially Location), leaving the city splash
                                // screen stuck even though the launch ticket was issued correctly.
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
                                override fun onReceivedHttpError(
                                    view: WebView?, request: WebResourceRequest?, response: WebResourceResponse?
                                ) {
                                    if (request?.isForMainFrame == true) {
                                        pageLoading = false
                                        error = "سرور شهر پاسخ ${response?.statusCode ?: 0} داد؛ صفحه در مرورگر باز می‌شود."
                                        openCityInBrowser(target)?.let { error = "${error.orEmpty()}\n$it" }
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
                                        error = "ارتباط داخل اپ برقرار نشد؛ صفحه در مرورگر باز می‌شود."
                                        runCatching { openCityInBrowser(target) }
                                    }
                                }
                            }
                            tag = target
                            loadDataWithBaseURL(target, document, "text/html", "UTF-8", target)
                        }
                    },
                    update = { view ->
                        if (view.tag != target) {
                            view.tag = target
                            view.loadDataWithBaseURL(target, document, "text/html", "UTF-8", target)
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

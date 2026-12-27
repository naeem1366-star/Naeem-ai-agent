package com.ema.junior

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Standalone third game-making option. The existing 2D/3D studio remains untouched. */
class GameMaker3DActivity : Activity() {
    private var gameView: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(android.graphics.Color.rgb(8, 10, 15))
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(12, 8, 12, 8)
            setBackgroundColor(android.graphics.Color.rgb(20, 27, 37))
        }
        val back = Button(this).apply {
            text = "بازگشت"
            setOnClickListener { finish() }
        }
        val title = TextView(this).apply {
            text = "بازی‌ساز سه‌بعدی GameMaker"
            textSize = 16f
            setTextColor(android.graphics.Color.WHITE)
            setPadding(12, 0, 8, 0)
        }
        header.addView(back, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        header.addView(title, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(header)

        val web = WebView(this).apply {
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
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    url: String?
                ): Boolean {
                    // Keep the game maker inside the app; do not launch arbitrary websites.
                    return url?.startsWith("file:///android_asset/") != true &&
                        url?.startsWith("data:") != true &&
                        url?.startsWith("blob:") != true
                }
            }
        }
        gameView = web
        root.addView(web, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        setContentView(root)
        web.loadUrl("file:///android_asset/game-maker-3d.html")
    }

    override fun onBackPressed() {
        finish()
    }

    override fun onDestroy() {
        gameView?.apply {
            stopLoading()
            loadUrl("about:blank")
            destroy()
        }
        gameView = null
        super.onDestroy()
    }
}

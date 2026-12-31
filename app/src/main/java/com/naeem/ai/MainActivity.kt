@file:OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)

package com.naeem.ai

import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import android.content.Context
import android.content.Intent
import android.widget.Toast
import android.widget.ImageView
import android.graphics.drawable.PictureDrawable
import com.caverock.androidsvg.SVG
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.os.Bundle
import android.media.MediaPlayer
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.os.Handler
import android.os.Looper
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.lifecycleScope
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.activity.compose.setContent
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.animation.core.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Collections
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.material3.Typography
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.math.roundToInt
import kotlinx.coroutines.CompletableDeferred
import com.naeem.ai.core.assistant.*
import java.io.File
import java.text.NumberFormat
import java.util.Locale
import org.json.JSONObject
import org.json.JSONArray

internal fun cleanEmaModelName(rawName: String): String {
    val pricingStart = Regex(
        """(?i)(?:(?:cached[\s_-]+)?(?:input|output))[\s_-]+per[-_ ]?millions?\b"""
    ).find(rawName)?.range?.first
    val beforePricing = if (pricingStart != null) rawName.substring(0, pricingStart) else rawName
    val cleaned = beforePricing
        .trim()
        .trimEnd('-', ':', '|', '·', ',', '.', '؛')
    return cleaned.ifBlank { "مدل" }
}

@Composable
private fun GeminiStyleBackdrop(content: @Composable () -> Unit) {
    SupraGlassBackdrop { content() }
}

@Composable
private fun ModuleScreenBackdrop(
    module: String,
    content: @Composable () -> Unit
) {
    SupraGlassBackdrop { content() }
}

private val NaeemPersianFont = FontFamily(
    Font(R.font.vazirmatn_regular, FontWeight.Normal),
    Font(R.font.vazirmatn_medium, FontWeight.Medium),
    Font(R.font.vazirmatn_semibold, FontWeight.SemiBold),
    Font(R.font.vazirmatn_bold, FontWeight.Bold)
)

@Composable
private fun WelcomeActionCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 58.dp),
        color = Color(0xFF17243B),
        contentColor = SupraGlass.Silver,
        shape = RoundedCornerShape(15.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, SupraGlass.Ice.copy(alpha = 0.28f))
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 9.dp, vertical = 11.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, tint = SupraGlass.Ice, modifier = Modifier.size(19.dp))
            Spacer(Modifier.width(7.dp))
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, maxLines = 1)
        }
    }
}

@Composable
private fun InlineVideoPlayer(filePath: String, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val player = remember(filePath) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(android.net.Uri.fromFile(File(filePath))))
            repeatMode = androidx.media3.common.Player.REPEAT_MODE_ONE
            playWhenReady = false
            prepare()
        }
    }
    DisposableEffect(player) {
        onDispose { player.release() }
    }
    AndroidView(
        factory = { viewContext -> PlayerView(viewContext).apply { useController = true; this.player = player } },
        update = { it.player = player },
        modifier = modifier
    )
}

private fun naeemTypography(isEnglish: Boolean = false): Typography {
    val base = Typography()
    fun persian(style: androidx.compose.ui.text.TextStyle) = style.copy(fontFamily = if (isEnglish) FontFamily.Default else NaeemPersianFont, textDirection = if (isEnglish) TextDirection.Ltr else TextDirection.ContentOrRtl)
    return Typography(
        displayLarge = persian(base.displayLarge),
        displayMedium = persian(base.displayMedium),
        displaySmall = persian(base.displaySmall),
        headlineLarge = persian(base.headlineLarge),
        headlineMedium = persian(base.headlineMedium),
        headlineSmall = persian(base.headlineSmall),
        titleLarge = persian(base.titleLarge),
        titleMedium = persian(base.titleMedium),
        titleSmall = persian(base.titleSmall),
        bodyLarge = persian(base.bodyLarge),
        bodyMedium = persian(base.bodyMedium),
        bodySmall = persian(base.bodySmall),
        labelLarge = persian(base.labelLarge),
        labelMedium = persian(base.labelMedium),
        labelSmall = persian(base.labelSmall)
    )
}

private fun isFreeCatalogPrice(rawPrice: String): Boolean {
    val value = rawPrice.trim().lowercase()
    if (value.contains("free") || value.contains("رایگان") || value == "0" || value == "$0" || value == "$0.00") return true
    val numeric = Regex("""-?\d+(?:[.,]\d+)?""").find(value)?.value?.replace(',', '.')?.toDoubleOrNull()
    return numeric != null && numeric <= 0.0
}

private fun isRecommendedFlagshipChatModel(provider: String, name: String, id: String): Boolean {
    val key = (provider + " " + name + " " + id).lowercase()
        .replace('_', '-').replace(' ', '-')
    return when {
        "openai" in key || "gpt" in key ->
            "gpt-6.3-astra" in key || "gpt-6.2-astra" in key || "gpt-6-astra" in key
        "anthropic" in key || "claude" in key ->
            "fable-5.2" in key || "opus-5.5" in key
        "google" in key || "gemini" in key -> "gemini-4-carbon" in key
        "xai" in key || "grok" in key -> "grok-4.7" in key
        "deepseek" in key -> "v4.1-pro" in key || "v4.1-flash" in key
        "qwen" in key || "alibaba" in key -> "qwen4-max" in key || "qwen-4-max" in key
        "mistral" in key -> "large-4" in key
        "kimi" in key || "moonshot" in key -> "k3.1-pro" in key || "k3-1-pro" in key
        "glm" in key || "z.ai" in key || "zhipu" in key -> "glm-5.4" in key || "glm-5-4" in key
        else -> false
    }
}

private fun isImageGenerationRequest(text: String): Boolean {
    val normalized = text.lowercase()
        .replace('ي', 'ی')
        .replace('ك', 'ک')
        .replace("‌", " ")
        .replace(Regex("\\s+"), " ")
        .trim()
    // Route natural design requests directly to the image workflow. Users should
    // not need to say "create an image": "یه لوگو می‌خوام", "برام لوگو طراحی کن"
    // and "می‌خوام یه پوستر داشته باشم" are all image-generation intent.
    val visualWords = "(?:تصویر|عکس|عکسی|لوگو|آرم|نشان(?:ه)?|آیکون|آیکن|پوستر|بنر|کاور|تصویرسازی|طرح گرافیکی|illustration|logo|icon|poster|banner|cover|image|picture|photo|graphic)"
    val generationVerbs = "(?:بساز(?:ی|ید)?|تولید\\s*کن(?:ی|ید)?|ایجاد\\s*کن(?:ی|ید)?|خلق\\s*کن(?:ی|ید)?|طراحی(?:\\s*کن(?:ی|ید)?)?|طراحیش\\s*کن|درست\\s*کن(?:ی|ید)?|generate|create|design|make)"
    val desireTerms = "(?:می\\s*خوام|می\\s*خواهم|می\\s*خواهیم|می\\s*خوای|می\\s*خواهی|برام|واسم|برای\\s*من|احتیاج\\s*دارم|لازم\\s*دارم)"
    return Regex("$visualWords.{0,90}(?:$generationVerbs|$desireTerms)|(?:$generationVerbs|$desireTerms).{0,70}$visualWords")
        .containsMatchIn(normalized)
}

private fun isImageEditRequest(text: String): Boolean {
    val normalized = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    // Only explicit edit language may route a reference image to image editing.
    // Generic creation/conversion verbs (e.g. «ویدیو بساز») must not trigger this path.
    val editTerms = "(?:ادیت|ویرایش|تغییر بده|تغییرش بده|عوض کن|عوضش کن|اصلاح|بازسازی تصویر|رتوش|رنگ\\s*و\\s*رو|حذف کن|جایگزین کن|پس\\s*زمینه|بک\\s*گراند|شبیه\\s*(?:اون|قبلی)|مثل\\s*(?:اون|قبلی)|همون\\s*عکس|همین\\s*عکس|روی\\s*همین\\s*عکس|سافت\\s*لایت|ادغام|ترکیب|با\\s*هم\\s*ترکیب|روی.{0,35}(?:قرار بده|بذار|بگذار)|به.{0,35}(?:اضافه کن|منتقل کن)|soft\\s*light|edit|retouch|modify|restyle|recreate|replace|remove|relight|background|merge|combine|composite)"
    return Regex(editTerms).containsMatchIn(normalized)
}


private fun referencesPriorImage(text: String): Boolean {
    val normalized = text.lowercase().replace('ي', 'ی').replace('ك', 'ک')
    val references = "(?:عکس|تصویر).{0,24}(?:بالا|قبلی|قبل|پیش|قبلیه|بعدی|ساخته\\s*شده)|(?:بالا|قبلی|قبلیه).{0,18}(?:عکس|تصویر)|همون\\s*(?:عکس|تصویر)|همین\\s*(?:عکس|تصویر)|این\\s*(?:عکس|تصویر)|اون\\s*(?:عکس|تصویر)|شبیه\\s*(?:اون|قبلی|بالایی)|مثل\\s*(?:اون|قبلی|بالایی)|عکس\\s*بالایی|تصویر\\s*بالایی|عکس\\s*بالا|تصویر\\s*بالا|image\\s*above|picture\\s*above|previous\\s*(?:image|picture)|same\\s*(?:image|picture)|that\\s*(?:image|picture)|this\\s*(?:image|picture)"
    return Regex(references).containsMatchIn(normalized)
}

// Keep an explicitly selected provider route intact. Bare legacy catalog IDs use the EMA gateway route.
private fun normalizeImageModelRoute(rawId: String): String {
    val id = rawId.trim()
    return when {
        id.isBlank() -> throw IllegalStateException("مدل تصویر انتخاب نشده است؛ عملیات اجرا نشد.")
        id.equals("auto-free", true) || id.startsWith("gisoo:", true) || id.endsWith(":free", true) || id.contains(":") -> id
        else -> "gisoo:$id"
    }
}

data class ChatMessage(
    val text: String,
    val fromUser: Boolean,
    val image: androidx.compose.ui.graphics.ImageBitmap? = null,
    val dnaSaved: Boolean = false,
    val provider: String? = null,
    val mediaPath: String? = null,
    val mediaKind: String? = null,
    val images: List<androidx.compose.ui.graphics.ImageBitmap> = emptyList(),
    val mediaPaths: List<String> = emptyList()
)

@Composable
private fun EmaThinkingBrandLogo(providerLabel: String, connectorId: String = "") {
    val context = LocalContext.current
    val normalized = (connectorId.ifBlank { providerLabel }).lowercase()
    val asset = when {
        normalized.contains("higgsfield") -> "higgsfield.svg"
        normalized.contains("anthropic") || normalized.contains("claude") -> "anthropic.svg"
        normalized.contains("openai") || normalized.contains("gpt") || normalized.contains("chatgpt") -> "openai.svg"
        normalized.contains("groq") -> "groq.svg"
        normalized.contains("deepseek") -> "deepseek.svg"
        normalized.contains("z.ai") || normalized.contains("zai") -> "zai.svg"
        normalized.contains("google") || normalized.contains("gemini") -> "google.svg"
        normalized.contains("perplexity") -> "perplexity.svg"
        normalized.contains("qwen") || normalized.contains("alibaba") -> "qwen.svg"
        normalized.contains("mistral") -> "mistralai.svg"
        normalized.contains("kimi") || normalized.contains("moonshot") -> "moonshotai.svg"
        normalized.contains("canva") -> "canva.svg"
        normalized.contains("github") -> "github.svg"
        normalized.contains("gmail") -> "gmail.svg"
        normalized.contains("notion") -> "notion.svg"
        normalized.contains("figma") -> "figma.svg"
        normalized.contains("slack") -> "slack.svg"
        else -> ""
    }
    val drawable = remember(asset) {
        if (asset.isBlank()) null else runCatching {
            context.assets.open("provider-logos/$asset").use { input ->
                PictureDrawable(SVG.getFromInputStream(input).renderToPicture())
            }
        }.getOrNull()
    }
    if (drawable != null) {
        Surface(color = Color.White, shape = RoundedCornerShape(50.dp), modifier = Modifier.size(22.dp)) {
            AndroidView(
                factory = { ImageView(it).apply { scaleType = ImageView.ScaleType.FIT_CENTER; setImageDrawable(drawable) } },
                modifier = Modifier.padding(3.dp).size(16.dp)
            )
        }
    } else if (connectorId == "web") {
        Icon(Icons.Default.TravelExplore, contentDescription = "جست‌وجوی وب", tint = SupraGlass.Ice, modifier = Modifier.size(18.dp))
    }
}

private data class PendingEmaPluginToolApproval(
    val call: EmaMcpToolCall,
    val quoteSummary: String,
    val completion: CompletableDeferred<Boolean>
)

class MainActivity : FragmentActivity() {
    private var googleAuthClient: SupabaseAuthClient? = null
    private var googleOAuthSessionHandler: ((SupabaseSession) -> Unit)? = null

    private fun handleGoogleOAuthCallback(intent: Intent?) {
        val callback = intent?.data ?: return
        if (callback.scheme != "com.naeem.ai" || callback.host != "login-callback") return
        setIntent(Intent(intent).apply { data = null })
        val client = googleAuthClient ?: return
        lifecycleScope.launch {
            runCatching { client.completeGoogleOAuthCallback(callback) }
                .onSuccess { session -> googleOAuthSessionHandler?.invoke(session) }
                .onFailure { failure ->
                    Toast.makeText(this@MainActivity, failure.message ?: "ورود با گوگل ناموفق بود.", Toast.LENGTH_LONG).show()
                }
        }
    }

    private fun handlePluginOAuthCallback(intent: Intent?) {
        val callback = intent?.data ?: return
        if (callback.scheme != "com.naeem.ai" || callback.host != "plugin-callback") return
        setIntent(Intent(intent).apply { data = null })
        lifecycleScope.launch {
            runCatching {
                EmaMcpConnector.handleOAuthCallback(this@MainActivity, callback)
                EmaRemoteMcpConnector.handleOAuthCallback(this@MainActivity, callback)
            }.onFailure { failure ->
                    Toast.makeText(this@MainActivity, failure.message ?: "اتصال پلاگین ناموفق بود.", Toast.LENGTH_LONG).show()
                    EmaMcpConnector.reportFailure(failure.message ?: "اتصال پلاگین ناموفق بود.")
                }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleGoogleOAuthCallback(intent)
        handlePluginOAuthCallback(intent)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        DailyPulseReminder.ensureChannel(this)
        DailyPulseReminder.scheduleToday(this)
        val store = SecureConfigStore(this)
        val auth = SupabaseAuthClient(this)
        googleAuthClient = auth
        handleGoogleOAuthCallback(intent)
        handlePluginOAuthCallback(intent)
        val authReady = mutableStateOf(false)
        val authSession = mutableStateOf<SupabaseSession?>(null)
        val loginGiftNotice = mutableStateOf(0)
        val profilePrefs = getSharedPreferences("naeem_user_profile", Context.MODE_PRIVATE)
        val appPrefs = getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE)
        val guestMode = mutableStateOf(appPrefs.getBoolean("guest_mode", false))
        val showAuthScreen = mutableStateOf(false)
        googleOAuthSessionHandler = { session ->
            authSession.value = session
            guestMode.value = false
            appPrefs.edit().putBoolean("guest_mode", false).apply()
            showAuthScreen.value = false
        }
        val introVideoPending = mutableStateOf(true) // Replay the EMA intro video on every fresh app launch.
        val orbWelcomeCompleted = mutableStateOf(appPrefs.getBoolean("ema_orb_welcome_completed_v1", false))
        val savedProfileName = profilePrefs.getString("user_name", "").orEmpty().trim()
        val profileCompleted = mutableStateOf(profilePrefs.getBoolean("profile_completed", false) && savedProfileName.isNotBlank())
        val languageChosen = mutableStateOf(appPrefs.getBoolean("language_selected", false))
        val appLanguage = mutableStateOf(appPrefs.getString("app_language", "en") ?: "en")

        setContent {
            val activityContext = LocalContext.current
            val authScope = rememberCoroutineScope()
            LaunchedEffect(Unit) {
                val restored = withContext(Dispatchers.IO) { auth.restoreSession() }
                authSession.value = restored
                authReady.value = true
            }

            LaunchedEffect(authSession.value?.userId) {
                val session = authSession.value
                if (session != null) {
                    if (!guestMode.value) {
                        val savedAccountId = profilePrefs.getString("profile_user_id", "").orEmpty()
                        if (savedAccountId != session.userId) {
                            // Profile details belong to the signed-in account, never to the device's previous user.
                            profilePrefs.edit().clear().putString("profile_user_id", session.userId).apply()
                            profileCompleted.value = false
                        }
                        val accountName = runCatching { auth.profileName(session.accessToken) }.getOrNull().orEmpty()
                        if (accountName.isNotBlank()) {
                            profilePrefs.edit().putString("user_name", accountName).putBoolean("profile_completed", true).apply()
                            profileCompleted.value = true
                        } else if (profilePrefs.getString("user_name", "").isNullOrBlank()) {
                            profilePrefs.edit().putBoolean("profile_completed", false).apply()
                            profileCompleted.value = false
                        }
                    }
                    runCatching { auth.claimLoginGift(session.accessToken) }
                        .onSuccess { result ->
                            if (result.optBoolean("granted")) {
                                loginGiftNotice.value = result.optInt("gift_credits", 500).coerceIn(1, 100000)
                            }
                        }
                }
            }
            CompositionLocalProvider(LocalLayoutDirection provides (if (appLanguage.value == "en") LayoutDirection.Ltr else LayoutDirection.Rtl)) {
                MaterialTheme(
                    colorScheme = darkColorScheme(
                        primary = SupraGlass.Ice,
                        onPrimary = Color(0xFF071426),
                        secondary = SupraGlass.Blue,
                        onSecondary = SupraGlass.Night,
                        tertiary = SupraGlass.Violet,
                        background = SupraGlass.Night,
                        onBackground = SupraGlass.Silver,
                        surface = SupraGlass.Navy,
                        onSurface = SupraGlass.Silver,
                        surfaceVariant = SupraGlass.Deep,
                        onSurfaceVariant = SupraGlass.Muted,
                        outline = SupraGlass.Edge,
                        surfaceTint = SupraGlass.Ice
                    ),
                    typography = naeemTypography(appLanguage.value == "en")
                ) {
                    SupraGlassBackdrop {
                    if (!languageChosen.value) {
                        AppLanguageSelection(selectedLanguage = appLanguage.value) { language ->
                            appLanguage.value = language
                            appPrefs.edit().putString("app_language", language).putBoolean("language_selected", true).apply()
                            languageChosen.value = true
                        }
                    } else if (introVideoPending.value) {
                        // Play the branded intro video on every app launch; never replay the multi-page tutorial.
                        PostLoginOrbWelcome(
                            selectedLanguage = appLanguage.value,
                            onLanguageSelected = { language ->
                                appLanguage.value = language
                                appPrefs.edit().putString("app_language", language).putBoolean("language_selected", true).apply()
                            },
                            onFinished = {
                                introVideoPending.value = false
                                appPrefs.edit()
                                    .putBoolean("ema_intro_video_completed_v2", true)
                                    .putBoolean("top_toolbar_tutorial_v5_done", true)
                                    .apply()
                            }
                        )
                    } else if (!authReady.value) {
                        Box(Modifier.fillMaxSize().background(Color.Transparent), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = SupraGlass.Ice)
                        }
                    } else if (authSession.value == null && !guestMode.value) {
                        SupabaseAuthScreen(
                            auth,
                            isEnglish = appLanguage.value == "en",
                            onAuthenticated = { session -> authSession.value = session; guestMode.value = false; appPrefs.edit().putBoolean("guest_mode", false).apply(); showAuthScreen.value = false },
                            onGoogleSignIn = {
                                runCatching { startActivity(Intent(Intent.ACTION_VIEW, auth.googleOAuthUrl())) }
                                    .onFailure { Toast.makeText(this@MainActivity, it.message ?: "باز کردن ورود گوگل ممکن نشد.", Toast.LENGTH_LONG).show() }
                            },
                            onGuestAccess = {
                                authScope.launch {
                                    runCatching { auth.signInAnonymously() }
                                        .onSuccess { result ->
                                            authSession.value = result.session
                                                                                        guestMode.value = true
                                            appPrefs.edit().putBoolean("guest_mode", true).apply()
                                            showAuthScreen.value = false
                                        }
                                        .onFailure { failure ->
                                            authSession.value = null
                                            guestMode.value = true
                                            appPrefs.edit().putBoolean("guest_mode", true).apply()
                                            showAuthScreen.value = false
                                            // Keep guest access available locally if anonymous Auth is disabled;
                                            // the secure cloud chat will ask for sign-in instead of crashing.
                                        }
                                }
                            }
                        )
                    } else if (showAuthScreen.value) {
                        SupabaseAuthScreen(
                            auth,
                            isEnglish = appLanguage.value == "en",
                            onAuthenticated = { session -> authSession.value = session; guestMode.value = false; appPrefs.edit().putBoolean("guest_mode", false).apply(); showAuthScreen.value = false },
                            onGoogleSignIn = {
                                runCatching { startActivity(Intent(Intent.ACTION_VIEW, auth.googleOAuthUrl())) }
                                    .onFailure { Toast.makeText(this@MainActivity, it.message ?: "باز کردن ورود گوگل ممکن نشد.", Toast.LENGTH_LONG).show() }
                            },
                            onGuestAccess = {
                                authScope.launch {
                                    runCatching { auth.signInAnonymously() }
                                        .onSuccess { result ->
                                            authSession.value = result.session
                                            guestMode.value = true
                                            appPrefs.edit().putBoolean("guest_mode", true).apply()
                                            showAuthScreen.value = false
                                        }
                                        .onFailure {
                                            authSession.value = null
                                            guestMode.value = true
                                            appPrefs.edit().putBoolean("guest_mode", true).apply()
                                            showAuthScreen.value = false
                                        }
                                }
                            }
                        )
                    } else if (authSession.value != null && !guestMode.value && !profileCompleted.value) {
                        UserProfileSetup(isEnglish = appLanguage.value == "en", onSave = { name, interests, about, style ->
                            profilePrefs.edit()
                                .putString("user_name", name)
                                .putString("user_interests", interests)
                                .putString("user_about", about)
                                .putString("response_style", style)
                                .putBoolean("profile_completed", true)
                                .apply()
                            val nameParts = name.trim().split(Regex("\\s+"), limit = 2)
                            authScope.launch {
                                runCatching { auth.updateProfileName(authSession.value?.accessToken.orEmpty(), nameParts.firstOrNull().orEmpty(), nameParts.getOrNull(1).orEmpty()) }
                            }
                            profileCompleted.value = true
                        })
                    } else {
                        NaeemApp(
                            store,
                            onExternalActivityStarted = {},
                            onExternalActivityReturned = {},
                            userEmail = authSession.value?.email.orEmpty(),
                            chatUserId = authSession.value?.userId.orEmpty(),
                            chatAccessToken = authSession.value?.accessToken.orEmpty(),
                            chatAccessTokenProvider = {
                                val refreshedSession = auth.restoreSession()
                                authSession.value = refreshedSession
                                if (refreshedSession == null) showAuthScreen.value = true
                                refreshedSession?.accessToken.orEmpty()
                            },
                            chatAccessTokenRefreshProvider = {
                                val refreshedSession = auth.restoreSession(forceRefresh = true)
                                authSession.value = refreshedSession
                                if (refreshedSession == null) showAuthScreen.value = true
                                refreshedSession?.accessToken.orEmpty()
                            },
                            loginGiftCredits = loginGiftNotice.value,
                            onLoginGiftNoticeShown = { loginGiftNotice.value = 0 },
                            onTutorialCompleted = {},
                            orbWelcomeCompleted = orbWelcomeCompleted.value,
                            onRequestLogin = { showAuthScreen.value = true },
                            onSignOut = {
                                authScope.launch {
                                    auth.signOut()
                                    authSession.value = null
                                    guestMode.value = true
                                    appPrefs.edit().putBoolean("guest_mode", true).apply()
                                }
                            }
                        )
                    }
                    }
                }
            }
        }
        handleGoogleOAuthCallback(intent)
    }
}


@Composable
private fun AppLanguageSelection(selectedLanguage: String, onLanguageSelected: (String) -> Unit) {
    Box(Modifier.fillMaxSize()) {
        Image(painter = painterResource(R.drawable.bg_mountain), contentDescription = null,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.58f }.blur(5.dp),
            contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Color(0x88050B16)))
        Column(
            Modifier.align(Alignment.Center).fillMaxWidth().padding(horizontal = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(26.dp)
        ) {
            Image(
                painter = painterResource(R.drawable.ic_brain_mark),
                contentDescription = "EMA",
                modifier = Modifier.fillMaxWidth(0.94f).height(300.dp),
                contentScale = ContentScale.Fit
            )
            Row(
                modifier = Modifier.wrapContentWidth(),
                horizontalArrangement = Arrangement.spacedBy(28.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = { onLanguageSelected("en") }) {
                    Text("English", color = SupraGlass.Silver, style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold)
                }
                Box(Modifier.width(1.dp).height(22.dp).background(Color(0x668CA7C8)))
                TextButton(onClick = { onLanguageSelected("fa") }) {
                    Text("فارسی", color = SupraGlass.Silver, style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun UserProfileSetup(isEnglish: Boolean = false, onSave: (String, String, String, String) -> Unit) {
    var firstName by remember { mutableStateOf("") }
    var lastName by remember { mutableStateOf("") }
    var interests by remember { mutableStateOf("") }
    var about by remember { mutableStateOf("") }
    var style by remember { mutableStateOf(if (isEnglish) "Friendly & natural" else "صمیمی و طبیعی") }
    val silver = Color(0xFFE0E5EC)
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Image(painter = painterResource(R.drawable.bg_mountain), contentDescription = null,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.56f }.blur(5.dp),
            contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Color(0x77050B16)))
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 24.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(appText("اول با هم آشنا بشیم", isEnglish), color = silver, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(appText("چند مورد کوتاه بگو تا دستیار با اسم خودت صدات کنه و بهتر بشناسدت.", isEnglish), color = SupraGlass.Muted, style = MaterialTheme.typography.bodyMedium)
            val profileFieldColors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White, unfocusedTextColor = Color(0xFFF1F4F8),
                focusedContainerColor = Color(0x1AFFFFFF), unfocusedContainerColor = Color(0x12FFFFFF),
                focusedBorderColor = SupraGlass.Blue, unfocusedBorderColor = SupraGlass.Edge,
                focusedLabelColor = SupraGlass.Blue, unfocusedLabelColor = SupraGlass.Muted,
                focusedPlaceholderColor = SupraGlass.Muted, unfocusedPlaceholderColor = SupraGlass.Muted,
                cursorColor = SupraGlass.Blue
            )
            OutlinedTextField(value = firstName, onValueChange = { firstName = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text(if (isEnglish) "First name" else "نام") }, placeholder = { Text(if (isEnglish) "e.g. Alex" else "مثلاً نعیم") }, colors = profileFieldColors)
            OutlinedTextField(value = lastName, onValueChange = { lastName = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text(if (isEnglish) "Last name (optional)" else "نام خانوادگی (اختیاری)") }, placeholder = { Text(if (isEnglish) "e.g. Smith" else "مثلاً دهقانی") }, colors = profileFieldColors)
            OutlinedTextField(value = interests, onValueChange = { interests = it }, modifier = Modifier.fillMaxWidth(), label = { Text(appText("به چه چیزهایی علاقه داری؟ (اختیاری)", isEnglish)) }, placeholder = { Text(appText("مثلاً طراحی، تکنولوژی، سفر…", isEnglish)) }, minLines = 2, colors = profileFieldColors)
            OutlinedTextField(value = about, onValueChange = { about = it }, modifier = Modifier.fillMaxWidth(), label = { Text(appText("چه چیزی خوبه درباره‌ات بدونم؟ (اختیاری)", isEnglish)) }, placeholder = { Text(appText("شغل، هدف‌ها یا موضوعات موردعلاقه…", isEnglish)) }, minLines = 2, colors = profileFieldColors)
            Text(appText("لحن گفت‌وگو", isEnglish), color = silver, modifier = Modifier.fillMaxWidth(), fontWeight = FontWeight.Medium)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                (if (isEnglish) listOf("Friendly & natural", "Formal & precise", "Short & direct")
                else listOf("صمیمی و طبیعی", "رسمی و دقیق", "کوتاه و مستقیم")).forEach { option ->
                    FilterChip(selected = style == option, onClick = { style = option }, label = { Text(option, style = MaterialTheme.typography.labelSmall) })
                }
            }
            Button(onClick = { if (firstName.isNotBlank()) onSave(listOf(firstName.trim(), lastName.trim()).filter { it.isNotBlank() }.joinToString(" "), interests.trim(), about.trim(), style) }, enabled = firstName.isNotBlank(), modifier = Modifier.fillMaxWidth().height(54.dp), colors = ButtonDefaults.buttonColors(containerColor = SupraGlass.Ice, contentColor = Color(0xFF071426)), shape = RoundedCornerShape(17.dp)) {
                Text(appText("ذخیره و ورود به برنامه", isEnglish), fontWeight = FontWeight.Bold)
            }
            Text(appText("این اطلاعات فقط روی همین گوشی ذخیره می‌شوند و هر زمان می‌توانی تغییرشان بدهی.", isEnglish), color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun AppIntegrationIntro(isEnglish: Boolean = false, onEnter: () -> Unit) {
    var page by remember { mutableIntStateOf(-1) }
    val silver = SupraGlass.Silver
    val muted = SupraGlass.Muted
    Box(Modifier.fillMaxSize().background(Color.Transparent)) {
        Image(painter = painterResource(R.drawable.bg_mountain), contentDescription = null,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.48f }.blur(6.dp),
            contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Color(0x99050B16)))
        if (page == -1) {
            Column(Modifier.align(Alignment.Center).fillMaxWidth().padding(horizontal = 24.dp).offset(y = (-8).dp),
                horizontalAlignment = Alignment.CenterHorizontally) {
                Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "EMA",
                    modifier = Modifier.fillMaxWidth(0.82f).height(176.dp), contentScale = ContentScale.Fit)
                Spacer(Modifier.height(22.dp))
                Text(if (isEnglish) "Live your life; EMA has your back." else "تو زندگی کن؛ ایما حواسش هست.",
                    color = Color.White, style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, maxLines = 2)
            }
            Surface(onClick = { page = 0 }, modifier = Modifier.align(Alignment.BottomCenter).navigationBarsPadding()
                .padding(horizontal = 28.dp, vertical = 22.dp).fillMaxWidth().height(54.dp),
                shape = RoundedCornerShape(18.dp), color = SupraGlass.GlassStrong, contentColor = Color.White,
                border = androidx.compose.foundation.BorderStroke(1.dp, SupraGlass.Edge)) {
                Box(contentAlignment = Alignment.Center) { Text(appText("شروع", isEnglish), color = Color.White, fontWeight = FontWeight.SemiBold) }
            }
        } else {
            Column(Modifier.fillMaxSize().navigationBarsPadding().padding(horizontal = 20.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(11.dp)) {
                    if (page == 0) {
                        Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "EMA",
                            modifier = Modifier.size(64.dp), contentScale = ContentScale.Fit)
                    } else {
                        Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "EMA", modifier = Modifier.size(58.dp))
                    }
                    Text(if (page == 0) "شناخت دیجیتال تو" else if (isEnglish) "EMA tools" else "ابزارهای ایما",
                        color = silver, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                    Text(
                        if (page == 0) {
                            "شناخت دیجیتال تو، تصویری خصوصی و زنده از علایق، هدف‌ها، سلیقه‌ها، مهارت‌ها و تجربه‌هایی است که خودت با ایما در میان می‌گذاری. لازم نیست فرم طولانی پر کنی؛ کافی است طبیعی با ایما حرف بزنی یا پیام صوتی بفرستی. مثلاً درباره سبک طراحی موردعلاقه‌ات، کاری که در حال انجامش هستی یا نوع پاسخی که ترجیح می‌دهی صحبت کنی. ایما فقط با اجازه تو نکته‌های مفید و ماندگار را به خاطر می‌سپارد تا در گفت‌وگوها، برنامه‌ریزی‌ها و پیشنهادهای بعدی بهتر کمکت کند. اتفاق‌های روزمره خودکار به شناخت دائمی تبدیل نمی‌شوند. هر زمان بخواهی می‌توانی اطلاعات ثبت‌شده را ببینی، اصلاح یا حذف کنی. کنترل اطلاعات همیشه دست خودت است و ایما در پس‌زمینه به صدایت گوش نمی‌دهد."
                        } else {
                            if (isEnglish) "EMA brings your everyday tools together in one personal workspace. Talk with your assistant, research ideas, plan projects, create images, videos and music, or start a natural voice conversation. You can also keep track of health and fitness, organize travel and daily tasks, manage your finances, save memories, and review your activity. Each space has its own purpose, so information stays organized instead of getting lost in one long chat. Start with the tools you need today and explore the others whenever you are ready."
                            else "ایما ابزارهای روزمره‌ات را در یک فضای شخصی کنار هم جمع می‌کند. می‌توانی گفت‌وگو کنی، تحقیق و ایده‌پردازی انجام بدهی، پروژه‌ها را برنامه‌ریزی کنی، تصویر و ویدئو و موسیقی بسازی یا مکالمه صوتی زنده داشته باشی. فضاهای سلامت و ورزش، سفر، کارهای روزانه، امور مالی، حافظه و روزنگار هم کمک می‌کنند اطلاعات هر بخش منظم و قابل پیگیری بماند و همه‌چیز میان پیام‌های پراکنده گم نشود. لازم نیست همه ابزارها را یک‌باره یاد بگیری؛ از بخشی که امروز به آن نیاز داری شروع کن و هر زمان خواستی سراغ بقیه برو."
                        },
                        color = muted, style = MaterialTheme.typography.bodyMedium, lineHeight = 23.sp, textAlign = TextAlign.Center)
                    if (page == 0) {
                        Surface(Modifier.fillMaxWidth().padding(top = 5.dp), shape = RoundedCornerShape(22.dp),
                            color = Color(0x66304760), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668EB5D8))) {
                            Column(Modifier.fillMaxWidth().padding(vertical = 18.dp, horizontal = 16.dp),
                                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(9.dp)) {
                                Icon(Icons.Default.Fingerprint, contentDescription = null, tint = SupraGlass.Ice, modifier = Modifier.size(48.dp))
                                Text(if (isEnglish) "“I enjoy coffee”" else "«از قهوه خوشم میاد»", color = Color.White,
                                    fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                                Surface(color = Color(0x443D9B78), shape = RoundedCornerShape(30.dp)) {
                                    Text(if (isEnglish) "✓ Saved to your DNA" else "✓ با اجازه تو در DNA ثبت شد",
                                        color = SupraGlass.Ice, style = MaterialTheme.typography.labelMedium,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp))
                                }
                            }
                        }
                    } else {
                        Column(Modifier.fillMaxWidth().padding(top = 3.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                IntroFeatureCard(Icons.Default.Psychology, if (isEnglish) "Smart tools" else "هوشمندی و تحلیل",
                                    if (isEnglish) "Research and planning" else "جست‌وجو و تصمیم‌سازی", Modifier.weight(1f))
                                IntroFeatureCard(Icons.Default.Palette, if (isEnglish) "Create" else "خلق محتوا",
                                    if (isEnglish) "Images, video, music" else "تصویر، ویدئو و موسیقی", Modifier.weight(1f))
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                IntroFeatureCard(Icons.Default.GraphicEq, if (isEnglish) "Live voice" else "گفت‌وگوی صوتی",
                                    if (isEnglish) "Talk naturally" else "مکالمه زنده و گفتار", Modifier.weight(1f))
                                IntroFeatureCard(Icons.Default.Favorite, if (isEnglish) "Your spaces" else "زندگی و کارها",
                                    if (isEnglish) "Health, travel, goals" else "سلامت، سفر و برنامه‌ها", Modifier.weight(1f))
                            }
                        }
                    }
                }
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                        repeat(2) { index -> Box(Modifier.padding(horizontal = 4.dp).size(if (page == index) 9.dp else 7.dp)
                            .background(if (page == index) SupraGlass.Ice else Color(0x667D97BA), CircleShape)) }
                    }
                    Spacer(Modifier.height(12.dp))
                    if (page == 0) {
                        Button(onClick = { page = 1 }, modifier = Modifier.fillMaxWidth().height(52.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = SupraGlass.Ice, contentColor = SupraGlass.Night),
                            shape = RoundedCornerShape(17.dp)) { Text(appText("ادامه", isEnglish), fontWeight = FontWeight.Bold) }
                    } else {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedButton(onClick = { page = 0 }, modifier = Modifier.weight(1f).height(52.dp), shape = RoundedCornerShape(17.dp)) {
                                Text(appText("قبلی", isEnglish), color = silver)
                            }
                            Button(onClick = onEnter, modifier = Modifier.weight(1f).height(52.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = SupraGlass.Ice, contentColor = SupraGlass.Night),
                                shape = RoundedCornerShape(17.dp)) { Text(appText("ورود به ایما", isEnglish), fontWeight = FontWeight.Bold) }
                        }
                    }
                    val context = LocalContext.current
                    TextButton(onClick = {
                        context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE).edit()
                            .putBoolean("blind_accessibility_mode", true).putBoolean("blind_accessibility_setup_pending", true).apply()
                        onEnter()
                    }, modifier = Modifier.heightIn(min = 36.dp)) {
                        Text(if (isEnglish) "I am blind" else "من نابینا هستم", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }
    }
}

@Composable
private fun IntroFeatureCard(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, subtitle: String, modifier: Modifier = Modifier) {
    Surface(modifier = modifier.height(104.dp), color = Color(0x66304760), shape = RoundedCornerShape(17.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x446F9FC4))) {
        Column(Modifier.fillMaxSize().padding(10.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(icon, contentDescription = null, tint = SupraGlass.Ice, modifier = Modifier.size(25.dp))
            Spacer(Modifier.height(3.dp))
            Text(title, color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelLarge,
                textAlign = TextAlign.Center, maxLines = 1)
            Text(subtitle, color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center, maxLines = 1)
        }
    }
}

private val Ink = SupraGlass.Night
private val Panel = SupraGlass.Navy
private val Gold = SupraGlass.Ice
private val Muted = SupraGlass.Muted


@Composable
private fun HomeShortcut(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, accent: Color, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Card(modifier = modifier.height(112.dp).clickable { onClick() }, shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass), elevation = CardDefaults.cardElevation(defaultElevation = 3.dp)) {
        Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(accent.copy(alpha = 0.19f), SupraGlass.Glass))).padding(13.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Box(Modifier.size(36.dp).background(accent.copy(alpha = 0.18f), RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                    Icon(icon, null, tint = accent, modifier = Modifier.size(21.dp))
                }
                Text(title, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)
                Text(subtitle, color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}


private val englishUiText = mapOf(
    "انتخاب مدل موسیقی" to "Choose music model",
    "انتخاب مدل تغییر صدا" to "Choose voice model",
    "انتخاب مدل گفتار به متن" to "Choose speech-to-text model",
    "انتخاب مدل گفتار" to "Choose speech model",
    "انتخاب مدل اپلیکیشن" to "Choose app model",
    "انتخاب مدل تصویر" to "Choose image model",
    "انتخاب مدل ویدیو" to "Choose video model",
    "جست‌وجوی وب" to "Web search",
    "شارژ اعتبار" to "Add credits",
    "گفتگوی صوتی زنده" to "Live voice chat",
    "شبکه اجتماعی ایما" to "EMA social",
    "دفتر کار هوشمند" to "Smart workspace",
    "مرکز ارتباطات هوشمند" to "Communications hub",
    "اتصال به کامپیوتر" to "Connect to computer",
    "مشخصات حساب من" to "My account details",
    "درباره سازنده" to "About the creator",
    "کانکتور پلاگین" to "Plugin connectors",
    "تنظیمات" to "Settings",
    "فضاهای من و مرکز فرماندهی امکانات" to "My spaces and tools",
    "شناخت دیجیتال من" to "My digital DNA",
    "انتخاب مدل ایما" to "Choose EMA model",
    "۱/۳ · نوع فعالیت" to "1/3 · Activity",
    "۲/۳ · شرکت" to "2/3 · Provider",
    "۳/۳ · مدل" to "3/3 · Model",
    "گفت‌وگو و تولید متن" to "Chat & text",
    "تولید و ویرایش تصویر" to "Image creation & editing",
    "تولید ویدئو" to "Video creation",
    "تولید موسیقی و صدا" to "Music & audio",
    "تبدیل متن به گفتار" to "Text to speech",
    "تبدیل گفتار به متن" to "Speech to text",
    "تغییر و تبدیل صدا" to "Voice changer",
    "مکالمه صوتی زنده" to "Live voice",
    "ساخت اپلیکیشن" to "App creation",
    "جست‌وجوی معنایی" to "Semantic search",
    "بررسی و ایمنی محتوا" to "Content safety",
    "پادکست" to "Podcast",
    "فیلم و سینما" to "Film & cinema",
    "‹ بازگشت" to "‹ Back",
    "رایگان ایما" to "EMA Free",
    "پیش‌فرض" to "Default",
    "جایگزین چت" to "Chat fallback",
    "مدل تصویر فعالی در کاتالوگ نیست." to "No active image models are available in the catalog.",
    "مدل ویدئوی فعالی در کاتالوگ نیست." to "No active video models are available in the catalog.",
    "مدل گفت‌وگوی فعالی در کاتالوگ نیست." to "No active chat models are available in the catalog.",
    "‹ شرکت‌ها" to "‹ Providers",
    "همه مدل‌ها" to "All models",
    "رایگان" to "Free",
    "پولی" to "Paid",
    "جست‌وجوی مدل" to "Search models",
    "تعرفه نامشخص" to "Price unavailable",
    "در این فیلتر مدلی برای این شرکت و فعالیت پیدا نشد." to "No models match this provider and activity filter.",
    "بستن" to "Close",
    "مدل گفت‌وگو" to "Chat model",
    "مدل تصویر" to "Image model",
    "مدل ویدیو" to "Video model",
    "اول با هم آشنا بشیم" to "Let's get to know each other",
    "چند مورد کوتاه بگو تا دستیار با اسم خودت صدات کنه و بهتر بشناسدت." to "Tell me a little about yourself so your assistant can address you by name and get to know you.",
    "دوست داری چی صدات کنم؟" to "What should I call you?",
    "مثلاً نعیم" to "e.g. Alex",
    "به چه چیزهایی علاقه داری؟ (اختیاری)" to "What are you interested in? (Optional)",
    "مثلاً طراحی، تکنولوژی، سفر…" to "e.g. design, technology, travel…",
    "چه چیزی خوبه درباره‌ات بدونم؟ (اختیاری)" to "What would you like me to know about you? (Optional)",
    "شغل، هدف‌ها یا موضوعات موردعلاقه…" to "Work, goals, or topics you enjoy…",
    "لحن گفت‌وگو" to "Conversation tone",
    "ذخیره و ورود به برنامه" to "Save and enter the app",
    "این اطلاعات فقط روی همین گوشی ذخیره می‌شوند و هر زمان می‌توانی تغییرشان بدهی." to "This information is stored only on this phone and can be changed at any time.",
    "شروع" to "Start",
    "ایما چیست؟" to "What is EMA?",
    "هوشمندی فراتر از کلمات" to "Intelligence beyond words",
    "ایما چه کارهایی انجام می‌دهد؟" to "What can EMA do?",
    "تو زندگی کن؛ ایما حواسش هست." to "Live your life. EMA has the details covered.",
    "ادامه" to "Continue",
    "قبلی" to "Back",
    "ورود به ایما" to "Enter EMA",
    "ایما" to "EMA",
    "فضای شخصی هوشمند" to "Your intelligent personal space",
    "فضاهای من و ابزارها" to "My spaces & tools",
    "اتصال به کامپیوتر" to "Connect to PC",
    "مشخصات حساب من" to "My account",
    "درباره سازنده" to "About the creator",
    "خوش‌آمدگویی صوتی" to "Voice welcome",
    "پخش هنگام ورود به ایما" to "Play when opening EMA",
    "تصویر آماده ارسال است" to "Image ready to send",
    "حذف" to "Delete",
    "＋ عکس" to "＋ Photo",
    "▶ ویدیو" to "▶ Video",
    "سلام " to "Hello ",
    "امروز دوست داری درباره چی صحبت کنیم؟" to "What would you like to talk about today?",
    "لمس گوی یا نوشتن پیام برای شروع" to "Tap the orb or type a message to begin",
    "گوی هوشمند ایما" to "EMA smart orb",
    "تأیید قبل از ثبت" to "Confirm before saving",
    "هیچ تغییری تا زمان تأیید تو در اطلاعات برنامه انجام نمی‌شود." to "No changes will be made to app data until you confirm.",
    "تأیید و ثبت" to "Confirm & save",
    "لغو" to "Cancel",
    "پخش کامل" to "Play full",
    "نام نمایشی: " to "Display name: ",
    "ایمیل ورود: " to "Sign-in email: ",
    "علایق: " to "Interests: ",
    "درباره من: " to "About me: ",
    "لحن پاسخ: " to "Response style: ",
    "بستن" to "Close",
    "صمیمی و طبیعی" to "Friendly & natural",
    "رسمی و دقیق" to "Formal & precise",
    "کوتاه و مستقیم" to "Brief & direct",
    "ثبت نشده" to "Not provided",
    "در دسترس نیست" to "Unavailable",
    "حافظه ایما" to "EMA memory",
    "نکته‌هایی که اینجا ذخیره می‌کنی، در گفت‌وگوهای بعدی برای پاسخ بهتر استفاده می‌شوند." to "Notes saved here can be used in future conversations to improve responses.",
    "مثلاً ترجیح می‌دهم پاسخ‌ها فارسی باشند" to "For example: I prefer concise answers",
    "ذخیره نکته" to "Save note",
    "آلبوم تصاویر ساخته‌شده" to "Generated image album",
    "هنوز تصویری نساخته‌ای. تصاویر بعدی به‌صورت خودکار اینجا ذخیره می‌شوند." to "You haven't created any images yet. Future images will be saved here automatically.",
    "حذف از آلبوم" to "Remove from album",
    "گفت‌وگوهای من" to "My conversations",
    "جست‌وجو در عنوان و متن گفتگوها" to "Search conversation titles and messages",
    "＋ گفت‌وگوی تازه" to "＋ New chat",
    "گفت‌وگویی پیدا نشد." to "No conversations found.",
    "بازکردن" to "Open",
    "تغییر نام" to "Rename",
    "بایگانی" to "Archive",
    "بازگردانی" to "Restore",
    "حذف گفت‌وگو" to "Delete conversation",
    "گفت‌وگوی «" to "Conversation “",
    "انصراف" to "Cancel",
    "تغییر نام گفت‌وگو" to "Rename conversation",
    "ذخیره" to "Save",
    "تنظیم خودکار API" to "Automatic API setup",
    "اطلاعات اتصال شناسایی شد. قبل از ذخیره مرور کن:" to "Connection details detected. Review before saving:",
    "کلید API: شناسایی شد •••••••• (نمایش داده نمی‌شود)" to "API key: detected •••••••• (hidden)",
    "کلید به‌صورت رمزگذاری‌شده روی گوشی ذخیره می‌شود و متن حاوی آن وارد تاریخچه چت یا درخواست مدل نمی‌شود." to "The key is stored encrypted on this phone and is never included in chat history or model prompts.",
    "ذخیره امن تنظیمات" to "Save settings securely",
    "تنظیمات اتصال" to "Connection settings",
    "درگاه اتصال" to "API provider",
    "نت‌ارز" to "NetArz",
    "OpenAI مستقیم" to "Direct OpenAI",
    "نشانی سرویس (Base URL)" to "Service URL (Base URL)",
    "نام مدل گفتگو" to "Chat model name",
    "شناسه مدل ساخت تصویر" to "Image generation model ID",
    "نوع مدل برای دریافت فهرست" to "Model type to fetch",
    "مدل‌های دسته انتخاب‌شده؛ روی شناسه بزن تا برای همان قابلیت ذخیره شود:" to "Models for the selected category. Tap an ID to save it for that feature:",
    "کلید API" to "API key",
    "پشتیبان‌گیری و بازیابی" to "Backup & restore",
    "رمز پشتیبان (حداقل ۸ نویسه)" to "Backup password (at least 8 characters)",
    "خروجی گرفتن" to "Export backup",
    "بازیابی" to "Restore backup",
    "خروج از حساب" to "Sign out",
    "آموزش سریع برنامه" to "Quick app tour",
    "✦ تصویر روشن" to "✦ Image mode on",
    "✦ ساخت تصویر" to "✦ Create image",
    "جست‌وجو روشن" to "Search on",
    "⌕ جست‌وجوی عمیق" to "⌕ Deep search",
    "توضیح تصویری که می‌خواهی بسازم…" to "Describe the image you want to create…",
    "حالت مکالمه صوتی فعاله…" to "Voice conversation is active…",
    "پیامت رو بنویس…" to "Write your message…",
    "دوست من" to "there",
    "در حال صحبت با تو" to "Speaking with you",
    "در حال شنیدن صدای تو" to "Listening to you",
    "در حال جست‌وجو و بررسی منابع…" to "Searching and reviewing sources…",
    "در حال ساخت تصویر…" to "Creating your image…",
    "دارم فکر می‌کنم…" to "Thinking…",
    "حالت مکالمه فعال است" to "Voice conversation is active",
    "شما" to "You"
)
private fun appText(value: String, english: Boolean): String {
    if (!english) return value
    englishUiText[value]?.let { return it }
    val dynamicPrefixes = listOf(
        "آدرس سرور: " to "Server URL: ",
        "مدل چت: " to "Chat model: ",
        "مدل تصویر: " to "Image model: ",
        "مدل ویدیو: " to "Video model: ",
        "مدل گفتار: " to "Speech model: "
    )
    dynamicPrefixes.firstOrNull { value.startsWith(it.first) }?.let {
        return it.second + value.removePrefix(it.first)
    }
    return value
}

@OptIn(ExperimentalMaterial3Api::class)
private class EmaModelPickerState {
    var emaImageModels by mutableStateOf<List<GisooCatalogModel>>(emptyList())
    var emaVideoModels by mutableStateOf<List<GisooCatalogModel>>(emptyList())
    var modelPickerStep by mutableStateOf(0)
    var modelPickerCategory by mutableStateOf("chat")
    var modelPickerProvider by mutableStateOf("")
    var emaImageModelsError by mutableStateOf("")
    var emaImageModelsLoaded by mutableStateOf(false)
    var pendingChatToolSelectionMode by mutableStateOf("")
    var selectedComposerModelType by mutableStateOf("chat")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NaeemApp(
    store: SecureConfigStore,
    onExternalActivityStarted: () -> Unit,
    onExternalActivityReturned: () -> Unit,
    onSignOut: () -> Unit = {},
    onRequestLogin: () -> Unit = {},
    userEmail: String = "",
    chatUserId: String = "",
    chatAccessToken: String = "",
    chatAccessTokenProvider: suspend () -> String = { chatAccessToken },
    chatAccessTokenRefreshProvider: suspend () -> String = chatAccessTokenProvider,
    loginGiftCredits: Int = 0,
    onLoginGiftNoticeShown: () -> Unit = {},
    onTutorialCompleted: () -> Unit = {},
    orbWelcomeCompleted: Boolean = false
) {
    val context = LocalContext.current
    val emaPicker = remember { EmaModelPickerState() }
    var modelPriceFilter by remember { mutableStateOf("all") }
    val profilePrefs = remember { context.getSharedPreferences("naeem_user_profile", Context.MODE_PRIVATE) }
    val toolbarTutorialPrefs = remember { context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE) }
    var appLanguage by remember { mutableStateOf(context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE).getString("app_language", "en") ?: "en") }
    val isEnglish = appLanguage == "en"
    val userName = profilePrefs.getString("user_name", "").orEmpty()
    val firstName = userName.trim().split(Regex("\\s+")).firstOrNull().orEmpty()
    val userInterests = profilePrefs.getString("user_interests", "").orEmpty()
    val userAbout = profilePrefs.getString("user_about", "").orEmpty()
    val responseStyle = profilePrefs.getString("response_style", "صمیمی و طبیعی").orEmpty()
    val onboardingPrefs = remember { context.getSharedPreferences("naeem_onboarding", Context.MODE_PRIVATE) }
    var tutorialStep by remember { mutableStateOf(-1) }
    var micTargetBounds by remember { mutableStateOf(Rect.Zero) }
    var inputTargetBounds by remember { mutableStateOf(Rect.Zero) }
    var sendTargetBounds by remember { mutableStateOf(Rect.Zero) }
    var dnaTargetBounds by remember { mutableStateOf(Rect.Zero) }
    var menuTargetBounds by remember { mutableStateOf(Rect.Zero) }
    var showSettings by remember { mutableStateOf(false) }
    var showBuildDetails by remember { mutableStateOf(false) }
    var showPcControl by remember { mutableStateOf(false) }
    var showProfileDetails by remember { mutableStateOf(false) }
    var showCreatorInfo by remember { mutableStateOf(false) }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    var welcomeAudioEnabled by remember {
        mutableStateOf(context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE)
            .getBoolean("welcome_audio_enabled", true))
    }
    var responseVoiceMode by remember {
        mutableStateOf(context.getSharedPreferences("ema_voice_preferences", Context.MODE_PRIVATE)
            .getString("response_voice_mode", "paid") ?: "paid")
    }
    var responseVoiceId by remember {
        mutableStateOf(context.getSharedPreferences("ema_voice_preferences", Context.MODE_PRIVATE)
            .getString("response_voice_id", "Charon") ?: "Charon")
    }
    var baseUrl by remember { mutableStateOf(store.baseUrl()) }
    var model by remember { mutableStateOf(store.model()) }
    var apiKey by remember { mutableStateOf(store.apiKeyFor(store.baseUrl()).ifBlank { store.apiKey() }) }
    var pendingApiConfig by remember { mutableStateOf<ParsedApiConfig?>(null) }
    var imageModel by remember { mutableStateOf(store.imageModel().ifBlank { "auto-free" }) }
    var selectedImageBase64 by remember { mutableStateOf<String?>(null) }
    var selectedChatImageBase64s by remember { mutableStateOf<List<String>>(emptyList()) }
    var selectedChatImagePreviews by remember { mutableStateOf<List<androidx.compose.ui.graphics.ImageBitmap>>(emptyList()) }
    var selectedImage by remember { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
    var imageMode by remember { mutableStateOf(false) }
    var composerMode by remember { mutableStateOf("chat") }
    var composerToolModelLabel by remember { mutableStateOf("") }
    var showImageCostConfirm by remember { mutableStateOf(false) }
    var pendingImagePrompt by remember { mutableStateOf("") }
    var pendingImageEstimateCredits by remember { mutableLongStateOf(0L) }
    var pendingImageEditModelId by remember { mutableStateOf("") }
    var pendingImageIsEdit by remember { mutableStateOf(false) }
    var pendingImageEditModelName by remember { mutableStateOf("") }
    var showPaidCostConfirm by remember { mutableStateOf(false) }
    var pendingPaidPrompt by remember { mutableStateOf("") }
    var pendingPaidFeatureForConfirm by remember { mutableStateOf("") }
    var pendingPaidChatModelId by remember { mutableStateOf("") }
    var pendingPaidEstimateCredits by remember { mutableLongStateOf(0L) }
    var pendingPaidCanAfford by remember { mutableStateOf(false) }
    var showSpeechCostConfirm by remember { mutableStateOf(false) }
    var pendingSpeechText by remember { mutableStateOf("") }
    var pendingSpeechContinueListening by remember { mutableStateOf(false) }
    var pendingSpeechEstimateCredits by remember { mutableLongStateOf(0L) }
    var pendingSpeechChunkBudgets by remember { mutableStateOf<List<Long>>(emptyList()) }
    var pendingSpeechCanAfford by remember { mutableStateOf(false) }
    var speechEstimateLoading by remember { mutableStateOf(false) }
    var prompt by remember { mutableStateOf("") }
    var selectedFileText by remember { mutableStateOf<String?>(null) }
    var selectedFileName by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var mediaGenerationLabel by remember { mutableStateOf("") }
    var thinkingProviderLabel by remember { mutableStateOf("") }
    var activeThinkingConnector by remember { mutableStateOf("") }
    var listening by remember { mutableStateOf(false) }
    var showSttCostConfirm by remember { mutableStateOf(false) }
    var pendingSttFile by remember { mutableStateOf<java.io.File?>(null) }
    var pendingSttModel by remember { mutableStateOf("") }
    var pendingSttModelName by remember { mutableStateOf("") }
    var pendingSttEstimateCredits by remember { mutableStateOf(0L) }
    var pendingSttMinutes by remember { mutableStateOf(0) }
    var error by remember { mutableStateOf("") }
    var providerSwitchNotice by remember { mutableStateOf("") }
    var providerSwitchQueue by remember { mutableStateOf<List<String>>(emptyList()) }
    LaunchedEffect(providerSwitchQueue.firstOrNull()) {
        if (providerSwitchQueue.isNotEmpty()) {
            providerSwitchNotice = providerSwitchQueue.first()
            delay(2200)
            providerSwitchQueue = providerSwitchQueue.drop(1)
        } else {
            providerSwitchNotice = ""
        }
    }
    var providerTestStatus by remember { mutableStateOf("") }
    var selectedChatProvider by remember {
        val prefs = context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
        // Restore the user's last explicit choice; manual selection is their persistent default.
        mutableStateOf((prefs.getString("chat_provider", "auto") ?: "auto").takeUnless { it.contains("higgsfield", true) } ?: "auto")
    }
    var showEmaChatModelPicker by remember { mutableStateOf(false) }
    var emaChatModels by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var emaChatModelsLoading by remember { mutableStateOf(false) }
    var emaChatModelsError by remember { mutableStateOf("") }
    var emaChatModelSearch by remember { mutableStateOf("") }
    var emaChatModelsLoaded by remember { mutableStateOf(false) }
    var showChatToolChooser by remember { mutableStateOf(false) }
    var pendingChatToolType by remember { mutableStateOf<ChatToolIntentType?>(null) }
    var pendingChatToolTypes by remember { mutableStateOf<List<ChatToolIntentType>>(emptyList()) }
    var pendingChatToolPrompt by remember { mutableStateOf("") }
    var pendingChatToolReference by remember { mutableStateOf<String?>(null) }
    var pendingChatToolModels by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var pendingChatToolSelectedModel by remember { mutableStateOf<GisooCatalogModel?>(null) }
    var pendingChatToolLoading by remember { mutableStateOf(false) }
    var pendingChatToolError by remember { mutableStateOf("") }
    var pendingChatToolShowDetails by remember { mutableStateOf(false) }
    var showMediaRouteChooser by remember { mutableStateOf(false) }
    var pendingMediaRouteType by remember { mutableStateOf<ChatToolIntentType?>(null) }
    var pendingMediaRoutePrompt by remember { mutableStateOf("") }
    var pendingMediaRouteReference by remember { mutableStateOf<String?>(null) }
    var higgsfieldMediaMode by remember { mutableStateOf(false) }
    val emaChatCatalog = remember { GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, chatAccessToken) }
    var showExperientialModelsDialog by remember { mutableStateOf(false) }
    var experientialModels by remember { mutableStateOf<List<ChatModelOption>>(emptyList()) }
    var loadingExperientialModels by remember { mutableStateOf(false) }
    var experientialModelsError by remember { mutableStateOf("") }
    var experientialModelSearch by remember { mutableStateOf("") }
    var selectedModelInfo by remember { mutableStateOf<ChatModelOption?>(null) }
    var selectedProviderInfo by remember { mutableStateOf<Pair<String, String>?>(null) }
    var availableModels by remember { mutableStateOf<List<String>>(emptyList()) }
    var selectedModelType by remember { mutableStateOf("chat") }
    var testingProvider by remember { mutableStateOf(false) }
    fun switchApiProvider(url: String) {
        store.rememberApiKey(baseUrl, apiKey)
        baseUrl = url
        apiKey = store.apiKeyFor(url)
        providerTestStatus = if (apiKey.isBlank()) "برای این درگاه هنوز کلید ذخیره نشده؛ کلید مربوط به همان سرویس را وارد کن." else ""
        availableModels = emptyList()
    }
    val conversationStore = remember(chatUserId) { ConversationStore(context, chatUserId.takeIf { it.isNotBlank() }) }
    val conversationSyncClient = remember { ConversationSyncClient() }
    // Each app entry starts a fresh, empty chat; previous threads remain stored and accessible in History.
    var activeConversationId by remember(conversationStore) { mutableStateOf(conversationStore.create()) }
    var conversationReload by remember(conversationStore) { mutableStateOf(0) }
    var conversationCloudReady by remember(chatUserId) { mutableStateOf(chatUserId.isBlank()) }
    var conversationCloudSyncStatus by remember(chatUserId) { mutableStateOf("") }
    val messages = remember(conversationStore, activeConversationId, conversationReload) {
        mutableStateListOf<ChatMessage>().apply {
            addAll(conversationStore.load(activeConversationId).map {
                ChatMessage(it.text, it.fromUser, mediaPath = it.mediaPath, mediaKind = it.mediaKind, mediaPaths = it.mediaPaths)
            })
        }
    }
    var showConversationManager by remember(chatUserId) { mutableStateOf(false) }
    var conversationSearch by remember(chatUserId) { mutableStateOf("") }
    var showArchivedConversations by remember(chatUserId) { mutableStateOf(false) }
    var conversationRefresh by remember(chatUserId) { mutableStateOf(0) }
    var showDrawerChatHistory by remember(chatUserId) { mutableStateOf(false) }
    var updateNoticeLines by remember { mutableStateOf<List<String>>(emptyList()) }
    var showUpdateNotice by remember { mutableStateOf(false) }
    var renameConversationId by remember(chatUserId) { mutableStateOf<String?>(null) }
    var deleteConversationTarget by remember(chatUserId) { mutableStateOf<StoredConversation?>(null) }
    var renameConversationDraft by remember(chatUserId) { mutableStateOf("") }
    val dataStore = remember { AssistantDataStore(context) }
    val twinStore = remember { DigitalTwinStore(context) }
    // DNA insights stay local to this installation unless the user exports a backup.
    val cloudMemoryClient = remember { EmaMemoryClient() }
    val deepSearchClient = remember { DeepSearchClient() }
    var memories by remember { mutableStateOf(dataStore.memories()) }
    var cloudMemoryItems by remember { mutableStateOf<List<EmaCloudMemory>>(emptyList()) }
    var cloudLearningContextCache by remember(chatUserId) { mutableStateOf("") }
    var recentConversationContext by remember(activeConversationId) { mutableStateOf("") }
    var cloudMemorySyncEnabled by remember { mutableStateOf(dataStore.memorySyncEnabled()) }
    var cloudMemoryStatus by remember { mutableStateOf("") }
    var cloudMemoryLoading by remember { mutableStateOf(false) }
    var albumImages by remember { mutableStateOf(dataStore.images()) }
    var albumVideos by remember { mutableStateOf(dataStore.videos()) }
    val ledgerStore = remember { LedgerStore(context) }
    var ledgerEntries by remember { mutableStateOf(ledgerStore.entries()) }
    val assistantRouter = remember {
        AssistantActionRouter(
            ToolRegistry(
                listOf(
                    FinanceAssistantTool(ledgerStore),
                    SportsAssistantTool(context.applicationContext),
                    HealthAssistantTool(context.applicationContext),
                    TravelAssistantTool(context.applicationContext),
                    MemoryAssistantTool(dataStore),
                    JournalAssistantTool(context.applicationContext)
                )
            )
        )
    }
    var pendingAssistantAction by remember { mutableStateOf<AssistantAction?>(null) }
    var pendingJournalDetail by remember { mutableStateOf<String?>(null) }
    var pendingEmaPluginToolApproval by remember { mutableStateOf<PendingEmaPluginToolApproval?>(null) }
    var higgsfieldQuoteRef by remember { mutableStateOf("") }
    var higgsfieldQuoteSummary by remember { mutableStateOf("") }
    var higgsfieldQuotedPrompt by remember { mutableStateOf("") }
    var showFinance by remember { mutableStateOf(false) }
    var showHub by remember { mutableStateOf(false) }
    var showCommunicationHub by remember { mutableStateOf(false) }
    var showPluginCenter by remember { mutableStateOf(false) }
    var showEmaSocial by remember { mutableStateOf(false) }
    var showLiveConversation by remember { mutableStateOf(false) }
    var showGisooStudio by remember { mutableStateOf(false) }
    var showEmaPlusPicker by remember { mutableStateOf(false) }
    var emaPlusPickerStep by remember { mutableIntStateOf(0) }
    var emaPlusPickerCategory by remember { mutableStateOf("") }
    var showToolbarTutorial by remember { mutableStateOf(false) }
    var showGiftDialog by remember { mutableStateOf(false) }
    var toolbarTutorialStep by remember { mutableIntStateOf(0) }
    var toolbarModelBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarWalletBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarAppsBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarLiveBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarPlusBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarAttachBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarImageBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarMicBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarInputBounds by remember { mutableStateOf<Rect?>(null) }
    var toolbarSendBounds by remember { mutableStateOf<Rect?>(null) }
    LaunchedEffect(Unit) {
        // Refresh the public free-model catalog once when EMA starts; no user content or credentials are sent.
        launch {
            runCatching { EmaFreeAccessDiscovery.refresh(context) }
            runCatching { EmaMcpRegistryDiscovery.refresh(context) }
        }
        // The toolbar tutorial is intentionally disabled; the intro video is the only launch presentation.
        showToolbarTutorial = false
        toolbarTutorialPrefs.edit().putBoolean("top_toolbar_tutorial_v5_done", true).apply()
        onTutorialCompleted()
    }
    LaunchedEffect(loginGiftCredits) {
        if (loginGiftCredits > 0) {
            delay(900)
            if (loginGiftCredits > 0) showGiftDialog = true
        }
    }
    var gisooInitialCategory by remember { mutableStateOf("home") }
    var showTtsComposer by remember { mutableStateOf(false) }
    var showAudioTranscription by remember { mutableStateOf(false) }
    var showVoiceChanger by remember { mutableStateOf(false) }
    var selectedVoiceChangerModel by remember { mutableStateOf("gisoo:eleven-multilingual-sts-v2") }
    var showWallet by remember { mutableStateOf(false) }
    var showSupport by remember { mutableStateOf(false) }
    val billingClient = remember { BillingClient(BuildConfig.CHAT_GATEWAY_URL) }
    var creditBalance by remember { mutableLongStateOf(0L) }
    var creditBalanceLoaded by remember { mutableStateOf(false) }
    LaunchedEffect(chatAccessToken, showWallet, loginGiftCredits) {
        if (chatAccessToken.isBlank()) {
            creditBalance = 0L
            creditBalanceLoaded = true
        } else {
            runCatching { billingClient.balance(chatAccessToken) }
                .onSuccess {
                    creditBalance = it
                    creditBalanceLoaded = true
                }
        }
    }
    var showEvolution by remember { mutableStateOf(false) }
    var showWorkspace by remember { mutableStateOf(false) }
    var showProductLens by remember { mutableStateOf(false) }
    var showHealth by remember { mutableStateOf(false) }
    var showJournal by remember { mutableStateOf(false) }
    var showGames by remember { mutableStateOf(false) }
    var showDiscover by remember { mutableStateOf(false) }
    var showMusic by remember { mutableStateOf(false) }
    var showMusicStudio by remember { mutableStateOf(false) }
    var musicCreationStart by remember { mutableStateOf(false) }
    var showPodcast by remember { mutableStateOf(false) }
    var showVideoCreator by remember { mutableStateOf(false) }
    var showBeginnerVideo by remember { mutableStateOf(false) }
    var showProfessionalVideo by remember { mutableStateOf(false) }
    var chatToolbarHeightPx by remember { mutableIntStateOf(0) }
    var selectedProfessionalVideoModel by remember { mutableStateOf("auto-free") }
    var professionalVideoInitialPrompt by remember { mutableStateOf("") }
    var professionalVideoInitialReferenceBase64 by remember { mutableStateOf<String?>(null) }
    var musicStudioInitialPrompt by remember { mutableStateOf("") }
    var musicStudioInitialModelId by remember { mutableStateOf("") }
    var showTravel by remember { mutableStateOf(false) }
    var showSports by remember { mutableStateOf(false) }
    var showTrail by remember { mutableStateOf(false) }
    var showSocialAnalytics by remember { mutableStateOf(false) }
    var pendingPaidFeature by remember { mutableStateOf<String?>(null) }
    var showMarkets by remember { mutableStateOf(false) }
    var showWrapped by remember { mutableStateOf(false) }
    var showMemory by remember { mutableStateOf(false) }
    var showDigitalTwin by remember { mutableStateOf(false) }

    fun requestDnaAccess() {
        val activity = context as? FragmentActivity
        if (activity == null) {
            Toast.makeText(context, "امکان تأیید هویت در این لحظه وجود ندارد.", Toast.LENGTH_SHORT).show()
            return
        }
        val authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.DEVICE_CREDENTIAL
        val biometricManager = BiometricManager.from(context)
        if (biometricManager.canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            Toast.makeText(
                context,
                "برای ورود امن به بخش شناخت دیجیتال، ابتدا اثر انگشت یا قفل صفحه گوشی را در تنظیمات فعال کن.",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        val mainExecutor = java.util.concurrent.Executor { command ->
            Handler(Looper.getMainLooper()).post(command)
        }
        val prompt = BiometricPrompt(
            activity,
            mainExecutor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    showDigitalTwin = true
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    if (errorCode != BiometricPrompt.ERROR_USER_CANCELED &&
                        errorCode != BiometricPrompt.ERROR_CANCELED
                    ) {
                        Toast.makeText(context, "ورود به شناخت دیجیتال انجام نشد: $errString", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle("ورود امن به شناخت دیجیتال")
            .setSubtitle("برای مشاهده اطلاعات خصوصی، هویتت را تأیید کن.")
            .setAllowedAuthenticators(authenticators)
            .build()
        prompt.authenticate(promptInfo)
    }
    var showDailyPulse by remember { mutableStateOf(false) }
    var showAlbum by remember { mutableStateOf(false) }
    var showNews by remember { mutableStateOf(false) }
    var showMedication by remember { mutableStateOf(false) }
    var showPlanner by remember { mutableStateOf(false) }
    var showThinkRoom by remember { mutableStateOf(false) }
    var showFutureGateway by remember { mutableStateOf(false) }
    var memoryDraft by remember { mutableStateOf("") }
    var searchMode by remember { mutableStateOf(false) }
    var speechPaused by remember { mutableStateOf(false) }
    var speechJob by remember { mutableStateOf<Job?>(null) }
    val scope = rememberCoroutineScope()

    suspend fun syncConversationToCloud(conversationId: String) {
        if (chatUserId.isBlank() || !conversationCloudReady) return
        val token = chatAccessTokenProvider()
        if (token.isBlank()) throw IllegalStateException("نشست حساب برای همگام‌سازی گفت‌وگو در دسترس نیست.")
        val thread = conversationStore.list(includeArchived = true).firstOrNull { it.id == conversationId } ?: return
        conversationSyncClient.save(token, chatUserId, thread)
    }

    suspend fun deleteConversationFromCloud(conversationId: String) {
        if (chatUserId.isBlank() || !conversationCloudReady) return
        val token = chatAccessTokenProvider()
        if (token.isBlank()) throw IllegalStateException("نشست حساب برای حذف گفت‌وگوی ابری در دسترس نیست.")
        conversationSyncClient.delete(token, conversationId)
    }

    LaunchedEffect(conversationStore) {
        val cutoff = System.currentTimeMillis() - 10L * 24L * 60L * 60L * 1000L
        withContext(Dispatchers.IO) { conversationStore.pruneOlderThan(cutoff) }
        conversationRefresh++
    }

    LaunchedEffect(chatUserId, isEnglish) {
        val notices = mutableListOf<String>()
        val latestVersion = runCatching { EmaReleaseUpdateClient().latestVersionCode() }.getOrNull()
        if (latestVersion != null && latestVersion > BuildConfig.VERSION_CODE) {
            notices += if (isEnglish) "EMA version $latestVersion is available." else "نسخهٔ جدید ایما، شمارهٔ $latestVersion، آمادهٔ دریافت است."
        }

        val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
        if (token.isNotBlank()) {
            val catalog = runCatching {
                GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, token).models("all")
            }.getOrNull().orEmpty()
            if (catalog.isNotEmpty()) {
                val prefs = context.getSharedPreferences("ema_model_catalog_updates", Context.MODE_PRIVATE)
                val snapshotKey = "catalog_snapshot_v1"
                val hasSnapshot = prefs.contains(snapshotKey)
                val previous = runCatching {
                    org.json.JSONObject(prefs.getString(snapshotKey, "{}") ?: "{}")
                }.getOrDefault(org.json.JSONObject())
                val added = if (hasSnapshot) catalog.filterNot { previous.has(it.id) } else emptyList()
                val snapshot = org.json.JSONObject()
                catalog.forEach { item ->
                    snapshot.put(item.id, org.json.JSONObject()
                        .put("name", item.name)
                        .put("provider", item.provider))
                }
                prefs.edit().putString(snapshotKey, snapshot.toString())
                    .putLong("last_checked_at", System.currentTimeMillis()).apply()
                if (added.isNotEmpty()) {
                    val lines = added.take(6).joinToString("\n") { "• ${it.name} — ${it.provider}" }
                    val more = if (added.size > 6) {
                        if (isEnglish) "\n…and ${added.size - 6} more." else "\nو ${added.size - 6} مدل دیگر."
                    } else ""
                    notices += if (isEnglish) "New AI models were added to EMA:\n$lines$more"
                        else "مدل‌های هوش مصنوعی جدید به فهرست ایما اضافه شدند:\n$lines$more"
                }
            }
        }
        if (notices.isNotEmpty()) {
            updateNoticeLines = notices
            showUpdateNotice = true
        }
    }

    LaunchedEffect(chatUserId, conversationStore) {
        conversationCloudReady = chatUserId.isBlank()
        if (chatUserId.isBlank()) {
            conversationCloudSyncStatus = ""
            return@LaunchedEffect
        }
        conversationCloudSyncStatus = "در حال دریافت پیشینهٔ گفت‌وگوها…"
        try {
            val token = chatAccessTokenProvider()
            check(token.isNotBlank()) { "نشست حساب برای دریافت تاریخچه در دسترس نیست." }
            val retentionCutoff = System.currentTimeMillis() - 10L * 24L * 60L * 60L * 1000L
            runCatching { conversationSyncClient.deleteOlderThan(token, retentionCutoff) }
            val remote = conversationSyncClient.loadAll(token, 100)
                .filter { it.updatedAt >= retentionCutoff }
            val local = conversationStore.list(includeArchived = true)
            val localById = local.associateBy { it.id }
            val remoteById = remote.associateBy { it.id }
            val merged = (localById.keys + remoteById.keys).distinct().mapNotNull { id ->
                val localThread = localById[id]
                val cloudThread = remoteById[id]
                when {
                    localThread == null -> cloudThread?.toStoredConversation()
                    cloudThread == null -> localThread
                    localThread.updatedAt > cloudThread.updatedAt -> localThread
                    else -> cloudThread.toStoredConversation()
                }
            }
            // Keep the new empty session active; never restore the latest remote conversation automatically.
            val activeToKeep = activeConversationId
            conversationStore.replaceAll(merged, activeToKeep)
            activeConversationId = conversationStore.activeId()
            conversationReload++
            merged.forEach { thread ->
                val cloudThread = remoteById[thread.id]
                val isLocalOnlyWithMessages = cloudThread == null && thread.messages.isNotEmpty()
                val isLocalVersionNewer = cloudThread != null && thread.updatedAt > cloudThread.updatedAt
                if (isLocalOnlyWithMessages || isLocalVersionNewer) {
                    conversationSyncClient.save(token, chatUserId, thread)
                }
            }
            conversationCloudReady = true
            conversationCloudSyncStatus = "تاریخچهٔ گفت‌وگوها با حساب ایما همگام شد."
            conversationRefresh++
        } catch (failure: Exception) {
            conversationCloudReady = false
            conversationCloudSyncStatus = "همگام‌سازی تاریخچه انجام نشد: ${failure.message.orEmpty()}"
        }
    }

    val backupManager = remember(conversationStore) {
        NaeemBackupManager(ledgerStore, SportStore(context), TravelStore(context), dataStore, conversationStore)
    }
    var backupPassphrase by remember { mutableStateOf("") }
    var backupStatus by remember { mutableStateOf("") }
    val backupExportLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            val password = backupPassphrase
            scope.launch {
                try {
                    val json = withContext(Dispatchers.IO) { backupManager.exportEncrypted(password) }
                    withContext(Dispatchers.IO) {
                        context.contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray(Charsets.UTF_8)) }
                            ?: throw IllegalStateException("ساخت فایل پشتیبان ممکن نشد.")
                    }
                    backupStatus = "پشتیبان رمزگذاری‌شده با موفقیت ذخیره شد."
                } catch (e: Exception) {
                    backupStatus = e.message ?: "ساخت پشتیبان ناموفق بود."
                }
            }
        }
    }
    val backupImportLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val password = backupPassphrase
            scope.launch {
                try {
                    val json = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                            ?: throw IllegalStateException("خواندن فایل پشتیبان ممکن نشد.")
                    }
                    val summary = withContext(Dispatchers.IO) { backupManager.restoreEncrypted(json, password) }
                    ledgerEntries = ledgerStore.entries()
                    memories = dataStore.memories()
                    albumImages = dataStore.images()
                    albumVideos = dataStore.videos()
                    activeConversationId = conversationStore.activeId()
                    conversationReload++
                    pendingAssistantAction = null
                    backupStatus = "بازیابی انجام شد: " + summary.financeEntries + " تراکنش، " +
                        summary.workouts + " تمرین، " + summary.trips + " سفر، " + summary.memories +
                        " یادداشت، " + summary.conversations + " گفتگو و " + summary.images + " تصویر."
                } catch (e: Exception) {
                    backupStatus = e.message ?: "بازیابی پشتیبان ناموفق بود."
                }
            }
        }
    }
    val listState = rememberLazyListState()
    val client = remember { ChatClient() }
    LaunchedEffect(busy) {
        if (!busy) {
            thinkingProviderLabel = ""
            activeThinkingConnector = ""
        } else {
            thinkingProviderLabel = ""
            while (isActive && busy) {
                val label = client.lastProviderLabel
                if (label.isNotBlank()) thinkingProviderLabel = label
                delay(250)
            }
        }
    }
    val twinAnalyzer = remember { DigitalTwinAnalyzer(client) }
    suspend fun learnDna(userText: String, assistantText: String) {
        // Persist concrete life events locally before optional AI enrichment.
        // The green DNA marker is shown only when at least one local/cloud-backed
        // insight or journal record has actually been written.
        val capturedJournal = runCatching { DailyJournalStore(context).captureNarrative(userText) }
            .getOrDefault(emptyList())
        capturedJournal.forEach { item ->
            twinStore.addInsight(TwinInsight(item.title, item.detail, item.category, 100, "گفتگوی کاربر"))
        }
        val learned = capturedJournal.isNotEmpty() || if (twinStore.shouldAnalyze(userText)) {
            runCatching {
                twinAnalyzer.learn(
                    BuildConfig.CHAT_GATEWAY_URL,
                    chatAccessTokenProvider(),
                    userText,
                    assistantText,
                    twinStore,
                    messages.filter { it.fromUser }.takeLast(8).map { it.text }
                ).isNotEmpty()
            }.getOrDefault(false)
        } else false

        if (learned) {
            val index = messages.indexOfLast { it.fromUser && (it.text == userText || it.text.contains(userText)) }
                .takeIf { it >= 0 } ?: messages.indexOfLast { it.fromUser }
            if (index >= 0) messages[index] = messages[index].copy(dnaSaved = true)
        }
    }
    suspend fun sendChat(
        text: String,
        image: String? = null,
        imageAttachments: List<String> = emptyList(),
        paidFeature: String? = null,
        paidModelConfirmed: Boolean = false,
        approvedPaidCredits: Long = 0L,
        onTextDelta: suspend (String) -> Unit = {},
        onProviderSwitch: suspend (String) -> Unit = {}
    ): String {
        val confirmationText = text.trim().lowercase()
        val isShortConfirmation = listOf("بله", "آره", "اره", "تأیید", "تایید", "باشه", "اوکی", "انجام بده", "بساز", "اجرا کن", "yes", "y", "confirm", "approved", "do it", "go ahead")
            .any { confirmationText == it || confirmationText.startsWith("$it ") || confirmationText.startsWith("$it،") || confirmationText.startsWith("$it,") }
        if (!isShortConfirmation) {
            higgsfieldQuoteRef = ""
            higgsfieldQuoteSummary = ""
            higgsfieldQuotedPrompt = ""
        }
        val gateway = BuildConfig.CHAT_GATEWAY_URL.trim()
        check(gateway.isNotBlank()) {
            if (isEnglish) "EMA secure chat service is not configured. Please try again later."
            else "سرویس امن گفتگوی ایما هنوز روی سرور تنظیم نشده است. لطفاً کمی بعد دوباره تلاش کن."
        }
        suspend fun sendWithToken(token: String): String = if (paidFeature != null) {
            client.sendViaPaidGateway(gateway, token, paidFeature, model, text)
        } else {
            client.sendViaGateway(
                gateway, token, model, text, image,
                imageBase64List = imageAttachments,
                history = messages.dropLast(2).takeLast(24).map { it.fromUser to it.text },
                providerId = selectedChatProvider,
                allowPaid = paidModelConfirmed,
                approvedMaxCredits = approvedPaidCredits,
                // Higgsfield is a media-generation integration, never a conversational chat tool.
                mcpTools = JSONArray().apply {
                    val remote = EmaRemoteMcpConnector.openAiToolDefinitionsForChat(context)
                    for (i in 0 until remote.length()) put(remote.getJSONObject(i))
                }.takeIf { it.length() > 0 },
                onMcpToolCall = { call ->
                    withContext(Dispatchers.Main) {
                        activeThinkingConnector = when {
                            call.name.startsWith("github__") -> "github"
                            call.name.startsWith("higgsfield__") -> "higgsfield"
                            else -> ""
                        }
                    }
                    try {
                    when (call.name) {
                        "estimate_image_cost", "estimate_video_cost" -> {
                            val result = EmaMcpConnector.callHiggsfieldTool(context, call.name, call.arguments)
                            val resultBody = result.optJSONObject("result")
                            val structured = resultBody?.optJSONObject("structuredContent")
                            val contentText = resultBody?.optJSONArray("content")?.optJSONObject(0)?.optString("text").orEmpty()
                            val parsedContent = runCatching { JSONObject(contentText) }.getOrNull()
                            val payload = structured ?: parsedContent ?: resultBody ?: result
                            val quoteRef = payload.optString("quote_ref")
                            val quotedPrompt = call.arguments.optJSONObject("params")?.optString("prompt").orEmpty()
                            val cost = payload.optJSONObject("cost")
                            val credits = if (cost != null && cost.has("credits")) cost.optString("credits") else ""
                            withContext(Dispatchers.Main) {
                                higgsfieldQuoteRef = quoteRef
                                higgsfieldQuotedPrompt = quotedPrompt
                                higgsfieldQuoteSummary = if (credits.isNotBlank()) "برآورد هزینه: $credits اعتبار Higgsfield" else payload.toString().take(900)
                            }
                            result.toString()
                        }
                        "generate_image", "generate_video" -> {
                            val quoteRef = higgsfieldQuoteRef
                            val requestedPrompt = call.arguments.optJSONObject("params")?.optString("prompt").orEmpty()
                            val quoteMatchesRequest = requestedPrompt.isBlank() || higgsfieldQuotedPrompt.isBlank() || requestedPrompt == higgsfieldQuotedPrompt
                            if (quoteRef.isBlank() || !quoteMatchesRequest) {
                                "برای جلوگیری از اجرای بدون برآورد، ابتدا ابزار estimate_image_cost یا estimate_video_cost را اجرا کن و هزینه را به کاربر نشان بده."
                            } else {
                                val completion = CompletableDeferred<Boolean>()
                                withContext(Dispatchers.Main) {
                                    pendingEmaPluginToolApproval = PendingEmaPluginToolApproval(
                                        call = call,
                                        quoteSummary = higgsfieldQuoteSummary.ifBlank { "هزینه این عملیات باید پیش از اجرا تأیید شود." },
                                        completion = completion
                                    )
                                }
                                val approved = completion.await()
                                withContext(Dispatchers.Main) { pendingEmaPluginToolApproval = null }
                                if (!approved) {
                                    withContext(Dispatchers.Main) { higgsfieldQuoteRef = ""; higgsfieldQuoteSummary = ""; higgsfieldQuotedPrompt = "" }
                                    "کاربر اجرای تولید را لغو کرد؛ هیچ تصویری یا ویدئویی ساخته نشد و هزینه‌ای مصرف نشد."
                                } else {
                                    val approvedArguments = JSONObject(call.arguments.toString())
                                    val approvedParams = JSONObject(approvedArguments.optJSONObject("params")?.toString() ?: "{}")
                                    approvedParams.put("ref", quoteRef)
                                    approvedArguments.put("params", approvedParams)
                                    val result = EmaMcpConnector.callHiggsfieldTool(
                                        context, call.name, approvedArguments, userApprovedWrite = true
                                    )
                                    val media = EmaMcpConnector.saveMediaFromToolResult(context, result)
                                    withContext(Dispatchers.Main) {
                                        media.forEach { item ->
                                            messages.add(
                                                ChatMessage(
                                                    text = if (item.kind == "video") "ویدئوی ساخته‌شده با Higgsfield" else "تصویر ساخته‌شده با Higgsfield",
                                                    fromUser = false,
                                                    mediaPath = item.path,
                                                    mediaKind = item.kind
                                                )
                                            )
                                        }
                                        higgsfieldQuoteRef = ""
                                        higgsfieldQuoteSummary = ""
                                        higgsfieldQuotedPrompt = ""
                                    }
                                    result.toString()
                                }
                            }
                        }
                        else -> {
                            val remoteProvider = when {
                                call.name.startsWith("github__") -> EmaRemoteMcpProvider.GITHUB
                                else -> null
                            }
                            val result = if (remoteProvider != null) {
                                EmaRemoteMcpConnector.callTool(
                                    context, remoteProvider, call.name.substringAfter("__"), call.arguments
                                )
                            } else {
                                EmaMcpConnector.callHiggsfieldTool(context, call.name, call.arguments)
                            }
                            val media = EmaMcpConnector.saveMediaFromToolResult(context, result)
                            if (media.isNotEmpty()) {
                                withContext(Dispatchers.Main) {
                                    media.forEach { item ->
                                        messages.add(
                                            ChatMessage(
                                                text = if (item.kind == "video") "ویدئوی ساخته‌شده با Higgsfield" else "تصویر ساخته‌شده با Higgsfield",
                                                fromUser = false,
                                                mediaPath = item.path,
                                                mediaKind = item.kind
                                            )
                                        )
                                    }
                                }
                            }
                            result.toString()
                        }
                    }
                    } finally {
                        // Keep the connector badge visible for the full assistant/tool turn.
                        // LaunchedEffect(busy) clears it when the complete turn finishes.
                    }
                },
                onTextDelta = onTextDelta,
                onProviderSwitch = onProviderSwitch
            )
        }
        val currentAccessToken = chatAccessTokenProvider()
        check(currentAccessToken.isNotBlank()) {
            if (isEnglish) "Your session has expired. Please sign in again."
            else "نشست ورود منقضی شده؛ لطفاً دوباره وارد حساب شو."
        }
        return try {
            sendWithToken(currentAccessToken)
        } catch (failure: ChatGatewayException) {
            if (failure.statusCode != 401) throw failure
            // A server-side 401 can mean the locally cached access token was revoked
            // before its recorded expiry. Force one refresh and retry only once.
            val refreshedToken = chatAccessTokenRefreshProvider()
            check(refreshedToken.isNotBlank()) {
                if (isEnglish) "Your session expired. Please sign in again."
                else "نشست ورود معتبر نیست؛ لطفاً دوباره وارد حساب شو."
            }
            sendWithToken(refreshedToken)
        }
    }
    val imageClient = remember { ImageGenerationClient() }
    val textFilePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isNotEmpty()) {
            scope.launch {
                try {
                    val alreadySelected = maxOf(selectedChatImageBase64s.size, selectedFileName?.split(" · ")?.size ?: 0)
                    if (uris.size + alreadySelected > 5) throw IllegalStateException("در هر پیام حداکثر ۵ فایل می‌توانی پیوست کنی.")
                    val preparedImages = mutableListOf<String>()
                    val preparedImagePreviews = mutableListOf<androidx.compose.ui.graphics.ImageBitmap>()
                    val imageNames = mutableListOf<String>()
                    val documentParts = mutableListOf<String>()
                    val documentNames = mutableListOf<String>()
                    val videoNames = mutableListOf<String>()
                    var firstPreview: androidx.compose.ui.graphics.ImageBitmap? = null
                    withContext(Dispatchers.IO) {
                        uris.forEach { uri ->
                            val mime = context.contentResolver.getType(uri).orEmpty().lowercase()
                            if (mime.startsWith("image/")) {
                                val source = decodeSampledImage(context, uri, 1600)
                                    ?: throw IllegalStateException("خواندن یکی از تصاویر انتخاب‌شده ممکن نشد.")
                                val scale = minOf(1f, 1280f / maxOf(source.width, source.height).toFloat())
                                val resized = if (scale < 1f) Bitmap.createScaledBitmap(source, (source.width * scale).toInt().coerceAtLeast(1), (source.height * scale).toInt().coerceAtLeast(1), true) else source
                                val output = ByteArrayOutputStream()
                                if (!resized.compress(Bitmap.CompressFormat.JPEG, 82, output)) throw IllegalStateException("آماده‌سازی تصویر ناموفق بود.")
                                preparedImages += Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                                preparedImagePreviews += resized.asImageBitmap()
                                imageNames += uri.lastPathSegment?.substringAfterLast('/') ?: "تصویر"
                                if (firstPreview == null) firstPreview = resized.asImageBitmap()
                            } else if (mime.startsWith("video/")) {
                                val retriever = android.media.MediaMetadataRetriever()
                                try {
                                    retriever.setDataSource(context, uri)
                                    val durationMs = retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                                        ?: throw IllegalStateException("مدت ویدیوی انتخاب‌شده قابل‌خواندن نیست.")
                                    require(durationMs > 0L) { "ویدیوی انتخاب‌شده خالی یا نامعتبر است." }
                                    val availableFrameSlots = (5 - selectedChatImageBase64s.size - preparedImages.size).coerceAtLeast(0)
                                    require(availableFrameSlots > 0) { "برای پیوست این ویدیو، ظرفیت تصویرهای پیام پر شده است." }
                                    val frameCount = minOf(4, availableFrameSlots)
                                    var extractedFrames = 0
                                    for (frameIndex in 0 until frameCount) {
                                        val fraction = if (frameCount == 1) 0.5 else frameIndex.toDouble() / (frameCount - 1).toDouble()
                                        val frame = retriever.getFrameAtTime((durationMs * fraction * 1000.0).toLong(), android.media.MediaMetadataRetriever.OPTION_CLOSEST_SYNC) ?: continue
                                        val scale = minOf(1f, 1280f / maxOf(frame.width, frame.height).toFloat())
                                        val resized = if (scale < 1f) Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt().coerceAtLeast(1), (frame.height * scale).toInt().coerceAtLeast(1), true) else frame
                                        if (resized !== frame) frame.recycle()
                                        val output = ByteArrayOutputStream()
                                        if (!resized.compress(Bitmap.CompressFormat.JPEG, 82, output)) throw IllegalStateException("آماده‌سازی فریم ویدیو ناموفق بود.")
                                        preparedImages += Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                                        preparedImagePreviews += resized.asImageBitmap()
                                        if (firstPreview == null) firstPreview = resized.asImageBitmap()
                                        extractedFrames++
                                    }
                                    require(extractedFrames > 0) { "استخراج فریم از ویدیوی انتخاب‌شده ناموفق بود." }
                                    val videoName = uri.lastPathSegment?.substringAfterLast('/') ?: "ویدیو"
                                    videoNames += videoName
                                    documentParts += "===== ویدیو: $videoName =====\nاین ویدیو برای تحلیل به $extractedFrames فریم کلیدی تبدیل و همراه پیام ارسال شده است. لطفاً ترتیب فریم‌ها و تغییرات قابل‌مشاهده را در تحلیل در نظر بگیر."
                                } finally {
                                    runCatching { retriever.release() }
                                }
                            } else {
                                val item = DocumentTextExtractor.extract(context, uri)
                                documentParts += "===== ${item.fileName} (${item.format}) =====\n${item.text}"
                                documentNames += item.fileName
                            }
                        }
                    }
                    val combined = documentParts.joinToString("\n\n")
                    val allText = listOfNotNull(selectedFileText, combined.takeIf { it.isNotBlank() }).joinToString("\n\n")
                    if (allText.length > 120_000) throw IllegalStateException("مجموع متن فایل‌ها بیش از ۱۲۰ هزار نویسه است؛ لطفاً فایل‌های کوچک‌تری انتخاب کن.")
                    selectedChatImageBase64s = (selectedChatImageBase64s + preparedImages).take(5)
                    selectedChatImagePreviews = (selectedChatImagePreviews + preparedImagePreviews).take(5)
                    if (selectedChatImageBase64s.isNotEmpty()) selectedImageBase64 = selectedChatImageBase64s.first()
                    if (selectedImage == null) selectedImage = firstPreview
                    selectedFileText = allText.takeIf { it.isNotBlank() }
                    val previousNames = selectedFileName?.split(" · ")?.filter { it.isNotBlank() }.orEmpty()
                    selectedFileName = (previousNames + imageNames + documentNames + videoNames).distinct().joinToString(" · ").take(240)
                    error = ""
                } catch (e: Exception) {
                    error = e.message ?: "خواندن فایل ناموفق بود."
                }
            }
        }
    }
    var pendingImageDownloadFile by remember { mutableStateOf<File?>(null) }
    var pendingVideoDownloadFile by remember { mutableStateOf<File?>(null) }
    suspend fun copyGalleryFileToUri(source: File, uri: android.net.Uri) {
        withContext(Dispatchers.IO) {
            val output = context.contentResolver.openOutputStream(uri)
                ?: throw IllegalStateException("ذخیره فایل در حافظه گوشی ممکن نشد.")
            output.use { stream -> source.inputStream().use { input -> input.copyTo(stream) } }
        }
    }
    val imageDownloadLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/jpeg")) { uri ->
        val source = pendingImageDownloadFile
        if (uri != null && source?.isFile == true) {
            scope.launch {
                runCatching { copyGalleryFileToUri(source, uri) }
                    .onSuccess { Toast.makeText(context, "تصویر با موفقیت ذخیره شد.", Toast.LENGTH_SHORT).show() }
                    .onFailure { Toast.makeText(context, "دانلود تصویر ناموفق بود: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }
    val videoDownloadLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("video/mp4")) { uri ->
        val source = pendingVideoDownloadFile
        if (uri != null && source?.isFile == true) {
            scope.launch {
                runCatching { copyGalleryFileToUri(source, uri) }
                    .onSuccess { Toast.makeText(context, "ویدیو با موفقیت ذخیره شد.", Toast.LENGTH_SHORT).show() }
                    .onFailure { Toast.makeText(context, "دانلود ویدیو ناموفق بود: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            // GetContent grants temporary read access to gallery, photo-picker and cloud providers.
            // Decode immediately while the activity result grant is active.
            scope.launch {
                try {
                    val source = withContext(Dispatchers.IO) { decodeSampledImage(context, uri, 1600) }
                        ?: throw IllegalStateException("خواندن تصویر انتخاب‌شده ممکن نشد؛ تصویر را از حافظه گوشی دوباره انتخاب کن.")
                    if (source.width <= 0 || source.height <= 0) throw IllegalStateException("فایل انتخاب‌شده تصویر معتبر نیست.")
                    val scale = minOf(1f, 1280f / maxOf(source.width, source.height).toFloat())
                    val resized = if (scale < 1f) Bitmap.createScaledBitmap(source, (source.width * scale).toInt().coerceAtLeast(1), (source.height * scale).toInt().coerceAtLeast(1), true) else source
                    val output = ByteArrayOutputStream()
                    if (!resized.compress(Bitmap.CompressFormat.JPEG, 82, output)) throw IllegalStateException("آماده‌سازی تصویر ناموفق بود.")
                    selectedImageBase64 = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                    selectedChatImageBase64s = listOfNotNull(selectedImageBase64)
                    selectedChatImagePreviews = listOf(resized.asImageBitmap())
                    selectedImage = resized.asImageBitmap()
                    imageMode = false
                    error = ""
                } catch (e: Exception) {
                    selectedImageBase64 = null
                    selectedImage = null
                    error = e.message ?: "خطا در آماده‌سازی تصویر"
                }
            }
        }
    }
    var showCameraCapture by remember { mutableStateOf(false) }
    val audioClient = remember { AudioSpeechClient() }
    var mediaPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var welcomeAudioPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var welcomeTrackPlayed by remember { mutableStateOf(false) }
    var welcomeAudioLevel by remember { mutableFloatStateOf(0f) }
    var welcomeVisualizer by remember { mutableStateOf<android.media.audiofx.Visualizer?>(null) }
    DisposableEffect(Unit) {
        onDispose {
            welcomeAudioPlayer?.runCatching { stop() }
            welcomeAudioPlayer?.runCatching { release() }
            welcomeVisualizer?.runCatching { enabled = false; release() }
            welcomeVisualizer = null
            welcomeAudioPlayer = null
        }
    }
    var speechPlaying by remember { mutableStateOf(false) }
    var speechCaption by remember { mutableStateOf("") }
    var speechCaptionVisibleWords by remember { mutableIntStateOf(0) }
    var conversationMode by remember { mutableStateOf(false) }
    val currentConversationMode by rememberUpdatedState(conversationMode)
    var startVoiceCapture by remember { mutableStateOf<(() -> Unit)?>(null) }
    var stopVoiceCapture by remember { mutableStateOf<(() -> Unit)?>(null) }
    var showVoiceHelp by remember { mutableStateOf(false) }
    var showComposerMenu by remember { mutableStateOf(false) }
    var showComposerModeMenu by remember { mutableStateOf(false) }

    fun releasePlaybackVisualizer() {
        welcomeVisualizer?.runCatching { enabled = false; release() }
        welcomeVisualizer = null
        welcomeAudioLevel = 0f
    }

    fun attachPlaybackVisualizer(player: MediaPlayer) {
        if (context.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) return
        releasePlaybackVisualizer()
        runCatching {
            val meter = android.media.audiofx.Visualizer(player.audioSessionId)
            meter.captureSize = android.media.audiofx.Visualizer.getCaptureSizeRange()[1]
            meter.setDataCaptureListener(object : android.media.audiofx.Visualizer.OnDataCaptureListener {
                override fun onWaveFormDataCapture(v: android.media.audiofx.Visualizer?, waveform: ByteArray?, samplingRate: Int) {
                    val samples = waveform ?: return
                    if (samples.isEmpty()) return
                    var sum = 0.0
                    for (sample in samples) {
                        val centered = (sample.toInt() and 0xFF) - 128
                        sum += centered * centered
                    }
                    val measured = (kotlin.math.sqrt(sum / samples.size) / 128.0 * 3.2).toFloat().coerceIn(0f, 1f)
                    Handler(Looper.getMainLooper()).post {
                        val previous = welcomeAudioLevel
                        val smoothing = if (measured > previous) 0.42f else 0.18f
                        welcomeAudioLevel = previous + (measured - previous) * smoothing
                    }
                }
                override fun onFftDataCapture(v: android.media.audiofx.Visualizer?, fft: ByteArray?, samplingRate: Int) = Unit
            }, android.media.audiofx.Visualizer.getMaxCaptureRate() / 2, true, false)
            meter.enabled = true
            welcomeVisualizer = meter
        }
    }

    fun stopSpeech() {
        speechJob?.cancel()
        speechJob = null
        mediaPlayer?.runCatching { stop() }
        mediaPlayer?.runCatching { release() }
        mediaPlayer = null
        releasePlaybackVisualizer()
        speechPlaying = false
        speechPaused = false
        speechCaptionVisibleWords = 0
    }

    fun playLocalWelcomeGreeting() {
        // Audio-only EMA welcome sound. This flow never opens or plays a video.
        // Do not fall back to Android TTS here: on some devices it produces hiss/static.
        welcomeAudioPlayer?.runCatching { stop() }
        welcomeAudioPlayer?.runCatching { release() }
        val player = MediaPlayer()
        welcomeAudioPlayer = player
        runCatching {
            player.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )
            player.setDataSource("https://d2ol7oe51mr4n9.cloudfront.net/user_3LJBYNPO9aE8CSFfEtbq4j6U6fY/69503153-1ce0-4db0-8928-c21578b71f23.mp3")
            player.setOnPreparedListener { prepared ->
                if (welcomeAudioPlayer === prepared) {
                    prepared.start()
                    runCatching {
                        val visualizer = android.media.audiofx.Visualizer(prepared.audioSessionId)
                        visualizer.captureSize = android.media.audiofx.Visualizer.getCaptureSizeRange()[1]
                        visualizer.setDataCaptureListener(object : android.media.audiofx.Visualizer.OnDataCaptureListener {
                            override fun onWaveFormDataCapture(v: android.media.audiofx.Visualizer?, waveform: ByteArray?, samplingRate: Int) {
                                val samples = waveform ?: return
                                if (samples.isEmpty()) return
                                var sum = 0.0
                                for (sample in samples) {
                                    val centered = (sample.toInt() and 0xFF) - 128
                                    sum += centered * centered
                                }
                                val rms = kotlin.math.sqrt(sum / samples.size) / 128.0
                                Handler(Looper.getMainLooper()).post {
                                    welcomeAudioLevel = (rms * 3.2).toFloat().coerceIn(0f, 1f)
                                }
                            }
                            override fun onFftDataCapture(v: android.media.audiofx.Visualizer?, fft: ByteArray?, samplingRate: Int) = Unit
                        }, android.media.audiofx.Visualizer.getMaxCaptureRate() / 2, true, false)
                        visualizer.enabled = true
                        welcomeVisualizer = visualizer
                    }
                }
            }
            player.setOnCompletionListener { completed ->
                welcomeVisualizer?.runCatching { enabled = false; release() }
                welcomeVisualizer = null
                welcomeAudioLevel = 0f
                completed.release()
                if (welcomeAudioPlayer === completed) welcomeAudioPlayer = null
            }
            player.setOnErrorListener { failed, _, _ ->
                failed.release()
                if (welcomeAudioPlayer === failed) welcomeAudioPlayer = null
                true
            }
            player.prepareAsync()
        }.onFailure {
            player.runCatching { release() }
            if (welcomeAudioPlayer === player) welcomeAudioPlayer = null
        }
    }

    suspend fun speakWithDeviceTts(text: String) {
        suspendCancellableCoroutine<Unit> { continuation ->
            lateinit var engine: TextToSpeech
            var finished = false
            fun finish(failure: Throwable? = null) {
                if (finished) return
                finished = true
                runCatching { engine.shutdown() }
                if (continuation.isActive) {
                    if (failure == null) continuation.resume(Unit)
                    else continuation.resumeWithException(failure)
                }
            }
            engine = TextToSpeech(context) { status ->
                if (status != TextToSpeech.SUCCESS) {
                    finish(IllegalStateException("موتور گفتار گوشی آماده نشد."))
                    return@TextToSpeech
                }
                runCatching {
                    engine.setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                    )
                }
                val persianVoices = engine.voices.orEmpty()
                    .filter { it.locale.language.equals("fa", ignoreCase = true) }
                val selectedVoice = persianVoices
                    .filterNot { it.isNetworkConnectionRequired }
                    .maxByOrNull { it.quality }
                    ?: persianVoices.maxByOrNull { it.quality }
                if (selectedVoice == null) {
                    finish(IllegalStateException("صدای فارسی روی گوشی نصب یا فعال نیست؛ برای جلوگیری از پخش خش‌خش، صدای نامعتبر پخش نشد. در تنظیمات ایما «صدای روان ایما» را انتخاب کن یا بستهٔ صدای فارسی گوشی را نصب کن."))
                    return@TextToSpeech
                }
                val languageResult = engine.setLanguage(java.util.Locale("fa", "IR"))
                if (languageResult == TextToSpeech.LANG_MISSING_DATA || languageResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                    finish(IllegalStateException("موتور گفتار گوشی زبان فارسی را پشتیبانی نمی‌کند؛ بستهٔ صدای فارسی را نصب کن یا صدای روان ایما را انتخاب کن."))
                    return@TextToSpeech
                }
                val voiceResult = engine.setVoice(selectedVoice)
                if (voiceResult == TextToSpeech.ERROR) {
                    finish(IllegalStateException("صدای فارسی گوشی قابل فعال‌سازی نیست."))
                    return@TextToSpeech
                }
                engine.setSpeechRate(0.96f)
                engine.setPitch(1.0f)
                engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) { finish() }
                    override fun onError(utteranceId: String?) {
                        finish(IllegalStateException("پخش صدای فارسی گوشی ناموفق بود."))
                    }
                })
                val result = engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "ema-device-tts-${System.currentTimeMillis()}")
                if (result == TextToSpeech.ERROR) finish(IllegalStateException("موتور گفتار گوشی نتوانست متن را بخواند."))
            }
            continuation.invokeOnCancellation {
                runCatching { engine.stop() }
                runCatching { engine.shutdown() }
            }
        }
    }

    fun isSpeechCreditError(failure: Throwable): Boolean {
        val detail = generateSequence(failure) { it.cause }.joinToString(" ") { it.message.orEmpty() }
        return listOf("HTTP 402", "INSUFFICIENT_AI_CREDIT", "PAID_ACCESS_REQUIRED", "اعتبار کیف پول", "اعتبار برای ساخت صدا کافی نیست")
            .any { detail.contains(it, ignoreCase = true) }
    }

    fun playAnswer(
        text: String,
        continueListening: Boolean = false,
        costConfirmed: Boolean = false,
        localOnly: Boolean = false
    ) {
        if (responseVoiceMode == "free" && !localOnly) {
            playAnswer(text, continueListening, costConfirmed = true, localOnly = true)
            return
        }
        if (!costConfirmed && !localOnly) {
            if (speechEstimateLoading) return
            pendingSpeechText = text
            pendingSpeechContinueListening = continueListening
            speechEstimateLoading = true
            error = ""
            scope.launch {
                try {
                    val token = chatAccessTokenProvider()
                    check(token.isNotBlank()) { "برای برآورد هزینه صدای فارسی وارد حساب شو." }
                    val chunks = audioClient.splitText(text)
                    check(chunks.isNotEmpty()) { "متنی برای تبدیل به گفتار وجود ندارد." }
                    val budgets = mutableListOf<Long>()
                    var balance = Long.MAX_VALUE
                    var selectedModel = store.speechModel()
                    chunks.forEachIndexed { index, chunk ->
                        val estimate = audioClient.estimateViaGateway(
                            BuildConfig.CHAT_GATEWAY_URL, token, chunk, selectedModel
                        )
                        val returnedModel = estimate.optString("model").ifBlank { selectedModel }
                        if (index == 0 && returnedModel.isNotBlank() && returnedModel != selectedModel) {
                            selectedModel = returnedModel
                            store.saveModelFor("audio_tts", selectedModel)
                        }
                        val baseCredits = estimate.optLong("estimatedCredits", 0L)
                        if (baseCredits <= 0L) throw IllegalStateException("تعرفه مدل گفتار قابل برآورد نیست؛ هیچ صدایی ساخته نشد.")
                        budgets.add(kotlin.math.ceil(baseCredits * 1.15).toLong().coerceAtLeast(1L))
                        balance = minOf(balance, estimate.optLong("balanceCredits", 0L))
                    }
                    val totalApproved = budgets.sum()
                    pendingSpeechChunkBudgets = budgets
                    pendingSpeechEstimateCredits = totalApproved
                    pendingSpeechCanAfford = balance >= totalApproved
                    showSpeechCostConfirm = true
                } catch (e: Exception) {
                    pendingSpeechChunkBudgets = emptyList()
                    pendingSpeechEstimateCredits = 0L
                    pendingSpeechCanAfford = false
                    error = e.message ?: "برآورد هزینه صدای فارسی ناموفق بود."
                } finally {
                    speechEstimateLoading = false
                }
            }
            return
        }
        stopSpeech()
        speechJob = scope.launch {
            speechPlaying = true
            speechPaused = false
            speechCaption = text
            speechCaptionVisibleWords = 0
            try {
                val textChunks = audioClient.splitText(text)
                for ((chunkIndex, textChunk) in textChunks.withIndex()) {
                    if (!isActive) break
                    if (localOnly) {
                        speakWithDeviceTts(textChunk)
                        speechCaptionVisibleWords = (speechCaptionVisibleWords + textChunk.trim().split(Regex("\\s+")).size)
                            .coerceAtMost(speechCaption.split(Regex("\\s+")).size)
                        continue
                    }
                    // Paid speech is sent only after the estimate dialog has approved a per-chunk ceiling.
                    val approvedChunkCredits = pendingSpeechChunkBudgets.getOrNull(chunkIndex) ?: 0L
                    if (approvedChunkCredits <= 0L) throw IllegalStateException("سقف هزینه این بخش از گفتار تأیید نشده است.")
                    val audioBytes = try {
                        val freshToken = chatAccessTokenProvider()
                        if (freshToken.isBlank()) {
                            throw IllegalStateException("برای صدای روان ایما وارد حساب شو؛ یا در تنظیمات حالت صدای رایگان گوشی را انتخاب کن.")
                        }
                        audioClient.synthesizeViaGateway(BuildConfig.CHAT_GATEWAY_URL, freshToken, textChunk, store.speechModel(), responseVoiceId, approvedChunkCredits)
                    } catch (first: Exception) {
                        if (!first.message.orEmpty().contains("HTTP 401")) throw first
                        val refreshedToken = chatAccessTokenRefreshProvider()
                        if (refreshedToken.isBlank()) {
                            throw IllegalStateException("نشست حساب منقضی شده است؛ دوباره وارد حساب شو.")
                        }
                        try {
                            audioClient.synthesizeViaGateway(BuildConfig.CHAT_GATEWAY_URL, refreshedToken, textChunk, store.speechModel(), responseVoiceId, approvedChunkCredits)
                        } catch (retry: Exception) {
                            throw retry
                        }
                    }
                    val generatedFile = File(context.cacheDir, "naeem_tts_${System.currentTimeMillis()}.mp3")
                    generatedFile.writeBytes(audioBytes)
                    val player = MediaPlayer()
                    mediaPlayer = player
                    suspendCancellableCoroutine<Unit> { continuation ->
                        player.setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                .build()
                        )
                        player.setVolume(1f, 1f)
                        player.setDataSource(generatedFile.absolutePath)
                        player.setOnCompletionListener { completed ->
                            if (mediaPlayer === completed) mediaPlayer = null
                            releasePlaybackVisualizer()
                            completed.release()
                            generatedFile.delete()
                            if (continuation.isActive) continuation.resume(Unit)
                        }
                        player.setOnErrorListener { failed, _, _ ->
                            if (mediaPlayer === failed) mediaPlayer = null
                            releasePlaybackVisualizer()
                            failed.release()
                            generatedFile.delete()
                            if (continuation.isActive) continuation.resumeWithException(IllegalStateException("پخش یکی از بخش‌های صدای فارسی ناموفق بود."))
                            true
                        }
                        player.setOnPreparedListener { prepared ->
                            if (continuation.isActive) {
                                prepared.start()
                                attachPlaybackVisualizer(prepared)
                                val wordsInChunk = textChunk.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
                                scope.launch {
                                    val wordDelay = (prepared.duration.toLong() / wordsInChunk.size.coerceAtLeast(1)).coerceIn(110L, 650L)
                                    wordsInChunk.forEach {
                                        if (!isActive || !speechPlaying) return@launch
                                        speechCaptionVisibleWords = (speechCaptionVisibleWords + 1).coerceAtMost(speechCaption.split(Regex("\\s+")).size)
                                        delay(wordDelay)
                                    }
                                }
                            }
                        }
                        continuation.invokeOnCancellation {
                            runCatching { player.release() }
                            generatedFile.delete()
                            if (mediaPlayer === player) mediaPlayer = null
                        }
                        player.prepareAsync()
                    }
                }
                if (continueListening && currentConversationMode && !busy) startVoiceCapture?.invoke()
            } catch (e: Exception) {
                if (isActive) error = e.message ?: "ساخت یا پخش صدای فارسی ناموفق بود."
            } finally {
                mediaPlayer?.runCatching { release() }
                mediaPlayer = null
                releasePlaybackVisualizer()
                speechPlaying = false
                speechPaused = false
                speechJob = null
                pendingSpeechChunkBudgets = emptyList()
                pendingSpeechEstimateCredits = 0L
                pendingSpeechCanAfford = false
            }
        }
    }

    fun pauseOrResumeSpeech() {
        val player = mediaPlayer ?: return
        runCatching {
            if (speechPaused) { player.start(); speechPaused = false }
            else if (player.isPlaying) { player.pause(); speechPaused = true }
        }
    }


    suspend fun routeAssistantIntent(question: String): String? {
        val journal = DailyJournalStore(context)
        fun mirrorSuccessfulWrite(module: AssistantModule, operation: String) {
            if (question.contains("روزنگار") || question.contains("گزارش روزانه")) return
            val captured = journal.captureNarrative(question)
            if (captured.isEmpty()) {
                val category = when (module) {
                    AssistantModule.SPORTS -> "ورزش"
                    AssistantModule.HEALTH -> "تغذیه و سلامت"
                    AssistantModule.TRAVEL -> "سفر و طبیعت"
                    AssistantModule.FINANCE -> "مالی و خرید"
                    else -> "شخصی"
                }
                journal.add(category, operation, question)
            }
        }
        return when (val resolution = PersianAssistantIntentResolver.resolve(question, TravelStore(context).load())) {
            AssistantIntentResolution.NoMatch -> {
                val captured = if (question.contains("روزنگار") || question.contains("گزارش روزانه")) emptyList() else journal.captureNarrative(question)
                if (captured.isEmpty()) null else "روایتت در روزنگار ثبت شد (${captured.size} مورد)."
            }
            is AssistantIntentResolution.Clarify -> resolution.question
            is AssistantIntentResolution.Ready -> {
                if (resolution.action.operation == "add_notebook_note") {
                    runCatching {
                        val saved = dataStore.addNotebookNote(resolution.action.parameters["note"].orEmpty())
                        showPlanner = true
                        val dateLabel = java.text.SimpleDateFormat("yyyy/MM/dd", java.util.Locale("fa", "IR")).format(java.util.Date(saved.createdAt))
                        "یادداشت با موفقیت در نوت‌بوک ذخیره شد.\nعنوان: ${saved.title}\nتاریخ: $dateLabel\nکد: ${saved.code}"
                    }.getOrElse { error ->
                        "یادداشت ذخیره نشد: ${error.message ?: "خطای نامشخص"}"
                    }
                } else {
                    when (val routed = assistantRouter.route(resolution.action)) {
                        is ActionRouteResult.Completed -> {
                            ledgerEntries = ledgerStore.entries()
                            memories = dataStore.memories()
                            when (resolution.action.module) {
                                AssistantModule.FINANCE -> showFinance = true
                                AssistantModule.SPORTS -> showSports = true
                                AssistantModule.HEALTH -> showHealth = true
                                AssistantModule.TRAVEL -> showTravel = true
                                else -> Unit
                            }
                            if (resolution.action.access == ActionAccess.WRITE && routed.result.success)
                                mirrorSuccessfulWrite(resolution.action.module, resolution.action.operation)
                            routed.result.message
                        }
                        is ActionRouteResult.ConfirmationRequired -> {
                            val spokenCompletedWorkout = routed.action.module == AssistantModule.SPORTS &&
                                routed.action.operation == "add_workout" &&
                                listOf("ورزش کردم", "تمرین کردم", "باشگاه رفتم", "دویدم", "پیاده‌روی کردم",
                                    "دوچرخه‌سواری کردم", "شنا کردم", "زدم", "انجام دادم", "ثبت کن", "ثبتش کن")
                                    .any { question.replace('ي', 'ی').replace('ك', 'ک').contains(it) }
                            if (spokenCompletedWorkout) {
                                when (val saved = assistantRouter.confirm(routed.action.id)) {
                                    is ActionRouteResult.Completed -> {
                                        showSports = true
                                        mirrorSuccessfulWrite(routed.action.module, routed.action.operation)
                                        saved.result.message + " در باشگاه ورزش و روزنگار ثبت شد."
                                    }
                                    is ActionRouteResult.ClarificationRequired -> saved.question
                                    is ActionRouteResult.Rejected -> saved.reason
                                    is ActionRouteResult.Failed -> saved.reason
                                    is ActionRouteResult.ConfirmationRequired -> {
                                        pendingAssistantAction = routed.action
                                        pendingJournalDetail = question
                                        assistantActionPreview(routed.action)
                                    }
                                }
                            } else {
                                pendingAssistantAction = routed.action
                                pendingJournalDetail = question
                                assistantActionPreview(routed.action)
                            }
                        }
                        is ActionRouteResult.ClarificationRequired -> routed.question
                        is ActionRouteResult.Rejected -> routed.reason
                        is ActionRouteResult.Failed -> routed.reason
                    }
                }
            }
        }
    }
    fun confirmPendingAssistantAction() {
        val action = pendingAssistantAction ?: return
        scope.launch {
            when (val result = assistantRouter.confirm(action.id)) {
                is ActionRouteResult.Completed -> {
                    ledgerEntries = ledgerStore.entries()
                    memories = dataStore.memories()
                    when (action.module) {
                        AssistantModule.FINANCE -> showFinance = true
                        AssistantModule.SPORTS -> showSports = true
                        AssistantModule.HEALTH -> showHealth = true
                        AssistantModule.TRAVEL -> showTravel = true
                        else -> Unit
                    }
                    pendingJournalDetail?.let { detail ->
                        val journal = DailyJournalStore(context)
                        val captured = journal.captureNarrative(detail)
                        if (captured.isEmpty()) {
                            val category = when (action.module) {
                                AssistantModule.SPORTS -> "ورزش"
                                AssistantModule.HEALTH -> "تغذیه و سلامت"
                                AssistantModule.TRAVEL -> "سفر و طبیعت"
                                AssistantModule.FINANCE -> "مالی و خرید"
                                else -> "شخصی"
                            }
                            journal.add(category, action.operation, detail)
                        }
                    }
                    pendingJournalDetail = null
                    messages.add(ChatMessage(result.result.message, false))
                }
                is ActionRouteResult.ClarificationRequired -> messages.add(ChatMessage(result.question, false))
                is ActionRouteResult.Rejected -> messages.add(ChatMessage(result.reason, false))
                is ActionRouteResult.Failed -> messages.add(ChatMessage(result.reason, false))
                is ActionRouteResult.ConfirmationRequired -> Unit
            }
            pendingAssistantAction = null
        }
    }

    val groqVoiceRecorder = remember { EmaVoiceRecorder(context) }
    LaunchedEffect(listening) {
        if (listening) {
            while (listening) {
                val amplitude = groqVoiceRecorder.currentAmplitude()
                val normalized = if (amplitude < 180) 0f else
                    (Math.pow((amplitude / 32767f).coerceIn(0f, 1f).toDouble(), 0.32).toFloat() * 1.55f).coerceIn(0f, 1f)
                val previous = welcomeAudioLevel
                val response = if (normalized > previous) 0.78f else 0.20f
                welcomeAudioLevel = previous + (normalized - previous) * response
                delay(45)
            }
        } else if (!speechPlaying) {
            welcomeAudioLevel = 0f
        }
    }
    val groqSpeechClient = remember { GroqSpeechClient() }
    val microphonePermissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startVoiceCapture?.invoke()
        else {
            listening = false
            conversationMode = false
            error = "برای ضبط و تشخیص گفتار، اجازه دسترسی به میکروفون لازم است."
        }
    }

    val beginListening = remember {
        {
            // Never auto-select a paid transcription model. Fresh installs use the free Groq route.
            if (store.modelFor("audio_stt").isBlank()) {
                store.saveModelFor("audio_stt", "groq:whisper-large-v3-turbo")
            }
            if (context.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                microphonePermissionLauncher.launch(android.Manifest.permission.RECORD_AUDIO)
            } else {
                try {
                    groqVoiceRecorder.start()
                    listening = true
                    error = ""
                } catch (e: Exception) {
                    listening = false
                    conversationMode = false
                    error = e.message ?: "شروع ضبط صدا ممکن نشد."
                }
            }
        }
    }

    suspend fun transcribeRecordedAudio(
        audioFile: java.io.File,
        modelId: String,
        allowPaid: Boolean = false,
        approvedMaxCredits: Long = 0L
    ): String {
        val token = chatAccessTokenProvider()
        return try {
            groqSpeechClient.transcribeViaGateway(
                BuildConfig.CHAT_GATEWAY_URL, token, audioFile, modelId, allowPaid, approvedMaxCredits
            ).trim()
        } catch (first: Exception) {
            if (!first.message.orEmpty().contains("HTTP 401")) throw first
            val refreshedToken = chatAccessTokenRefreshProvider()
            check(refreshedToken.isNotBlank()) { "نشست ورود منقضی شده؛ دوباره وارد حساب شو." }
            groqSpeechClient.transcribeViaGateway(
                BuildConfig.CHAT_GATEWAY_URL, refreshedToken, audioFile, modelId, allowPaid, approvedMaxCredits
            ).trim()
        }
    }

    val endListening = remember {
        {
            if (listening) {
                listening = false
                conversationMode = false
                val recordedFile = runCatching { groqVoiceRecorder.stop() }.getOrElse {
                    error = it.message ?: "ضبط صدا ناموفق بود."
                    null
                }
                if (recordedFile != null) {
                    val selectedSttModel = store.modelFor("audio_stt").ifBlank { "groq:whisper-large-v3-turbo" }
                    error = ""
                    if (selectedSttModel.startsWith("gisoo:")) {
                        busy = true
                        scope.launch {
                            try {
                                val token = chatAccessTokenProvider()
                                val modelId = selectedSttModel.removePrefix("gisoo:")
                                val option = GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, token)
                                    .models("audio_stt").firstOrNull { it.id == modelId }
                                    ?: throw IllegalStateException("مدل انتخاب‌شده دیگر در فهرست زنده فعال نیست.")
                                val minutes = kotlin.math.ceil(recordedFile.length() / 480000.0).toInt().coerceAtLeast(1)
                                val rates = option.pricingRates
                                val perMinute = rates["per_minute"] ?: rates["per_minute_credits"] ?: rates["usd_per_minute"] ?: 0.0
                                val perSecond = rates["per_second"] ?: 0.0
                                val perRequest = rates["per_request"] ?: 0.0
                                val perMillion = rates["input_per_million"] ?: rates["output_per_million"] ?: 0.0
                                val baseEstimate = when {
                                    perMinute > 0 -> kotlin.math.ceil(perMinute * minutes).toLong()
                                    perSecond > 0 -> kotlin.math.ceil(perSecond * minutes * 60).toLong()
                                    perRequest > 0 -> kotlin.math.ceil(perRequest).toLong()
                                    perMillion > 0 -> kotlin.math.ceil(perMillion * 500 * minutes / 1_000_000.0).toLong()
                                    else -> 0L
                                }.coerceAtLeast(0L)
                                val estimate = kotlin.math.ceil(baseEstimate * 1.15).toLong()
                                if (estimate <= 0L) throw IllegalStateException("تعرفهٔ این مدل گفتار به متن قابل برآورد نیست؛ اجرا متوقف شد.")
                                pendingSttFile = recordedFile
                                pendingSttModel = selectedSttModel
                                pendingSttModelName = cleanEmaModelName(option.name)
                                pendingSttEstimateCredits = estimate
                                pendingSttMinutes = minutes
                                showSttCostConfirm = true
                            } catch (e: Exception) {
                                recordedFile.delete()
                                error = e.message ?: "برآورد هزینهٔ تبدیل گفتار ناموفق بود."
                            } finally {
                                busy = false
                            }
                        }
                    } else {
                        busy = true
                        scope.launch {
                            try {
                                val question = transcribeRecordedAudio(recordedFile, selectedSttModel)
                                if (question.isBlank()) throw IllegalStateException("صدایی برای تبدیل به متن پیدا نشد.")
                                prompt = question
                                error = ""
                            } catch (e: Exception) {
                                error = e.message ?: "تشخیص گفتار فارسی ناموفق بود."
                            } finally {
                                recordedFile.delete()
                                busy = false
                            }
                        }
                    }
                }
            }
        }
    }
    SideEffect {
        startVoiceCapture = beginListening
        stopVoiceCapture = endListening
    }

    LaunchedEffect(conversationStore, activeConversationId, conversationReload) {
        // Older builds stored the welcome line as a chat bubble, which hid the empty-home orb.
        // Remove only that standalone greeting when the conversation has no user messages.
        if (messages.none { it.fromUser }) {
            val removedOldGreeting = messages.removeAll { message ->
                !message.fromUser && message.text.trim() in setOf(
                    "به ایما خوش اومدی. همین الان در مورد علایقت به من بگو تا بهتر بشناسمت.",
                    "Welcome to EMA! Tell me about your interests so I can get to know you better."
                )
            }
            if (removedOldGreeting) conversationStore.save(activeConversationId, messages)
        }
        // The post-login particle screen owns the one-time welcome soundtrack.
    }

    fun openChatToolChoices(types: List<ChatToolIntentType>, requestPrompt: String, referenceBase64: String?) {
        pendingChatToolTypes = types.distinct()
        pendingChatToolType = null
        pendingChatToolPrompt = requestPrompt
        pendingChatToolReference = referenceBase64
        pendingChatToolModels = emptyList()
        pendingChatToolSelectedModel = null
        emaPicker.pendingChatToolSelectionMode = ""
        pendingChatToolError = ""
        pendingChatToolShowDetails = false
        pendingChatToolLoading = false
        showChatToolChooser = true
    }

    fun openChatToolChooser(type: ChatToolIntentType, requestPrompt: String, referenceBase64: String?) {
        pendingChatToolTypes = emptyList()
        pendingChatToolType = type
        pendingChatToolPrompt = requestPrompt
        pendingChatToolReference = referenceBase64
        pendingChatToolModels = emptyList()
        pendingChatToolSelectedModel = null
        pendingChatToolError = ""
        pendingChatToolShowDetails = false
        showChatToolChooser = true

        if (type == ChatToolIntentType.RESEARCH) return

        scope.launch {
            pendingChatToolLoading = true
            busy = true
            try {
                val token = chatAccessTokenProvider()
                if (token.isBlank()) {
                    onRequestLogin()
                    throw IllegalStateException("برای دریافت مدل‌های زنده ابتدا وارد حساب EMA شو.")
                }
                val catalog = GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, token)
                var available = catalog.models(type.catalogType).sortedWith(compareBy<GisooCatalogModel> { if (it.isFree) 0 else 1 }.thenBy { it.name })
                if (!referenceBase64.isNullOrBlank() && (type == ChatToolIntentType.IMAGE || type == ChatToolIntentType.VIDEO)) {
                    available = available.filter { item ->
                        val caps = item.capabilitiesJson
                        val supportsReference = Regex(
                            "\\\"(?:image_input|input_image|reference_images|supports_reference_images|start_image|reference_image)\\\"\\s*:\\s*(true|\\[)",
                            RegexOption.IGNORE_CASE
                        ).containsMatchIn(caps) ||
                            item.id.contains("nano-banana", true) ||
                            item.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image")
                        supportsReference
                    }
                }
                if (type == ChatToolIntentType.IMAGE) {
                    // Keep the complete live Gisoo image catalogue visible. Billing metadata
                    // varies by model and must not decide whether a model appears in the picker.
                    // The generation endpoint validates price and access before execution.
                    available = available.filter { candidate ->
                        val caps = runCatching { org.json.JSONObject(candidate.capabilitiesJson) }.getOrDefault(org.json.JSONObject())
                        val acceptsReference = caps.optBoolean("image_input") || caps.optBoolean("input_image") ||
                            caps.optBoolean("reference_images") || caps.optBoolean("supports_reference_images") ||
                            candidate.id.contains("nano-banana", true) ||
                            candidate.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image")
                        referenceBase64.isNullOrBlank() || acceptsReference
                    }
                }
                pendingChatToolModels = available
                val preferredId = when (type) {
                    ChatToolIntentType.IMAGE -> imageModel.removePrefix("gisoo:")
                    ChatToolIntentType.VIDEO -> selectedProfessionalVideoModel.removePrefix("gisoo:")
                    ChatToolIntentType.MUSIC -> musicStudioInitialModelId.removePrefix("gisoo:")
                    ChatToolIntentType.VOICE_CHANGE -> selectedVoiceChangerModel.removePrefix("gisoo:")
                    ChatToolIntentType.APP -> model.removePrefix("gisoo:")
                    else -> ""
                }
                pendingChatToolSelectedModel = if (type == ChatToolIntentType.SPEECH_TO_TEXT) null
                    else available.firstOrNull { it.id == preferredId } ?: available.firstOrNull()
                emaPicker.pendingChatToolSelectionMode = if (type == ChatToolIntentType.SPEECH_TO_TEXT) "auto" else ""
                if (available.isEmpty() && type != ChatToolIntentType.SPEECH_TO_TEXT) {
                    pendingChatToolError = if (!referenceBase64.isNullOrBlank()) {
                        "مدل فعالی که هم این کار را انجام دهد و هم تصویر مرجع را بپذیرد، در فهرست زنده پیدا نشد."
                    } else {
                        "مدل فعال و دارای تعرفهٔ مشخص برای این ابزار در فهرست زنده پیدا نشد."
                    }
                }
            } catch (e: Exception) {
                pendingChatToolError = if (type == ChatToolIntentType.SPEECH_TO_TEXT) {
                    "فهرست مدل‌های پولی فعلاً دریافت نشد؛ مسیر رایگان همچنان قابل استفاده است."
                } else e.message ?: "دریافت مدل‌های سازگار ناموفق بود."
            } finally {
                pendingChatToolLoading = false
                busy = false
            }
        }
    }

    fun openUnifiedModelPicker() {
        showEmaChatModelPicker = true
        emaPicker.modelPickerStep = 0
        emaPicker.modelPickerCategory = emaPicker.selectedComposerModelType.takeIf { it == "chat" || it == "image" || it == "video" } ?: "chat"
        emaPicker.modelPickerProvider = ""
        if (emaChatModelsLoading || (emaChatModelsLoaded && emaPicker.emaImageModelsLoaded && emaPicker.emaVideoModels.isNotEmpty())) return
        emaChatModelsLoading = true
        emaChatModelsError = ""
        emaPicker.emaImageModelsError = ""
        scope.launch {
            val catalog = GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, chatAccessToken)
            val chatResult = runCatching { catalog.models("chat") }
            val imageResult = runCatching { catalog.models("image") }
            val videoResult = runCatching { catalog.models("video") }
            chatResult.onSuccess { result -> emaChatModels = result.filterNot { option -> option.provider.contains("higgsfield", true) || option.id.contains("higgsfield", true) || option.name.contains("higgsfield", true) }; emaChatModelsLoaded = true }
                .onFailure { emaChatModelsError = it.message ?: "دریافت مدل‌های گفتگو ناموفق بود." }
            imageResult.onSuccess { emaPicker.emaImageModels = it; emaPicker.emaImageModelsLoaded = true }
                .onFailure { emaPicker.emaImageModelsError = it.message ?: "دریافت مدل‌های تصویر ناموفق بود." }
            videoResult.onSuccess { emaPicker.emaVideoModels = it }
                .onFailure { if (emaChatModelsError.isBlank()) emaChatModelsError = it.message ?: "دریافت مدل‌های ویدئو ناموفق بود." }
            emaChatModelsLoading = false
        }
    }

    fun sendMessage(speakAnswer: Boolean = false, questionOverride: String? = null, imageConfirmed: Boolean = false, paidFeatureConfirmed: Boolean = false, chatModelConfirmed: Boolean = false, approvedPaidCredits: Long = 0L, toolIntentConfirmed: Boolean = false) {
        val question = (questionOverride ?: prompt).trim()
        val imageToSend = selectedImageBase64
        val imageAttachmentsToSend = (if (selectedChatImageBase64s.isNotEmpty()) selectedChatImageBase64s else listOfNotNull(imageToSend)).distinct().take(5)
        val imagePreview = selectedImage ?: selectedChatImagePreviews.firstOrNull()
        val imagePreviewsToSend = selectedChatImagePreviews.toList().ifEmpty { listOfNotNull(imagePreview) }
        val fileTextToSend = selectedFileText
        val fileNameToSend = selectedFileName
        if ((question.isBlank() && imageAttachmentsToSend.isEmpty() && fileTextToSend.isNullOrBlank()) || busy) return
        // Intercept labelled credentials locally before they can enter chat history or leave the device.
        val parsedApiConfig = if (imageToSend.isNullOrBlank()) ApiConfigTextParser.parse(question) else null
        if (parsedApiConfig != null) {
            pendingApiConfig = parsedApiConfig
            prompt = ""
            error = ""
            return
        }
        val fileContext = fileTextToSend?.let { "\n\nمحتوای فایل پیوست «${fileNameToSend ?: "فایل متنی"}»:\n$it" }.orEmpty()
        val typedQuestion = question.ifBlank { if (imageAttachmentsToSend.isNotEmpty()) "همه تصاویر پیوست‌شده را با هم بررسی و تحلیل کن." else "این فایل‌ها را بررسی کن." }
        val finalQuestion = ((if (composerMode == "video") "ویدیو بساز: " else "") + typedQuestion + fileContext).trim()
        // Resolve references to images earlier in this same conversation.
        val inheritedImagePaths = if (imageAttachmentsToSend.isEmpty() && referencesPriorImage(finalQuestion)) {
            messages.asReversed().firstOrNull { message ->
                (message.mediaPaths + listOfNotNull(message.mediaPath.takeIf { message.mediaKind == "image" })).any { java.io.File(it).isFile }
            }?.let { message ->
                (message.mediaPaths + listOfNotNull(message.mediaPath.takeIf { message.mediaKind == "image" }))
                    .filter { java.io.File(it).isFile }.distinct().takeLast(4)
            }.orEmpty()
        } else emptyList()
        val inheritedImageAttachments = inheritedImagePaths.mapNotNull { imagePath ->
            runCatching { Base64.encodeToString(java.io.File(imagePath).readBytes(), Base64.NO_WRAP) }.getOrNull()
        }
        val imageAttachmentsForRequest = imageAttachmentsToSend.ifEmpty { inheritedImageAttachments }
        val explicitVideoRequest = Regex(
            "(?:video|clip|ویدیو|ویدئو|کلیپ|فیلم).{0,55}(?:بساز|تولید|ایجاد|ساخت|generate|create|make)|(?:بساز|تولید|ایجاد|ساخت|generate|create|make).{0,55}(?:video|clip|ویدیو|ویدئو|کلیپ|فیلم)"
        ).containsMatchIn(finalQuestion.lowercase())
        val useHiggsfieldForThisRequest = higgsfieldMediaMode
        if (useHiggsfieldForThisRequest) higgsfieldMediaMode = false
        val isVideoAttachment = fileNameToSend?.lowercase()?.let { name ->
            listOf(".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi").any { name.contains(it) }
        } == true
        val imageModelActive = emaPicker.selectedComposerModelType == "image"
        val requestsNewImageVariation = Regex("(?:عکس|تصویر).{0,35}(?:دیگه|جدید|تازه|بعدی).{0,30}(?:بساز|تولید|ایجاد|طراحی)|(?:بساز|تولید|ایجاد|طراحی).{0,35}(?:عکس|تصویر).{0,25}(?:دیگه|جدید|تازه|بعدی)|(?:another|new|next)\\s+(?:image|picture|photo)", RegexOption.IGNORE_CASE).containsMatchIn(finalQuestion) || (isImageGenerationRequest(finalQuestion) && Regex("(?:شبیه|مثل|همون سبک|same style|like that)", RegexOption.IGNORE_CASE).containsMatchIn(finalQuestion))
        val shouldEditImage = !useHiggsfieldForThisRequest && !explicitVideoRequest && !isVideoAttachment &&
            imageAttachmentsForRequest.isNotEmpty() && isImageEditRequest(finalQuestion) && !requestsNewImageVariation
        val shouldGenerateImage = !useHiggsfieldForThisRequest && !explicitVideoRequest && !isVideoAttachment &&
            !shouldEditImage && (imageModelActive || isImageGenerationRequest(finalQuestion))
        if (shouldGenerateImage && !imageModelActive) {
            // In normal chat, image generation always starts on EMA's free route.
            // A paid model is used only after the user explicitly selects it in the image picker.
            imageModel = "auto-free"
            store.saveImageModel(imageModel)
        }
        val asksImageAnalysis = imageAttachmentsForRequest.isNotEmpty() &&
            Regex("(چی|چه چیزی|چه کسی|توضیح|شرح|تحلیل|describe|what(?:'s| is)|who is|analy[sz]e|explain)", RegexOption.IGNORE_CASE)
                .containsMatchIn(finalQuestion)
        // Image questions are routed through the selected chat model with the referenced image attached,
        // even when the image composer was selected for the previous generation.
        if (isVideoAttachment && imageModelActive) {
            error = "مدل انتخاب‌شده برای تصویرسازی است؛ برای تحلیل ویدئو، مدل گفت‌وگو را از همین نوار انتخاب کن."
            return
        }
        if ((shouldGenerateImage || shouldEditImage) && !imageModelActive && !(shouldGenerateImage && imageModel.equals("auto-free", true))) {
            // A media request without a selected image model opens the live catalogue
            // and asks the user to choose manually or approve EMA's recommendation.
            openChatToolChooser(ChatToolIntentType.IMAGE, finalQuestion, imageAttachmentsForRequest.firstOrNull() ?: imageToSend)
            return
        }
        if ((shouldGenerateImage || shouldEditImage) && imageAttachmentsForRequest.size > 4) {
            error = "برای ساخت یا ویرایش تصویر حداکثر ۴ عکس مرجع قابل ارسال است؛ یک عکس را حذف کن و دوباره بفرست."
            return
        }
        if (!toolIntentConfirmed && !useHiggsfieldForThisRequest) {
            val toolIntents = ChatToolIntentRouter.detectAll(
                finalQuestion,
                imageMode = false,
                imageGeneration = shouldGenerateImage,
                imageEdit = shouldEditImage,
                searchMode = searchMode
            )
            // An image model selected in the toolbar routes image generation/editing directly.
            // No second model picker or silent provider fallback is allowed.
            val mediaIntent = toolIntents.firstOrNull { it == ChatToolIntentType.IMAGE || it == ChatToolIntentType.VIDEO }
            if (mediaIntent == ChatToolIntentType.VIDEO && selectedProfessionalVideoModel.equals("auto-free", true)) {
                // Default video intent stays on EMA's verified-free-only video catalogue.
                // ProfessionalVideoDashboard receives freeOnly=true and never substitutes a paid model.
                professionalVideoInitialPrompt = finalQuestion
                professionalVideoInitialReferenceBase64 = imageToSend
                messages.add(ChatMessage(finalQuestion, true, selectedImage, images = imagePreviewsToSend))
                conversationStore.save(activeConversationId, messages)
                conversationRefresh++
                prompt = ""
                selectedImageBase64 = null
                selectedImage = null
                showProfessionalVideo = true
                return
            }
            if (mediaIntent != null && !shouldGenerateImage && !shouldEditImage) {
                pendingMediaRouteType = mediaIntent
                pendingMediaRoutePrompt = finalQuestion
                pendingMediaRouteReference = imageAttachmentsForRequest.firstOrNull() ?: imageToSend
                showMediaRouteChooser = true
                return
            }
            val remainingToolIntents = toolIntents.filterNot {
                (it == ChatToolIntentType.IMAGE && (shouldGenerateImage || shouldEditImage)) ||
                    (it == ChatToolIntentType.VIDEO && explicitVideoRequest)
            }
            if (remainingToolIntents.isNotEmpty()) {
                if (remainingToolIntents.size > 1) {
                    openChatToolChoices(remainingToolIntents, finalQuestion, imageToSend)
                } else {
                    openChatToolChooser(remainingToolIntents.first(), finalQuestion, imageToSend)
                }
                return
            }
        }
        mediaGenerationLabel = when {
            explicitVideoRequest -> "در حال ساخت ویدئو…"
            shouldGenerateImage || shouldEditImage -> "در حال ساخت تصویر…"
            else -> ""
        }
        if (shouldEditImage && !imageConfirmed) {
            busy = true
            error = ""
            scope.launch {
                try {
                    val token = chatAccessTokenProvider()
                    val catalog = GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, token).models("image")
                    val preferredId = imageModel.removePrefix("gisoo:")
                    val chosen = catalog.firstOrNull { it.id == preferredId }
                        ?: throw IllegalStateException("مدل تصویر انتخاب‌شده در فهرست فعال نیست؛ از نوار پایین مدل دیگری انتخاب کن.")
                    val caps = runCatching { org.json.JSONObject(chosen.capabilitiesJson) }.getOrDefault(org.json.JSONObject())
                    val supportsReferences = caps.optBoolean("image_input") || caps.optBoolean("input_image") ||
                        caps.optBoolean("reference_images") || caps.optBoolean("supports_reference_images") ||
                        chosen.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1")
                    if (!supportsReferences) throw IllegalStateException("مدل انتخاب‌شده از تصویر مرجع پشتیبانی نمی‌کند؛ هیچ مدل دیگری جایگزین نشد.")
                    val hasSupportedPrice = chosen.pricingRates.values.any { it > 0.0 }
                    val freeRoute = chosen.id.endsWith(":free", true)
                    if (!freeRoute && !hasSupportedPrice) throw IllegalStateException("تعرفهٔ معتبر مدل تصویر انتخاب‌شده پیدا نشد؛ هیچ هزینه‌ای کسر نمی‌شود.")
                    val rates = chosen.pricingRates
                    val perImage = rates["per_image"] ?: rates["image_per_image"] ?: rates["price_per_image"] ?: rates["usd_per_image"] ?: rates["output_per_image"] ?: rates["image_output_per_image"] ?: 0.0
                    val perRequest = rates["per_request"] ?: rates["price_per_request"] ?: rates["usd_per_request"] ?: 0.0
                    val outputRate = rates["output_per_million"] ?: rates["image_output_per_million"] ?: rates["output_usd_per_million"] ?: rates["usd_output_per_million"] ?: rates["completion_per_million"] ?: rates["output_tokens_per_million"] ?: rates["image_output_tokens_per_million"] ?: 0.0
                    val inputRate = rates["input_per_million"] ?: rates["image_input_per_million"] ?: rates["input_usd_per_million"] ?: rates["usd_input_per_million"] ?: rates["prompt_per_million"] ?: rates["input_tokens_per_million"] ?: rates["image_input_tokens_per_million"] ?: 0.0
                    val estimate = when { perImage > 0 -> perImage; perRequest > 0 -> perRequest; outputRate > 0 -> outputRate * 8000.0 / 1_000_000.0 + inputRate * 1200.0 / 1_000_000.0; else -> 0.0 }
                    if (estimate <= 0.0 && !freeRoute) throw IllegalStateException("هزینه مدل انتخاب‌شده قابل برآورد نیست؛ هیچ هزینه‌ای کسر نمی‌شود.")
                    pendingImageIsEdit = true
                    pendingImageEditModelId = chosen.id
                    pendingImageEditModelName = cleanEmaModelName(chosen.name)
                    imageModel = if (freeRoute) chosen.id else "gisoo:" + chosen.id
                    store.saveImageModel(imageModel)
                    pendingImageEstimateCredits = if (freeRoute) 0L else kotlin.math.ceil(estimate * 1.15).toLong().coerceAtLeast(1L)
                    pendingImagePrompt = finalQuestion
                    showImageCostConfirm = true
                } catch (e: Exception) {
                    error = e.message ?: "دریافت مدل‌های ویرایش تصویر ناموفق بود."
                } finally {
                    busy = false
                }
            }
            return
        }
        if (shouldGenerateImage && !imageConfirmed && !useHiggsfieldForThisRequest) {
            busy = true
            error = ""
            scope.launch {
                try {
                    if (imageModel.equals("auto-free", true)) {
                        pendingImageIsEdit = false
                        pendingImageEditModelId = ""
                        pendingImageEditModelName = "رایگان ایما"
                        pendingImageEstimateCredits = 0L
                        pendingImagePrompt = finalQuestion
                        showImageCostConfirm = true
                    } else {
                        val token = chatAccessTokenProvider()
                        val catalog = GisooCatalogClient(BuildConfig.CHAT_GATEWAY_URL, token).models("image")
                        val preferredId = imageModel.removePrefix("gisoo:")
                        val chosen = catalog.firstOrNull { it.id == preferredId }
                            ?: throw IllegalStateException("مدل تصویر انتخاب‌شده در فهرست فعال نیست؛ از نوار پایین مدل دیگری انتخاب کن.")
                        val hasPrice = chosen.pricingRates.values.any { it > 0.0 }
                        val freeRoute = chosen.id.endsWith(":free", true)
                        if (!freeRoute && !hasPrice) throw IllegalStateException("تعرفهٔ معتبر برای مدل تصویر انتخاب‌شده پیدا نشد؛ هیچ هزینه‌ای کسر نمی‌شود.")
                        val caps = runCatching { org.json.JSONObject(chosen.capabilitiesJson) }.getOrDefault(org.json.JSONObject())
                        val acceptsReferences = caps.optBoolean("image_input") || caps.optBoolean("input_image") ||
                            caps.optBoolean("reference_images") || caps.optBoolean("supports_reference_images") ||
                            chosen.id.contains("nano-banana", true) ||
                            chosen.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image")
                        if (imageAttachmentsForRequest.isNotEmpty() && !acceptsReferences) {
                            throw IllegalStateException("مدل انتخاب‌شده از عکس مرجع پشتیبانی نمی‌کند؛ هیچ مدل دیگری جایگزین نشد.")
                        }
                        val rates = chosen.pricingRates
                        val perImage = rates["per_image"] ?: rates["image_per_image"] ?: rates["price_per_image"] ?: rates["usd_per_image"] ?: rates["output_per_image"] ?: rates["image_output_per_image"] ?: 0.0
                        val perRequest = rates["per_request"] ?: rates["price_per_request"] ?: rates["usd_per_request"] ?: 0.0
                        val outputRate = rates["output_per_million"] ?: rates["image_output_per_million"] ?: rates["output_usd_per_million"] ?: rates["usd_output_per_million"] ?: rates["completion_per_million"] ?: rates["output_tokens_per_million"] ?: rates["image_output_tokens_per_million"] ?: 0.0
                        val inputRate = rates["input_per_million"] ?: rates["image_input_per_million"] ?: rates["input_usd_per_million"] ?: rates["usd_input_per_million"] ?: rates["prompt_per_million"] ?: rates["input_tokens_per_million"] ?: rates["image_input_tokens_per_million"] ?: 0.0
                        val estimate = when { perImage > 0 -> perImage; perRequest > 0 -> perRequest; outputRate > 0 -> outputRate * 8000.0 / 1_000_000.0 + inputRate * 1200.0 / 1_000_000.0; else -> 0.0 }
                        if (estimate <= 0.0 && !freeRoute) throw IllegalStateException("هزینه مدل تصویر انتخاب‌شده قابل برآورد نیست؛ هیچ هزینه‌ای کسر نمی‌شود.")
                        pendingImageIsEdit = false
                        pendingImageEditModelId = ""
                        pendingImageEditModelName = cleanEmaModelName(chosen.name)
                        imageModel = if (freeRoute) chosen.id else "gisoo:" + chosen.id
                        store.saveImageModel(imageModel)
                        pendingImageEstimateCredits = if (freeRoute) 0L else kotlin.math.ceil(estimate * 1.15).toLong().coerceAtLeast(1L)
                        pendingImagePrompt = finalQuestion
                        showImageCostConfirm = true
                    }
                } catch (e: Exception) {
                    error = e.message ?: "دریافت مدل‌های ساخت تصویر ناموفق بود."
                } finally {
                    busy = false
                }
            }
            return
        }
        if (!shouldGenerateImage && !shouldEditImage && !imageConfirmed && selectedChatProvider == "gisoo" && !chatModelConfirmed) {
            busy = true
            error = ""
            scope.launch {
                try {
                    val token = chatAccessTokenProvider()
                    val estimate = client.estimateChatModel(
                        BuildConfig.CHAT_GATEWAY_URL,
                        token,
                        model.removePrefix("gisoo:"),
                        finalQuestion,
                        history = messages.takeLast(16).map { it.fromUser to it.text },
                        hasImage = imageAttachmentsForRequest.isNotEmpty()
                    )
                    val estimatedCredits = estimate.optLong("estimatedCredits", 0L)
                    if (estimatedCredits <= 0L) throw IllegalStateException("هزینه این مدل قابل برآورد نیست؛ اجرا متوقف شد.")
                    pendingPaidPrompt = finalQuestion
                    pendingPaidChatModelId = model.removePrefix("gisoo:")
                    pendingPaidFeatureForConfirm = ""
                    pendingPaidEstimateCredits = estimatedCredits
                    pendingPaidCanAfford = estimate.optBoolean("canAfford", false)
                    showPaidCostConfirm = true
                } catch (e: Exception) {
                    error = e.message ?: "برآورد هزینه مدل ناموفق بود."
                } finally {
                    busy = false
                }
            }
            return
        }
        if (!shouldGenerateImage && !shouldEditImage && !imageConfirmed && !paidFeatureConfirmed && !pendingPaidFeature.isNullOrBlank()) {
            val feature = pendingPaidFeature.orEmpty()
            busy = true
            error = ""
            scope.launch {
                try {
                    val token = chatAccessTokenProvider()
                    val estimate = if (feature.isNotBlank()) client.estimatePaidGateway(BuildConfig.CHAT_GATEWAY_URL, token, feature, model, finalQuestion) else client.estimateChatModel(BuildConfig.CHAT_GATEWAY_URL, token, model.removePrefix("gisoo:"), finalQuestion)
                    pendingPaidPrompt = finalQuestion
                    pendingPaidFeatureForConfirm = feature
                    pendingPaidEstimateCredits = estimate.optLong("estimatedCredits", 0L)
                    pendingPaidCanAfford = estimate.optBoolean("canAfford", false)
                    if (pendingPaidEstimateCredits <= 0L) throw IllegalStateException("هزینه این قابلیت قابل برآورد نیست؛ اجرا متوقف شد.")
                    showPaidCostConfirm = true
                } catch (e: Exception) {
                    error = e.message ?: "برآورد هزینه قابلیت پولی ناموفق بود."
                } finally {
                    busy = false
                }
            }
            return
        }
        prompt = ""
        selectedImageBase64 = null
        selectedChatImageBase64s = emptyList(); selectedChatImagePreviews = emptyList()
        selectedImage = null
        selectedFileText = null
        selectedFileName = null
        val savedCurrentImagePaths = if (imageAttachmentsToSend.isNotEmpty()) imageAttachmentsToSend.mapNotNull { encoded ->
            runCatching { dataStore.saveChatReferenceImage(encoded).absolutePath }.getOrNull()
        } else emptyList()
        val messageReferencePaths = savedCurrentImagePaths.ifEmpty { inheritedImagePaths }
        messages.add(ChatMessage(
            if (shouldEditImage) "ویرایش تصویر: $question" else if (shouldGenerateImage) "ساخت تصویر: $question" else question + fileNameToSend?.let { "\n📎 $it" }.orEmpty(),
            true, imagePreview, images = imagePreviewsToSend,
            mediaPath = messageReferencePaths.firstOrNull(), mediaKind = "image", mediaPaths = messageReferencePaths
        ))
        conversationStore.save(activeConversationId, messages)
        // Save an explicit first-person preference immediately, before any network request.
        if (!shouldGenerateImage && !shouldEditImage && twinStore.learnExplicitPreference(finalQuestion) != null) {
            messages[messages.lastIndex] = messages.last().copy(dnaSaved = true)
        }
        busy = true
        error = ""
        scope.launch {
            try {
                if (shouldEditImage) {
                    val selectedEditModel = pendingImageEditModelId.takeIf { it.isNotBlank() }
                        ?: throw IllegalStateException("مدل ویرایش تصویر انتخاب نشده است؛ دوباره تلاش کن.")
                    val bitmap = imageClient.generateViaGateway(
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        accessToken = chatAccessTokenProvider(),
                        model = normalizeImageModelRoute(selectedEditModel),
                        prompt = finalQuestion,
                        outputFormat = "png",
                        referenceImages = imageAttachmentsForRequest.ifEmpty { listOf(imageToSend ?: throw IllegalStateException("تصویر مرجع پیدا نشد.")) },
                        approvedMaxCredits = pendingImageEstimateCredits
                    )
                    val savedImage = dataStore.saveImage(bitmap, finalQuestion)
                    albumImages = dataStore.images()
                    messages.add(ChatMessage("تصویر با مدل «$pendingImageEditModelName» ویرایش شد و در آلبوم ذخیره شد.", false, bitmap.asImageBitmap(), mediaPath = savedImage.file.absolutePath, mediaKind = "image"))
                    conversationStore.save(activeConversationId, messages)
                    pendingImageEditModelId = ""
                    pendingImageEditModelName = ""
                    pendingImageIsEdit = false
                } else if (shouldGenerateImage) {
                    val bitmap = imageClient.generateViaGateway(
                        BuildConfig.CHAT_GATEWAY_URL,
                        chatAccessTokenProvider(),
                        normalizeImageModelRoute(imageModel),
                        finalQuestion,
                        referenceImages = imageAttachmentsForRequest,
                        approvedMaxCredits = pendingImageEstimateCredits
                    )
                    val savedImage = dataStore.saveImage(bitmap, finalQuestion)
                    albumImages = dataStore.images()
                    messages.add(ChatMessage("تصویر با مدل «$pendingImageEditModelName» ساخته شد و در آلبوم ذخیره شد.", false, bitmap.asImageBitmap(), mediaPath = savedImage.file.absolutePath, mediaKind = "image"))
                    conversationStore.save(activeConversationId, messages)
                    pendingImageEditModelName = ""
                    pendingImageIsEdit = false
                } else {
                    val featureForThisMessage = pendingPaidFeature?.takeIf { it.isNotBlank() }
                    pendingPaidFeature = null
                    val actionReply = routeAssistantIntent(finalQuestion)
                    if (actionReply != null) {
                        messages.add(ChatMessage(actionReply, false))
                        if (speakAnswer) playAnswer(actionReply)
                        return@launch
                    }
                    val accessTokenForMemory = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                    val explicitMemory = when {
                        question.contains("به خاطر بسپار") -> question.substringAfter("به خاطر بسپار").trim()
                        question.contains("یادت باشه") -> question.substringAfter("یادت باشه").trim()
                        else -> ""
                    }
                    if (explicitMemory.isNotBlank()) {
                        dataStore.addMemory(explicitMemory)
                        memories = dataStore.memories()
                    }
                    // Keep the main chat hot path local: never wait for cloud profile/memory
                    // reads or writes before asking the model to start streaming.
                    val cloudSyncAllowed = dataStore.memorySyncEnabled()
                    val cachedCloudMemories = if (cloudSyncAllowed) cloudMemoryItems.map { it.content } else emptyList()
                    val allMemories = (memories + cachedCloudMemories).distinct().takeLast(40)
                    val memoryContext = allMemories.takeIf { it.isNotEmpty() }?.joinToString("\n") { "- $it" }?.let { "\n\nاطلاعاتی که کاربر قبلاً برای یادآوری ذخیره کرده:\n$it" }.orEmpty()
                    val learningContext = cloudLearningContextCache
                    val profileContext = buildString {
                        if (userName.isNotBlank()) append("\n\nنامی که کاربر دوست دارد با آن خطاب شود: $userName. در شروع گفت‌وگو و در صورت طبیعی بودن، او را با همین نام خطاب کن؛ از تکرار بیش از حد اسم خودداری کن.")
                        if (userInterests.isNotBlank()) append("\nعلایق کاربر: $userInterests.")
                        if (userAbout.isNotBlank()) append("\nدرباره کاربر: $userAbout.")
                        append("\nلحن ترجیحی پاسخ: ${responseStyle.ifBlank { "صمیمی و طبیعی" }}.")
                    }
                    val learningType = when {
                        question.contains("از این به بعد") || question.contains("ترجیح می‌دم") || question.contains("ترجیح میدهم") -> "preference_signal"
                        question.trim().startsWith("نه") || question.contains("اشتباهه") || question.contains("منظورم این بود") || question.contains("اصلاحش کن") -> "correction"
                        else -> null
                    }
                    if (accessTokenForMemory.isNotBlank() && cloudSyncAllowed) {
                        // Cloud synchronization continues independently; it cannot delay first-token time.
                        scope.launch(Dispatchers.IO) {
                            runCatching {
                                val cloudProfile = cloudMemoryClient.getProfile(BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory)
                                if (cloudProfile?.memorySyncEnabled != false) {
                                    if (explicitMemory.isNotBlank()) {
                                        cloudMemoryClient.saveMemory(
                                            BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory,
                                            explicitMemory, type = "note", source = "user_explicit"
                                        )
                                    }
                                    if (userName.isNotBlank() || userInterests.isNotBlank() || userAbout.isNotBlank()) {
                                        val mergedPreferences = org.json.JSONObject(cloudProfile?.preferences?.toString() ?: "{}")
                                        if (userInterests.isNotBlank()) mergedPreferences.put("interests", userInterests)
                                        if (userAbout.isNotBlank()) mergedPreferences.put("about", userAbout)
                                        if (responseStyle.isNotBlank()) mergedPreferences.put("responseStyle", responseStyle)
                                        cloudMemoryClient.saveProfile(
                                            BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory,
                                            userName.ifBlank { cloudProfile?.displayName.orEmpty() },
                                            mergedPreferences, cloudProfile?.memorySyncEnabled ?: true
                                        )
                                    }
                                    if (learningType != null) {
                                        cloudMemoryClient.recordLearningEvent(
                                            BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory,
                                            learningType, question
                                        )
                                    }
                                    val refreshed = runCatching {
                                        cloudMemoryClient.listMemories(BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory)
                                    }.getOrNull()
                                    val learningItems = runCatching {
                                        cloudMemoryClient.listLearningEvents(BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory)
                                    }.getOrDefault(emptyList())
                                    val refreshedLearningContext = learningItems.take(12)
                                        .joinToString("\n") { "- $it" }
                                        .let { value -> if (value.isBlank()) "" else "\n\nبازخوردها و اصلاحات قبلی کاربر (برای رعایت بهتر؛ موارد تأییدنشده را حقیقت قطعی فرض نکن):\n$value" }
                                    withContext(Dispatchers.Main) {
                                        if (refreshed != null) cloudMemoryItems = refreshed
                                        cloudLearningContextCache = refreshedLearningContext
                                    }
                                }
                            }
                        }
                    }
                    if (messages.count { it.fromUser } == 1 && accessTokenForMemory.isNotBlank() && recentConversationContext.isBlank()) {
                        // Warm cross-chat context for the next turn without delaying this reply.
                        scope.launch(Dispatchers.IO) {
                            val refreshedContext = runCatching {
                                conversationSyncClient.buildContext(
                                    conversationSyncClient.loadRecent(accessTokenForMemory, activeConversationId, 5)
                                )
                            }.getOrDefault("")
                            withContext(Dispatchers.Main) { recentConversationContext = refreshedContext }
                        }
                    }
                    val userContext = profileContext + memoryContext + learningContext + recentConversationContext
                    val assistantMessageIndex = messages.size
                    messages.add(ChatMessage("…", false))
                    val streamedReply = StringBuilder()
                    val onTextDelta: suspend (String) -> Unit = { delta ->
                        withContext(Dispatchers.Main) {
                            streamedReply.append(delta)
                            if (assistantMessageIndex in messages.indices) {
                                messages[assistantMessageIndex] = messages[assistantMessageIndex].copy(text = streamedReply.toString())
                            }
                        }
                    }
                    val onProviderSwitch: suspend (String) -> Unit = { notice ->
                        withContext(Dispatchers.Main) {
                            providerSwitchQueue = providerSwitchQueue + notice
                        }
                    }
                    val answer = if (searchMode) {
                        withContext(Dispatchers.Main) { activeThinkingConnector = "web" }
                        val findings = deepSearchClient.search(finalQuestion, 8, BuildConfig.CHAT_GATEWAY_URL, accessTokenForMemory)
                        withContext(Dispatchers.Main) { activeThinkingConnector = "" }
                        val sourceText = findings.mapIndexed { index, item -> "[$index] ${item.title}\n${item.snippet}\nURL: ${item.url}" }.joinToString("\n\n")
                        val researchPrompt = "برای پرسش زیر یک گزارش پژوهشی دقیق و فارسی بنویس. از منابع زیر استفاده کن، ادعاها را به شماره منبع ارجاع بده، اختلاف اطلاعات را مشخص کن و در پایان فهرست منابع را با URL کامل بیاور. اگر منابع کافی نیستند صادقانه بگو.\n\nپرسش: $finalQuestion\n\nمنابع وب:\n$sourceText$userContext"
                        val report = sendChat(researchPrompt, image = imageToSend, imageAttachments = imageAttachmentsForRequest, paidFeature = featureForThisMessage, paidModelConfirmed = chatModelConfirmed, approvedPaidCredits = approvedPaidCredits, onTextDelta = onTextDelta, onProviderSwitch = onProviderSwitch)
                        report + "\n\nمنابع بررسی‌شده:\n" + findings.mapIndexed { index, item -> "[${index + 1}] ${item.title} — ${item.url}" }.joinToString("\n")
                    } else {
                        val memoryAwarePrompt = "زمینه کاربر:\n$userContext${twinStore.conversationContext(finalQuestion)}\n\nدرخواست کاربر:\n$finalQuestion"
                        sendChat(memoryAwarePrompt, imageToSend, imageAttachments = imageAttachmentsForRequest, paidFeature = featureForThisMessage, paidModelConfirmed = chatModelConfirmed, approvedPaidCredits = approvedPaidCredits, onTextDelta = onTextDelta, onProviderSwitch = onProviderSwitch)
                    }
                    learnDna(finalQuestion, answer)
                    messages[assistantMessageIndex] = ChatMessage(answer, false, provider = client.lastProviderLabel.takeIf { it.isNotBlank() })
                    conversationStore.save(activeConversationId, messages)
                    if (speakAnswer) playAnswer(answer)
                }
            } catch (e: Exception) {
                if (messages.lastOrNull()?.let { !it.fromUser && (it.text.isBlank() || it.text == "…") } == true) {
                    messages.removeAt(messages.lastIndex)
                }
                error = e.message ?: "خطای نامشخص"
            } finally { busy = false; mediaGenerationLabel = "" }
        }
    }

    fun createNewChat() {
        if (busy) {
            error = if (isEnglish) "Wait for the current reply to finish before starting a new chat." else "ابتدا صبر کن پاسخ گفت‌وگوی فعلی کامل شود."
            return
        }
        val previousId = activeConversationId
        val previousMessages = messages.toList()
        scope.launch {
            conversationStore.save(previousId, previousMessages)
            if (conversationCloudReady && chatUserId.isNotBlank() && previousMessages.any { it.fromUser }) {
                runCatching { syncConversationToCloud(previousId) }
                    .onFailure { conversationCloudSyncStatus = "گفت‌وگوی قبلی روی گوشی حفظ شد؛ همگام‌سازی ابری ناموفق بود: ${it.message.orEmpty()}" }
            }
            activeConversationId = conversationStore.create()
            // Keep the user's selected chat engine as the default in new conversations.
            selectedChatProvider = context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                .getString("chat_provider", "auto") ?: "auto"
            model = store.model()
            pendingPaidChatModelId = ""
            pendingPaidFeature = null
            conversationReload++
            pendingAssistantAction = null
            pendingJournalDetail = null
            error = ""
            prompt = ""
            selectedImage = null
            selectedImageBase64 = null
            selectedChatImageBase64s = emptyList(); selectedChatImagePreviews = emptyList()
            selectedFileText = null
            selectedFileName = null
            imageMode = false
            conversationMode = false
            listening = false
            stopSpeech()
            showConversationManager = false
        }
    }

    LaunchedEffect(conversationStore, activeConversationId, messages.size, conversationReload) {
        conversationStore.save(activeConversationId, messages)
        conversationRefresh++
        if (conversationCloudReady && chatUserId.isNotBlank() && messages.any { it.fromUser }) {
            runCatching { syncConversationToCloud(activeConversationId) }
                .onSuccess { conversationCloudSyncStatus = "گفت‌وگو با حساب ایما همگام شد." }
                .onFailure { conversationCloudSyncStatus = "ذخیرهٔ ابری گفت‌وگو ناموفق بود: ${it.message.orEmpty()}" }
        }
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }

    DisposableEffect(conversationStore, messages, activeConversationId) {
        onDispose { conversationStore.save(activeConversationId, messages) }
    }

    val chatFlow = rememberInfiniteTransition(label = "chat-flow")
    val chatFlowPosition by chatFlow.animateFloat(0f, 1f,
        infiniteRepeatable(tween(7200, easing = LinearEasing), RepeatMode.Reverse),
        label = "chat-flow-position")

    MaterialTheme(
        typography = naeemTypography(),
        colorScheme = darkColorScheme(
            primary = Gold, onPrimary = Ink, background = Ink, onBackground = SupraGlass.Silver,
            surface = Panel, onSurface = SupraGlass.Silver, surfaceVariant = SupraGlass.Glass,
            onSurfaceVariant = SupraGlass.Silver, secondary = SupraGlass.Silver
        )
    ) {
        CompositionLocalProvider(LocalLayoutDirection provides if (isEnglish) LayoutDirection.Ltr else LayoutDirection.Rtl) {
        ModalNavigationDrawer(
            drawerState = drawerState,
            gesturesEnabled = true,
            drawerContent = {
                CompositionLocalProvider(LocalLayoutDirection provides (if (isEnglish) LayoutDirection.Ltr else LayoutDirection.Rtl)) {
                ModalDrawerSheet(
                    modifier = Modifier.width(304.dp),
                    drawerContainerColor = SupraGlass.Deep,
                    drawerContentColor = SupraGlass.Silver
                ) {
                    Column(Modifier.fillMaxHeight().verticalScroll(rememberScrollState()).padding(horizontal = 14.dp, vertical = 18.dp)) {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "EMA", modifier = Modifier.size(76.dp))
                            Text(appText("فضای شخصی هوشمند", isEnglish), color = Muted, style = MaterialTheme.typography.labelSmall)
                        }
                        HorizontalDivider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 8.dp))
                        NavigationDrawerItem(
                            label = { Text(if (isEnglish) "Settings" else "تنظیمات", color = SupraGlass.Silver, fontWeight = FontWeight.Medium) },
                            selected = false,
                            icon = { Icon(Icons.Default.Settings, contentDescription = null, tint = SupraGlass.Ice) },
                            onClick = {
                                scope.launch {
                                    drawerState.close()
                                    showSettings = true
                                }
                            },
                            colors = NavigationDrawerItemDefaults.colors(
                                unselectedContainerColor = Color.Transparent,
                                selectedContainerColor = SupraGlass.GlassStrong
                            ),
                            modifier = Modifier.padding(horizontal = 4.dp)
                        )
                        HorizontalDivider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 8.dp))
                        Row(
                            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                Modifier.weight(1f).clickable { showDrawerChatHistory = !showDrawerChatHistory },
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    if (showDrawerChatHistory) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                    contentDescription = null, tint = Gold, modifier = Modifier.size(19.dp)
                                )
                                Text(if (isEnglish) "Previous chats" else "چت‌های پیشین", color = Gold, fontWeight = FontWeight.Bold)
                            }
                            TextButton(onClick = { scope.launch { drawerState.close(); showConversationManager = true } }) {
                                Text(if (isEnglish) "All" else "همه", color = SupraGlass.Ice)
                            }
                        }
                        if (showDrawerChatHistory) {
                            val recentDrawerThreads = conversationStore.list(includeArchived = false)
                                .filter { thread -> thread.messages.any { it.fromUser } }
                                .take(8)
                            if (recentDrawerThreads.isEmpty()) {
                                Text(if (isEnglish) "No previous chats yet." else "هنوز گفتگوی قبلی‌ای ثبت نشده است.", color = Muted, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp))
                            } else {
                                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    recentDrawerThreads.forEach { thread ->
                                        NavigationDrawerItem(
                                            label = {
                                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                    Text(thread.title, maxLines = 1, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                                                    val preview = thread.messages.lastOrNull { !it.fromUser }?.text
                                                        ?: thread.messages.lastOrNull()?.text.orEmpty()
                                                    Text(preview.replace(Regex("\\s+"), " "), maxLines = 1, color = Muted, fontSize = 10.sp)
                                                }
                                            },
                                            selected = thread.id == activeConversationId,
                                            icon = { Icon(Icons.Default.ChatBubbleOutline, contentDescription = null, tint = if (thread.id == activeConversationId) Gold else Muted) },
                                            onClick = {
                                                if (!busy) {
                                                    val previousId = activeConversationId
                                                    scope.launch {
                                                        conversationStore.save(previousId, messages)
                                                        if (conversationCloudReady && chatUserId.isNotBlank() && messages.any { it.fromUser }) {
                                                            runCatching { syncConversationToCloud(previousId) }
                                                        }
                                                        if (conversationStore.switchTo(thread.id)) {
                                                            activeConversationId = thread.id
                                                            emaPicker.selectedComposerModelType = "chat"
                                                            selectedChatProvider = "auto"
                                                            model = store.model()
                                                            context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                                                                .edit().putString("chat_provider", "auto").apply()
                                                            conversationReload++
                                                            conversationRefresh++
                                                            drawerState.close()
                                                        }
                                                    }
                                                }
                                            }
                                        )
                                    }
                                }
                            }
                        }
                        NavigationDrawerItem(
                            label = { Text(if (isEnglish) "Gallery" else "گالری", fontSize = 12.sp) },
                            selected = false,
                            icon = { Icon(Icons.Default.Collections, contentDescription = null, tint = SupraGlass.Ice) },
                            onClick = { scope.launch { drawerState.close(); showAlbum = true; albumImages = dataStore.images(); albumVideos = dataStore.videos() } }
                        )
                        HorizontalDivider(color = Color(0x334F6B8C), modifier = Modifier.padding(vertical = 10.dp))
                        NavigationDrawerItem(label = { Text(appText("فضاهای من و ابزارها", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Apps, contentDescription = null) },
                            onClick = { scope.launch { drawerState.close(); showHub = true } })
                        NavigationDrawerItem(label = { Text(appText("شارژ اعتبار", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.AccountBalanceWallet, contentDescription = null, tint = Gold) },
                            onClick = { scope.launch { drawerState.close(); showWallet = true } })
                        NavigationDrawerItem(label = { Text(appText("گفتگوی صوتی زنده", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.GraphicEq, contentDescription = null, tint = SupraGlass.Ice) },
                            onClick = { scope.launch { drawerState.close(); showLiveConversation = true } })
                        NavigationDrawerItem(label = { Text(appText("شبکه اجتماعی ایما", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Groups, contentDescription = null) },
                            onClick = { scope.launch { drawerState.close(); showEmaSocial = true } })
                        NavigationDrawerItem(label = { Text(appText("دفتر کار هوشمند", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Groups, contentDescription = null, tint = Color(0xFF9B8CFF)) },
                            onClick = { scope.launch { drawerState.close(); showWorkspace = true } })
                        NavigationDrawerItem(label = { Text(appText("مرکز ارتباطات هوشمند", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Forum, contentDescription = null, tint = Gold) },
                            onClick = { scope.launch { drawerState.close(); showCommunicationHub = true } })
                        NavigationDrawerItem(label = { Text(appText("اتصال به کامپیوتر", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Computer, contentDescription = null) },
                            onClick = { scope.launch { drawerState.close(); showPcControl = true } })
                        NavigationDrawerItem(label = { Text(appText("مشخصات حساب من", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.AccountCircle, contentDescription = null) },
                            onClick = { scope.launch { drawerState.close(); showProfileDetails = true } })
                        NavigationDrawerItem(label = { Text(appText("درباره سازنده", isEnglish), fontSize = 12.sp) }, selected = false,
                            icon = { Icon(Icons.Default.Info, contentDescription = null) },
                            onClick = { scope.launch { drawerState.close(); showCreatorInfo = true } })
                        HorizontalDivider(color = Color(0x334F6B8C), modifier = Modifier.padding(vertical = 10.dp))
                        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(Modifier.weight(1f)) {
                                Text(appText("خوش‌آمدگویی صوتی", isEnglish), color = Color.White, fontWeight = FontWeight.Medium)
                                Text(if (isEnglish) "On-device voice · no EMA credits" else "با صدای گوشی · بدون کسر کردیت", color = Muted, style = MaterialTheme.typography.labelSmall)
                            }
                            Switch(checked = welcomeAudioEnabled, onCheckedChange = {
                                welcomeAudioEnabled = it
                                context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE)
                                    .edit().putBoolean("welcome_audio_enabled", it).apply()
                            })
                        }
                        Spacer(Modifier.weight(1f))
                        Text("EMA ASI PLATFORM", color = SupraGlass.Muted,
                            style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(12.dp))
                    }
                }
                }
            }
        ) {
        CompositionLocalProvider(LocalLayoutDirection provides if (isEnglish) LayoutDirection.Ltr else LayoutDirection.Rtl) {
        Box(Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = {},
                    navigationIcon = {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            IconButton(onClick = { scope.launch { drawerState.open() } },
                                modifier = Modifier.onGloballyPositioned { menuTargetBounds = it.boundsInWindow() }) {
                                Icon(Icons.Default.Menu, contentDescription = if (isEnglish) "Open navigation drawer" else "باز کردن نوار ابزار", tint = Gold)
                            }
                            Surface(
                                onClick = { showWallet = true },
                                color = Color(0x332D4058),
                                shape = RoundedCornerShape(18.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Gold.copy(alpha = 0.30f)),
                                modifier = Modifier.onGloballyPositioned { toolbarWalletBounds = it.boundsInWindow() }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(Icons.Default.AccountBalanceWallet, contentDescription = if (isEnglish) "EMA Wallet" else "کیف پول ایما", tint = Gold, modifier = Modifier.size(18.dp))
                                    Text(
                                        (if (creditBalanceLoaded) NumberFormat.getNumberInstance(Locale.US).format(creditBalance) else "—") +
                                            if (isEnglish) " credits" else " کردیت",
                                        color = Gold,
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.labelMedium,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    },
                    actions = {
                        IconButton(onClick = { showPluginCenter = true }) {
                            Icon(Icons.Default.ElectricalServices, contentDescription = if (isEnglish) "Plugin Connectors" else "کانکتور پلاگین", tint = Gold)
                        }
                        IconButton(onClick = { showSettings = true }) {
                            Icon(Icons.Default.Settings, contentDescription = if (isEnglish) "Settings" else "تنظیمات", tint = Gold)
                        }
                        IconButton(onClick = { createNewChat() }) {
                            Icon(Icons.Default.AddComment, contentDescription = if (isEnglish) "New chat" else "گفت‌وگوی تازه", tint = Gold)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent)
                )
            },
            bottomBar = {
                Surface(
                    color = Color.Transparent,
                    tonalElevation = 0.dp,
                    shape = RoundedCornerShape(23.dp),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 2.dp)
                        .onGloballyPositioned { chatToolbarHeightPx = it.size.height }
                ) {
                    Column(
                        Modifier.fillMaxWidth().navigationBarsPadding().imePadding()
                            .padding(horizontal = 4.dp, vertical = 2.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        if (selectedImage != null || selectedFileName != null) {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(9.dp)
                            ) {
                                if (selectedChatImagePreviews.isNotEmpty()) {
                                    Row(Modifier.weight(1f).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        selectedChatImagePreviews.forEachIndexed { index, preview ->
                                            Box {
                                                Image(bitmap = preview, contentDescription = "تصویر مرجع ${index + 1}", modifier = Modifier.size(56.dp), contentScale = ContentScale.Crop)
                                                Text("${index + 1}", color = Color.White, modifier = Modifier.align(Alignment.BottomEnd).background(Color(0xAA000000), CircleShape).padding(horizontal = 4.dp, vertical = 1.dp), style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                    }
                                } else if (selectedImage != null) {
                                    Image(bitmap = selectedImage!!, contentDescription = "پیش‌نمایش فایل تصویری", modifier = Modifier.size(58.dp), contentScale = ContentScale.Crop)
                                }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        if (selectedChatImageBase64s.size > 1) "${selectedChatImageBase64s.size} تصویر پیوست‌شده" else if (selectedFileName.isNullOrBlank()) "فایل پیوست‌شده" else "فایل‌های پیوست‌شده",
                                        color = SupraGlass.Ice, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        selectedFileName ?: "تصویر آماده ارسال است",
                                        color = Muted, style = MaterialTheme.typography.labelSmall,
                                        maxLines = 3, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                    )
                                }
                                TextButton(onClick = {
                                    selectedImage = null; selectedImageBase64 = null; selectedChatImageBase64s = emptyList(); selectedChatImagePreviews = emptyList()
                                    selectedFileText = null; selectedFileName = null
                                }, contentPadding = PaddingValues(horizontal = 5.dp)) {
                                    Text("حذف", color = Gold)
                                }
                            }
                        }
                        if (listening) {
                            RecordingWaveform(
                                recorder = groqVoiceRecorder,
                                isEnglish = isEnglish,
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)
                            )
                        }
                        Row(
                            Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Surface(
                                color = Color.Transparent,
                                shape = RoundedCornerShape(22.dp),
                                border = androidx.compose.foundation.BorderStroke(0.dp, Color.Transparent)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            Box {
                                Surface(
                                    onClick = { showComposerModeMenu = true },
                                    enabled = !busy,
                                    color = SupraGlass.Navy,
                                    shape = RoundedCornerShape(10.dp),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x558DE6C3))
                                ) {
                                    Row(Modifier.padding(horizontal = 7.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            when (composerMode) {
                                                "video" -> Icons.Default.MovieCreation
                                                "image" -> Icons.Default.Image
                                                "music" -> Icons.Default.MusicNote
                                                "research" -> Icons.Default.Search
                                                "voice_change" -> Icons.Default.GraphicEq
                                                "speech_to_text" -> Icons.Default.Mic
                                                "text_to_speech" -> Icons.Default.VolumeUp
                                                "app" -> Icons.Default.Apps
                                                else -> Icons.Default.Psychology
                                            },
                                            null, tint = SupraGlass.Ice, modifier = Modifier.size(15.dp)
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text(
                                            when (composerMode) {
                                                "video" -> "ویدیو"
                                                "image" -> "تصویر"
                                                "music" -> "موسیقی"
                                                "research" -> "جست‌وجو"
                                                "voice_change" -> "تغییر صدا"
                                                "speech_to_text" -> "گفتار به متن"
                                                "text_to_speech" -> "متن به گفتار"
                                                "app" -> "اپلیکیشن"
                                                else -> "چت"
                                            },
                                            color = Color.White, style = MaterialTheme.typography.labelSmall, maxLines = 1
                                        )
                                        Icon(Icons.Default.ExpandMore, null, tint = SupraGlass.Ice, modifier = Modifier.size(14.dp))
                                    }
                                }
                                DropdownMenu(
                                    expanded = showComposerModeMenu,
                                    onDismissRequest = { showComposerModeMenu = false },
                                    containerColor = Color(0xFF151B24)
                                ) {
                                    DropdownMenuItem(
                                        text = { Text("چت", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.Psychology, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "chat"; composerToolModelLabel = ""; emaPicker.selectedComposerModelType = "chat"; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("ساخت تصویر", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.Image, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "image"; composerToolModelLabel = ""; emaPicker.selectedComposerModelType = "image"; imageMode = true; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("ساخت ویدیو", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.MovieCreation, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "video"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("ساخت موسیقی", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.MusicNote, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "music"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("جست‌وجوگر و تحقیق", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.Search, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "research"; composerToolModelLabel = "جست‌وجوی وب"; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("تبدیل متن به گفتار", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.VolumeUp, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "text_to_speech"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("تبدیل گفتار به متن", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.Mic, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "speech_to_text"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("تغییر صدا", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.GraphicEq, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "voice_change"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("ساخت اپلیکیشن", color = Color(0xFFE7ECF3)) },
                                        leadingIcon = { Icon(Icons.Default.Apps, null, tint = Color(0xFFB8C8DC)) },
                                        onClick = { composerMode = "app"; composerToolModelLabel = ""; imageMode = false; showComposerModeMenu = false }
                                    )
                                }
                            }
                            Surface(
                                onClick = {
                                    when (composerMode) {
                                        "video" -> { emaPicker.selectedComposerModelType = "video"; openUnifiedModelPicker() }
                                        "image" -> { emaPicker.selectedComposerModelType = "image"; openUnifiedModelPicker() }
                                        "music" -> openChatToolChooser(ChatToolIntentType.MUSIC, prompt, selectedImageBase64)
                                        "research" -> openChatToolChooser(ChatToolIntentType.RESEARCH, prompt, selectedImageBase64)
                                        "voice_change" -> { gisooInitialCategory = "audio_sts"; showGisooStudio = true }
                                        "speech_to_text" -> showAudioTranscription = true
                                        "text_to_speech" -> showTtsComposer = true
                                        "app" -> openChatToolChooser(ChatToolIntentType.APP, prompt, selectedImageBase64)
                                        else -> { emaPicker.selectedComposerModelType = "chat"; openUnifiedModelPicker() }
                                    }
                                },
                                enabled = !busy,
                                color = SupraGlass.Navy,
                                shape = RoundedCornerShape(10.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x558DE6C3)),
                                modifier = Modifier.onGloballyPositioned { toolbarModelBounds = it.boundsInWindow() }
                            ) {
                                Row(Modifier.padding(horizontal = 7.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Tune, null, tint = SupraGlass.Ice, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        when {
                                            composerMode == "music" -> composerToolModelLabel.ifBlank { appText("انتخاب مدل موسیقی", isEnglish) }
                                            composerMode == "research" -> appText("جست‌وجوی وب", isEnglish)
                                            composerMode == "voice_change" -> composerToolModelLabel.ifBlank { appText("انتخاب مدل تغییر صدا", isEnglish) }
                                            composerMode == "speech_to_text" -> composerToolModelLabel.ifBlank { appText("انتخاب مدل گفتار به متن", isEnglish) }
                                            composerMode == "text_to_speech" -> composerToolModelLabel.ifBlank { appText("انتخاب مدل گفتار", isEnglish) }
                                            composerMode == "app" -> composerToolModelLabel.ifBlank { appText("انتخاب مدل اپلیکیشن", isEnglish) }
                                            composerMode == "video" && selectedProfessionalVideoModel.equals("auto-free", true) -> appText("رایگان ایما", isEnglish)
                                            composerMode == "video" -> selectedProfessionalVideoModel.removePrefix("gisoo:").ifBlank { "مدل ویدیو" }
                                            composerMode == "image" && imageModel.equals("auto-free", true) -> appText("رایگان ایما", isEnglish)
                                            composerMode == "image" -> emaPicker.emaImageModels.firstOrNull { it.id == imageModel.removePrefix("gisoo:") }
                                                ?.let { "${it.provider} · ${cleanEmaModelName(it.name)}" }
                                                ?: imageModel.removePrefix("gisoo:").ifBlank { appText("انتخاب مدل تصویر", isEnglish) }
                                            emaPicker.selectedComposerModelType == "image" -> emaPicker.emaImageModels.firstOrNull { it.id == imageModel.removePrefix("gisoo:") }
                                                ?.let { "${it.provider} · ${cleanEmaModelName(it.name)}" }
                                                ?: imageModel.removePrefix("gisoo:").ifBlank { appText("مدل تصویر", isEnglish) }
                                            selectedChatProvider == "auto" -> appText("رایگان ایما", isEnglish)
                                            selectedChatProvider == "groq" -> "Groq · جایگزین"
                                            else -> emaChatModels.firstOrNull { it.id == model }?.let { "${it.provider} · ${cleanEmaModelName(it.name)}" } ?: appText("مدل گفت‌وگو", isEnglish)
                                        },
                                        color = Color.White, style = MaterialTheme.typography.labelSmall, maxLines = 1
                                    )
                                    Spacer(Modifier.width(2.dp))
                                    Icon(Icons.Default.ExpandMore, null, tint = SupraGlass.Ice, modifier = Modifier.size(14.dp))
                                }
                            }
                                }
                            }
                            Spacer(Modifier.weight(1f))
                            Surface(
                                color = Color.Transparent,
                                shape = RoundedCornerShape(22.dp),
                                border = androidx.compose.foundation.BorderStroke(0.dp, Color.Transparent)
                            ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                IconButton(
                                    onClick = { showHub = true },
                                    enabled = !busy,
                                    modifier = Modifier.size(32.dp).onGloballyPositioned { toolbarAppsBounds = it.boundsInWindow() }
                                ) {
                                    Icon(Icons.Default.Apps, contentDescription = if (isEnglish) "My spaces and tools" else "فضاهای من و مرکز فرماندهی امکانات", tint = SupraGlass.Ice)
                                }
                            Surface(
                                onClick = { showWorkspace = true },
                                enabled = !busy,
                                modifier = Modifier.height(36.dp).widthIn(min = 76.dp).padding(start = 2.dp)
                                    .onGloballyPositioned { toolbarPlusBounds = it.boundsInWindow() },
                                shape = RoundedCornerShape(10.dp),
                                color = Color.Transparent,
                                contentColor = SupraGlass.Ice,
                                border = androidx.compose.foundation.BorderStroke(0.dp, Color.Transparent)
                            ) {
                                Row(
                                    Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        painterResource(R.drawable.ic_brain_mark),
                                        contentDescription = if (isEnglish) "EMA Plus intelligence workspace" else "فضای هوشمندی ایما پلاس",
                                        tint = SupraGlass.Ice,
                                        modifier = Modifier.size(25.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        if (isEnglish) "EMA Plus" else "ایما پلاس",
                                        color = SupraGlass.Ice,
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1
                                    )
                                }
                            }
                                IconButton(
                                    onClick = { requestDnaAccess() },
                                    modifier = Modifier.size(32.dp).onGloballyPositioned { dnaTargetBounds = it.boundsInWindow() }
                                ) {
                                    Icon(Icons.Default.Fingerprint, contentDescription = if (isEnglish) "My Digital DNA" else "شناخت دیجیتال من", tint = SupraGlass.Ice)
                                }



                            }
                            }
                        }
                        if (showEmaChatModelPicker) {
                            val categoryModels = when (emaPicker.modelPickerCategory) {
                                "image" -> emaPicker.emaImageModels
                                "video" -> emaPicker.emaVideoModels
                                else -> emaChatModels
                            }
                            val providerNames = categoryModels.map { it.provider.trim() }.filter { it.isNotBlank() }.distinct().sorted()
                            val modelsForProvider = categoryModels.filter { it.provider.trim() == emaPicker.modelPickerProvider }.filter { option ->
                                val q = emaChatModelSearch.trim()
                                q.isBlank() || option.name.contains(q, true) || option.id.contains(q, true) || option.description.contains(q, true)
                            }
                            val priceFilteredModels = modelsForProvider.filter { option ->
                                val free = option.isFree || option.id.endsWith(":free", true) || isFreeCatalogPrice(option.price)
                                modelPriceFilter == "all" || (modelPriceFilter == "free" && free) || (modelPriceFilter == "paid" && !free && (option.pricingRates.values.any { it > 0.0 } || option.price.isNotBlank()))
                            }
                            AlertDialog(
                                onDismissRequest = { showEmaChatModelPicker = false },
                                modifier = Modifier.fillMaxWidth(0.90f).widthIn(max = 360.dp).heightIn(max = (androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp.dp * 0.80f).coerceAtMost(560.dp)),
                                containerColor = Color(0xFF151B24),
                                title = {
                                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(appText("انتخاب مدل ایما", isEnglish), color = Color.White, fontSize = 16.sp, lineHeight = 18.sp)
                                        Text(appText(when (emaPicker.modelPickerStep) { 0 -> "۱/۳ · نوع فعالیت"; 1 -> "۲/۳ · شرکت"; else -> "۳/۳ · مدل" }, isEnglish), color = Muted, fontSize = 9.sp, lineHeight = 11.sp)
                                    }
                                },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                        if (emaPicker.modelPickerStep == 0) {
                                            listOf(
                                                "chat" to "گفت‌وگو و تولید متن",
                                                "image" to "تولید و ویرایش تصویر",
                                                "video" to "تولید ویدئو",
                                                "music" to "تولید موسیقی و صدا",
                                                "audio_tts" to "تبدیل متن به گفتار",
                                                "audio_stt" to "تبدیل گفتار به متن",
                                                "audio_sts" to "تغییر و تبدیل صدا",
                                                "realtime" to "مکالمه صوتی زنده",
                                                "app" to "ساخت اپلیکیشن",
                                                "embedding" to "جست‌وجوی معنایی",
                                                "moderation" to "بررسی و ایمنی محتوا",
                                                "podcast" to "پادکست",
                                                "cinema" to "فیلم و سینما"
                                            ).forEach { pair ->
                                                Surface(onClick = {
                                                    emaPicker.modelPickerCategory = pair.first
                                                    emaPicker.modelPickerProvider = ""
                                                    emaChatModelSearch = ""
                                                    when (pair.first) {
                                                        "chat", "image", "video" -> emaPicker.modelPickerStep = 1
                                                        "audio_tts" -> { showEmaChatModelPicker = false; showTtsComposer = true }
                                                        "audio_stt" -> { showEmaChatModelPicker = false; showAudioTranscription = true }
                                                        "podcast" -> { showEmaChatModelPicker = false; showPodcast = true }
                                                        "cinema" -> { showEmaChatModelPicker = false; showDiscover = true }
                                                        else -> {
                                                            showEmaChatModelPicker = false
                                                            gisooInitialCategory = pair.first
                                                            showGisooStudio = true
                                                        }
                                                    }
                                                }, color = Color(0xFF202936), shape = RoundedCornerShape(10.dp), border = androidx.compose.foundation.BorderStroke(1.dp, if (emaPicker.modelPickerCategory == pair.first) Gold else Color(0x334B596B))) {
                                                    Row(Modifier.fillMaxWidth().padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
                                                        Text(appText(pair.second, isEnglish), color = Color.White, modifier = Modifier.weight(1f), fontSize = 12.sp)
                                                        Icon(Icons.Default.ChevronRight, null, tint = Gold)
                                                    }
                                                }
                                            }
                                        } else if (emaPicker.modelPickerStep == 1) {
                                            TextButton(onClick = { emaPicker.modelPickerStep = 0 }, contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)) { Text(appText("‹ بازگشت", isEnglish), color = Gold, fontSize = 10.sp) }
                                            Surface(
                                                onClick = {
                                                    when (emaPicker.modelPickerCategory) {
                                                        "chat" -> {
                                                            emaPicker.selectedComposerModelType = "chat"
                                                            selectedChatProvider = "auto"
                                                            context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE).edit().putString("chat_provider", "auto").apply()
                                                        }
                                                        "image" -> {
                                                            emaPicker.selectedComposerModelType = "image"
                                                            imageModel = "auto-free"
                                                            store.saveImageModel(imageModel)
                                                            pendingImageEditModelName = "رایگان ایما"
                                                        }
                                                        "video" -> {
                                                            emaPicker.selectedComposerModelType = "video"
                                                            selectedProfessionalVideoModel = "auto-free"
                                                        }
                                                    }
                                                    showEmaChatModelPicker = false
                                                },
                                                color = Color(0xFF263B38), shape = RoundedCornerShape(9.dp),
                                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3))
                                            ) {
                                                Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                                    Text(appText("رایگان ایما", isEnglish), color = Color(0xFFB8F0D8), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                                    Text(appText("پیش‌فرض", isEnglish), color = Color(0xFF9AD9BD), fontSize = 9.sp)
                                                }
                                            }
                                            if (emaPicker.modelPickerCategory == "chat") {
                                                Surface(
                                                    onClick = {
                                                        emaPicker.selectedComposerModelType = "chat"
                                                        selectedChatProvider = "groq"
                                                        context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE).edit().putString("chat_provider", "groq").apply()
                                                        showEmaChatModelPicker = false
                                                    },
                                                    color = Color(0xFF202936), shape = RoundedCornerShape(9.dp),
                                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x554B596B))
                                                ) {
                                                    Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                                        Text("Groq", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                                        Text(appText("جایگزین چت", isEnglish), color = Muted, fontSize = 9.sp)
                                                    }
                                                }
                                            }
                                            if (emaChatModelsLoading) CircularProgressIndicator(color = Gold, modifier = Modifier.size(22.dp))
                                            else if (categoryModels.isEmpty()) Text(appText(if (emaPicker.modelPickerCategory == "image") emaPicker.emaImageModelsError.ifBlank { "مدل تصویر فعالی در کاتالوگ نیست." } else if (emaPicker.modelPickerCategory == "video") "مدل ویدئوی فعالی در کاتالوگ نیست." else emaChatModelsError.ifBlank { "مدل گفت‌وگوی فعالی در کاتالوگ نیست." }, isEnglish), color = Color(0xFFFF8A80), fontSize = 12.sp)
                                            else LazyColumn(Modifier.fillMaxWidth().heightIn(max = 330.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                                items(providerNames, key = { it }) { providerName ->
                                                    Surface(onClick = { emaPicker.modelPickerProvider = providerName; emaPicker.modelPickerStep = 2; emaChatModelSearch = "" }, color = Color(0xFF202936), shape = RoundedCornerShape(9.dp)) {
                                                        Row(Modifier.fillMaxWidth().padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
                                                            Text(providerName, color = Color.White, modifier = Modifier.weight(1f), fontSize = 12.sp)
                                                            Text(if (isEnglish) categoryModels.count { it.provider.trim() == providerName }.toString() + " models" else categoryModels.count { it.provider.trim() == providerName }.toString() + " مدل", color = Muted, fontSize = 10.sp)
                                                            Icon(Icons.Default.ChevronRight, null, tint = Gold)
                                                        }
                                                    }
                                                }
                                            }
                                        } else {
                                            TextButton(onClick = { emaPicker.modelPickerStep = 1; emaPicker.modelPickerProvider = "" }, contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)) { Text(appText("‹ شرکت‌ها", isEnglish), color = Gold, fontSize = 10.sp) }
                                            Text(emaPicker.modelPickerProvider, color = Gold, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                listOf("all" to "همه مدل‌ها", "free" to "رایگان", "paid" to "پولی").forEach { (key, label) ->
                                                    FilterChip(selected = modelPriceFilter == key, onClick = { modelPriceFilter = key }, label = { Text(appText(label, isEnglish), fontSize = 10.sp) })
                                                }
                                            }
                                            OutlinedTextField(value = emaChatModelSearch, onValueChange = { emaChatModelSearch = it }, modifier = Modifier.fillMaxWidth().height(46.dp), singleLine = true, textStyle = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp), placeholder = { Text(appText("جست‌وجوی مدل", isEnglish), fontSize = 11.sp) })
                                            LazyColumn(Modifier.fillMaxWidth().heightIn(max = 250.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                                items(priceFilteredModels, key = { it.id }) { option ->
                                                    val free = option.isFree || option.id.endsWith(":free", true) || isFreeCatalogPrice(option.price)
                                                    val hasPrice = option.pricingRates.values.any { it > 0.0 } || option.price.isNotBlank()
                                                    val selected = (emaPicker.modelPickerCategory == "chat" && emaPicker.selectedComposerModelType == "chat" && selectedChatProvider == "gisoo" && model == option.id) || (emaPicker.modelPickerCategory == "image" && imageModel.removePrefix("gisoo:") == option.id) || (emaPicker.modelPickerCategory == "video" && selectedProfessionalVideoModel.removePrefix("gisoo:") == option.id)
                                                    Surface(onClick = {
                                                        if (!free && !hasPrice) { error = "تعرفه معتبر این مدل در کاتالوگ مشخص نیست؛ انتخاب انجام نشد." }
                                                        else {
                                                            when (emaPicker.modelPickerCategory) {
                                                                "chat" -> { emaPicker.selectedComposerModelType = "chat"; model = option.id; store.saveModelFor("chat", option.id); selectedChatProvider = "gisoo"; context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE).edit().putString("chat_provider", "gisoo").apply() }
                                                                "image" -> { emaPicker.selectedComposerModelType = "image"; imageModel = if (free) option.id else "gisoo:" + option.id; store.saveImageModel(imageModel); pendingImageEditModelName = cleanEmaModelName(option.name) }
                                                                "video" -> { emaPicker.selectedComposerModelType = "video"; selectedProfessionalVideoModel = if (free) option.id else "gisoo:" + option.id }
                                                            }
                                                            providerTestStatus = "مدل انتخاب شد: " + cleanEmaModelName(option.name)
                                                            showEmaChatModelPicker = false
                                                        }
                                                    }, color = if (selected) Color(0xFF303C4B) else Color(0xFF202936), shape = RoundedCornerShape(9.dp), border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) Gold else Color(0x334B596B))) {
                                                        Column(Modifier.fillMaxWidth().padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                                Text(cleanEmaModelName(option.name), color = Color.White, fontSize = 12.sp, modifier = Modifier.weight(1f), maxLines = 1)
                                                                Text(appText(if (free) "رایگان" else if (hasPrice) "پولی" else "تعرفه نامشخص", isEnglish), color = if (free) Color(0xFF9AD9BD) else Gold, fontSize = 10.sp)
                                                                if (selected) Icon(Icons.Default.CheckCircle, null, tint = Gold, modifier = Modifier.size(15.dp))
                                                            }
                                                            if (option.description.isNotBlank()) Text(option.description.take(110), color = Muted, fontSize = 10.sp, maxLines = 2)
                                                        }
                                                    }
                                                }
                                                if (priceFilteredModels.isEmpty()) item { Text(appText("در این فیلتر مدلی برای این شرکت و فعالیت پیدا نشد.", isEnglish), color = Muted, fontSize = 11.sp) }
                                            }
                                        }
                                    }
                                },
                                confirmButton = { TextButton(onClick = { showEmaChatModelPicker = false }) { Text(appText("بستن", isEnglish), color = Gold) } }
                            )
                        }
                        if (showImageCostConfirm) {
                            Surface(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                                color = SupraGlass.Navy,
                                shape = RoundedCornerShape(16.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3))
                            ) {
                                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(if (pendingImageIsEdit) "تأیید ویرایش تصویر" else "تأیید ساخت تصویر", color = SupraGlass.Ice, fontWeight = FontWeight.Bold)
                                    Text("مدل انتخاب‌شده: $pendingImageEditModelName", color = Color.White, style = MaterialTheme.typography.bodySmall)
                                    Text(
                                        if (pendingImageEstimateCredits <= 0L)
                                            "این مدل در مسیر رایگان اجرا می‌شود و از کیف پول ایما اعتباری کسر نمی‌شود."
                                        else
                                            "برآورد اولیه حدود " + NumberFormat.getNumberInstance(Locale.US).format(pendingImageEstimateCredits) +
                                                " کردیت است. مبلغ نهایی براساس تعرفه و مصرف واقعی محاسبه می‌شود؛ پیش از تأیید هزینه‌ای کسر نمی‌شود.",
                                        color = Muted, style = MaterialTheme.typography.bodySmall
                                    )
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        TextButton(onClick = {
                                            showImageCostConfirm = false
                                            pendingImageEditModelId = ""
                                            pendingImageEditModelName = ""
                                            pendingImageIsEdit = false
                                        }, modifier = Modifier.weight(1f)) { Text("انصراف", color = Muted) }
                                        Button(
                                            onClick = {
                                                showImageCostConfirm = false
                                                sendMessage(questionOverride = pendingImagePrompt, imageConfirmed = true)
                                            },
                                            modifier = Modifier.weight(1f),
                                            colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Color(0xFF171D25))
                                        ) { Text(if (pendingImageIsEdit) "تأیید و ویرایش" else "تأیید و ساخت") }
                                    }
                                }
                            }
                        }
                        if (showSttCostConfirm) {
                            AlertDialog(
                                onDismissRequest = {
                                    showSttCostConfirm = false
                                    pendingSttFile?.delete()
                                    pendingSttFile = null
                                    pendingSttModel = ""
                                    pendingSttModelName = ""
                                    pendingSttEstimateCredits = 0L
                                    pendingSttMinutes = 0
                                },
                                title = { Text("تأیید هزینهٔ تبدیل گفتار") },
                                text = {
                                    Text(
                                        "مدل: ${pendingSttModelName.ifBlank { pendingSttModel.removePrefix("gisoo:") }}\n" +
                                            "مدت تخمینی: ${pendingSttMinutes} دقیقه\n" +
                                            "هزینهٔ برآوردی: ${NumberFormat.getNumberInstance(Locale.US).format(pendingSttEstimateCredits)} اعتبار\n\n" +
                                            "فایل صوتی تا زمان تأیید تو ارسال نمی‌شود."
                                    )
                                },
                                confirmButton = {
                                    TextButton(
                                        enabled = pendingSttFile != null && pendingSttEstimateCredits > 0L,
                                        onClick = {
                                            val file = pendingSttFile ?: return@TextButton
                                            val modelId = pendingSttModel
                                            val approvedCredits = pendingSttEstimateCredits
                                            showSttCostConfirm = false
                                            pendingSttFile = null
                                            busy = true
                                            scope.launch {
                                                try {
                                                    val transcript = transcribeRecordedAudio(file, modelId, allowPaid = true, approvedMaxCredits = approvedCredits)
                                                    if (transcript.isBlank()) throw IllegalStateException("صدایی برای تبدیل به متن پیدا نشد.")
                                                    prompt = transcript
                                                    error = ""
                                                } catch (e: Exception) {
                                                    error = e.message ?: "تبدیل گفتار ناموفق بود."
                                                } finally {
                                                    file.delete()
                                                    pendingSttModel = ""
                                                    pendingSttModelName = ""
                                                    pendingSttEstimateCredits = 0L
                                                    pendingSttMinutes = 0
                                                    busy = false
                                                }
                                            }
                                        }
                                    ) { Text("تأیید و تبدیل", color = Gold) }
                                },
                                dismissButton = {
                                    TextButton(onClick = {
                                        showSttCostConfirm = false
                                        pendingSttFile?.delete()
                                        pendingSttFile = null
                                        pendingSttModel = ""
                                        pendingSttModelName = ""
                                        pendingSttEstimateCredits = 0L
                                        pendingSttMinutes = 0
                                    }) { Text("انصراف") }
                                }
                            )
                        }

                        if (showMediaRouteChooser) {
                            val routeType = pendingMediaRouteType
                            val higgsfieldConnected = EmaMcpConnector.isHiggsfieldConnected(context)
                            Box(
                                modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.62f))
                                    .clickable { showMediaRouteChooser = false },
                                contentAlignment = Alignment.Center
                            ) {
                                Surface(
                                    modifier = Modifier.fillMaxWidth(0.92f).widthIn(max = 440.dp).padding(12.dp).clickable { },
                                    shape = RoundedCornerShape(22.dp), color = Panel,
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x665E8F99))
                                ) {
                                    Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                        Text(if (routeType == ChatToolIntentType.VIDEO) "برای ساخت ویدئو از کدام مسیر استفاده کنیم؟" else "برای ساخت تصویر از کدام مسیر استفاده کنیم؟",
                                            color = Gold, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                        Text("ایما دو مسیر جدا دارد. انتخاب با توست؛ قبل از اجرا اعتبار و هزینهٔ مسیر انتخابی بررسی می‌شود.",
                                            color = Color.White, style = MaterialTheme.typography.bodySmall)
                                        Surface(
                                            onClick = {
                                                val type = routeType
                                                val request = pendingMediaRoutePrompt
                                                val reference = pendingMediaRouteReference
                                                showMediaRouteChooser = false
                                                higgsfieldMediaMode = false
                                                if (type != null) openChatToolChooser(type, request, reference)
                                            },
                                            color = Color(0xFF263746), shape = RoundedCornerShape(14.dp),
                                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x665E8F99))
                                        ) {
                                            Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Text("استودیوی خود ایما", color = Color.White, fontWeight = FontWeight.SemiBold)
                                                Text("انتخاب از مدل‌های رایگان و پولی؛ بررسی موجودی کیف پول و نمایش هزینه پیش از تولید.",
                                                    color = Muted, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                        Surface(
                                            onClick = {
                                                if (higgsfieldConnected) {
                                                    val request = pendingMediaRoutePrompt
                                                    showMediaRouteChooser = false
                                                    higgsfieldMediaMode = true
                                                    prompt = request
                                                    sendMessage(toolIntentConfirmed = true, questionOverride = request)
                                                }
                                            },
                                            enabled = higgsfieldConnected,
                                            color = if (higgsfieldConnected) Color(0xFF263746) else Color(0xFF20252C),
                                            shape = RoundedCornerShape(14.dp),
                                            border = androidx.compose.foundation.BorderStroke(1.dp, if (higgsfieldConnected) Gold.copy(alpha = 0.7f) else Color(0x334F6B8C))
                                        ) {
                                            Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Text("پلاگین Higgsfield", color = if (higgsfieldConnected) Color.White else Muted, fontWeight = FontWeight.SemiBold)
                                                Text(if (higgsfieldConnected)
                                                    "با حساب متصل خودت؛ ابتدا دسترسی و اعتبار سرویس بررسی و سپس برای اجرا تأیید گرفته می‌شود."
                                                    else "هنوز به حساب Higgsfield متصل نیستی. از مرکز پلاگین‌ها آن را متصل کن.",
                                                    color = Muted, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                        TextButton(onClick = { showMediaRouteChooser = false }, modifier = Modifier.align(Alignment.End)) {
                                            Text("فعلاً نه", color = Muted)
                                        }
                                    }
                                }
                            }
                        }
                        if (showChatToolChooser) {
                            val tool = pendingChatToolType
                            val visibleToolModels = pendingChatToolModels.filter { option ->
                                modelPriceFilter == "all" || (modelPriceFilter == "free" && option.isFree) || (modelPriceFilter == "paid" && !option.isFree && option.price.isNotBlank())
                            }
                            BoxWithConstraints(
                                modifier = Modifier.fillMaxSize()
                                    .background(Color.Black.copy(alpha = 0.68f))
                                    .clickable { showChatToolChooser = false },
                                contentAlignment = Alignment.Center
                            ) {
                                Surface(
                                    modifier = Modifier.fillMaxWidth(0.94f).widthIn(max = 430.dp)
                                        .heightIn(min = 280.dp, max = (maxHeight * 0.78f).coerceAtMost(620.dp))
                                        .padding(12.dp).clickable { },
                                    shape = RoundedCornerShape(22.dp),
                                    color = Color(0xFF171C22),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x665E8F99))
                                ) {
                                    Column(
                                        Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 12.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Column(Modifier.weight(1f)) {
                                                Text(tool?.titleFa ?: "انتخاب ابزار", color = Gold, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                                Text("درخواستت تشخیص داده شد؛ ابزار و مدل سازگار را انتخاب کن.", color = Muted, style = MaterialTheme.typography.bodySmall)
                                            }
                                            IconButton(onClick = { showChatToolChooser = false }) {
                                                Icon(Icons.Default.Close, contentDescription = "بستن", tint = Muted)
                                            }
                                        }
                                        Column(
                                            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),
                                            verticalArrangement = Arrangement.spacedBy(9.dp)
                                        ) {
                                        if (tool == null && pendingChatToolTypes.isNotEmpty()) {
                                            Text("درخواستت چند بخش دارد؛ یکی از ابزارها را انتخاب کن تا محیط اختصاصی آن باز شود.", color = Color.White, style = MaterialTheme.typography.bodySmall)
                                            pendingChatToolTypes.forEach { choice ->
                                                Surface(
                                                    onClick = { openChatToolChooser(choice, pendingChatToolPrompt, pendingChatToolReference) },
                                                    color = Color(0xFF242B35),
                                                    shape = RoundedCornerShape(13.dp),
                                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x665E8F99))
                                                ) {
                                                    Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                                        Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = Gold)
                                                        Spacer(Modifier.width(10.dp))
                                                        Column(Modifier.weight(1f)) {
                                                            Text(choice.titleFa, color = Color.White, fontWeight = FontWeight.SemiBold)
                                                            Text(choice.hintFa, color = Muted, style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                                        }
                                                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = SupraGlass.Ice)
                                                    }
                                                }
                                            }
                                        } else {
                                        Text(tool?.hintFa.orEmpty(), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                        if (pendingChatToolModels.isNotEmpty() && !pendingChatToolLoading) {
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                listOf("all" to "همه مدل‌ها", "free" to "رایگان", "paid" to "پولی").forEach { (key, label) ->
                                                    FilterChip(selected = modelPriceFilter == key, onClick = { modelPriceFilter = key }, label = { Text(appText(label, isEnglish), fontSize = 10.sp) })
                                                }
                                            }
                                        }
                                        if (tool == ChatToolIntentType.VIDEO) {
                                            Text(
                                                if (pendingChatToolReference.isNullOrBlank()) "عکس یا ویدئوی مرجع را می‌توانی در صفحه بعد اضافه کنی."
                                                else "تصویر پیوست‌شده از همین چت به‌عنوان فریم آغازین منتقل می‌شود.",
                                                color = SupraGlass.Ice,
                                                style = MaterialTheme.typography.labelSmall
                                            )
                                        }
                                        if (tool == ChatToolIntentType.IMAGE && !pendingChatToolReference.isNullOrBlank()) {
                                            Text("تصویر پیوست‌شده به ابزار تصویر منتقل می‌شود.", color = SupraGlass.Ice, style = MaterialTheme.typography.labelSmall)
                                        }
                                        if (tool == ChatToolIntentType.APP) {
                                            Text("برای ساخت و دریافت APK، اتصال مخزن پروژه و اجرای فرایند Build نیز لازم است.", color = Color(0xFFE7C77B), style = MaterialTheme.typography.labelSmall)
                                        }
                                        if (pendingChatToolLoading) {
                                            LinearProgressIndicator(Modifier.fillMaxWidth(), color = Gold)
                                        } else if (tool == ChatToolIntentType.RESEARCH) {
                                            Text("EMA جست‌وجوی عمیق را فعال می‌کند، منابع را بررسی می‌کند و سپس گزارش را در همین گفتگو ارائه می‌دهد.", color = Color.White, style = MaterialTheme.typography.bodySmall)
                                        } else if (tool == ChatToolIntentType.SPEECH_TO_TEXT) {
                                            Text("مسیر رایگان به‌صورت پیش‌فرض انتخاب شده است. اگر مدل پولی انتخاب کنی، بعد از ضبط و پیش از ارسال فایل، هزینه نمایش داده می‌شود.", color = Color.White, style = MaterialTheme.typography.bodySmall)
                                            Surface(
                                                onClick = { pendingChatToolSelectedModel = null },
                                                color = if (pendingChatToolSelectedModel == null) Color(0xFF34424D) else Color(0xFF242B35),
                                                shape = RoundedCornerShape(12.dp),
                                                border = androidx.compose.foundation.BorderStroke(1.dp, if (pendingChatToolSelectedModel == null) Gold else Color(0x334F6B8C))
                                            ) {
                                                Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                                    Icon(if (pendingChatToolSelectedModel == null) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked, contentDescription = null, tint = if (pendingChatToolSelectedModel == null) Gold else Muted)
                                                    Spacer(Modifier.width(9.dp))
                                                    Column {
                                                        Text("Groq Whisper — رایگان", color = Color.White, fontWeight = FontWeight.SemiBold)
                                                        Text("پیش‌فرض امن برای تبدیل گفتار به متن", color = Muted, style = MaterialTheme.typography.labelSmall)
                                                    }
                                                }
                                            }
                                            if (pendingChatToolError.isNotBlank()) {
                                                Text(pendingChatToolError, color = Color(0xFFFFB8B8), style = MaterialTheme.typography.labelSmall)
                                            }
                                            if (pendingChatToolModels.isNotEmpty()) {
                                                Text("یا یکی از مدل‌های پولی را انتخاب کن", color = Muted, style = MaterialTheme.typography.labelSmall)
                                                LazyColumn(Modifier.fillMaxWidth().heightIn(max = 190.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                                    items(visibleToolModels, key = { it.id }) { option ->
                                                        val isSelected = pendingChatToolSelectedModel?.id == option.id
                                                        Surface(
                                                            onClick = { pendingChatToolSelectedModel = option },
                                                            color = if (isSelected) Color(0xFF34424D) else Color(0xFF242B35),
                                                            shape = RoundedCornerShape(12.dp),
                                                            border = androidx.compose.foundation.BorderStroke(1.dp, if (isSelected) Gold else Color(0x334F6B8C))
                                                        ) {
                                                            Column(Modifier.fillMaxWidth().padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                                                Text(cleanEmaModelName(option.name), color = Color.White, fontWeight = FontWeight.SemiBold)
                                                                Text(if (option.isFree) "رایگان" else option.price.ifBlank { "هزینه پیش از اجرا برآورد می‌شود" }, color = if (option.isFree) Color(0xFF9ED8B0) else Gold, style = MaterialTheme.typography.labelSmall)
                                                                if (option.description.isNotBlank()) Text(cleanEmaModelName(option.description), color = Muted, style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        } else if (pendingChatToolLoading) {
                                            Column(
                                                Modifier.fillMaxWidth().padding(vertical = 28.dp),
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                verticalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                CircularProgressIndicator(color = SupraGlass.Ice, strokeWidth = 2.dp)
                                                Text("در حال دریافت فهرست مدل‌های تصویر…", color = Muted, style = MaterialTheme.typography.bodySmall)
                                            }
                                        } else if (pendingChatToolError.isNotBlank()) {
                                            Text(pendingChatToolError, color = Color(0xFFFFB8B8), style = MaterialTheme.typography.bodySmall)
                                        } else {
                                            if (pendingChatToolModels.isNotEmpty()) {
                                                val recommended = pendingChatToolSelectedModel
                                                Text("۴ گزینهٔ سازگار از کاتالوگ زندهٔ همین ابزار؛ انتخاب نهایی با توست:", color = Muted, style = MaterialTheme.typography.labelSmall)
                                                if (recommended != null) {
                                                    Column(
                                                        Modifier.fillMaxWidth().background(Color(0xFF242B35), RoundedCornerShape(12.dp)).padding(12.dp),
                                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                                    ) {
                                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                            EmaThinkingBrandLogo("", recommended.id)
                                                            Column(Modifier.weight(1f)) {
                                                                Text(cleanEmaModelName(recommended.name), color = Color.White, fontWeight = FontWeight.SemiBold)
                                                                Text(recommended.provider, color = Muted, style = MaterialTheme.typography.labelSmall)
                                                            }
                                                            Text(if (recommended.isFree) "رایگان" else recommended.price.ifBlank { "هزینه پیش از اجرا" }, color = if (recommended.isFree) Color(0xFF9ED8B0) else Gold, style = MaterialTheme.typography.labelSmall)
                                                        }
                                                        if (recommended.description.isNotBlank()) Text(cleanEmaModelName(recommended.description), color = Muted, style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                                    }
                                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                        OutlinedButton(
                                                            modifier = Modifier.weight(1f),
                                                            onClick = { emaPicker.pendingChatToolSelectionMode = "auto"; pendingChatToolSelectedModel = recommended }
                                                        ) { Text("ایما انتخاب کند", color = Gold, fontSize = 11.sp) }
                                                        OutlinedButton(
                                                            modifier = Modifier.weight(1f),
                                                            onClick = { emaPicker.pendingChatToolSelectionMode = "manual"; pendingChatToolSelectedModel = null }
                                                        ) { Text("خودم انتخاب می‌کنم", color = Color.White, fontSize = 11.sp) }
                                                    }
                                                    if (emaPicker.pendingChatToolSelectionMode == "auto") {
                                                        Text("انتخاب خودکار فعال شد. اگر مدل پولی باشد، هزینه پیش از اجرا جداگانه تأیید می‌شود.", color = Color(0xFF9ED8B0), style = MaterialTheme.typography.labelSmall)
                                                    }
                                                }
                                                if (emaPicker.pendingChatToolSelectionMode == "manual" && visibleToolModels.isNotEmpty()) {
                                                    Text("یا خودت یکی از مدل‌های موجود را انتخاب کن:", color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelSmall)
                                                    LazyColumn(Modifier.fillMaxWidth().heightIn(max = 230.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                                        items(visibleToolModels.filter { it.id != recommended?.id }.take(4), key = { it.id }) { option ->
                                                            val selected = pendingChatToolSelectedModel?.id == option.id
                                                            Surface(
                                                                onClick = { emaPicker.pendingChatToolSelectionMode = "manual"; pendingChatToolSelectedModel = option },
                                                                color = if (selected) Color(0xFF34424D) else Color(0xFF242B35),
                                                                shape = RoundedCornerShape(11.dp),
                                                                border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) Gold else Color(0x334F6B8C))
                                                            ) {
                                                                Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                                                    EmaThinkingBrandLogo("", option.id)
                                                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                                        Text(cleanEmaModelName(option.name), color = Color.White, fontWeight = FontWeight.Medium)
                                                                        Text(option.provider, color = Muted, style = MaterialTheme.typography.labelSmall)
                                                                        Text(if (option.isFree) "رایگان" else option.price.ifBlank { "هزینه پیش از اجرا برآورد می‌شود" }, color = if (option.isFree) Color(0xFF9ED8B0) else Gold, style = MaterialTheme.typography.labelSmall)
                                                                        if (option.description.isNotBlank()) Text(cleanEmaModelName(option.description).take(100), color = Muted, style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                                                    }
                                                                    if (selected) Icon(Icons.Default.CheckCircle, null, tint = Gold)
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            } else if (!pendingChatToolLoading && pendingChatToolError.isBlank()) {
                                                Text("مدل سازگار در دسترس نیست.", color = Muted, style = MaterialTheme.typography.bodySmall)
                                            }
                                        }
                                        if (pendingChatToolShowDetails && pendingChatToolSelectedModel != null) {
                                            val details = pendingChatToolSelectedModel!!
                                            HorizontalDivider(color = Color(0x334F6B8C))
                                            Text(cleanEmaModelName(details.description.ifBlank { "توضیحات تکمیلی برای این مدل ثبت نشده است." }), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                            if (details.capabilitiesJson.isNotBlank()) {
                                                Text("قابلیت‌های ثبت‌شده: " + details.capabilitiesJson.take(420), color = Muted, style = MaterialTheme.typography.labelSmall)
                                            }

                                        }
                                        }
                                        }
                                        HorizontalDivider(color = Color(0x334F8A94))
                                        Row(
                                            Modifier.fillMaxWidth().navigationBarsPadding(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            TextButton(
                                                enabled = pendingChatToolSelectedModel != null && !pendingChatToolLoading,
                                                onClick = { pendingChatToolShowDetails = !pendingChatToolShowDetails }
                                            ) { Text("توضیح مدل", color = SupraGlass.Ice) }
                                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                TextButton(onClick = { showChatToolChooser = false }) { Text("انصراف", color = Muted) }
                                                Button(
                                                    enabled = !pendingChatToolLoading && (pendingChatToolError.isBlank() || tool == ChatToolIntentType.SPEECH_TO_TEXT) &&
                                                        (tool == ChatToolIntentType.RESEARCH || tool == ChatToolIntentType.SPEECH_TO_TEXT || (pendingChatToolSelectedModel != null && emaPicker.pendingChatToolSelectionMode.isNotBlank())),
                                                    onClick = {
                                                        val selectedTool = tool
                                                        val selectedModel = pendingChatToolSelectedModel
                                                        val requestText = pendingChatToolPrompt
                                                        val reference = pendingChatToolReference
                                                        composerToolModelLabel = if (selectedTool == ChatToolIntentType.RESEARCH) {
                                                            "جست‌وجوی وب"
                                                        } else {
                                                            selectedModel?.let { "${it.provider} · ${cleanEmaModelName(it.name)}" }.orEmpty()
                                                        }
                                                        showChatToolChooser = false
                                                        pendingChatToolShowDetails = false
                                                        when (selectedTool) {
                                                            ChatToolIntentType.RESEARCH -> {
                                                                searchMode = true
                                                                prompt = requestText
                                                                sendMessage(toolIntentConfirmed = true)
                                                            }
                                                            ChatToolIntentType.SPEECH_TO_TEXT -> {
                                                                val sttModel = selectedModel?.let { item -> if (item.id.startsWith("groq:") || item.id.startsWith("gisoo:")) item.id else "gisoo:" + item.id } ?: "groq:whisper-large-v3-turbo"
                                                                store.saveModelFor("audio_stt", sttModel)
                                                                prompt = ""
                                                                startVoiceCapture?.invoke()
                                                            }
                                                            ChatToolIntentType.IMAGE -> {
                                                                // The explicit IMAGE tool choice must force the image pipeline.
                                                                // Keep the user's selected image model and every attached reference image.
                                                                selectedModel?.let { imageModel = "gisoo:" + it.id; store.saveImageModel(imageModel) }
                                                                imageMode = true
                                                                prompt = requestText
                                                                sendMessage(toolIntentConfirmed = true)
                                                            }
                                                            ChatToolIntentType.VIDEO -> {
                                                                selectedTool.let {
                                                                    val item = selectedModel ?: return@Button
                                                                    selectedProfessionalVideoModel = "gisoo:" + item.id
                                                                    professionalVideoInitialPrompt = requestText
                                                                    professionalVideoInitialReferenceBase64 = reference
                                                                    messages.add(ChatMessage(requestText, true, selectedImage))
                                                                    conversationStore.save(activeConversationId, messages)
                                                                    conversationRefresh++
                                                                    prompt = ""
                                                                    selectedImageBase64 = null
                                                                    selectedImage = null
                                                                    showProfessionalVideo = true
                                                                }
                                                            }
                                                            ChatToolIntentType.MUSIC -> {
                                                                val item = selectedModel ?: return@Button
                                                                musicStudioInitialPrompt = requestText
                                                                musicStudioInitialModelId = "gisoo:" + item.id
                                                                messages.add(ChatMessage(requestText, true))
                                                                conversationStore.save(activeConversationId, messages)
                                                                conversationRefresh++
                                                                prompt = ""
                                                                showMusicStudio = true
                                                                musicCreationStart = true
                                                            }
                                                            ChatToolIntentType.VOICE_CHANGE -> {
                                                                val item = selectedModel ?: return@Button
                                                                selectedVoiceChangerModel = "gisoo:" + item.id
                                                                store.saveModelFor("audio_sts", selectedVoiceChangerModel)
                                                                messages.add(ChatMessage(requestText, true))
                                                                conversationStore.save(activeConversationId, messages)
                                                                conversationRefresh++
                                                                prompt = ""
                                                                showVoiceChanger = true
                                                            }
                                                            ChatToolIntentType.TEXT_TO_SPEECH -> {
                                                                val item = selectedModel ?: return@Button
                                                                store.saveModelFor("audio_tts", item.id)
                                                                messages.add(ChatMessage(requestText, true))
                                                                conversationStore.save(activeConversationId, messages)
                                                                conversationRefresh++
                                                                prompt = ""
                                                                playAnswer(requestText)
                                                            }
                                                            ChatToolIntentType.APP -> {
                                                                // Open the app-building model workspace instead of routing the request back into chat.
                                                                gisooInitialCategory = "app"
                                                                showGisooStudio = true
                                                                prompt = requestText
                                                            }
                                                            null -> Unit
                                                        }
                                                        pendingChatToolType = null
                                                        pendingChatToolTypes = emptyList()
                                                        pendingChatToolModels = emptyList()
                                                        pendingChatToolSelectedModel = null
                                                        pendingChatToolReference = null
                                                        pendingChatToolError = ""
                                                    }
                                                ) {
                                                    Text(
                                                        when (tool) {
                                                            ChatToolIntentType.RESEARCH -> "شروع تحقیق"
                                                            ChatToolIntentType.SPEECH_TO_TEXT -> if (pendingChatToolSelectedModel == null) "شروع ضبط رایگان" else "ضبط و برآورد هزینه"
                                                            else -> "ادامه در ابزار"
                                                        }
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        if (showGiftDialog) {
                            AlertDialog(
                                onDismissRequest = {
                                    showGiftDialog = false
                                    onLoginGiftNoticeShown()
                                },
                                containerColor = Panel,
                                title = { Text(if (isEnglish) "Welcome gift" else "هدیه خوش‌آمدگویی ایما", color = Gold, fontWeight = FontWeight.Bold) },
                                text = {
                                    Text(
                                        if (isEnglish) "${NumberFormat.getNumberInstance(Locale.US).format(loginGiftCredits)} free credits have been added to your EMA wallet."
                                        else "${NumberFormat.getNumberInstance(Locale.US).format(loginGiftCredits)} کردیت هدیه گرفتید! به کیف پول ایما اضافه شد.",
                                        color = Color.White,
                                        style = MaterialTheme.typography.bodyLarge
                                    )
                                },
                                confirmButton = {
                                    TextButton(onClick = {
                                        showGiftDialog = false
                                        onLoginGiftNoticeShown()
                                    }) { Text(if (isEnglish) "Great" else "متوجه شدم", color = Gold) }
                                }
                            )
                        }
                        if (showSpeechCostConfirm) {
                            AlertDialog(
                                onDismissRequest = {
                                    showSpeechCostConfirm = false
                                    pendingSpeechChunkBudgets = emptyList()
                                    pendingSpeechEstimateCredits = 0L
                                },
                                containerColor = Panel,
                                title = { Text("تأیید هزینه صدای فارسی", color = Gold) },
                                text = { Text("مدل: " + store.speechModel() + "\nحداکثر هزینه‌ای که تأیید می‌کنی: " + java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(pendingSpeechEstimateCredits) + " کردیت. اگر هزینه واقعی از این سقف بیشتر شود، ساخت صدا متوقف خواهد شد." + if (pendingSpeechCanAfford) "" else "\n\nموجودی کیف پول برای این سقف کافی نیست؛ ابتدا آن را شارژ کن.") },
                                confirmButton = { TextButton(enabled = pendingSpeechCanAfford, onClick = {
                                    showSpeechCostConfirm = false
                                    playAnswer(pendingSpeechText, pendingSpeechContinueListening, costConfirmed = true)
                                }) { Text("تأیید و پخش", color = if (pendingSpeechCanAfford) Gold else Muted) } },
                                dismissButton = { TextButton(onClick = {
                                    showSpeechCostConfirm = false
                                    pendingSpeechChunkBudgets = emptyList()
                                    pendingSpeechEstimateCredits = 0L
                                }) { Text("انصراف") } }
                            )
                        }
                        if (showPaidCostConfirm) {
                            AlertDialog(
                                onDismissRequest = { showPaidCostConfirm = false; pendingPaidFeature = null; pendingPaidChatModelId = "" },
                                containerColor = Panel,
                                title = { Text("تأیید هزینه اجرای مدل", color = Gold) },
                                text = { Text("برآورد هزینه این اجرا: حدود " + java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(pendingPaidEstimateCredits) + " کردیت. هزینه نهایی بر اساس مصرف واقعی محاسبه و از کیف پول ایما کسر می‌شود." + if (pendingPaidCanAfford) "" else "\n\nموجودی کیف پول برای این اجرا کافی نیست؛ ابتدا کیف پول را شارژ کن.") },
                                confirmButton = { TextButton(enabled = pendingPaidCanAfford, onClick = {
                                    showPaidCostConfirm = false
                                    if (pendingPaidChatModelId.isNotBlank()) {
                                        sendMessage(questionOverride = pendingPaidPrompt, chatModelConfirmed = true, approvedPaidCredits = pendingPaidEstimateCredits)
                                        pendingPaidChatModelId = ""
                                    } else {
                                        pendingPaidFeature = pendingPaidFeatureForConfirm
                                        sendMessage(questionOverride = pendingPaidPrompt, paidFeatureConfirmed = true)
                                    }
                                }) { Text("تأیید و ادامه", color = if (pendingPaidCanAfford) Gold else Muted) } },
                                dismissButton = { TextButton(onClick = {
                                    showPaidCostConfirm = false
                                    pendingPaidFeature = null
                                    pendingPaidChatModelId = ""
                                }) { Text("انصراف") } }
                            )
                        }
                        if (showExperientialModelsDialog) {
                            val filteredModels = experientialModels.filter { option ->
                                val query = experientialModelSearch.trim()
                                query.isBlank() || cleanEmaModelName(option.name).contains(query, ignoreCase = true) ||
                                    option.id.contains(query, ignoreCase = true) || option.maker.contains(query, ignoreCase = true)
                            }
                            AlertDialog(
                                onDismissRequest = { showExperientialModelsDialog = false },
                                containerColor = Panel,
                                title = { Text("مدل‌های قابل دسترس Experiential", color = Gold) },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text(
                                            "فهرست از API حساب ایما دریافت می‌شود. مدل‌های رایگان قابل انتخاب‌اند؛ مدل‌های پولی فقط برای مشاهده‌اند تا تعرفه و کیف پول ایما آماده شود.",
                                            color = Muted,
                                            style = MaterialTheme.typography.bodySmall
                                        )
                                        OutlinedTextField(
                                            value = experientialModelSearch,
                                            onValueChange = { experientialModelSearch = it },
                                            modifier = Modifier.fillMaxWidth(),
                                            singleLine = true,
                                            label = { Text("جست‌وجوی نام، سازنده یا شناسه مدل") }
                                        )
                                        when {
                                            loadingExperientialModels -> Row(
                                                Modifier.fillMaxWidth().padding(16.dp),
                                                horizontalArrangement = Arrangement.Center,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                CircularProgressIndicator(color = Gold, modifier = Modifier.size(22.dp))
                                                Spacer(Modifier.width(10.dp))
                                                Text("در حال دریافت فهرست زنده مدل‌ها…", color = Color.White)
                                            }
                                            experientialModelsError.isNotBlank() -> Text(experientialModelsError, color = Color(0xFFFF8A80))
                                            experientialModels.isEmpty() -> Text("مدلی از حساب دریافت نشد.", color = Muted)
                                            filteredModels.isEmpty() -> Text("مدلی با این جست‌وجو پیدا نشد.", color = Muted)
                                            else -> LazyColumn(
                                                modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp),
                                                verticalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                items(filteredModels, key = { it.id }) { option ->
                                                    Row(
                                                        Modifier.fillMaxWidth()
                                                            .background(Color.White.copy(alpha = 0.035f), RoundedCornerShape(10.dp))
                                                            .padding(start = 10.dp, end = 4.dp, top = 7.dp, bottom = 7.dp),
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Column(
                                                            Modifier.weight(1f).clickable { selectedModelInfo = option }
                                                                .padding(vertical = 3.dp)
                                                        ) {
                                                            Text(cleanEmaModelName(option.name), color = Color.White, fontWeight = FontWeight.SemiBold)
                                                            Text(option.id, color = Muted, style = MaterialTheme.typography.labelSmall)
                                                            Text(
                                                                if (option.freeOnly) "رایگان" else "پولی",
                                                                color = if (option.freeOnly) SupraGlass.Ice else Color(0xFFFFCC80),
                                                                style = MaterialTheme.typography.labelSmall
                                                            )
                                                        }
                                                        IconButton(onClick = { selectedModelInfo = option }) {
                                                            Icon(Icons.Default.Info, contentDescription = "توضیحات مدل", tint = Gold)
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                        if (experientialModels.isNotEmpty()) {
                                            Text(
                                                "${experientialModels.size} مدل در فهرست این حساب",
                                                color = Muted,
                                                style = MaterialTheme.typography.labelSmall
                                            )
                                        }
                                    }
                                },
                                confirmButton = {
                                    TextButton(onClick = { showExperientialModelsDialog = false }) {
                                        Text(appText("بستن", isEnglish), color = Gold)
                                    }
                                }
                            )
                        }
                        selectedProviderInfo?.let { info ->
                            AlertDialog(
                                onDismissRequest = { selectedProviderInfo = null },
                                containerColor = Panel,
                                title = { Text(
                                    when (info.first) {
                                        "auto" -> "حالت خودکار ایما"
                                        "experiential_luna" -> "Luna · Experiential"
                                        "experiential_deepseek" -> "DeepSeek · Experiential"
                                        "groq" -> "موتور داخلی ایما"
                                        "gemini" -> "Gemini"
                                        "zai" -> "Z.ai"
                                        "netarz" -> "NetArz"
                                        "gapgpt" -> "GapGPT"
                                        else -> "موتور پاسخ"
                                    },
                                    color = Gold
                                ) },
                                text = { Text(info.second, color = Color.White) },
                                confirmButton = {
                                    TextButton(onClick = { selectedProviderInfo = null }) {
                                        Text("متوجه شدم", color = Gold)
                                    }
                                }
                            )
                        }
                        selectedModelInfo?.let { option ->
                            val capabilityHints = buildList {
                                if (option.supportsReasoning) add("برای استدلال و تحلیل چندمرحله‌ای مناسب است.")
                                if (option.supportsTools) add("از فراخوانی ابزارها و گردش‌کارهای عامل پشتیبانی می‌کند.")
                                if (option.inputModalities.any { it.equals("image", true) }) add("ورودی تصویر دارد و می‌تواند برای تحلیل تصویر استفاده شود.")
                                if (option.inputModalities.any { it.equals("audio", true) }) add("ورودی صوتی دارد.")
                                if (option.contextWindow > 0) add("پنجره زمینه: ${option.contextWindow} توکن.")
                            }
                            val modelIdLower = option.id.lowercase()
                            val bestFor = buildList {
                                if (option.supportsReasoning || listOf("reason", "r1", "o1", "o3", "deepseek").any { modelIdLower.contains(it) }) {
                                    add("استدلال، تحلیل عمیق و حل مسئله‌های چندمرحله‌ای")
                                }
                                if (listOf("code", "coder", "codestral", "devstral").any { modelIdLower.contains(it) }) {
                                    add("برنامه‌نویسی، دیباگ و بررسی کد")
                                }
                                if (option.inputModalities.any { it.equals("image", true) }) {
                                    add("درک و تحلیل تصویر")
                                }
                                if (option.supportsTools) add("اجرای وظایف عامل هوشمند و استفاده از ابزارها")
                                if (listOf("flash", "mini", "fast", "small").any { modelIdLower.contains(it) }) {
                                    add("پاسخ سریع و کارهای روزمره")
                                }
                                if (isEmpty()) add("گفتگوی عمومی، پرسش و پاسخ و تولید متن")
                            }
                            val modelDescription = cleanEmaModelName(option.description).ifBlank {
                                capabilityHints.joinToString("\n").ifBlank { "اطلاعات تخصصی بیشتری از کاتالوگ این مدل منتشر نشده است." }
                            }
                            AlertDialog(
                                onDismissRequest = { selectedModelInfo = null },
                                containerColor = Panel,
                                title = { Text(cleanEmaModelName(option.name), color = Gold) },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text(option.id, color = Muted, style = MaterialTheme.typography.labelSmall)
                                        if (option.maker.isNotBlank()) Text("سازنده: ${option.maker}", color = Color.White)
                                        Text(modelDescription, color = Color.White)
                                        Text("بهترین کاربردها: " + bestFor.joinToString("، "), color = Color.White)
                                        if (capabilityHints.isNotEmpty() && option.description.isNotBlank()) {
                                            Text(capabilityHints.joinToString("\n"), color = Muted, style = MaterialTheme.typography.bodySmall)
                                        }
                                        // Technical provider pricing is not shown in the user interface.
                                        Text(
                                            if (option.freeOnly) "وضعیت: رایگان و قابل انتخاب" else "وضعیت: پولی یا بدون مسیر رایگان تأییدشده",
                                            color = if (option.freeOnly) SupraGlass.Ice else Color(0xFFFFCC80)
                                        )
                                        if (!option.freeOnly) {
                                            Text("برای جلوگیری از هزینه ناخواسته، این مدل تا فعال‌شدن تعرفه و رزرو کیف پول در ایما قابل اجرا نیست.", color = Muted)
                                        }
                                    }
                                },
                                confirmButton = {
                                    if (option.freeOnly) {
                                        TextButton(onClick = {
                                            val providerId = "experiential_model:${option.id}"
                                            selectedChatProvider = providerId
                                            context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                                                .edit().putString("chat_provider", providerId).apply()
                                            selectedModelInfo = null
                                            showExperientialModelsDialog = false
                                        }) { Text("انتخاب این مدل", color = Gold) }
                                    } else {
                                        TextButton(onClick = { selectedModelInfo = null }) { Text("متوجه شدم", color = Gold) }
                                    }
                                },
                                dismissButton = {
                                    TextButton(onClick = { selectedModelInfo = null }) { Text("بستن", color = Muted) }
                                }
                            )
                        }
                        CompositionLocalProvider(LocalMinimumInteractiveComponentEnforcement provides false) {
                        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Surface(
                            color = Color(0xE0202429),
                            shape = RoundedCornerShape(28.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x334F5B68)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            val composerBringIntoViewRequester = remember { BringIntoViewRequester() }
                            OutlinedTextField(
                                value = prompt, onValueChange = { prompt = it },
                                modifier = Modifier.weight(1f)
                                    .heightIn(min = 48.dp, max = 156.dp)
                                    .bringIntoViewRequester(composerBringIntoViewRequester)
                                    .onFocusChanged { focus ->
                                        if (focus.isFocused) scope.launch {
                                            kotlinx.coroutines.delay(180)
                                            composerBringIntoViewRequester.bringIntoView()
                                        }
                                    }
                                    .onGloballyPositioned { inputTargetBounds = it.boundsInWindow(); toolbarInputBounds = it.boundsInWindow() },
                                textStyle = MaterialTheme.typography.bodyLarge.copy(textDirection = if (isEnglish) TextDirection.Ltr else TextDirection.Rtl),
                                trailingIcon = {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Box {
                                    IconButton(
                                    onClick = { showComposerMenu = true },
                                    enabled = !busy,
                                    modifier = Modifier.size(28.dp).onGloballyPositioned { toolbarAttachBounds = it.boundsInWindow() }
                                    ) { Icon(Icons.Default.Add, contentDescription = "پیوست و ابزارها", tint = Gold, modifier = Modifier.size(19.dp)) }
                                    DropdownMenu(
                                    expanded = showComposerMenu,
                                    onDismissRequest = { showComposerMenu = false },
                                    containerColor = Panel
                                    ) {
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Add files (up to 5)" else "افزودن فایل‌ها (حداکثر ۵ مورد)") },
                                    leadingIcon = { Icon(Icons.Default.AttachFile, contentDescription = null) },
                                    onClick = { showComposerMenu = false; textFilePicker.launch(arrayOf("image/*", "video/*", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "text/*", "application/json", "application/xml")) }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Take a photo" else "گرفتن عکس با دوربین") },
                                    leadingIcon = { Icon(Icons.Default.PhotoCamera, contentDescription = null) },
                                    onClick = { showComposerMenu = false; showCameraCapture = true }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Choose model" else "انتخاب مدل") },
                                    leadingIcon = { Icon(Icons.Default.Tune, contentDescription = null) },
                                    onClick = { showComposerMenu = false; openUnifiedModelPicker() }
                                    )
                                    DropdownMenuItem(
                                    text = { Text("انتخاب مدل تصویر") },
                                    leadingIcon = { Icon(Icons.Default.Image, contentDescription = null) },
                                    onClick = { showComposerMenu = false; openUnifiedModelPicker() }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (searchMode) "خاموش‌کردن جست‌وجوی وب" else "جست‌وجوی وب") },
                                    leadingIcon = { Icon(Icons.Default.TravelExplore, contentDescription = null) },
                                    onClick = { showComposerMenu = false; searchMode = !searchMode }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Create music" else "تولید موسیقی") },
                                    leadingIcon = { Icon(Icons.Default.MusicNote, contentDescription = null) },
                                    onClick = { showComposerMenu = false; musicCreationStart = true; showMusic = true }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Music production studio" else "استودیوی تولید موسیقی") },
                                    leadingIcon = { Icon(Icons.Default.GraphicEq, contentDescription = null) },
                                    onClick = { showComposerMenu = false; showMusicStudio = true }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Video generation studio" else "استودیوی تولید ویدیو") },
                                    leadingIcon = { Icon(Icons.Default.MovieCreation, contentDescription = null) },
                                    onClick = { showComposerMenu = false; selectedProfessionalVideoModel = ""; showProfessionalVideo = true }
                                    )
                                    DropdownMenuItem(
                                    text = { Text(if (isEnglish) "Video editing studio" else "استودیوی تدوین ویدیو") },
                                    leadingIcon = { Icon(Icons.Default.VideoLibrary, contentDescription = null) },
                                    onClick = { showComposerMenu = false; showVideoCreator = true }
                                    )
                                    }
                                    }
                                    IconButton(
                                        onClick = {
                                            if (!busy) {
                                                if (listening) stopVoiceCapture?.invoke()
                                                else {
                                                    conversationMode = true
                                                    startVoiceCapture?.invoke()
                                                }
                                            }
                                        },
                                        enabled = !busy || conversationMode,
                                        modifier = Modifier.size(32.dp).onGloballyPositioned { micTargetBounds = it.boundsInWindow(); toolbarMicBounds = it.boundsInWindow() }
                                    ) {
                                        Icon(
                                            if (listening) Icons.Default.Stop else Icons.Default.Mic,
                                            contentDescription = if (listening) "توقف ضبط و تبدیل گفتار به متن" else "شروع ضبط پیام صوتی",
                                            tint = if (listening) SupraGlass.Silver else SupraGlass.Muted
                                        )
                                    }
                                    }
                                },
                                placeholder = { Text(appText(if (emaPicker.selectedComposerModelType == "image") "توضیح تصویری که می‌خواهی بسازم…" else if (conversationMode) "در حال ضبط پیام صوتی…" else "پیامت رو بنویس…", isEnglish), color = Muted) },
                                minLines = 1, maxLines = 4, shape = RoundedCornerShape(17.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = Color.Transparent,
                                    unfocusedBorderColor = Color.Transparent,
                                    disabledBorderColor = Color.Transparent,
                                    errorBorderColor = Color.Transparent,
                                    focusedContainerColor = Color.Transparent,
                                    unfocusedContainerColor = Color.Transparent,
                                    disabledContainerColor = Color.Transparent,
                                    errorContainerColor = Color.Transparent
                                )
                            )
                            IconButton(
                                onClick = { showLiveConversation = true },
                                modifier = Modifier.size(36.dp).onGloballyPositioned { toolbarLiveBounds = it.boundsInWindow() }
                            ) {
                                Icon(Icons.Default.GraphicEq, contentDescription = if (isEnglish) "EMA Live" else "ایما لایو؛ گفتگوی زنده با ایما", tint = SupraGlass.Ice)
                            }
                            IconButton(
                                onClick = { sendMessage(false) },
                                enabled = !busy && (prompt.isNotBlank() || !selectedImageBase64.isNullOrBlank() || !selectedFileText.isNullOrBlank() || selectedChatImageBase64s.isNotEmpty()),
                                modifier = Modifier.size(35.dp).background(if (!busy && (prompt.isNotBlank() || !selectedImageBase64.isNullOrBlank() || !selectedFileText.isNullOrBlank() || selectedChatImageBase64s.isNotEmpty())) Gold else Panel, RoundedCornerShape(13.dp)).onGloballyPositioned { sendTargetBounds = it.boundsInWindow(); toolbarSendBounds = it.boundsInWindow() }
                            ) {
                                Icon(Icons.Default.ArrowUpward, contentDescription = if (emaPicker.selectedComposerModelType == "image") "ساخت تصویر" else "ارسال", tint = if (!busy && (prompt.isNotBlank() || !selectedImageBase64.isNullOrBlank() || !selectedFileText.isNullOrBlank() || selectedChatImageBase64s.isNotEmpty())) Ink else Muted)
                            }
                        }
                        }
                        }
                        }
                    }
                }
            }
        ) { padding ->
            Column(
                Modifier.fillMaxSize()
                    .background(
                    Brush.verticalGradient(
                        listOf(Color(0xFF080A0D), Color(0xFF11151A), Color(0xFF1A2028), Color(0xFF080A0D))
                    )
                )
                    .drawBehind {
                        drawCircle(
                            Brush.radialGradient(
                                listOf(Color(0x225F9FE6), Color(0x123F6E9D), Color.Transparent),
                                center = Offset(size.width * 0.5f, size.height * (0.92f - chatFlowPosition * 0.50f)),
                                radius = size.height * 0.92f
                            ),
                            radius = size.height * 0.92f,
                            center = Offset(size.width * 0.5f, size.height * (0.92f - chatFlowPosition * 0.50f))
                        )
                    }
                    .padding(padding)
                    .padding(horizontal = 8.dp)
            ) {
                if (messages.isEmpty()) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            if (isEnglish) "Hi ${firstName.ifBlank { "there" }}, how are you?"
                            else if (firstName.isNotBlank()) "سلام $firstName، خوبی؟" else "سلام، خوبی؟",
                            color = SupraGlass.Silver,
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(14.dp))
                        Text(
                            if (isEnglish) "Just tell me what you'd like to do. You can create or edit images right here in this chat; choose the model below, attach your pictures, and describe the change. Video and music tools remain available separately."
                            else "خواسته‌ات رو همین‌جا بنویس؛ برای ساخت یا ویرایش عکس، مدل رو از نوار پایین انتخاب کن، تصویرت رو پیوست کن و دستور بده. همه‌چیز داخل همین گفت‌وگو انجام می‌شه. ابزار ویدئو و موسیقی هم جداگانه در دسترس‌اند.",
                            color = SupraGlass.Silver.copy(alpha = 0.78f),
                            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp, lineHeight = 20.sp),
                            textAlign = TextAlign.Center
                        )
                    }
                }
                if (error.isNotBlank()) {
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF3A2425)), modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(error, color = Color(0xFFFFC4C4), style = MaterialTheme.typography.bodySmall)
                            if (error.contains("503") && messages.lastOrNull { it.fromUser } != null) {
                                OutlinedButton(
                                    onClick = {
                                        error = ""
                                        openUnifiedModelPicker()
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.Tune, contentDescription = null)
                                    Spacer(Modifier.width(7.dp))
                                    Text("انتخاب مدل دیگر از نوار پایین")
                                }
                            } else if (error.contains("403") || error.contains("مدل گفت‌وگو") || error.contains("تشخیص گفتار")) {
                                OutlinedButton(
                                    onClick = {
                                        gisooInitialCategory = "audio_stt"
                                        showGisooStudio = true
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.Mic, contentDescription = null)
                                    Spacer(Modifier.width(7.dp))
                                    Text("انتخاب مدل تشخیص گفتار فارسی")
                                }
                            }
                        }
                    }
                }
                if ((conversationMode && !busy) || listening || speechPlaying) {
                    Column(
                        Modifier.fillMaxWidth().padding(vertical = 4.dp, horizontal = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(7.dp)
                        ) {
                            Text(
                                appText(when {
                                    speechPlaying -> "در حال صحبت با تو"
                                    listening -> "در حال شنیدن صدای تو"
                                    searchMode && busy -> "در حال جست‌وجو و بررسی منابع…"
                                    mediaGenerationLabel.isNotBlank() && busy -> mediaGenerationLabel
                                    emaPicker.selectedComposerModelType == "image" && busy -> "در حال ساخت تصویر…"
                                    busy -> "دارم فکر می‌کنم…"
                                    else -> "حالت مکالمه فعال است"
                                }, isEnglish),
                                color = Gold,
                                fontWeight = FontWeight.SemiBold,
                                style = MaterialTheme.typography.labelMedium
                            )
                            if (busy && activeThinkingConnector.isNotBlank()) {
                                EmaThinkingBrandLogo("", activeThinkingConnector)
                            }
                            if (busy && thinkingProviderLabel.isNotBlank()) {
                                EmaThinkingBrandLogo(thinkingProviderLabel)
                                Text(if (isEnglish) "Working with $thinkingProviderLabel" else "در حال پاسخ‌گویی با $thinkingProviderLabel", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp), maxLines = 1)
                            }
                        }
                    }
                }
                pendingEmaPluginToolApproval?.let { pending ->
                    Card(
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                        colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass),
                        shape = RoundedCornerShape(18.dp)
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("تأیید اجرای ابزار Higgsfield", color = Gold, fontWeight = FontWeight.Bold)
                            Text(
                                if (pending.call.name == "generate_image") "ساخت تصویر با حساب Higgsfield"
                                else "ساخت ویدئو با حساب Higgsfield",
                                color = Color.White,
                                style = MaterialTheme.typography.bodyMedium
                            )
                            Text(pending.quoteSummary, color = Muted, style = MaterialTheme.typography.bodySmall)
                            Text("فقط با تأیید تو اجرا می‌شود. در صورت لغو، هیچ تولیدی ثبت نمی‌شود.", color = Muted, style = MaterialTheme.typography.labelSmall)
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                                Button(
                                    onClick = { pending.completion.complete(true) },
                                    colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
                                    modifier = Modifier.weight(1f)
                                ) { Text("تأیید و تولید") }
                                OutlinedButton(
                                    onClick = { pending.completion.complete(false) },
                                    modifier = Modifier.weight(1f)
                                ) { Text("لغو", color = Color.White) }
                            }
                        }
                    }
                }
                pendingAssistantAction?.let { action ->
                    Card(
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                        colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass),
                        shape = RoundedCornerShape(18.dp)
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(appText("تأیید قبل از ثبت", isEnglish), color = Gold, fontWeight = FontWeight.Bold)
                            Text(assistantActionPreview(action), color = Color.White, style = MaterialTheme.typography.bodyMedium)
                            Text(appText("هیچ تغییری تا زمان تأیید تو در اطلاعات برنامه انجام نمی‌شود.", isEnglish), color = Muted, style = MaterialTheme.typography.labelSmall)
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                                Button(
                                    onClick = { confirmPendingAssistantAction() },
                                    colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink),
                                    modifier = Modifier.weight(1f)
                                ) { Text(appText("تأیید و ثبت", isEnglish)) }
                                OutlinedButton(
                                    onClick = {
                                        assistantRouter.cancel(action.id)
                                        pendingAssistantAction = null
                                        messages.add(ChatMessage("عملیات لغو شد و چیزی ثبت نشد.", false))
                                    },
                                    modifier = Modifier.weight(1f)
                                ) { Text(appText("لغو", isEnglish), color = Color.White) }
                            }
                        }
                    }
                }
                LazyColumn(
                    state = listState, modifier = Modifier.weight(1f).fillMaxWidth(),
                    contentPadding = PaddingValues(vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (providerSwitchNotice.isNotBlank()) {
                        item {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 2.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    providerSwitchNotice,
                                    color = Color(0xFF9FC7E8),
                                    style = MaterialTheme.typography.labelSmall,
                                    modifier = Modifier.background(Color(0x1A5B9BD5), RoundedCornerShape(10.dp)).padding(horizontal = 10.dp, vertical = 7.dp)
                                )
                            }
                        }
                    }
                    items(messages) { msg ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = if (msg.fromUser) Arrangement.End else Arrangement.Start) {
                            val bubbleShape = RoundedCornerShape(
                                topStart = 18.dp,
                                topEnd = 18.dp,
                                bottomStart = if (msg.fromUser) 18.dp else 5.dp,
                                bottomEnd = if (msg.fromUser) 5.dp else 18.dp
                            )
                            val bubbleColor = if (msg.fromUser) Color(0xFF111519) else Color(0xFF292E35)
                            Column(
                                Modifier.widthIn(max = 340.dp)
                                    .wrapContentWidth()
                                    .padding(horizontal = 5.dp, vertical = 2.dp)
                                    .background(bubbleColor, bubbleShape)
                                    .then(
                                        if (msg.fromUser) Modifier
                                        else Modifier.border(1.dp, Color(0x334D5966), bubbleShape)
                                    )
                                    .padding(horizontal = 10.dp, vertical = 7.dp)
                            ) {
                                    Text(
                                        if (msg.fromUser) (if (isEnglish) "You" else "شما") else "ایما",
                                        color = if (msg.fromUser) Color(0xFF9BA8B5) else Color(0xFFC3CCD5),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Spacer(Modifier.height(5.dp))
                                    if (!msg.fromUser && msg.text == "…" && busy) {
                                        Column(
                                            modifier = Modifier.padding(top = 2.dp, bottom = 3.dp),
                                            verticalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            Text(
                                                appText(mediaGenerationLabel.ifBlank { "دارم فکر می‌کنم…" }, isEnglish),
                                                color = SupraGlass.Silver,
                                                fontWeight = FontWeight.SemiBold,
                                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp)
                                            )
                                            if (mediaGenerationLabel.contains("تصویر")) {
                                                Surface(
                                                    color = Color(0x33243242),
                                                    shape = RoundedCornerShape(14.dp),
                                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x446F8FA8))
                                                ) {
                                                    Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                            CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Gold, strokeWidth = 2.dp)
                                                            Text(
                                                                if (isEnglish) "EMA is creating your image" else "ایما در حال ساخت تصویر توست",
                                                                color = SupraGlass.Silver,
                                                                fontWeight = FontWeight.SemiBold,
                                                                style = MaterialTheme.typography.labelMedium
                                                            )
                                                        }
                                                        Text(if (isEnglish) "• Checking and combining reference images" else "• بررسی و ترکیب تصاویر مرجع", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                                                        Text(if (isEnglish) "• Applying your written instructions" else "• اجرای دستور متنی روی تصاویر", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                                                        Text(if (isEnglish) "• Preparing the final image" else "• آماده‌سازی تصویر نهایی", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                                                        LinearProgressIndicator(Modifier.fillMaxWidth().height(3.dp), color = Gold, trackColor = Panel)
                                                    }
                                                }
                                            }
                                            if (activeThinkingConnector.isNotBlank()) {
                                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                    EmaThinkingBrandLogo("", activeThinkingConnector)
                                                    Text("در حال کار با Higgsfield", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp))
                                                }
                                            }
                                            if (thinkingProviderLabel.isNotBlank()) {
                                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                    EmaThinkingBrandLogo(thinkingProviderLabel)
                                                    Text(if (isEnglish) "Working with $thinkingProviderLabel" else "در حال پاسخ‌گویی با $thinkingProviderLabel", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp), maxLines = 1)
                                                }
                                            }
                                            LinearProgressIndicator(
                                                modifier = Modifier.width(92.dp).height(2.dp),
                                                color = Gold,
                                                trackColor = Panel
                                            )
                                        }
                                    } else {
                                        SelectionContainer {
                                            Text(msg.text, color = SupraGlass.Silver, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp, lineHeight = 20.sp))
                                        }
                                    }
                                    if (!msg.fromUser && !msg.provider.isNullOrBlank() && msg.text != "…") {
                                        val activeModelLabel = msg.provider.substringAfter("·", msg.provider).trim()
                                            .substringAfterLast("/").trim()
                                        Row(
                                            modifier = Modifier.padding(top = 3.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            EmaThinkingBrandLogo(activeModelLabel)
                                            Text(
                                                cleanEmaModelName(activeModelLabel),
                                                color = SupraGlass.Muted,
                                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                                maxLines = 1,
                                                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    if (msg.fromUser && msg.dnaSaved) {
                                        var showDnaBadge by remember(msg.text) { mutableStateOf(true) }
                                        val dnaBadgeAlpha by animateFloatAsState(
                                            targetValue = if (showDnaBadge) 1f else 0f,
                                            animationSpec = tween(durationMillis = 850),
                                            label = "dnaSavedBadge"
                                        )
                                        LaunchedEffect(msg.text) {
                                            delay(1450)
                                            showDnaBadge = false
                                        }
                                        if (dnaBadgeAlpha > 0.01f) {
                                            Text(
                                                "در دی‌اِن‌اِی تو ثبت شد",
                                                color = Color(0xFF9BE0C1),
                                                style = MaterialTheme.typography.labelSmall,
                                                modifier = Modifier.fillMaxWidth().padding(top = 5.dp).graphicsLayer { alpha = dnaBadgeAlpha },
                                                textAlign = TextAlign.End
                                            )
                                        }
                                    }
                                    val savedImagePath = msg.mediaPath?.takeIf { msg.mediaKind == "image" && File(it).isFile }
                                    val savedImage = savedImagePath?.let { path ->
                                        remember(path) { BitmapFactory.decodeFile(path)?.asImageBitmap() }
                                    }
                                    val savedMessageImages = remember(msg.mediaPaths, msg.mediaPath) {
                                        (msg.mediaPaths.ifEmpty { listOfNotNull(savedImagePath) }).distinct()
                                            .mapNotNull { path -> BitmapFactory.decodeFile(path)?.asImageBitmap() }
                                    }
                                    val messageImages = msg.images.ifEmpty { savedMessageImages.ifEmpty { listOfNotNull(msg.image ?: savedImage) } }
                                    if (messageImages.size > 1) {
                                        Spacer(Modifier.height(8.dp))
                                        Row(
                                            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                            horizontalArrangement = Arrangement.spacedBy(7.dp)
                                        ) {
                                            messageImages.forEachIndexed { index, image ->
                                                Box {
                                                    Image(
                                                        bitmap = image,
                                                        contentDescription = "تصویر پیوست‌شده ${index + 1}",
                                                        modifier = Modifier.size(132.dp),
                                                        contentScale = ContentScale.Crop
                                                    )
                                                    Text(
                                                        "${index + 1}",
                                                        color = Color.White,
                                                        modifier = Modifier.align(Alignment.BottomEnd).background(Color(0xAA000000), CircleShape).padding(horizontal = 5.dp, vertical = 2.dp),
                                                        style = MaterialTheme.typography.labelSmall
                                                    )
                                                }
                                            }
                                        }
                                    } else {
                                        messageImages.firstOrNull()?.let { image ->
                                            Spacer(Modifier.height(8.dp))
                                            Image(bitmap = image, contentDescription = "تصویر گفتگو", modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp), contentScale = ContentScale.Fit)
                                        }
                                    }
                                    savedImagePath?.let { path ->
                                        TextButton(onClick = {
                                            pendingImageDownloadFile = File(path)
                                            imageDownloadLauncher.launch("EMA-Image-${System.currentTimeMillis()}.jpg")
                                        }) { Icon(Icons.Default.Download, null); Spacer(Modifier.width(5.dp)); Text("دانلود تصویر") }
                                    }
                                    msg.mediaPath?.takeIf { msg.mediaKind == "video" && File(it).isFile }?.let { path ->
                                        Spacer(Modifier.height(8.dp))
                                        InlineVideoPlayer(path, Modifier.fillMaxWidth().height(220.dp))
                                        TextButton(onClick = {
                                            pendingVideoDownloadFile = File(path)
                                            videoDownloadLauncher.launch("EMA-Video-${System.currentTimeMillis()}.mp4")
                                        }) { Icon(Icons.Default.Download, null); Spacer(Modifier.width(5.dp)); Text("دانلود ویدیو") }
                                    }
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        IconButton(
                                            onClick = {
                                                val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                                clipboard.setPrimaryClip(android.content.ClipData.newPlainText("EMA", msg.text))
                                                Toast.makeText(context, "متن پیام کپی شد.", Toast.LENGTH_SHORT).show()
                                            },
                                            modifier = Modifier.size(30.dp)
                                        ) {
                                            Icon(Icons.Default.ContentCopy, contentDescription = "کپی", tint = Gold, modifier = Modifier.size(15.dp))
                                        }
                                        if (!msg.fromUser && msg.image == null && msg.images.isEmpty()) {
                                            IconButton(
                                                onClick = { playAnswer(msg.text) },
                                                modifier = Modifier.size(30.dp)
                                            ) {
                                                Icon(Icons.Default.VolumeUp, contentDescription = "پخش پاسخ", tint = Gold, modifier = Modifier.size(17.dp))
                                            }
                                            if (speechPlaying) {
                                                IconButton(onClick = { pauseOrResumeSpeech() }, modifier = Modifier.size(28.dp)) {
                                                    Icon(if (speechPaused) Icons.Default.PlayArrow else Icons.Default.Pause, contentDescription = if (speechPaused) "ادامه صدا" else "مکث صدا", tint = Gold, modifier = Modifier.size(16.dp))
                                                }
                                                IconButton(onClick = { stopSpeech() }, modifier = Modifier.size(28.dp)) {
                                                    Icon(Icons.Default.Stop, contentDescription = "توقف صدا", tint = Color(0xFFFF8B80), modifier = Modifier.size(16.dp))
                                                }
                                            }
                                        }
                                    }
                                }
                        }
                    }
                }
            }
        }
        }
        if (showProfessionalVideo) {
            BackHandler(enabled = true) {
                showProfessionalVideo = false
                professionalVideoInitialPrompt = ""
                professionalVideoInitialReferenceBase64 = null
            }
            val overlayDensity = LocalDensity.current
            val toolbarInset = with(overlayDensity) {
                (chatToolbarHeightPx.takeIf { it > 0 } ?: 88.dp.roundToPx()).toDp()
            }
            // Reserve a little extra space so the video controls never sit behind the composer/tool row.
            val contentBottomInset = maxOf(toolbarInset + 16.dp, 116.dp)
            Box(Modifier.fillMaxSize()) {
                // Dim only the chat canvas. Keep the app header and chat composer fixed and visible.
                Box(
                    Modifier.fillMaxSize()
                        .padding(top = 64.dp, bottom = contentBottomInset)
                        .background(Color(0x66000812))
                )
                Surface(
                    modifier = Modifier.fillMaxSize()
                        .padding(top = 64.dp, bottom = contentBottomInset),
                    shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
                    color = SupraGlass.Night
                ) {
                    ModuleScreenBackdrop("music") {
                        ProfessionalVideoDashboard(
                            onClose = {
                                showProfessionalVideo = false
                                professionalVideoInitialPrompt = ""
                                professionalVideoInitialReferenceBase64 = null
                            },
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken,
                            freeOnly = selectedProfessionalVideoModel.equals("auto-free", true),
                            initialModelId = selectedProfessionalVideoModel,
                            initialPrompt = professionalVideoInitialPrompt,
                            initialReferenceImageBase64 = professionalVideoInitialReferenceBase64,
                            onVideoCreated = { bytes, videoPrompt, modelName ->
                                scope.launch {
                                    runCatching {
                                        withContext(Dispatchers.IO) { dataStore.saveVideo(bytes, videoPrompt, modelName) }
                                    }.onSuccess { saved ->
                                        albumVideos = dataStore.videos()
                                        messages.add(ChatMessage(
                                            "ویدیو با مدل «$modelName» ساخته شد و در گالری EMA ذخیره شد.",
                                            false,
                                            mediaPath = saved.file.absolutePath,
                                            mediaKind = "video"
                                        ))
                                        conversationStore.save(activeConversationId, messages)
                                        conversationRefresh++
                                    }.onFailure { failure ->
                                        error = "ویدیو ساخته شد، اما ذخیره در گالری ناموفق بود: ${failure.message.orEmpty()}"
                                    }
                                }
                            }
                        )
                    }
                }
            }
        }
        }
        }
        }
        if (showProfileDetails) {
            AlertDialog(onDismissRequest = { showProfileDetails = false }, containerColor = SupraGlass.Navy,
                title = { Text(appText("مشخصات حساب من", isEnglish), color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("${appText("نام نمایشی: ", isEnglish)}${userName.ifBlank { appText("ثبت نشده", isEnglish) }}", color = Color.White)
                        Text("${appText("ایمیل ورود: ", isEnglish)}${userEmail.ifBlank { appText("در دسترس نیست", isEnglish) }}", color = Color.White)
                        Text("${appText("علایق: ", isEnglish)}${userInterests.ifBlank { appText("ثبت نشده", isEnglish) }}", color = Muted)
                        Text("${appText("درباره من: ", isEnglish)}${userAbout.ifBlank { appText("ثبت نشده", isEnglish) }}", color = Muted)
                        Text("${appText("لحن پاسخ: ", isEnglish)}${appText(responseStyle, isEnglish)}", color = Muted)
                    }
                },
                confirmButton = { TextButton(onClick = { showProfileDetails = false }) { Text(appText("بستن", isEnglish), color = Gold) } })
        }
        if (showCreatorInfo) {
            AlertDialog(onDismissRequest = { showCreatorInfo = false }, containerColor = Panel,
                title = { Text(appText("درباره سازنده", isEnglish), color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(9.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "لوگوی ایما", modifier = Modifier.size(72.dp))
                        Text("Naeem AI Studio", color = Color.White, fontWeight = FontWeight.Bold)
                        Text(if (isEnglish) "EMA is designed and developed by Naeem Dehghani — an intelligent companion for conversation, creativity, research, and managing personal spaces." else "ایما با طراحی و توسعه نعیم دهقانی ساخته شده؛ یک دستیار هوشمند برای گفت‌وگو، خلاقیت، پژوهش و مدیریت فضاهای شخصی.", color = Muted, textAlign = TextAlign.Center)
                        Text("EMA ASI PLATFORM", color = Color(0xFF9EBBE5), style = MaterialTheme.typography.labelMedium)
                    }
                },
                confirmButton = { TextButton(onClick = { showCreatorInfo = false }) { Text(appText("بستن", isEnglish), color = Gold) } })
        }

        if (showPcControl) {
            Dialog(onDismissRequest = { showPcControl = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("hub") {
                        PcControlScreen(
                            onClose = { showPcControl = false },
                            baseUrl = baseUrl,
                            model = model,
                            apiKey = apiKey
                        )
                    }
                }
            }
        }

        if (showCommunicationHub) {
            Dialog(onDismissRequest = { showCommunicationHub = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("hub") {
                        EmaCommunicationCenter(accessToken = chatAccessToken, onClose = { showCommunicationHub = false })
                    }
                }
            }
        }

        if (showPluginCenter) {
            Dialog(onDismissRequest = { showPluginCenter = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("hub") {
                        EmaPluginCenterScreen(
                            isEnglish = isEnglish,
                            onClose = { showPluginCenter = false },
                            onOpenTelegram = {
                                showPluginCenter = false
                                showCommunicationHub = true
                            }
                        )
                    }
                }
            }
        }

        if (showEmaSocial) {
            Dialog(onDismissRequest = { showEmaSocial = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("hub") {
                        EmaSocialScreen(accessToken = chatAccessToken, isEnglish = isEnglish, onClose = { showEmaSocial = false })
                    }
                }
            }
        }

        if (showGisooStudio) {
            Dialog(onDismissRequest = { showGisooStudio = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    GisooStudioDashboard(
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        initialCategory = gisooInitialCategory,
                        accessToken = chatAccessToken,
                        isEnglish = isEnglish,
                        onClose = { showGisooStudio = false },
                        onChat = { showGisooStudio = false },
                        onImage = { showGisooStudio = false; emaPicker.selectedComposerModelType = "image"; openUnifiedModelPicker() },
                        onVideo = { selectedProfessionalVideoModel = ""; showGisooStudio = false; showProfessionalVideo = true },
                        onMusic = { showGisooStudio = false; musicCreationStart = true; showMusic = true },
                        onLive = { showGisooStudio = false; showLiveConversation = true },
                        onWallet = { showGisooStudio = false; showWallet = true },
                        onUseChatModel = { selectedModelId ->
                            model = selectedModelId
                            emaPicker.selectedComposerModelType = "chat"
                            selectedChatProvider = "gisoo"
                            context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                                .edit().putString("chat_provider", "gisoo").apply()
                            showGisooStudio = false
                            providerTestStatus = "مدل EMA انتخاب شد: $selectedModelId · هزینه از کیف پول EMA محاسبه می‌شود."
                        },
                        onUseTtsModel = { selectedTtsModel ->
                            store.saveModelFor("audio_tts", selectedTtsModel)
                            showGisooStudio = false
                            showTtsComposer = true
                        },
                        onUseImageModel = { selectedImageModel ->
                            imageModel = "gisoo:$selectedImageModel"
                            store.saveImageModel(imageModel)
                            showGisooStudio = false
                            emaPicker.selectedComposerModelType = "image"
                            prompt = ""
                            providerTestStatus = "مدل تصویر EMA انتخاب شد: $selectedImageModel"
                        },
                        onUseSttModel = { selectedSttModel ->
                            store.saveModelFor("audio_stt", if (selectedSttModel.startsWith("groq:") || selectedSttModel.startsWith("gisoo:")) selectedSttModel else "gisoo:$selectedSttModel")
                            showGisooStudio = false
                            error = ""
                            providerTestStatus = "مدل تشخیص گفتار EMA انتخاب شد: $selectedSttModel · در حال آماده‌سازی میکروفون…"
                            // Continue the original microphone action after the model is saved.
                            startVoiceCapture?.invoke()
                        },
                        onUseVoiceChangerModel = { selectedVoiceModel ->
                            selectedVoiceChangerModel = "gisoo:$selectedVoiceModel"
                            store.saveModelFor("audio_sts", selectedVoiceChangerModel)
                            showGisooStudio = false
                            showVoiceChanger = true
                        },
                        onUseVideoModel = { selectedVideoModel ->
                            selectedProfessionalVideoModel = "gisoo:$selectedVideoModel"
                            showGisooStudio = false
                            showProfessionalVideo = true
                            providerTestStatus = "مدل ویدیوی EMA انتخاب شد: $selectedVideoModel"
                        },
                        onUseMusicModel = { selectedMusicModel ->
                            musicStudioInitialModelId = "gisoo:$selectedMusicModel"
                            musicStudioInitialPrompt = ""
                            showGisooStudio = false
                            musicCreationStart = true
                            showMusicStudio = true
                            providerTestStatus = "مدل موسیقی انتخاب شد: $selectedMusicModel"
                        },
                        onUseAppModel = { selectedAppModel ->
                            model = selectedAppModel
                            selectedChatProvider = "gisoo"
                            context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                                .edit().putString("chat_provider", "gisoo").apply()
                            prompt = "می‌خواهم با کمک تو و مدل $selectedAppModel یک اپلیکیشن بسازم. ابتدا نیازمندی‌ها را روشن کن، سپس معماری، رابط کاربری، کد کامل و مراحل ساخت نسخه قابل نصب را مرحله‌به‌مرحله آماده کن."
                            imageMode = false
                            showGisooStudio = false
                        }
                    )
                }
            }
        }

        if (showTtsComposer) {
            Dialog(onDismissRequest = { showTtsComposer = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    EmaTextToSpeechComposer(
                        onClose = { showTtsComposer = false },
                        onSpeak = { text ->
                            showTtsComposer = false
                            playAnswer(text)
                        }
                    )
                }
            }
        }

        if (showAudioTranscription) {
            Dialog(onDismissRequest = { showAudioTranscription = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    EmaAudioTranscriptionComposer(
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        accessToken = chatAccessToken,
                        onClose = { showAudioTranscription = false },
                        onAnalyze = { transcript ->
                            showAudioTranscription = false
                            sendMessage(questionOverride = "این متن از یک فایل صوتی استخراج شده است. آن را تحلیل کن و نکته‌های مهم، خلاصه و اقدام‌های لازم را مشخص کن:" + "\n\n" + transcript)
                        }
                    )
                }
            }
        }

        if (showVoiceChanger) {
            Dialog(onDismissRequest = { showVoiceChanger = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    GisooVoiceChangerScreen(
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        accessToken = chatAccessToken,
                        selectedModel = selectedVoiceChangerModel,
                        isEnglish = isEnglish,
                        onClose = { showVoiceChanger = false }
                    )
                }
            }
        }


        if (showToolbarTutorial) {
            val tutorialTarget = when (toolbarTutorialStep) {
                0 -> toolbarModelBounds
                1 -> toolbarWalletBounds
                2 -> dnaTargetBounds
                3 -> toolbarAppsBounds
                4 -> toolbarLiveBounds
                else -> toolbarPlusBounds
            }
            val tutorialTitle = if (isEnglish) when (toolbarTutorialStep) {
                0 -> "Choose your AI model"
                1 -> "EMA Wallet"
                2 -> "My Digital DNA"
                3 -> "My spaces"
                4 -> "EMA Live"
                else -> "EMA Plus · creative studio"
            } else when (toolbarTutorialStep) {
                0 -> "انتخاب مدل هوش مصنوعی"
                1 -> "کیف پول ایما"
                2 -> "شناخت دیجیتال من"
                3 -> "فضاهای من"
                4 -> "گفت‌وگوی زنده ایما"
                else -> "ستاره جادویی؛ EMA Plus"
            }
            val tutorialDescription = if (isEnglish) when (toolbarTutorialStep) {
                0 -> "Choose which AI model answers your text conversations. You can switch models whenever you like."
                1 -> "Open your EMA Wallet to review your balance, purchases, and subscription or payment options."
                2 -> "Your green fingerprint opens Digital DNA: EMA's private, editable understanding of your interests, goals, tastes, skills, and preferences, built from what you choose to share."
                3 -> "My Spaces is your personal command center: one place for the tools and areas you use in everyday life. Explore health and nutrition, workouts, medication reminders, finance, markets, travel, outdoor routes, your journal, smart memory, weekly reports, creative tools, entertainment, and learning. Each space has its own purpose and visual identity, so related tools are easy to recognize. You can search by name, switch between all, free, and paid tools, and tap any tile to read what it does before opening it. Paid tools stay visible even when you do not have access, so you can understand the full platform before deciding what to activate."
                4 -> "Start a natural, two-way live voice conversation with EMA. Choose the conversation quality inside the Live screen."
                else -> "The star opens EMA Plus: your creative studio for AI images, videos, music, and other advanced creation tools."
            } else when (toolbarTutorialStep) {
                0 -> "از این قسمت مدل هوش مصنوعیِ پاسخ‌گوی گفت‌وگوهای متنی را انتخاب می‌کنی. هر زمان بخواهی می‌توانی مدل را تغییر بدهی."
                1 -> "از این آیکون وارد کیف پول ایما می‌شوی؛ موجودی، خریدها و گزینه‌های پرداخت و اشتراک را اینجا می‌بینی."
                2 -> "اثر انگشت سبزرنگ، بخش شناخت دیجیتال تو را باز می‌کند؛ تصویری خصوصی و قابل‌ویرایش از علایق، هدف‌ها، سلیقه‌ها و مهارت‌هایت که با گفت‌وگوهایت به‌مرور کامل‌تر می‌شود."
                3 -> "«فضاهای من» مرکز فرماندهی زندگی و کارهای تو در ایماست؛ جایی که ابزارهای مختلف بدون پراکندگی کنار هم قرار می‌گیرند. از سلامت و تغذیه، ورزش و یادآور دارو تا دفتر مالی، نبض بازار، سفر و طبیعت‌گردی، روزنگار، حافظه هوشمند و گزارش‌های هفتگی را اینجا پیدا می‌کنی. ابزارهای خلاقانه، موسیقی، ویدئو، سرگرمی و یادگیری هم در همین فضا در دسترس‌اند. هر گروه رنگ و هویت بصری خودش را دارد تا سریع‌تر پیدایش کنی. می‌توانی بین همه ابزارها، رایگان و پولی جابه‌جا شوی، نام ابزار را جست‌وجو کنی و با لمس هر مربع، پیش از ورود توضیحات کاملش را بخوانی. ابزارهای پولی هم همیشه قابل مشاهده‌اند؛ حتی اگر هنوز فعالشان نکرده باشی."
                4 -> "با این دکمه وارد گفت‌وگوی صوتی زنده و دوطرفه با ایما می‌شوی. کیفیت مکالمه را داخل صفحه لایو انتخاب می‌کنی."
                else -> "ستاره، استودیوی خلاقانه EMA Plus را باز می‌کند؛ جایی برای ساخت تصویر، ویدیو، موسیقی و استفاده از ابزارهای پیشرفته تولید محتوا."
            }
            val finishToolbarTutorial = {
                showToolbarTutorial = false
                toolbarTutorialPrefs.edit().putBoolean("top_toolbar_tutorial_v5_done", true).apply()
                onTutorialCompleted()
            }
            Dialog(
                onDismissRequest = { finishToolbarTutorial() },
                properties = DialogProperties(usePlatformDefaultWidth = false)
            ) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Canvas(
                        Modifier.fillMaxSize().graphicsLayer {
                            compositingStrategy = CompositingStrategy.Offscreen
                        }
                    ) {
                        drawRect(Color(0x66000812))
                        tutorialTarget?.let { target ->
                            val left = target.left.coerceIn(0f, size.width)
                            val top = target.top.coerceIn(0f, size.height)
                            val right = target.right.coerceIn(left, size.width)
                            val bottom = target.bottom.coerceIn(top, size.height)
                            val targetTopLeft = Offset(left, (top - 26.dp.toPx()).coerceAtLeast(0f))
                            val targetSize = androidx.compose.ui.geometry.Size(right - left, bottom - top)
                            val corner = androidx.compose.ui.geometry.CornerRadius(16.dp.toPx())
                            drawRoundRect(
                                color = Color.Transparent,
                                topLeft = targetTopLeft,
                                size = targetSize,
                                cornerRadius = corner,
                                blendMode = BlendMode.Clear
                            )
                            drawRoundRect(
                                color = SupraGlass.Ice,
                                topLeft = targetTopLeft,
                                size = targetSize,
                                cornerRadius = corner,
                                style = Stroke(width = 2.dp.toPx())
                            )
                        }
                    }
                    Surface(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 22.dp),
                        color = SupraGlass.Navy,
                        shape = RoundedCornerShape(24.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3)),
                        shadowElevation = 18.dp
                    ) {
                        Column(
                            Modifier.fillMaxWidth().padding(22.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Text(
                                if (isEnglish) "TOP TOOLBAR GUIDE" else "راهنمای دکمه‌های بالای صفحه",
                                color = SupraGlass.Ice,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                tutorialTitle,
                                color = Color.White,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                tutorialDescription,
                                color = Color(0xFFD3DFEC),
                                style = MaterialTheme.typography.bodyMedium,
                                lineHeight = 25.sp
                            )
                            Row(
                                Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    if (isEnglish) "${toolbarTutorialStep + 1} of 6" else "مرحله ${toolbarTutorialStep + 1} از ۶",
                                    color = Color(0xFF9FB2C8),
                                    style = MaterialTheme.typography.labelMedium
                                )
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { finishToolbarTutorial() }) {
                                    Text(if (isEnglish) "Skip" else "رد کردن", color = Color(0xFFB8C8D9))
                                }
                                Button(
                                    onClick = {
                                        if (toolbarTutorialStep < 5) toolbarTutorialStep++ else finishToolbarTutorial()
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = SupraGlass.Ice,
                                        contentColor = Color(0xFF092019)
                                    ),
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Text(
                                        if (toolbarTutorialStep < 5) {
                                            if (isEnglish) "Next" else "بعدی"
                                        } else {
                                            if (isEnglish) "Finish" else "پایان آموزش"
                                        },
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (showLiveConversation) {
            Dialog(onDismissRequest = { showLiveConversation = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    GeminiLiveScreen(
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        accessTokenProvider = chatAccessTokenProvider,
                        onClose = { showLiveConversation = false }
                    )
                }
            }
        }

        if (showHub) {
            Dialog(onDismissRequest = { showHub = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(
                    modifier = Modifier.fillMaxSize().safeDrawingPadding(),
                    shape = RoundedCornerShape(0.dp),
                    color = SupraGlass.Night
                ) {
                    EmaPlusUnifiedHub(
                        isEnglish = isEnglish,
                        onClose = { showHub = false },
                        onWallet = { showHub = false; showWallet = true },
                        accessToken = chatAccessToken,
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        onOpenTool = { tool ->
                            showHub = false
                            when (tool) {
                                "chat" -> showHub = false
                                "image" -> { emaPicker.selectedComposerModelType = "image"; openUnifiedModelPicker() }
                                "professionalvideo" -> { selectedProfessionalVideoModel = ""; showProfessionalVideo = true }
                                "freevideo" -> showBeginnerVideo = true
                                "video" -> showVideoCreator = true
                                "musiccreation" -> { musicCreationStart = true; showMusic = true }
                                "music" -> { musicCreationStart = false; showMusic = true }
                                "cinema" -> showDiscover = true
                                "settings" -> showSettings = true
                                "dna" -> requestDnaAccess()
                                "album" -> { showAlbum = true; albumImages = dataStore.images(); albumVideos = dataStore.videos() }
                                "podcast" -> showPodcast = true
                                "live" -> showLiveConversation = true
                                "stt" -> showAudioTranscription = true
                                "tts" -> showTtsComposer = true
                                "appbuilder", "semantic", "safety" -> showGisooStudio = true
                                "voicechanger" -> showVoiceChanger = true
                                "finance" -> { showFinance = true; ledgerEntries = ledgerStore.entries() }
                                "health" -> showHealth = true
                                "medication" -> showMedication = true
                                "sport" -> showSports = true
                                "travel" -> showTravel = true
                                "trail" -> showTrail = true
                                "journal" -> showJournal = true
                                "memory" -> { showMemory = true; memories = dataStore.memories() }
                                "social" -> showSocialAnalytics = true
                                "instagram" -> showSocialAnalytics = true
                                "emasocial" -> showEmaSocial = true
                                "wrapped" -> showWrapped = true
                                "games" -> showGames = true
                                "discover" -> showDiscover = true
                                "markets" -> showMarkets = true
                                "thinkroom" -> showThinkRoom = true
                                "future" -> showFutureGateway = true
                                "news" -> showNews = true
                                "planner" -> showPlanner = true
                                "pccontrol" -> showPcControl = true
                                "productlens" -> showProductLens = true
                                else -> showGisooStudio = true
                            }
                        }
                    )
                }
            }
        }
        if (showBeginnerVideo) {
            Dialog(onDismissRequest = { showBeginnerVideo = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("music") {
                        ProfessionalVideoDashboard(
                            onClose = { showBeginnerVideo = false },
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken,
                            initialPrompt = prompt,
                            freeOnly = true
                        )
                    }
                }
            }
        }
        if (showCameraCapture) {
            CameraCaptureDialog(
                onCaptured = { captured ->
                    showCameraCapture = false
                    scope.launch {
                        try {
                            val prepared = withContext(Dispatchers.IO) {
                                val scale = minOf(1f, 1280f / maxOf(captured.width, captured.height).toFloat())
                                val resized = if (scale < 1f) Bitmap.createScaledBitmap(
                                    captured, (captured.width * scale).toInt().coerceAtLeast(1),
                                    (captured.height * scale).toInt().coerceAtLeast(1), true
                                ) else captured
                                val output = ByteArrayOutputStream()
                                check(resized.compress(Bitmap.CompressFormat.JPEG, 82, output)) { "آماده‌سازی تصویر ناموفق بود." }
                                Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP) to resized
                            }
                            selectedImageBase64 = prepared.first
                            selectedChatImageBase64s = listOf(prepared.first)
                            selectedChatImagePreviews = listOf(prepared.second.asImageBitmap())
                            selectedImage = prepared.second.asImageBitmap()
                            imageMode = false
                            error = ""
                        } catch (failure: Exception) {
                            error = failure.message ?: "آماده‌سازی عکس دوربین ناموفق بود."
                        }
                    }
                },
                onDismiss = { showCameraCapture = false }
            )
        }

        if (showProductLens) {
            Dialog(onDismissRequest = { showProductLens = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ProductLensDashboard(
                        onClose = { showProductLens = false },
                        gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                        accessToken = chatAccessToken
                    )
                }
            }
        }
        if (showWallet) {
            Dialog(onDismissRequest = { showWallet = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(
                    modifier = Modifier.fillMaxSize().safeDrawingPadding(),
                    shape = RoundedCornerShape(0.dp),
                    color = SupraGlass.Night
                ) {
                    ModuleScreenBackdrop("finance") {
                        BillingScreen(
                            accessToken = chatAccessToken,
                            accessTokenProvider = chatAccessTokenProvider,
                            accessTokenRefreshProvider = chatAccessTokenRefreshProvider,
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            isEnglish = isEnglish,
                            onClose = { showWallet = false }
                        )
                    }
                }
            }
        }

        if (showSupport) {
            Dialog(onDismissRequest = { showSupport = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(
                    modifier = Modifier.fillMaxSize().safeDrawingPadding(),
                    shape = RoundedCornerShape(0.dp),
                    color = SupraGlass.Night
                ) {
                    ModuleScreenBackdrop("hub") {
                        SupportScreen(
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken,
                            accessTokenProvider = chatAccessTokenProvider,
                            isEnglish = isEnglish,
                            onClose = { showSupport = false },
                            onRequestLogin = { showSupport = false; onRequestLogin() }
                        )
                    }
                }
            }
        }

        if (showWorkspace) {
            Dialog(onDismissRequest = { showWorkspace = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(
                    modifier = Modifier.fillMaxSize().safeDrawingPadding(),
                    shape = RoundedCornerShape(0.dp),
                    color = SupraGlass.Night
                ) {
                    ModuleScreenBackdrop("hub") {
                        EmaWorkspaceScreen(
                            accessToken = chatAccessToken,
                            accessTokenProvider = chatAccessTokenProvider,
                            isEnglish = isEnglish,
                            onClose = { showWorkspace = false },
                            onRequestLogin = { showWorkspace = false; onRequestLogin() },
                            onVideoCreated = { bytes, videoPrompt, modelName ->
                                val saved = withContext(Dispatchers.IO) { dataStore.saveVideo(bytes, videoPrompt, modelName) }
                                albumVideos = dataStore.videos()
                                messages.add(ChatMessage(
                                    "ویدیوی پروژه با مدل «$modelName» ساخته شد و در گالری EMA ذخیره شد.",
                                    false,
                                    mediaPath = saved.file.absolutePath,
                                    mediaKind = "video"
                                ))
                                conversationStore.save(activeConversationId, messages)
                                conversationRefresh++
                            }
                        )
                    }
                }
            }
        }

        if (showEvolution) {
            Dialog(onDismissRequest = { showEvolution = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(
                    modifier = Modifier.fillMaxSize().safeDrawingPadding(),
                    shape = RoundedCornerShape(0.dp),
                    color = SupraGlass.Night
                ) {
                    ModuleScreenBackdrop("hub") {
                        EvolutionScreen(
                            accessTokenProvider = chatAccessTokenProvider,
                            isEnglish = isEnglish,
                            onClose = { showEvolution = false },
                            onRequestLogin = { showEvolution = false; onRequestLogin() }
                        )
                    }
                }
            }
        }

        if (showJournal) {
            Dialog(onDismissRequest = { showJournal = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("journal") { DailyJournalDashboard(onClose = { showJournal = false }) }
                }
            }
        }
        if (showNews) {
            Dialog(onDismissRequest = { showNews = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("discover") { NewsDashboard(onClose = { showNews = false }) }
                }
            }
        }
        if (showMedication) {
            Dialog(onDismissRequest = { showMedication = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("health") { MedicationReminderDashboard(onClose = { showMedication = false }) }
                }
            }
        }
        if (showPlanner) {
            Dialog(onDismissRequest = { showPlanner = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("wrapped") { WeeklyPlannerDashboard(onClose = { showPlanner = false }) }
                }
            }
        }
        if (showThinkRoom) {
            Dialog(onDismissRequest = { showThinkRoom = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("discover") {
                        ThinkRoomScreen(
                            onClose = { showThinkRoom = false },
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken
                        )
                    }
                }
            }
        }
        if (showFutureGateway) {
            Dialog(onDismissRequest = { showFutureGateway = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("wrapped") {
                        FutureGatewayScreen(
                            onClose = { showFutureGateway = false },
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken
                        )
                    }
                }
            }
        }
        if (showTravel) {
            Dialog(onDismissRequest = { showTravel = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("travel") { TravelDashboard(onClose = { showTravel = false }) }
                }
            }
        }
        if (showTrail) {
            Dialog(onDismissRequest = { showTrail = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("trail") { TrailNavigationDashboard(onClose = { showTrail = false }) }
                }
            }
        }
        if (showWrapped) {
            Dialog(onDismissRequest = { showWrapped = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("wrapped") { MonthlyWrappedDashboard(onClose = { showWrapped = false }) }
                }
            }
        }
        if (showMarkets) {
            Dialog(onDismissRequest = { showMarkets = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("markets") { MarketsDashboard(onClose = { showMarkets = false }) }
                }
            }
        }
        if (showSports) {
            Dialog(onDismissRequest = { showSports = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("sports") { SportsDashboard(onClose = { showSports = false }) }
                }
            }
        }
        if (showHealth) {
            Dialog(onDismissRequest = { showHealth = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("health") { HealthDashboard(onClose = { showHealth = false }) }
                }
            }
        }
        if (showGames) {
            Dialog(onDismissRequest = { showGames = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("games") { GamesHub(onClose = { showGames = false }) }
                }
            }
        }
        if (showDiscover) {
            Dialog(onDismissRequest = { showDiscover = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("discover") { CinemaDashboard(onClose = { showDiscover = false }) }
                }
            }
        }
        if (showPodcast) {
            Dialog(onDismissRequest = { showPodcast = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("music") { PodcastDashboard(onClose = { showPodcast = false }) }
                }
            }
        }
        if (showVideoCreator) {
            Dialog(onDismissRequest = { showVideoCreator = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("music") {
                        SupraStudioDashboard(
                            onClose = { showVideoCreator = false },
                            onExternalActivityStarted = onExternalActivityStarted,
                            onExternalActivityReturned = onExternalActivityReturned
                        )
                    }
                }
            }
        }
        if (showMusicStudio) {
            Dialog(onDismissRequest = { showMusicStudio = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("music") {
                        MusicStudioDashboard(
                            onClose = {
                                showMusicStudio = false
                                musicStudioInitialPrompt = ""
                                musicStudioInitialModelId = ""
                            },
                            onAskAi = { question -> showMusicStudio = false; prompt = question },
                            initialTab = "ساخت موسیقی",
                            gatewayUrl = BuildConfig.CHAT_GATEWAY_URL,
                            accessToken = chatAccessToken,
                            initialPrompt = musicStudioInitialPrompt,
                            initialModelId = musicStudioInitialModelId
                        )
                    }
                }
            }
        }
        if (showMusic) {
            Dialog(onDismissRequest = { showMusic = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("music") { MusicDashboard(onClose = { showMusic = false }, onAskAi = { question -> showMusic = false; prompt = question }, initialTab = if (musicCreationStart) "ساخت موسیقی" else "کشف آهنگ", gatewayUrl = BuildConfig.CHAT_GATEWAY_URL, accessToken = chatAccessToken) }
                }
            }
        }
        if (showSocialAnalytics) {
            Dialog(onDismissRequest = { showSocialAnalytics = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("social") {
                        SocialAnalyticsDashboard(
                            onClose = { showSocialAnalytics = false },
                            onAskAi = { question -> showSocialAnalytics = false; pendingPaidFeature = "social_analytics"; prompt = question }
                        )
                    }
                }
            }
        }

        if (showFinance) {
            Dialog(onDismissRequest = { showFinance = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = SupraGlass.Night) {
                    ModuleScreenBackdrop("finance") {
                        FinanceDashboard(
                            entries = ledgerEntries,
                            onAdd = { amount, category, note, income -> ledgerStore.add(amount, category, note, income); ledgerEntries = ledgerStore.entries() },
                            onDelete = { id -> ledgerStore.delete(id); ledgerEntries = ledgerStore.entries() },
                            onClose = { showFinance = false }
                        )
                    }
                }
            }
        }

        if (showDigitalTwin) {
            Dialog(onDismissRequest = { showDigitalTwin = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = Color(0xFF101116)) {
                    DigitalTwinScreen(store = twinStore, onClose = { showDigitalTwin = false })
                }
            }
        }

        if (showDailyPulse) {
            Dialog(onDismissRequest = { showDailyPulse = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Surface(modifier = Modifier.fillMaxSize().safeDrawingPadding(), shape = RoundedCornerShape(0.dp), color = Color(0xFF07111F)) {
                    DailyPulseScreen(onClose = { showDailyPulse = false }, onSaved = { entry ->
                        twinStore.addInsight(TwinInsight(
                            title = "نبض روزانه ${entry.date}",
                            detail = "ورزش: ${entry.exercise ?: "ثبت نشده"}/5؛ وعده‌ها: ${entry.meals ?: "ثبت نشده"}؛ کار: ${entry.workHours ?: "ثبت نشده"} ساعت؛ طبیعت: ${entry.outdoors ?: "ثبت نشده"}/5؛ ارتباط: ${entry.social ?: "ثبت نشده"}/5؛ استراحت: ${entry.rest ?: "ثبت نشده"}/5؛ حال‌وهوا: ${entry.mood ?: "ثبت نشده"}/5؛ رضایت روز: ${entry.satisfaction ?: "ثبت نشده"}/5؛ هنر: ${entry.art ?: "ثبت نشده"}/5؛ موسیقی: ${entry.musicMinutes ?: "ثبت نشده"} دقیقه",
                            category = "نبض روزانه", confidence = 100, source = "خوداظهاری روزانه"
                        ))
                    })
                }
            }
        }

        LaunchedEffect(showMemory) {
            if (showMemory) {
                cloudMemoryLoading = true
                cloudMemoryStatus = ""
                val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                if (token.isNotBlank()) {
                    val profile = runCatching { cloudMemoryClient.getProfile(BuildConfig.CHAT_GATEWAY_URL, token) }.getOrNull()
                    if (profile != null) {
                        cloudMemorySyncEnabled = profile.memorySyncEnabled
                        dataStore.setMemorySyncEnabled(profile.memorySyncEnabled)
                    }
                    val items = runCatching { cloudMemoryClient.listMemories(BuildConfig.CHAT_GATEWAY_URL, token) }
                    items.onSuccess { cloudMemoryItems = it }
                        .onFailure { cloudMemoryStatus = "حافظه ابری هنوز در دسترس نیست؛ اطلاعات محلی حفظ شده‌اند." }
                } else {
                    cloudMemoryStatus = "برای دیدن حافظه ابری وارد حساب شو."
                }
                cloudMemoryLoading = false
            }
        }

        if (showMemory) {
            AlertDialog(
                onDismissRequest = { showMemory = false },
                containerColor = Panel,
                title = { Text(appText("حافظه ایما", isEnglish), color = Gold) },
                text = {
                    Column(
                        Modifier.fillMaxWidth().heightIn(max = 440.dp).verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("حافظه محلی روی همین گوشی می‌ماند؛ حافظه حساب با ورود به دستگاه‌های دیگر همگام می‌شود.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("همگام‌سازی حافظه ابری", color = Color.White, fontWeight = FontWeight.SemiBold)
                                Text(if (cloudMemorySyncEnabled) "فعال · متصل به حساب کاربری" else "خاموش · فقط حافظه محلی", color = Muted, style = MaterialTheme.typography.labelSmall)
                            }
                            Switch(
                                checked = cloudMemorySyncEnabled,
                                onCheckedChange = { enabled ->
                                    cloudMemorySyncEnabled = enabled
                                    dataStore.setMemorySyncEnabled(enabled)
                                    scope.launch {
                                        val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                                        if (token.isNotBlank()) {
                                            val profile = runCatching { cloudMemoryClient.getProfile(BuildConfig.CHAT_GATEWAY_URL, token) }.getOrNull()
                                            if (profile != null) {
                                                runCatching {
                                                    cloudMemoryClient.saveProfile(
                                                        BuildConfig.CHAT_GATEWAY_URL, token,
                                                        profile.displayName, profile.preferences, enabled
                                                    )
                                                }.onFailure { cloudMemoryStatus = "تنظیم همگام‌سازی در سرور ذخیره نشد." }
                                            }
                                        }
                                    }
                                }
                            )
                        }
                        if (cloudMemoryLoading) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Gold)
                        if (cloudMemoryStatus.isNotBlank()) Text(cloudMemoryStatus, color = Color(0xFFFFD28A), style = MaterialTheme.typography.labelSmall)
                        OutlinedTextField(value = memoryDraft, onValueChange = { memoryDraft = it }, modifier = Modifier.fillMaxWidth(), placeholder = { Text(appText("مثلاً ترجیح می‌دهم پاسخ‌ها فارسی باشند", isEnglish)) })
                        Text("حافظه‌های این گوشی", color = Gold, fontWeight = FontWeight.Bold)
                        if (memories.isEmpty()) Text("هنوز نکته محلی ذخیره نشده است.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        memories.forEach { item ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(item, modifier = Modifier.weight(1f), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                TextButton(onClick = {
                                    dataStore.deleteMemory(item)
                                    memories = dataStore.memories()
                                    val cloudItem = cloudMemoryItems.firstOrNull { it.content == item }
                                    if (cloudItem != null) scope.launch {
                                        val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                                        if (token.isNotBlank()) runCatching { cloudMemoryClient.deleteMemory(BuildConfig.CHAT_GATEWAY_URL, token, cloudItem.id) }
                                        cloudMemoryItems = cloudMemoryItems.filterNot { it.id == cloudItem.id }
                                    }
                                }) { Text("حذف", color = Color(0xFFFF8B80)) }
                            }
                        }
                        Text("حافظه‌های حساب", color = Gold, fontWeight = FontWeight.Bold)
                        if (cloudMemoryItems.isEmpty()) Text("حافظه ابری ثبت‌شده‌ای نمایش داده نمی‌شود.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        cloudMemoryItems.forEach { item ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(item.content, color = Color.White, style = MaterialTheme.typography.bodySmall)
                                    Text(item.type, color = Muted, style = MaterialTheme.typography.labelSmall)
                                }
                                TextButton(onClick = {
                                    scope.launch {
                                        val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                                        if (token.isNotBlank()) {
                                            runCatching { cloudMemoryClient.deleteMemory(BuildConfig.CHAT_GATEWAY_URL, token, item.id) }
                                                .onSuccess { cloudMemoryItems = cloudMemoryItems.filterNot { it.id == item.id } }
                                                .onFailure { cloudMemoryStatus = "حذف حافظه ابری ناموفق بود." }
                                        }
                                    }
                                }) { Text("حذف", color = Color(0xFFFF8B80)) }
                            }
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        if (memoryDraft.isNotBlank()) {
                            val note = memoryDraft.trim()
                            dataStore.addMemory(note)
                            memories = dataStore.memories()
                            memoryDraft = ""
                            if (cloudMemorySyncEnabled) scope.launch {
                                val token = runCatching { chatAccessTokenProvider() }.getOrDefault("")
                                if (token.isNotBlank()) {
                                    runCatching { cloudMemoryClient.saveMemory(BuildConfig.CHAT_GATEWAY_URL, token, note) }
                                        .onSuccess { cloudMemoryItems = (cloudMemoryItems + it).distinctBy { item -> item.id } }
                                        .onFailure { cloudMemoryStatus = "نکته روی گوشی ذخیره شد؛ همگام‌سازی ابری ناموفق بود." }
                                }
                            }
                        }
                    }) { Text(appText("ذخیره نکته", isEnglish), color = Gold) }
                },
                dismissButton = { TextButton(onClick = { showMemory = false }) { Text(appText("بستن", isEnglish), color = Muted) } }
            )
        }

        if (showAlbum) {
            AlertDialog(
                onDismissRequest = { showAlbum = false },
                containerColor = Panel,
                title = { Text(appText("گالری رسانه‌های من", isEnglish), color = Gold) },
                text = {
                    Column(
                        Modifier.fillMaxWidth().heightIn(max = 480.dp).verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("تصاویر", color = Gold, fontWeight = FontWeight.SemiBold)
                        if (albumImages.isEmpty()) Text("هنوز تصویری ساخته نشده است.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        albumImages.chunked(2).forEach { pair ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                pair.forEach { item ->
                                    val bitmap = remember(item.file.absolutePath) { BitmapFactory.decodeFile(item.file.absolutePath)?.asImageBitmap() }
                                    Card(Modifier.weight(1f), colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass)) {
                                        Column {
                                            bitmap?.let { Image(bitmap = it, contentDescription = item.prompt, modifier = Modifier.fillMaxWidth().height(112.dp), contentScale = ContentScale.Crop) }
                                            Text(item.prompt, color = Color.White, maxLines = 2, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(6.dp))
                                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                                                TextButton(onClick = { pendingImageDownloadFile = item.file; imageDownloadLauncher.launch("EMA-Image-${item.createdAt}.jpg") }) {
                                                    Icon(Icons.Default.Download, null); Text("دانلود")
                                                }
                                                TextButton(onClick = { dataStore.deleteImage(item); albumImages = dataStore.images() }) { Text("حذف", color = Color(0xFFFF8B80)) }
                                            }
                                        }
                                    }
                                }
                                if (pair.size == 1) Spacer(Modifier.weight(1f))
                            }
                        }
                        HorizontalDivider(color = Color(0x334F6B8C))
                        Text("ویدیوها", color = Gold, fontWeight = FontWeight.SemiBold)
                        if (albumVideos.isEmpty()) Text("ویدیوهای ساخته‌شده بعد از تولید اینجا ذخیره می‌شوند.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        albumVideos.forEach { item ->
                            Card(colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass)) {
                                Column(Modifier.fillMaxWidth().padding(8.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    InlineVideoPlayer(item.file.absolutePath, Modifier.fillMaxWidth().height(190.dp))
                                    Text(item.model, color = SupraGlass.Ice, style = MaterialTheme.typography.labelSmall)
                                    Text(item.prompt, color = Color.White, maxLines = 2, style = MaterialTheme.typography.bodySmall)
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        TextButton(onClick = { pendingVideoDownloadFile = item.file; videoDownloadLauncher.launch("EMA-Video-${item.createdAt}.mp4") }) {
                                            Icon(Icons.Default.Download, null); Text("دانلود ویدیو")
                                        }
                                        TextButton(onClick = { dataStore.deleteVideo(item); albumVideos = dataStore.videos() }) { Text("حذف از گالری", color = Color(0xFFFF8B80)) }
                                    }
                                }
                            }
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { showAlbum = false }) { Text(appText("بستن", isEnglish), color = Gold) } }
            )
        }

        if (showUpdateNotice && updateNoticeLines.isNotEmpty()) {
            AlertDialog(
                onDismissRequest = { showUpdateNotice = false },
                containerColor = Panel,
                title = { Text(if (isEnglish) "What's new in EMA" else "خبرهای تازهٔ ایما", color = Gold, fontWeight = FontWeight.Bold) },
                text = {
                    Column(
                        Modifier.fillMaxWidth().heightIn(max = 300.dp).verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        updateNoticeLines.forEach { line ->
                            Text(line, color = Color.White, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = { showUpdateNotice = false }) {
                        Text(if (isEnglish) "Got it" else "متوجه شدم", color = Gold)
                    }
                }
            )
        }

        if (showConversationManager) {
            val visibleThreads = remember(conversationStore, conversationSearch, showArchivedConversations, conversationRefresh) {
                conversationStore.search(conversationSearch, showArchivedConversations)
            }
            AlertDialog(
                onDismissRequest = { showConversationManager = false },
                containerColor = Panel,
                title = { Text(appText("گفت‌وگوهای من", isEnglish), color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        if (conversationCloudSyncStatus.isNotBlank()) {
                            Text(conversationCloudSyncStatus, color = if (conversationCloudReady) Color(0xFF8FE2B1) else Muted, style = MaterialTheme.typography.labelSmall)
                        }
                        OutlinedTextField(
                            value = conversationSearch,
                            onValueChange = { conversationSearch = it },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            placeholder = { Text(appText("جست‌وجو در عنوان و متن گفتگوها", isEnglish)) }
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Button(
                                onClick = { createNewChat() },
                                colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Ink)
                            ) { Text(appText("＋ گفت‌وگوی تازه", isEnglish)) }
                            TextButton(
                                onClick = { showArchivedConversations = !showArchivedConversations; conversationRefresh++ },
                                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                modifier = Modifier.height(30.dp)
                            ) {
                                Text(if (showArchivedConversations) "نمایش فعال‌ها" else "بایگانی‌شده‌ها", color = Gold, fontSize = 11.sp)
                            }
                        }
                        if (visibleThreads.isEmpty()) {
                            Text(appText("گفت‌وگویی پیدا نشد.", isEnglish), color = Muted)
                        } else {
                            LazyColumn(
                                modifier = Modifier.heightIn(max = 360.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                items(visibleThreads, key = { it.id }) { thread ->
                                    Card(colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass)) {
                                        Column(Modifier.fillMaxWidth().padding(horizontal = 7.dp, vertical = 5.dp), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                            Text(thread.title, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1)
                                            val preview = thread.messages.lastOrNull { !it.fromUser }?.text
                                                ?: thread.messages.lastOrNull()?.text.orEmpty()
                                            Text(preview.replace(Regex("\\s+"), " "), color = Muted, fontSize = 10.sp, maxLines = 1)
                                            Text(thread.messages.size.toString() + " پیام" + if (thread.id == activeConversationId) " • گفت‌وگوی فعلی" else "", color = Muted, fontSize = 9.sp)
                                            Row(horizontalArrangement = Arrangement.spacedBy(1.dp), verticalAlignment = Alignment.CenterVertically) {
                                                if (thread.archivedAt == null) {
                                                    TextButton(onClick = {
                                                        conversationStore.switchTo(thread.id)
                                                        activeConversationId = thread.id
                                                        selectedChatProvider = "auto"
                                                        model = store.model()
                                                        context.getSharedPreferences("ema_provider_preferences", Context.MODE_PRIVATE)
                                                            .edit().putString("chat_provider", "auto").apply()
                                                        showConversationManager = false
                                                        conversationReload++
                                                        conversationRefresh++
                                                        pendingAssistantAction = null
                                                    }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp), modifier = Modifier.height(28.dp)) { Text(appText("بازکردن", isEnglish), color = Gold, fontSize = 11.sp) }
                                                    TextButton(onClick = {
                                                        renameConversationId = thread.id
                                                        renameConversationDraft = thread.title
                                                    }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp), modifier = Modifier.height(28.dp)) { Text(appText("تغییر نام", isEnglish), color = Color.White, fontSize = 11.sp) }
                                                    TextButton(onClick = {
                                                        conversationStore.archive(thread.id, true)
                                                        activeConversationId = conversationStore.activeId()
                                                        conversationRefresh++
                                                        scope.launch {
                                                            runCatching { syncConversationToCloud(thread.id) }
                                                                .onFailure { conversationCloudSyncStatus = "بایگانی روی گوشی انجام شد؛ همگام‌سازی ابری ناموفق بود." }
                                                        }
                                                    }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp), modifier = Modifier.height(28.dp)) { Text(appText("بایگانی", isEnglish), color = Muted, fontSize = 11.sp) }
                                                } else {
                                                    TextButton(onClick = {
                                                        conversationStore.archive(thread.id, false)
                                                        conversationRefresh++
                                                        scope.launch {
                                                            runCatching { syncConversationToCloud(thread.id) }
                                                                .onFailure { conversationCloudSyncStatus = "بازگردانی روی گوشی انجام شد؛ همگام‌سازی ابری ناموفق بود." }
                                                        }
                                                    }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp), modifier = Modifier.height(28.dp)) { Text(appText("بازگردانی", isEnglish), color = Gold, fontSize = 11.sp) }
                                                }
                                                IconButton(
                                                    onClick = {
                                                        if (chatUserId.isNotBlank() && !conversationCloudReady) {
                                                            conversationCloudSyncStatus = "تا پایان همگام‌سازی، حذف گفت‌وگو را کمی صبر کن."
                                                        } else {
                                                            deleteConversationTarget = thread
                                                        }
                                                    },
                                                    modifier = Modifier.size(30.dp)
                                                ) {
                                                    Icon(Icons.Default.Delete, contentDescription = appText("حذف", isEnglish), tint = Color(0xFFFF8B80), modifier = Modifier.size(18.dp))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { showConversationManager = false }) { Text(appText("بستن", isEnglish), color = Gold) } }
            )
        }

        deleteConversationTarget?.let { target ->
            AlertDialog(
                onDismissRequest = { deleteConversationTarget = null },
                containerColor = Panel,
                title = { Text(appText("حذف گفت‌وگو", isEnglish), color = Gold) },
                text = { Text(if (isEnglish) "Delete conversation “${target.title}” and its history permanently?" else "گفت‌وگوی «${target.title}» و تاریخچهٔ آن برای همیشه حذف شود؟", color = Color.White) },
                confirmButton = {
                    TextButton(onClick = {
                        conversationStore.delete(target.id)
                        if (target.id == activeConversationId) activeConversationId = conversationStore.activeId()
                        conversationRefresh++
                        scope.launch {
                            runCatching { deleteConversationFromCloud(target.id) }
                                .onFailure { conversationCloudSyncStatus = "حذف روی گوشی انجام شد؛ حذف نسخهٔ ابری ناموفق بود." }
                        }
                        deleteConversationTarget = null
                    }) { Text(appText("حذف", isEnglish), color = Color(0xFFFF8B80)) }
                },
                dismissButton = { TextButton(onClick = { deleteConversationTarget = null }) { Text(appText("انصراف", isEnglish), color = Muted) } }
            )
        }

        if (renameConversationId != null) {
            AlertDialog(
                onDismissRequest = { renameConversationId = null },
                containerColor = Panel,
                title = { Text(appText("تغییر نام گفت‌وگو", isEnglish), color = Gold) },
                text = {
                    OutlinedTextField(
                        value = renameConversationDraft,
                        onValueChange = { renameConversationDraft = it },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                },
                confirmButton = {
                    TextButton(onClick = {
                        renameConversationId?.let { id ->
                            conversationStore.rename(id, renameConversationDraft)
                            scope.launch {
                                runCatching { syncConversationToCloud(id) }
                                    .onFailure { conversationCloudSyncStatus = "تغییر نام روی گوشی انجام شد؛ همگام‌سازی ابری ناموفق بود." }
                            }
                        }
                        renameConversationId = null
                        conversationRefresh++
                    }) { Text(appText("ذخیره", isEnglish), color = Gold) }
                },
                dismissButton = { TextButton(onClick = { renameConversationId = null }) { Text(appText("انصراف", isEnglish), color = Muted) } }
            )
        }

        pendingApiConfig?.let { config ->
            AlertDialog(
                onDismissRequest = { pendingApiConfig = null },
                containerColor = Panel,
                title = { Text(appText("تنظیم خودکار API", isEnglish), color = Gold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(appText("اطلاعات اتصال شناسایی شد. قبل از ذخیره مرور کن:", isEnglish), color = Color.White)
                        Text((if (isEnglish) "Server address: " else "آدرس سرور: ") + config.baseUrl, color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall)
                        Text(appText("کلید API: شناسایی شد •••••••• (نمایش داده نمی‌شود)", isEnglish), color = SupraGlass.Ice, style = MaterialTheme.typography.bodySmall)
                        config.chatModel?.let { Text(appText("مدل چت: $it", isEnglish), color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall) }
                        config.imageModel?.let { Text(appText("مدل تصویر: $it", isEnglish), color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall) }
                        config.videoModel?.let { Text(appText("مدل ویدیو: $it", isEnglish), color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall) }
                        config.speechModel?.let { Text(appText("مدل گفتار: $it", isEnglish), color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall) }
                        Text(appText("کلید به‌صورت رمزگذاری‌شده روی گوشی ذخیره می‌شود و متن حاوی آن وارد تاریخچه چت یا درخواست مدل نمی‌شود.", isEnglish), color = SupraGlass.Ice, style = MaterialTheme.typography.bodySmall)
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        val selected = pendingApiConfig ?: return@TextButton
                        store.save(selected.baseUrl, selected.chatModel ?: model, selected.apiKey)
                        baseUrl = selected.baseUrl
                        apiKey = selected.apiKey
                        selected.chatModel?.let { model = it }
                        selected.imageModel?.let { imageModel = it; store.saveImageModel(it) }
                        selected.videoModel?.let { store.saveModelFor("video", it) }
                        selected.speechModel?.let { store.saveModelFor("audio_tts", it) }
                        selected.chatModel?.let { store.saveModelFor("chat", it) }
                        providerTestStatus = if (isEnglish) "Provider settings were saved on this device. Secure chat still requires the EMA server gateway." else "تنظیمات سرویس روی گوشی ذخیره شد؛ چت امن همچنان به درگاه سرور ایما نیاز دارد."
                        pendingApiConfig = null
                    }) { Text(appText("ذخیره امن تنظیمات", isEnglish), color = Gold) }
                },
                dismissButton = {
                    TextButton(onClick = { pendingApiConfig = null }) { Text(appText("لغو", isEnglish), color = Muted) }
                }
            )
        }

        if (showSettings) {
            AlertDialog(
                onDismissRequest = { showSettings = false },
                containerColor = Panel,
                title = { Text(appText("تنظیمات اتصال", isEnglish), color = Gold) },
                text = {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 560.dp)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(if (isEnglish) "App language" else "زبان برنامه", color = Gold, fontWeight = FontWeight.SemiBold)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(selected = appLanguage == "fa", onClick = {
                                appLanguage = "fa"
                                context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE).edit().putString("app_language", "fa").putBoolean("language_selected", true).apply()
                            }, label = { Text("فارسی") })
                            FilterChip(selected = appLanguage == "en", onClick = {
                                appLanguage = "en"
                                context.getSharedPreferences("naeem_app_state", Context.MODE_PRIVATE).edit().putString("app_language", "en").putBoolean("language_selected", true).apply()
                            }, label = { Text("English") })
                        }
                        Divider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 5.dp))
                        Text(if (isEnglish) "Response voice" else "صدای پاسخ‌گو", color = Gold, fontWeight = FontWeight.SemiBold)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            FilterChip(
                                selected = responseVoiceMode == "paid",
                                onClick = {
                                    responseVoiceMode = "paid"
                                    context.getSharedPreferences("ema_voice_preferences", Context.MODE_PRIVATE)
                                        .edit().putString("response_voice_mode", "paid").apply()
                                },
                                label = { Text(if (isEnglish) "EMA voice" else "صدای روان ایما") }
                            )
                            FilterChip(
                                selected = responseVoiceMode == "free",
                                onClick = {
                                    responseVoiceMode = "free"
                                    context.getSharedPreferences("ema_voice_preferences", Context.MODE_PRIVATE)
                                        .edit().putString("response_voice_mode", "free").apply()
                                },
                                label = { Text(if (isEnglish) "Phone voice" else "صدای گوشی") }
                            )
                        }
                        Text(if (isEnglish) "Voice type" else "نوع صدا", color = Gold, fontWeight = FontWeight.SemiBold)
                        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                            listOf(
                                "Aoede" to (if (isEnglish) "Female voice" else "صدای زنانه"),
                                "Charon" to (if (isEnglish) "Male voice" else "صدای مردانه"),
                                "Orus" to (if (isEnglish) "Deeper, mature voice" else "صدای بم‌تر و پخته‌تر")
                            ).forEach { (voiceId, label) ->
                                FilterChip(
                                    selected = responseVoiceId == voiceId,
                                    onClick = {
                                        responseVoiceId = voiceId
                                        context.getSharedPreferences("ema_voice_preferences", Context.MODE_PRIVATE)
                                            .edit().putString("response_voice_id", voiceId).apply()
                                    },
                                    label = { Text(label) }
                                )
                            }
                        }
                        Divider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 5.dp))
                        Text(if (isEnglish) "EMA account" else "حساب کاربری ایما", color = Gold, fontWeight = FontWeight.SemiBold)
                        if (userEmail.isBlank()) {
                            Text(if (isEnglish) "You are using EMA as a guest. Available tools remain accessible without email verification. Sign in only for purchases, wallet top-ups, and account features." else "در حال استفاده از ایما به‌صورت میهمان هستی. بدون تأیید ایمیل می‌توانی از ابزارهای در دسترس استفاده کنی. فقط برای خرید، شارژ کیف پول و امکانات حساب وارد شو.", color = Muted, style = MaterialTheme.typography.bodySmall)
                            OutlinedButton(onClick = { showSettings = false; onRequestLogin() }, modifier = Modifier.fillMaxWidth()) {
                                Icon(Icons.Default.Login, contentDescription = null)
                                Spacer(Modifier.width(8.dp))
                                Text(if (isEnglish) "Sign in / Create account" else "ورود یا ساخت حساب")
                            }
                        } else {
                            Text(if (isEnglish) "Signed in as $userEmail" else "واردشده با $userEmail", color = Muted, style = MaterialTheme.typography.bodySmall)
                        }
                        OutlinedButton(
                            onClick = {
                                showSettings = false
                                if (chatAccessToken.isBlank()) onRequestLogin() else showSupport = true
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.SupportAgent, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (isEnglish) "Contact support / Tickets" else "تماس با پشتیبانی و ثبت تیکت")
                        }
                        OutlinedButton(
                            onClick = {
                                showSettings = false
                                if (chatAccessToken.isBlank()) onRequestLogin() else showEvolution = true
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFD8B77A)),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFD8B77A))
                        ) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (isEnglish) "EMA Evolution · Daily Intelligence" else "مغز تکامل ایما · گزارش روزانه")
                        }
                        OutlinedButton(
                            onClick = {
                                showSettings = false
                                if (chatAccessToken.isBlank()) onRequestLogin() else showWorkspace = true
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF63E6A5)),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF63E6A5))
                        ) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (isEnglish) "EMA Agent · Tasks" else "ایجنت هوشمند EMA · مأموریت‌ها")
                        }
                        Divider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 5.dp))
                        Divider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 5.dp))
                        Text(appText("پشتیبان‌گیری و بازیابی", isEnglish), color = Gold, fontWeight = FontWeight.SemiBold)
                        Text(if (isEnglish) "Creates an encrypted backup of finance, workouts, trips, memory, conversations, and the image album. Keep the password safe; recovery is impossible without it." else "از اطلاعات مالی، تمرین‌ها، سفرها، حافظه، گفتگوها و آلبوم تصویر، یک فایل رمزگذاری‌شده می‌سازد. رمز را در جای امن نگه دار؛ بدون آن بازیابی ممکن نیست.", color = Muted, style = MaterialTheme.typography.bodySmall)
                        OutlinedTextField(
                            value = backupPassphrase,
                            onValueChange = { backupPassphrase = it },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            label = { Text(appText("رمز پشتیبان (حداقل ۸ نویسه)", isEnglish)) },
                            visualTransformation = PasswordVisualTransformation()
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { backupExportLauncher.launch("EMA-Backup.json") },
                                enabled = backupPassphrase.length >= 8,
                                modifier = Modifier.weight(1f)
                            ) { Text(appText("خروجی گرفتن", isEnglish), color = Gold) }
                            OutlinedButton(
                                onClick = { backupImportLauncher.launch(arrayOf("application/json", "text/json")) },
                                enabled = backupPassphrase.length >= 8,
                                modifier = Modifier.weight(1f)
                            ) { Text(appText("بازیابی", isEnglish), color = Gold) }
                        }
                        if (backupStatus.isNotBlank()) Text(backupStatus, color = if (backupStatus.contains("موفق")) Color(0xFFD4D9E0) else Color(0xFFFFB2A8), style = MaterialTheme.typography.bodySmall)

                        Divider(color = SupraGlass.Edge, modifier = Modifier.padding(vertical = 8.dp))
                        Text(
                            if (isEnglish) "ABOUT EMA" else "دربارهٔ ایما",
                            color = Gold,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                        Text(
                            if (isEnglish) "Installed app version: ${BuildConfig.VERSION_NAME}  •  Build: ${BuildConfig.VERSION_CODE}"
                            else "نسخهٔ نصب‌شده روی این گوشی: ${BuildConfig.VERSION_NAME}  •  کد ساخت: ${BuildConfig.VERSION_CODE}",
                            color = Color(0xFFD8C39A),
                            fontWeight = FontWeight.SemiBold,
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Text(
                            if (isEnglish) "Package: ${BuildConfig.APPLICATION_ID}"
                            else "شناسهٔ برنامه: ${BuildConfig.APPLICATION_ID}",
                            color = Muted,
                            style = MaterialTheme.typography.labelSmall
                        )
                        OutlinedButton(
                            onClick = { showBuildDetails = !showBuildDetails },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Info, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (isEnglish) "Detailed build information" else "اطلاعات دقیق نسخه و ساخت")
                            Spacer(Modifier.weight(1f))
                            Icon(if (showBuildDetails) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null)
                        }
                        if (showBuildDetails) {
                            val apkPath = context.applicationInfo.sourceDir
                            val apkFile = File(apkPath)
                            val apkBytes = runCatching { apkFile.length() }.getOrDefault(0L)
                            val apkSha256 = runCatching {
                                val digest = java.security.MessageDigest.getInstance("SHA-256")
                                apkFile.inputStream().use { input ->
                                    val buffer = ByteArray(1024 * 1024)
                                    while (true) {
                                        val count = input.read(buffer)
                                        if (count <= 0) break
                                        digest.update(buffer, 0, count)
                                    }
                                }
                                digest.digest().joinToString("") { "%02x".format(it) }
                            }.getOrDefault("unavailable")
                            val apkEntries = runCatching {
                                java.util.zip.ZipFile(apkPath).use { zip ->
                                    val entries = zip.entries()
                                    val names = mutableListOf<String>()
                                    var dex = 0
                                    while (entries.hasMoreElements()) {
                                        val name = entries.nextElement().name
                                        if (name.matches(Regex("classes(\\d+)?\\.dex"))) dex++
                                        if (name.startsWith("lib/")) {
                                            val abi = name.split("/").getOrNull(1)
                                            if (!abi.isNullOrBlank() && abi != "lib") names.add(abi)
                                        }
                                    }
                                    dex.toString() to names.distinct().sorted().joinToString(", ").ifBlank { "none" }
                                }
                            }.getOrElse { "unknown" to "unknown" }
                            val detailsText = listOf(
                                "Product: EMA",
                                "Version name: ${BuildConfig.VERSION_NAME}",
                                "Version code: ${BuildConfig.VERSION_CODE}",
                                "Package ID: ${BuildConfig.APPLICATION_ID}",
                                "Build run: ${BuildConfig.BUILD_RUN_NUMBER}",
                                "GitHub run ID: ${BuildConfig.BUILD_RUN_ID}",
                                "Git branch: ${BuildConfig.BUILD_BRANCH}",
                                "Git commit: ${BuildConfig.BUILD_COMMIT}",
                                "Build time (UTC): ${BuildConfig.BUILD_TIME_UTC}",
                                "Gradle: ${BuildConfig.GRADLE_VERSION_INFO}",
                                "Android Gradle Plugin: ${BuildConfig.ANDROID_GRADLE_PLUGIN_INFO}",
                                "Kotlin compiler: ${BuildConfig.KOTLIN_COMPILER_INFO}",
                                "KSP: ${BuildConfig.KSP_VERSION_INFO}",
                                "Java target: ${BuildConfig.JAVA_TARGET_INFO}",
                                "Kotlin JVM target: ${BuildConfig.KOTLIN_TARGET_INFO}",
                                "Compile SDK: ${BuildConfig.COMPILE_SDK_INFO}",
                                "Target SDK: ${BuildConfig.TARGET_SDK_INFO}",
                                "Minimum SDK: ${BuildConfig.MIN_SDK_INFO}",
                                "APK size (installed base APK): $apkBytes bytes",
                                "DEX files: ${apkEntries.first}",
                                "Native ABIs in installed APK: ${apkEntries.second}",
                                "Installed APK SHA-256: $apkSha256"
                            ).joinToString("\n")
                            SelectionContainer {
                                Text(detailsText, color = SupraGlass.Silver, style = MaterialTheme.typography.bodySmall)
                            }
                            OutlinedButton(
                                onClick = {
                                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("EMA build information", detailsText))
                                    Toast.makeText(context, if (isEnglish) "Build information copied" else "اطلاعات نسخه کپی شد", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = null)
                                Spacer(Modifier.width(8.dp))
                                Text(if (isEnglish) "Copy all version information" else "کپی همه اطلاعات نسخه")
                            }
                        }
                        Text(
                            if (isEnglish) "EMA is a Persian-first personal AI workspace designed to bring everyday information and tools into one connected environment. You can chat with the assistant, use voice input and spoken responses, explore research, create and organize images, and work with dedicated spaces for memory, personal knowledge, finance, health and nutrition, fitness, planning, journaling, travel, entertainment, music, and other creative tools. Depending on the services enabled for your account, EMA can also connect to media generation, product analysis, social discovery, and other specialist workflows. Your settings and some personal records are stored on this device; account-based features and cloud services require an internet connection and a valid EMA session. Features that use the microphone, camera, files, location, notifications, or paid services require the relevant Android permission, provider availability, and—in paid cases—your confirmation. Availability may vary by device, region, account, and connected provider."
                            else "ایما یک فضای هوشمند شخصی با تمرکز بر زبان فارسی است که برای کنار هم قرار دادن دستیار هوش مصنوعی، اطلاعات روزمره و ابزارهای کاربردی طراحی شده است. در ایما می‌توانی گفت‌وگوی متنی داشته باشی، از ورودی صوتی و پاسخ گفتاری استفاده کنی، پژوهش و جست‌وجو انجام بدهی، تصویر بسازی و آثار را در آلبوم نگه‌داری کنی و از فضاهای تخصصی حافظه و شناخت شخصی، امور مالی، سلامت و تغذیه، ورزش، برنامه‌ریزی، دفتر روزانه، سفر، سرگرمی، موسیقی و ابزارهای خلاقانه استفاده کنی. با توجه به سرویس‌های فعال حساب، برخی امکانات تخصصی مانند تولید رسانه، تحلیل محصول و شبکه‌سازی اجتماعی نیز در دسترس قرار می‌گیرند. تنظیمات و بخشی از اطلاعات شخصی روی همین گوشی نگه‌داری می‌شوند؛ امکانات وابسته به حساب و سرویس‌های ابری به اینترنت و نشست معتبر ایما نیاز دارند. قابلیت‌هایی که از میکروفون، دوربین، فایل‌ها، مکان، اعلان‌ها یا سرویس‌های پولی استفاده می‌کنند، به مجوز مربوط در اندروید، فعال بودن ارائه‌دهنده و در موارد پولی به تأیید خودت نیاز دارند. دسترسی به امکانات ممکن است با توجه به گوشی، منطقه، حساب کاربری و سرویس متصل متفاوت باشد.",
                            color = Muted,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        store.save(baseUrl.trim(), model.trim(), apiKey.trim())
                        store.saveImageModel(imageModel)
                        store.saveModelFor("chat", model)
                        store.saveModelFor("image", imageModel)
                        showSettings = false
                    }) { Text(appText("ذخیره", isEnglish), color = Gold) }
                },
                dismissButton = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (userEmail.isNotBlank()) TextButton(onClick = { showSettings = false; onSignOut() }) { Text(appText("خروج از حساب", isEnglish), color = Color(0xFFFFA6A0)) }
                        TextButton(onClick = { showSettings = false }) { Text(appText("انصراف", isEnglish)) }
                    }
                }
            )
        }
    }
}

@Composable
private fun ThinkingOrb(
    diameter: androidx.compose.ui.unit.Dp = 106.dp,
    active: Boolean = true,
    onClick: (() -> Unit)? = null,
    energy: Float = 0.08f,
    audioEnergy: Float = 0f,
    converge: Float = 0f,
    fullScreenScatter: Boolean = false,
    startArrival: Boolean = true
) {
    val context = LocalContext.current
    val energyNow by rememberUpdatedState(
        if (active) maxOf(energy, audioEnergy, converge).coerceIn(0f, 1f) else 0f
    )
    val orbWebView = remember(context) {
        android.webkit.WebView(context).apply {
            setBackgroundColor(android.graphics.Color.TRANSPARENT)
            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = false
            settings.allowFileAccess = true
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = android.view.View.OVER_SCROLL_NEVER
            webViewClient = object : android.webkit.WebViewClient() {
                override fun onPageFinished(view: android.webkit.WebView, url: String) {
                    view.evaluateJavascript(
                        "window.emaSetEnergy && window.emaSetEnergy(${energyNow});",
                        null
                    )
                }
            }
            setOnClickListener { onClick?.invoke() }
            loadUrl("file:///android_asset/ema_particle_orb.html")
        }
    }

    DisposableEffect(orbWebView) {
        onDispose {
            runCatching {
                orbWebView.stopLoading()
                orbWebView.loadUrl("about:blank")
                orbWebView.destroy()
            }
        }
    }

    val orbModifier = if (fullScreenScatter) {
        Modifier.fillMaxSize()
    } else {
        Modifier.width(diameter * (1f + audioEnergy.coerceIn(0f, 1f) * 0.38f))
            .height(diameter)
    }
    AndroidView(
        factory = { orbWebView },
        modifier = orbModifier,
        update = { view ->
            view.evaluateJavascript(
                "window.emaSetEnergy && window.emaSetEnergy(${energyNow});",
                null
            )
        }
    )
}

@Composable
private fun PostLoginOrbWelcome(
    selectedLanguage: String,
    onLanguageSelected: (String) -> Unit,
    onFinished: () -> Unit
) {
    val context = LocalContext.current
    // Keep the branded intro truly edge-to-edge: Android's white gesture/navigation
    // strip must not cover the bottom of the video.
    DisposableEffect(context) {
        val activity = context as? android.app.Activity
        val window = activity?.window
        val decor = window?.decorView
        val previousFlags = decor?.systemUiVisibility ?: 0
        val previousNavigationColor = window?.navigationBarColor
        val previousStatusColor = window?.statusBarColor
        if (window != null && decor != null) {
            window.navigationBarColor = android.graphics.Color.BLACK
            window.statusBarColor = android.graphics.Color.BLACK
            decor.systemUiVisibility = previousFlags or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                android.view.View.SYSTEM_UI_FLAG_FULLSCREEN or
                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        }
        onDispose {
            if (window != null && decor != null) {
                decor.systemUiVisibility = previousFlags
                if (previousNavigationColor != null) window.navigationBarColor = previousNavigationColor
                if (previousStatusColor != null) window.statusBarColor = previousStatusColor
            }
        }
    }
    val finishCallback by rememberUpdatedState(onFinished)
    val player = remember(context) {
        val exo = androidx.media3.exoplayer.ExoPlayer.Builder(context).build()
        // Keep the original video picture from frame one, but suppress the noisy air-like
        // opening of its soundtrack. Audio fades in after the first 2.2 seconds of playback.
        exo.volume = 0f
        exo.addListener(object : androidx.media3.common.Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) {
                    val audioHandler = Handler(Looper.getMainLooper())
                    audioHandler.postDelayed({
                        var step = 0
                        val fadeIn = object : Runnable {
                            override fun run() {
                                if (exo.playbackState == androidx.media3.common.Player.STATE_ENDED) return
                                step += 1
                                exo.volume = (step / 4f).coerceIn(0f, 1f)
                                if (step < 4) audioHandler.postDelayed(this, 100L)
                            }
                        }
                        fadeIn.run()
                    }, 2200L)
                    exo.removeListener(this)
                }
            }
        })
        exo.setAudioAttributes(androidx.media3.common.AudioAttributes.DEFAULT, true)
        exo.repeatMode = androidx.media3.common.Player.REPEAT_MODE_OFF
        exo.setMediaItem(androidx.media3.common.MediaItem.fromUri("asset:///preview60fps.mp4"))
        exo.prepare()
        exo.playWhenReady = true
        exo
    }
    var videoProgress by remember(player) { mutableFloatStateOf(0f) }
    var elapsedSeconds by remember(player) { mutableIntStateOf(0) }
    var totalSeconds by remember(player) { mutableIntStateOf(0) }
    val finishOnce = remember(player) { java.util.concurrent.atomic.AtomicBoolean(false) }
    val playerListener = remember(player) {
        object : androidx.media3.common.Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == androidx.media3.common.Player.STATE_ENDED &&
                    finishOnce.compareAndSet(false, true)
                ) finishCallback()
            }

            override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                if (finishOnce.compareAndSet(false, true)) finishCallback()
            }
        }
    }

    LaunchedEffect(player) {
        while (isActive) {
            val duration = player.duration
            if (duration > 0L && duration != androidx.media3.common.C.TIME_UNSET) {
                val position = player.currentPosition.coerceIn(0L, duration)
                videoProgress = (position.toFloat() / duration.toFloat()).coerceIn(0f, 1f)
                elapsedSeconds = (position / 1000L).toInt()
                totalSeconds = (duration / 1000L).toInt()
            }
            delay(50L)
        }
    }

    DisposableEffect(player, playerListener) {
        player.addListener(playerListener)
        onDispose {
            player.removeListener(playerListener)
            player.release()
        }
    }

    // Fade only the EMA mark in gradually over the existing intro video timeline.
    // The video playback and its original presentation remain untouched.
    val splashSeconds = (videoProgress.coerceIn(0f, 1f) * totalSeconds.coerceAtLeast(15)).coerceIn(0f, 15f)
    val logoAlpha = if (splashSeconds < 10f) 0f else ((splashSeconds - 10f) / 5f).coerceIn(0f, 1f)

    Box(Modifier.fillMaxSize()) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { viewContext ->
                androidx.media3.ui.PlayerView(viewContext).apply {
                    useController = false
                    // Fill the available screen area; zoom avoids letterbox bars on different aspect ratios.
                    resizeMode = androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                    setShutterBackgroundColor(android.graphics.Color.TRANSPARENT)
                    setBackgroundColor(android.graphics.Color.TRANSPARENT)
                    this.player = player
                }
            },
            update = { view -> if (view.player !== player) view.player = player }
        )

        // Move the existing in-app EMA mark to the center; only its opacity follows loading.
        Image(
            painter = painterResource(R.drawable.ic_brain_mark),
            contentDescription = "EMA",
            modifier = Modifier
                .align(Alignment.Center)
                .size(176.dp)
                .graphicsLayer { alpha = logoAlpha },
            contentScale = ContentScale.Fit
        )

        // Progress remains anchored at the bottom and follows the actual video timeline.
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 28.dp, vertical = 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    onClick = {
                        if (finishOnce.compareAndSet(false, true)) {
                            player.pause()
                            finishCallback()
                        }
                    },
                    color = Color.White.copy(alpha = 0.10f),
                    contentColor = Color.White,
                    shape = RoundedCornerShape(50.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.34f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 15.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(Icons.Default.Login, contentDescription = null, modifier = Modifier.size(14.dp))
                        Text(if (selectedLanguage == "en") "Enter EMA" else "ورود به ایما", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                listOf("fa" to "FA", "en" to "EN").forEach { (language, label) ->
                    val selected = selectedLanguage == language
                    Surface(
                        onClick = { onLanguageSelected(language) },
                        modifier = Modifier.size(34.dp),
                        shape = RoundedCornerShape(9.dp),
                        color = if (selected) SupraGlass.Ice.copy(alpha = 0.92f) else Color.White.copy(alpha = 0.10f),
                        contentColor = if (selected) Color(0xFF071426) else Color.White,
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            if (selected) SupraGlass.Ice else Color.White.copy(alpha = 0.42f)
                        )
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(label, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
                        }
                    }
                }
            }
            LinearProgressIndicator(
                progress = { videoProgress },
                modifier = Modifier.fillMaxWidth(0.78f).height(3.dp),
                color = Gold,
                trackColor = Color.White.copy(alpha = 0.24f)
            )
            Text(
                String.format(Locale.US, "%02d:%02d  /  %02d:%02d",
                    elapsedSeconds / 60, elapsedSeconds % 60,
                    totalSeconds / 60, totalSeconds % 60),
                color = Color.White.copy(alpha = 0.78f),
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}

private fun assistantActionPreview(action: AssistantAction): String {
    val p = action.parameters
    val amount = p["amount"]?.toLongOrNull()?.let { java.text.NumberFormat.getNumberInstance(java.util.Locale("fa", "IR")).format(it) + " تومان" }
    return when (action.module) {
        AssistantModule.FINANCE -> (if (action.operation == "add_income") "ثبت درآمد" else "ثبت هزینه") + ": " + (amount ?: "مبلغ نامشخص") + "، دسته: " + p["category"].orEmpty() + "، شرح: " + p["note"].orEmpty()
        AssistantModule.SPORTS -> "ثبت تمرین «" + p["title"].orEmpty() + "»" +
            (if ((p["minutes"]?.toIntOrNull() ?: 0) > 0) "؛ " + p["minutes"] + " دقیقه" else "؛ مدت تمرین اعلام نشده") +
            (if ((p["distance"]?.toDoubleOrNull() ?: 0.0) > 0.0) "، " + p["distance"] + " کیلومتر" else "")
        AssistantModule.HEALTH -> if (action.operation == "add_food") "ثبت غذا: " + p["food"].orEmpty() + "، " + p["grams"].orEmpty() + " گرم" else "نمایش دفتر سلامت"
        AssistantModule.TRAVEL -> "ثبت هزینهٔ سفر: " + (amount ?: "مبلغ نامشخص") + "، عنوان: " + p["title"].orEmpty() + "، پرداخت‌کننده: " + p["payer"].orEmpty()
        AssistantModule.MEMORY -> "ذخیره در حافظه: «" + p["note"].orEmpty() + "»"
        AssistantModule.JOURNAL -> if (action.operation == "add_entry") "ثبت در روزنگار: " + p["category"].orEmpty() + " — " + p["detail"].orEmpty() else "نمایش روزنگار: " + p["period"].orEmpty()
    }
}

private data class GuidedTourItem(val target: String, val title: String, val description: String)

private val guidedTourItems = listOf(
    GuidedTourItem(
        "شناخت دیجیتال",
        "درس اول: شناخت دیجیتال تو",
        "شناخت دیجیتال، تصویر زنده و خصوصی ایما از چیزهایی است که خودت درباره علایق، هدف‌ها، سلیقه‌ها، مهارت‌ها و تجربه‌هایت با او در میان می‌گذاری. لازم نیست فرم‌های طولانی پر کنی؛ کافی است طبیعی با ایما حرف بزنی یا پیام صوتی بفرستی. مثلاً بگویی به معماری ژاپنی علاقه داری، روی یک کسب‌وکار تازه کار می‌کنی یا پاسخ‌های کوتاه و مستقیم را ترجیح می‌دهی. ایما از این نشانه‌ها برای شناخت بهتر تو و ارائه پاسخ‌ها، برنامه‌ها و پیشنهادهای مرتبط‌تر استفاده می‌کند؛ نه برای قضاوت یا ساختن حدس‌های بی‌پایه. اتفاق‌های روزمره هم لزوماً به پروفایل دائمی اضافه نمی‌شوند. هر زمان بخواهی می‌توانی شناخت‌های ثبت‌شده را ببینی، اصلاح کنی یا پاک کنی؛ کنترل این تصویر دیجیتال همیشه دست خودت است."
    )
)

@Composable
private fun GuidedTourOverlay(step: Int, targetBounds: Rect, isEnglish: Boolean, onPrevious: () -> Unit, onNext: () -> Unit) {
    val index = step.coerceIn(guidedTourItems.indices)
    val item = guidedTourItems[index]
    val targetsEn = listOf("Digital DNA")
    val titlesEn = listOf("Lesson 1: How your Digital DNA grows")
    val descriptionsEn = listOf(
        "EMA’s Digital DNA is a private, evolving picture of the interests, goals, tastes, skills, and experience you choose to share. There is no long form to complete: simply talk naturally or send a voice message. You might say that you enjoy Japanese architecture, are building a new business, or prefer concise and direct answers. EMA uses these signals to make conversations, plans, ideas, and suggestions more relevant, without judging you or inventing unsupported assumptions. A one-time event does not automatically become part of your lasting profile. You stay in control: you can review, correct, or delete saved insights whenever you want."
    )
    val targetText = if (isEnglish) targetsEn[index] else item.target
    val titleText = if (isEnglish) titlesEn[index] else item.title
    val descriptionText = if (isEnglish) descriptionsEn[index] else item.description
    CompositionLocalProvider(LocalLayoutDirection provides if (isEnglish) LayoutDirection.Ltr else LayoutDirection.Rtl) {
        Dialog(onDismissRequest = {}, properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = false, dismissOnClickOutside = false)) {
            Box(Modifier.fillMaxSize()) {
                Canvas(Modifier.fillMaxSize().graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }) {
                    drawRect(Color(0x66070B12))
                    if (targetBounds != Rect.Zero) {
                        val pad = 9.dp.toPx()
                        val left = targetBounds.left - pad
                        val top = (targetBounds.top - pad - 22.dp.toPx()).coerceAtLeast(0f)
                        val width = targetBounds.width + pad * 2
                        val height = targetBounds.height + pad * 2
                        drawRoundRect(Color.Transparent, Offset(left, top), androidx.compose.ui.geometry.Size(width, height), androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()), blendMode = BlendMode.Clear)
                        drawRoundRect(SupraGlass.Blue, Offset(left, top), androidx.compose.ui.geometry.Size(width, height), androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()), style = Stroke(2.dp.toPx()))
                    }
                }
                Card(Modifier.align(Alignment.Center).fillMaxWidth().widthIn(max = 480.dp).padding(horizontal = 18.dp).heightIn(max = 560.dp), shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = SupraGlass.Navy), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF66758D).copy(alpha = 0.65f))) {
                    Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(if (isEnglish) "EMA guide · Digital DNA first" else "آموزش ایما · شناخت دیجیتال", color = SupraGlass.Silver, fontWeight = FontWeight.Bold)
                            Text(if (isEnglish) "Lesson ${index + 1} of ${guidedTourItems.size}" else "درس ${index + 1} از ${guidedTourItems.size}", color = Color(0xFF9EACC0), style = MaterialTheme.typography.labelMedium)
                        }
                        LinearProgressIndicator(progress = { (index + 1).toFloat() / guidedTourItems.size }, modifier = Modifier.fillMaxWidth().height(3.dp), color = Color(0xFF9CB9F4), trackColor = Color(0xFF303847))
                        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                            Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "EMA",
                                modifier = Modifier.size(112.dp), contentScale = ContentScale.Fit)
                        }
                        Text(targetText, color = SupraGlass.Blue, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                        Text(titleText, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(descriptionText, color = Color(0xFFB8C2CE), style = MaterialTheme.typography.bodySmall, lineHeight = MaterialTheme.typography.bodySmall.lineHeight * 1.35)
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                            if (index > 0) OutlinedButton(onClick = onPrevious, modifier = Modifier.weight(1f)) { Text(if (isEnglish) "Back" else "قبلی") }
                            Button(onClick = onNext, modifier = Modifier.weight(1.5f), colors = ButtonDefaults.buttonColors(containerColor = SupraGlass.Silver, contentColor = Color(0xFF111722)), shape = RoundedCornerShape(14.dp)) {
                                Text(if (index == guidedTourItems.lastIndex) { if (isEnglish) "Finish & enter" else "پایان و ورود" } else { if (isEnglish) "Next" else "بعدی" })
                            }
                        }
                    }
                }
            }
        }
    }
}


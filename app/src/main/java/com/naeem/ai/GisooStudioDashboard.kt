package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.TextFields
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import org.json.JSONArray
import java.util.concurrent.TimeUnit

internal data class GisooCatalogModel(
    val id: String,
    val name: String,
    val provider: String,
    val description: String,
    val price: String,
    val pricingRates: Map<String, Double>,
    val pricingUnit: String,
    val capabilities: String,
    val capabilitiesJson: String = "{}",
    val isFree: Boolean = false
)

internal class GisooCatalogClient(private val gatewayUrl: String, private val token: String) {
    private val http = OkHttpClient.Builder().connectTimeout(20, TimeUnit.SECONDS).readTimeout(45, TimeUnit.SECONDS).build()
    suspend fun models(type: String): List<GisooCatalogModel> = withContext(Dispatchers.IO) {
        val root = gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://") && token.isNotBlank()) { "برای دیدن فهرست مدل‌ها وارد حساب EMA شو." }
        val requestedTypes = if (type == "all") {
            listOf("chat", "image", "video", "music", "audio_stt", "audio_tts", "audio_sts", "embedding", "moderation")
        } else listOf(if (type == "app") "chat" else type)

        requestedTypes.map { requestedType ->
            async(Dispatchers.IO) {
                runCatching {
                    // Chat, image, video and voice tools use their existing authenticated catalog.
                    // Music is intentionally routed through EMA's current media catalog, not the legacy Gisoo catalog.
                    val catalogPath = if (requestedType == "music") "/v1/media/models?type=music" else "/v1/gisoo/models?type=$requestedType"
                    val request = Request.Builder().url(root + catalogPath)
                        .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                        .header("Authorization", "Bearer $token").get().build()
                    http.newCall(request).execute().use { response ->
                        val raw = response.body?.string().orEmpty()
                        if (!response.isSuccessful) {
                            val detail = runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }.getOrNull()
                            val publicDetail = detail.orEmpty().replace(Regex("(?i)\\b(?:gisoo|گیسو)\\b"), "سرویس مدل")
                            throw IllegalStateException(publicDetail.takeIf { it.isNotBlank() } ?: "دریافت مدل‌ها ناموفق بود (HTTP ${response.code}).")
                        }
                        val array = JSONObject(raw).optJSONArray("data") ?: return@use emptyList()
                        (0 until array.length()).mapNotNull { i ->
                            val item = array.optJSONObject(i) ?: return@mapNotNull null
                            val id = item.optString("id").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                            val pricing = item.optJSONObject("ema_pricing_credits") ?: item.optJSONObject("pricing") ?: JSONObject()
                            val caps = item.optJSONObject("capabilities") ?: JSONObject()
                            fun maxPrice(value: Any?): Double = when (value) {
                                is Number -> value.toDouble().coerceAtLeast(0.0)
                                is String -> value.trim().replace(",", "").toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
                                is JSONObject -> value.keys().asSequence().map { key -> maxPrice(value.opt(key)) }.maxOrNull() ?: 0.0
                                is JSONArray -> (0 until value.length()).map { index -> maxPrice(value.opt(index)) }.maxOrNull() ?: 0.0
                                else -> 0.0
                            }
                            val isFree = item.optBoolean("free") || item.optBoolean("is_free")
                            val priceRates = if (requestedType == "music") emptyMap() else pricing.keys().asSequence().associateWith { key -> maxPrice(pricing.opt(key)) }
                            val priceText = when {
                                isFree -> "رایگان"
                                requestedType == "music" -> "تعرفه زنده · محاسبه پیش از اجرا"
                                else -> priceRates.entries.take(3).joinToString(" · ") { (key, value) -> "$key: ${String.format(java.util.Locale.US, "%.0f", value)} کردیت" }
                            }
                            val capText = caps.keys().asSequence().filter { key -> caps.opt(key) !is JSONObject }.take(6)
                                .map { key -> "$key: ${caps.optString(key)}" }.joinToString(" · ")
                            // Keep the Gisoo brand visible in the app. It identifies the catalogue
                            // source and must not be stripped from provider labels.
                            fun publicText(value: String): String = value
                                .replace(Regex("\\s{2,}"), " ")
                                .trim(' ', '·', '-', '—')
                            val publicName = publicText(item.optString("name")).ifBlank { id.substringAfterLast('/') }
                            // The catalogue source is Gisoo, but the provider filter must represent
                            // the actual model maker (Google, Anthropic, etc.), never the gateway.
                            val rawOwner = publicText(item.optString("owned_by").ifBlank { item.optString("provider") })
                            val idPrefix = id.substringBefore('/').takeIf { it != id }.orEmpty()
                            val ownerLooksLikeGateway = rawOwner.isBlank() ||
                                rawOwner.contains("gisoo", true) || rawOwner.contains("گیسو", true) || rawOwner.contains("netarz", true)
                            val inferredMaker = when {
                                idPrefix.equals("google", true) -> "Google"
                                idPrefix.equals("anthropic", true) -> "Anthropic"
                                idPrefix.equals("openai", true) -> "OpenAI"
                                idPrefix.equals("x-ai", true) || idPrefix.equals("xai", true) -> "xAI"
                                idPrefix.equals("meta-llama", true) || idPrefix.equals("meta", true) -> "Meta"
                                idPrefix.equals("mistralai", true) || idPrefix.equals("mistral", true) -> "Mistral"
                                idPrefix.equals("deepseek", true) -> "DeepSeek"
                                idPrefix.equals("cohere", true) -> "Cohere"
                                else -> ""
                            }
                            val displayProvider = if (ownerLooksLikeGateway) inferredMaker.ifBlank { "سایر مدل‌ها" }
                                else rawOwner.removePrefix("گیسو ·").removePrefix("Gisoo ·").trim()
                            val publicDescription = publicText(item.optString("description"))
                            val publicCapabilities = publicText(caps.toString())
                            GisooCatalogModel(id, publicName, displayProvider, publicDescription,
                                priceText, priceRates, publicText(item.optString("pricing_unit")), publicText(capText), publicCapabilities, isFree)
                        }
                    }
                }.getOrElse { failure ->
                    if (requestedType == "audio_stt") {
                        // The authenticated EMA gateway also supports a free Groq transcription
                        // route; do not block the entire speech tool on a paid catalog outage.
                        listOf(
                            GisooCatalogModel(
                                id = "groq:whisper-large-v3-turbo",
                                name = "Whisper Large V3 Turbo",
                                provider = "Groq",
                                description = "تبدیل گفتار فارسی به متن از مسیر رایگان ایما",
                                price = "رایگان",
                                pricingRates = emptyMap(),
                                pricingUnit = "دقیقه",
                                capabilities = "speech_to_text · audio_input",
                                capabilitiesJson = """{"speech_to_text":true,"audio_input":true}""",
                                isFree = true
                            )
                        )
                    } else if (type == "all") {
                        // Allow partial catalogs, but never silently report an empty
                        // "all models" result when every upstream category failed.
                        emptyList()
                    } else throw failure
                }
            }
        }.awaitAll().flatten().distinctBy { it.id }.sortedBy { it.name.lowercase() }.let { result ->
            // Speech-to-text has a verified free Groq route on the EMA gateway.
            // Keep the tool usable when the paid catalogue is temporarily unavailable;
            // never fabricate a paid model or silently switch voice-conversion/TTS routes.
            if (type == "audio_stt" && result.isEmpty()) {
                listOf(
                    GisooCatalogModel(
                        id = "groq:whisper-large-v3-turbo",
                        name = "Whisper Large V3 Turbo",
                        provider = "Groq",
                        description = "تبدیل گفتار فارسی به متن از مسیر رایگان ایما",
                        price = "رایگان",
                        pricingRates = emptyMap(),
                        pricingUnit = "دقیقه",
                        capabilities = "speech_to_text · audio_input",
                        capabilitiesJson = """{"speech_to_text":true,"audio_input":true}""",
                        isFree = true
                    )
                )
            } else result
        }.also { result ->
            if (type == "all" && result.isEmpty()) {
                throw IllegalStateException("فهرست مدل‌ها از سرور خالی برگشت؛ اتصال و دسترسی کاتالوگ را بررسی کن.")
            }
        }
    }
}

@Composable
fun GisooStudioDashboard(
    gatewayUrl: String,
    accessToken: String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    initialCategory: String = "home",
    onChat: () -> Unit,
    onImage: () -> Unit,
    onVideo: () -> Unit,
    onMusic: () -> Unit,
    onLive: () -> Unit,
    onWallet: () -> Unit,
    onUseChatModel: (String) -> Unit = {},
    onUseTtsModel: (String) -> Unit = {},
    onUseImageModel: (String) -> Unit = {},
    onUseSttModel: (String) -> Unit = {},
    onUseVoiceChangerModel: (String) -> Unit = {},
    onUseAppModel: (String) -> Unit = {},
    onUseVideoModel: (String) -> Unit = { onVideo() },
    onUseMusicModel: (String) -> Unit = { onMusic() }
) {
    val scope = rememberCoroutineScope()
    val client = remember(gatewayUrl, accessToken) { GisooCatalogClient(gatewayUrl, accessToken) }
    val categories = listOf(
        Triple("all", if (isEnglish) "All models" else "همه مدل‌ها", Icons.Default.Search),
        Triple("chat", if (isEnglish) "Text & chat" else "متن و گفت‌وگو", Icons.Default.TextFields),
        Triple("app", if (isEnglish) "Build an app" else "ساخت اپلیکیشن", Icons.Default.Settings),
        Triple("image", if (isEnglish) "Image studio" else "استودیوی تصویر", Icons.Default.Image),
        Triple("video", if (isEnglish) "Video studio" else "استودیوی ویدیو", Icons.Default.Movie),
        Triple("music", if (isEnglish) "Music studio" else "استودیوی موسیقی", Icons.Default.GraphicEq),
        Triple("audio_stt", if (isEnglish) "Speech to text" else "گفتار به متن", Icons.Default.Mic),
        Triple("audio_sts", if (isEnglish) "Voice changer" else "تغییر و تبدیل صدا", Icons.Default.GraphicEq),
        Triple("audio_tts", if (isEnglish) "Text to speech" else "متن به گفتار", Icons.Default.GraphicEq),
        Triple("realtime", if (isEnglish) "Live conversation (Realtime)" else "مکالمه صوتی زنده (Realtime)", Icons.Default.Mic),
        Triple("embedding", if (isEnglish) "Semantic search" else "جست‌وجوی معنایی", Icons.Default.Search),
        Triple("moderation", if (isEnglish) "Content moderation" else "بررسی محتوا", Icons.Default.Settings)
    )
    var selectedType by remember(initialCategory) { mutableStateOf(initialCategory) }
    var models by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var selectedModel by remember { mutableStateOf("") }
    var expandedModelId by remember { mutableStateOf("") }
    var modelSearch by remember { mutableStateOf("") }
    val selectedModelsByCategory = remember { mutableStateMapOf<String, String>() }
    val visibleModels = models.filter { model ->
        val query = modelSearch.trim()
        query.isBlank() || model.name.contains(query, ignoreCase = true) ||
            model.id.contains(query, ignoreCase = true) || model.provider.contains(query, ignoreCase = true) ||
            model.description.contains(query, ignoreCase = true) || model.capabilities.contains(query, ignoreCase = true)
    }.sortedWith(compareByDescending<GisooCatalogModel> { it.isFree }.thenBy { it.name.lowercase() })
    val visibleFreeModels = visibleModels.filter { it.isFree }
    val visiblePaidModels = visibleModels.filter { !it.isFree && it.price.isNotBlank() }
    val visibleUnpricedModels = visibleModels.filter { !it.isFree && it.price.isBlank() }
    val categoryGroups = listOf(
        (if (isEnglish) "Create" else "خلق محتوا") to listOf("image", "video", "music"),
        (if (isEnglish) "Conversation & voice" else "مکالمه و صدا") to listOf("chat", "audio_tts", "audio_stt", "audio_sts", "realtime"),
        (if (isEnglish) "Intelligence tools" else "ابزارهای هوشمندی") to listOf("app", "embedding", "moderation")
    )
    fun categoryDescription(id: String) = when (id) {
        "chat" -> if (isEnglish) "Choose a conversational model for EMA chat." else "انتخاب موتور گفت‌وگو و مدل اصلی پاسخ‌گویی EMA."
        "app" -> if (isEnglish) "Choose a model for app planning and code generation." else "مدل مناسب برای طراحی، برنامه‌ریزی و ساخت اپلیکیشن."
        "image" -> if (isEnglish) "Generate and edit images with model-specific controls." else "ساخت و ویرایش تصویر با تنظیمات اختصاصی هر مدل."
        "video" -> if (isEnglish) "Text-to-video, image-to-video and supported reference media." else "تبدیل متن و تصویر به ویدئو و ورودی‌های مرجع پشتیبانی‌شده."
        "music" -> if (isEnglish) "Create music and audio tracks from a prompt." else "ساخت موسیقی و قطعه صوتی از توضیحات متنی."
        "audio_stt" -> if (isEnglish) "Transcribe audio into text." else "تبدیل فایل صوتی و گفتار به متن."
        "audio_tts" -> if (isEnglish) "Generate speech from text and select a voice." else "تبدیل متن به گفتار و انتخاب صدا."
        "audio_sts" -> if (isEnglish) "Transform or convert a voice recording." else "تغییر و تبدیل صدای ضبط‌شده."
        "realtime" -> if (isEnglish) "Continuous two-way voice conversation." else "مکالمه صوتی دوطرفه و پیوسته با EMA."
        "embedding" -> if (isEnglish) "Semantic vectors for retrieval and RAG." else "بردارسازی متن برای جست‌وجوی معنایی و RAG."
        else -> if (isEnglish) "Inspect content safety capabilities." else "بررسی و کنترل محتوای ورودی و خروجی."
    }

    LaunchedEffect(selectedType, accessToken, gatewayUrl) {
        if (selectedType == "home") {
            models = emptyList()
            selectedModel = ""
            error = ""
            loading = false
            return@LaunchedEffect
        }
        if (selectedType == "realtime") {
            models = emptyList()
            selectedModel = ""
            expandedModelId = ""
            error = ""
            loading = false
            return@LaunchedEffect
        }
        if (accessToken.isBlank()) return@LaunchedEffect
        loading = true
        error = ""
        models = emptyList()
        selectedModel = ""
        runCatching { client.models(selectedType) }
            .onSuccess {
                models = it
                val saved = selectedModelsByCategory[selectedType]
                selectedModel = saved?.takeIf { id -> it.any { model -> model.id == id } } ?: it.firstOrNull()?.id.orEmpty()
            }
            .onFailure { models = emptyList(); error = it.message ?: "خطا در دریافت مدل‌ها" }
        loading = false
    }

    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF101D2D), Color(0xFF080D17))))
            .navigationBarsPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("EMA PLUS", color = Color(0xFF8DE6C3), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.3.sp)
                Text(if (isEnglish) "AI Plus" else "EMA Plus", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text(if (isEnglish) "Explore models and open creative workspaces" else "مرکز یکپارچه مدل‌ها و ابزارهای هوشمند EMA", color = Color(0xFFABB9C8), style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = onClose) { Text("✕", color = Color.White, fontSize = 20.sp) }
        }

        Surface(
            color = Color(0xFF142A35),
            shape = RoundedCornerShape(14.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF294653))
        ) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 13.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(19.dp))
                Spacer(Modifier.width(9.dp))
                Text(
                    if (isEnglish) "One workspace for every AI capability" else "همه ابزارهای هوشمند، در یک فضای یکپارچه",
                    color = Color(0xFFD8E8E7),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.weight(1f)
                )
                TextButton(onClick = onWallet, contentPadding = PaddingValues(horizontal = 7.dp, vertical = 2.dp)) {
                    Text(if (isEnglish) "Wallet" else "کیف پول", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelMedium)
                }
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
            if (selectedType == "home") {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(if (isEnglish) "EMA Plus" else "EMA Plus", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.headlineSmall)
                        Text(if (isEnglish) "Your AI workspace, organized around three core experiences." else "مرکز یکپارچه قابلیت‌های هوشمند؛ ساده، مرتب و همیشه در دسترس.", color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall)
                    }
                }
                item {
                    val carouselState = androidx.compose.foundation.lazy.rememberLazyListState()
                    val featureCards = listOf(
                        Triple("smart", if (isEnglish) "Smart tools" else "ابزارهای هوشمند", if (isEnglish) "Reasoning, research and app-building tools" else "تحقیق، تحلیل، ساخت اپ و ابزارهای کمکی"),
                        Triple("create", if (isEnglish) "Create content" else "خلق محتوا", if (isEnglish) "Images, video and music creation" else "ساخت تصویر، ویدئو و موسیقی"),
                        Triple("voice", if (isEnglish) "Conversation & voice" else "گفت‌وگو و صدا", if (isEnglish) "Chat, live voice and speech tools" else "چت، مکالمه زنده و ابزارهای صوتی")
                    )
                    LazyRow(
                        state = carouselState,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        items(featureCards.size) { index ->
                            val feature = featureCards[index]
                            Surface(
                                onClick = { selectedType = feature.first; selectedModel = ""; expandedModelId = "" },
                                modifier = Modifier.width(232.dp).height(142.dp).graphicsLayer {
                                    val distance = (index - carouselState.firstVisibleItemIndex -
                                        carouselState.firstVisibleItemScrollOffset / 260f).coerceIn(-1.5f, 1.5f)
                                    rotationY = distance * -11f
                                    scaleX = 1f - kotlin.math.abs(distance) * 0.045f
                                    scaleY = 1f - kotlin.math.abs(distance) * 0.045f
                                    cameraDistance = 18f * density
                                },
                                color = when (feature.first) {
                                    "smart" -> Color(0xFF202C49)
                                    "create" -> Color(0xFF193A40)
                                    else -> Color(0xFF3A2D3F)
                                },
                                shape = RoundedCornerShape(20.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3))
                            ) {
                                Column(Modifier.fillMaxSize().padding(15.dp), verticalArrangement = Arrangement.SpaceBetween) {
                                    Icon(
                                        when (feature.first) {
                                            "smart" -> Icons.Default.Search
                                            "create" -> Icons.Default.AutoAwesome
                                            else -> Icons.Default.GraphicEq
                                        },
                                        null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(25.dp)
                                    )
                                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                        Text(feature.second, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                        Text(feature.third, color = Color(0xFFB7C5D1), style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                    }
                                }
                            }
                        }
                    }
                }
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(if (isEnglish) "All tools" else "منوی همه ابزارها", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.weight(1f))
                        Text(if (isEnglish) "Explore" else "دسترسی مستقیم", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(7.dp), modifier = Modifier.padding(top = 9.dp)) {
                        categories.filter { it.first != "all" }.forEach { category ->
                            Surface(
                                onClick = { selectedType = category.first; selectedModel = ""; expandedModelId = ""; modelSearch = "" },
                                color = Color(0xFF142235),
                                shape = RoundedCornerShape(12.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x222F5064))
                            ) {
                                Row(
                                    Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(category.third, null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(19.dp))
                                    Spacer(Modifier.width(11.dp))
                                    Text(category.second, color = Color(0xFFEAF1F6), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                                    Icon(Icons.Default.ArrowForward, null, tint = Color(0xFF71899B), modifier = Modifier.size(15.dp))
                                }
                            }
                        }
                    }
                }
                item {
                    OutlinedButton(onClick = onWallet, modifier = Modifier.fillMaxWidth().height(42.dp), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8DE6C3))) {
                        Text(if (isEnglish) "Wallet & usage" else "کیف پول و گزارش مصرف")
                    }
                }
            } else if (selectedType in listOf("smart", "create", "voice")) {
                val groupTitle = when (selectedType) {
                    "smart" -> if (isEnglish) "Smart tools" else "ابزارهای هوشمند"
                    "create" -> if (isEnglish) "Create content" else "خلق محتوا"
                    else -> if (isEnglish) "Conversation & voice" else "گفت‌وگو و صدا"
                }
                val groupIds = when (selectedType) {
                    "smart" -> listOf("app", "embedding", "moderation")
                    "create" -> listOf("image", "video", "music")
                    else -> listOf("chat", "realtime", "audio_stt", "audio_tts", "audio_sts")
                }
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = { selectedType = "home" }, colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8DE6C3))) {
                            Text(if (isEnglish) "EMA Plus" else "بازگشت")
                        }
                        Spacer(Modifier.width(10.dp))
                        Text(groupTitle, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                    }
                    Text(if (isEnglish) "Choose a tool to open its dedicated workspace." else "ابزار موردنظر را انتخاب کن تا وارد صفحه اختصاصی آن شوی.", color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 5.dp))
                }
                groupIds.forEach { categoryId ->
                    val category = categories.firstOrNull { it.first == categoryId }
                    if (category != null) item(key = categoryId) {
                        Surface(
                            onClick = { selectedType = categoryId; selectedModel = ""; expandedModelId = ""; modelSearch = "" },
                            color = Color(0xFF172638),
                            shape = RoundedCornerShape(14.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF2A3D50))
                        ) {
                            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Surface(color = Color(0xFF24423F), shape = RoundedCornerShape(10.dp)) {
                                    Icon(category.third, null, tint = Color(0xFF8DE6C3), modifier = Modifier.padding(8.dp).size(19.dp))
                                }
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(category.second, color = Color.White, fontWeight = FontWeight.SemiBold)
                                    Text(categoryDescription(categoryId), color = Color(0xFF9EADBD), style = MaterialTheme.typography.labelSmall)
                                }
                                Icon(Icons.Default.ArrowForward, null, tint = Color(0xFF8DE6C3))
                            }
                        }
                    }
                }
            } else {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = { selectedType = "home"; selectedModel = ""; expandedModelId = ""; error = "" }, colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8DE6C3))) {
                            Text(if (isEnglish) "All capabilities" else "همه قابلیت‌ها")
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(categories.firstOrNull { it.first == selectedType }?.second ?: selectedType, color = Color.White, fontWeight = FontWeight.Bold)
                            Text(categoryDescription(selectedType), color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
                if (selectedType == "realtime") {
                    item {
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF3A2D20)), shape = RoundedCornerShape(16.dp)) {
                            Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(if (isEnglish) "Realtime is a separate streaming connection" else "Realtime با مدل‌های چت معمولی فرق دارد", color = Color(0xFFFFD89B), fontWeight = FontWeight.Bold)
                                Text(if (isEnglish) "EMA must open a persistent WebSocket session for two-way audio. The normal chat model list cannot provide this by itself." else "برای مکالمه زنده باید نشست WebSocket پایدار و صوت دوطرفه برقرار شود؛ انتخاب یک مدل از فهرست چت به‌تنهایی این قابلیت را ایجاد نمی‌کند.", color = Color(0xFFE7D8C2), style = MaterialTheme.typography.bodySmall)
                                Text("gpt-realtime-2.1 · gpt-realtime-2.1-mini · gemini-3.8-live · qwen3.8-omni-flash-realtime", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                                Button(onClick = onLive, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) {
                                    Text(if (isEnglish) "Open Live conversation" else "باز کردن مکالمه زنده")
                                }
                            }
                        }
                    }
                } else {
                    item {
                        OutlinedTextField(
                            value = modelSearch,
                            onValueChange = { modelSearch = it },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            placeholder = { Text(if (isEnglish) "Search model name, ID or capability" else "جست‌وجو در نام مدل، شناسه و قابلیت‌ها") },
                            leadingIcon = { Icon(Icons.Default.Search, null, tint = Color(0xFF8DE6C3)) },
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                                focusedBorderColor = Color(0xFF8DE6C3), unfocusedBorderColor = Color(0xFF42536A),
                                cursorColor = Color(0xFF8DE6C3)
                            )
                        )
                    }
                    item {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(if (isEnglish) "Models for this capability" else "مدل‌های این قابلیت", color = Color.White, fontWeight = FontWeight.Bold)
                                Text(if (isEnglish) "${visibleModels.size} models available" else "${visibleModels.size} مدل در دسترس", color = Color(0xFF91A2B5), style = MaterialTheme.typography.labelSmall)
                            }
                            IconButton(onClick = {
                                scope.launch {
                                    loading = true; error = ""
                                    runCatching { client.models(selectedType) }
                                        .onSuccess { models = it; selectedModel = selectedModelsByCategory[selectedType]?.takeIf { id -> it.any { model -> model.id == id } } ?: it.firstOrNull { model -> model.isFree }?.id ?: it.firstOrNull()?.id.orEmpty() }
                                        .onFailure { error = it.message ?: "خطا در دریافت مدل‌ها" }
                                    loading = false
                                }
                            }, enabled = !loading) { Icon(Icons.Default.Search, if (isEnglish) "Refresh" else "به‌روزرسانی", tint = Color(0xFF8DE6C3)) }
                        }
                    }
                    if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = Color(0xFF8DE6C3)) }
                    if (error.isNotBlank()) item {
                        Text(error, color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodySmall)
                        OutlinedButton(onClick = {
                            scope.launch {
                                loading = true
                                runCatching { client.models(selectedType) }.onSuccess { models = it }.onFailure { error = it.message ?: "خطا" }
                                loading = false
                            }
                        }) { Text(if (isEnglish) "Retry" else "تلاش دوباره") }
                    }
                    if (!loading && error.isBlank() && models.isEmpty()) item {
                        Text(if (isEnglish) "No models returned for this capability." else "برای این قابلیت مدلی در دسترس نیست.", color = Color(0xFFADB8C6), style = MaterialTheme.typography.bodySmall)
                    }
                    if (visibleFreeModels.isNotEmpty()) {
                        item {
                            Surface(
                                onClick = { selectedModel = visibleFreeModels.first().id; selectedModelsByCategory[selectedType] = selectedModel },
                                color = Color(0xFF1B3B35), shape = RoundedCornerShape(12.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3))
                            ) {
                                Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(19.dp))
                                    Spacer(Modifier.width(9.dp))
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(if (isEnglish) "Automatic free model" else "انتخاب خودکار مدل رایگان", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                        Text(if (isEnglish) "Uses a verified free model; no EMA credits." else "از بین مدل‌های رایگان تأییدشده انتخاب می‌کند؛ بدون کسر کردیت ایما.", color = Color(0xFF9AD9BD), style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (visibleFreeModels.any { it.id == selectedModel }) Icon(Icons.Default.CheckCircle, null, tint = Color(0xFF8DE6C3))
                                }
                            }
                        }
                        item { Text(if (isEnglish) "FREE MODELS" else "مدل‌های رایگان", color = Color(0xFF9AD9BD), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium) }
                    }
                    items(visibleFreeModels, key = { it.id }) { model ->
                        val isSelected = selectedModel == model.id
                        Surface(
                            color = if (isSelected) Color(0xFF23443F) else Color(0xFF172334),
                            shape = RoundedCornerShape(13.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, if (isSelected) Color(0xFF8DE6C3) else Color(0xFF29394B))
                        ) {
                            Box {
                                Row(
                                    modifier = Modifier.fillMaxWidth().clickable {
                                        selectedModel = model.id
                                        selectedModelsByCategory[selectedType] = model.id
                                        expandedModelId = model.id
                                    }.padding(horizontal = 15.dp, vertical = 13.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(model.name, color = Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium, style = MaterialTheme.typography.bodyLarge, maxLines = 1)
                                        Text(model.provider, color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                                        Text(if (model.isFree) (if (isEnglish) "Free · no EMA credit deduction" else "رایگان · بدون کسر کردیت ایما") else if (model.price.isNotBlank()) (if (isEnglish) "Paid · EMA credits per unit" else "پولی · تعرفه به کردیت ایما") else (if (isEnglish) "Price not listed · unavailable until verified" else "تعرفه نامشخص · تا زمان تعیین هزینه اجرا نمی‌شود"), color = if (model.isFree) Color(0xFF9AD9BD) else if (model.price.isNotBlank()) Color(0xFFFFD18A) else Color(0xFFFF8A80), style = MaterialTheme.typography.labelSmall)
                                        if (!model.isFree && model.price.isNotBlank()) Text(model.price, color = Color(0xFFADB8C6), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                                    }
                                    if (isSelected) Icon(Icons.Default.ArrowForward, null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(17.dp))
                                }
                                if (expandedModelId == model.id) {
                                    val functionalDescription = model.description.substringBefore("\n").substringBefore(". ").trim().take(190).ifBlank { categoryDescription(selectedType) }
                                    androidx.compose.ui.window.Popup(alignment = Alignment.CenterEnd, offset = androidx.compose.ui.unit.IntOffset(14, 0), onDismissRequest = { expandedModelId = "" }) {
                                        Surface(modifier = Modifier.widthIn(min = 180.dp, max = 270.dp), color = Color(0xE91A3040), shape = RoundedCornerShape(14.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x668DE6C3)), shadowElevation = 12.dp) {
                                            Text(functionalDescription, modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp), color = Color(0xFFE7F1F1), style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (visiblePaidModels.isNotEmpty()) {
                        item { Text(if (isEnglish) "PAID MODELS" else "مدل‌های پولی", color = Color(0xFFFFD18A), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium) }
                        items(visiblePaidModels, key = { it.id }) { model ->
                            val isSelected = selectedModel == model.id
                            Surface(
                                color = if (isSelected) Color(0xFF3A3325) else Color(0xFF172334),
                                shape = RoundedCornerShape(13.dp),
                                border = androidx.compose.foundation.BorderStroke(1.dp, if (isSelected) Color(0xFFFFD18A) else Color(0xFF29394B))
                            ) {
                                Row(Modifier.fillMaxWidth().clickable {
                                    selectedModel = model.id
                                    selectedModelsByCategory[selectedType] = model.id
                                    expandedModelId = model.id
                                }.padding(horizontal = 15.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(model.name, color = Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium, style = MaterialTheme.typography.bodyLarge, maxLines = 1)
                                        Text(model.provider, color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                                        Text(if (model.price.isNotBlank()) (if (isEnglish) "Paid · EMA credits per unit" else "پولی · تعرفه به کردیت ایما") else (if (isEnglish) "Price not listed · unavailable until verified" else "تعرفه نامشخص · تا زمان تعیین هزینه اجرا نمی‌شود"), color = if (model.price.isNotBlank()) Color(0xFFFFD18A) else Color(0xFFFF8A80), style = MaterialTheme.typography.labelSmall)
                                        if (model.price.isNotBlank()) Text(model.price, color = Color(0xFFADB8C6), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                                    }
                                    if (isSelected) Icon(Icons.Default.ArrowForward, null, tint = Color(0xFFFFD18A), modifier = Modifier.size(17.dp))
                                }
                            }
                        }
                    }
                    if (visibleUnpricedModels.isNotEmpty()) {
                        item { Text(if (isEnglish) "UNPRICED · DISABLED" else "مدل‌های بدون تعرفه معتبر · غیرفعال", color = Color(0xFFFF8A80), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium) }
                        items(visibleUnpricedModels, key = { it.id }) { model ->
                            Surface(color = Color(0xFF25232A), shape = RoundedCornerShape(12.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x66FF8A80))) {
                                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(model.name, color = Color.White, fontWeight = FontWeight.Medium)
                                    Text(model.provider + " · تعرفه نامشخص؛ قابل انتخاب نیست", color = Color(0xFFFFA5A0), style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }
            }
        }
        val activeModel = models.firstOrNull { it.id == selectedModel }
        if (activeModel != null && selectedType !in listOf("realtime", "embedding", "moderation")) {
            Button(
                onClick = {
                    expandedModelId = ""
                    when (selectedType) {
                        "chat" -> onUseChatModel(activeModel.id)
                        "app" -> onUseAppModel(activeModel.id)
                        "image" -> onUseImageModel(activeModel.id)
                        "video" -> onUseVideoModel(activeModel.id)
                        "music" -> onUseMusicModel(activeModel.id)
                        "audio_tts" -> onUseTtsModel(activeModel.id)
                        "audio_stt" -> onUseSttModel(activeModel.id)
                        "audio_sts" -> onUseVoiceChangerModel(activeModel.id)
                    }
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D)),
                shape = RoundedCornerShape(14.dp)
            ) { Text(if (isEnglish) "Open with selected model" else "ورود به ابزار با مدل انتخاب‌شده", fontWeight = FontWeight.Bold) }
        }
        Text(if (isEnglish) "Provider prices are indicative. Final EMA credit usage is calculated server-side from actual usage and the current billing rules." else "مبلغ نمایش‌داده‌شده نرخ هر واحد است؛ هزینه نهایی با توجه به مدت یا تعداد خروجی قبل از اجرا تأیید می‌شود.", color = Color(0xFF7F90A3), style = MaterialTheme.typography.labelSmall)
    }
}

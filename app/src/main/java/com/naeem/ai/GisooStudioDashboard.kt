package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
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
import java.util.concurrent.TimeUnit

private data class GisooCatalogModel(
    val id: String,
    val name: String,
    val provider: String,
    val description: String,
    val price: String,
    val pricingUnit: String,
    val capabilities: String
)

private class GisooCatalogClient(private val gatewayUrl: String, private val token: String) {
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
                    val request = Request.Builder().url("$root/v1/gisoo/models?type=$requestedType")
                        .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                        .header("Authorization", "Bearer $token").get().build()
                    http.newCall(request).execute().use { response ->
                        val raw = response.body?.string().orEmpty()
                        if (!response.isSuccessful) {
                            val detail = runCatching { JSONObject(raw).optJSONObject("error")?.optString("message") }.getOrNull()
                            throw IllegalStateException(detail?.takeIf { it.isNotBlank() } ?: "دریافت مدل‌ها ناموفق بود (HTTP ${response.code}).")
                        }
                        val array = JSONObject(raw).optJSONArray("data") ?: return@use emptyList()
                        (0 until array.length()).mapNotNull { i ->
                            val item = array.optJSONObject(i) ?: return@mapNotNull null
                            val id = item.optString("id").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                            val pricing = item.optJSONObject("pricing") ?: JSONObject()
                            val caps = item.optJSONObject("capabilities") ?: JSONObject()
                            val priceText = pricing.keys().asSequence().take(3).map { key -> "$key: ${pricing.optString(key)}" }.joinToString(" · ")
                            val capText = caps.keys().asSequence().filter { key -> caps.opt(key) !is JSONObject }.take(6)
                                .map { key -> "$key: ${caps.optString(key)}" }.joinToString(" · ")
                            GisooCatalogModel(id, item.optString("name").ifBlank { id.substringAfterLast('/') },
                                item.optString("owned_by").ifBlank { "Gisoo" }, item.optString("description"),
                                priceText, item.optString("pricing_unit"), capText)
                        }
                    }
                }.getOrElse { failure ->
                    if (type == "all") emptyList() else throw failure
                }
            }
        }.awaitAll().flatten().distinctBy { it.id }.sortedBy { it.name.lowercase() }
    }
}

@Composable
fun GisooStudioDashboard(
    gatewayUrl: String,
    accessToken: String,
    isEnglish: Boolean,
    onClose: () -> Unit,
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
    onUseAppModel: (String) -> Unit = {}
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
    var selectedType by remember { mutableStateOf("chat") }
    var models by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var selectedModel by remember { mutableStateOf("") }
    val selectedModelsByCategory = remember { mutableStateMapOf<String, String>() }
    var searchQuery by remember { mutableStateOf("") }
    val visibleModels = models.filter { model ->
        searchQuery.isBlank() || listOf(model.name, model.id, model.provider, model.description, model.capabilities)
            .any { it.contains(searchQuery.trim(), ignoreCase = true) }
    }

    LaunchedEffect(selectedType, accessToken, gatewayUrl) {
        searchQuery = ""
        if (selectedType == "realtime") {
            models = emptyList()
            selectedModel = ""
            error = ""
            loading = false
            return@LaunchedEffect
        }
        if (accessToken.isBlank()) return@LaunchedEffect
        loading = true
        error = ""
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
                Text("EMA · GISOO AI STUDIO", color = Color(0xFF8DE6C3), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.3.sp)
                Text(if (isEnglish) "AI Creation Studio" else "استودیوی هوش مصنوعی", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text(if (isEnglish) "Explore models and open creative workspaces" else "مدل‌ها و ابزارهای تولید محتوا در یک فضای یکپارچه", color = Color(0xFFABB9C8), style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = onClose) { Text("✕", color = Color.White, fontSize = 20.sp) }
        }

        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF183C3B)), shape = RoundedCornerShape(22.dp)) {
            Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFF8DE6C3))
                    Spacer(Modifier.width(8.dp))
                    Text(if (isEnglish) "Create with Gisoo" else "با قدرت مدل‌های گیسو خلق کن", color = Color.White, fontWeight = FontWeight.Bold)
                }
                Text(if (isEnglish) "Video, image, music, voice and model library — connected through EMA's secure gateway." else "تصویر، ویدیو، موسیقی، صدا و کتابخانه مدل‌ها؛ با اتصال امن EMA و محاسبه هزینه از کیف پول.", color = Color(0xFFC7D8D6), style = MaterialTheme.typography.bodySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    listOf(
                        (if (isEnglish) "Image" else "تصویر") to onImage,
                        (if (isEnglish) "Video" else "ویدیو") to onVideo,
                        (if (isEnglish) "Music" else "موسیقی") to onMusic
                    ).forEach { (label, action) ->
                        Button(onClick = action, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D)), contentPadding = PaddingValues(horizontal = 8.dp, vertical = 9.dp)) {
                            Text(label, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    OutlinedButton(onClick = onLive, modifier = Modifier.weight(1f), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
                        Icon(Icons.Default.Mic, null, modifier = Modifier.size(16.dp)); Spacer(Modifier.width(5.dp)); Text(if (isEnglish) "Live voice" else "گفتگوی زنده")
                    }
                    OutlinedButton(onClick = onChat, modifier = Modifier.weight(1f), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
                        Icon(Icons.Default.TextFields, null, modifier = Modifier.size(16.dp)); Spacer(Modifier.width(5.dp)); Text(if (isEnglish) "Chat" else "گفت‌وگو")
                    }
                }
            }
        }

        Text(if (isEnglish) "Model library" else "کتابخانه زنده مدل‌های گیسو", color = Color.White, fontWeight = FontWeight.Bold)
        Text(if (isEnglish) "Choose a category to inspect available models, capabilities and provider prices." else "دسته را انتخاب کن تا مدل‌های فعال، قابلیت‌ها و قیمت‌های اعلام‌شده توسط گیسو را ببینی.", color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall)
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = Color(0xFF8DE6C3)) },
            placeholder = { Text(if (isEnglish) "Search model name or ID…" else "جست‌وجوی نام یا شناسه مدل…", color = Color(0xFF8998A9)) },
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                focusedBorderColor = Color(0xFF8DE6C3), unfocusedBorderColor = Color(0xFF34465A),
                cursorColor = Color(0xFF8DE6C3)
            )
        )
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            categories.forEach { category ->
                val active = selectedType == category.first
                FilterChip(
                    selected = active,
                    onClick = { selectedType = category.first },
                    label = { Text(category.second, maxLines = 1) },
                    leadingIcon = { Icon(category.third, contentDescription = null, modifier = Modifier.size(16.dp)) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = Color(0xFF294D4A),
                        selectedLabelColor = Color(0xFF8DE6C3),
                        selectedLeadingIconColor = Color(0xFF8DE6C3),
                        labelColor = Color(0xFFB8C5D4),
                        iconColor = Color(0xFFB8C5D4)
                    )
                )
            }
        }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
            item {
                Spacer(Modifier.height(3.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(if (isEnglish) "Available models" else "مدل‌های در دسترس", color = Color.White, fontWeight = FontWeight.Bold)
                        Text(if (isEnglish) "${visibleModels.size} shown · ${models.size} total" else "${visibleModels.size} مدل از ${models.size} مدل", color = Color(0xFF91A2B5), style = MaterialTheme.typography.labelSmall)
                    }
                    TextButton(onClick = onWallet) { Text(if (isEnglish) "Wallet" else "کیف پول") }
                }
            }
            if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = Color(0xFF8DE6C3)) }
            if (error.isNotBlank()) item {
                Text(error, color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodySmall)
                OutlinedButton(onClick = { scope.launch { loading = true; runCatching { client.models(selectedType) }.onSuccess { models = it }.onFailure { error = it.message ?: "خطا" }; loading = false } }) { Text(if (isEnglish) "Retry" else "تلاش دوباره") }
            }
            if (selectedType == "realtime") item {
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF3A2D20)), shape = RoundedCornerShape(14.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                        Text(if (isEnglish) "Realtime models are separate from the regular model catalogue." else "مدل‌های مکالمه زنده در کاتالوگ عادی گیسو نمایش داده نمی‌شوند.", color = Color(0xFFFFD89B), fontWeight = FontWeight.Bold)
                        Text(if (isEnglish) "The current EMA Live connection uses gemini-3.8-live, but Gisoo rejected the current key with model_not_allowed. Ask Gisoo to allow this model for GISOO_LIVE_API_KEY before using Live." else "اتصال زنده فعلی EMA از gemini-3.8-live استفاده می‌کند؛ اما گیسو دسترسی این مدل را برای کلید فعلی رد کرده است. ابتدا باید پشتیبانی گیسو این شناسه را برای GISOO_LIVE_API_KEY مجاز کند.", color = Color(0xFFE7D8C2), style = MaterialTheme.typography.bodySmall)
                        Text("gemini-3.8-live", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelMedium)
                        Text("gpt-realtime-2.1-mini · qwen3.8-omni-flash-realtime", color = Color(0xFFB8C5D4), style = MaterialTheme.typography.labelSmall)
                        OutlinedButton(onClick = onLive, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
                            Text(if (isEnglish) "Open Live voice" else "رفتن به گفت‌وگوی زنده")
                        }
                    }
                }
            }
            if (!loading && error.isBlank() && models.isEmpty() && selectedType != "realtime") item {
                Text(if (isEnglish) "No models returned for this category." else "برای این دسته مدلی از گیسو دریافت نشد.", color = Color(0xFFADB8C6), style = MaterialTheme.typography.bodySmall)
            }
            if (!loading && error.isBlank() && models.isNotEmpty() && visibleModels.isEmpty()) item {
                Text(if (isEnglish) "No models match your search." else "مدلی با این عبارت پیدا نشد.", color = Color(0xFFADB8C6), style = MaterialTheme.typography.bodySmall)
            }
            items(visibleModels) { model ->
                val isSelected = selectedModel == model.id
                Surface(
                    onClick = { selectedModel = model.id; selectedModelsByCategory[selectedType] = model.id },
                    color = if (isSelected) Color(0xFF23443F) else Color(0xFF172334),
                    shape = RoundedCornerShape(14.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, if (isSelected) Color(0xFF8DE6C3) else Color(0xFF29394B))
                ) {
                    Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(model.name, color = Color.White, fontWeight = FontWeight.Bold)
                                Text(model.id, color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                            }
                            Text(if (isSelected) (if (isEnglish) "Selected" else "انتخاب‌شده") else model.provider,
                                color = Color(0xFFAAB8C8), style = MaterialTheme.typography.labelSmall)
                        }
                        if (model.description.isNotBlank()) Text(model.description, color = Color(0xFFB8C5D4), style = MaterialTheme.typography.bodySmall, maxLines = 3)
                        if (model.capabilities.isNotBlank()) Text(model.capabilities, color = Color(0xFF93A6B9), style = MaterialTheme.typography.labelSmall, maxLines = 2)
                        if (model.price.isNotBlank()) Text(model.price, color = Color(0xFFE4D4A8), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            if ((selectedType == "chat" || selectedType == "app") && selectedModel.isNotBlank()) {
                item {
                    Button(
                        onClick = { if (selectedType == "app") onUseAppModel(selectedModel) else onUseChatModel(selectedModel) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
                    ) {
                        Text(if (selectedType == "app") {
                            if (isEnglish) "Use this model to build an app" else "استفاده از این مدل برای ساخت اپلیکیشن"
                        } else {
                            if (isEnglish) "Use this chat model" else "استفاده از این مدل در گفت‌وگو"
                        }, fontWeight = FontWeight.Bold)
                    }
                }
            }
            if (selectedType == "audio_tts" && selectedModel.isNotBlank()) {
                item {
                    Button(
                        onClick = { onUseTtsModel(selectedModel) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
                    ) {
                        Text(if (isEnglish) "Use this voice model" else "انتخاب این مدل برای تبدیل متن به صدا", fontWeight = FontWeight.Bold)
                    }
                }
            }
            if (selectedType == "image" && selectedModel.isNotBlank()) {
                item {
                    Button(
                        onClick = { onUseImageModel(selectedModel) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
                    ) {
                        Text(if (isEnglish) "Use this image model" else "انتخاب این مدل برای ساخت تصویر", fontWeight = FontWeight.Bold)
                    }
                }
            }
            if (selectedType == "audio_stt" && selectedModel.isNotBlank()) {
                item {
                    Button(
                        onClick = { onUseSttModel(selectedModel) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
                    ) {
                        Text(if (isEnglish) "Use this transcription model" else "انتخاب این مدل برای تبدیل گفتار به متن", fontWeight = FontWeight.Bold)
                    }
                }
            }
            if (selectedType == "audio_sts" && selectedModel.isNotBlank()) {
                item {
                    Button(
                        onClick = { onUseVoiceChangerModel(selectedModel) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
                    ) {
                        Text(if (isEnglish) "Open voice changer" else "باز کردن استودیوی تغییر صدا", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        Text(if (isEnglish) "Provider prices are indicative. Final EMA credit usage is calculated server-side from actual usage and the current billing rules." else "قیمت‌ها از فهرست گیسو دریافت می‌شوند؛ مبلغ نهایی مصرف کردیت باید در سرور EMA بر اساس هزینه واقعی محاسبه شود.", color = Color(0xFF7F90A3), style = MaterialTheme.typography.labelSmall)
    }
}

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
    onUseAppModel: (String) -> Unit = {},
    onUseVideoModel: (String) -> Unit = { onVideo() }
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
    var selectedType by remember { mutableStateOf("home") }
    var models by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var selectedModel by remember { mutableStateOf("") }
    var modelSearch by remember { mutableStateOf("") }
    val selectedModelsByCategory = remember { mutableStateMapOf<String, String>() }
    val visibleModels = models.filter { model ->
        val query = modelSearch.trim()
        query.isBlank() || model.name.contains(query, ignoreCase = true) ||
            model.id.contains(query, ignoreCase = true) || model.provider.contains(query, ignoreCase = true) ||
            model.description.contains(query, ignoreCase = true) || model.capabilities.contains(query, ignoreCase = true)
    }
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

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
            if (selectedType == "home") {
                item {
                    Text(if (isEnglish) "Choose a capability" else "قابلیت موردنظرت را انتخاب کن", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    Text(if (isEnglish) "Each capability opens its own workspace and model library." else "هر قابلیت صفحه اختصاصی، فهرست مدل‌ها و تنظیمات مخصوص خودش را دارد.", color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall)
                }
                categoryGroups.forEach { group ->
                    item(key = group.first) {
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF142235)), shape = RoundedCornerShape(18.dp)) {
                            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(group.first, color = Color(0xFF8DE6C3), fontWeight = FontWeight.Bold)
                                group.second.forEach { categoryId ->
                                    val category = categories.firstOrNull { it.first == categoryId }
                                    if (category != null) {
                                        Surface(
                                            onClick = { selectedType = categoryId; selectedModel = "" },
                                            color = Color(0xFF1A2B40),
                                            shape = RoundedCornerShape(13.dp),
                                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF2C4056))
                                        ) {
                                            Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Icon(category.third, null, tint = Color(0xFF8DE6C3), modifier = Modifier.size(23.dp))
                                                Spacer(Modifier.width(11.dp))
                                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                    Text(category.second, color = Color.White, fontWeight = FontWeight.SemiBold)
                                                    Text(categoryDescription(categoryId), color = Color(0xFF9EADBD), style = MaterialTheme.typography.bodySmall)
                                                }
                                                Icon(Icons.Default.Search, null, tint = Color(0xFF71869B))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                item {
                    OutlinedButton(onClick = onWallet, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
                        Text(if (isEnglish) "Open wallet and usage" else "کیف پول و گزارش مصرف")
                    }
                }
            } else {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton(onClick = { selectedType = "home"; selectedModel = ""; error = "" }, colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8DE6C3))) {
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
                                Text(if (isEnglish) "${visibleModels.size} models available" else "${visibleModels.size} مدل دریافت‌شده از گیسو", color = Color(0xFF91A2B5), style = MaterialTheme.typography.labelSmall)
                            }
                            IconButton(onClick = {
                                scope.launch {
                                    loading = true; error = ""
                                    runCatching { client.models(selectedType) }
                                        .onSuccess { models = it; selectedModel = selectedModelsByCategory[selectedType]?.takeIf { id -> it.any { model -> model.id == id } } ?: it.firstOrNull()?.id.orEmpty() }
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
                        Text(if (isEnglish) "No models returned for this capability." else "برای این قابلیت مدلی از گیسو دریافت نشد.", color = Color(0xFFADB8C6), style = MaterialTheme.typography.bodySmall)
                    }
                    items(visibleModels, key = { it.id }) { model ->
                        val isSelected = selectedModel == model.id
                        Surface(
                            onClick = { selectedModel = model.id; selectedModelsByCategory[selectedType] = model.id },
                            color = if (isSelected) Color(0xFF23443F) else Color(0xFF172334),
                            shape = RoundedCornerShape(15.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, if (isSelected) Color(0xFF8DE6C3) else Color(0xFF29394B))
                        ) {
                            Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) {
                                        Text(model.name, color = Color.White, fontWeight = FontWeight.Bold)
                                        Text(model.id, color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (isSelected) Text(if (isEnglish) "Selected" else "انتخاب‌شده", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                                }
                                if (model.description.isNotBlank()) Text(model.description, color = Color(0xFFB8C5D4), style = MaterialTheme.typography.bodySmall, maxLines = 3)
                                if (model.capabilities.isNotBlank()) Text(model.capabilities, color = Color(0xFF93A6B9), style = MaterialTheme.typography.labelSmall, maxLines = 3)
                                if (model.price.isNotBlank()) Text(model.price, color = Color(0xFFE4D4A8), style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                    val activeModel = models.firstOrNull { it.id == selectedModel }
                    if (activeModel != null) {
                        item {
                            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF183C3B)), shape = RoundedCornerShape(17.dp)) {
                                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                    Text(if (isEnglish) "Selected model details" else "جزئیات مدل انتخاب‌شده", color = Color(0xFF8DE6C3), fontWeight = FontWeight.Bold)
                                    Text(activeModel.name, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                    Text(activeModel.id, color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall)
                                    Text(activeModel.description.ifBlank { if (isEnglish) "No detailed description was supplied by the provider." else "توضیحات تکمیلی از سمت ارائه‌دهنده برای این مدل ثبت نشده است." }, color = Color(0xFFD0DDD9), style = MaterialTheme.typography.bodySmall)
                                    if (activeModel.capabilities.isNotBlank()) Text((if (isEnglish) "Capabilities: " else "قابلیت‌ها: ") + activeModel.capabilities, color = Color(0xFFB8C5D4), style = MaterialTheme.typography.bodySmall)
                                    if (activeModel.price.isNotBlank()) Text((if (isEnglish) "Pricing: " else "قیمت اعلام‌شده: ") + activeModel.price + " " + activeModel.pricingUnit, color = Color(0xFFE4D4A8), style = MaterialTheme.typography.bodySmall)
                                    when (selectedType) {
                                        "chat", "app" -> Button(onClick = { if (selectedType == "app") onUseAppModel(activeModel.id) else onUseChatModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) {
                                            Text(if (selectedType == "app") (if (isEnglish) "Use for app building" else "انتخاب برای ساخت اپلیکیشن") else (if (isEnglish) "Use for EMA chat" else "انتخاب برای گفت‌وگوی EMA"), fontWeight = FontWeight.Bold)
                                        }
                                        "image" -> Button(onClick = { onUseImageModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Open image studio with this model" else "باز کردن استودیوی تصویر با این مدل") }
                                        "video" -> Button(onClick = { onUseVideoModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Open video studio with this model" else "باز کردن استودیوی ویدئو با این مدل") }
                                        "music" -> Button(onClick = onMusic, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Open music studio" else "باز کردن استودیوی موسیقی") }
                                        "audio_tts" -> Button(onClick = { onUseTtsModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Use this voice model" else "انتخاب مدل گفتار") }
                                        "audio_stt" -> Button(onClick = { onUseSttModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Use this transcription model" else "انتخاب مدل تبدیل گفتار به متن") }
                                        "audio_sts" -> Button(onClick = { onUseVoiceChangerModel(activeModel.id) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))) { Text(if (isEnglish) "Open voice changer" else "باز کردن استودیوی تغییر صدا") }
                                        else -> Text(if (isEnglish) "This catalogue entry is not yet connected to an EMA workspace." else "این قابلیت هنوز به یک صفحه اجرایی اختصاصی در EMA متصل نشده است.", color = Color(0xFFFFD89B), style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        Text(if (isEnglish) "Provider prices are indicative. Final EMA credit usage is calculated server-side from actual usage and the current billing rules." else "قیمت‌ها از فهرست گیسو دریافت می‌شوند؛ مبلغ نهایی مصرف کردیت باید در سرور EMA بر اساس هزینه واقعی محاسبه شود.", color = Color(0xFF7F90A3), style = MaterialTheme.typography.labelSmall)
    }
}

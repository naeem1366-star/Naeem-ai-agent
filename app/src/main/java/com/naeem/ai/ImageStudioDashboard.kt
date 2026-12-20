package com.naeem.ai

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SaveAlt
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

private data class ImageStudioReference(
    val uri: Uri,
    val bitmap: Bitmap,
    val dataUri: String,
    val name: String
)

private fun imageCapabilityArray(caps: JSONObject, vararg keys: String): List<String> {
    for (key in keys) {
        val value = caps.opt(key)
        if (value is JSONArray) {
            val result = (0 until value.length()).mapNotNull { value.optString(it).takeIf(String::isNotBlank) }
            if (result.isNotEmpty()) return result
        }
        if (value is String && value.isNotBlank()) {
            val result = value.split(",", "|").map { it.trim() }.filter(String::isNotBlank)
            if (result.isNotEmpty()) return result
        }
    }
    return emptyList()
}

private fun imageCapabilityFlag(caps: JSONObject, vararg keys: String): Boolean =
    keys.any { key -> caps.has(key) && caps.optBoolean(key, false) }

private fun imageReferenceLimit(caps: JSONObject): Int {
    val value = listOf("max_reference_images", "max_input_images")
        .firstNotNullOfOrNull { key -> if (caps.has(key)) caps.optInt(key, 0) else null } ?: 0
    return value.coerceIn(0, 4)
}

private suspend fun prepareImageReference(context: android.content.Context, uri: Uri): ImageStudioReference =
    withContext(Dispatchers.IO) {
        val bytes = context.contentResolver.openInputStream(uri)?.use { input ->
            val output = java.io.ByteArrayOutputStream()
            val buffer = ByteArray(64 * 1024)
            var total = 0L
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                total += count
                require(total <= 16L * 1024L * 1024L) { "حجم هر تصویر مرجع نباید بیشتر از ۱۶ مگابایت باشد." }
                output.write(buffer, 0, count)
            }
            output.toByteArray()
        } ?: throw IllegalStateException("خواندن تصویر انتخاب‌شده ناموفق بود.")
        val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            ?: throw IllegalStateException("فرمت تصویر انتخاب‌شده قابل‌خواندن نیست.")
        val scale = minOf(1f, 1280f / maxOf(decoded.width, decoded.height).toFloat())
        val bitmap = if (scale < 1f) Bitmap.createScaledBitmap(
            decoded, (decoded.width * scale).toInt().coerceAtLeast(1),
            (decoded.height * scale).toInt().coerceAtLeast(1), true
        ) else decoded
        val output = java.io.ByteArrayOutputStream()
        check(bitmap.compress(Bitmap.CompressFormat.JPEG, 82, output)) { "آماده‌سازی تصویر مرجع ناموفق بود." }
        if (bitmap !== decoded) decoded.recycle()
        val compressed = output.toByteArray()
        require(compressed.size <= 900_000) { "حجم تصویر مرجع پس از فشرده‌سازی باید کمتر از ۹۰۰ کیلوبایت باشد؛ تصویر سبک‌تری انتخاب کن." }
        val name = context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }?.takeIf(String::isNotBlank) ?: "reference-image.jpg"
        ImageStudioReference(uri, bitmap, "data:image/jpeg;base64," + Base64.encodeToString(compressed, Base64.NO_WRAP), name)
    }

@Composable
fun ImageStudioDashboard(
    gatewayUrl: String,
    accessToken: String,
    initialModelId: String = "",
    onClose: () -> Unit,
    onModelSelected: (String) -> Unit = {},
    onImageCreated: (Bitmap, String) -> Unit = { _, _ -> }
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val catalog = remember(gatewayUrl, accessToken) { GisooCatalogClient(gatewayUrl, accessToken) }
    val imageClient = remember { ImageGenerationClient() }
    var models by remember { mutableStateOf<List<GisooCatalogModel>>(emptyList()) }
    var selected by remember { mutableStateOf<GisooCatalogModel?>(null) }
    var prompt by remember { mutableStateOf("") }
    var size by remember { mutableStateOf("") }
    var quality by remember { mutableStateOf("") }
    var outputFormat by remember { mutableStateOf("") }
    var aspectRatio by remember { mutableStateOf("") }
    var resolution by remember { mutableStateOf("") }
    var outputCount by remember { mutableIntStateOf(1) }
    var transparentBackground by remember { mutableStateOf(false) }
    var references by remember { mutableStateOf<List<ImageStudioReference>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var generating by remember { mutableStateOf(false) }
    var modelPicker by remember { mutableStateOf(false) }
    var confirmCost by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var results by remember { mutableStateOf<List<Bitmap>>(emptyList()) }
    var saveTarget by remember { mutableStateOf<Bitmap?>(null) }
    var pendingCredits by remember { mutableLongStateOf(0L) }
    var pendingPrompt by remember { mutableStateOf("") }
    var pendingModel by remember { mutableStateOf<GisooCatalogModel?>(null) }
    var pendingSize by remember { mutableStateOf("") }
    var pendingQuality by remember { mutableStateOf("") }
    var pendingFormat by remember { mutableStateOf("") }
    var pendingAspectRatio by remember { mutableStateOf("") }
    var pendingResolution by remember { mutableStateOf("") }
    var pendingCount by remember { mutableIntStateOf(1) }
    var pendingTransparent by remember { mutableStateOf(false) }

    fun selectModel(model: GisooCatalogModel) {
        selected = model
        onModelSelected("gisoo:" + model.id)
        val caps = runCatching { JSONObject(model.capabilitiesJson) }.getOrDefault(JSONObject())
        val isNanoBanana21 = model.id.contains("nano-banana-2.1", true) || model.name.contains("nano banana 2.1", true)
        val rawSizes = imageCapabilityArray(caps, "sizes", "image_sizes")
        val aspectRatios = imageCapabilityArray(caps, "aspect_ratios", "supported_aspect_ratios", "aspect_ratio")
            .ifEmpty { rawSizes.filter { it.equals("auto", true) || it.matches(Regex("\\d{1,2}:\\d{1,2}")) } }
        val resolutions = imageCapabilityArray(caps, "resolutions", "image_resolutions", "resolution")
        val sizes = rawSizes.filterNot { it in aspectRatios }
            .ifEmpty { if (isNanoBanana21) listOf("1024x1024", "1536x1024", "1024x1536", "1792x1024", "1024x1792") else emptyList() }
        val qualities = imageCapabilityArray(caps, "quality", "qualities", "quality_levels", "image_quality")
            .ifEmpty { if (isNanoBanana21) listOf("1K", "2K", "4K") else emptyList() }
        val formats = imageCapabilityArray(caps, "output_formats", "output_format", "formats", "image_formats")
        size = sizes.firstOrNull().orEmpty()
        quality = qualities.firstOrNull().orEmpty()
        outputFormat = formats.firstOrNull().orEmpty()
        aspectRatio = aspectRatios.firstOrNull().orEmpty()
        resolution = resolutions.firstOrNull().orEmpty()
        outputCount = 1
        transparentBackground = false
        val supportsImageReference = imageCapabilityFlag(caps, "image_input", "input_image", "reference_images", "supports_reference_images") ||
            isNanoBanana21 || model.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image")
        if (!supportsImageReference) {
            references.forEach { runCatching { it.bitmap.recycle() } }
            references = emptyList()
        } else {
            val limit = imageReferenceLimit(caps).takeIf { it > 0 } ?: 4
            if (references.size > limit) {
                references.drop(limit).forEach { runCatching { it.bitmap.recycle() } }
                references = references.take(limit)
            }
        }
        results.forEach { runCatching { it.recycle() } }
        results = emptyList()
        error = ""
    }

    fun loadModels() {
        scope.launch {
            loading = true
            error = ""
            runCatching { catalog.models("image") }
                .onSuccess { found ->
                    models = found
                    val wanted = initialModelId.removePrefix("gisoo:")
                    val recommended = found.firstOrNull { it.id.contains("nano-banana-3", true) }
                        ?: found.firstOrNull { it.id.contains("gemini-3-pro-image", true) }
                        ?: found.firstOrNull { it.id.contains("nano-banana-2.1", true) }
                        ?: found.firstOrNull { it.id.contains("gpt-image-2.6", true) }
                        ?: found.firstOrNull()
                    val chosen = found.firstOrNull { it.id == wanted } ?: selected?.let { old -> found.firstOrNull { it.id == old.id } } ?: recommended
                    if (chosen != null) selectModel(chosen)
                    if (found.isEmpty()) error = "مدل تصویر فعالی در فهرست زندهٔ EMA دریافت نشد."
                }
                .onFailure { error = it.message ?: "دریافت فهرست مدل‌های تصویر ناموفق بود." }
            loading = false
        }
    }

    LaunchedEffect(gatewayUrl, accessToken) {
        if (accessToken.isNotBlank()) loadModels()
        else error = "برای دریافت مدل‌ها و ساخت تصویر وارد حساب ایما شو."
    }

    val referencePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris ->
        if (uris.isNotEmpty()) scope.launch {
            val caps = selected?.let { runCatching { JSONObject(it.capabilitiesJson) }.getOrDefault(JSONObject()) } ?: JSONObject()
            val limit = (imageReferenceLimit(caps).takeIf { it > 0 } ?: 4).coerceIn(1, 4)
            val chosen = uris.take((limit - references.size).coerceAtLeast(0))
            if (chosen.isEmpty()) {
                error = "تعداد تصاویر مرجع به سقف مجاز این مدل رسیده است."
            } else {
                val prepared = mutableListOf<ImageStudioReference>()
                runCatching {
                    chosen.forEach { uri -> prepared += prepareImageReference(context, uri) }
                }.onSuccess {
                    references = references + prepared
                    error = ""
                }.onFailure { failure ->
                    prepared.forEach { runCatching { it.bitmap.recycle() } }
                    error = failure.message ?: "آماده‌سازی تصویر مرجع ناموفق بود."
                }
            }
        }
    }

    val saveLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { uri ->
        val bitmap = saveTarget
        if (uri != null && bitmap != null) scope.launch {
            runCatching {
                withContext(Dispatchers.IO) {
                    context.contentResolver.openOutputStream(uri, "w")?.use { output ->
                        check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)) { "ذخیره تصویر ناموفق بود." }
                    } ?: throw IllegalStateException("فایل مقصد برای ذخیره باز نشد.")
                }
            }.onSuccess { status = "تصویر با موفقیت ذخیره شد." }
                .onFailure { error = it.message ?: "ذخیره تصویر ناموفق بود." }
            saveTarget = null
        }
    }

    val model = selected
    val caps = remember(model?.id, model?.capabilitiesJson) {
        model?.let { runCatching { JSONObject(it.capabilitiesJson) }.getOrDefault(JSONObject()) } ?: JSONObject()
    }
    val isNanoBanana21 = model?.let { it.id.contains("nano-banana-2.1", true) || it.name.contains("nano banana 2.1", true) } == true
    val supportsReferences = model != null && (
        imageCapabilityFlag(caps, "image_input", "input_image", "reference_images", "supports_reference_images") ||
            isNanoBanana21 || model.id in setOf("gemini-3.1-flash-image", "gemini-3-pro-image", "gemini-3.1-flash-lite-image")
        )
    val referenceLimit = imageReferenceLimit(caps).takeIf { it > 0 } ?: if (supportsReferences) 4 else 0
    val rawSizes = imageCapabilityArray(caps, "sizes", "image_sizes")
    val aspectRatios = imageCapabilityArray(caps, "aspect_ratios", "supported_aspect_ratios", "aspect_ratio")
        .ifEmpty { rawSizes.filter { it.equals("auto", true) || it.matches(Regex("\\d{1,2}:\\d{1,2}")) } }
    val resolutions = imageCapabilityArray(caps, "resolutions", "image_resolutions", "resolution")
    val sizes = rawSizes.filterNot { it in aspectRatios }
        .ifEmpty { if (isNanoBanana21) listOf("1024x1024", "1536x1024", "1024x1536", "1792x1024", "1024x1792") else emptyList() }
    val qualities = imageCapabilityArray(caps, "quality", "qualities", "quality_levels", "image_quality")
        .ifEmpty { if (isNanoBanana21) listOf("1K", "2K", "4K") else emptyList() }
    val formats = imageCapabilityArray(caps, "output_formats", "output_format", "formats", "image_formats")
    val supportsTransparent = (
        imageCapabilityFlag(caps, "transparent_background", "supports_transparent_background") ||
            model?.id == "gpt-image-1-mini" || model?.id == "gpt-image-1.5"
        ) && formats.any { it.lowercase() in setOf("png", "webp") }
    val maxOutputs = if (caps.has("max_outputs")) caps.optInt("max_outputs", 1).coerceIn(1, 10) else 1
    val perImage = model?.pricingRates?.get("per_image") ?: model?.pricingRates?.get("image_per_image") ?: 0.0
    val perRequest = model?.pricingRates?.get("per_request") ?: 0.0
    val outputRate = model?.pricingRates?.get("output_per_million") ?: model?.pricingRates?.get("image_output_per_million") ?: 0.0
    val inputRate = model?.pricingRates?.get("input_per_million") ?: model?.pricingRates?.get("image_input_per_million") ?: 0.0
    val estimate = when {
        perImage > 0 -> perImage * outputCount
        perRequest > 0 -> perRequest * outputCount
        outputRate > 0 -> outputRate * 8000.0 * outputCount / 1_000_000.0 +
            inputRate * 1200.0 * references.size / 1_000_000.0
        else -> 0.0
    }
    val estimatedCredits = kotlin.math.ceil(estimate * 1.15).toLong().coerceAtLeast(if (estimate > 0) 1L else 0L)

    Column(
        Modifier.fillMaxSize().background(Color.Transparent).verticalScroll(rememberScrollState())
            .imePadding().navigationBarsPadding().padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose, enabled = !generating) { Icon(Icons.Default.ArrowBack, "بازگشت", tint = SupraGlass.Silver) }
            Column(Modifier.weight(1f)) {
                Text("استودیوی تصویر EMA", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text(model?.name ?: "انتخاب مدل از فهرست زنده", color = SupraGlass.Muted, style = MaterialTheme.typography.bodySmall)
                model?.description?.takeIf { it.isNotBlank() }?.let {
                    Text(it, color = SupraGlass.Muted, maxLines = 2, style = MaterialTheme.typography.labelSmall)
                }
            }
            IconButton(onClick = { loadModels() }, enabled = !loading && !generating) { Icon(Icons.Default.Refresh, "به‌روزرسانی", tint = SupraGlass.Silver) }
        }

        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth(), color = SupraGlass.Ice)
        if (models.isNotEmpty()) {
            OutlinedButton(onClick = { modelPicker = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) {
                Text(model?.name ?: "انتخاب مدل تصویر", modifier = Modifier.weight(1f))
                Text("تغییر مدل")
            }
        }

        if (model == null) {
            Text("برای شروع، یک مدل تصویر فعال انتخاب کن.", color = SupraGlass.Muted)
        } else {
            OutlinedTextField(
                value = prompt, onValueChange = { prompt = it.take(4000) },
                modifier = Modifier.fillMaxWidth(), minLines = 4, maxLines = 7,
                label = { Text("توضیح تصویری که می‌خواهی بسازی") },
                placeholder = { Text("سوژه، سبک، نور، زاویه دوربین و جزئیات تصویر را بنویس…") },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = SupraGlass.Ice, unfocusedBorderColor = Color(0xFF46515F)
                )
            )

            if (supportsReferences) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("تصاویر مرجع", color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text("برای ترکیب چند عکس یا ویرایش عکس موجود؛ حداکثر $referenceLimit تصویر", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                    }
                    OutlinedButton(
                        onClick = { referencePicker.launch("image/*") },
                        enabled = !generating && references.size < referenceLimit
                    ) {
                        Icon(Icons.Default.AddPhotoAlternate, null)
                        Spacer(Modifier.width(5.dp))
                        Text("افزودن")
                    }
                }
                if (references.isNotEmpty()) {
                    references.forEachIndexed { index, item ->
                        Row(
                            Modifier.fillMaxWidth().background(SupraGlass.Glass, RoundedCornerShape(12.dp)).padding(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Image(item.bitmap.asImageBitmap(), null, Modifier.size(66.dp), contentScale = ContentScale.Crop)
                            Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                                Text("تصویر مرجع ${index + 1}", color = Color.White, fontWeight = FontWeight.Medium)
                                Text(item.name, color = SupraGlass.Muted, maxLines = 1, style = MaterialTheme.typography.labelSmall)
                            }
                            IconButton(onClick = {
                                runCatching { item.bitmap.recycle() }
                                references = references.filterIndexed { i, _ -> i != index }
                            }, enabled = !generating) { Icon(Icons.Default.DeleteOutline, "حذف", tint = Color(0xFFFFA5A5)) }
                        }
                    }
                }
            }

            if (aspectRatios.isNotEmpty() || resolutions.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (aspectRatios.isNotEmpty()) Column(Modifier.weight(1f)) {
                        Text("نسبت تصویر", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                        var ratioMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(onClick = { ratioMenu = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) { Text(aspectRatio, maxLines = 1) }
                            DropdownMenu(expanded = ratioMenu, onDismissRequest = { ratioMenu = false }) {
                                aspectRatios.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { aspectRatio = option; ratioMenu = false }) }
                            }
                        }
                    }
                    if (resolutions.isNotEmpty()) Column(Modifier.weight(1f)) {
                        Text("وضوح خروجی", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                        var resolutionMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(onClick = { resolutionMenu = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) { Text(resolution, maxLines = 1) }
                            DropdownMenu(expanded = resolutionMenu, onDismissRequest = { resolutionMenu = false }) {
                                resolutions.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { resolution = option; resolutionMenu = false }) }
                            }
                        }
                    }
                }
            }
            if (sizes.isNotEmpty() || qualities.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (sizes.isNotEmpty()) Column(Modifier.weight(1f)) {
                        Text("ابعاد / نسبت تصویر", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                        var sizeMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(onClick = { sizeMenu = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) { Text(size, maxLines = 1) }
                            DropdownMenu(expanded = sizeMenu, onDismissRequest = { sizeMenu = false }) {
                                sizes.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { size = option; sizeMenu = false }) }
                            }
                        }
                    }
                    if (qualities.isNotEmpty()) Column(Modifier.weight(1f)) {
                        Text("کیفیت / وضوح", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                        var qualityMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(onClick = { qualityMenu = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) { Text(quality, maxLines = 1) }
                            DropdownMenu(expanded = qualityMenu, onDismissRequest = { qualityMenu = false }) {
                                qualities.forEach { option -> DropdownMenuItem(text = { Text(option) }, onClick = { quality = option; qualityMenu = false }) }
                            }
                        }
                    }
                }
            }
            if (formats.size > 1) {
                var formatMenu by remember { mutableStateOf(false) }
                OutlinedButton(onClick = { formatMenu = true }, modifier = Modifier.fillMaxWidth(), enabled = !generating) {
                    Text("قالب خروجی: $outputFormat", modifier = Modifier.weight(1f))
                    DropdownMenu(expanded = formatMenu, onDismissRequest = { formatMenu = false }) {
                        formats.forEach { option -> DropdownMenuItem(text = { Text(option.uppercase()) }, onClick = { outputFormat = option; formatMenu = false }) }
                    }
                }
            }

            if (maxOutputs > 1) {
                Text("تعداد خروجی", color = SupraGlass.Muted, style = MaterialTheme.typography.labelSmall)
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    (1..maxOutputs).forEach { count ->
                        FilterChip(selected = outputCount == count, onClick = { outputCount = count }, enabled = !generating, label = { Text("$count") })
                    }
                }
            }

            if (supportsTransparent) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = transparentBackground, onCheckedChange = { transparentBackground = it }, enabled = !generating)
                    Text("پس‌زمینه شفاف", color = Color.White)
                }
            }

            if (error.isNotBlank()) Text(error, color = Color(0xFFFFA5A5), style = MaterialTheme.typography.bodySmall)
            if (status.isNotBlank()) Text(status, color = Color(0xFF9BD2A9), style = MaterialTheme.typography.bodySmall)

            Button(
                onClick = {
                    if (prompt.isBlank()) { error = "توضیح تصویر را بنویس."; return@Button }
                    if (references.isNotEmpty() && !supportsReferences) { error = "این مدل ورودی تصویر را پشتیبانی نمی‌کند."; return@Button }
                    if (estimatedCredits <= 0L) { error = "تعرفه مدل دریافت نشد؛ برای جلوگیری از هزینه نامعلوم، اجرا متوقف شد."; return@Button }
                    pendingCredits = estimatedCredits
                    pendingPrompt = prompt
                    pendingModel = model
                    pendingSize = size
                    pendingQuality = quality
                    pendingAspectRatio = aspectRatio
                    pendingResolution = resolution
                    pendingFormat = if (transparentBackground) {
                        if (formats.any { it.equals("png", true) }) "png" else "webp"
                    } else outputFormat
                    pendingCount = outputCount
                    pendingTransparent = transparentBackground
                    confirmCost = true
                },
                modifier = Modifier.fillMaxWidth().height(52.dp),
                enabled = !generating && !loading && model != null
            ) {
                if (generating) CircularProgressIndicator(Modifier.size(18.dp), color = Color.Black, strokeWidth = 2.dp)
                else Icon(Icons.Default.AutoAwesome, null)
                Spacer(Modifier.width(8.dp))
                Text(if (generating) "در حال ساخت…" else "برآورد ${estimatedCredits} کردیت · ساخت تصویر")
            }

            if (results.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("خروجی‌ها (${results.size})", color = Color.White, fontWeight = FontWeight.Bold)
                    results.forEachIndexed { index, bitmap ->
                        Card(colors = CardDefaults.cardColors(containerColor = SupraGlass.Glass), shape = RoundedCornerShape(16.dp)) {
                            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("تصویر ${index + 1}", color = Color.White, fontWeight = FontWeight.SemiBold)
                                Image(bitmap.asImageBitmap(), null, Modifier.fillMaxWidth().heightIn(max = 420.dp), contentScale = ContentScale.Fit)
                                OutlinedButton(onClick = {
                                    saveTarget = bitmap
                                    saveLauncher.launch("EMA-image-${index + 1}.png")
                                }, modifier = Modifier.fillMaxWidth()) {
                                    Icon(Icons.Default.SaveAlt, null); Spacer(Modifier.width(7.dp)); Text("ذخیره تصویر ${index + 1}")
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (modelPicker) {
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { modelPicker = false },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                modifier = Modifier.fillMaxWidth(0.86f).heightIn(min = 250.dp, max = 310.dp),
                color = Color(0xFF111318),
                shape = RoundedCornerShape(18.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, SupraGlass.Edge)
            ) {
                Column(Modifier.fillMaxSize().padding(12.dp)) {
                    Text("مدل‌های تصویر", color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(7.dp))
                    LazyColumn(Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        items(models, key = { it.id }) { item ->
                            Surface(
                                onClick = { selectModel(item); modelPicker = false },
                                color = SupraGlass.Deep,
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Row(
                                    Modifier.fillMaxWidth().heightIn(min = 34.dp).padding(horizontal = 9.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(item.name, color = Color.White, fontSize = 11.sp, maxLines = 1, modifier = Modifier.weight(1f), overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                                    Text(item.price.ifBlank { "تعرفه نامشخص" }, color = SupraGlass.Muted, fontSize = 9.sp, maxLines = 1)
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        TextButton(onClick = { modelPicker = false }) { Text("بستن", color = SupraGlass.Silver) }
                    }
                }
            }
        }
    }

    if (confirmCost) {
        AlertDialog(
            onDismissRequest = { confirmCost = false },
            containerColor = Color(0xFF17283B),
            title = { Text("تأیید هزینه ساخت تصویر", color = Color.White) },
            text = {
                Text(
                    "برآورد هزینه: حدود ${pendingCredits} کردیت. مبلغ نهایی براساس مصرف واقعی تسویه می‌شود." +
                        if (references.isNotEmpty()) " هزینه ورودی تصاویر مرجع ممکن است مبلغ نهایی را تغییر دهد." else "",
                    color = SupraGlass.Silver
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    confirmCost = false
                    val chosen = pendingModel ?: return@TextButton
                    generating = true
                    error = ""
                    status = "در حال ارسال درخواست…"
                    scope.launch {
                        runCatching {
                            imageClient.generateViaGatewayBatch(
                                gatewayUrl = gatewayUrl,
                                accessToken = accessToken,
                                model = "gisoo:" + chosen.id,
                                prompt = pendingPrompt,
                                size = pendingSize,
                                quality = pendingQuality,
                                outputFormat = pendingFormat,
                                aspectRatio = pendingAspectRatio,
                                resolution = pendingResolution,
                                background = if (pendingTransparent) "transparent" else null,
                                referenceImages = references.map { it.dataUri },
                                count = pendingCount,
                                approvedMaxCredits = pendingCredits
                            )
                        }.onSuccess { bitmaps ->
                            results.forEach { runCatching { it.recycle() } }
                            results = bitmaps
                            bitmaps.forEach { bitmap -> onImageCreated(bitmap, pendingPrompt) }
                            status = if (bitmaps.size == 1) "تصویر ساخته شد." else "${bitmaps.size} تصویر ساخته شد."
                        }.onFailure { failure ->
                            error = failure.message ?: "ساخت تصویر ناموفق بود."
                            status = ""
                        }
                        generating = false
                    }
                }) { Text("تأیید و ساخت", color = SupraGlass.Ice) }
            },
            dismissButton = { TextButton(onClick = { confirmCost = false }) { Text("انصراف") } }
        )
    }

    DisposableEffect(Unit) {
        onDispose {
            references.forEach { runCatching { it.bitmap.recycle() } }
            results.forEach { runCatching { it.recycle() } }
        }
    }
}

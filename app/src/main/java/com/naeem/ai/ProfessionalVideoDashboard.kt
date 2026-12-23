package com.naeem.ai

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CloudDownload
import androidx.compose.material.icons.filled.Image as ImageIcon
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

private suspend fun encodeVideoStartFrame(context: android.content.Context, uri: Uri): String = withContext(Dispatchers.IO) {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    val boundsStream = context.contentResolver.openInputStream(uri)
        ?: throw IllegalStateException("خواندن تصویر آغازین ناموفق بود.")
    boundsStream.use { BitmapFactory.decodeStream(it, null, bounds) }
    require(bounds.outWidth > 0 && bounds.outHeight > 0) { "فایل تصویر معتبر نیست." }
    var sample = 1
    while (bounds.outWidth / sample > 1600 || bounds.outHeight / sample > 1600) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val bitmap = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        ?: throw IllegalStateException("آماده‌سازی تصویر آغازین ناموفق بود.")
    val scale = minOf(1f, 1600f / maxOf(bitmap.width, bitmap.height).toFloat())
    val resized = if (scale < 1f) Bitmap.createScaledBitmap(bitmap, (bitmap.width * scale).toInt().coerceAtLeast(1), (bitmap.height * scale).toInt().coerceAtLeast(1), true) else bitmap
    val output = ByteArrayOutputStream()
    var quality = 84
    do {
        output.reset()
        check(resized.compress(Bitmap.CompressFormat.JPEG, quality, output)) { "فشرده‌سازی تصویر آغازین ناموفق بود." }
        quality -= 6
    } while (output.size() > 3_000_000 && quality >= 60)
    require(output.size() <= 3_000_000) { "حجم تصویر آغازین پس از فشرده‌سازی هنوز زیاد است." }
    if (resized !== bitmap) bitmap.recycle()
    resized.recycle()
    Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
}

// Reference-media controls are enabled only for the selected model's documented capabilities.
private fun referenceMediaDurationMs(context: android.content.Context, uri: Uri): Long {
    val retriever = MediaMetadataRetriever()
    return try {
        retriever.setDataSource(context, uri)
        retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
    } finally {
        runCatching { retriever.release() }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ProfessionalVideoDashboard(
    onClose: () -> Unit,
    gatewayUrl: String,
    accessToken: String,
    initialPrompt: String = "",
    freeOnly: Boolean = false,
    initialModelId: String = "",
    initialReferenceImageBase64: String? = null,
    onVideoCreated: (ByteArray, String, String) -> Unit = { _, _, _ -> }
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val api = remember(gatewayUrl, accessToken) { NetArzMediaGatewayClient(gatewayUrl, accessToken) }
    var models by remember { mutableStateOf<List<NetArzVideoModel>>(emptyList()) }
    var selected by remember { mutableStateOf<NetArzVideoModel?>(null) }
    var prompt by remember { mutableStateOf(initialPrompt) }
    var seconds by remember { mutableIntStateOf(4) }
    var size by remember { mutableStateOf("720x1280") }
    var ratio by remember { mutableStateOf("9:16") }
    var imageUri by remember { mutableStateOf<Uri?>(null) }
    var imageData by remember(initialReferenceImageBase64) {
        mutableStateOf(initialReferenceImageBase64?.substringAfter("base64,", initialReferenceImageBase64))
    }
    var referenceImageUris by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var referenceImagesData by remember { mutableStateOf<List<String>>(emptyList()) }
    var videoUri by remember { mutableStateOf<Uri?>(null) }
    var referenceVideoUrl by remember { mutableStateOf<String?>(null) }
    var videoUploading by remember { mutableStateOf(false) }
    var referenceAudioUris by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var referenceAudioData by remember { mutableStateOf<List<String>>(emptyList()) }
    var negativePrompt by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var running by remember { mutableStateOf(false) }
    var progress by remember { mutableIntStateOf(0) }
    var status by remember(initialReferenceImageBase64) {
        mutableStateOf(if (initialReferenceImageBase64.isNullOrBlank()) "یک مدل را انتخاب کن." else "تصویر پیوست‌شده از چت به‌عنوان فریم آغازین منتقل شد.")
    }
    var error by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf(false) }
    var showModelPicker by remember { mutableStateOf(false) }
    var wizardStep by remember { mutableIntStateOf(0) }
    var resultBytes by remember { mutableStateOf<ByteArray?>(null) }
    val promptBringIntoViewRequester = remember { BringIntoViewRequester() }

    fun refreshModels() {
        scope.launch {
            loading = true
            error = ""
            runCatching { api.videoModelCatalog() }
                .onSuccess { allModels ->
                    val requestedModelId = initialModelId.trim().takeUnless { it.equals("auto-free", true) }.orEmpty()
                    models = if (freeOnly) {
                        // Keep the live free lane first, but expose paid alternatives in this same
                        // screen when no free model is callable. Paid models are never auto-selected.
                        allModels
                    } else {
                        // Keep the explicitly selected external model (for example OpenRouter Veo)
                        // alongside the studio's native paid catalog. Previously this filter kept
                        // only gisoo:* models, silently dropping the model chosen in the chat bar.
                        allModels.filter { item ->
                            item.id.startsWith("gisoo:") ||
                                (requestedModelId.isNotBlank() && (
                                    item.id == requestedModelId ||
                                    item.id == "gisoo:$requestedModelId" ||
                                    item.id.removePrefix("gisoo:") == requestedModelId.removePrefix("gisoo:")
                                ))
                        }
                    }
                    if (selected == null && models.isNotEmpty()) {
                        val preferred = models.firstOrNull { item ->
                            item.id == requestedModelId ||
                                item.id == "gisoo:$requestedModelId" ||
                                item.id.removePrefix("gisoo:") == requestedModelId.removePrefix("gisoo:")
                        }
                        val recommended = if (freeOnly) {
                            models.firstOrNull { it.id.endsWith(":free") }
                        } else models.maxByOrNull { item ->
                            val key = (item.name + " " + item.id).lowercase()
                            when {
                                key.contains("veo 3.1") || key.contains("veo3.1") || key.contains("veo-3.1") -> 100
                                key.contains("seedance 2.5") || key.contains("seedance25") -> 95
                                key.contains("kling 3") -> 90
                                key.contains("gemini omni") -> 88
                                key.contains("seedance 2") -> 85
                                key.contains("veo") -> 80
                                else -> 50
                            }
                        }
                        if (requestedModelId.isNotBlank() && preferred == null) {
                            // Never silently substitute Alibaba/another provider when the user
                            // explicitly chose a different model in the composer.
                            selected = null
                            error = "مدل انتخاب‌شده «$requestedModelId» در فهرست ویدیوساز موجود نیست. برای جلوگیری از تولید با مدل اشتباه، مدل دیگری خودکار انتخاب نشد."
                        } else {
                            selected = preferred ?: recommended ?: models.firstOrNull()?.takeUnless { freeOnly && !it.id.endsWith(":free") }
                            seconds = selected?.seconds?.firstOrNull() ?: 4
                            size = selected?.sizes?.firstOrNull() ?: "720x1280"
                        }
                    } else if (selected != null && models.none { it.id == selected?.id }) {
                        selected = null
                    }
                    status = when {
                        models.isNotEmpty() && freeOnly && models.any { it.id.endsWith(":free") } -> "مدل رایگان در اولویت است؛ از فهرست بالا می‌توانی مدل‌های جایگزین را هم ببینی. مدل پولی فقط با انتخاب و تأیید تو اجرا می‌شود."
                        models.isNotEmpty() && freeOnly -> "مدل رایگان فعلاً در دسترس نیست؛ از فهرست بالا یک جایگزین انتخاب کن. قبل از ساخت، هزینه نمایش داده می‌شود و بدون تأیید تو چیزی اجرا نمی‌شود."
                        models.isNotEmpty() -> "مدل‌های حرفه‌ای پولی EMA؛ برآورد هزینه پیش از شروع نمایش داده می‌شود."
                        freeOnly -> "فعلاً مدلی در فهرست حساب پیدا نشد. می‌توانی بعداً دوباره بررسی کنی یا از منوی پایین مدل دیگری انتخاب کنی."
                        else -> "مدل حرفه‌ای پولی در دسترس نیست؛ فهرست را دوباره بررسی کن."
                    }
                }
                .onFailure { error = it.message ?: "دریافت فهرست مدل‌ها ناموفق بود." }
            loading = false
        }
    }
    LaunchedEffect(gatewayUrl, accessToken) { if (accessToken.isNotBlank()) refreshModels() }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            imageUri = uri
            imageData = null
            error = ""
            scope.launch {
                runCatching { encodeVideoStartFrame(context, uri) }
                    .onSuccess { imageData = it; error = "" }
                    .onFailure { imageData = null; error = it.message ?: "خواندن تصویر ناموفق بود." }
            }
        }
    }
    val videoPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            // OpenDocument grants a durable read permission for cloud and local document providers.
            runCatching {
                context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            videoUri = uri
            referenceVideoUrl = null
            error = ""
            scope.launch {
                videoUploading = true
                runCatching {
                    val duration = withContext(Dispatchers.IO) { referenceMediaDurationMs(context, uri) }
                    require(duration in 2_000L..15_000L) { "مدت ویدیوی مرجع باید بین ۲ تا ۱۵ ثانیه باشد." }
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            val output = ByteArrayOutputStream()
                            val buffer = ByteArray(64 * 1024)
                            var total = 0L
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                total += count
                                require(total <= 50L * 1024L * 1024L) { "حجم ویدیوی مرجع نباید بیشتر از ۵۰ مگابایت باشد." }
                                output.write(buffer, 0, count)
                            }
                            output.toByteArray()
                        } ?: throw IllegalStateException("فایل ویدیوی انتخاب‌شده قابل خواندن نیست؛ از حافظه گوشی دوباره انتخابش کن.")
                    }
                    val name = runCatching {
                        context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                            if (cursor.moveToFirst()) cursor.getString(0) else null
                        }
                    }.getOrNull()?.takeIf { it.isNotBlank() } ?: "reference-video.mp4"
                    val detectedMime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
                    val mime = when {
                        detectedMime == "video/mp4" || detectedMime == "video/quicktime" -> detectedMime
                        name.endsWith(".mov", ignoreCase = true) -> "video/quicktime"
                        else -> "video/mp4"
                    }
                    api.uploadReferenceVideo(name, mime, bytes)
                }.onSuccess { referenceVideoUrl = it; error = ""; status = "ویدیوی مرجع با موفقیت بارگذاری شد و آماده ارسال است." }
                    .onFailure { videoUri = null; referenceVideoUrl = null; error = it.message ?: "بارگذاری ویدیوی مرجع ناموفق بود." }
                videoUploading = false
            }
        }
    }
    val referenceImagesPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris ->
        if (uris.isNotEmpty()) scope.launch {
            val chosen = uris.take((selected?.maxReferenceImages ?: 3).coerceIn(1, 3))
            runCatching {
                val uploaded = mutableListOf<String>()
                for (uri in chosen) {
                    val name = uri.lastPathSegment?.substringAfterLast('/') ?: "reference-image.jpg"
                    val detectedMime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
                    val mime = when {
                        detectedMime == "image/jpeg" || detectedMime == "image/png" || detectedMime == "image/webp" -> detectedMime
                        name.endsWith(".png", ignoreCase = true) -> "image/png"
                        name.endsWith(".webp", ignoreCase = true) -> "image/webp"
                        else -> "image/jpeg"
                    }
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: throw IllegalStateException("خواندن تصویر مرجع ناموفق بود.")
                    }
                    uploaded += api.uploadReferenceMedia(name, mime, bytes)
                }
                uploaded
            }.onSuccess { referenceImageUris = chosen; referenceImagesData = it; error = "" }
                .onFailure { referenceImageUris = emptyList(); referenceImagesData = emptyList(); error = it.message ?: "بارگذاری تصاویر مرجع ناموفق بود." }
        }
    }
    val referenceAudioPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris ->
        if (uris.isNotEmpty()) scope.launch {
            val chosen = uris.take((selected?.maxReferenceAudio ?: 3).coerceIn(1, 3))
            runCatching {
                val uploaded = mutableListOf<String>()
                for (uri in chosen) {
                    val name = uri.lastPathSegment?.substringAfterLast('/') ?: "reference-audio.mp3"
                    val detectedMime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
                    val mime = when {
                        detectedMime in setOf("audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav") -> detectedMime
                        name.endsWith(".wav", ignoreCase = true) -> "audio/wav"
                        else -> "audio/mpeg"
                    }
                    val duration = withContext(Dispatchers.IO) { referenceMediaDurationMs(context, uri) }
                    require(duration in 2_000L..15_000L) { "مدت هر فایل صوت مرجع باید بین ۲ تا ۱۵ ثانیه باشد." }
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: throw IllegalStateException("خواندن فایل صوت مرجع ناموفق بود.")
                    }
                    val normalizedMime = if (mime.contains("wav")) "audio/wav" else "audio/mpeg"
                    uploaded += api.uploadReferenceMedia(name, normalizedMime, bytes)
                }
                uploaded
            }.onSuccess { referenceAudioUris = chosen; referenceAudioData = it; error = "" }
                .onFailure { referenceAudioUris = emptyList(); referenceAudioData = emptyList(); error = it.message ?: "بارگذاری فایل‌های صوت مرجع ناموفق بود." }
        }
    }
    val savePicker = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("video/mp4")) { uri ->
        val bytes = resultBytes
        if (uri != null && bytes != null) scope.launch {
            runCatching {
                withContext(Dispatchers.IO) {
                    context.contentResolver.openOutputStream(uri, "w")?.use { it.write(bytes) }
                        ?: throw IllegalStateException("محل ذخیره فایل باز نشد.")
                }
            }.onSuccess { status = "ویدیو با موفقیت ذخیره شد." }
                .onFailure { error = it.message ?: "ذخیره ویدیو ناموفق بود." }
            resultBytes = null
        }
    }

    val bg = Color.Transparent
    val panel = SupraGlass.Glass
    val muted = SupraGlass.Muted
    val silver = SupraGlass.Silver

    Column(Modifier.fillMaxSize().background(bg).imePadding().padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box {
                IconButton(onClick = {
                    if (running) return@IconButton
                    if (models.isNotEmpty()) showModelPicker = true else onClose()
                }, enabled = !running) {
                    Icon(
                        if (models.isNotEmpty()) Icons.Default.Add else Icons.Default.ArrowBack,
                        if (models.isNotEmpty()) "انتخاب مدل دیگر" else "بازگشت",
                        tint = silver
                    )
                }
                DropdownMenu(
                    expanded = showModelPicker,
                    onDismissRequest = { showModelPicker = false }
                ) {
                    Column(
                        Modifier.widthIn(min = 270.dp, max = 330.dp)
                            .heightIn(max = 420.dp)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        models.forEach { item ->
                            DropdownMenuItem(
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(cleanEmaModelName(item.name), color = Color.White, fontWeight = FontWeight.SemiBold)
                                        if (item.description.isNotBlank()) Text(item.description, color = muted, style = MaterialTheme.typography.labelSmall, maxLines = 2)
                                        Text(
                                            buildList {
                                                if (item.id.endsWith(":free")) add("رایگان")
                                                else add("پولی · نیازمند تأیید")
                                                if (item.imageInput) add("ورودی تصویر")
                                                if (item.videoInput) add("ورودی ویدیو")
                                                if (item.audio) add("صدا")
                                            }.joinToString(" • "),
                                            color = if (item.id.endsWith(":free")) Color(0xFFBCE4C5) else SupraGlass.Ice,
                                            style = MaterialTheme.typography.labelSmall
                                        )
                                    }
                                },
                                onClick = {
                                    selected = item
                                    wizardStep = 0
                                    seconds = item.seconds.firstOrNull() ?: 8
                                    size = item.sizes.firstOrNull() ?: "720x1280"
                                    // Preserve the user's prompt and the image attached in the chat.
                                    referenceImageUris = emptyList()
                                    referenceImagesData = emptyList()
                                    videoUri = null
                                    referenceVideoUrl = null
                                    referenceAudioUris = emptyList()
                                    referenceAudioData = emptyList()
                                    negativePrompt = ""
                                    error = if (!imageData.isNullOrBlank() && !item.imageInput)
                                        "این مدل ورودی تصویر را پشتیبانی نمی‌کند؛ تصویر مرجع نگه داشته شده اما برای این مدل قابل ارسال نیست."
                                    else ""
                                    showModelPicker = false
                                }
                            )
                        }
                    }
                }
            }
            Column(Modifier.weight(1f)) {
                Text("ویدیوساز هوشیار", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                Text(selected?.name?.let(::cleanEmaModelName) ?: "انتخاب مدل ساخت ویدیو", color = muted, style = MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.Default.AutoAwesome, null, tint = SupraGlass.Ice)
        }

        Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (accessToken.isBlank()) Text(if (freeOnly) "برای استفاده از ویدیوساز رایگان ابتدا وارد حساب ایما شو." else "برای استفاده از تولید ویدیوی حرفه‌ای ابتدا وارد حساب ایما شو.", color = Color(0xFFFFB2A8), style = MaterialTheme.typography.bodySmall)

        if (selected == null) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("مدل موردنظرت را انتخاب کن", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("با انتخاب هر مدل، وارد صفحه تنظیمات اختصاصی آن می‌شوی.", color = muted, style = MaterialTheme.typography.bodySmall)
                }
                IconButton(onClick = { refreshModels() }, enabled = !loading) { Icon(Icons.Default.Refresh, "به‌روزرسانی", tint = silver) }
            }
            if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
            if (models.isEmpty() && !loading) {
                Text(if (freeOnly) "فعلاً مدل ویدیوساز رایگان قابل‌استفاده‌ای برای حساب پیدا نشد. مدل‌های حرفه‌ای پولی در بخش جداگانه باقی می‌مانند." else "فهرست مدل‌های ویدیویی دریافت نشد؛ اتصال را بررسی و دوباره تلاش کن.", color = muted)
            } else if (models.isNotEmpty()) {
                OutlinedButton(
                    onClick = { showModelPicker = true },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = silver)
                ) {
                    Text("انتخاب از فهرست مدل‌ها", modifier = Modifier.weight(1f))
                    Icon(Icons.Default.ArrowDropDown, contentDescription = null)
                }
                Text("تعداد مدل‌های در دسترس: ${models.size}", color = muted, style = MaterialTheme.typography.labelSmall)
            }
        } else {
            val model = selected!!
            Surface(color = Color(0xFF17271F), shape = RoundedCornerShape(13.dp)) {
                Column(Modifier.padding(9.dp)) {
                    Text(cleanEmaModelName(model.name), color = Color(0xFFBCE4C5), fontWeight = FontWeight.Bold)
                    Text(model.description.ifBlank { "تنظیمات این صفحه بر اساس قابلیت‌های اعلام‌شده برای این مدل نمایش داده می‌شود." }, color = Color(0xFFD2DBD4), style = MaterialTheme.typography.bodySmall)
                }
            }
            when (wizardStep) {
                0 -> {
                    Text("مرحله ۱ از ۴ · ایده ویدیو", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("اول بگو چه ویدیویی در ذهن داری؛ EMA بعدش سؤال‌های مخصوص همین مدل را می‌پرسد.", color = muted, style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(prompt, { prompt = it.take(4000) }, modifier = Modifier.fillMaxWidth().bringIntoViewRequester(promptBringIntoViewRequester).onFocusChanged { focus -> if (focus.isFocused) scope.launch { promptBringIntoViewRequester.bringIntoView() } }, minLines = 2, maxLines = 4, placeholder = { Text("موضوع، سوژه، اتفاق و حال‌وهوای ویدیو را توضیح بده…") }, colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = silver, unfocusedBorderColor = Color(0xFF46515F)))
                    Text("${prompt.length}/4000 نویسه", color = muted, style = MaterialTheme.typography.labelSmall)
                    Button(onClick = { wizardStep = 1 }, enabled = prompt.isNotBlank(), modifier = Modifier.fillMaxWidth()) { Text("ادامه · انتخاب فایل مرجع") }
                }
                1 -> {
                    Text("مرحله ۲ از ۴ · فایل مرجع", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("فقط ورودی‌هایی نمایش داده می‌شوند که مدل ${cleanEmaModelName(model.name)} پشتیبانی می‌کند. اگر مرجع نداری، مستقیم ادامه بده.", color = muted, style = MaterialTheme.typography.bodySmall)
                    if (imageData != null) {
                        Text("تصویر پیوست‌شده از چت به‌عنوان فریم آغازین استفاده می‌شود.", color = Color(0xFF9BD2A9), style = MaterialTheme.typography.labelSmall)
                        TextButton(onClick = { imageUri = null; imageData = null }) { Text("حذف تصویر آغازین") }
                    }
                    if (model.imageInput && imageData == null) {
                        OutlinedButton(onClick = { imagePicker.launch("image/*") }, enabled = !running && referenceImagesData.isEmpty() && referenceVideoUrl.isNullOrBlank() && videoUri == null && referenceAudioData.isEmpty(), modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Default.ImageIcon, null); Spacer(Modifier.width(7.dp)); Text(if (imageUri == null) "افزودن تصویر آغازین" else "تعویض تصویر آغازین")
                        }
                    }
                    if (model.referenceImages) {
                        Text("تصاویر مرجع (حداکثر ${model.maxReferenceImages})", color = Color.White, fontWeight = FontWeight.Bold)
                        OutlinedButton(onClick = { referenceImagesPicker.launch("image/*") }, enabled = !running && imageData == null, modifier = Modifier.fillMaxWidth()) { Text("انتخاب تصاویر مرجع") }
                        if (referenceImageUris.isNotEmpty()) {
                            Text("${referenceImageUris.size} تصویر انتخاب شده", color = Color(0xFF9BD2A9))
                            TextButton(onClick = { referenceImageUris = emptyList(); referenceImagesData = emptyList() }) { Text("حذف تصاویر") }
                        }
                    }
                    if (model.referenceVideo) {
                        Text("ویدیوی مرجع", color = Color.White, fontWeight = FontWeight.Bold)
                        OutlinedButton(onClick = { videoPicker.launch(arrayOf("video/mp4", "video/quicktime", "video/*")) }, enabled = !running && !videoUploading && imageData == null, modifier = Modifier.fillMaxWidth()) { Text(if (videoUri == null) "افزودن ویدیوی مرجع" else "تعویض ویدیوی مرجع") }
                        if (videoUploading) LinearProgressIndicator(Modifier.fillMaxWidth())
                        if (videoUri != null) {
                            Text("ویدیوی مرجع بارگذاری شد.", color = Color(0xFF9BD2A9))
                            TextButton(onClick = { videoUri = null; referenceVideoUrl = null }) { Text("حذف ویدیو") }
                        }
                        Text("محدودیت این ابزار: MP4/MOV، مدت ۲ تا ۱۵ ثانیه، حداکثر ۵۰ مگابایت.", color = muted, style = MaterialTheme.typography.labelSmall)
                    }
                    if (model.referenceAudio) {
                        Text("صدای مرجع", color = Color.White, fontWeight = FontWeight.Bold)
                        OutlinedButton(onClick = { referenceAudioPicker.launch("audio/*") }, enabled = !running && (referenceImagesData.isNotEmpty() || !referenceVideoUrl.isNullOrBlank()), modifier = Modifier.fillMaxWidth()) { Text("انتخاب فایل صوتی MP3/WAV") }
                        if (referenceAudioUris.isNotEmpty()) {
                            Text("${referenceAudioUris.size} فایل صوتی انتخاب شده", color = Color(0xFF9BD2A9))
                            TextButton(onClick = { referenceAudioUris = emptyList(); referenceAudioData = emptyList() }) { Text("حذف صدا") }
                        }
                    }
                    if (referenceVideoUrl != null || referenceImagesData.isNotEmpty() || referenceAudioData.isNotEmpty()) {
                        Text("فایل‌های مرجع در فضای خصوصی EMA بارگذاری می‌شوند.", color = muted, style = MaterialTheme.typography.labelSmall)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { wizardStep = 0 }, modifier = Modifier.weight(1f)) { Text("قبلی") }
                        Button(onClick = { wizardStep = 2 }, enabled = !videoUploading, modifier = Modifier.weight(1f)) { Text("ادامه") }
                    }
                }
                2 -> {
                    Text("مرحله ۳ از ۴ · تنظیمات خروجی", color = Color.White, fontWeight = FontWeight.Bold)
                    Surface(color = panel, shape = RoundedCornerShape(13.dp)) {
                        Column(Modifier.padding(9.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (model.seconds.isNotEmpty()) {
                                Text("مدت ویدیو", color = muted)
                                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                    model.seconds.forEach { v -> FilterChip(selected = seconds == v, onClick = { seconds = v }, enabled = !running, label = { Text("${v} ثانیه") }) }
                                }
                            }
                            if (model.sizes.isNotEmpty()) {
                                Text("کیفیت و ابعاد", color = muted)
                                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                    model.sizes.forEach { v -> FilterChip(selected = size == v, onClick = { size = v }, enabled = !running, label = { Text(v) }) }
                                }
                            }
                            if (model.audio) Text("این مدل خروجی همراه صدا تولید می‌کند.", color = Color(0xFF9BD2A9), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { wizardStep = 1 }, modifier = Modifier.weight(1f)) { Text("قبلی") }
                        Button(onClick = { wizardStep = 3 }, modifier = Modifier.weight(1f)) { Text("ادامه · بررسی نهایی") }
                    }
                }
                else -> {
                    Text("مرحله ۴ از ۴ · بررسی و تولید", color = Color.White, fontWeight = FontWeight.Bold)
                    if (model.supportsNegativePrompt) {
                        Text("چه چیزی در ویدیو نباشد؟ (اختیاری)", color = Color.White, fontWeight = FontWeight.SemiBold)
                        OutlinedTextField(negativePrompt, { negativePrompt = it.take(2000) }, modifier = Modifier.fillMaxWidth(), minLines = 2, placeholder = { Text("مثلاً نوشته، واترمارک یا اشیای ناخواسته…") }, colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = silver, unfocusedBorderColor = Color(0xFF46515F)))
                    }
                    Text("مدل: ${cleanEmaModelName(model.name)}\nمدت: ${seconds} ثانیه\nابعاد: ${size}\nتعداد خروجی: یک ویدیو", color = Color.White, style = MaterialTheme.typography.bodyMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { wizardStep = 2 }, modifier = Modifier.weight(1f)) { Text("قبلی") }
                        Button(
                            onClick = { confirm = true },
                            enabled = !running && accessToken.isNotBlank() && prompt.isNotBlank() &&
                                (!model.id.startsWith("gisoo:") || (model.pricePerSecondCredits > 0 || model.pricePerMinuteCredits > 0 || model.pricePerRequestCredits > 0)) &&
                                (model.seconds.isEmpty() || seconds in model.seconds) &&
                                (model.sizes.isEmpty() || size in model.sizes) &&
                                (imageData.isNullOrBlank() || model.imageInput) &&
                                (referenceAudioData.isEmpty() || imageData != null || referenceImagesData.isNotEmpty() || referenceVideoUrl != null) && !videoUploading,
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(containerColor = silver, contentColor = Color(0xFF111722))
                        ) { Text("آماده تولید") }
                    }
                }
            }
        }

        if (running) {
            LinearProgressIndicator(progress = { progress / 100f }, modifier = Modifier.fillMaxWidth())
            Text("در حال تولید: $progress٪", color = Color.White)
        }
        if (status.isNotBlank()) Text(status, color = muted, style = MaterialTheme.typography.bodySmall)
        if (error.isNotBlank()) Text(error, color = Color(0xFFFFB2A8), style = MaterialTheme.typography.bodySmall)
        if (resultBytes != null) Button(onClick = { savePicker.launch("Supra-Video-${System.currentTimeMillis()}.mp4") }, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Default.CloudDownload, null); Spacer(Modifier.width(7.dp)); Text("دانلود ویدیو")
        }
        }
    }

    if (confirm && selected != null) {
        val model = selected!!
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text("تأیید تولید") },
            text = {
                val charge = if (model.id.endsWith(":free")) {
                    "این مدل از سهمیه رایگان Experiential استفاده می‌کند. اگر سهمیه تمام شود، درخواست متوقف می‌شود و به مدل پولی منتقل نخواهد شد."
                } else {
                    val unitEstimate = when {
                        model.pricePerSecondCredits > 0 -> model.pricePerSecondCredits * seconds
                        model.pricePerMinuteCredits > 0 -> model.pricePerMinuteCredits * seconds / 60.0
                        else -> model.pricePerRequestCredits
                    }
                    val estimate = unitEstimate * (model.sizeMultipliers[size] ?: 1.0)
                    if (estimate > 0) "حداکثر هزینه‌ای که تأیید می‌کنی: حدود ${String.format(java.util.Locale.US, "%.0f", kotlin.math.ceil(estimate * 1.15))} کردیت. اگر هزینه واقعی از این سقف بیشتر باشد، درخواست متوقف می‌شود."
                    else "تعرفه این مدل مشخص نیست؛ برای جلوگیری از هزینه نامعلوم، امکان شروع تولید غیرفعال است."
                }
                Text("مدل: ${cleanEmaModelName(model.name)}\nمدت: $seconds ثانیه\nاندازه: $size\n\n$charge")
            },
            confirmButton = {
                TextButton(onClick = {
                    confirm = false; running = true; progress = 0; error = ""; resultBytes = null; status = "در حال ارسال درخواست…"
                    scope.launch {
                        try {
                            val referenceInstructions = buildList {
                                if (referenceVideoUrl != null) add("Use [Video 1] as the motion and camera reference.")
                                referenceImagesData.indices.forEach { index -> add("Use [Image ${index + 1}] as a visual reference.") }
                                referenceAudioData.indices.forEach { index -> add("Use [Audio ${index + 1}] as an audio reference; follow its intended role described in the prompt.") }
                            }.joinToString(" ")
                            val visualSourceInstructions = if (!imageData.isNullOrBlank()) {
                                "\n\nUse the supplied image as the actual visual source for this video. Follow the user's requested scene, subject movement, and camera direction. Preserve the source subject's distinctive design, colors, texture, proportions, and important details. Do not replace the request with a generic zoom-only effect unless the user explicitly asks for zoom."
                            } else ""
                            val finalPrompt = prompt.trim() + visualSourceInstructions +
                                if (referenceInstructions.isBlank()) "" else "\n\n" + referenceInstructions
                            val unitEstimate = when {
                                model.pricePerSecondCredits > 0 -> model.pricePerSecondCredits * seconds
                                model.pricePerMinuteCredits > 0 -> model.pricePerMinuteCredits * seconds / 60.0
                                else -> model.pricePerRequestCredits
                            }
                            val estimate = unitEstimate * (model.sizeMultipliers[size] ?: 1.0)
                            val approvedMaxCredits = if (model.id.endsWith(":free")) 0L
                                else kotlin.math.ceil(estimate * 1.15).toLong().coerceAtLeast(1L)
                            val job = api.createVideo(
                                model.id, finalPrompt, seconds, size, imageData,
                                referenceImagesData, referenceVideoUrl, referenceAudioData, negativePrompt,
                                approvedMaxCredits = approvedMaxCredits
                            )
                            status = if (model.id.endsWith(":free")) "درخواست رایگان Experiential پذیرفته شد؛ در حال ساخت ویدیو…" else "درخواست پذیرفته شد؛ اعتبار لازم رزرو شد و پس از محاسبه مصرف واقعی تسویه می‌شود."
                            val bytes = api.waitForVideo(job.id) { update ->
                                withContext(Dispatchers.Main) {
                                    progress = update.progress
                                    status = when (update.status) {
                                        "queued" -> "در صف پردازش…"
                                        "in_progress" -> "در حال ساخت ویدیو…"
                                        else -> "وضعیت: ${update.status}"
                                    }
                                }
                            }
                            resultBytes = bytes
                            onVideoCreated(bytes, prompt.trim(), model.name)
                            progress = 100
                            status = "ویدیو آماده شد و در گالری EMA و همین گفتگو ذخیره شد."
                        } catch (e: Exception) {
                            error = e.message ?: "تولید ویدیو ناموفق بود."; status = "فرآیند تولید کامل نشد."
                        } finally { running = false }
                    }
                }) { Text("بله، تولید کن") }
            },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("انصراف") } }
        )
    }
}

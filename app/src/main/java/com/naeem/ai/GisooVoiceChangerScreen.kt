package com.naeem.ai

import android.media.MediaPlayer
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

@Composable
fun GisooVoiceChangerScreen(
    gatewayUrl: String,
    accessToken: String,
    selectedModel: String,
    isEnglish: Boolean,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val client = remember { GisooVoiceChangeClient() }
    var fileName by remember { mutableStateOf("") }
    var mimeType by remember { mutableStateOf("audio/mpeg") }
    var audioBytes by remember { mutableStateOf<ByteArray?>(null) }
    var voice by remember { mutableStateOf("george") }
    var removeNoise by remember { mutableStateOf(false) }
    var voicePriceRates by remember { mutableStateOf<Map<String, Double>>(emptyMap()) }
    var voiceModelName by remember { mutableStateOf("") }
    var effectiveVoiceModel by remember(selectedModel) { mutableStateOf(selectedModel) }
    var estimatedVoiceCredits by remember { mutableLongStateOf(0L) }
    var showVoiceCostConfirm by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var resultFile by remember { mutableStateOf<File?>(null) }
    var player by remember { mutableStateOf<MediaPlayer?>(null) }

    LaunchedEffect(gatewayUrl, accessToken, selectedModel, audioBytes) {
        if (accessToken.isNotBlank()) {
            runCatching { GisooCatalogClient(gatewayUrl, accessToken).models("audio_sts") }
                .onSuccess { catalog ->
                    val modelId = selectedModel.removePrefix("gisoo:")
                    val selected = catalog.firstOrNull { it.id == modelId || it.id == selectedModel }
                        ?: catalog.firstOrNull { it.pricingRates.isNotEmpty() }
                    if (selected != null) {
                        effectiveVoiceModel = if (selected.id.startsWith("gisoo:")) selected.id else "gisoo:" + selected.id
                        voiceModelName = selected.name
                    } else {
                        voiceModelName = modelId
                        error = if (isEnglish) "No active voice-conversion model with a valid price is available." else "مدل فعال تغییر صدا با تعرفهٔ معتبر در فهرست سرویس پیدا نشد."
                    }
                    voicePriceRates = selected?.pricingRates.orEmpty()
                    val minutes = maxOf(1, kotlin.math.ceil((audioBytes?.size ?: 360000).toDouble() * 4.0 / 3.0 / 480000.0).toInt())
                    val rates = voicePriceRates
                    val estimate = when {
                        (rates["per_minute"] ?: rates["per_minute_usd"] ?: rates["usd_per_minute"] ?: 0.0) > 0 -> (rates["per_minute"] ?: rates["per_minute_usd"] ?: rates["usd_per_minute"] ?: 0.0) * minutes
                        (rates["per_second"] ?: 0.0) > 0 -> (rates["per_second"] ?: 0.0) * minutes * 60
                        (rates["input_per_million"] ?: rates["output_per_million"] ?: 0.0) > 0 -> (rates["input_per_million"] ?: rates["output_per_million"] ?: 0.0) * 500 * minutes / 1_000_000.0
                        else -> 0.0
                    }
                    estimatedVoiceCredits = kotlin.math.ceil(estimate * 1.15).toLong().coerceAtLeast(0L)
                }
                .onFailure {
                    error = if (isEnglish) "Could not load the live voice-conversion catalogue. Please retry later." else "فهرست زندهٔ مدل‌های تغییر صدا دریافت نشد؛ اتصال را بررسی کن و دوباره تلاش کن."
                }
        }
    }

    DisposableEffect(player) {
        onDispose {
            runCatching { player?.stop() }
            runCatching { player?.release() }
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            scope.launch {
                loading = true
                error = ""
                status = if (isEnglish) "Reading audio file…" else "در حال خواندن فایل صوتی…"
                runCatching {
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: throw IllegalStateException("خواندن فایل ممکن نشد.")
                    }
                    require(bytes.size in 1024..(24 * 1024 * 1024)) { "حجم فایل باید کمتر از ۲۴ مگابایت باشد." }
                    audioBytes = bytes
                    fileName = uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() } ?: "voice-input"
                    mimeType = context.contentResolver.getType(uri) ?: "audio/mpeg"
                    resultFile = null
                    status = if (isEnglish) "Audio ready: ${bytes.size / 1024} KB" else "فایل آماده است: ${bytes.size / 1024} کیلوبایت"
                }.onFailure {
                    audioBytes = null
                    error = it.message ?: "خواندن فایل صوتی ناموفق بود."
                    status = ""
                }
                loading = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF080D17)).statusBarsPadding().navigationBarsPadding().padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("EMA · VOICE LAB", color = Color(0xFF8DE6C3), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Text(if (isEnglish) "Voice changer" else "استودیوی تغییر صدا", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text(voiceModelName.ifBlank { selectedModel.removePrefix("gisoo:") }, color = Color(0xFFB7C7D8), style = MaterialTheme.typography.labelSmall)
            }
            IconButton(onClick = onClose) { Icon(Icons.Default.Close, null, tint = Color.White) }
        }

        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF183C3B)), shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(if (isEnglish) "Transform a recording with EMA" else "یک فایل صوتی بده و صدای خروجی را با هوش مصنوعی EMA تغییر بده", color = Color.White, fontWeight = FontWeight.Bold)
                Text(if (isEnglish) "The selected model and actual usage are billed through your EMA wallet." else "هزینه بر اساس مدل و مدت فایل محاسبه و از کیف پول ایما کسر می‌شود؛ مدیر هم مانند سایر کاربران هزینه می‌پردازد.", color = Color(0xFFC7D8D6), style = MaterialTheme.typography.bodySmall)
            }
        }

        OutlinedButton(onClick = { picker.launch(arrayOf("audio/*")) }, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Default.AudioFile, null); Spacer(Modifier.width(8.dp))
            Text(if (fileName.isBlank()) (if (isEnglish) "Choose audio file" else "انتخاب فایل صوتی") else fileName, maxLines = 1)
        }
        OutlinedTextField(
            value = voice, onValueChange = { voice = it }, modifier = Modifier.fillMaxWidth(),
            label = { Text(if (isEnglish) "Target voice ID" else "شناسه صدای مقصد") },
            supportingText = { Text(if (isEnglish) "Example: george, sarah, heba" else "مثال: george، sarah، heba") },
            singleLine = true
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = removeNoise, onCheckedChange = { removeNoise = it })
            Text(if (isEnglish) "Remove background noise" else "حذف نویز پس‌زمینه", color = Color.White)
        }
        Button(
            onClick = { showVoiceCostConfirm = true },
            enabled = audioBytes != null && !loading && effectiveVoiceModel.isNotBlank() && estimatedVoiceCredits > 0,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8DE6C3), contentColor = Color(0xFF09221D))
        ) {
            if (loading) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            else Text(if (isEnglish) "Convert voice" else "تغییر صدا", fontWeight = FontWeight.Bold)
        }
        if (audioBytes != null) Text(if (estimatedVoiceCredits > 0) "حداکثر هزینهٔ قابل تأیید: حدود " + java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(estimatedVoiceCredits) + " کردیت" else "تعرفه این مدل دریافت نشده؛ امکان اجرا وجود ندارد.", color = if (estimatedVoiceCredits > 0) Color(0xFFFFD28A) else Color(0xFFFFB4A9), style = MaterialTheme.typography.bodySmall)
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Color(0xFF8DE6C3))
        if (status.isNotBlank()) Text(status, color = Color(0xFFB9E5C9), style = MaterialTheme.typography.bodySmall)
        if (error.isNotBlank()) Text(error, color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodySmall)
        resultFile?.let { file ->
            OutlinedButton(
                onClick = {
                    runCatching {
                        player?.release()
                        player = MediaPlayer().apply {
                            setDataSource(file.absolutePath)
                            prepare()
                            start()
                        }
                    }.onFailure { error = it.message ?: "پخش فایل ممکن نشد." }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.PlayArrow, null); Spacer(Modifier.width(8.dp))
                Text(if (isEnglish) "Play converted audio" else "پخش صدای تبدیل‌شده")
            }
        }
        Spacer(Modifier.weight(1f))
        Text(if (isEnglish) "Audio files up to 24 MB are supported." else "فایل‌های صوتی تا حجم ۲۴ مگابایت پشتیبانی می‌شوند.", color = Color(0xFF7F90A3), style = MaterialTheme.typography.labelSmall)
    }
    if (showVoiceCostConfirm) {
        AlertDialog(
            onDismissRequest = { showVoiceCostConfirm = false },
            title = { Text("تأیید هزینه تغییر صدا") },
            text = { Text("مدل: " + voiceModelName + "\nحداکثر هزینه‌ای که تأیید می‌کنی: " + java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(estimatedVoiceCredits) + " کردیت. اگر هزینه واقعی از این سقف بیشتر شود، درخواست متوقف خواهد شد.") },
            confirmButton = { TextButton(onClick = {
                showVoiceCostConfirm = false
                val bytes = audioBytes ?: return@TextButton
                scope.launch {
                    loading = true
                    error = ""
                    status = if (isEnglish) "Sending audio to EMA…" else "در حال پردازش فایل صوتی…"
                    runCatching {
                        val output = client.convert(gatewayUrl, accessToken, effectiveVoiceModel, voice, fileName, mimeType, bytes, removeNoise, approvedMaxCredits = estimatedVoiceCredits)
                        val file = File(context.cacheDir, "ema_voice_changed_" + System.currentTimeMillis() + ".mp3")
                        withContext(Dispatchers.IO) { file.writeBytes(output) }
                        resultFile = file
                        status = if (isEnglish) "Voice conversion complete · " + (output.size / 1024) + " KB" else "تغییر صدا انجام شد · " + (output.size / 1024) + " کیلوبایت"
                    }.onFailure { error = it.message ?: "تبدیل صدا ناموفق بود."; status = "" }
                    loading = false
                }
            }) { Text("تأیید و تبدیل") } },
            dismissButton = { TextButton(onClick = { showVoiceCostConfirm = false }) { Text("انصراف") } }
        )
    }
}

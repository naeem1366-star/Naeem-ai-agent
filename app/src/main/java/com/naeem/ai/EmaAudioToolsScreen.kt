package com.naeem.ai

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Send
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

private val EmaAudioBg = Color(0xFF080D17)
private val EmaAudioPanel = Color(0xFF172638)
private val EmaAudioMint = Color(0xFF9ADCCB)

@Composable
fun EmaTextToSpeechComposer(
    initialText: String = "",
    onClose: () -> Unit,
    onSpeak: (String) -> Unit
) {
    var text by remember(initialText) { mutableStateOf(initialText) }
    Column(
        Modifier.fillMaxSize().background(EmaAudioBg).statusBarsPadding().navigationBarsPadding()
            .verticalScroll(rememberScrollState()).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("EMA · VOICE STUDIO", color = EmaAudioMint, style = MaterialTheme.typography.labelSmall)
                Text("تبدیل متن به گفتار", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            }
            Icon(Icons.Default.GraphicEq, null, tint = EmaAudioMint, modifier = Modifier.size(28.dp))
        }
        Card(colors = CardDefaults.cardColors(containerColor = EmaAudioPanel), shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("متنت را بنویس تا ایما آن را با صدای طبیعی بخواند.", color = Color.White, fontWeight = FontWeight.SemiBold)
                Text("هزینهٔ تولید قبل از اجرا نمایش داده می‌شود و بدون تأیید تو صدایی ساخته نمی‌شود.", color = Color(0xFFB8C8D8), style = MaterialTheme.typography.bodySmall)
            }
        }
        OutlinedTextField(
            value = text, onValueChange = { text = it }, modifier = Modifier.fillMaxWidth().heightIn(min = 180.dp),
            label = { Text("متن موردنظر") }, placeholder = { Text("متنی را که می‌خواهی به صدا تبدیل شود وارد کن…") },
            minLines = 6, maxLines = 12,
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                focusedBorderColor = EmaAudioMint, unfocusedBorderColor = Color(0xFF526276),
                focusedLabelColor = EmaAudioMint, unfocusedLabelColor = Color(0xFF9EADBD),
                cursorColor = EmaAudioMint
            )
        )
        Button(
            onClick = { onSpeak(text.trim()) },
            enabled = text.isNotBlank() && text.trim().length <= 4096,
            modifier = Modifier.fillMaxWidth().height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = EmaAudioMint, contentColor = Color(0xFF09221D)),
            shape = RoundedCornerShape(14.dp)
        ) {
            Icon(Icons.Default.PlayArrow, null); Spacer(Modifier.width(8.dp)); Text("برآورد هزینه و ساخت صدا", fontWeight = FontWeight.Bold)
        }
        Text("حداکثر طول هر درخواست: ۴۰۹۶ نویسه", color = Color(0xFF8294A8), style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
fun EmaAudioTranscriptionComposer(
    gatewayUrl: String,
    accessToken: String,
    onClose: () -> Unit,
    onAnalyze: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val client = remember { GroqSpeechClient() }
    var audioFile by remember { mutableStateOf<File?>(null) }
    var fileName by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var transcript by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            loading = true
            error = ""
            status = "در حال آماده‌سازی فایل صوتی…"
            runCatching {
                val file = withContext(Dispatchers.IO) {
                    val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                        ?: throw IllegalStateException("خواندن فایل صوتی ممکن نشد.")
                    require(bytes.size in 1024..(24 * 1024 * 1024)) { "حجم فایل باید بین ۱ کیلوبایت تا ۲۴ مگابایت باشد." }
                    File(context.cacheDir, "ema_audio_${System.currentTimeMillis()}.upload").apply { writeBytes(bytes) }
                }
                audioFile = file
                fileName = uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() } ?: "audio"
                transcript = ""
                status = "فایل آمادهٔ تبدیل است."
            }.onFailure { error = it.message ?: "آماده‌سازی فایل ناموفق بود."; status = "" }
            loading = false
        }
    }
    Column(
        Modifier.fillMaxSize().background(EmaAudioBg).statusBarsPadding().navigationBarsPadding()
            .verticalScroll(rememberScrollState()).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("EMA · AUDIO LAB", color = EmaAudioMint, style = MaterialTheme.typography.labelSmall)
                Text("تحلیل و تبدیل فایل صوتی", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            }
            Icon(Icons.Default.GraphicEq, null, tint = EmaAudioMint, modifier = Modifier.size(28.dp))
        }
        Card(colors = CardDefaults.cardColors(containerColor = EmaAudioPanel), shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("فایل صوتی را انتخاب کن.", color = Color.White, fontWeight = FontWeight.SemiBold)
                Text("ایما گفتار فارسی را به متن تبدیل می‌کند؛ بعد می‌توانی متن به‌دست‌آمده را برای خلاصه‌سازی یا تحلیل به چت بفرستی.", color = Color(0xFFB8C8D8), style = MaterialTheme.typography.bodySmall)
            }
        }
        OutlinedButton(onClick = { picker.launch(arrayOf("audio/*")) }, modifier = Modifier.fillMaxWidth().height(50.dp)) {
            Icon(Icons.Default.AudioFile, null); Spacer(Modifier.width(8.dp))
            Text(if (fileName.isBlank()) "انتخاب فایل صوتی" else fileName, maxLines = 1)
        }
        Button(
            onClick = {
                val file = audioFile ?: return@Button
                scope.launch {
                    loading = true; error = ""; status = "در حال تبدیل گفتار به متن…"
                    runCatching { client.transcribeViaGateway(gatewayUrl, accessToken, file, "groq:whisper-large-v3-turbo") }
                        .onSuccess { transcript = it; status = "تبدیل با موفقیت انجام شد." }
                        .onFailure { error = it.message ?: "تبدیل گفتار ناموفق بود."; status = "" }
                    loading = false
                }
            },
            enabled = audioFile != null && !loading && accessToken.isNotBlank(),
            modifier = Modifier.fillMaxWidth().height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = EmaAudioMint, contentColor = Color(0xFF09221D)),
            shape = RoundedCornerShape(14.dp)
        ) {
            if (loading) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            else { Icon(Icons.Default.GraphicEq, null); Spacer(Modifier.width(8.dp)); Text("تبدیل گفتار به متن", fontWeight = FontWeight.Bold) }
        }
        if (status.isNotBlank()) Text(status, color = EmaAudioMint, style = MaterialTheme.typography.bodySmall)
        if (error.isNotBlank()) Text(error, color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodySmall)
        if (transcript.isNotBlank()) {
            OutlinedTextField(
                value = transcript, onValueChange = { transcript = it }, modifier = Modifier.fillMaxWidth(),
                label = { Text("متن استخراج‌شده") }, minLines = 5, maxLines = 12,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = EmaAudioMint, unfocusedBorderColor = Color(0xFF526276),
                    focusedLabelColor = EmaAudioMint, unfocusedLabelColor = Color(0xFF9EADBD)
                )
            )
            Button(onClick = { onAnalyze(transcript.trim()) }, enabled = transcript.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Default.Send, null); Spacer(Modifier.width(8.dp)); Text("تحلیل متن در گفت‌وگوی ایما")
            }
        }
        Text("فایل‌های صوتی تا ۲۴ مگابایت پشتیبانی می‌شوند.", color = Color(0xFF8294A8), style = MaterialTheme.typography.labelSmall)
    }
}

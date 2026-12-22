package com.ema.junior
import android.speech.tts.TextToSpeech
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale

data class MentorMessage(val role: String, val text: String)

@Composable
fun JuniorAiMentorScreen(messages: List<MentorMessage>, busy: Boolean, error: String?, onSend: (String) -> Unit, onRetry: () -> Unit) {
    var draft by remember { mutableStateOf("") }
    val context = LocalContext.current
    var speechReady by remember { mutableStateOf(false) }
    val speech = remember { TextToSpeech(context) { status -> speechReady = status == TextToSpeech.SUCCESS } }
    DisposableEffect(speech) { onDispose { speech.stop(); speech.shutdown() } }
    val suggestions = listOf("یه بازی با هم طراحی کنیم", "رباتیک رو از کجا شروع کنم؟", "این مسئله رو ساده توضیح بده")

    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(42.dp).clip(RoundedCornerShape(15.dp)).background(Brush.linearGradient(listOf(Color(0xFF315B73), Color(0xFF51416D)))), contentAlignment = Alignment.Center) {
                Icon(Icons.Rounded.AutoAwesome, null, tint = Color(0xFFFFD978), modifier = Modifier.size(23.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("ایما جونیور", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                Text("همراه هوشمند یادگیری و خلاقیت", color = Color(0xFFB8C6D9), fontSize = 10.sp)
            }
        }
        Text("اطلاعات شخصی و راه‌های تماس را در گفت‌وگو ننویس.", color = Color(0xFF9FAFC1), fontSize = 9.sp)

        if (messages.isEmpty()) {
            Column(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("سلام! چی دوست داری با هم یاد بگیریم؟", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                Text("سؤالت رو بنویس یا یکی از ایده‌ها رو انتخاب کن.", color = Color(0xFFB8C6D9), fontSize = 11.sp)
                suggestions.forEach { suggestion ->
                    Surface(onClick = { draft = suggestion }, shape = RoundedCornerShape(13.dp), color = Color(0xAA202B40),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x334D7892)), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(suggestion, color = Color(0xFFE7EEF8), fontSize = 11.sp, modifier = Modifier.weight(1f))
                            Text("←", color = Color(0xFFFFD978), fontSize = 15.sp)
                        }
                    }
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(11.dp)) {
                messages.takeLast(16).forEach { message ->
                    val isUser = message.role == "user"
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(15.dp))
                        .background(if (isUser) Color(0x772E3150) else Color(0x55233F4C))
                        .padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(if (isUser) "تو" else "ایما", color = if (isUser) Color(0xFFC9BDF4) else Color(0xFF8FE3D8), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        Text(message.text, color = Color(0xFFF2F4FA), fontSize = 12.sp, lineHeight = 19.sp)
                        if (!isUser) {
                            TextButton(onClick = {
                                if (speechReady) {
                                    val language = speech.setLanguage(Locale("fa", "IR"))
                                    if (language < 0) speech.language = Locale.getDefault()
                                    speech.speak(message.text, TextToSpeech.QUEUE_FLUSH, null, "ema-junior-answer")
                                }
                            }, enabled = speechReady, contentPadding = PaddingValues(horizontal = 0.dp, vertical = 0.dp)) {
                                Icon(Icons.Rounded.VolumeUp, null, tint = Color(0xFF8FE3D8), modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("بلند بخون", color = Color(0xFF8FE3D8), fontSize = 10.sp)
                            }
                        }
                    }
                }
            }
        }
        if (busy) {
            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                CircularProgressIndicator(Modifier.size(14.dp), color = Color(0xFF8FE3D8), strokeWidth = 2.dp)
                Spacer(Modifier.width(8.dp))
                Text("ایما داره فکر می‌کنه…", color = Color(0xFFB8C6D9), fontSize = 10.sp)
            }
        }
        if (!error.isNullOrBlank()) {
            Surface(shape = RoundedCornerShape(13.dp), color = Color(0xFF422A3D), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF9A627D))) {
                Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(error, color = Color(0xFFFFE4EC), fontSize = 10.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = onRetry) {
                        Icon(Icons.Rounded.Refresh, null, tint = Color.White, modifier = Modifier.size(15.dp))
                        Text("تلاش دوباره", color = Color.White, fontSize = 9.sp)
                    }
                }
            }
        }
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = draft, onValueChange = { if (it.length <= 1200) draft = it }, modifier = Modifier.weight(1f),
                placeholder = { Text("پیامت رو بنویس…", color = Color(0xFF9996AD), fontSize = 12.sp) },
                shape = RoundedCornerShape(17.dp), minLines = 1, maxLines = 4, enabled = !busy,
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = Color(0xFF6FB8B7), unfocusedBorderColor = Color(0xFF46566B), cursorColor = Color(0xFFFFD978),
                    focusedContainerColor = Color(0xDD151C29), unfocusedContainerColor = Color(0xDD151C29)))
            IconButton(onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                enabled = draft.isNotBlank() && !busy, modifier = Modifier.size(50.dp).clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFF477E9B), Color(0xFF387E79))))) {
                Icon(Icons.Rounded.Send, contentDescription = "ارسال پیام", tint = Color.White)
            }
        }
    }
}

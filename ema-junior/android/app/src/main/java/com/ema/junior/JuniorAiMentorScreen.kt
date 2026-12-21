package com.ema.junior

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import android.speech.tts.TextToSpeech
import java.util.Locale
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class MentorMessage(val role: String, val text: String)

@Composable
fun JuniorAiMentorScreen(
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    val context = LocalContext.current
    var speechReady by remember { mutableStateOf(false) }
    val speech = remember { TextToSpeech(context) { status -> speechReady = status == TextToSpeech.SUCCESS } }
    DisposableEffect(speech) {
        onDispose { speech.stop(); speech.shutdown() }
    }
    val suggestions = listOf("چطور یه بازی موبایلی بسازم؟", "رباتم حرکت نمی‌کنه؛ کمکم می‌کنی؟", "این مسئله ریاضی رو ساده توضیح بده", "برای ساخت انیمیشن از کجا شروع کنم؟")
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(26.dp),
            color = Color.Transparent,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF7056A6)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                Modifier.background(Brush.linearGradient(listOf(Color(0xFF39265F), Color(0xFF204A65), Color(0xFF5A365F))))
                    .padding(17.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(Modifier.size(48.dp).clip(RoundedCornerShape(17.dp)).background(Color(0x44FFFFFF)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.AutoAwesome, null, tint = Color(0xFFFFDF83), modifier = Modifier.size(27.dp))
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("از ایما بپرس", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                    Text("ایده‌هات رو با هم به قدم‌های کوچیک تبدیل می‌کنیم.", color = Color(0xFFE9E2F8), fontSize = 11.sp, lineHeight = 17.sp)
                }
            }
        }
        Surface(shape = RoundedCornerShape(16.dp), color = Color(0xD91C1B2A), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF48405D))) {
            Text(
                "من یک هوش مصنوعی‌ام، نه یک انسان. اطلاعات شخصی مثل شماره، نشانی، رمز یا نام مدرسه‌ات رو اینجا ننویس.",
                color = Color(0xFFC9C6D9), fontSize = 10.sp, lineHeight = 16.sp,
                modifier = Modifier.padding(12.dp)
            )
        }
        if (messages.isEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text("از کجا شروع کنیم؟", color = Color(0xFFF4F1FF), fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Text("هر چیزی که دوست داری یاد بگیری یا بسازی بپرس.", color = Color(0xFFBDB9D0), fontSize = 11.sp)
                suggestions.forEachIndexed { index, suggestion ->
                    val colors = listOf(Color(0xFF3B2C5D), Color(0xFF214451), Color(0xFF5B3A50), Color(0xFF3D4264))
                    Surface(
                        onClick = { draft = suggestion },
                        shape = RoundedCornerShape(16.dp),
                        color = colors[index],
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x446F6A91)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(Modifier.padding(horizontal = 13.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(suggestion, color = Color.White, fontSize = 12.sp, modifier = Modifier.weight(1f))
                            Text("←", color = Color(0xFFFFDA85), fontSize = 16.sp)
                        }
                    }
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                messages.takeLast(16).forEach { message ->
                    val isUser = message.role == "user"
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start) {
                        Surface(
                            shape = RoundedCornerShape(
                                topStart = 20.dp, topEnd = 20.dp,
                                bottomStart = if (isUser) 20.dp else 5.dp,
                                bottomEnd = if (isUser) 5.dp else 20.dp
                            ),
                            color = if (isUser) Color(0xFF3A3261) else Color(0xDD20263A),
                            border = androidx.compose.foundation.BorderStroke(1.dp, if (isUser) Color(0xFF7464A9) else Color(0xFF405A77)),
                            modifier = Modifier.fillMaxWidth(if (isUser) .88f else .96f)
                        ) {
                            Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                Text(if (isUser) "تو" else "ایما جونیور", color = if (isUser) Color(0xFFD8CCFF) else Color(0xFF8FE3E1), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                Text(message.text, color = Color(0xFFF4F2FA), fontSize = 12.sp, lineHeight = 20.sp)
                                if (!isUser) {
                                    TextButton(
                                        onClick = {
                                            if (speechReady) {
                                                val language = speech.setLanguage(Locale("fa", "IR"))
                                                if (language < 0) speech.language = Locale.getDefault()
                                                speech.speak(message.text, TextToSpeech.QUEUE_FLUSH, null, "ema-junior-answer")
                                            }
                                        },
                                        enabled = speechReady,
                                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)
                                    ) {
                                        Icon(Icons.Rounded.VolumeUp, contentDescription = null, tint = Color(0xFF8FE3E1), modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(5.dp))
                                        Text("بلند بخون", color = Color(0xFF8FE3E1), fontSize = 10.sp)
                                    }
                                }
                            }
                        }
                    }
                }
                if (busy) {
                    Surface(shape = RoundedCornerShape(17.dp), color = Color(0xDD20263A), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF405A77))) {
                        Row(Modifier.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(Modifier.size(15.dp), color = Color(0xFF8FE3E1), strokeWidth = 2.dp)
                            Spacer(Modifier.width(9.dp))
                            Text("دارم به سؤال تو فکر می‌کنم…", color = Color(0xFFD6D5E6), fontSize = 11.sp)
                        }
                    }
                }
                if (!error.isNullOrBlank()) {
                    Surface(shape = RoundedCornerShape(16.dp), color = Color(0xFF422A3D), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF9A627D))) {
                        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(error, color = Color(0xFFFFE4EC), fontSize = 11.sp, modifier = Modifier.weight(1f))
                            TextButton(onClick = onRetry) {
                                Icon(Icons.Rounded.Refresh, null, tint = Color.White, modifier = Modifier.size(16.dp))
                                Text("تلاش دوباره", color = Color.White, fontSize = 10.sp)
                            }
                        }
                    }
                }
            }
        }
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = draft,
                onValueChange = { if (it.length <= 1200) draft = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text("سؤالت رو اینجا بنویس…", color = Color(0xFF9996AD), fontSize = 12.sp) },
                shape = RoundedCornerShape(19.dp),
                minLines = 1,
                maxLines = 4,
                enabled = !busy,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = Color(0xFF8B79C2), unfocusedBorderColor = Color(0xFF514A6B),
                    cursorColor = Color(0xFFFFD978), focusedContainerColor = Color(0xDD1B1A2A),
                    unfocusedContainerColor = Color(0xDD1B1A2A)
                )
            )
            IconButton(
                onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                enabled = draft.isNotBlank() && !busy,
                modifier = Modifier.size(52.dp).clip(CircleShape).background(
                    Brush.linearGradient(listOf(Color(0xFF7D5AC6), Color(0xFF268D9B)))
                )
            ) {
                Icon(Icons.Rounded.Send, contentDescription = "ارسال سؤال", tint = Color.White)
            }
        }
        if (messages.isNotEmpty()) {
            Text("ایما جونیور برای راهنمایی و یادگیریه؛ برای موضوع‌های مهم یا خطرناک از یک بزرگسال مورداعتماد هم کمک بگیر.", color = Color(0xFF9F9BB2), fontSize = 9.sp, lineHeight = 14.sp)
        }
    }
}

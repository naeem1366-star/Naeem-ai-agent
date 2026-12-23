package com.ema.junior

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Send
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
import kotlinx.coroutines.delay

data class MentorMessage(val role: String, val text: String)

private val JuniorNavy = Color(0xFF101D32)
private val JuniorPanel = Color(0xFF1B2C46)
private val JuniorCyan = Color(0xFF62D9F2)
private val JuniorGold = Color(0xFFFFD978)

@Composable
fun JuniorAiMentorScreen(
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var animatedAnswer by remember { mutableStateOf("") }
    val context = LocalContext.current
    val latestAnswer = messages.lastOrNull { it.role != "user" }?.text.orEmpty()
    LaunchedEffect(latestAnswer, busy) {
        if (latestAnswer.isBlank()) {
            animatedAnswer = ""
        } else if (!busy) {
            animatedAnswer = ""
            latestAnswer.forEachIndexed { index, _ ->
                animatedAnswer = latestAnswer.substring(0, index + 1)
                delay(24)
            }
        }
    }

    val speechScrollState = rememberLazyListState()
    LaunchedEffect(animatedAnswer, busy) {
        if (animatedAnswer.isNotBlank()) speechScrollState.animateScrollToItem(0)
    }

    val answerIsAnimating = latestAnswer.isNotBlank() && animatedAnswer.length < latestAnswer.length
    val isNickSpeaking = busy || answerIsAnimating
    val mouthTransition = rememberInfiniteTransition(label = "nick-mouth")
    val mouthPhase by mouthTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(animation = tween(170), repeatMode = RepeatMode.Reverse),
        label = "nick-mouth-open"
    )
    val mouthHeight = if (isNickSpeaking) (4f + mouthPhase * 8f).dp else 4.dp
    // Keep the complete assistant reply in chat even while the speech bubble animates.
    val visibleMessages = messages.takeLast(30)

    Column(
        Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("ایما جونیور", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.weight(1f))
            Text("نیک، ربات ایما جونیور", color = JuniorCyan, fontSize = 10.sp)
        }

        // Nick: layered metallic 3D-style character; only the mouth moves while he is speaking.
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF182B49), Color(0xFF243B5C))))
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(Modifier.size(116.dp), contentAlignment = Alignment.Center) {
                Box(Modifier.size(108.dp).clip(CircleShape).background(
                    Brush.radialGradient(listOf(Color(0x665FDCEB), Color(0x223A70A0), Color.Transparent))
                ))
                Box(Modifier.padding(top = 72.dp).size(width = 35.dp, height = 29.dp)
                    .clip(RoundedCornerShape(12.dp)).background(Brush.verticalGradient(listOf(Color(0xFFB7C7D6), Color(0xFF52677F)))))
                Row(Modifier.fillMaxWidth().padding(horizontal = 2.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(21.dp, 39.dp).clip(RoundedCornerShape(10.dp)).background(Brush.horizontalGradient(listOf(Color(0xFF526A83), Color(0xFFDCE8F2), Color(0xFF526A83)))))
                    Box(Modifier.size(21.dp, 39.dp).clip(RoundedCornerShape(10.dp)).background(Brush.horizontalGradient(listOf(Color(0xFF526A83), Color(0xFFDCE8F2), Color(0xFF526A83)))))
                }
                Box(Modifier.size(91.dp, 99.dp).clip(RoundedCornerShape(34.dp))
                    .background(Brush.linearGradient(listOf(Color.White, Color(0xFFD8E5EF), Color(0xFF829CB5)))))
                Box(Modifier.padding(bottom = 79.dp).size(45.dp, 17.dp).clip(RoundedCornerShape(12.dp))
                    .background(Brush.verticalGradient(listOf(Color(0xFFFFE6A1), Color(0xFFB58B42)))))
                Row(Modifier.padding(top = 1.dp), horizontalArrangement = Arrangement.spacedBy(17.dp), verticalAlignment = Alignment.CenterVertically) {
                    repeat(2) {
                        Box(Modifier.size(15.dp, 20.dp).clip(RoundedCornerShape(8.dp))
                            .background(Brush.verticalGradient(listOf(Color(0xFF183D5B), Color(0xFF071827)))), contentAlignment = Alignment.TopEnd) {
                            Box(Modifier.padding(3.dp).size(4.dp).clip(CircleShape).background(Color.White))
                        }
                    }
                }
                Box(Modifier.padding(top = 42.dp).size(27.dp, mouthHeight).clip(RoundedCornerShape(50))
                    .background(Brush.verticalGradient(listOf(Color(0xFF071827), Color(0xFF24516A)))))
                Box(Modifier.padding(top = 76.dp).size(18.dp, 4.dp).clip(CircleShape).background(Color(0xFF4FC9D1)))
                Box(Modifier.padding(top = 91.dp).size(8.dp).clip(CircleShape).background(JuniorGold))
            }
            Box(Modifier.weight(1f)) {
                Surface(
                    color = Color(0xFFF2F6FC),
                    shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomEnd = 20.dp, bottomStart = 5.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, JuniorCyan.copy(alpha = .8f))
                ) {
                    Column(
                        Modifier.fillMaxWidth().heightIn(min = 86.dp, max = 154.dp)
                            .padding(horizontal = 11.dp, vertical = 9.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Text(
                            if (latestAnswer.isBlank()) "سلام، من نیک هستم، ربات ایما جونیور."
                            else if (busy) "دارم به سؤالت فکر می‌کنم…"
                            else "نیک در حال صحبت",
                            color = Color(0xFF248DA8),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold
                        )
                        LazyColumn(
                            state = speechScrollState,
                            modifier = Modifier.fillMaxWidth().weight(1f, fill = false)
                                .heightIn(max = 116.dp),
                            reverseLayout = true
                        ) {
                            item {
                                Text(
                                    if (latestAnswer.isBlank()) "سلام، من نیک هستم، ربات ایما جونیور."
                                    else if (busy) "دارم به سؤالت فکر می‌کنم…"
                                    else animatedAnswer,
                                    color = Color(0xFF172B46),
                                    fontSize = 12.sp,
                                    lineHeight = 19.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                        if (busy || answerIsAnimating) {
                            Text("•••", color = Color(0xFF248DA8), fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        Text("گفت‌وگوی بچه‌ها", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)

        if (visibleMessages.isEmpty()) {
            Text("پیام‌ها و جواب‌های نیک اینجا نمایش داده می‌شوند.", color = Color(0xFFB8C6D9), fontSize = 10.sp)
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxWidth().heightIn(min = 70.dp, max = 270.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                itemsIndexed(visibleMessages) { _, message ->
                    val isUser = message.role == "user"
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp))
                            .background(if (isUser) Color(0xFF263650) else Color(0xFF203D50))
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(if (isUser) "بچه‌ها" else "نیک", color = if (isUser) Color(0xFFC9BDF4) else JuniorCyan,
                            fontSize = 9.sp, fontWeight = FontWeight.Bold)
                        Text(message.text, color = Color(0xFFF2F4FA), fontSize = 11.sp, lineHeight = 16.sp)
                    }
                }
            }
        }

        if (!error.isNullOrBlank()) {
            Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFF422A3D)) {
                Row(Modifier.padding(9.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(error, color = Color(0xFFFFE4EC), fontSize = 10.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = onRetry) {
                        Icon(Icons.Rounded.Refresh, null, tint = Color.White, modifier = Modifier.size(14.dp))
                        Text("تلاش دوباره", color = Color.White, fontSize = 9.sp)
                    }
                }
            }
        }

        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            OutlinedTextField(
                value = draft,
                onValueChange = { if (it.length <= 1200) draft = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text("پیامت رو بنویس…", color = Color(0xFF9996AD), fontSize = 11.sp) },
                shape = RoundedCornerShape(16.dp),
                minLines = 1,
                maxLines = 3,
                enabled = !busy,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedBorderColor = JuniorCyan, unfocusedBorderColor = Color(0xFF46566B),
                    cursorColor = JuniorGold, focusedContainerColor = Color(0xDD151C29),
                    unfocusedContainerColor = Color(0xDD151C29)
                )
            )
            IconButton(
                onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                enabled = draft.isNotBlank() && !busy,
                modifier = Modifier.size(48.dp).clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFF477E9B), Color(0xFF387E79))))
            ) {
                Icon(Icons.Rounded.Send, contentDescription = "ارسال پیام", tint = Color.White)
            }
        }
    }
}

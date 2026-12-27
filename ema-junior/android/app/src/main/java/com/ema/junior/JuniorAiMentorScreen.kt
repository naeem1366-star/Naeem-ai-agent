package com.ema.junior

import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.ui.zIndex
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val JuniorSky = Color(0xFF76DFFF)
private val JuniorLilac = Color(0xFFB89BFF)
private val JuniorPink = Color(0xFFFFA9D7)
private val JuniorGold = Color(0xFFFFD37B)

/**
 * Nik's home is composed directly over the supplied Junior artwork.
 * Chat stays inline; feature shortcuts open the dedicated full-screen feature pages.
 */
@Composable
fun JuniorAiMentorScreen(
    onNavigate: (String) -> Unit,
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var toolsOpen by remember { mutableStateOf(false) }

    val speechLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        if (!spoken.isNullOrBlank()) draft = (draft + " " + spoken).trim()
    }

    val destinations = listOf(
        Triple("city", "ورود به شهر ایما", Icons.Rounded.LocationCity),
        Triple("maker", "بازی‌ساز", Icons.Rounded.SportsEsports),
        Triple("academy", "آموزش", Icons.Rounded.School),
        Triple("missions", "ماموریت‌ها", Icons.Rounded.Flag),
        Triple("community", "دوستان", Icons.Rounded.Groups),
        Triple("wallet", "کیف پول", Icons.Rounded.AccountBalanceWallet),
        Triple("skills", "مهارت‌ها", Icons.Rounded.AutoAwesome),
        Triple("profile", "تنظیمات", Icons.Rounded.Settings)
    )

    Box(Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(id = R.drawable.junior_background),
            contentDescription = "پس‌زمینه اصلی نیک در اتاق فضایی ایما جونیور",
            modifier = Modifier.fillMaxSize(),
            contentScale = androidx.compose.ui.layout.ContentScale.Crop
        )

        // Soft color wash keeps controls legible without turning the artwork black.
        Box(
            Modifier.fillMaxSize().background(
                Brush.verticalGradient(
                    0.0f to Color(0x080B1740),
                    0.58f to Color.Transparent,
                    1.0f to Color(0x332D174D)
                )
            )
        )

        // Prominent city entry with the other quick actions kept compact beside it.
        Surface(
            modifier = Modifier.align(Alignment.BottomCenter)
                .widthIn(max = 252.dp).padding(bottom = 88.dp)
                .height(46.dp).zIndex(10f),
            shape = RoundedCornerShape(24.dp),
            color = Color(0xF018202A),
            border = BorderStroke(1.dp, Color(0x8872C9FF)),
            shadowElevation = 16.dp
        ) {
            Row(
                Modifier.fillMaxSize().padding(horizontal = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    onClick = { toolsOpen = false; onNavigate("city") },
                    shape = RoundedCornerShape(19.dp),
                    color = Color(0xFF176B9D),
                    border = BorderStroke(1.dp, Color(0xAA8AD8FF)),
                    modifier = Modifier.height(36.dp).weight(1.7f)
                ) {
                    Row(
                        Modifier.fillMaxSize().padding(horizontal = 9.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.LocationCity, "ورود به شهر ایما", tint = Color.White, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("ورود به شهر", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                    }
                }
                Surface(
                    onClick = { toolsOpen = false; onNavigate("maker") },
                    shape = CircleShape, color = Color(0x334D9A76),
                    modifier = Modifier.size(28.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.SportsEsports, "بازی‌ساز", tint = JuniorGold, modifier = Modifier.size(16.dp))
                    }
                }
                Surface(
                    onClick = { toolsOpen = !toolsOpen },
                    shape = CircleShape, color = Color(0xFF5146B8),
                    border = BorderStroke(1.dp, Color(0x99E7D7FF)),
                    modifier = Modifier.size(28.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.Add, "ابزارها", tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }

        AnimatedVisibility(
            visible = toolsOpen,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 132.dp).zIndex(11f)
        ) {
            Surface(
                shape = RoundedCornerShape(26.dp),
                color = Color(0xE83B3478),
                border = BorderStroke(1.dp, Color(0x99E7D7FF)),
                shadowElevation = 20.dp,
                modifier = Modifier.widthIn(max = 220.dp)
            ) {
                Column(
                    Modifier.padding(9.dp),
                    verticalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Text("ابزارهای ایما", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    destinations.forEachIndexed { index, item ->
                        val tint = listOf(JuniorSky, JuniorPink, JuniorGold, JuniorLilac)[index % 4]
                        Surface(
                            onClick = {
                                toolsOpen = false
                                onNavigate(item.first)
                            },
                            shape = RoundedCornerShape(17.dp),
                            color = Color(0x553F8AC8),
                            border = BorderStroke(1.dp, tint.copy(alpha = 0.58f))
                        ) {
                            Row(
                                Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(item.third, null, tint = tint, modifier = Modifier.size(19.dp))
                                Spacer(Modifier.width(10.dp))
                                Text(item.second, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                Spacer(Modifier.weight(1f))
                                Icon(Icons.Rounded.ChevronLeft, null, tint = Color(0xFFDCD8FF), modifier = Modifier.size(17.dp))
                            }
                        }
                    }
                }
            }
        }

        // Nik's live speech appears at the top beside his small friendly avatar.
        val nikSpeech = messages.lastOrNull { it.role != "user" }?.text
        var nikSpeaking by remember { mutableStateOf(false) }
        LaunchedEffect(nikSpeech, busy) {
            if (busy) {
                nikSpeaking = true
            } else if (!nikSpeech.isNullOrBlank()) {
                nikSpeaking = true
                delay(520)
                nikSpeaking = false
            } else {
                nikSpeaking = false
            }
        }
        val avatarScale by animateFloatAsState(
            targetValue = if (nikSpeaking) 1.09f else 1f,
            animationSpec = tween(durationMillis = 190),
            label = "nik-speaking-scale"
        )
        val avatarTilt by animateFloatAsState(
            targetValue = if (nikSpeaking) 5f else 0f,
            animationSpec = tween(durationMillis = 190),
            label = "nik-speaking-tilt"
        )
        if (!nikSpeech.isNullOrBlank() || busy) {
            Row(
                modifier = Modifier.align(Alignment.TopCenter)
                    .padding(top = 22.dp, start = 14.dp, end = 68.dp)
                    .fillMaxWidth(),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.Center
            ) {
                // Transparent half-body portrait: keep Nik and both hands visible, with no circular frame.
                Box(
                    modifier = Modifier.size(width = 108.dp, height = 100.dp).graphicsLayer {
                        scaleX = avatarScale
                        scaleY = avatarScale
                        rotationZ = avatarTilt
                    },
                    contentAlignment = Alignment.Center
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.nik_avatar),
                        contentDescription = "نیک",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = androidx.compose.ui.layout.ContentScale.Fit
                    )
                }
                Spacer(Modifier.width(9.dp))
                Surface(
                    modifier = Modifier.weight(1f).widthIn(max = 270.dp),
                    shape = RoundedCornerShape(topStart = 22.dp, topEnd = 8.dp, bottomEnd = 22.dp, bottomStart = 22.dp),
                    color = Color(0xFFF9F7FF),
                    border = BorderStroke(1.dp, Color(0xFFD8CCFF)),
                    shadowElevation = 14.dp
                ) {
                    Text(
                        text = if (busy && nikSpeech.isNullOrBlank()) "دارم به حرفت فکر می‌کنم…" else nikSpeech.orEmpty(),
                        modifier = Modifier.padding(horizontal = 15.dp, vertical = 12.dp),
                        color = Color(0xFF242044),
                        fontSize = 13.sp,
                        lineHeight = 19.sp,
                        fontWeight = FontWeight.Medium,
                        textAlign = TextAlign.Start,
                        maxLines = 4
                    )
                }
            }
        }

        if (messages.isNotEmpty()) {
            val chatListState = rememberLazyListState()
            LaunchedEffect(messages.size, busy) {
                val last = minOf(messages.size, 30) - 1 + if (busy) 1 else 0
                if (last >= 0) chatListState.animateScrollToItem(last)
            }
            Surface(
                modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .padding(start = 14.dp, end = 14.dp, bottom = 130.dp)
                    .heightIn(min = 150.dp, max = 270.dp).zIndex(1f),
                color = Color(0xFA070C12),
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, Color(0x665E7892))
            ) {
                LazyColumn(
                    state = chatListState,
                    modifier = Modifier.fillMaxSize().padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.Top),
                    reverseLayout = false
                ) {
                    items(messages.takeLast(30)) { message ->
                        val user = message.role == "user"
                        Text(
                            (if (user) "تو: " else "نیک: ") + message.text,
                            color = if (user) Color(0xFFF7FBFF) else Color(0xFFFFE9B8),
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            textAlign = TextAlign.Start
                        )
                    }
                    if (busy) item { Text("نیک داره فکر می‌کنه…", color = JuniorSky, fontSize = 11.sp) }
                }
            }
        }

        if (!error.isNullOrBlank()) {
            Surface(
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 132.dp, start = 18.dp, end = 18.dp).zIndex(9f),
                color = Color(0xE65B2848), shape = RoundedCornerShape(14.dp)
            ) {
                Row(Modifier.padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(error, color = Color.White, fontSize = 10.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = onRetry) { Text("تلاش دوباره", color = JuniorGold, fontSize = 10.sp) }
                }
            }
        }

        // Always-visible glass composer, aligned with the artwork's own message bar.
        Surface(
            modifier = Modifier.align(Alignment.BottomCenter)
                .fillMaxWidth().padding(start = 14.dp, end = 14.dp, bottom = 14.dp)
                .heightIn(min = 62.dp, max = 72.dp).zIndex(5f),
            shape = RoundedCornerShape(30.dp),
            color = Color(0xE8F0E9FF),
            border = BorderStroke(1.dp, Color(0xFFE6D9FF)),
            shadowElevation = 18.dp
        ) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Surface(
                    onClick = {
                        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
                            putExtra(RecognizerIntent.EXTRA_PROMPT, "با نیک صحبت کن")
                        }
                        runCatching { speechLauncher.launch(intent) }
                    },
                    shape = CircleShape,
                    color = Color(0xFFDCD7F7),
                    modifier = Modifier.size(43.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.Mic, "گفتار به متن", tint = Color(0xFF6255A6))
                    }
                }
                BasicTextField(
                    value = draft,
                    onValueChange = { if (it.length <= 1200) draft = it },
                    modifier = Modifier.weight(1f).padding(horizontal = 4.dp),
                    singleLine = true,
                    enabled = !busy,
                    textStyle = TextStyle(color = Color(0xFF31315F), fontSize = 13.sp),
                    decorationBox = { inner ->
                        Box {
                            if (draft.isBlank()) Text("پیامت را بنویس…", color = Color(0xFF77749B), fontSize = 12.sp)
                            inner()
                        }
                    }
                )
                Surface(
                    onClick = {
                        val question = draft.trim()
                        if (question.isNotEmpty() && !busy) {
                            draft = ""
                            onSend(question)
                        }
                    },
                    shape = CircleShape,
                    color = Color(0xFF675EF0),
                    modifier = Modifier.size(45.dp),
                    shadowElevation = 8.dp
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.Send, "ارسال پیام", tint = Color.White, modifier = Modifier.size(21.dp))
                    }
                }
            }
        }
    }
}

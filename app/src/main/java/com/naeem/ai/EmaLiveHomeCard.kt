package com.naeem.ai

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun EmaLiveHomeCard(isEnglish: Boolean, onClick: () -> Unit) {
    val pulse = rememberInfiniteTransition(label = "ema-live-home-orb")
    val orbScale by pulse.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.045f,
        animationSpec = infiniteRepeatable(
            animation = tween(1800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ema-live-orb-scale"
    )
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp).clickable(onClick = onClick),
        shape = RoundedCornerShape(30.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xCC102B35)),
        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
    ) {
        Box(
            Modifier.fillMaxWidth()
                .background(Brush.linearGradient(listOf(Color(0xFF163C43), Color(0xFF101D32), Color(0xFF17223A))))
                .border(1.dp, Color(0x665BE5B0), RoundedCornerShape(30.dp))
                .padding(horizontal = 20.dp, vertical = 17.dp)
        ) {
            Column(
                Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    Icon(Icons.Default.GraphicEq, contentDescription = null, tint = Color(0xFF8BF0C5), modifier = Modifier.size(18.dp))
                    Text(
                        if (isEnglish) "EMA LIVE · REAL-TIME VOICE" else "EMA LIVE · گفتگوی صوتی زنده",
                        color = Color(0xFF9DEBCB),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.1.sp
                    )
                }
                Box(
                    Modifier.size(116.dp).scale(orbScale)
                        .background(Brush.radialGradient(listOf(Color(0xAA6FFFD0), Color(0x5541C9A6), Color(0x0030A88F))), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Box(Modifier.size(88.dp).background(Brush.radialGradient(listOf(Color(0xFFF0FFF8), Color(0xFF61E2B2), Color(0xFF167D76))), CircleShape), contentAlignment = Alignment.Center) {
                        Box(Modifier.size(62.dp).background(Color(0xFF103A3B), CircleShape), contentAlignment = Alignment.Center) {
                            Icon(Icons.Default.Mic, contentDescription = if (isEnglish) "Open live voice conversation" else "ورود به گفتگوی زنده", tint = Color(0xFFB9FFE2), modifier = Modifier.size(30.dp))
                        }
                    }
                }
                Text(
                    if (isEnglish) "Talk to EMA, naturally." else "با ایما حرف بزن؛ طبیعی و زنده.",
                    color = Color.White,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center
                )
                Text(
                    if (isEnglish) "A real-time voice experience. Tap the orb to enter." else "مکالمه دوطرفه با صدا، بدون تایپ کردن. برای ورود، گوی را لمس کن.",
                    color = Color(0xFFB7C9D0),
                    fontSize = 12.sp,
                    textAlign = TextAlign.Center,
                    lineHeight = 19.sp
                )
                Box(
                    Modifier.padding(top = 3.dp).background(Color(0xFF3BCB98), RoundedCornerShape(50)).padding(horizontal = 22.dp, vertical = 9.dp)
                ) {
                    Text(if (isEnglish) "START LIVE CONVERSATION" else "شروع گفتگوی زنده", color = Color(0xFF06241D), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

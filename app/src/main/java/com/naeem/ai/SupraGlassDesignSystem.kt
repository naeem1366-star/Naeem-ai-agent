package com.naeem.ai

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource

/** Shared SUPRA visual language. Keep effects translucent and inexpensive for mid-range phones. */
object SupraGlass {
    // EMA Obsidian palette: layered charcoal, cool blue accents, and restrained warm highlights.
    val Night = Color(0xFF07090C)
    val Deep = Color(0xFF101317)
    val Navy = Color(0xFF1A1E23)
    val Ice = Color(0xFFB7C0CA)
    val Blue = Color(0xFF8293A5)
    val Violet = Color(0xFFD0A47D)
    val Silver = Color(0xFFF0F2F4)
    val Muted = Color(0xFFA7ADB5)
    val Glass = Color(0xD0181C21)
    val GlassStrong = Color(0xC02A3037)
    val Edge = Color(0x667B858F)
    val Glow = Color(0x334D5966)
    val Loading = Color(0xFF9AA2AB)
    val LoadingTrack = Color(0xFF343A41)
}

@Composable
fun SupraGlassBackdrop(content: @Composable BoxScope.() -> Unit) {
    // Keep the backdrop completely still; the EMA orb is the only animated visual.
    val drift = 0.45f
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(Color(0xFF252A30), SupraGlass.Deep, Color(0xFF15191E), SupraGlass.Night))
        )
    ) {
        // Soft, blurred mountain photography remains behind every screen without reducing text contrast.
        Image(
            painter = painterResource(R.drawable.bg_mountain),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().blur(22.dp).graphicsLayer { alpha = 0.12f }
        )
        Canvas(Modifier.fillMaxSize()) {
            val radius = size.maxDimension * 0.82f
            val cyanCenter = Offset(size.width * drift, size.height * 0.18f)
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Blue.copy(alpha = 0.14f), SupraGlass.Ice.copy(alpha = 0.06f), Color.Transparent),
                    center = cyanCenter,
                    radius = radius
                ),
                radius = radius,
                center = cyanCenter
            )
            val violetCenter = Offset(size.width * 0.12f, size.height * 0.82f)
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Violet.copy(alpha = 0.07f), SupraGlass.Blue.copy(alpha = 0.045f), Color.Transparent),
                    center = violetCenter,
                    radius = size.maxDimension * 0.58f
                ),
                radius = size.maxDimension * 0.58f,
                center = violetCenter
            )
        }
        content()
    }
}

@Composable
fun SupraGlassPanel(
    modifier: Modifier = Modifier,
    radius: Dp = 22.dp,
    content: @Composable () -> Unit
) {
    val shape = RoundedCornerShape(radius)
    Surface(
        modifier = modifier
            .shadow(14.dp, shape, ambientColor = Color.Black.copy(alpha = 0.28f), spotColor = Color.Black.copy(alpha = 0.22f))
            .border(1.dp, Brush.linearGradient(listOf(Color(0x55FFFFFF), SupraGlass.Edge, Color(0x12FFFFFF))), shape),
        shape = shape,
        color = SupraGlass.Glass,
        contentColor = MaterialTheme.colorScheme.onSurface,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Box {
            Box(
                Modifier.fillMaxWidth().drawBehind {
                    drawRect(Brush.verticalGradient(listOf(Color(0x14FFFFFF), Color.Transparent, Color(0x08000000))))
                }
            ) { content() }
        }
    }
}

@Composable
fun SupraGlassChip(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier.border(1.dp, SupraGlass.Edge, RoundedCornerShape(50)),
        color = SupraGlass.GlassStrong,
        contentColor = SupraGlass.Silver,
        shape = RoundedCornerShape(50),
        tonalElevation = 0.dp
    ) { Box(contentAlignment = Alignment.Center) { content() } }
}

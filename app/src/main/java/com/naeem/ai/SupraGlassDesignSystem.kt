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
    // Unified EMA charcoal palette: black, graphite and soft silver with a restrained champagne accent.
    val Night = Color(0xFF101114)
    val Deep = Color(0xFF17191E)
    val Navy = Color(0xFF1B1D22)
    val Ice = Color(0xFFD1B078)
    val Blue = Color(0xFFADB1B8)
    val Violet = Color(0xFFB7A17C)
    val Silver = Color(0xFFF2F0EA)
    val Muted = Color(0xFF9A9DA6)
    val Glass = Color(0xD01B1D22)
    val GlassStrong = Color(0xC0292C33)
    val Edge = Color(0x665B5F66)
    val Glow = Color(0x22D1B078)
    val Loading = Color(0xFF9A9DA6)
    val LoadingTrack = Color(0xFF34363C)
}

@Composable
fun SupraGlassBackdrop(content: @Composable BoxScope.() -> Unit) {
    // Keep the backdrop completely still; the EMA orb is the only animated visual.
    val drift = 0.45f
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(Color(0xFF202329), SupraGlass.Deep, Color(0xFF15171B), SupraGlass.Night))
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
            val accentCenter = Offset(size.width * drift, size.height * 0.18f)
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Ice.copy(alpha = 0.10f), SupraGlass.Blue.copy(alpha = 0.04f), Color.Transparent),
                    center = accentCenter,
                    radius = radius
                ),
                radius = radius,
                center = accentCenter
            )
            val violetCenter = Offset(size.width * 0.12f, size.height * 0.82f)
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Violet.copy(alpha = 0.055f), SupraGlass.Ice.copy(alpha = 0.025f), Color.Transparent),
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

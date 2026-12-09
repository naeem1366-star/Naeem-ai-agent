package com.naeem.ai

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Shared SUPRA visual language. Keep effects translucent and inexpensive for mid-range phones. */
object SupraGlass {
    val Night = Color(0xFF080D1B)
    val Deep = Color(0xFF0B1021)
    val Navy = Color(0xFF101A2D)
    val Ice = Color(0xFF76EADC)
    val Blue = Color(0xFF8DAAFF)
    val Violet = Color(0xFFB69AFF)
    val Silver = Color(0xFFF4F7FF)
    val Muted = Color(0xFFAAB7CF)
    val Glass = Color(0x16101A2D)
    val GlassStrong = Color(0x2576EADC)
    val Edge = Color(0x4576EADC)
    val Glow = Color(0x6678B8FF)
}

@Composable
fun SupraGlassBackdrop(content: @Composable BoxScope.() -> Unit) {
    val transition = rememberInfiniteTransition(label = "supra-glass-atmosphere")
    val drift by transition.animateFloat(
        initialValue = 0.12f,
        targetValue = 0.88f,
        animationSpec = infiniteRepeatable(tween(14000, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "supra-glass-light-drift"
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(SupraGlass.Night, Color(0xFF0B1428), Color(0xFF111A31), SupraGlass.Night))
        )
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val radius = size.maxDimension * 0.72f
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Violet.copy(alpha = 0.30f), SupraGlass.Ice.copy(alpha = 0.14f), Color.Transparent),
                    center = Offset(size.width * drift, size.height * 0.20f),
                    radius = radius
                ),
                radius = radius,
                center = Offset(size.width * drift, size.height * 0.20f)
            )
            drawCircle(
                Brush.radialGradient(
                    listOf(SupraGlass.Ice.copy(alpha = 0.20f), SupraGlass.Blue.copy(alpha = 0.12f), Color.Transparent),
                    center = Offset(size.width * 0.88f, size.height * 0.82f),
                    radius = size.maxDimension * 0.55f
                ),
                radius = size.maxDimension * 0.55f,
                center = Offset(size.width * 0.88f, size.height * 0.82f)
            )
            // Fine orbital arcs give the background a restrained, recognizable SUPRA signature.
            drawCircle(
                color = SupraGlass.Blue.copy(alpha = 0.08f),
                radius = size.minDimension * 0.31f,
                center = Offset(size.width * 0.83f, size.height * 0.18f),
                style = Stroke(width = 1.dp.toPx())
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
            .shadow(14.dp, shape, ambientColor = Color(0x5567B9FF), spotColor = Color(0x553B8FE8))
            .border(1.dp, Brush.linearGradient(listOf(Color(0x70FFFFFF), SupraGlass.Edge, Color(0x18FFFFFF))), shape),
        shape = shape,
        color = SupraGlass.Glass,
        contentColor = MaterialTheme.colorScheme.onSurface,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Box {
            Box(
                Modifier.fillMaxWidth().drawBehind {
                    drawRect(Brush.verticalGradient(listOf(Color(0x18FFFFFF), Color.Transparent, Color(0x080A65B8))))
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

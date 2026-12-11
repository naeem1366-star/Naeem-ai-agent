package com.naeem.ai

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlin.math.max
import kotlin.math.sin

@Composable
internal fun RecordingWaveform(
    recorder: EmaVoiceRecorder,
    isEnglish: Boolean,
    modifier: Modifier = Modifier
) {
    var level by remember { mutableFloatStateOf(0.08f) }
    var tick by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(recorder) {
        while (true) {
            val raw = recorder.currentAmplitude()
            val target = (raw / 10500f).coerceIn(0.05f, 1f)
            level += (target - level) * 0.42f
            tick += 0.42f
            delay(65)
        }
    }

    Row(
        modifier = modifier.padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Canvas(Modifier.width(104.dp).height(38.dp)) {
            val bars = 25
            val gap = 2.6.dp.toPx()
            val barWidth = (size.width - gap * (bars - 1)) / bars
            for (i in 0 until bars) {
                val wave = (0.18f + 0.82f * (0.5f + 0.5f * sin(tick + i * 0.62f))).toFloat()
                val height = (size.height * (0.12f + level * wave * 0.88f)).coerceIn(3.dp.toPx(), size.height)
                val x = i * (barWidth + gap)
                drawLine(
                    color = Color(0xFF75E6C1),
                    start = androidx.compose.ui.geometry.Offset(x + barWidth / 2f, (size.height - height) / 2f),
                    end = androidx.compose.ui.geometry.Offset(x + barWidth / 2f, (size.height + height) / 2f),
                    strokeWidth = barWidth,
                    cap = StrokeCap.Round
                )
            }
        }
        Text(
            text = if (isEnglish) "Listening" else "در حال شنیدن صدای تو",
            color = Color(0xFFFFC56E),
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1
        )
    }
}

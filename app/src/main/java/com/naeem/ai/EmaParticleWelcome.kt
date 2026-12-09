package com.naeem.ai

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import kotlin.math.*
import kotlin.random.Random

private data class WelcomeParticle(
    val angle: Float,
    val z: Float,
    val startAngle: Float,
    val delay: Float,
    val size: Float,
    val seed: Float,
    val warm: Boolean
)

@Composable
fun EmaParticleWelcome(modifier: Modifier = Modifier, hint: String) {
    val context = LocalContext.current
    var micEnabled by remember { mutableStateOf(false) }
    var micLevel by remember { mutableFloatStateOf(0f) }
    var motionLevel by remember { mutableFloatStateOf(0f) }
    var elapsed by remember { mutableFloatStateOf(0f) }
    val particles = remember {
        List(1900) {
            val z = Random.nextFloat() * 2f - 1f
            WelcomeParticle(
                angle = Random.nextFloat() * (2f * PI.toFloat()),
                z = z,
                startAngle = Random.nextFloat() * (2f * PI.toFloat()),
                delay = Random.nextFloat() * .62f,
                size = .32f + Random.nextFloat() * .72f,
                seed = Random.nextFloat() * 6.28f,
                warm = Random.nextFloat() > .78f
            )
        }
    }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> micEnabled = granted }

    LaunchedEffect(micEnabled) {
        if (!micEnabled) {
            micLevel = 0f
            return@LaunchedEffect
        }
        val rate = 16000
        val minBytes = AudioRecord.getMinBufferSize(
            rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(rate / 2)
        val recorder = runCatching {
            AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                rate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                minBytes * 2
            )
        }.getOrNull()
        if (recorder == null || recorder.state != AudioRecord.STATE_INITIALIZED) {
            recorder?.release()
            micEnabled = false
            return@LaunchedEffect
        }
        try {
            recorder.startRecording()
            withContext(Dispatchers.IO) {
                val buffer = ShortArray(minBytes / 2)
                while (isActive && micEnabled) {
                    val count = recorder.read(buffer, 0, buffer.size)
                    if (count > 0) {
                        var sum = 0.0
                        for (i in 0 until count) {
                            val v = buffer[i].toDouble() / 32768.0
                            sum += v * v
                        }
                        val rms = sqrt(sum / count).toFloat()
                        micLevel = (rms * 8f).coerceIn(0f, 1f)
                    }
                }
            }
        } catch (_: Exception) {
            micLevel = 0f
        } finally {
            runCatching { recorder.stop() }
            recorder.release()
            micLevel = 0f
        }
    }

    DisposableEffect(context) {
        val manager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        val sensor = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        var px = 0f; var py = 0f; var pz = 0f
        var first = true
        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                val x = event.values[0]; val y = event.values[1]; val z = event.values[2]
                if (!first) {
                    val delta = sqrt((x-px).pow(2) + (y-py).pow(2) + (z-pz).pow(2))
                    motionLevel = max(motionLevel * .82f, (delta / 13f).coerceIn(0f, 1f))
                }
                px = x; py = y; pz = z; first = false
            }
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        if (sensor != null) manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_GAME)
        onDispose { manager.unregisterListener(listener) }
    }

    LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        while (true) {
            withFrameNanos { now ->
                elapsed = ((now - start) / 1_000_000_000f).coerceAtLeast(0f)
                motionLevel *= .965f
            }
        }
    }

    val activity = (context as? android.app.Activity)
    val canRecord = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    val currentEnergy = max(micLevel, motionLevel * .9f)
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Canvas(
            Modifier.fillMaxSize().clickable {
                if (micEnabled) micEnabled = false
                else if (canRecord) micEnabled = true
                else permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            }.semantics { contentDescription = hint }
        ) {
            val cx = size.width / 2f
            val cy = size.height / 2f - 5.dp.toPx()
            val base = min(size.width, size.height) * .34f
            val progress = (elapsed / 2.8f).coerceIn(0f, 1f)
            val ease = 1f - (1f - progress).pow(3)
            val energy = currentEnergy
            drawCircle(
                brush = Brush.radialGradient(
                    0f to Color(0x443DE5C4),
                    .48f to Color(0x223D9EC0),
                    1f to Color.Transparent,
                    center = Offset(cx, cy),
                    radius = base * (2.35f + energy * .4f)
                ),
                radius = base * (2.35f + energy * .4f),
                center = Offset(cx, cy)
            )
            particles.forEach { p ->
                val twist = elapsed * (1.05f + (1f - abs(p.z)) * .82f + p.seed * .025f)\n                val angle = p.startAngle + (p.angle - p.startAngle) * ease + twist + p.z * 1.9f
                val cloud = .76f + sin(angle * 8f + elapsed * 1.35f + p.seed) * .075f +
                    cos(angle * 3f - elapsed * .8f + p.z * 2f) * .045f +
                    sin(elapsed * 1.7f + p.seed * 2f + angle * 3f) * (.025f + energy * .12f)
                val radius = base * cloud * (1f + energy * .44f)
                val orbit = sqrt(1f - p.z * p.z) * radius
                val x = cx + cos(angle) * orbit * ease + cos(p.startAngle) * base * 1.85f * (1f - ease)
                val y = cy + sin(angle) * orbit * .82f * ease + sin(p.startAngle) * base * 1.65f * (1f - ease)
                val depth = .56f + .44f * (p.z + 1f) / 2f
                val alpha = (.24f + depth * .68f) * (.78f + sin(elapsed * 1.8f + p.seed) * .18f)
                val color = if (p.warm) Color(0xFFFFA06A).copy(alpha = alpha * .9f)
                    else Color(0xFF75E8D0).copy(alpha = alpha)
                drawCircle(color, radius = p.size * (0.65f + depth * .7f + energy * 1.5f), center = Offset(x, y))
            }
            repeat(72) { i ->
                val a = i * 2.399f + elapsed * .12f
                val r = base * (1.12f + .18f * sin(elapsed + i))
                drawCircle(Color(0x66FFB278).copy(alpha = .15f + energy * .35f),
                    radius = 1.dp.toPx(), center = Offset(cx + cos(a) * r, cy + sin(a) * r * .76f))
            }
        }
        Column(
            Modifier.align(Alignment.BottomCenter).padding(bottom = 2.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                if (micEnabled) "●" else "✦",
                color = if (micEnabled) Color(0xFF8FF5D5) else Color(0xFFFFB77E),
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                if (micEnabled) (if (hint.contains("Tap")) "Listening · tap to stop" else "در حال شنیدن · لمس برای توقف") else hint,
                color = Color(0xFFC5D5E8),
                fontSize = 10.sp,
                fontWeight = FontWeight.Medium
            )
        }
    }
}

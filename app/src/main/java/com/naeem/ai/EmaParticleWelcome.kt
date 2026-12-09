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
        List(3000) {
            val z = Random.nextFloat() * 2f - 1f
            WelcomeParticle(
                angle = Random.nextFloat() * (2f * PI.toFloat()),
                z = z,
                startAngle = Random.nextFloat() * (2f * PI.toFloat()),
                delay = Random.nextFloat() * .62f,
                size = .85f + Random.nextFloat() * 1.25f,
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
                        micLevel = max(micLevel * .72f, (rms * 16f).coerceIn(0f, 1f))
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
                    motionLevel = max(motionLevel * .82f, (delta / 7f).coerceIn(0f, 1f))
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
            val cx = size.width * .49f
            val cy = size.height * .48f
            val baseX = size.width * .34f
            val baseY = size.height * .24f
            val progress = (elapsed / 3.2f).coerceIn(0f, 1f)
            val ease = 1f - (1f - progress).pow(3)
            val energy = currentEnergy.coerceIn(0f, 1f)
            val centerX = cx + sin(elapsed * .31f) * size.width * .035f
            val centerY = cy + cos(elapsed * .23f) * size.height * .025f

            // A loose, asymmetrical tornado made from continuous particle filaments —
            // deliberately not a sphere, ring, or centered circular cloud.
            drawCircle(
                brush = Brush.radialGradient(
                    0f to Color(0x223DE5C4),
                    .42f to Color(0x163D9EC0),
                    1f to Color.Transparent,
                    center = Offset(centerX, centerY),
                    radius = max(baseX, baseY) * (1.7f + energy * .7f)
                ),
                radius = max(baseX, baseY) * (1.7f + energy * .7f),
                center = Offset(centerX, centerY)
            )
            particles.forEach { p ->
                val height = p.z * 1.42f + sin(p.seed * 1.7f + elapsed * .48f) * .12f
                val rotation = elapsed * (1.15f + (1f - p.z) * .82f) +
                    sin(elapsed * .42f + p.seed) * .22f
                val angle = p.angle + rotation + height * 2.45f
                val strand = .5f + .5f * sin(p.seed * 1.83f + p.angle * 2.2f)
                val filament = sin(angle * 2.8f + p.seed + elapsed * .7f) * .16f
                val spread = (.20f + strand * .62f + filament).coerceIn(.10f, .92f)
                val energyWave = energy * (.18f + .20f * sin(elapsed * 3.1f + p.seed))
                val radiusX = baseX * spread * (1f + energy * .42f)
                val radiusY = baseY * (.22f + spread * .78f) * (1f + energy * .34f)
                val targetX = centerX + cos(angle) * radiusX +
                    sin(height * 3.8f + elapsed * 1.3f + p.seed) * baseX * (.10f + energy * .18f)
                val targetY = centerY + height * baseY +
                    sin(angle * 1.7f + p.seed) * radiusY * .30f +
                    cos(angle * .8f + elapsed * .55f) * baseY * .12f
                val startRadius = baseX * (1.15f + strand * .85f)
                val startX = centerX + cos(p.startAngle + p.seed) * startRadius
                val startY = centerY + sin(p.startAngle * 1.2f + p.seed) * baseY * 2.8f
                val x = startX + (targetX - startX) * ease
                val y = startY + (targetY - startY) * ease
                val depth = (.58f + .42f * (p.z + 1f) / 2f).coerceIn(.45f, 1f)
                val pulse = .76f + .24f * sin(elapsed * 2.2f + p.seed)
                val alpha = ((.24f + depth * .66f) * pulse).coerceIn(.12f, .96f)
                val color = if (p.warm) Color(0xFFFFA06A).copy(alpha = alpha * .92f)
                    else Color(0xFF75E8D0).copy(alpha = alpha)
                val particleRadius = p.size * (1.05f + depth * .75f + energy * 2.15f + energyWave)
                drawCircle(color, radius = particleRadius, center = Offset(x, y))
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

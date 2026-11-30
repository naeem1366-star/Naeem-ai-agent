package com.naeem.ai
import android.graphics.BitmapFactory
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.Text
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun DnaHologramAvatar(facePath: String, modifier: Modifier = Modifier) {
    val bitmap = remember(facePath) { if (facePath.isNotBlank()) runCatching { BitmapFactory.decodeFile(facePath)?.asImageBitmap() }.getOrNull() else null }
    val motion = rememberInfiniteTransition(label = "dna_hologram")
    val drift by motion.animateFloat(-2.5f, 2.5f, infiniteRepeatable(tween(3200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "drift")
    val pulse by motion.animateFloat(0.35f, 0.9f, infiniteRepeatable(tween(1900), RepeatMode.Reverse), label = "pulse")
    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val h = size.height
            val cyan = Color(0xFF5CE7F2)
            val violet = Color(0xFF9B8CFF)
            drawCircle(Brush.radialGradient(listOf(cyan.copy(alpha = .23f * pulse), Color.Transparent)), size.minDimension * .47f, Offset(cx, h * .49f))
            drawOval(Color(0x553DE7F2), Offset(cx - 76.dp.toPx(), h * .90f), Size(152.dp.toPx(), 15.dp.toPx()))
            val head = Offset(cx + drift.dp.toPx() * .25f, h * .145f)
            drawCircle(Brush.radialGradient(listOf(Color.White.copy(alpha = .96f), cyan.copy(alpha = .76f), violet.copy(alpha = .42f))), 23.dp.toPx(), head)
            val torso = Path().apply {
                moveTo(cx - 22.dp.toPx(), h * .29f)
                cubicTo(cx - 47.dp.toPx(), h * .34f, cx - 40.dp.toPx(), h * .52f, cx - 31.dp.toPx(), h * .63f)
                lineTo(cx - 24.dp.toPx(), h * .72f); lineTo(cx + 24.dp.toPx(), h * .72f)
                lineTo(cx + 31.dp.toPx(), h * .63f)
                cubicTo(cx + 40.dp.toPx(), h * .52f, cx + 47.dp.toPx(), h * .34f, cx + 22.dp.toPx(), h * .29f)
                close()
            }
            drawPath(torso, Brush.verticalGradient(listOf(cyan.copy(alpha = .34f), violet.copy(alpha = .16f), cyan.copy(alpha = .25f))))
            drawPath(torso, cyan.copy(alpha = .84f), style = androidx.compose.ui.graphics.drawscope.Stroke(1.8.dp.toPx()))
            val leftArm = Path().apply { moveTo(cx - 25.dp.toPx(), h * .35f); cubicTo(cx - 50.dp.toPx(), h * .38f, cx - 58.dp.toPx(), h * .51f, cx - 72.dp.toPx(), h * .59f) }
            val rightArm = Path().apply { moveTo(cx + 25.dp.toPx(), h * .35f); cubicTo(cx + 50.dp.toPx(), h * .38f, cx + 58.dp.toPx(), h * .51f, cx + 72.dp.toPx(), h * .59f) }
            drawPath(leftArm, cyan.copy(alpha = .82f), style = androidx.compose.ui.graphics.drawscope.Stroke(8.dp.toPx(), cap = StrokeCap.Round))
            drawPath(rightArm, cyan.copy(alpha = .82f), style = androidx.compose.ui.graphics.drawscope.Stroke(8.dp.toPx(), cap = StrokeCap.Round))
            drawLine(violet.copy(alpha = .88f), Offset(cx - 13.dp.toPx(), h * .70f), Offset(cx - 22.dp.toPx(), h * .90f), 12.dp.toPx(), cap = StrokeCap.Round)
            drawLine(cyan.copy(alpha = .88f), Offset(cx + 13.dp.toPx(), h * .70f), Offset(cx + 22.dp.toPx(), h * .90f), 12.dp.toPx(), cap = StrokeCap.Round)
            var previousA: Offset? = null; var previousB: Offset? = null
            for (i in 0..30) {
                val t = i / 30f; val y = h * (.30f + t * .39f); val wave = sin(t * PI * 5).toFloat() * 8.dp.toPx()
                val a = Offset(cx + wave, y); val b = Offset(cx - wave, y)
                previousA?.let { drawLine(Color(0xFFBDFBFF), it, a, 2.2.dp.toPx(), cap = StrokeCap.Round) }
                previousB?.let { drawLine(violet.copy(alpha = .92f), it, b, 2.dp.toPx(), cap = StrokeCap.Round) }
                if (i % 3 == 0) drawLine(cyan.copy(alpha = .86f), a, b, 1.2.dp.toPx())
                drawCircle(Color.White.copy(alpha = .86f), 1.6.dp.toPx(), a); drawCircle(violet, 1.5.dp.toPx(), b)
                previousA = a; previousB = b
            }
            for (i in 0..17) { val y = h * (.26f + i * .037f); drawLine(cyan.copy(alpha = .045f * pulse), Offset(cx - 80.dp.toPx(), y), Offset(cx + 80.dp.toPx(), y), 1.dp.toPx()) }
        }
        Box(Modifier.align(Alignment.TopCenter).padding(top = 22.dp).size(58.dp).clip(CircleShape)
            .background(Brush.radialGradient(listOf(Color(0xFFD8FFFF), Color(0xFF287C91))))
            .border(1.5.dp, Color(0xFFB6FBFF), CircleShape), contentAlignment = Alignment.Center) {
            if (bitmap != null) Image(bitmap, null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
            else androidx.compose.material3.Icon(androidx.compose.material.icons.Icons.Default.AccountCircle, null, tint = Color.White, modifier = Modifier.size(34.dp))
        }
        Text("DIGITAL SELF  •  LIVE DNA", color = Color(0xFF8DECF2), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 2.dp))
    }
}

@Composable
fun DnaLifeBalanceChart(entries: List<DailyPulseEntry>) {
    val names = listOf("ورزش", "تغذیه", "طبیعت", "ارتباط", "استراحت", "هنر")
    val samples = listOf(entries.mapNotNull { it.exercise }, entries.mapNotNull { it.mealRhythm }, entries.mapNotNull { it.outdoors }, entries.mapNotNull { it.social }, entries.mapNotNull { it.rest }, entries.mapNotNull { it.art })
    val values = samples.map { if (it.isEmpty()) 0f else it.average().toFloat() / 5f }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        if (entries.isEmpty()) Text("با ثبت چند روز نبض روزانه، نمودار تعادل زندگی ساخته می‌شود.", color = Color(0xFFA8ABB5), fontSize = 12.sp)
        else {
            Canvas(Modifier.fillMaxWidth().height(205.dp)) {
                val center = Offset(size.width / 2f, size.height / 2f); val radius = size.minDimension * .39f
                for (ring in 1..4) {
                    val r = radius * ring / 4f
                    val pts = (0 until 6).map { i -> val a = -PI / 2 + i * PI / 3; Offset(center.x + cos(a).toFloat() * r, center.y + sin(a).toFloat() * r) }
                    pts.indices.forEach { drawLine(Color(0x334A7894), pts[it], pts[(it + 1) % pts.size], 1.dp.toPx()) }
                }
                val points = values.mapIndexed { i, value -> val a = -PI / 2 + i * PI / 3; Offset(center.x + cos(a).toFloat() * radius * value, center.y + sin(a).toFloat() * radius * value) }
                val path = Path().apply { moveTo(points.first().x, points.first().y); points.drop(1).forEach { lineTo(it.x, it.y) }; close() }
                drawPath(path, Color(0x555CE7F2)); drawPath(path, Color(0xFF5CE7F2), style = androidx.compose.ui.graphics.drawscope.Stroke(2.5.dp.toPx()))
                points.forEach { drawCircle(Color(0xFFBDFBFF), 4.dp.toPx(), it) }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                names.forEachIndexed { index, name ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(name, color = Color(0xFFA8ABB5), fontSize = 9.sp)
                        Text(if (samples[index].isEmpty()) "—" else (values[index] * 100).toInt().toString() + "٪", color = Color(0xFF8DD9BA), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
            Text("میانگین داده‌های ثبت‌شده در " + entries.size + " روز اخیر؛ پاسخ‌های خالی محاسبه نشده‌اند.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
        }
    }
}

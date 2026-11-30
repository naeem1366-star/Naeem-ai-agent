package com.naeem.ai
import android.graphics.BitmapFactory
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.graphics.graphicsLayer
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
    var rotationY by remember { mutableFloatStateOf(0f) }
    var rotationX by remember { mutableFloatStateOf(0f) }
    var zoom by remember { mutableFloatStateOf(1f) }
    Box(
        modifier
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, zoomChange, _ ->
                    rotationY = (rotationY + pan.x * 0.42f).coerceIn(-65f, 65f)
                    rotationX = (rotationX - pan.y * 0.28f).coerceIn(-28f, 28f)
                    zoom = (zoom * zoomChange).coerceIn(0.72f, 1.65f)
                }
            }
            .graphicsLayer {
                this.rotationY = rotationY
                this.rotationX = rotationX
                scaleX = zoom
                scaleY = zoom
                cameraDistance = 14f * density
            },
        contentAlignment = Alignment.Center
    ) {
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
            else Text("DNA", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        }
        Text("DIGITAL SELF  •  LIVE DNA", color = Color(0xFF8DECF2), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 2.dp))
    }
}

@Composable
fun DnaLifeBalanceChart(entries: List<DailyPulseEntry>) {
    val dimensions = listOf(
        "ورزش" to { e: DailyPulseEntry -> e.exercise },
        "تغذیه" to { e: DailyPulseEntry -> e.mealRhythm },
        "طبیعت" to { e: DailyPulseEntry -> e.outdoors },
        "ارتباط" to { e: DailyPulseEntry -> e.social },
        "استراحت" to { e: DailyPulseEntry -> e.rest },
        "هنر" to { e: DailyPulseEntry -> e.art }
    )
    val available = dimensions.mapNotNull { (name, valueOf) ->
        val values = entries.mapNotNull(valueOf)
        if (values.isEmpty()) null else Triple(name, values.average().toFloat() / 5f, values.size)
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(9.dp)) {
        if (entries.isEmpty() || available.isEmpty()) {
            Text("با ثبت چند شاخص در نبض روزانه، نمودار تعادل زندگی ساخته می‌شود.", color = Color(0xFFA8ABB5), fontSize = 12.sp)
        } else {
            if (available.size >= 3) {
                Canvas(Modifier.fillMaxWidth().height(205.dp)) {
                    val center = Offset(size.width / 2f, size.height / 2f)
                    val radius = size.minDimension * .39f
                    for (ring in 1..4) {
                        val r = radius * ring / 4f
                        val pts = (0 until 6).map { i ->
                            val a = -PI / 2 + i * PI / 3
                            Offset(center.x + cos(a).toFloat() * r, center.y + sin(a).toFloat() * r)
                        }
                        pts.indices.forEach { drawLine(Color(0x334A7894), pts[it], pts[(it + 1) % pts.size], 1.dp.toPx()) }
                    }
                    val points = available.map { item ->
                        val index = dimensions.indexOfFirst { it.first == item.first }
                        val a = -PI / 2 + index * PI / 3
                        Offset(center.x + cos(a).toFloat() * radius * item.second, center.y + sin(a).toFloat() * radius * item.second)
                    }
                    val path = Path().apply {
                        moveTo(points.first().x, points.first().y)
                        points.drop(1).forEach { lineTo(it.x, it.y) }
                        close()
                    }
                    drawPath(path, Color(0x335CE7F2))
                    drawPath(path, Color(0xFF5CE7F2), style = Stroke(2.5.dp.toPx()))
                    points.forEach { drawCircle(Color(0xFFBDFBFF), 4.dp.toPx(), it) }
                }
            } else {
                Text("برای رسم چندضلعی، دست‌کم سه شاخص دارای داده لازم است؛ فعلاً فقط شاخص‌های ثبت‌شده نمایش داده می‌شوند.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
            }
            dimensions.forEach { (name, valueOf) ->
                val vals = entries.mapNotNull(valueOf)
                if (vals.isNotEmpty()) {
                    val score = vals.average().toFloat() / 5f
                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(name, color = Color(0xFFA8ABB5), fontSize = 10.sp)
                            Text((score * 100).toInt().toString() + "٪  •  " + vals.size + " ثبت", color = Color(0xFF8DD9BA), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                        Canvas(Modifier.fillMaxWidth().height(5.dp)) {
                            drawRoundRect(Color(0xFF263746), cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height))
                            drawRoundRect(Color(0xFF5CE7F2), size = Size(size.width * score.coerceIn(0f, 1f), size.height), cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height))
                        }
                    }
                }
            }
            Text("میانگین فقط از پاسخ‌های ثبت‌شده محاسبه شده؛ خانه‌های خالی نه صفرند و نه در میانگین وارد می‌شوند.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
        }
    }
}

@Composable
fun DnaTrendChart(entries: List<DailyPulseEntry>) {
    var range by remember { mutableIntStateOf(7) }
    val options = listOf(7, 30, 90)
    val cutoff = remember(range) {
        java.util.Calendar.getInstance().apply { add(java.util.Calendar.DAY_OF_YEAR, -(range - 1)) }
            .time.let { java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(it) }
    }
    val visible = entries.filter { it.date >= cutoff }.sortedBy { it.date }
    val series = listOf(
        Triple("ورزش", Color(0xFF5CE7F2), { e: DailyPulseEntry -> e.exercise }),
        Triple("تغذیه", Color(0xFF9D8BFF), { e: DailyPulseEntry -> e.mealRhythm }),
        Triple("طبیعت", Color(0xFF8DD9BA), { e: DailyPulseEntry -> e.outdoors }),
        Triple("ارتباط", Color(0xFFFFC77D), { e: DailyPulseEntry -> e.social }),
        Triple("استراحت", Color(0xFF78A9FF), { e: DailyPulseEntry -> e.rest }),
        Triple("هنر", Color(0xFFFF91C8), { e: DailyPulseEntry -> e.art })
    )
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            options.forEach { day ->
                val selected = range == day
                Text(
                    day.toString() + " روز",
                    modifier = Modifier.clip(RoundedCornerShape(18.dp))
                        .background(if (selected) Color(0xFF244653) else Color(0xFF242833))
                        .clickable { range = day }.padding(horizontal = 13.dp, vertical = 8.dp),
                    color = if (selected) Color(0xFF8DECF2) else Color(0xFFA8ABB5),
                    fontSize = 11.sp,
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal
                )
            }
        }
        if (visible.isEmpty()) {
            Text("این بازه هنوز داده‌ای ندارد. ثبت نبض روزانه، روندها را به‌مرور کامل می‌کند.", color = Color(0xFFA8ABB5), fontSize = 11.sp)
        } else {
            Canvas(Modifier.fillMaxWidth().height(170.dp)) {
                val left = 8.dp.toPx()
                val right = size.width - 8.dp.toPx()
                val top = 8.dp.toPx()
                val bottom = size.height - 8.dp.toPx()
                for (i in 0..4) {
                    val y = bottom - (bottom - top) * i / 4f
                    drawLine(Color(0x223E6177), Offset(left, y), Offset(right, y), 1.dp.toPx())
                }
                series.forEach { item ->
                    val color = item.second
                    val selector = item.third
                    val valid = visible.mapIndexedNotNull { index, entry ->
                        selector(entry)?.let { index to it.coerceIn(0, 5) / 5f }
                    }
                    valid.zipWithNext().forEach { pair ->
                        val a = pair.first
                        val b = pair.second
                        val x1 = left + (right - left) * a.first / maxOf(1, visible.lastIndex)
                        val x2 = left + (right - left) * b.first / maxOf(1, visible.lastIndex)
                        val y1 = bottom - (bottom - top) * a.second
                        val y2 = bottom - (bottom - top) * b.second
                        drawLine(color, Offset(x1, y1), Offset(x2, y2), 2.dp.toPx(), cap = StrokeCap.Round)
                    }
                    valid.forEach { point ->
                        val x = left + (right - left) * point.first / maxOf(1, visible.lastIndex)
                        val y = bottom - (bottom - top) * point.second
                        drawCircle(color, 3.dp.toPx(), Offset(x, y))
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                series.forEach { item ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(item.second))
                        Text(item.first, color = Color(0xFFA8ABB5), fontSize = 9.sp)
                    }
                }
            }
            Text("روند ثبت‌های موجود در بازه؛ نقاط گمشده به صفر تبدیل یا حدس زده نمی‌شوند. " + visible.size + " روز دارای ثبت.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
        }
    }
}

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.Text
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun DnaAnimatedVisual(modifier: Modifier = Modifier) {
    val context = androidx.compose.ui.platform.LocalContext.current
    var bitmap by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    var loading by remember { mutableStateOf(true) }
    var failed by remember { mutableStateOf(false) }

    // Download once, keep a local cache copy, and render the image without blocking the UI.
    LaunchedEffect(Unit) {
        val loaded = runCatching {
            kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                val file = java.io.File(context.cacheDir, "ema_digital_dna_neon_emerald.png")
                if (!file.exists() || file.length() == 0L) {
                    val temp = java.io.File(context.cacheDir, "ema_digital_dna_neon_emerald.tmp")
                    java.net.URL("https://d2ol7oe51mr4n9.cloudfront.net/user_3LJBYNPO9aE8CSFfEtbq4j6U6fY/4e34da33-36c4-4c6c-abb1-119e9fb32ef4.png")
                        .openStream().use { input -> temp.outputStream().use { output -> input.copyTo(output) } }
                    if (!temp.renameTo(file)) {
                        temp.copyTo(file, overwrite = true)
                        temp.delete()
                    }
                }
                android.graphics.BitmapFactory.decodeFile(file.absolutePath)
            }
        }.getOrNull()
        bitmap = loaded
        failed = loaded == null
        loading = false
    }

    // Restrained motion: a slow breathing glow and a tiny 3D sway, not a fast spin.
    val motion = rememberInfiniteTransition(label = "emaDnaMotion")
    val glowAlpha by motion.animateFloat(
        initialValue = 0.20f, targetValue = 0.48f,
        animationSpec = infiniteRepeatable(tween(2800, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "emaDnaGlow"
    )
    val scale by motion.animateFloat(
        initialValue = 0.985f, targetValue = 1.015f,
        animationSpec = infiniteRepeatable(tween(3600, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "emaDnaBreath"
    )
    val tilt by motion.animateFloat(
        initialValue = -3.5f, targetValue = 3.5f,
        animationSpec = infiniteRepeatable(tween(6200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "emaDnaTilt"
    )
    val floatY by motion.animateFloat(
        initialValue = 2f, targetValue = -2f,
        animationSpec = infiniteRepeatable(tween(4200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "emaDnaFloat"
    )

    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val center = Offset(size.width * 0.5f, size.height * 0.5f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x4438FF70).copy(alpha = glowAlpha),
                        Color(0x1838FF70).copy(alpha = glowAlpha * 0.45f),
                        Color.Transparent
                    ),
                    center = center,
                    radius = size.minDimension * 0.48f
                ),
                radius = size.minDimension * 0.48f,
                center = center
            )
            // A fine outer halo gives the sculpture a glass-orb presence without a heavy frame.
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color.Transparent, Color(0x2238FF70).copy(alpha = glowAlpha), Color.Transparent)
                ),
                radius = size.minDimension * 0.43f,
                center = center,
                style = Stroke(width = 1.dp.toPx())
            )
        }

        val image = bitmap
        if (image != null) {
            Image(
                bitmap = image.asImageBitmap(),
                contentDescription = "مارپیچ DNA شیشه‌ای سبز زمردی ایما",
                modifier = Modifier.fillMaxSize().graphicsLayer {
                    rotationY = tilt
                    scaleX = scale
                    scaleY = scale
                    translationY = floatY.dp.toPx()
                    cameraDistance = 18f * density
                },
                contentScale = ContentScale.Fit
            )
        } else {
            Canvas(Modifier.fillMaxSize()) {
                val center = Offset(size.width / 2f, size.height / 2f)
                val rail = Path()
                val rail2 = Path()
                val steps = 80
                for (i in 0..steps) {
                    val t = i.toFloat() / steps
                    val y = size.height * (0.12f + t * 0.76f)
                    val phase = t * (PI * 4.0)
                    val x1 = center.x + sin(phase).toFloat() * size.width * 0.19f
                    val x2 = center.x - sin(phase).toFloat() * size.width * 0.19f
                    if (i == 0) { rail.moveTo(x1, y); rail2.moveTo(x2, y) }
                    else { rail.lineTo(x1, y); rail2.lineTo(x2, y) }
                    if (i % 8 == 0) drawLine(Color(0xAA54FF91), Offset(x1, y), Offset(x2, y), 1.2.dp.toPx())
                }
                drawPath(rail, Brush.horizontalGradient(listOf(Color(0xFF174D34), Color(0xFF9BFFC0), Color(0xFF26C96B))), style = Stroke(5.dp.toPx(), cap = StrokeCap.Round))
                drawPath(rail2, Brush.horizontalGradient(listOf(Color(0xFF174D34), Color(0xFF9BFFC0), Color(0xFF26C96B))), style = Stroke(5.dp.toPx(), cap = StrokeCap.Round))
            }
        }

        if (loading) {
            Text("در حال آماده‌سازی هویت دیجیتال…", color = Color(0xFF9BFFC0), fontSize = 10.sp,
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 5.dp))
        } else if (failed) {
            Text("نمایش جایگزین DNA فعال است", color = Color(0xFF9BFFC0), fontSize = 10.sp,
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 5.dp))
        }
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

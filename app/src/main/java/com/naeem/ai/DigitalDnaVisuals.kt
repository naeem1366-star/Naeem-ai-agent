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
    val motion = rememberInfiniteTransition(label = "emaDnaOrb")
    val rotation by motion.animateFloat(-7f, 7f, infiniteRepeatable(tween(7200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "orbRotation")
    val pulse by motion.animateFloat(0.88f, 1.08f, infiniteRepeatable(tween(3200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "orbPulse")
    val phase by motion.animateFloat(0f, (PI * 2.0).toFloat(), infiniteRepeatable(tween(12000, easing = LinearEasing), RepeatMode.Restart), label = "dnaRotation")
    Canvas(modifier.graphicsLayer {
        rotationY = rotation
        scaleX = pulse
        scaleY = pulse
        cameraDistance = 22f * density
    }) {
        val c = Offset(size.width / 2f, size.height / 2f)
        val r = size.minDimension * 0.43f
        drawCircle(Brush.radialGradient(listOf(Color(0x6643FF91), Color(0x2243FF91), Color.Transparent), center = c, radius = r * 1.42f), r * 1.42f, c)
        drawCircle(Brush.radialGradient(listOf(Color(0xFF173B32), Color(0xFF0D2526), Color(0xFF07151B)), center = Offset(c.x-r*.24f,c.y-r*.3f), radius = r*1.25f), r, c)
        val clip = Path().apply { addOval(androidx.compose.ui.geometry.Rect(c.x-r,c.y-r,c.x+r,c.y+r)) }
        drawContext.canvas.save()
        drawContext.canvas.clipPath(clip)
        val left = Path()
        val right = Path()
        val steps = 120
        val amp = r * .47f
        for (i in 0..steps) {
            val t = i.toFloat() / steps
            val y = c.y - r * .84f + t * r * 1.68f
            val angle = t * (PI * 4.2) + phase
            val x1 = c.x + sin(angle).toFloat() * amp
            val x2 = c.x - sin(angle).toFloat() * amp
            val depth = cos(angle).toFloat()
            if (i == 0) { left.moveTo(x1,y); right.moveTo(x2,y) } else { left.lineTo(x1,y); right.lineTo(x2,y) }
            if (i % 5 == 0) {
                val alpha = (.38f + .62f * ((depth + 1f) / 2f)).coerceIn(.25f,1f)
                drawLine(Color(0xFF9DFFC4).copy(alpha=alpha),Offset(x1,y),Offset(x2,y),strokeWidth=(1.1f+(depth+1f)*.65f).dp.toPx(),cap=StrokeCap.Round)
                drawCircle(Color(0xFFB8FFD1).copy(alpha=alpha),(1.2f+(depth+1f)).dp.toPx(),Offset(x1,y))
                drawCircle(Color(0xFF55F58F).copy(alpha=alpha),(1.2f+(depth+1f)).dp.toPx(),Offset(x2,y))
            }
        }
        drawPath(left,Brush.horizontalGradient(listOf(Color(0xFF23764D),Color(0xFFB6FFD0),Color(0xFF38E982))),style=Stroke(3.2.dp.toPx(),cap=StrokeCap.Round))
        drawPath(right,Brush.horizontalGradient(listOf(Color(0xFF23764D),Color(0xFFB6FFD0),Color(0xFF38E982))),style=Stroke(3.2.dp.toPx(),cap=StrokeCap.Round))
        drawContext.canvas.restore()
        drawCircle(Color(0x667BFFC0),r,c,style=Stroke(1.1.dp.toPx()))
        drawCircle(Color(0x33FFFFFF),r*.91f,Offset(c.x-r*.09f,c.y-r*.13f),style=Stroke(.7.dp.toPx()))
        drawCircle(Color(0x99FFFFFF),2.dp.toPx(),Offset(c.x-r*.28f,c.y-r*.48f))
        drawCircle(Color(0x887AFFA7),1.5.dp.toPx(),Offset(c.x+r*.49f,c.y+r*.13f))
    }
}

@Composable
fun DnaLifeBalanceChart(
    entries: List<DailyPulseEntry>,
    journalEntries: List<DailyJournalEntry> = emptyList(),
    compact: Boolean = false
) {
    val cutoff = remember {
        java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(
            java.util.Calendar.getInstance().apply { add(java.util.Calendar.DAY_OF_YEAR, -29) }.time
        )
    }
    val recent = entries.filter { it.date >= cutoff }
    val dimensions = listOf(
        "ورزش" to recent.mapNotNull { it.exercise },
        "تغذیه" to recent.mapNotNull { it.mealRhythm },
        "کار" to recent.mapNotNull { it.workHours?.let { hours -> (hours.coerceIn(0f, 12f) / 12f * 5f).toInt().coerceIn(0, 5) } },
        "طبیعت‌گردی" to recent.mapNotNull { it.outdoors },
        "ارتباطات" to recent.mapNotNull { it.social },
        "استراحت" to recent.mapNotNull { it.rest },
        "هنر" to recent.mapNotNull { it.art },
        "موسیقی" to recent.mapNotNull { it.musicMinutes?.let { minutes -> (minutes.coerceIn(0, 120) / 120f * 5f).toInt().coerceIn(0, 5) } },
        "احساسات" to recent.mapNotNull { it.mood },
        "رضایت" to recent.mapNotNull { it.satisfaction }
    )
    val available = dimensions.mapIndexedNotNull { index, item ->
        val values = item.second
        if (values.isEmpty()) null else Triple(index, item.first, (values.average().toFloat() / 5f).coerceIn(0f, 1f))
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("نقشه چندضلعی ۱۰ بُعد زندگی", color = Color(0xFFEAF7F5), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.weight(1f))
            Text("۳۰ روز اخیر", color = Color(0xFF8DD9BA), fontSize = 10.sp)
        }
        Box(Modifier.fillMaxWidth().height(if (compact) 190.dp else 236.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val center = Offset(size.width / 2f, size.height / 2f)
                val radius = size.minDimension * 0.39f
                val count = dimensions.size
                for (ring in 1..5) {
                    val r = radius * ring / 5f
                    val points = (0 until count).map { i ->
                        val angle = -PI / 2.0 + i * 2.0 * PI / count
                        Offset(center.x + cos(angle).toFloat() * r, center.y + sin(angle).toFloat() * r)
                    }
                    val gridPath = Path().apply {
                        moveTo(points.first().x, points.first().y)
                        points.drop(1).forEach { lineTo(it.x, it.y) }
                        close()
                    }
                    drawPath(gridPath, Color(0xFF416174).copy(alpha = if (ring == 5) 0.9f else 0.48f),
                        style = Stroke(width = if (ring == 5) 1.8.dp.toPx() else 1.dp.toPx()))
                }
                for (i in 0 until count) {
                    val angle = -PI / 2.0 + i * 2.0 * PI / count
                    val outer = Offset(center.x + cos(angle).toFloat() * radius, center.y + sin(angle).toFloat() * radius)
                    drawLine(Color(0xFF416174).copy(alpha = 0.65f), center, outer, 1.dp.toPx())
                }
                if (available.size >= 3) {
                    val points = available.map { item ->
                        val angle = -PI / 2.0 + item.first * 2.0 * PI / count
                        Offset(center.x + cos(angle).toFloat() * radius * item.third,
                            center.y + sin(angle).toFloat() * radius * item.third)
                    }
                    val valuePath = Path().apply {
                        moveTo(points.first().x, points.first().y)
                        points.drop(1).forEach { lineTo(it.x, it.y) }
                        close()
                    }
                    drawPath(valuePath, Brush.linearGradient(listOf(Color(0x885CE7F2), Color(0x667B8CFF))))
                    drawPath(valuePath, Color(0xFF5CE7F2), style = Stroke(3.dp.toPx()))
                    points.forEach {
                        drawCircle(Color(0xFFE7FFFF), 4.dp.toPx(), it)
                        drawCircle(Color(0xFF5CE7F2).copy(alpha = 0.3f), 9.dp.toPx(), it)
                    }
                } else {
                    drawCircle(Color(0xFF8DD9BA), 3.dp.toPx(), center)
                }
            }
            if (available.size < 3) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("نمودار آماده ثبت داده است", color = Color(0xFFE6F4F0), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Text("هنوز امتیاز واقعی کافی ثبت نشده", color = Color(0xFF9BAEB6), fontSize = 9.sp)
                }
            }
        }
        if (available.size < 3) {
            Text(
                "در حال حاضر ${entries.size} ثبت نبض روزانه داریم. برای ساخت چندضلعی شخصی، چند روز داده واقعی در بخش «نبض روزانه» ثبت کن؛ هیچ امتیاز فرضی نمایش داده نمی‌شود.",
                color = Color(0xFFB8C5CE), fontSize = 11.sp, lineHeight = 17.sp
            )
        } else {
            Text("هر محور فقط از داده‌های واقعی ثبت‌شده محاسبه شده است.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
        }
        val valuesByIndex = available.associateBy { it.first }
        dimensions.forEachIndexed { index, item ->
            if (index % 2 == 0) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    (index..minOf(index + 1, dimensions.lastIndex)).forEach { axis ->
                        val stat = valuesByIndex[axis]
                        val label = if (stat == null) "${dimensions[axis].first} · ثبت نشده"
                            else "${dimensions[axis].first}  ${(stat.third * 100).toInt()}٪"
                        Text(label, color = if (stat == null) Color(0xFF7F8792) else Color(0xFF8DD9BA),
                            fontSize = 10.sp, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
fun DnaLifeDomainsChart(entries: List<DailyPulseEntry>) {
    val dimensions = listOf(
        "ورزش" to { e: DailyPulseEntry -> e.exercise },
        "تغذیه" to { e: DailyPulseEntry -> e.mealRhythm },
        "کار" to { e: DailyPulseEntry -> e.workHours?.let { (it.coerceIn(0f,12f) / 12f * 5f).toInt().coerceIn(1,5) } },
        "طبیعت" to { e: DailyPulseEntry -> e.outdoors },
        "ارتباط" to { e: DailyPulseEntry -> e.social },
        "استراحت" to { e: DailyPulseEntry -> e.rest },
        "هنر" to { e: DailyPulseEntry -> e.art },
        "حال خوب" to { e: DailyPulseEntry -> e.mood },
        "رضایت" to { e: DailyPulseEntry -> e.satisfaction }
    )
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        val available = dimensions.mapNotNull { (name, valueOf) ->
            val values = entries.mapNotNull(valueOf)
            if (values.isEmpty()) null else name to (values.average().toFloat() / 5f)
        }
        if (available.isEmpty()) {
            Text("با ثبت چند روز در نبض روزانه، ابعاد مختلف زندگی اینجا مقایسه می‌شوند.", color = Color(0xFFA8ABB5), fontSize = 11.sp)
        } else {
            available.forEachIndexed { index, item ->
                val name = item.first
                val value = item.second
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    Text(name, color = Color(0xFFB9C4CE), fontSize = 10.sp, modifier = Modifier.width(48.dp))
                    Canvas(Modifier.weight(1f).height(9.dp)) {
                        drawRoundRect(Color(0xFF263746), cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height))
                        val colors = if (index % 2 == 0) listOf(Color(0xFF38DDA0),Color(0xFF7CE8D5)) else listOf(Color(0xFF65A8F5),Color(0xFF9C8CFF))
                        drawRoundRect(Brush.horizontalGradient(colors),size=Size(size.width*value.coerceIn(0f,1f),size.height),cornerRadius=androidx.compose.ui.geometry.CornerRadius(size.height))
                    }
                    Text((value*100).toInt().toString()+"٪",color=Color(0xFF8DD9BA),fontSize=10.sp,modifier=Modifier.width(32.dp))
                }
            }
        }
    }
}

@Composable
fun DnaTrendChart(entries: List<DailyPulseEntry>, compact: Boolean = false) {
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
        if (!compact) {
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
        }
        if (visible.isEmpty()) {
            Text("این بازه هنوز داده‌ای ندارد. ثبت نبض روزانه، روندها را به‌مرور کامل می‌کند.", color = Color(0xFFA8ABB5), fontSize = 11.sp)
        } else {
            Canvas(Modifier.fillMaxWidth().height(if (compact) 92.dp else 170.dp)) {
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
            if (!compact) Text("روند ثبت‌های موجود در بازه؛ نقاط گمشده به صفر تبدیل یا حدس زده نمی‌شوند. " + visible.size + " روز دارای ثبت.", color = Color(0xFFA8ABB5), fontSize = 10.sp)
        }
    }
}

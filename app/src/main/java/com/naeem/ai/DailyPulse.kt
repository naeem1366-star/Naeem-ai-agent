package com.naeem.ai

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private val DnaBg = Color(0xFF07111F)
private val DnaPanel = Color(0xFF101F32)
private val DnaCyan = Color(0xFF5CE1E6)
private val DnaMint = Color(0xFF55E6A5)
private val DnaViolet = Color(0xFF9D8BFF)
private val DnaText = Color(0xFFEAF5FF)
private val DnaMuted = Color(0xFF91A9BE)

data class DailyPulseEntry(
    val date: String,
    val exercise: Int? = null,
    val meals: Int? = null,
    val mealRhythm: Int? = null,
    val workHours: Float? = null,
    val outdoors: Int? = null,
    val social: Int? = null,
    val rest: Int? = null,
    val art: Int? = null,
    val musicMinutes: Int? = null,
    val note: String = "",
    val savedAt: Long = System.currentTimeMillis(),
    val mood: Int? = null,
    val satisfaction: Int? = null
)

class DailyPulseStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("ema_daily_pulse_v1", Context.MODE_PRIVATE)
    fun todayKey(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    fun get(date: String = todayKey()): DailyPulseEntry? = runCatching {
        val raw = prefs.getString("entry_$date", null) ?: return null
        val o = JSONObject(raw)
        DailyPulseEntry(date, o.optNullableInt("exercise"), o.optNullableInt("meals"),
            o.optNullableInt("mealRhythm"), o.optNullableFloat("workHours"),
            o.optNullableInt("outdoors"), o.optNullableInt("social"), o.optNullableInt("rest"),
            o.optNullableInt("art"), o.optNullableInt("musicMinutes"), o.optString("note"),
            o.optLong("savedAt"), o.optNullableInt("mood"), o.optNullableInt("satisfaction"))
    }.getOrNull()
    fun save(e: DailyPulseEntry) {
        val o = JSONObject().put("date", e.date).put("savedAt", e.savedAt).put("note", e.note)
        e.exercise?.let { o.put("exercise", it) }; e.meals?.let { o.put("meals", it) }
        e.mealRhythm?.let { o.put("mealRhythm", it) }; e.workHours?.let { o.put("workHours", it) }
        e.outdoors?.let { o.put("outdoors", it) }; e.social?.let { o.put("social", it) }
        e.rest?.let { o.put("rest", it) }; e.art?.let { o.put("art", it) }
        e.musicMinutes?.let { o.put("musicMinutes", it) }
        e.mood?.let { o.put("mood", it) }; e.satisfaction?.let { o.put("satisfaction", it) }
        check(prefs.edit().putString("entry_${e.date}", o.toString()).commit()) { "ذخیره اطلاعات روزانه انجام نشد." }
        prefs.edit().putString("last_completed_date", e.date).apply()
    }
    fun completed(date: String = todayKey()) = get(date) != null
    fun latest(): List<DailyPulseEntry> = prefs.all.keys.filter { it.startsWith("entry_") }
        .mapNotNull { get(it.removePrefix("entry_")) }.sortedByDescending { it.date }.take(90)
}

private fun JSONObject.optNullableInt(key: String): Int? = if (has(key) && !isNull(key)) optInt(key) else null
private fun JSONObject.optNullableFloat(key: String): Float? = if (has(key) && !isNull(key)) optDouble(key).toFloat() else null

object DailyPulseReminder {
    const val CHANNEL = "ema_daily_pulse"
    const val ACTION = "com.naeem.ai.DAILY_PULSE_REMINDER"
    const val EXTRA_STAGE = "daily_pulse_stage"
    private const val REQUEST = 9417

    fun scheduleNext(context: Context, stage: String = "evening") {
        val c = Calendar.getInstance()
        val hour = when (stage) { "late" -> 22; "morning" -> 10; else -> 21 }
        c.set(Calendar.HOUR_OF_DAY, hour)
        c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0)
        if (c.timeInMillis <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1)
        scheduleAt(context, c.timeInMillis, stage)
    }

    fun rescheduleAfterBoot(context: Context) {
        ensureChannel(context)
        scheduleNext(context, "evening")
    }

    fun scheduleToday(context: Context) {
        val prefs = context.getSharedPreferences("ema_daily_pulse_v1", Context.MODE_PRIVATE)
        if (prefs.getBoolean("reminder_initialized", false)) return
        val now = Calendar.getInstance()
        val target = (now.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, 21); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= now.timeInMillis) add(Calendar.DAY_OF_YEAR, 1)
        }
        scheduleAt(context, target.timeInMillis, "evening")
        prefs.edit().putBoolean("reminder_initialized", true).apply()
    }

    private fun scheduleAt(context: Context, time: Long, stage: String) {
        val intent = Intent(context, DailyPulseReceiver::class.java).setAction(ACTION).putExtra(EXTRA_STAGE, stage)
        val pending = PendingIntent.getBroadcast(context, REQUEST, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pending)
            else alarm.setExact(AlarmManager.RTC_WAKEUP, time, pending)
        } catch (_: SecurityException) {
            alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pending)
        }
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL, "نبض روزانه ایما", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "یادآوری ثبت تجربه‌ها و فعالیت‌های روزانه در DNA ایما"
            }
            (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
        }
    }
}

class DailyPulseReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val store = DailyPulseStore(context)
        val stage = intent?.getStringExtra(DailyPulseReminder.EXTRA_STAGE) ?: "evening"
        val calendar = Calendar.getInstance()
        if (stage == "morning") calendar.add(Calendar.DAY_OF_YEAR, -1)
        val checkDate = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(calendar.time)
        if (store.completed(checkDate)) {
            DailyPulseReminder.scheduleNext(context, "evening")
            return
        }
        DailyPulseReminder.ensureChannel(context)
        context.getSharedPreferences("ema_daily_pulse_v1", Context.MODE_PRIVATE).edit()
            .putString("pending_date", checkDate).apply()
        val launch = Intent(context, MainActivity::class.java).apply {
            putExtra("ema_shortcut_module", "نبض روزانه")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val open = PendingIntent.getActivity(context, 9418, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val title = when (stage) {
            "late" -> "یادت نره نبض امروز رو ثبت کنی"
            "morning" -> "ثبت نبض روز گذشته"
            else -> "امروزت رو در DNA ایما ثبت کن"
        }
        val body = when (stage) {
            "late" -> "یک یادآوری کوتاه دیگر؛ چند دقیقه برای ثبت روزت وقت بگذار."
            "morning" -> "اطلاعات دیشب هنوز ثبت نشده؛ هر زمان آماده‌ای تکمیلش کن."
            else -> "ورزش، تغذیه، کار، هنر، موسیقی و حال‌وهوای امروزت را ثبت کن."
        }
        if (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            val notification = NotificationCompat.Builder(context, DailyPulseReminder.CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body)).setContentIntent(open)
                .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT).build()
            runCatching { NotificationManagerCompat.from(context).notify(9419, notification) }
        }
        when (stage) {
            "evening" -> DailyPulseReminder.scheduleNext(context, "late")
            "late" -> DailyPulseReminder.scheduleNext(context, "morning")
            else -> DailyPulseReminder.scheduleNext(context, "evening")
        }
    }
}

@Composable
fun DailyPulseScreen(onClose: () -> Unit, onSaved: (DailyPulseEntry) -> Unit = {}) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val store = remember { DailyPulseStore(context) }
    val targetDate = remember {
        context.getSharedPreferences("ema_daily_pulse_v1", Context.MODE_PRIVATE)
            .getString("pending_date", null) ?: store.todayKey()
    }
    val old = remember { store.get(targetDate) }
    val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    var exercise by remember { mutableStateOf(old?.exercise) }
    var meals by remember { mutableStateOf(old?.meals) }
    var rhythm by remember { mutableStateOf(old?.mealRhythm) }
    var work by remember { mutableStateOf(old?.workHours?.toString().orEmpty()) }
    var outdoors by remember { mutableStateOf(old?.outdoors) }
    var social by remember { mutableStateOf(old?.social) }
    var rest by remember { mutableStateOf(old?.rest) }
    var mood by remember { mutableStateOf(old?.mood) }
    var satisfaction by remember { mutableStateOf(old?.satisfaction) }
    var art by remember { mutableStateOf(old?.art) }
    var music by remember { mutableStateOf(old?.musicMinutes?.toString().orEmpty()) }
    var note by remember { mutableStateOf(old?.note.orEmpty()) }
    var saved by remember { mutableStateOf(false) }
    val scroll = rememberInfiniteTransition(label = "pulse")
    val glow by scroll.animateFloat(0.35f, 0.8f, infiniteRepeatable(tween(2400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "glow")

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF07111F), Color(0xFF0B2034), Color(0xFF11182B))))) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 18.dp, bottom = 36.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text("نبض روزانه", color = DnaText, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                        Text("یک مکث کوتاه برای شناخت بهتر خودت", color = DnaMuted, fontSize = 12.sp)
                    }
                    IconButton(onClick = onClose) { Icon(Icons.Default.Close, null, tint = DnaText) }
                }
                if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    OutlinedButton(onClick = { notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS) }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.outlinedButtonColors(contentColor = DnaCyan)) {
                        Icon(Icons.Default.NotificationsActive, null); Spacer(Modifier.width(8.dp)); Text("فعال‌سازی یادآوری روزانه")
                    }
                }
            }
            item { DnaHero(glow) }
            item {
                Text(
                    if (targetDate == store.todayKey()) "امروزت چطور گذشت؟" else "روز $targetDate چطور گذشت؟",
                    color = DnaText, fontSize = 18.sp, fontWeight = FontWeight.SemiBold
                )
                if (targetDate != store.todayKey()) {
                    Text("این ثبت برای روز گذشته است؛ اطلاعات امروزت جداگانه ذخیره می‌شود.", color = DnaMuted, fontSize = 11.sp)
                }
            }
            item { RatingQuestion("فعالیت بدنی و ورزش", "از بی‌تحرکی تا فعالیت کامل", exercise, { exercise = it }) }
            item {
                PulseCard {
                    Text("تغذیه", color = DnaText, fontWeight = FontWeight.SemiBold)
                    Text("چند وعده اصلی غذا خوردی؟", color = DnaMuted, fontSize = 12.sp)
                    ChoiceRow((0..3).map { if (it == 0) "۰" else it.toString() }, meals?.toString(), { meals = it.toIntOrNull() })
                    Spacer(Modifier.height(8.dp))
                    Text("وعده‌ها چقدر منظم و به‌موقع بودند؟", color = DnaMuted, fontSize = 12.sp)
                    RatingChoices(rhythm, { rhythm = it })
                }
            }
            item { PulseCard {
                Text("کار و تمرکز", color = DnaText, fontWeight = FontWeight.SemiBold)
                Text("چند ساعت کار مفید داشتی؟", color = DnaMuted, fontSize = 12.sp)
                OutlinedTextField(work, { work = it.filter { ch -> ch.isDigit() || ch == '.' }.take(4) }, modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("مثلاً ۶.۵ ساعت") }, singleLine = true, suffix = { Text("ساعت") })
            } }
            item { RatingQuestion("طبیعت و فضای باز", "زمانی برای هوای آزاد و بیرون از خانه داشتی؟", outdoors, { outdoors = it }) }
            item { RatingQuestion("ارتباط انسانی", "ارتباط با دوستان، خانواده یا دیگران", social, { social = it }) }
            item { RatingQuestion("استراحت و بازیابی", "کیفیت استراحت و انرژی امروز", rest, { rest = it }) }
            item { RatingQuestion("حال‌وهوای امروز", "حسی که خودت درباره حال امروزت گزارش می‌کنی", mood, { mood = it }) }
            item { RatingQuestion("رضایت از روز", "در مجموع چقدر از امروزت راضی هستی؟", satisfaction, { satisfaction = it }) }
            item { RatingQuestion("هنر و خلاقیت", "نقاشی، طراحی، نوشتن، ساختن یا خلق‌کردن", art, { art = it }) }
            item { PulseCard {
                Text("موسیقی", color = DnaText, fontWeight = FontWeight.SemiBold)
                Text("چند دقیقه موسیقی گوش دادی؟", color = DnaMuted, fontSize = 12.sp)
                OutlinedTextField(music, { music = it.filter(Char::isDigit).take(4) }, modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("مثلاً ۴۵ دقیقه") }, singleLine = true, suffix = { Text("دقیقه") })
            } }
            item { PulseCard {
                Text("چیزی هست که دوست داری از امروز به خاطر بسپاری؟", color = DnaText, fontWeight = FontWeight.SemiBold)
                OutlinedTextField(note, { note = it.take(500) }, modifier = Modifier.fillMaxWidth().heightIn(min = 90.dp),
                    placeholder = { Text("یک اتفاق، حس، ایده یا نکته…") })
            } }
            item {
                Button(onClick = {
                    val entry = DailyPulseEntry(targetDate, exercise, meals, rhythm, work.toFloatOrNull(), outdoors, social, rest, art, music.toIntOrNull(), note, mood = mood, satisfaction = satisfaction)
                    runCatching { store.save(entry) }.onSuccess {
                        context.getSharedPreferences("ema_daily_pulse_v1", Context.MODE_PRIVATE).edit().remove("pending_date").apply()
                        saved = true
                        onSaved(entry)
                        DailyPulseReminder.scheduleNext(context, "evening")
                    }
                }, enabled = exercise != null || meals != null || rhythm != null || work.isNotBlank() || outdoors != null || social != null || rest != null || mood != null || satisfaction != null || art != null || music.isNotBlank() || note.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(54.dp), colors = ButtonDefaults.buttonColors(containerColor = DnaMint, contentColor = Color(0xFF062018)), shape = RoundedCornerShape(18.dp)) {
                    Icon(Icons.Default.Fingerprint, null); Spacer(Modifier.width(8.dp))
                    Text(if (old != null) "به‌روزرسانی ثبت این روز" else "ثبت در DNA من", fontWeight = FontWeight.Bold)
                }
                if (saved || old != null) Text("✓ اطلاعات روی همین دستگاه ذخیره شد و به پرونده نبض روزانه اضافه شد.", color = DnaMint, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                Text("پاسخ‌های خالی، دادهٔ ثبت‌نشده محسوب می‌شوند؛ نه امتیاز صفر.", color = DnaMuted, fontSize = 11.sp, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
}

@Composable
private fun DnaHero(glow: Float) {
    PulseCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(116.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val center = Offset(size.width / 2, size.height / 2)
                    drawCircle(Brush.radialGradient(listOf(DnaCyan.copy(alpha = glow * .25f), Color.Transparent), center, size.minDimension / 2), size.minDimension / 2, center)
                    val head = Offset(center.x, size.height * .18f)
                    drawCircle(DnaCyan.copy(alpha = .8f), size.minDimension * .09f, head)
                    val body = Path().apply {
                        moveTo(center.x - 12, size.height * .30f); cubicTo(center.x - 34, size.height * .38f, center.x - 28, size.height * .55f, center.x - 18, size.height * .65f)
                        lineTo(center.x - 13, size.height * .92f); lineTo(center.x + 13, size.height * .92f); lineTo(center.x + 18, size.height * .65f)
                        cubicTo(center.x + 28, size.height * .55f, center.x + 34, size.height * .38f, center.x + 12, size.height * .30f); close()
                    }
                    drawPath(body, Brush.verticalGradient(listOf(DnaCyan.copy(alpha = .40f), DnaViolet.copy(alpha = .16f))))
                    drawPath(body, DnaCyan.copy(alpha = .9f), style = androidx.compose.ui.graphics.drawscope.Stroke(1.5.dp.toPx()))
                    drawLine(DnaCyan, Offset(center.x - 14, size.height * .40f), Offset(center.x - 43, size.height * .58f), 2.dp.toPx())
                    drawLine(DnaCyan, Offset(center.x + 14, size.height * .40f), Offset(center.x + 43, size.height * .58f), 2.dp.toPx())
                    for (i in 0..5) {
                        val y = size.height * (.34f + i * .085f)
                        val x1 = center.x + sin(i * PI / 2).toFloat() * 8
                        val x2 = center.x - sin(i * PI / 2).toFloat() * 8
                        drawLine(DnaMint.copy(alpha = .9f), Offset(x1, y), Offset(x2, y + 4.dp.toPx()), 2.dp.toPx())
                    }
                }
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("DNA زندهٔ تو", color = DnaCyan, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text("هر ثبت کوچک، تصویر دقیق‌تری از الگوهای زندگی تو می‌سازد.", color = DnaText, fontSize = 12.sp, lineHeight = 19.sp)
                Text("شخصیت  •  رفتار  •  هنر  •  تعادل زندگی", color = DnaMuted, fontSize = 10.sp)
            }
        }
    }
}

@Composable
private fun RatingQuestion(title: String, subtitle: String, value: Int?, onChange: (Int) -> Unit) {
    PulseCard {
        Text(title, color = DnaText, fontWeight = FontWeight.SemiBold)
        Text(subtitle, color = DnaMuted, fontSize = 11.sp)
        RatingChoices(value, onChange)
    }
}

@Composable
private fun RatingChoices(value: Int?, onChange: (Int) -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        (0..5).forEach { n ->
            Box(Modifier.weight(1f).height(40.dp).background(if (value == n) DnaMint.copy(alpha = .22f) else Color(0xFF172A40), RoundedCornerShape(12.dp))
                .border(1.dp, if (value == n) DnaMint else Color(0x334E7896), RoundedCornerShape(12.dp)).clickable { onChange(n) },
                contentAlignment = Alignment.Center) {
                Text(n.toString(), color = if (value == n) DnaMint else DnaText, fontWeight = FontWeight.Bold)
            }
        }
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text("کم", color = DnaMuted, fontSize = 9.sp); Text("زیاد", color = DnaMuted, fontSize = 9.sp)
    }
}

@Composable
private fun ChoiceRow(options: List<String>, selected: String?, onPick: (String) -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { option ->
            Box(Modifier.weight(1f).height(40.dp).background(if (selected == option) DnaMint.copy(alpha = .2f) else Color(0xFF172A40), RoundedCornerShape(12.dp))
                .border(1.dp, if (selected == option) DnaMint else Color.Transparent, RoundedCornerShape(12.dp)).clickable { onPick(option) }, contentAlignment = Alignment.Center) {
                Text(option, color = DnaText, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun PulseCard(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Color(0xCC14283D), Color(0xDD0D1C2D))), RoundedCornerShape(20.dp))
        .border(1.dp, Color(0x335CE1E6), RoundedCornerShape(20.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(9.dp), content = content)
}

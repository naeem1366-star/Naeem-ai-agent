package com.naeem.ai

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.speech.tts.TextToSpeech
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.util.Locale

@Composable
fun EmaFirstRunExperience(
    isEnglish: Boolean,
    onFinished: () -> Unit
) {
    val context = LocalContext.current
    var phase by remember { mutableIntStateOf(0) } // tutorial -> particle welcome
    var greetingVisible by remember { mutableStateOf(false) }
    var step by remember { mutableIntStateOf(0) }

    DisposableEffect(phase) {
        var player: MediaPlayer? = null
        if (phase == 1) {
            player = MediaPlayer()
            runCatching {
                player?.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                player?.setDataSource("https://d2ol7oe51mr4n9.cloudfront.net/user_3LJBYNPO9aE8CSFfEtbq4j6U6fY/69503153-1ce0-4db0-8928-c21578b71f23.mp3")
                player?.setOnPreparedListener { it.start() }
                player?.setOnErrorListener { _, _, _ -> true }
                player?.prepareAsync()
            }.onFailure { player?.release(); player = null }
        }
        onDispose {
            runCatching { player?.stop() }
            runCatching { player?.release() }
        }
    }

    DisposableEffect(greetingVisible) {
        var tts: TextToSpeech? = null
        if (greetingVisible) {
            tts = TextToSpeech(context) { status ->
                if (status == TextToSpeech.SUCCESS) {
                    val locale = if (isEnglish) Locale.US else Locale("fa", "IR")
                    val languageStatus = tts?.setLanguage(locale) ?: TextToSpeech.LANG_MISSING_DATA
                    if (languageStatus >= TextToSpeech.LANG_AVAILABLE) {
                        tts?.setSpeechRate(0.94f)
                        val greeting = if (isEnglish) {
                            "Hello, welcome to EMA. You can talk to me whenever you're ready."
                        } else {
                            "سلام، به ایما خوش اومدی. هر وقت آماده‌ای می‌تونی با من صحبت کنی."
                        }
                        tts?.speak(greeting, TextToSpeech.QUEUE_FLUSH, null, "ema-first-run-greeting")
                    }
                }
            }
        }
        onDispose {
            runCatching { tts?.stop() }
            runCatching { tts?.shutdown() }
        }
    }

    LaunchedEffect(phase) {
        if (phase == 1) {
            delay(15_000)
            greetingVisible = true
        }
    }

    val titlesFa = listOf("گفت‌وگوی اصلی", "صحبت کردن با صدا", "ابزارهای ایما", "حافظه و حریم خصوصی", "ساختن و تحقیق کردن")
    val bodiesFa = listOf(
        "اینجا فضای اصلی گفت‌وگوی تو با ایماست. هر سؤال، ایده یا کاری داری بنویس؛ ایما پاسخ می‌دهد و می‌توانی گفت‌وگو را ادامه بدهی.",
        "برای حرف زدن به‌جای تایپ، از دکمه میکروفون استفاده کن. هر زمان خواستی می‌توانی مکالمه صوتی را شروع یا متوقف کنی.",
        "از منو و بخش ابزارها وارد فضاهای مختلف شو؛ مثل سلامت، سفر، امور مالی، کارهای روزانه، روزنگار و شبکه اجتماعی.",
        "هر چیزی قرار نیست خودکار در حافظه بماند. ایما فقط طبق قابلیت‌ها و اجازه‌هایی که فعال می‌کنی اطلاعات را نگه می‌دارد؛ تنظیمات و کنترل داده‌ها دست خودت است.",
        "برای تحقیق، برنامه‌ریزی، تولید تصویر، ویدئو یا موسیقی، درخواستت را واضح در چت بنویس یا ابزار مرتبط را باز کن. می‌توانی از یک کار ساده شروع کنی."
    )
    val titlesEn = listOf("Your main chat", "Talk with your voice", "EMA tools", "Memory and privacy", "Create and research")
    val bodiesEn = listOf(
        "This is your main space to talk with EMA. Type a question, idea, or task, then keep the conversation going naturally.",
        "Use the microphone when you prefer speaking instead of typing. Start or stop voice interaction whenever you need.",
        "Open the menu and tools to explore spaces such as health, travel, finance, daily tasks, journal, and social features.",
        "Not everything is saved automatically. Memory depends on the features and permissions you choose; you stay in control of your information.",
        "Ask EMA to research, plan, or create images, videos, and music, or open the related tool. Start with one simple task."
    )
    val titles = if (isEnglish) titlesEn else titlesFa
    val bodies = if (isEnglish) bodiesEn else bodiesFa

    Box(Modifier.fillMaxSize().background(Color(0xB8050A12))) {
        when (phase) {
            0 -> {
                Box(Modifier.fillMaxSize().background(Color(0xC9050A12)), contentAlignment = Alignment.Center) {
                    Surface(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 22.dp),
                        color = Color(0xFF14263B),
                        shape = RoundedCornerShape(26.dp),
                        border = BorderStroke(1.dp, Color(0x557DAFE4))
                    ) {
                        Column(
                            Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                if (isEnglish) "GETTING STARTED" else "آشنایی با ایما",
                                color = Color(0xFF91BCE8), fontSize = 11.sp, fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(13.dp))
                            Text(titles[step], color = Color.White, fontSize = 23.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                            Spacer(Modifier.height(14.dp))
                            Text(bodies[step], color = Color(0xFFC2CFDE), fontSize = 15.sp, lineHeight = 26.sp, textAlign = TextAlign.Center)
                            Spacer(Modifier.height(22.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                                repeat(titles.size) { index ->
                                    Box(
                                        Modifier.size(if (index == step) 9.dp else 7.dp)
                                            .background(if (index == step) Color(0xFFDCE8FA) else Color(0x557D97BA), RoundedCornerShape(50))
                                    )
                                }
                            }
                            Spacer(Modifier.height(20.dp))
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                if (step > 0) {
                                    OutlinedButton(
                                        onClick = { step-- }, modifier = Modifier.weight(1f).height(50.dp),
                                        shape = RoundedCornerShape(15.dp)
                                    ) { Text(if (isEnglish) "Back" else "قبلی", color = Color.White) }
                                }
                                Button(
                                    onClick = {
                                        if (step < titles.lastIndex) step++ else phase = 1
                                    },
                                    modifier = Modifier.weight(1.4f).height(50.dp),
                                    shape = RoundedCornerShape(15.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDCE8FA), contentColor = Color(0xFF101A2A))
                                ) {
                                    Text(
                                        if (step < titles.lastIndex) (if (isEnglish) "Next" else "بعدی")
                                        else (if (isEnglish) "Continue" else "ادامه و نمایش ایما"),
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                            TextButton(onClick = { phase = 1 }, modifier = Modifier.padding(top = 5.dp)) {
                                Text(if (isEnglish) "Skip tutorial" else "رد کردن آموزش", color = Color(0xFF9EACC0))
                            }
                            Text(
                                if (isEnglish) "${step + 1} of ${titles.size}" else "${step + 1} از ${titles.size}",
                                color = Color(0xFF8296AE), fontSize = 11.sp
                            )
                        }
                    }
                }
            }
            1 -> {
                EmaParticleWelcome(
                    modifier = Modifier.fillMaxSize(),
                    hint = if (isEnglish) "EMA is here · tap the particles to enable voice response" else "ایما اینجاست · برای واکنش ذرات به صدایت لمس کن"
                )
                Text(
                    if (isEnglish) "A new way to experience your day" else "یک شروع تازه؛ یک همراه هوشمند",
                    modifier = Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 34.dp),
                    color = Color(0xFFE7F1FF), fontSize = 15.sp, fontWeight = FontWeight.Medium,
                    textAlign = TextAlign.Center
                )
            }
            else -> {
                EmaParticleWelcome(
                    modifier = Modifier.fillMaxSize(),
                    hint = if (isEnglish) "EMA is here · tap the particles to enable voice response" else "ایما اینجاست · برای واکنش ذرات به صدایت لمس کن"
                )
                if (greetingVisible) {
                    Column(
                        Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                            .navigationBarsPadding().padding(horizontal = 26.dp, vertical = 22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            if (isEnglish) "Hello, welcome to EMA. You can talk to me whenever you're ready."
                            else "سلام، به ایما خوش اومدی. هر وقت آماده‌ای می‌تونی با من صحبت کنی.",
                            color = Color.White, fontSize = 18.sp, lineHeight = 28.sp,
                            fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(
                            onClick = onFinished,
                            modifier = Modifier.fillMaxWidth().height(52.dp),
                            shape = RoundedCornerShape(17.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDCE8FA), contentColor = Color(0xFF101A2A))
                        ) {
                            Text(if (isEnglish) "Enter EMA" else "ورود به ایما", fontWeight = FontWeight.Bold)
                        }
                    }
                } else {
                    Text(
                        if (isEnglish) "A new way to experience your day" else "یک شروع تازه؛ یک همراه هوشمند",
                        modifier = Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 34.dp),
                        color = Color(0xFFE7F1FF), fontSize = 15.sp, fontWeight = FontWeight.Medium,
                        textAlign = TextAlign.Center
                    )
                }
            }
        }
    }
}

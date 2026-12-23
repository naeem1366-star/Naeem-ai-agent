package com.ema.nickgamestudio

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import kotlin.random.Random

private val Background = Color(0xFF101722)
private val SurfaceColor = Color(0xFF1B2938)
private val Accent = Color(0xFF55D6CF)
private val StarColor = Color(0xFFFFCF70)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Background
                ) {
                    NickStudioScreen()
                }
            }
        }
    }
}

@Composable
private fun NickStudioScreen() {
    val context = LocalContext.current
    var idea by remember { mutableStateOf("") }
    var gameName by remember { mutableStateOf("بازی نیک") }
    var isPlaying by remember { mutableStateOf(false) }
    var score by remember { mutableIntStateOf(0) }
    var starX by remember { mutableStateOf(0.5f) }
    var starY by remember { mutableStateOf(0.35f) }
    var status by remember { mutableStateOf("ایده‌ات را بنویس یا با میکروفون بگو.") }

    val voiceInput = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val spoken = result.data
            ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            ?.firstOrNull()
        if (!spoken.isNullOrBlank()) {
            idea = (idea + " " + spoken).trim()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
            .padding(horizontal = 20.dp, vertical = 18.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("🎮", fontSize = 30.sp)
            Spacer(Modifier.size(12.dp))
            Column {
                Text(
                    "NICK GAME STUDIO",
                    color = Accent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "بازی‌ساز نیک",
                    color = Color.White,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }

        Spacer(Modifier.size(24.dp))

        if (!isPlaying) {
            Text(
                "بازی خودت را بساز",
                color = Color.White,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.size(8.dp))
            Text(
                "فقط توضیح بده دوست داری چه بازی‌ای داشته باشی.",
                color = Color.LightGray,
                fontSize = 13.sp
            )
            Spacer(Modifier.size(18.dp))

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceColor)
            ) {
                Column(Modifier.padding(16.dp)) {
                    BasicTextField(
                        value = idea,
                        onValueChange = { idea = it },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(150.dp),
                        textStyle = androidx.compose.ui.text.TextStyle(
                            color = Color.White,
                            fontSize = 16.sp,
                            lineHeight = 25.sp
                        ),
                        decorationBox = { innerTextField ->
                            Box {
                                if (idea.isBlank()) {
                                    Text(
                                        "مثلاً: یک گربه در جنگل دنبال ستاره‌ها می‌گردد...",
                                        color = Color.Gray,
                                        fontSize = 15.sp
                                    )
                                }
                                innerTextField()
                            }
                        }
                    )
                    Spacer(Modifier.size(12.dp))
                    OutlinedButton(
                        onClick = {
                            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                putExtra(
                                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                                )
                                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
                                putExtra(RecognizerIntent.EXTRA_PROMPT, "ایده بازی‌ات را بگو")
                            }
                            runCatching { voiceInput.launch(intent) }
                                .onFailure {
                                    status = "ورودی صوتی در این دستگاه در دسترس نیست."
                                }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("🎙  گفتن ایده با صدا")
                    }
                }
            }

            Spacer(Modifier.size(18.dp))
            Button(
                onClick = {
                    if (idea.isBlank()) {
                        status = "اول ایده بازی‌ات را بنویس یا بگو."
                    } else {
                        gameName = idea.trim().take(28).ifBlank { "بازی من" }
                        score = 0
                        starX = 0.5f
                        starY = 0.35f
                        isPlaying = true
                        status = "نمونه اولیه بازی آماده است."
                        saveLastGame(context, gameName, idea)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Accent)
            ) {
                Text(
                    "بساز و بازی کن",
                    color = Background,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.size(10.dp))
            Text(
                status,
                color = Color.Gray,
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    gameName,
                    color = Color.White,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.weight(1f)
                )
                Text("⭐ $score", color = StarColor, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.size(8.dp))
            Text("روی ستاره بزن و امتیاز بگیر!", color = Color.LightGray, fontSize = 13.sp)
            Spacer(Modifier.size(14.dp))

            StarGame(
                starX = starX,
                starY = starY,
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            ) {
                score += 1
                starX = Random.nextFloat() * 0.76f + 0.12f
                starY = Random.nextFloat() * 0.66f + 0.12f
            }

            Spacer(Modifier.size(14.dp))
            Button(
                onClick = {
                    score = 0
                    starX = 0.5f
                    starY = 0.35f
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = Accent)
            ) {
                Text("شروع دوباره", color = Background)
            }
            OutlinedButton(
                onClick = { isPlaying = false },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("ویرایش ایده")
            }
        }
    }
}

@Composable
private fun StarGame(
    starX: Float,
    starY: Float,
    modifier: Modifier = Modifier,
    onCollect: () -> Unit
) {
    Box(
        modifier = modifier
            .background(Color(0xFF14283A), RoundedCornerShape(22.dp))
            .clickable { onCollect() }
            .padding(8.dp)
    ) {
        Canvas(Modifier.fillMaxSize()) {
            for (index in 0..24) {
                val x = (index * 79f) % size.width
                val y = (index * 47f) % size.height
                drawCircle(
                    color = Color.White.copy(alpha = 0.35f),
                    radius = 2.dp.toPx(),
                    center = Offset(x, y)
                )
            }
            drawCircle(
                color = StarColor,
                radius = 23.dp.toPx(),
                center = Offset(size.width * starX, size.height * starY)
            )
            drawCircle(
                color = Color.White,
                radius = 10.dp.toPx(),
                center = Offset(size.width * starX, size.height * starY),
                style = Stroke(width = 2.dp.toPx())
            )
            drawRoundRect(
                color = Color(0xFF4EBA91),
                topLeft = Offset(0f, size.height * 0.88f),
                size = androidx.compose.ui.geometry.Size(size.width, size.height * 0.12f)
            )
        }
        Text(
            "برای گرفتن ستاره، صفحه را لمس کن",
            color = Color.White,
            fontSize = 12.sp,
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 12.dp)
        )
    }
}

private fun saveLastGame(context: Context, name: String, idea: String) {
    val data = JSONObject()
        .put("name", name)
        .put("idea", idea)
        .put("savedAt", System.currentTimeMillis())
    context.getSharedPreferences("nick_studio", Context.MODE_PRIVATE)
        .edit()
        .putString("last_game", data.toString())
        .apply()
}

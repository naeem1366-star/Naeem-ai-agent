package com.ema.nickgamestudio

import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.json.JSONObject\nimport org.json.JSONArray
import kotlin.random.Random

private val Night = Color(0xFF101522)
private val Panel = Color(0xFF1B2638)
private val Cyan = Color(0xFF54D6D0)
private val Gold = Color(0xFFFFC96B)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme(colorScheme = darkColorScheme(primary = Cyan, secondary = Gold, background = Night, surface = Panel)) { StudioApp() } }
    }
}

data class GameProject(val name: String, val idea: String, val genre: String, val created: Long = System.currentTimeMillis())

@Composable
fun StudioApp() {
    val context = androidx.compose.ui.platform.LocalContext.current
    var idea by remember { mutableStateOf("") }
    var selectedGenre by remember { mutableStateOf("سکوبازی") }
    var projectName by remember { mutableStateOf("ماجراجویی نیک") }
    var screen by remember { mutableStateOf("home") }
    var score by remember { mutableIntStateOf(0) }
    var playerX by remember { mutableFloatStateOf(.5f) }
    var starX by remember { mutableFloatStateOf(.25f) }
    var starY by remember { mutableFloatStateOf(.28f) }
    var projects by remember { mutableStateOf(loadProjects(context)) }
    var status by remember { mutableStateOf("آفلاین هم می‌توانی بازی‌های نمونه را بسازی و امتحان کنی.") }
    val genres = listOf("سکوبازی", "هزارتو", "مسابقه‌ای", "پازل", "دانش‌نامه", "ماجراجویی از بالا")
    val speech = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        if (!spoken.isNullOrBlank()) idea = (idea + " " + spoken).trim()
    }

    Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF101522), Color(0xFF17283A), Color(0xFF101522)))).padding(18.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = RoundedCornerShape(16.dp), color = Cyan.copy(alpha=.16f)) { Text("🎮", Modifier.padding(12.dp), fontSize=28.sp) }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text("NICK GAME STUDIO", color=Cyan, fontSize=12.sp, fontWeight=FontWeight.Bold)
                Text("استودیوی بازی‌سازی نیک", fontSize=21.sp, fontWeight=FontWeight.ExtraBold, color=Color.White)
            }
            IconButton(onClick={screen="projects"}) { Icon(Icons.Default.FolderOpen, contentDescription="پروژه‌ها", tint=Color.White) }
        }
        Spacer(Modifier.height(16.dp))
        if (screen == "play") {
            Row(verticalAlignment=Alignment.CenterVertically) {
                Text(projectName, Modifier.weight(1f), color=Color.White, fontSize=20.sp, fontWeight=FontWeight.Bold)
                Text("⭐ $score", color=Gold, fontWeight=FontWeight.Bold)
                TextButton(onClick={\n                    val saved = GameProject(projectName.ifBlank { "بازی من" }, idea, selectedGenre)\n                    projects = (projects.filterNot { it.name == saved.name } + saved)\n                    persistProjects(context, projects)\n                    status = "بازی ذخیره شد."\n                }) { Text("ذخیره") }\n                TextButton(onClick={screen="home"}) { Text("بازگشت") }
            }
            Text("ستاره‌ها را بگیر و امتیاز جمع کن!", color=Color.LightGray)
            Spacer(Modifier.height(12.dp))
            GameBoard(playerX, starX, starY, Modifier.weight(1f)) {
                score += 1
                starX = Random.nextFloat()*.76f+.12f
                starY = Random.nextFloat()*.65f+.12f
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceEvenly, verticalAlignment=Alignment.CenterVertically) {
                FilledTonalButton(onClick={playerX=(playerX-.12f).coerceAtLeast(.08f)}) { Icon(Icons.Default.ArrowBack, null); Text("چپ") }
                FilledTonalButton(onClick={playerX=(playerX+.12f).coerceAtMost(.92f)}) { Text("راست"); Icon(Icons.Default.ArrowForward, null) }
            }
            Spacer(Modifier.height(10.dp))
            OutlinedButton(onClick={score=0; playerX=.5f}, Modifier.fillMaxWidth()) { Text("شروع دوباره") }
        } else if (screen == "projects") {
            Text("بازی‌های من", color=Color.White, fontSize=23.sp, fontWeight=FontWeight.Bold)
            Spacer(Modifier.height(10.dp))
            if (projects.isEmpty()) Text("هنوز بازی‌ای ذخیره نکردی. اولین بازی‌ات را بساز!", color=Color.LightGray)
            LazyColumn { items(projects) { p ->
                Card(Modifier.fillMaxWidth().padding(vertical=5.dp).clickable { projectName=p.name; idea=p.idea; selectedGenre=p.genre; screen="play"; score=0 }, colors=CardDefaults.cardColors(containerColor=Panel)) {
                    Column(Modifier.padding(14.dp)) { Text(p.name, color=Color.White, fontWeight=FontWeight.Bold); Text(p.genre+" • "+p.idea, color=Color.LightGray, fontSize=12.sp); Row { TextButton(onClick={ projectName=p.name+" (کپی)"; idea=p.idea; selectedGenre=p.genre; screen="home" }) { Text("کپی") }; TextButton(onClick={ val send=Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "بازی: "+p.name+"\\nنوع: "+p.genre+"\\nایده: "+p.idea); context.startActivity(Intent.createChooser(send,"اشتراک بازی")) }) { Text("اشتراک") } } }
                }
            } }
            Button(onClick={screen="home"}, Modifier.fillMaxWidth()) { Text("ساخت بازی تازه") }
        } else {
            Card(colors=CardDefaults.cardColors(containerColor=Panel), shape=RoundedCornerShape(22.dp)) {
                Column(Modifier.padding(16.dp)) {
                    Text("✨ ایده‌ات را به بازی تبدیل کن", color=Color.White, fontSize=19.sp, fontWeight=FontWeight.Bold)
                    Text("با چند جمله بگو چه بازی‌ای دوست داری؛ لازم نیست برنامه‌نویسی بلد باشی.", color=Color.LightGray, fontSize=13.sp)
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(value=projectName, onValueChange={projectName=it}, label={Text("اسم بازی")}, modifier=Modifier.fillMaxWidth(), singleLine=true)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(value=idea, onValueChange={idea=it}, label={Text("ایده بازی‌ات را اینجا بنویس")}, placeholder={Text("مثلاً یک گربه در جنگل دنبال ستاره‌ها می‌گردد...")}, modifier=Modifier.fillMaxWidth().heightIn(min=110.dp), minLines=3)
                    Row(verticalAlignment=Alignment.CenterVertically) {
                        IconButton(onClick={
                            val intent=Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply { putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM); putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR"); putExtra(RecognizerIntent.EXTRA_PROMPT, "ایده بازی‌ات را بگو") }
                            runCatching { speech.launch(intent) }.onFailure { status="ورودی صوتی روی این دستگاه در دسترس نیست." }
                        }) { Icon(Icons.Default.Mic, null, tint=Cyan) }
                        Text("یا ایده‌ات را با صدا تعریف کن", color=Color.LightGray, fontSize=12.sp)
                    }
                }
            }
            Spacer(Modifier.height(14.dp))
            Text("نوع بازی را انتخاب کن", color=Color.White, fontWeight=FontWeight.Bold)
            Spacer(Modifier.height(8.dp))
            Column(verticalArrangement=Arrangement.spacedBy(7.dp)) {
                genres.chunked(2).forEach { pair ->
                    Row(horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                        pair.forEach { genre ->
                            val active=genre==selectedGenre
                            Surface(Modifier.weight(1f).clickable { selectedGenre=genre }, color=if(active) Cyan.copy(alpha=.2f) else Panel, shape=RoundedCornerShape(13.dp), border=androidx.compose.foundation.BorderStroke(1.dp, if(active) Cyan else Color.Transparent)) {
                                Text(genre, Modifier.padding(vertical=12.dp), color=if(active) Cyan else Color.White, fontSize=13.sp, textAlign=androidx.compose.ui.text.style.TextAlign.Center)
                            }
                        }
                        if(pair.size==1) Spacer(Modifier.weight(1f))
                    }
                }
            }
            Spacer(Modifier.height(14.dp))
            Button(onClick={
                if(idea.isBlank()) { status="اول یک ایده کوتاه برای بازی بنویس یا با میکروفون بگو." }
                else { score=0; playerX=.5f; screen="play"; status="نمونه قابل‌بازی ساخته شد." }
            }, Modifier.fillMaxWidth().height(54.dp), shape=RoundedCornerShape(16.dp)) {
                Icon(Icons.Default.AutoAwesome, null); Spacer(Modifier.width(8.dp)); Text("بساز و بازی کن", fontSize=16.sp, fontWeight=FontWeight.Bold)
            }
            Spacer(Modifier.height(8.dp))
            Text(status, color=Color.LightGray, fontSize=11.sp)
            Spacer(Modifier.height(8.dp))
            Text("قالب‌های آماده: هزارتو، سکوبازی، مسابقه، پازل و ماجراجویی", color=Color(0xFFB7C7D9), fontSize=11.sp)
        }
    }
}

@Composable
fun GameBoard(playerX: Float, starX: Float, starY: Float, modifier: Modifier = Modifier, onCollect: () -> Unit) {
    var collected by remember { mutableIntStateOf(0) }
    Box(modifier.fillMaxWidth().background(Color(0xFF15283B), RoundedCornerShape(22.dp)).padding(10.dp)) {
        Canvas(Modifier.fillMaxSize()) {
            drawCircle(Color(0xFF24445A), radius=size.width*.7f, center=Offset(size.width*.5f,size.height*.9f))
            for(i in 0..18) drawCircle(Color.White.copy(alpha=.35f), radius=2.dp.toPx(), center=Offset((i*71f)%size.width,(i*47f)%size.height))
            drawRoundRect(Color(0xFF4EBA91), topLeft=Offset(0f,size.height*.88f), size=androidx.compose.ui.geometry.Size(size.width,size.height*.12f))
            drawCircle(Gold, radius=17.dp.toPx(), center=Offset(size.width*starX,size.height*starY))
            drawCircle(Color.White, radius=6.dp.toPx(), center=Offset(size.width*starX,size.height*starY))
            drawRoundRect(Cyan, topLeft=Offset(size.width*playerX-24.dp.toPx(),size.height*.78f), size=androidx.compose.ui.geometry.Size(48.dp.toPx(),34.dp.toPx()), cornerRadius=androidx.compose.ui.geometry.CornerRadius(10.dp.toPx()))
        }
        Box(Modifier.fillMaxSize().clickable { onCollect() })
        Text("برای گرفتن ستاره، روی صفحه بزن!", Modifier.align(Alignment.TopCenter).padding(8.dp), color=Color.White, fontSize=12.sp)
    }
}

private fun loadProjects(context: android.content.Context): List<GameProject> = runCatching {
    val raw = context.getSharedPreferences("nick_studio", android.content.Context.MODE_PRIVATE).getString("projects", "[]") ?: "[]"
    val arr = JSONArray(raw)
    (0 until arr.length()).map { i ->
        val o = arr.getJSONObject(i)
        GameProject(o.optString("name"), o.optString("idea"), o.optString("genre"), o.optLong("created"))
    }
}.getOrDefault(emptyList())

private fun persistProjects(context: android.content.Context, projects: List<GameProject>) {
    val arr = JSONArray()
    projects.forEach { p -> arr.put(JSONObject().put("name",p.name).put("idea",p.idea).put("genre",p.genre).put("created",p.created)) }
    context.getSharedPreferences("nick_studio", android.content.Context.MODE_PRIVATE).edit().putString("projects",arr.toString()).apply()
}

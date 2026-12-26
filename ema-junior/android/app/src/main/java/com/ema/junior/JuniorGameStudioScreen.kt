package com.ema.junior

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ema.junior.data.JuniorApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

private val StudioBg = Color(0xFF0B0E12)
private val StudioCard = Color(0xFF1A2026)
private val StudioText = Color(0xFFE7EEF2)
private val StudioMuted = Color(0xFFA5B2BC)
private val StudioCyan = Color(0xFF4A9DFF)
private val StudioGold = Color(0xFFE8B95D)

@Composable
fun JuniorGameStudioScreen(api: JuniorApi, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var gamePrompt by remember { mutableStateOf("") }
    var revisionPrompt by remember { mutableStateOf("") }
    var genre by remember { mutableStateOf("ماجراجویی") }
    var dimension by remember { mutableStateOf("2d") }
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var summary by remember { mutableStateOf("") }
    var projectId by remember { mutableStateOf("") }
    var versionNo by remember { mutableIntStateOf(0) }
    var html by remember { mutableStateOf("") }
    var versions by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var projects by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var councilModels by remember { mutableStateOf<List<String>>(emptyList()) }
    var apkBusy by remember { mutableStateOf(false) }
    var apkStatus by remember { mutableStateOf("") }
    var apkJobId by remember { mutableStateOf("") }
    var pendingDeleteProject by remember { mutableStateOf<JSONObject?>(null) }
    var showPreview by remember { mutableStateOf(true) }
    var previewError by remember { mutableStateOf("") }
    val exportHtml = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/html")) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openOutputStream(uri)?.use { it.write(html.toByteArray(Charsets.UTF_8)) }
                    ?: throw IllegalStateException("output_stream_unavailable")
            }.onSuccess { status = "فایل بازی با موفقیت ذخیره شد." }
                .onFailure { error = "ذخیره‌ی فایل بازی انجام نشد." }
        }
    }

    val speechLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) gamePrompt = (gamePrompt + " " + spoken).trim().take(2200)
        }
    }
    val microphonePermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            val speechIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fa-IR")
                putExtra(RecognizerIntent.EXTRA_PROMPT, "بازی‌ای که دوست داری بسازی را توضیح بده")
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            }
            runCatching { speechLauncher.launch(speechIntent) }
                .onFailure { error = "تشخیص گفتار فارسی روی این دستگاه در دسترس نیست." }
        } else error = "برای ورودی صوتی باید اجازه‌ی میکروفون را بدهی."
    }

    fun buildGameApk() {
        if (projectId.isBlank() || versionNo < 1 || apkBusy) return
        scope.launch {
            apkBusy = true
            apkStatus = "درخواست ساخت APK ثبت می‌شود…"
            error = ""
            val started = api.gameApk("start", JSONObject().put("project_id", projectId).put("version_no", versionNo))
            val jobId = started.data?.optString("job_id").orEmpty()
            if (jobId.isBlank()) {
                error = started.error ?: "ساخت APK شروع نشد."
                apkStatus = ""
                apkBusy = false
                return@launch
            }
            apkJobId = jobId
            apkStatus = "در حال بسته‌بندی بازی و ساخت فایل نصب اندروید…"
            var finished = false
            for (attempt in 0 until 120) {
                delay(5000)
                val checked = api.gameApk("status", JSONObject().put("job_id", jobId))
                val job = checked.data?.optJSONObject("job")
                when (job?.optString("status")) {
                    "completed" -> {
                        val downloadUrl = job.optString("download_url")
                        if (downloadUrl.isNotBlank() && downloadUrl != "null") {
                            runCatching {
                                context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(downloadUrl)))
                            }.onFailure { error = "لینک APK آماده شد، اما بازکردن دانلود ممکن نشد." }
                            apkStatus = "APK بازی آماده شد؛ دانلود آن آغاز شد."
                        } else {
                            error = "فایل ساخته شد، اما لینک دانلود دریافت نشد."
                            apkStatus = ""
                        }
                        finished = true
                        break
                    }
                    "failed" -> {
                        error = job.optString("error_message").ifBlank { "ساخت APK ناموفق بود." }
                        apkStatus = ""
                        finished = true
                        break
                    }
                }
                if (!finished) apkStatus = "ساخت APK ادامه دارد؛ برای دریافت خودکار فایل، این صفحه را باز نگه دار."
            }
            if (!finished) {
                apkStatus = "ساخت در سرور ادامه دارد. بعداً دوباره وضعیت APK را بررسی کن."
            }
            apkBusy = false
        }
    }

    fun checkGameApkStatus() {
        if (apkJobId.isBlank() || apkBusy) return
        scope.launch {
            apkBusy = true
            val checked = api.gameApk("status", JSONObject().put("job_id", apkJobId))
            val job = checked.data?.optJSONObject("job")
            when (job?.optString("status")) {
                "completed" -> {
                    val downloadUrl = job.optString("download_url")
                    if (downloadUrl.isNotBlank() && downloadUrl != "null") {
                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(downloadUrl))) }
                            .onFailure { error = "لینک APK آماده شد، اما بازکردن دانلود ممکن نشد." }
                        apkStatus = "APK آماده است؛ دانلود آن آغاز شد."
                    } else error = "فایل ساخته شده، اما لینک دانلود در دسترس نیست."
                }
                "failed" -> error = job.optString("error_message").ifBlank { "ساخت APK ناموفق بود." }
                else -> apkStatus = "APK هنوز در صف ساخت یا در حال آماده‌سازی است."
            }
            apkBusy = false
        }
    }

    suspend fun runCouncil(taskType: String, input: JSONObject): String? {
        councilModels = emptyList()
        status = "در حال تشکیل اتاق فکر چهارمدلی…"
        val started = api.aiEngine("start", JSONObject().put("engine_key", "game-studio").put("task_type", taskType).put("input", input))
        val jobId = started.data?.optJSONObject("job")?.optString("id").orEmpty()
        if (jobId.isBlank()) { error = started.error ?: "اتاق فکر شروع نشد."; return null }
        val roleLabels = listOf("طراح بازی", "طراح مراحل و گرافیک", "مهندس گیم‌پلی", "بازبین کیفیت")
        repeat(4) { index ->
            status = "اتاق فکر · " + roleLabels[index] + " در حال بررسی و گفت‌وگو…"
            val step = api.aiEngine("advance", JSONObject().put("job_id", jobId))
            val data = step.data
            if (data == null || data.has("error")) {
                error = if (data?.optString("error") == "waiting_for_provider") "سهمیه یا دسترسی مدل‌ها موقتاً در دسترس نیست؛ کار در موتور ذخیره شده است." else step.error ?: "یکی از مرحله‌های اتاق فکر انجام نشد."
                return null
            }
            val model = data.optString("model").takeIf { it.isNotBlank() && it != "null" }
            if (model != null) councilModels = councilModels + model
        }
        val statusResult = api.aiEngine("status", JSONObject().put("job_id", jobId))
        val job = statusResult.data?.optJSONObject("job")
        if (job == null || job.optString("status") != "completed") { error = "گزارش کامل اتاق فکر دریافت نشد؛ کار ذخیره شده است."; return null }
        val outputs = job.optJSONArray("outputs") ?: JSONArray()
        val brief = buildString {
            for (i in 0 until outputs.length()) {
                val item = outputs.optJSONObject(i) ?: continue
                append("نقش: ").append(item.optString("title")).append("\\n")
                append("مدل: ").append(item.optString("model")).append("\\n")
                append(item.optString("deliverable")).append("\\n\\n")
            }
        }
        return brief.takeIf { it.isNotBlank() }
    }
    fun readVersions(root: JSONObject): List<JSONObject> {
        val rows = root.optJSONArray("versions") ?: JSONArray()
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
    }
    fun readProjects(root: JSONObject): List<JSONObject> {
        val rows = root.optJSONArray("projects") ?: JSONArray()
        return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
    }
    fun loadProject(id: String, version: Int? = null) {
        scope.launch {
            busy = true
            error = ""
            status = "در حال باز کردن بازی ذخیره‌شده…"
            val payload = JSONObject().put("project_id", id)
            if (version != null) payload.put("version_no", version)
            val result = api.gameStudio("load", payload)
            busy = false
            if (result.data == null) {
                error = result.error ?: "بازی باز نشد."
                status = ""
            } else {
                val root = result.data
                projectId = root.optString("project_id")
                apkJobId = ""
                apkStatus = ""
                title = root.optString("title", "بازی من")
                summary = root.optString("summary")
                genre = root.optString("genre", genre)
                dimension = root.optString("dimension", "2d")
                versionNo = root.optInt("version_no", 1)
                html = root.optString("html")
                versions = readVersions(root)
                gamePrompt = root.optString("prompt")
                revisionPrompt = ""
                showPreview = true
                status = "نسخه " + versionNo + " آماده‌ی اجراست."
            }
        }
    }

    fun deleteProject(id: String) {
        scope.launch {
            busy = true
            error = ""
            status = "در حال حذف بازی ذخیره‌شده…"
            val result = api.gameStudio("delete", JSONObject().put("project_id", id))
            busy = false
            if (result.data?.optBoolean("deleted") == true) {
                projects = projects.filterNot { it.optString("id") == id }
                if (projectId == id) {
                    projectId = ""
                    title = ""
                    summary = ""
                    html = ""
                    versions = emptyList()
                    versionNo = 0
                    showPreview = false
                    revisionPrompt = ""
                }
                status = "بازی و نسخه‌های ذخیره‌شده‌اش حذف شدند."
            } else {
                error = result.error ?: "حذف بازی انجام نشد."
                status = ""
            }
        }
    }

    LaunchedEffect(Unit) {
        val result = api.gameStudio("list", JSONObject())
        if (result.data != null) projects = readProjects(result.data)
    }

    Column(
        Modifier.fillMaxSize().background(StudioBg).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = StudioText) }
            Column(Modifier.weight(1f)) {
                Text("بازی‌ساز ایما", color = StudioText, fontSize = 21.sp, fontWeight = FontWeight.Black)
                Text("ایده‌ات را به یک بازی واقعی تبدیل کن", color = StudioMuted, fontSize = 11.sp)
                Text("هزینه ساخت هر بازی: ۷۰ کردیت  ·  هر اصلاح: ۳۰ کردیت", color = StudioGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            Icon(Icons.Rounded.SportsEsports, null, tint = StudioGold, modifier = Modifier.size(28.dp))
        }

        OutlinedButton(
            onClick = { context.startActivity(Intent(context, GameMaker3DActivity::class.java)) },
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(15.dp),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = StudioGold),
            border = BorderStroke(1.dp, StudioGold)
        ) {
            Icon(Icons.Rounded.ViewInAr, null)
            Spacer(Modifier.width(8.dp))
            Column(horizontalAlignment = Alignment.Start) {
                Text("گزینه سوم · موتور GameMaker 3D", fontWeight = FontWeight.Black)
                Text("موتور سه‌بعدی مستقل؛ بازی‌ساز فعلی دست‌نخورده می‌ماند", fontSize = 9.sp, color = StudioMuted)
            }
        }

        Column(
            Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Color(0xFF202E40), Color(0xFF26364A)))).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(11.dp)
        ) {
            Text("۱. بازی‌ای که می‌خواهی بسازی را توضیح بده", color = StudioText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            OutlinedTextField(
                value = gamePrompt,
                onValueChange = { gamePrompt = it.take(2200) },
                modifier = Modifier.fillMaxWidth(),
                minLines = 4,
                placeholder = { Text("مثلاً: یک بازی مسابقه‌ای سه‌بعدی بساز؛ با ۵ ماشین رقیب، مسیر کوهستانی پرپیچ، انتخاب ماشین، گاراژ، سکه، توربو، ۸ مرحله، موسیقی و جدول رکورد…") },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = StudioText, unfocusedTextColor = StudioText,
                    focusedBorderColor = StudioCyan, unfocusedBorderColor = Color(0xFFA5B2BC),
                    focusedLabelColor = StudioCyan, unfocusedLabelColor = StudioMuted
                )
            )
            OutlinedButton(
                onClick = { microphonePermission.launch(Manifest.permission.RECORD_AUDIO) },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = StudioCyan)
            ) {
                Icon(Icons.Rounded.Mic, null)
                Spacer(Modifier.width(7.dp))
                Text("توضیح بازی با صدا (فارسی)")
            }
            Text("نوع بازی", color = StudioMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                listOf("ماجراجویی", "مسابقه‌ای", "پلتفرمر", "پازل", "هزارتو", "شبیه‌سازی").forEach { item ->
                    FilterChip(
                        selected = genre == item, onClick = { genre = item },
                        label = { Text(item, fontSize = 10.sp) },
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Color(0xFF233F63), selectedLabelColor = StudioText, labelColor = StudioMuted)
                    )
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("سبک گرافیک:", color = StudioMuted, fontSize = 11.sp)
                FilterChip(selected = dimension == "2d", onClick = { dimension = "2d" }, label = { Text("دو‌بعدی") })
                FilterChip(selected = dimension == "3d", onClick = { dimension = "3d" }, label = { Text("سه‌بعدی / WebGL") })
            }
            Button(
                onClick = {
                    scope.launch {
                        busy = true
                        error = ""
                        status = "در حال طراحی گروهی بازی…"
                        val payload = JSONObject().put("prompt", gamePrompt).put("genre", genre).put("dimension", dimension)
                        val council = runCouncil("game_generation", payload)
                        if (council == null) { busy = false; status = ""; return@launch }
                        status = "اتاق فکر کامل شد؛ موتور در حال ساخت بازی نهایی است…"
                        payload.put("council_context", council)
                        val result = api.gameStudio("generate", payload)
                        busy = false
                        if (result.data == null) {
                            error = result.error ?: "ساخت بازی انجام نشد."
                            status = ""
                        } else {
                            val root = result.data
                            projectId = root.optString("project_id")
                            apkJobId = ""
                            apkStatus = ""
                            title = root.optString("title", "بازی من")
                            summary = root.optString("summary")
                            versionNo = root.optInt("version_no", 1)
                            html = root.optString("html")
                            versions = readVersions(root)
                            revisionPrompt = ""
                            previewError = ""
                            showPreview = true
                            status = "بازی ساخته شد؛ نسخه " + versionNo + " را اجرا کن!"
                            val listResult = api.gameStudio("list", JSONObject())
                            if (listResult.data != null) projects = readProjects(listResult.data)
                        }
                    }
                },
                enabled = !busy && gamePrompt.trim().length >= 4,
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(15.dp),
                colors = ButtonDefaults.buttonColors(containerColor = StudioCyan, contentColor = Color(0xFF171D23))
            ) {
                if (busy) CircularProgressIndicator(modifier = Modifier.size(19.dp), strokeWidth = 2.dp)
                else Icon(Icons.Rounded.AutoAwesome, null)
                Spacer(Modifier.width(8.dp))
                Text(if (busy) "در حال ساخت بازی…" else "بساز و بازی را اجرا کن", fontWeight = FontWeight.Black)
            }
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = StudioGold)
            if (councilModels.isNotEmpty()) {
                Text("اعضای فعال اتاق فکر", color = StudioGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    councilModels.forEachIndexed { index, model ->
                        Surface(color = Color(0xFF202D3A), shape = RoundedCornerShape(9.dp), border = BorderStroke(1.dp, StudioCyan)) {
                            Column(Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
                                Text(listOf("طراح", "گرافیک", "گیم‌پلی", "QA").getOrElse(index) { "مدل" }, color = StudioGold, fontSize = 9.sp)
                                Text(model.substringAfterLast("/").take(18), color = StudioText, fontSize = 9.sp)
                            }
                        }
                    }
                }
            }
            if (status.isNotBlank()) Text(status, color = StudioCyan, fontSize = 11.sp)
            if (error.isNotBlank()) Text(error, color = Color(0xFFE8B95D), fontSize = 12.sp, lineHeight = 19.sp)
        }

        if (html.isNotBlank()) {
            Column(Modifier.fillMaxWidth().background(StudioCard, RoundedCornerShape(20.dp)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(title, color = StudioText, fontWeight = FontWeight.Black, fontSize = 17.sp)
                        Text("نسخه " + versionNo + " · ذخیره‌شده در حساب ایما جونیور", color = StudioMuted, fontSize = 10.sp)
                    }
                    IconButton(onClick = { showPreview = !showPreview }) {
                        Icon(if (showPreview) Icons.Rounded.ExpandLess else Icons.Rounded.PlayArrow, null, tint = StudioGold)
                    }
                }
                if (summary.isNotBlank()) Text(summary, color = StudioMuted, fontSize = 11.sp, lineHeight = 18.sp)
                if (showPreview) {
                    Text("محیط اجرای بازی", color = StudioCyan, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    if (dimension == "3d") Text("حالت سه‌بعدی واقعی با WebGL · صحنه و مدل‌ها باید در همین پنجره قابل مشاهده باشند.", color = StudioMuted, fontSize = 10.sp, lineHeight = 16.sp)
                    SafeGameWebView(html = html, modifier = Modifier.fillMaxWidth().height(460.dp), onRuntimeError = { previewError = it })
                    if (previewError.isNotBlank()) Text("خطای اجرای بازی: " + previewError, color = Color(0xFFE8B95D), fontSize = 10.sp, lineHeight = 16.sp)
                    Text("بازی داخل ایما جونیور اجرا می‌شود؛ هیچ دسترسی به فایل‌ها، حساب‌ها یا اینترنت از داخل بازی داده نشده است.", color = StudioMuted, fontSize = 10.sp, lineHeight = 16.sp)
                    OutlinedButton(
                        onClick = { exportHtml.launch("ema-junior-game-v" + versionNo + ".html") },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = StudioCyan)
                    ) {
                        Icon(Icons.Rounded.Download, null)
                        Spacer(Modifier.width(7.dp))
                        Text("خروجی فایل HTML بازی")
                    }
                    Button(
                        onClick = { buildGameApk() },
                        enabled = !busy && !apkBusy && projectId.isNotBlank() && versionNo > 0,
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = StudioGold, contentColor = Color(0xFF171D23))
                    ) {
                        if (apkBusy) CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        else Icon(Icons.Rounded.Android, null)
                        Spacer(Modifier.width(8.dp))
                        Text(if (apkBusy) "در حال ساخت APK…" else "ساخت APK قابل نصب اندروید", fontWeight = FontWeight.Bold)
                    }
                    if (apkStatus.isNotBlank()) Text(apkStatus, color = StudioCyan, fontSize = 10.sp, lineHeight = 16.sp)
                    if (!apkBusy && apkJobId.isNotBlank() && !apkStatus.contains("دانلود آن آغاز شد")) {
                        TextButton(onClick = { checkGameApkStatus() }) {
                            Icon(Icons.Rounded.Refresh, null)
                            Spacer(Modifier.width(5.dp))
                            Text("بررسی وضعیت و دریافت APK")
                        }
                    }

                }
                OutlinedTextField(
                    value = revisionPrompt, onValueChange = { revisionPrompt = it.take(1200) },
                    modifier = Modifier.fillMaxWidth(), minLines = 2,
                    placeholder = { Text("مثلاً: دو مرحله جدید اضافه کن، کنترل لمسی را بهتر کن و رقیب‌ها را هوشمندتر کن…") },
                    colors = OutlinedTextFieldDefaults.colors(focusedTextColor = StudioText, unfocusedTextColor = StudioText, focusedBorderColor = StudioCyan, unfocusedBorderColor = Color(0xFFA5B2BC))
                )
                Button(
                    onClick = {
                        scope.launch {
                            busy = true
                            error = ""
                            status = "در حال بررسی اصلاحات در اتاق فکر…"
                            val revisePayload = JSONObject().put("project_id", projectId).put("instruction", revisionPrompt).put("dimension", dimension).put("genre", genre)
                            val council = runCouncil("game_revision", revisePayload)
                            if (council == null) { busy = false; status = ""; return@launch }
                            status = "گزارش چهار مدل آماده شد؛ در حال اعمال اصلاحات…"
                            revisePayload.put("council_context", council)
                            val result = api.gameStudio("revise", revisePayload)
                            busy = false
                            if (result.data == null) {
                                error = result.error ?: "اصلاح بازی انجام نشد."
                                status = ""
                            } else {
                                val root = result.data
                                apkJobId = ""
                                apkStatus = ""
                                title = root.optString("title", title)
                                summary = root.optString("summary", summary)
                                versionNo = root.optInt("version_no", versionNo + 1)
                                html = root.optString("html")
                                versions = readVersions(root)
                                revisionPrompt = ""
                                previewError = ""
                                showPreview = true
                                status = "نسخه جدید ساخته و ذخیره شد."
                                val listResult = api.gameStudio("list", JSONObject())
                                if (listResult.data != null) projects = readProjects(listResult.data)
                            }
                        }
                    },
                    enabled = !busy && revisionPrompt.trim().length >= 4 && projectId.isNotBlank(),
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF34414A), contentColor = StudioText)
                ) {
                    Icon(Icons.Rounded.Build, null)
                    Spacer(Modifier.width(7.dp))
                    Text("اصلاح بازی و ساخت نسخه جدید")
                }
                if (versions.isNotEmpty()) {
                    Text("نسخه‌های قبلی", color = StudioGold, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        versions.forEach { version ->
                            val number = version.optInt("version_no")
                            AssistChip(onClick = { if (number > 0 && number != versionNo) loadProject(projectId, number) }, label = { Text("نسخه " + number) }, leadingIcon = { Icon(Icons.Rounded.History, null) })
                        }
                    }
                }
            }
        }

        if (projects.isNotEmpty()) {
            Column(Modifier.fillMaxWidth().background(StudioCard, RoundedCornerShape(20.dp)).padding(13.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("بازی‌های ذخیره‌شده‌ی من", color = StudioText, fontWeight = FontWeight.Black, fontSize = 15.sp)
                projects.forEach { project ->
                    Surface(
                        onClick = { loadProject(project.optString("id")) },
                        color = Color(0xFF252D35), shape = RoundedCornerShape(13.dp),
                        border = BorderStroke(1.dp, Color(0xFF3B4A52)), modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.SportsEsports, null, tint = StudioGold)
                            Spacer(Modifier.width(9.dp))
                            Column(Modifier.weight(1f)) {
                                Text(project.optString("title"), color = StudioText, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Text("نسخه " + project.optInt("current_version") + " · " + project.optString("dimension").uppercase(), color = StudioMuted, fontSize = 10.sp)
                            }
                            Icon(Icons.Rounded.ChevronLeft, null, tint = StudioCyan)
                            IconButton(
                                onClick = { pendingDeleteProject = project },
                                enabled = !busy,
                                modifier = Modifier.size(38.dp)
                            ) {
                                Icon(Icons.Rounded.Delete, contentDescription = "حذف بازی", tint = Color(0xFFE8B95D))
                            }
                        }
                    }
                }
            }
        }

        Text("ایما جونیور · استودیوی بازی‌سازی", color = StudioMuted, fontSize = 10.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(12.dp))
    }

    pendingDeleteProject?.let { project ->
        AlertDialog(
            onDismissRequest = { pendingDeleteProject = null },
            title = { Text("حذف بازی؟", fontWeight = FontWeight.Bold) },
            text = { Text("«${project.optString("title", "بازی من")}» و تمام نسخه‌های ذخیره‌شده‌اش حذف می‌شوند. این کار قابل بازگشت نیست.") },
            confirmButton = {
                TextButton(onClick = {
                    val id = project.optString("id")
                    pendingDeleteProject = null
                    if (id.isNotBlank()) deleteProject(id)
                }) {
                    Text("حذف دائمی", color = Color(0xFFE8B95D))
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteProject = null }) { Text("انصراف") }
            },
            containerColor = StudioCard,
            titleContentColor = StudioText,
            textContentColor = StudioMuted
        )
    }
}

@Composable
private fun SafeGameWebView(html: String, modifier: Modifier = Modifier, onRuntimeError: (String) -> Unit = {}) {
    val context = LocalContext.current
    val latestOnRuntimeError by rememberUpdatedState(onRuntimeError)
    val webView = remember {
        WebView(context).apply {
            setBackgroundColor(android.graphics.Color.rgb(8, 10, 16))
            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
            isFocusable = true
            isFocusableInTouchMode = true
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            settings.setSupportZoom(false)
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.mediaPlaybackRequiresUserGesture = true
            webChromeClient = object : android.webkit.WebChromeClient() {
                override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                    if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                        latestOnRuntimeError(message.message().take(180))
                    }
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true
                override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: android.webkit.WebResourceError?) {
                    if (request?.isForMainFrame == true) {
                        latestOnRuntimeError(error?.description?.toString()?.take(180) ?: "صفحه بازی بارگذاری نشد")
                    }
                }
            }
            setOnTouchListener { view, event ->
                when (event.actionMasked) {
                    android.view.MotionEvent.ACTION_DOWN, android.view.MotionEvent.ACTION_MOVE ->
                        view.parent?.requestDisallowInterceptTouchEvent(true)
                    android.view.MotionEvent.ACTION_UP, android.view.MotionEvent.ACTION_CANCEL ->
                        view.parent?.requestDisallowInterceptTouchEvent(false)
                }
                false
            }
        }
    }
    DisposableEffect(webView) {
        onDispose {
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.destroy()
        }
    }
    AndroidView(factory = { webView }, modifier = modifier, update = { view ->
        if (view.tag != html) {
            view.tag = html
            view.loadDataWithBaseURL("https://ema-junior.local/", html, "text/html", "UTF-8", null)
        }
    })
}

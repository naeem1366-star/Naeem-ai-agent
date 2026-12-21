package com.ema.junior

import android.os.Bundle
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.AuthRepository
import com.ema.junior.data.JuniorApi
import com.ema.junior.data.JuniorCourse
import com.ema.junior.data.JuniorLesson
import com.ema.junior.data.JuniorMission
import com.ema.junior.data.JuniorNewsItem
import com.ema.junior.data.JuniorPost
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay

private val Ink = Color(0xFF07080B)
private val Glass = Color(0xD914151B)
private val GlassLight = Color(0xB824252D)
private val Cyan = Color(0xFF69DAD2)
private val Violet = Color(0xFFB69AFF)
private val Gold = Color(0xFFFFD36E)
private val TextSoft = Color(0xFFE0E7FF)
private val Muted = Color(0xFFA8A4C4)

private const val EMA_JUNIOR_LOGO_BASE64 = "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"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val auth = AuthRepository(applicationContext)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(primary = Cyan, secondary = Gold, background = Ink, surface = Glass),
                typography = Typography(
                    headlineLarge = MaterialTheme.typography.headlineLarge.copy(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.ExtraBold),
                    headlineMedium = MaterialTheme.typography.headlineMedium.copy(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold),
                    titleLarge = MaterialTheme.typography.titleLarge.copy(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold),
                    bodyLarge = MaterialTheme.typography.bodyLarge.copy(fontFamily = FontFamily.SansSerif, lineHeight = 25.sp),
                    bodyMedium = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.SansSerif, lineHeight = 22.sp)
                )
            ) { JuniorApp(auth) }
        }
    }
}

@Composable
private fun SharedBackdrop() {
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(
                listOf(Color(0xFF050608), Color(0xFF111116), Color(0xFF08090D)),
                startY = 0f, endY = 1900f
            )
        )
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.radialGradient(
                colors = listOf(Color(0x443F3B55), Color(0x183B465A), Color.Transparent),
                radius = 1150f
            )
        )
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.horizontalGradient(
                colors = listOf(Color(0x142C3B50), Color.Transparent, Color(0x1A5B486A))
            )
        )
    )
}

@Composable
private fun JuniorApp(auth: AuthRepository) {
    var page by remember { mutableStateOf(if (auth.hasSession) "mentor" else "welcome") }
    var profileReturnPage by remember { mutableStateOf("home") }
    var email by remember { mutableStateOf(auth.userEmail) }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val juniorApi = remember { JuniorApi(auth) }
    var courses by remember { mutableStateOf<List<JuniorCourse>>(emptyList()) }
    var missions by remember { mutableStateOf<List<JuniorMission>>(emptyList()) }
    var newsItems by remember { mutableStateOf<List<JuniorNewsItem>>(emptyList()) }
    var newsLoading by remember { mutableStateOf(false) }
    var newsError by remember { mutableStateOf<String?>(null) }
    var newsLastUpdated by remember { mutableStateOf<String?>(null) }
    var dataLoading by remember { mutableStateOf(false) }
    var dataError by remember { mutableStateOf<String?>(null) }
    var selectedLesson by remember { mutableStateOf<JuniorLesson?>(null) }
    var lessonBusy by remember { mutableStateOf(false) }
    var lessonResult by remember { mutableStateOf("") }
    var missionSubmitting by remember { mutableStateOf(false) }
    var guardianRequesting by remember { mutableStateOf(false) }
    var posts by remember { mutableStateOf<List<JuniorPost>>(emptyList()) }
    var socialLoading by remember { mutableStateOf(false) }
    var socialError by remember { mutableStateOf<String?>(null) }
    var socialSubmitting by remember { mutableStateOf(false) }
    var rewardsData by remember { mutableStateOf<org.json.JSONObject?>(null) }
    var rewardsLoading by remember { mutableStateOf(false) }
    var rewardsError by remember { mutableStateOf<String?>(null) }
    var mentorMessages by remember { mutableStateOf<List<MentorMessage>>(emptyList()) }
    var mentorBusy by remember { mutableStateOf(false) }
    var mentorError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(page, auth.accessToken) {
        when (page) {
            "home" -> {
                newsLoading = true; socialLoading = true
                val newsResult = juniorApi.news()
                if (newsResult.data != null) { newsItems = newsResult.data; newsLastUpdated = java.time.Instant.now().toString() }
                newsError = newsResult.error
                newsLoading = false
                val socialResult = juniorApi.socialFeed()
                posts = socialResult.data ?: emptyList()
                socialError = socialResult.error
                socialLoading = false
            }
            "news" -> {
                newsLoading = true; newsError = null
                val result = juniorApi.news()
                if (result.data != null) { newsItems = result.data; newsLastUpdated = java.time.Instant.now().toString() }
                newsError = result.error
                newsLoading = false
            }
            "academy" -> {
                dataLoading = true; dataError = null
                val result = juniorApi.academy()
                courses = result.data ?: emptyList()
                dataError = result.error
                dataLoading = false
            }
            "missions" -> {
                dataLoading = true; dataError = null
                val result = juniorApi.missions()
                missions = result.data ?: emptyList()
                dataError = result.error
                dataLoading = false
            }
            "community" -> {
                socialLoading = true; socialError = null
                val result = juniorApi.socialFeed()
                posts = result.data ?: emptyList()
                socialError = result.error
                socialLoading = false
            }
            "rewards" -> {
                rewardsLoading = true; rewardsError = null
                val result = juniorApi.rewards()
                rewardsData = result.data
                rewardsError = result.error
                rewardsLoading = false
            }
        }
    }

    LaunchedEffect(page, auth.accessToken) {
        if (page == "news" || page == "home") {
            while (true) {
                delay(120_000L)
                val result = juniorApi.news()
                if (result.data != null) { newsItems = result.data; newsLastUpdated = java.time.Instant.now().toString(); newsError = null }
                else newsError = result.error
                if (page == "home") {
                    val social = juniorApi.socialFeed()
                    if (social.data != null) { posts = social.data; socialError = null }
                    else socialError = social.error
                }
            }
        }
    }
    val backTarget = when (page) {
        "lesson" -> "academy"
        "profile" -> profileReturnPage
        "academy", "nature", "missions", "community", "rewards", "news", "maker", "skills", "family", "mentor" -> "home"
        "login", "signup", "recover" -> "welcome"
        else -> "welcome"
    }
    BackHandler(enabled = page !in listOf("welcome")) {
        page = backTarget
        notice = ""
    }

    Box(Modifier.fillMaxSize()) {
        JuniorBackdrop()
        Scaffold(
            containerColor = Color.Transparent,
            snackbarHost = { SnackbarHost(snackbar) },
            bottomBar = {
                if (page in listOf("home", "mentor", "community", "news", "maker", "academy", "missions", "rewards", "profile")) {
                    NavigationBar(containerColor = Color(0xE9151D36), tonalElevation = 0.dp) {
                        val tabs = listOf(
                            Triple("mentor", "چت | Chat", Icons.Rounded.Forum),
                            Triple("community", "جمع | Community", Icons.Rounded.Groups),
                            Triple("news", "کشف | Discover", Icons.Rounded.Explore),
                            Triple("maker", "بساز | Studio", Icons.Rounded.AutoAwesome),
                            Triple("academy", "آموزش | Academy", Icons.Rounded.School)
                        )
                        tabs.forEach { (key, label, icon) ->
                            NavigationBarItem(
                                selected = page == key,
                                onClick = { page = key },
                                icon = { Icon(icon, contentDescription = null) },
                                label = { Text(label, fontSize = 10.sp, fontWeight = FontWeight.SemiBold) },
                                colors = NavigationBarItemDefaults.colors(selectedIconColor = Gold, selectedTextColor = Gold, indicatorColor = Color(0x553F5481), unselectedIconColor = Muted, unselectedTextColor = Muted)
                            )
                        }
                    }
                }
            }
        ) { padding ->
            Column(
                Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).then(if (page == "home" || page == "mentor") Modifier else Modifier.padding(horizontal = 20.dp)).padding(vertical = if (page == "home" || page == "mentor") 4.dp else 18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (page in listOf("academy", "missions", "community", "rewards", "profile", "news", "maker", "skills", "family")) {
                    Row(
                        Modifier.fillMaxWidth().padding(bottom = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(onClick = { page = backTarget }) {
                            Icon(Icons.Rounded.ArrowBack, contentDescription = "بازگشت به صفحه قبل", tint = Color.White)
                        }
                        Text("بازگشت", color = TextSoft, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                when (page) {
                    "welcome" -> WelcomeScreen(
                        onLogin = { page = "login" },
                        onSignup = { page = "signup" }
                    )
                    "login", "signup", "recover" -> AuthScreen(
                        page = page, email = email, password = password, busy = busy, notice = notice,
                        onEmail = { email = it }, onPassword = { password = it },
                        onBack = { page = "welcome"; notice = "" },
                        onSwitch = { page = it; notice = "" },
                        onSubmit = {
                            if (email.isBlank() || (page != "recover" && password.length < 8)) {
                                notice = "ایمیل را وارد کن؛ رمز عبور باید حداقل ۸ نویسه باشد."
                            } else {
                                busy = true
                                notice = ""
                                scope.launch {
                                    val result = when (page) {
                                        "login" -> auth.signIn(email.trim(), password)
                                        "signup" -> auth.signUp(email.trim(), password)
                                        else -> auth.recover(email.trim())
                                    }
                                    busy = false
                                    notice = result.message
                                    if (result.ok && page == "login" && auth.hasSession) page = "mentor"
                                    if (result.ok && page == "signup") page = "login"
                                }
                            }
                        }
                    )
                    "home" -> JuniorHomeScreen(
                        onNavigate = { page = it },
                        onProfile = { profileReturnPage = "home"; page = "profile" },
                        newsItems = newsItems,
                        communityPosts = posts,
                        newsLoading = newsLoading,
                        communityLoading = socialLoading,
                        onCommunity = { page = "community" },
                        onNews = { page = "news" }
                    )
                    "mentor" -> JuniorAiMentorScreen(
                        messages = mentorMessages,
                        busy = mentorBusy,
                        error = mentorError,
                        onSend = { question ->
                            val history = org.json.JSONArray()
                            mentorMessages.takeLast(8).forEach { item ->
                                history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                            }
                            mentorMessages = mentorMessages + MentorMessage("user", question)
                            mentorBusy = true
                            mentorError = null
                            scope.launch {
                                val result = juniorApi.askMentor(question, history)
                                mentorBusy = false
                                if (result.data != null) {
                                    mentorMessages = mentorMessages + MentorMessage("assistant", result.data)
                                } else mentorError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
                            }
                        },
                        onRetry = {
                            val question = mentorMessages.lastOrNull { it.role == "user" }?.text
                            if (!question.isNullOrBlank() && !mentorBusy) {
                                val history = org.json.JSONArray()
                                mentorMessages.dropLast(1).takeLast(8).forEach { item ->
                                    history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                                }
                                mentorBusy = true
                                mentorError = null
                                scope.launch {
                                    val result = juniorApi.askMentor(question, history)
                                    mentorBusy = false
                                    if (result.data != null) mentorMessages = mentorMessages + MentorMessage("assistant", result.data)
                                    else mentorError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
                                }
                            }
                        }
                    )
                    "academy" -> JuniorAcademyScreen(
                        courses = courses, loading = dataLoading, error = dataError,
                        onLesson = { selectedLesson = it; lessonResult = ""; page = "lesson" },
                        onNature = { page = "nature" }
                    )
                    "nature" -> JuniorNatureScreen(
                        onBack = { page = "home" },
                        onMission = { page = "missions" }
                    )
                    "lesson" -> {
                        val lesson = selectedLesson
                        if (lesson == null) {
                            Text("درسی انتخاب نشده است.", color = TextSoft)
                            OutlinedButton(onClick = { page = "academy" }) { Text("بازگشت به آکادمی") }
                        } else JuniorServerLessonScreen(
                            lesson = lesson, busy = lessonBusy, result = lessonResult,
                            onComplete = { answerIndex ->
                                scope.launch {
                                    lessonBusy = true
                                    val result = juniorApi.completeLesson(lesson.id, answerIndex)
                                    lessonBusy = false
                                    lessonResult = result.error ?: "پاسخ به سرور رسید؛ نتیجه و امتیاز فقط طبق بررسی سرور ثبت می‌شود."
                                }
                            },
                            onBack = { page = "academy" }
                        )
                    }
                    "missions" -> JuniorMissionsScreen(
                        missions = missions, loading = dataLoading, error = dataError, submitting = missionSubmitting,
                        onSubmit = { missionId, reflection ->
                            scope.launch {
                                missionSubmitting = true
                                val result = juniorApi.submitMission(missionId, reflection)
                                missionSubmitting = false
                                snackbar.showSnackbar(result.error ?: "درخواستت به سرور ارسال شد و برای بررسی ثبت شد؛ امتیاز بعد از تأیید داده می‌شود.")
                            }
                        }
                    )
                    "community" -> JuniorCommunityScreen(
                        posts = posts, loading = socialLoading, error = socialError, submitting = socialSubmitting,
                        onSubmit = { postType, body, topic ->
                            scope.launch {
                                socialSubmitting = true
                                val result = juniorApi.submitPost(postType, body, topic)
                                socialSubmitting = false
                                snackbar.showSnackbar(result.error ?: "نوشته برای بررسی ارسال شد؛ پس از تأیید در جامعه نمایش داده می‌شود.")
                            }
                        },
                        onProfile = { profileReturnPage = "community"; page = "profile" }
                    )
                    "rewards" -> JuniorRewardsScreen(wallet = rewardsData, loading = rewardsLoading, error = rewardsError)
                    "news" -> JuniorNewsScreen(items = newsItems, loading = newsLoading, error = newsError, lastUpdated = newsLastUpdated, onRefresh = { scope.launch { newsLoading = true; val result = juniorApi.news(); if (result.data != null) { newsItems = result.data; newsLastUpdated = java.time.Instant.now().toString(); newsError = null } else newsError = result.error; newsLoading = false } }, onBack = { page = "home" })
                    "maker" -> JuniorMakerScreen(onBack = { page = "home" })
                    "skills" -> JuniorSkillsScreen(onBack = { page = "home" })
                    "family" -> JuniorFamilyScreen(
                        onBack = { page = "home" },
                        requesting = guardianRequesting,
                        onRequestGuardian = { guardianEmail ->
                            scope.launch {
                                guardianRequesting = true
                                val result = juniorApi.requestGuardian(guardianEmail)
                                guardianRequesting = false
                                snackbar.showSnackbar(result.error ?: "درخواست اتصال برای سرپرست ارسال شد. تأیید باید از حساب سرپرست انجام شود.")
                            }
                        }
                    )
                    "profile" -> ProfileScreen(
                        email = email,
                        onBack = { page = profileReturnPage },
                        onLogout = {
                            scope.launch {
                                auth.signOut()
                                page = "welcome"
                                notice = ""
                            }
                        }
                    )
                    else -> JuniorHomeScreen(
                        onNavigate = { page = it },
                        onProfile = { profileReturnPage = "home"; page = "profile" },
                        newsItems = newsItems,
                        communityPosts = posts,
                        newsLoading = newsLoading,
                        communityLoading = socialLoading,
                        onCommunity = { page = "community" },
                        onNews = { page = "news" }
                    )
                }
                Spacer(Modifier.height(20.dp))
                Text("ایما جونیور  •  یاد بگیر، کشف کن، رشد کن", color = Color(0xFFB7C3E2), fontSize = 11.sp, textAlign = TextAlign.Center)
            }
        }
        if (page !in listOf("welcome", "login", "signup", "recover")) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.BottomEnd) {
                JuniorFloatingCompanion()
            }
        }
    }
}

@Composable
fun BrandHeader(compact: Boolean = false) {
    val logo = remember {
        val bytes = Base64.decode(EMA_JUNIOR_LOGO_BASE64, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    }
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(1.dp)) {
        if (logo != null) {
            Image(bitmap = logo, contentDescription = "لوگوی اصلی ایما کودکان", modifier = Modifier.width(if (compact) 92.dp else 206.dp).height(if (compact) 58.dp else 126.dp), contentScale = androidx.compose.ui.layout.ContentScale.Fit)
        }
        Text("کودکان  •  JUNIOR", color = Color(0xFFE0DCE8), fontSize = if (compact) 8.sp else 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
    }
}
@Composable
private fun WelcomeScreen(onLogin: () -> Unit, onSignup: () -> Unit) {
    Spacer(Modifier.height(18.dp))
    BrandHeader()
    Spacer(Modifier.height(20.dp))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        listOf(Icons.Rounded.SportsEsports, Icons.Rounded.AutoAwesome, Icons.Rounded.Forum).forEachIndexed { index, icon ->
            Box(Modifier.padding(horizontal = 7.dp).size(48.dp).clip(CircleShape).background(
                listOf(Color(0x332D394C), Color(0x334A3B55), Color(0x333C4857))[index]
            ), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = listOf(Color(0xFFC5D4EA), Color(0xFFD4C2E8), Color(0xFFE5D0A7))[index], modifier = Modifier.size(23.dp))
            }
        }
    }
    Spacer(Modifier.height(17.dp))
    Text("دنیای ایما | EMA World", color = Color.White, fontSize = 23.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    Spacer(Modifier.height(7.dp))
    Text("Play • Learn • Create  |  بازی کن • یاد بگیر • خلق کن", color = Color(0xFFD8D3EA), fontSize = 12.sp, lineHeight = 21.sp, textAlign = TextAlign.Center)
    Spacer(Modifier.height(20.dp))
    GlassPanel {
        FeatureRow(Icons.Rounded.Forum, "گپ با بچه‌ها", "درباره چیزهایی که دوست داریم حرف بزنیم")
        FeatureRow(Icons.Rounded.AutoAwesome, "همراه هوشمند ایما", "موضوع تازه میاره و به سؤال‌ها جواب می‌ده")
        FeatureRow(Icons.Rounded.Shield, "جمع امن و محترمانه", "با قوانین روشن و نظارت انسانی")
    }
    Spacer(Modifier.height(20.dp))
    GradientButton("ورود به جمع  |  Sign in", onLogin)
    Spacer(Modifier.height(10.dp))
    OutlinedButton(onClick = onSignup, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(18.dp), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
        Text("ساخت حساب جدید  |  Create account", fontWeight = FontWeight.Bold, fontSize = 13.sp)
    }
    Spacer(Modifier.height(14.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Rounded.FamilyRestroom, null, tint = Cyan, modifier = Modifier.size(17.dp))
        Spacer(Modifier.width(7.dp))
        Text("با همراهی و کنترل‌های خانواده", color = TextSoft, fontSize = 11.sp)
    }
    Spacer(Modifier.height(18.dp))
}

@Composable
private fun AuthScreen(
    page: String, email: String, password: String, busy: Boolean, notice: String,
    onEmail: (String) -> Unit, onPassword: (String) -> Unit,
    onBack: () -> Unit, onSwitch: (String) -> Unit, onSubmit: () -> Unit
) {
    Spacer(Modifier.height(10.dp))
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = Color.White) }
        Spacer(Modifier.weight(1f))
        BrandHeader(compact = true)
        Spacer(Modifier.weight(1f))
        Spacer(Modifier.width(44.dp))
    }
    Spacer(Modifier.height(30.dp))
    Text(
        when (page) { "login" -> "دوباره دیدمت! ✨"; "signup" -> "ماجراجویی شروع می‌شه!"; else -> "رمزت رو پیدا کنیم" },
        color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
    )
    Spacer(Modifier.height(8.dp))
    Text("با حساب خودت وارد دنیای ایما جونیور شو", color = TextSoft, fontSize = 14.sp, textAlign = TextAlign.Center)
    Spacer(Modifier.height(24.dp))
    GlassPanel {
        OutlinedTextField(
            value = email, onValueChange = onEmail, modifier = Modifier.fillMaxWidth(),
            label = { Text("ایمیل") }, leadingIcon = { Icon(Icons.Rounded.Email, null, tint = Cyan) },
            singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            shape = RoundedCornerShape(17.dp), colors = juniorFieldColors()
        )
        if (page != "recover") {
            Spacer(Modifier.height(12.dp))
            OutlinedTextField(
                value = password, onValueChange = onPassword, modifier = Modifier.fillMaxWidth(),
                label = { Text("رمز عبور (حداقل ۸ نویسه)") }, leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = Cyan) },
                singleLine = true, visualTransformation = PasswordVisualTransformation(),
                shape = RoundedCornerShape(17.dp), colors = juniorFieldColors()
            )
        }
        Spacer(Modifier.height(18.dp))
        GradientButton(
            when (page) { "login" -> "ورود"; "signup" -> "ساخت حساب"; else -> "ارسال لینک بازیابی" },
            onClick = onSubmit, enabled = !busy
        )
        if (busy) {
            Spacer(Modifier.height(12.dp))
            CircularProgressIndicator(color = Cyan, modifier = Modifier.size(26.dp), strokeWidth = 2.dp)
        }
        if (notice.isNotBlank()) {
            Spacer(Modifier.height(12.dp))
            Text(notice, color = if (notice.contains("موفق") || notice.contains("ارسال")) Cyan else Gold, textAlign = TextAlign.Center, fontSize = 13.sp)
        }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = { onSwitch(if (page == "login") "recover" else "login") }, modifier = Modifier.fillMaxWidth()) {
            Text(if (page == "login") "رمز عبورم رو فراموش کردم" else "بازگشت به ورود", color = TextSoft)
        }
        if (page != "recover") {
            TextButton(onClick = { onSwitch(if (page == "signup") "login" else "signup") }, modifier = Modifier.fillMaxWidth()) {
                Text(if (page == "signup") "قبلاً حساب ساختی؟ ورود" else "حساب نداری؟ ثبت‌نام کن", color = Gold)
            }
        }
    }
}

@Composable
private fun juniorFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
    focusedBorderColor = Cyan, unfocusedBorderColor = Color(0x667F91BD),
    focusedLabelColor = Cyan, unfocusedLabelColor = Muted,
    cursorColor = Cyan, focusedContainerColor = Color(0x332D3A5D),
    unfocusedContainerColor = Color(0x222D3A5D)
)

@Composable
private fun HomeScreen(xp: Int, stars: Int, onNavigate: (String) -> Unit, onProfile: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text("سلام قهرمان! 👋", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
            Text("امروز قراره چی کشف کنی؟", color = TextSoft, fontSize = 14.sp)
        }
        IconButton(onClick = onProfile) {
            Icon(Icons.Rounded.AccountCircle, null, tint = Gold, modifier = Modifier.size(34.dp))
        }
    }
    Spacer(Modifier.height(18.dp))
    GlassPanel {
        Text("پیشرفت و امتیازها", color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("پس از اتصال امن به حساب، XP، ستاره و سطح واقعی تو از سرور نمایش داده می‌شود.", color = TextSoft, fontSize = 12.sp, textAlign = TextAlign.Center)
    }
    Spacer(Modifier.height(18.dp))
    SectionHeading("دنیای تو", "همه بخش‌ها")
    HomeTile(Icons.Rounded.MenuBook, "آکادمی یادگیری", "درس‌های کوتاه و سرگرم‌کننده", Cyan) { onNavigate("academy") }
    HomeTile(Icons.Rounded.Explore, "مأموریت‌های امروز", "از صفحه بیرون برو و کشف کن", Violet) { onNavigate("missions") }
    HomeTile(Icons.Rounded.Groups, "دوستان و جامعه", "ایده‌ها و پروژه‌ها را به اشتراک بگذار", Gold) { onNavigate("community") }
    HomeTile(Icons.Rounded.EmojiEvents, "گنجینه جایزه‌ها", "ستاره‌ها و نشان‌های تو", Color(0xFFFFA86B)) { onNavigate("rewards") }
    Spacer(Modifier.height(12.dp))
    GlassPanel {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Lightbulb, null, tint = Gold, modifier = Modifier.size(28.dp))
            Spacer(Modifier.width(10.dp))
            Column {
                Text("پیشنهاد امروز", color = Gold, fontWeight = FontWeight.Bold)
                Text("یک چیز تازه درباره آسمان شب یاد بگیر و با خانواده درباره‌اش حرف بزن.", color = TextSoft, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun AcademyScreen(onLesson: () -> Unit, onBack: () -> Unit) {
    PageTitle("آکادمی کشف", "هر روز یک قدم به مهارت تازه نزدیک‌تر شو", Icons.Rounded.School)
    CourseCard("انگلیسی ماجراجو", "واژه‌ها و مکالمه‌های روزمره", "درس ۱ از ۶", 0.25f, Cyan, onLesson)
    CourseCard("آزمایشگاه علوم", "از طبیعت تا رازهای فضا", "شروع دوره", 0.0f, Violet, onLesson)
    CourseCard("کدنویسی خلاق", "با منطق، بازی و داستان بساز", "شروع دوره", 0.0f, Gold, onLesson)
    CourseCard("هنر و طراحی", "ایده‌هایت را به تصویر تبدیل کن", "شروع دوره", 0.0f, Color(0xFFFFA86B), onLesson)
    Spacer(Modifier.height(10.dp))
    Text("درس‌ها در نسخه آزمایشی به‌صورت نمونه نمایش داده می‌شوند؛ پیشرفت نهایی باید از سرور ثبت شود.", color = Muted, fontSize = 11.sp, textAlign = TextAlign.Center)
}

@Composable
private fun LessonScreen(selected: Int, done: Boolean, onSelect: (Int) -> Unit, onCheck: () -> Unit, onBack: () -> Unit) {
    PageTitle("درس کوتاه", "یک سؤال کوچک برای سنجش یادگیری", Icons.Rounded.MenuBook)
    GlassPanel {
        Text("واژه امروز: Curious", color = Gold, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(Modifier.height(8.dp))
        Text("معنی کلمه Curious چیست؟", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(15.dp))
        listOf("خسته", "کنجکاو", "عصبانی").forEachIndexed { index, answer ->
            Row(
                Modifier.fillMaxWidth().padding(vertical = 5.dp).clip(RoundedCornerShape(14.dp))
                    .background(if (selected == index) Color(0x665D70A5) else Color(0x223D4B70))
                    .clickable(enabled = !done) { onSelect(index) }.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                RadioButton(selected == index, onClick = { if (!done) onSelect(index) }, colors = RadioButtonDefaults.colors(selectedColor = Cyan, unselectedColor = Muted))
                Spacer(Modifier.width(8.dp))
                Text(answer, color = Color.White, fontSize = 15.sp)
            }
        }
        if (done) {
            Spacer(Modifier.height(10.dp))
            Text(if (selected == 1) "آفرین! پاسخ درست بود ⭐" else "اشکالی نداره؛ پاسخ درست «کنجکاو» بود.", color = if (selected == 1) Cyan else Gold, fontWeight = FontWeight.Bold)
        } else {
            Spacer(Modifier.height(12.dp))
            GradientButton("بررسی پاسخ", onCheck, enabled = selected >= 0)
        }
    }
}

@Composable
private fun MissionsScreen(claimed: Boolean, onClaim: () -> Unit) {
    PageTitle("مأموریت‌های واقعی", "چالش‌های امن برای تجربه دنیای اطراف", Icons.Rounded.Explore)
    MissionCard("ردیاب طبیعت", "در مسیر پیاده‌روی، سه برگ متفاوت پیدا کن و تفاوت شکلشان را یادداشت کن.", "۱۰ دقیقه", Icons.Rounded.Park, Cyan)
    MissionCard("حرکت قهرمانی", "با همراهی بزرگ‌ترها یک پیاده‌روی کوتاه و آرام انجام بده.", "۱۵ دقیقه", Icons.Rounded.DirectionsWalk, Violet)
    MissionCard("سازنده کوچک", "با وسایل بی‌خطر خانه یک وسیله کاربردی ساده طراحی کن.", "۲۰ دقیقه", Icons.Rounded.Handyman, Gold)
    GlassPanel {
        Text("ثبت مأموریت نمونه", color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(6.dp))
        Text("برای حفظ حریم خصوصی، ارسال عکس چهره یا ویدئوی بدن لازم نیست. تأیید نهایی مأموریت باید توسط سرور و در صورت نیاز خانواده انجام شود.", color = TextSoft, fontSize = 12.sp)
        Spacer(Modifier.height(12.dp))
        GradientButton(if (claimed) "درخواست ثبت شد" else "من این مأموریت را انجام دادم", onClaim, enabled = !claimed)
    }
}

@Composable
private fun CommunityScreen(onProfile: () -> Unit) {
    var selectedTab by remember { mutableStateOf("همه") }
    var showRules by remember { mutableStateOf(false) }
    PageTitle("اینجا حرف‌هامون زنده‌ست", "ایده‌هات رو بگو؛ با احترام، کنجکاوی و امنیت", Icons.Rounded.Groups)

    // This is an explicitly labelled visual preview. It is not connected to live social data.
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF344A82), Color(0xFF493D78), Color(0xFF244D68))))
            .padding(17.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(54.dp).clip(CircleShape).background(Color(0x44FFFFFF)), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.AutoAwesome, null, tint = Gold, modifier = Modifier.size(30.dp))
        }
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f)) {
            Text("ایما جونیور اینجاست!", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
            Text("گاهی وارد بحث می‌شه؛ وقتی حرف مفیدی داشته باشه.", color = Color(0xFFE7ECFF), fontSize = 11.sp)
        }
        Icon(Icons.Rounded.VerifiedUser, null, tint = Cyan, modifier = Modifier.size(23.dp))
    }
    Spacer(Modifier.height(14.dp))

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("همه", "علم و فضا", "بازی و هنر").forEach { tab ->
            val active = selectedTab == tab
            Box(
                Modifier.weight(1f).clip(CircleShape)
                    .background(if (active) Color(0xFF5368C9) else Color(0x55313F65))
                    .clickable { selectedTab = tab }.padding(vertical = 11.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(tab, color = if (active) Color.White else TextSoft, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
    Spacer(Modifier.height(13.dp))

    GlassPanel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Edit, null, tint = Cyan, modifier = Modifier.size(23.dp))
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text("موضوع جالبی توی ذهنت هست؟", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Text("یک سؤال، کشف یا پروژه‌ات رو به اشتراک بذار.", color = Muted, fontSize = 11.sp)
            }
            Icon(Icons.Rounded.AddCircle, null, tint = Gold, modifier = Modifier.size(27.dp))
        }
        Spacer(Modifier.height(10.dp))
        Text("پیش‌نمایش ظاهر صفحه؛ ارسال پست هنوز به سرویس اجتماعی وصل نیست.", color = Gold, fontSize = 10.sp)
    }
    Spacer(Modifier.height(13.dp))

    if (selectedTab == "همه" || selectedTab == "علم و فضا") {
        PreviewCommunityPost(
            initials = "ن", name = "نیک", tag = "علم و فضا", time = "نمونه طراحی",
            text = "اگه روی مریخ آب یخ‌زده هست، ممکنه یه روز آدم‌ها بتونن اونجا زندگی کنن؟",
            replies = "۲ پاسخ نمونه", tint = Cyan
        )
        PreviewAiReply(
            text = "سؤال جالبیه نیک! وجود یخ آب کمک بزرگیه، اما زندگی روی مریخ فقط آب نیست؛ هوا، دما و محافظت در برابر پرتوها هم مهم‌اند. به نظرت کدوم چالش سخت‌تره؟"
        )
    }
    if (selectedTab == "همه" || selectedTab == "بازی و هنر") {
        PreviewCommunityPost(
            initials = "آ", name = "آراد", tag = "بازی و هنر", time = "نمونه طراحی",
            text = "دارم فکر می‌کنم یه بازی بسازم که شخصیتش با حل معما مرحله بعد رو پیدا کنه.",
            replies = "۱ پاسخ نمونه", tint = Violet
        )
    }
    if (selectedTab == "همه") {
        PreviewCommunityPost(
            initials = "س", name = "سارا", tag = "طبیعت", time = "نمونه طراحی",
            text = "امروز فهمیدم بعضی گیاه‌ها برای گرفتن نور، جهت برگ‌هاشون رو تغییر می‌دن!",
            replies = "بدون پاسخ", tint = Gold
        )
    }

    Spacer(Modifier.height(5.dp))
    GlassPanel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Shield, null, tint = Cyan, modifier = Modifier.size(25.dp))
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text("اینجا جای احترامه", color = Color.White, fontWeight = FontWeight.ExtraBold)
                Text("اگر کسی حرف آزاردهنده‌ای زد، تنها نمی‌مونی.", color = TextSoft, fontSize = 11.sp)
            }
            TextButton(onClick = { showRules = !showRules }) {
                Text(if (showRules) "بستن" else "قوانین", color = Gold, fontWeight = FontWeight.Bold)
            }
        }
        if (showRules) {
            HorizontalDivider(color = Color(0x557E91BA), modifier = Modifier.padding(vertical = 8.dp))
            SafetyRuleRow("۱", "با احترام حرف می‌زنیم؛ توهین و تمسخر جایی نداره.")
            SafetyRuleRow("۲", "شماره، آدرس، مدرسه و اطلاعات خصوصی رو منتشر نمی‌کنیم.")
            SafetyRuleRow("۳", "تهدید، زورگویی، محتوای جنسی و تشویق به کار خطرناک ممنوعه.")
            SafetyRuleRow("۴", "اگر چیزی ناراحتت کرد، گزارش بده و از بزرگ‌تر مورداعتماد کمک بگیر.")
            Text("ایما اول محترمانه تذکر می‌ده؛ محتوای مشکوک ممکنه پیش از نمایش متوقف و برای بررسی ارجاع بشه.", color = Cyan, fontSize = 11.sp)
        }
    }
    Spacer(Modifier.height(10.dp))
    OutlinedButton(
        onClick = onProfile, modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(15.dp),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = Gold)
    ) {
        Icon(Icons.Rounded.Security, null); Spacer(Modifier.width(8.dp)); Text("حریم خصوصی و تنظیمات ایمنی")
    }
}

@Composable
private fun PreviewCommunityPost(
    initials: String, name: String, tag: String, time: String,
    text: String, replies: String, tint: Color
) {
    GlassPanel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(39.dp).clip(CircleShape).background(tint.copy(alpha = 0.22f)), contentAlignment = Alignment.Center) {
                Text(initials, color = tint, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text("$tag  •  $time", color = Muted, fontSize = 10.sp)
            }
            Icon(Icons.Rounded.MoreHoriz, null, tint = Muted)
        }
        Spacer(Modifier.height(12.dp))
        Text(text, color = TextSoft, fontSize = 14.sp, lineHeight = 23.sp)
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.FavoriteBorder, null, tint = Violet, modifier = Modifier.size(17.dp))
            Spacer(Modifier.width(5.dp))
            Text("پسندیدن", color = Muted, fontSize = 10.sp)
            Spacer(Modifier.width(17.dp))
            Icon(Icons.Rounded.ChatBubbleOutline, null, tint = Cyan, modifier = Modifier.size(17.dp))
            Spacer(Modifier.width(5.dp))
            Text(replies, color = Muted, fontSize = 10.sp)
            Spacer(Modifier.weight(1f))
            Text("نمونه", color = tint, fontSize = 9.sp, fontWeight = FontWeight.Bold)
        }
    }
    Spacer(Modifier.height(10.dp))
}

@Composable
private fun PreviewAiReply(text: String) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        Box(Modifier.padding(start = 5.dp, top = 7.dp).size(34.dp).clip(CircleShape)
            .background(Brush.linearGradient(listOf(Violet, Cyan))), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.AutoAwesome, null, tint = Color.White, modifier = Modifier.size(19.dp))
        }
        Spacer(Modifier.width(8.dp))
        Column(Modifier.weight(1f).clip(RoundedCornerShape(19.dp))
            .background(Color(0xAA263B60)).padding(13.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("ایما جونیور", color = Cyan, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                Spacer(Modifier.width(7.dp))
                Text("همراه هوشمند", color = Gold, fontSize = 9.sp)
            }
            Spacer(Modifier.height(5.dp))
            Text(text, color = TextSoft, fontSize = 12.sp, lineHeight = 20.sp)
        }
    }
    Spacer(Modifier.height(12.dp))
}

@Composable
private fun SafetyRuleRow(number: String, rule: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.Top) {
        Text(number, color = Gold, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
        Spacer(Modifier.width(9.dp))
        Text(rule, color = TextSoft, fontSize = 11.sp, lineHeight = 18.sp)
    }
}

@Composable
private fun RewardsScreen() {
    PageTitle("گنجینه جایزه‌ها", "پاداش برای یادگیری و تلاش واقعی", Icons.Rounded.EmojiEvents)
    GlassPanel {
        Icon(Icons.Rounded.Lock, null, tint = Gold, modifier = Modifier.size(34.dp))
        Spacer(Modifier.height(10.dp))
        Text("موجودی و نشان‌های واقعی هنوز از سرویس حساب دریافت نشده‌اند.", color = Color.White, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text("برای جلوگیری از نمایش امتیاز یا نشان ساختگی، تا زمان اتصال کامل سرویس پاداش، موجودی و وضعیت دریافت جایزه در این صفحه نمایش داده نمی‌شود.", color = TextSoft, fontSize = 12.sp, textAlign = TextAlign.Center)
    }
}
@Composable
private fun ProfileScreen(email: String, onBack: () -> Unit, onLogout: () -> Unit) {
    PageTitle("پروفایل من", "حساب و امنیت", Icons.Rounded.AccountCircle)
    GlassPanel {
        Box(Modifier.size(76.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Violet, Cyan))), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.Person, null, tint = Color.White, modifier = Modifier.size(42.dp))
        }
        Spacer(Modifier.height(12.dp))
        Text("ماجراجوی ایما", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Text(email.ifBlank { "ایمیل حساب" }, color = TextSoft, fontSize = 13.sp)
    }
    Spacer(Modifier.height(12.dp))
    GlassPanel {
        FeatureRow(Icons.Rounded.Shield, "ایمنی و حریم خصوصی", "گزارش، مسدودسازی و تنظیمات خانواده")
        FeatureRow(Icons.Rounded.Notifications, "اعلان‌ها", "مدیریت پیام‌ها و یادآوری‌ها")
        FeatureRow(Icons.Rounded.Schedule, "زمان استفاده", "تنظیم زمان استراحت با خانواده")
    }
    Spacer(Modifier.height(16.dp))
    OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(16.dp), colors = ButtonDefaults.outlinedButtonColors(contentColor = Gold)) {
        Icon(Icons.Rounded.Logout, null); Spacer(Modifier.width(8.dp)); Text("خروج از حساب")
    }
}

@Composable
private fun PageTitle(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(52.dp).clip(RoundedCornerShape(17.dp)).background(Color(0x553C4C78)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = Cyan, modifier = Modifier.size(27.dp))
        }
        Spacer(Modifier.width(12.dp))
        Column {
            Text(title, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
            Text(subtitle, color = TextSoft, fontSize = 12.sp)
        }
    }
    Spacer(Modifier.height(20.dp))
}

@Composable
private fun GlassPanel(content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
            .background(Brush.verticalGradient(listOf(Color(0xE62B3550), Color(0xD9151D32))))
            .then(Modifier)
            .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        content = content
    )
}

@Composable
private fun FeatureRow(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, subtitle: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(43.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x553F527D)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = Cyan, modifier = Modifier.size(23.dp))
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text(subtitle, color = TextSoft, fontSize = 11.sp)
        }
    }
}

@Composable
private fun GradientButton(label: String, onClick: () -> Unit, enabled: Boolean = true) {
    Button(
        onClick = onClick, enabled = enabled,
        modifier = Modifier.fillMaxWidth().height(56.dp).shadow(16.dp, RoundedCornerShape(18.dp)),
        shape = RoundedCornerShape(17.dp),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 9.dp, pressedElevation = 2.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF5468D9), disabledContainerColor = Color(0xFF424B70))
    ) {
        Text(label, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
    }
}

@Composable
private fun StatPill(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, tint: Color) {
    Row(Modifier.clip(CircleShape).background(Color(0x443F4F75)).padding(horizontal = 11.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = tint, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(5.dp))
        Text(label, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun SectionHeading(title: String, action: String) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(Modifier.weight(1f))
        Text(action, color = Cyan, fontSize = 11.sp)
    }
    Spacer(Modifier.height(8.dp))
}

@Composable
private fun HomeTile(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, subtitle: String, tint: Color, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 5.dp).clip(RoundedCornerShape(19.dp))
            .background(Color(0xD91B2745)).clickable(onClick = onClick).padding(15.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(47.dp).clip(RoundedCornerShape(15.dp)).background(tint.copy(alpha = 0.18f)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = tint, modifier = Modifier.size(25.dp))
        }
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text(subtitle, color = TextSoft, fontSize = 11.sp)
        }
        Icon(Icons.Rounded.ChevronRight, null, tint = Muted)
    }
}

@Composable
private fun CourseCard(title: String, subtitle: String, status: String, progress: Float, tint: Color, onClick: () -> Unit) {
    GlassPanel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Text(subtitle, color = TextSoft, fontSize = 12.sp)
            }
            Text(status, color = tint, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(12.dp))
        LinearProgressIndicator(progress = { progress }, modifier = Modifier.fillMaxWidth().height(7.dp).clip(CircleShape), color = tint, trackColor = Color(0x553B4C70))
        Spacer(Modifier.height(12.dp))
        OutlinedButton(onClick = onClick, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)) {
            Text("باز کردن درس")
        }
    }
    Spacer(Modifier.height(10.dp))
}

@Composable
private fun MissionCard(title: String, description: String, duration: String, icon: androidx.compose.ui.graphics.vector.ImageVector, tint: Color) {
    GlassPanel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, tint = tint, modifier = Modifier.size(30.dp))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(title, color = Color.White, fontWeight = FontWeight.Bold)
                Text(duration, color = tint, fontSize = 11.sp)
            }
        }
        Spacer(Modifier.height(7.dp))
        Text(description, color = TextSoft, fontSize = 13.sp)
    }
    Spacer(Modifier.height(10.dp))
}

package com.ema.junior

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.ui.draw.rotate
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
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import coil.compose.AsyncImage
import coil.request.ImageRequest
import androidx.compose.ui.draw.shadow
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
import com.ema.junior.data.JuniorPost
import com.ema.junior.data.FamilyVault
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay

private val Ink = Color(0xFF0B0E12)
private val Glass = Color(0xE6171D23)
private val GlassLight = Color(0xC9252D35)
private val Cyan = Color(0xFF4A9DFF)
private val Violet = Color(0xFF4A9DFF)
private val Gold = Color(0xFFE8B95D)
private val TextSoft = Color(0xFFE7EEF2)
private val Muted = Color(0xFFA5B2BC)
// Shared Junior visual language: graphite glass, silver text, cyan light and restrained gold.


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
                listOf(Color(0xFF090C10), Color(0xFF171C22), Color(0xFF0B0E12)),
                startY = 0f, endY = 1900f
            )
        )
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.radialGradient(
                colors = listOf(Color(0x222B70C9), Color(0x182B70C9), Color.Transparent),
                radius = 1150f
            )
        )
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.horizontalGradient(
                colors = listOf(Color(0x142B70C9), Color.Transparent, Color(0x18D4A64B))
            )
        )
    )
}

@Composable
private fun JuniorApp(auth: AuthRepository) {
    var profileReturnPage by remember { mutableStateOf("mentor") }
    var email by remember { mutableStateOf(auth.userEmail) }
    var managerMode by remember { mutableStateOf(auth.managerModeEnabled) }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var accountCheckNonce by remember { mutableIntStateOf(0) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val juniorApi = remember { JuniorApi(auth) }
    val appContext = LocalContext.current.applicationContext
    val familyVault = remember(appContext) { FamilyVault(appContext) }
    var page by remember { mutableStateOf(if (!auth.hasSession) "login-choice" else "mentor") }
    var courses by remember { mutableStateOf<List<JuniorCourse>>(emptyList()) }
    var missions by remember { mutableStateOf<List<JuniorMission>>(emptyList()) }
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
    var chatMessages by remember { mutableStateOf<List<MentorMessage>>(emptyList()) }
    var chatBusy by remember { mutableStateOf(false) }
    var chatError by remember { mutableStateOf<String?>(null) }
    var profileBusy by remember { mutableStateOf(false) }
    var profileError by remember { mutableStateOf<String?>(null) }
    var safetyPreferences by remember { mutableStateOf(org.json.JSONObject()) }
    var safetyLoading by remember { mutableStateOf(false) }
    var safetyMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(auth.accessToken, managerMode, accountCheckNonce) {
        if (auth.hasSession) {
            page = "checkingAccount"
            val status = runCatching { juniorApi.accountStatus(managerMode) }.getOrNull()
            val accountState = status?.data?.optString("status")
            when {
                accountState == "profile_setup_required" -> page = "profileSetup"
                // Legacy family face-scan / guardian-consent state must never launch
                // the retired camera/qualification flow. Continue to Junior instead.
                accountState == "family_consent_required" -> page = "mentor"
                accountState == "active" -> page = "mentor"
                accountState == "account_restricted" -> {
                    safetyMessage = "این حساب فعلاً فعال نیست؛ برای بررسی وضعیت با پشتیبانی تماس بگیر."
                    page = "accountCheckError"
                }
                status?.data == null -> {
                    safetyMessage = status?.error ?: "اتصال به سرور کامل نشد؛ برای ادامه دوباره تلاش کن."
                    page = "accountCheckError"
                }
                else -> {
                    safetyMessage = "وضعیت حساب قابل تأیید نیست؛ لطفاً با پشتیبانی تماس بگیر."
                    page = "accountCheckError"
                }
            }
        }
    }

    LaunchedEffect(page, auth.accessToken) {
        when (page) {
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
            "profile" -> {
                safetyLoading = true
                safetyMessage = null
                val result = juniorApi.safetyPreferences()
                safetyPreferences = result.data ?: org.json.JSONObject()
                safetyMessage = result.error
                safetyLoading = false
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

    val backTarget = when (page) {
        "lesson" -> "academy"
        "profile" -> profileReturnPage
        "academy", "nature", "missions", "community", "rewards", "maker", "skills", "home", "chat" -> "mentor"
        "wallet" -> "home"
        "familyConsent" -> "familyConsent"
        "profileSetup" -> "profileSetup"
        "login", "signup", "recover" -> "login-choice"
        else -> "login-choice"
    }
    BackHandler(enabled = page != "login-choice" && page != "mentor") {
        page = backTarget
        notice = ""
    }

    Box(Modifier.fillMaxSize()) {
        JuniorBackdrop()
        if (page in listOf("login-choice", "login", "signup", "recover")) {
            AsyncImage(model = ImageRequest.Builder(LocalContext.current).data("https://lh3.googleusercontent.com/d/1ZnAdXgsmkbTGzBdWH3rwsvKfxUm1b2pJ=w1600").crossfade(true).build(), contentDescription = "تصویر پس‌زمینه ایما جونیور", modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            // Keep the supplied artwork behind the actual email/password form too.
            if (page in listOf("login", "signup", "recover")) {
                Box(Modifier.fillMaxSize().background(Color(0x66070B10)))
            }
        }
        Scaffold(
            containerColor = Color.Transparent,
            snackbarHost = { SnackbarHost(snackbar) },
        ) { padding ->
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Box(Modifier.fillMaxSize().padding(padding)) {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
            Column(
                Modifier.fillMaxSize().then(if (page in listOf("maker", "login-choice", "mentor", "chat")) Modifier else Modifier.verticalScroll(rememberScrollState())).then(if (page in listOf("home", "mentor", "chat", "maker", "login-choice")) Modifier.padding(start = 8.dp, end = if (page in listOf("home", "mentor", "chat", "maker", "academy", "missions", "rewards", "community", "profile")) 78.dp else 8.dp) else Modifier.padding(horizontal = 20.dp)).padding(vertical = if (page in listOf("home", "mentor", "chat", "maker", "login-choice")) 4.dp else 18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (page in listOf("academy", "missions", "community", "rewards", "profile", "skills", "family")) {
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
                    "login-choice" -> JuniorLoginChoiceScreen(
                        managerMode = managerMode,
                        onManagerMode = { managerMode = it; auth.setManagerModeEnabled(it) },
                        onLogin = { page = "login" },
                        onSignup = { page = "signup" }
                    )
                    "checkingAccount" -> Column(
                        Modifier.fillMaxSize().padding(28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        CircularProgressIndicator(color = Cyan)
                        Spacer(Modifier.height(18.dp))
                        Text("ورود انجام شد؛ در حال بررسی وضعیت حساب…", color = TextSoft, textAlign = TextAlign.Center, fontWeight = FontWeight.SemiBold)
                        Text("این مرحله معمولاً چند ثانیه طول می‌کشد.", color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center)
                    }
                    "accountCheckError" -> Column(
                        Modifier.fillMaxSize().padding(28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Icon(Icons.Rounded.CloudOff, null, tint = Gold, modifier = Modifier.size(42.dp))
                        Spacer(Modifier.height(14.dp))
                        Text("بررسی حساب کامل نشد", color = TextSoft, fontWeight = FontWeight.Bold)
                        Text(safetyMessage ?: "اتصال به سرور برقرار نشد.", color = Muted, textAlign = TextAlign.Center, fontSize = 13.sp)
                        Spacer(Modifier.height(18.dp))
                        GradientButton("تلاش دوباره", { accountCheckNonce++ })
                        TextButton(onClick = { page = "login" }) { Text("بازگشت به ورود", color = Cyan) }
                    }
                    "login", "signup", "recover" -> AuthScreen(
                        page = page, email = email, password = password, busy = busy, notice = notice,
                        managerMode = managerMode, onManagerMode = { managerMode = it; auth.setManagerModeEnabled(it) },
                        onEmail = { email = it }, onPassword = { password = it },
                        onBack = { page = "login-choice"; notice = "" },
                        onSwitch = { page = it; notice = "" },
                        onResend = {
                            if (email.isBlank()) notice = "ابتدا ایمیلت را وارد کن."
                            else {
                                busy = true
                                scope.launch {
                                    val resend = auth.resendSignupConfirmation(email)
                                    busy = false
                                    notice = resend.message
                                }
                            }
                        },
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
                                    // Session routing is handled once by LaunchedEffect(auth.accessToken).
                                    // Avoid a second accountStatus request racing the startup route.
                                    if (result.ok && page == "login" && auth.hasSession) {
                                        notice = "ورود موفق بود؛ در حال بررسی حساب…"
                                        page = "checkingAccount"
                                    }
                                    if (result.ok && page == "signup") page = "login"
                                }
                            }
                        }
                    )
                    "profileSetup" -> JuniorProfileSetupScreen(
                        busy = profileBusy,
                        error = profileError,
                        onSubmit = { handle, displayName, birthYear ->
                            profileBusy = true
                            profileError = null
                            scope.launch {
                                val result = juniorApi.bootstrapProfile(handle, displayName, birthYear)
                                profileBusy = false
                                if (result.data != null) {
                                    page = "mentor"
                                } else profileError = when (result.error) {
                                    "age_range_not_supported" -> "سال تولد باید بین ۲۰۱۱ تا ۲۰۱۶ باشد."
                                    "handle_unavailable" -> "این شناسه قبلاً انتخاب شده؛ یکی دیگر امتحان کن."
                                    else -> result.error ?: "ساخت پروفایل انجام نشد؛ دوباره تلاش کن."
                                }
                            }
                        }
                    )
                    "familyConsent" -> JuniorFamilyConsentScreen(
                        vault = familyVault,
                        busy = guardianRequesting,
                        error = safetyMessage,
                        onAccept = { parentPin ->
                            familyVault.acceptFamilyConsent()
                            if (familyVault.setParentPin(parentPin)) {
                                if (auth.hasSession) {
                                    guardianRequesting = true
                                    safetyMessage = null
                                    scope.launch {
                                        val result = juniorApi.acceptFamilyConsent()
                                        guardianRequesting = false
                                        if (result.data != null) {
                                            familyVault.clearPendingFamilyConsent()
                                            page = "mentor"
                                            notice = "تأیید خانواده ثبت شد؛ خوش آمدید."
                                        } else safetyMessage = result.error ?: "ثبت تأیید خانواده روی سرور انجام نشد؛ دوباره تلاش کن."
                                    }
                                } else {
                                    page = "login-choice"
                                    notice = "تأیید خانواده ذخیره شد؛ حالا وارد حساب شوید یا حساب تازه بسازید."
                                }
                            } else {
                                safetyMessage = "ذخیره رمز خانواده روی این دستگاه انجام نشد؛ دوباره تلاش کن."
                            }
                        },
                        onDecline = {
                            scope.launch {
                                auth.signOut()
                                page = "login-choice"
                                notice = "بدون رضایت خانواده، ورود به ایما جونیور انجام نمی‌شود."
                            }
                        }
                    )
                    "home" -> JuniorHomeScreen(
                        onNavigate = { page = it },
                        onProfile = { profileReturnPage = "home"; page = "profile" },
                        communityPosts = posts,
                        communityLoading = socialLoading,
                        onCommunity = { page = "community" }
                    )
                    "mentor" -> JuniorAiMentorScreen(
                        messages = chatMessages,
                        busy = chatBusy,
                        error = chatError,
                        onSend = { question ->
                            familyVault.recordQuestionLocally(question)
                            val history = org.json.JSONArray()
                            chatMessages.takeLast(8).forEach { item ->
                                history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                            }
                            chatMessages = chatMessages + MentorMessage("user", question)
                            chatBusy = true
                            chatError = null
                            scope.launch {
                                val result = juniorApi.askMentor(question, history)
                                chatBusy = false
                                if (result.data != null) chatMessages = chatMessages + MentorMessage("assistant", result.data)
                                else chatError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
                            }
                        },
                        onRetry = {
                            val question = chatMessages.lastOrNull { it.role == "user" }?.text
                            if (!question.isNullOrBlank() && !chatBusy) {
                                val history = org.json.JSONArray()
                                chatMessages.dropLast(1).takeLast(8).forEach { item ->
                                    history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                                }
                                chatBusy = true
                                chatError = null
                                scope.launch {
                                    val result = juniorApi.askMentor(question, history)
                                    chatBusy = false
                                    if (result.data != null) chatMessages = chatMessages + MentorMessage("assistant", result.data)
                                    else chatError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
                                }
                            }
                        }
                    )
                    "chat" -> JuniorChatScreen(
                        messages = chatMessages,
                        busy = chatBusy,
                        error = chatError,
                        onSend = { question ->
                            familyVault.recordQuestionLocally(question)
                            val history = org.json.JSONArray()
                            chatMessages.takeLast(8).forEach { item ->
                                history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                            }
                            chatMessages = chatMessages + MentorMessage("user", question)
                            chatBusy = true
                            chatError = null
                            scope.launch {
                                val result = juniorApi.askMentor(question, history)
                                chatBusy = false
                                if (result.data != null) chatMessages = chatMessages + MentorMessage("assistant", result.data)
                                else chatError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
                            }
                        },
                        onRetry = {
                            val question = chatMessages.lastOrNull { it.role == "user" }?.text
                            if (!question.isNullOrBlank() && !chatBusy) {
                                val history = org.json.JSONArray()
                                chatMessages.dropLast(1).takeLast(8).forEach { item ->
                                    history.put(org.json.JSONObject().put("role", item.role).put("content", item.text))
                                }
                                chatBusy = true
                                chatError = null
                                scope.launch {
                                    val result = juniorApi.askMentor(question, history)
                                    chatBusy = false
                                    if (result.data != null) chatMessages = chatMessages + MentorMessage("assistant", result.data)
                                    else chatError = result.error ?: "پاسخی دریافت نشد؛ دوباره تلاش کن."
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
                        onBack = { page = "mentor" },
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
                    "wallet" -> JuniorWalletScreen(api = juniorApi, onBack = { page = "home" })
                    "maker" -> JuniorGameStudioScreen(api = juniorApi, onBack = { page = "mentor" })
                    "skills" -> JuniorSkillsScreen(onBack = { page = "mentor" })
                    "profile" -> ProfileScreen(
                        email = email,
                        preferences = safetyPreferences,
                        loading = safetyLoading,
                        message = safetyMessage,
                        onPreferenceChange = { key, enabled ->
                            val previous = org.json.JSONObject(safetyPreferences.toString())
                            safetyPreferences = org.json.JSONObject(previous.toString()).put(key, enabled)
                            safetyMessage = null
                            scope.launch {
                                val result = juniorApi.updateSafetyPreferences(safetyPreferences)
                                if (result.data != null) {
                                    safetyPreferences = result.data
                                    safetyMessage = "تنظیمات ذخیره شد."
                                } else {
                                    safetyPreferences = previous
                                    safetyMessage = result.error ?: "ذخیره تنظیمات انجام نشد."
                                }
                            }
                        },
                        onBack = { page = profileReturnPage },
                        onLogout = {
                            scope.launch {
                                auth.signOut()
                                page = "login-choice"
                                notice = ""
                            }
                        }
                    )
                    else -> JuniorHomeScreen(
                        onNavigate = { page = it },
                        onProfile = { profileReturnPage = "home"; page = "profile" },
                        communityPosts = posts,
                        communityLoading = socialLoading,
                        onCommunity = { page = "community" }
                    )
                }
                Spacer(Modifier.height(20.dp))
                Text("یاد بگیر • کشف کن • رشد کن", color = Color(0xFFBFCBD2), fontSize = 11.sp, textAlign = TextAlign.Center)

            }
            }
        if (page in listOf("home", "mentor", "chat", "maker", "academy", "missions", "rewards", "profile", "community")) {
            NavigationRail(
                modifier = Modifier.align(Alignment.CenterStart).fillMaxHeight().padding(vertical = 12.dp).width(72.dp),
                containerColor = Color(0xE6171D23),
                contentColor = TextSoft,
                header = { Text("ایما", color = Cyan, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, modifier = Modifier.padding(vertical = 10.dp)) }
            ) {
                val railItems = listOf(
                    Triple("mentor", "نیک", Icons.Rounded.SmartToy),
                    Triple("chat", "چت ایما", Icons.Rounded.Forum),
                    Triple("academy", "آموزش", Icons.Rounded.School),
                    Triple("maker", "بازی‌ها", Icons.Rounded.SportsEsports),
                    Triple("skills", "زبان‌ها", Icons.Rounded.Translate),
                    Triple("missions", "ماموریت", Icons.Rounded.Flag),
                    Triple("community", "دوستان", Icons.Rounded.Groups),
                    Triple("wallet", "کیف پول", Icons.Rounded.AccountBalanceWallet),
                    Triple("profile", "تنظیمات", Icons.Rounded.Settings),
                    Triple("about", "درباره", Icons.Rounded.Info)
                )
                railItems.forEach { (key, label, icon) ->
                    NavigationRailItem(
                        selected = page == key, onClick = { page = key },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 9.sp) }, alwaysShowLabel = true,
                        colors = NavigationRailItemDefaults.colors(
                            selectedIconColor = Gold, selectedTextColor = Gold, indicatorColor = Color(0x553B82D0),
                            unselectedIconColor = Muted, unselectedTextColor = Muted
                        )
                    )
                }
            }
        }
            }
            }
        }
    }
}

@Composable
private fun JuniorFloatingCompanion() {
    var expanded by remember { mutableStateOf(false) }
    val motion = rememberInfiniteTransition(label = "junior_companion")
    val bob by motion.animateFloat(
        initialValue = -5f,
        targetValue = 5f,
        animationSpec = infiniteRepeatable(
            animation = tween(1700, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "bob"
    )
    val tilt by motion.animateFloat(
        initialValue = -3f,
        targetValue = 3f,
        animationSpec = infiniteRepeatable(
            animation = tween(2300, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "tilt"
    )
    Column(
        horizontalAlignment = Alignment.End,
        modifier = Modifier.padding(end = 14.dp, bottom = 92.dp)
    ) {
        if (expanded) {
            Surface(
                color = Color(0xF01A2026),
                shape = RoundedCornerShape(18.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF4A9DFF)),
                modifier = Modifier.widthIn(max = 220.dp).padding(bottom = 8.dp)
            ) {
                Text(
                    "سلام! 😊 هر چیزی دوست داری یاد بگیری، از من بپرس.",
                    color = Color.White,
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                    modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp)
                )
            }
        }
        Box(
            modifier = Modifier
                .size(66.dp)
                .offset(y = bob.dp)
                .rotate(tilt)
                .shadow(14.dp, CircleShape)
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        listOf(Color(0xFF4A9DFF), Color(0xFF7BAEBB), Color(0xFFE8B95D))
                    )
                )
                .clickable { expanded = !expanded },
            contentAlignment = Alignment.Center
        ) {
            Box(
                Modifier.fillMaxSize().padding(5.dp).clip(CircleShape)
                    .background(Color(0xFF20272E)),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Row(horizontalArrangement = Arrangement.spacedBy(11.dp)) {
                        Box(Modifier.size(8.dp).clip(CircleShape).background(Color.White))
                        Box(Modifier.size(8.dp).clip(CircleShape).background(Color.White))
                    }
                    Spacer(Modifier.height(5.dp))
                    Box(
                        Modifier.width(15.dp).height(6.dp)
                            .clip(RoundedCornerShape(bottomStart = 8.dp, bottomEnd = 8.dp))
                            .background(Color(0xFFE8B95D))
                    )
                }
            }
        }
    }
}

@Composable
fun BrandHeader(compact: Boolean = false) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(if (compact) 0.dp else 3.dp)
    ) {
        Text(
            "ایما",
            color = Color(0xFFE7EEF2),
            fontSize = if (compact) 27.sp else 54.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = if (compact) 1.2.sp else 2.4.sp,
            lineHeight = if (compact) 31.sp else 60.sp
        )
        Text(
            "جونیور",
            color = Color(0xFFAAB8C1),
            fontSize = if (compact) 10.sp else 15.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = if (compact) 2.sp else 4.sp
        )
    }
}
@Composable
private fun JuniorLoginChoiceScreen(
    managerMode: Boolean,
    onManagerMode: (Boolean) -> Unit,
    onLogin: () -> Unit,
    onSignup: () -> Unit
) {
    Column(
        Modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.weight(1f))
        Surface(color = Color(0xCC171D23), shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF344A62))) {
            Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = managerMode, onCheckedChange = onManagerMode, colors = CheckboxDefaults.colors(checkedColor = Cyan))
                Column(Modifier.weight(1f)) {
                    Text("من مدیر هستم", color = TextSoft, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("فقط ایمیل مدیر ثبت‌شده می‌تواند مراحل خانواده را رد کند.", color = Muted, fontSize = 10.sp, lineHeight = 15.sp)
                }
                Icon(Icons.Rounded.AdminPanelSettings, null, tint = Cyan)
            }
        }
        Spacer(Modifier.height(14.dp))
        GradientButton("ورود", onLogin)
        Spacer(Modifier.height(12.dp))
        OutlinedButton(
            onClick = onSignup,
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(17.dp),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
        ) {
            Text("ساخت حساب", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
        }
    }
}


@Composable
private fun AuthScreen(
    page: String, email: String, password: String, busy: Boolean, notice: String,
    managerMode: Boolean, onManagerMode: (Boolean) -> Unit,
    onEmail: (String) -> Unit, onPassword: (String) -> Unit,
    onBack: () -> Unit, onSwitch: (String) -> Unit, onResend: () -> Unit, onSubmit: () -> Unit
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
        if (page == "login") {
            TextButton(onClick = onResend, enabled = !busy && email.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                Text("ارسال دوباره ایمیل تأیید", color = Cyan)
            }
        }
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
    focusedBorderColor = Cyan, unfocusedBorderColor = Color(0x667B929D),
    focusedLabelColor = Cyan, unfocusedLabelColor = Muted,
    cursorColor = Cyan, focusedContainerColor = Color(0x332B70C9),
    unfocusedContainerColor = Color(0x222B70C9)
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
    HomeTile(Icons.Rounded.EmojiEvents, "گنجینه جایزه‌ها", "ستاره‌ها و نشان‌های تو", Color(0xFFE8B95D)) { onNavigate("rewards") }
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
    CourseCard("هنر و طراحی", "ایده‌هایت را به تصویر تبدیل کن", "شروع دوره", 0.0f, Color(0xFFE8B95D), onLesson)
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
                    .background(if (selected == index) Color(0x553B82D0) else Color(0x222B70C9))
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
            .background(Brush.linearGradient(listOf(Color(0xFF202E40), Color(0xFF26364A), Color(0xFF1E3555))))
            .padding(17.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(54.dp).clip(CircleShape).background(Color(0x44FFFFFF)), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.AutoAwesome, null, tint = Gold, modifier = Modifier.size(30.dp))
        }
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f)) {
            Text("ایما جونیور اینجاست!", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
            Text("گاهی وارد بحث می‌شه؛ وقتی حرف مفیدی داشته باشه.", color = Color(0xFFE7EEF2), fontSize = 11.sp)
        }
        Icon(Icons.Rounded.VerifiedUser, null, tint = Cyan, modifier = Modifier.size(23.dp))
    }
    Spacer(Modifier.height(14.dp))

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("همه", "علم و فضا", "بازی و هنر").forEach { tab ->
            val active = selectedTab == tab
            Box(
                Modifier.weight(1f).clip(CircleShape)
                    .background(if (active) Color(0xFF4A9DFF) else Color(0x332B70C9))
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
            HorizontalDivider(color = Color(0x557C929D), modifier = Modifier.padding(vertical = 8.dp))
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
            .background(Color(0xAA202A31)).padding(13.dp)) {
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
private fun ProfileScreen(
    email: String,
    preferences: org.json.JSONObject,
    loading: Boolean,
    message: String?,
    onPreferenceChange: (String, Boolean) -> Unit,
    onBack: () -> Unit,
    onLogout: () -> Unit
) {
    PageTitle("پروفایل من", "حساب، امنیت و حریم خصوصی", Icons.Rounded.AccountCircle)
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
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Shield, null, tint = Cyan, modifier = Modifier.size(25.dp))
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text("حریم خصوصی و ایمنی", color = Color.White, fontWeight = FontWeight.Bold)
                Text("این گزینه‌ها فقط برای حساب خودت ذخیره می‌شوند.", color = TextSoft, fontSize = 11.sp)
            }
            if (loading) CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Cyan)
        }
        HorizontalDivider(color = Color(0x557C929D), modifier = Modifier.padding(vertical = 9.dp))
        PrivacySwitchRow(
            "پیدا شدن با شهر",
            "به‌صورت پیش‌فرض خاموش؛ فقط با انتخاب خودت روشن می‌شود.",
            preferences.optBoolean("discoverable_by_city", false),
            onChange = { onPreferenceChange("discoverable_by_city", it) },
            enabled = !loading
        )
        PrivacySwitchRow(
            "دریافت درخواست دوستی",
            "وقتی خاموش باشد، دیگران نمی‌توانند درخواست دوستی بفرستند.",
            preferences.optBoolean("allow_friend_requests", false),
            onChange = { onPreferenceChange("allow_friend_requests", it) },
            enabled = !loading
        )
        PrivacySwitchRow(
            "دعوت به گروه‌ها",
            "وقتی خاموش باشد، دعوت گروهی برای حسابت غیرفعال است.",
            preferences.optBoolean("allow_group_invites", false),
            onChange = { onPreferenceChange("allow_group_invites", it) },
            enabled = !loading
        )
        if (!message.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(message, color = if (message.contains("ذخیره شد")) Cyan else Gold, fontSize = 11.sp)
        }
    }
    Spacer(Modifier.height(12.dp))
    GlassPanel {
        FeatureRow(Icons.Rounded.GppGood, "قوانین ایمنی", "اطلاعات خصوصی، شماره تماس و نشانی را منتشر نکن.")
        FeatureRow(Icons.Rounded.Block, "گزارش و مسدودسازی", "اگر رفتاری ناراحتت کرد، از ابزار گزارش استفاده کن.")
        Text("ایما جونیور برای گفت‌وگو و یادگیری ساخته شده؛ هیچ‌وقت عکس خصوصی، رمز، آدرس یا نام مدرسه را به اشتراک نگذار.", color = TextSoft, fontSize = 11.sp, lineHeight = 18.sp)
    }
    Spacer(Modifier.height(16.dp))
    OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(16.dp), colors = ButtonDefaults.outlinedButtonColors(contentColor = Gold)) {
        Icon(Icons.Rounded.Logout, null); Spacer(Modifier.width(8.dp)); Text("خروج از حساب")
    }
}

@Composable
private fun PrivacySwitchRow(
    title: String,
    description: String,
    checked: Boolean,
    onChange: (Boolean) -> Unit,
    enabled: Boolean
) {
    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text(description, color = TextSoft, fontSize = 10.sp, lineHeight = 16.sp)
        }
        Switch(checked = checked, onCheckedChange = onChange, enabled = enabled, colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = Cyan, uncheckedThumbColor = Muted, uncheckedTrackColor = Color(0xFF39434B)))
    }
}

@Composable
private fun PageTitle(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(52.dp).clip(RoundedCornerShape(17.dp)).background(Color(0x5538444D)), contentAlignment = Alignment.Center) {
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
            .background(Brush.verticalGradient(listOf(Color(0xE61B2229), Color(0xD9171D23))))
            .then(Modifier)
            .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        content = content
    )
}

@Composable
private fun FeatureRow(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, subtitle: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(43.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x55404D56)), contentAlignment = Alignment.Center) {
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
        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF4A9DFF), disabledContainerColor = Color(0xFF34414A))
    ) {
        Text(label, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
    }
}

@Composable
private fun StatPill(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, tint: Color) {
    Row(Modifier.clip(CircleShape).background(Color(0x442B70C9)).padding(horizontal = 11.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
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
            .background(Color(0xD91A2026)).clickable(onClick = onClick).padding(15.dp),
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
        LinearProgressIndicator(progress = { progress }, modifier = Modifier.fillMaxWidth().height(7.dp).clip(CircleShape), color = tint, trackColor = Color(0x5538444D))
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

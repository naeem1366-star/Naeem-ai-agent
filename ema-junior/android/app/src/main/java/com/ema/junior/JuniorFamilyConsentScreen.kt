package com.ema.junior

import android.Manifest
import android.content.pm.PackageManager
import android.view.ViewGroup
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.ema.junior.data.FamilyVault
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import java.util.concurrent.Executors
import kotlin.math.abs

private val JuniorBlue = Color(0xFF4A9DFF)
private val JuniorGreen = Color(0xFF35D49A)
private val JuniorRed = Color(0xFFFF626E)
private val JuniorWhite = Color(0xFFE7EEF2)

@Composable
fun JuniorFamilyConsentScreen(
    vault: FamilyVault,
    busy: Boolean,
    error: String?,
    onAccept: (String) -> Unit,
    onDecline: () -> Unit
) {
    var stage by remember { mutableIntStateOf(0) }
    var childDone by remember { mutableStateOf(false) }
    var guardianDone by remember { mutableStateOf(false) }
    var guardianDeclaration by remember { mutableStateOf(false) }
    var pin by remember { mutableStateOf("") }
    var pinAgain by remember { mutableStateOf("") }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.AutoAwesome, null, tint = JuniorBlue, modifier = Modifier.size(25.dp))
            Spacer(Modifier.width(8.dp))
            Text("ایما جونیور | راه‌اندازی امن", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
            Spacer(Modifier.weight(1f))
            Text("${stage + 1} از 3", color = JuniorBlue, fontSize = 12.sp)
        }
        LinearProgressIndicator(
            progress = (stage + 1) / 3f,
            modifier = Modifier.fillMaxWidth().height(5.dp).clip(CircleShape),
            color = JuniorBlue,
            trackColor = Color(0xFF27313B)
        )
        when (stage) {
            0 -> {
                Icon(Icons.Rounded.Face, null, tint = JuniorBlue, modifier = Modifier.size(34.dp))
                Text("اول نوبت توئه، قهرمان!", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 21.sp)
                Text("دوربین را روشن کن و حرکت‌هایی را که نیک می‌گوید انجام بده. این بررسی فقط برای تشخیص حضور چهره و انجام حرکت‌هاست.", color = JuniorWhite, fontSize = 12.sp, lineHeight = 19.sp, textAlign = TextAlign.Center)
                LiveFaceScan(
                    title = "بررسی زنده چهره کودک",
                    onComplete = {
                        childDone = true
                        vault.markChildFacePresenceScanned()
                    }
                )
                StatusLine(childDone, "بررسی حرکت‌های چهره کامل شد", "برای ادامه، هر چهار مرحله را با موفقیت انجام بده")
                Button(onClick = { stage = 1 }, enabled = childDone, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))) {
                    Text("تأیید کودک و ادامه")
                }
            }
            1 -> {
                Icon(Icons.Rounded.FamilyRestroom, null, tint = JuniorBlue, modifier = Modifier.size(42.dp))
                Text("اطلاعات ایما جونیور برای خانواده", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, textAlign = TextAlign.Center)
                Text(
                    "ایما جونیور محیط یادگیری و خلاقیت برای گروه سنی ۱۰ تا ۱۵ سال است؛ شامل گفت‌وگوی آموزشی با نیک، آموزش زبان و علوم، بازی‌سازی و تعامل اجتماعی کنترل‌شده.",
                    color = JuniorWhite, fontSize = 13.sp, lineHeight = 22.sp, textAlign = TextAlign.Center
                )
                InfoPanel(Icons.Rounded.Security, "حریم خصوصی", "بررسی چهره فقط روی همین گوشی انجام می‌شود. عکس یا ویدئو ذخیره یا برای مدیر و سرور ارسال نمی‌شود.")
                InfoPanel(Icons.Rounded.SmartToy, "دستیار هوشمند", "پرسش‌ها برای تولید پاسخ به سرویس هوش مصنوعی ارسال می‌شوند. فیلترهای ایمنی فعال‌اند اما هیچ سامانه‌ای بی‌خطا نیست.")
                InfoPanel(Icons.Rounded.SportsEsports, "بازی‌سازی و اعتبار", "ساخت هر بازی ۷۰ کردیت و هر اصلاح ۳۰ کردیت است؛ هزینه فقط پس از ساخت و ذخیره موفق کسر می‌شود.")
                InfoPanel(Icons.Rounded.FamilyRestroom, "نقش خانواده", "در مرحله بعد، سرپرست حاضر می‌شود، بررسی زنده دوربین را انجام می‌دهد و رضایت خود را شخصاً ثبت می‌کند.")
                Spacer(Modifier.height(6.dp))
                Button(onClick = { stage = 2 }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))) {
                    Text("مطالعه کردم؛ ادامه به تأیید سرپرست")
                }
            }
            2 -> {
                Icon(Icons.Rounded.VerifiedUser, null, tint = JuniorGreen, modifier = Modifier.size(40.dp))
                Text("تأیید و فعال‌سازی خانواده", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                Text("برای فعال شدن حساب، لطفاً مراحل زیر را خود والد یا سرپرست قانونی انجام دهد.", color = JuniorWhite, fontSize = 12.sp, textAlign = TextAlign.Center)
                Text("شفافیت: دوربین فقط حضور زنده و حرکت سر را بررسی می‌کند؛ سن یا نسبت خانوادگی را تشخیص نمی‌دهد. رضایت نهایی باید شخصاً توسط والد یا سرپرست قانونی ثبت شود.", color = Color(0xFFFFD18A), fontSize = 10.sp, lineHeight = 17.sp, textAlign = TextAlign.Center)
                LiveFaceScan(
                    title = "بررسی زنده حضور والد یا سرپرست",
                    onComplete = {
                        guardianDone = true
                        vault.markGuardianFacePresenceScanned()
                    }
                )
                StatusLine(guardianDone, "بررسی حضور سرپرست کامل شد", "حرکت‌های راهنما را جلوی دوربین انجام بده")
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = guardianDeclaration, onCheckedChange = { guardianDeclaration = it }, colors = CheckboxDefaults.colors(checkedColor = JuniorBlue))
                    Text("من والد یا سرپرست قانونی این کودک هستم، توضیحات را خوانده‌ام و با شرایط استفاده موافقم.", color = JuniorWhite, fontSize = 11.sp, lineHeight = 17.sp)
                }
                OutlinedTextField(
                    value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(6) },
                    modifier = Modifier.fillMaxWidth(), label = { Text("رمز خانواده (۴ تا ۶ رقم)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    visualTransformation = PasswordVisualTransformation(), singleLine = true
                )
                OutlinedTextField(
                    value = pinAgain, onValueChange = { pinAgain = it.filter(Char::isDigit).take(6) },
                    modifier = Modifier.fillMaxWidth(), label = { Text("تکرار رمز خانواده") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    visualTransformation = PasswordVisualTransformation(), singleLine = true
                )
                if (!error.isNullOrBlank()) Text(error, color = JuniorRed, fontSize = 11.sp, textAlign = TextAlign.Center)
                Button(
                    onClick = { onAccept(pin) },
                    enabled = guardianDone && guardianDeclaration && pin.length in 4..6 && pin == pinAgain && !busy,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))
                ) {
                    if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
                    else Text("تأیید خانواده و فعال‌سازی حساب", fontWeight = FontWeight.Bold)
                }
                TextButton(onClick = onDecline, enabled = !busy) { Text("موافقت ندارم؛ خروج از فرایند", color = Color(0xFFE8B95D)) }
            }
        }
        if (stage == 1) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                TextButton(onClick = { stage-- }) { Text("صفحه قبل", color = JuniorWhite) }
                TextButton(onClick = onDecline) { Text("انصراف", color = Color(0xFFE8B95D)) }
            }
        }
    }
}

@Composable
private fun InfoPage(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, body: String, detail: String, button: String, onNext: () -> Unit) {
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Spacer(Modifier.height(16.dp))
        Icon(icon, null, tint = JuniorBlue, modifier = Modifier.size(48.dp))
        Text(title, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, textAlign = TextAlign.Center)
        InfoPanel(icon, "چه چیزی در اختیار فرزند شماست؟", body)
        InfoPanel(Icons.Rounded.Info, "نکته مهم", detail)
        Spacer(Modifier.weight(1f))
        Button(onClick = onNext, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))) { Text(button) }
    }
}

@Composable
private fun InfoPanel(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, body: String) {
    Surface(color = Color(0xE6171D23), shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF344A62))) {
        Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.Top) {
            Icon(icon, null, tint = JuniorBlue, modifier = Modifier.size(25.dp))
            Spacer(Modifier.width(11.dp))
            Column {
                Text(title, color = JuniorBlue, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Spacer(Modifier.height(7.dp))
                Text(body, color = JuniorWhite, fontSize = 12.sp, lineHeight = 20.sp)
            }
        }
    }
}

@Composable
private fun StatusLine(ok: Boolean, success: String, waiting: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(12.dp).clip(CircleShape).background(if (ok) JuniorGreen else JuniorRed))
        Spacer(Modifier.width(8.dp))
        Text(if (ok) success else waiting, color = if (ok) JuniorGreen else JuniorRed, fontSize = 11.sp)
    }
}

@Composable
private fun LiveFaceScan(title: String, onComplete: () -> Unit) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var permissionGranted by remember { mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    var faceSeen by remember { mutableStateOf(false) }
    var instruction by remember { mutableStateOf("صورتت را روبه‌روی دوربین و داخل حلقه قرار بده") }
    var completed by remember { mutableStateOf(false) }
    var step by remember { mutableIntStateOf(0) }
    var stableFrames by remember { mutableIntStateOf(0) }
    var activeCameraProvider by remember { mutableStateOf<ProcessCameraProvider?>(null) }
    DisposableEffect(activeCameraProvider) {
        onDispose { activeCameraProvider?.unbindAll() }
    }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { permissionGranted = it }

    val stepHints = listOf(
        "مستقیم به دوربین نگاه کن",
        "حالا سرت را آرام به سمت راست بچرخان",
        "حالا سرت را آرام به سمت چپ بچرخان",
        "دوباره روبه‌رو را نگاه کن"
    )

    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        Text("تصویر فقط روی همین گوشی بررسی می‌شود؛ عکس یا ویدئو ذخیره یا ارسال نمی‌شود.", color = JuniorWhite.copy(alpha = .8f), fontSize = 10.sp, textAlign = TextAlign.Center)
        if (!permissionGranted) {
            Surface(color = Color(0xFF17212B), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Rounded.CameraAlt, null, tint = JuniorBlue, modifier = Modifier.size(35.dp))
                    Text("برای بررسی زنده، اجازه دسترسی به دوربین لازم است.", color = JuniorWhite, textAlign = TextAlign.Center, fontSize = 12.sp)
                    Button(onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }) { Text("فعال‌کردن دوربین") }
                }
            }
        } else {
            Box(Modifier.fillMaxWidth().height(260.dp).clip(RoundedCornerShape(22.dp)).border(2.dp, if (faceSeen) JuniorGreen else JuniorRed, RoundedCornerShape(22.dp))) {
                AndroidView(
                    factory = { ctx ->
                        val previewView = PreviewView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                            scaleType = PreviewView.ScaleType.FILL_CENTER
                        }
                        val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                        cameraProviderFuture.addListener({
                            val provider = cameraProviderFuture.get()
                            activeCameraProvider = provider
                            val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
                            val analysis = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
                            val detector = FaceDetection.getClient(
                                FaceDetectorOptions.Builder()
                                    .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                                    .enableTracking()
                                    .build()
                            )
                            val executor = Executors.newSingleThreadExecutor()
                            analysis.setAnalyzer(executor) { imageProxy ->
                                val mediaImage = imageProxy.image
                                if (mediaImage == null) {
                                    imageProxy.close()
                                } else {
                                    val image = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
                                    detector.process(image)
                                        .addOnSuccessListener(ContextCompat.getMainExecutor(ctx)) { faces ->
                                            if (!completed) {
                                                val face = faces.firstOrNull()
                                                if (face == null) {
                                                    faceSeen = false
                                                    stableFrames = 0
                                                    instruction = "صورتت را داخل حلقه قرار بده"
                                                } else {
                                                    val frameWidth = if (imageProxy.imageInfo.rotationDegrees == 90 || imageProxy.imageInfo.rotationDegrees == 270) imageProxy.height else imageProxy.width
                                                    val widthRatio = face.boundingBox.width().toFloat() / frameWidth.coerceAtLeast(1)
                                                    val centerX = face.boundingBox.centerX().toFloat() / frameWidth.coerceAtLeast(1)
                                                    when {
                                                        widthRatio < .19f -> {
                                                            faceSeen = false; stableFrames = 0
                                                            instruction = "کمی به دوربین نزدیک‌تر بیا"
                                                        }
                                                        widthRatio > .52f -> {
                                                            faceSeen = false; stableFrames = 0
                                                            instruction = "کمی از دوربین فاصله بگیر"
                                                        }
                                                        centerX < .22f || centerX > .78f -> {
                                                            faceSeen = false; stableFrames = 0
                                                            instruction = "صورتت را وسط حلقه نگه دار"
                                                        }
                                                        else -> {
                                                            val angle = face.headEulerAngleY
                                                            val matched = when (step) {
                                                                0, 3 -> kotlin.math.abs(angle) < 12f
                                                                1 -> angle > 15f
                                                                else -> angle < -15f
                                                            }
                                                            faceSeen = matched
                                                            if (matched) {
                                                                stableFrames++
                                                                instruction = if (stableFrames < 6) "عالیه؛ همین حالت را یک لحظه نگه دار…" else "مرحله تأیید شد"
                                                                if (stableFrames >= 6) {
                                                                    stableFrames = 0
                                                                    step++
                                                                    if (step >= 4) {
                                                                        completed = true
                                                                        instruction = "عالی! بررسی زنده کامل شد."
                                                                        faceSeen = true
                                                                        onComplete()
                                                                    } else {
                                                                        instruction = stepHints[step]
                                                                    }
                                                                }
                                                            } else {
                                                                stableFrames = 0
                                                                instruction = when (step) {
                                                                    0, 3 -> "سرت را مستقیم و رو به دوربین نگه دار"
                                                                    1 -> "سرت را کمی بیشتر به سمت راست بچرخان"
                                                                    else -> "سرت را کمی بیشتر به سمت چپ بچرخان"
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                        .addOnCompleteListener { imageProxy.close() }
                                }
                            }
                            try {
                                provider.unbindAll()
                                provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_FRONT_CAMERA, preview, analysis)
                            } catch (_: Exception) {
                                instruction = "دوربین در دسترس نیست؛ برنامه دوربین دیگری را ببند و دوباره تلاش کن."
                            }
                        }, ContextCompat.getMainExecutor(ctx))
                        previewView
                    },
                    modifier = Modifier.fillMaxSize()
                )
                Box(Modifier.align(Alignment.Center).size(174.dp).border(4.dp, if (faceSeen) JuniorGreen else JuniorRed, CircleShape))
                Surface(Modifier.align(Alignment.BottomCenter).fillMaxWidth(), color = Color(0xCC090C10)) {
                    Text(instruction, Modifier.padding(10.dp), color = Color.White, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, fontSize = 12.sp)
                }
            }
            LinearProgressIndicator(
                progress = { if (completed) 1f else step / 4f },
                modifier = Modifier.fillMaxWidth().height(5.dp).clip(CircleShape),
                color = if (completed) JuniorGreen else JuniorBlue,
                trackColor = Color(0xFF27313B)
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(11.dp).clip(CircleShape).background(if (faceSeen) JuniorGreen else JuniorRed))
                Spacer(Modifier.width(8.dp))
                Text(if (completed) "تأیید حرکت‌ها انجام شد" else "مرحله ${(step + 1).coerceAtMost(4)} از ۴ · ${stableFrames}/۶", color = if (completed) JuniorGreen else JuniorWhite, fontSize = 11.sp)
            }
        }
    }
}

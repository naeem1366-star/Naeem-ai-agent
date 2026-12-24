package com.ema.junior

import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.FamilyVault
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions

@Composable
fun JuniorFamilyConsentScreen(
    vault: FamilyVault,
    busy: Boolean,
    error: String?,
    onAccept: (String) -> Unit,
    onDecline: () -> Unit
) {
    var childScanned by remember { mutableStateOf(vault.childFacePresenceScanned) }
    var guardianScanned by remember { mutableStateOf(vault.guardianFacePresenceScanned) }
    var scanning by remember { mutableStateOf(false) }
    var scanError by remember { mutableStateOf<String?>(null) }
    var pin by remember { mutableStateOf("") }
    var pinAgain by remember { mutableStateOf("") }
    var guardianDeclaration by remember { mutableStateOf(false) }
    var scanTarget by remember { mutableStateOf("child") }

    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap: Bitmap? ->
        if (bitmap == null) {
            scanning = false
            scanError = "تصویری دریافت نشد؛ دوباره تلاش کن."
        } else {
            val options = FaceDetectorOptions.Builder()
                .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                .build()
            val detector = FaceDetection.getClient(options)
            detector.process(InputImage.fromBitmap(bitmap, 0))
                .addOnSuccessListener { faces ->
                    if (faces.isEmpty()) {
                        scanError = "چهره‌ای در تصویر پیدا نشد. نور و زاویه دوربین را تنظیم کن."
                    } else {
                        if (scanTarget == "child") {
                            childScanned = true
                            vault.markChildFacePresenceScanned()
                            scanError = "چهره برای بررسی حضور روی همین گوشی تشخیص داده شد."
                        } else {
                            guardianScanned = true
                            vault.markGuardianFacePresenceScanned()
                            scanError = "چهره سرپرست برای بررسی حضور روی همین گوشی تشخیص داده شد."
                        }
                    }
                    scanning = false
                    detector.close()
                }
                .addOnFailureListener {
                    scanning = false
                    scanError = "اسکن تصویر انجام نشد؛ دوباره تلاش کن."
                    detector.close()
                }
        }
    }

    Column(
        Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Icon(Icons.Rounded.FamilyRestroom, null, tint = Color(0xFF4A9DFF), modifier = Modifier.size(42.dp))
        Text("شروع ایما جونیور با همراهی خانواده", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center)
        Text(
            "ایما جونیور برای گفت‌وگوی آموزشی با نیک، یادگیری هوش مصنوعی و علوم، بازی‌سازی، پروژه‌های خلاقانه و مأموریت‌های یادگیری طراحی شده است.",
            color = Color(0xFFE7EEF2), fontSize = 12.sp, lineHeight = 20.sp, textAlign = TextAlign.Center
        )
        Surface(color = Color(0xDD171D23), shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF344A62))) {
            Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Text("حریم خصوصی و ایمنی", color = Color(0xFF4A9DFF), fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text("• تصویر دوربین فقط روی همین گوشی برای تشخیص وجود چهره پردازش می‌شود و ذخیره یا به سرور ارسال نمی‌شود.", color = Color(0xFFE7EEF2), fontSize = 11.sp, lineHeight = 18.sp)
                Text("• این اسکن هویت واقعی یا نسبت خانوادگی را تأیید نمی‌کند؛ تأیید رضایت با اعلام و اقدام خود والد/سرپرست انجام می‌شود.", color = Color(0xFFE7EEF2), fontSize = 11.sp, lineHeight = 18.sp)
                Text("• پرسش‌های چت برای پاسخ‌گویی به سرویس هوش مصنوعی ارسال می‌شوند؛ گزارش‌های علایق و ایمنی این نسخه به‌صورت محلی روی دستگاه نگهداری می‌شوند.", color = Color(0xFFE7EEF2), fontSize = 11.sp, lineHeight = 18.sp)
            }
        }
        Surface(color = Color(0xDD171D23), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text("۱. بررسی حضور کودک", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (childScanned) Icons.Rounded.CheckCircle else Icons.Rounded.CameraAlt, null, tint = if (childScanned) Color(0xFF69C0FF) else Color(0xFF4A9DFF))
                    Spacer(Modifier.width(8.dp))
                    Text(if (childScanned) "چهره در تصویر تشخیص داده شد" else "برای شروع، تصویر زنده کودک را بگیر", color = Color(0xFFE7EEF2), fontSize = 11.sp)
                }
                OutlinedButton(onClick = { scanTarget = "child"; scanning = true; scanError = null; camera.launch(null) }, enabled = !scanning, modifier = Modifier.fillMaxWidth()) { Text("اسکن چهره کودک") }
                Divider(color = Color(0xFF34414A))
                Text("۲. بررسی حضور والد یا سرپرست", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (guardianScanned) Icons.Rounded.CheckCircle else Icons.Rounded.CameraAlt, null, tint = if (guardianScanned) Color(0xFF69C0FF) else Color(0xFF4A9DFF))
                    Spacer(Modifier.width(8.dp))
                    Text(if (guardianScanned) "چهره در تصویر تشخیص داده شد" else "والد/سرپرست شخصاً جلوی دوربین قرار بگیرد", color = Color(0xFFE7EEF2), fontSize = 11.sp)
                }
                OutlinedButton(onClick = { scanTarget = "guardian"; scanning = true; scanError = null; camera.launch(null) }, enabled = childScanned && !scanning, modifier = Modifier.fillMaxWidth()) { Text("اسکن چهره والد/سرپرست") }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = guardianDeclaration, onCheckedChange = { guardianDeclaration = it })
            Text("من والد یا سرپرست قانونی این کودک هستم و با شرایط بالا موافقم.", color = Color(0xFFE7EEF2), fontSize = 11.sp, lineHeight = 17.sp)
        }
        OutlinedTextField(
            value = pin, onValueChange = { pin = it.filter(Char::isDigit).take(6) },
            modifier = Modifier.fillMaxWidth(), label = { Text("رمز محرمانه والد (۴ تا ۶ رقم)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            visualTransformation = PasswordVisualTransformation(), singleLine = true
        )
        OutlinedTextField(
            value = pinAgain, onValueChange = { pinAgain = it.filter(Char::isDigit).take(6) },
            modifier = Modifier.fillMaxWidth(), label = { Text("تکرار رمز والد") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            visualTransformation = PasswordVisualTransformation(), singleLine = true
        )
        Text("رمز والد را در اختیار کودک نگذارید؛ برای دسترسی به بخش تنظیمات خانواده استفاده می‌شود.", color = Color(0xFFE8B95D), fontSize = 10.sp, lineHeight = 16.sp)
        if (!scanError.isNullOrBlank()) Text(scanError!!, color = Color(0xFF69C0FF), fontSize = 10.sp, textAlign = TextAlign.Center)
        if (!error.isNullOrBlank()) Text(error, color = Color(0xFFFFB4AB), fontSize = 11.sp, textAlign = TextAlign.Center)
        Button(
            onClick = { onAccept(pin) },
            enabled = childScanned && guardianScanned && guardianDeclaration && pin.length in 4..6 && pin == pinAgain && !busy && !scanning,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))
        ) {
            if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
            else Text("موافقت دارم؛ ادامه و ورود به ایما جونیور", fontWeight = FontWeight.Bold)
        }
        TextButton(onClick = onDecline, enabled = !busy) { Text("موافقت ندارم؛ عدم تأیید", color = Color(0xFFE8B95D)) }
    }
}

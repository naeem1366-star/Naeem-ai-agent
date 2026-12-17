package com.naeem.ai

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

@Composable
fun SupabaseAuthScreen(auth: SupabaseAuthClient, isEnglish: Boolean = false, onAuthenticated: (SupabaseSession) -> Unit, onGuestAccess: () -> Unit = {}, onGoogleSignIn: () -> Unit = {}) {
    var mode by remember { mutableStateOf("login") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var isError by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val isSignup = mode == "signup"
    val isRecovery = mode == "recovery"

    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Image(
            painter = painterResource(R.drawable.bg_mountain),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().blur(7.dp).graphicsLayer { alpha = 0.48f }
        )
        Box(Modifier.fillMaxSize().background(Color(0x88050B16)))
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
            val cyan = androidx.compose.ui.geometry.Offset(size.width * 0.82f, size.height * 0.18f)
            val violet = androidx.compose.ui.geometry.Offset(size.width * 0.12f, size.height * 0.82f)
            drawCircle(
                androidx.compose.ui.graphics.Brush.radialGradient(
                    listOf(SupraGlass.Ice.copy(alpha = 0.14f), SupraGlass.Blue.copy(alpha = 0.06f), Color.Transparent),
                    cyan, size.maxDimension * 0.78f
                ), size.maxDimension * 0.78f, cyan
            )
            drawCircle(
                androidx.compose.ui.graphics.Brush.radialGradient(
                    listOf(SupraGlass.Violet.copy(alpha = 0.12f), Color.Transparent),
                    violet, size.maxDimension * 0.62f
                ), size.maxDimension * 0.62f, violet
            )
        }
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            SupraGlassPanel(modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp), radius = 28.dp) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Image(painter = painterResource(R.drawable.ic_brain_mark), contentDescription = "لوگوی ایما",
                modifier = Modifier.size(104.dp), contentScale = ContentScale.Fit)
            Text("EMA ASI PLATFORM", color = SupraGlass.Muted, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            Text(if (isEnglish) when (mode) { "signup" -> "Create account"; "recovery" -> "Reset password"; else -> "Sign in" } else when (mode) { "signup" -> "ساخت حساب کاربری"; "recovery" -> "بازیابی رمز عبور"; else -> "ورود به حساب" },
                color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Text(if (isEnglish) "Sign in with your email or mobile number and password" else "با ایمیل یا شماره موبایل و رمز عبور وارد حساب شو", color = SupraGlass.Muted, fontSize = 13.sp)
            Spacer(Modifier.height(8.dp))
            if (!isSignup && !isRecovery) {
                OutlinedButton(
                    onClick = onGoogleSignIn,
                    enabled = !busy,
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
                ) {
                    Text("G", color = Color(0xFF8AB4F8), fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(10.dp))
                    Text(if (isEnglish) "Continue with Google" else "ورود با حساب گوگل", fontWeight = FontWeight.SemiBold)
                }
                Text(if (isEnglish) "or use email / mobile" else "یا با ایمیل و شماره موبایل وارد شو", color = SupraGlass.Muted, fontSize = 11.sp)
            }
            val authFieldColors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White, unfocusedTextColor = Color(0xFFF1F4F8),
                focusedContainerColor = Color(0x1AFFFFFF), unfocusedContainerColor = Color(0x12FFFFFF),
                focusedBorderColor = SupraGlass.Blue, unfocusedBorderColor = SupraGlass.Edge,
                focusedLabelColor = SupraGlass.Blue, unfocusedLabelColor = SupraGlass.Muted,
                focusedPlaceholderColor = SupraGlass.Muted, unfocusedPlaceholderColor = SupraGlass.Muted,
                cursorColor = SupraGlass.Blue
            )
            OutlinedTextField(value = email, onValueChange = { email = it; message = "" }, modifier = Modifier.fillMaxWidth(),
                singleLine = true, label = { Text(if (isSignup || isRecovery) { if (isEnglish) "Email" else "ایمیل" } else { if (isEnglish) "Email or mobile number" else "ایمیل یا شماره موبایل" }) },
                placeholder = { Text(if (isSignup || isRecovery) "name@example.com" else "name@example.com / +98912...") },
                keyboardOptions = KeyboardOptions(keyboardType = if (isSignup || isRecovery) KeyboardType.Email else KeyboardType.Text), shape = RoundedCornerShape(16.dp), colors = authFieldColors)
            if (isSignup) OutlinedTextField(value = phone, onValueChange = { phone = it.filter { ch -> ch.isDigit() || ch == '+' || ch == ' ' || ch == '-' }; message = "" },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text(if (isEnglish) "Mobile number" else "شماره موبایل") },
                placeholder = { Text(if (isEnglish) "+98912..." else "مثلاً ۰۹۱۲۱۲۳۴۵۶۷") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), shape = RoundedCornerShape(16.dp), colors = authFieldColors)
            if (!isRecovery) OutlinedTextField(value = password, onValueChange = { password = it; message = "" },
                modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text(if (isEnglish) "Password" else "رمز عبور") },
                visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(16.dp), colors = authFieldColors)
            if (isSignup) OutlinedTextField(value = confirmPassword, onValueChange = { confirmPassword = it; message = "" },
                modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text(if (isEnglish) "Confirm password" else "تکرار رمز عبور") },
                visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(16.dp), colors = authFieldColors)
            if (message.isNotBlank()) Text(message, color = if (isError) Color(0xFFFF9C9C) else Color(0xFF9ED8B0), fontSize = 13.sp)
            Button(onClick = {
                if (busy) return@Button
                val cleanEmail = email.trim()
                when {
                    (isSignup || isRecovery) && !android.util.Patterns.EMAIL_ADDRESS.matcher(cleanEmail).matches() -> { message = if (isEnglish) "Enter a valid email address." else "ایمیل معتبر وارد کن."; isError = true }
                    !isSignup && !isRecovery && !android.util.Patterns.EMAIL_ADDRESS.matcher(cleanEmail).matches() && cleanEmail.filter { it.isDigit() }.length !in 8..15 -> { message = if (isEnglish) "Enter a valid email or mobile number." else "ایمیل یا شماره موبایل معتبر وارد کن."; isError = true }
                    isRecovery -> {
                        busy = true
                        scope.launch {
                            try { auth.sendPasswordReset(cleanEmail); message = if (isEnglish) "If this email is registered, a password reset link will be sent." else "اگر این ایمیل ثبت شده باشد، لینک بازیابی برایش ارسال می‌شود."; isError = false }
                            catch (e: Exception) { message = e.message ?: if (isEnglish) "Could not send the reset link." else "ارسال لینک بازیابی انجام نشد."; isError = true }
                            finally { busy = false }
                        }
                    }
                    isSignup && phone.filter { it.isDigit() }.length < 8 -> { message = if (isEnglish) "Enter a valid mobile number." else "شماره موبایل معتبر وارد کن."; isError = true }
                    isSignup && password.length < 8 -> { message = if (isEnglish) "Password must be at least 8 characters." else "رمز عبور باید حداقل ۸ نویسه داشته باشد."; isError = true }
                    isSignup && password != confirmPassword -> { message = if (isEnglish) "Passwords do not match." else "تکرار رمز عبور با رمز اصلی یکسان نیست."; isError = true }
                    else -> {
                        busy = true
                        scope.launch {
                            try {
                                val result = if (isSignup) auth.signUp(cleanEmail, password, phone.trim()) else auth.signIn(cleanEmail, password)
                                if (result.session != null) onAuthenticated(result.session)
                                else {
                                    mode = "login"; password = ""; confirmPassword = ""
                                    message = if (isEnglish) "Account created. Verify your email, then sign in." else "حساب ساخته شد. ایمیلت را تأیید کن و بعد وارد شو."; isError = false
                                }
                            } catch (e: Exception) { message = e.message ?: if (isEnglish) "Could not connect to the sign-in service." else "ارتباط با سرویس ورود برقرار نشد."; isError = true }
                            finally { busy = false }
                        }
                    }
                }
            }, enabled = !busy, modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = SupraGlass.Ice, contentColor = SupraGlass.Night)) {
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), color = SupraGlass.Navy, strokeWidth = 2.dp)
                else Text(if (isEnglish) when (mode) { "signup" -> "Create account"; "recovery" -> "Send reset link"; else -> "Sign in" } else when (mode) { "signup" -> "ساخت حساب"; "recovery" -> "ارسال لینک بازیابی"; else -> "ورود" }, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(
                onClick = onGuestAccess,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFE5EFFD))
            ) {
                Text(if (isEnglish) "Continue as guest" else "ورود به‌عنوان میهمان")
            }
            Text(
                if (isEnglish) "Guest mode does not require email verification. Account features can be unlocked later by signing in." else "برای استفاده از حالت میهمان نیازی به تأیید ایمیل نیست؛ هر زمان خواستی از داخل برنامه وارد حسابت شو.",
                color = SupraGlass.Muted, fontSize = 11.sp
            )
            Row(horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                if (mode != "login") TextButton(onClick = { mode = "login"; message = ""; password = ""; confirmPassword = "" }) { Text(if (isEnglish) "Back to sign in" else "بازگشت به ورود") }
                else {
                    TextButton(onClick = { mode = "signup"; message = "" }) { Text(if (isEnglish) "Create account" else "ساخت حساب جدید") }
                    Text("•", color = SupraGlass.Muted)
                    TextButton(onClick = { mode = "recovery"; message = "" }) { Text(if (isEnglish) "Forgot password?" else "فراموشی رمز") }
                }
            }
        }
            }
        }
    }
}

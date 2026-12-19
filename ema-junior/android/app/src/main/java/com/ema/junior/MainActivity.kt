package com.ema.junior

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.AuthRepository
import kotlinx.coroutines.launch

private val Night = Color(0xFF101326)
private val Panel = Color(0xFF1A2038)
private val Teal = Color(0xFF68D6C8)
private val Gold = Color(0xFFFFD27A)
private val Soft = Color(0xFFB8C0D8)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val auth = AuthRepository(applicationContext)
        setContent { MaterialTheme(colorScheme = darkColorScheme(primary = Teal, secondary = Gold, background = Night, surface = Panel)) { JuniorApp(auth) } }
    }
}

@Composable
private fun JuniorApp(auth: AuthRepository) {
    var page by remember { mutableStateOf(if (auth.hasSession) "home" else "welcome") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF171D36), Night, Color(0xFF111827))))) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Spacer(Modifier.height(18.dp))
            BrandMark()
            Spacer(Modifier.height(26.dp))
            when (page) {
                "welcome" -> {
                    Text("دنیای کشف و یادگیری", color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(10.dp))
                    Text("یاد بگیر، تجربه کن، بساز و با خیال راحت رشد کن.", color = Soft, textAlign = TextAlign.Center, fontSize = 15.sp)
                    Spacer(Modifier.height(28.dp))
                    FeatureCard(Icons.Rounded.School, "یادگیری بازی‌وار", "درس‌ها و چالش‌های کوتاه برای کشف مهارت‌های تازه")
                    FeatureCard(Icons.Rounded.Explore, "مأموریت‌های واقعی", "فعالیت‌های امن در دنیای واقعی و طبیعت")
                    FeatureCard(Icons.Rounded.Star, "ستاره و نشان", "پاداش برای تلاش، خلاقیت و همکاری")
                    Spacer(Modifier.height(24.dp))
                    PrimaryButton("ورود با ایمیل") { page = "login" }
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(onClick = { page = "signup" }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp)) { Text("ساخت حساب جدید") }
                }
                "login", "signup", "recover" -> {
                    val title = when(page) { "login" -> "خوش برگشتی!"; "signup" -> "شروع ماجراجویی"; else -> "بازیابی رمز عبور" }
                    Text(title, color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text("ورود و ثبت‌نام با ایمیل", color = Soft)
                    Spacer(Modifier.height(26.dp))
                    OutlinedTextField(email, { email = it }, label = { Text("ایمیل") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp))
                    if (page != "recover") {
                        Spacer(Modifier.height(12.dp))
                        OutlinedTextField(password, { password = it }, label = { Text("رمز عبور") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp))
                    }
                    Spacer(Modifier.height(18.dp))
                    PrimaryButton(if (page == "login") "ورود" else if (page == "signup") "ساخت حساب" else "ارسال لینک بازیابی", enabled = !busy) {
                        if (email.isBlank() || (page != "recover" && password.length < 8)) notice = "ایمیل را وارد کن؛ رمز عبور باید حداقل ۸ نویسه باشد."
                        else {
                            busy = true; notice = ""
                            scope.launch {
                                val result = when(page) { "login" -> auth.signIn(email.trim(), password); "signup" -> auth.signUp(email.trim(), password); else -> auth.recover(email.trim()) }
                                busy = false; notice = result.message
                                if (result.ok && page == "login" && auth.hasSession) page = "home"
                                if (result.ok && page == "signup") page = "login"
                            }
                        }
                    }
                    if (busy) { Spacer(Modifier.height(12.dp)); CircularProgressIndicator(color = Teal) }
                    if (notice.isNotBlank()) { Spacer(Modifier.height(14.dp)); Text(notice, color = if (notice.contains("موفق") || notice.contains("ارسال")) Teal else Gold, textAlign = TextAlign.Center) }
                    TextButton(onClick = { page = when(page) { "login" -> "recover"; "signup" -> "login"; else -> "login" } }) { Text(if (page == "login") "رمز عبور را فراموش کرده‌ای؟" else "بازگشت به ورود") }
                    TextButton(onClick = { page = if (page == "signup") "login" else "signup" }) { Text(if (page == "signup") "قبلاً حساب داری؟ ورود" else "حساب نداری؟ ثبت‌نام") }
                    if (!auth.configured) Text("اتصال سرور در حال آماده‌سازی است؛ ورود واقعی پس از تنظیم امن کلید عمومی فعال می‌شود.", color = Soft, fontSize = 12.sp, textAlign = TextAlign.Center)
                }
                else -> {
                    Text("سلام! خوش اومدی 👋", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text("امروز دوست داری چی کشف کنی؟", color = Soft)
                    Spacer(Modifier.height(24.dp))
                    FeatureCard(Icons.Rounded.School, "آکادمی", "زبان، علوم، برنامه‌نویسی و هنر")
                    FeatureCard(Icons.Rounded.Explore, "مأموریت‌ها", "چالش‌های امن و واقعی")
                    FeatureCard(Icons.Rounded.Star, "جایزه‌ها", "پیشرفت و نشان‌های تو")
                    Spacer(Modifier.height(18.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Lock, null, tint = Teal, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text("حریم خصوصی و ایمنی در اولویت‌اند.", color = Soft, fontSize = 12.sp) }
                    Spacer(Modifier.height(20.dp))
                    OutlinedButton(onClick = { scope.launch { auth.signOut(); page = "welcome" } }) { Text("خروج از حساب") }
                }
            }
            Spacer(Modifier.height(26.dp))
            Text("EMA JUNIOR  •  نسخه آزمایشی ۰.۱", color = Color(0xFF77819F), fontSize = 11.sp)
        }
    }
}

@Composable
private fun BrandMark() {
    Box(Modifier.size(82.dp).background(Color(0xFF222B49), CircleShape), contentAlignment = Alignment.Center) {
        Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = Gold, modifier = Modifier.size(38.dp))
    }
    Spacer(Modifier.height(12.dp))
    Text("ایما", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
    Text("JUNIOR", color = Teal, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 3.sp)
}

@Composable
private fun FeatureCard(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, subtitle: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).background(Panel, RoundedCornerShape(20.dp)).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(46.dp).background(Color(0xFF293452), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) { Icon(icon, null, tint = if (title.contains("جایزه")) Gold else Teal, modifier = Modifier.size(24.dp)) }
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            Spacer(Modifier.height(3.dp))
            Text(subtitle, color = Soft, fontSize = 12.sp, lineHeight = 18.sp)
        }
    }
}

@Composable
private fun PrimaryButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    Button(onClick = onClick, enabled = enabled, modifier = Modifier.fillMaxWidth().height(54.dp), shape = RoundedCornerShape(16.dp), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF267E7C), contentColor = Color.White)) {
        Text(label, fontWeight = FontWeight.Bold, fontSize = 15.sp)
    }
}

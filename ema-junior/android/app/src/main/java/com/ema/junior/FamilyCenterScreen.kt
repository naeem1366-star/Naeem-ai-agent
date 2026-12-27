package com.ema.junior

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.FamilyVault
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val FamilyBg = Color(0xFF101820)
private val FamilyPanel = Color(0xE6212D37)
private val FamilyCyan = Color(0xFF65D8DE)
private val FamilyGold = Color(0xFFE9C276)
private val FamilyText = Color(0xFFF1F6F8)
private val FamilyMuted = Color(0xFFB3C1CA)

@Composable
fun FamilyCenterScreen(vault: FamilyVault, onBack: () -> Unit, onFinish: () -> Unit) {
    var stage by remember {
        mutableStateOf(when {
            !vault.consentAccepted -> "consent"
            !vault.hasParentPin -> "setup"
            else -> "unlock"
        })
    }
    var pin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var unlocked by remember { mutableStateOf(false) }
    var events by remember { mutableStateOf(vault.events()) }

    Column(
        Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = FamilyText) }
            Column(Modifier.weight(1f)) {
                Text("مرکز خانواده", color = FamilyText, fontSize = 23.sp, fontWeight = FontWeight.Black)
                Text("همراهی، امنیت و شناخت بهتر فرزند", color = FamilyMuted, fontSize = 11.sp)
            }
            Icon(Icons.Rounded.Lock, null, tint = FamilyCyan, modifier = Modifier.size(30.dp))
        }

        when {
            stage == "consent" -> {
                FamilyHero()
                FamilyCard {
                    Text("والد یا سرپرست گرامی", color = FamilyText, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
                    Text("ایما جونیور محیطی آموزشی و خلاقانه برای کودکان و نوجوانان است. پیش از فعال‌کردن دسترسی، لطفاً امکانات و شیوه نگهداری اطلاعات را بخوانید.", color = FamilyMuted, fontSize = 13.sp, lineHeight = 22.sp)
                    FamilyFeature(Icons.Rounded.SmartToy, "گفت‌وگو با نیک", "پرسش و پاسخ آموزشی، کشف موضوعات تازه و کمک به یادگیری.")
                    FamilyFeature(Icons.Rounded.School, "آموزش هوشمند", "زبان، علوم، فناوری و مهارت‌های دیجیتال.")
                    FamilyFeature(Icons.Rounded.SportsEsports, "بازی و بازی‌سازی", "سرگرمی هدفمند، طراحی بازی و تقویت خلاقیت.")
                    FamilyFeature(Icons.Rounded.Groups, "دوستان و جامعه", "تعامل اجتماعی با ابزارهای گزارش و مسدودسازی.")
                    FamilyFeature(Icons.Rounded.Psychology, "علایق و رشد", "نشانه‌های علایق، موضوعات مورد توجه و مهارت‌های در حال رشد.")
                    FamilyFeature(Icons.Rounded.HealthAndSafety, "امنیت خانواده", "ثبت محلیِ نشانه‌های پرسش‌های نگران‌کننده و گزارش‌های ایمنی.")
                }
                FamilyCard {
                    Text("حریم خصوصی اطلاعات فرزند شما", color = FamilyCyan, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("پرونده خانواده، رمز والد و برچسب‌های گزارش در فضای خصوصی و رمزگذاری‌شده همین گوشی ذخیره می‌شوند و به سرور ارسال نمی‌شوند. فقط نسخه و زمان ثبت رضایت برای کنترل دسترسی حساب در سرور نگهداری می‌شود؛ نه رمز والد، نه گزارش‌ها و نه متن کامل پرسش‌های کودک.", color = FamilyText, fontSize = 12.sp, lineHeight = 21.sp)
                    Text("نکته شفافیت: برای پاسخ‌گویی نیک، متن پرسشی که کودک ارسال می‌کند طبق عملکرد سرویس هوش مصنوعی به سرویس آنلاین متصل می‌شود. بنابراین نمی‌توان گفت همه داده‌های استفاده از برنامه هرگز از گوشی خارج نمی‌شوند.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 19.sp)
                    Text("گزارش‌های این گوشی با حذف برنامه یا پاک‌کردن داده‌های آن ممکن است از بین بروند. داخل پنل دکمه حذف گزارش وجود ندارد.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 19.sp)
                }
                FamilyCard {
                    Text("رضایت خانواده", color = FamilyText, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("آیا به‌عنوان والد یا سرپرست، با دسترسی فرزندتان به امکانات ایما جونیور و ثبت محلی گزارش‌های ایمنی و رشد موافقت می‌کنید؟", color = FamilyMuted, fontSize = 12.sp, lineHeight = 20.sp)
                    Button(
                        onClick = { vault.acceptFamilyConsent(); stage = "setup"; error = "" },
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF237D78), contentColor = Color.White)
                    ) { Icon(Icons.Rounded.CheckCircle, null); Spacer(Modifier.width(8.dp)); Text("موافقت دارم؛ ادامه", fontWeight = FontWeight.Bold) }
                    OutlinedButton(onClick = onBack, modifier = Modifier.fillMaxWidth().height(48.dp), shape = RoundedCornerShape(16.dp)) {
                        Text("موافقت ندارم؛ خروج")
                    }
                    Text("این تأیید، اظهار رضایت حضوری فردی است که گوشی را در اختیار دارد؛ هویت، سن یا نسبت خانوادگی با آن احراز نمی‌شود. در این نسخه اسکن تشخیص سن یا تشخیص والد با دوربین پیاده‌سازی نشده است؛ تشخیص چهره به‌تنهایی نمی‌تواند والدبودن را ثابت کند.", color = FamilyGold, fontSize = 10.sp, lineHeight = 17.sp)
                }
            }
            stage == "setup" -> {
                FamilyHero()
                FamilyCard {
                    Text("ساخت رمز اختصاصی والد", color = FamilyText, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                    Text("این رمز فقط برای خود شماست و برای ورود به مرکز خانواده استفاده می‌شود. آن را در اختیار فرزندتان قرار ندهید.", color = FamilyMuted, fontSize = 12.sp, lineHeight = 20.sp)
                    PinField("رمز ۶ رقمی والد", pin) { pin = it.filter(Char::isDigit).take(6); error = "" }
                    PinField("تکرار رمز", confirmPin) { confirmPin = it.filter(Char::isDigit).take(6); error = "" }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFFF9D91), fontSize = 11.sp)
                    Button(
                        onClick = {
                            if (pin.length != 6 || confirmPin.length != 6) error = "رمز باید دقیقاً ۶ رقم باشد."
                            else if (pin != confirmPin) error = "دو رمز یکسان نیستند."
                            else if (!vault.setParentPin(pin)) error = "ساخت رمز انجام نشد؛ دوباره تلاش کنید."
                            else { pin = ""; confirmPin = ""; unlocked = true; events = vault.events(); stage = "panel" }
                        },
                        enabled = pin.length == 6 && confirmPin.length == 6,
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(16.dp)
                    ) { Text("ثبت رمز و ورود به پنل") }
                }
                FamilyCard {
                    Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Key, tint = FamilyGold, contentDescription = null); Spacer(Modifier.width(8.dp)); Text("رمز محرمانه است", color = FamilyGold, fontWeight = FontWeight.Bold) }
                    Text("رمز را به کودک نگویید. گزارش‌های پنل فقط پس از واردکردن رمز نمایش داده می‌شوند. اگر رمز را فراموش کنید، بازیابی آن در این نسخه وجود ندارد.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 19.sp)
                }
            }
            stage == "unlock" && !unlocked -> {
                FamilyHero()
                FamilyCard {
                    Text("ورود والدین", color = FamilyText, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
                    Text("برای مشاهده پرونده و گزارش‌های اختصاصی، رمز محرمانه والد را وارد کنید.", color = FamilyMuted, fontSize = 12.sp)
                    PinField("رمز ۶ رقمی والد", pin) { pin = it.filter(Char::isDigit).take(6); error = "" }
                    if (error.isNotBlank()) Text(error, color = Color(0xFFFF9D91), fontSize = 11.sp)
                    Button(onClick = {
                        if (vault.verifyParentPin(pin)) { unlocked = true; events = vault.events(); stage = "panel"; error = "" }
                        else { pin = ""; error = "رمز صحیح نیست. دوباره تلاش کنید." }
                    }, enabled = pin.length == 6, modifier = Modifier.fillMaxWidth().height(50.dp)) { Text("ورود امن") }
                    Text("این رمز را در اختیار فرزندتان قرار ندهید.", color = FamilyGold, fontSize = 11.sp)
                }
            }
            stage == "panel" && unlocked -> {
                FamilyHero()
                val safety = (0 until events.length()).mapNotNull { events.optJSONObject(it) }.filter { it.optString("kind") == "safety" }.reversed()
                val interests = (0 until events.length()).mapNotNull { events.optJSONObject(it) }.filter { it.optString("kind") == "interest" }
                    .groupingBy { it.optString("category") }.eachCount().entries.sortedByDescending { it.value }
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    FamilyStat("گزارش ایمنی", safety.size.toString(), Icons.Rounded.WarningAmber, Modifier.weight(1f))
                    FamilyStat("علایق شناسایی‌شده", interests.size.toString(), Icons.Rounded.Psychology, Modifier.weight(1f))
                }
                FamilyCard {
                    Text("گزارش‌های ایمنی", color = FamilyText, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                    Text("فقط نشانه‌های متنی مشخص‌شده روی همین گوشی نمایش داده می‌شوند. این برچسب‌ها هشدار اولیه‌اند، نه اثبات رفتار یا تشخیص قطعی خطر.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 18.sp)
                    if (safety.isEmpty()) EmptyFamilyState("هنوز گزارشی ثبت نشده", "اگر پرسشی با نشانه‌های پرخطر شناسایی شود، خلاصه دسته‌بندی‌شده آن اینجا ثبت می‌شود.")
                    safety.take(30).forEach { event -> FamilyEventCard(event, true) }
                }
                FamilyCard {
                    Text("علایق و موضوعات مورد توجه", color = FamilyText, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                    Text("این موارد فقط از کلیدواژه‌های پرسش‌های ارسالی به نیک استخراج می‌شوند و علاقه قطعی یا استعدادسنجی علمی نیستند.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 18.sp)
                    if (interests.isEmpty()) EmptyFamilyState("هنوز الگوی مشخصی دیده نشده", "با گذشت زمان و پرسش‌های بیشتر، موضوعات پرتکرار اینجا نمایان می‌شوند.")
                    interests.forEach { entry ->
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                            Icon(Icons.Rounded.AutoAwesome, null, tint = FamilyCyan)
                            Spacer(Modifier.width(9.dp))
                            Text(entry.key, color = FamilyText, modifier = Modifier.weight(1f), fontSize = 12.sp)
                            Text("${entry.value} نشانه", color = FamilyGold, fontSize = 10.sp)
                        }
                    }
                }
                FamilyCard {
                    Text("حریم خصوصی و نگهداری", color = FamilyCyan, fontWeight = FontWeight.Bold)
                    Text("پرونده رمزگذاری‌شده و فقط روی همین گوشی است. گزارش‌ها در این پنل قابل حذف یا ویرایش نیستند؛ با این حال پاک‌کردن داده‌های برنامه یا حذف آن از گوشی می‌تواند اطلاعات محلی را از بین ببرد.", color = FamilyMuted, fontSize = 11.sp, lineHeight = 19.sp)
                    Text("برای خروج از پنل، دکمه قفل را بزنید. رمز والد را محرمانه نگه دارید.", color = FamilyGold, fontSize = 11.sp)
                    Button(onClick = onFinish, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(15.dp)) {
                        Icon(Icons.Rounded.RocketLaunch, null); Spacer(Modifier.width(8.dp)); Text("ثبت رضایت خانواده و ورود به ایما جونیور")
                    }
                    OutlinedButton(onClick = { unlocked = false; pin = ""; stage = "unlock" }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Rounded.Lock, null); Spacer(Modifier.width(7.dp)); Text("قفل‌کردن پنل خانواده") }
                }
            }
        }
    }
}

@Composable
private fun FamilyHero() {
    Box(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF1C4955), Color(0xFF293B55), Color(0xFF453B59))))
            .padding(18.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(46.dp).clip(CircleShape).background(Color(0x335FE0DD)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.FamilyRestroom, null, tint = FamilyCyan, modifier = Modifier.size(27.dp))
                }
                Spacer(Modifier.width(11.dp))
                Column {
                    Text("ایما جونیور", color = FamilyText, fontSize = 18.sp, fontWeight = FontWeight.Black)
                    Text("مرکز امنیت و رشد خانواده", color = FamilyCyan, fontSize = 11.sp)
                }
            }
            Text("همراه رشد فرزندتان باشید؛ با آگاهی، آرامش و احترام به حریم خصوصی.", color = FamilyText, fontSize = 13.sp, lineHeight = 21.sp)
        }
    }
}

@Composable
private fun FamilyCard(content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(21.dp))
            .background(FamilyPanel)
            .border(1.dp, Color(0x334F7B88), RoundedCornerShape(21.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(11.dp),
        content = content
    )
}

@Composable
private fun FamilyFeature(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, detail: String) {
    Row(verticalAlignment = Alignment.Top) {
        Icon(icon, null, tint = FamilyCyan, modifier = Modifier.size(23.dp))
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, color = FamilyText, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text(detail, color = FamilyMuted, fontSize = 11.sp, lineHeight = 18.sp)
        }
    }
}

@Composable
private fun PinField(label: String, value: String, onValue: (String) -> Unit) {
    OutlinedTextField(
        value = value, onValueChange = onValue, label = { Text(label) }, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        visualTransformation = PasswordVisualTransformation(),
        modifier = Modifier.fillMaxWidth(),
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = FamilyText, unfocusedTextColor = FamilyText,
            focusedBorderColor = FamilyCyan, unfocusedBorderColor = FamilyMuted,
            focusedLabelColor = FamilyCyan, unfocusedLabelColor = FamilyMuted
        )
    )
}

@Composable
private fun FamilyStat(label: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(FamilyPanel).padding(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, null, tint = FamilyCyan, modifier = Modifier.size(24.dp))
        Text(value, color = FamilyText, fontSize = 22.sp, fontWeight = FontWeight.Black)
        Text(label, color = FamilyMuted, fontSize = 10.sp)
    }
}

@Composable
private fun EmptyFamilyState(title: String, detail: String) {
    Column(Modifier.fillMaxWidth().padding(vertical = 9.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Icon(Icons.Rounded.Insights, null, tint = FamilyCyan, modifier = Modifier.size(27.dp))
        Text(title, color = FamilyText, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        Text(detail, color = FamilyMuted, fontSize = 10.sp, textAlign = TextAlign.Center, lineHeight = 17.sp)
    }
}

@Composable
private fun FamilyEventCard(event: JSONObject, safety: Boolean) {
    val time = runCatching {
        SimpleDateFormat("yyyy/MM/dd  HH:mm", Locale("fa")).format(Date(event.optLong("created_at")))
    }.getOrDefault("")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFF17232B)).padding(11.dp), verticalAlignment = Alignment.Top) {
        Icon(if (safety) Icons.Rounded.WarningAmber else Icons.Rounded.AutoAwesome, null, tint = if (safety) FamilyGold else FamilyCyan)
        Spacer(Modifier.width(9.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(event.optString("category"), color = FamilyText, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Text(event.optString("title"), color = FamilyMuted, fontSize = 10.sp, lineHeight = 16.sp)
            Text(time, color = FamilyGold, fontSize = 9.sp)
        }
    }
}

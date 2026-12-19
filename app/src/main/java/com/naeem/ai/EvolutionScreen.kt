package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

@Composable
fun EvolutionScreen(
    accessTokenProvider: suspend () -> String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    onRequestLogin: () -> Unit
) {
    val client = remember { EvolutionClient() }
    var entries by remember { mutableStateOf<List<EmaEvolutionEntry>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var token by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val gold = Color(0xFFD8B77A)
    val muted = Color(0xFFB9C5D5)
    suspend fun refresh() {
        loading = true; error = ""
        try { token = accessTokenProvider(); entries = client.load(token) }
        catch (failure: Exception) { error = failure.message ?: "گزارش تکامل بارگذاری نشد." }
        finally { loading = false }
    }
    LaunchedEffect(Unit) { refresh() }
    Column(Modifier.fillMaxSize().background(Color(0xFF081321)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text(if (isEnglish) "EMA Evolution" else "مغز تکامل ایما", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 21.sp)
                Text(if (isEnglish) "Daily intelligence & improvement journal" else "گزارش روزانه آموخته‌ها، کشفیات و بهبودها", color = muted, fontSize = 11.sp)
            }
            IconButton(onClick = { scope.launch { refresh() } }, enabled = !loading) { Icon(Icons.Default.Refresh, null, tint = gold) }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF172B40)), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = gold)
                    Spacer(Modifier.width(8.dp))
                    Text(if (isEnglish) "Evolution journal" else "دفتر تکامل روزانه", color = gold, fontWeight = FontWeight.Bold)
                }
                Text(
                    if (isEnglish) "The server now runs a daily research and diagnostics cycle independently of the app. Findings are recorded here; code changes must pass isolated tests and review before any release."
                    else "موتور روزانه روی سرور فعال است و مستقل از روشن بودن گوشی، منابع فنی و وضعیت مأموریت‌های ایما را بررسی می‌کند. یافته‌ها اینجا ثبت می‌شوند؛ هر تغییر کد ابتدا باید در محیط آزمایشی تست و بررسی شود و بدون تأیید وارد نسخه اصلی نمی‌شود.",
                    color = muted, fontSize = 12.sp, lineHeight = 19.sp
                )
            }
        }
        if (error.isNotBlank()) {
            Text(error, color = Color(0xFFFFA6A0), fontSize = 12.sp)
            if (token.isBlank()) OutlinedButton(onClick = onRequestLogin) { Text(if (isEnglish) "Sign in" else "ورود به حساب") }
        }
        Text(if (isEnglish) "Daily activity" else "فعالیت‌های ثبت‌شده", color = gold, fontWeight = FontWeight.Bold)
        if (loading && entries.isEmpty()) Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = gold) }
        else if (entries.isEmpty()) Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            Text(if (isEnglish) "No evolution entries yet" else "هنوز گزارشی ثبت نشده است؛ این دفتر پس از فعال‌سازی موتور و ثبت اولین فعالیت پر می‌شود.", color = muted, fontSize = 13.sp)
        } else LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(9.dp)) {
            items(entries, key = { it.id }) { entry ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF172B40)), shape = RoundedCornerShape(14.dp)) {
                    Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(entry.title, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                            val label = when (entry.type) {
                                "discovery" -> "کشف"; "learning" -> "یادگیری"; "improvement" -> "بهبود"
                                "action" -> "اقدام"; "idea" -> "ایده"; "warning" -> "هشدار"; "milestone" -> "دستاورد"; else -> entry.type
                            }
                            Surface(color = Color(0xFF263B51), shape = RoundedCornerShape(20.dp)) {
                                Text(label, color = gold, fontSize = 10.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                            }
                        }
                        Text(entry.summary, color = muted, fontSize = 12.sp, lineHeight = 18.sp)
                        if (entry.details.isNotBlank()) Text(entry.details, color = Color(0xFFD7E0EA), fontSize = 11.sp, lineHeight = 17.sp)
                        Text(
                            (if (entry.status == "verified") "تأییدشده" else if (entry.status == "rejected") "ردشده" else "نیازمند بررسی") + " · " + entry.date,
                            color = if (entry.status == "verified") Color(0xFF9ED8B0) else gold, fontSize = 10.sp
                        )
                    }
                }
            }
        }
    }
}

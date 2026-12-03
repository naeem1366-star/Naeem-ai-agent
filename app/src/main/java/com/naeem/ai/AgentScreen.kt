package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
fun AgentScreen(
    accessToken: String,
    accessTokenProvider: suspend () -> String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    onRequestLogin: () -> Unit
) {
    val client = remember { AgentClient() }
    var token by remember(accessToken) { mutableStateOf(accessToken) }
    var tasks by remember { mutableStateOf<List<EmaAgentTask>>(emptyList()) }
    var title by remember { mutableStateOf("") }
    var goal by remember { mutableStateOf("") }
    var supervised by remember { mutableStateOf(true) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var info by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val gold = Color(0xFFD8B77A)
    val muted = Color(0xFFB9C5D5)

    suspend fun refresh() {
        loading = true
        error = ""
        try {
            token = accessTokenProvider().ifBlank { token }
            tasks = client.loadTasks(token)
        } catch (failure: Exception) {
            error = failure.message ?: "بارگذاری وظایف ناموفق بود."
        } finally { loading = false }
    }

    LaunchedEffect(accessToken) {
        if (accessToken.isBlank()) error = "برای استفاده از ایجنت ابتدا وارد حساب شو."
        else refresh()
    }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF081321)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text(if (isEnglish) "EMA Agent" else "ایجنت هوشمند EMA", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Text(if (isEnglish) "Task workspace" else "ثبت و پیگیری مأموریت‌ها", color = muted, fontSize = 12.sp)
            }
            IconButton(onClick = { scope.launch { refresh() } }, enabled = !loading) {
                Icon(Icons.Default.Refresh, null, tint = gold)
            }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF172B40)), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(if (isEnglish) "Early access · Task intake" else "نسخهٔ اولیه · ثبت مأموریت", color = gold, fontWeight = FontWeight.Bold)
                Text(
                    if (isEnglish) "Tasks are securely saved to your account. Planning, tool execution and background automation are not enabled in this build yet."
                    else "مأموریت‌ها به‌صورت امن در حساب تو ثبت می‌شوند. برنامه‌ریزی هوشمند، اجرای ابزارها و انجام خودکار در پس‌زمینه هنوز در این نسخه فعال نشده‌اند.",
                    color = muted, fontSize = 12.sp
                )
            }
        }
        if (error.isNotBlank()) {
            Text(error, color = Color(0xFFFFA6A0), fontSize = 12.sp)
            if (accessToken.isBlank()) Button(onClick = onRequestLogin) { Text(if (isEnglish) "Sign in" else "ورود به حساب") }
        }
        if (info.isNotBlank()) Text(info, color = Color(0xFF9ED8B0), fontSize = 12.sp)
        OutlinedTextField(
            value = title, onValueChange = { title = it.take(180) },
            modifier = Modifier.fillMaxWidth(), singleLine = true,
            label = { Text(if (isEnglish) "Task title" else "عنوان مأموریت") }
        )
        OutlinedTextField(
            value = goal, onValueChange = { goal = it.take(8000) },
            modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 6,
            label = { Text(if (isEnglish) "What should EMA accomplish?" else "ایما دقیقاً چه کاری انجام دهد؟") }
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = supervised, onCheckedChange = { supervised = it })
            Text(if (isEnglish) "Supervised mode" else "حالت با نظارت من", color = Color.White, fontSize = 13.sp)
        }
        Button(
            onClick = {
                scope.launch {
                    loading = true; error = ""; info = ""
                    try {
                        token = accessTokenProvider().ifBlank { token }
                        val result = client.createTask(token, title, goal, supervised)
                        title = ""; goal = ""
                        info = if (isEnglish) "Task saved. Current engine stage: ${result.stage.ifBlank { "intake only" }}."
                            else "مأموریت ثبت شد. وضعیت موتور فعلی: فقط ثبت و صف‌بندی."
                        tasks = listOf(result.task) + tasks.filterNot { it.id == result.task.id }
                    } catch (failure: Exception) {
                        error = failure.message ?: "ثبت مأموریت ناموفق بود."
                    } finally { loading = false }
                }
            },
            enabled = !loading && title.trim().isNotEmpty() && goal.trim().isNotEmpty() && accessToken.isNotBlank(),
            modifier = Modifier.fillMaxWidth()
        ) {
            if (loading) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            else {
                Icon(Icons.Default.AutoAwesome, null)
                Spacer(Modifier.width(8.dp))
                Text(if (isEnglish) "Save task" else "ثبت مأموریت در ایجنت")
            }
        }
        Divider(color = Color(0xFF3A4B5E))
        Text(if (isEnglish) "Your tasks" else "مأموریت‌های من", color = gold, fontWeight = FontWeight.Bold)
        if (loading && tasks.isEmpty()) Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = gold)
        } else if (tasks.isEmpty()) {
            Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                Text(if (isEnglish) "No tasks yet" else "هنوز مأموریتی ثبت نکرده‌ای.", color = muted)
            }
        } else {
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(tasks, key = { it.id }) { task ->
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF172B40)), shape = RoundedCornerShape(14.dp)) {
                        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(task.title, color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(task.goal, color = muted, fontSize = 12.sp, maxLines = 3)
                            Text(
                                (if (isEnglish) "Status: " else "وضعیت: ") + task.status + " · " +
                                    (if (task.autonomyMode == "supervised") (if (isEnglish) "Supervised" else "با نظارت") else (if (isEnglish) "Autonomous requested" else "درخواست خودکار")),
                                color = gold, fontSize = 11.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

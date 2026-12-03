package com.naeem.ai

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

@Composable
fun SupportScreen(
    gatewayUrl: String,
    accessToken: String,
    accessTokenProvider: suspend () -> String,
    isEnglish: Boolean,
    onClose: () -> Unit,
    onRequestLogin: () -> Unit
) {
    val client = remember(gatewayUrl) { SupportClient(gatewayUrl) }
    var token by remember(accessToken) { mutableStateOf(accessToken) }
    var tickets by remember { mutableStateOf<List<EmaSupportTicket>>(emptyList()) }
    var selected by remember { mutableStateOf<EmaSupportTicket?>(null) }
    var thread by remember { mutableStateOf<EmaSupportThread?>(null) }
    var isAdmin by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var showNew by remember { mutableStateOf(false) }
    var subject by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("general") }
    var draft by remember { mutableStateOf("") }
    var reply by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val panel = Color(0xFF14263B)
    val muted = Color(0xFFB9C5D5)
    val gold = Color(0xFFD8B77A)

    suspend fun refreshTickets() {
        loading = true
        error = ""
        try {
            token = accessTokenProvider().ifBlank { token }
            try {
                tickets = client.loadTickets(token, true)
                isAdmin = true
            } catch (_: Exception) {
                tickets = client.loadTickets(token, false)
                isAdmin = false
            }
        } catch (failure: Exception) {
            error = failure.message ?: "بارگذاری تیکت‌ها ناموفق بود."
        } finally { loading = false }
    }

    LaunchedEffect(accessToken) {
        if (accessToken.isBlank()) error = "برای ثبت و پیگیری تیکت، ابتدا وارد حساب کاربری شو."
        else refreshTickets()
    }

    suspend fun openTicket(item: EmaSupportTicket) {
        loading = true
        error = ""
        try {
            val freshToken = accessTokenProvider().ifBlank { token }
            token = freshToken
            thread = client.loadThread(freshToken, item.id)
            selected = item
            showNew = false
        } catch (failure: Exception) {
            error = failure.message ?: "بازکردن تیکت ناموفق بود."
        } finally { loading = false }
    }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF081321)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = {
                if (selected != null || showNew) { selected = null; thread = null; showNew = false; scope.launch { refreshTickets() } }
                else onClose()
            }) { Icon(Icons.Default.ArrowBack, contentDescription = "بازگشت", tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text(if (isEnglish) "EMA Support" else "پشتیبانی EMA", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Text(if (isAdmin) (if (isEnglish) "Administrator · all tickets" else "پنل مدیریت · همه تیکت‌ها") else (if (isEnglish) "Your support requests" else "تیکت‌ها و پاسخ‌های پشتیبانی"), color = muted, fontSize = 12.sp)
            }
            if (selected == null && !showNew && accessToken.isNotBlank()) {
                IconButton(onClick = { showNew = true; error = "" }) {
                    Icon(Icons.Default.Add, contentDescription = "تیکت جدید", tint = gold)
                }
            }
        }

        if (error.isNotBlank()) {
            Text(error, color = Color(0xFFFFA6A0), style = MaterialTheme.typography.bodySmall)
            if (accessToken.isBlank()) Button(onClick = onRequestLogin) { Text(if (isEnglish) "Sign in" else "ورود به حساب") }
        }

        when {
            loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = gold)
            }
            showNew -> {
                Text(if (isEnglish) "New support ticket" else "ثبت تیکت جدید", color = gold, fontWeight = FontWeight.Bold)
                OutlinedTextField(subject, { subject = it }, Modifier.fillMaxWidth(), label = { Text(if (isEnglish) "Subject" else "موضوع تیکت") }, singleLine = true)
                Text(if (isEnglish) "Category" else "دسته‌بندی", color = muted)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("general" to "عمومی", "account" to "حساب", "billing" to "مالی", "technical" to "فنی", "bug" to "گزارش خطا").take(3).forEach { (key, label) ->
                        FilterChip(selected = category == key, onClick = { category = key }, label = { Text(label) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("technical" to "فنی", "bug" to "گزارش خطا", "suggestion" to "پیشنهاد").forEach { (key, label) ->
                        FilterChip(selected = category == key, onClick = { category = key }, label = { Text(label) })
                    }
                }
                OutlinedTextField(draft, { draft = it }, Modifier.fillMaxWidth().weight(1f), label = { Text(if (isEnglish) "Describe your request" else "متن پیام") }, minLines = 5)
                Button(
                    onClick = { scope.launch {
                        loading = true
                        try {
                            val freshToken = accessTokenProvider().ifBlank { token }
                            client.createTicket(freshToken, subject.trim(), category, draft.trim())
                            subject = ""; draft = ""; showNew = false
                            refreshTickets()
                        } catch (failure: Exception) { error = failure.message ?: "ثبت تیکت ناموفق بود." }
                        finally { loading = false }
                    } },
                    enabled = subject.trim().length >= 3 && draft.isNotBlank(),
                    modifier = Modifier.fillMaxWidth()
                ) { Text(if (isEnglish) "Submit ticket" else "ثبت تیکت") }
            }
            selected != null && thread != null -> {
                val current = thread!!
                Text(current.ticket.subject, color = Color.White, fontWeight = FontWeight.Bold)
                Text("شماره تیکت: " + current.ticket.id.take(8) + "  ·  وضعیت: " + statusLabel(current.ticket.status), color = muted, fontSize = 12.sp)
                if (isAdmin) {
                    Text("ثبت‌کننده: " + current.ticket.displayName.ifBlank { current.ticket.email.ifBlank { "کاربر " + current.ticket.userId.take(8) } } +
                        "  ·  " + current.ticket.email + "  ·  " + current.ticket.phone +
                        "  ·  شناسه: " + current.ticket.userId.take(8),
                        color = Color(0xFFB7D2FF), fontSize = 12.sp)
                }
                LazyColumn(Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(current.messages) { message ->
                        val fromSupport = message.senderRole == "support"
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = if (fromSupport) Arrangement.Start else Arrangement.End
                        ) {
                            Card(
                                Modifier.fillMaxWidth(0.94f),
                                colors = CardDefaults.cardColors(containerColor = if (fromSupport) Color(0xFF1E3851) else Color(0xFF263447)),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    Text(if (fromSupport) "پشتیبانی EMA" else "کاربر", color = gold, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                    Text(message.body, color = Color.White)
                                    Text(message.createdAt.take(16).replace("T", " "), color = muted, fontSize = 10.sp)
                                }
                            }
                        }
                    }
                }
                OutlinedTextField(reply, { reply = it }, Modifier.fillMaxWidth(), label = { Text(if (isAdmin) "پاسخ به کاربر" else "پیام جدید") }, minLines = 2)
                Button(onClick = { scope.launch {
                    loading = true
                    try {
                        val freshToken = accessTokenProvider().ifBlank { token }
                        client.sendMessage(freshToken, current.ticket.id, reply.trim())
                        reply = ""
                        thread = client.loadThread(freshToken, current.ticket.id)
                        refreshTickets()
                        selected = thread?.ticket
                    } catch (failure: Exception) { error = failure.message ?: "ارسال پیام ناموفق بود." }
                    finally { loading = false }
                } }, enabled = reply.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                    Text(if (isAdmin) "ارسال پاسخ پشتیبانی" else "ارسال پیام")
                }
            }
            else -> {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(if (isEnglish) "Tickets" else "درخواست‌های پشتیبانی", color = gold, fontWeight = FontWeight.Bold)
                    Text(tickets.size.toString() + " مورد", color = muted, fontSize = 12.sp)
                }
                if (tickets.isEmpty()) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Default.SupportAgent, contentDescription = null, tint = gold, modifier = Modifier.size(42.dp))
                            Text(if (isEnglish) "No tickets yet" else "هنوز تیکتی ثبت نشده است.", color = muted)
                            if (accessToken.isNotBlank()) OutlinedButton(onClick = { showNew = true }) { Text("ثبت اولین تیکت") }
                        }
                    }
                } else {
                    LazyColumn(Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        items(tickets) { item ->
                            Card(
                                Modifier.fillMaxWidth().clickable { scope.launch { openTicket(item) } },
                                colors = CardDefaults.cardColors(containerColor = panel),
                                shape = RoundedCornerShape(16.dp)
                            ) {
                                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Text(item.subject, color = Color.White, fontWeight = FontWeight.Bold)
                                    Text("تیکت " + item.id.take(8) + " · " + statusLabel(item.status), color = gold, fontSize = 12.sp)
                                    if (isAdmin) {
                                        Text("ثبت‌کننده: " + item.displayName.ifBlank { item.email.ifBlank { "کاربر " + item.userId.take(8) } }, color = muted, fontSize = 12.sp)
                                        Text(item.email + "  ·  " + item.phone + "  ·  شناسه: " + item.userId.take(8), color = muted, fontSize = 11.sp)
                                    }
                                    Text(item.updatedAt.take(16).replace("T", " "), color = muted, fontSize = 10.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun statusLabel(status: String): String = when (status) {
    "open" -> "باز"
    "in_progress" -> "در حال بررسی"
    "answered" -> "پاسخ داده شد"
    "closed" -> "بسته"
    else -> status
}

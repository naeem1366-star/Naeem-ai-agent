package com.ema.junior

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun JuniorChatScreen(
    messages: List<MentorMessage>,
    busy: Boolean,
    error: String?,
    onSend: (String) -> Unit,
    onRetry: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    Column(
        Modifier.fillMaxWidth().heightIn(min = 390.dp, max = 620.dp).imePadding().padding(horizontal = 12.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Column(Modifier.fillMaxWidth()) {
            Text("چت ایما", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
            Text("گفت‌وگوی مستقل با هوش مصنوعی ایما.",
                color = Color(0xFFB8C5CF), fontSize = 12.sp)
        }
        Surface(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            color = Color(0xCC171D23), shape = RoundedCornerShape(22.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x334A9DFF))
        ) {
            if (messages.isEmpty()) {
                Box(Modifier.fillMaxSize().padding(20.dp), contentAlignment = Alignment.Center) {
                    Text("سلام! اینجا می‌تونی مستقیم با هوش مصنوعی ایما صحبت کنی.", color = Color(0xFFDCE6ED), fontSize = 14.sp)
                }
            } else {
                LazyColumn(
                    Modifier.fillMaxSize().padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    reverseLayout = false
                ) {
                    itemsIndexed(messages) { _, message ->
                        val user = message.role == "user"
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = if (user) Arrangement.End else Arrangement.Start) {
                            Surface(
                                color = if (user) Color(0xFF245B91) else Color(0xFF29343D),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier.widthIn(max = 300.dp)
                            ) {
                                Text(message.text, color = Color.White, fontSize = 13.sp, lineHeight = 19.sp,
                                    modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp))
                            }
                        }
                    }
                    if (busy) item {
                        Text("ایما داره فکر می‌کنه…", color = Color(0xFF9FCBFF), fontSize = 12.sp)
                    }
                }
            }
        }
        if (!error.isNullOrBlank()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(error, color = Color(0xFFFFC078), fontSize = 11.sp, modifier = Modifier.weight(1f))
                TextButton(onClick = onRetry) { Text("تلاش دوباره") }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            OutlinedTextField(
                value = draft, onValueChange = { if (it.length <= 1200) draft = it },
                modifier = Modifier.weight(1f), placeholder = { Text("پیامت رو برای ایما بنویس…") },
                shape = RoundedCornerShape(20.dp), minLines = 1, maxLines = 3, enabled = !busy
            )
            IconButton(
                onClick = { val q = draft.trim(); if (q.isNotEmpty() && !busy) { draft = ""; onSend(q) } },
                enabled = draft.isNotBlank() && !busy,
                modifier = Modifier.size(48.dp).clip(CircleShape).background(Color(0xFF347FCB))
            ) { Icon(Icons.Rounded.Send, contentDescription = "ارسال", tint = Color.White) }
        }
    }
}

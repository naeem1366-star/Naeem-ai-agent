package com.ema.junior

import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Wallet
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ema.junior.data.JuniorApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

@Composable
fun JuniorWalletScreen(api: JuniorApi, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var balance by remember { mutableLongStateOf(0L) }
    var instructions by remember { mutableStateOf("") }
    var orders by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var working by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var selectedOrderId by remember { mutableStateOf("") }

    suspend fun refresh() {
        loading = true
        val result = api.walletAction("balance")
        loading = false
        if (result.data != null) {
            balance = result.data.optLong("balance_credits").coerceAtLeast(0)
            instructions = result.data.optString("payment_instructions")
            val rows = result.data.optJSONArray("orders") ?: JSONArray()
            orders = (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
            error = ""
        } else error = result.error ?: "دریافت کیف پول انجام نشد."
    }

    LaunchedEffect(Unit) { refresh() }

    val receiptPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null && selectedOrderId.isNotBlank()) {
            scope.launch {
                working = true
                error = ""
                try {
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: throw IllegalStateException("خواندن تصویر رسید انجام نشد.")
                    }
                    if (bytes.size > 5 * 1024 * 1024) throw IllegalStateException("حجم تصویر رسید باید کمتر از ۵ مگابایت باشد.")
                    val mime = context.contentResolver.getType(uri) ?: "image/jpeg"
                    if (mime !in setOf("image/jpeg", "image/png", "image/webp")) {
                        throw IllegalStateException("فقط تصویر JPG، PNG یا WEBP پذیرفته می‌شود.")
                    }
                    val result = api.walletAction(
                        "submit_receipt",
                        JSONObject()
                            .put("order_id", selectedOrderId)
                            .put("mime_type", mime)
                            .put("image_base64", Base64.encodeToString(bytes, Base64.NO_WRAP))
                    )
                    if (result.data != null) {
                        notice = "رسید ارسال شد؛ پس از بررسی مدیر، کردیت به کیف پول اضافه می‌شود."
                        selectedOrderId = ""
                        refresh()
                    } else error = result.error ?: "ارسال رسید انجام نشد."
                } catch (e: Exception) {
                    error = e.message ?: "ارسال رسید انجام نشد."
                } finally { working = false }
            }
        }
    }

    val number = NumberFormat.getNumberInstance(Locale.US)
    Column(
        Modifier.fillMaxSize().background(Color(0xFF0B0E12)).verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, null, tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("کیف پول ایما جونیور", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black)
                Text("اعتبار ساخت و اصلاح بازی‌ها", color = Color(0xFFA5B2BC), fontSize = 11.sp)
            }
            IconButton(onClick = { scope.launch { refresh() } }, enabled = !loading) {
                Icon(Icons.Rounded.Refresh, null, tint = Color(0xFF4A9DFF))
            }
        }

        Surface(color = Color(0xFF1A2C40), shape = RoundedCornerShape(20.dp)) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.AccountBalanceWallet, null, tint = Color(0xFFE8B95D), modifier = Modifier.size(34.dp))
                Spacer(Modifier.width(13.dp))
                Column(Modifier.weight(1f)) {
                    Text("موجودی کردیت", color = Color(0xFFA5B2BC), fontSize = 11.sp)
                    Text(number.format(balance), color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.Black)
                    Text("۳۰۰ کردیت هدیه شروع حساب · هر بازی ۷۰ کردیت · هر اصلاح ۳۰ کردیت", color = Color(0xFFE8B95D), fontSize = 10.sp)
                }
            }
        }

        Text("بسته‌های شارژ", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
        Text("پس از ثبت سفارش، مبلغ را به حساب زیر واریز کن و تصویر رسید را ارسال کن.", color = Color(0xFFA5B2BC), fontSize = 11.sp)
        if (instructions.isNotBlank()) {
            Surface(color = Color(0xFF20272E), shape = RoundedCornerShape(16.dp)) {
                Text(instructions, color = Color(0xFFE7EEF2), fontSize = 12.sp, lineHeight = 20.sp, modifier = Modifier.fillMaxWidth().padding(14.dp))
            }
        } else {
            Surface(color = Color(0xFF3B3020), shape = RoundedCornerShape(14.dp)) {
                Text("اطلاعات واریز هنوز توسط مدیریت ثبت نشده است. لطفاً بعداً دوباره بررسی کن.", color = Color(0xFFFFD18A), fontSize = 11.sp, modifier = Modifier.padding(12.dp))
            }
        }

        listOf(500000L to 500L, 1000000L to 1000L).forEach { (amount, credits) ->
            Surface(color = Color(0xFF1A2026), shape = RoundedCornerShape(17.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF34414A))) {
                Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(number.format(amount) + " تومان", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text(number.format(credits) + " کردیت", color = Color(0xFF4A9DFF), fontSize = 12.sp)
                    }
                    Button(
                        enabled = !working && instructions.isNotBlank(),
                        onClick = {
                            scope.launch {
                                working = true; error = ""; notice = ""
                                val result = api.walletAction("create_order", JSONObject().put("amount_toman", amount))
                                working = false
                                if (result.data != null) {
                                    selectedOrderId = result.data.optJSONObject("order")?.optString("id").orEmpty()
                                    notice = "سفارش ثبت شد. پس از واریز، تصویر رسید را در سوابق سفارش بارگذاری کن."
                                    refresh()
                                } else error = result.error ?: "ثبت سفارش انجام نشد."
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B70C9))
                    ) { Text("ثبت سفارش") }
                }
            }
        }

        Text("سوابق سفارش‌ها", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
        if (loading) CircularProgressIndicator(color = Color(0xFF4A9DFF), modifier = Modifier.align(Alignment.CenterHorizontally))
        if (orders.isEmpty() && !loading) Text("هنوز سفارشی ثبت نکرده‌ای.", color = Color(0xFFA5B2BC), fontSize = 11.sp)
        orders.forEach { order ->
            val id = order.optString("id")
            val status = order.optString("status")
            Surface(color = Color(0xFF1A2026), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Text(number.format(order.optLong("amount_toman")) + " تومان · " + number.format(order.optLong("credits")) + " کردیت", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("وضعیت: " + when(status) { "pending" -> "در انتظار بررسی"; "approved" -> "تأیید و شارژ شد"; "rejected" -> "رد شد"; else -> status }, color = when(status) { "approved" -> Color(0xFF9BE7C4); "rejected" -> Color(0xFFFF8B80); else -> Color(0xFFFFD18A) }, fontSize = 11.sp)
                    if (order.optString("rejection_reason").isNotBlank()) Text("دلیل رد: " + order.optString("rejection_reason"), color = Color(0xFFFFB2A8), fontSize = 10.sp)
                    if (status == "pending" && order.optString("receipt_submitted_at").isBlank()) {
                        OutlinedButton(
                            onClick = { selectedOrderId = id; receiptPicker.launch("image/*") },
                            enabled = !working,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Rounded.CloudUpload, null)
                            Spacer(Modifier.width(7.dp))
                            Text(if (working && selectedOrderId == id) "در حال ارسال…" else "بارگذاری تصویر رسید")
                        }
                    }
                }
            }
        }
        if (notice.isNotBlank()) Text(notice, color = Color(0xFF9BE7C4), fontSize = 11.sp, lineHeight = 18.sp)
        if (error.isNotBlank()) Text(error, color = Color(0xFFFFB2A8), fontSize = 11.sp, lineHeight = 18.sp)
        Spacer(Modifier.height(20.dp))
    }
}

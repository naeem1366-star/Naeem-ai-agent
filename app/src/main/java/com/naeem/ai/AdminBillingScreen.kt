package com.naeem.ai

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

@Composable
fun AdminBillingScreen(client: BillingClient, accessToken: String, isEnglish: Boolean, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    val socialClient = remember { EmaSocialClient() }
    val juniorBillingClient = remember { JuniorAdminBillingClient() }
    var juniorOrders by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var juniorError by remember { mutableStateOf("") }
    var juniorWorking by remember { mutableStateOf("") }
    var juniorPaymentInstructions by remember { mutableStateOf("") }
    var juniorSettingsSaving by remember { mutableStateOf(false) }
    var juniorRejectId by remember { mutableStateOf("") }
    var juniorRejectReason by remember { mutableStateOf("") }
    var socialControl by remember { mutableStateOf<EmaSocialControl?>(null) }
    var socialMessage by remember { mutableStateOf("این بخش موقتاً توسط مدیریت غیرفعال شده است.") }
    var dashboard by remember { mutableStateOf<BillingAdminDashboard?>(null) }
    var loading by remember { mutableStateOf(true) }
    var working by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf("") }
    var section by remember { mutableStateOf("overview") }
    var userSearch by remember { mutableStateOf("") }
    var expandedUserId by remember { mutableStateOf("") }
    var previewOrderId by remember { mutableStateOf("") }
    var previewImage by remember { mutableStateOf<Bitmap?>(null) }
    var previewLoading by remember { mutableStateOf(false) }
    var previewError by remember { mutableStateOf("") }
    var paymentInstructions by remember { mutableStateOf("") }
    var creditsPerTomanText by remember { mutableStateOf("0.5") }
    var paymentSaving by remember { mutableStateOf(false) }
    var grantUserId by remember { mutableStateOf("") }
    var grantAmountText by remember { mutableStateOf("") }
    var grantReason by remember { mutableStateOf("") }
    var grantSaving by remember { mutableStateOf(false) }
    var rejectOrderId by remember { mutableStateOf("") }
    var rejectionReason by remember { mutableStateOf("") }
    var deleteOrderId by remember { mutableStateOf("") }
    val accent = Color(0xFF8CC4FF)
    val panel = Color(0xFF10243B)
    val muted = Color(0xFFB9C8D9)
    fun money(value: Long) = NumberFormat.getNumberInstance(Locale.US).format(value) + if (isEnglish) " toman" else " تومان"
    fun refresh() {
        scope.launch {
            loading = true
            error = ""
            try {
                dashboard = client.adminDashboard(accessToken)
                runCatching { client.adminPaymentSettings(accessToken) }.getOrNull()?.let { settings ->
                    paymentInstructions = settings.instructions
                    creditsPerTomanText = settings.creditsPerToman.toString()
                }
                runCatching {
                    juniorOrders = juniorBillingClient.list(accessToken)
                    juniorPaymentInstructions = juniorBillingClient.paymentInstructions(accessToken)
                    juniorError = ""
                }
                    .onFailure { juniorError = it.message ?: "دریافت پرداخت‌های ایما جونیور ناموفق بود." }
                socialControl = runCatching { socialClient.adminControl(accessToken) }.getOrNull()
                socialControl?.maintenanceMessage?.takeIf { it.isNotBlank() }?.let { socialMessage = it }
            }
            catch (e: Exception) { error = e.message ?: if (isEnglish) "Could not load admin dashboard." else "دریافت اطلاعات پنل مدیریت ناموفق بود." }
            finally { loading = false }
        }
    }
    LaunchedEffect(accessToken) { refresh() }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, null, tint = accent) }
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                Text(if (isEnglish) "EMA OWNER CONSOLE" else "مرکز مدیریت ایما", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text(if (isEnglish) "Private owner workspace" else "پنل اختصاصی مالک مجموعه", color = accent, style = MaterialTheme.typography.bodySmall)
            }
            IconButton(onClick = { refresh() }, enabled = !loading) { Icon(Icons.Default.Refresh, null, tint = accent) }
        }

        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            val tabs = listOf(
                "overview" to if (isEnglish) "Overview" else "نمای کلی",
                "payments" to if (isEnglish) "Payments" else "پرداخت‌ها",
                "payment_settings" to if (isEnglish) "Payment setup" else "اطلاعات واریز",
                "users" to if (isEnglish) "Users" else "کاربران",
                "subscriptions" to if (isEnglish) "Subscriptions" else "اشتراک‌ها",
                "costs" to if (isEnglish) "AI costs" else "هزینه هوش مصنوعی",
                "audit" to if (isEnglish) "Activity log" else "گزارش فعالیت",
                "social" to if (isEnglish) "EMA Social" else "شبکه اجتماعی",
                "junior_payments" to if (isEnglish) "Junior payments" else "پرداخت‌های جونیور"
            )
            tabs.forEach { (key, label) ->
                FilterChip(selected = section == key, onClick = { section = key }, label = { Text(label) })
            }
        }

        if (loading && dashboard == null) {
            Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = accent) }
        }
        dashboard?.let { data ->
            val s = data.summary
            when (section) {
                "payment_settings" -> {
                    Text(if (isEnglish) "Manual bank transfer details" else "اطلاعات کارت یا حساب مقصد", color = Color.White, fontWeight = FontWeight.Bold)
                    Text(
                        if (isEnglish) "Enter the destination account details and payment instructions shown to every user before they submit a receipt." else "شماره کارت یا شبا، نام صاحب حساب، نام بانک و توضیح کوتاه پرداخت را اینجا وارد کن. همین متن در بخش خرید اشتراک برای همه کاربران نمایش داده می‌شود.",
                        color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End
                    )
                    OutlinedTextField(
                        value = paymentInstructions,
                        onValueChange = { paymentInstructions = it.take(1500) },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 5,
                        maxLines = 9,
                        label = { Text(if (isEnglish) "Card / IBAN / account holder / instructions" else "اطلاعات واریز و راهنمای پرداخت") },
                        placeholder = { Text(if (isEnglish) "Bank: ...\nCard number: ...\nAccount holder: ...\nAfter transfer, upload the receipt in EMA." else "بانک: ...\nشماره کارت یا شبا: ...\nبه نام: ...\nپس از واریز، تصویر رسید را در همین صفحه ارسال کنید.") },
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted, focusedLabelColor = accent, unfocusedLabelColor = muted)
                    )
                    OutlinedTextField(
                        value = creditsPerTomanText,
                        onValueChange = { value -> creditsPerTomanText = value.filter { it.isDigit() || it == '.' }.take(16) },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text(if (isEnglish) "EMA credits per toman" else "تعداد کردیت EMA به‌ازای هر تومان") },
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted)
                    )
                    Text(
                        if (isEnglish) "This rate controls the credits granted after payment approval. Example: 0.5 means 500,000 credits for a 1,000,000 toman payment; 1.0 means 1,000,000 credits. Confirm the actual Gisoo credit conversion before changing it." else "این نرخ تعداد کردیت پس از تأیید پرداخت را تعیین می‌کند. مثال: نرخ ۰٫۵ یعنی پرداخت یک میلیون تومان، ۵۰۰ هزار کردیت می‌دهد؛ نرخ ۱ یعنی یک میلیون کردیت. قبل از تغییر، نرخ واقعی تبدیل شارژ در گیسو را بررسی کن.",
                        color = Color(0xFFFFD18A), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                paymentSaving = true
                                error = ""
                                try {
                                    client.savePaymentInstructions(accessToken, paymentInstructions, creditsPerTomanText.toDouble())
                                    notice = if (isEnglish) "Payment instructions and EMA credit conversion rate saved." else "اطلاعات واریز و نرخ تبدیل کردیت EMA ذخیره شد."
                                } catch (e: Exception) {
                                    error = e.message ?: "ذخیره اطلاعات واریز ناموفق بود."
                                } finally { paymentSaving = false }
                            }
                        },
                        enabled = !paymentSaving && paymentInstructions.trim().length >= 10 && (creditsPerTomanText.toDoubleOrNull() ?: 0.0) > 0.0,
                        modifier = Modifier.fillMaxWidth()
                    ) { Text(if (paymentSaving) "…" else if (isEnglish) "Save payment details" else "ذخیره اطلاعات واریز") }
                    Text(if (isEnglish) "Keep this information current. EMA does not verify the bank transfer automatically; the owner checks the receipt and approves it manually." else "اطلاعات کارت را دقیق وارد کن. ایما واریز را خودکار تشخیص نمی‌دهد؛ شما رسید را با گردش حساب تطبیق می‌دهی و بعد دکمه تأیید را می‌زنی.", color = Color(0xFFFFD18A), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                }
                "junior_payments" -> {
                    Text(if (isEnglish) "EMA Junior payment requests" else "درخواست‌های پرداخت ایما جونیور", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("اطلاعات واریز که در کیف پول ایما جونیور به کاربران نمایش داده می‌شود", color = muted, style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(
                        value = juniorPaymentInstructions,
                        onValueChange = { juniorPaymentInstructions = it.take(1500) },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        label = { Text("شماره کارت / شبا / نام صاحب حساب و راهنمای پرداخت") },
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted)
                    )
                    Button(
                        enabled = !juniorSettingsSaving && juniorPaymentInstructions.trim().length >= 10,
                        onClick = {
                            scope.launch {
                                juniorSettingsSaving = true
                                try {
                                    juniorBillingClient.savePaymentInstructions(accessToken, juniorPaymentInstructions)
                                    notice = "اطلاعات واریز ایما جونیور ذخیره شد."
                                } catch (e: Exception) { error = e.message ?: "ذخیره اطلاعات واریز جونیور ناموفق بود." }
                                finally { juniorSettingsSaving = false }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text(if (juniorSettingsSaving) "…" else "ذخیره اطلاعات واریز جونیور") }
                    Text(
                        if (isEnglish) "Fixed packages: 500,000 toman = 500 credits · 1,000,000 toman = 1,000 credits. Credits are added only after approval."
                        else "بسته‌های ثابت: ۵۰۰ هزار تومان = ۵۰۰ کردیت · یک میلیون تومان = ۱۰۰۰ کردیت. اعتبار فقط پس از تأیید رسید اضافه می‌شود.",
                        color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End
                    )
                    if (juniorError.isNotBlank()) Text(juniorError, color = Color(0xFFFFB2A8), style = MaterialTheme.typography.bodySmall)
                    if (juniorOrders.isEmpty() && juniorError.isBlank()) {
                        Text(if (isEnglish) "No Junior payment orders yet." else "هنوز درخواست پرداختی برای ایما جونیور ثبت نشده است.", color = muted)
                    }
                    juniorOrders.forEach { order ->
                        val profile = order.optJSONObject("profiles") ?: JSONObject()
                        val orderId = order.optString("id")
                        val status = order.optString("status")
                        val receiptUrl = order.optString("receipt_url")
                        AdminInfoCard(panel) {
                            Text(profile.optString("display_name").ifBlank { profile.optString("handle").ifBlank { order.optString("user_id") } }, color = Color.White, fontWeight = FontWeight.Bold)
                            Text(money(order.optLong("amount_toman")) + " · " + order.optLong("credits") + " کردیت", color = accent, fontWeight = FontWeight.Bold)
                            Text("وضعیت: " + when(status) { "pending" -> "در انتظار بررسی"; "approved" -> "تأییدشده"; "rejected" -> "ردشده"; else -> status }, color = if(status == "approved") Color(0xFF9BE7C4) else if(status == "rejected") Color(0xFFFF8B80) else Color(0xFFFFD18A))
                            Text("شناسه: " + orderId, color = muted, style = MaterialTheme.typography.labelSmall)
                            Text("تاریخ: " + order.optString("created_at").take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.labelSmall)
                            if (order.optString("rejection_reason").isNotBlank()) Text("دلیل رد: " + order.optString("rejection_reason"), color = Color(0xFFFFB2A8))
                            if (receiptUrl.isNotBlank()) {
                                OutlinedButton(
                                    onClick = {
                                        previewLoading = true; previewImage = null; previewError = ""; previewOrderId = "junior:" + orderId
                                        scope.launch {
                                            runCatching { juniorBillingClient.downloadReceipt(receiptUrl) }
                                                .onSuccess { previewImage = it }
                                                .onFailure { previewError = it.message ?: "دریافت رسید ناموفق بود." }
                                            previewLoading = false
                                        }
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) { Text("نمایش تصویر رسید") }
                            } else if (status == "pending") {
                                Text("هنوز رسیدی بارگذاری نشده است.", color = muted, style = MaterialTheme.typography.bodySmall)
                            }
                            if (status == "pending" && receiptUrl.isNotBlank()) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        enabled = juniorWorking.isEmpty(),
                                        onClick = {
                                            scope.launch {
                                                juniorWorking = orderId
                                                error = ""
                                                try {
                                                    juniorBillingClient.review(accessToken, orderId, "approve")
                                                    notice = "پرداخت جونیور تأیید شد و کردیت به کیف پول اضافه شد."
                                                    juniorOrders = juniorBillingClient.list(accessToken)
                                                } catch (e: Exception) { error = e.message ?: "تأیید پرداخت جونیور ناموفق بود." }
                                                finally { juniorWorking = "" }
                                            }
                                        },
                                        modifier = Modifier.weight(1f),
                                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E684D))
                                    ) { Text(if (juniorWorking == orderId) "…" else "تأیید و شارژ") }
                                    OutlinedButton(
                                        enabled = juniorWorking.isEmpty(),
                                        onClick = { juniorRejectId = orderId; juniorRejectReason = "" },
                                        modifier = Modifier.weight(1f)
                                    ) { Text("رد رسید") }
                                }
                            }
                        }
                    }
                }
                "overview" -> {
                    Text(if (isEnglish) "Organization snapshot" else "وضعیت کلی مجموعه", color = Color.White, fontWeight = FontWeight.Bold)
                    MetricCard(if (isEnglish) "Registered users" else "کل کاربران ثبت‌نام‌شده", NumberFormat.getNumberInstance(Locale.US).format(s.optLong("users_total")), accent, panel, onClick = { section = "users" })
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        MetricCard(if (isEnglish) "Managers" else "مدیر", s.optLong("admins_total").toString(), Color(0xFFFFD18A), panel, Modifier.weight(1f), onClick = { section = "users" })
                        MetricCard(if (isEnglish) "Special · paid once" else "ویژه · حداقل یک پرداخت", s.optLong("special_users_total").toString(), Color(0xFF9BE7C4), panel, Modifier.weight(1f), onClick = { section = "users" })
                        MetricCard(if (isEnglish) "Regular" else "عادی", s.optLong("normal_users_total").toString(), muted, panel, Modifier.weight(1f), onClick = { section = "users" })
                    }
                    Text(if (isEnglish) "Latest registered users" else "آخرین کاربران ثبت‌نام‌شده", color = Color.White, fontWeight = FontWeight.Bold)
                    data.users.take(5).forEach { user ->
                        AdminInfoCard(panel) {
                            val type = user.optString("account_type")
                            val typeColor = when (type) { "manager" -> Color(0xFFFFD18A); "special" -> Color(0xFF9BE7C4); else -> muted }
                            Text(user.optString("display_name").ifBlank { user.optString("email") }, color = Color.White, fontWeight = FontWeight.Bold)
                            Text(user.optString("account_type_label").ifBlank { if (isEnglish) "Regular user" else "کاربر عادی" }, color = typeColor, fontWeight = FontWeight.SemiBold)
                            Text(user.optString("email") + " · " + user.optString("phone").ifBlank { if (isEnglish) "No mobile" else "بدون شماره موبایل" }, color = muted, style = MaterialTheme.typography.bodySmall)
                            Text((if (isEnglish) "Joined: " else "عضویت: ") + user.optString("created_at").replace("T", " ").take(19), color = muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    TextButton(onClick = { section = "users" }, modifier = Modifier.align(Alignment.End)) { Text(if (isEnglish) "Open complete user directory" else "مشاهده فهرست کامل کاربران", color = accent) }
                    MetricCard(if (isEnglish) "Total customer EMA credits" else "مجموع کردیت کیف پول مشتریان", NumberFormat.getNumberInstance(Locale.US).format(data.users.sumOf { it.optLong("balance_credits") }), accent, panel, onClick = { section = "users" })
                    MetricCard(if (isEnglish) "Confirmed revenue · all time" else "کل پرداخت‌های تأییدشده", money(s.optLong("paid_revenue_total_toman")), Color(0xFF9BE7C4), panel, onClick = { section = "payments" })
                    MetricCard(if (isEnglish) "Confirmed revenue · this month" else "درآمد تأییدشده این ماه", money(s.optLong("paid_revenue_month_toman")), Color(0xFF9BE7C4), panel, onClick = { section = "payments" })
                    MetricCard(if (isEnglish) "Active subscriptions" else "اشتراک‌های فعال", NumberFormat.getNumberInstance(Locale.US).format(s.optLong("subscriptions_active")), accent, panel, onClick = { section = "subscriptions" })
                    MetricCard(if (isEnglish) "Receipts awaiting review" else "رسیدهای در انتظار بررسی", NumberFormat.getNumberInstance(Locale.US).format(s.optLong("receipts_waiting_count")) + " · " + money(s.optLong("receipts_waiting_amount_toman")), Color(0xFFFFD18A), panel, onClick = { section = "payments" })
                    MetricCard(if (isEnglish) "Orders awaiting payment" else "سفارش‌های پرداخت‌نشده", NumberFormat.getNumberInstance(Locale.US).format(s.optLong("orders_pending_count")) + " · " + money(s.optLong("orders_pending_amount_toman")), muted, panel, onClick = { section = "payments" })
                    MetricCard(if (isEnglish) "Tracked provider cost · USD" else "هزینه ثبت‌شده سرویس‌ها · دلار", "$" + String.format(Locale.US, "%.4f", s.optDouble("provider_cost_total_usd")), muted, panel, onClick = { section = "costs" })
                    Text(if (isEnglish) "Paid-once status stays in the user record; subscription access expires automatically at its end date." else "سابقه پرداخت حتی پس از پایان اشتراک باقی می‌ماند؛ اما دسترسی اشتراک با رسیدن تاریخ پایان خودکار غیرفعال می‌شود.", color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                }
                "payments" -> {
                    Text(if (isEnglish) "Payment orders" else "تمام سفارش‌های پرداخت", color = Color.White, fontWeight = FontWeight.Bold)
                    data.paymentStatus.forEach { item ->
                        Text(item.optString("status") + " · " + item.optLong("order_count") + " · " + money(item.optLong("amount_toman")), color = muted, style = MaterialTheme.typography.bodySmall)
                    }
                    data.orders.forEach { order ->
                        val paidToman = order.optLong("amount_toman")
                        val isWalletTopup = order.optString("order_type") == "wallet_topup"
                        val creditsToAdd = (paidToman * 0.5).toLong()
                        val packageColor = when (paidToman) {
                            500_000L -> Color(0xFFFFD54F)
                            1_000_000L -> Color(0xFF64B5F6)
                            2_000_000L -> Color(0xFFBA8CFF)
                            6_000_000L -> Color(0xFFFFA45B)
                            10_000_000L -> Color(0xFFFF6B6B)
                            else -> muted
                        }
                        AdminInfoCard(panel) {
                            if (isWalletTopup) {
                                Surface(color = packageColor.copy(alpha = .18f), shape = RoundedCornerShape(12.dp)) {
                                    Text(
                                        "بسته شارژ · " + money(paidToman),
                                        color = packageColor, fontWeight = FontWeight.Bold,
                                        modifier = Modifier.fillMaxWidth().padding(10.dp), textAlign = TextAlign.End
                                    )
                                }
                                Surface(color = Color(0xFF594719), shape = RoundedCornerShape(12.dp)) {
                                    Column(Modifier.fillMaxWidth().padding(12.dp), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text("۱) مبلغی که مشتری پرداخت کرده", color = Color(0xFFFFE082), fontWeight = FontWeight.Bold)
                                        Text(money(paidToman), color = Color.White, fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.titleLarge)
                                    }
                                }
                                Surface(color = Color(0xFF164536), shape = RoundedCornerShape(12.dp)) {
                                    Column(Modifier.fillMaxWidth().padding(12.dp), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text("۲) کردیتی که باید به کیف پول EMA کاربر اضافه شود", color = Color(0xFF9BE7C4), fontWeight = FontWeight.Bold)
                                        Text(NumberFormat.getNumberInstance(Locale.US).format(creditsToAdd) + " کردیت", color = Color.White, fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.titleLarge)
                                    }
                                }
                                Text(
                                    "مهم: با زدن «تأیید و اعمال اعتبار»، همین مقدار به‌صورت خودکار به کیف پول EMA کاربر اضافه می‌شود. بعد از تأیید، دوباره از تخصیص دستی برای همین سفارش استفاده نکن.",
                                    color = Color(0xFFFFD18A), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End
                                )
                            } else {
                                Text(money(paidToman), color = Color.White, fontWeight = FontWeight.Bold)
                            }
                            Text(order.optString("email").ifBlank { order.optString("user_id") }, color = accent, style = MaterialTheme.typography.bodySmall)
                            Text(
                                (if (order.optString("order_type") == "subscription") (order.optString("plan_name").ifBlank { if (isEnglish) "Subscription" else "اشتراک" }) else if (isEnglish) "Wallet top-up" else "شارژ کیف پول") +
                                    " · " + order.optString("status"),
                                color = Color.White
                            )
                            Text((if (isEnglish) "Order: " else "شناسه سفارش: ") + order.optString("id"), color = muted, style = MaterialTheme.typography.bodySmall)
                            Text((if (isEnglish) "Tracking: " else "پیگیری: ") + order.optString("payment_reference").ifBlank { "—" }, color = muted, style = MaterialTheme.typography.bodySmall)
                            Text((if (isEnglish) "Order date: " else "تاریخ سفارش: ") + order.optString("created_at").take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.bodySmall)
                            if (order.optString("receipt_submitted_at").isNotBlank()) {
                                Text((if (isEnglish) "Receipt submitted: " else "تاریخ ارسال رسید: ") + order.optString("receipt_submitted_at").take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.bodySmall)
                            }
                            val receiptPath = order.optString("receipt_image_path")
                            if (receiptPath.isNotBlank()) {
                                OutlinedButton(
                                    onClick = {
                                        previewOrderId = order.optString("id")
                                        previewImage = null
                                        previewError = ""
                                        previewLoading = true
                                        scope.launch {
                                            try { previewImage = client.downloadReceiptImage(accessToken, receiptPath) }
                                            catch (e: Exception) { previewError = e.message ?: "دریافت تصویر رسید ناموفق بود." }
                                            finally { previewLoading = false }
                                        }
                                    },
                                    enabled = !previewLoading,
                                    modifier = Modifier.fillMaxWidth()
                                ) { Text(if (isEnglish) "View payment receipt image" else "مشاهده تصویر رسید پرداخت") }
                                if (previewOrderId == order.optString("id") && previewImage != null) {
                                    Image(
                                        bitmap = previewImage!!.asImageBitmap(),
                                        contentDescription = if (isEnglish) "Receipt preview" else "پیش‌نمایش فیش واریزی",
                                        modifier = Modifier.fillMaxWidth().heightIn(max = 260.dp),
                                        contentScale = ContentScale.Fit
                                    )
                                }
                            } else if (order.optString("status") == "receipt_submitted") {
                                Text(if (isEnglish) "Receipt image missing" else "تصویر رسید برای این سفارش ثبت نشده است.", color = Color(0xFFFFC58C), style = MaterialTheme.typography.bodySmall)
                            }
                            if (order.optString("status") == "receipt_submitted") {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(
                                        onClick = { rejectOrderId = order.optString("id"); rejectionReason = "" },
                                        enabled = working.isEmpty(), modifier = Modifier.weight(1f)
                                    ) { Text(if (isEnglish) "Reject" else "رد رسید") }
                                    Button(
                                        onClick = { review(order.optString("id"), "approve", "", client, accessToken, scope, { working = it }, { error = it }, { refresh() }) },
                                        enabled = working.isEmpty(), modifier = Modifier.weight(1f)
                                    ) { Text(if (working == order.optString("id")) "…" else if (isEnglish) "Approve & credit" else "تأیید و اعمال اعتبار") }
                                }
                            }
                            if (order.optString("status") in setOf("pending", "receipt_submitted", "rejected")) {
                                OutlinedButton(
                                    onClick = { deleteOrderId = order.optString("id") },
                                    enabled = working.isEmpty(),
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFFF8B80))
                                ) {
                                    Text(if (isEnglish) "Delete payment order" else "حذف سفارش پرداخت")
                                }
                            }
                        }
                    }
                    if (data.orders.isEmpty()) Text(if (isEnglish) "No orders yet." else "هنوز سفارشی ثبت نشده است.", color = muted)
                }
                "users" -> {
                    Text(if (isEnglish) "All registered accounts" else "تمام کاربران ثبت‌نام‌شده", color = Color.White, fontWeight = FontWeight.Bold)
                    Text((if (isEnglish) "Registered: " else "تعداد ثبت‌نام‌ها: ") + data.users.size, color = accent, style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(value = userSearch, onValueChange = { userSearch = it }, modifier = Modifier.fillMaxWidth(),
                        singleLine = true, label = { Text(if (isEnglish) "Search email or mobile" else "جست‌وجو با ایمیل یا شماره موبایل") },
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                            focusedBorderColor = accent, unfocusedBorderColor = muted, focusedLabelColor = accent, unfocusedLabelColor = muted))
                    val filteredUsers = data.users.filter { user ->
                        val q = userSearch.trim()
                        q.isBlank() || user.optString("email").contains(q, ignoreCase = true) ||
                            user.optString("phone").contains(q, ignoreCase = true) || user.optString("user_id").contains(q, ignoreCase = true)
                    }
                    filteredUsers.forEach { user ->
                        val userId = user.optString("user_id")
                        val expanded = expandedUserId == userId
                        val type = user.optString("account_type")
                        val typeColor = when (type) { "manager" -> Color(0xFFFFD18A); "special" -> Color(0xFF9BE7C4); else -> muted }
                        Card(
                            modifier = Modifier.fillMaxWidth().clickable { expandedUserId = if (expanded) "" else userId },
                            colors = CardDefaults.cardColors(containerColor = panel),
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, accent.copy(alpha = if (expanded) .48f else .18f))
                        ) {
                            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.End) {
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(user.optString("display_name").ifBlank { user.optString("email").ifBlank { userId } }, color = Color.White, fontWeight = FontWeight.Bold)
                                        Text(user.optString("email"), color = accent, style = MaterialTheme.typography.bodySmall)
                                    }
                                    Text(user.optString("account_type_label").ifBlank { if (isEnglish) "Regular" else "عادی" }, color = typeColor, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelSmall)
                                    Text(if (expanded) "−" else "+", color = accent, style = MaterialTheme.typography.titleLarge)
                                }
                                if (expanded) {
                                    HorizontalDivider(color = accent.copy(alpha = .2f))
                                    Text(user.optString("phone").ifBlank { if (isEnglish) "Mobile not provided" else "شماره موبایل ثبت نشده" }, color = muted)
                                    Text((if (isEnglish) "Account status: " else "وضعیت حساب: ") + user.optString("status"), color = muted, style = MaterialTheme.typography.bodySmall)
                                    Text((if (isEnglish) "Registered: " else "تاریخ عضویت: ") + user.optString("created_at").replace("T", " ").take(19), color = muted, style = MaterialTheme.typography.bodySmall)
                                    Text((if (isEnglish) "Confirmed payments: " else "پرداخت‌های تأییدشده: ") + user.optLong("paid_orders_count") + " · " + (if (isEnglish) "Total: " else "مجموع: ") + money(user.optLong("total_paid_toman")), color = muted, style = MaterialTheme.typography.bodySmall)
                                    Text((if (isEnglish) "EMA customer credits: " else "کردیت کیف پول EMA: ") + NumberFormat.getNumberInstance(Locale.US).format(user.optLong("balance_credits")), color = accent, fontWeight = FontWeight.SemiBold)
                                    if (user.optLong("active_subscriptions") > 0) {
                                        Text((if (isEnglish) "Active plan: " else "اشتراک فعال: ") + user.optString("active_plan_name"), color = Color(0xFF9BE7C4))
                                        Text((if (isEnglish) "Expires: " else "پایان اشتراک: ") + user.optString("subscription_ends_at").replace("T", " ").take(19), color = muted, style = MaterialTheme.typography.bodySmall)
                                    } else if (user.optBoolean("has_paid_once")) {
                                        Text(if (isEnglish) "Payment history exists · no active subscription" else "سابقه پرداخت دارد · اشتراک فعالی ندارد", color = muted, style = MaterialTheme.typography.bodySmall)
                                    }
                                    Text((if (isEnglish) "User ID: " else "شناسه کاربر: ") + userId, color = muted, style = MaterialTheme.typography.labelSmall)
                                    HorizontalDivider(color = accent.copy(alpha = .2f))
                                    Text(if (isEnglish) "Manual credit allocation" else "تخصیص دستی کردیت به این کاربر", color = Color.White, fontWeight = FontWeight.SemiBold)
                                    Text(if (isEnglish) "Use this only after you have confirmed the customer payment or approved a goodwill grant. This changes only the selected EMA user wallet; it does not change Gisoo live provider balance." else "فقط بعد از تأیید پرداخت مشتری یا برای هدیه مدیریتی استفاده کن. این عملیات فقط کیف پول همین کاربر EMA را افزایش می‌دهد و موجودی زنده گیسو را تغییر نمی‌دهد.", color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                                    OutlinedTextField(
                                        value = if (grantUserId == userId) grantAmountText else "",
                                        onValueChange = { grantUserId = userId; grantAmountText = it.filter { ch -> ch.isDigit() }.take(15) },
                                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                                        label = { Text(if (isEnglish) "Credits to add" else "تعداد کردیت برای افزودن") },
                                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted)
                                    )
                                    OutlinedTextField(
                                        value = if (grantUserId == userId) grantReason else "",
                                        onValueChange = { grantUserId = userId; grantReason = it.take(500) },
                                        modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 3,
                                        label = { Text(if (isEnglish) "Reason / payment reference" else "دلیل تخصیص / شماره پیگیری پرداخت") },
                                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted)
                                    )
                                    Button(
                                        onClick = {
                                            scope.launch {
                                                grantSaving = true
                                                error = ""
                                                try {
                                                    client.grantUserCredits(accessToken, userId, grantAmountText.toLong(), grantReason)
                                                    notice = if (isEnglish) "Credits added to the selected user EMA wallet and recorded in the audit log." else "کردیت به کیف پول همین کاربر اضافه و در دفتر تراکنش‌ها و گزارش مدیریت ثبت شد."
                                                    grantAmountText = ""
                                                    grantReason = ""
                                                    grantUserId = ""
                                                    refresh()
                                                } catch (e: Exception) {
                                                    error = e.message ?: if (isEnglish) "Credit allocation failed." else "تخصیص کردیت ناموفق بود."
                                                } finally { grantSaving = false }
                                            }
                                        },
                                        enabled = !grantSaving && grantUserId == userId && (grantAmountText.toLongOrNull() ?: 0L) > 0L && grantReason.trim().length >= 3,
                                        modifier = Modifier.fillMaxWidth()
                                    ) { Text(if (grantSaving) "…" else if (isEnglish) "Add credits to this user" else "افزودن کردیت به این کاربر") }
                                } else {
                                    Text(
                                        (if (isEnglish) "Credit balance: " else "موجودی کردیت: ") +
                                            NumberFormat.getNumberInstance(Locale.US).format(user.optLong("balance_credits")) +
                                            (if (isEnglish) " credits" else " کردیت"),
                                        color = accent,
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.bodyMedium
                                    )
                                    Text(if (isEnglish) "Tap to view account details" else "برای دیدن تاریخ عضویت، پرداخت‌ها و وضعیت حساب لمس کن", color = muted, style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                    if (filteredUsers.isEmpty()) Text(if (isEnglish) "No matching users." else "کاربری با این مشخصات پیدا نشد.", color = muted)
                }
                "subscriptions" -> {
                    Text(if (isEnglish) "Subscriptions · latest 100" else "اشتراک‌ها · ۱۰۰ مورد اخیر", color = Color.White, fontWeight = FontWeight.Bold)
                    data.subscriptions.forEach { sub ->
                        AdminInfoCard(panel) {
                            Text(sub.optString("email").ifBlank { sub.optString("user_id") }, color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(sub.optString("plan_name").ifBlank { sub.optString("plan_id") }, color = accent)
                            Text((if (sub.optBoolean("is_active")) if (isEnglish) "Active" else "فعال" else if (isEnglish) "Expired / inactive" else "پایان‌یافته / غیرفعال"), color = muted)
                            Text(sub.optString("starts_at").take(10) + " → " + sub.optString("ends_at").take(10), color = muted, style = MaterialTheme.typography.bodySmall)
                            Text((if (isEnglish) "Payment order: " else "سفارش پرداخت: ") + sub.optString("payment_order_id").ifBlank { "—" }, color = muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
                "costs" -> {
                    Text(if (isEnglish) "Provider cost ledger" else "دفتر هزینه سرویس‌های هوش مصنوعی", color = Color.White, fontWeight = FontWeight.Bold)
                    MetricCard(if (isEnglish) "All-time tracked cost" else "کل هزینه ثبت‌شده", "$" + String.format(Locale.US, "%.4f", s.optDouble("provider_cost_total_usd")), accent, panel)
                    MetricCard(if (isEnglish) "This month tracked cost" else "هزینه ثبت‌شده این ماه", "$" + String.format(Locale.US, "%.4f", s.optDouble("provider_cost_month_usd")), accent, panel)
                    Text(if (isEnglish) "Live provider accounts" else "وضعیت و موجودی حساب سرویس‌ها", color = Color.White, fontWeight = FontWeight.Bold)
                    data.providerAccounts.forEach { account ->
                        AdminInfoCard(panel) {
                            val provider = account.optString("provider")
                            val status = account.optString("status")
                            val statusLabel = when (status) {
                                "active" -> if (isEnglish) "Connected · active" else "متصل و فعال"
                                "not_configured" -> if (isEnglish) "API key not configured" else "کلید API تنظیم نشده"
                                "configured_balance_unavailable" -> if (isEnglish) "Key configured · live balance endpoint unavailable" else "کلید تنظیم است؛ موجودی زنده قابل استعلام نیست"
                                "unreachable" -> if (isEnglish) "Provider unreachable" else "ارتباط با سرویس برقرار نشد"
                                "error" -> if (isEnglish) "Provider returned an error" else "سرویس خطا برگرداند"
                                "suspended" -> if (isEnglish) "Account suspended" else "حساب تعلیق شده"
                                else -> status.ifBlank { if (isEnglish) "Unknown" else "نامشخص" }
                            }
                            Text(provider, color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(statusLabel, color = if (status == "active") Color(0xFF9BE7C4) else Color(0xFFFFD18A))
                            if (provider in setOf("NetArz", "Gisoo", "Gisoo / NetArz") && account.has("balance_usd") && !account.isNull("balance_usd")) {
                                if (account.optBoolean("shared_balance")) Text(if (isEnglish) "Shared Gisoo / NetArz balance · shown once" else "موجودی مشترک گیسو و نت‌ارز · فقط یک‌بار محاسبه شده", color = muted, style = MaterialTheme.typography.labelSmall)
                                Text((if (isEnglish) "Available credit: " else "اعتبار باقی‌مانده: ") + account.optString("balance_display").ifBlank { "$" + account.optString("balance_usd") }, color = accent)
                                if (!account.isNull("balance_toman_estimate")) Text((if (isEnglish) "Approx. toman: " else "معادل تقریبی تومان: ") + money(account.optLong("balance_toman_estimate")), color = muted)
                                if (!account.isNull("spent_usd")) Text((if (isEnglish) "Spent on this key: $" else "مصرف ثبت‌شده این کلید: $") + account.optString("spent_usd"), color = muted, style = MaterialTheme.typography.bodySmall)
                                if (!account.isNull("gisoo_spent_usd")) Text((if (isEnglish) "Gisoo key spent: $" else "مصرف کلید گیسو: $") + account.optString("gisoo_spent_usd"), color = muted, style = MaterialTheme.typography.bodySmall)
                                if (!account.isNull("spend_limit_usd")) Text((if (isEnglish) "Key spend limit: $" else "سقف هزینه کلید: $") + account.optString("spend_limit_usd"), color = muted, style = MaterialTheme.typography.bodySmall)
                                if (!account.isNull("usage_30d_usd")) Text((if (isEnglish) "Last 30 days: $" else "مصرف ۳۰ روز اخیر: $") + account.optString("usage_30d_usd"), color = muted, style = MaterialTheme.typography.bodySmall)
                                if (!account.isNull("gisoo_usage_30d_usd")) Text((if (isEnglish) "Gisoo last 30 days: $" else "مصرف گیسو در ۳۰ روز اخیر: $") + account.optString("gisoo_usage_30d_usd"), color = muted, style = MaterialTheme.typography.bodySmall)
                                Text((if (isEnglish) "Project: " else "پروژه: ") + account.optString("project_name").ifBlank { "—" }, color = muted, style = MaterialTheme.typography.bodySmall)
                            }
                            else if (provider in setOf("NetArz", "Gisoo") && status == "configured_balance_unavailable") {
                                Text(
                                    if (isEnglish) "The provider key responded, but no balance value was returned. Check the live API response and key permissions."
                                    else "کلید سرویس پاسخ داده، اما مقدار موجودی از API دریافت نشده است. پاسخ زنده سرویس و دسترسی کلید باید بررسی شود.",
                                    color = Color(0xFFFFD18A), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End
                                )
                            }
                            Text((if (isEnglish) "Last checked: " else "آخرین بررسی: ") + account.optString("checked_at").take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Text(if (isEnglish) "GapGPT live account balance is not shown because a verified balance API endpoint has not been established. EMA's recorded costs are displayed separately below." else "موجودی زنده GapGPT فعلاً نمایش داده نمی‌شود، چون مسیر رسمی و تأییدشده استعلام موجودی آن مشخص نیست. هزینه‌های ثبت‌شده در ایما جداگانه در ادامه آمده‌اند.", color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                    data.providerCosts.forEach { item ->
                        AdminInfoCard(panel) {
                            Text(item.optString("provider"), color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text("$" + String.format(Locale.US, "%.6f", item.optDouble("cost_usd")), color = accent)
                            Text((if (isEnglish) "Recorded events: " else "تعداد رویدادهای ثبت‌شده: ") + item.optLong("event_count"), color = muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Text(if (isEnglish) "This is EMA's recorded usage cost; live Gisoo / NetArz balance is shown separately above." else "این عدد هزینه مصرف ثبت‌شده در ایماست؛ موجودی زنده گیسو / نت‌ارز جداگانه بالاتر نمایش داده می‌شود.", color = muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                }
                "social" -> {
                    Text(if (isEnglish) "Global social network control" else "کنترل سراسری شبکه اجتماعی", color = Color.White, fontWeight = FontWeight.Bold)
                    val control = socialControl
                    if (control == null) {
                        Text(if (isEnglish) "Social control API is not deployed or this account is not authorized." else "سرویس کنترل شبکه اجتماعی هنوز مستقر نشده یا این حساب دسترسی مدیریت ندارد.", color = Color(0xFFFFD18A))
                        OutlinedButton(onClick = { refresh() }, enabled = !loading) { Text(if (isEnglish) "Retry" else "تلاش دوباره") }
                    } else {
                        AdminInfoCard(panel) {
                            Text(if (control.enabled) (if (isEnglish) "SOCIAL NETWORK: ON" else "شبکه اجتماعی: فعال") else (if (isEnglish) "SOCIAL NETWORK: OFF" else "شبکه اجتماعی: خاموش"), color = if (control.enabled) Color(0xFF9BE7C4) else Color(0xFFFFB2A8), fontWeight = FontWeight.Bold)
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(if (isEnglish) "Master switch" else "کلید اصلی قطع و وصل", color = Color.White, fontWeight = FontWeight.SemiBold)
                                    Text(if (isEnglish) "Server-enforced for every user and every social API route." else "در سمت سرور برای تمام کاربران و مسیرهای شبکه اجتماعی اعمال می‌شود.", color = muted, style = MaterialTheme.typography.bodySmall)
                                }
                                Switch(
                                    checked = control.enabled,
                                    enabled = working != "social_control",
                                    onCheckedChange = { next ->
                                        scope.launch {
                                            working = "social_control"; error = ""
                                            try {
                                                socialControl = socialClient.setAdminControl(accessToken, next, socialMessage)
                                                notice = if (next) (if (isEnglish) "EMA Social enabled for all users." else "شبکه اجتماعی برای همه کاربران فعال شد.") else (if (isEnglish) "EMA Social disabled for all users." else "شبکه اجتماعی برای همه کاربران خاموش شد.")
                                            } catch (e: Exception) { error = e.message ?: "تغییر وضعیت شبکه اجتماعی ناموفق بود." }
                                            finally { working = "" }
                                        }
                                    }
                                )
                            }
                            OutlinedTextField(
                                value = socialMessage, onValueChange = { socialMessage = it.take(300) },
                                modifier = Modifier.fillMaxWidth(),
                                label = { Text(if (isEnglish) "Maintenance message shown while OFF" else "پیام نمایش هنگام خاموش بودن") },
                                minLines = 2,
                                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White)
                            )
                            Text(if (isEnglish) "Turning OFF blocks Discover, Match, profile editing, connection requests, messaging and collaboration endpoints. Data is retained and the rest of EMA remains available." else "با خاموش‌کردن این کلید، کشف افراد، تطبیق، ویرایش پروفایل، درخواست ارتباط، پیام‌رسانی و مسیرهای همکاری متوقف می‌شوند. اطلاعات حذف نمی‌شوند و سایر بخش‌های EMA فعال می‌مانند.", color = muted, style = MaterialTheme.typography.bodySmall)
                            Text(if (isEnglish) "Last changed: " + control.updatedAt.take(19).replace("T", " ") else "آخرین تغییر: " + control.updatedAt.take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
                "audit" -> {
                    Text(if (isEnglish) "Recent administrative activity" else "آخرین فعالیت‌های مدیریتی", color = Color.White, fontWeight = FontWeight.Bold)
                    data.recentAudit.forEach { item ->
                        AdminInfoCard(panel) {
                            Text(item.optString("action"), color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text((if (isEnglish) "Target user: " else "کاربر مرتبط: ") + item.optString("target_user_id").ifBlank { "—" }, color = accent, style = MaterialTheme.typography.bodySmall)
                            Text(item.optString("created_at").take(19).replace("T", " "), color = muted, style = MaterialTheme.typography.bodySmall)
                            Text(item.optJSONObject("details")?.toString()?.take(240).orEmpty(), color = muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
        if (rejectOrderId.isNotBlank()) {
            AlertDialog(
                onDismissRequest = { if (working.isEmpty()) rejectOrderId = "" },
                title = { Text(if (isEnglish) "Reject payment receipt" else "رد رسید پرداخت") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(if (isEnglish) "Write a clear reason. The user will see this note in deposit history." else "دلیل رد را واضح بنویس. این توضیح در سوابق واریزی همان کاربر نمایش داده می‌شود.", color = muted)
                        OutlinedTextField(
                            value = rejectionReason,
                            onValueChange = { rejectionReason = it.take(500) },
                            modifier = Modifier.fillMaxWidth(),
                            minLines = 3,
                            label = { Text(if (isEnglish) "Rejection reason" else "دلیل رد رسید") },
                            colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = accent, unfocusedBorderColor = muted)
                        )
                    }
                },
                confirmButton = {
                    TextButton(
                        enabled = working.isEmpty() && rejectionReason.trim().length >= 5,
                        onClick = {
                            val id = rejectOrderId
                            review(id, "reject", rejectionReason.trim(), client, accessToken, scope, { working = it }, { error = it }, { rejectOrderId = ""; refresh() })
                        }
                    ) { Text(if (isEnglish) "Confirm rejection" else "ثبت رد رسید") }
                },
                dismissButton = { TextButton(onClick = { rejectOrderId = "" }) { Text(if (isEnglish) "Cancel" else "انصراف") } }
            )
        }
        if (juniorRejectId.isNotBlank()) {
            AlertDialog(
                onDismissRequest = { if (juniorWorking.isEmpty()) juniorRejectId = "" },
                title = { Text("رد درخواست پرداخت جونیور") },
                text = {
                    OutlinedTextField(
                        value = juniorRejectReason,
                        onValueChange = { juniorRejectReason = it.take(500) },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        label = { Text("دلیل رد رسید") }
                    )
                },
                confirmButton = {
                    TextButton(
                        enabled = juniorWorking.isEmpty() && juniorRejectReason.trim().length >= 5,
                        onClick = {
                            val id = juniorRejectId
                            scope.launch {
                                juniorWorking = id
                                try {
                                    juniorBillingClient.review(accessToken, id, "reject", juniorRejectReason.trim())
                                    notice = "رسید جونیور رد شد؛ اعتباری اضافه نشد."
                                    juniorRejectId = ""
                                    juniorOrders = juniorBillingClient.list(accessToken)
                                } catch (e: Exception) { error = e.message ?: "رد پرداخت ناموفق بود." }
                                finally { juniorWorking = "" }
                            }
                        }
                    ) { Text("ثبت رد") }
                },
                dismissButton = { TextButton(onClick = { juniorRejectId = "" }) { Text("انصراف") } }
            )
        }
        if (deleteOrderId.isNotBlank()) {
            AlertDialog(
                onDismissRequest = { if (working.isEmpty()) deleteOrderId = "" },
                title = { Text(if (isEnglish) "Delete payment order?" else "حذف سفارش پرداخت؟") },
                text = {
                    Text(
                        if (isEnglish) "This permanently removes the selected unpaid/rejected order. Approved or paid orders are protected."
                        else "این سفارش پرداخت‌نشده یا ردشده به‌طور دائمی حذف می‌شود. سفارش‌های تأییدشده و پرداخت‌شده از حذف محافظت می‌شوند."
                    )
                },
                confirmButton = {
                    TextButton(
                        enabled = working.isEmpty(),
                        onClick = {
                            val id = deleteOrderId
                            scope.launch {
                                working = id
                                error = ""
                                try {
                                    client.adminDeleteOrder(accessToken, id)
                                    notice = if (isEnglish) "Payment order deleted." else "سفارش پرداخت حذف شد."
                                    deleteOrderId = ""
                                    refresh()
                                } catch (e: Exception) {
                                    error = e.message ?: if (isEnglish) "Could not delete payment order." else "حذف سفارش پرداخت ناموفق بود."
                                } finally { working = "" }
                            }
                        }
                    ) { Text(if (isEnglish) "Delete" else "حذف", color = Color(0xFFFF8B80)) }
                },
                dismissButton = {
                    TextButton(onClick = { deleteOrderId = "" }) { Text(if (isEnglish) "Cancel" else "انصراف") }
                }
            )
        }
        if (previewOrderId.isNotBlank()) {
            AlertDialog(
                onDismissRequest = { if (!previewLoading) previewOrderId = "" },
                title = { Text(if (isEnglish) "Payment receipt" else "تصویر رسید پرداخت") },
                text = {
                    when {
                        previewLoading -> Box(Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = accent) }
                        previewImage != null -> Image(
                            bitmap = previewImage!!.asImageBitmap(),
                            contentDescription = if (isEnglish) "Payment receipt" else "رسید پرداخت",
                            modifier = Modifier.fillMaxWidth().heightIn(max = 520.dp),
                            contentScale = ContentScale.Fit
                        )
                        else -> Text(previewError.ifBlank { if (isEnglish) "Receipt image unavailable." else "تصویر رسید در دسترس نیست." })
                    }
                },
                confirmButton = {
                    TextButton(onClick = { previewOrderId = ""; previewImage = null }) {
                        Text(if (isEnglish) "Close" else "بستن")
                    }
                }
            )
        }
        if (notice.isNotBlank()) Text(notice, color = Color(0xFF9BE7C4), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
        if (error.isNotBlank()) Text(error, color = Color(0xFFFFB2A8), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
        if (loading && dashboard != null) LinearProgressIndicator(Modifier.fillMaxWidth(), color = accent)
        Spacer(Modifier.height(18.dp))
    }
}

@Composable
private fun MetricCard(title: String, value: String, accent: Color, panel: Color, modifier: Modifier = Modifier, onClick: (() -> Unit)? = null) {
    Card(modifier = modifier.then(if (onClick != null) Modifier.clickable { onClick() } else Modifier), colors = CardDefaults.cardColors(containerColor = panel), shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, accent.copy(alpha = .28f))) {
        Column(Modifier.fillMaxWidth().padding(15.dp), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(title, color = Color(0xFFB9C8D9), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
            Text(value, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.End)
        }
    }
}

@Composable
private fun AdminInfoCard(panel: Color, content: @Composable ColumnScope.() -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = panel), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.End, content = content)
    }
}

private fun review(
    orderId: String,
    decision: String,
    reason: String,
    client: BillingClient,
    accessToken: String,
    scope: kotlinx.coroutines.CoroutineScope,
    setWorking: (String) -> Unit,
    setError: (String) -> Unit,
    refresh: () -> Unit
) {
    scope.launch {
        setWorking(orderId)
        setError("")
        try {
            client.reviewOrder(accessToken, orderId, decision, reason)
            refresh()
        } catch (e: Exception) {
            setError(e.message ?: "Payment review failed.")
        } finally {
            setWorking("")
        }
    }
}

package com.naeem.ai

import android.widget.Toast
import android.content.ClipData
import android.content.ClipboardManager
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.NumberFormat
import java.util.Locale
import java.util.UUID
import org.json.JSONObject
import org.json.JSONArray

import kotlin.math.roundToInt

private data class GisooUsageEstimate(
    val chats: Int,
    val images: Int,
    val videos: Int,
    val songs: Int
)

private data class GisooUsageTier(
    val credits: Long,
    val chats: Int,
    val images: Int,
    val videos: Int,
    val songs: Int
)

private fun estimateGisooUsage(credits: Long): GisooUsageEstimate {
    val tiers = listOf(
        GisooUsageTier(500_000L, 280, 130, 5, 29),
        GisooUsageTier(1_000_000L, 580, 260, 10, 58),
        GisooUsageTier(3_000_000L, 1_700, 790, 32, 170),
        GisooUsageTier(5_000_000L, 2_900, 1_300, 53, 290)
    )
    if (credits <= 0L) return GisooUsageEstimate(0, 0, 0, 0)

    fun estimate(value: (GisooUsageTier) -> Int): Int {
        val first = tiers.first()
        if (credits <= first.credits) {
            return (value(first) * credits.toDouble() / first.credits).roundToInt().coerceAtLeast(0)
        }
        val upperIndex = tiers.indexOfFirst { it.credits >= credits }
        val lower: GisooUsageTier
        val upper: GisooUsageTier
        if (upperIndex >= 0) {
            lower = tiers[upperIndex - 1]
            upper = tiers[upperIndex]
        } else {
            lower = tiers[tiers.lastIndex - 1]
            upper = tiers.last()
        }
        val fraction = (credits - lower.credits).toDouble() / (upper.credits - lower.credits).toDouble()
        return (value(lower) + (value(upper) - value(lower)) * fraction).roundToInt().coerceAtLeast(0)
    }

    return GisooUsageEstimate(
        chats = estimate { it.chats },
        images = estimate { it.images },
        videos = estimate { it.videos },
        songs = estimate { it.songs }
    )
}

@Composable
fun BillingScreen(accessToken:String,gatewayUrl:String,isEnglish:Boolean,onClose:()->Unit,accessTokenProvider:suspend ()->String={accessToken},accessTokenRefreshProvider:suspend ()->String=accessTokenProvider) {
    val client=remember(gatewayUrl) { BillingClient(gatewayUrl) }
    val scope= rememberCoroutineScope()
    val context=LocalContext.current
    var hiddenRejectedOrderIds by remember {
        val prefs = context.getSharedPreferences("ema_wallet_ui", 0)
        mutableStateOf(prefs.getStringSet("hidden_payment_orders", prefs.getStringSet("hidden_rejected_orders", emptySet()))?.toSet().orEmpty())
    }
    var selectedOrderId by remember { mutableStateOf("") }
    var knownPaidOrderIds by remember {
        val saved = context.getSharedPreferences("ema_wallet_ui", 0).getStringSet("seen_paid_orders", null)
        mutableStateOf(saved?.toSet())
    }
    var snapshot by remember { mutableStateOf<BillingSnapshot?>(null) }
    var activeAccessToken by remember(accessToken) { mutableStateOf(accessToken) }
    var liveImagePricing by remember { mutableStateOf<JSONObject?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf("") }
    var topupAmount by remember { mutableStateOf("1000000") }
    var paymentOrderId by remember { mutableStateOf("") }
    var page by remember { mutableStateOf("home") }
    var receiptDrafts by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    var workingOrder by remember { mutableStateOf("") }
    var retryKeys by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    var showAdminPanel by remember { mutableStateOf(false) }
    var showTelegramLinkDialog by remember { mutableStateOf(false) }
    var telegramLinkCode by remember { mutableStateOf("") }
    var telegramLinkBusy by remember { mutableStateOf(false) }
    var activeReceiptOrderId by remember { mutableStateOf("") }
    var receiptImages by remember { mutableStateOf<Map<String,ByteArray>>(emptyMap()) }
    var receiptMimeTypes by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    var receiptFileNames by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    val receiptPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        val orderId = activeReceiptOrderId
        if (uri != null && orderId.isNotBlank()) {
            scope.launch {
                try {
                    val mime = context.contentResolver.getType(uri)?.lowercase() ?: "image/jpeg"
                    require(mime in setOf("image/jpeg","image/png","image/webp")) { "فقط تصویر JPG، PNG یا WEBP قابل ارسال است." }
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: throw IllegalStateException("خواندن تصویر انتخاب‌شده ممکن نشد.")
                    }
                    require(bytes.isNotEmpty() && bytes.size <= 5 * 1024 * 1024) { "حجم تصویر باید کمتر از ۵ مگابایت باشد." }
                    receiptImages = receiptImages + (orderId to bytes)
                    receiptMimeTypes = receiptMimeTypes + (orderId to mime)
                    receiptFileNames = receiptFileNames + (orderId to (uri.lastPathSegment?.substringAfterLast('/') ?: "receipt"))
                    error = ""
                } catch (e: Exception) {
                    error = e.message ?: "انتخاب تصویر رسید ناموفق بود."
                }
            }
        }
    }
    fun money(value:Long)=NumberFormat.getNumberInstance(Locale.US).format(value)+(if(isEnglish) " toman" else " تومان")
    fun refresh() {
        scope.launch {
            loading=true; error=""
            try {
                val fresh = accessTokenProvider().ifBlank { accessToken }
                activeAccessToken = fresh
                snapshot=try { client.load(fresh) } catch (first: Exception) {
                    if (!first.message.orEmpty().contains("401")) throw first
                    val renewed = accessTokenRefreshProvider()
                    check(renewed.isNotBlank()) { "نشست ورود منقضی شده؛ دوباره وارد حساب شو." }
                    activeAccessToken = renewed
                    client.load(renewed)
                }
                liveImagePricing=runCatching { client.liveModelPrices(activeAccessToken,"image") }.getOrNull()
            }
            catch(e:Exception) { error=e.message ?: if(isEnglish) "Could not load wallet." else "بارگذاری کیف پول ناموفق بود." }
            finally { loading=false }
        }
    }
    LaunchedEffect(accessToken,gatewayUrl) { refresh() }
    LaunchedEffect(snapshot?.orders) {
        val paidNow = snapshot?.orders.orEmpty().filter { it.status == "paid" }.map { it.id }.toSet()
        val previous = knownPaidOrderIds
        if (previous == null) {
            knownPaidOrderIds = paidNow
            context.getSharedPreferences("ema_wallet_ui", 0).edit().putStringSet("seen_paid_orders", paidNow).apply()
        } else {
            if (paidNow.any { it !in previous }) {
                Toast.makeText(context, if (isEnglish) "Your EMA account has been topped up successfully." else "حساب شما با موفقیت شارژ شد.", Toast.LENGTH_LONG).show()
            }
            knownPaidOrderIds = paidNow
            context.getSharedPreferences("ema_wallet_ui", 0).edit().putStringSet("seen_paid_orders", paidNow).apply()
        }
    }
    fun createOrder(purpose:String,amount:Long=0,planId:String?=null) {
        val actionKey = if (purpose=="subscription") "subscription:"+planId else "wallet_topup:"+amount
        val requestKey = retryKeys[actionKey] ?: UUID.randomUUID().toString()
        retryKeys = retryKeys + (actionKey to requestKey)
        scope.launch {
            workingOrder=planId ?: purpose; error=""
            try {
                try { paymentOrderId = client.createOrder(activeAccessToken,purpose,amount,planId,requestKey) } catch (first: Exception) {
                    if (!first.message.orEmpty().contains("401")) throw first
                    activeAccessToken = accessTokenRefreshProvider()
                    paymentOrderId = client.createOrder(activeAccessToken,purpose,amount,planId,requestKey)
                }
                retryKeys = retryKeys - actionKey
                page = "payment"
                refresh()
            } catch(e:Exception) { error=e.message ?: "خطا در ساخت سفارش" }
            finally { workingOrder="" }
        }
    }
    val panel=Color(0xFF10243B)
    val accent=Color(0xFF8CC4FF)
    if (showAdminPanel) {
        AdminBillingScreen(client,activeAccessToken,isEnglish) { showAdminPanel=false }
    } else {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(14.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                IconButton(onClick={ if(page=="home") onClose() else page="home" }) { Icon(Icons.Default.ArrowBack,null,tint=accent) }
                Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                    Text(if(isEnglish) "EMA WALLET" else "کیف پول ایما",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge)
                    Text(if(isEnglish) "Wallet & deposits" else "مدیریت اعتبار و واریزی‌ها",color=accent,style=MaterialTheme.typography.bodySmall)
                }
                Icon(Icons.Default.AccountBalanceWallet,null,tint=accent,modifier=Modifier.size(28.dp))
                IconButton(onClick={refresh()},enabled=!loading) { Icon(Icons.Default.Refresh,null,tint=accent) }
            }
            if(snapshot?.catalog?.isAdmin == true) OutlinedButton(onClick={showAdminPanel=true},modifier=Modifier.fillMaxWidth()) { Text(if(isEnglish) "Owner management console" else "ورود به پنل مدیریت") }
            OutlinedButton(
                onClick = {
                    scope.launch {
                        telegramLinkBusy = true
                        error = ""
                        try {
                            val result = client.createTelegramLinkCode(activeAccessToken)
                            telegramLinkCode = result.optString("code")
                            check(telegramLinkCode.length == 8) { "کد اتصال تلگرام دریافت نشد." }
                            showTelegramLinkDialog = true
                        } catch (e: Exception) {
                            error = e.message ?: "ساخت کد اتصال تلگرام ناموفق بود."
                        } finally {
                            telegramLinkBusy = false
                        }
                    }
                },
                enabled = !telegramLinkBusy,
                modifier = Modifier.fillMaxWidth()
            ) {
                if (telegramLinkBusy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                else Text(if (isEnglish) "Connect Telegram bot" else "اتصال حساب ایما به ربات تلگرام")
            }
            if(loading && snapshot==null) Box(Modifier.fillMaxWidth().padding(40.dp),contentAlignment=Alignment.Center) { CircularProgressIndicator(color=accent) }
            snapshot?.let { data ->
                Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(24.dp),border=BorderStroke(1.dp,accent.copy(alpha=.35f))) {
                    Column(Modifier.fillMaxWidth().padding(20.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(7.dp)) {
                        Text(if(isEnglish) "EMA CREDIT BALANCE" else "موجودی کردیت ایما",color=Color(0xFFB9C8D9),style=MaterialTheme.typography.labelMedium)
                        Text(NumberFormat.getNumberInstance(Locale.US).format(data.catalog.balanceCredits),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.headlineLarge)
                        Text(if(isEnglish) "Available across EMA services" else "قابل استفاده برای خدمات پولی ایما",color=accent,style=MaterialTheme.typography.bodySmall)
                    }
                }
                if(page=="home") {
                    Text(if(isEnglish) "WALLET SERVICES" else "خدمات کیف پول",color=Color.White,fontWeight=FontWeight.Bold)
                    Card(onClick={page="deposit"},colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(20.dp),border=BorderStroke(1.dp,accent.copy(alpha=.35f))) {
                        Row(Modifier.fillMaxWidth().padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                            Icon(Icons.Default.AccountBalanceWallet,null,tint=accent,modifier=Modifier.size(34.dp))
                            Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                                Text(if(isEnglish) "Top up credits" else "شارژ اعتبار",color=Color.White,fontWeight=FontWeight.Bold)
                                Text(if(isEnglish) "Choose from four EMA credit packages" else "انتخاب یکی از چهار بسته شارژ ایما",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                    Card(onClick={page="history"},colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(20.dp),border=BorderStroke(1.dp,Color(0xFF9BE7C4).copy(alpha=.3f))) {
                        Row(Modifier.fillMaxWidth().padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                            Icon(Icons.Default.Refresh,null,tint=Color(0xFF9BE7C4),modifier=Modifier.size(30.dp))
                            Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                                Text(if(isEnglish) "Deposit history & status" else "سوابق و وضعیت واریزی‌ها",color=Color.White,fontWeight=FontWeight.Bold)
                                Text(if(isEnglish) "Track pending, approved and rejected receipts" else "پیگیری رسیدهای در انتظار، تأیید یا ردشده",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                    Card(onClick={page="usage"},colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(20.dp),border=BorderStroke(1.dp,Color(0xFFFFC078).copy(alpha=.3f))) {
                        Row(Modifier.fillMaxWidth().padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                            Icon(Icons.Default.Refresh,null,tint=Color(0xFFFFC078),modifier=Modifier.size(30.dp))
                            Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                                Text(if(isEnglish) "Credit usage" else "ریز مصرف کردیت",color=Color.White,fontWeight=FontWeight.Bold)
                                Text(if(isEnglish) "See which tools used your credits" else "میزان مصرف هر ابزار را ببین",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                } else if(page=="deposit") {
                    Text(if(isEnglish) "CHOOSE YOUR CREDIT PACKAGE" else "بسته مناسب خودت را انتخاب کن",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium)
                    Text(if(isEnglish) "Five clear packages. One wallet for all EMA services." else "پنج بسته مشخص برای استفاده از خدمات هوشمند ایما؛ اعتبار خریداری‌شده در کیف پولت ثبت می‌شود.",color=Color.LightGray,textAlign=TextAlign.End)
                    val packages = listOf(
                        listOf("500000","۵۰۰ هزار تومان"),
                        listOf("1000000","۱ میلیون تومان"),
                        listOf("2000000","۲ میلیون تومان"),
                        listOf("6000000","۶ میلیون تومان"),
                        listOf("10000000","۱۰ میلیون تومان")
                    )
                    packages.forEachIndexed { index, item ->
                        val selected = topupAmount == item[0]
                        val featured = index == 2
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = if (selected) Color(0xFF193653) else panel),
                            border = BorderStroke(
                                if (selected || featured) 2.dp else 1.dp,
                                if (featured) Color(0xFFFF5B62) else if (selected) accent else Color(0xFF53677C)
                            ),
                            shape = RoundedCornerShape(20.dp)
                        ) {
                            Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                                    if (featured) {
                                        Surface(color = Color(0xFFFF5B62), shape = RoundedCornerShape(50)) {
                                            Text(if (isEnglish) "EMA PICK" else "پیشنهاد ایما", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp))
                                        }
                                    } else {
                                        Text(if (selected) "✓ انتخاب شده" else "", color = accent, style = MaterialTheme.typography.labelSmall)
                                    }
                                    Text("بسته ${index + 1}", color = Color(0xFFB9C8D9), style = MaterialTheme.typography.labelMedium)
                                }
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(item[1], color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                                    Text(if (selected) "✓" else "○", color = if (selected) Color(0xFF9BE7C4) else Color.LightGray, style = MaterialTheme.typography.titleLarge)
                                }
                                val packageCredits = ((item[0].toLongOrNull() ?: 0L) * 0.5).toLong()
                                val usage = estimateGisooUsage(packageCredits)
                                Text(
                                    (if (isEnglish) "You receive: " else "اعتبار دریافتی: ") +
                                        NumberFormat.getNumberInstance(Locale.US).format(packageCredits) +
                                        (if (isEnglish) " EMA credits" else " کردیت ایما"),
                                    color = accent, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.End
                                )
                                Text(if (isEnglish) "Approximate usage with this package" else "برآورد تقریبی خدمات این بسته", color = Color(0xFFB9C8D9), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelMedium)
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text((if (isEnglish) "Images: " else "تصویر: ") + NumberFormat.getNumberInstance(Locale.US).format(usage.images), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                    Text((if (isEnglish) "Chats: " else "گفت‌وگو: ") + NumberFormat.getNumberInstance(Locale.US).format(usage.chats), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                }
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text((if (isEnglish) "Songs: " else "آهنگ: ") + NumberFormat.getNumberInstance(Locale.US).format(usage.songs), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                    Text((if (isEnglish) "Videos: " else "ویدیو: ") + NumberFormat.getNumberInstance(Locale.US).format(usage.videos), color = Color.White, style = MaterialTheme.typography.bodySmall)
                                }
                                HorizontalDivider(color = Color(0x33536B86))
                                Button(
                                    onClick = { createOrder("wallet_topup", item[0].toLong()) },
                                    enabled = data.catalog.creditPurchaseEnabled && workingOrder.isEmpty(),
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9C3540), contentColor = Color.White),
                                    shape = RoundedCornerShape(16.dp)
                                ) {
                                    Text(
                                        if (workingOrder == "wallet_topup:" + item[0]) "…" else if (isEnglish) "Buy this package" else "خرید این پکیج",
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(vertical = 5.dp)
                                    )
                                }
                            }
                        }
                    }
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF172B42)),
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, Color(0xFF8CC4FF).copy(alpha = .22f))
                    ) {
                        Column(Modifier.fillMaxWidth().padding(14.dp), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(if (isEnglish) "Important: usage estimates are approximate" else "توضیح مهم درباره تعداد خدمات", color = accent, fontWeight = FontWeight.Bold)
                            Text(
                                if (isEnglish)
                                    "All chat, image, video and song counts are estimates, not guarantees. They are based on published service examples: ordinary chat with Gemini 3.8 Flash, a 1024×1024 square image at balanced quality, a 4-second video at economical quality, and a short music clip. Actual usage varies with the selected model, quality, prompt and response length, and generation settings. Free-labelled models do not consume credits; the chat estimate refers to paid models. EMA deducts credits according to actual usage. The operational service balance is separate and is never added to a customer's wallet."
                                else
                                    "تمام تعدادهای گفت‌وگو، تصویر، ویدیو و آهنگ تقریبی‌اند و تضمین‌شده نیستند. مبنا، نمونه‌های اعلام‌شده برای خدمات است: گفت‌وگوی معمولی با Gemini 3.8 Flash، تصویر مربع ۱۰۲۴×۱۰۲۴ با کیفیت متعادل، ویدیوی ۴ ثانیه‌ای با کیفیت اقتصادی و آهنگ در اندازه کلیپ کوتاه. مصرف واقعی با توجه به مدل انتخابی، کیفیت، طول درخواست و پاسخ و تنظیمات تولید تغییر می‌کند. مدل‌هایی که برچسب «رایگان» دارند کردیت مصرف نمی‌کنند؛ تعداد گفت‌وگوها مربوط به مدل‌های پولی است. در EMA فقط مصرف واقعی از اعتبار کاربر کم می‌شود. موجودی عملیاتی سرویس جدا از کیف پول کاربران است و به حساب آن‌ها اضافه نمی‌شود.",
                                color = Color(0xFFD6DFEA), style = MaterialTheme.typography.bodySmall,
                                textAlign = TextAlign.End, lineHeight = MaterialTheme.typography.bodySmall.lineHeight * 1.35
                            )
                        }
                    }
                } else if(page=="payment") {
                    val order = data.orders.firstOrNull { it.id == paymentOrderId }
                    Text("پرداخت و ارسال رسید",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge)
                    Text("مبلغ سفارش را دقیقاً به کارت زیر واریز کن؛ سپس فقط عکس رسید را ارسال کن.",color=Color.LightGray,textAlign=TextAlign.End)
                    order?.let { current ->
                        val amount = current.amountToman
                        val credits = (amount * 0.5).toLong()
                        Card(colors=CardDefaults.cardColors(containerColor=Color(0xFF172B42)),shape=RoundedCornerShape(18.dp)) {
                            Column(Modifier.fillMaxWidth().padding(16.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(8.dp)) {
                                Text("مبلغ قابل پرداخت",color=Color(0xFFFFD54F),fontWeight=FontWeight.Bold)
                                Text(money(amount),color=Color.White,fontWeight=FontWeight.ExtraBold,style=MaterialTheme.typography.headlineSmall)
                                Text("اعتباری که پس از تأیید دریافت می‌کنی",color=Color(0xFF9BE7C4),fontWeight=FontWeight.Bold)
                                Text(NumberFormat.getNumberInstance(Locale.US).format(credits)+" کردیت",color=Color.White,fontWeight=FontWeight.ExtraBold,style=MaterialTheme.typography.titleLarge)
                                HorizontalDivider(color=Color(0x33536B86))
                                Text("شماره کارت مقصد",color=accent,fontWeight=FontWeight.Bold)
                                Text("5022 2910 6720 7397",modifier=Modifier.fillMaxWidth(),color=Color.White,fontWeight=FontWeight.ExtraBold,textAlign=TextAlign.Center,style=MaterialTheme.typography.titleLarge.copy(textDirection=androidx.compose.ui.text.style.TextDirection.Ltr))
                                Text("به نام نعیم دهقانی · بانک پاسارگاد",color=Color.LightGray)
                                OutlinedButton(onClick={
                                    val clipboard=context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("شماره کارت EMA","5022291067207397"))
                                },modifier=Modifier.fillMaxWidth()) { Text("کپی شماره کارت") }
                            }
                        }
                        if(current.status=="pending" && !current.receiptSubmitted) {
                            OutlinedButton(onClick={activeReceiptOrderId=current.id;receiptPicker.launch(arrayOf("image/jpeg","image/png","image/webp"))},modifier=Modifier.fillMaxWidth()) {
                                Text(receiptFileNames[current.id]?.let { name -> "✓ تصویر انتخاب شد: "+name } ?: "انتخاب عکس رسید پرداخت")
                            }
                            Button(onClick={
                                scope.launch {
                                    workingOrder=current.id
                                    try {
                                        val bytes=receiptImages[current.id] ?: throw IllegalStateException("لطفاً عکس رسید را انتخاب کن.")
                                        val imagePath=client.uploadReceipt(activeAccessToken,current.id,bytes,receiptMimeTypes[current.id] ?: "image/jpeg")
                                        client.submitReceipt(activeAccessToken,current.id,imagePath)
                                        receiptImages=receiptImages-current.id;receiptMimeTypes=receiptMimeTypes-current.id;receiptFileNames=receiptFileNames-current.id
                                        refresh()
                                    } catch(e:Exception) { error=e.message ?: "ارسال رسید ناموفق بود." }
                                    finally { workingOrder="" }
                                }
                            },enabled=workingOrder.isEmpty() && receiptImages.containsKey(current.id),modifier=Modifier.fillMaxWidth()) {
                                Text(if(workingOrder==current.id) "در حال ارسال…" else "ارسال عکس رسید")
                            }
                            Text("پس از بررسی و تأیید مدیریت، کردیت به کیف پولت اضافه می‌شود.",color=Color(0xFF9BE7C4),textAlign=TextAlign.End)
                        } else {
                            Text(if(current.status=="receipt_submitted") "رسید ارسال شد؛ در انتظار تأیید مدیریت." else if(current.status=="paid") "پرداخت تأیید و کیف پول شارژ شد." else "وضعیت سفارش: "+current.status,color=Color(0xFF9BE7C4),fontWeight=FontWeight.Bold)
                        }
                    } ?: Text("در حال دریافت اطلاعات سفارش…",color=Color.LightGray)
                    OutlinedButton(onClick={page="deposit"},modifier=Modifier.fillMaxWidth()) { Text("بازگشت به بسته‌ها") }
                    OutlinedButton(onClick={page="history"},modifier=Modifier.fillMaxWidth()) { Text("مشاهده سوابق واریزی‌ها") }
                } else if (page=="usage") {
                    Text(if(isEnglish) "CREDIT USAGE" else "ریز مصرف کردیت",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium)
                    if (data.ledger.none { it.entryType == "ai_charge" }) {
                        Text(if(isEnglish) "No credit usage recorded yet." else "هنوز مصرفی از کیف پول ایما ثبت نشده است.",color=Color.LightGray)
                    }
                    data.ledger.filter { it.entryType == "ai_charge" || it.entryType == "ai_refund" }.forEach { entry ->
                        val title = when(entry.feature) {
                            "gisoo_live" -> if(isEnglish) "Live conversation" else "گفت‌وگوی زنده"
                            "product_vision", "real_price_vision" -> if(isEnglish) "Product image analysis" else "تحلیل تصویر محصول"
                            "gisoo_image", "ai_image" -> if(isEnglish) "Image generation" else "ساخت تصویر"
                            "gisoo_video", "professional_video" -> if(isEnglish) "Video generation" else "ساخت ویدیو"
                            "gisoo_music", "ai_music" -> if(isEnglish) "Music generation" else "ساخت موسیقی"
                            "gisoo_tts", "audio_tts" -> if(isEnglish) "Voice generation" else "تبدیل متن به گفتار"
                            "gisoo_sts" -> if(isEnglish) "Voice conversion" else "تغییر صدا"
                            "gisoo_stt", "audio_stt" -> if(isEnglish) "Speech recognition" else "تبدیل گفتار به متن"
                            "gisoo_chat", "ai_chat", "think_room" -> if(isEnglish) "Advanced chat" else "گفت‌وگوی پیشرفته"
                            "future_gateway" -> if(isEnglish) "Future analysis" else "تحلیل آینده"
                            "social_analytics" -> if(isEnglish) "Social media analysis" else "تحلیل شبکه‌های اجتماعی"
                            else -> when(entry.entryType) {
                                "topup" -> if(isEnglish) "Credit top-up" else "شارژ کیف پول"
                                "subscription_credit" -> if(isEnglish) "Subscription credits" else "اعتبار اشتراک"
                                "signup_gift" -> if(isEnglish) "Welcome gift" else "هدیه ثبت‌نام"
                                "admin_adjustment" -> if(isEnglish) "Account adjustment" else "اصلاح موجودی"
                                "ai_refund" -> if(isEnglish) "Returned credits" else "بازگشت کردیت"
                                else -> if(isEnglish) "EMA service" else "خدمات ایما"
                            }
                        }
                        val positive = entry.amountCredits > 0
                        Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(15.dp)) {
                            Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                                Text((if(positive) "+" else "") + NumberFormat.getNumberInstance(Locale.US).format(entry.amountCredits) + (if(isEnglish) " credits" else " کردیت"),color=if(positive) Color(0xFF9BE7C4) else Color(0xFFFFB2A8),fontWeight=FontWeight.Bold)
                                Column(Modifier.weight(1f),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(4.dp)) {
                                    Text(title,color=Color.White,fontWeight=FontWeight.SemiBold)
                                    if(entry.description.isNotBlank() && entry.entryType != "ai_charge") Text(entry.description,color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                                    Text(entry.createdAt.replace("T"," ").take(16),color=Color(0xFF9EADBF),style=MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                } else {
                    Text(if(isEnglish) "DEPOSIT HISTORY" else "سوابق واریزی‌ها",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium)
                    if(data.orders.isEmpty()) Text(if(isEnglish) "No deposits yet." else "هنوز واریزی ثبت نکرده‌ای.",color=Color.LightGray)
                    data.orders.filterNot { it.id in hiddenRejectedOrderIds }.forEach { order ->
                        val statusText = when(order.status) {
                            "paid" -> if(isEnglish) "Paid" else "پرداخت تأیید شد"
                            "rejected" -> if(isEnglish) "Rejected" else "رد شده"
                            "receipt_submitted" -> if(isEnglish) "Under review" else "در انتظار بررسی"
                            else -> if(isEnglish) "Awaiting receipt" else "در انتظار رسید"
                        }
                        val statusColor = when(order.status) {
                            "paid" -> Color(0xFF9BE7C4)
                            "rejected" -> Color(0xFFFFB2A8)
                            else -> Color(0xFFFFD18A)
                        }
                        Card(onClick = { selectedOrderId = order.id }, colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(14.dp)) {
                            Row(Modifier.fillMaxWidth().padding(horizontal=14.dp, vertical=11.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.SpaceBetween) {
                                Column(horizontalAlignment=Alignment.End, verticalArrangement=Arrangement.spacedBy(3.dp)) {
                                    Text(money(order.amountToman),color=Color.White,fontWeight=FontWeight.Bold)
                                    Text(statusText,color=statusColor,style=MaterialTheme.typography.labelSmall,fontWeight=FontWeight.SemiBold)
                                }
                                Text(if(isEnglish) "Details  ›" else "مشاهده جزئیات  ‹",color=accent,style=MaterialTheme.typography.labelMedium)
                            }
                        }
                        if (order.status == "rejected" || (order.status == "pending" && !order.receiptSubmitted)) {
                            TextButton(onClick = {
                                scope.launch {
                                    workingOrder = order.id
                                    try {
                                        client.deleteOrder(activeAccessToken, order.id)
                                        hiddenRejectedOrderIds = (hiddenRejectedOrderIds + order.id).toSet()
                                        context.getSharedPreferences("ema_wallet_ui", 0).edit()
                                            .putStringSet("hidden_payment_orders", hiddenRejectedOrderIds.toMutableSet())
                                            .apply()
                                        if (selectedOrderId == order.id) selectedOrderId = ""
                                        refresh()
                                    } catch (e: Exception) {
                                        error = e.message ?: if(isEnglish) "Could not delete this payment order." else "حذف سفارش پرداخت انجام نشد."
                                    } finally {
                                        workingOrder = ""
                                    }
                                }
                            }, enabled = workingOrder.isEmpty(), contentPadding = PaddingValues(horizontal = 4.dp)) {
                                Text(if(workingOrder == order.id) "…" else if(isEnglish) "Delete" else "حذف", color = Color(0xFFFFB2A8), style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                    val selectedOrder = data.orders.firstOrNull { it.id == selectedOrderId }
                    if (selectedOrder != null) {
                        val detailStatus = when(selectedOrder.status) {
                            "paid" -> if(isEnglish) "Payment confirmed and wallet credited" else "پرداخت تأیید و کیف پول شارژ شده است"
                            "rejected" -> if(isEnglish) "Receipt rejected" else "رسید پرداخت رد شده است"
                            "receipt_submitted" -> if(isEnglish) "Receipt submitted; awaiting review" else "رسید ارسال شده و منتظر بررسی است"
                            else -> if(isEnglish) "Awaiting receipt" else "در انتظار ارسال رسید"
                        }
                        AlertDialog(
                            onDismissRequest = { selectedOrderId = "" },
                            containerColor = panel,
                            title = { Text(if(isEnglish) "Payment details" else "جزئیات پرداخت", color = Color.White) },
                            text = {
                                Column(verticalArrangement = Arrangement.spacedBy(9.dp), horizontalAlignment = Alignment.End) {
                                    Text(money(selectedOrder.amountToman), color = Color.White, fontWeight = FontWeight.Bold)
                                    Text(detailStatus, color = accent)
                                    Text((if(isEnglish) "Order ID: " else "شناسه سفارش: ") + selectedOrder.id, color = Color.LightGray, style = MaterialTheme.typography.bodySmall)
                                    if(selectedOrder.rejectionReason.isNotBlank()) {
                                        Text(if(isEnglish) "Admin note" else "توضیح مدیر", color = Color(0xFFFFB2A8), fontWeight = FontWeight.Bold)
                                        Text(selectedOrder.rejectionReason, color = Color.White, textAlign = TextAlign.End)
                                    }
                                    if(selectedOrder.receiptSubmitted) Text(if(isEnglish) "Your receipt has been received." else "رسید شما دریافت شده است.", color = Color.LightGray, style = MaterialTheme.typography.bodySmall)
                                }
                            },
                            confirmButton = { TextButton(onClick = { selectedOrderId = "" }) { Text(if(isEnglish) "Close" else "بستن", color = accent) } }
                        )
                    }
                }
            }
            if(error.isNotBlank()) Text(error,color=Color(0xFFFFB2A8),style=MaterialTheme.typography.bodySmall)
            if(loading && snapshot!=null) LinearProgressIndicator(Modifier.fillMaxWidth(),color=accent)
            if (showTelegramLinkDialog) {
                AlertDialog(
                    onDismissRequest = { showTelegramLinkDialog = false },
                    containerColor = panel,
                    title = { Text(if (isEnglish) "Link your EMA account to Telegram" else "اتصال حساب ایما به تلگرام", color = Color.White) },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp), horizontalAlignment = Alignment.End) {
                            Text(if (isEnglish) "Open the official EMA Telegram bot and send this one-time command. The code expires in 10 minutes." else "ربات رسمی ایما را در تلگرام باز کن و دستور زیر را برایش بفرست. این کد فقط ۱۰ دقیقه اعتبار دارد.", color = Color.White, textAlign = TextAlign.End)
                            Text("/link " + telegramLinkCode, color = accent, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                            Text(if (isEnglish) "Never share this code with anyone else." else "این کد را در اختیار هیچ‌کس دیگری قرار نده.", color = Color(0xFFFFD18A), style = MaterialTheme.typography.bodySmall)
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = {
                            val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as ClipboardManager
                            clipboard.setPrimaryClip(ClipData.newPlainText("EMA Telegram link", "/link " + telegramLinkCode))
                            showTelegramLinkDialog = false
                            Toast.makeText(context, if (isEnglish) "Command copied" else "دستور اتصال کپی شد", Toast.LENGTH_SHORT).show()
                        }) { Text(if (isEnglish) "Copy command" else "کپی دستور", color = accent) }
                    },
                    dismissButton = { TextButton(onClick = { showTelegramLinkDialog = false }) { Text(if (isEnglish) "Close" else "بستن", color = Color.LightGray) } }
                )
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

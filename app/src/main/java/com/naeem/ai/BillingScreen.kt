package com.naeem.ai

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material.icons.filled.MusicNote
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

private data class ProviderUsageEstimate(
    val chats: Int,
    val images: Int,
    val videos: Int,
    val songs: Int
)

private data class ProviderUsageTier(
    val credits: Long,
    val chats: Int,
    val images: Int,
    val videos: Int,
    val songs: Int
)

private fun estimateProviderUsage(credits: Long): ProviderUsageEstimate {
    val tiers = listOf(
        ProviderUsageTier(500_000L, 280, 130, 5, 29),
        GisooUsageTier(1_000_000L, 580, 260, 10, 58),
        GisooUsageTier(3_000_000L, 1_700, 790, 32, 170),
        GisooUsageTier(5_000_000L, 2_900, 1_300, 53, 290)
    )
    if (credits <= 0L) return ProviderUsageEstimate(0, 0, 0, 0)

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
private fun UsageMetric(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, count: Int, tint: Color, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        color = tint.copy(alpha = .09f),
        shape = RoundedCornerShape(11.dp),
        border = BorderStroke(1.dp, tint.copy(alpha = .20f))
    ) {
        Column(
            Modifier.padding(horizontal = 4.dp, vertical = 7.dp).fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(16.dp))
            Text(NumberFormat.getNumberInstance(Locale.US).format(count), color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
            Text(label, color = Color(0xFFB9C8D9), style = MaterialTheme.typography.labelSmall, maxLines = 1)
        }
    }
}

@Composable
fun BillingScreen(accessToken:String,gatewayUrl:String,isEnglish:Boolean,onClose:()->Unit,accessTokenProvider:suspend ()->String={accessToken},accessTokenRefreshProvider:suspend ()->String=accessTokenProvider) {
    val client=remember(gatewayUrl) { BillingClient(gatewayUrl) }
    val scope= rememberCoroutineScope()
    val context=LocalContext.current
    var hiddenRejectedOrderIds by remember {
        mutableStateOf(context.getSharedPreferences("ema_wallet_ui", 0).getStringSet("hidden_rejected_orders", emptySet())?.toSet().orEmpty())
    }
    var snapshot by remember { mutableStateOf<BillingSnapshot?>(null) }
    var activeAccessToken by remember(accessToken) { mutableStateOf(accessToken) }
    var liveImagePricing by remember { mutableStateOf<JSONObject?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf("") }
    var topupAmount by remember { mutableStateOf("1000000") }
    var receiptDrafts by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    var workingOrder by remember { mutableStateOf("") }
    var retryKeys by remember { mutableStateOf<Map<String,String>>(emptyMap()) }
    var showAdminPanel by remember { mutableStateOf(false) }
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
    fun createOrder(purpose:String,amount:Long=0,planId:String?=null) {
        val actionKey = if (purpose=="subscription") "subscription:"+planId else "wallet_topup:"+amount
        val requestKey = retryKeys[actionKey] ?: UUID.randomUUID().toString()
        retryKeys = retryKeys + (actionKey to requestKey)
        scope.launch {
            workingOrder=planId ?: purpose; error=""
            try {
                try { client.createOrder(activeAccessToken,purpose,amount,planId,requestKey) } catch (first: Exception) {
                    if (!first.message.orEmpty().contains("401")) throw first
                    activeAccessToken = accessTokenRefreshProvider()
                    client.createOrder(activeAccessToken,purpose,amount,planId,requestKey)
                }
                retryKeys = retryKeys - actionKey
                refresh()
            } catch(e:Exception) { error=e.message ?: "خطا در ساخت سفارش" }
            finally { workingOrder="" }
        }
    }
    val panel=Color(0xFF10243B)
    val accent=Color(0xFF8CC4FF)
    var page by remember { mutableStateOf("home") }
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
                    Text(if(isEnglish) "Four clear packages. One wallet for all EMA services." else "چهار بسته مشخص برای استفاده از خدمات هوشمند ایما؛ اعتبار خریداری‌شده در کیف پولت ثبت می‌شود.",color=Color.LightGray,textAlign=TextAlign.End)
                    val packages = listOf(
                        listOf("1000000","۱ میلیون تومان"),
                        listOf("2000000","۲ میلیون تومان"),
                        listOf("6000000","۶ میلیون تومان"),
                        listOf("10000000","۱۰ میلیون تومان")
                    )
                    packages.forEachIndexed { index, item ->
                        val selected = topupAmount == item[0]
                        val featured = index == 2
                        Card(
                            onClick = { topupAmount = item[0] },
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
                                val packageCredits = ((item[0].toLongOrNull() ?: 0L) * data.catalog.creditsPerToman).toLong()
                                val usage = estimateProviderUsage(packageCredits)
                                Text(
                                    (if (isEnglish) "You receive: " else "اعتبار دریافتی: ") +
                                        NumberFormat.getNumberInstance(Locale.US).format(packageCredits) +
                                        (if (isEnglish) " EMA credits" else " کردیت ایما"),
                                    color = accent, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.End
                                )
                                Text(if (isEnglish) "Approximate usage with this package" else "برآورد تقریبی خدمات این بسته", color = Color(0xFFB9C8D9), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelMedium)
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    UsageMetric(Icons.Default.Chat, if (isEnglish) "Chats" else "گفت‌وگو", usage.chats, accent, Modifier.weight(1f))
                                    UsageMetric(Icons.Default.Image, if (isEnglish) "Images" else "تصویر", usage.images, accent, Modifier.weight(1f))
                                    UsageMetric(Icons.Default.VideoLibrary, if (isEnglish) "Videos" else "ویدیو", usage.videos, accent, Modifier.weight(1f))
                                    UsageMetric(Icons.Default.MusicNote, if (isEnglish) "Music" else "آهنگ", usage.songs, accent, Modifier.weight(1f))
                                }
                                HorizontalDivider(color = Color(0x33536B86))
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
                                    "All chat, image, video and music counts are estimates, not guarantees. They are based on reference usage examples: ordinary chat with Gemini 3.8 Flash, a 1024×1024 square image at balanced quality, a 4-second video at economical quality, and a short music clip. Actual usage varies with the selected model, quality, prompt and response length, and generation settings. Free-labelled models do not consume credits; the chat estimate refers to paid models. EMA deducts credits according to actual usage. The provider's operational balance is separate and is never added to a customer's wallet."
                                else
                                    "تمام تعدادهای گفت‌وگو، تصویر، ویدیو و آهنگ تقریبی‌اند و تضمین‌شده نیستند. این برآورد بر اساس نمونه‌های مرجع مصرف تهیه شده است: گفت‌وگوی معمولی با Gemini 3.8 Flash، تصویر مربع ۱۰۲۴×۱۰۲۴ با کیفیت متعادل، ویدیوی ۴ ثانیه‌ای با کیفیت اقتصادی و آهنگ در اندازه یک کلیپ کوتاه. مصرف واقعی با توجه به مدل انتخابی، کیفیت، طول درخواست و پاسخ و تنظیمات تولید تغییر می‌کند. مدل‌هایی که برچسب «رایگان» دارند کردیت مصرف نمی‌کنند؛ تعداد گفت‌وگوها مربوط به مدل‌های پولی است. در EMA فقط مصرف واقعی از اعتبار کاربر کم می‌شود. موجودی عملیاتی ارائه‌دهنده سرویس جدا از کیف پول کاربران است و به حساب آن‌ها اضافه نمی‌شود.",
                                color = Color(0xFFD6DFEA), style = MaterialTheme.typography.bodySmall,
                                textAlign = TextAlign.End, lineHeight = MaterialTheme.typography.bodySmall.lineHeight * 1.35
                            )
                        }
                    }
                    Button(
                        onClick = { createOrder("wallet_topup", topupAmount.toLong()) },
                        enabled = data.catalog.creditPurchaseEnabled && workingOrder.isEmpty(),
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9C3540), contentColor = Color.White),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Text(if (workingOrder.isNotEmpty()) "…" else if (isEnglish) "Continue to payment" else "ثبت سفارش و ادامه پرداخت", fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 5.dp))
                    }
                    val cleanPaymentInstructions = data.catalog.paymentInstructions.lines()
                        .filterNot { line ->
                            val normalized = line.lowercase()
                            normalized.contains("http://") || normalized.contains("https://") || normalized.contains("www.") ||
                                normalized.contains("گیسو") || normalized.contains("gisoo") ||
                                normalized.contains("۵۰۰ هزار") || normalized.contains("۱۰۰ هزار") ||
                                normalized.contains("۵۰۰،۰۰۰") || normalized.contains("۱۰۰،۰۰۰") ||
                                normalized.contains("۵۰۰٬۰۰۰") || normalized.contains("۱۰۰٬۰۰۰") ||
                                normalized.contains("500,000") || normalized.contains("100,000") ||
                                normalized.contains("500000") || normalized.contains("100000")
                        }.joinToString("\n").trim()
                    if(cleanPaymentInstructions.isNotBlank()) Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(8.dp)) {
                            Text(if(isEnglish) "Bank transfer details" else "اطلاعات واریز",color=accent,fontWeight=FontWeight.Bold)
                            Text(cleanPaymentInstructions,color=Color.White,textAlign=TextAlign.End)
                        }
                    }
                    data.orders.filter { it.status=="pending" && !it.receiptSubmitted }.forEach { order ->
                        Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(18.dp)) {
                            Column(Modifier.fillMaxWidth().padding(15.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(9.dp)) {
                                Text("سفارش "+money(order.amountToman),color=Color.White,fontWeight=FontWeight.Bold)
                                OutlinedTextField(value=receiptDrafts[order.id].orEmpty(),onValueChange={receiptDrafts=receiptDrafts+(order.id to it)},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(if(isEnglish) "Tracking number" else "شماره پیگیری واریز")})
                                OutlinedButton(onClick={activeReceiptOrderId=order.id;receiptPicker.launch(arrayOf("image/jpeg","image/png","image/webp"))},modifier=Modifier.fillMaxWidth()) { Text(receiptFileNames[order.id]?.let { "✓ تصویر انتخاب شد: "+it } ?: if(isEnglish) "Choose receipt photo" else "انتخاب تصویر فیش واریزی") }
                                Button(onClick={
                                    scope.launch {
                                        workingOrder=order.id
                                        try {
                                            val bytes=receiptImages[order.id] ?: throw IllegalStateException("لطفاً تصویر فیش را انتخاب کن.")
                                            val imagePath=client.uploadReceipt(activeAccessToken,order.id,bytes,receiptMimeTypes[order.id] ?: "image/jpeg")
                                            client.submitReceipt(activeAccessToken,order.id,receiptDrafts[order.id].orEmpty(),imagePath)
                                            receiptDrafts=receiptDrafts-order.id;receiptImages=receiptImages-order.id;receiptMimeTypes=receiptMimeTypes-order.id;receiptFileNames=receiptFileNames-order.id
                                            refresh()
                                        } catch(e:Exception) { error=e.message ?: "ارسال رسید ناموفق بود." }
                                        finally { workingOrder="" }
                                    }
                                },enabled=workingOrder.isEmpty() && receiptDrafts[order.id].orEmpty().trim().length>=3 && receiptImages.containsKey(order.id),modifier=Modifier.fillMaxWidth()) { Text(if(workingOrder==order.id) "در حال ارسال…" else if(isEnglish) "Send receipt for review" else "ارسال فیش برای بررسی") }
                                Text(if(isEnglish) "Your receipt is private. Review takes up to 24 hours." else "رسید شما خصوصی است و فقط مدیر ایما آن را می‌بیند. درخواست حداکثر تا ۲۴ ساعت بررسی می‌شود؛ پس از تأیید، اعتبار به حساب اضافه خواهد شد.",color=Color(0xFF9BE7C4),style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.End)
                            }
                        }
                    }
                    if(!data.catalog.creditPurchaseEnabled) Text(if(isEnglish) "Deposits are temporarily unavailable." else "شارژ کیف پول موقتاً غیرفعال است؛ تنظیمات اعتبار باید توسط مدیر تکمیل شود.",color=Color(0xFFFFD18A),textAlign=TextAlign.End)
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
                    data.orders.filterNot { it.status == "rejected" && it.id in hiddenRejectedOrderIds }.forEach { order ->
                        Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(16.dp)) {
                            Column(Modifier.fillMaxWidth().padding(14.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(7.dp)) {
                                Text(money(order.amountToman),color=Color.White,fontWeight=FontWeight.Bold)
                                val statusText=when(order.status) { "paid" -> "تأیید و اعتباردهی شد"; "rejected" -> "رسید رد شد"; "receipt_submitted" -> "در انتظار تأیید مدیر"; else -> "در انتظار ارسال رسید" }
                                Text(if(isEnglish) order.status else statusText,color=when(order.status) {"paid"->Color(0xFF9BE7C4);"rejected"->Color(0xFFFFB2A8);else->Color(0xFFFFD18A)},fontWeight=FontWeight.SemiBold)
                                if(order.rejectionReason.isNotBlank()) {
                                    Text(if(isEnglish) "Admin note" else "توضیح مدیر:",color=Color(0xFFFFB2A8),fontWeight=FontWeight.Bold)
                                    Text(order.rejectionReason,color=Color.White,textAlign=TextAlign.End)
                                }
                                if(order.status=="receipt_submitted") Text(if(isEnglish) "We will review your receipt within 24 hours." else "رسید شما حداکثر تا ۲۴ ساعت بررسی می‌شود.",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                                if(order.status=="rejected") {
                                    TextButton(
                                        onClick = {
                                            hiddenRejectedOrderIds = (hiddenRejectedOrderIds + order.id).toSet()
                                            context.getSharedPreferences("ema_wallet_ui", 0).edit()
                                                .putStringSet("hidden_rejected_orders", hiddenRejectedOrderIds.toMutableSet())
                                                .apply()
                                        },
                                        contentPadding = PaddingValues(horizontal = 4.dp)
                                    ) { Text(if(isEnglish) "Remove from history" else "پاک کردن از سوابق", color = Color(0xFFFFB2A8)) }
                                }
                            }
                        }
                    }
                }
            }
            if(error.isNotBlank()) Text(error,color=Color(0xFFFFB2A8),style=MaterialTheme.typography.bodySmall)
            if(loading && snapshot!=null) LinearProgressIndicator(Modifier.fillMaxWidth(),color=accent)
            Spacer(Modifier.height(16.dp))
        }
    }
}

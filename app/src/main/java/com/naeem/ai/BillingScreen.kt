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

@Composable
fun BillingScreen(accessToken:String,gatewayUrl:String,isEnglish:Boolean,onClose:()->Unit) {
    val client=remember(gatewayUrl) { BillingClient(gatewayUrl) }
    val scope= rememberCoroutineScope()
    val context=LocalContext.current
    var snapshot by remember { mutableStateOf<BillingSnapshot?>(null) }
    var liveImagePricing by remember { mutableStateOf<JSONObject?>(null) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf("") }
    var topupAmount by remember { mutableStateOf("500000") }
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
                snapshot=client.load(accessToken)
                liveImagePricing=runCatching { client.liveModelPrices(accessToken,"image") }.getOrNull()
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
                client.createOrder(accessToken,purpose,amount,planId,requestKey)
                retryKeys = retryKeys - actionKey
                refresh()
            } catch(e:Exception) { error=e.message ?: "خطا در ساخت سفارش" }
            finally { workingOrder="" }
        }
    }
    val panel=Color(0xFF10243B)
    val accent=Color(0xFF8CC4FF)
    if (showAdminPanel) {
        AdminBillingScreen(client,accessToken,isEnglish) { showAdminPanel=false }
    } else {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            IconButton(onClick=onClose) { Icon(Icons.Default.ArrowBack,null,tint=accent) }
            Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                Text(if(isEnglish) "EMA WALLET" else "کیف پول ایما",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge)
                Text(if(isEnglish) "AI credit and Professional plan" else "اعتبار هوش مصنوعی و اشتراک حرفه‌ای",color=accent,style=MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.Default.AccountBalanceWallet,null,tint=accent,modifier=Modifier.size(28.dp))
            IconButton(onClick={refresh()},enabled=!loading) { Icon(Icons.Default.Refresh,null,tint=accent) }
        }
        if(snapshot?.catalog?.isAdmin == true) {
            OutlinedButton(onClick={showAdminPanel=true},modifier=Modifier.fillMaxWidth()) {
                Text(if(isEnglish) "Open owner admin console" else "ورود به پنل مدیریت مجموعه")
            }
        }
        if(loading && snapshot==null) Box(Modifier.fillMaxWidth().padding(40.dp),contentAlignment=Alignment.Center) { CircularProgressIndicator(color=accent) }
        snapshot?.let { data ->
            Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(22.dp),border=BorderStroke(1.dp,accent.copy(alpha=.45f))) {
                Column(Modifier.fillMaxWidth().padding(20.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(6.dp)) {
                    Text(if(isEnglish) "Available credits" else "موجودی کردیت",color=Color(0xFFB9C8D9))
                    Text(NumberFormat.getNumberInstance(Locale.US).format(data.catalog.balanceCredits)+(if(isEnglish) " credits" else " کردیت"),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.headlineMedium)
                    if(data.catalog.balanceCredits == 10000L) Text(if(isEnglish) "10,000 signup gift credits" else "۱۰٬۰۰۰ کردیت هدیه ثبت‌نام",color=Color(0xFF9BE7C4),style=MaterialTheme.typography.bodySmall)
                    Text(data.catalog.subscriptionName?.let { if(isEnglish) "Active plan: "+it else "اشتراک فعال: "+it } ?: if(isEnglish) "No active Professional plan" else "اشتراک حرفه‌ای فعالی نداری",color=accent,style=MaterialTheme.typography.bodySmall)
                }
            }
            if(data.catalog.balanceCredits <= 0L) {
                Card(colors=CardDefaults.cardColors(containerColor=Color(0xFF3A2028)),shape=RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(5.dp)) {
                        Text(if(isEnglish) "Your credits are finished" else "کردیت شما تمام شده است",color=Color(0xFFFFC4B8),fontWeight=FontWeight.Bold)
                        Text(if(isEnglish) "Buy credits to continue using paid AI features." else "برای ادامه استفاده از قابلیت‌های پولی هوش مصنوعی، کیف پول را با خرید کردیت شارژ کن.",color=Color.White,textAlign=TextAlign.End)
                    }
                }
            }
            liveImagePricing?.let { pricing ->
                val models=pricing.optJSONArray("models") ?: JSONArray()
                val rate=pricing.optDouble("exchange_rate_toman_per_usd",0.0).toLong()
                val margin=pricing.optInt("markup_bps",5000)/100
                Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(18.dp),border=BorderStroke(1.dp,Color(0xFF4E806F))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(6.dp)) {
                        Text(if(isEnglish) "Live NetArz pricing" else "قیمت‌گذاری زنده نت‌ارز",color=Color(0xFF9BE7C4),fontWeight=FontWeight.Bold)
                        Text((if(isEnglish) "USD rate: " else "نرخ روز دلار: ")+money(rate),color=Color.White,style=MaterialTheme.typography.bodySmall)
                        Text((if(isEnglish) "EMA margin: " else "سهم ایما: ")+margin.toString()+"٪",color=accent,style=MaterialTheme.typography.bodySmall)
                        Text(if(isEnglish) "Image model prices refresh from NetArz automatically. The wallet is charged at provider cost × 1.5." else "قیمت مدل‌های تصویر خودکار از نت‌ارز خوانده می‌شود؛ مبلغ مصرف از کیف پول برابر هزینه واقعی سرویس × ۱٫۵ است.",color=Color.LightGray,style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.End)
                        for(i in 0 until minOf(models.length(),4)) {
                            val item=models.optJSONObject(i) ?: continue
                            Text(item.optString("id"),color=Color.White,fontWeight=FontWeight.SemiBold,style=MaterialTheme.typography.bodySmall)
                            val retail=item.optJSONObject("customer_pricing_toman")
                            if(retail!=null) {
                                val labels=retail.keys().asSequence().take(3).map { key ->
                                    val value=retail.opt(key)
                                    if(value is Number) key+": "+money(value.toLong()) else key
                                }.toList()
                                if(labels.isNotEmpty()) Text(labels.joinToString(" · "),color=Color.LightGray,style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.End)
                            }
                        }
                    }
                }
            }
            Text(if(isEnglish) "Professional plans" else "اشتراک حرفه‌ای",color=Color.White,fontWeight=FontWeight.Bold)
            if(data.catalog.paymentInstructions.isBlank()) {
                Text(if(isEnglish) "Payment details are not configured yet. Please check back later." else "اطلاعات واریز هنوز توسط مدیریت ثبت نشده است؛ بعداً دوباره مراجعه کن.",color=Color(0xFFFFD18A),modifier=Modifier.fillMaxWidth(),textAlign=TextAlign.End)
            }
            if(data.catalog.plans.isEmpty()) Text(if(isEnglish) "Plans are not available yet." else "فعلاً پلن فعالی برای خرید تنظیم نشده است.",color=Color.LightGray)
            data.catalog.plans.forEach { plan ->
                Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(18.dp)) {
                    Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically) {
                        Button(onClick={createOrder("subscription",planId=plan.id)},enabled=workingOrder.isEmpty() && data.catalog.paymentInstructions.isNotBlank()) { Text(if(workingOrder==plan.id) "…" else if(data.catalog.paymentInstructions.isBlank()) if(isEnglish) "Unavailable" else "غیرفعال" else if(isEnglish) "Order" else "ثبت سفارش") }
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f),horizontalAlignment=Alignment.End) {
                            Text(plan.name,color=Color.White,fontWeight=FontWeight.SemiBold)
                            Text(money(plan.priceToman),color=accent)
                            Text(if(isEnglish) plan.durationDays.toString()+" days · "+plan.aiCreditPercent+"% AI credit" else plan.durationDays.toString()+" روز · "+plan.aiCreditPercent+"٪ اعتبار AI",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
            Text(if(isEnglish) "Top up AI credit" else "شارژ اعتبار هوش مصنوعی",color=Color.White,fontWeight=FontWeight.Bold)
            if(!data.catalog.creditPurchaseEnabled) {
                Text(if(isEnglish) "Credit purchases will open after the administrator configures the credit conversion rate." else "خرید کردیت پس از تنظیم نرخ تبدیل توسط مدیر فعال می‌شود.",color=Color(0xFFFFD18A),textAlign=TextAlign.End,modifier=Modifier.fillMaxWidth())
            }
            OutlinedTextField(value=topupAmount,onValueChange={topupAmount=it.filter(Char::isDigit).take(12)},modifier=Modifier.fillMaxWidth(),singleLine=true,enabled=data.catalog.creditPurchaseEnabled,label={Text(if(isEnglish) "Payment amount in toman" else "مبلغ پرداخت به تومان")})
            Text((if(isEnglish) "Minimum payment: " else "حداقل مبلغ پرداخت: ")+money(data.catalog.minTopupToman)+" · "+(if(isEnglish) "Maximum: " else "حداکثر: ")+money(data.catalog.maxTopupToman),color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
            Button(onClick={topupAmount.toLongOrNull()?.let { createOrder("wallet_topup",it) }},enabled=data.catalog.creditPurchaseEnabled && workingOrder.isEmpty() && (topupAmount.toLongOrNull() ?: 0L)>=data.catalog.minTopupToman,modifier=Modifier.fillMaxWidth()) { Text(if(isEnglish) "Create credit purchase order" else "ساخت سفارش خرید کردیت") }
            if(data.catalog.paymentInstructions.isNotBlank()) {
                Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp),horizontalAlignment=Alignment.End) {
                        Text(if(isEnglish) "Payment instructions" else "اطلاعات پرداخت",color=accent,fontWeight=FontWeight.Bold)
                        Text(data.catalog.paymentInstructions,color=Color.White,textAlign=TextAlign.End)
                    }
                }
            }
            Text(if(isEnglish) "Payment orders" else "سفارش‌های پرداخت",color=Color.White,fontWeight=FontWeight.Bold)
            if(data.orders.isEmpty()) Text(if(isEnglish) "No payment orders yet." else "هنوز سفارشی ثبت نکرده‌ای.",color=Color.LightGray)
            data.orders.forEach { order ->
                Card(colors=CardDefaults.cardColors(containerColor=panel),shape=RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(13.dp),verticalArrangement=Arrangement.spacedBy(7.dp),horizontalAlignment=Alignment.End) {
                        Text(money(order.amountToman),color=Color.White,fontWeight=FontWeight.Bold)
                        Text((if(order.purpose=="subscription") if(isEnglish) "Subscription" else "اشتراک" else if(isEnglish) "AI wallet top-up" else "شارژ کیف پول")+" · "+when(order.status) {
                            "paid" -> if(isEnglish) "Paid" else "پرداخت تأیید شد"
                            "rejected" -> if(isEnglish) "Rejected" else "رد شد"
                            "receipt_submitted" -> if(isEnglish) "Receipt submitted · awaiting review" else "رسید ثبت شده · در انتظار بررسی مدیر"
                            else -> if(isEnglish) "Pending" else "در انتظار بررسی"
                        },color=accent)
                        if(order.rejectionReason.isNotBlank()) Text(order.rejectionReason,color=Color(0xFFFFB2A8))
                        if(order.status=="pending" && !order.receiptSubmitted) {
                            OutlinedTextField(value=receiptDrafts[order.id].orEmpty(),onValueChange={receiptDrafts=receiptDrafts+(order.id to it)},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(if(isEnglish) "Receipt / tracking number" else "شماره پیگیری یا مرجع پرداخت")})
                            OutlinedButton(onClick={activeReceiptOrderId=order.id; receiptPicker.launch(arrayOf("image/jpeg","image/png","image/webp"))},modifier=Modifier.fillMaxWidth()) {
                                Text(receiptFileNames[order.id]?.let { if(isEnglish) "Selected: "+it else "تصویر انتخاب شد: "+it } ?: if(isEnglish) "Choose receipt image" else "انتخاب عکس رسید")
                            }
                            Button(onClick={
                                scope.launch {
                                    workingOrder=order.id
                                    try {
                                        val bytes=receiptImages[order.id] ?: throw IllegalStateException("لطفاً عکس رسید پرداخت را انتخاب کن.")
                                        val mime=receiptMimeTypes[order.id] ?: "image/jpeg"
                                        val imagePath=client.uploadReceipt(accessToken,order.id,bytes,mime)
                                        client.submitReceipt(accessToken,order.id,receiptDrafts[order.id].orEmpty(),imagePath)
                                        receiptDrafts=receiptDrafts-order.id
                                        receiptImages=receiptImages-order.id
                                        receiptMimeTypes=receiptMimeTypes-order.id
                                        receiptFileNames=receiptFileNames-order.id
                                        refresh()
                                    } catch(e:Exception) { error=e.message ?: "ثبت رسید ناموفق بود." }
                                    finally { workingOrder="" }
                                }
                            },enabled=workingOrder.isEmpty() && receiptDrafts[order.id].orEmpty().trim().length>=3 && receiptImages.containsKey(order.id)) {
                                Text(if(workingOrder==order.id) "…" else if(isEnglish) "Upload & submit receipt" else "ارسال تصویر و ثبت رسید")
                            }
                            Text(if(isEnglish) "JPG, PNG or WEBP · max 5 MB. Your receipt is private and visible only to you and EMA admins." else "فرمت JPG، PNG یا WEBP · حداکثر ۵ مگابایت. تصویر رسید خصوصی است و فقط شما و مدیران ایما آن را می‌بینید.",color=Color.LightGray,style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.End)
                        } else if(order.status=="receipt_submitted" || (order.status=="pending" && order.receiptSubmitted)) Text(if(isEnglish) "Receipt submitted · awaiting review" else "رسید ثبت شده · در انتظار بررسی مدیر",color=Color.LightGray,style=MaterialTheme.typography.bodySmall)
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

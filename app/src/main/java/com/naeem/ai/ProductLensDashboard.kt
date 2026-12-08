package com.naeem.ai

import android.graphics.Bitmap
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.TimeUnit

private data class ProductPrice(val amount: Double, val currency: String, val label: String)
private data class ProductOffer(val finding: WebFinding, val price: ProductPrice?)

private fun extractProductPrice(text: String): ProductPrice? {
    val normalized = text
        .replace('۰', '0').replace('۱', '1').replace('۲', '2').replace('۳', '3').replace('۴', '4')
        .replace('۵', '5').replace('۶', '6').replace('۷', '7').replace('۸', '8').replace('۹', '9')
        .replace('٠', '0').replace('١', '1').replace('٢', '2').replace('٣', '3').replace('٤', '4')
        .replace('٥', '5').replace('٦', '6').replace('٧', '7').replace('٨', '8').replace('٩', '9')
    val pattern = Regex(
        """(?i)([0-9][0-9,٬. ]{1,15})\s*(تومان|تومن|ریال|rial|irr|usd|eur|دلار|\$|€)|(\$|€)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)"""
    )
    val match = pattern.find(normalized) ?: return null
    val currencyRaw = (match.groups[2]?.value ?: match.groups[3]?.value).orEmpty().lowercase()
    val numberRaw = (match.groups[1]?.value ?: match.groups[4]?.value).orEmpty().trim()
    val currency = when {
        currencyRaw.contains("ریال") || currencyRaw == "rial" || currencyRaw == "irr" -> "تومان"
        currencyRaw.contains("تومان") || currencyRaw.contains("تومن") -> "تومان"
        currencyRaw == "usd" || currencyRaw == "دلار" || currencyRaw == "$" -> "USD"
        currencyRaw == "eur" || currencyRaw == "€" -> "EUR"
        else -> return null
    }
    val compact = numberRaw.replace(",", "").replace("٬", "").replace(" ", "")
    val numericText = if (currency == "تومان") compact.replace(".", "") else compact
    var amount = numericText.toDoubleOrNull() ?: return null
    if (currencyRaw.contains("ریال") || currencyRaw == "rial" || currencyRaw == "irr") amount /= 10.0
    if (amount <= 0.0 || amount > 1.0e15) return null
    val shown = if (currency == "تومان") "%,.0f تومان".format(java.util.Locale.US, amount)
        else "%,.2f %s".format(java.util.Locale.US, amount, currency)
    return ProductPrice(amount, currency, shown)
}

private fun productOffer(finding: WebFinding) =
    ProductOffer(finding, extractProductPrice(finding.title + " " + finding.snippet))

@Composable
fun ProductLensDashboard(onClose: () -> Unit, gatewayUrl: String, accessToken: String) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    var bitmap by remember { mutableStateOf<Bitmap?>(null) }
    var status by remember { mutableStateOf("از محصول عکس بگیر یا تصویرش را از گالری انتخاب کن.") }
    var loading by remember { mutableStateOf(false) }
    var productName by remember { mutableStateOf("") }
    var brand by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var searchQuery by remember { mutableStateOf("") }
    var iranOffers by remember { mutableStateOf<List<ProductOffer>>(emptyList()) }
    var globalOffers by remember { mutableStateOf<List<ProductOffer>>(emptyList()) }
    var marketTab by remember { mutableStateOf("ایران") }
    var paidAnalysisEnabled by remember { mutableStateOf(false) }
    var showAnalysisCostConfirm by remember { mutableStateOf(false) }
    var estimatedAnalysisCredits by remember { mutableLongStateOf(0L) }
    var analysisCanAfford by remember { mutableStateOf(false) }
    var showCamera by remember { mutableStateOf(false) }
    val client = remember {
        OkHttpClient.Builder().connectTimeout(25, TimeUnit.SECONDS).readTimeout(90, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS).build()
    }
    val searchClient = remember { DeepSearchClient() }

    fun loadImage(uri: Uri) {
        scope.launch {
            runCatching { withContext(Dispatchers.IO) { decodeSampledImage(context, uri, 1600) } }
                .onSuccess {
                    bitmap = it
                    iranOffers = emptyList()
                    globalOffers = emptyList()
                    productName = ""
                    brand = ""
                    category = ""
                    description = ""
                    status = if (it == null) "خواندن تصویر ممکن نشد." else "تصویر آماده است؛ شناسایی و مقایسه قیمت را بزن."
                }
                .onFailure { status = it.message ?: "باز کردن تصویر ناموفق بود." }
        }
    }

    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        uri?.let(::loadImage)
    }

    suspend fun searchMarket(query: String, market: String): List<ProductOffer> {
        val phrase = if (market == "ایران") {
            "$query قیمت خرید تومان ترب ایمالز دیجی‌کالا فروشگاه ایرانی"
        } else {
            "$query price buy USD EUR Amazon eBay Walmart official store"
        }
        return searchClient.search(phrase, 10, gatewayUrl, accessToken).map(::productOffer)
    }

    suspend fun compareMarkets(query: String) {
        status = "در حال جست‌وجوی فروشگاه‌های ایرانی و خارجی…"
        val (iran, global) = coroutineScope {
            val iranTask = async { runCatching { searchMarket(query, "ایران") }.getOrDefault(emptyList()) }
            val globalTask = async { runCatching { searchMarket(query, "خارجی") }.getOrDefault(emptyList()) }
            iranTask.await() to globalTask.await()
        }
        iranOffers = iran
        globalOffers = global
        if (iran.isEmpty() && global.isNotEmpty()) marketTab = "خارجی"
        val count = iran.size + global.size
        status = if (count == 0) {
            "محصول شناسایی شد، اما موتور جست‌وجو نتیجه‌ای برنگرداند. اتصال وب یا عبارت جست‌وجو را بررسی کن."
        } else "$count نتیجه از جست‌وجوی ایران و بازار خارجی دریافت شد."
    }

    fun identifyAndCompare(forcePaid: Boolean = false) {
        val photo = bitmap ?: return
        if (accessToken.isBlank()) {
            status = "برای استفاده از شناسایی تصویر و جست‌وجوی قیمت وارد حساب شو."
            return
        }
        loading = true
        iranOffers = emptyList()
        globalOffers = emptyList()
        status = "در حال شناسایی محصول با هوش مصنوعی…"
        scope.launch {
            try {
                val data = withContext(Dispatchers.IO) {
                    val scale = minOf(1f, 1280f / maxOf(photo.width, photo.height).toFloat())
                    val scaled = if (scale < 1f) Bitmap.createScaledBitmap(
                        photo, (photo.width * scale).toInt().coerceAtLeast(1),
                        (photo.height * scale).toInt().coerceAtLeast(1), true
                    ) else photo
                    val out = ByteArrayOutputStream()
                    check(scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)) { "آماده‌سازی تصویر ناموفق بود." }
                    "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                }
                val body = JSONObject().put("image", data).put("force_paid", forcePaid).put("allow_paid_fallback", forcePaid).toString()
                    .toRequestBody("application/json; charset=utf-8".toMediaType())
                val request = Request.Builder()
                    .url(gatewayUrl.trimEnd('/') + "/v1/vision/product")
                    .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY)
                    .header("Authorization", "Bearer $accessToken")
                    .post(body).build()
                val raw = withContext(Dispatchers.IO) {
                    client.newCall(request).execute().use { response ->
                        val text = response.body?.string().orEmpty()
                        if (!response.isSuccessful) {
                            val detail = runCatching {
                                JSONObject(text).optJSONObject("error")?.optString("message")
                            }.getOrNull().orEmpty()
                            throw IllegalStateException(detail.ifBlank { "خطای سرور در شناسایی تصویر: ${response.code}" })
                        }
                        JSONObject(text).optString("identification")
                    }
                }
                val cleanRaw = raw.replace(Regex("\\x60{3}json"), "").replace(Regex("\\x60{3}"), "").trim()
                val start = cleanRaw.indexOf('{')
                val end = cleanRaw.lastIndexOf('}')
                if (start < 0 || end < start) throw IllegalStateException("پاسخ مدل تصویر قابل‌خواندن نبود.")
                val parsed = JSONObject(cleanRaw.substring(start, end + 1))
                description = parsed.optString("visual_description")
                if (!parsed.optBoolean("is_product", true)) {
                    throw IllegalStateException(
                        description.ifBlank { "تصویر دریافت شد، اما کالای قابل خریدی در آن شناسایی نشد. از خود محصول، با نور و وضوح بهتر عکس بگیر." }
                    )
                }
                productName = parsed.optString("product_name")
                brand = parsed.optString("brand")
                category = parsed.optString("category")
                searchQuery = parsed.optString("search_query")
                    .ifBlank { listOf(brand, productName).filter { it.isNotBlank() }.joinToString(" ") }
                if (productName.isBlank()) throw IllegalStateException("تصویر تحلیل شد، اما نام محصول با اطمینان کافی مشخص نشد؛ از نمای روبه‌رو و واضح‌تر عکس بگیر.")
                compareMarkets(searchQuery.ifBlank { productName })
            } catch (failure: Exception) {
                status = failure.message ?: "در شناسایی محصول خطایی رخ داد."
            } finally {
                loading = false
            }
        }
    }

    val activeOffers = if (marketTab == "ایران") iranOffers else globalOffers
    val bestCurrency = if (marketTab == "ایران") "تومان"
        else if (activeOffers.any { it.price?.currency == "USD" }) "USD" else "EUR"
    val bestOffer = activeOffers.filter { it.price?.currency == bestCurrency }
        .minByOrNull { it.price!!.amount }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF07111F)).verticalScroll(rememberScrollState())
            .navigationBarsPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, "بازگشت", tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("Real Price | قیمت واقعی", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text("عکس محصول، شناسایی و مقایسه قیمت بازار ایران و جهان", color = Color(0xFF9EACBD), style = MaterialTheme.typography.labelSmall)
            }
            Icon(Icons.Default.PriceCheck, null, tint = Color(0xFF9CB9F4), modifier = Modifier.size(28.dp))
        }

        Surface(color = Color(0xFF111D2C), shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (bitmap != null) {
                    Image(bitmap!!.asImageBitmap(), null, Modifier.fillMaxWidth().heightIn(max = 300.dp), contentScale = ContentScale.Fit)
                } else {
                    Box(Modifier.fillMaxWidth().height(190.dp).background(Color(0xFF172438), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Default.PhotoCamera, null, tint = Color(0xFF9CB9F4), modifier = Modifier.size(48.dp))
                            Text("از محصول عکس بگیر یا از گالری انتخاب کن", color = Color(0xFFB7C4D6))
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(onClick = { showCamera = true }, modifier = Modifier.weight(1f), enabled = !loading) {
                        Icon(Icons.Default.CameraAlt, null); Spacer(Modifier.width(5.dp)); Text("عکس گرفتن")
                    }
                    OutlinedButton(
                        onClick = { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                        modifier = Modifier.weight(1f), enabled = !loading
                    ) {
                        Icon(Icons.Default.PhotoLibrary, null); Spacer(Modifier.width(5.dp)); Text("گالری")
                    }
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(if (paidAnalysisEnabled) "تحلیل پیشرفته · با کسر کردیت" else "تحلیل تصویر · رایگان ایما", color = if (paidAnalysisEnabled) Color(0xFFFFD28A) else Color(0xFF9BE7C4), fontWeight = FontWeight.SemiBold)
                        Text(if (paidAnalysisEnabled) "هزینه قبل از اجرا نمایش داده می‌شود." else "با محدودیت؛ بدون برداشت از کیف پول", color = Color(0xFF9EACBD), style = MaterialTheme.typography.labelSmall)
                    }
                    Switch(checked = paidAnalysisEnabled, onCheckedChange = { paidAnalysisEnabled = it }, enabled = !loading)
                }
                
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    label = { Text("نام محصول یا مدل برای جست‌وجو") },
                    placeholder = { Text("مثلاً iPhone 16 Pro 256GB") }
                )
                Button(
                    onClick = {
                        if (productName.isNotBlank() && searchQuery.isNotBlank()) {
                            loading = true
                            scope.launch { try { compareMarkets(searchQuery) } finally { loading = false } }
                        } else if (paidAnalysisEnabled) {
                            loading = true
                            scope.launch {
                                try {
                                    val request = Request.Builder().url(gatewayUrl.trimEnd('/') + "/v1/vision/product/estimate")
                                        .header("apikey", EmaSupabaseConfig.PUBLISHABLE_KEY).header("Authorization", "Bearer " + accessToken)
                                        .post(JSONObject().toString().toRequestBody("application/json; charset=utf-8".toMediaType())).build()
                                    val raw = withContext(Dispatchers.IO) { client.newCall(request).execute().use { response ->
                                        val text = response.body?.string().orEmpty()
                                        if (!response.isSuccessful) throw IllegalStateException(JSONObject(text).optJSONObject("error")?.optString("message") ?: "برآورد هزینه تحلیل تصویر ناموفق بود.")
                                        text
                                    } }
                                    val estimate = JSONObject(raw)
                                    estimatedAnalysisCredits = estimate.optLong("estimatedCredits", 0L)
                                    analysisCanAfford = estimate.optBoolean("canAfford", false)
                                    if (estimatedAnalysisCredits <= 0L) throw IllegalStateException("تعرفه تحلیل تصویر مشخص نیست.")
                                    showAnalysisCostConfirm = true
                                } catch (e: Exception) { status = e.message ?: "برآورد هزینه ناموفق بود." }
                                finally { loading = false }
                            }
                        } else identifyAndCompare(forcePaid = false)
                    },
                    modifier = Modifier.fillMaxWidth(),
                    enabled = bitmap != null && !loading
                ) {
                    Icon(Icons.Default.Search, null); Spacer(Modifier.width(6.dp))
                    Text(if (productName.isBlank()) "شناسایی و مقایسه قیمت" else "جست‌وجوی دوباره قیمت‌ها")
                }
                if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
                Text(status, color = Color(0xFFB7C4D6), style = MaterialTheme.typography.bodySmall)
            }
        }

        if (showAnalysisCostConfirm) {
            AlertDialog(
                onDismissRequest = { showAnalysisCostConfirm = false },
                title = { Text("تأیید هزینه تحلیل تصویر") },
                text = { Text("برآورد هزینه تحلیل: حدود " + java.text.NumberFormat.getNumberInstance(java.util.Locale.US).format(estimatedAnalysisCredits) + " کردیت. هزینه نهایی بر اساس مصرف واقعی از کیف پول ایما کسر می‌شود." + if (analysisCanAfford) "" else "\n\nموجودی کیف پول کافی نیست؛ ابتدا آن را شارژ کن.") },
                confirmButton = { TextButton(enabled = analysisCanAfford, onClick = { showAnalysisCostConfirm = false; identifyAndCompare(forcePaid = true) }) { Text("تأیید و تحلیل") } },
                dismissButton = { TextButton(onClick = { showAnalysisCostConfirm = false }) { Text("انصراف") } }
            )
        }
        if (productName.isNotBlank()) {
            Surface(color = Color(0xFF111D2C), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("محصول شناسایی‌شده", color = Color(0xFF9CB9F4), fontWeight = FontWeight.Bold)
                    Text(productName, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    if (brand.isNotBlank()) Text("برند: $brand", color = Color(0xFFE0E7F0))
                    if (category.isNotBlank()) Text("دسته‌بندی: $category", color = Color(0xFFE0E7F0))
                    if (description.isNotBlank()) Text(description, color = Color(0xFF9EACBD), style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        if (iranOffers.isNotEmpty() || globalOffers.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                listOf("ایران", "خارجی").forEach { tab ->
                    FilterChip(
                        selected = marketTab == tab,
                        onClick = { marketTab = tab },
                        label = { Text(if (tab == "ایران") "فروشگاه‌های ایرانی" else "بازار خارجی") }
                    )
                }
            }
            if (bestOffer != null) {
                Surface(color = Color(0xFF15352F), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text("کمترین قیمت قابل‌مقایسه در این بازار", color = Color(0xFF8EE0BC), fontWeight = FontWeight.Bold)
                        Text(bestOffer.price!!.label, color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                        Text(bestOffer.finding.title, color = Color(0xFFDCE7E5), style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = { runCatching { uriHandler.openUri(bestOffer.finding.url) } }) {
                            Text("مشاهده فروشنده و بررسی قیمت", color = Color(0xFF8EE0BC))
                        }
                    }
                }
            } else {
                Text("در نتایج این بازار قیمت عددی قابل‌اعتماد استخراج نشد؛ لینک‌ها را باز کن و قیمت نهایی را بررسی کن.", color = Color(0xFFB7C4D6), style = MaterialTheme.typography.bodySmall)
            }
            Text(if (marketTab == "ایران") "نتایج بازار ایران" else "نتایج بازار خارجی", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            if (activeOffers.isEmpty()) Text("برای این بازار نتیجه‌ای پیدا نشد.", color = Color(0xFFB7C4D6))
            activeOffers.forEach { offer ->
                Surface(
                    color = Color(0xFF111D2C), shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().clickable { runCatching { uriHandler.openUri(offer.finding.url) } }
                ) {
                    Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(offer.finding.title, color = Color(0xFFEAF1FC), fontWeight = FontWeight.SemiBold)
                        offer.price?.let { Text(it.label, color = Color(0xFF8EE0BC), fontWeight = FontWeight.Bold) }
                        if (offer.finding.snippet.isNotBlank()) Text(offer.finding.snippet, color = Color(0xFF9EACBD), style = MaterialTheme.typography.bodySmall, maxLines = 4)
                        Text(offer.finding.url, color = Color(0xFF9CB9F4), style = MaterialTheme.typography.labelSmall, maxLines = 1)
                    }
                }
            }
            Text("قیمت‌ها از متن نتایج و صفحات وب استخراج می‌شوند و ممکن است قدیمی یا مربوط به نسخه دیگری از محصول باشند؛ پیش از خرید، موجودی، مدل و قیمت نهایی را در سایت فروشنده کنترل کن.", color = Color(0xFF8191A6), style = MaterialTheme.typography.labelSmall)
        }
    }

    if (showCamera) {
        CameraCaptureDialog(
            onCaptured = { captured ->
                showCamera = false
                bitmap = captured
                productName = ""
                brand = ""
                category = ""
                description = ""
                iranOffers = emptyList()
                globalOffers = emptyList()
                status = "عکس گرفته شد؛ شناسایی و مقایسه قیمت را بزن."
            },
            onDismiss = { showCamera = false }
        )
    }
}

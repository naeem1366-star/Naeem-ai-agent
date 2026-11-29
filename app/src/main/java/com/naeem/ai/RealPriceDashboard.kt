package com.naeem.ai

import android.content.ClipData
import android.content.Intent
import android.graphics.Bitmap
import java.io.File
import java.io.FileOutputStream
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.NumberFormat
import java.util.Locale

private data class RealPriceResult(val finding: WebFinding, val amount: Long?, val currency: String?)

@Composable
fun RealPriceDashboard(onClose: () -> Unit) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    val accent = Color(0xFF8DD9E8)
    val panel = Color(0xFF10243B)
    val muted = Color(0xFFB9C8D9)
    val labeler = remember { ImageLabeling.getClient(ImageLabelerOptions.DEFAULT_OPTIONS) }
    val textRecognizer = remember { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }
    val barcodeScanner = remember { BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_ALL_FORMATS).build()) }
    val prefs = remember { context.getSharedPreferences("ema_real_price", android.content.Context.MODE_PRIVATE) }

    var photo by remember { mutableStateOf<Bitmap?>(null) }
    var description by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("کالای مشابه") }
    var city by remember { mutableStateOf("") }
    var details by remember { mutableStateOf("") }
    var condition by remember { mutableStateOf("نو") }
    var searchRegion by remember { mutableStateOf(prefs.getString("search_region", "iran") ?: "iran") }
    var detectedLabels by remember { mutableStateOf<List<String>>(emptyList()) }
    var recognizedText by remember { mutableStateOf("") }\n    var detectedCodes by remember { mutableStateOf<List<String>>(emptyList()) }
    var status by remember { mutableStateOf("از هر کالا، اثر هنری یا فضای موردنظر عکس بگیر یا توضیحش را بنویس.") }
    var loading by remember { mutableStateOf(false) }
    var results by remember { mutableStateOf<List<RealPriceResult>>(emptyList()) }
    var searchedAt by remember { mutableStateOf("") }
    var history by remember { mutableStateOf(prefs.getString("history", "").orEmpty()) }
    var savedUrls by remember { mutableStateOf(prefs.getStringSet("saved_urls", emptySet())?.toSet() ?: emptySet()) }

    DisposableEffect(labeler, textRecognizer, barcodeScanner) { onDispose { labeler.close(); textRecognizer.close(); barcodeScanner.close() } }

    fun loadImage(uri: Uri) {
        scope.launch {
            runCatching { withContext(Dispatchers.IO) { decodeSampledImage(context, uri, 1500) } }
                .onSuccess { image ->
                    photo = image
                    detectedLabels = emptyList()
                    recognizedText = ""
                    detectedCodes = emptyList()
                    results = emptyList()
                    status = if (image == null) "خواندن تصویر ممکن نشد؛ عکس دیگری انتخاب کن." else "عکس آماده است؛ تحلیل را شروع کن."
                }
                .onFailure { status = it.message ?: "باز کردن تصویر ناموفق بود." }
        }
    }

    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> uri?.let(::loadImage) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { image ->
        photo = image
        detectedLabels = emptyList()
        recognizedText = ""
        detectedCodes = emptyList()
        results = emptyList()
        status = if (image == null) "عکسی ثبت نشد." else "عکس گرفته شد؛ آماده تحلیل است."
    }

    fun persistSearch(query: String) {
        val old = prefs.getString("history", "").orEmpty().split("\n").filter { it.isNotBlank() }
        val updated = (listOf(query) + old.filterNot { it == query }).take(8)
        prefs.edit().putString("history", updated.joinToString("\n")).apply()
        history = updated.joinToString("\n")
    }

    fun searchWeb(labels: List<String>) {
        val ocrText = recognizedText.trim().replace(Regex("\\s+"), " ").take(350)\n        val codeText = detectedCodes.joinToString(" ")\n        val subject = listOf(description.trim(), ocrText, codeText, labels.take(5).joinToString(" "))
            .filter { it.isNotBlank() }.joinToString(" ")
        if (subject.isBlank()) {
            loading = false
            status = "از روی عکس موردی تشخیص داده نشد؛ لطفاً نام یا توضیح کوتاهی وارد کن."
            return
        }
        val serviceMode = category == "خدمات تخصصی" || category == "ساختمان و اجرا"
        val international = searchRegion == "international"
        val categoryEnglish = when (category) {
            "دست‌ساز و هنری" -> "handmade artisan craft art"
            "خدمات تخصصی" -> "professional service labor cost"
            "کالای دست دوم" -> "used second hand"
            "ساختمان و اجرا" -> "construction renovation installation"
            else -> "product similar item"
        }
        val query = buildString {
            if (international) {
                append(if (serviceMode) "market rates service cost estimate " else "buy price similar product ")\n                if (detectedCodes.isNotEmpty()) append("exact barcode GTIN UPC EAN product code model number ")
                append(categoryEnglish).append(" ").append(subject)
                if (details.isNotBlank()) append(" ").append(details.trim())
                if (condition.isNotBlank() && !serviceMode) append(" ").append(condition)
                if (city.isNotBlank()) append(" ").append(city.trim())
                append(" worldwide price USD EUR GBP")
            } else {
                append(if (serviceMode) "قیمت هزینه تعرفه " else "قیمت خرید نمونه مشابه ")\n                if (detectedCodes.isNotEmpty()) append("بارکد شناسه کالا کد محصول شماره مدل ")
                append(subject)
                if (details.isNotBlank()) append(" ").append(details.trim())
                if (condition.isNotBlank() && !serviceMode) append(" ").append(condition)
                if (city.isNotBlank()) append(" ").append(city.trim())
                append(" ایران تومان")
            }
        }
        scope.launch {
            try {
                status = "در حال جست‌وجوی منابع عمومی وب…"
                val found = DeepSearchClient().search(query, 10, region = if (international) "world" else "ir")
                results = found.map { finding ->
                    val price = extractPrice(finding.title + " " + finding.snippet, international)
                    RealPriceResult(finding, price?.first, price?.second)
                }
                searchedAt = java.text.SimpleDateFormat("yyyy/MM/dd HH:mm", Locale("fa", "IR")).format(java.util.Date())
                persistSearch(query)
                val priced = results.count { it.amount != null }
                status = if (priced > 0) "$priced منبع دارای عدد قیمت و واحد پول پیدا شد؛ مبلغ را در سایت اصلی بررسی کن."
                    else "نمونه‌ها پیدا شدند، اما قیمت دارای واحد پول قابل استناد استخراج نشد."
            } catch (e: Exception) {
                status = e.message ?: "جست‌وجوی وب ناموفق بود؛ اتصال اینترنت را بررسی کن."
                results = emptyList()
            } finally { loading = false }
        }
    }

    fun analyze() {
        if (description.isBlank() && photo == null) {
            status = "اول عکس بگیر یا نام و توضیح مورد را وارد کن."
            return
        }
        results = emptyList()
        detectedLabels = emptyList()
        loading = true
        status = "در حال بررسی تصویر روی دستگاه…"
        val image = photo
        if (image == null) { searchWeb(emptyList()); return }
        val inputImage = InputImage.fromBitmap(image, 0)
        var labelsDone = false
        var ocrDone = false
        var barcodeDone = false
        var labelsForSearch: List<String> = emptyList()
        fun finishWhenReady() {
            if (labelsDone && ocrDone && barcodeDone) {
                val textHint = if (recognizedText.isNotBlank()) " نوشته‌های روی محصول هم خوانده شد." else " نوشته‌ای از تصویر خوانده نشد."
                status = "تحلیل تصویر تمام شد؛ در حال جست‌وجو.$textHint"
                searchWeb(labelsForSearch)
            }
        }
        runCatching {
            labeler.process(inputImage)
                .addOnSuccessListener { labels ->
                    labelsForSearch = labels.sortedByDescending { it.confidence }.take(6).map { it.text }
                    detectedLabels = labelsForSearch
                    labelsDone = true
                    finishWhenReady()
                }
                .addOnFailureListener {
                    labelsDone = true
                    finishWhenReady()
                }
            textRecognizer.process(inputImage)
                .addOnSuccessListener { visionText ->
                    recognizedText = visionText.text
                    ocrDone = true
                    finishWhenReady()
                }
                .addOnFailureListener {
                    ocrDone = true
                    finishWhenReady()
                }
            barcodeScanner.process(inputImage)
                .addOnSuccessListener { barcodes ->
                    detectedCodes = barcodes.mapNotNull { it.rawValue?.trim()?.takeIf(String::isNotBlank) }.distinct().take(5)
                    barcodeDone = true
                    finishWhenReady()
                }
                .addOnFailureListener {
                    barcodeDone = true
                    finishWhenReady()
                }
        }.onFailure {
            labelsDone = true
            ocrDone = true
            barcodeDone = true
            status = "تشخیص تصویر در دسترس نبود؛ جست‌وجو با توضیحات ادامه پیدا می‌کند."
            finishWhenReady()
        }
    }

    Column(
        Modifier.fillMaxSize().background(Color(0xFF07111F)).verticalScroll(rememberScrollState())
            .navigationBarsPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Default.ArrowBack, "بازگشت", tint = accent) }
            Column(Modifier.weight(1f)) {
                Text("REAL PRICE", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text("تشخیص، جست‌وجو و بررسی ارزش کالا و خدمات", color = muted, style = MaterialTheme.typography.labelSmall)
            }
            Icon(Icons.Default.PriceCheck, null, tint = accent, modifier = Modifier.size(29.dp))
        }

        Card(colors = CardDefaults.cardColors(containerColor = panel), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                if (photo != null) {
                    Image(photo!!.asImageBitmap(), null, Modifier.fillMaxWidth().heightIn(max = 240.dp), contentScale = ContentScale.Fit)
                } else {
                    Box(Modifier.fillMaxWidth().height(150.dp).background(Color(0xFF172438), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(Icons.Default.CenterFocusStrong, null, tint = accent, modifier = Modifier.size(43.dp))
                            Text("عکس کالا، دست‌سازه یا فضای خدماتی", color = muted)
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { runCatching { camera.launch(null) }.onFailure { status = "دوربین در دسترس نیست؛ از گالری استفاده کن." } }, modifier = Modifier.weight(1f), enabled = !loading) {
                        Icon(Icons.Default.CameraAlt, null); Spacer(Modifier.width(5.dp)); Text("عکس گرفتن")
                    }
                    OutlinedButton(onClick = { gallery.launch(arrayOf("image/*")) }, modifier = Modifier.weight(1f), enabled = !loading) {
                        Icon(Icons.Default.PhotoLibrary, null); Spacer(Modifier.width(5.dp)); Text("انتخاب عکس")
                    }
                }
                OutlinedButton(
                    onClick = { photo?.let { bitmap -> runCatching { shareForVisualSearch(context, bitmap) }.onFailure { status = "اشتراک‌گذاری تصویر ممکن نشد: ${it.message}" } } },
                    modifier = Modifier.fillMaxWidth(),
                    enabled = photo != null && !loading
                ) {
                    Icon(Icons.Default.ImageSearch, null); Spacer(Modifier.width(7.dp)); Text("جست‌وجوی تصویری مشابه با برنامه‌های نصب‌شده")
                }
                Text("این گزینه تصویر را از طریق منوی اشتراک‌گذاری اندروید به برنامه‌های سازگار، مثل Google Lens در صورت نصب و پشتیبانی، می‌فرستد؛ API رایگان رسمی Lens وجود ندارد.", color = muted, style = MaterialTheme.typography.labelSmall)
                OutlinedTextField(
                    value = description, onValueChange = { description = it }, modifier = Modifier.fillMaxWidth(),
                    label = { Text("این چیست؟ (اختیاری ولی دقیق‌تر)") },
                    placeholder = { Text("مثلاً صندلی چوبی دست‌ساز با طراحی مینیمال") }, minLines = 2, maxLines = 4
                )
                if (detectedCodes.isNotEmpty()) {\n                    OutlinedTextField(\n                        value = detectedCodes.joinToString("\n"),\n                        onValueChange = { detectedCodes = it.lines().filter(String::isNotBlank).take(5) },\n                        modifier = Modifier.fillMaxWidth(),\n                        label = { Text("بارکدها و محتوای QR شناسایی‌شده") },\n                        supportingText = { Text("کد محصول یا محتوای QR برای جست‌وجوی دقیق‌تر استفاده می‌شود.") },\n                        minLines = 1, maxLines = 4\n                    )\n                }\n                if (recognizedText.isNotBlank()) {
                    OutlinedTextField(
                        value = recognizedText,
                        onValueChange = { recognizedText = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("نوشته‌های خوانده‌شده از روی محصول (قابل اصلاح)") },
                        supportingText = { Text("نام برند، شماره مدل و کد محصول را بررسی کن؛ اصلاح متن دقت جست‌وجو را بهتر می‌کند.") },
                        minLines = 2,
                        maxLines = 5
                    )
                }
                Text("محدوده جست‌وجو", color = accent, fontWeight = FontWeight.SemiBold)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = searchRegion == "iran",
                        onClick = {
                            searchRegion = "iran"
                            prefs.edit().putString("search_region", "iran").apply()
                            results = emptyList()
                        },
                        label = { Text("🇮🇷 داخل ایران") },
                        modifier = Modifier.weight(1f)
                    )
                    FilterChip(
                        selected = searchRegion == "international",
                        onClick = {
                            searchRegion = "international"
                            prefs.edit().putString("search_region", "international").apply()
                            results = emptyList()
                        },
                        label = { Text("🌍 بین‌المللی") },
                        modifier = Modifier.weight(1f)
                    )
                }
                Text(
                    if (searchRegion == "iran") "جست‌وجوی فارسی در منابع ایران؛ قیمت‌ها به تومان/ریال." else "جست‌وجوی جهانی؛ قیمت هر نتیجه با ارز درج‌شده در منبع نمایش داده می‌شود.",
                    color = muted, style = MaterialTheme.typography.labelSmall
                )
                Text("نوع جست‌وجو", color = accent, fontWeight = FontWeight.SemiBold)
                listOf("کالای مشابه", "دست‌ساز و هنری", "خدمات تخصصی", "کالای دست دوم", "ساختمان و اجرا", "سایر").chunked(3).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        row.forEach { option ->
                            FilterChip(selected = category == option, onClick = { category = option }, label = { Text(option) })
                        }
                    }
                }
                OutlinedTextField(
                    value = details, onValueChange = { details = it }, modifier = Modifier.fillMaxWidth(),
                    label = { Text("جنس، ابعاد یا جزئیات مؤثر بر قیمت") },
                    placeholder = { Text("مثلاً چوب گردو، طول ۱۲۰ سانتی‌متر، تعمیر موتور…") }, singleLine = true
                )
                OutlinedTextField(
                    value = city, onValueChange = { city = it }, modifier = Modifier.fillMaxWidth(),
                    label = { Text(if (searchRegion == "iran") "شهر (اختیاری)" else "کشور یا شهر هدف (اختیاری)") }, placeholder = { Text(if (searchRegion == "iran") "مثلاً تهران، شیراز، اصفهان" else "مثلاً Germany, Berlin یا United States") }, singleLine = true
                )
                if (category != "خدمات تخصصی" && category != "ساختمان و اجرا") {
                    Text("وضعیت کالا", color = accent, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        listOf("نو", "دست دوم", "سفارشی").forEach { value ->
                            FilterChip(selected = condition == value, onClick = { condition = value }, label = { Text(value) })
                        }
                    }
                }
                Button(onClick = ::analyze, modifier = Modifier.fillMaxWidth(), enabled = !loading) {
                    Icon(Icons.Default.Search, null); Spacer(Modifier.width(7.dp)); Text("تحلیل عکس و جست‌وجوی قیمت")
                }
                if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
                Text(status, color = muted, style = MaterialTheme.typography.bodySmall)
                if (detectedCodes.isNotEmpty()) Text("بارکد/QR شناسایی شد و در جست‌وجو لحاظ شده است.", color = accent, style = MaterialTheme.typography.labelSmall)\n                if (recognizedText.isNotBlank()) Text("متن روی محصول با OCR خوانده شد و به عبارت جست‌وجو اضافه شده است.", color = accent, style = MaterialTheme.typography.labelSmall)\n                if (detectedLabels.isNotEmpty()) Text("تشخیص تصویری: " + detectedLabels.joinToString("، "), color = accent, style = MaterialTheme.typography.labelSmall)
            }
        }

        if (results.isNotEmpty()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("نمونه‌ها و منابع قیمت", color = Color.White, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text("بررسی: $searchedAt", color = muted, style = MaterialTheme.typography.labelSmall)
            }
            val pricedResults = results.filter { it.amount != null && it.currency != null }
            val groupedPrices = pricedResults.groupBy { it.currency }
            if (groupedPrices.isNotEmpty()) {
                groupedPrices.forEach { (currency, items) ->
                    val amounts = items.mapNotNull { it.amount }
                    if (amounts.isNotEmpty()) {
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF12352F)), shape = RoundedCornerShape(16.dp)) {
                            Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(if (currency == "تومان") "بازه قیمت‌های استخراج‌شده" else "قیمت‌های منابع با ارز اصلی", color = Color(0xFF9DE2C5), fontWeight = FontWeight.SemiBold)
                                Text(formatAmount(amounts.minOrNull()!!) + " تا " + formatAmount(amounts.maxOrNull()!!) + " " + currency, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                Text("فقط اعدادی نمایش داده می‌شوند که همراه واحد پول در متن منبع پیدا شده‌اند. کالاها ممکن است دقیقاً هم‌مشخصات نباشند.", color = muted, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            } else {
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF3B2C1A)), shape = RoundedCornerShape(16.dp)) {
                    Text("قیمت قابل استناد پیدا نشد؛ برای جلوگیری از عددسازی، فقط منابع مشابه نمایش داده شده‌اند.", color = Color(0xFFFFD79A), modifier = Modifier.padding(13.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
            results.forEach { item ->
                Card(colors = CardDefaults.cardColors(containerColor = panel), shape = RoundedCornerShape(15.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(item.finding.title, color = Color.White, fontWeight = FontWeight.SemiBold)
                        if (item.amount != null && item.currency != null) Text(formatAmount(item.amount) + " " + item.currency + " · مبلغ درج‌شده در منبع", color = Color(0xFF9DE2C5), fontWeight = FontWeight.Bold)
                        else Text("قیمت همراه واحد پول از متن صفحه قابل استخراج نبود", color = muted, style = MaterialTheme.typography.labelSmall)
                        if (item.finding.snippet.isNotBlank()) Text(item.finding.snippet.take(420), color = muted, style = MaterialTheme.typography.bodySmall, maxLines = 5)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(onClick = { runCatching { uriHandler.openUri(item.finding.url) } }, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Default.OpenInNew, null); Spacer(Modifier.width(4.dp)); Text("مشاهده منبع")
                            }
                            IconButton(onClick = {
                                val updated = savedUrls.toMutableSet()
                                if (item.finding.url in updated) updated.remove(item.finding.url) else updated.add(item.finding.url)
                                savedUrls = updated
                                prefs.edit().putStringSet("saved_urls", updated).apply()
                            }) {
                                Icon(if (item.finding.url in savedUrls) Icons.Default.Bookmark else Icons.Default.BookmarkBorder, null, tint = accent)
                            }
                        }
                    }
                }
            }
        }

        if (history.isNotBlank()) {
            Card(colors = CardDefaults.cardColors(containerColor = panel), shape = RoundedCornerShape(15.dp)) {
                Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Text("جست‌وجوهای اخیر", color = Color.White, fontWeight = FontWeight.SemiBold)
                    history.split("\n").filter { it.isNotBlank() }.take(5).forEach { Text(it, color = muted, style = MaterialTheme.typography.bodySmall) }
                }
            }
        }
        Text(
            "تشخیص تصویر به‌صورت رایگان روی دستگاه انجام می‌شود. جست‌وجوی وب به اینترنت نیاز دارد. قیمت فقط وقتی نمایش داده می‌شود که عدد و واحد پول در منبع پیدا شود؛ این نتایج تضمین‌کننده موجودی یا قیمت نهایی فروشنده نیستند.",
            color = Color(0xFF8191A6), style = MaterialTheme.typography.labelSmall
        )
    }
}


private fun shareForVisualSearch(context: android.content.Context, bitmap: Bitmap) {
    val directory = File(context.cacheDir, "ema_visual_search").apply { mkdirs() }
    val imageFile = File(directory, "product_search.jpg")
    FileOutputStream(imageFile).use { output ->
        if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 92, output)) {
            throw IllegalStateException("ذخیره تصویر ناموفق بود.")
        }
    }
    val authority = "${context.packageName}.fileprovider"
    val imageUri = FileProvider.getUriForFile(context, authority, imageFile)
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "image/jpeg"
        putExtra(Intent.EXTRA_STREAM, imageUri)
        clipData = ClipData.newUri(context.contentResolver, "EMA product image", imageUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(shareIntent, "انتخاب ابزار جست‌وجوی تصویری"))
}

private fun extractPrice(raw: String, international: Boolean): Pair<Long, String>? {
    val normalized = raw
        .replace('۰', '0').replace('۱', '1').replace('۲', '2').replace('۳', '3')
        .replace('۴', '4').replace('۵', '5').replace('۶', '6').replace('۷', '7')
        .replace('۸', '8').replace('۹', '9')
        .replace('٠', '0').replace('١', '1').replace('٢', '2').replace('٣', '3')
        .replace('٤', '4').replace('٥', '5').replace('٦', '6').replace('٧', '7')
        .replace('٨', '8').replace('٩', '9')
    val iranPattern = Regex("""([0-9][0-9,٬. ]{2,})\s*(تومان|تومن|ریال|irr|irt)""", RegexOption.IGNORE_CASE)
    if (!international) {
        return iranPattern.findAll(normalized).mapNotNull { match ->
            val number = match.groupValues[1].replace(Regex("[^0-9]"), "").toLongOrNull() ?: return@mapNotNull null
            val rial = match.groupValues[2].equals("ریال", true) || match.groupValues[2].equals("irr", true)
            val amount = if (rial) number / 10L else number
            if (amount in 100L..100_000_000_000L) amount to "تومان" else null
        }.minByOrNull { it.first }
    }
    val internationalPattern = Regex("""(?:([$€£¥])\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(USD|US\$|EUR|GBP|CAD|AUD|JPY|CHF|INR|AED|CNY))""", RegexOption.IGNORE_CASE)
    val symbolCurrencies = mapOf("$" to "USD", "€" to "EUR", "£" to "GBP", "¥" to "JPY")
    return internationalPattern.findAll(normalized).mapNotNull { match ->
        val symbol = match.groupValues[1]
        val numberText = if (symbol.isNotBlank()) match.groupValues[2] else match.groupValues[3]
        val code = if (symbol.isNotBlank()) symbolCurrencies[symbol] else match.groupValues[4].uppercase(Locale.ROOT).replace("$", "")
        val amount = numberText.replace(",", "").toDoubleOrNull() ?: return@mapNotNull null
        if (amount <= 0.0 || amount > 1_000_000_000_000.0) null
        else amount.toLong() to (code ?: "نامشخص")
    }.firstOrNull()
}

private fun formatAmount(value: Long): String = NumberFormat.getNumberInstance(Locale.US).format(value)

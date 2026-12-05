package com.naeem.ai

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private data class EmaPlusTool(val id: String, val fa: String, val en: String, val hintFa: String, val hintEn: String, val paid: Boolean = false)
private data class EmaPlusDomain(val id: String, val fa: String, val en: String, val hintFa: String, val hintEn: String, val tools: List<EmaPlusTool>)

@Composable
fun EmaPlusUnifiedHub(
    isEnglish: Boolean,
    onClose: () -> Unit,
    onWallet: () -> Unit,
    accessToken: String,
    gatewayUrl: String,
    onOpenTool: (String) -> Unit
) {
    val domains = remember {
        listOf(
            EmaPlusDomain("smart","هوشمندی و ابزارهای فکری","Smart tools & intelligence","تحقیق، تحلیل، برنامه‌ریزی و تصمیم‌سازی","Research, analysis, planning and decisions", listOf(
                EmaPlusTool("thinkroom","اتاق فکر","Think room","ایده‌پردازی و بررسی چندجانبه","Brainstorm and challenge ideas", true),
                EmaPlusTool("appbuilder","ساخت اپلیکیشن","App builder","ساخت اپ با ابزارهای هوشمند","Build apps with AI tools"),
                EmaPlusTool("semantic","جست‌وجوی معنایی","Semantic search","بازیابی هوشمند اطلاعات","Intelligent information retrieval"),
                EmaPlusTool("safety","بررسی ایمنی محتوا","Content safety","ارزیابی و پالایش محتوا","Evaluate and moderate content"),
                EmaPlusTool("markets","نبض بازار","Market pulse","تحلیل بازار و دارایی‌ها","Market and asset analysis", true),
                EmaPlusTool("finance","دفتر مالی","Finance","ثبت و مدیریت امور مالی","Personal finance workspace"),
                EmaPlusTool("instagram","تحلیل اینستاگرام","Instagram analytics","تحلیل عملکرد پیج و محتوا","Analyze account and content performance", true),
                EmaPlusTool("news","اخبار مهم","Important news","پیگیری خبرهای اثرگذار","Follow important news"),
                EmaPlusTool("settings","تنظیمات EMA","EMA settings","اتصال، مدل و حریم خصوصی","Connections, models and privacy"),
                EmaPlusTool("dna","DNA من","My digital identity","هویت دیجیتال با تأیید امن","Secure digital identity"),
                EmaPlusTool("planner","برنامه‌ریز","Planner","برنامه‌ها و کارهای روزانه","Plans and daily tasks"),
                EmaPlusTool("future","آزمایشگاه آینده","Future lab","تجربه‌های فکری و سناریوها","Thought experiments and scenarios", true),
                EmaPlusTool("productlens","لنز محصول","Product lens","شناخت و بررسی محصولات","Product discovery and analysis"),
                EmaPlusTool("pccontrol","کنترل کامپیوتر","PC control","ابزارهای کنترل رایانه","Computer control tools")
            )),
            EmaPlusDomain("create","خلق و رسانه","Create & media","تصویر، ویدئو، موسیقی و پروژه‌های خلاق","Images, video, music and creative projects", listOf(
                EmaPlusTool("image","استودیوی تصویر","Image studio","ساخت و ویرایش تصویر","Create and edit images"),
                EmaPlusTool("professionalvideo","استودیوی ویدئو پیشرفته","Advanced video studio","ساخت ویدئو با مدل‌های حرفه‌ای","Create videos with advanced models", true),
                EmaPlusTool("freevideo","ویدئوساز رایگان","Free video maker","ساخت ویدئوی ساده","Basic video creation"),
                EmaPlusTool("video","ویدئوساز سریع","Quick video","ساخت ویدئوی ساده","Quick video creation"),
                EmaPlusTool("musiccreation","ساخت موسیقی با هوش مصنوعی","AI music creation","خلق موسیقی و صدا","Create music and audio", true),
                EmaPlusTool("music","موسیقی","Music","جست‌وجو و کشف موسیقی","Discover music"),
                EmaPlusTool("cinema","سینما","Cinema","تماشای فیلم و سریال","Watch films and series"),
                EmaPlusTool("album","آلبوم من","My album","آرشیو تصاویر و آثار","Your image and media collection"),
                EmaPlusTool("podcast","پادکست","Podcast","ساخت و مدیریت پادکست","Create and manage podcasts")
            )),
            EmaPlusDomain("voice","گفت‌وگو و صدا","Conversation & voice","چت زنده، گفتار و ابزارهای صوتی","Live chat, speech and audio tools", listOf(
                EmaPlusTool("chat","گفت‌وگوی متنی","Text chat","گفت‌وگو با مدل‌های EMA","Chat with EMA models"),
                EmaPlusTool("live","مکالمه زنده","Live conversation","گفت‌وگوی صوتی دوطرفه","Two-way live voice conversation"),
                EmaPlusTool("stt","گفتار به متن","Speech to text","تبدیل صدا به نوشته","Transcribe speech"),
                EmaPlusTool("tts","متن به گفتار","Text to speech","تبدیل نوشته به صدا","Turn text into speech"),
                EmaPlusTool("voicechanger","تغییر صدا","Voice changer","تبدیل و پردازش صدا","Transform and process voice")
            )),
            EmaPlusDomain("life","زندگی و فضای شخصی","Personal life & workspaces","سلامت، ورزش، سفر، خاطرات و ارتباطات","Health, fitness, travel, memories and connections", listOf(
                EmaPlusTool("health","سلامت و تغذیه","Health","سلامت و ثبت تغذیه","Health and nutrition"),
                EmaPlusTool("medication","یادآور دارو","Medication","مدیریت یادآورهای دارویی","Medication reminders"),
                EmaPlusTool("sport","باشگاه ورزش","Fitness","تمرین و رکوردهای ورزشی","Training and activity records"),
                EmaPlusTool("travel","سفر و هم‌سفرها","Travel","برنامه‌ریزی سفر و همراهان","Trips and travel companions"),
                EmaPlusTool("trail","طبیعت‌گردی","Trail & nature","مسیرها و تجربه‌های طبیعت","Routes and outdoor experiences"),
                EmaPlusTool("journal","روزنگار من","My journal","ثبت روزانه و یادداشت‌ها","Daily journal and notes"),
                EmaPlusTool("memory","حافظه من","My memory","مدیریت حافظه شخصی","Personal memory"),
                EmaPlusTool("emasocial","شبکه اجتماعی EMA","EMA social network","ارتباط و شناخت افراد","People and connections"),
                EmaPlusTool("wrapped","روایت هفته و ماه","My recap","مرور اتفاق‌ها و پیشرفت","Review events and progress"),
                EmaPlusTool("games","بازی‌ها","Games","سرگرمی و بازی","Entertainment and games"),
                EmaPlusTool("discover","کشف و پیشنهادها","Discover","کشف محتوای تازه","Discover new content")
            ))
        )
    }
    var tier by remember { mutableStateOf<String?>(null) }
    var domainId by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    var paidAccess by remember { mutableStateOf(false) }
    var accessChecked by remember { mutableStateOf(false) }
    LaunchedEffect(accessToken, gatewayUrl) {
        paidAccess = false
        accessChecked = false
        if (accessToken.isNotBlank() && gatewayUrl.isNotBlank()) {
            paidAccess = runCatching { BillingClient(gatewayUrl).hasPaidAccess(accessToken) }.getOrDefault(false)
        }
        accessChecked = true
    }
    val domain = domains.firstOrNull { it.id == domainId }
    val allTools = domains.flatMap { d -> d.tools.map { d to it } }
    val tierTools = if (tier == "paid") allTools.filter { it.second.paid } else allTools.filter { !it.second.paid }
    val searchResults = allTools.filter { (d,t) ->
        val q = query.trim()
        q.isNotEmpty() && listOf(t.fa,t.en,t.hintFa,t.hintEn,d.fa,d.en).any { it.contains(q, true) }
    }
    val depth = when { domain != null -> 2; tier != null -> 1; else -> 0 }
    val parentScale by androidx.compose.animation.core.animateFloatAsState(if (depth > 0) 0.93f else 1f, tween(480, easing = FastOutSlowInEasing), label = "parentScale")
    val parentAlpha by androidx.compose.animation.core.animateFloatAsState(if (depth > 0) 0.38f else 1f, tween(480), label = "parentAlpha")
    fun goBack() { if (domainId != null) domainId = null else if (tier != null) tier = null else onClose() }
    BackHandler(enabled = true) { goBack() }

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF0B1728), Color(0xFF07101D), Color(0xFF090D19)))).padding(16.dp)) {
        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("EMA PLUS", color = Color(0xFF83E5D0), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.8.sp)
                    Text(if (isEnglish) "Your intelligence workspace" else "مرکز هوشمند EMA", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Text(
                        listOfNotNull(if (isEnglish) "EMA Plus" else "EMA Plus", tier?.let { if (isEnglish) if (it=="free") "Free" else "Paid" else if (it=="free") "ابزارهای رایگان" else "ابزارهای پولی" }, domain?.let { if (isEnglish) it.en else it.fa }).joinToString("  /  "),
                        color = Color(0xFF9FB5C8), style = MaterialTheme.typography.labelSmall
                    )
                }
                TextButton(onClick = onWallet) { Text(if (isEnglish) "Wallet" else "کیف پول", color = Color(0xFF83E5D0)) }
                IconButton(onClick = { if (depth > 0) goBack() else onClose() }) { Icon(Icons.Default.Close, null, tint = Color.White) }
            }
            OutlinedTextField(
                value = query, onValueChange = { query = it },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                placeholder = { Text(if (isEnglish) "Search all EMA tools" else "جست‌وجو در همه ابزارهای EMA") },
                leadingIcon = { Icon(Icons.Default.Search, null) },
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Color(0xFF65CFC4), unfocusedBorderColor = Color(0x334E7891),
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                    focusedPlaceholderColor = Color(0xFF8297AA), unfocusedPlaceholderColor = Color(0xFF8297AA)
                )
            )
            if (query.isNotBlank()) {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                    items(searchResults) { (d,t) ->
                        ToolTile(t, isEnglish, if (isEnglish) d.en else d.fa, locked = t.paid && !paidAccess) { query = ""; if (t.paid && !paidAccess) onWallet() else onOpenTool(t.id) }
                    }
                    if (searchResults.isEmpty()) item { Text(if (isEnglish) "No matching tools" else "ابزاری پیدا نشد", color = Color(0xFF9FB5C8)) }
                }
            } else {
                Box(Modifier.weight(1f)) {
                    if (depth > 0) {
                        Surface(
                            modifier = Modifier.fillMaxWidth().padding(top = 12.dp).graphicsLayer {
                                scaleX = parentScale; scaleY = parentScale; translationY = -18.dp.toPx(); rotationX = 2.5f; alpha = parentAlpha
                            },
                            color = Color(0x331A3145), shape = RoundedCornerShape(24.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x335E9AAB))
                        ) {
                            Column(
                                Modifier.fillMaxWidth().height(100.dp).padding(horizontal = 18.dp, vertical = 14.dp),
                                verticalArrangement = Arrangement.Center
                            ) {
                                Text("EMA PLUS", color = Color(0xFF83E5D0), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp)
                                Text(
                                    if (domain != null) {
                                        if (isEnglish) if (tier == "free") "Free tools" else "Paid tools"
                                        else if (tier == "free") "ابزارهای رایگان" else "ابزارهای پولی"
                                    } else if (isEnglish) "Choose your access level" else "انتخاب سطح دسترسی",
                                    color = Color(0xFFD4E1EC), fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                    if (depth == 0) {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(if (isEnglish) "Choose your access level" else "اول سطح دسترسی را انتخاب کن", color = Color(0xFFCAD8E5), fontWeight = FontWeight.Medium)
                            TierTile("free", if (isEnglish) "Free tools" else "ابزارهای رایگان", if (isEnglish) "Explore included capabilities" else "قابلیت‌های در دسترس و رایگان", Icons.Default.Bolt, Color(0xFF173B42)) { tier = "free" }
                            TierTile("paid", if (isEnglish) "Paid tools" else "ابزارهای پولی", if (isEnglish) "Explore paid capabilities" else "قابلیت‌های نیازمند اعتبار یا اشتراک", Icons.Default.AutoAwesome, Color(0xFF292746)) { tier = "paid" }
                            Text(if (isEnglish) "The available tools depend on your account access." else "نمایش و امکان استفاده از هر ابزار باید بر اساس سطح دسترسی واقعی حساب تعیین شود.", color = Color(0xFF8FA5B9), style = MaterialTheme.typography.bodySmall)
                        }
                    } else if (domain == null) {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            Text(if (isEnglish) "Choose a capability" else "حوزه موردنظرت را انتخاب کن", color = Color(0xFFCAD8E5), fontWeight = FontWeight.Medium)
                            domains.forEach { d ->
                                TierTile(d.id, if (isEnglish) d.en else d.fa, if (isEnglish) d.hintEn else d.hintFa, when(d.id) {
                                    "smart" -> Icons.Default.Psychology
                                    "create" -> Icons.Default.AutoAwesome
                                    "voice" -> Icons.Default.GraphicEq
                                    else -> Icons.Default.Explore
                                }, when(d.id) { "smart" -> Color(0xFF1B2B49); "create" -> Color(0xFF173B42); "voice" -> Color(0xFF342743); else -> Color(0xFF1B3540) }) { domainId = d.id }
                            }
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (isEnglish) domain.en else domain.fa, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                            LazyColumn(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                items(domain.tools.filter { if (tier == "paid") it.paid else !it.paid }) { tool -> ToolTile(tool, isEnglish, locked = tool.paid && !paidAccess) { if (tool.paid && !paidAccess) onWallet() else onOpenTool(tool.id) } }
                            }
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (isEnglish) "One tool · one home" else "هر ابزار، یک جای مشخص در EMA", color = Color(0xFF7593A8), style = MaterialTheme.typography.labelSmall)
                TextButton(onClick = { if (depth > 0) goBack() else onClose() }) { Text(if (depth > 0) if (isEnglish) "Back" else "بازگشت" else if (isEnglish) "Close" else "بستن", color = Color(0xFF83E5D0)) }
            }
        }
    }
}

@Composable
private fun TierTile(id: String, title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, tint: Color, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = Modifier.fillMaxWidth().heightIn(min = 88.dp), color = tint.copy(alpha = 0.76f), shape = RoundedCornerShape(20.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x5577C9C4))) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(color = Color(0x334FC9BD), shape = RoundedCornerShape(14.dp), modifier = Modifier.size(44.dp)) { Box(contentAlignment = Alignment.Center) { Icon(icon, null, tint = Color(0xFF9BE9DB)) } }
            Spacer(Modifier.width(13.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                Text(subtitle, color = Color(0xFFB6C7D5), style = MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.Default.ChevronRight, null, tint = Color(0xFF9BE9DB))
        }
    }
}

@Composable
private fun ToolTile(tool: EmaPlusTool, isEnglish: Boolean, group: String? = null, locked: Boolean = false, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = Modifier.fillMaxWidth().heightIn(min = 66.dp), color = Color(0xB8172A3D), shape = RoundedCornerShape(15.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x223D7082))) {
        Row(Modifier.padding(horizontal = 13.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.AutoAwesome, null, tint = Color(0xFF83DCCD), modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(if (isEnglish) tool.en else tool.fa, color = Color.White, fontWeight = FontWeight.SemiBold)
                Text(if (locked) if (isEnglish) "Paid · unlock with wallet access" else "پولی · برای استفاده کیف پول یا اشتراک لازم است" else group ?: if (isEnglish) tool.hintEn else tool.hintFa, color = if (locked) Color(0xFFFFC875) else Color(0xFF9FB3C5), style = MaterialTheme.typography.labelSmall)
            }
            Icon(if (locked) Icons.Default.Lock else Icons.Default.ArrowForward, null, tint = if (locked) Color(0xFFFFC875) else Color(0xFF759EB1), modifier = Modifier.size(17.dp))
        }
    }
}

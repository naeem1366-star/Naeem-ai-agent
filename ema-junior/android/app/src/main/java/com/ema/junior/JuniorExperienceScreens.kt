package com.ema.junior

import android.speech.tts.TextToSpeech
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import coil.request.ImageRequest
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale
import com.ema.junior.data.JuniorCourse
import com.ema.junior.data.JuniorLesson
import com.ema.junior.data.JuniorMission
import com.ema.junior.data.JuniorPost
import com.ema.junior.data.JuniorNewsItem

private val Night = Color(0xFF07080B)
private val Panel = Color(0xD916171D)
private val SoftWhite = Color(0xFFF1F0F4)
private val Pale = Color(0xFFB7B5C0)
private val Aqua = Color(0xFFBAC8DC)
private val Lilac = Color(0xFFB6A3CB)
private val Amber = Color(0xFFE6C994)

@Composable
fun JuniorBackdrop() {
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF050608), Color(0xFF111116), Color(0xFF08090D))))) {
        AsyncImage(model = ImageRequest.Builder(LocalContext.current).data("https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1200&q=80").crossfade(true).build(), contentDescription = null, modifier = Modifier.fillMaxSize().alpha(.38f), contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xD9050608), Color(0xA8111116), Color(0xE608090D)))))
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color(0x444A405C), Color(0x183A4555), Color.Transparent), radius = 1050f)))
        Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(Color(0x142C3B50), Color.Transparent, Color(0x1A5B486A)))))
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
            val points = listOf(
                androidx.compose.ui.geometry.Offset(size.width*.12f,size.height*.12f),
                androidx.compose.ui.geometry.Offset(size.width*.82f,size.height*.08f),
                androidx.compose.ui.geometry.Offset(size.width*.68f,size.height*.30f),
                androidx.compose.ui.geometry.Offset(size.width*.22f,size.height*.47f),
                androidx.compose.ui.geometry.Offset(size.width*.91f,size.height*.62f)
            )
            points.forEachIndexed { i, p -> drawCircle(Color.White.copy(alpha=.20f), radius=if(i%2==0) 2.2f else 1.4f, center=p) }
            drawCircle(Brush.radialGradient(listOf(Color(0x335E8CBF), Color.Transparent)), radius=size.width*.52f, center=androidx.compose.ui.geometry.Offset(size.width*.88f,size.height*.16f))
        }
    }
}

@Composable
fun JuniorHomeScreen(
    onNavigate: (String) -> Unit, onProfile: () -> Unit,
    newsItems: List<JuniorNewsItem>, communityPosts: List<JuniorPost>,
    newsLoading: Boolean, communityLoading: Boolean,
    onCommunity: () -> Unit, onNews: () -> Unit
) {
    val ink = Color(0xFFF4F6FF)
    val muted = Color(0xFFB8C6E8)
    val glass = Color(0xB91B2A49)
    val line = Color(0x665F83B8)
    val featured = newsItems.firstOrNull()
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(15.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text("ایما کودکان", color = Color(0xFFD8D8DE), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .7.sp)
                Text("سلام رفیق! 👋", color = ink, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("اینجا دور هم از چیزهای باحال حرف می‌زنیم.", color = muted, fontSize = 12.sp)
            }
            IconButton(onClick=onProfile, modifier=Modifier.size(48.dp).clip(CircleShape).background(Color(0x553C6C9C))) {
                Icon(Icons.Rounded.AccountCircle, null, tint=Color(0xFFB9EFFF), modifier=Modifier.size(31.dp))
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.spacedBy(8.dp), verticalAlignment=Alignment.CenterVertically) {
            Surface(onClick={onNavigate("academy")}, shape=RoundedCornerShape(50), color=Color(0x443B8BA8), border=androidx.compose.foundation.BorderStroke(1.dp, Color(0x7774D9EB))) {
                Row(Modifier.padding(horizontal=13.dp, vertical=9.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.School,null,tint=Color(0xFF9CEBFA),modifier=Modifier.size(17.dp))
                    Text("آموزش",color=ink,fontSize=12.sp,fontWeight=FontWeight.Bold)
                }
            }
            Surface(onClick={onNavigate("missions")}, shape=RoundedCornerShape(50), color=Color(0x443B8BA8), border=androidx.compose.foundation.BorderStroke(1.dp, line)) {
                Row(Modifier.padding(horizontal=13.dp, vertical=9.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.Explore,null,tint=Color(0xFFB9A7FF),modifier=Modifier.size(17.dp))
                    Text("مأموریت‌ها",color=ink,fontSize=12.sp,fontWeight=FontWeight.Bold)
                }
            }
            Spacer(Modifier.weight(1f))
            IconButton(onClick=onCommunity, modifier=Modifier.size(40.dp).clip(CircleShape).background(Color(0x443B8BA8))) {
                Icon(Icons.Rounded.Edit,null,tint=Color(0xFF9CEBFA))
            }
        }
        // The AI host is a distinct, clearly labelled participant in the shared room.
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = Color(0xD916171D),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x557E718F)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(48.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF4A3E5B), Color(0xFF273748)))), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.SmartToy, null, tint = Color(0xFFE1D4F0), modifier = Modifier.size(27.dp))
                }
                Spacer(Modifier.width(11.dp))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("ایما جونیور", color = ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    Text("میزبان هوشمند جمع", color = Color(0xFFC9B9DC), fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                    Text("اینجا درباره بازی‌ها، کنسول‌ها و کشف‌های تازه گپ می‌زنیم.", color = muted, fontSize = 11.sp, lineHeight = 17.sp)
                }
                TextButton(onClick = onCommunity) { Text("گپ بزن", color = Color(0xFFE1D4F0), fontSize = 11.sp) }
            }
        }
        // The host's featured topic is part of the shared conversation stream, not a separate news dashboard.
        if (featured != null) {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(Brush.linearGradient(listOf(Color(0xDD263F70),Color(0xCC493B79),Color(0xCC244C66)))).then(Modifier).clickable(onClick=onNews).padding(16.dp), verticalArrangement=Arrangement.spacedBy(9.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.size(34.dp).clip(CircleShape).background(Color(0x5577DDEC)),contentAlignment=Alignment.Center) {
                        Icon(Icons.Rounded.AutoAwesome,null,tint=Color(0xFF9CEBFA))
                    }
                    Spacer(Modifier.width(9.dp))
                    Column(Modifier.weight(1f)) {
                        Text("ایما جونیور · موضوع برای گپ",color=Color(0xFF9CEBFA),fontSize=12.sp,fontWeight=FontWeight.ExtraBold)
                        Text(featured.category,color=muted,fontSize=10.sp)
                    }
                    Icon(Icons.Rounded.ChevronLeft,null,tint=ink)
                }
                Text(featured.title,color=ink,fontSize=19.sp,fontWeight=FontWeight.Black,lineHeight=27.sp)
                val summary=featured.summary.replace(Regex("<[^>]*>"),"").replace(Regex("\\s+")," ").trim()
                if(summary.isNotBlank()) Text(summary.take(190)+(if(summary.length>190)"…" else ""),color=Color(0xFFE0E9FF),fontSize=13.sp,lineHeight=21.sp)
                Text("تو درباره‌اش چی می‌دونی؟ بیا توی گفت‌وگو بگو.",color=Color(0xFFFFD98A),fontSize=12.sp,fontWeight=FontWeight.Bold)
            }
        } else if(newsLoading) {
            Surface(shape=RoundedCornerShape(20.dp),color=glass,border=androidx.compose.foundation.BorderStroke(1.dp,line)) {
                Row(Modifier.fillMaxWidth().padding(15.dp),verticalAlignment=Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(18.dp),color=Color(0xFF8BE5F1),strokeWidth=2.dp)
                    Spacer(Modifier.width(10.dp))
                    Text("ایما داره موضوع‌های تازه و مناسب سن شما رو پیدا می‌کنه…",color=muted,fontSize=12.sp)
                }
            }
        }
        Row(verticalAlignment=Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("گپِ بچه‌ها",color=ink,fontSize=20.sp,fontWeight=FontWeight.Black)
                Text("حرف‌ها و ایده‌هایی که بچه‌ها به اشتراک گذاشتن",color=muted,fontSize=11.sp)
            }
            TextButton(onClick=onCommunity) { Text("همهٔ گفت‌وگوها",color=Color(0xFF9CEBFA),fontSize=11.sp) }
        }
        if(communityLoading && communityPosts.isEmpty()) {
            repeat(2) {
                Surface(shape=RoundedCornerShape(22.dp),color=glass,border=androidx.compose.foundation.BorderStroke(1.dp,line)) {
                    Row(Modifier.fillMaxWidth().padding(16.dp),verticalAlignment=Alignment.CenterVertically) {
                        CircularProgressIndicator(Modifier.size(18.dp),color=Color(0xFF8BE5F1),strokeWidth=2.dp)
                        Spacer(Modifier.width(12.dp))
                        Text("داریم پیام‌های تأییدشده رو میاریم…",color=muted,fontSize=12.sp)
                    }
                }
            }
        } else if(communityPosts.isEmpty()) {
            Surface(shape=RoundedCornerShape(23.dp),color=glass,border=androidx.compose.foundation.BorderStroke(1.dp,line),modifier=Modifier.fillMaxWidth().clickable(onClick=onCommunity)) {
                Column(Modifier.padding(17.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                    Text("💬 اولین موضوع رو تو شروع کن",color=ink,fontSize=15.sp,fontWeight=FontWeight.Bold)
                    Text("از بازی‌ای که دوست داری، کنسول جدید، ایده یا چیزی که کشف کردی بنویس.",color=muted,fontSize=12.sp,lineHeight=19.sp)
                    Text("رفتن به جمع و نوشتن پیام  ←",color=Color(0xFF9CEBFA),fontSize=12.sp,fontWeight=FontWeight.Bold)
                }
            }
        } else {
            communityPosts.take(12).forEachIndexed { index, post ->
                val colors=listOf(Color(0xFF69D8E8),Color(0xFFB5A0FF),Color(0xFFFFD18B),Color(0xFF8BD7B5))
                val accent=colors[index%colors.size]
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(glass).then(Modifier).clickable(onClick=onCommunity).padding(14.dp),verticalAlignment=Alignment.Top) {
                    Box(Modifier.size(40.dp).clip(CircleShape).background(accent.copy(alpha=.20f)),contentAlignment=Alignment.Center) {
                        Text(post.authorName.take(1),color=accent,fontSize=17.sp,fontWeight=FontWeight.Black)
                    }
                    Spacer(Modifier.width(11.dp))
                    Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment=Alignment.CenterVertically) {
                            Text(post.authorName,color=ink,fontSize=13.sp,fontWeight=FontWeight.Bold,modifier=Modifier.weight(1f))
                            Text(post.topic,color=accent,fontSize=10.sp,fontWeight=FontWeight.SemiBold)
                        }
                        Text(post.body,color=Color(0xFFE3E9F8),fontSize=13.sp,lineHeight=21.sp)
                        Text("نمایش در جمع · پس از بررسی",color=muted,fontSize=10.sp)
                    }
                }
            }
        }
        Surface(shape=RoundedCornerShape(22.dp),color=Color(0x332D6D8A),border=androidx.compose.foundation.BorderStroke(1.dp,Color(0x5574D9EB)),modifier=Modifier.fillMaxWidth().clickable(onClick=onCommunity)) {
            Row(Modifier.padding(15.dp),verticalAlignment=Alignment.CenterVertically) {
                Icon(Icons.Rounded.ChatBubbleOutline,null,tint=Color(0xFF9CEBFA),modifier=Modifier.size(22.dp))
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text("حرفی برای جمع داری؟",color=ink,fontSize=13.sp,fontWeight=FontWeight.Bold)
                    Text("موضوعت رو بنویس تا بعد از بررسی به جمع اضافه بشه.",color=muted,fontSize=11.sp)
                }
                Icon(Icons.Rounded.ArrowBack,null,tint=Color(0xFF9CEBFA))
            }
        }
        Text("موضوع‌های مورد علاقهٔ جمع",color=muted,fontSize=12.sp,fontWeight=FontWeight.Bold)
        Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.spacedBy(7.dp)) {
            listOf("🎮 گیم و کنسول", "🤖 تکنولوژی", "🎬 فیلم و انیمیشن").forEach { topic ->
                Surface(shape=RoundedCornerShape(50), color=Color(0x332D303A), border=androidx.compose.foundation.BorderStroke(1.dp,Color(0x447F718F)), modifier=Modifier.weight(1f).clickable(onClick=onCommunity)) {
                    Text(topic,color=Color(0xFFE0D9E8),fontSize=9.sp,fontWeight=FontWeight.SemiBold,textAlign=TextAlign.Center,modifier=Modifier.padding(horizontal=5.dp,vertical=10.dp),maxLines=1)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
private fun JuniorHomeAction(title: String, subtitle: String, imageUrl: String, tint: Color, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(modifier.clip(RoundedCornerShape(22.dp)).background(Color.White).clickable(onClick=onClick)) {
        Box(Modifier.fillMaxWidth().height(104.dp)) {
            AsyncImage(model=ImageRequest.Builder(LocalContext.current).data(imageUrl).crossfade(true).build(), contentDescription=title, modifier=Modifier.fillMaxSize(), contentScale=ContentScale.Crop)
            Box(Modifier.fillMaxSize().background(tint.copy(alpha=.22f)))
        }
        Column(Modifier.padding(horizontal=12.dp, vertical=11.dp), verticalArrangement=Arrangement.spacedBy(4.dp)) {
            Text(title, color=Color(0xFF17233B), fontSize=13.sp, fontWeight=FontWeight.ExtraBold)
            Text(subtitle, color=Color(0xFF65728B), fontSize=10.sp, maxLines=1)
        }
    }
}

@Composable
private fun HomeStat(title:String,value:String,icon:ImageVector,tint:Color,modifier:Modifier=Modifier) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(Panel).padding(14.dp)) {
        Icon(icon,null,tint=tint,modifier=Modifier.size(22.dp))
        Spacer(Modifier.height(8.dp))
        Text(value,color=SoftWhite,fontWeight=FontWeight.ExtraBold,fontSize=17.sp)
        Text(title,color=Pale,fontSize=10.sp)
    }
}

@Composable
private fun HomeAction(title:String,subtitle:String,icon:ImageVector,tint:Color,modifier:Modifier=Modifier,onClick:()->Unit) {
    Column(modifier.clip(RoundedCornerShape(20.dp)).background(Panel).clickable(onClick=onClick).padding(14.dp)) {
        Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(tint.copy(alpha=.16f)),contentAlignment=Alignment.Center){Icon(icon,null,tint=tint,modifier=Modifier.size(24.dp))}
        Spacer(Modifier.height(10.dp))
        Text(title,color=SoftWhite,fontWeight=FontWeight.Bold,fontSize=14.sp)
        Text(subtitle,color=Pale,fontSize=10.sp)
    }
}

@Composable
fun JuniorAcademyScreen(
    courses: List<JuniorCourse>,
    loading: Boolean,
    error: String?,
    onLesson: (JuniorLesson) -> Unit,
    onNature: () -> Unit
) {
    var category by remember { mutableStateOf("همه") }
    val categories=listOf("همه","زبان","کدنویسی","علوم")
    val filtered = courses.filter { course ->
        category=="همه" ||
            (category=="زبان" && course.subject=="language") ||
            (category=="کدنویسی" && course.subject=="coding") ||
            (category=="علوم" && course.subject=="science")
    }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(Color(0xFFF4F6FC)).padding(16.dp),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Text("آکادمی کشف",color=Color(0xFF202B45),fontSize=25.sp,fontWeight=FontWeight.Black)
        Text("مسیرها و درس‌های منتشرشده از حساب تو دریافت می‌شوند.",color=Color(0xFF66738D),fontSize=12.sp)
        LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            items(categories){ c -> FilterChip(selected=category==c,onClick={category=c},label={Text(c)},colors=FilterChipDefaults.filterChipColors(selectedContainerColor=Color(0xFFDCE7F7),labelColor=Color(0xFF202B45),selectedLabelColor=Color.White)) }
        }
        if(loading) { CircularProgressIndicator(color=Color(0xFF287E8A),modifier=Modifier.align(Alignment.CenterHorizontally)) }
        if(!error.isNullOrBlank()) {
            Card(colors=CardDefaults.cardColors(containerColor=Color(0xFFFFE9E6)),shape=RoundedCornerShape(18.dp)) {
                Text(error,color=Color(0xFF202B45),fontSize=12.sp,modifier=Modifier.padding(14.dp))
            }
        }
        if(!loading && error.isNullOrBlank() && filtered.isEmpty()) {
            Card(colors=CardDefaults.cardColors(containerColor=Color.White),shape=RoundedCornerShape(18.dp)) {
                Text(if(courses.isEmpty())"هنوز دوره‌ی منتشرشده‌ای برای حساب تو دریافت نشده است." else "در این دسته فعلاً دوره‌ی منتشرشده‌ای وجود ندارد.",color=Color(0xFF66738D),fontSize=12.sp,modifier=Modifier.padding(15.dp))
            }
        }
        filtered.forEach { course ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color.White).padding(15.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).clip(RoundedCornerShape(13.dp)).background(Color(0xFF287E8A).copy(alpha=.15f)),contentAlignment=Alignment.Center) {
                        Icon(if(course.subject=="language")Icons.Rounded.MenuBook else Icons.Rounded.Lightbulb,null,tint=Color(0xFF287E8A))
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(course.title,color=Color(0xFF202B45),fontWeight=FontWeight.ExtraBold,fontSize=15.sp)
                        Text("${course.lessons.size} درس منتشرشده · ${course.difficulty}",color=Color(0xFF66738D),fontSize=10.sp)
                    }
                }
                if(course.description.isNotBlank()) Text(course.description,color=Color(0xFF66738D),fontSize=11.sp,lineHeight=18.sp)
                course.lessons.forEach { lesson ->
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp)).background(Color(0xFFF0F3F9)).clickable { onLesson(lesson) }.padding(11.dp),verticalAlignment=Alignment.CenterVertically) {
                        Icon(Icons.Rounded.PlayCircleOutline,null,tint=Color(0xFF287E8A))
                        Spacer(Modifier.width(8.dp))
                        Text(lesson.title,color=Color(0xFF202B45),fontSize=12.sp,modifier=Modifier.weight(1f))
                        Text(if(lesson.progress?.optString("status")=="completed")"تکمیل‌شده" else "شروع",color=Color(0xFFB66A2D),fontSize=10.sp)
                    }
                }
            }
        }
        VisualFeatureCard("اطلس طبیعت","کاتالوگ تصویری جنگل، جانوران و زیست‌بوم‌ها","کشف تصویری",Icons.Rounded.Park,listOf(Color(0xFF1E665D),Color(0xFF76A77A)),onNature)
        Text("فقط دوره‌هایی نمایش داده می‌شوند که سرور برای حساب فعال و دارای تأیید سرپرست منتشر کرده باشد.",color=Color(0xFF66738D),fontSize=10.sp)
    }
}

@Composable
private fun VisualFeatureCard(title:String,subtitle:String,meta:String,icon:ImageVector,colors:List<Color>,onClick:()->Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(23.dp)).background(Panel).clickable(onClick=onClick)) {
        Box(Modifier.fillMaxWidth().height(132.dp).background(Brush.linearGradient(colors))) {
            val photo = when(meta) {
                "زبان انگلیسی · سطح پایه" -> "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1000&q=80"
                "علوم · کاوش تصویری" -> "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1000&q=80"
                "کدنویسی · پروژه‌محور" -> "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1000&q=80"
                "هنر · تمرین عملی" -> "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=1000&q=80"
                else -> "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1000&q=80"
            }
            AsyncImage(model=ImageRequest.Builder(LocalContext.current).data(photo).crossfade(true).build(),contentDescription=title,modifier=Modifier.fillMaxSize().alpha(.48f),contentScale=ContentScale.Crop)
            androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                drawCircle(Color.White.copy(alpha=.12f),radius=size.height*.78f,center=androidx.compose.ui.geometry.Offset(size.width*.86f,size.height*.10f))
                drawCircle(Color.White.copy(alpha=.09f),radius=size.height*.48f,center=androidx.compose.ui.geometry.Offset(size.width*.12f,size.height*.92f))
                val p=androidx.compose.ui.graphics.Path().apply { moveTo(0f,size.height*.82f); quadraticTo(size.width*.42f,size.height*.35f,size.width*.70f,size.height*.77f); lineTo(size.width,size.height*.60f); lineTo(size.width,size.height); lineTo(0f,size.height); close() }
                drawPath(p,Color(0x33405070))
            }
            Icon(icon,null,tint=Color.White.copy(alpha=.94f),modifier=Modifier.align(Alignment.Center).size(54.dp))
            Text(meta,color=Color.White,fontSize=10.sp,fontWeight=FontWeight.Bold,modifier=Modifier.align(Alignment.BottomStart).padding(13.dp).clip(CircleShape).background(Color(0x55303B57)).padding(horizontal=10.dp,vertical=6.dp))
            Icon(Icons.Rounded.ChevronRight,null,tint=Color.White,modifier=Modifier.align(Alignment.TopEnd).padding(14.dp))
        }
        Column(Modifier.padding(15.dp)) {
            Text(title,color=SoftWhite,fontWeight=FontWeight.ExtraBold,fontSize=17.sp)
            Spacer(Modifier.height(4.dp))
            Text(subtitle,color=Pale,fontSize=11.sp)
        }
    }
}

@Composable
fun JuniorEnglishLessonScreen(onBack:()->Unit) {
    var step by remember { mutableIntStateOf(0) }
    var answer by remember { mutableIntStateOf(-1) }
    var checked by remember { mutableStateOf(false) }
    var sentence by remember { mutableStateOf("") }
    var writingChecked by remember { mutableStateOf(false) }
    val context= LocalContext.current
    val tts= remember { TextToSpeech(context) { status -> if(status==TextToSpeech.SUCCESS) { /* engine initialized */ } } }
    DisposableEffect(tts) { onDispose { tts.stop(); tts.shutdown() } }
    val words=listOf(
        Triple("curious","/ˈkjʊr.i.əs/","کنجکاو"),
        Triple("observe","/əbˈzɝːv/","با دقت مشاهده کردن"),
        Triple("habitat","/ˈhæb.ɪ.tæt/","زیستگاه")
    )
    val current=words[step.coerceIn(0,2)]
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(14.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically) {
            IconButton(onClick=onBack){Icon(Icons.Rounded.ArrowBack,null,tint=Color.White)}
            Column { Text("انگلیسی · درس تصویری",color=SoftWhite,fontWeight=FontWeight.ExtraBold,fontSize=20.sp); Text("مرحله ${step+1} از ۳",color=Pale,fontSize=11.sp) }
        }
        LinearProgressIndicator(progress={ (step+1)/3f },modifier=Modifier.fillMaxWidth().height(6.dp).clip(CircleShape),color=Aqua,trackColor=Color(0x553B4C70))
        Box(Modifier.fillMaxWidth().height(165.dp).clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF275E78),Color(0xFF6B619D))))) {
            androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                drawCircle(Color.White.copy(alpha=.12f),radius=size.height*.72f,center=androidx.compose.ui.geometry.Offset(size.width*.83f,size.height*.2f))
                drawCircle(Color(0x557CE0B4),radius=size.height*.40f,center=androidx.compose.ui.geometry.Offset(size.width*.18f,size.height*.85f))
            }
            Icon(if(step==0) Icons.Rounded.Explore else if(step==1) Icons.Rounded.Explore else Icons.Rounded.Park,null,tint=Color.White,modifier=Modifier.align(Alignment.Center).size(66.dp))
            Text(if(step==0)"یک کاوشگر کنجکاو" else if(step==1)"با دقت نگاه کن" else "خانه‌ی هر موجود",color=Color.White,fontSize=12.sp,fontWeight=FontWeight.Bold,modifier=Modifier.align(Alignment.BottomStart).padding(14.dp))
        }
        Card(colors=CardDefaults.cardColors(containerColor=Panel),shape=RoundedCornerShape(22.dp)) {
            Column(Modifier.fillMaxWidth().padding(18.dp),horizontalAlignment=Alignment.CenterHorizontally) {
                Text(current.first,color=Amber,fontSize=29.sp,fontWeight=FontWeight.Black)
                Text(current.second,color=Pale,fontSize=12.sp)
                Text(current.third,color=SoftWhite,fontSize=18.sp,fontWeight=FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                OutlinedButton(onClick={tts.language=Locale.US; tts.speak(current.first,TextToSpeech.QUEUE_FLUSH,null,"word")}) { Icon(Icons.Rounded.VolumeUp,null); Spacer(Modifier.width(6.dp)); Text("شنیدن تلفظ") }
                Text(when(step){0->"A curious person asks questions and wants to learn.";1->"Scientists observe plants and animals carefully.";else->"A forest can be the habitat of many animals."},color=SoftWhite,fontSize=13.sp,textAlign=TextAlign.Center,lineHeight=22.sp)
            }
        }
        Text("کدام معنی درست است؟",color=SoftWhite,fontWeight=FontWeight.Bold,fontSize=16.sp)
        val options=when(step){0->listOf("خسته","کنجکاو","گرسنه");1->listOf("نادیده گرفتن","با دقت مشاهده کردن","فراموش کردن");else->listOf("زیستگاه","آسمان","غذا")}
        options.forEachIndexed { i,option ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(if(answer==i)Color(0x884A6592) else Panel).clickable(enabled=!checked){answer=i}.padding(12.dp),verticalAlignment=Alignment.CenterVertically) {
                RadioButton(selected=answer==i,onClick={if(!checked)answer=i},colors=RadioButtonDefaults.colors(selectedColor=Aqua,unselectedColor=Pale))
                Text(option,color=SoftWhite,fontSize=14.sp)
            }
        }
        if(checked) Text(if(answer==1 && step<2 || answer==0 && step==2)"آفرین! معنی را درست پیدا کردی." else "پاسخ درست: ${current.third}",color=if((answer==1 && step<2)||(answer==0 && step==2))Aqua else Amber,fontWeight=FontWeight.Bold)
        Card(colors=CardDefaults.cardColors(containerColor=Panel),shape=RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Text("Writing · جمله‌ی خودت را بساز",color=SoftWhite,fontWeight=FontWeight.Bold,fontSize=14.sp)
                Text("با واژه‌ی ${current.first} یک جمله‌ی کوتاه انگلیسی بنویس.",color=Pale,fontSize=11.sp)
                OutlinedTextField(value=sentence,onValueChange={sentence=it;writingChecked=false},modifier=Modifier.fillMaxWidth(),placeholder={Text("I am curious about ...")},singleLine=false,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=Color.White,unfocusedTextColor=Color.White,focusedBorderColor=Aqua,unfocusedBorderColor=Color(0x667F91BD),cursorColor=Aqua))
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick={if(sentence.isNotBlank()){tts.language=Locale.US;tts.speak(sentence,TextToSpeech.QUEUE_FLUSH,null,"student_sentence")}},enabled=sentence.isNotBlank(),modifier=Modifier.weight(1f)){Text("شنیدن جمله")}
                    Button(onClick={writingChecked=true},enabled=sentence.trim().split(Regex("\\s+")).size>=3,modifier=Modifier.weight(1f),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))){Text("بررسی")}
                }
                if(writingChecked) Text(if(sentence.contains(current.first,true))"آفرین؛ واژه‌ی هدف را درست به کار بردی. حالا جمله را از نظر معنی و دستور هم مرور کن." else "جمله‌ات را یک بار دیگر بخوان و واژه‌ی ${current.first} را در آن به کار ببر.",color=if(sentence.contains(current.first,true))Aqua else Amber,fontSize=11.sp)
                Text("Speaking · جمله را با صدای بلند تکرار کن؛ ضبط صدا در این نسخه انجام نمی‌شود.",color=Pale,fontSize=10.sp)
            }
        }
        Button(onClick={
            if(!checked) checked=true
            else { if(step<2){step++;answer=-1;checked=false;sentence="";writingChecked=false}else onBack() }
        },enabled=answer>=0,modifier=Modifier.fillMaxWidth().height(52.dp),shape=RoundedCornerShape(16.dp),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))) {
            Text(if(!checked)"بررسی پاسخ" else if(step<2)"درس بعدی" else "پایان درس",color=Color.White,fontWeight=FontWeight.Bold)
        }
        Text("این درس نمونه‌ی آموزشی قابل اجراست؛ امتیاز و پیشرفت حساب فقط با پاسخ تأییدشده‌ی سرور ثبت می‌شود.",color=Pale,fontSize=10.sp,textAlign=TextAlign.Center)
    }
}

@Composable
fun JuniorServerLessonScreen(
    lesson: JuniorLesson,
    busy: Boolean,
    result: String,
    onComplete: (Int) -> Unit,
    onBack: () -> Unit
) {
    var selected by remember(lesson.id) { mutableIntStateOf(-1) }
    var practiceResponse by remember(lesson.id) { mutableStateOf("") }
    val blocks=lesson.content.optJSONArray("blocks")
    var explanation=""
    var practice=""
    var quiz: org.json.JSONObject?=null
    if(blocks!=null) for(i in 0 until blocks.length()) {
        val block=blocks.optJSONObject(i) ?: continue
        when(block.optString("kind")) {
            "explain" -> explanation=block.optString("text")
            "practice" -> practice=block.optString("prompt")
            "quiz" -> quiz=block
        }
    }
    val question=quiz?.optString("question").orEmpty()
    val options=quiz?.optJSONArray("options")
    val context=LocalContext.current
    val tts=remember { TextToSpeech(context) { } }
    DisposableEffect(tts) { onDispose { tts.stop();tts.shutdown() } }
    val speakingPhrase = if(lesson.languageCode=="en") when(lesson.title) {
        "سلام و معرفی خودت" -> "Hello! My name is Alex. Nice to meet you."
        "رنگ‌ها و چیزهای اطراف" -> "The sky is blue. The grass is green."
        "من دوست دارم" -> "I like music. I like reading."
        else -> "Hello! How are you today?"
    } else ""
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically) {
            IconButton(onClick=onBack){Icon(Icons.Rounded.ArrowBack,null,tint=Color.White)}
            Column { Text(lesson.title,color=SoftWhite,fontWeight=FontWeight.ExtraBold,fontSize=20.sp); Text("درس دریافت‌شده از آکادمی",color=Pale,fontSize=10.sp) }
        }
        if(explanation.isNotBlank()) Card(colors=CardDefaults.cardColors(containerColor=Panel),shape=RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Text("یاد بگیر",color=Aqua,fontWeight=FontWeight.Bold)
                Text(explanation,color=SoftWhite,fontSize=14.sp,lineHeight=23.sp)
                OutlinedButton(onClick={tts.language=Locale.US;tts.speak(explanation,TextToSpeech.QUEUE_FLUSH,null,"lesson_explain")}) {
                    Icon(Icons.Rounded.VolumeUp,null);Spacer(Modifier.width(6.dp));Text("شنیدن توضیح")
                }
            }
        }
        if(practice.isNotBlank()) Card(colors=CardDefaults.cardColors(containerColor=Color(0xCC294A52)),shape=RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(15.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Text("تمرین کن · نوشتن",color=Amber,fontWeight=FontWeight.Bold)
                Text(practice,color=SoftWhite,fontSize=13.sp,lineHeight=21.sp)
                OutlinedTextField(value=practiceResponse,onValueChange={practiceResponse=it},modifier=Modifier.fillMaxWidth(),placeholder={Text("پاسخت را اینجا بنویس…")},minLines=2,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=Color.White,unfocusedTextColor=Color.White,focusedBorderColor=Aqua,unfocusedBorderColor=Color(0x667F91BD),cursorColor=Aqua))
                Text("این تمرین نوشتاری فعلاً روی دستگاه می‌ماند و امتیاز سروری ندارد.",color=Pale,fontSize=9.sp)
            }
        }
        if(speakingPhrase.isNotBlank()) Card(colors=CardDefaults.cardColors(containerColor=Panel),shape=RoundedCornerShape(18.dp)) {
            Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
                Text("Listening & Speaking · انگلیسی آمریکایی",color=Aqua,fontWeight=FontWeight.Bold,fontSize=12.sp)
                Text(speakingPhrase,color=SoftWhite,fontSize=15.sp,fontWeight=FontWeight.SemiBold)
                OutlinedButton(onClick={tts.language=Locale.US;tts.speak(speakingPhrase,TextToSpeech.QUEUE_FLUSH,null,"english_phrase")}) { Icon(Icons.Rounded.VolumeUp,null);Spacer(Modifier.width(6.dp));Text("شنیدن و تکرار با صدای بلند") }
                Text("ضبط صدا انجام نمی‌شود؛ فقط گوش کن و با صدای خودت تکرار کن.",color=Pale,fontSize=9.sp)
            }
        }
        if(question.isNotBlank()) {
            Text("حالا خودت امتحان کن",color=SoftWhite,fontSize=16.sp,fontWeight=FontWeight.ExtraBold)
            Text(question,color=SoftWhite,fontSize=14.sp,fontWeight=FontWeight.Bold)
            if(options!=null) for(i in 0 until options.length()) {
                val option=options.optString(i)
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if(selected==i)Color(0x884A6592) else Panel).clickable(enabled=result.isBlank()&&!busy){selected=i}.padding(11.dp),verticalAlignment=Alignment.CenterVertically) {
                    RadioButton(selected==i,onClick={if(result.isBlank()&&!busy)selected=i},colors=RadioButtonDefaults.colors(selectedColor=Aqua,unselectedColor=Pale))
                    Text(option,color=SoftWhite,fontSize=13.sp)
                }
            }
            if(result.isNotBlank()) Text(result,color=Aqua,fontSize=12.sp,fontWeight=FontWeight.Bold)
            Button(onClick={onComplete(selected)},enabled=selected>=0&&!busy&&result.isBlank(),modifier=Modifier.fillMaxWidth().height(50.dp),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))) {
                Text(if(busy)"در حال بررسی با سرور…" else if(result.isNotBlank())"پاسخ ارسال شد" else "بررسی پاسخ",color=Color.White,fontWeight=FontWeight.Bold)
            }
        } else {
            Text("برای این درس هنوز تمرین پایانی منتشر نشده است.",color=Pale,fontSize=12.sp)
        }
        Text("پاسخ‌نامه در برنامه نگهداری نمی‌شود؛ بررسی و ثبت نتیجه توسط سرور انجام می‌شود.",color=Pale,fontSize=10.sp,textAlign=TextAlign.Center)
    }
}

@Composable
fun JuniorNatureScreen(onBack:()->Unit,onMission:()->Unit) {
    var selected by remember { mutableIntStateOf(0) }
    val topics=listOf(
        Triple("جنگل؛ شهر زنده‌ها","در جنگل، درختان، قارچ‌ها، حشرات و جانوران یک شبکه‌ی به‌هم‌پیوسته می‌سازند.","جنگل"),
        Triple("پروانه‌ها؛ دگردیسی شگفت‌انگیز","پروانه از تخم به لارو، شفیره و سپس حشره‌ی بالغ تبدیل می‌شود.","حشرات"),
        Triple("کوهستان؛ خانه‌ی سازگاری","گیاهان و جانوران کوهستان با سرما، باد و کمبود اکسیژن سازگار می‌شوند.","زیست‌بوم"),
        Triple("پرندگان؛ استادان جهت‌یابی","بعضی پرندگان از نشانه‌های زمین، خورشید و میدان مغناطیسی برای مهاجرت کمک می‌گیرند.","جانوران")
    )
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(Color(0xFFF4F6FC)).padding(16.dp),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically){IconButton(onClick=onBack){Icon(Icons.Rounded.ArrowBack,null,tint=Color.White)};Column{Text("اطلس طبیعت",color=Color(0xFF202B45),fontSize=23.sp,fontWeight=FontWeight.Black);Text("کاتالوگ تصویری کشف‌های جهان زنده",color=Color(0xFF66738D),fontSize=11.sp)}}
        val palettes=listOf(listOf(Color(0xFF1C6457),Color(0xFF8EAA76)),listOf(Color(0xFF76518C),Color(0xFFE5A6A3)),listOf(Color(0xFF3A5579),Color(0xFF9C9CB5)),listOf(Color(0xFF315C7A),Color(0xFF9AB7A2)))
        topics.forEachIndexed { i,t ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(21.dp)).background(Color.White).clickable{selected=i}.padding(12.dp)) {
                Box(Modifier.fillMaxWidth().height(112.dp).clip(RoundedCornerShape(16.dp)).background(Brush.linearGradient(palettes[i])),contentAlignment=Alignment.Center) {
                    val naturePhotos = listOf("https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1000&q=80","https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=1000&q=80","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1000&q=80","https://images.unsplash.com/photo-1444464666168-49d633b86797?w=1000&q=80")
                    AsyncImage(model=ImageRequest.Builder(LocalContext.current).data(naturePhotos[i]).crossfade(true).build(),contentDescription=t.first,modifier=Modifier.fillMaxSize().alpha(.62f),contentScale=ContentScale.Crop)
                    Icon(when(i){0->Icons.Rounded.Park;1->Icons.Rounded.Eco;2->Icons.Rounded.Explore;else->Icons.Rounded.Explore},null,tint=Color.White,modifier=Modifier.size(48.dp))
                    Text(t.third,color=Color.White,fontSize=10.sp,fontWeight=FontWeight.Bold,modifier=Modifier.align(Alignment.BottomStart).padding(10.dp).clip(CircleShape).background(Color(0x55303B57)).padding(horizontal=10.dp,vertical=5.dp))
                }
                Spacer(Modifier.height(9.dp))
                Text(t.first,color=Color(0xFF202B45),fontWeight=FontWeight.ExtraBold,fontSize=15.sp)
                if(selected==i){Spacer(Modifier.height(5.dp));Text(t.second,color=Color(0xFF66738D),fontSize=12.sp,lineHeight=20.sp)}
            }
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color(0xFFE5F2ED)),shape=RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(16.dp)) {
                Text("مأموریت مشاهده‌گر",color=Color(0xFFB66A2D),fontWeight=FontWeight.ExtraBold)
                Text("در طبیعت یا پارک، یک برگ یا پرنده را از فاصله‌ی امن مشاهده کن. سه ویژگی‌اش را بنویس؛ لازم نیست از خودت عکس یا فیلم بگیری.",color=Color(0xFF202B45),fontSize=12.sp,lineHeight=20.sp)
                Spacer(Modifier.height(10.dp))
                Button(onClick=onMission,colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))){Text("رفتن به مأموریت‌ها")}
            }
        }
        Text("تصویرهای این نسخه، تصویرسازی رابط هستند؛ برای نسخه نهایی باید عکس‌های واقعیِ دارای مجوز، کپشن علمی و بازبینی‌شده به هر کارت افزوده شوند.",color=Color(0xFF66738D),fontSize=10.sp)
    }
}

@Composable
fun JuniorMissionsScreen(
    missions: List<JuniorMission>,
    loading: Boolean,
    error: String?,
    submitting: Boolean,
    onSubmit: (String, String) -> Unit
) {
    var selectedMission by remember { mutableStateOf("") }
    var reflection by remember { mutableStateOf("") }
    val selected = missions.firstOrNull { it.id==selectedMission }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(Color(0xFFF4F6FC)).padding(16.dp),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Text("مأموریت‌های دنیای واقعی",color=Color(0xFF202B45),fontSize=23.sp,fontWeight=FontWeight.Black)
        Text("مأموریت‌های فعال از سرور دریافت می‌شوند؛ امتیاز فقط بعد از بررسی ثبت خواهد شد.",color=Color(0xFF66738D),fontSize=12.sp)
        if(loading) CircularProgressIndicator(color=Color(0xFF287E8A),modifier=Modifier.align(Alignment.CenterHorizontally))
        if(!error.isNullOrBlank()) Card(colors=CardDefaults.cardColors(containerColor=Color(0xFFFFE9E6)),shape=RoundedCornerShape(18.dp)){Text(error,color=Color(0xFF202B45),fontSize=12.sp,modifier=Modifier.padding(14.dp))}
        missions.forEach { mission ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(if(selectedMission==mission.id)Color(0xFFE7EEF9) else Color.White).clickable { selectedMission=mission.id;reflection="" }.padding(15.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Icon(if(mission.category=="nature")Icons.Rounded.Park else if(mission.category=="movement")Icons.Rounded.DirectionsWalk else Icons.Rounded.AutoAwesome,null,tint=Color(0xFFB66A2D))
                    Spacer(Modifier.width(9.dp))
                    Text(mission.title,color=Color(0xFF202B45),fontWeight=FontWeight.Bold,fontSize=14.sp,modifier=Modifier.weight(1f))
                    Text("+${mission.xpReward} XP پس از تأیید",color=Color(0xFF287E8A),fontSize=9.sp)
                }
                Text(mission.description,color=Color(0xFF66738D),fontSize=12.sp,lineHeight=20.sp)
                Text(if(selectedMission==mission.id)"انتخاب شده" else "برای ثبت، انتخاب کن",color=if(selectedMission==mission.id)Color(0xFF287E8A) else Color(0xFFB66A2D),fontSize=10.sp,fontWeight=FontWeight.Bold)
            }
        }
        if(selected!=null) {
            Card(colors=CardDefaults.cardColors(containerColor=Color(0xFFE5F2ED)),shape=RoundedCornerShape(18.dp)) {
                Column(Modifier.padding(15.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
                    Text("گزارش انجام مأموریت: ${selected.title}",color=Color(0xFF202B45),fontWeight=FontWeight.Bold)
                    OutlinedTextField(value=reflection,onValueChange={if(it.length<=1000)reflection=it},modifier=Modifier.fillMaxWidth(),placeholder={Text("چه چیزی دیدی یا انجام دادی؟")},minLines=3,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=Color(0xFF202B45),unfocusedTextColor=Color(0xFF202B45),focusedBorderColor=Color(0xFF287E8A),unfocusedBorderColor=Color(0x667F91BD),cursorColor=Color(0xFF287E8A)))
                    Button(onClick={onSubmit(selected.id,reflection.trim())},enabled=reflection.trim().isNotEmpty()&&!submitting,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))) {
                        Text(if(submitting)"در حال ثبت…" else "ارسال برای بررسی")
                    }
                }
            }
        }
        Text("برای مدرک انجام کار، متن کافی است. ارسال چهره، بدن، نشانی یا موقعیت مکانی لازم نیست.",color=Color(0xFF66738D),fontSize=10.sp,textAlign=TextAlign.Center)
    }
}

@Composable
fun JuniorCommunityScreen(
    posts: List<JuniorPost>,
    loading: Boolean,
    error: String?,
    submitting: Boolean,
    onSubmit: (String, String, String) -> Unit,
    onProfile: () -> Unit
) {
    var postType by remember { mutableStateOf("question") }
    var topic by remember { mutableStateOf("علم و فضا") }
    var body by remember { mutableStateOf("") }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(25.dp)).background(Color(0xFFF4F6FC)).padding(16.dp),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("جامعه‌ی ایما",color=Color(0xFF202B45),fontSize=23.sp,fontWeight=FontWeight.Black)
                Text("فقط نوشته‌های تأییدشده نمایش داده می‌شوند.",color=Color(0xFF66738D),fontSize=11.sp)
            }
            IconButton(onClick=onProfile){Icon(Icons.Rounded.Security,null,tint=Color(0xFF287E8A))}
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color.White),shape=RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(15.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
                Text("چیزی برای به اشتراک گذاشتن داری؟",color=Color(0xFF202B45),fontWeight=FontWeight.Bold)
                LazyRow(horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                    items(listOf("question" to "سؤال","project" to "پروژه","achievement" to "دستاورد","discussion" to "گفت‌وگو")) { pair ->
                        FilterChip(selected=postType==pair.first,onClick={postType=pair.first},label={Text(pair.second)})
                    }
                }
                LazyRow(horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                    items(listOf("علم و فضا","بازی و هنر","طبیعت","کتاب و یادگیری")) { value ->
                        FilterChip(selected=topic==value,onClick={topic=value},label={Text(value)})
                    }
                }
                OutlinedTextField(value=body,onValueChange={if(it.length<=3000)body=it},modifier=Modifier.fillMaxWidth(),placeholder={Text("ایده یا پرسشت را بنویس…")},minLines=3,colors=OutlinedTextFieldDefaults.colors(focusedTextColor=Color(0xFF202B45),unfocusedTextColor=Color(0xFF202B45),focusedBorderColor=Color(0xFF287E8A),unfocusedBorderColor=Color(0x667F91BD),cursorColor=Color(0xFF287E8A)))
                Button(onClick={ onSubmit(postType,body.trim(),topic) },enabled=body.trim().isNotEmpty()&&!submitting,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))) {
                    Text(if(submitting)"در حال ارسال…" else "ارسال برای بررسی")
                }
                Text("اطلاعات تماس، شماره تلفن، ایمیل، آدرس و اطلاعات خصوصی را ننویس. نوشته بعد از بررسی و تأیید نمایش داده می‌شود.",color=Color(0xFF66738D),fontSize=10.sp,lineHeight=17.sp)
            }
        }
        Text("نوشته‌های تأییدشده",color=Color(0xFF202B45),fontWeight=FontWeight.ExtraBold,fontSize=17.sp)
        if(loading) CircularProgressIndicator(color=Color(0xFF287E8A),modifier=Modifier.align(Alignment.CenterHorizontally))
        if(!error.isNullOrBlank()) Card(colors=CardDefaults.cardColors(containerColor=Color(0xFFFFE9E6)),shape=RoundedCornerShape(18.dp)){Text(error,color=Color(0xFF202B45),fontSize=12.sp,modifier=Modifier.padding(14.dp))}
        if(!loading&&error.isNullOrBlank()&&posts.isEmpty()) Card(colors=CardDefaults.cardColors(containerColor=Color.White),shape=RoundedCornerShape(18.dp)){Text("هنوز نوشته‌ی تأییدشده‌ای برای نمایش وجود ندارد. می‌توانی اولین سؤال یا پروژه‌ات را برای بررسی بفرستی.",color=Color(0xFF66738D),fontSize=12.sp,modifier=Modifier.padding(15.dp))}
        posts.forEach { post ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(19.dp)).background(Color.White).padding(14.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.size(38.dp).clip(CircleShape).background(Color(0x443F527D)),contentAlignment=Alignment.Center){Icon(Icons.Rounded.Person,null,tint=Color(0xFF287E8A))}
                    Spacer(Modifier.width(9.dp))
                    Column(Modifier.weight(1f)) {
                        Text(post.authorName,color=Color(0xFF202B45),fontWeight=FontWeight.Bold,fontSize=13.sp)
                        Text(if(post.authorHandle.isNotBlank())"@${post.authorHandle}" else "عضو جامعه",color=Color(0xFF66738D),fontSize=9.sp)
                    }
                    Text(post.topic.ifBlank { post.postType },color=Color(0xFFB66A2D),fontSize=10.sp)
                }
                Text(post.body,color=Color(0xFF202B45),fontSize=13.sp,lineHeight=21.sp)
                Text("تأییدشده برای نمایش عمومی",color=Color(0xFF287E8A),fontSize=9.sp)
            }
        }
        OutlinedButton(onClick=onProfile,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.outlinedButtonColors(contentColor=Color(0xFFB66A2D))){Text("حریم خصوصی و تنظیمات ایمنی")}
    }
}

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

private val Night = Color(0xFF090F20)
private val Panel = Color(0xD91B2742)
private val SoftWhite = Color(0xFFF3F5FF)
private val Pale = Color(0xFFBBC7E5)
private val Aqua = Color(0xFF83E0E7)
private val Lilac = Color(0xFFB5A0FF)
private val Amber = Color(0xFFFFD18B)

@Composable
fun JuniorBackdrop() {
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF070D1D), Color(0xFF142746), Color(0xFF11182D))))) {
        AsyncImage(model = ImageRequest.Builder(LocalContext.current).data("https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1200&q=80").crossfade(true).build(), contentDescription = null, modifier = Modifier.fillMaxSize().alpha(.28f), contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xCC070D1D), Color(0x88202B4A), Color(0xDD11182D)))))
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color(0x665D66C8), Color(0x223A9EAC), Color.Transparent), radius = 1050f)))
        Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(Color(0x223A8FA8), Color.Transparent, Color(0x338C65C8)))))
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
fun JuniorHomeScreen(onNavigate: (String) -> Unit, onProfile: () -> Unit) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("سلام، کاشف کوچک! ✨", color=SoftWhite, fontSize=25.sp, fontWeight=FontWeight.Black)
                Text("امروز یک دنیای تازه منتظر توست.", color=Pale, fontSize=13.sp)
            }
            IconButton(onClick=onProfile) { Icon(Icons.Rounded.AccountCircle, null, tint=Amber, modifier=Modifier.size(34.dp)) }
        }
        Box(Modifier.fillMaxWidth().height(204.dp).clip(RoundedCornerShape(28.dp)).background(Brush.linearGradient(listOf(Color(0xFF354D82),Color(0xFF5A477F),Color(0xFF23616D))))) {
            androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                drawCircle(Color.White.copy(alpha=.07f), radius=size.width*.45f, center=androidx.compose.ui.geometry.Offset(size.width*.88f,size.height*.08f))
                drawCircle(Color(0x337CE2E6), radius=size.width*.25f, center=androidx.compose.ui.geometry.Offset(size.width*.92f,size.height*.85f))
                val hill = androidx.compose.ui.graphics.Path().apply { moveTo(0f,size.height*.82f); quadraticTo(size.width*.35f,size.height*.45f,size.width*.58f,size.height*.78f); quadraticTo(size.width*.82f,size.height*.48f,size.width,size.height*.72f); lineTo(size.width,size.height); lineTo(0f,size.height); close() }
                drawPath(hill, Color(0x5548A2A0))
            }
            Column(Modifier.align(Alignment.CenterStart).padding(20.dp)) {
                Text("دنیای کشف", color=Color.White, fontSize=12.sp, fontWeight=FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Text("هر روز، یک مهارت
و یک ماجراجویی تازه", color=Color.White, fontSize=23.sp, fontWeight=FontWeight.Black, lineHeight=30.sp)
                Spacer(Modifier.height(12.dp))
                Text("شروع کن  ←", color=Amber, fontWeight=FontWeight.Bold, modifier=Modifier.clip(CircleShape).background(Color(0x44313A67)).clickable { onNavigate("academy") }.padding(horizontal=14.dp, vertical=8.dp))
            }
            Icon(Icons.Rounded.AutoAwesome, null, tint=Color(0x99FFFFFF), modifier=Modifier.align(Alignment.TopEnd).padding(22.dp).size(28.dp))
        }
        Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            HomeStat("مسیرهای یادگیری","۸ حوزه",Icons.Rounded.School,Aqua,Modifier.weight(1f))
            HomeStat("کشف‌های واقعی","هر روز",Icons.Rounded.Explore,Amber,Modifier.weight(1f))
        }
        Text("از کجا شروع کنیم؟", color=SoftWhite, fontSize=18.sp, fontWeight=FontWeight.ExtraBold)
        Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            HomeAction("آکادمی","زبان، علوم، هنر",Icons.Rounded.MenuBook,Aqua,Modifier.weight(1f)){onNavigate("academy")}
            HomeAction("طبیعت","جهان زنده را ببین",Icons.Rounded.Park,Lilac,Modifier.weight(1f)){onNavigate("nature")}
        }
        Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            HomeAction("مأموریت‌ها","بیرون از صفحه",Icons.Rounded.Explore,Amber,Modifier.weight(1f)){onNavigate("missions")}
            HomeAction("دوستان","جامعه امن",Icons.Rounded.Groups,Color(0xFFFFA9B6),Modifier.weight(1f)){onNavigate("community")}
        }
        Text("پیشنهاد تصویری امروز", color=SoftWhite, fontSize=18.sp, fontWeight=FontWeight.ExtraBold)
        VisualFeatureCard("چرا برگ‌ها سبزند؟","یک کشف کوتاه در آزمایشگاه طبیعت","گیاه‌شناسی",Icons.Rounded.Eco,listOf(Color(0xFF1F665F),Color(0xFF79A77A))){onNavigate("nature")}
        Text("پیشرفت و امتیازها فقط پس از دریافت داده معتبر حساب نمایش داده می‌شوند.", color=Pale, fontSize=10.sp, textAlign=TextAlign.Center)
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
fun JuniorAcademyScreen(onLesson:()->Unit,onNature:()->Unit) {
    var category by remember { mutableStateOf("همه") }
    val categories=listOf("همه","زبان","علوم","کدنویسی","هنر","زندگی")
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Text("آکادمی کشف",color=SoftWhite,fontSize=25.sp,fontWeight=FontWeight.Black)
        Text("یادگیری با تصویر، تجربه و تمرین؛ نه حفظ‌کردن سؤال‌های تکراری.",color=Pale,fontSize=12.sp)
        LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            items(categories){ c -> FilterChip(selected=category==c,onClick={category=c},label={Text(c)},colors=FilterChipDefaults.filterChipColors(selectedContainerColor=Color(0xFF465A8A),labelColor=SoftWhite,selectedLabelColor=Color.White)) }
        }
        if(category=="همه"||category=="زبان") VisualFeatureCard("انگلیسی در دنیای واقعی","واژه، شنیدن، گفتن، خواندن و ساخت جمله","زبان انگلیسی · سطح پایه",Icons.Rounded.MenuBook,listOf(Color(0xFF265A83),Color(0xFF7161A4)),onLesson)
        if(category=="همه"||category=="علوم") VisualFeatureCard("آزمایشگاه طبیعت","گیاهان، جانوران، زیست‌بوم و آب‌وهوا","علوم · کاوش تصویری",Icons.Rounded.Eco,listOf(Color(0xFF1E665D),Color(0xFF76A77A)),onNature)
        if(category=="همه"||category=="کدنویسی") VisualFeatureCard("بازی‌ساز کوچک","منطق، الگوریتم و ساخت بازی مرحله‌ای","کدنویسی · پروژه‌محور",Icons.Rounded.Lightbulb,listOf(Color(0xFF4C4389),Color(0xFF8C6BA8)),onLesson)
        if(category=="همه"||category=="هنر") VisualFeatureCard("استودیو خلاقیت","رنگ، ترکیب‌بندی، طراحی و روایت تصویری","هنر · تمرین عملی",Icons.Rounded.AutoAwesome,listOf(Color(0xFF8A4F69),Color(0xFFC17A81)),onLesson)
        if(category=="همه"||category=="زندگی") VisualFeatureCard("هوش رسانه‌ای","خبر، تبلیغ، منبع معتبر و تفکر نقاد","مهارت زندگی",Icons.Rounded.Lightbulb,listOf(Color(0xFF315D73),Color(0xFF6D82A2)),onLesson)
        Text("هر مسیر باید با درس‌های کامل، تمرین متنوع و بازخورد روشن تکمیل شود. این نسخه محتوای آموزشی اولیه را برای بازبینی ارائه می‌کند.",color=Pale,fontSize=10.sp)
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
fun JuniorNatureScreen(onBack:()->Unit,onMission:()->Unit) {
    var selected by remember { mutableIntStateOf(0) }
    val topics=listOf(
        Triple("جنگل؛ شهر زنده‌ها","در جنگل، درختان، قارچ‌ها، حشرات و جانوران یک شبکه‌ی به‌هم‌پیوسته می‌سازند.","جنگل"),
        Triple("پروانه‌ها؛ دگردیسی شگفت‌انگیز","پروانه از تخم به لارو، شفیره و سپس حشره‌ی بالغ تبدیل می‌شود.","حشرات"),
        Triple("کوهستان؛ خانه‌ی سازگاری","گیاهان و جانوران کوهستان با سرما، باد و کمبود اکسیژن سازگار می‌شوند.","زیست‌بوم"),
        Triple("پرندگان؛ استادان جهت‌یابی","بعضی پرندگان از نشانه‌های زمین، خورشید و میدان مغناطیسی برای مهاجرت کمک می‌گیرند.","جانوران")
    )
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Row(verticalAlignment=Alignment.CenterVertically){IconButton(onClick=onBack){Icon(Icons.Rounded.ArrowBack,null,tint=Color.White)};Column{Text("اطلس طبیعت",color=SoftWhite,fontSize=23.sp,fontWeight=FontWeight.Black);Text("کاتالوگ تصویری کشف‌های جهان زنده",color=Pale,fontSize=11.sp)}}
        val palettes=listOf(listOf(Color(0xFF1C6457),Color(0xFF8EAA76)),listOf(Color(0xFF76518C),Color(0xFFE5A6A3)),listOf(Color(0xFF3A5579),Color(0xFF9C9CB5)),listOf(Color(0xFF315C7A),Color(0xFF9AB7A2)))
        topics.forEachIndexed { i,t ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(21.dp)).background(Panel).clickable{selected=i}.padding(12.dp)) {
                Box(Modifier.fillMaxWidth().height(112.dp).clip(RoundedCornerShape(16.dp)).background(Brush.linearGradient(palettes[i])),contentAlignment=Alignment.Center) {
                    val naturePhotos = listOf("https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1000&q=80","https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=1000&q=80","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1000&q=80","https://images.unsplash.com/photo-1444464666168-49d633b86797?w=1000&q=80")
                    AsyncImage(model=ImageRequest.Builder(LocalContext.current).data(naturePhotos[i]).crossfade(true).build(),contentDescription=t.first,modifier=Modifier.fillMaxSize().alpha(.62f),contentScale=ContentScale.Crop)
                    Icon(when(i){0->Icons.Rounded.Park;1->Icons.Rounded.Eco;2->Icons.Rounded.Explore;else->Icons.Rounded.Explore},null,tint=Color.White,modifier=Modifier.size(48.dp))
                    Text(t.third,color=Color.White,fontSize=10.sp,fontWeight=FontWeight.Bold,modifier=Modifier.align(Alignment.BottomStart).padding(10.dp).clip(CircleShape).background(Color(0x55303B57)).padding(horizontal=10.dp,vertical=5.dp))
                }
                Spacer(Modifier.height(9.dp))
                Text(t.first,color=SoftWhite,fontWeight=FontWeight.ExtraBold,fontSize=15.sp)
                if(selected==i){Spacer(Modifier.height(5.dp));Text(t.second,color=Pale,fontSize=12.sp,lineHeight=20.sp)}
            }
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color(0xCC274C53)),shape=RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(16.dp)) {
                Text("مأموریت مشاهده‌گر",color=Amber,fontWeight=FontWeight.ExtraBold)
                Text("در طبیعت یا پارک، یک برگ یا پرنده را از فاصله‌ی امن مشاهده کن. سه ویژگی‌اش را بنویس؛ لازم نیست از خودت عکس یا فیلم بگیری.",color=SoftWhite,fontSize=12.sp,lineHeight=20.sp)
                Spacer(Modifier.height(10.dp))
                Button(onClick=onMission,colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))){Text("رفتن به مأموریت‌ها")}
            }
        }
        Text("تصویرهای این نسخه، تصویرسازی رابط هستند؛ برای نسخه نهایی باید عکس‌های واقعیِ دارای مجوز، کپشن علمی و بازبینی‌شده به هر کارت افزوده شوند.",color=Pale,fontSize=10.sp)
    }
}

@Composable
fun JuniorMissionsScreen(onSubmit:()->Unit) {
    val missions=listOf(
        Triple("شکارچی الگوهای طبیعت","سه برگ متفاوت پیدا کن و تفاوت لبه، رگبرگ و شکل آن‌ها را در دفترت ثبت کن.","۱۰ تا ۱۵ دقیقه"),
        Triple("ردیاب آسمان","با همراهی بزرگ‌تر، ابرها را مشاهده کن و شکل و حرکتشان را توصیف کن.","۱۰ دقیقه"),
        Triple("حرکت هوشمند","با همراهی خانواده یک پیاده‌روی سبک انجام بده و سه صدای طبیعت را تشخیص بده.","۱۵ دقیقه"),
        Triple("سازنده‌ی خلاق","با کاغذهای دورریختنی یک وسیله‌ی کاربردی طراحی کن و مراحل ساخت را بنویس.","۲۰ دقیقه")
    )
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Text("مأموریت‌های دنیای واقعی",color=SoftWhite,fontSize=23.sp,fontWeight=FontWeight.Black)
        Text("یادگیری را از صفحه بیرون ببر؛ با انتخاب امن و همراهی خانواده.",color=Pale,fontSize=12.sp)
        missions.forEachIndexed { i,m ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(21.dp)).background(Panel).padding(15.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).clip(RoundedCornerShape(13.dp)).background(listOf(Aqua,Lilac,Amber,Color(0xFFFFA9B6))[i].copy(alpha=.17f)),contentAlignment=Alignment.Center) {
                        Icon(listOf(Icons.Rounded.Eco,Icons.Rounded.Explore,Icons.Rounded.DirectionsWalk,Icons.Rounded.Handyman)[i],null,tint=listOf(Aqua,Lilac,Amber,Color(0xFFFFA9B6))[i])
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)){Text(m.first,color=SoftWhite,fontWeight=FontWeight.Bold);Text(m.third,color=Amber,fontSize=10.sp)}
                }
                Spacer(Modifier.height(8.dp))
                Text(m.second,color=Pale,fontSize=12.sp,lineHeight=20.sp)
            }
        }
        Card(colors=CardDefaults.cardColors(containerColor=Color(0xCC294A52)),shape=RoundedCornerShape(18.dp)) {
            Column(Modifier.padding(15.dp)) {
                Text("مدرک انجام مأموریت",color=SoftWhite,fontWeight=FontWeight.Bold)
                Text("می‌توانی توضیح متنی، چک‌لیست یا عکسِ خودِ شیء را ثبت کنی. چهره، بدن، لباس مدرسه، نشانی خانه و موقعیت مکانی لازم نیست.",color=Pale,fontSize=11.sp,lineHeight=18.sp)
                Spacer(Modifier.height(10.dp))
                Button(onClick=onSubmit,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF5368C8))){Text("ثبت درخواست بررسی")}
            }
        }
        Text("ثبت درخواست به معنی دریافت امتیاز نیست؛ پاداش فقط پس از بررسی و تأیید معتبر سرور داده می‌شود.",color=Pale,fontSize=10.sp,textAlign=TextAlign.Center)
    }
}

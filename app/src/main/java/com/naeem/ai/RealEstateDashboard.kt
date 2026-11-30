package com.naeem.ai

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.HomeWork
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

private data class EmaProperty(val title:String,val location:String,val area:String,val price:String,val note:String)

private class EmaPropertyStore(context: Context) {
    private val prefs=context.applicationContext.getSharedPreferences("ema_real_estate_v1",Context.MODE_PRIVATE)
    fun all():List<EmaProperty> = runCatching {
        val a=JSONArray(prefs.getString("items","[]"))
        (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let {
            EmaProperty(it.optString("title"),it.optString("location"),it.optString("area"),it.optString("price"),it.optString("note"))
        } }
    }.getOrDefault(emptyList())
    fun save(items:List<EmaProperty>) {
        val a=JSONArray()
        items.forEach { a.put(JSONObject().put("title",it.title).put("location",it.location).put("area",it.area).put("price",it.price).put("note",it.note)) }
        prefs.edit().putString("items",a.toString()).apply()
    }
}

@Composable
fun RealEstateDashboard(onClose:()->Unit) {
    val context= LocalContext.current
    val store= remember { EmaPropertyStore(context) }
    var items by remember { mutableStateOf(store.all()) }
    var showAdd by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var area by remember { mutableStateOf("") }
    var price by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    val bg=Color(0xFF101722)
    Column(Modifier.fillMaxSize().background(bg).padding(18.dp), verticalArrangement=Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment=Alignment.CenterVertically) {
            Icon(Icons.Default.HomeWork,null,tint=Color(0xFF9BC7D8),modifier=Modifier.size(30.dp))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("EMA REAL ESTATE",color=Color(0xFF9BC7D8),style=MaterialTheme.typography.labelSmall,fontWeight=FontWeight.Bold)
                Text("املاک و مستغلات",color=Color.White,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold)
            }
            TextButton(onClick=onClose) { Text("بستن") }
        }
        Text("ثبت و مدیریت اطلاعات ملک‌ها روی همین گوشی",color=Color(0xFFADB8C6),style=MaterialTheme.typography.bodySmall)
        Button(onClick={showAdd=true},colors=ButtonDefaults.buttonColors(containerColor=Color(0xFF9BC7D8),contentColor=Color(0xFF101722))) {
            Icon(Icons.Default.Add,null); Spacer(Modifier.width(6.dp)); Text("افزودن ملک")
        }
        if(items.isEmpty()) {
            Box(Modifier.fillMaxWidth().weight(1f),contentAlignment=Alignment.Center) {
                Text("هنوز ملکی ثبت نشده است.",color=Color(0xFFADB8C6))
            }
        } else {
            LazyColumn(verticalArrangement=Arrangement.spacedBy(10.dp),modifier=Modifier.weight(1f)) {
                items(items) { item ->
                    Card(colors=CardDefaults.cardColors(containerColor=Color(0xFF1C2938)),shape=RoundedCornerShape(18.dp)) {
                        Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically) {
                            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                                Text(item.title,color=Color.White,fontWeight=FontWeight.Bold)
                                Text(item.location,color=Color(0xFFB7C4D2),style=MaterialTheme.typography.bodySmall)
                                Text(listOf(item.area.takeIf{it.isNotBlank()}?.let{"متراژ: $it"},item.price.takeIf{it.isNotBlank()}?.let{"قیمت: $it"},item.note.takeIf{it.isNotBlank()}).filterNotNull().joinToString("  •  "),color=Color(0xFF9FAFBE),style=MaterialTheme.typography.labelSmall)
                            }
                            IconButton(onClick={items=items-item;store.save(items)}) { Icon(Icons.Default.Delete,null,tint=Color(0xFFE59B9B)) }
                        }
                    }
                }
            }
        }
    }
    if(showAdd) AlertDialog(
        onDismissRequest={showAdd=false},
        title={Text("ثبت ملک جدید")},
        text={
            Column(verticalArrangement=Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(title,{title=it},label={Text("عنوان ملک")},singleLine=true)
                OutlinedTextField(location,{location=it},label={Text("موقعیت / محله")},singleLine=true)
                OutlinedTextField(area,{area=it},label={Text("متراژ")},singleLine=true)
                OutlinedTextField(price,{price=it},label={Text("قیمت / اجاره")},singleLine=true)
                OutlinedTextField(note,{note=it},label={Text("توضیحات")},minLines=2)
            }
        },
        confirmButton={ TextButton(onClick={
            if(title.isNotBlank()) {
                items=items+EmaProperty(title.trim(),location.trim(),area.trim(),price.trim(),note.trim())
                store.save(items);title="";location="";area="";price="";note="";showAdd=false
            }
        }) { Text("ذخیره") } },
        dismissButton={ TextButton(onClick={showAdd=false}) { Text("انصراف") } },
        containerColor=Color(0xFF1C2938),titleContentColor=Color.White,textContentColor=Color.White
    )
}

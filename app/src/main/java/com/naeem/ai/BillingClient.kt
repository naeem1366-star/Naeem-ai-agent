package com.naeem.ai

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.UUID
import java.util.concurrent.TimeUnit

data class BillingPlan(val id:String,val name:String,val durationDays:Int,val priceToman:Long,val aiCreditPercent:Int)
data class BillingOrder(val id:String,val amountToman:Long,val purpose:String,val status:String,val receiptSubmitted:Boolean,val rejectionReason:String)
data class BillingCatalog(val balanceCredits:Long,val creditsPerToman:Double,val plans:List<BillingPlan>,val paymentInstructions:String,val creditPurchaseEnabled:Boolean,val minTopupToman:Long,val maxTopupToman:Long,val subscriptionName:String?,val isAdmin:Boolean)
data class BillingAdminOrder(val id:String,val userId:String,val amountToman:Long,val purpose:String,val reference:String,val createdAt:String)
data class BillingLedgerEntry(val id:String,val entryType:String,val feature:String,val model:String,val amountCredits:Long,val balanceAfterCredits:Long?,val description:String,val createdAt:String)
data class BillingSnapshot(val catalog:BillingCatalog,val orders:List<BillingOrder>,val ledger:List<BillingLedgerEntry>)
data class BillingPaymentSettings(val instructions:String,val minTopupToman:Long,val maxTopupToman:Long,val creditsPerToman:Double)
data class BillingAdminDashboard(val summary:JSONObject,val users:List<JSONObject>,val orders:List<JSONObject>,val subscriptions:List<JSONObject>,val providerCosts:List<JSONObject>,val paymentStatus:List<JSONObject>,val recentAudit:List<JSONObject>,val providerAccounts:List<JSONObject>)

class BillingClient(private val gatewayUrl:String) {
    private val http=OkHttpClient.Builder().connectTimeout(20,TimeUnit.SECONDS).readTimeout(30,TimeUnit.SECONDS).writeTimeout(20,TimeUnit.SECONDS).build()

    private suspend fun call(path:String,token:String,method:String="GET",body:JSONObject?=null):JSONObject=withContext(Dispatchers.IO) {
        val root=gatewayUrl.trim().trimEnd('/')
        require(root.startsWith("https://",true)) { "درگاه امن EMA هنوز برای این نسخه تنظیم نشده است." }
        require(token.isNotBlank()) { "نشست ورود منقضی شده است؛ دوباره وارد حساب شو." }
        val builder=Request.Builder().url(root+path).header("apikey",EmaSupabaseConfig.PUBLISHABLE_KEY).header("Authorization","Bearer "+token).header("Accept","application/json")
        val requestBody=body?.toString()?.toRequestBody("application/json; charset=utf-8".toMediaType())
        when(method) {
            "POST" -> builder.post(requestBody ?: "{}".toRequestBody("application/json".toMediaType()))
            "PATCH" -> builder.patch(requestBody ?: "{}".toRequestBody("application/json".toMediaType()))
            "DELETE" -> builder.delete()
            else -> builder.get()
        }
        http.newCall(builder.build()).execute().use { response ->
            val raw=response.body?.string().orEmpty()
            val parsed=runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if(!response.isSuccessful) {
                val err=parsed.optJSONObject("error")
                val message=err?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: err?.optString("code")?.takeIf { it.isNotBlank() }
                    ?: parsed.optString("error").ifBlank { "HTTP "+response.code }
                throw IllegalStateException(message)
            }
            parsed
        }
    }

    suspend fun liveModelPrices(token:String,type:String="image"):JSONObject =
        call("/v1/billing/model-prices?type="+type,token)

    suspend fun createTelegramLinkCode(token:String):JSONObject =
        call("/v1/billing/telegram-link-code",token,"POST",JSONObject())

    suspend fun hasPaidAccess(token:String):Boolean {
        val catalog = call("/v1/billing/catalog", token)
        return catalog.optLong("balanceCredits") > 0L
    }

    suspend fun balance(token:String):Long {
        require(token.isNotBlank()) { "برای مشاهده موجودی کیف پول وارد حساب ایما شو." }
        return call("/v1/billing/catalog", token).optLong("balanceCredits").coerceAtLeast(0L)
    }

    suspend fun load(token:String):BillingSnapshot {
        val catalogJson=call("/v1/billing/catalog",token)
        val ordersJson=call("/v1/billing/orders",token)
        val ledgerJson=runCatching { call("/v1/billing/ledger",token) }.getOrElse { JSONObject() }
        val plansJson=catalogJson.optJSONArray("plans") ?: JSONArray()
        val plans=(0 until plansJson.length()).mapNotNull { i -> plansJson.optJSONObject(i)?.let { p ->
            BillingPlan(p.optString("id"),p.optString("name"),p.optInt("duration_days"),p.optLong("price_toman"),p.optInt("ai_credit_percent",50))
        } }
        val payment=catalogJson.optJSONObject("payment") ?: JSONObject()
        val subscription=catalogJson.optJSONObject("subscription")
        val catalog=BillingCatalog(
            catalogJson.optLong("balanceCredits"),catalogJson.optDouble("creditsPerToman",0.0),plans,payment.optString("instructions"),payment.optBoolean("creditPurchaseEnabled",false),
            payment.optLong("minTopupToman",500000),payment.optLong("maxTopupToman",50000000),
            subscription?.optString("plan_name")?.takeIf { it.isNotBlank() },
            catalogJson.optBoolean("isAdmin",false)
        )
        val array=ordersJson.optJSONArray("orders") ?: JSONArray()
        val orders=(0 until array.length()).mapNotNull { i -> array.optJSONObject(i)?.let { o ->
            BillingOrder(o.optString("id"),o.optLong("amount_toman"),o.optString("purpose"),o.optString("status"),
                o.optLong("receipt_submitted_at")>0,o.optString("rejection_reason"))
        } }
        val ledgerArray=ledgerJson.optJSONArray("entries") ?: JSONArray()
        val ledger=(0 until ledgerArray.length()).mapNotNull { i -> ledgerArray.optJSONObject(i)?.let { e ->
            BillingLedgerEntry(
                e.optString("id"), e.optString("entry_type"), e.optString("feature"),
                e.optString("model"), e.optLong("amount_credits"),
                if (e.has("balance_after_credits") && !e.isNull("balance_after_credits")) e.optLong("balance_after_credits") else null,
                e.optString("description"), e.optString("created_at")
            )
        } }
        return BillingSnapshot(catalog,orders,ledger)
    }

    suspend fun deleteOrder(token:String,orderId:String) {
        call("/v1/billing/orders/"+orderId,token,"DELETE")
    }

    suspend fun createOrder(token:String,purpose:String,amountToman:Long=0,planId:String?=null,idempotencyKey:String=UUID.randomUUID().toString()):String {
        val body=JSONObject().put("purpose",purpose).put("idempotencyKey",idempotencyKey)
        if(purpose=="wallet_topup") body.put("amountToman",amountToman)
        if(planId!=null) body.put("planId",planId)
        val result=call("/v1/billing/orders",token,"POST",body)
        return result.optJSONObject("order")?.optString("id").orEmpty().ifBlank { throw IllegalStateException("شناسه سفارش از سرور دریافت نشد.") }
    }

    suspend fun uploadReceipt(token:String,orderId:String,bytes:ByteArray,mimeType:String):String=withContext(Dispatchers.IO) {
        require(mimeType in setOf("image/jpeg","image/png","image/webp")) { "فرمت تصویر رسید پشتیبانی نمی‌شود." }
        require(bytes.isNotEmpty() && bytes.size <= 5 * 1024 * 1024) { "حجم تصویر باید کمتر از ۵ مگابایت باشد." }
        val extension=when(mimeType) { "image/png" -> "png"; "image/webp" -> "webp"; else -> "jpg" }
        val objectPath=orderId+"/receipt-"+UUID.randomUUID().toString()+"."+extension
        val encodedPath=objectPath.split("/").joinToString("/") { URLEncoder.encode(it,"UTF-8").replace("+","%20") }
        val root=EmaSupabaseConfig.URL.trimEnd('/')
        val request=Request.Builder().url(root+"/storage/v1/object/ema-payment-receipts/"+encodedPath)
            .header("apikey",EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization","Bearer "+token)
            .header("Content-Type",mimeType)
            .header("x-upsert","false")
            .post(bytes.toRequestBody(mimeType.toMediaType())).build()
        http.newCall(request).execute().use { response ->
            if(!response.isSuccessful) {
                val detail=response.body?.string().orEmpty().take(240)
                throw IllegalStateException(if(detail.isBlank()) "بارگذاری تصویر رسید ناموفق بود (HTTP " + response.code + ")." else "بارگذاری تصویر رسید ناموفق بود: " + detail)
            }
        }
        objectPath
    }

    suspend fun submitReceipt(token:String,orderId:String,receiptImagePath:String) {
        call("/v1/billing/orders/"+orderId+"/receipt",token,"POST",
            JSONObject().put("receiptImagePath",receiptImagePath))
    }

    suspend fun downloadReceiptImage(token:String,objectPath:String):Bitmap=withContext(Dispatchers.IO) {
        val encodedPath=objectPath.split("/").joinToString("/") { URLEncoder.encode(it,"UTF-8").replace("+","%20") }
        val root=EmaSupabaseConfig.URL.trimEnd('/')
        val request=Request.Builder().url(root+"/storage/v1/object/ema-payment-receipts/"+encodedPath)
            .header("apikey",EmaSupabaseConfig.PUBLISHABLE_KEY)
            .header("Authorization","Bearer "+token).get().build()
        http.newCall(request).execute().use { response ->
            if(!response.isSuccessful) throw IllegalStateException("دریافت تصویر رسید ناموفق بود (HTTP " + response.code + ").")
            val bytes=response.body?.bytes() ?: throw IllegalStateException("تصویر رسید خالی است.")
            if(bytes.size > 5 * 1024 * 1024) throw IllegalStateException("حجم تصویر رسید بیش از حد مجاز است.")
            BitmapFactory.decodeByteArray(bytes,0,bytes.size) ?: throw IllegalStateException("فایل رسید تصویر معتبری نیست.")
        }
    }

    suspend fun adminDeleteOrder(token:String,orderId:String) {
        require(orderId.matches(Regex("(?i)[0-9a-f-]{36}"))) { "شناسه سفارش معتبر نیست." }
        call("/v1/billing/admin/orders/"+orderId,token,"DELETE")
    }

    suspend fun adminOrders(token:String):List<BillingAdminOrder> {
        val json=call("/v1/billing/admin/orders",token)
        val array=json.optJSONArray("orders") ?: JSONArray()
        return (0 until array.length()).mapNotNull { i -> array.optJSONObject(i)?.let { o ->
            BillingAdminOrder(o.optString("id"),o.optString("user_id"),o.optLong("amount_toman"),
                o.optString("order_type"),o.optString("payment_reference"),o.optString("created_at"))
        } }
    }

    suspend fun reviewOrder(token:String,orderId:String,decision:String,reason:String="") {
        call("/v1/billing/admin/orders/"+orderId+"/review",token,"POST",
            JSONObject().put("decision",decision).put("reason",reason))
    }
    suspend fun adminPaymentSettings(token:String):BillingPaymentSettings {
        val json=call("/v1/billing/admin/payment-settings",token)
        val s=json.optJSONObject("settings") ?: JSONObject()
        return BillingPaymentSettings(s.optString("instructions"),s.optLong("min_topup_toman",500000),s.optLong("max_topup_toman",50000000),s.optDouble("credits_per_toman",1.0))
    }

    suspend fun savePaymentInstructions(token:String,instructions:String,creditsPerToman:Double) {
        call("/v1/billing/admin/payment-settings",token,"PATCH",
            JSONObject().put("instructions",instructions.trim()).put("creditsPerToman",creditsPerToman))
    }

    suspend fun grantUserCredits(token:String,userId:String,amountCredits:Long,reason:String) {
        call("/v1/billing/admin/operations/credit-grants",token,"POST",
            JSONObject().put("userId",userId).put("amountCredits",amountCredits).put("reason",reason.trim()))
    }

    suspend fun adminDashboard(token:String):BillingAdminDashboard {
        val json=call("/v1/billing/admin/dashboard",token)
        fun objects(key:String):List<JSONObject> {
            val array=json.optJSONArray(key) ?: JSONArray()
            return (0 until array.length()).mapNotNull { i -> array.optJSONObject(i) }
        }
        return BillingAdminDashboard(
            json.optJSONObject("summary") ?: JSONObject(),
            objects("users"),
            objects("orders"),
            objects("subscriptions"),
            objects("provider_costs"),
            objects("payment_status"),
            objects("recent_audit"),
            objects("provider_accounts")
        )
    }

}

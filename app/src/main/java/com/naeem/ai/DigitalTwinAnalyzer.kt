package com.naeem.ai

import org.json.JSONObject

class DigitalTwinAnalyzer(private val client: ChatClient) {
    suspend fun learn(
        gatewayUrl: String,
        accessToken: String,
        userMessage: String,
        assistantReply: String,
        store: DigitalTwinStore,
        recentUserMessages: List<String> = emptyList()
    ): List<TwinInsight> {
        val existing = store.conversationContext(userMessage)
        val userEvidence = (recentUserMessages + userMessage).distinct().takeLast(8)
            .joinToString("\n") { "- " + it }
        val prompt = """
تو موتور یادگیری و به‌روزرسانی DNA یک دستیار شخصی هستی.
فقط از گفته‌های خود کاربر در بخش «شواهد کاربر» شناخت استخراج کن. پاسخ دستیار صرفاً برای فهم زمینه است و هرگز مدرک واقعیت درباره کاربر نیست.
اطلاعات پایدار و کاربردی را پیدا کن: ترجیحات پاسخ‌گویی، روش همکاری، علایق ماندگار، اهداف، ترجیحات طراحی، مهارت‌ها و زمینه‌های کاری که خود کاربر بیان کرده است.
یک درخواست تک‌باره یا سؤال عمومی را به ویژگی شخصیتی یا ترجیح دائمی تبدیل نکن. برداشت رفتاری فقط وقتی مجاز است که در چند پیام مستقل کاربر تکرار شده باشد.
اگر کاربر شناخت قبلی را اصلاح کرد، همان عنوان قبلی را حفظ کن و جزئیات را با گفته جدید جایگزین کن. اطلاعات متناقض را هم‌زمان به‌عنوان حقیقت ثبت نکن.
رمز عبور، کلید API، اطلاعات بانکی، نشانی دقیق، اسرار امنیتی و داده حساس را ذخیره نکن. درباره ویژگی‌های حساس حدس نزن.
شناخت فعلی:
$existing

شواهد کاربر (تنها منبع مجاز برای ثبت شناخت):
$userEvidence

پاسخ دستیار (فقط زمینه؛ از آن واقعیت استخراج نکن):
$assistantReply

فقط JSON معتبر و بدون Markdown برگردان:
{"insights":[{"title":"عنوان کوتاه و پایدار","detail":"شرح دقیق و بدون اغراق","category":"ترجیح|سبک همکاری|هدف|علاقه|مهارت|زمینه کاری|الگوی رفتاری","confidence":0-100,"source":"گفته صریح کاربر|برداشت از تکرار"}]}
برای گفته صریح، اطمینان حداقل 70؛ برای برداشت از تکرار، اطمینان حداقل 82. اگر شناخت جدید یا اصلاح واقعی وجود ندارد، آرایه خالی برگردان.
""".trimIndent()
        val raw = client.sendViaGateway(gatewayUrl, accessToken, "default", prompt)
        val first = raw.indexOf('{')
        val last = raw.lastIndexOf('}')
        if (first < 0 || last <= first) return emptyList()
        val root = JSONObject(raw.substring(first, last + 1))
        val array = root.optJSONArray("insights") ?: return emptyList()
        val existingByTitle = store.insights().associateBy { it.title.trim().lowercase() }
        val saved = (0 until array.length()).mapNotNull { i ->
            val item = array.optJSONObject(i) ?: return@mapNotNull null
            val title = item.optString("title").trim()
            val detail = item.optString("detail").trim()
            val confidence = item.optInt("confidence", 50).coerceIn(0, 100)
            val sourceLabel = item.optString("source", "گفته صریح کاربر")
            val isExplicit = sourceLabel.contains("صریح")
            val minimumConfidence = if (isExplicit) 70 else 82
            if (title.isBlank() || detail.isBlank() || confidence < minimumConfidence) return@mapNotNull null
            val old = existingByTitle[title.lowercase()]
            if (old != null && old.detail.trim().equals(detail, ignoreCase = true)) return@mapNotNull null
            val category = item.optString("category", "الگوی رفتاری").take(40)
            val safeSource = if (isExplicit) "گفته صریح کاربر" else "برداشت از تکرار گفتگو"
            TwinInsight(title.take(80), detail.take(500), category, confidence, safeSource)
        }.take(2)
        saved.forEach { store.addInsight(it) }
        return saved
    }
}

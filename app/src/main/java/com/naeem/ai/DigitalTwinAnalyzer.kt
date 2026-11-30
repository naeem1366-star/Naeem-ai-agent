package com.naeem.ai

import org.json.JSONObject

class DigitalTwinAnalyzer(private val client: ChatClient) {
    suspend fun learn(
        baseUrl: String,
        model: String,
        apiKey: String,
        userMessage: String,
        assistantReply: String,
        store: DigitalTwinStore
    ): List<TwinInsight> {
        val existing = store.conversationContext(userMessage)
        val prompt = """
تو موتور شناخت و به‌روزرسانی DNA یک دستیار شخصی هستی. هدف تو ساختن شناختی مفید، دقیق و قابل استفاده در گفتگوهای بعدی است.
از پیام کاربر و پاسخ دستیار، هر نکته‌ای را که واقعاً برای شناخت پایدار کاربر ارزش دارد استخراج کن؛ از جمله ترجیحات پاسخ‌گویی، سبک فکر و تصمیم‌گیری با شواهد کافی، روش همکاری و انجام پروژه، علایق پایدار، اهداف بلندمدت، ترجیحات طراحی و زیبایی‌شناسی، مهارت‌ها و زمینه‌های کاری‌ای که کاربر خودش بیان کرده است.
سؤال گذرا، کار یک‌باره، اطلاعات روزمره و جزئیات بی‌اهمیت را ثبت نکن. رمز عبور، کلید API، اطلاعات بانکی، نشانی دقیق و اسرار امنیتی را هرگز ذخیره نکن. درباره ویژگی‌های حساس یا خصوصی حدس نزن و آن‌ها را از متن استنباط نکن.
بین گفته صریح و برداشت تفاوت بگذار. گفته صریح اطمینان بالاتری دارد. برداشت رفتاری را فقط با شواهد تکرارشونده ثبت کن. اگر کاربر اطلاعات قبلی را اصلاح کرد، شناخت قدیمی را با گفته جدید به‌روزرسانی کن؛ اطلاعات متناقض را هم‌زمان به‌عنوان حقیقت نگه ندار. از چند رکورد تکراری برای یک مفهوم خودداری کن.
شناخت فعلی:
$existing

پیام کاربر:
$userMessage

پاسخ دستیار:
$assistantReply

فقط JSON معتبر و بدون Markdown برگردان:
{"insights":[{"title":"عنوان کوتاه و مشخص","detail":"شرح دقیق، کاربردی و بدون اغراق","category":"ترجیح|سبک همکاری|هدف|علاقه|مهارت|زمینه کاری|الگوی رفتاری","confidence":0-100,"source":"گفته صریح کاربر|برداشت از گفتگو"}]}
اگر نکته جدید یا اصلاح واقعی وجود ندارد، آرایه insights را خالی برگردان.
""".trimIndent()
        val raw = client.send(baseUrl, model, apiKey, prompt)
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
            if (title.isBlank() || detail.isBlank() || confidence < 68) return@mapNotNull null
            val old = existingByTitle[title.lowercase()]
            if (old != null && old.detail.trim().equals(detail, ignoreCase = true)) return@mapNotNull null
            TwinInsight(title, detail, item.optString("category", "الگوی رفتاری"), confidence,
                "ثبت خودکار از گفتگو")
        }.take(3)
        saved.forEach { store.addInsight(it) }
        return saved
    }
}

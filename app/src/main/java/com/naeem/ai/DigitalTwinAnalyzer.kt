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
        val existing = store.conversationContext()
        val prompt = """
تو موتور استخراج شناخت پایدار برای یک دستیار شخصی هستی.
از متن گفتگوی اخیر فقط نکته‌های تازه، مفید، نسبتاً پایدار و غیرحساس را استخراج کن.
موارد مجاز: علایق و موضوعات محبوبی که کاربر صریحاً گفته، ترجیحات پاسخ‌گویی، سبک همکاری، شیوه انجام پروژه، اهدافی که خودش بیان کرده، چیزهایی که صریحاً دوست دارد یا ندارد.
موارد ممنوع: حدس درباره سلامت روان، بیماری، مذهب، قومیت، گرایش سیاسی، روابط خصوصی یا هر ویژگی حساس. اطلاعات بدنی را فقط اگر کاربر خودش در پروفایل وارد کرده، همان‌طور نگه دار و از آن نتیجه‌گیری نکن.
حدس را به‌عنوان واقعیت ننویس. اگر شواهد ضعیف است چیزی ثبت نکن. تکرار نکته‌های قبلی را حذف کن. اگر کاربر برداشت قبلی را اصلاح کرد، نکته قدیمی را با برداشت جدید جایگزین کن.
شناخت موجود:
$existing

پیام کاربر:
$userMessage

پاسخ دستیار:
$assistantReply

فقط JSON معتبر و بدون Markdown برگردان، دقیقاً با این ساختار:
{"insights":[{"title":"عنوان کوتاه","detail":"شرح دقیق و محتاطانه","category":"علاقه|ترجیح|سبک همکاری|هدف|رفتار کاری","confidence":0-100,"source":"گفتگوی مستقیم|برداشت از گفتگو"}]}
اگر نکته جدید و قابل اتکایی وجود ندارد، {"insights":[]} برگردان.
""".trimIndent()
        val raw = client.send(baseUrl, model, apiKey, prompt)
        val first = raw.indexOf('{')
        val last = raw.lastIndexOf('}')
        if (first < 0 || last <= first) return emptyList()
        val root = JSONObject(raw.substring(first, last + 1))
        val array = root.optJSONArray("insights") ?: return emptyList()
        val existingTitles = store.insights().map { it.title.lowercase() }.toSet()
        return (0 until array.length()).mapNotNull { i ->
            val item = array.optJSONObject(i) ?: return@mapNotNull null
            val title = item.optString("title").trim()
            val detail = item.optString("detail").trim()
            val confidence = item.optInt("confidence", 50).coerceIn(0, 100)
            if (title.isBlank() || detail.isBlank() || confidence < 65 || title.lowercase() in existingTitles) return@mapNotNull null
            TwinInsight(
                title = title,
                detail = detail,
                category = item.optString("category", "برداشت"),
                confidence = confidence,
                source = item.optString("source", "برداشت از گفتگو")
            )
        }.take(3)
    }
}

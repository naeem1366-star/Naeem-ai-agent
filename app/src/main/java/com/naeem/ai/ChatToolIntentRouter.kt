package com.naeem.ai

enum class ChatToolIntentType(
    val catalogType: String,
    val titleFa: String,
    val hintFa: String
) {
    IMAGE("image", "ساخت یا ویرایش تصویر", "مدل تصویر را انتخاب کن؛ عکس پیوست‌شده می‌تواند به‌عنوان مرجع منتقل شود."),
    VIDEO("video", "ساخت ویدئو", "مدل ویدئو را انتخاب کن؛ مدت، نسبت تصویر و فایل مرجع در محیط بعدی تنظیم می‌شوند."),
    MUSIC("music", "ساخت موسیقی", "مدل موسیقی را انتخاب کن؛ سبک، مدت و جزئیات در استودیو قابل تنظیم‌اند."),
    VOICE_CHANGE("audio_sts", "تغییر صدا", "مدل تبدیل صدا را انتخاب کن؛ فایل صوتی را در محیط بعدی بارگذاری می‌کنی."),
    SPEECH_TO_TEXT("audio_stt", "تبدیل گفتار به متن", "برای شروع، مسیر رایگان گفتار به متن استفاده می‌شود؛ مدل پولی فقط با تأیید هزینه قابل انتخاب است."),
    TEXT_TO_SPEECH("audio_tts", "تبدیل متن به گفتار", "مدل صدا را انتخاب کن؛ هزینه پیش از تولید نمایش داده می‌شود."),
    APP("app", "ساخت اپلیکیشن", "مدل مناسب برنامه‌سازی را انتخاب کن؛ اتصال مخزن و فرایند ساخت APK در مرحلهٔ بعد انجام می‌شود."),
    RESEARCH("chat", "تحقیق عمیق", "جست‌وجو در منابع و آماده‌سازی گزارش مستند.")
}

object ChatToolIntentRouter {
    fun detect(
        text: String,
        imageMode: Boolean = false,
        imageGeneration: Boolean = false,
        imageEdit: Boolean = false,
        searchMode: Boolean = false
    ): ChatToolIntentType? = detectAll(
        text, imageMode, imageGeneration, imageEdit, searchMode
    ).firstOrNull()

    fun detectAll(
        text: String,
        imageMode: Boolean = false,
        imageGeneration: Boolean = false,
        imageEdit: Boolean = false,
        searchMode: Boolean = false
    ): List<ChatToolIntentType> {
        if (searchMode) return emptyList()
        if (imageMode || imageGeneration || imageEdit) return listOf(ChatToolIntentType.IMAGE)

        val q = text.lowercase()
            .replace('ي', 'ی')
            .replace('ك', 'ک')
            .replace("‌", " ")
        fun has(vararg terms: String) = terms.any { q.contains(it) }
        val wantsCreate = has(
            "بساز", "بسازم", "بسازید", "بسازیم", "ساخت", "تولید", "ایجاد", "درست کن", "طراحی", "طراحی کن",
            "میخوام", "می خوام", "می‌خوام", "میخواهم", "می خواهم", "می‌خواهم",
            "create", "generate", "make", "build", "produce"
        )
        val found = mutableListOf<ChatToolIntentType>()

        if (wantsCreate && has(
            "اپلیکیشن", "اپ اندروید", "اپلیکیشن اندروید", "برنامه اندروید",
            "ساخت اپ", "ساخت برنامه", "نرم افزار", "نرم‌افزار", "app builder"
        )) found += ChatToolIntentType.APP

        if (has("تحقیق عمیق", "تحقیق کن", "جستجو کن", "جست‌وجو کن", "بررسی منابع", "deep research", "research this")) {
            found += ChatToolIntentType.RESEARCH
        }
        if (has("تبدیل گفتار به متن", "گفتار به متن", "تبدیل صدا به متن", "صدا رو متن کن", "صدا را متن کن", "صوت به متن", "پیاده سازی صدا", "پیاده‌سازی صدا", "transcribe", "speech to text")) {
            found += ChatToolIntentType.SPEECH_TO_TEXT
        }
        if (has("تغییر صدا", "تغییر صدای", "صدای من رو تغییر", "صدای من را تغییر", "عوض کردن صدا", "تبدیل صدای", "voice changer", "voice conversion")) {
            found += ChatToolIntentType.VOICE_CHANGE
        }
        if (has("متن به گفتار", "تبدیل متن به صدا", "متن رو بخون", "متن را بخوان", "با صدا بخون", "با صدا بخوان", "text to speech", "speak this")) {
            found += ChatToolIntentType.TEXT_TO_SPEECH
        }
        if (wantsCreate && has("ویدیو", "ویدئو", "کلیپ", "video", "clip")) found += ChatToolIntentType.VIDEO
        if (wantsCreate && has("موسیقی", "موزیک", "آهنگ", "ترانه", "music", "song")) found += ChatToolIntentType.MUSIC
        if (wantsCreate && has("عکس", "تصویر", "پوستر", "لوگو", "آرم", "نشان", "آیکون", "آیکن", "بنر", "کاور", "تصویرسازی", "illustration", "logo", "icon", "banner", "cover", "graphic", "image", "picture")) found += ChatToolIntentType.IMAGE

        return found.distinct()
    }
}

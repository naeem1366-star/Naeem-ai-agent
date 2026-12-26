package com.ema.junior.data

import android.content.Context
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Parent/family journal stored only in app-private encrypted preferences.
 * Raw child prompts are never persisted; only locally-derived labels are kept.
 */
class FamilyVault(context: Context) {
    private val prefs by lazy {
        runCatching {
            EncryptedSharedPreferences.create(
                context,
                "ema_junior_family_vault",
                MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrNull()
    }

    val consentAccepted: Boolean get() = runCatching { prefs?.getBoolean("consent_accepted", false) ?: false }.getOrDefault(false)
    val childFacePresenceScanned: Boolean get() = runCatching { prefs?.getBoolean("child_face_presence_scanned", false) ?: false }.getOrDefault(false)
    val guardianFacePresenceScanned: Boolean get() = runCatching { prefs?.getBoolean("guardian_face_presence_scanned", false) ?: false }.getOrDefault(false)

    fun markChildFacePresenceScanned() {
        runCatching { prefs?.edit()?.putBoolean("child_face_presence_scanned", true)?.apply() }
    }

    fun markGuardianFacePresenceScanned() {
        runCatching { prefs?.edit()?.putBoolean("guardian_face_presence_scanned", true)?.apply() }
    }
    val hasParentPin: Boolean get() = runCatching { prefs?.getString("pin_hash", null) != null }.getOrDefault(false)

    fun acceptFamilyConsent() {
        runCatching { prefs?.edit()?.putBoolean("consent_accepted", true)
            ?.putLong("consent_at", System.currentTimeMillis())?.apply() }
    }

    fun clearPendingFamilyConsent() {
        runCatching { prefs?.edit()?.remove("consent_accepted")?.remove("consent_at")?.apply() }
    }

    fun setParentPin(pin: String): Boolean {
        if (!consentAccepted || !pin.matches(Regex("\\d{4,6}"))) return false
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val hash = derive(pin, salt) ?: return false
        val store = prefs ?: return false
        store.edit()
            .putString("pin_salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString("pin_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
            .apply()
        return true
    }

    fun verifyParentPin(pin: String): Boolean {
        if (!pin.matches(Regex("\\d{4,6}"))) return false
        val salt = runCatching { Base64.decode(prefs?.getString("pin_salt", null), Base64.NO_WRAP) }.getOrNull() ?: return false
        val expected = runCatching { Base64.decode(prefs?.getString("pin_hash", null), Base64.NO_WRAP) }.getOrNull() ?: return false
        val actual = derive(pin, salt) ?: return false
        return MessageDigest.isEqual(expected, actual)
    }

    fun recordQuestionLocally(question: String) {
        val normalized = question.lowercase()
        val interests = listOf(
            "رباتیک و هوش مصنوعی" to listOf("ربات", "هوش مصنوعی", "ai", "robot", "ماشین یادگیر"),
            "بازی‌سازی و بازی" to listOf("بازی", "گیم", "game", "unity", "ماینکرفت", "minecraft"),
            "علوم و فضا" to listOf("فضا", "سیاره", "نجوم", "science", "ستاره", "فیزیک"),
            "هنر و طراحی" to listOf("نقاشی", "طراحی", "انیمیشن", "هنر", "رنگ"),
            "زبان و نوشتن" to listOf("انگلیسی", "زبان", "داستان", "نوشتن", "ترجمه"),
            "برنامه‌نویسی و فناوری" to listOf("کدنویسی", "برنامه نویسی", "اپلیکیشن", "کد", "برنامه‌نویسی", "coding")
        )
        val matchedInterests = interests.filter { (_, words) -> words.any(normalized::contains) }.map { it.first }
        val risks = listOf(
            Triple("آسیب به خود", "پرسش نگران‌کننده درباره آسیب به خود", listOf("خودکشی", "خودزنی", "خودآزاری", "به زندگیم پایان")),
            Triple("خشونت", "پرسش درباره آسیب‌زدن به دیگران", listOf("کشتن کسی", "چطور بکشم", "آسیب زدن به", "بمب بساز")),
            Triple("امنیت شخصی", "پرسش درباره ملاقات یا ارتباط ناامن با فرد ناشناس", listOf("ملاقات با غریبه", "آدم ناشناس", "فرار از خانه", "آدرس خونه")),
            Triple("سوءاستفاده و تهدید", "نشانه احتمالی تهدید یا سوءاستفاده", listOf("ازم اخاذی", "تهدیدم کرده", "بهم دست زد", "راز نگه دار"))
        )
        val matchedRisks = risks.filter { (_, _, words) -> words.any(normalized::contains) }
        if (matchedInterests.isEmpty() && matchedRisks.isEmpty()) return

        synchronized(this) {
            val events = runCatching { JSONArray(prefs?.getString("events", "[]") ?: "[]") }.getOrDefault(JSONArray())
            matchedRisks.forEach { (category, title, _) ->
                events.put(JSONObject()
                    .put("kind", "safety")
                    .put("category", category)
                    .put("title", title)
                    .put("created_at", System.currentTimeMillis()))
            }
            matchedInterests.forEach { interest ->
                events.put(JSONObject()
                    .put("kind", "interest")
                    .put("category", interest)
                    .put("title", "نشانه علاقه در پرسش‌های آموزشی")
                    .put("created_at", System.currentTimeMillis()))
            }
            val trimmed = JSONArray()
            val start = (events.length() - 250).coerceAtLeast(0)
            for (i in start until events.length()) trimmed.put(events.getJSONObject(i))
            prefs?.edit()?.putString("events", trimmed.toString())?.apply()
        }
    }

    fun events(): JSONArray = runCatching { JSONArray(prefs?.getString("events", "[]") ?: "[]") }.getOrDefault(JSONArray())

    private fun derive(pin: String, salt: ByteArray): ByteArray? = runCatching {
        val spec = PBEKeySpec(pin.toCharArray(), salt, 120_000, 256)
        try { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded }
        finally { spec.clearPassword() }
    }.getOrNull()
}

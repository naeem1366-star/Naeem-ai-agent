package com.naeem.ai

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import java.io.File

data class SavedImage(val file: File, val prompt: String, val createdAt: Long)
data class SavedVideo(val file: File, val prompt: String, val model: String, val createdAt: Long)

data class NotebookNote(val id: String, val code: String, val title: String, val body: String, val createdAt: Long)

class AssistantDataStore(context: Context) {
    private val prefs = context.getSharedPreferences("naeem_ai_assistant_data", Context.MODE_PRIVATE)
    private val albumDir = File(context.filesDir, "image_album").apply { mkdirs() }
    private val videoAlbumDir = File(context.filesDir, "media_gallery/videos").apply { mkdirs() }
    private val chatImageRefsDir = File(context.filesDir, "chat_image_refs").apply { mkdirs() }

    @Synchronized
    fun saveChatReferenceImage(base64: String): File {
        val raw = base64.substringAfter(",", base64).trim()
        require(raw.isNotBlank()) { "فایل تصویر مرجع خالی است." }
        val bytes = Base64.decode(raw, Base64.DEFAULT)
        require(bytes.isNotEmpty()) { "فایل تصویر مرجع قابل خواندن نیست." }
        val file = File(chatImageRefsDir, "chat_ref_${System.currentTimeMillis()}_${java.util.UUID.randomUUID()}.img")
        file.outputStream().buffered().use { it.write(bytes) }
        return file
    }

    fun memories(): List<String> = prefs.getStringSet("memories", emptySet())?.toList()?.sorted() ?: emptyList()

    fun notebookNotes(): List<NotebookNote> {
        val raw = prefs.getString("notebook_notes_v1", "[]") ?: "[]"
        return runCatching {
            val array = org.json.JSONArray(raw)
            (0 until array.length()).mapNotNull { index ->
                array.optJSONObject(index)?.let { item ->
                    NotebookNote(item.optString("id"), item.optString("code"), item.optString("title"), item.optString("body"), item.optLong("createdAt"))
                }
            }.sortedByDescending { it.createdAt }
        }.getOrDefault(emptyList())
    }

    fun addNotebookNote(body: String): NotebookNote {
        val clean = body.trim()
        require(clean.isNotBlank()) { "متن یادداشت خالی است." }
        val now = System.currentTimeMillis()
        val day = java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.US).format(java.util.Date(now))
        val current = notebookNotes()
        val sequence = current.count { it.code.startsWith("EMA-$day-") } + 1
        val code = "EMA-$day-" + sequence.toString().padStart(3, '0')
        val title = clean.lineSequence().first().trim().take(42).ifBlank { "یادداشت جدید" }
        val note = NotebookNote(java.util.UUID.randomUUID().toString(), code, title, clean, now)
        val array = org.json.JSONArray()
        (listOf(note) + current).forEach { item ->
            array.put(org.json.JSONObject().put("id", item.id).put("code", item.code).put("title", item.title).put("body", item.body).put("createdAt", item.createdAt))
        }
        check(prefs.edit().putString("notebook_notes_v1", array.toString()).commit()) { "ذخیره یادداشت در حافظه گوشی ناموفق بود." }
        return note
    }

    fun deleteNotebookNote(id: String) {
        val array = org.json.JSONArray()
        notebookNotes().filterNot { it.id == id }.forEach { item ->
            array.put(org.json.JSONObject().put("id", item.id).put("code", item.code).put("title", item.title).put("body", item.body).put("createdAt", item.createdAt))
        }
        prefs.edit().putString("notebook_notes_v1", array.toString()).apply()
    }

    fun memorySyncEnabled(): Boolean = prefs.getBoolean("memory_sync_enabled", true)

    fun setMemorySyncEnabled(enabled: Boolean) {
        prefs.edit().putBoolean("memory_sync_enabled", enabled).apply()
    }

    fun addMemory(value: String) {
        val clean = value.trim()
        if (clean.isBlank()) return
        val updated = memories().toMutableSet().apply { add(clean) }
        prefs.edit().putStringSet("memories", updated).apply()
    }

    fun deleteMemory(value: String) {
        val updated = memories().toMutableSet().apply { remove(value) }
        prefs.edit().putStringSet("memories", updated).apply()
    }

    fun replaceMemories(values: List<String>) {
        prefs.edit().putStringSet("memories", values.map { it.trim() }.filter { it.isNotBlank() }.toSet()).apply()
    }

    fun clearImages() {
        images().forEach { it.file.delete() }
        prefs.edit().remove("album_items").apply()
    }

    fun restoreImage(bytes: ByteArray, prompt: String, createdAt: Long): SavedImage {
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            ?: throw IllegalArgumentException("یکی از تصاویر پشتیبان قابل خواندن نیست.")
        val file = File(albumDir, "naeem_$createdAt.jpg")
        try {
            file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 94, it) }
        } finally {
            bitmap.recycle()
        }
        val all = prefs.getStringSet("album_items", emptySet())?.toMutableSet() ?: mutableSetOf()
        all.add("$createdAt|$prompt")
        prefs.edit().putStringSet("album_items", all).apply()
        return SavedImage(file, prompt, createdAt)
    }

    fun saveImage(bitmap: Bitmap, prompt: String): SavedImage {
        val timestamp = System.currentTimeMillis()
        val file = File(albumDir, "naeem_$timestamp.jpg")
        file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 94, it) }
        val all = prefs.getStringSet("album_items", emptySet())?.toMutableSet() ?: mutableSetOf()
        all.add("$timestamp|$prompt")
        prefs.edit().putStringSet("album_items", all).apply()
        return SavedImage(file, prompt, timestamp)
    }

    fun images(): List<SavedImage> {
        val entries = prefs.getStringSet("album_items", emptySet()) ?: emptySet()
        return entries.mapNotNull { entry ->
            val split = entry.split("|", limit = 2)
            val timestamp = split.firstOrNull()?.toLongOrNull() ?: return@mapNotNull null
            val file = File(albumDir, "naeem_$timestamp.jpg")
            if (!file.exists()) return@mapNotNull null
            SavedImage(file, split.getOrElse(1) { "" }, timestamp)
        }.sortedByDescending { it.createdAt }
    }

    fun deleteImage(item: SavedImage) {
        item.file.delete()
        val updated = (prefs.getStringSet("album_items", emptySet()) ?: emptySet())
            .filterNot { it.startsWith("${item.createdAt}|") }.toSet()
        prefs.edit().putStringSet("album_items", updated).apply()
    }

    @Synchronized
    fun saveVideo(bytes: ByteArray, prompt: String, model: String): SavedVideo {
        require(bytes.isNotEmpty()) { "فایل ویدیوی تولیدشده خالی است." }
        val timestamp = System.currentTimeMillis()
        val file = File(videoAlbumDir, "ema_video_$timestamp.mp4")
        file.outputStream().buffered().use { it.write(bytes) }
        val array = org.json.JSONArray()
        videos().forEach { item ->
            array.put(org.json.JSONObject().put("file", item.file.name).put("prompt", item.prompt)
                .put("model", item.model).put("createdAt", item.createdAt))
        }
        array.put(org.json.JSONObject().put("file", file.name).put("prompt", prompt)
            .put("model", model).put("createdAt", timestamp))
        check(prefs.edit().putString("album_videos_v1", array.toString()).commit()) {
            file.delete()
            "ثبت ویدیو در گالری EMA ناموفق بود."
        }
        return SavedVideo(file, prompt, model, timestamp)
    }

    @Synchronized
    fun videos(): List<SavedVideo> = runCatching {
        val array = org.json.JSONArray(prefs.getString("album_videos_v1", "[]") ?: "[]")
        (0 until array.length()).mapNotNull { index ->
            val item = array.optJSONObject(index) ?: return@mapNotNull null
            val name = item.optString("file")
            if (!name.matches(Regex("ema_video_[0-9]+\\.mp4"))) return@mapNotNull null
            val file = File(videoAlbumDir, name)
            if (!file.isFile || file.length() <= 0L) return@mapNotNull null
            SavedVideo(file, item.optString("prompt"), item.optString("model"), item.optLong("createdAt"))
        }.sortedByDescending { it.createdAt }
    }.getOrDefault(emptyList())

    @Synchronized
    fun deleteVideo(item: SavedVideo) {
        item.file.delete()
        val array = org.json.JSONArray()
        videos().filterNot { it.createdAt == item.createdAt }.forEach { video ->
            array.put(org.json.JSONObject().put("file", video.file.name).put("prompt", video.prompt)
                .put("model", video.model).put("createdAt", video.createdAt))
        }
        prefs.edit().putString("album_videos_v1", array.toString()).apply()
    }
}

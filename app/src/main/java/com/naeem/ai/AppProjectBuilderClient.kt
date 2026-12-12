package com.naeem.ai

import android.content.Context
import android.os.Environment
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Generates a portable Android Studio source project through EMA's free chat gateway.
 * This packages source files only; it does not claim to compile or sign an APK.
 */
class AppProjectBuilderClient(private val chatClient: ChatClient) {
    suspend fun generateAndroidProject(context: Context, accessToken: String, brief: String): File =
        withContext(Dispatchers.IO) {
            require(brief.isNotBlank()) { "توضیح اپلیکیشن را وارد کن." }
            val instruction = """
                You are EMA's Android project generator. Create a small, complete, buildable Android Studio project from the user's brief.
                Return ONLY one valid JSON object, no markdown and no code fences:
                {
                  "projectName":"ShortProjectName",
                  "files":[{"path":"relative/path","content":"complete file text"}]
                }
                Mandatory files:
                - settings.gradle
                - build.gradle
                - app/build.gradle
                - app/src/main/AndroidManifest.xml
                - app/src/main/java/<package path>/MainActivity.kt
                - README.md
                Technical rules:
                - Native Android, Kotlin, Jetpack Compose, Gradle 8.9, Android Gradle Plugin 8.7.3, Kotlin 2.0.21.
                - compileSdk 35, minSdk 26, targetSdk 35, Java/JVM 17.
                - Use Compose BOM 2024.12.01 and standard AndroidX Compose dependencies.
                - Include pluginManagement and dependencyResolutionManagement repositories in settings.gradle.
                - The app must have a coherent, polished UI and implement the requested core use case, not just a blank template.
                - Keep the project compact: 6 to 12 files, no generated binaries, no local.properties, no API keys, no signing secrets.
                - Escape every newline and quote correctly so the JSON parses.
                - README must explain opening the project in Android Studio and running Gradle sync.
                User's app brief:
                ${brief.take(5000)}
            """.trimIndent()
            val raw = chatClient.sendFreeEma(accessToken, instruction, maxTokens = 6000)
            val start = raw.indexOf('{')
            val end = raw.lastIndexOf('}')
            require(start >= 0 && end > start) { "پاسخ مدل قالب پروژهٔ JSON معتبر نداشت؛ دوباره تلاش کن." }
            val root = JSONObject(raw.substring(start, end + 1))
            val rawName = root.optString("projectName").ifBlank { "EMAAndroidProject" }
            val projectName = rawName.replace(Regex("[^A-Za-z0-9_-]"), "").take(40).ifBlank { "EMAAndroidProject" }
            val files = root.optJSONArray("files") ?: throw IllegalStateException("فهرست فایل‌های پروژه در پاسخ مدل وجود ندارد.")
            require(files.length() in 6..20) { "تعداد فایل‌های پروژه باید بین ۶ تا ۲۰ فایل باشد." }
            val safeFiles = linkedMapOf<String, String>()
            var totalBytes = 0
            for (index in 0 until files.length()) {
                val item = files.optJSONObject(index) ?: continue
                val path = item.optString("path").trim().replace('\\', '/')
                val text = item.optString("content")
                require(path.isNotBlank() && !path.startsWith('/') && !path.contains("..") &&
                    path.matches(Regex("[A-Za-z0-9_./-]{1,180}"))) { "مسیر یکی از فایل‌های پروژه امن یا معتبر نیست." }
                require(text.isNotBlank() && text.length <= 120_000) { "محتوای یکی از فایل‌های پروژه خالی یا بیش از حد بزرگ است." }
                totalBytes += text.toByteArray(Charsets.UTF_8).size
                require(totalBytes <= 700_000) { "حجم سورس پروژه از حد مجاز بیشتر است." }
                safeFiles[path] = text
            }
            val required = listOf("settings.gradle", "build.gradle", "app/build.gradle", "app/src/main/AndroidManifest.xml")
            val missing = required.filterNot { it in safeFiles.keys }
            require(missing.isEmpty() && safeFiles.keys.any { it.startsWith("app/src/main/java/") && it.endsWith(".kt") }) {
                "پروژهٔ تولیدشده کامل نیست؛ فایل‌های ضروری جا افتاده‌اند: ${missing.joinToString()}"
            }
            if ("README.md" !in safeFiles) {
                safeFiles["README.md"] = "# $projectName\n\nOpen this folder in Android Studio, sync Gradle, then run the app on an Android device.\n"
            }
            val rootDir = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.filesDir
            val outputDir = File(rootDir, "EMA_Projects").apply { mkdirs() }
            val zipFile = File(outputDir, "${projectName}_${System.currentTimeMillis()}.zip")
            ZipOutputStream(FileOutputStream(zipFile)).use { zip ->
                safeFiles.forEach { (path, text) ->
                    zip.putNextEntry(ZipEntry("$projectName/$path"))
                    zip.write(text.toByteArray(Charsets.UTF_8))
                    zip.closeEntry()
                }
            }
            zipFile
        }
}

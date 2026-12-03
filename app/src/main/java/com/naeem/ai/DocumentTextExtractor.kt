package com.naeem.ai

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import org.xmlpull.v1.XmlPullParser
import org.xmlpull.v1.XmlPullParserFactory
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.zip.ZipInputStream

data class ExtractedDocument(val fileName: String, val format: String, val text: String)

object DocumentTextExtractor {
    private const val MAX_FILE_BYTES = 15 * 1024 * 1024
    private const val MAX_TEXT_CHARS = 120_000
    private const val MAX_ZIP_ENTRIES = 250
    private const val MAX_ZIP_EXPANDED_BYTES = 20 * 1024 * 1024

    fun extract(context: Context, uri: Uri): ExtractedDocument {
        val name = displayName(context, uri)
        val extension = name.substringAfterLast('.', "").lowercase()
        val bytes = context.contentResolver.openInputStream(uri)?.use { readBounded(it, MAX_FILE_BYTES) }
            ?: throw IllegalStateException("خواندن فایل $name ممکن نشد.")
        val text = when (extension) {
            "pdf" -> extractPdf(context, bytes)
            "docx" -> extractDocx(bytes)
            "xlsx" -> extractXlsx(bytes)
            "pptx" -> extractPptx(bytes)
            "txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "log" ->
                bytes.toString(Charsets.UTF_8).removePrefix("\uFEFF")
            else -> throw IllegalArgumentException("فرمت .$extension هنوز پشتیبانی نمی‌شود. PDF، DOCX، XLSX، PPTX، CSV، TXT، MD، JSON و XML قابل‌خواندن هستند.")
        }.trim()
        if (text.isBlank()) {
            if (extension == "pdf") throw IllegalStateException("از این PDF متن قابل‌استخراج پیدا نشد؛ احتمالاً اسکن تصویری است و به OCR نیاز دارد.")
            throw IllegalStateException("فایل $name خالی است یا متن قابل‌خواندن ندارد.")
        }
        if (text.length > MAX_TEXT_CHARS) throw IllegalStateException("متن فایل $name بیش از حد مجاز است؛ لطفاً فایل کوچک‌تری انتخاب کن.")
        return ExtractedDocument(name, extension.uppercase(), text)
    }

    private fun displayName(context: Context, uri: Uri): String {
        val cursor = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
        cursor?.use { if (it.moveToFirst()) it.getString(0)?.takeIf(String::isNotBlank)?.let { name -> return name } }
        return uri.lastPathSegment?.substringAfterLast('/')?.take(120) ?: "document"
    }

    private fun readBounded(input: InputStream, limit: Int): ByteArray {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(16 * 1024)
        var total = 0
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            if (total > limit) throw IllegalStateException("حجم فایل بیش از ۱۵ مگابایت است.")
            output.write(buffer, 0, count)
        }
        return output.toByteArray()
    }

    private fun extractPdf(context: Context, bytes: ByteArray): String {
        PDFBoxResourceLoader.init(context.applicationContext)
        PDDocument.load(ByteArrayInputStream(bytes)).use { document ->
            if (document.isEncrypted) throw IllegalStateException("این PDF رمزگذاری شده است و فعلاً قابل‌خواندن نیست.")
            if (document.numberOfPages > 250) throw IllegalStateException("PDF بیش از ۲۵۰ صفحه دارد؛ لطفاً بخش کوچک‌تری ارسال کن.")
            return PDFTextStripper().getText(document).take(MAX_TEXT_CHARS + 1)
        }
    }

    private fun unzip(bytes: ByteArray): Map<String, ByteArray> {
        val entries = linkedMapOf<String, ByteArray>()
        var expanded = 0
        ZipInputStream(ByteArrayInputStream(bytes)).use { zip ->
            var entry = zip.nextEntry
            var count = 0
            while (entry != null) {
                count++
                if (count > MAX_ZIP_ENTRIES) throw IllegalStateException("ساختار فایل Office غیرعادی است.")
                if (!entry.isDirectory && (entry.name.endsWith(".xml") || entry.name.endsWith(".rels"))) {
                    val data = readBounded(zip, MAX_ZIP_EXPANDED_BYTES - expanded)
                    expanded += data.size
                    if (expanded > MAX_ZIP_EXPANDED_BYTES) throw IllegalStateException("حجم بازشده فایل Office بیش از حد مجاز است.")
                    entries[entry.name] = data
                }
                zip.closeEntry()
                entry = zip.nextEntry
            }
        }
        return entries
    }

    private fun parser(bytes: ByteArray): XmlPullParser =
        XmlPullParserFactory.newInstance().newPullParser().apply {
            setInput(ByteArrayInputStream(bytes), "UTF-8")
        }

    private fun extractDocx(bytes: ByteArray): String {
        val xml = unzip(bytes)["word/document.xml"] ?: throw IllegalStateException("ساختار DOCX معتبر نیست.")
        val p = parser(xml)
        val out = StringBuilder()
        var event = p.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            if (event == XmlPullParser.START_TAG && p.name == "p") out.append('\n')
            if (event == XmlPullParser.TEXT) out.append(p.text)
            event = p.next()
            if (out.length > MAX_TEXT_CHARS) break
        }
        return out.toString()
    }

    private fun extractPptx(bytes: ByteArray): String {
        val entries = unzip(bytes)
        val slides = entries.keys.filter { it.matches(Regex("ppt/slides/slide\\d+\\.xml")) }
            .sortedBy { it.substringAfter("slide").substringBefore(".").toIntOrNull() ?: 0 }
        if (slides.isEmpty()) throw IllegalStateException("در فایل پاورپوینت اسلایدی پیدا نشد.")
        return slides.mapIndexed { index, name ->
            "اسلاید \${index + 1}\n" + collectXmlText(entries[name]!!)
        }.joinToString("\n\n").take(MAX_TEXT_CHARS + 1)
    }

    private fun collectXmlText(bytes: ByteArray): String {
        val p = parser(bytes)
        val out = StringBuilder()
        var event = p.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            if (event == XmlPullParser.TEXT) {
                val value = p.text?.trim().orEmpty()
                if (value.isNotEmpty()) out.append(value).append(' ')
            }
            event = p.next()
            if (out.length > MAX_TEXT_CHARS) break
        }
        return out.toString()
    }

    private fun extractXlsx(bytes: ByteArray): String {
        val entries = unzip(bytes)
        val shared = mutableListOf<String>()
        entries["xl/sharedStrings.xml"]?.let { xml ->
            val p = parser(xml)
            var inItem = false
            val value = StringBuilder()
            var event = p.eventType
            while (event != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.START_TAG && p.name == "si") { inItem = true; value.setLength(0) }
                if (inItem && event == XmlPullParser.TEXT) value.append(p.text)
                if (event == XmlPullParser.END_TAG && p.name == "si") { shared.add(value.toString()); inItem = false }
                event = p.next()
            }
        }
        val sheets = entries.keys.filter { it.matches(Regex("xl/worksheets/sheet\\d+\\.xml")) }
            .sortedBy { it.substringAfter("sheet").substringBefore(".").toIntOrNull() ?: 0 }
        if (sheets.isEmpty()) throw IllegalStateException("در فایل Excel برگه‌ای پیدا نشد.")
        val output = StringBuilder()
        sheets.forEachIndexed { index, name ->
            output.append("برگه ").append(index + 1).append('\n')
            val p = parser(entries[name]!!)
            var cellType = ""
            var cellValue = ""
            var inValue = false
            var inInline = false
            var rowHasCell = false
            var event = p.eventType
            while (event != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.START_TAG) when (p.name) {
                    "row" -> rowHasCell = false
                    "c" -> { cellType = p.getAttributeValue(null, "t") ?: ""; cellValue = ""; inInline = false }
                    "v" -> inValue = true
                    "t" -> if (cellType == "inlineStr") inInline = true
                }
                if (event == XmlPullParser.TEXT && (inValue || inInline)) cellValue += p.text
                if (event == XmlPullParser.END_TAG) when (p.name) {
                    "v" -> inValue = false
                    "t" -> inInline = false
                    "c" -> {
                        val value = if (cellType == "s") shared.getOrNull(cellValue.toIntOrNull() ?: -1).orEmpty() else cellValue
                        output.append(value).append('\t')
                        rowHasCell = true
                    }
                    "row" -> if (rowHasCell) output.append('\n')
                }
                event = p.next()
                if (output.length > MAX_TEXT_CHARS) break
            }
        }
        return output.toString()
    }
}

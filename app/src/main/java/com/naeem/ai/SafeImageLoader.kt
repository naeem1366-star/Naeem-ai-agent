package com.naeem.ai

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import java.io.File

/**
 * Decode selected images from local and cloud document providers.
 * Copying to a private cache file first avoids providers that expose a
 * short-lived/non-seekable stream which some decoders cannot reopen.
 */
internal fun decodeSampledImage(context: Context, uri: Uri, maxDimension: Int = 1600): Bitmap? {
    val resolver = context.contentResolver
    val temp = runCatching { File.createTempFile("ema-image-", ".cache", context.cacheDir) }
        .getOrNull() ?: return null

    return try {
        val copied = runCatching {
            resolver.openInputStream(uri)?.use { input ->
                temp.outputStream().buffered().use { output -> input.copyTo(output) }
            } ?: throw IllegalStateException("Image provider returned no readable stream")
            temp.length() > 0L
        }.getOrDefault(false)
        if (!copied) return null

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val decoded = runCatching {
                val source = ImageDecoder.createSource(temp)
                ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    val width = info.size.width
                    val height = info.size.height
                    if (width > 0 && height > 0) {
                        val scale = minOf(1f, maxDimension.toFloat() / maxOf(width, height))
                        decoder.setTargetSize(
                            (width * scale).toInt().coerceAtLeast(1),
                            (height * scale).toInt().coerceAtLeast(1)
                        )
                    }
                }
            }.getOrNull()
            if (decoded != null) return decoded
        }

        // Compatibility fallback for providers/formats not handled by ImageDecoder.
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(temp.absolutePath, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

        var sample = 1
        while (bounds.outWidth / sample > maxDimension * 2 ||
            bounds.outHeight / sample > maxDimension * 2
        ) {
            sample *= 2
        }
        val options = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.RGB_565
        }
        BitmapFactory.decodeFile(temp.absolutePath, options)
    } catch (_: Exception) {
        null
    } finally {
        runCatching { temp.delete() }
    }
}

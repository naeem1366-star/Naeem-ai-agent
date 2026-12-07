package com.naeem.ai

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import java.nio.ByteBuffer

/**
 * Reads an image through ContentResolver rather than assuming that a selected
 * URI is a filesystem path. This supports gallery, Android Photo Picker and
 * cloud document providers whose streams are short-lived or non-seekable.
 */
internal fun decodeSampledImage(context: Context, uri: Uri, maxDimension: Int = 1600): Bitmap? {
    val bytes = runCatching {
        context.contentResolver.openInputStream(uri)?.use { input -> input.readBytes() }
    }.getOrNull() ?: return null

    if (bytes.isEmpty() || bytes.size > 40 * 1024 * 1024) return null

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val decoded = runCatching {
            val source = ImageDecoder.createSource(ByteBuffer.wrap(bytes))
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

    // BitmapFactory fallback for older Android versions and formats ImageDecoder rejects.
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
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
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
}

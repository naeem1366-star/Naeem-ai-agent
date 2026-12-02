package com.naeem.ai

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.net.Uri
import android.view.Surface as AndroidSurface
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FlashOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.exifinterface.media.ExifInterface
import java.io.File

@Composable
fun CameraCaptureDialog(
    onCaptured: (Bitmap) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var hasPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    var permissionDenied by remember { mutableStateOf(false) }
    var imageCapture by remember { mutableStateOf<ImageCapture?>(null) }
    var cameraError by remember { mutableStateOf("") }
    var capturing by remember { mutableStateOf(false) }
    val previewView = remember {
        PreviewView(context).apply {
            scaleType = PreviewView.ScaleType.FILL_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
    }
    val providerFuture = remember(context) { ProcessCameraProvider.getInstance(context) }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasPermission = granted
        permissionDenied = !granted
    }

    LaunchedEffect(Unit) {
        if (!hasPermission) permissionLauncher.launch(Manifest.permission.CAMERA)
    }

    DisposableEffect(hasPermission, lifecycleOwner) {
        if (hasPermission) {
            providerFuture.addListener({
                runCatching {
                    val provider = providerFuture.get()
                    val preview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
                    val capture = ImageCapture.Builder()
                        .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                        .setTargetRotation(previewView.display?.rotation ?: AndroidSurface.ROTATION_0)
                        .build()
                    provider.unbindAll()
                    provider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
                    imageCapture = capture
                    cameraError = ""
                }.onFailure {
                    cameraError = it.message ?: "راه‌اندازی دوربین ناموفق بود."
                }
            }, ContextCompat.getMainExecutor(context))
        }
        onDispose {
            if (providerFuture.isDone) runCatching { providerFuture.get().unbindAll() }
            imageCapture = null
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            shape = RoundedCornerShape(24.dp),
            color = Color(0xFF101B2A)
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("دوربین ایما", modifier = Modifier.weight(1f), color = Color.White, style = MaterialTheme.typography.titleLarge)
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "بستن", tint = Color.White)
                    }
                }
                when {
                    !hasPermission -> {
                        Box(Modifier.fillMaxWidth().height(360.dp), contentAlignment = Alignment.Center) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                Text(
                                    if (permissionDenied) "برای عکس‌گرفتن باید دسترسی دوربین را فعال کنی." else "در حال دریافت اجازه دوربین…",
                                    color = Color.White
                                )
                                if (permissionDenied) Button(onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }) {
                                    Text("اجازه دسترسی دوربین")
                                } else CircularProgressIndicator()
                            }
                        }
                    }
                    else -> {
                        AndroidView(
                            factory = { previewView },
                            modifier = Modifier.fillMaxWidth().height(390.dp)
                        )
                        if (cameraError.isNotBlank()) Text(cameraError, color = Color(0xFFFFA69D))
                        Button(
                            onClick = {
                                val capture = imageCapture ?: return@Button
                                if (capturing) return@Button
                                capturing = true
                                cameraError = ""
                                val file = File(context.cacheDir, "ema-camera-${System.currentTimeMillis()}.jpg")
                                val options = ImageCapture.OutputFileOptions.Builder(file).build()
                                capture.takePicture(
                                    options,
                                    ContextCompat.getMainExecutor(context),
                                    object : ImageCapture.OnImageSavedCallback {
                                        override fun onImageSaved(output: ImageCapture.OutputFileResults) {
                                            capturing = false
                                            val result = runCatching {
                                                val source = decodeSampledImage(context, Uri.fromFile(file), 1600)
                                                    ?: throw IllegalStateException("خواندن عکس گرفته‌شده ممکن نشد.")
                                                val rotation = ExifInterface(file).rotationDegrees
                                                if (rotation == 0) source else {
                                                    val matrix = Matrix().apply { postRotate(rotation.toFloat()) }
                                                    Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
                                                }
                                            }
                                            file.delete()
                                            result.onSuccess(onCaptured).onFailure {
                                                cameraError = it.message ?: "آماده‌سازی عکس ناموفق بود."
                                            }
                                        }

                                        override fun onError(exception: ImageCaptureException) {
                                            capturing = false
                                            file.delete()
                                            cameraError = exception.message ?: "گرفتن عکس ناموفق بود."
                                        }
                                    }
                                )
                            },
                            enabled = imageCapture != null && !capturing,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            if (capturing) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White)
                            else Icon(Icons.Default.CameraAlt, contentDescription = null)
                            Spacer(Modifier.size(8.dp))
                            Text(if (capturing) "در حال ثبت عکس…" else "گرفتن عکس")
                        }
                    }
                }
                TextButton(onClick = onDismiss, modifier = Modifier.align(Alignment.End)) {
                    Text("انصراف", color = Color(0xFFB7C4D6))
                }
            }
        }
    }
}

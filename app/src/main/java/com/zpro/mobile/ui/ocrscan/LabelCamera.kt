package com.zpro.mobile.ui.ocrscan

import android.content.Context
import android.net.Uri
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.zpro.mobile.R
import com.zpro.mobile.ui.theme.ZProTheme
import java.io.File

/** Live preview with a framing guide and a capture button. The caller must hold CAMERA permission. */
@Suppress("DEPRECATION") // compose.ui's LocalLifecycleOwner, to avoid adding a dependency
@Composable
fun LabelCamera(
    onCaptured: (Uri, File) -> Unit,
    onCancel: () -> Unit,
    onError: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val palette = ZProTheme.palette
    val currentOnError by rememberUpdatedState(onError)
    val previewView = remember { PreviewView(context) }
    val imageCapture = remember {
        ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).build()
    }
    var ready by remember { mutableStateOf(false) }
    var capturing by remember { mutableStateOf(false) }

    DisposableEffect(lifecycleOwner) {
        val preview = Preview.Builder().build()
        var provider: ProcessCameraProvider? = null
        var disposed = false
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (disposed) return@addListener
            try {
                val cameraProvider = future.get()
                provider = cameraProvider
                preview.setSurfaceProvider(previewView.surfaceProvider)
                cameraProvider.bindToLifecycle(lifecycleOwner, CameraSelector.DEFAULT_BACK_CAMERA, preview, imageCapture)
                ready = true
            } catch (e: Exception) {
                currentOnError()
            }
        }, ContextCompat.getMainExecutor(context))

        onDispose {
            disposed = true
            provider?.unbind(preview, imageCapture)
        }
    }

    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
            // A guide only: the whole photo is read.
            Box(
                Modifier.fillMaxWidth(0.82f).fillMaxHeight(0.72f)
                    .border(2.dp, palette.primaryBg, RoundedCornerShape(12.dp)),
            )
        }
        Text(stringResource(R.string.nutrition_ocr_frameGuideText), color = palette.textSecondary)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedButton(onClick = onCancel) { Text(stringResource(R.string.nutrition_ocr_cancelBtn)) }
            Button(
                onClick = {
                    capturing = true
                    takeLabelPhoto(context, imageCapture, onCaptured) {
                        capturing = false
                        currentOnError()
                    }
                },
                enabled = ready && !capturing,
                modifier = Modifier.weight(1f),
            ) { Text(stringResource(R.string.ocrscan_captureBtn)) }
        }
    }
}

private fun takeLabelPhoto(
    context: Context,
    imageCapture: ImageCapture,
    onCaptured: (Uri, File) -> Unit,
    onFailed: () -> Unit,
) {
    val file = try {
        File.createTempFile("zpro_label_", ".jpg", context.cacheDir)
    } catch (e: Exception) {
        onFailed()
        return
    }
    imageCapture.takePicture(
        ImageCapture.OutputFileOptions.Builder(file).build(),
        ContextCompat.getMainExecutor(context),
        object : ImageCapture.OnImageSavedCallback {
            override fun onImageSaved(output: ImageCapture.OutputFileResults) {
                onCaptured(Uri.fromFile(file), file)
            }

            override fun onError(exception: ImageCaptureException) {
                file.delete()
                onFailed()
            }
        },
    )
}

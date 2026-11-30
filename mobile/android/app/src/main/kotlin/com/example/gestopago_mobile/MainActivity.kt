package com.example.gestopago_mobile

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

/**
 * Descarga directa de comprobantes PDF a la carpeta pública "Descargas" del teléfono,
 * sin abrir el menú de compartir ni otras aplicaciones.
 */
class MainActivity : FlutterActivity() {

    private val canal = "gestopago/descargas"
    private val codigoPermiso = 4271
    private var pendiente: Triple<String, ByteArray, MethodChannel.Result>? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, canal).setMethodCallHandler { call, result ->
            if (call.method != "guardarPdf") {
                result.notImplemented()
                return@setMethodCallHandler
            }
            val nombre = call.argument<String>("nombre")
            val bytes = call.argument<ByteArray>("bytes")
            if (nombre.isNullOrBlank() || bytes == null) {
                result.error("ARGUMENTOS", "Faltan el nombre o el contenido del archivo.", null)
                return@setMethodCallHandler
            }
            val seguro = nombre.replace(Regex("[^A-Za-z0-9._-]"), "_")
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
                checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
            ) {
                pendiente = Triple(seguro, bytes, result)
                requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), codigoPermiso)
                return@setMethodCallHandler
            }
            guardar(seguro, bytes, result)
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != codigoPermiso) return
        val (nombre, bytes, result) = pendiente ?: return
        pendiente = null
        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            guardar(nombre, bytes, result)
        } else {
            result.error("PERMISO", "Se necesita permiso de almacenamiento para guardar el comprobante en Descargas.", null)
        }
    }

    private fun guardar(nombre: String, bytes: ByteArray, result: MethodChannel.Result) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val valores = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, nombre)
                    put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, valores)
                    ?: throw IllegalStateException("No se pudo crear el archivo en Descargas.")
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                    ?: throw IllegalStateException("No se pudo escribir el archivo en Descargas.")
                valores.clear()
                valores.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, valores, null, null)
                result.success("Descargas/$nombre")
            } else {
                @Suppress("DEPRECATION")
                val carpeta = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!carpeta.exists()) carpeta.mkdirs()
                var archivo = File(carpeta, nombre)
                var n = 1
                while (archivo.exists()) {
                    archivo = File(carpeta, nombre.removeSuffix(".pdf") + " ($n).pdf")
                    n++
                }
                archivo.writeBytes(bytes)
                MediaScannerConnection.scanFile(this, arrayOf(archivo.absolutePath), arrayOf("application/pdf"), null)
                result.success("Descargas/${archivo.name}")
            }
        } catch (e: Exception) {
            result.error("GUARDAR", e.message ?: "No se pudo guardar el comprobante.", null)
        }
    }
}

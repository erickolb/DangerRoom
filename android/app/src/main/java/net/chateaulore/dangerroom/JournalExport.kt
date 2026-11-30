package net.chateaulore.dangerroom

import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File

data class JournalFile(val name: String, val file: File, val alt: String)
data class JournalExport(val files: List<JournalFile>, val message: String, val save: Boolean) {
    companion object {
        fun parse(context: android.content.Context, payload: String): JournalExport {
            require(payload.length <= 90 * 1024 * 1024) { "Export is too large. Save a smaller journal." }
            val json = JSONObject(payload)
            val array = json.getJSONArray("files")
            require(array.length() in 1..100) { "Invalid image count." }
            val parent = File(context.cacheDir, "journal").apply { mkdirs() }
            parent.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000 }?.forEach { it.deleteRecursively() }
            val directory = File(parent, java.util.UUID.randomUUID().toString()).apply { mkdirs() }
            try {
                val files = (0 until array.length()).map { index ->
                    val item = array.getJSONObject(index)
                    val name = item.getString("name")
                    require(name.matches(Regex("comics-reading-journal-[0-9]{4}-[0-9]{2}(-[0-9]+)?\\.png"))) { "Invalid export filename." }
                    val bytes = Base64.decode(item.getString("data"), Base64.DEFAULT)
                    require(bytes.size >= 8 && bytes.take(8) == listOf(137,80,78,71,13,10,26,10).map { it.toByte() }) { "Invalid PNG image." }
                    val file = File(directory, name).apply { writeBytes(bytes) }
                    JournalFile(name, file, item.getString("alt"))
                }
                return JournalExport(files, json.getString("message"), json.optBoolean("save"))
            } catch (error: Exception) { directory.deleteRecursively(); throw error }
        }
    }
    fun share(context: android.content.Context): Intent {
        val uris = ArrayList(files.map { FileProvider.getUriForFile(context, "${context.packageName}.journal", it.file) })
        val text = message + "\n\n" + files.joinToString("\n\n") { it.alt }
        val clip = ClipData.newUri(context.contentResolver, "Comics Reading Journal", uris[0])
        uris.drop(1).forEach { clip.addItem(ClipData.Item(it)) }
        return Intent(if (files.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
            type = "image/png"
            if (files.size == 1) putExtra(Intent.EXTRA_STREAM, uris[0]) else putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            putExtra(Intent.EXTRA_TEXT, text)
            clipData = clip
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }
    @androidx.annotation.RequiresApi(29)
    fun saveDownloads(context: android.content.Context) {
        check(Build.VERSION.SDK_INT >= 29)
        val saved = mutableListOf<android.net.Uri>()
        try {
            for (file in files) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, file.name)
                    put(MediaStore.Downloads.MIME_TYPE, "image/png")
                    put(MediaStore.Downloads.RELATIVE_PATH, "Download/DangerRoom")
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = requireNotNull(context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values))
                saved.add(uri)
                requireNotNull(context.contentResolver.openOutputStream(uri)).use { output -> file.file.inputStream().use { it.copyTo(output) } }
            }
            for (uri in saved) context.contentResolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
        } catch (error: Exception) { saved.forEach { context.contentResolver.delete(it, null, null) }; throw error }
    }
}

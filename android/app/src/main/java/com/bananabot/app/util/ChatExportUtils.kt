package com.bananabot.app.util

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.util.Base64
import androidx.core.content.FileProvider
import com.bananabot.app.data.model.ChatMessage
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.MissionRecap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Off-main-thread native exporters for BananaBot 1.7:
 * 1) Real Zine-styled PDF via `android.graphics.pdf.PdfDocument`
 * 2) Real MS Word (.docx) OOXML package via `ZipOutputStream`
 * 3) Shareable PNG Cards (Mission Recap Card & Snideo Polaroid Freeze-Frame)
 * 4) Safe Base64 Image Compression for Profiles / Snippets / Memes (<= 550 KB)
 */
object ChatExportUtils {

    private fun exportsDir(context: Context): File =
        File(context.cacheDir, "exports").apply { mkdirs() }

    private fun safeFileName(title: String, ext: String): String {
        val base = title.lowercase()
            .replace(Regex("""[^a-z0-9]+"""), "-")
            .trim('-')
            .ifBlank { "bananabot-chat" }
            .take(40)
        return "$base.$ext"
    }

    suspend fun exportChatToPdf(
        context: Context,
        title: String,
        flavourName: String?,
        mode: String,
        messages: List<ChatMessage>
    ): Result<Uri> = withContext(Dispatchers.IO) {
        runCatching {
            val doc = PdfDocument()
            val pageW = 595
            val pageH = 842
            val margin = 42f
            val contentW = pageW - margin * 2

            val bgPaint = Paint().apply { color = Color.parseColor("#FFFBF2") }
            val inkPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#242321")
                textSize = 11.5f
                typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
            }
            val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#242321")
                textSize = 21f
                typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            }
            val metaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#856B4F")
                textSize = 9.5f
                typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            }
            val yellowFill = Paint().apply { color = Color.parseColor("#F5CE42") }
            val cardFill = Paint().apply { color = Color.parseColor("#F4EBDD") }
            val borderStroke = Paint().apply {
                color = Color.parseColor("#242321")
                style = Paint.Style.STROKE
                strokeWidth = 1.6f
            }

            var pageNum = 1
            var page = doc.startPage(PdfDocument.PageInfo.Builder(pageW, pageH, pageNum).create())
            var canvas = page.canvas
            canvas.drawRect(0f, 0f, pageW.toFloat(), pageH.toFloat(), bgPaint)

            var y = margin + 8f
            // Zine header stamp
            canvas.drawRect(margin, y, margin + 120f, y + 20f, yellowFill)
            canvas.drawRect(margin, y, margin + 120f, y + 20f, borderStroke)
            canvas.drawText("BANANABOT 1.7", margin + 8f, y + 14f, metaPaint.apply { color = Color.parseColor("#242321") })
            y += 34f
            canvas.drawText(title.ifBlank { "BananaBot Transcript" }.take(46), margin, y, titlePaint)
            y += 18f
            metaPaint.color = Color.parseColor("#856B4F")
            canvas.drawText(
                "Flavour: ${flavourName ?: "Classic"} · Mode: ${mode.uppercase()} · ${messages.size} messages",
                margin,
                y,
                metaPaint
            )
            y += 22f

            fun nextPage() {
                doc.finishPage(page)
                pageNum += 1
                page = doc.startPage(PdfDocument.PageInfo.Builder(pageW, pageH, pageNum).create())
                canvas = page.canvas
                canvas.drawRect(0f, 0f, pageW.toFloat(), pageH.toFloat(), bgPaint)
                y = margin + 12f
            }

            val dateFormat = SimpleDateFormat("MMM d, HH:mm", Locale.getDefault())
            for (msg in messages) {
                val roleLabel = when (msg.sender) {
                    MessageSender.USER -> "YOU"
                    MessageSender.SAFETY_SYSTEM -> "TELE-MANAS GUARD"
                    MessageSender.BANANABOT -> "BANANABOT"
                }
                val cleanText = stripBase64Media(msg.text)
                val lines = wrapText(cleanText, inkPaint, contentW - 22f)
                val boxHeight = 28f + (lines.size.coerceAtLeast(1) * 15f) + 12f
                if (y + boxHeight > pageH - margin) {
                    nextPage()
                }
                val boxRect = RectF(margin, y, pageW - margin, y + boxHeight)
                canvas.drawRect(boxRect, if (msg.sender == MessageSender.USER) yellowFill else cardFill)
                canvas.drawRect(boxRect, borderStroke)

                metaPaint.color = Color.parseColor("#856B4F")
                canvas.drawText(
                    "$roleLabel · ${dateFormat.format(Date(msg.timestampMillis))}",
                    margin + 10f,
                    y + 16f,
                    metaPaint
                )
                var textY = y + 32f
                for (line in lines) {
                    canvas.drawText(line, margin + 10f, textY, inkPaint)
                    textY += 15f
                }
                y += boxHeight + 12f
            }

            doc.finishPage(page)
            val file = File(exportsDir(context), safeFileName(title, "pdf"))
            FileOutputStream(file).use { out -> doc.writeTo(out) }
            doc.close()
            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        }
    }

    suspend fun exportChatToDocx(
        context: Context,
        title: String,
        flavourName: String?,
        mode: String,
        messages: List<ChatMessage>
    ): Result<Uri> = withContext(Dispatchers.IO) {
        runCatching {
            val file = File(exportsDir(context), safeFileName(title, "docx"))
            val bodyParagraphs = buildString {
                append(docxParagraph("BANANABOT 1.7 · TRANSCRIPT", bold = true))
                append(docxParagraph(title.ifBlank { "BananaBot Conversation" }, bold = true))
                append(docxParagraph("Flavour: ${flavourName ?: "Classic"} | Mode: $mode | Jai baba Dhyey ki!"))
                append(docxParagraph(""))
                for (msg in messages) {
                    val who = when (msg.sender) {
                        MessageSender.USER -> "YOU"
                        MessageSender.SAFETY_SYSTEM -> "TELE-MANAS 14416 SAFETY"
                        MessageSender.BANANABOT -> "BANANABOT"
                    }
                    append(docxParagraph("[$who]", bold = true))
                    val safeBody = stripBase64Media(msg.text)
                    safeBody.lines().forEach { line ->
                        append(docxParagraph(line))
                    }
                    append(docxParagraph(""))
                }
            }

            val documentXml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    $bodyParagraphs
    <w:sectPr/>
  </w:body>
</w:document>"""

            val contentTypesXml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"""

            val relsXml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

            ZipOutputStream(FileOutputStream(file)).use { zip ->
                zip.putNextEntry(ZipEntry("[Content_Types].xml"))
                zip.write(contentTypesXml.toByteArray(Charsets.UTF_8))
                zip.closeEntry()

                zip.putNextEntry(ZipEntry("_rels/.rels"))
                zip.write(relsXml.toByteArray(Charsets.UTF_8))
                zip.closeEntry()

                zip.putNextEntry(ZipEntry("word/document.xml"))
                zip.write(documentXml.toByteArray(Charsets.UTF_8))
                zip.closeEntry()
            }

            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        }
    }

    suspend fun renderMissionRecapPng(
        context: Context,
        recap: MissionRecap
    ): Result<Uri> = withContext(Dispatchers.IO) {
        runCatching {
            val w = 1080
            val h = 1350
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val c = Canvas(bmp)
            c.drawColor(Color.parseColor("#FFFBF2"))

            val darkInk = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#242321") }
            val yellowFill = Paint().apply { color = Color.parseColor("#F5CE42") }
            val border = Paint().apply {
                color = Color.parseColor("#242321")
                style = Paint.Style.STROKE
                strokeWidth = 8f
            }
            c.drawRect(28f, 28f, (w - 28).toFloat(), (h - 28).toFloat(), border)
            c.drawRect(60f, 70f, (w - 60).toFloat(), 210f, yellowFill)
            c.drawRect(60f, 70f, (w - 60).toFloat(), 210f, border)

            darkInk.textSize = 48f
            darkInk.typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            c.drawText("DO NOT CLICK — MISSION RECAP", 88f, 145f, darkInk)

            darkInk.textSize = 36f
            darkInk.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            c.drawText("Rank: ${recap.maxStageLabel}", 76f, 290f, darkInk)
            c.drawText("Outcome: ${recap.outcomeTitle}", 76f, 350f, darkInk)
            c.drawText("Duration: ${"%.1f".format(recap.durationSec)}s · Score: ${recap.score}", 76f, 410f, darkInk)

            var y = 500f
            darkInk.textSize = 30f
            for (ev in recap.events.take(12)) {
                c.drawText("${"%.1f".format(ev.offsetSec)}s  ${ev.icon} ${ev.label}", 80f, y, darkInk)
                y += 54f
            }

            darkInk.textSize = 26f
            c.drawText("BananaBot 1.7 · Jai baba Dhyey ki!", 76f, (h - 80).toFloat(), darkInk)

            val file = File(exportsDir(context), "bananabot-mission-recap-${System.currentTimeMillis()}.png")
            FileOutputStream(file).use { out -> bmp.compress(Bitmap.CompressFormat.PNG, 96, out) }
            bmp.recycle()
            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        }
    }

    suspend fun renderPolaroidPng(
        context: Context,
        frameBitmap: Bitmap?,
        caption: String,
        stickerEmoji: String
    ): Result<Uri> = withContext(Dispatchers.IO) {
        runCatching {
            val w = 960
            val h = 1140
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val c = Canvas(bmp)
            c.drawColor(Color.parseColor("#FFFBF2"))

            val dark = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#242321") }
            val stroke = Paint().apply {
                color = Color.parseColor("#242321")
                style = Paint.Style.STROKE
                strokeWidth = 8f
            }
            c.drawRect(24f, 24f, (w - 24).toFloat(), (h - 24).toFloat(), stroke)

            val frameRect = RectF(64f, 64f, (w - 64).toFloat(), 860f)
            c.drawRect(frameRect, Paint().apply { color = Color.parseColor("#242321") })
            if (frameBitmap != null) {
                c.drawBitmap(frameBitmap, null, frameRect, null)
            }
            if (stickerEmoji.isNotBlank()) {
                dark.textSize = 110f
                c.drawText(stickerEmoji, w - 210f, 820f, dark)
            }
            dark.textSize = 36f
            dark.typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            c.drawText(caption.ifBlank { "Snideo Freeze-Frame" }.take(38), 68f, 955f, dark)
            dark.textSize = 24f
            dark.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            c.drawText("BananaBot 1.7 · Meme Zone", 68f, 1020f, dark)

            val file = File(exportsDir(context), "snideo-polaroid-${System.currentTimeMillis()}.png")
            FileOutputStream(file).use { out -> bmp.compress(Bitmap.CompressFormat.PNG, 95, out) }
            bmp.recycle()
            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        }
    }

    suspend fun compressUriToBase64Jpeg(
        context: Context,
        uri: Uri,
        maxDimension: Int = 1080,
        maxBytes: Int = 550_000
    ): Result<Triple<String, Int, Int>> = withContext(Dispatchers.IO) {
        runCatching {
            val rawBytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: error("Could not read selected image")
            val decoded = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size)
                ?: error("Unsupported image format")
            val scale = minOf(1f, maxDimension.toFloat() / maxOf(decoded.width, decoded.height))
            val targetW = (decoded.width * scale).toInt().coerceAtLeast(1)
            val targetH = (decoded.height * scale).toInt().coerceAtLeast(1)
            val scaled = if (scale < 1f) {
                Bitmap.createScaledBitmap(decoded, targetW, targetH, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } else decoded

            var quality = 85
            var jpegBytes: ByteArray
            do {
                val baos = ByteArrayOutputStream()
                scaled.compress(Bitmap.CompressFormat.JPEG, quality, baos)
                jpegBytes = baos.toByteArray()
                quality -= 10
            } while (jpegBytes.size > maxBytes && quality >= 35)

            scaled.recycle()
            val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP)
            Triple(dataUrl, targetW, targetH)
        }
    }

    fun launchShareIntent(context: Context, uri: Uri, mimeType: String, chooserTitle: String) {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, chooserTitle))
    }

    private fun stripBase64Media(text: String): String =
        text.replace(Regex("""data:[a-zA-Z0-9/+.-]+;base64,[A-Za-z0-9+/=]+"""), "[media omitted]")

    private fun docxParagraph(text: String, bold: Boolean = false): String {
        val escaped = text
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
        val rPr = if (bold) "<w:rPr><w:b/></w:rPr>" else ""
        return "<w:p><w:r>$rPr<w:t xml:space=\"preserve\">$escaped</w:t></w:r></w:p>"
    }

    private fun wrapText(text: String, paint: Paint, maxWidth: Float): List<String> {
        val out = mutableListOf<String>()
        for (paragraph in text.lines()) {
            if (paragraph.isEmpty()) {
                out += ""
                continue
            }
            val words = paragraph.split(" ")
            val current = StringBuilder()
            for (word in words) {
                val candidate = if (current.isEmpty()) word else "$current $word"
                if (paint.measureText(candidate) <= maxWidth) {
                    current.clear()
                    current.append(candidate)
                } else {
                    if (current.isNotEmpty()) out += current.toString()
                    current.clear()
                    current.append(word)
                }
            }
            if (current.isNotEmpty()) out += current.toString()
        }
        return out
    }
}

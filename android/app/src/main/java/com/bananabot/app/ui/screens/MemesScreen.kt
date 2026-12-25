package com.bananabot.app.ui.screens

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.media.PlaybackParams
import android.net.Uri
import android.view.Surface
import android.view.TextureView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.SnippetTopic
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.ui.components.BananaAvatarView
import com.bananabot.app.ui.components.Base64ImageView
import com.bananabot.app.ui.components.PostAsPersonaPicker
import com.bananabot.app.ui.components.WildcardQuizCard
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import com.bananabot.app.util.ChatExportUtils
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

@Composable
fun MemesScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val context = LocalContext.current
    val myUid = state.authUser?.uid.orEmpty()
    val isAdmin = state.authUser?.isAdmin == true
    val quizPassed = state.privateAccount?.quizPassed == true
    val profileReady = state.publicProfile != null

    var filterKind by remember { mutableStateOf("all") } // all | images | snideos
    var caption by remember { mutableStateOf("") }
    var imageDataUrl by remember { mutableStateOf<String?>(null) }
    var videoUriString by remember { mutableStateOf<String?>(null) }
    var videoDurationSec by remember { mutableStateOf<Double?>(null) }
    var markAsDemo by remember { mutableStateOf(false) }
    var dropError by remember { mutableStateOf<String?>(null) }
    var selectedPersona by remember { mutableStateOf<HousePersonaDoc?>(null) }
    var showPersonaBadge by remember { mutableStateOf(true) }
    var personaBadgeLabel by remember { mutableStateOf("Zine Crew") }

    var freezeBitmap by remember { mutableStateOf<Bitmap?>(null) }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            videoUriString = null
            vm.compressImageUri(uri) { res ->
                res.onSuccess { (dataUrl, _, _) -> imageDataUrl = dataUrl }
                    .onFailure { err -> dropError = err.message }
            }
        }
    }
    val videoPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            imageDataUrl = null
            videoUriString = uri.toString()
            val retriever = MediaMetadataRetriever()
            runCatching {
                retriever.setDataSource(context, uri)
                val durMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                videoDurationSec = durMs / 1000.0
            }
            retriever.release()
        }
    }

    val blockedSet = remember(state.blockedUsers) { state.blockedUsers.map { it.blockedUid }.toSet() }
    val allMemes = remember(state.snippets, blockedSet, isAdmin) {
        state.snippets.filter { s ->
            s.kind == "meme" && (s.status == "active" || isAdmin) && s.authorId !in blockedSet
        }
    }
    val filtered = remember(allMemes, filterKind) {
        when (filterKind) {
            "images" -> allMemes.filter { !it.imageDataUrl.isNullOrBlank() && it.videoDataUrl.isNullOrBlank() }
            "snideos" -> allMemes.filter { !it.videoDataUrl.isNullOrBlank() }
            else -> allMemes
        }
    }
    val spotlight = remember(allMemes) {
        allMemes.maxByOrNull { it.likeCount + it.stampBananaCount + it.stampFireCount + it.stampMindblownCount }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "meme_hero") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.accentYellow, shadowOffset = 4.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ZineTagPill("MEME ZONE & SNIDEOS", bgColor = p.bgCream)
                    ZineSecondaryButton("← Snippets", onClick = { vm.navigateTo(PageId.SNIPPETS) })
                }
                Text("Drop memes, watch Snideos with real audio, or spin Random Peel.", style = MaterialTheme.typography.headlineSmall)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ZineStampButton(
                        text = "🎲 Random Peel",
                        onClick = {
                            val pool = if (filtered.isNotEmpty()) filtered else allMemes
                            if (pool.isNotEmpty()) {
                                vm.setChillModeOpen(true, pool.random().id)
                            } else {
                                vm.showToast("Drop a meme first to spin Random Peel!", "dark")
                            }
                        },
                        isPrimary = false,
                        bgColor = p.bgCream,
                        modifier = Modifier.weight(1f)
                    )
                    ZineStampButton(
                        text = "😎 Chill Mode (${allMemes.size})",
                        onClick = {
                            if (allMemes.isNotEmpty()) vm.setChillModeOpen(true, allMemes.first().id)
                            else vm.showToast("No memes yet!", "dark")
                        },
                        isPrimary = false,
                        bgColor = p.inkCharcoal,
                        contentColor = p.accentYellow,
                        modifier = Modifier.weight(1.2f)
                    )
                }
            }
        }

        if (spotlight != null) {
            item(key = "peel_spotlight") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 2.dp)
                        .clickable { vm.setChillModeOpen(true, spotlight.id) }
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    ZineTagPill("🏆 PEEL OF THE MOMENT", bgColor = p.accentYellow)
                    Text(
                        "@${spotlight.displayAuthorHandle ?: spotlight.authorUsername}: ${spotlight.content.ifBlank { "Snideo / Meme drop" }}",
                        style = MaterialTheme.typography.titleSmall
                    )
                }
            }
        }

        if (!quizPassed) {
            item(key = "meme_quiz") { WildcardQuizCard(onPassed = { vm.passWildcardQuiz() }) }
        } else if (!profileReady) {
            item(key = "meme_profile_gate") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Finish your @username profile to drop Memes & Snideos!", style = MaterialTheme.typography.titleMedium)
                    ZineStampButton("Set Up Profile →", onClick = { vm.navigateTo(PageId.PROFILE) })
                }
            }
        } else {
            item(key = "drop_meme_composer") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("DROP A MEME OR SNIDEO", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                    if (isAdmin) {
                        PostAsPersonaPicker(
                            personas = state.housePersonas,
                            selectedPersona = selectedPersona,
                            showBadge = showPersonaBadge,
                            badgeLabel = personaBadgeLabel,
                            adminName = state.publicProfile?.displayName ?: "Admin",
                            onSelectPersona = { selectedPersona = it },
                            onChangeShowBadge = { showPersonaBadge = it },
                            onChangeBadgeLabel = { personaBadgeLabel = it }
                        )
                    }
                    OutlinedTextField(
                        value = caption,
                        onValueChange = { caption = it.take(280); dropError = null },
                        placeholder = { Text("Caption (max 280 chars)...") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    imageDataUrl?.let { img ->
                        Base64ImageView(
                            dataUrl = img,
                            contentDescription = "Meme preview",
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                    }
                    videoUriString?.let { vUri ->
                        ZineTagPill("🎬 Snideo attached (${videoDurationSec?.roundToInt() ?: 0}s)", bgColor = p.accentYellow)
                    }
                    if (isAdmin) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = markAsDemo, onCheckedChange = { markAsDemo = it })
                            Text("Mark as Demo Seed", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    dropError?.let { Text(it, color = p.crisisRed, style = MaterialTheme.typography.labelSmall) }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineSecondaryButton("🖼️ Photo", onClick = { imagePicker.launch("image/*") }, modifier = Modifier.weight(1f))
                        ZineSecondaryButton("🎬 Snideo", onClick = { videoPicker.launch("video/*") }, modifier = Modifier.weight(1f))
                        ZineStampButton("Drop!", onClick = {
                            vm.publishSnippetOrMeme(
                                kind = "meme",
                                content = caption,
                                topic = SnippetTopic.FUNNY,
                                persona = if (isAdmin) selectedPersona else null,
                                showPersonaBadge = showPersonaBadge,
                                personaBadgeLabel = personaBadgeLabel,
                                imageDataUrl = imageDataUrl,
                                imageAlt = caption.ifBlank { "Meme" },
                                videoDataUrl = videoUriString,
                                videoMimeType = if (videoUriString != null) "video/mp4" else null,
                                videoDurationSec = videoDurationSec,
                                videoBytes = null,
                                markAsDemo = markAsDemo
                            ) { res ->
                                res.onSuccess {
                                    caption = ""
                                    imageDataUrl = null
                                    videoUriString = null
                                    dropError = null
                                }.onFailure { dropError = it.message }
                            }
                        }, modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        // Filter Chips
        item(key = "meme_filters") {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All (${allMemes.size})", "images" to "Images", "snideos" to "Snideos").forEach { (id, label) ->
                    val sel = filterKind == id
                    Surface(
                        onClick = { filterKind = id },
                        shape = RoundedCornerShape(8.dp),
                        color = if (sel) p.accentYellow else p.surfaceCard,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 40.dp)
                            .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Text(label, style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                    }
                }
            }
        }

        items(filtered, key = { it.id }) { m ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BananaAvatarView(
                            avatarVariant = m.displayAuthorAvatar ?: "classic",
                            accentHex = m.displayAuthorColor,
                            size = 34.dp
                        )
                        Column {
                            Text(m.displayAuthorName ?: m.authorDisplayName, style = MaterialTheme.typography.titleSmall)
                            Text("@${m.displayAuthorHandle ?: m.authorUsername}", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (m.isDemo) ZineTagPill("DEMO", bgColor = p.surfaceMuted)
                        IconButton(onClick = { vm.setChillModeOpen(true, m.id) }, modifier = Modifier.size(34.dp)) {
                            Icon(Icons.Default.Fullscreen, contentDescription = "Open Chill Mode")
                        }
                    }
                }

                if (m.content.isNotBlank()) Text(m.content, style = MaterialTheme.typography.bodyLarge)

                m.imageDataUrl?.let { img ->
                    Base64ImageView(
                        dataUrl = img,
                        contentDescription = m.imageAlt ?: "Meme image",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(220.dp)
                            .clip(RoundedCornerShape(8.dp))
                    )
                }

                m.videoDataUrl?.let { vUrl ->
                    SnideoPlayerCard(
                        videoUrl = vUrl,
                        onPlayStateChange = { playing -> vm.sfx.videoOrPrankAudioPlaying = playing },
                        onFreezeFrame = { bmp -> freezeBitmap = bmp }
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        Triple("like", "❤️", m.likeCount),
                        Triple("banana", "🍌", m.stampBananaCount),
                        Triple("fire", "🔥", m.stampFireCount),
                        Triple("mindblown", "🤯", m.stampMindblownCount)
                    ).forEach { (type, emoji, cnt) ->
                        Surface(
                            onClick = { vm.toggleSnippetReaction(m.id, type) },
                            shape = RoundedCornerShape(6.dp),
                            color = p.surfaceCard,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                        ) {
                            Text("$emoji $cnt", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                        }
                    }
                    if (m.authorId == myUid || isAdmin) {
                        ZineSecondaryButton("Delete", onClick = { vm.deleteSnippet(m.id) })
                    }
                }
            }
        }
    }

    freezeBitmap?.let { bmp ->
        SnideoFreezeFrameModal(
            bitmap = bmp,
            onDismiss = { freezeBitmap = null }
        )
    }

    if (state.chillModeOpen) {
        MemeChillViewerModal(
            memes = allMemes,
            startId = state.chillStartSnippetId,
            comments = state.comments,
            onReact = { id, type -> vm.toggleSnippetReaction(id, type) },
            onAddComment = { id, text -> vm.addComment(id, text) },
            onViewed = {
                vm.recordZineStat(chillViewed = 1)
                if (state.zineStats.chillViewed + 1 >= 5) vm.unlockBadge(ZineBadgeId.CHILL_MARATHONER)
            },
            onClose = { vm.setChillModeOpen(false) }
        )
    }
}

@Composable
fun SnideoPlayerCard(
    videoUrl: String,
    onPlayStateChange: (Boolean) -> Unit,
    onFreezeFrame: (Bitmap) -> Unit
) {
    val p = ZineTheme.palette
    val context = LocalContext.current
    var mediaPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var textureViewRef by remember { mutableStateOf<TextureView?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    var isMuted by remember { mutableStateOf(false) }
    var speed by remember { mutableFloatStateOf(1.0f) }
    var durationMs by remember { mutableIntStateOf(1) }
    var posMs by remember { mutableIntStateOf(0) }
    var aspect by remember { mutableFloatStateOf(16f / 9f) }

    LaunchedEffect(isPlaying, mediaPlayer) {
        while (isPlaying && mediaPlayer != null) {
            runCatching { posMs = mediaPlayer?.currentPosition ?: posMs }
            delay(250L)
        }
    }

    DisposableEffect(videoUrl) {
        onDispose {
            onPlayStateChange(false)
            runCatching {
                mediaPlayer?.stop()
                mediaPlayer?.release()
            }
            mediaPlayer = null
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.inkCharcoal, shadowOffset = 2.dp)
            .padding(8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(aspect.coerceIn(0.55f, 1.9f))
                .clip(RoundedCornerShape(8.dp))
                .background(Color.Black)
        ) {
            AndroidView(
                factory = { ctx ->
                    TextureView(ctx).also { tv ->
                        textureViewRef = tv
                        tv.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
                            override fun onSurfaceTextureAvailable(st: android.graphics.SurfaceTexture, w: Int, h: Int) {
                                runCatching {
                                    val mp = MediaPlayer().apply {
                                        setDataSource(ctx, Uri.parse(videoUrl))
                                        setSurface(Surface(st))
                                        isLooping = true
                                        setOnPreparedListener { ready ->
                                            durationMs = ready.duration.coerceAtLeast(1)
                                            val vw = ready.videoWidth
                                            val vh = ready.videoHeight
                                            if (vw > 0 && vh > 0) aspect = vw.toFloat() / vh.toFloat()
                                        }
                                        prepareAsync()
                                    }
                                    mediaPlayer = mp
                                }
                            }
                            override fun onSurfaceTextureSizeChanged(st: android.graphics.SurfaceTexture, w: Int, h: Int) {}
                            override fun onSurfaceTextureDestroyed(st: android.graphics.SurfaceTexture): Boolean = true
                            override fun onSurfaceTextureUpdated(st: android.graphics.SurfaceTexture) {}
                        }
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        Slider(
            value = posMs.toFloat().coerceIn(0f, durationMs.toFloat()),
            onValueChange = { v ->
                posMs = v.toInt()
                runCatching { mediaPlayer?.seekTo(posMs) }
            },
            valueRange = 0f..durationMs.toFloat().coerceAtLeast(1f)
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                IconButton(onClick = {
                    val mp = mediaPlayer ?: return@IconButton
                    runCatching {
                        if (mp.isPlaying) {
                            mp.pause()
                            isPlaying = false
                            onPlayStateChange(false)
                        } else {
                            mp.start()
                            isPlaying = true
                            onPlayStateChange(true)
                        }
                    }
                }) {
                    Icon(
                        if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                        contentDescription = "Play or pause Snideo",
                        tint = p.accentYellow
                    )
                }
                IconButton(onClick = {
                    isMuted = !isMuted
                    val v = if (isMuted) 0f else 1f
                    runCatching { mediaPlayer?.setVolume(v, v) }
                }) {
                    Icon(
                        if (isMuted) Icons.Default.VolumeOff else Icons.Default.VolumeUp,
                        contentDescription = "Toggle audio",
                        tint = p.bgCream
                    )
                }
                Surface(
                    onClick = {
                        val speeds = listOf(0.5f, 1.0f, 1.5f, 2.0f)
                        speed = speeds[(speeds.indexOf(speed) + 1) % speeds.size]
                        runCatching {
                            mediaPlayer?.playbackParams = (mediaPlayer?.playbackParams ?: PlaybackParams()).setSpeed(speed)
                        }
                    },
                    shape = RoundedCornerShape(6.dp),
                    color = p.accentYellow
                ) {
                    Text("${speed}x", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp))
                }
            }

            Surface(
                onClick = {
                    val frame = textureViewRef?.bitmap
                    if (frame != null) onFreezeFrame(frame)
                },
                shape = RoundedCornerShape(6.dp),
                color = p.accentYellowSoft
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(14.dp), tint = p.inkCharcoal)
                    Text("Freeze Frame", style = MaterialTheme.typography.labelSmall, color = p.inkCharcoal)
                }
            }
        }
    }
}

@Composable
fun SnideoFreezeFrameModal(
    bitmap: Bitmap,
    onDismiss: () -> Unit
) {
    val p = ZineTheme.palette
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var caption by remember { mutableStateOf("Caught in 4K") }
    var sticker by remember { mutableStateOf("🍌") }
    var exporting by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowOffset = 5.dp)
                .padding(16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                ZineTagPill("📸 SNIDEO FREEZE-FRAME POLAROID", bgColor = p.accentYellow)
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close")
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = Color.White, shadowOffset = 2.dp)
                    .padding(10.dp)
            ) {
                Column {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = "Captured frame",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(190.dp)
                            .clip(RoundedCornerShape(6.dp))
                    )
                    Spacer(Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(caption.ifBlank { "Snideo Polaroid" }, style = MaterialTheme.typography.titleMedium)
                        Text(sticker, fontSize = 22.sp)
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("🍌", "🔥", "🤯", "😂", "💀").forEach { em ->
                    Surface(
                        onClick = { sticker = em },
                        shape = RoundedCornerShape(8.dp),
                        color = if (sticker == em) p.accentYellow else p.surfaceCard,
                        modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Text(em, fontSize = 18.sp, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp))
                    }
                }
            }
            OutlinedTextField(
                value = caption,
                onValueChange = { caption = it.take(38) },
                label = { Text("Polaroid Caption") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            ZineStampButton(
                text = if (exporting) "Rendering PNG..." else "Share / Save Polaroid PNG",
                enabled = !exporting,
                onClick = {
                    exporting = true
                    scope.launch {
                        val res = ChatExportUtils.renderPolaroidPng(context, bitmap, caption, sticker)
                        exporting = false
                        res.onSuccess { uri ->
                            ChatExportUtils.launchShareIntent(context, uri, "image/png", "Share Snideo Polaroid")
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
fun MemeChillViewerModal(
    memes: List<SnippetDoc>,
    startId: String?,
    comments: List<com.bananabot.app.data.model.SnippetCommentDoc>,
    onReact: (String, String) -> Unit,
    onAddComment: (String, String) -> Unit,
    onViewed: () -> Unit,
    onClose: () -> Unit
) {
    val p = ZineTheme.palette
    var blindRateMode by remember { mutableStateOf(false) }
    val blindScores = remember { mutableStateMapOf<String, Int>() }
    var channel by remember { mutableStateOf("all") } // all | images | snideos | trending
    val pool = remember(memes, channel) {
        when (channel) {
            "images" -> memes.filter { !it.imageDataUrl.isNullOrBlank() && it.videoDataUrl.isNullOrBlank() }
            "snideos" -> memes.filter { !it.videoDataUrl.isNullOrBlank() }
            "trending" -> memes.sortedByDescending { it.likeCount + it.stampBananaCount }
            else -> memes
        }.ifEmpty { memes }
    }
    var idx by remember(startId, pool.size) {
        val found = startId?.let { id -> pool.indexOfFirst { it.id == id } } ?: 0
        mutableIntStateOf(found.coerceAtLeast(0))
    }
    var replyText by remember { mutableStateOf("") }

    LaunchedEffect(idx) { onViewed() }

    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        val current = pool.getOrNull(idx % pool.size.coerceAtLeast(1))
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(p.inkCharcoal)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ZineTagPill("CHILL MODE · ${idx + 1}/${pool.size}", bgColor = p.accentYellow)
                    Surface(
                        onClick = { blindRateMode = !blindRateMode },
                        shape = RoundedCornerShape(6.dp),
                        color = if (blindRateMode) p.accentYellow else p.surfaceCard
                    ) {
                        Text(if (blindRateMode) "🏆 Blind Rate ON" else "Blind Rate Sprint", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                    }
                }
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.Close, contentDescription = "Exit Chill Mode", tint = p.bgCream)
                }
            }

            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("all" to "All", "images" to "Images", "snideos" to "Snideos", "trending" to "Trending").forEach { (id, label) ->
                    Surface(
                        onClick = { channel = id; idx = 0 },
                        shape = RoundedCornerShape(8.dp),
                        color = if (channel == id) p.accentYellow else p.surfaceCard
                    ) {
                        Text(label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp))
                    }
                }
            }

            if (current != null) {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 4.dp)
                        .padding(14.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (!blindRateMode) {
                        Text("@${current.displayAuthorHandle ?: current.authorUsername}", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                    } else {
                        ZineTagPill("BLIND SPRINT · AUTHOR HIDDEN", bgColor = p.accentYellowSoft)
                    }

                    if (current.content.isNotBlank()) Text(current.content, style = MaterialTheme.typography.headlineSmall)

                    current.imageDataUrl?.let { img ->
                        Base64ImageView(img, current.imageAlt, modifier = Modifier.fillMaxWidth().height(230.dp).clip(RoundedCornerShape(8.dp)))
                    }
                    current.videoDataUrl?.let { vUrl ->
                        SnideoPlayerCard(vUrl, onPlayStateChange = {}, onFreezeFrame = {})
                    }

                    if (blindRateMode) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            (1..5).forEach { stars ->
                                ZineStampButton(
                                    text = "${stars}★",
                                    isPrimary = blindScores[current.id] == stars,
                                    onClick = {
                                        blindScores[current.id] = stars
                                        idx = (idx + 1) % pool.size
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                        if (blindScores.isNotEmpty()) {
                            val top3 = blindScores.entries.sortedByDescending { it.value }.take(3)
                            Text("🥇 Live Podium: ${top3.joinToString { "${it.key.take(6)}=${it.value}★" }}", style = MaterialTheme.typography.labelSmall)
                        }
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            ZineSecondaryButton("❤️ ${current.likeCount}", onClick = { onReact(current.id, "like") })
                            ZineSecondaryButton("🍌 ${current.stampBananaCount}", onClick = { onReact(current.id, "banana") })
                            ZineSecondaryButton("🔥 ${current.stampFireCount}", onClick = { onReact(current.id, "fire") })
                        }
                        val snipComments = comments.filter { it.snippetId == current.id }
                        snipComments.forEach { c ->
                            Text("@${c.authorUsername}: ${c.content}", style = MaterialTheme.typography.bodySmall)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = replyText,
                                onValueChange = { replyText = it.take(220) },
                                placeholder = { Text("Add a reply...") },
                                singleLine = true,
                                modifier = Modifier.weight(1f)
                            )
                            ZineStampButton("Send") {
                                if (replyText.isNotBlank()) {
                                    onAddComment(current.id, replyText)
                                    replyText = ""
                                }
                            }
                        }
                    }
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ZineStampButton("← Prev", onClick = { idx = (idx - 1 + pool.size) % pool.size.coerceAtLeast(1) }, isPrimary = false, bgColor = p.surfaceCard, modifier = Modifier.weight(1f))
                ZineStampButton("Next Drop →", onClick = { idx = (idx + 1) % pool.size.coerceAtLeast(1) }, modifier = Modifier.weight(1.3f))
            }
        }
    }
}

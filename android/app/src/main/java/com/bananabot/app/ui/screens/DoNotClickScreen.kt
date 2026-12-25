package com.bananabot.app.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.R
import com.bananabot.app.data.audio.SfxId
import com.bananabot.app.data.model.MissionEvent
import com.bananabot.app.data.model.MissionRecap
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.ui.components.ThinkingSticker
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import com.bananabot.app.util.ChatExportUtils
import kotlinx.coroutines.launch

enum class PrankStage {
    IDLE, WARNING1, WARNING2, PLAYING, EXPLODING, AFTERMATH,
    NUKING, NUKE_AFTERMATH, CALLING_RINGING, CALLING_DEXTER, CALLING_EXPLODING, BADDIE_AFTERMATH
}

@Composable
fun DoNotClickScreen(vm: MainViewModel) {
    val p = ZineTheme.palette
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var stage by remember { mutableStateOf(PrankStage.IDLE) }
    var flashbangVisible by remember { mutableStateOf(false) }
    var recorderOn by remember { mutableStateOf(true) }
    var missionStartMs by remember { mutableStateOf(0L) }
    val events = remember { mutableStateListOf<MissionEvent>() }
    var renderingPng by remember { mutableStateOf(false) }

    fun logEvent(label: String, icon: String) {
        if (!recorderOn) return
        if (missionStartMs == 0L) missionStartMs = System.currentTimeMillis()
        val off = (System.currentTimeMillis() - missionStartMs) / 1000.0
        events += MissionEvent(offsetSec = off, label = label, icon = icon)
    }

    DisposableEffect(Unit) {
        onDispose { vm.sfx.stopPrankClip() }
    }

    fun buildCurrentRecap(): MissionRecap {
        val now = System.currentTimeMillis()
        val dur = if (missionStartMs > 0L) (now - missionStartMs) / 1000.0 else 0.0
        val nuked = events.any { it.label.contains("China", true) || it.label.contains("Nuke", true) }
        val china = stage == PrankStage.BADDIE_AFTERMATH || events.any { it.label.contains("Dexter", true) }
        return MissionRecap(
            startedAt = missionStartMs,
            endedAt = now,
            durationSec = dur,
            maxStageLabel = when {
                china -> "Certified Baddie Bad Boy"
                nuked -> "DoNotClick Overlord"
                else -> "Button Whisperer"
            },
            outcomeTitle = if (china) "Answered China & Heard Dexter Morgan" else "Survived the Temptation",
            triggeredNuke = nuked,
            triggeredChina = china,
            score = (events.size * 125) + if (china) 500 else 0,
            events = events.toList()
        )
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    ZineTagPill("🔴 CLASSIFIED TOY · DO NOT CLICK", bgColor = p.accentYellow)
                    Text("Mission Recorder (${events.size} events)", style = MaterialTheme.typography.titleSmall)
                }
                Switch(checked = recorderOn, onCheckedChange = { recorderOn = it })
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(
                        bgColor = if (stage == PrankStage.BADDIE_AFTERMATH) p.inkCharcoal else p.bgCream,
                        shadowColor = p.crisisRed,
                        shadowOffset = 5.dp
                    )
                    .padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                ThinkingSticker(size = 86.dp, bob = stage != PrankStage.IDLE)

                when (stage) {
                    PrankStage.IDLE -> {
                        Text("I explicitly told you NOT to open this page.", style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
                        Text("Turn back right now. This big shiny red button does nothing good.", style = MaterialTheme.typography.bodyMedium, color = p.mutedBrown, textAlign = TextAlign.Center)
                        ZineStampButton(
                            text = "🔴 DO NOT CLICK ME",
                            onClick = {
                                missionStartMs = System.currentTimeMillis()
                                events.clear()
                                logEvent("Pressed forbidden button despite instructions", "🔴")
                                vm.sfx.playSfx(SfxId.FINGER_SNAP)
                                vm.triggerHaptic(20)
                                vm.unlockBadge(ZineBadgeId.DO_NOT_PRESS)
                                stage = PrankStage.WARNING1
                            },
                            bgColor = p.crisisRed,
                            contentColor = Color.White,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    PrankStage.WARNING1 -> {
                        Text("WAIT. Are you seriously touching it again?", style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
                        Text("Orphanage alarm safety pin is trembling right now.", style = MaterialTheme.typography.bodySmall)
                        ZineStampButton(
                            text = "Press Anyway (Stage 2)",
                            onClick = {
                                logEvent("Ignored Warning #1", "⚠️")
                                vm.sfx.playSfx(SfxId.FINGER_SNAP)
                                stage = PrankStage.WARNING2
                            },
                            bgColor = p.crisisRed,
                            contentColor = Color.White,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    PrankStage.WARNING2 -> {
                        Text("FINAL WARNING BRUH.", style = MaterialTheme.typography.headlineMedium, color = p.crisisRed)
                        Text("Turn down your phone volume OR face consequences.", style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
                        ZineStampButton(
                            text = "UNLEASH CHAOS",
                            onClick = {
                                logEvent("Pulled Stage 3 pin", "🚨")
                                vm.triggerHaptic(45)
                                stage = PrankStage.PLAYING
                                vm.sfx.playPrankClip(R.raw.prank_dont_click) {
                                    stage = PrankStage.EXPLODING
                                    flashbangVisible = true
                                    vm.triggerHaptic(90)
                                    logEvent("Flashbang detonated!", "💥")
                                    vm.sfx.playPrankClip(R.raw.prank_flashbang) {
                                        flashbangVisible = false
                                        stage = PrankStage.AFTERMATH
                                    }
                                }
                            },
                            bgColor = p.crisisRed,
                            contentColor = Color.White,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    PrankStage.PLAYING -> {
                        Text("🚨 DO NOT CLICK AUDIO ENGAGED...", style = MaterialTheme.typography.headlineSmall, color = p.crisisRed)
                        Text("Brace yourself...", style = MaterialTheme.typography.bodySmall)
                    }
                    PrankStage.EXPLODING -> {
                        Text("💥 GAH DAYUM FLASHBANG!", style = MaterialTheme.typography.displaySmall, color = p.crisisRed)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("🍌", "💥", "⚡", "😵").forEach { Text(it, fontSize = 28.sp) }
                        }
                    }
                    PrankStage.AFTERMATH -> {
                        Text("You survived Flashbang 1.", style = MaterialTheme.typography.headlineMedium)
                        Text("Wait... why is there another button?! DO NOT NUKE CHINA.", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        ZineStampButton(
                            text = "🚀 NUKE CHINA (BAD IDEA)",
                            onClick = {
                                logEvent("Pressed Secret Nuke Button", "🚀")
                                flashbangVisible = true
                                stage = PrankStage.NUKING
                                vm.triggerHaptic(90)
                                vm.sfx.playSfx(SfxId.LEGO_DIE)
                                vm.sfx.playPrankClip(R.raw.prank_capcut_explosion) {
                                    flashbangVisible = false
                                    stage = PrankStage.NUKE_AFTERMATH
                                }
                            },
                            bgColor = Color(0xFF9B2C16),
                            contentColor = Color.White,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    PrankStage.NUKING -> {
                        Text("☄️ CAPCUT ORBITAL BLAST INCOMING...", style = MaterialTheme.typography.headlineSmall, color = p.crisisRed)
                    }
                    PrankStage.NUKE_AFTERMATH -> {
                        Text("Uh oh... Beijing is calling you back.", style = MaterialTheme.typography.headlineMedium)
                        ZineStampButton(
                            text = "📞 ANSWER CALLING CHINA",
                            onClick = {
                                logEvent("Started Calling China", "📞")
                                stage = PrankStage.CALLING_RINGING
                                vm.sfx.playPrankClip(R.raw.prank_phone_linging) {
                                    logEvent("Dexter Morgan answered the phone!", "🩸")
                                    stage = PrankStage.CALLING_DEXTER
                                    vm.sfx.playPrankClip(R.raw.prank_dexter_morgan) {
                                        flashbangVisible = true
                                        stage = PrankStage.CALLING_EXPLODING
                                        vm.triggerHaptic(95)
                                        vm.sfx.playPrankClip(R.raw.prank_capcut_explosion) {
                                            flashbangVisible = false
                                            vm.unlockBadge(ZineBadgeId.BADDIE_BAD_BOY)
                                            logEvent("Unlocked Baddie Bad Boy badge!", "😈")
                                            stage = PrankStage.BADDIE_AFTERMATH
                                        }
                                    }
                                }
                            },
                            bgColor = p.accentYellow,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    PrankStage.CALLING_RINGING -> {
                        Text("📞 YO PHONE LINGING...", style = MaterialTheme.typography.headlineSmall)
                        Text("Calling China...", style = MaterialTheme.typography.bodySmall)
                    }
                    PrankStage.CALLING_DEXTER -> {
                        Image(
                            painter = painterResource(id = R.drawable.dexter_avatar),
                            contentDescription = "Dexter Morgan",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(120.dp)
                                .clip(CircleShape)
                                .border(3.dp, p.crisisRed, CircleShape)
                        )
                        Text("\"Hello, Dexter Morgan.\"", style = MaterialTheme.typography.headlineSmall, color = p.crisisRed)
                    }
                    PrankStage.CALLING_EXPLODING -> {
                        Text("💥 CALL DISCONNECTED VIA EXPLOSION!", style = MaterialTheme.typography.headlineSmall, color = p.crisisRed)
                    }
                    PrankStage.BADDIE_AFTERMATH -> {
                        Text("😈 YOU ARE OFFICIALLY A BADDIE BAD BOY", style = MaterialTheme.typography.headlineSmall, color = p.accentYellow, textAlign = TextAlign.Center)
                        Text("Achievement unlocked: Answered China & survived Dexter Morgan.", color = p.bgCream, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
                        ZineStampButton(
                            text = "Reset Prank Flow",
                            onClick = { stage = PrankStage.IDLE },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                if (stage != PrankStage.IDLE && stage != PrankStage.BADDIE_AFTERMATH) {
                    ZineSecondaryButton("Abort / Reset", onClick = {
                        vm.sfx.stopPrankClip()
                        flashbangVisible = false
                        stage = PrankStage.IDLE
                    })
                }
            }

            if (events.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("MISSION RECAP TIMELINE", style = MaterialTheme.typography.titleSmall)
                    events.forEach { ev ->
                        Text("${"%.1f".format(ev.offsetSec)}s · ${ev.icon} ${ev.label}", style = MaterialTheme.typography.bodySmall)
                    }
                    ZineStampButton(
                        text = if (renderingPng) "Rendering Recap PNG..." else "📤 Send Mission Recap to Friends (PNG)",
                        enabled = !renderingPng,
                        onClick = {
                            renderingPng = true
                            val recap = buildCurrentRecap()
                            scope.launch {
                                val res = ChatExportUtils.renderMissionRecapPng(context, recap)
                                renderingPng = false
                                res.onSuccess { uri ->
                                    ChatExportUtils.launchShareIntent(context, uri, "image/png", "Share Do Not Click Recap")
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        if (flashbangVisible) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.White.copy(alpha = 0.88f))
            )
        }
    }
}

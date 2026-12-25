package com.bananabot.app.ui.components

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.bananabot.app.R
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.SessionSummary
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.domain.safety.SafetyGuard
import com.bananabot.app.ui.state.ZineToastBanner
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox

@Composable
fun HelplineDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val p = ZineTheme.palette
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = p.bgCream,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Default.Shield, contentDescription = null, tint = p.crisisRed)
                Text("Tele-MANAS Helpline (24/7)", style = MaterialTheme.typography.headlineSmall)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "If you or someone near you is struggling, overwhelmed, or thinking about self-harm, free and confidential support is always one call away.",
                    style = MaterialTheme.typography.bodyMedium
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 2.dp)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text("Tele-MANAS National Helpline (India)", style = MaterialTheme.typography.titleMedium)
                    Text("Short Code: ${SafetyGuard.TELE_MANAS_SHORT}", style = MaterialTheme.typography.headlineSmall)
                    Text("Toll-Free: ${SafetyGuard.TELE_MANAS_TOLL_FREE}", style = MaterialTheme.typography.bodySmall)
                    Text("Free · Confidential · 24/7 · Multilingual", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                }
            }
        },
        confirmButton = {
            ZineStampButton(
                text = "Call ${SafetyGuard.TELE_MANAS_SHORT}",
                onClick = {
                    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${SafetyGuard.TELE_MANAS_SHORT}"))
                    context.startActivity(intent)
                }
            )
        },
        dismissButton = {
            ZineSecondaryButton(text = "Close", onClick = onDismiss)
        }
    )
}

@Composable
fun WelcomeIntroOverlay(
    onComplete: (PageId?) -> Unit
) {
    val p = ZineTheme.palette
    var step by remember { mutableIntStateOf(0) }

    Dialog(
        onDismissRequest = { onComplete(null) },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(p.inkCharcoal.copy(alpha = 0.94f))
                .padding(20.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 6.dp)
                    .padding(22.dp)
                    .verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ZineTagPill("ISSUE 1.7 · STEP ${step + 1} / 4", bgColor = p.accentYellow)
                    Text(
                        text = "Skip",
                        style = MaterialTheme.typography.labelMedium,
                        color = p.mutedBrown,
                        modifier = Modifier
                            .clickable { onComplete(null) }
                            .padding(6.dp)
                    )
                }

                when (step) {
                    0 -> {
                        ThinkingSticker(size = 86.dp, bob = true)
                        Text(
                            text = "It's time...",
                            style = MaterialTheme.typography.displaySmall,
                            color = p.inkCharcoal,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            text = "Welcome to something brewed at 3 AM with questionable coffee amounts and zero corporate stiffness.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = p.mutedBrown,
                            textAlign = TextAlign.Center
                        )
                    }
                    1 -> {
                        BananaMark(modifier = Modifier.size(64.dp))
                        Text(
                            text = "BananaBot 1.7",
                            style = MaterialTheme.typography.displaySmall,
                            color = p.inkCharcoal,
                            textAlign = TextAlign.Center
                        )
                        ZineTagPill("EST. 3 AM · BUILT BY HAND", bgColor = p.accentYellowSoft)
                        Text(
                            text = "Jai baba Dhyey ki! Ask me whatever want bruh — from math & code to chaotic shawarma metaphors.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = p.mutedBrown,
                            textAlign = TextAlign.Center
                        )
                    }
                    2 -> {
                        Text(
                            text = "Not a boring textbook. A Zine.",
                            style = MaterialTheme.typography.headlineMedium,
                            color = p.inkCharcoal,
                            textAlign = TextAlign.Center
                        )
                        val highlights = listOf(
                            "🧠 Fast, Balanced & Deep Modes" to "Switch reasoning depth inline + Gemini fallback safety net.",
                            "🐒 Monkey Terms & Flavours" to "Rewrite dense jargon into plain snack analogies anytime.",
                            "😂 Memes, Snideos & Pop Quiz" to "Community clips, Freeze-Frame polaroids, Chill Mode & badges."
                        )
                        highlights.forEach { (title, desc) ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                                    .padding(12.dp)
                            ) {
                                Text(title, style = MaterialTheme.typography.titleMedium)
                                Text(desc, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                            }
                        }
                    }
                    else -> {
                        ThinkingSticker(size = 76.dp, bob = true)
                        Text(
                            text = "A note from the developer",
                            style = MaterialTheme.typography.headlineMedium,
                            color = p.inkCharcoal,
                            textAlign = TextAlign.Center
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                "\"I built BananaBot so talking to AI feels like hanging out with a funny, unreasonably smart friend—and Tele-MANAS (14416) is always hard-coded in case anyone needs real support.\"",
                                style = MaterialTheme.typography.bodyMedium
                            )
                            Text(
                                "— Dhyey (Be Habibi, Eat Shwarma)",
                                style = MaterialTheme.typography.labelMedium,
                                color = p.mutedBrown
                            )
                        }
                    }
                }

                Spacer(Modifier.height(4.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (step > 0) {
                        ZineSecondaryButton(
                            text = "Back",
                            onClick = { step -= 1 },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    ZineStampButton(
                        text = if (step < 3) "Next →" else "Let's go!",
                        onClick = {
                            if (step < 3) step += 1 else onComplete(null)
                        },
                        modifier = Modifier.weight(1.4f)
                    )
                }
                if (step == 3) {
                    ZineSecondaryButton(
                        text = "Jump straight to Chat →",
                        onClick = { onComplete(PageId.CHAT) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }
}

@Composable
fun IdleWakeUpBanner(
    visible: Boolean,
    lineIndex: Int,
    onDismiss: () -> Unit,
    onRandomPrompt: () -> Unit
) {
    val p = ZineTheme.palette
    val line = ZineCatalogs.WAKEUP_LINES.getOrElse(lineIndex) { ZineCatalogs.WAKEUP_LINES.first() }
    AnimatedVisibility(
        visible = visible,
        enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
        exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp)
                .zineBox(bgColor = p.accentYellow, shadowOffset = 4.dp)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ThinkingSticker(size = 54.dp, bob = true)
                Column(modifier = Modifier.weight(1f)) {
                    Text("IDLE CHECK · 40S ELAPSED", style = MaterialTheme.typography.labelSmall)
                    Text(line, style = MaterialTheme.typography.titleMedium, color = p.inkCharcoal)
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Dismiss wake-up banner")
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ZineStampButton(
                    text = "I'm awake!",
                    onClick = onDismiss,
                    isPrimary = false,
                    bgColor = p.bgCream,
                    modifier = Modifier.weight(1f)
                )
                ZineStampButton(
                    text = "Wake me up w/ prompt",
                    onClick = onRandomPrompt,
                    isPrimary = false,
                    bgColor = p.inkCharcoal,
                    contentColor = p.accentYellow,
                    modifier = Modifier.weight(1.4f)
                )
            }
        }
    }
}

@Composable
fun SurprisePopQuizDialog(
    questionIdx: Int,
    deckPos: Int,
    pickedKey: String?,
    onPick: (String) -> Unit,
    onNext: () -> Unit,
    onClose: () -> Unit
) {
    val p = ZineTheme.palette
    val q = ZineCatalogs.POP_QUESTIONS.getOrElse(questionIdx) { ZineCatalogs.POP_QUESTIONS.first() }
    val total = ZineCatalogs.POP_QUESTIONS.size

    Dialog(onDismissRequest = onClose) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 5.dp)
                .padding(18.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                ZineTagPill("SURPRISE POP QUIZ · $deckPos / $total", bgColor = p.accentYellow)
                IconButton(onClick = onClose, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close pop quiz")
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ThinkingSticker(size = 56.dp, bob = true)
                Text(q.prompt, style = MaterialTheme.typography.headlineSmall, color = p.inkCharcoal)
            }

            q.options.forEach { opt ->
                val isPicked = pickedKey == opt.key
                val isCorrect = opt.key == q.correctKey
                val bg = when {
                    pickedKey == null -> p.surfaceCard
                    isCorrect -> Color(0xFFD6F5DC)
                    isPicked -> Color(0xFFFFD8D8)
                    else -> p.surfaceMuted
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(bg)
                        .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                        .clickable(enabled = pickedKey == null) { onPick(opt.key) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ZineTagPill(opt.key, bgColor = p.accentYellow)
                    Text(opt.label, style = MaterialTheme.typography.bodyMedium, color = p.inkCharcoal, modifier = Modifier.weight(1f))
                    if (pickedKey != null && isCorrect) {
                        Icon(Icons.Default.Check, contentDescription = "Correct", tint = p.mintGreen)
                    }
                }
            }

            if (pickedKey != null) {
                val won = pickedKey == q.correctKey
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = if (won) p.accentYellowSoft else p.surfaceCard, shadowOffset = 2.dp)
                        .padding(12.dp)
                ) {
                    Text(
                        text = if (won) q.winLine else q.missLine,
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineSecondaryButton(text = "Done", onClick = onClose, modifier = Modifier.weight(1f))
                ZineStampButton(text = "Another one →", onClick = onNext, modifier = Modifier.weight(1.4f))
            }
        }
    }
}

@Composable
fun RageClickEasterEggOverlay(
    userName: String,
    isMuted: Boolean,
    onReplaySfx: () -> Unit,
    onToggleMute: () -> Unit,
    onDismiss: () -> Unit
) {
    val p = ZineTheme.palette
    val cleanName = userName.ifBlank { "bro" }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.inkCharcoal, shadowColor = p.accentYellow, shadowOffset = 6.dp)
                .padding(18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ZineTagPill("⚡ RAGE CLICK DETECTED", bgColor = p.accentYellow)
            Image(
                painter = painterResource(id = R.drawable.rage_core_meme),
                contentDescription = "Rage core meme",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(210.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .border(2.dp, p.accentYellow, RoundedCornerShape(10.dp))
            )
            Text(
                text = "$cleanName core.. bro what the hell are you doing/",
                color = p.bgCream,
                style = MaterialTheme.typography.headlineSmall,
                textAlign = TextAlign.Center
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineStampButton(
                    text = "Replay SFX",
                    onClick = onReplaySfx,
                    modifier = Modifier.weight(1f)
                )
                ZineStampButton(
                    text = if (isMuted) "Unmute" else "Mute",
                    onClick = onToggleMute,
                    isPrimary = false,
                    bgColor = p.surfaceCard,
                    modifier = Modifier.weight(1f)
                )
            }
            ZineSecondaryButton(
                text = "Alright I'll chill",
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.bgCream, RoundedCornerShape(10.dp))
            )
        }
    }
}

@Composable
fun ComboAndDoodlesOverlay(
    comboVisible: Boolean,
    comboCount: Int,
    comboReason: String,
    peekVisible: Boolean,
    hydrationVisible: Boolean,
    secretClubVisible: Boolean,
    toasts: List<ZineToastBanner>,
    onPeekTap: () -> Unit,
    onDismissHydration: () -> Unit,
    onDismissSecretClub: () -> Unit,
    modifier: Modifier = Modifier
) {
    val p = ZineTheme.palette

    Box(modifier = modifier.fillMaxSize().padding(12.dp)) {
        // Stack of zine toasts at top
        Column(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            toasts.forEach { toast ->
                val bg = when (toast.tone) {
                    "green" -> Color(0xFFD6F5DC)
                    "dark" -> p.inkCharcoal
                    else -> p.accentYellow
                }
                val fg = if (toast.tone == "dark") p.bgCream else p.inkCharcoal
                Row(
                    modifier = Modifier
                        .zineBox(bgColor = bg, cornerRadius = 10.dp, shadowOffset = 2.dp)
                        .padding(horizontal = 14.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(toast.message, color = fg, style = MaterialTheme.typography.labelMedium)
                }
            }

            if (comboVisible && comboCount >= 2) {
                val overdrive = if (comboCount >= 5) " 🔥 POTASSIUM OVERDRIVE!" else ""
                Row(
                    modifier = Modifier
                        .zineBox(bgColor = p.accentYellow, cornerRadius = 20.dp, shadowOffset = 2.dp)
                        .padding(horizontal = 12.dp, vertical = 5.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("🍌 ${comboCount}x COMBO · $comboReason$overdrive", style = MaterialTheme.typography.labelMedium)
                }
            }
        }

        // Sneaky corner ThinkingSticker peek
        AnimatedVisibility(
            visible = peekVisible,
            enter = slideInVertically(initialOffsetY = { it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { it }) + fadeOut(),
            modifier = Modifier.align(Alignment.BottomEnd).padding(bottom = 72.dp, end = 6.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .zineBox(bgColor = p.accentYellowSoft, cornerRadius = 12.dp, shadowOffset = 2.dp)
                    .clickable { onPeekTap() }
                    .padding(8.dp)
            ) {
                ThinkingSticker(size = 54.dp, bob = true)
                Text("hmm...", style = MaterialTheme.typography.labelSmall)
            }
        }

        // Cozy 18-minute Hydration Reminder
        AnimatedVisibility(
            visible = hydrationVisible,
            modifier = Modifier.align(Alignment.BottomStart).padding(bottom = 72.dp)
        ) {
            Row(
                modifier = Modifier
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("💧", fontSize = 22.sp)
                Column(modifier = Modifier.weight(1f, fill = false)) {
                    Text("Cozy Touch-Grass & Water Check", style = MaterialTheme.typography.titleMedium)
                    Text("18 mins zoomed by! Unclench your jaw & sip water.", style = MaterialTheme.typography.bodySmall)
                }
                ZineStampButton(text = "Sipped", onClick = onDismissHydration)
            }
        }
    }

    if (secretClubVisible) {
        AlertDialog(
            onDismissRequest = onDismissSecretClub,
            containerColor = p.bgCream,
            title = { Text("🤫 Secret BANANA Club Note") },
            text = {
                Text(
                    "You typed the sacred word BANANA! Official club badge unlocked — may your code always compile cleanly on the first run.",
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            confirmButton = {
                ZineStampButton(text = "Respect 🍌", onClick = onDismissSecretClub)
            }
        )
    }
}

@Composable
fun SignOutBananaModal(
    onCancel: () -> Unit,
    onConfirmSignOut: () -> Unit
) {
    val p = ZineTheme.palette
    var step by remember { mutableIntStateOf(1) }
    val checkIdx = remember { (ZineCatalogs.BANANA_CHECKS.indices).random() }
    val q = ZineCatalogs.BANANA_CHECKS[checkIdx]
    var wrongMsg by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onCancel) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowOffset = 5.dp)
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = null)
                    Text(
                        if (step == 1) "WAIT—REALLY LEAVING?" else "BANANA SECURITY CHECK",
                        style = MaterialTheme.typography.labelMedium
                    )
                }
                IconButton(onClick = onCancel, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Cancel")
                }
            }

            if (step == 1) {
                Text("Are you sure you want to sign out of your BananaBot account?", style = MaterialTheme.typography.headlineSmall)
                Text("Your local conversations stay on this device, and you can jump back in anytime.", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ZineSecondaryButton("Stay here", onClick = onCancel, modifier = Modifier.weight(1f))
                    ZineStampButton("Continue sign out", onClick = { step = 2 }, modifier = Modifier.weight(1.3f))
                }
            } else {
                Text(q.prompt, style = MaterialTheme.typography.headlineSmall)
                wrongMsg?.let {
                    Text(it, color = p.crisisRed, style = MaterialTheme.typography.labelMedium)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(q.optionA, q.optionB).forEachIndexed { idx, opt ->
                        ZineStampButton(
                            text = opt,
                            isPrimary = idx == 1,
                            onClick = {
                                if (idx == q.correctIndex) onConfirmSignOut()
                                else wrongMsg = q.wrongFeedback
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun DeleteChatModal(
    session: SessionSummary,
    deleting: Boolean,
    onCancel: () -> Unit,
    onConfirm: () -> Unit
) {
    val p = ZineTheme.palette
    val line = remember(session.id) { ZineCatalogs.DELETE_INTERROGATIONS.random() }
    Dialog(onDismissRequest = { if (!deleting) onCancel() }) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowColor = p.terracotta, shadowOffset = 5.dp)
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ZineTagPill("SUSPICIOUS DELETION CHECK", bgColor = p.accentYellow)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ThinkingSticker(size = 74.dp, bob = true)
                Text("\"$line\"", style = MaterialTheme.typography.headlineSmall)
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                    .padding(12.dp)
            ) {
                Text("FILE MARKED FOR SHREDDING", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                Text(session.title.ifBlank { "Untitled conversation" }, style = MaterialTheme.typography.titleMedium)
                Text("Permanently removes this thread. Zero undo!", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ZineSecondaryButton("Spare the chat", onClick = onCancel, enabled = !deleting, modifier = Modifier.weight(1f))
                ZineStampButton(
                    text = if (deleting) "Shredding..." else "Shred anyway",
                    onClick = onConfirm,
                    enabled = !deleting,
                    bgColor = p.crisisRed,
                    contentColor = Color.White,
                    modifier = Modifier.weight(1.2f)
                )
            }
        }
    }
}

@Composable
fun ExportChatModal(
    statusText: String?,
    onExportPdf: () -> Unit,
    onExportDocx: () -> Unit,
    onDismiss: () -> Unit
) {
    val p = ZineTheme.palette
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowOffset = 5.dp)
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ThinkingSticker(size = 64.dp, bob = statusText != null)
                Column {
                    ZineTagPill("EXPORT TRANSCRIPT", bgColor = p.accentYellow)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = statusText ?: "Download or Share This Chat",
                        style = MaterialTheme.typography.headlineSmall
                    )
                }
            }
            Text(
                "Generates a crisp Zine-styled PDF or an editable Microsoft Word (.docx) file ready to save or share.",
                style = MaterialTheme.typography.bodySmall,
                color = p.mutedBrown
            )
            ZineStampButton(
                text = "📄 Export Zine PDF (.pdf)",
                onClick = onExportPdf,
                enabled = statusText == null,
                modifier = Modifier.fillMaxWidth()
            )
            ZineStampButton(
                text = "📝 Export Word Document (.docx)",
                onClick = onExportDocx,
                enabled = statusText == null,
                isPrimary = false,
                bgColor = p.accentYellowSoft,
                modifier = Modifier.fillMaxWidth()
            )
            ZineSecondaryButton("Cancel", onClick = onDismiss, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
fun FakeDiagnosticsModal(onClose: () -> Unit) {
    val p = ZineTheme.palette
    Dialog(onDismissRequest = onClose) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.inkCharcoal, shadowColor = p.accentYellow, shadowOffset = 5.dp)
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ZineTagPill("🛠️ SECRET ZINE DIAGNOSTICS · 5-TAP UNLOCK", bgColor = p.accentYellow)
            ZineCatalogs.DIAGNOSTICS_ROWS.forEach { (k, v) ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(k, color = p.accentYellow, style = MaterialTheme.typography.labelSmall)
                    Text(v, color = p.bgCream, style = MaterialTheme.typography.labelSmall)
                }
                HorizontalDivider(color = p.mutedBrown.copy(alpha = 0.4f))
            }
            ZineStampButton(text = "Back to Zine", onClick = onClose, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
fun FeatureSpotlightModal(
    index: Int,
    onSelectIndex: (Int) -> Unit,
    onLaunchPrompt: (String) -> Unit,
    onClose: () -> Unit
) {
    val p = ZineTheme.palette
    val items = ZineCatalogs.CAPABILITY_SPOTLIGHT_DATA
    val item = items.getOrElse(index) { items.first() }
    Dialog(onDismissRequest = onClose) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 5.dp)
                .padding(18.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                ZineTagPill("CAPABILITY ${item.index} / 06", bgColor = p.accentYellow)
                IconButton(onClick = onClose, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close spotlight")
                }
            }
            Text(item.title, style = MaterialTheme.typography.headlineMedium, color = p.inkCharcoal)
            Text(item.spotlightTagline, style = MaterialTheme.typography.bodyMedium, color = p.mutedBrown)

            // Feature-specific preview card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                when (index) {
                    0 -> Text("STEP 1: 2x + 6 = 18  →  STEP 2: 2x = 12  →  ✓ Verified x = 6", fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                    1 -> Text("fun fixSum(a: Int, b: Int) = a + b // PATCHED ✓", fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                    2 -> Text("Hindi + English + Hinglish: \"Bhai API matlab waiter jo kitchen se order lata hai!\"", fontSize = 13.sp)
                    3 -> Text("Threads grouped cleanly: Today · Last 7 Days · Older", fontSize = 13.sp)
                    4 -> Text("Tokens flow live: Fast (⚡) · Balanced (🍌) · Deep (🧠)", fontSize = 13.sp)
                    else -> Text("Before: 'Synergize KPIs' → After: 'Let's ship something people actually love.'", fontSize = 13.sp)
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 2.dp)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text("STARTER PROMPT", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                Text("\"${item.starterPrompt}\"", style = MaterialTheme.typography.bodySmall)
            }

            ZineStampButton(
                text = "Try this prompt in Chat →",
                onClick = {
                    onClose()
                    onLaunchPrompt(item.starterPrompt)
                },
                modifier = Modifier.fillMaxWidth()
            )
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ZineSecondaryButton(
                    text = "← Prev",
                    onClick = { onSelectIndex((index - 1 + items.size) % items.size) },
                    modifier = Modifier.weight(1f)
                )
                ZineSecondaryButton(
                    text = "Next →",
                    onClick = { onSelectIndex((index + 1) % items.size) },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
fun BadgesShelfCard(badges: List<String>, streakCount: Int) {
    val p = ZineTheme.palette
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("🏆 ZINE BADGES (${badges.size}/${ZineBadgeId.entries.size})", style = MaterialTheme.typography.titleSmall)
            ZineTagPill("🔥 $streakCount-DAY STREAK", bgColor = p.accentYellow)
        }
        ZineBadgeId.entries.chunked(3).forEach { row ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                row.forEach { badge ->
                    val unlocked = badge.id in badges
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (unlocked) p.accentYellowSoft else p.surfaceMuted)
                            .border(1.5.dp, if (unlocked) p.borderInk else p.mutedBrown.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 6.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(if (unlocked) badge.emoji else "🔒", fontSize = 14.sp)
                        Text(
                            badge.title,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (unlocked) p.inkCharcoal else p.mutedBrown,
                            maxLines = 1
                        )
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

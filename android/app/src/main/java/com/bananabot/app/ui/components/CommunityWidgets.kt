package com.bananabot.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.bananabot.app.data.model.BANANA_AVATAR_OPTIONS
import com.bananabot.app.data.model.HOUSE_PERSONA_BADGE_PRESETS
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.PROFILE_ACCENTS
import com.bananabot.app.data.model.ProfileThemeId
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.data.model.REPORT_REASONS
import com.bananabot.app.data.model.ReportReason
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import java.util.UUID

@Composable
fun WildcardQuizCard(
    onPassed: () -> Unit,
    submitLabel: String = "Check My Answers & Unlock"
) {
    val p = ZineTheme.palette
    val answers = remember { mutableStateMapOf<Int, String>() }
    var missed by remember { mutableStateOf<List<Int>>(emptyList()) }
    var failIdx by remember { mutableIntStateOf(0) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 4.dp)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ThinkingSticker(size = 54.dp, bob = true)
            Column {
                ZineTagPill("BANANAS & AI WILDCARD QUIZ · 5 QUESTIONS", bgColor = p.accentYellow)
                Spacer(Modifier.height(4.dp))
                Text("No invite codes needed — prove you like bananas more than railguns!", style = MaterialTheme.typography.titleMedium)
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 2.dp)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text("IMPORTANT: NOTE FROM THE DEVELOPER HIMSELF", style = MaterialTheme.typography.labelSmall, color = p.terracotta)
            Text(
                "Zero invite codes required forever. Pick the clearly fruity/helpful choice on all 5 questions (don't pick the howitzer, bro).",
                style = MaterialTheme.typography.bodySmall
            )
        }

        ZineCatalogs.WILDCARD_QUESTIONS.forEach { q ->
            val picked = answers[q.number]
            val hasError = q.number in missed
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(
                        bgColor = if (hasError) Color(0xFFFFEAE6) else p.surfaceCard,
                        borderColor = if (hasError) p.crisisRed else p.borderInk,
                        shadowOffset = 2.dp
                    )
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("${q.number}. ${q.prompt}", style = MaterialTheme.typography.titleSmall)
                q.options.forEach { opt ->
                    val sel = picked == opt.key
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 44.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (sel) p.accentYellow else p.bgCream)
                            .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                            .clickable {
                                answers[q.number] = opt.key
                                missed = missed.filterNot { it == q.number }
                            }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        ZineTagPill(opt.key, bgColor = if (sel) p.bgCream else p.accentYellowSoft)
                        Text(opt.label, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        if (missed.isNotEmpty()) {
            Text(
                text = ZineCatalogs.WILDCARD_FAIL_LINES[failIdx % ZineCatalogs.WILDCARD_FAIL_LINES.size] + " Check Q${missed.joinToString(", Q")}.",
                color = p.crisisRed,
                style = MaterialTheme.typography.labelMedium
            )
        }

        ZineStampButton(
            text = submitLabel,
            enabled = answers.size == ZineCatalogs.WILDCARD_QUESTIONS.size,
            onClick = {
                val bad = ZineCatalogs.WILDCARD_QUESTIONS.filter { answers[it.number] != it.correctKey }.map { it.number }
                if (bad.isEmpty()) {
                    onPassed()
                } else {
                    missed = bad
                    failIdx += 1
                }
            },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
fun PostAsPersonaPicker(
    personas: List<HousePersonaDoc>,
    selectedPersona: HousePersonaDoc?,
    showBadge: Boolean,
    badgeLabel: String,
    adminName: String,
    onSelectPersona: (HousePersonaDoc?) -> Unit,
    onChangeShowBadge: (Boolean) -> Unit,
    onChangeBadgeLabel: (String) -> Unit
) {
    val p = ZineTheme.palette
    val activePersonas = remember(personas) { personas.filter { it.active } }

    val options = remember(activePersonas, adminName) {
        listOf(
            ZinePickerOption<HousePersonaDoc?>(null, "Myself ($adminName)", "Post with your own profile", "ADMIN")
        ) + activePersonas.map { hp ->
            ZinePickerOption<HousePersonaDoc?>(hp, "${hp.displayName} (@${hp.handle})", hp.bio, hp.badgeLabel)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.accentYellowSoft, cornerRadius = 10.dp, shadowOffset = 2.dp)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("ADMIN POST AS PERSONA", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
            ZineTagPill("authorUid = real admin UID", bgColor = p.bgCream)
        }
        ZinePickerButton(
            selectedLabel = selectedPersona?.let { "🎭 ${it.displayName} (@${it.handle})" } ?: "👤 Posting as Myself",
            title = "Post As House Persona",
            options = options,
            currentValue = selectedPersona,
            onSelect = onSelectPersona,
            modifier = Modifier.fillMaxWidth()
        )
        if (selectedPersona != null) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = showBadge, onCheckedChange = onChangeShowBadge)
                    Text("Show Persona Badge", style = MaterialTheme.typography.bodySmall)
                }
                if (showBadge) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        HOUSE_PERSONA_BADGE_PRESETS.forEach { preset ->
                            Surface(
                                onClick = { onChangeBadgeLabel(preset) },
                                shape = RoundedCornerShape(6.dp),
                                color = if (badgeLabel == preset) p.accentYellow else p.bgCream,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) {
                                Text(preset, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ProfileCardView(
    profile: PublicProfile,
    modifier: Modifier = Modifier
) {
    val theme = ProfileThemeId.entries.firstOrNull { it.id == profile.profileTheme } ?: ProfileThemeId.CLASSIC
    val accent = remember(profile.accentColor) {
        runCatching { Color(android.graphics.Color.parseColor(profile.accentColor)) }
            .getOrDefault(Color(0xFFF5CE42))
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .zineBox(
                bgColor = Color(theme.bgHex),
                borderColor = Color(theme.borderHex),
                shadowOffset = 4.dp
            )
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .background(accent, RoundedCornerShape(3.dp))
        ) {}
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BananaAvatarView(
                avatarVariant = profile.bananaAvatarId,
                avatarDataUrl = profile.avatarDataUrl,
                accentHex = profile.accentColor,
                size = 56.dp
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    profile.displayName,
                    style = MaterialTheme.typography.headlineSmall,
                    color = Color(theme.inkHex)
                )
                Text(
                    "@${profile.username} · ${profile.snippetCount} drops",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(theme.mutedHex)
                )
            }
            if (profile.isAdmin) {
                ZineTagPill("ADMIN", bgColor = Color(0xFFF5CE42))
            }
        }
        if (profile.bio.isNotBlank()) {
            Text(
                profile.bio,
                style = MaterialTheme.typography.bodyMedium,
                color = Color(theme.inkHex)
            )
        }
    }
}

@Composable
fun ReportTargetModal(
    targetUsername: String,
    onSubmit: (ReportReason, String) -> Unit,
    onDismiss: () -> Unit
) {
    val p = ZineTheme.palette
    var selectedReason by remember { mutableStateOf(ReportReason.SPAM) }
    var details by remember { mutableStateOf("") }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.bgCream, shadowOffset = 4.dp)
                .padding(16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ZineTagPill("REPORT @$targetUsername", bgColor = Color(0xFFFCE8E3), inkColor = Color(0xFF9B2C16))
            REPORT_REASONS.forEach { reason ->
                val sel = selectedReason == reason
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (sel) p.accentYellowSoft else p.surfaceCard)
                        .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        .clickable { selectedReason = reason }
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(reason.label, style = MaterialTheme.typography.bodyMedium)
                }
            }
            OutlinedTextField(
                value = details,
                onValueChange = { details = it.take(500) },
                label = { Text("Extra context (optional)") },
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ZineSecondaryButton("Cancel", onClick = onDismiss, modifier = Modifier.weight(1f))
                ZineStampButton("Submit Report", onClick = {
                    onSubmit(selectedReason, details)
                    onDismiss()
                }, bgColor = p.crisisRed, contentColor = Color.White, modifier = Modifier.weight(1.3f))
            }
        }
    }
}

@Composable
fun HousePersonasManagerCard(
    personas: List<HousePersonaDoc>,
    onSavePersona: (HousePersonaDoc) -> Unit,
    onDeletePersona: (String) -> Unit
) {
    val p = ZineTheme.palette
    var editing by remember { mutableStateOf<HousePersonaDoc?>(null) }
    var nameInput by remember { mutableStateOf("") }
    var handleInput by remember { mutableStateOf("") }
    var bioInput by remember { mutableStateOf("") }
    var avatarInput by remember { mutableStateOf("classic") }
    var colorInput by remember { mutableStateOf("#F5CE42") }
    var badgeLabelInput by remember { mutableStateOf("Zine Crew") }
    var showBadgeInput by remember { mutableStateOf(true) }

    fun resetForm() {
        editing = null
        nameInput = ""
        handleInput = ""
        bioInput = ""
        avatarInput = "classic"
        colorInput = "#F5CE42"
        badgeLabelInput = "Zine Crew"
        showBadgeInput = true
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("🎭 HOUSE PERSONAS (${personas.size})", style = MaterialTheme.typography.headlineSmall)
        Text(
            "Unlimited admin-seeded zine personas for Snippets, Meme Zone, and Snideos — no separate Firebase Auth accounts required.",
            style = MaterialTheme.typography.bodySmall,
            color = p.mutedBrown
        )

        OutlinedTextField(
            value = nameInput,
            onValueChange = { nameInput = it.take(40) },
            label = { Text("Persona Display Name") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = handleInput,
            onValueChange = { handleInput = it.lowercase().take(20) },
            label = { Text("@handle (a-z, 0-9, _)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = bioInput,
            onValueChange = { bioInput = it.take(160) },
            label = { Text("Short Zine Bio") },
            modifier = Modifier.fillMaxWidth()
        )

        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            BANANA_AVATAR_OPTIONS.forEach { opt ->
                Surface(
                    onClick = { avatarInput = opt.id },
                    shape = RoundedCornerShape(8.dp),
                    color = if (avatarInput == opt.id) p.accentYellow else p.bgCream,
                    modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                ) {
                    Text(opt.label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp))
                }
            }
        }

        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            PROFILE_ACCENTS.forEach { acc ->
                Surface(
                    onClick = { colorInput = acc.hex },
                    shape = RoundedCornerShape(8.dp),
                    color = Color(acc.hexLong),
                    modifier = Modifier.border(if (colorInput == acc.hex) 3.dp else 1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                ) {
                    Text(acc.label, style = MaterialTheme.typography.labelSmall, color = Color(0xFF242321), modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Badge: $badgeLabelInput", style = MaterialTheme.typography.bodySmall)
            Switch(checked = showBadgeInput, onCheckedChange = { showBadgeInput = it })
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (editing != null) {
                ZineSecondaryButton("Cancel Edit", onClick = { resetForm() }, modifier = Modifier.weight(1f))
            }
            ZineStampButton(
                text = if (editing != null) "Save Persona" else "+ Create House Persona",
                onClick = {
                    val doc = HousePersonaDoc(
                        id = editing?.id ?: "persona_${UUID.randomUUID().toString().take(8)}",
                        displayName = nameInput,
                        handle = handleInput,
                        avatar = avatarInput,
                        color = colorInput,
                        bio = bioInput,
                        badgeLabel = badgeLabelInput,
                        showBadge = showBadgeInput,
                        active = editing?.active ?: true,
                        isStarter = editing?.isStarter ?: false
                    )
                    onSavePersona(doc)
                    resetForm()
                },
                modifier = Modifier.weight(1.4f)
            )
        }

        personas.forEach { hp ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                BananaAvatarView(avatarVariant = hp.avatar, accentHex = hp.color, size = 38.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(hp.displayName, style = MaterialTheme.typography.titleSmall)
                        if (!hp.active) ZineTagPill("PAUSED", bgColor = p.surfaceMuted)
                    }
                    Text("@${hp.handle} · ${hp.bio}", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown, maxLines = 1)
                }
                Surface(
                    onClick = {
                        onSavePersona(hp.copy(active = !hp.active))
                    },
                    shape = RoundedCornerShape(6.dp),
                    color = if (hp.active) p.accentYellowSoft else p.surfaceMuted,
                    modifier = Modifier.border(1.dp, p.borderInk, RoundedCornerShape(6.dp))
                ) {
                    Text(if (hp.active) "On" else "Off", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                }
                Surface(
                    onClick = {
                        editing = hp
                        nameInput = hp.displayName
                        handleInput = hp.handle
                        bioInput = hp.bio
                        avatarInput = hp.avatar
                        colorInput = hp.color
                        badgeLabelInput = hp.badgeLabel
                        showBadgeInput = hp.showBadge
                    },
                    shape = RoundedCornerShape(6.dp),
                    color = p.surfaceCard,
                    modifier = Modifier.border(1.dp, p.borderInk, RoundedCornerShape(6.dp))
                ) {
                    Text("Edit", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                }
                if (!hp.isStarter) {
                    Surface(
                        onClick = { onDeletePersona(hp.id) },
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xFFFFD8D8),
                        modifier = Modifier.border(1.dp, p.crisisRed, RoundedCornerShape(6.dp))
                    ) {
                        Text("Del", style = MaterialTheme.typography.labelSmall, color = p.crisisRed, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                    }
                }
            }
        }
    }
}

package com.bananabot.app.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.bananabot.app.data.audio.SfxId
import com.bananabot.app.data.model.BANANA_AVATAR_OPTIONS
import com.bananabot.app.data.model.COMMUNITY_RULES
import com.bananabot.app.data.model.DeckTypingSpeed
import com.bananabot.app.data.model.DensityMode
import com.bananabot.app.data.model.FontSizeMode
import com.bananabot.app.data.model.MODEL_CATALOG
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.PROFILE_ACCENTS
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.PaperMoodPreset
import com.bananabot.app.data.model.ProfileThemeId
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.SNIPPETS_PRIVACY_NOTE
import com.bananabot.app.data.model.ThemeId
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.domain.safety.SafetyGuard
import com.bananabot.app.ui.components.BananaMark
import com.bananabot.app.ui.components.ProfileCardView
import com.bananabot.app.ui.components.ReportTargetModal
import com.bananabot.app.ui.components.WildcardQuizCard
import com.bananabot.app.ui.components.ZinePickerButton
import com.bananabot.app.ui.components.ZinePickerOption
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox

@Composable
fun MyProfileScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val existing = state.publicProfile
    var username by remember(existing?.username) { mutableStateOf(existing?.username.orEmpty()) }
    var displayName by remember(existing?.displayName) { mutableStateOf(existing?.displayName ?: state.authUser?.displayName.orEmpty()) }
    var bio by remember(existing?.bio) { mutableStateOf(existing?.bio.orEmpty()) }
    var bananaAvatarId by remember(existing?.bananaAvatarId) { mutableStateOf(existing?.bananaAvatarId ?: "classic") }
    var avatarDataUrl by remember(existing?.avatarDataUrl) { mutableStateOf(existing?.avatarDataUrl) }
    var avatarType by remember(existing?.avatarType) { mutableStateOf(existing?.avatarType ?: "banana") }
    var accentColor by remember(existing?.accentColor) { mutableStateOf(existing?.accentColor ?: "#F5CE42") }
    var profileTheme by remember(existing?.profileTheme) { mutableStateOf(existing?.profileTheme ?: ProfileThemeId.CLASSIC.id) }
    var weeklyOptIn by remember(existing?.weeklyPeelOptIn) { mutableStateOf(existing?.weeklyPeelOptIn ?: false) }
    var rulesChecked by remember { mutableStateOf(state.privateAccount?.rulesAccepted == true) }
    var age18Checked by remember { mutableStateOf(state.privateAccount?.ageConfirmed18Plus == true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var deleteAccountDialog by remember { mutableStateOf(false) }
    var deleteConfirmWord by remember { mutableStateOf("") }

    val photoPicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            vm.compressImageUri(uri) { res ->
                res.onSuccess { (dataUrl, _, _) ->
                    avatarDataUrl = dataUrl
                    avatarType = "upload"
                }
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (state.privateAccount?.quizPassed != true) {
            item(key = "prof_quiz") {
                WildcardQuizCard(onPassed = { vm.passWildcardQuiz() })
            }
        }

        item(key = "prof_preview") {
            val preview = PublicProfile(
                uid = state.authUser?.uid ?: "preview",
                username = username.ifBlank { "banana_friend" },
                displayName = displayName.ifBlank { "Banana Explorer" },
                bio = bio,
                avatarType = avatarType,
                bananaAvatarId = bananaAvatarId,
                avatarDataUrl = if (avatarType == "upload") avatarDataUrl else null,
                accentColor = accentColor,
                profileTheme = profileTheme,
                isAdmin = state.authUser?.isAdmin == true,
                snippetCount = state.snippets.count { it.authorId == state.authUser?.uid }
            )
            ProfileCardView(profile = preview)
        }

        item(key = "prof_editor") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("EDIT MY ZINE PROFILE", style = MaterialTheme.typography.headlineSmall)
                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it.lowercase().take(20); errorMsg = null },
                    label = { Text("@username (3-20 lowercase, a-z 0-9 _)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it.take(40) },
                    label = { Text("Display Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = bio,
                    onValueChange = { bio = it.take(180) },
                    label = { Text("Short Bio (max 180 chars)") },
                    modifier = Modifier.fillMaxWidth()
                )

                Text("AVATAR VARIANT", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    BANANA_AVATAR_OPTIONS.forEach { opt ->
                        Surface(
                            onClick = { bananaAvatarId = opt.id; avatarType = "banana" },
                            shape = RoundedCornerShape(8.dp),
                            color = if (avatarType == "banana" && bananaAvatarId == opt.id) p.accentYellow else p.surfaceCard,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) { Text(opt.label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) }
                    }
                    ZineSecondaryButton("Upload Photo") { photoPicker.launch("image/*") }
                }

                Text("ACCENT SWATCH & THEME", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    PROFILE_ACCENTS.forEach { acc ->
                        Surface(
                            onClick = { accentColor = acc.hex },
                            shape = RoundedCornerShape(8.dp),
                            color = Color(acc.hexLong),
                            modifier = Modifier.border(if (accentColor == acc.hex) 3.dp else 1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) { Text(acc.label, style = MaterialTheme.typography.labelSmall, color = Color(0xFF242321), modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }
                    }
                }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ProfileThemeId.entries.forEach { th ->
                        Surface(
                            onClick = { profileTheme = th.id },
                            shape = RoundedCornerShape(8.dp),
                            color = if (profileTheme == th.id) p.accentYellow else p.surfaceCard,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) { Text(th.label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = weeklyOptIn, onCheckedChange = { weeklyOptIn = it })
                    Text("Spotlight me in Weekly Peel recaps", style = MaterialTheme.typography.bodySmall)
                }

                COMMUNITY_RULES.forEach { r ->
                    Text("• $r", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = rulesChecked, onCheckedChange = { rulesChecked = it })
                    Text("I agree to follow Snippets Community Rules", style = MaterialTheme.typography.bodySmall)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = age18Checked, onCheckedChange = { age18Checked = it })
                    Text("I confirm I am 18 years or older", style = MaterialTheme.typography.bodySmall)
                }

                Text(SNIPPETS_PRIVACY_NOTE, style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                errorMsg?.let { Text(it, color = p.crisisRed, style = MaterialTheme.typography.labelMedium) }

                ZineStampButton(
                    text = "Save Profile & Unlock Snippets",
                    onClick = {
                        if (!rulesChecked || !age18Checked) {
                            errorMsg = "Please confirm Community Rules & 18+ checkbox first."
                            return@ZineStampButton
                        }
                        vm.saveMyProfile(username, displayName, bio, avatarType, bananaAvatarId, avatarDataUrl, accentColor, profileTheme, weeklyOptIn) { res ->
                            res.onFailure { err -> errorMsg = err.message }
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        item(key = "prof_danger") {
            ZineSecondaryButton("Delete My Account Completely", onClick = { deleteAccountDialog = true }, modifier = Modifier.fillMaxWidth())
        }
    }

    if (deleteAccountDialog) {
        AlertDialog(
            onDismissRequest = { deleteAccountDialog = false },
            containerColor = p.bgCream,
            title = { Text("Delete Account Permanently?") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Type DELETE below to confirm wiping your local account.")
                    OutlinedTextField(value = deleteConfirmWord, onValueChange = { deleteConfirmWord = it }, singleLine = true)
                }
            },
            confirmButton = {
                ZineStampButton(
                    text = "Delete Account",
                    enabled = deleteConfirmWord == "DELETE",
                    bgColor = p.crisisRed,
                    contentColor = Color.White,
                    onClick = {
                        deleteAccountDialog = false
                        vm.deleteAccountCompletely()
                    }
                )
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { deleteAccountDialog = false })
            }
        )
    }
}

@Composable
fun PublicProfileScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val handle = state.viewedPublicUsername.orEmpty()
    val profile = state.profiles.firstOrNull { it.username.equals(handle, ignoreCase = true) }
    val memberSnippets = state.snippets.filter { it.authorUsername.equals(handle, ignoreCase = true) && it.status == "active" }
    var reportOpen by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "pub_back") {
            ZineSecondaryButton("← Back to Snippets", onClick = { vm.navigateTo(PageId.SNIPPETS) })
        }
        if (profile != null) {
            item(key = "pub_card") {
                ProfileCardView(profile = profile)
            }
            item(key = "pub_actions") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ZineSecondaryButton("Mute @$handle") { vm.blockOrMuteUser(profile.uid, profile.username, isBlock = false) }
                    ZineSecondaryButton("Block @$handle") { vm.blockOrMuteUser(profile.uid, profile.username, isBlock = true) }
                    ZineStampButton("Report", bgColor = p.crisisRed, contentColor = Color.White, onClick = { reportOpen = true })
                }
            }
        } else {
            item(key = "pub_fallback") {
                Column(modifier = Modifier.fillMaxWidth().zineBox(bgColor = p.surfaceCard).padding(16.dp)) {
                    Text("@$handle", style = MaterialTheme.typography.headlineSmall)
                    Text("Public profile details from local member cache.", style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        items(memberSnippets, key = { it.id }) { s ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                    .padding(12.dp)
            ) {
                Text(s.content, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }

    if (reportOpen && profile != null) {
        ReportTargetModal(
            targetUsername = profile.username,
            onSubmit = { reason, details ->
                vm.submitReport("profile", profile.uid, null, profile.uid, profile.username, reason, details)
            },
            onDismiss = { reportOpen = false }
        )
    }
}

@Composable
fun AboutScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    var openIdx by remember { mutableIntStateOf(0) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "about_hero") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 5.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("ABOUT BANANABOT · EDITION 1.7", bgColor = p.accentYellow)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    BananaMark(modifier = Modifier.size(46.dp))
                    Text("An AI assistant that refuses to look like sterile software.", style = MaterialTheme.typography.headlineMedium)
                }
                Text(
                    "BananaBot pairs a tactile, paper-cut zine personality with multi-mode reasoning, clean Gemini fallback, and hard-coded Tele-MANAS (14416) safety guardrails.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = p.mutedBrown
                )
            }
        }

        item(key = "about_princ_hdr") {
            Text("SIX RULES BAKED INTO EVERY PROMPT", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
        }
        ZineCatalogs.ABOUT_PRINCIPLES.forEachIndexed { idx, pr ->
            item(key = "pr_${pr.num}") {
                val expanded = openIdx == idx
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                        .clickable { openIdx = if (expanded) -1 else idx }
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("${pr.num}. ${pr.title}", style = MaterialTheme.typography.titleMedium)
                        Text(if (expanded) "▲" else "▼", style = MaterialTheme.typography.labelMedium)
                    }
                    if (expanded) {
                        Text(pr.body, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                    }
                }
            }
        }

        item(key = "about_spec") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("SERVER & AI SPECIFICATION LEDGER", style = MaterialTheme.typography.headlineSmall)
                HorizontalDivider(color = p.borderInk)
                Text("Service: ${state.healthStatus.service} (v${state.healthStatus.version})", style = MaterialTheme.typography.bodySmall)
                Text("AI Mode: ${state.healthStatus.aiMode} · Configured: ${state.healthStatus.aiConfigured}", style = MaterialTheme.typography.bodySmall)
                Text("Firebase Sync: ${state.healthStatus.firebaseEnabled} · Default Model: ${state.healthStatus.defaultModel}", style = MaterialTheme.typography.bodySmall)
                Text("KB Rules: ${state.healthStatus.rulesCount} · Notes: ${state.healthStatus.notesCount} · Chats: ${state.healthStatus.sessionsCount}", style = MaterialTheme.typography.bodySmall)
                ZineStampButton("Open Chat →", onClick = { vm.navigateTo(PageId.CHAT) }, modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
fun SettingsScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette

    // Auth inputs
    var emailInput by remember { mutableStateOf("") }
    var passInput by remember { mutableStateOf("") }
    var authError by remember { mutableStateOf<String?>(null) }

    // Backend config inputs
    var endpointUrl by remember(state.chatConfig.customEndpointUrl) { mutableStateOf(state.chatConfig.customEndpointUrl) }
    var authToken by remember(state.chatConfig.authToken) { mutableStateOf(state.chatConfig.authToken) }
    var geminiKey by remember(state.chatConfig.geminiApiKey) { mutableStateOf(state.chatConfig.geminiApiKey) }
    var geminiModel by remember(state.chatConfig.geminiModel) { mutableStateOf(state.chatConfig.geminiModel) }
    var forceFallback by remember(state.chatConfig.forceFallbackSimulation) { mutableStateOf(state.chatConfig.forceFallbackSimulation) }
    var timeoutSec by remember(state.chatConfig.requestTimeoutSeconds) { mutableStateOf(state.chatConfig.requestTimeoutSeconds.toFloat()) }

    var personalInstr by remember(state.personalInstructions) { mutableStateOf(state.personalInstructions) }
    var deleteAllConfirm by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 00 Account, Sync & AI Configuration
        item(key = "sec_00") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ZineTagPill("00 · ACCOUNT, BACKEND & SAFETY", bgColor = p.accentYellow)
                Text(
                    text = if (state.authUser?.isGuest == false) "Signed in: ${state.authUser.displayName} (${state.authUser.email})"
                    else "Signed in locally as Guest Explorer",
                    style = MaterialTheme.typography.titleMedium
                )
                if (state.authUser?.isGuest == false) {
                    ZineSecondaryButton("Sign Out (Banana Check)", onClick = { vm.openSignOutModal() })
                } else {
                    OutlinedTextField(value = emailInput, onValueChange = { emailInput = it }, label = { Text("Email (Firebase Auth)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = passInput, onValueChange = { passInput = it }, label = { Text("Password") }, visualTransformation = PasswordVisualTransformation(), singleLine = true, modifier = Modifier.fillMaxWidth())
                    authError?.let { Text(it, color = p.crisisRed, style = MaterialTheme.typography.labelSmall) }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineStampButton("Sign In", onClick = {
                            vm.signInWithEmail(emailInput, passInput, createAccount = false) { res ->
                                res.onFailure { authError = it.message }
                            }
                        }, modifier = Modifier.weight(1f))
                        ZineSecondaryButton("Sign Up", onClick = {
                            vm.signInWithEmail(emailInput, passInput, createAccount = true) { res ->
                                res.onFailure { authError = it.message }
                            }
                        }, modifier = Modifier.weight(1f))
                    }
                }

                HorizontalDivider(color = p.borderInk)
                Text("CUSTOM BANANABOT BACKEND & GEMINI FALLBACK", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                OutlinedTextField(value = endpointUrl, onValueChange = { endpointUrl = it }, label = { Text("BananaBot API Endpoint (e.g. https://.../api/chat)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = geminiKey, onValueChange = { geminiKey = it }, label = { Text("Gemini Fallback API Key") }, visualTransformation = PasswordVisualTransformation(), singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = geminiModel, onValueChange = { geminiModel = it }, label = { Text("Gemini Fallback Model ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = authToken, onValueChange = { authToken = it }, label = { Text("Optional Bearer Auth Token") }, visualTransformation = PasswordVisualTransformation(), singleLine = true, modifier = Modifier.fillMaxWidth())
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Simulate backend fallback", style = MaterialTheme.typography.bodySmall)
                    Switch(checked = forceFallback, onCheckedChange = { forceFallback = it })
                }
                Text("Request Timeout: ${timeoutSec.toInt()}s", style = MaterialTheme.typography.bodySmall)
                Slider(value = timeoutSec, onValueChange = { timeoutSec = it }, valueRange = 8f..60f)
                ZineStampButton("Save Endpoint & AI Config", onClick = {
                    vm.updateChatConfig(
                        state.chatConfig.copy(
                            customEndpointUrl = endpointUrl,
                            authToken = authToken,
                            geminiApiKey = geminiKey,
                            geminiModel = geminiModel,
                            forceFallbackSimulation = forceFallback,
                            requestTimeoutSeconds = timeoutSec.toInt()
                        )
                    )
                }, modifier = Modifier.fillMaxWidth())

                HorizontalDivider(color = p.borderInk)
                OutlinedTextField(
                    value = personalInstr,
                    onValueChange = { personalInstr = it.take(6000) },
                    label = { Text("Personal Chatbot Instructions (${personalInstr.length}/6000)") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                ZineSecondaryButton("Save Personal Instructions", onClick = { vm.savePersonalInstructions(personalInstr) }, modifier = Modifier.fillMaxWidth())

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Admin Lab Mode (Brain & Personas)", style = MaterialTheme.typography.titleSmall)
                        Text("Unlocks Brain KB editor & Snippets/Meme House Personas.", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                    }
                    Switch(checked = state.authUser?.isAdmin == true, onCheckedChange = { vm.toggleDemoAdminPrivileges(it) })
                }
                if (state.authUser?.isAdmin == true) {
                    ZineStampButton("Open Dedicated Admin Brain →", onClick = { vm.navigateTo(PageId.BRAIN) }, modifier = Modifier.fillMaxWidth())
                }
            }
        }

        // 01 Visual Themes
        item(key = "sec_01") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("01 · ZINE VISUAL THEME", bgColor = p.accentYellow)
                ThemeId.entries.forEach { t ->
                    val sel = state.userSettings.theme == t.id
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (sel) p.accentYellowSoft else p.bgCream)
                            .border(if (sel) 2.5.dp else 1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                            .clickable { vm.updateUserSettings { it.copy(theme = t.id) } }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(t.label, style = MaterialTheme.typography.titleSmall)
                            Text(t.subtitle, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        }
                        if (sel) ZineTagPill("ON", bgColor = p.accentYellow)
                    }
                }
            }
        }

        // 02 Models & Reasoning
        item(key = "sec_02") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("02 · MODEL & REASONING DEFAULTS", bgColor = p.accentYellow)
                val curModel = MODEL_CATALOG.firstOrNull { it.id == state.userSettings.selectedModel } ?: MODEL_CATALOG.first()
                ZinePickerButton(
                    selectedLabel = curModel.label,
                    title = "Default BananaBot Model",
                    options = MODEL_CATALOG.map { ZinePickerOption(it.id, it.label, it.description, it.tag) },
                    currentValue = curModel.id,
                    onSelect = { id -> vm.updateUserSettings { it.copy(selectedModel = id) } },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ReasoningMode.entries.forEach { rm ->
                        val sel = state.userSettings.reasoningMode == rm.wireValue
                        ZineStampButton(
                            text = "${rm.emoji} ${rm.label}",
                            isPrimary = sel,
                            onClick = { vm.updateUserSettings { it.copy(reasoningMode = rm.wireValue) } },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 03 Motion, Paper Mood, Liveliness & SFX
        item(key = "sec_03") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ZineTagPill("03 · MOTION, PAPER TEXTURE & LIVELINESS", bgColor = p.accentYellow)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MotionMode.entries.forEach { m ->
                        ZineStampButton(
                            text = m.label,
                            isPrimary = state.userSettings.motion == m.id,
                            onClick = { vm.updateUserSettings { it.copy(motion = m.id) } },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    PaperMoodPreset.entries.forEach { mood ->
                        ZineStampButton(
                            text = mood.label,
                            isPrimary = state.liveliness.paperMood == mood.id,
                            onClick = { vm.updateLiveliness { it.copy(paperMood = mood.id) } },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    DeckTypingSpeed.entries.forEach { sp ->
                        ZineStampButton(
                            text = sp.label,
                            isPrimary = state.liveliness.deckTypingSpeed == sp.id,
                            onClick = { vm.updateLiveliness { it.copy(deckTypingSpeed = sp.id) } },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                SettingSwitchRow("Paper Grain Texture", state.userSettings.showGrain) { v -> vm.updateUserSettings { it.copy(showGrain = v) } }
                SettingSwitchRow("X-Ray Blueprint Outline Mode", state.liveliness.xrayMode) { v -> vm.updateLiveliness { it.copy(xrayMode = v) } }
                SettingSwitchRow("Idle Wake-Up Roasts (after 40s)", state.liveliness.idleWakeUpEnabled) { v -> vm.updateLiveliness { it.copy(idleWakeUpEnabled = v) } }
                SettingSwitchRow(
                    "Surprise pop quizzes (just in case you have ADHD, like Dhyey)",
                    state.liveliness.popQuizEnabled
                ) { v -> vm.updateLiveliness { it.copy(popQuizEnabled = v) } }
                SettingSwitchRow("Sound Effects & Per-Character Typing Audio", state.liveliness.soundEffectsEnabled) { v ->
                    vm.updateLiveliness { it.copy(soundEffectsEnabled = v) }
                    if (v) vm.sfx.playSfx(SfxId.TOGGLE_ON, bypassPref = true) else vm.sfx.playSfx(SfxId.TOGGLE_OFF, bypassPref = true)
                }
                SettingSwitchRow("Corner Thinking Sticker & Doodles", state.liveliness.desktopDoodlesEnabled) { v -> vm.updateLiveliness { it.copy(desktopDoodlesEnabled = v) } }
                SettingSwitchRow("Cozy 18-min Hydration / Touch-Grass Check", state.liveliness.touchGrassEnabled) { v -> vm.updateLiveliness { it.copy(touchGrassEnabled = v) } }

                Text(
                    "Mobile Adaptation Note: Desktop-only cursor particle trails, mouse-follow warm lamp spotlight, pointer-hover SFX, and desktop-only BGM player stay disabled cleanly on touch Android.",
                    style = MaterialTheme.typography.labelSmall,
                    color = p.mutedBrown
                )
                ZineSecondaryButton("Replay Welcome Intro (4 Beats)", onClick = { vm.replayIntro() }, modifier = Modifier.fillMaxWidth())
            }
        }

        // 04 Density, Font Size & Chat Display
        item(key = "sec_04") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("04 · DENSITY, FONT SIZE & DISPLAY", bgColor = p.accentYellow)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    DensityMode.entries.forEach { d ->
                        ZineStampButton(d.label, isPrimary = state.userSettings.density == d.id, onClick = { vm.updateUserSettings { it.copy(density = d.id) } }, modifier = Modifier.weight(1f))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FontSizeMode.entries.forEach { f ->
                        ZineStampButton(f.label, isPrimary = state.userSettings.fontSize == f.id, onClick = { vm.updateUserSettings { it.copy(fontSize = f.id) } }, modifier = Modifier.weight(1f))
                    }
                }
                SettingSwitchRow("Show Message Timestamps", state.userSettings.showTimestamps) { v -> vm.updateUserSettings { it.copy(showTimestamps = v) } }
                SettingSwitchRow("Show Thinking Process Cards", state.userSettings.showThoughts) { v -> vm.updateUserSettings { it.copy(showThoughts = v) } }
                SettingSwitchRow("Enter / Send IME Action Sends Chat", state.userSettings.enterToSend) { v -> vm.updateUserSettings { it.copy(enterToSend = v) } }
            }
        }

        // 05 Export & Reset Data
        item(key = "sec_05") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("05 · EXPORT, RESET & TELE-MANAS", bgColor = p.accentYellow)
                ZineStampButton("Copy All Conversations JSON", onClick = { vm.exportAllConversationsJson() }, modifier = Modifier.fillMaxWidth())
                ZineSecondaryButton("Reset Appearance & Liveliness Prefs", onClick = { vm.resetAllPreferences() }, modifier = Modifier.fillMaxWidth())
                ZineStampButton(
                    text = "Delete All Conversations (${state.sessions.size})",
                    onClick = { deleteAllConfirm = true },
                    bgColor = p.crisisRed,
                    contentColor = Color.White,
                    modifier = Modifier.fillMaxWidth()
                )
                ZineSecondaryButton("Open Tele-MANAS ${SafetyGuard.TELE_MANAS_SHORT} Helpline", onClick = { vm.setHelplineOpen(true) }, modifier = Modifier.fillMaxWidth())
            }
        }
    }

    if (deleteAllConfirm) {
        AlertDialog(
            onDismissRequest = { deleteAllConfirm = false },
            containerColor = p.bgCream,
            title = { Text("Delete ALL conversations?") },
            text = { Text("Removes every local chat thread permanently.") },
            confirmButton = {
                ZineStampButton("Delete Everything", bgColor = p.crisisRed, contentColor = Color.White, onClick = {
                    vm.deleteAllConversations()
                    deleteAllConfirm = false
                })
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { deleteAllConfirm = false })
            }
        )
    }
}

@Composable
private fun SettingSwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 46.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f).padding(end = 8.dp))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

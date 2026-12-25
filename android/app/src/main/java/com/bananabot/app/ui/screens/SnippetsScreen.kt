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
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.data.model.COMMUNITY_RULES
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.SNIPPETS_PRIVACY_NOTE
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.SnippetTopic
import com.bananabot.app.ui.components.BananaAvatarView
import com.bananabot.app.ui.components.Base64ImageView
import com.bananabot.app.ui.components.MonkeyTermsBox
import com.bananabot.app.ui.components.PostAsPersonaPicker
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
fun SnippetsScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val myUid = state.authUser?.uid.orEmpty()
    val isAdmin = state.authUser?.isAdmin == true
    val quizPassed = state.privateAccount?.quizPassed == true
    val profileReady = state.publicProfile != null

    var activeTab by remember { mutableStateOf("latest") }
    var searchQuery by remember { mutableStateOf("") }
    var selectedBunchTopic by remember { mutableStateOf<SnippetTopic?>(null) }

    // Composer State
    var composerText by remember { mutableStateOf("") }
    var composerTopic by remember { mutableStateOf(SnippetTopic.SHOWER_THOUGHTS) }
    var imageDataUrl by remember { mutableStateOf<String?>(null) }
    var imageAlt by remember { mutableStateOf("") }
    var composerError by remember { mutableStateOf<String?>(null) }
    var selectedPersona by remember { mutableStateOf<HousePersonaDoc?>(null) }
    var showPersonaBadge by remember { mutableStateOf(true) }
    var personaBadgeLabel by remember { mutableStateOf("Zine Crew") }

    // Per-card UI state
    val expandedComments = remember { mutableStateMapOf<String, Boolean>() }
    val commentInputs = remember { mutableStateMapOf<String, String>() }
    val monkeyMap = remember { mutableStateMapOf<String, String>() }
    val monkeyLoading = remember { mutableStateMapOf<String, Boolean>() }
    var editTarget by remember { mutableStateOf<SnippetDoc?>(null) }
    var editText by remember { mutableStateOf("") }
    var reportTarget by remember { mutableStateOf<SnippetDoc?>(null) }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            vm.compressImageUri(uri) { res ->
                res.onSuccess { (dataUrl, _, _) -> imageDataUrl = dataUrl }
                    .onFailure { err -> composerError = err.message }
            }
        }
    }

    val blockedSet = remember(state.blockedUsers) { state.blockedUsers.map { it.blockedUid }.toSet() }
    val mutedSet = remember(state.mutedUsers) { state.mutedUsers.map { it.mutedUid }.toSet() }

    val visibleSnippets = remember(state.snippets, blockedSet, mutedSet, isAdmin, searchQuery, selectedBunchTopic, activeTab) {
        state.snippets.filter { s ->
            s.kind == "snippet" &&
                (s.status == "active" || isAdmin) &&
                s.authorId !in blockedSet &&
                s.authorId !in mutedSet
        }.let { list ->
            when (activeTab) {
                "explore" -> list.sortedByDescending { it.likeCount + it.stampBananaCount + it.stampFireCount + it.commentCount }
                "bunches" -> selectedBunchTopic?.let { t -> list.filter { it.topic == t.id } } ?: list
                "search" -> if (searchQuery.isBlank()) list else list.filter {
                    it.content.contains(searchQuery, true) || it.authorUsername.contains(searchQuery, true)
                }
                else -> list
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Header Banner + Meme Zone tilted button
        item(key = "snippets_header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 4.dp)
                    .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    ZineTagPill("SNIPPETS · ZINE COMMUNITY", bgColor = p.accentYellow)
                    Spacer(Modifier.height(4.dp))
                    Text("Shower thoughts, hot takes & brainwaves.", style = MaterialTheme.typography.headlineSmall)
                }
                Surface(
                    onClick = { vm.navigateTo(PageId.MEMES) },
                    shape = RoundedCornerShape(10.dp),
                    color = p.accentYellow,
                    modifier = Modifier
                        .rotate(-3f)
                        .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                ) {
                    Text(
                        "😂 Meme Zone →",
                        style = MaterialTheme.typography.labelMedium,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                    )
                }
            }
        }

        // Question of the Day
        item(key = "qotd") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 2.dp)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text("📌 QUESTION OF THE DAY", style = MaterialTheme.typography.labelSmall, color = p.terracotta)
                Text("What concept finally clicked for you once someone explained it in pure Monkey Terms?", style = MaterialTheme.typography.titleSmall)
            }
        }

        // Gate check: Wildcard Quiz -> Profile Setup
        if (!quizPassed) {
            item(key = "quiz_gate") {
                WildcardQuizCard(onPassed = { vm.passWildcardQuiz() })
            }
        } else if (!profileReady) {
            item(key = "profile_gate") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ZineTagPill("QUIZ PASSED ✓ · ONE MORE STEP", bgColor = p.accentYellow)
                    Text("Pick your @username & banana avatar to unlock posting & replies!", style = MaterialTheme.typography.headlineSmall)
                    ZineStampButton(
                        text = "Finish Profile Setup →",
                        onClick = { vm.navigateTo(PageId.PROFILE) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // 7 Navigation Sub-Tabs
        item(key = "tabs") {
            val tabs = buildList {
                add("latest" to "Latest")
                add("explore" to "Explore")
                add("bunches" to "Bunches")
                add("weekly" to "Weekly Peel")
                add("search" to "Search")
                add("rules" to "Rules & Safety")
                if (isAdmin) add("mod" to "Moderation (${state.reports.count { it.status == "open" }})")
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                tabs.forEach { (id, label) ->
                    val sel = activeTab == id
                    Surface(
                        onClick = { activeTab = id },
                        shape = RoundedCornerShape(8.dp),
                        color = if (sel) p.accentYellow else p.surfaceCard,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 40.dp)
                            .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Text(label, style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp))
                    }
                }
            }
        }

        // Composer when unlocked & on primary feed tabs
        if (quizPassed && profileReady && (activeTab == "latest" || activeTab == "explore")) {
            item(key = "composer") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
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
                        value = composerText,
                        onValueChange = { composerText = it.take(280); composerError = null },
                        placeholder = { Text("Drop a thought (plain text, zero links)...") },
                        textStyle = MaterialTheme.typography.bodyLarge.copy(fontSize = 16.sp),
                        maxLines = 4,
                        modifier = Modifier.fillMaxWidth()
                    )

                    imageDataUrl?.let { img ->
                        Base64ImageView(
                            dataUrl = img,
                            contentDescription = "Preview",
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        OutlinedTextField(
                            value = imageAlt,
                            onValueChange = { imageAlt = it.take(140) },
                            label = { Text("Image Alt Text") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    composerError?.let {
                        Text(it, color = p.crisisRed, style = MaterialTheme.typography.labelMedium)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        ZinePickerButton(
                            selectedLabel = composerTopic.label,
                            title = "Snippet Topic",
                            options = SnippetTopic.entries.map { ZinePickerOption(it, it.label, it.description) },
                            currentValue = composerTopic,
                            onSelect = { composerTopic = it },
                            modifier = Modifier.weight(1f)
                        )
                        ZineSecondaryButton("📷 Photo", onClick = { imagePicker.launch("image/*") })
                        ZineStampButton(
                            text = "Post (${280 - composerText.length})",
                            onClick = {
                                vm.publishSnippetOrMeme(
                                    kind = "snippet",
                                    content = composerText,
                                    topic = composerTopic,
                                    persona = if (isAdmin) selectedPersona else null,
                                    showPersonaBadge = showPersonaBadge,
                                    personaBadgeLabel = personaBadgeLabel,
                                    imageDataUrl = imageDataUrl,
                                    imageAlt = imageAlt.ifBlank { null },
                                    videoDataUrl = null,
                                    videoMimeType = null,
                                    videoDurationSec = null,
                                    videoBytes = null,
                                    markAsDemo = false
                                ) { res ->
                                    res.onSuccess {
                                        composerText = ""
                                        imageDataUrl = null
                                        imageAlt = ""
                                        composerError = null
                                    }.onFailure { err ->
                                        composerError = err.message
                                    }
                                }
                            }
                        )
                    }
                }
            }
        }

        when (activeTab) {
            "bunches" -> {
                item(key = "bunches_grid") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("TOPIC BUNCHES", style = MaterialTheme.typography.labelMedium)
                            if (selectedBunchTopic != null) {
                                Text("Show All", style = MaterialTheme.typography.labelMedium, color = p.terracotta, modifier = Modifier.clickable { selectedBunchTopic = null })
                            }
                        }
                        SnippetTopic.entries.forEach { t ->
                            val count = state.snippets.count { it.kind == "snippet" && it.topic == t.id && it.status == "active" }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = if (selectedBunchTopic == t) p.accentYellowSoft else p.surfaceCard, shadowOffset = 2.dp)
                                    .clickable { selectedBunchTopic = if (selectedBunchTopic == t) null else t }
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(t.label, style = MaterialTheme.typography.titleSmall)
                                    Text(t.description, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                                }
                                ZineTagPill("$count", bgColor = p.accentYellow)
                            }
                        }
                    }
                }
            }
            "weekly" -> {
                item(key = "weekly_peel") {
                    val recap = remember(state.snippets, state.profiles) { vm.buildWeeklyPeelRecap() }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 4.dp)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        ZineTagPill("🍌 ${recap.weekLabel.uppercase()}", bgColor = p.accentYellow)
                        Text("${recap.totalSnippetsThisWeek} Snippets published", style = MaterialTheme.typography.headlineSmall)
                        recap.mostActiveBunch?.let {
                            Text("Hottest Bunch: ${it.label}", style = MaterialTheme.typography.bodyMedium)
                        }
                        Text("Opted-in Spotlight Members: ${recap.spotlightMembers.size}", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        recap.topSnippets.forEach { top ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                                    .padding(10.dp)
                            ) {
                                Text("@${top.displayAuthorHandle ?: top.authorUsername}", style = MaterialTheme.typography.labelSmall)
                                Text(top.content, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }
            "search" -> {
                item(key = "search_bar") {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        label = { Text("Search snippets or @usernames...") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
            "rules" -> {
                item(key = "rules_card") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("SNIPPETS RULES & SAFETY", style = MaterialTheme.typography.headlineSmall)
                        COMMUNITY_RULES.forEachIndexed { i, r ->
                            Text("${i + 1}. $r", style = MaterialTheme.typography.bodyMedium)
                        }
                        Text(SNIPPETS_PRIVACY_NOTE, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        ZineStampButton("Tele-MANAS Helpline (14416)", onClick = { vm.setHelplineOpen(true) })
                    }
                }
            }
            "mod" -> {
                item(key = "mod_panel") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("ADMIN MODERATION QUEUE (${state.reports.size})", style = MaterialTheme.typography.headlineSmall)
                        if (state.reports.isEmpty()) {
                            Text("Zero reports open. Peaceful zine!", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        }
                        state.reports.forEach { rep ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                    ZineTagPill("${rep.reason.uppercase()} · ${rep.status.uppercase()}", bgColor = p.accentYellow)
                                    Text("by @${rep.reporterUsername}", style = MaterialTheme.typography.labelSmall)
                                }
                                Text("Target: @${rep.targetUsername} (${rep.targetType})", style = MaterialTheme.typography.bodyMedium)
                                if (rep.details.isNotBlank()) Text(rep.details, style = MaterialTheme.typography.bodySmall)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    ZineSecondaryButton("Dismiss") { vm.updateReportStatus(rep.id, "dismissed") }
                                    ZineStampButton("Mark Reviewed") { vm.updateReportStatus(rep.id, "reviewed") }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Feed Cards for latest / explore / bunches / search
        if (activeTab in setOf("latest", "explore", "bunches", "search")) {
            if (visibleSnippets.isEmpty()) {
                item(key = "empty_snippets") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("No snippets yet — be the first to drop a brainwave!", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            } else {
                items(visibleSnippets, key = { it.id }) { s ->
                    val comments = remember(state.comments, s.id) { state.comments.filter { it.snippetId == s.id } }
                    val isMine = s.authorId == myUid
                    val showComments = expandedComments[s.id] == true
                    val authorName = s.displayAuthorName ?: s.authorDisplayName
                    val authorHandle = s.displayAuthorHandle ?: s.authorUsername

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            BananaAvatarView(
                                avatarVariant = s.displayAuthorAvatar ?: "classic",
                                accentHex = s.displayAuthorColor,
                                size = 38.dp,
                                modifier = Modifier.clickable {
                                    vm.navigateTo(PageId.PUBLIC_PROFILE, profileUsername = s.authorUsername)
                                }
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(authorName, style = MaterialTheme.typography.titleSmall)
                                    if (s.showPersonaBadge && !s.personaBadgeLabel.isNullOrBlank()) {
                                        ZineTagPill(s.personaBadgeLabel, bgColor = p.accentYellow)
                                    }
                                    if (s.status == "hidden") ZineTagPill("HIDDEN", bgColor = Color(0xFFFFD8D8))
                                }
                                Text("@$authorHandle · ${SnippetTopic.fromId(s.topic).label}", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                            }
                        }

                        if (s.content.isNotBlank()) {
                            Text(s.content, style = MaterialTheme.typography.bodyLarge)
                        }

                        s.imageDataUrl?.let { img ->
                            Base64ImageView(
                                dataUrl = img,
                                contentDescription = s.imageAlt ?: "Snippet photo",
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(190.dp)
                                    .clip(RoundedCornerShape(8.dp))
                            )
                        }

                        // Reactions & Stamps Row
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            val liked = myUid in s.likedByUids
                            Surface(
                                onClick = { vm.toggleSnippetReaction(s.id, "like") },
                                shape = RoundedCornerShape(6.dp),
                                color = if (liked) p.accentYellow else p.surfaceCard,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) { Text("❤️ ${s.likeCount}", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }

                            listOf(
                                Triple("banana", "🍌", s.stampBananaCount),
                                Triple("fire", "🔥", s.stampFireCount),
                                Triple("mindblown", "🤯", s.stampMindblownCount)
                            ).forEach { (type, emoji, count) ->
                                Surface(
                                    onClick = { vm.toggleSnippetReaction(s.id, type) },
                                    shape = RoundedCornerShape(6.dp),
                                    color = p.surfaceCard,
                                    modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                                ) { Text("$emoji $count", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }
                            }

                            Surface(
                                onClick = { expandedComments[s.id] = !showComments },
                                shape = RoundedCornerShape(6.dp),
                                color = p.surfaceCard,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) { Text("💬 ${comments.size}", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }

                            Surface(
                                onClick = {
                                    if (monkeyMap.containsKey(s.id)) monkeyMap.remove(s.id)
                                    else {
                                        monkeyLoading[s.id] = true
                                        vm.explainSnippetInMonkeyTerms(s) { expl ->
                                            monkeyLoading.remove(s.id)
                                            monkeyMap[s.id] = expl
                                        }
                                    }
                                },
                                shape = RoundedCornerShape(6.dp),
                                color = p.accentYellowSoft,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) { Text("🐒 Monkey", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }

                            Surface(
                                onClick = { vm.saveSnippetToScrapbook(s) },
                                shape = RoundedCornerShape(6.dp),
                                color = p.bgCream,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) { Text("📌 Save", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }

                            Surface(
                                onClick = { vm.attachSnippetToChat(s) },
                                shape = RoundedCornerShape(6.dp),
                                color = p.bgCream,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                            ) { Text("💬 Ask Bot", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) }
                        }

                        // Owner / Admin / Moderation Actions Row
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (isMine) {
                                Text("Edit", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown, modifier = Modifier.clickable {
                                    editTarget = s
                                    editText = s.content
                                })
                            }
                            if (isMine || isAdmin) {
                                Text("Delete", style = MaterialTheme.typography.labelSmall, color = p.crisisRed, modifier = Modifier.clickable { vm.deleteSnippet(s.id) })
                            }
                            if (isAdmin) {
                                Text(
                                    if (s.status == "hidden") "Unhide" else "Hide",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = p.mutedBrown,
                                    modifier = Modifier.clickable { vm.setSnippetVisibility(s.id, if (s.status == "hidden") "active" else "hidden") }
                                )
                            }
                            if (!isMine) {
                                Text("Mute", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown, modifier = Modifier.clickable { vm.blockOrMuteUser(s.authorId, s.authorUsername, isBlock = false) })
                                Text("Block", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown, modifier = Modifier.clickable { vm.blockOrMuteUser(s.authorId, s.authorUsername, isBlock = true) })
                                Text("Report", style = MaterialTheme.typography.labelSmall, color = p.crisisRed, modifier = Modifier.clickable { reportTarget = s })
                            }
                        }

                        MonkeyTermsBox(
                            explanation = monkeyMap[s.id],
                            isLoading = monkeyLoading[s.id] == true,
                            onDismiss = { monkeyMap.remove(s.id) }
                        )

                        if (showComments) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 1.dp)
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                comments.forEach { c ->
                                    Text("@${c.authorUsername}: ${c.content}", style = MaterialTheme.typography.bodySmall)
                                }
                                if (quizPassed && profileReady) {
                                    val draft = commentInputs[s.id].orEmpty()
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        OutlinedTextField(
                                            value = draft,
                                            onValueChange = { commentInputs[s.id] = it.take(220) },
                                            placeholder = { Text("Reply...") },
                                            singleLine = true,
                                            modifier = Modifier.weight(1f)
                                        )
                                        ZineStampButton("Reply") {
                                            vm.addComment(s.id, draft) { res ->
                                                if (res.isSuccess) commentInputs[s.id] = ""
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    editTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { editTarget = null },
            containerColor = p.bgCream,
            title = { Text("Edit Snippet") },
            text = {
                OutlinedTextField(
                    value = editText,
                    onValueChange = { editText = it.take(280) },
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                ZineStampButton("Save") {
                    vm.editSnippet(target.id, editText) { editTarget = null }
                }
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { editTarget = null })
            }
        )
    }

    reportTarget?.let { target ->
        ReportTargetModal(
            targetUsername = target.authorUsername,
            onSubmit = { reason, details ->
                vm.submitReport("snippet", target.id, target.id, target.authorId, target.authorUsername, reason, details)
            },
            onDismiss = { reportTarget = null }
        )
    }
}

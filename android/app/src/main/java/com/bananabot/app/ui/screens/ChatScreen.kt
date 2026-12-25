package com.bananabot.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.data.model.ActiveFlavour
import com.bananabot.app.data.model.BUILTIN_FLAVOURS
import com.bananabot.app.data.model.BananaStarterPrompts
import com.bananabot.app.data.model.ChatMessage
import com.bananabot.app.data.model.DensityMode
import com.bananabot.app.data.model.MODEL_CATALOG
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.ResponseSource
import com.bananabot.app.data.model.SessionSummary
import com.bananabot.app.data.model.VibeModifier
import com.bananabot.app.ui.components.LongPressCopyContainer
import com.bananabot.app.ui.components.MarkdownTextView
import com.bananabot.app.ui.components.MonkeyTermsBox
import com.bananabot.app.ui.components.ThinkingSticker
import com.bananabot.app.ui.components.ZinePickerButton
import com.bananabot.app.ui.components.ZinePickerOption
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.LocalDensityMode
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val density = LocalDensityMode.current
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    var drawerSearch by remember { mutableStateOf("") }
    var renameTarget by remember { mutableStateOf<SessionSummary?>(null) }
    var renameInput by remember { mutableStateOf("") }
    var extrasOpen by remember { mutableStateOf(false) }
    var madLibsOpen by remember { mutableStateOf(false) }
    var toysOpen by remember { mutableStateOf(false) }
    var expandedThoughtIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    LaunchedEffect(state.messages.size, state.partialStreamReply) {
        if (state.messages.isNotEmpty()) {
            listState.animateScrollToItem(state.messages.size - 1)
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = p.bgCream,
                modifier = Modifier.width(305.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxHeight()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("CHATS (${state.sessions.size})", style = MaterialTheme.typography.titleMedium)
                        ZineStampButton(
                            text = "+ New",
                            onClick = {
                                vm.startNewConversation()
                                scope.launch { drawerState.close() }
                            }
                        )
                    }
                    OutlinedTextField(
                        value = drawerSearch,
                        onValueChange = { drawerSearch = it },
                        placeholder = { Text("Search threads...") },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    HorizontalDivider(color = p.borderInk)

                    val filtered = remember(state.sessions, drawerSearch) {
                        if (drawerSearch.isBlank()) state.sessions
                        else state.sessions.filter { it.title.contains(drawerSearch, ignoreCase = true) }
                    }
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filtered, key = { it.id }) { sess ->
                            val active = sess.id == state.activeSessionId
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(
                                        bgColor = if (active) p.accentYellowSoft else p.surfaceCard,
                                        shadowOffset = 2.dp
                                    )
                                    .clickable {
                                        vm.selectSession(sess.id)
                                        scope.launch { drawerState.close() }
                                    }
                                    .padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = sess.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${sess.messageCount} msgs",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = p.mutedBrown
                                    )
                                }
                                IconButton(onClick = {
                                    renameTarget = sess
                                    renameInput = sess.title
                                }, modifier = Modifier.size(32.dp)) {
                                    Icon(Icons.Default.Edit, contentDescription = "Rename", modifier = Modifier.size(16.dp))
                                }
                                IconButton(onClick = { vm.promptDeleteSession(sess) }, modifier = Modifier.size(32.dp)) {
                                    Icon(Icons.Default.Delete, contentDescription = "Delete", modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(p.bgCream)
                .imePadding()
        ) {
            // Top Chat Bar with Pages escape, Home, Export, New
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.surfaceCard)
                    .border(1.5.dp, p.borderInk)
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButton(onClick = { scope.launch { drawerState.open() } }) {
                        Icon(Icons.Default.Menu, contentDescription = "Open chat history drawer")
                    }
                    Surface(
                        onClick = { vm.setPagesDrawerOpen(true) },
                        shape = RoundedCornerShape(8.dp),
                        color = p.accentYellow,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 36.dp)
                            .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Text(
                            "Pages ▾",
                            style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 7.dp)
                        )
                    }
                    Surface(
                        onClick = { vm.navigateTo(PageId.HOME) },
                        shape = RoundedCornerShape(8.dp),
                        color = p.bgCream,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 36.dp)
                            .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 7.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(3.dp))
                            Text("Home", style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { vm.setExportModalOpen(true) }) {
                        Icon(Icons.Default.Download, contentDescription = "Export PDF or Word")
                    }
                    IconButton(onClick = { vm.startNewConversation() }) {
                        Icon(Icons.Default.Add, contentDescription = "New chat")
                    }
                }
            }

            // Pinned Gem Banner if any
            val pinnedMsg = remember(state.pinnedMessageId, state.messages) {
                state.messages.firstOrNull { it.id == state.pinnedMessageId }
            }
            if (pinnedMsg != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.accentYellowSoft)
                        .border(1.dp, p.borderInk)
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "📌 Pinned Gem: ${pinnedMsg.text.take(65)}...",
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.weight(1f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    IconButton(onClick = { vm.togglePinnedMessage(pinnedMsg.id) }, modifier = Modifier.size(24.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Unpin", modifier = Modifier.size(14.dp))
                    }
                }
            }

            // Messages or Welcome Screen
            if (state.messages.isEmpty()) {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item(key = "welcome_header") {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .zineBox(bgColor = p.surfaceCard, shadowColor = p.accentYellow, shadowOffset = 4.dp)
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ThinkingSticker(size = 56.dp, bob = true)
                                Column {
                                    Text("BananaBot 1.7", style = MaterialTheme.typography.headlineMedium)
                                    Text("Ask me whatever want bruh", style = MaterialTheme.typography.bodyMedium, color = p.terracotta)
                                }
                            }
                            Text(
                                "Active Flavour: ${state.activeFlavour.name} · Tele-MANAS (14416) safety guard enabled.",
                                style = MaterialTheme.typography.labelSmall,
                                color = p.mutedBrown
                            )
                        }
                    }
                    items(BananaStarterPrompts.defaults, key = { it.title }) { s ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                                .clickable { vm.sendMessage(s.prompt) }
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(s.emoji, fontSize = 22.sp)
                            Column(Modifier.weight(1f)) {
                                Text(s.title, style = MaterialTheme.typography.titleSmall)
                                Text(s.prompt, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown, maxLines = 2)
                            }
                        }
                    }
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(12.dp),
                    verticalArrangement = Arrangement.spacedBy(if (density == DensityMode.COMPACT) 8.dp else 12.dp)
                ) {
                    items(state.messages, key = { it.id }) { msg ->
                        ChatBubbleCard(
                            msg = msg,
                            showTimestamps = state.userSettings.showTimestamps,
                            showThoughts = state.userSettings.showThoughts,
                            isThoughtExpanded = msg.id in expandedThoughtIds,
                            isPinned = state.pinnedMessageId == msg.id,
                            isBursting = state.longPressBurstMsgId == msg.id,
                            monkeyExplanation = state.monkeyTermsByMsgId[msg.id],
                            monkeyLoading = msg.id in state.monkeyTermsLoadingIds,
                            onToggleThought = {
                                expandedThoughtIds = if (msg.id in expandedThoughtIds) {
                                    expandedThoughtIds - msg.id
                                } else expandedThoughtIds + msg.id
                            },
                            onLongPressCopy = { vm.triggerLongPressCopy(msg) },
                            onCopyCode = { code -> vm.copyToClipboard("Code", code) },
                            onToggleMonkeyTerms = { vm.fetchMonkeyTermsForMessage(msg) },
                            onPin = { vm.togglePinnedMessage(msg.id) },
                            onSaveScrapbook = { vm.saveChatMessageToScrapbook(msg) },
                            onRegenerate = { vm.regenerateLastResponse() }
                        )
                    }

                    if (state.isSending) {
                        item(key = "streaming_bubble") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    ThinkingSticker(size = 34.dp, bob = true)
                                    Text(
                                        state.streamStatus ?: "BananaBot is thinking...",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = p.mutedBrown
                                    )
                                }
                                state.partialStreamThought?.let {
                                    Text("💭 $it", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                                }
                                state.partialStreamReply?.let {
                                    MarkdownTextView(it)
                                }
                            }
                        }
                    }
                }
            }

            // Attached Snippet Context Pill
            state.attachedSnippet?.let { snip ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.accentYellowSoft)
                        .border(1.dp, p.borderInk)
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        "📌 Asking about @${snip.displayAuthorHandle ?: snip.authorUsername}'s post",
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = { vm.attachSnippetToChat(null) }, modifier = Modifier.size(24.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Detach", modifier = Modifier.size(14.dp))
                    }
                }
            }

            // Chat Transform Toys Row
            AnimatedVisibility(visible = toysOpen) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.surfaceCard)
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "Plot Twist", "TL;DR", "Yappatron", "Debate Yourself",
                        "→ Rap Verse", "→ Group Chat", "→ Meme Caption", "→ Cheat-Sheet"
                    ).forEach { tool ->
                        Surface(
                            onClick = {
                                toysOpen = false
                                vm.applyChatTransform(tool)
                            },
                            shape = RoundedCornerShape(8.dp),
                            color = p.accentYellowSoft,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) {
                            Text(tool, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                        }
                    }
                }
            }

            // Extras & Mad-Libs Drawer
            AnimatedVisibility(visible = extrasOpen) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.surfaceCard)
                        .border(1.dp, p.borderInk)
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val flavourOpts = remember(state.myFlavours) {
                        BUILTIN_FLAVOURS.map {
                            ZinePickerOption(
                                ActiveFlavour(it.id, it.name, it.instructions),
                                it.name,
                                it.tagline,
                                "BUILTIN"
                            )
                        } + state.myFlavours.map {
                            ZinePickerOption(
                                ActiveFlavour(it.id, it.name, it.instructions),
                                it.name,
                                "Custom saved flavour",
                                "MY FLAVOUR"
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        ZinePickerButton(
                            selectedLabel = "🎨 ${state.activeFlavour.name}",
                            title = "Bot Flavour",
                            options = flavourOpts,
                            currentValue = state.activeFlavour,
                            onSelect = { vm.selectActiveFlavour(it) },
                            modifier = Modifier.weight(1f)
                        )
                        Surface(
                            onClick = { vm.cycleRoastTone() },
                            shape = RoundedCornerShape(8.dp),
                            color = p.accentYellowSoft,
                            modifier = Modifier
                                .defaultMinSize(minHeight = 44.dp)
                                .border(2.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) {
                            Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 10.dp)) {
                                Text(state.roastTone.label, style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        VibeModifier.entries.forEach { v ->
                            val sel = state.vibeModifier == v
                            Surface(
                                onClick = { vm.setVibeModifier(v) },
                                shape = RoundedCornerShape(8.dp),
                                color = if (sel) p.accentYellow else p.bgCream,
                                modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                            ) {
                                Text(v.label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                            }
                        }
                        Surface(
                            onClick = { madLibsOpen = !madLibsOpen },
                            shape = RoundedCornerShape(8.dp),
                            color = if (madLibsOpen) p.accentYellow else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) {
                            Text("🎲 Mad-Libs", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                        }
                    }

                    if (madLibsOpen) {
                        MadLibsBuilderRow(
                            onInsert = { generated ->
                                vm.onComposerChanged(generated)
                                madLibsOpen = false
                                extrasOpen = false
                            }
                        )
                    }
                }
            }

            // Bottom Composer Bar
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.surfaceCard)
                    .border(1.5.dp, p.borderInk)
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val curMode = ReasoningMode.entries.firstOrNull { it.wireValue == state.userSettings.reasoningMode }
                        ?: ReasoningMode.FAST
                    ZinePickerButton(
                        selectedLabel = "${curMode.emoji} ${curMode.label}",
                        title = "Reasoning Mode",
                        options = ReasoningMode.entries.map { ZinePickerOption(it.wireValue, "${it.emoji} ${it.label}", "Mode: ${it.wireValue}") },
                        currentValue = curMode.wireValue,
                        onSelect = { m -> vm.updateUserSettings { it.copy(reasoningMode = m) } }
                    )

                    val curModel = MODEL_CATALOG.firstOrNull { it.id == state.userSettings.selectedModel } ?: MODEL_CATALOG.first()
                    ZinePickerButton(
                        selectedLabel = curModel.shortLabel,
                        title = "BananaBot Engine Model",
                        options = MODEL_CATALOG.map { ZinePickerOption(it.id, it.label, it.description, it.tag) },
                        currentValue = curModel.id,
                        onSelect = { id -> vm.updateUserSettings { it.copy(selectedModel = id) } }
                    )

                    Surface(
                        onClick = { extrasOpen = !extrasOpen },
                        shape = RoundedCornerShape(8.dp),
                        color = if (extrasOpen) p.accentYellow else p.bgCream,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 44.dp)
                            .border(2.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 10.dp)) {
                            Text("Extras ▾", style = MaterialTheme.typography.labelMedium)
                        }
                    }

                    Surface(
                        onClick = { toysOpen = !toysOpen },
                        shape = RoundedCornerShape(8.dp),
                        color = if (toysOpen) p.accentYellow else p.bgCream,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 44.dp)
                            .border(2.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 10.dp)) {
                            Text("✨ Remix", style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }

                val isScreaming = remember(state.composerText) {
                    val letters = state.composerText.filter { it.isLetter() }
                    letters.length >= 6 && letters.count { it.isUpperCase() } >= (letters.length * 0.8)
                }
                if (isScreaming) {
                    ZineTagPill("🔊 WHY ARE WE SCREAMING?!", bgColor = p.accentYellow)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = state.composerText,
                        onValueChange = { vm.onComposerChanged(it) },
                        placeholder = { Text("Ask BananaBot anything bruh...") },
                        textStyle = MaterialTheme.typography.bodyLarge.copy(fontSize = 16.sp),
                        maxLines = 4,
                        keyboardOptions = KeyboardOptions(
                            imeAction = if (state.userSettings.enterToSend) ImeAction.Send else ImeAction.Default
                        ),
                        keyboardActions = KeyboardActions(
                            onSend = { if (state.userSettings.enterToSend) vm.sendMessage() }
                        ),
                        modifier = Modifier.weight(1f)
                    )

                    if (state.isSending) {
                        Surface(
                            onClick = { vm.stopGeneration() },
                            shape = RoundedCornerShape(10.dp),
                            color = p.crisisRed,
                            modifier = Modifier
                                .size(50.dp)
                                .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Default.Stop, contentDescription = "Stop", tint = Color.White)
                            }
                        }
                    } else {
                        Surface(
                            onClick = { vm.sendMessage() },
                            shape = RoundedCornerShape(10.dp),
                            color = p.accentYellow,
                            modifier = Modifier
                                .size(50.dp)
                                .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send prompt", tint = p.inkCharcoal)
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        "${state.composerText.length} chars · Long-press AI replies to copy",
                        style = MaterialTheme.typography.labelSmall,
                        color = p.mutedBrown
                    )
                    Text(
                        "Safety: 14416",
                        style = MaterialTheme.typography.labelSmall,
                        color = p.terracotta,
                        modifier = Modifier.clickable { vm.setHelplineOpen(true) }
                    )
                }
            }
        }
    }

    renameTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            containerColor = p.bgCream,
            title = { Text("Rename Thread") },
            text = {
                OutlinedTextField(
                    value = renameInput,
                    onValueChange = { renameInput = it },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                ZineStampButton("Save") {
                    vm.renameSession(target.id, renameInput)
                    renameTarget = null
                }
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { renameTarget = null })
            }
        )
    }
}

@Composable
private fun ChatBubbleCard(
    msg: ChatMessage,
    showTimestamps: Boolean,
    showThoughts: Boolean,
    isThoughtExpanded: Boolean,
    isPinned: Boolean,
    isBursting: Boolean,
    monkeyExplanation: String?,
    monkeyLoading: Boolean,
    onToggleThought: () -> Unit,
    onLongPressCopy: () -> Unit,
    onCopyCode: (String) -> Unit,
    onToggleMonkeyTerms: () -> Unit,
    onPin: () -> Unit,
    onSaveScrapbook: () -> Unit,
    onRegenerate: () -> Unit
) {
    val p = ZineTheme.palette
    val context = LocalContext.current
    val timeStr = remember(msg.timestampMillis) {
        SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(msg.timestampMillis))
    }

    val isUser = msg.sender == MessageSender.USER
    val isSafety = msg.sender == MessageSender.SAFETY_SYSTEM
    val bgColor = when {
        isSafety -> Color(0xFFFFECEA)
        msg.isError -> Color(0xFFFFEAEA)
        isUser -> p.accentYellowSoft
        else -> p.surfaceCard
    }

    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = if (isUser) Alignment.CenterEnd else Alignment.CenterStart
    ) {
        LongPressCopyContainer(
            isBursting = isBursting,
            onLongPress = { if (!isUser) onLongPressCopy() },
            modifier = Modifier.widthIn(max = if (isUser) 310.dp else 560.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(
                        bgColor = bgColor,
                        borderColor = if (isSafety) p.crisisRed else p.borderInk,
                        shadowOffset = 3.dp
                    )
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        ZineTagPill(
                            label = when {
                                isUser -> "YOU"
                                isSafety -> "TELE-MANAS GUARD"
                                else -> msg.source.badgeLabel
                            },
                            bgColor = if (isUser) p.accentYellow else p.bgCream
                        )
                        msg.modelLabel?.let {
                            Text(it, style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        }
                    }
                    if (showTimestamps) {
                        Text(timeStr, style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                    }
                }

                msg.fallbackNotice?.let { notice ->
                    ZineTagPill(notice, bgColor = p.accentYellow)
                }

                if (showThoughts && !msg.thoughtSummary.isNullOrBlank()) {
                    Surface(
                        onClick = onToggleThought,
                        shape = RoundedCornerShape(8.dp),
                        color = p.bgCream,
                        modifier = Modifier.border(1.dp, p.mutedBrown, RoundedCornerShape(8.dp))
                    ) {
                        Column(Modifier.padding(8.dp)) {
                            Text(
                                if (isThoughtExpanded) "💭 Hide Thinking Process ▲" else "💭 Peek Thinking Process ▼",
                                style = MaterialTheme.typography.labelSmall,
                                color = p.mutedBrown
                            )
                            if (isThoughtExpanded) {
                                Spacer(Modifier.height(4.dp))
                                Text(msg.thoughtSummary, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }

                MarkdownTextView(
                    text = msg.text,
                    textColor = p.inkCharcoal,
                    onCopyCode = onCopyCode
                )

                // Hard-coded Tele-MANAS Card
                msg.safetyAlert?.let { alert ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, borderColor = p.crisisRed, shadowOffset = 2.dp)
                            .padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text("📞 ${alert.helplineName}: ${alert.helplineNumber} (24/7 Free)", style = MaterialTheme.typography.titleSmall, color = p.crisisRed)
                        Text("Toll-free: ${alert.tollFreeAlternate} · ${alert.availability}", style = MaterialTheme.typography.bodySmall)
                        ZineStampButton(
                            text = "Call ${alert.helplineNumber} Now",
                            onClick = {
                                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${alert.helplineNumber}")))
                            },
                            bgColor = p.crisisRed,
                            contentColor = Color.White
                        )
                    }
                }

                if (msg.kbSources.isNotEmpty() || msg.snippetSources.isNotEmpty()) {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        msg.kbSources.forEach { k ->
                            ZineTagPill("🧠 ${k.label}", bgColor = p.bgCream)
                        }
                        msg.snippetSources.forEach { s ->
                            ZineTagPill("📝 @${s.authorUsername}", bgColor = p.bgCream)
                        }
                    }
                }

                if (!isUser) {
                    val chaoticScore = remember(msg.id) { (msg.text.length * 13 % 55) + 42 }
                    val confScore = remember(msg.id) { (msg.text.length * 7 % 18) + 81 }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            onClick = onToggleMonkeyTerms,
                            shape = RoundedCornerShape(6.dp),
                            color = p.accentYellowSoft,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                        ) {
                            Text("🐒 Monkey terms", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                        }
                        Surface(
                            onClick = onSaveScrapbook,
                            shape = RoundedCornerShape(6.dp),
                            color = p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                        ) {
                            Row(Modifier.padding(horizontal = 8.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Bookmark, contentDescription = null, modifier = Modifier.size(12.dp))
                                Spacer(Modifier.width(3.dp))
                                Text("Save", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                        Surface(
                            onClick = onPin,
                            shape = RoundedCornerShape(6.dp),
                            color = if (isPinned) p.accentYellow else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                        ) {
                            Row(Modifier.padding(horizontal = 8.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.PushPin, contentDescription = null, modifier = Modifier.size(12.dp))
                                Spacer(Modifier.width(3.dp))
                                Text(if (isPinned) "Pinned" else "Pin", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                        Surface(
                            onClick = onRegenerate,
                            shape = RoundedCornerShape(6.dp),
                            color = p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(6.dp))
                        ) {
                            Row(Modifier.padding(horizontal = 8.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(12.dp))
                                Spacer(Modifier.width(3.dp))
                                Text("Reroll", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                        Text(
                            "Chaotic $chaoticScore% · Conf $confScore%",
                            style = MaterialTheme.typography.labelSmall,
                            color = p.mutedBrown
                        )
                    }

                    MonkeyTermsBox(
                        explanation = monkeyExplanation,
                        isLoading = monkeyLoading,
                        onDismiss = onToggleMonkeyTerms
                    )
                }
            }
        }
    }
}

@Composable
private fun MadLibsBuilderRow(onInsert: (String) -> Unit) {
    val p = ZineTheme.palette
    var topic by remember { mutableStateOf("Docker containers") }
    var vibe by remember { mutableStateOf("a sleepy chef") }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text("MAD-LIBS PROMPT BUILDER", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextField(
                value = topic,
                onValueChange = { topic = it },
                label = { Text("Explain...") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = vibe,
                onValueChange = { vibe = it },
                label = { Text("Like I'm...") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
        }
        ZineStampButton(
            text = "Insert Mad-Lib Prompt",
            onClick = { onInsert("Explain $topic as if you're talking to $vibe — keep it funny and accurate!") },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

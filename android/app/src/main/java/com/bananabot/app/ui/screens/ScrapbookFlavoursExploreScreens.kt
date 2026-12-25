package com.bananabot.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.data.model.ActiveFlavour
import com.bananabot.app.data.model.BUILTIN_FLAVOURS
import com.bananabot.app.data.model.EXPLORE_CATEGORIES
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.ScrapbookItemDoc
import com.bananabot.app.data.model.ScrapbookLabel
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.ui.components.ThinkingSticker
import com.bananabot.app.ui.components.ZinePickerButton
import com.bananabot.app.ui.components.ZinePickerOption
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import kotlin.math.roundToInt

@Composable
fun ScrapbookScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    var search by remember { mutableStateOf("") }
    var filterLabel by remember { mutableStateOf<String?>(null) }
    var selectedPalette by remember { mutableStateOf(ZineCatalogs.STICKER_PALETTE.first()) }
    var editingItem by remember { mutableStateOf<ScrapbookItemDoc?>(null) }
    var noteDraft by remember { mutableStateOf("") }
    var labelDraft by remember { mutableStateOf(ScrapbookLabel.SAVED.label) }
    var clearAllConfirm by remember { mutableStateOf(false) }

    val filtered = remember(state.scrapbookItems, search, filterLabel) {
        state.scrapbookItems.filter { item ->
            (filterLabel == null || item.label == filterLabel) &&
                (search.isBlank() || item.title.contains(search, true) || item.excerpt.contains(search, true))
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "sb_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 4.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("📌 SCRAPBOOK & CORKBOARD", bgColor = p.accentYellow)
                Text("Private saved answers, favorite snippets & interactive zine sticker board.", style = MaterialTheme.typography.headlineSmall)
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it },
                    placeholder = { Text("Filter saved gems...") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Surface(
                        onClick = { filterLabel = null },
                        shape = RoundedCornerShape(8.dp),
                        color = if (filterLabel == null) p.accentYellow else p.bgCream,
                        modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) { Text("All (${state.scrapbookItems.size})", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp)) }
                    ScrapbookLabel.entries.forEach { lbl ->
                        Surface(
                            onClick = { filterLabel = lbl.label },
                            shape = RoundedCornerShape(8.dp),
                            color = if (filterLabel == lbl.label) p.accentYellow else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) { Text(lbl.label, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp)) }
                    }
                }
            }
        }

        // Interactive Corkboard Sticker Slapper
        item(key = "corkboard") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = Color(0xFFD9B382), shadowOffset = 4.dp)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("CORKBOARD · TAP BOARD TO SLAP STICKER", style = MaterialTheme.typography.labelMedium)
                    Text("Clear", style = MaterialTheme.typography.labelSmall, color = p.crisisRed, modifier = Modifier.clickable { vm.clearCorkboardStickers() })
                }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ZineCatalogs.STICKER_PALETTE.forEach { item ->
                        val sel = selectedPalette.id == item.id
                        Surface(
                            onClick = { selectedPalette = item },
                            shape = RoundedCornerShape(8.dp),
                            color = if (sel) p.accentYellow else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) {
                            Text("${item.emoji} ${item.label}", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                        }
                    }
                }
                BoxWithConstraints(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(175.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xFFC89B65))
                        .border(2.dp, p.borderInk, RoundedCornerShape(8.dp))
                        .pointerInput(selectedPalette.id) {
                            detectTapGestures { offset ->
                                val xPct = offset.x / size.width.toFloat().coerceAtLeast(1f)
                                val yPct = offset.y / size.height.toFloat().coerceAtLeast(1f)
                                vm.addCorkboardSticker(selectedPalette, xPct, yPct)
                            }
                        }
                ) {
                    val boardW = constraints.maxWidth
                    val boardH = constraints.maxHeight
                    if (state.corkboardStickers.isEmpty()) {
                        Text(
                            "Tap anywhere here to slap ${selectedPalette.emoji}!",
                            style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.align(Alignment.Center)
                        )
                    }
                    state.corkboardStickers.forEach { st ->
                        Box(
                            modifier = Modifier
                                .offset { IntOffset((st.xPct * boardW - 22).roundToInt(), (st.yPct * boardH - 22).roundToInt()) }
                                .rotate(st.rotateDeg)
                        ) {
                            if (st.id == "thinking") {
                                ThinkingSticker(size = 44.dp)
                            } else {
                                Text(st.emoji, fontSize = 28.sp)
                            }
                        }
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            item(key = "sb_empty") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                        .padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text("No saved items match right now — tap Save on any Chat reply or Snippet!", style = MaterialTheme.typography.bodyMedium)
                }
            }
        } else {
            items(filtered, key = { it.id }) { item ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        ZineTagPill("${item.kind.uppercase()} · ${item.label}", bgColor = p.accentYellowSoft)
                        Text("Edit / Note", style = MaterialTheme.typography.labelSmall, color = p.terracotta, modifier = Modifier.clickable {
                            editingItem = item
                            noteDraft = item.note
                            labelDraft = item.label
                        })
                    }
                    Text(item.title, style = MaterialTheme.typography.titleSmall)
                    Text(item.excerpt, style = MaterialTheme.typography.bodySmall)
                    if (item.note.isNotBlank()) {
                        Text("📝 Note: ${item.note}", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineSecondaryButton("Remove", onClick = { vm.removeScrapbookItem(item.id) })
                        ZineStampButton("Ask in Chat →", onClick = { vm.launchPromptInChat("Expand on this saved note:\n${item.excerpt}") })
                    }
                }
            }

            item(key = "sb_clear_all") {
                ZineSecondaryButton("Clear All Scrapbook Items", onClick = { clearAllConfirm = true }, modifier = Modifier.fillMaxWidth())
            }
        }
    }

    editingItem?.let { target ->
        AlertDialog(
            onDismissRequest = { editingItem = null },
            containerColor = p.bgCream,
            title = { Text("Label & Private Note") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    ZinePickerButton(
                        selectedLabel = labelDraft,
                        title = "Scrapbook Label",
                        options = ScrapbookLabel.entries.map { ZinePickerOption(it.label, it.label) },
                        currentValue = labelDraft,
                        onSelect = { labelDraft = it },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = noteDraft,
                        onValueChange = { noteDraft = it.take(280) },
                        label = { Text("Private Note (max 280)") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                ZineStampButton("Save") {
                    vm.updateScrapbookItem(target.copy(label = labelDraft, note = noteDraft))
                    editingItem = null
                }
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { editingItem = null })
            }
        )
    }

    if (clearAllConfirm) {
        AlertDialog(
            onDismissRequest = { clearAllConfirm = false },
            containerColor = p.bgCream,
            title = { Text("Clear all Scrapbook items?") },
            text = { Text("Removes all saved clips & private notes cleanly.") },
            confirmButton = {
                ZineStampButton("Clear All", bgColor = p.crisisRed, contentColor = Color.White, onClick = {
                    vm.clearAllScrapbook()
                    clearAllConfirm = false
                })
            },
            dismissButton = {
                ZineSecondaryButton("Cancel", onClick = { clearAllConfirm = false })
            }
        )
    }
}

@Composable
fun FlavoursScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    var name by remember { mutableStateOf("") }
    var instructions by remember { mutableStateOf("") }
    var sharePublicly by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "flav_banner") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                ZineTagPill("🎨 BOT FLAVOURS · TELE-MANAS LOCKED SAFE", bgColor = p.accentYellow)
                Text("Customize BananaBot's voice or switch presets. Hard-coded crisis safety & Tele-MANAS (14416) cannot be overridden by any flavour.", style = MaterialTheme.typography.bodySmall)
                Text("Active Flavour: ${state.activeFlavour.name}", style = MaterialTheme.typography.titleSmall)
            }
        }

        item(key = "builtin_hdr") {
            Text("4 BUILT-IN FLAVOURS", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
        }
        items(BUILTIN_FLAVOURS, key = { it.id }) { bf ->
            val active = state.activeFlavour.id == bf.id
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = if (active) p.accentYellowSoft else p.surfaceCard, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(bf.name, style = MaterialTheme.typography.titleMedium)
                    if (active) ZineTagPill("ACTIVE", bgColor = p.accentYellow)
                }
                Text(bf.tagline, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                Text(bf.instructions, style = MaterialTheme.typography.bodySmall)
                ZineStampButton(
                    text = if (active) "Selected ✓" else "Use This Flavour",
                    onClick = { vm.selectActiveFlavour(ActiveFlavour(bf.id, bf.name, bf.instructions)) },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        item(key = "create_flavour") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("CREATE A CUSTOM FLAVOUR", style = MaterialTheme.typography.headlineSmall)
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it.take(48) },
                    label = { Text("Flavour Name (e.g. Chaos Tutor)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = instructions,
                    onValueChange = { instructions = it.take(2400) },
                    label = { Text("Voice & Behaviour Instructions") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = sharePublicly, onCheckedChange = { sharePublicly = it })
                    Text("Also share to Community Flavours", style = MaterialTheme.typography.bodySmall)
                }
                ZineStampButton(
                    text = "Save Custom Flavour",
                    enabled = name.isNotBlank() && instructions.isNotBlank(),
                    onClick = {
                        vm.saveCustomFlavour(null, name, instructions, sharePublicly)
                        name = ""
                        instructions = ""
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        if (state.myFlavours.isNotEmpty()) {
            item(key = "my_flav_hdr") {
                Text("MY SAVED FLAVOURS (${state.myFlavours.size})", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
            }
            items(state.myFlavours, key = { it.id }) { flv ->
                val active = state.activeFlavour.id == flv.id
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(flv.name, style = MaterialTheme.typography.titleMedium)
                    Text(flv.instructions, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineStampButton(if (active) "Active ✓" else "Activate", onClick = {
                            vm.selectActiveFlavour(ActiveFlavour(flv.id, flv.name, flv.instructions))
                        }, modifier = Modifier.weight(1f))
                        ZineSecondaryButton("Share", onClick = { vm.shareFlavourToCommunity(flv) })
                        ZineSecondaryButton("Del", onClick = { vm.deleteCustomFlavour(flv.id) })
                    }
                }
            }
        }

        if (state.sharedFlavours.isNotEmpty()) {
            item(key = "shared_flav_hdr") {
                Text("SHARED BY MEMBERS (${state.sharedFlavours.size})", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
            }
            items(state.sharedFlavours, key = { it.id }) { sf ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(sf.name, style = MaterialTheme.typography.titleMedium)
                        Text("@${sf.creatorUsername}", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                    }
                    Text(sf.instructions, style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineStampButton("Equip Flavour", onClick = {
                            vm.selectActiveFlavour(ActiveFlavour(sf.id, sf.name, sf.instructions))
                        }, modifier = Modifier.weight(1f))
                        if (state.authUser?.isAdmin == true) {
                            ZineSecondaryButton("Remove", onClick = { vm.removeSharedFlavour(sf.id) })
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ExploreScreen(
    onLaunchPrompt: (String) -> Unit
) {
    val p = ZineTheme.palette
    var search by remember { mutableStateOf("") }
    var selectedCatId by remember { mutableStateOf<String?>(null) }

    val categories = remember(selectedCatId, search) {
        EXPLORE_CATEGORIES.filter { selectedCatId == null || it.id == selectedCatId }
            .map { cat ->
                val matching = if (search.isBlank()) cat.items
                else cat.items.filter { it.title.contains(search, true) || it.prompt.contains(search, true) }
                cat.copy(items = matching)
            }
            .filter { it.items.isNotEmpty() }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "exp_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 4.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("🧭 EXPLORE · 9 CATEGORIES / 27 PROMPTS", bgColor = p.accentYellow)
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it },
                    placeholder = { Text("Search prompts (SQL, Hinglish, shawarma, math)...") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Surface(
                        onClick = { selectedCatId = null },
                        shape = RoundedCornerShape(8.dp),
                        color = if (selectedCatId == null) p.accentYellow else p.bgCream,
                        modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    ) { Text("All categories", style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)) }

                    EXPLORE_CATEGORIES.forEach { cat ->
                        val sel = selectedCatId == cat.id
                        Surface(
                            onClick = { selectedCatId = cat.id },
                            shape = RoundedCornerShape(8.dp),
                            color = if (sel) p.accentYellow else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) { Text(cat.title, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)) }
                    }
                }
            }
        }

        categories.forEach { cat ->
            item(key = "cat_${cat.id}") {
                Text(cat.title.uppercase(), style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
            }
            items(cat.items, key = { "${cat.id}_${it.title}" }) { item ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                        .clickable { onLaunchPrompt(item.prompt) }
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(item.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        ZineTagPill("ASK →", bgColor = p.accentYellow)
                    }
                    Text(item.prompt, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                }
            }
        }
    }
}

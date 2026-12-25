package com.bananabot.app.ui.screens

import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.bananabot.app.data.model.KbNote
import com.bananabot.app.data.model.KbRule
import com.bananabot.app.data.model.PageId
import com.bananabot.app.ui.components.HousePersonasManagerCard
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import java.time.Instant
import java.util.UUID

@Composable
fun BrainAdminScreen(
    state: AppUiState,
    vm: MainViewModel
) {
    val p = ZineTheme.palette
    val isAdmin = state.authUser?.isAdmin == true
    if (!isAdmin) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowOffset = 4.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                ZineTagPill("🔒 ADMIN ONLY ROUTE", bgColor = p.accentYellow)
                Text("Brain & House Personas require verified admin privileges.", style = MaterialTheme.typography.headlineSmall)
                Text(
                    "Non-admin accounts are blocked from editing system Knowledge Base rules or writing admin-only House Personas.",
                    style = MaterialTheme.typography.bodySmall,
                    color = p.mutedBrown
                )
                ZineStampButton("Go to Settings", onClick = { vm.navigateTo(PageId.SETTINGS) })
            }
        }
        return
    }

    var activeTab by remember { mutableStateOf("rules") } // rules | notes | persona | personas
    var ruleTrigger by remember { mutableStateOf("") }
    var ruleKeywords by remember { mutableStateOf("") }
    var ruleResponse by remember { mutableStateOf("") }
    var ruleExact by remember { mutableStateOf(false) }

    var noteTitle by remember { mutableStateOf("") }
    var noteTags by remember { mutableStateOf("") }
    var noteContent by remember { mutableStateOf("") }
    var noteAlways by remember { mutableStateOf(false) }

    var customInstr by remember(state.knowledgeBase.customInstructions) {
        mutableStateOf(state.knowledgeBase.customInstructions)
    }
    var testPrompt by remember { mutableStateOf("") }
    var importJsonInput by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "brain_hdr") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.accentYellow, shadowOffset = 4.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("🧠 DEDICATED ADMIN BRAIN & HOUSE PERSONAS", bgColor = p.bgCream)
                Text("Knowledge Rules (${state.knowledgeBase.rules.size}) · Notes (${state.knowledgeBase.notes.size}) · Personas (${state.housePersonas.size})", style = MaterialTheme.typography.titleMedium)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(
                        "rules" to "Prompt Rules",
                        "notes" to "Knowledge Notes",
                        "persona" to "Persona & Tester",
                        "personas" to "House Personas"
                    ).forEach { (id, label) ->
                        Surface(
                            onClick = { activeTab = id },
                            shape = RoundedCornerShape(8.dp),
                            color = if (activeTab == id) p.inkCharcoal else p.bgCream,
                            modifier = Modifier.border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                        ) {
                            Text(label, color = if (activeTab == id) p.accentYellow else p.inkCharcoal, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp))
                        }
                    }
                }
            }
        }

        when (activeTab) {
            "rules" -> {
                item(key = "add_rule") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("+ ADD PROMPT RULE", style = MaterialTheme.typography.titleSmall)
                        OutlinedTextField(value = ruleTrigger, onValueChange = { ruleTrigger = it }, label = { Text("Trigger Phrase") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = ruleKeywords, onValueChange = { ruleKeywords = it }, label = { Text("Keywords (comma separated)") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = ruleResponse, onValueChange = { ruleResponse = it }, label = { Text("Response / Grounding Context") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = ruleExact, onCheckedChange = { ruleExact = it })
                            Text("Exact-match direct reply (skips LLM)", style = MaterialTheme.typography.bodySmall)
                        }
                        ZineStampButton(
                            text = "Save Rule",
                            enabled = ruleTrigger.isNotBlank() && ruleResponse.isNotBlank(),
                            onClick = {
                                vm.saveKbRule(
                                    KbRule(
                                        id = "rule_${UUID.randomUUID().toString().take(8)}",
                                        trigger = ruleTrigger.trim(),
                                        keywords = ruleKeywords.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                                        response = ruleResponse.trim(),
                                        exactMatch = ruleExact,
                                        enabled = true,
                                        updatedAt = Instant.now().toString()
                                    )
                                )
                                ruleTrigger = ""; ruleKeywords = ""; ruleResponse = ""; ruleExact = false
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
                items(state.knowledgeBase.rules, key = { it.id }) { rule ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(rule.trigger, style = MaterialTheme.typography.titleSmall)
                            Switch(checked = rule.enabled, onCheckedChange = { en -> vm.saveKbRule(rule.copy(enabled = en)) })
                        }
                        if (rule.exactMatch) ZineTagPill("EXACT MATCH", bgColor = p.accentYellow)
                        Text(rule.response, style = MaterialTheme.typography.bodySmall)
                        ZineSecondaryButton("Delete", onClick = { vm.deleteKbRule(rule.id) })
                    }
                }
            }
            "notes" -> {
                item(key = "add_note") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("+ ADD KNOWLEDGE NOTE", style = MaterialTheme.typography.titleSmall)
                        OutlinedTextField(value = noteTitle, onValueChange = { noteTitle = it }, label = { Text("Note Title") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = noteTags, onValueChange = { noteTags = it }, label = { Text("Tags (comma separated)") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = noteContent, onValueChange = { noteContent = it }, label = { Text("Knowledge Content") }, minLines = 3, modifier = Modifier.fillMaxWidth())
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = noteAlways, onCheckedChange = { noteAlways = it })
                            Text("Always include in every chat prompt", style = MaterialTheme.typography.bodySmall)
                        }
                        ZineStampButton(
                            text = "Save Note",
                            enabled = noteTitle.isNotBlank() && noteContent.isNotBlank(),
                            onClick = {
                                vm.saveKbNote(
                                    KbNote(
                                        id = "note_${UUID.randomUUID().toString().take(8)}",
                                        title = noteTitle.trim(),
                                        tags = noteTags.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                                        content = noteContent.trim(),
                                        alwaysInclude = noteAlways,
                                        enabled = true,
                                        updatedAt = Instant.now().toString()
                                    )
                                )
                                noteTitle = ""; noteTags = ""; noteContent = ""; noteAlways = false
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
                items(state.knowledgeBase.notes, key = { it.id }) { note ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 2.dp)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(note.title, style = MaterialTheme.typography.titleSmall)
                            Switch(checked = note.enabled, onCheckedChange = { en -> vm.saveKbNote(note.copy(enabled = en)) })
                        }
                        if (note.alwaysInclude) ZineTagPill("ALWAYS INCLUDED", bgColor = p.accentYellow)
                        Text(note.content, style = MaterialTheme.typography.bodySmall)
                        ZineSecondaryButton("Delete", onClick = { vm.deleteKbNote(note.id) })
                    }
                }
            }
            "persona" -> {
                item(key = "custom_instr_card") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("GLOBAL BRAIN CUSTOM INSTRUCTIONS (${customInstr.length}/6000)", style = MaterialTheme.typography.titleSmall)
                        OutlinedTextField(
                            value = customInstr,
                            onValueChange = { customInstr = it.take(6000) },
                            minLines = 4,
                            modifier = Modifier.fillMaxWidth()
                        )
                        ZineStampButton("Save Instructions", onClick = { vm.saveKbCustomInstructions(customInstr) }, modifier = Modifier.fillMaxWidth())
                    }
                }
                item(key = "live_kb_tester") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("LIVE KB MATCH TESTER", style = MaterialTheme.typography.titleSmall)
                        OutlinedTextField(
                            value = testPrompt,
                            onValueChange = { testPrompt = it },
                            label = { Text("Enter test prompt...") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        ZineStampButton("Run Local KB Match", onClick = { vm.runKbMatchTest(testPrompt) }, modifier = Modifier.fillMaxWidth())
                        state.kbTestResult?.let { res ->
                            Text("Direct Rule: ${res.directRule?.trigger ?: "None"}", style = MaterialTheme.typography.bodySmall)
                            Text("Grounded Rules: ${res.groundedRules.size} · Matched Notes: ${res.matchedNotes.size}", style = MaterialTheme.typography.bodySmall)
                            if (res.systemAddendum.isNotBlank()) {
                                Text(res.systemAddendum, style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                            }
                        }
                    }
                }
                item(key = "json_io") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 2.dp)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("BRAIN JSON BACKUP / IMPORT", style = MaterialTheme.typography.titleSmall)
                        ZineSecondaryButton("Copy Brain JSON to Clipboard", onClick = { vm.copyToClipboard("Brain JSON", vm.exportBrainJson()) }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = importJsonInput, onValueChange = { importJsonInput = it }, label = { Text("Paste Brain JSON to import") }, modifier = Modifier.fillMaxWidth())
                        ZineStampButton("Import JSON", enabled = importJsonInput.isNotBlank(), onClick = {
                            if (vm.importBrainJson(importJsonInput)) importJsonInput = ""
                            else vm.showToast("Invalid Brain JSON!", "dark")
                        }, modifier = Modifier.fillMaxWidth())
                    }
                }
            }
            "personas" -> {
                item(key = "hp_mgr") {
                    HousePersonasManagerCard(
                        personas = state.housePersonas,
                        onSavePersona = { hp -> vm.saveHousePersona(hp) },
                        onDeletePersona = { id -> vm.deleteHousePersona(id) }
                    )
                }
            }
        }
    }
}

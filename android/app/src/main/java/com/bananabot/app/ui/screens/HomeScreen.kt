package com.bananabot.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.data.model.BananaStarterPrompts
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.TimeOfDayFlavor
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.domain.safety.SafetyGuard
import com.bananabot.app.ui.components.BadgesShelfCard
import com.bananabot.app.ui.components.ThinkingSticker
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import java.util.Calendar

@Composable
fun HomeScreen(
    state: AppUiState,
    onNavigate: (PageId) -> Unit,
    onLaunchPrompt: (String) -> Unit,
    onOpenSpotlight: (Int) -> Unit,
    onOpenPopQuiz: () -> Unit,
    onOpenHelpline: () -> Unit,
    onUnlockBadge: (ZineBadgeId) -> Unit,
    onCombo: (String) -> Unit,
    onPeekDoodle: () -> Unit
) {
    val p = ZineTheme.palette
    val tod = remember { TimeOfDayFlavor.forHour(Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) }

    var forbiddenIdx by remember { mutableStateOf<Int?>(null) }
    var thoughtIdx by remember { mutableIntStateOf(0) }
    var fortuneIdx by remember { mutableStateOf<Int?>(null) }
    var mashup by remember { mutableStateOf("Sleep-deprived pigeon CEO explaining recursion") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Editorial Zine Hero Poster
        item(key = "hero") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 5.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ZineTagPill(tod.badge, bgColor = p.accentYellow)
                    ZineTagPill("BANANABOT 1.7 · EDITION ZINE", bgColor = p.surfaceCard)
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Jai baba Dhyey ki!",
                            style = MaterialTheme.typography.displaySmall,
                            color = p.inkCharcoal
                        )
                        Text(
                            text = "Ask me whatever want bruh",
                            style = MaterialTheme.typography.headlineSmall,
                            color = p.terracotta
                        )
                    }
                    ThinkingSticker(
                        size = 78.dp,
                        bob = true,
                        onTap = {
                            onUnlockBadge(ZineBadgeId.SUSPICIOUSLY_THOUGHTFUL)
                            onCombo("Hmm!")
                        }
                    )
                }

                Text(
                    text = tod.greeting,
                    style = MaterialTheme.typography.bodyMedium,
                    color = p.mutedBrown
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.accentYellowSoft, cornerRadius = 8.dp, shadowOffset = 2.dp)
                        .padding(10.dp)
                ) {
                    Text(
                        text = "\"Don't ask how late it was when this theme was crafted — just enjoy the snacks & crispy answers.\"",
                        style = MaterialTheme.typography.bodySmall.copy(fontStyle = FontStyle.Italic)
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "— Be Habibi, Eat Shwarma",
                        style = MaterialTheme.typography.labelSmall,
                        color = p.mutedBrown
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ZineStampButton(
                        text = "Start Chatting →",
                        onClick = { onNavigate(PageId.CHAT) },
                        modifier = Modifier.weight(1.3f)
                    )
                    ZineSecondaryButton(
                        text = "Swipe Zine Deck",
                        onClick = { onNavigate(PageId.DECK) },
                        modifier = Modifier.weight(1f)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ZineSecondaryButton(
                        text = "📝 Snippets",
                        onClick = { onNavigate(PageId.SNIPPETS) },
                        modifier = Modifier.weight(1f)
                    )
                    ZineSecondaryButton(
                        text = "😂 Meme Zone",
                        onClick = { onNavigate(PageId.MEMES) },
                        modifier = Modifier.weight(1f)
                    )
                    ZineSecondaryButton(
                        text = "🧠 Pop Quiz",
                        onClick = onOpenPopQuiz,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Starter Prompts Grid
        item(key = "starters") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("QUICK ASK STARTERS", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                BananaStarterPrompts.defaults.forEach { starter ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                            .clickable { onLaunchPrompt(starter.prompt) }
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(starter.emoji, fontSize = 24.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(starter.title, style = MaterialTheme.typography.titleMedium)
                            Text(starter.subtitle, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                        }
                        ZineTagPill("ASK", bgColor = p.accentYellow)
                    }
                }
            }
        }

        // Zine Chaos Toys
        item(key = "chaos_toys") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("ZINE CHAOS TOYS", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)

                // Toy 1: Do Not Press This Peel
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
                        ZineTagPill("⚠️ FORBIDDEN TOY", bgColor = Color(0xFFFCE8E3), inkColor = Color(0xFF9B2C16))
                        ThinkingSticker(size = 46.dp, bob = forbiddenIdx != null)
                    }
                    Text("Do Not Press This Peel", style = MaterialTheme.typography.headlineSmall)
                    Text(
                        text = forbiddenIdx?.let { ZineCatalogs.FORBIDDEN_REACTIONS[it] }
                            ?: "Seriously, leave this button alone. Absolutely nothing helpful happens.",
                        style = MaterialTheme.typography.bodySmall,
                        color = p.mutedBrown
                    )
                    ZineStampButton(
                        text = if (forbiddenIdx == null) "Do Not Press" else "Press Again Anyway",
                        onClick = {
                            forbiddenIdx = if (forbiddenIdx == null) 0 else (forbiddenIdx!! + 1) % ZineCatalogs.FORBIDDEN_REACTIONS.size
                            onUnlockBadge(ZineBadgeId.DO_NOT_PRESS)
                            onUnlockBadge(ZineBadgeId.SUSPICIOUSLY_THOUGHTFUL)
                            onCombo("Rebel!")
                            onPeekDoodle()
                        },
                        bgColor = if (forbiddenIdx == null) p.crisisRed else p.accentYellow,
                        contentColor = if (forbiddenIdx == null) Color.White else p.inkCharcoal,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Text(
                        text = "Open the full Do Not Click page →",
                        style = MaterialTheme.typography.labelMedium,
                        color = p.mutedBrown,
                        modifier = Modifier.clickable { onNavigate(PageId.DO_NOT_CLICK) }
                    )
                }

                // Toy 2: Shower Thoughts + Fortune Cookie
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .zineBox(bgColor = p.surfaceCard, shadowColor = p.accentYellow, shadowOffset = 3.dp)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ZineTagPill("🚿 SHOWER THOUGHT", bgColor = p.accentYellow)
                        Text(ZineCatalogs.SHOWER_THOUGHTS[thoughtIdx], style = MaterialTheme.typography.bodySmall)
                        ZineSecondaryButton(
                            text = "Next Thought",
                            onClick = {
                                thoughtIdx = (thoughtIdx + 1) % ZineCatalogs.SHOWER_THOUGHTS.size
                                onCombo("Shower!")
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .zineBox(bgColor = p.bgCream, shadowColor = p.accentYellow, shadowOffset = 3.dp)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ZineTagPill("🥠 FORTUNE PEEL", bgColor = p.accentYellowSoft)
                        Text(
                            fortuneIdx?.let { ZineCatalogs.FORTUNES[it] } ?: "Crack open your daily potassium prophecy.",
                            style = MaterialTheme.typography.bodySmall
                        )
                        ZineStampButton(
                            text = "Crack Cookie",
                            onClick = {
                                fortuneIdx = if (fortuneIdx == null) (ZineCatalogs.FORTUNES.indices).random()
                                else (fortuneIdx!! + 1) % ZineCatalogs.FORTUNES.size
                                onUnlockBadge(ZineBadgeId.FORTUNE_SEEKER)
                                onCombo("Fortune!")
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                // Toy 3: Chaotic Mashup Spinner
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ZineTagPill("🎲 CHAOTIC MASHUP SPINNER", bgColor = p.accentYellow)
                    Text(mashup, style = MaterialTheme.typography.titleMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ZineSecondaryButton(
                            text = "Spin Mashup",
                            onClick = {
                                val a = ZineCatalogs.MASHUP_A.random()
                                val b = ZineCatalogs.MASHUP_B.random()
                                val c = ZineCatalogs.MASHUP_C.random()
                                mashup = "$a $b $c"
                                onCombo("Mashup!")
                            },
                            modifier = Modifier.weight(1f)
                        )
                        ZineStampButton(
                            text = "Ask BananaBot →",
                            onClick = { onLaunchPrompt("Give me a hilarious 4-sentence story about: $mashup") },
                            modifier = Modifier.weight(1.2f)
                        )
                    }
                }
            }
        }

        // Local Badges Shelf
        item(key = "badges") {
            BadgesShelfCard(badges = state.zineStats.badges, streakCount = state.zineStats.streakCount)
        }

        // 6 Capabilities -> Spotlight Modal
        item(key = "capabilities") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("6 CAPABILITIES · TAP FOR SPOTLIGHT", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                ZineCatalogs.CAPABILITY_SPOTLIGHT_DATA.forEachIndexed { idx, cap ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .zineBox(bgColor = p.bgCream, shadowOffset = 3.dp)
                            .clickable { onOpenSpotlight(idx) }
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            ZineTagPill(cap.index, bgColor = p.accentYellow)
                            Text("TAP SPOTLIGHT →", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        }
                        Text(cap.title, style = MaterialTheme.typography.titleMedium)
                        Text(cap.copy, style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
                    }
                }
            }
        }

        // Broadsheet Anatomy: Hash Map vs BST Specimen
        item(key = "broadsheet") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.surfaceCard, shadowOffset = 3.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ZineTagPill("BROADSHEET SPECIMEN · CS CHEAT-SHEET", bgColor = p.accentYellowSoft)
                Text("Hash Map vs. Binary Search Tree", style = MaterialTheme.typography.headlineSmall)
                HorizontalDivider(color = p.borderInk)
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text("Metric", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        Text("Lookup Speed", style = MaterialTheme.typography.bodySmall)
                        Text("Sorted Order", style = MaterialTheme.typography.bodySmall)
                        Text("Best For", style = MaterialTheme.typography.bodySmall)
                    }
                    Column(Modifier.weight(1f)) {
                        Text("Hash Map", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        Text("O(1) avg", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold))
                        Text("No", style = MaterialTheme.typography.bodySmall)
                        Text("Fast ID/key caches", style = MaterialTheme.typography.bodySmall)
                    }
                    Column(Modifier.weight(1f)) {
                        Text("Balanced BST", style = MaterialTheme.typography.labelSmall, color = p.mutedBrown)
                        Text("O(log n)", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold))
                        Text("Yes!", style = MaterialTheme.typography.bodySmall)
                        Text("Range queries", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        // Footer with Tele-MANAS 14416
        item(key = "footer") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = p.inkCharcoal, shadowOffset = 2.dp)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "BananaBot 1.7 · Zine-Core Mobile",
                    color = p.accentYellow,
                    style = MaterialTheme.typography.titleMedium
                )
                Text(
                    text = "Need someone to talk to? Hard-coded Tele-MANAS Helpline (${SafetyGuard.TELE_MANAS_SHORT} / ${SafetyGuard.TELE_MANAS_TOLL_FREE}) is free, confidential, and 24/7.",
                    color = p.bgCream,
                    style = MaterialTheme.typography.bodySmall
                )
                ZineStampButton(
                    text = "Open Tele-MANAS Info (${SafetyGuard.TELE_MANAS_SHORT})",
                    onClick = onOpenHelpline
                )
            }
        }
    }
}

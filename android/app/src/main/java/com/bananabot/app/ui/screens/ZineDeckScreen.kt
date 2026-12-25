package com.bananabot.app.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.bananabot.app.data.model.DeckTypingSpeed
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.ZINE_DECK_CATEGORIES
import com.bananabot.app.ui.components.ThinkingSticker
import com.bananabot.app.ui.components.ZineSecondaryButton
import com.bananabot.app.ui.components.ZineStampButton
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.state.AppUiState
import com.bananabot.app.ui.theme.LocalMotionMode
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

@Composable
fun ZineDeckScreen(
    state: AppUiState,
    onNavigate: (PageId) -> Unit,
    onLaunchPrompt: (String) -> Unit,
    onOpenPopQuiz: () -> Unit,
    onDeckSwiped: () -> Unit
) {
    val p = ZineTheme.palette
    val motion = LocalMotionMode.current
    var selectedCategoryIdx by remember { mutableIntStateOf(0) }
    var cardIdx by remember { mutableIntStateOf(0) }

    val category = ZINE_DECK_CATEGORIES[selectedCategoryIdx]
    val cards = category.cards
    val card = cards[cardIdx % cards.size]

    var dragX by remember { mutableFloatStateOf(0f) }
    var dragY by remember { mutableFloatStateOf(0f) }
    val animX by animateFloatAsState(targetValue = dragX, label = "deckX")
    val animY by animateFloatAsState(targetValue = dragY, label = "deckY")

    // Typewriter reveal respecting DeckTypingSpeed & MotionMode
    val typingSpeed = remember(state.liveliness.deckTypingSpeed) {
        DeckTypingSpeed.entries.firstOrNull { it.id == state.liveliness.deckTypingSpeed }
            ?: DeckTypingSpeed.SNAPPY
    }
    var visibleCount by remember(card.id) { mutableIntStateOf(0) }
    var finishedTyping by remember(card.id) { mutableStateOf(false) }

    LaunchedEffect(card.id, typingSpeed, motion) {
        if (typingSpeed == DeckTypingSpeed.INSTANT || motion != MotionMode.FULL) {
            visibleCount = card.body.length
            finishedTyping = true
        } else {
            visibleCount = 0
            finishedTyping = false
            for (i in 1..card.body.length) {
                if (finishedTyping) break
                visibleCount = i
                delay(typingSpeed.delayMs)
            }
            finishedTyping = true
        }
    }

    fun goNext() {
        dragX = 0f
        dragY = 0f
        cardIdx = (cardIdx + 1) % cards.size
        onDeckSwiped()
    }

    fun goPrev() {
        dragX = 0f
        dragY = 0f
        cardIdx = (cardIdx - 1 + cards.size) % cards.size
        onDeckSwiped()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("THE 4-WAY ZINE DECK", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                Text("Swipe Left / Right / Up / Down", style = MaterialTheme.typography.headlineMedium)
            }
            ThinkingSticker(size = 54.dp, bob = true)
        }

        // Category filter row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            ZINE_DECK_CATEGORIES.forEachIndexed { idx, cat ->
                val active = idx == selectedCategoryIdx
                Surface(
                    onClick = {
                        selectedCategoryIdx = idx
                        cardIdx = 0
                    },
                    shape = RoundedCornerShape(10.dp),
                    color = if (active) Color(cat.accentHex) else p.surfaceCard,
                    modifier = Modifier.border(
                        width = if (active) 2.5.dp else 1.5.dp,
                        color = p.borderInk,
                        shape = RoundedCornerShape(10.dp)
                    )
                ) {
                    Text(
                        text = "${cat.label} (${cat.cards.size})",
                        style = MaterialTheme.typography.labelMedium,
                        color = p.inkCharcoal,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                    )
                }
            }
        }

        // Swipeable Zine Card
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .offset { IntOffset(animX.roundToInt(), animY.roundToInt()) }
                .rotate((animX / 45f).coerceIn(-8f, 8f))
                .pointerInput(card.id) {
                    detectDragGestures(
                        onDragEnd = {
                            when {
                                dragX < -120f -> goNext()
                                dragX > 120f -> goPrev()
                                dragY < -120f -> {
                                    dragX = 0f
                                    dragY = 0f
                                    selectedCategoryIdx = (selectedCategoryIdx + 1) % ZINE_DECK_CATEGORIES.size
                                    cardIdx = 0
                                    onDeckSwiped()
                                }
                                dragY > 120f -> {
                                    dragX = 0f
                                    dragY = 0f
                                    selectedCategoryIdx = (selectedCategoryIdx - 1 + ZINE_DECK_CATEGORIES.size) % ZINE_DECK_CATEGORIES.size
                                    cardIdx = 0
                                    onDeckSwiped()
                                }
                                else -> {
                                    dragX = 0f
                                    dragY = 0f
                                }
                            }
                        },
                        onDragCancel = {
                            dragX = 0f
                            dragY = 0f
                        }
                    ) { change, dragAmount ->
                        change.consume()
                        dragX += dragAmount.x
                        dragY += dragAmount.y
                    }
                }
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .zineBox(bgColor = Color(category.accentHex).copy(alpha = 0.25f), shadowColor = p.inkCharcoal, shadowOffset = 6.dp)
                    .clickable {
                        visibleCount = card.body.length
                        finishedTyping = true
                    }
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ZineTagPill("${category.stamp} · ${card.tag}", bgColor = Color(category.accentHex))
                    ZineTagPill("${cardIdx + 1} / ${cards.size}", bgColor = p.bgCream)
                }

                Text(card.headline, style = MaterialTheme.typography.headlineMedium, color = p.inkCharcoal)

                Text(
                    text = card.body.take(visibleCount),
                    style = MaterialTheme.typography.bodyLarge,
                    color = p.inkCharcoal,
                    modifier = Modifier.height(105.dp)
                )

                if (!finishedTyping) {
                    Text(
                        text = "Tap card to reveal instantly...",
                        style = MaterialTheme.typography.labelSmall,
                        color = p.mutedBrown
                    )
                }

                card.ctaLabel?.let { label ->
                    ZineStampButton(
                        text = "$label →",
                        onClick = {
                            when {
                                card.prompt != null -> onLaunchPrompt(card.prompt)
                                card.targetPage != null -> onNavigate(card.targetPage)
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // Direction Controls
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            ZineSecondaryButton("← Prev Card", onClick = { goPrev() }, modifier = Modifier.weight(1f))
            ZineSecondaryButton("Switch Deck ↑", onClick = {
                selectedCategoryIdx = (selectedCategoryIdx + 1) % ZINE_DECK_CATEGORIES.size
                cardIdx = 0
                onDeckSwiped()
            }, modifier = Modifier.weight(1f))
            ZineStampButton("Next Card →", onClick = { goNext() }, modifier = Modifier.weight(1f))
        }

        // Pop Quiz Card
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .zineBox(bgColor = p.accentYellowSoft, shadowOffset = 3.dp)
                .clickable { onOpenPopQuiz() }
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text("🎲 Ready for a Pop Quiz Break?", style = MaterialTheme.typography.titleMedium)
                Text("25 zine brainteasers with zero repeats.", style = MaterialTheme.typography.bodySmall, color = p.mutedBrown)
            }
            ZineTagPill("PLAY NOW", bgColor = p.accentYellow)
        }
    }
}

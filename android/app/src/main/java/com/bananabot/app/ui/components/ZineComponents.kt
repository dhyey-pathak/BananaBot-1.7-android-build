package com.bananabot.app.ui.components

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bananabot.app.R
import com.bananabot.app.data.model.AuthUser
import com.bananabot.app.data.model.BANANA_AVATAR_OPTIONS
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.ui.theme.LocalMotionMode
import com.bananabot.app.ui.theme.ZineTheme
import com.bananabot.app.ui.theme.zineBox

@Composable
fun BananaMark(
    modifier: Modifier = Modifier.size(30.dp),
    peelYellow: Color = ZineTheme.palette.accentYellow,
    inkColor: Color = ZineTheme.palette.inkCharcoal
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val body = Path().apply {
            moveTo(w * 0.25f, h * 0.78f)
            cubicTo(w * 0.58f, h * 0.85f, w * 0.84f, h * 0.58f, w * 0.78f, h * 0.20f)
            cubicTo(w * 0.75f, h * 0.14f, w * 0.68f, h * 0.15f, w * 0.65f, h * 0.22f)
            cubicTo(w * 0.62f, h * 0.48f, w * 0.45f, h * 0.64f, w * 0.22f, h * 0.66f)
            close()
        }
        drawPath(body, color = peelYellow)
        drawPath(body, color = inkColor, style = Stroke(width = w * 0.08f, cap = StrokeCap.Round))
        // Stem accent
        drawLine(
            color = inkColor,
            start = Offset(w * 0.72f, h * 0.16f),
            end = Offset(w * 0.79f, h * 0.08f),
            strokeWidth = w * 0.09f,
            cap = StrokeCap.Round
        )
    }
}

@Composable
fun ThinkingSticker(
    size: Dp = 68.dp,
    bob: Boolean = false,
    tiltDeg: Float = -6f,
    modifier: Modifier = Modifier,
    onTap: (() -> Unit)? = null
) {
    val motion = LocalMotionMode.current
    val shouldBob = bob && motion == MotionMode.FULL
    val bobOffset = if (shouldBob) {
        val inf = rememberInfiniteTransition(label = "thonkBob")
        val y by inf.animateFloat(
            initialValue = -3f,
            targetValue = 3f,
            animationSpec = infiniteRepeatable(
                animation = tween(1600, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "bobY"
        )
        y
    } else 0f

    Image(
        painter = painterResource(id = R.drawable.thonk_sticker),
        contentDescription = "Thinking BananaBot sticker",
        contentScale = ContentScale.Fit,
        modifier = modifier
            .size(size)
            .offset(y = bobOffset.dp)
            .rotate(tiltDeg)
            .let { base -> if (onTap != null) base.clickable { onTap() } else base }
    )
}

@Composable
fun BananaAvatarView(
    avatarVariant: String = "classic",
    avatarDataUrl: String? = null,
    accentHex: String? = null,
    size: Dp = 40.dp,
    modifier: Modifier = Modifier
) {
    val bmp: ImageBitmap? = remember(avatarDataUrl) {
        if (!avatarDataUrl.isNullOrBlank() && avatarDataUrl.contains("base64,")) {
            runCatching {
                val b64 = avatarDataUrl.substringAfter("base64,")
                val bytes = Base64.decode(b64, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            }.getOrNull()
        } else null
    }

    val opt = BANANA_AVATAR_OPTIONS.firstOrNull { it.id == avatarVariant } ?: BANANA_AVATAR_OPTIONS.first()
    val parsedColor = remember(accentHex, opt) {
        runCatching {
            if (!accentHex.isNullOrBlank() && accentHex.startsWith("#")) {
                Color(android.graphics.Color.parseColor(accentHex))
            } else Color(opt.bgHex)
        }.getOrDefault(Color(opt.bgHex))
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(parsedColor)
            .border(2.dp, ZineTheme.palette.borderInk, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        if (bmp != null) {
            Image(
                bitmap = bmp,
                contentDescription = "Avatar",
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize()
            )
        } else {
            val emoji = when (avatarVariant) {
                "cool" -> "😎"
                "scholar" -> "🤓"
                "chef" -> "👨‍🍳"
                "mint" -> "🌿"
                "sleepy" -> "😴"
                else -> "🍌"
            }
            Text(text = emoji, fontSize = (size.value * 0.52f).sp)
        }
    }
}

@Composable
fun Base64ImageView(
    dataUrl: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop
) {
    val bitmap = remember(dataUrl) {
        if (dataUrl.isNullOrBlank()) null
        else runCatching {
            val b64 = if (dataUrl.contains("base64,")) dataUrl.substringAfter("base64,") else dataUrl
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
        }.getOrNull()
    }
    if (bitmap != null) {
        Image(
            bitmap = bitmap,
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier
        )
    }
}

@Composable
fun ZineStampButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isPrimary: Boolean = true,
    bgColor: Color? = null,
    contentColor: Color? = null
) {
    val p = ZineTheme.palette
    val container = bgColor ?: if (isPrimary) p.accentYellow else p.surfaceCard
    val ink = contentColor ?: p.inkCharcoal
    Button(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = container,
            contentColor = ink,
            disabledContainerColor = p.surfaceMuted,
            disabledContentColor = p.mutedBrown
        ),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        modifier = modifier
            .defaultMinSize(minHeight = 44.dp)
            .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 13.5.sp),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun ZineSecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    val p = ZineTheme.palette
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(10.dp),
        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 9.dp),
        modifier = modifier
            .defaultMinSize(minHeight = 44.dp)
            .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
    ) {
        Text(
            text = text,
            color = p.inkCharcoal,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun ZineTagPill(
    label: String,
    bgColor: Color = ZineTheme.palette.accentYellowSoft,
    inkColor: Color = ZineTheme.palette.inkCharcoal,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .background(bgColor, RoundedCornerShape(6.dp))
            .border(1.5.dp, ZineTheme.palette.borderInk, RoundedCornerShape(6.dp))
            .padding(horizontal = 8.dp, vertical = 3.dp)
    ) {
        Text(
            text = label,
            color = inkColor,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold)
        )
    }
}

data class ZinePickerOption<T>(
    val value: T,
    val label: String,
    val subtitle: String? = null,
    val badge: String? = null
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> ZinePickerButton(
    selectedLabel: String,
    title: String,
    options: List<ZinePickerOption<T>>,
    currentValue: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    accentBg: Color = ZineTheme.palette.surfaceCard
) {
    var open by remember { mutableStateOf(false) }
    val p = ZineTheme.palette

    Surface(
        onClick = { open = true },
        shape = RoundedCornerShape(8.dp),
        color = accentBg,
        modifier = modifier
            .defaultMinSize(minHeight = 44.dp)
            .border(2.dp, p.borderInk, RoundedCornerShape(8.dp))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = selectedLabel,
                style = MaterialTheme.typography.labelMedium,
                color = p.inkCharcoal,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f, fill = false)
            )
            Icon(
                imageVector = Icons.Default.KeyboardArrowDown,
                contentDescription = "Open $title picker",
                tint = p.inkCharcoal,
                modifier = Modifier.size(16.dp)
            )
        }
    }

    if (open) {
        ModalBottomSheet(
            onDismissRequest = { open = false },
            containerColor = p.bgCream
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = title.uppercase(),
                    style = MaterialTheme.typography.labelMedium,
                    color = p.mutedBrown
                )
                options.forEach { opt ->
                    val selected = opt.value == currentValue
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) p.accentYellowSoft else p.surfaceCard)
                            .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                            .clickable {
                                onSelect(opt.value)
                                open = false
                            }
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = opt.label,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = p.inkCharcoal
                                )
                                opt.badge?.let {
                                    ZineTagPill(label = it, bgColor = p.accentYellow)
                                }
                            }
                            opt.subtitle?.let {
                                Text(
                                    text = it,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = p.mutedBrown
                                )
                            }
                        }
                        if (selected) {
                            Icon(
                                imageVector = Icons.Default.Check,
                                contentDescription = "Selected",
                                tint = p.inkCharcoal
                            )
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
            }
        }
    }
}

@Composable
fun SiteHeaderBar(
    currentPage: PageId,
    authUser: AuthUser?,
    publicProfile: PublicProfile?,
    enlargedTabsOpen: Boolean,
    onSelectPage: (PageId) -> Unit,
    onToggleEnlargeTabs: () -> Unit,
    onFiveLogoTaps: () -> Unit
) {
    val p = ZineTheme.palette
    var tapCount by remember { mutableIntStateOf(0) }
    var lastTapAt by remember { mutableStateOf(0L) }

    val primaryTabs = remember(authUser?.isAdmin) {
        buildList {
            add(PageId.HOME)
            add(PageId.DECK)
            add(PageId.CHAT)
            add(PageId.SNIPPETS)
            add(PageId.MEMES)
            add(PageId.EXPLORE)
            add(PageId.FLAVOURS)
            add(PageId.SCRAPBOOK)
            add(PageId.DO_NOT_CLICK)
            if (authUser?.isAdmin == true) add(PageId.BRAIN)
            add(PageId.PROFILE)
            add(PageId.ABOUT)
            add(PageId.SETTINGS)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(p.headerBg)
            .statusBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .defaultMinSize(minHeight = 44.dp)
                    .clickable {
                        val now = System.currentTimeMillis()
                        if (now - lastTapAt <= 1_800L) tapCount += 1 else tapCount = 1
                        lastTapAt = now
                        if (tapCount >= 5) {
                            tapCount = 0
                            onFiveLogoTaps()
                        } else {
                            onSelectPage(PageId.HOME)
                        }
                    }
                    .padding(end = 6.dp)
            ) {
                BananaMark(modifier = Modifier.size(28.dp))
                Column {
                    Text(
                        text = "BananaBot 1.7",
                        color = p.headerInk,
                        style = MaterialTheme.typography.titleMedium.copy(fontFamily = FontFamily.Serif)
                    )
                    Text(
                        text = "ZINE-CORE · TELE-MANAS 14416",
                        color = p.accentYellow,
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp)
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Surface(
                    onClick = onToggleEnlargeTabs,
                    shape = RoundedCornerShape(8.dp),
                    color = if (enlargedTabsOpen) p.accentYellow else Color.Transparent,
                    modifier = Modifier
                        .defaultMinSize(minHeight = 38.dp)
                        .border(1.5.dp, p.accentYellow, RoundedCornerShape(8.dp))
                ) {
                    Text(
                        text = if (enlargedTabsOpen) "Shrink Tabs" else "Enlarge Tabs",
                        color = if (enlargedTabsOpen) p.inkCharcoal else p.accentYellow,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 7.dp)
                    )
                }

                BananaAvatarView(
                    avatarVariant = publicProfile?.bananaAvatarId ?: "classic",
                    avatarDataUrl = publicProfile?.avatarDataUrl,
                    accentHex = publicProfile?.accentColor,
                    size = 34.dp,
                    modifier = Modifier.clickable { onSelectPage(PageId.PROFILE) }
                )
            }
        }

        // Scrollable horizontal top tab bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(start = 12.dp, end = 12.dp, bottom = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            primaryTabs.forEach { tab ->
                val active = currentPage == tab
                Surface(
                    onClick = { onSelectPage(tab) },
                    shape = RoundedCornerShape(8.dp),
                    color = if (active) p.accentYellow else Color.Transparent,
                    modifier = Modifier
                        .defaultMinSize(minHeight = 36.dp)
                        .border(
                            1.5.dp,
                            if (active) p.borderInk else p.mutedBrown.copy(alpha = 0.55f),
                            RoundedCornerShape(8.dp)
                        )
                ) {
                    Text(
                        text = if (tab == PageId.DO_NOT_CLICK) "🔴 ${tab.shortLabel}" else tab.shortLabel,
                        color = if (active) p.inkCharcoal else p.headerInk,
                        style = MaterialTheme.typography.labelMedium,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                    )
                }
            }
        }

        // Enlarge Tabs big poster grid tray
        AnimatedVisibility(visible = enlargedTabsOpen) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.bgCream)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "BIG ZINE TABS — TAP ANY PAGE",
                    style = MaterialTheme.typography.labelMedium,
                    color = p.mutedBrown
                )
                primaryTabs.chunked(3).forEach { row ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        row.forEach { page ->
                            val isSel = page == currentPage
                            Surface(
                                onClick = { onSelectPage(page) },
                                shape = RoundedCornerShape(10.dp),
                                color = if (isSel) p.accentYellow else p.surfaceCard,
                                modifier = Modifier
                                    .weight(1f)
                                    .defaultMinSize(minHeight = 48.dp)
                                    .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                            ) {
                                Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(8.dp)) {
                                    Text(
                                        text = page.title,
                                        color = p.inkCharcoal,
                                        style = MaterialTheme.typography.labelMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                        repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }

        HorizontalDivider(thickness = 2.dp, color = p.borderInk)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MobileBottomNavBar(
    currentPage: PageId,
    isAdmin: Boolean,
    moreOpen: Boolean,
    onSelectPage: (PageId) -> Unit,
    onSetMoreOpen: (Boolean) -> Unit
) {
    val p = ZineTheme.palette
    val bottomItems = listOf(
        Triple(PageId.HOME, "🏠", "Home"),
        Triple(PageId.CHAT, "💬", "Chat"),
        Triple(PageId.SNIPPETS, "📝", "Snippets"),
        Triple(PageId.MEMES, "😂", "Memes")
    )

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(p.headerBg)
            .border(1.5.dp, p.borderInk)
            .navigationBarsPadding()
            .padding(horizontal = 8.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        bottomItems.forEach { (page, emoji, label) ->
            val active = currentPage == page
            Surface(
                onClick = { onSelectPage(page) },
                shape = RoundedCornerShape(10.dp),
                color = if (active) p.accentYellow else Color.Transparent,
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 46.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                    modifier = Modifier.padding(vertical = 4.dp)
                ) {
                    Text(text = emoji, fontSize = 15.sp)
                    Text(
                        text = label,
                        color = if (active) p.inkCharcoal else p.headerInk,
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp)
                    )
                }
            }
        }
        Surface(
            onClick = { onSetMoreOpen(true) },
            shape = RoundedCornerShape(10.dp),
            color = Color.Transparent,
            modifier = Modifier
                .weight(1f)
                .defaultMinSize(minHeight = 46.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = Modifier.padding(vertical = 4.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Menu,
                    contentDescription = "More pages",
                    tint = p.headerInk,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = "More",
                    color = p.headerInk,
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp)
                )
            }
        }
    }

    if (moreOpen) {
        val extraPages = buildList {
            add(PageId.DECK to "🃏 Zine Deck")
            add(PageId.EXPLORE to "🧭 Explore Prompts")
            add(PageId.SCRAPBOOK to "📌 Scrapbook & Corkboard")
            add(PageId.FLAVOURS to "🎨 Bot Flavours")
            add(PageId.DO_NOT_CLICK to "🔴 Do Not Click")
            if (isAdmin) add(PageId.BRAIN to "🧠 Admin Brain & Personas")
            add(PageId.PROFILE to "🍌 My Profile")
            add(PageId.ABOUT to "ℹ️ About BananaBot")
            add(PageId.SETTINGS to "⚙️ Settings")
        }
        ModalBottomSheet(
            onDismissRequest = { onSetMoreOpen(false) },
            containerColor = p.bgCream
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("ALL ZINE PAGES", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                extraPages.forEach { (page, label) ->
                    val active = currentPage == page
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (active) p.accentYellow else p.surfaceCard)
                            .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                            .clickable {
                                onSetMoreOpen(false)
                                onSelectPage(page)
                            }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(label, style = MaterialTheme.typography.titleMedium, color = p.inkCharcoal)
                        if (active) ZineTagPill("HERE", bgColor = p.bgCream)
                    }
                }
                Spacer(Modifier.height(10.dp))
            }
        }
    }
}

@Composable
fun MonkeyTermsBox(
    explanation: String?,
    isLoading: Boolean,
    onDismiss: () -> Unit
) {
    val p = ZineTheme.palette
    if (!isLoading && explanation.isNullOrBlank()) return

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 8.dp)
            .zineBox(bgColor = p.accentYellowSoft, cornerRadius = 10.dp, shadowOffset = 2.dp)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "🐒 IN MONKEY TERMS",
                style = MaterialTheme.typography.labelMedium,
                color = p.inkCharcoal
            )
            IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Default.Close, contentDescription = "Close monkey terms", modifier = Modifier.size(16.dp))
            }
        }
        if (isLoading) {
            Text("Translating big words into snack-sized English...", style = MaterialTheme.typography.bodySmall)
        } else if (!explanation.isNullOrBlank()) {
            Text(explanation, style = MaterialTheme.typography.bodyMedium, color = p.inkCharcoal)
        }
    }
}

@Composable
fun MarkdownTextView(
    text: String,
    textColor: Color = ZineTheme.palette.inkCharcoal,
    onCopyCode: ((String) -> Unit)? = null
) {
    val p = ZineTheme.palette
    val blocks = remember(text) { splitMarkdownBlocks(text) }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        blocks.forEach { block ->
            if (block.isCode) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xFF1F1D1A))
                        .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF2E2B26))
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = block.lang.ifBlank { "code" }.uppercase(),
                            color = p.accentYellow,
                            style = MaterialTheme.typography.labelSmall
                        )
                        if (onCopyCode != null) {
                            Row(
                                modifier = Modifier
                                    .clickable { onCopyCode(block.content) }
                                    .padding(horizontal = 4.dp, vertical = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy code", tint = p.accentYellow, modifier = Modifier.size(13.dp))
                                Text("Copy", color = p.accentYellow, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                    Text(
                        text = block.content,
                        color = Color(0xFFFFFBF2),
                        style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                        modifier = Modifier
                            .horizontalScroll(rememberScrollState())
                            .padding(10.dp)
                    )
                }
            } else {
                val styled = remember(block.content, textColor) {
                    parseInlineMarkdown(block.content, p.accentYellowSoft)
                }
                Text(
                    text = styled,
                    color = textColor,
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        }
    }
}

private data class MdBlock(val content: String, val isCode: Boolean, val lang: String = "")

private fun splitMarkdownBlocks(raw: String): List<MdBlock> {
    val lines = raw.lines()
    val out = mutableListOf<MdBlock>()
    val buf = StringBuilder()
    var inCode = false
    var codeLang = ""

    for (line in lines) {
        if (line.trimStart().startsWith("```")) {
            if (inCode) {
                out += MdBlock(buf.toString().trimEnd(), true, codeLang)
                buf.clear()
                inCode = false
                codeLang = ""
            } else {
                if (buf.isNotEmpty()) {
                    out += MdBlock(buf.toString().trimEnd(), false)
                    buf.clear()
                }
                inCode = true
                codeLang = line.trimStart().removePrefix("```").trim()
            }
        } else {
            if (buf.isNotEmpty()) buf.append('\n')
            buf.append(line)
        }
    }
    if (buf.isNotEmpty()) {
        out += MdBlock(buf.toString().trimEnd(), inCode, codeLang)
    }
    return out
}

private fun parseInlineMarkdown(input: String, codeBg: Color) = buildAnnotatedString {
    var i = 0
    while (i < input.length) {
        when {
            input.startsWith("**", i) -> {
                val end = input.indexOf("**", i + 2)
                if (end > i + 2) {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) {
                        append(input.substring(i + 2, end))
                    }
                    i = end + 2
                } else {
                    append("**")
                    i += 2
                }
            }
            input.startsWith("`", i) -> {
                val end = input.indexOf('`', i + 1)
                if (end > i + 1) {
                    withStyle(
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            background = codeBg,
                            fontWeight = FontWeight.SemiBold
                        )
                    ) {
                        append(" ${input.substring(i + 1, end)} ")
                    }
                    i = end + 1
                } else {
                    append('`')
                    i += 1
                }
            }
            input.startsWith("*", i) && !input.startsWith("* ", i) -> {
                val end = input.indexOf('*', i + 1)
                if (end > i + 1) {
                    withStyle(SpanStyle(fontStyle = FontStyle.Italic)) {
                        append(input.substring(i + 1, end))
                    }
                    i = end + 1
                } else {
                    append('*')
                    i += 1
                }
            }
            else -> {
                append(input[i])
                i += 1
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LongPressCopyContainer(
    isBursting: Boolean,
    onLongPress: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    val p = ZineTheme.palette
    Box(
        modifier = modifier
            .combinedClickable(
                onClick = {},
                onLongClick = onLongPress
            )
            .let {
                if (isBursting) {
                    it.border(3.dp, p.accentYellow, RoundedCornerShape(14.dp))
                } else it
            }
    ) {
        content()
        if (isBursting) {
            Text(
                text = "🍌✨🍌",
                fontSize = 18.sp,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(6.dp)
                    .background(p.accentYellow, RoundedCornerShape(8.dp))
                    .border(1.5.dp, p.borderInk, RoundedCornerShape(8.dp))
                    .padding(horizontal = 8.dp, vertical = 2.dp)
            )
        }
    }
}

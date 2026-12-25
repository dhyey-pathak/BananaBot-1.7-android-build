package com.bananabot.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.changedToUpIgnoreConsumed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.bananabot.app.data.model.DensityMode
import com.bananabot.app.data.model.FontSizeMode
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.ui.components.ComboAndDoodlesOverlay
import com.bananabot.app.ui.components.DeleteChatModal
import com.bananabot.app.ui.components.ExportChatModal
import com.bananabot.app.ui.components.FakeDiagnosticsModal
import com.bananabot.app.ui.components.FeatureSpotlightModal
import com.bananabot.app.ui.components.HelplineDialog
import com.bananabot.app.ui.components.IdleWakeUpBanner
import com.bananabot.app.ui.components.MobileBottomNavBar
import com.bananabot.app.ui.components.RageClickEasterEggOverlay
import com.bananabot.app.ui.components.SignOutBananaModal
import com.bananabot.app.ui.components.SiteHeaderBar
import com.bananabot.app.ui.components.SurprisePopQuizDialog
import com.bananabot.app.ui.components.WelcomeIntroOverlay
import com.bananabot.app.ui.components.ZineTagPill
import com.bananabot.app.ui.screens.AboutScreen
import com.bananabot.app.ui.screens.BrainAdminScreen
import com.bananabot.app.ui.screens.ChatScreen
import com.bananabot.app.ui.screens.DoNotClickScreen
import com.bananabot.app.ui.screens.ExploreScreen
import com.bananabot.app.ui.screens.FlavoursScreen
import com.bananabot.app.ui.screens.HomeScreen
import com.bananabot.app.ui.screens.MemesScreen
import com.bananabot.app.ui.screens.MyProfileScreen
import com.bananabot.app.ui.screens.PublicProfileScreen
import com.bananabot.app.ui.screens.ScrapbookScreen
import com.bananabot.app.ui.screens.SettingsScreen
import com.bananabot.app.ui.screens.SnippetsScreen
import com.bananabot.app.ui.screens.ZineDeckScreen
import com.bananabot.app.ui.state.MainViewModel
import com.bananabot.app.ui.theme.BananaBotTheme
import com.bananabot.app.ui.theme.ZineTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val vm: MainViewModel = viewModel()
            BananaBotRoot(vm = vm)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BananaBotRoot(vm: MainViewModel) {
    val state by vm.uiState.collectAsState()

    val motion = MotionMode.entries.firstOrNull { it.id == state.userSettings.motion } ?: MotionMode.FULL
    val density = DensityMode.entries.firstOrNull { it.id == state.userSettings.density } ?: DensityMode.COMFORTABLE
    val fontScale = FontSizeMode.entries.firstOrNull { it.id == state.userSettings.fontSize } ?: FontSizeMode.DEFAULT

    BackHandler(enabled = state.currentPage != PageId.HOME || state.chillModeOpen || state.popQuizOpen || state.pagesDrawerOpen) {
        vm.navigateBack()
    }

    BananaBotTheme(
        themeId = state.userSettings.theme,
        paperMood = state.liveliness.paperMood,
        motionMode = motion,
        densityMode = density,
        fontSizeMode = fontScale,
        xrayMode = state.liveliness.xrayMode,
        showGrain = state.userSettings.showGrain
    ) {
        val p = ZineTheme.palette
        val isChat = state.currentPage == PageId.CHAT

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(p.bgCream)
                // Non-blocking passive pointer tap observer for Rage-Click easter egg & Idle reset
                .pointerInput(Unit) {
                    awaitPointerEventScope {
                        while (true) {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                            if (event.changes.any { it.changedToUpIgnoreConsumed() }) {
                                vm.onGlobalTap()
                            }
                        }
                    }
                }
        ) {
            Scaffold(
                containerColor = p.bgCream,
                topBar = {
                    if (!isChat) {
                        SiteHeaderBar(
                            currentPage = state.currentPage,
                            authUser = state.authUser,
                            publicProfile = state.publicProfile,
                            enlargedTabsOpen = state.enlargedTabsOpen,
                            onSelectPage = { vm.navigateTo(it) },
                            onToggleEnlargeTabs = { vm.setEnlargedTabsOpen(!state.enlargedTabsOpen) },
                            onFiveLogoTaps = { vm.openDiagnostics() }
                        )
                    } else {
                        Spacer(Modifier.statusBarsPadding())
                    }
                },
                bottomBar = {
                    if (!isChat) {
                        MobileBottomNavBar(
                            currentPage = state.currentPage,
                            isAdmin = state.authUser?.isAdmin == true,
                            moreOpen = state.mobileMoreOpen,
                            onSelectPage = { vm.navigateTo(it) },
                            onSetMoreOpen = { vm.setMobileMoreOpen(it) }
                        )
                    }
                }
            ) { innerPadding ->
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                ) {
                    IdleWakeUpBanner(
                        visible = state.idleBannerOpen,
                        lineIndex = state.idleLineIdx,
                        onDismiss = { vm.dismissIdleWakeup() },
                        onRandomPrompt = { vm.launchRandomWakeupPrompt() }
                    )

                    AnimatedContent(
                        targetState = state.currentPage,
                        transitionSpec = {
                            if (motion == MotionMode.FULL && state.liveliness.swooshEnabled) {
                                val dir = state.navDirection
                                (slideInHorizontally(tween(220)) { w -> dir * (w / 5) } + fadeIn(tween(180)))
                                    .togetherWith(slideOutHorizontally(tween(180)) { w -> -dir * (w / 6) } + fadeOut(tween(150)))
                            } else {
                                fadeIn(tween(90)).togetherWith(fadeOut(tween(90)))
                            }
                        },
                        modifier = Modifier.weight(1f),
                        label = "routeTransition"
                    ) { page ->
                        when (page) {
                            PageId.HOME -> HomeScreen(
                                state = state,
                                onNavigate = { vm.navigateTo(it) },
                                onLaunchPrompt = { vm.launchPromptInChat(it, createNewThread = true) },
                                onOpenSpotlight = { vm.openSpotlight(it) },
                                onOpenPopQuiz = { vm.openPopQuiz() },
                                onOpenHelpline = { vm.setHelplineOpen(true) },
                                onUnlockBadge = { vm.unlockBadge(it) },
                                onCombo = { vm.emitCombo(it) },
                                onPeekDoodle = { vm.triggerPeekDoodle() }
                            )
                            PageId.DECK -> ZineDeckScreen(
                                state = state,
                                onNavigate = { vm.navigateTo(it) },
                                onLaunchPrompt = { vm.launchPromptInChat(it, createNewThread = true) },
                                onOpenPopQuiz = { vm.openPopQuiz() },
                                onDeckSwiped = {
                                    vm.recordZineStat(deckSwipes = 1)
                                    vm.unlockBadge(ZineBadgeId.FIRST_PEEL)
                                    vm.emitCombo("Deck Peel!")
                                }
                            )
                            PageId.CHAT -> ChatScreen(state = state, vm = vm)
                            PageId.SNIPPETS -> SnippetsScreen(state = state, vm = vm)
                            PageId.MEMES -> MemesScreen(state = state, vm = vm)
                            PageId.SCRAPBOOK -> ScrapbookScreen(state = state, vm = vm)
                            PageId.FLAVOURS -> FlavoursScreen(state = state, vm = vm)
                            PageId.DO_NOT_CLICK -> DoNotClickScreen(vm = vm)
                            PageId.BRAIN -> BrainAdminScreen(state = state, vm = vm)
                            PageId.EXPLORE -> ExploreScreen(
                                onLaunchPrompt = { vm.launchPromptInChat(it, createNewThread = true) }
                            )
                            PageId.PROFILE -> MyProfileScreen(state = state, vm = vm)
                            PageId.PUBLIC_PROFILE -> PublicProfileScreen(state = state, vm = vm)
                            PageId.ABOUT -> AboutScreen(state = state, vm = vm)
                            PageId.SETTINGS -> SettingsScreen(state = state, vm = vm)
                        }
                    }
                }
            }

            // Global Floating Combos, Toasts, Sneaky Corner Thonk Sticker & Hydration Reminder
            ComboAndDoodlesOverlay(
                comboVisible = state.comboVisible,
                comboCount = state.comboCount,
                comboReason = state.comboReason,
                peekVisible = state.peekDoodleVisible && state.liveliness.desktopDoodlesEnabled,
                hydrationVisible = state.hydrationReminderOpen,
                secretClubVisible = state.secretClubVisible,
                toasts = state.toasts,
                onPeekTap = {
                    vm.unlockBadge(ZineBadgeId.SUSPICIOUSLY_THOUGHTFUL)
                    vm.emitCombo("Caught Thinking!")
                },
                onDismissHydration = { vm.dismissHydrationReminder() },
                onDismissSecretClub = { vm.dismissSecretClub() }
            )

            // Persistent Chat Escape "Pages ▾" Bottom Sheet
            if (state.pagesDrawerOpen) {
                val allRoutes = buildList {
                    add(PageId.HOME to "🏠 Home")
                    add(PageId.DECK to "🃏 Zine Deck")
                    add(PageId.SNIPPETS to "📝 Snippets")
                    add(PageId.MEMES to "😂 Meme Zone & Snideos")
                    add(PageId.EXPLORE to "🧭 Explore Prompts")
                    add(PageId.SCRAPBOOK to "📌 Scrapbook & Corkboard")
                    add(PageId.FLAVOURS to "🎨 Bot Flavours")
                    add(PageId.DO_NOT_CLICK to "🔴 Do Not Click")
                    if (state.authUser?.isAdmin == true) add(PageId.BRAIN to "🧠 Admin Brain & Personas")
                    add(PageId.PROFILE to "🍌 My Profile")
                    add(PageId.ABOUT to "ℹ️ About")
                    add(PageId.SETTINGS to "⚙️ Settings")
                }
                ModalBottomSheet(
                    onDismissRequest = { vm.setPagesDrawerOpen(false) },
                    containerColor = p.bgCream
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(16.dp)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("JUMP TO ANY BANANABOT PAGE", style = MaterialTheme.typography.labelMedium, color = p.mutedBrown)
                        allRoutes.forEach { (page, label) ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .defaultMinSize(minHeight = 46.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.surfaceCard)
                                    .border(2.dp, p.borderInk, RoundedCornerShape(10.dp))
                                    .clickable { vm.navigateTo(page) }
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(label, style = MaterialTheme.typography.titleMedium)
                                ZineTagPill("OPEN", bgColor = p.accentYellow)
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                    }
                }
            }

            // Global Dialogs & Modals
            if (state.introOpen) {
                WelcomeIntroOverlay(onComplete = { target -> vm.completeIntro(target) })
            }

            if (state.popQuizOpen) {
                SurprisePopQuizDialog(
                    questionIdx = state.popQuizIdx,
                    deckPos = state.popQuizDeckPos,
                    pickedKey = state.popQuizPickedKey,
                    onPick = { vm.answerPopQuiz(it) },
                    onNext = { vm.nextPopQuizQuestion() },
                    onClose = { vm.closePopQuiz() }
                )
            }

            if (state.rageOverlayOpen) {
                RageClickEasterEggOverlay(
                    userName = state.publicProfile?.displayName
                        ?: state.authUser?.displayName?.takeIf { it.isNotBlank() && it != "Zine Explorer" }
                        ?: "bro",
                    isMuted = state.rageSfxMuted,
                    onReplaySfx = { vm.replayRageSfx() },
                    onToggleMute = { vm.toggleRageSfxMuted() },
                    onDismiss = { vm.dismissRageOverlay() }
                )
            }

            if (state.signOutModalOpen) {
                SignOutBananaModal(
                    onCancel = { vm.closeSignOutModal() },
                    onConfirmSignOut = { vm.confirmSignOut() }
                )
            }

            state.deleteTargetSession?.let { target ->
                DeleteChatModal(
                    session = target,
                    deleting = state.isDeletingSession,
                    onCancel = { vm.cancelDeleteSession() },
                    onConfirm = { vm.confirmDeleteSession() }
                )
            }

            if (state.exportModalOpen) {
                ExportChatModal(
                    statusText = state.exportStatusText,
                    onExportPdf = { vm.exportCurrentChat(asDocx = false) },
                    onExportDocx = { vm.exportCurrentChat(asDocx = true) },
                    onDismiss = { vm.setExportModalOpen(false) }
                )
            }

            if (state.diagnosticsOpen) {
                FakeDiagnosticsModal(onClose = { vm.closeDiagnostics() })
            }

            state.spotlightOpenIndex?.let { idx ->
                FeatureSpotlightModal(
                    index = idx,
                    onSelectIndex = { vm.openSpotlight(it) },
                    onLaunchPrompt = { prompt -> vm.launchPromptInChat(prompt, createNewThread = true) },
                    onClose = { vm.closeSpotlight() }
                )
            }

            if (state.helplineDialogOpen) {
                HelplineDialog(onDismiss = { vm.setHelplineOpen(false) })
            }
        }
    }
}

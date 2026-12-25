package com.bananabot.app.ui.state

import android.app.Application
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.bananabot.app.BuildConfig
import com.bananabot.app.data.audio.SfxId
import com.bananabot.app.data.audio.SfxManager
import com.bananabot.app.data.local.PreferencesStore
import com.bananabot.app.data.local.StoredCommunitySnapshot
import com.bananabot.app.data.model.ActiveFlavour
import com.bananabot.app.data.model.AuthUser
import com.bananabot.app.data.model.BUILTIN_FLAVOURS
import com.bananabot.app.data.model.BlockedUserEntry
import com.bananabot.app.data.model.ChatMessage
import com.bananabot.app.data.model.ChatServiceConfig
import com.bananabot.app.data.model.CorkboardSticker
import com.bananabot.app.data.model.DensityMode
import com.bananabot.app.data.model.FlavourDoc
import com.bananabot.app.data.model.FontSizeMode
import com.bananabot.app.data.model.HealthStatus
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.KbMatchResult
import com.bananabot.app.data.model.KbNote
import com.bananabot.app.data.model.KbRule
import com.bananabot.app.data.model.KnowledgeBase
import com.bananabot.app.data.model.LivelinessPrefs
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.ModerationReportDoc
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.MutedUserEntry
import com.bananabot.app.data.model.PageId
import com.bananabot.app.data.model.PrivateAccount
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.ReportReason
import com.bananabot.app.data.model.ResponseSource
import com.bananabot.app.data.model.RoastTone
import com.bananabot.app.data.model.STARTER_HOUSE_PERSONAS
import com.bananabot.app.data.model.ScrapbookItemDoc
import com.bananabot.app.data.model.ScrapbookLabel
import com.bananabot.app.data.model.SessionSummary
import com.bananabot.app.data.model.SharedFlavourDoc
import com.bananabot.app.data.model.SnippetCommentDoc
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.SnippetTopic
import com.bananabot.app.data.model.UserSettings
import com.bananabot.app.data.model.VibeModifier
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.data.model.ZineCatalogs
import com.bananabot.app.data.model.ZineStats
import com.bananabot.app.data.remote.BananaBotRemoteDataSource
import com.bananabot.app.data.remote.FirebaseRestDataSource
import com.bananabot.app.data.repository.ChatTurnResult
import com.bananabot.app.data.repository.CommunityRepository
import com.bananabot.app.data.repository.DefaultChatRepository
import com.bananabot.app.domain.kb.LocalKbMatcher
import com.bananabot.app.domain.safety.SafetyGuard
import com.bananabot.app.util.ChatExportUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.time.Instant
import java.util.UUID

data class ZineToastBanner(
    val id: String = UUID.randomUUID().toString(),
    val message: String,
    val tone: String = "yellow" // yellow | green | dark
)

data class AppUiState(
    val currentPage: PageId = PageId.HOME,
    val navDirection: Int = 1,
    val enlargedTabsOpen: Boolean = false,
    val pagesDrawerOpen: Boolean = false,
    val mobileMoreOpen: Boolean = false,
    val introOpen: Boolean = false,
    val spotlightOpenIndex: Int? = null,
    val diagnosticsOpen: Boolean = false,
    val signOutModalOpen: Boolean = false,
    val helplineDialogOpen: Boolean = false,
    val exportModalOpen: Boolean = false,
    val exportStatusText: String? = null,

    // Auth & Profile
    val authUser: AuthUser? = null,
    val privateAccount: PrivateAccount? = null,
    val publicProfile: PublicProfile? = null,
    val viewedPublicUsername: String? = null,
    val focusedSnippetId: String? = null,

    // Settings, Liveliness, Stats & Config
    val userSettings: UserSettings = UserSettings(),
    val liveliness: LivelinessPrefs = LivelinessPrefs(),
    val zineStats: ZineStats = ZineStats(),
    val chatConfig: ChatServiceConfig = ChatServiceConfig(),
    val activeFlavour: ActiveFlavour = ActiveFlavour(
        BUILTIN_FLAVOURS[0].id,
        BUILTIN_FLAVOURS[0].name,
        BUILTIN_FLAVOURS[0].instructions
    ),
    val personalInstructions: String = "",
    val healthStatus: HealthStatus = HealthStatus(),

    // Chat Workspace State
    val sessions: List<SessionSummary> = emptyList(),
    val activeSessionId: String? = null,
    val messages: List<ChatMessage> = emptyList(),
    val composerText: String = "",
    val isSending: Boolean = false,
    val streamStatus: String? = null,
    val partialStreamReply: String? = null,
    val partialStreamThought: String? = null,
    val vibeModifier: VibeModifier = VibeModifier.CLASSIC,
    val roastTone: RoastTone = RoastTone.NEUTRAL,
    val attachedSnippet: SnippetDoc? = null,
    val pinnedMessageId: String? = null,
    val monkeyTermsByMsgId: Map<String, String> = emptyMap(),
    val monkeyTermsLoadingIds: Set<String> = emptySet(),
    val deleteTargetSession: SessionSummary? = null,
    val isDeletingSession: Boolean = false,
    val longPressBurstMsgId: String? = null,

    // Brain (Knowledge Base) & House Personas
    val knowledgeBase: KnowledgeBase = KnowledgeBase(),
    val kbTestResult: KbMatchResult? = null,
    val housePersonas: List<HousePersonaDoc> = STARTER_HOUSE_PERSONAS,

    // Community (Snippets, Memes, Scrapbook, Flavours, Moderation)
    val snippets: List<SnippetDoc> = emptyList(),
    val comments: List<SnippetCommentDoc> = emptyList(),
    val profiles: List<PublicProfile> = emptyList(),
    val scrapbookItems: List<ScrapbookItemDoc> = emptyList(),
    val corkboardStickers: List<CorkboardSticker> = emptyList(),
    val myFlavours: List<FlavourDoc> = emptyList(),
    val sharedFlavours: List<SharedFlavourDoc> = emptyList(),
    val blockedUsers: List<BlockedUserEntry> = emptyList(),
    val mutedUsers: List<MutedUserEntry> = emptyList(),
    val reports: List<ModerationReportDoc> = emptyList(),
    val chillModeOpen: Boolean = false,
    val chillStartSnippetId: String? = null,

    // Global Playful Overlays
    val idleBannerOpen: Boolean = false,
    val idleLineIdx: Int = 0,
    val popQuizOpen: Boolean = false,
    val popQuizIdx: Int = 0,
    val popQuizDeckPos: Int = 1,
    val popQuizPickedKey: String? = null,
    val rageOverlayOpen: Boolean = false,
    val rageSfxMuted: Boolean = false,
    val comboCount: Int = 0,
    val comboReason: String = "",
    val comboVisible: Boolean = false,
    val peekDoodleVisible: Boolean = false,
    val hydrationReminderOpen: Boolean = false,
    val secretClubVisible: Boolean = false,
    val toasts: List<ZineToastBanner> = emptyList()
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val store = PreferencesStore(application)
    private val firebase = FirebaseRestDataSource()
    private val remote = BananaBotRemoteDataSource()
    private val chatRepo = DefaultChatRepository(remote)
    private val communityRepo = CommunityRepository(store, firebase)
    val sfx = SfxManager(application)

    private val _uiState = MutableStateFlow(AppUiState())
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    private val navBackStack = ArrayDeque<PageId>()
    private var activeSendJob: Job? = null
    private var comboResetJob: Job? = null
    private var peekResetJob: Job? = null
    private var burstClearJob: Job? = null
    private var idleTriggerCount = 0
    private var lastActivityMs = System.currentTimeMillis()
    private val globalTapTimestamps = ArrayDeque<Long>()
    private var lastRageTriggeredMs = 0L
    private var lastComboAtMs = 0L

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = true
        explicitNulls = false
    }

    init {
        loadInitialState()
        startBackgroundTimers()
    }

    private fun loadInitialState() {
        viewModelScope.launch {
            val config = store.loadConfig()
            val settings = store.loadUserSettings()
            val liveliness = store.loadLivelinessPrefs()
            val stats = store.loadZineStatsAndTouchStreak()
            val activeFlavour = store.loadActiveFlavour()
            val personalInstr = store.loadPersonalInstructions()
            val authUser = store.loadAuthUser() ?: ensureDefaultLocalUser()
            val privateAcc = store.loadPrivateAccount(authUser.uid) ?: PrivateAccount(
                uid = authUser.uid,
                email = authUser.email,
                isAdmin = authUser.isAdmin,
                createdAt = Instant.now().toString()
            ).also { store.savePrivateAccount(it) }
            val introOpen = !store.hasSeenIntro()
            val rageMuted = store.isRageSfxMuted()
            val stickers = store.loadCorkboardStickers()

            val sessions = store.loadSessions()
            val firstSessionId = sessions.firstOrNull()?.id
            val msgs = if (firstSessionId != null) store.loadMessages(firstSessionId) else emptyList()
            val kb = store.loadKnowledgeBase()
            val snap = communityRepo.loadSnapshot()
            val myProfile = snap.profiles.firstOrNull { it.uid == authUser.uid }

            syncAudioFlags(liveliness, settings)

            _uiState.update {
                it.copy(
                    introOpen = introOpen,
                    authUser = authUser,
                    privateAccount = privateAcc,
                    publicProfile = myProfile,
                    userSettings = settings,
                    liveliness = liveliness,
                    zineStats = stats,
                    chatConfig = config,
                    activeFlavour = activeFlavour,
                    personalInstructions = personalInstr,
                    sessions = sessions,
                    activeSessionId = firstSessionId,
                    messages = msgs,
                    knowledgeBase = kb,
                    housePersonas = snap.housePersonas,
                    snippets = snap.snippets,
                    comments = snap.comments,
                    profiles = snap.profiles,
                    scrapbookItems = snap.scrapbook.filter { item -> item.uid == authUser.uid },
                    corkboardStickers = stickers,
                    myFlavours = snap.myFlavours.filter { f -> f.ownerUid == authUser.uid },
                    sharedFlavours = snap.sharedFlavours,
                    blockedUsers = snap.blocks,
                    mutedUsers = snap.mutes,
                    reports = snap.reports,
                    rageSfxMuted = rageMuted
                )
            }

            // Remote sync in background IO
            val synced = communityRepo.syncRemoteFeedIfConfigured(authUser)
            val health = remote.fetchHealth(config).copy(
                rulesCount = kb.rules.size,
                notesCount = kb.notes.size,
                sessionsCount = sessions.size,
                defaultModel = settings.selectedModel
            )
            _uiState.update {
                it.copy(
                    snippets = synced.snippets,
                    housePersonas = synced.housePersonas,
                    healthStatus = health
                )
            }
        }
    }

    private fun ensureDefaultLocalUser(): AuthUser {
        val guestUid = store.loadGuestToken()
        val guest = AuthUser(
            uid = guestUid,
            email = "",
            displayName = "Zine Explorer",
            isGuest = true,
            isAdmin = false
        )
        store.saveAuthUser(guest)
        return guest
    }

    private fun syncAudioFlags(liveliness: LivelinessPrefs, settings: UserSettings) {
        sfx.sfxEnabled = liveliness.soundEffectsEnabled
        sfx.reducedMotion = settings.motion != MotionMode.FULL.id
    }

    private fun startBackgroundTimers() {
        // 40-second Idle Wake-Up detector loop
        viewModelScope.launch {
            while (true) {
                delay(4_000L)
                val s = _uiState.value
                val shouldCheck = s.liveliness.idleWakeUpEnabled &&
                    !s.introOpen &&
                    !s.popQuizOpen &&
                    !s.chillModeOpen &&
                    !s.isSending &&
                    !s.rageOverlayOpen &&
                    !s.idleBannerOpen &&
                    s.composerText.isBlank()
                if (shouldCheck && System.currentTimeMillis() - lastActivityMs >= 40_000L) {
                    val nextIdx = store.nextIdleWakeupIndex(ZineCatalogs.WAKEUP_LINES.size, s.idleLineIdx)
                    _uiState.update { it.copy(idleBannerOpen = true, idleLineIdx = nextIdx) }
                    sfx.playRandomReactionSfx()
                }
            }
        }

        // 18-minute Cozy Touch Grass / Hydration nudge
        viewModelScope.launch {
            delay(18 * 60_000L)
            while (true) {
                val s = _uiState.value
                if (s.liveliness.touchGrassEnabled && !s.chillModeOpen && !s.introOpen) {
                    _uiState.update { it.copy(hydrationReminderOpen = true) }
                }
                delay(18 * 60_000L)
            }
        }
    }

    // ---------- Global User Activity, Rage-Click & Secret Club ----------

    fun recordUserActivity() {
        lastActivityMs = System.currentTimeMillis()
    }

    fun onGlobalTap() {
        recordUserActivity()
        val now = System.currentTimeMillis()
        globalTapTimestamps.addLast(now)
        while (globalTapTimestamps.isNotEmpty() && now - globalTapTimestamps.first() > 2_800L) {
            globalTapTimestamps.removeFirst()
        }
        if (globalTapTimestamps.size >= 24 && now - lastRageTriggeredMs > 9_000L) {
            lastRageTriggeredMs = now
            globalTapTimestamps.clear()
            _uiState.update { it.copy(rageOverlayOpen = true) }
            if (!_uiState.value.rageSfxMuted) {
                sfx.playSfx(SfxId.RAGE_CORE, bypassPref = true)
            }
            triggerHaptic(32)
        }
    }

    fun dismissRageOverlay() {
        sfx.playSfx(SfxId.SECONDARY_CLICK)
        _uiState.update { it.copy(rageOverlayOpen = false) }
    }

    fun replayRageSfx() {
        sfx.playSfx(SfxId.RAGE_CORE, bypassPref = true, ignoreCooldown = true)
    }

    fun toggleRageSfxMuted() {
        val next = !_uiState.value.rageSfxMuted
        store.setRageSfxMuted(next)
        _uiState.update { it.copy(rageSfxMuted = next) }
        showToast(if (next) "Rage SFX muted" else "Rage SFX unmuted", "dark")
    }

    // ---------- Navigation ----------

    fun navigateTo(page: PageId, snippetId: String? = null, profileUsername: String? = null) {
        recordUserActivity()
        val current = _uiState.value.currentPage
        if (current != page) {
            navBackStack.addLast(current)
            if (navBackStack.size > 24) navBackStack.removeFirst()
            sfx.playSfx(SfxId.ROUTE_SWIPE)
        } else {
            sfx.playSfx(SfxId.SNAP_CLICK)
        }

        val curOrd = PageId.entries.indexOf(current)
        val nextOrd = PageId.entries.indexOf(page)
        val dir = if (nextOrd >= curOrd) 1 else -1

        _uiState.update {
            it.copy(
                currentPage = page,
                navDirection = dir,
                focusedSnippetId = snippetId,
                viewedPublicUsername = profileUsername ?: it.viewedPublicUsername,
                pagesDrawerOpen = false,
                mobileMoreOpen = false,
                enlargedTabsOpen = false
            )
        }

        if (page != PageId.HOME && _uiState.value.liveliness.popQuizEnabled) {
            idleTriggerCount += 1
            if (idleTriggerCount % 4 == 0) {
                openPopQuiz()
            }
        }
    }

    fun navigateBack(): Boolean {
        if (_uiState.value.chillModeOpen) {
            setChillModeOpen(false)
            return true
        }
        if (_uiState.value.popQuizOpen) {
            closePopQuiz()
            return true
        }
        if (_uiState.value.spotlightOpenIndex != null) {
            closeSpotlight()
            return true
        }
        if (_uiState.value.pagesDrawerOpen || _uiState.value.mobileMoreOpen) {
            _uiState.update { it.copy(pagesDrawerOpen = false, mobileMoreOpen = false) }
            return true
        }
        if (navBackStack.isNotEmpty()) {
            val prev = navBackStack.removeLast()
            _uiState.update { it.copy(currentPage = prev, navDirection = -1) }
            sfx.playSfx(SfxId.ROUTE_SWIPE)
            return true
        }
        if (_uiState.value.currentPage != PageId.HOME) {
            _uiState.update { it.copy(currentPage = PageId.HOME, navDirection = -1) }
            return true
        }
        return false
    }

    fun setEnlargedTabsOpen(open: Boolean) {
        sfx.playSfx(SfxId.SECONDARY_CLICK)
        _uiState.update { it.copy(enlargedTabsOpen = open) }
    }

    fun setPagesDrawerOpen(open: Boolean) {
        sfx.playSfx(SfxId.DRAWER_CHIME)
        _uiState.update { it.copy(pagesDrawerOpen = open) }
    }

    fun setMobileMoreOpen(open: Boolean) {
        sfx.playSfx(SfxId.DRAWER_CHIME)
        _uiState.update { it.copy(mobileMoreOpen = open) }
    }

    // ---------- Overlays, Intro, Spotlights, Diagnostics, Helpline ----------

    fun completeIntro(targetPage: PageId? = null) {
        store.setIntroSeen(true)
        sfx.playSfx(SfxId.REWARD_PING)
        _uiState.update { it.copy(introOpen = false) }
        if (targetPage != null) navigateTo(targetPage)
    }

    fun replayIntro() {
        sfx.playSfx(SfxId.DRAWER_CHIME)
        _uiState.update { it.copy(introOpen = true) }
    }

    fun openSpotlight(index: Int) {
        sfx.playSfx(SfxId.SNAP_CLICK)
        _uiState.update { it.copy(spotlightOpenIndex = index.coerceIn(0, ZineCatalogs.CAPABILITY_SPOTLIGHT_DATA.lastIndex)) }
    }

    fun closeSpotlight() {
        _uiState.update { it.copy(spotlightOpenIndex = null) }
    }

    fun openDiagnostics() {
        sfx.playSfx(SfxId.REWARD_PING)
        _uiState.update { it.copy(diagnosticsOpen = true) }
    }

    fun closeDiagnostics() {
        _uiState.update { it.copy(diagnosticsOpen = false) }
    }

    fun setHelplineOpen(open: Boolean) {
        _uiState.update { it.copy(helplineDialogOpen = open) }
    }

    fun setExportModalOpen(open: Boolean) {
        _uiState.update { it.copy(exportModalOpen = open, exportStatusText = null) }
    }

    fun dismissIdleWakeup() {
        recordUserActivity()
        sfx.playSfx(SfxId.SECONDARY_CLICK)
        _uiState.update { it.copy(idleBannerOpen = false) }
    }

    fun launchRandomWakeupPrompt() {
        recordUserActivity()
        val prompt = ZineCatalogs.RANDOM_WAKEUP_PROMPTS.random()
        _uiState.update { it.copy(idleBannerOpen = false) }
        launchPromptInChat(prompt)
    }

    fun dismissHydrationReminder() {
        _uiState.update { it.copy(hydrationReminderOpen = false) }
    }

    // ---------- Pop Quiz ----------

    fun openPopQuiz() {
        val ids = ZineCatalogs.POP_QUESTIONS.map { it.id }
        val curId = ZineCatalogs.POP_QUESTIONS.getOrNull(_uiState.value.popQuizIdx)?.id
        val (nextId, pos) = store.nextPopQuizDraw(ids, curId)
        val idx = ZineCatalogs.POP_QUESTIONS.indexOfFirst { it.id == nextId }.coerceAtLeast(0)
        _uiState.update {
            it.copy(
                popQuizOpen = true,
                popQuizIdx = idx,
                popQuizDeckPos = pos,
                popQuizPickedKey = null
            )
        }
        sfx.playSfx(SfxId.GASP_POP)
    }

    fun answerPopQuiz(choiceKey: String) {
        val state = _uiState.value
        if (state.popQuizPickedKey != null) return
        val q = ZineCatalogs.POP_QUESTIONS.getOrNull(state.popQuizIdx) ?: return
        _uiState.update { it.copy(popQuizPickedKey = choiceKey) }
        if (choiceKey == q.correctKey) {
            sfx.playSfx(SfxId.REWARD_PING)
            triggerHaptic(18)
            recordZineStat(quizWins = 1)
            unlockBadge(ZineBadgeId.QUIZ_ACE)
            emitCombo("Quiz Ace!")
        } else {
            sfx.playSfx(SfxId.LIP_POP)
            triggerHaptic(10)
            recordZineStat()
        }
    }

    fun nextPopQuizQuestion() {
        sfx.playSfx(SfxId.PICKER_TILE)
        openPopQuiz()
    }

    fun closePopQuiz() {
        _uiState.update { it.copy(popQuizOpen = false, popQuizPickedKey = null) }
    }

    // ---------- Gamification: Badges, Combo, Peek Doodle & Haptics ----------

    fun unlockBadge(badgeId: ZineBadgeId) {
        val (updatedStats, newlyUnlocked) = store.unlockBadge(badgeId)
        _uiState.update { it.copy(zineStats = updatedStats) }
        if (newlyUnlocked) {
            sfx.playSfx(SfxId.REWARD_DING)
            showToast("${badgeId.emoji} Badge unlocked: ${badgeId.title}!", "yellow")
        }
    }

    fun recordZineStat(
        deckSwipes: Int = 0,
        quizWins: Int = 0,
        chillViewed: Int = 0,
        longPressCopies: Int = 0,
        chatsShredded: Int = 0
    ) {
        val cur = store.loadZineStats()
        val updated = cur.copy(
            deckSwipes = cur.deckSwipes + deckSwipes,
            quizWins = cur.quizWins + quizWins,
            chillViewed = cur.chillViewed + chillViewed,
            longPressCopies = cur.longPressCopies + longPressCopies,
            chatsShredded = cur.chatsShredded + chatsShredded
        )
        store.saveZineStats(updated)
        _uiState.update { it.copy(zineStats = updated) }
        if (updated.deckSwipes >= 1) unlockBadge(ZineBadgeId.FIRST_PEEL)
        if (updated.chillViewed >= 5) unlockBadge(ZineBadgeId.CHILL_MARATHONER)
        if (updated.chatsShredded >= 1) unlockBadge(ZineBadgeId.EVIDENCE_SHREDDER)
    }

    fun emitCombo(reason: String) {
        val now = System.currentTimeMillis()
        val nextCount = if (now - lastComboAtMs <= 3_500L) _uiState.value.comboCount + 1 else 1
        lastComboAtMs = now
        _uiState.update { it.copy(comboCount = nextCount, comboReason = reason, comboVisible = nextCount >= 2) }
        comboResetJob?.cancel()
        comboResetJob = viewModelScope.launch {
            delay(3_500L)
            _uiState.update { it.copy(comboVisible = false, comboCount = 0) }
        }
    }

    fun triggerPeekDoodle() {
        if (_uiState.value.userSettings.motion != MotionMode.FULL.id) return
        _uiState.update { it.copy(peekDoodleVisible = true) }
        peekResetJob?.cancel()
        peekResetJob = viewModelScope.launch {
            delay(4_500L)
            _uiState.update { it.copy(peekDoodleVisible = false) }
        }
    }

    fun showToast(message: String, tone: String = "yellow") {
        val banner = ZineToastBanner(message = message, tone = tone)
        _uiState.update { it.copy(toasts = (it.toasts + banner).takeLast(3)) }
        viewModelScope.launch {
            delay(3_200L)
            _uiState.update { it.copy(toasts = it.toasts.filterNot { t -> t.id == banner.id }) }
        }
    }

    fun triggerHaptic(ms: Long = 12L) {
        val ctx = getApplication<Application>()
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator?.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                val v = ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                v?.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }
    }

    // ---------- Settings & Liveliness ----------

    fun updateUserSettings(transform: (UserSettings) -> UserSettings) {
        val next = transform(_uiState.value.userSettings)
        store.saveUserSettings(next)
        syncAudioFlags(_uiState.value.liveliness, next)
        _uiState.update { it.copy(userSettings = next) }
    }

    fun updateLiveliness(transform: (LivelinessPrefs) -> LivelinessPrefs) {
        val next = transform(_uiState.value.liveliness)
        store.saveLivelinessPrefs(next)
        syncAudioFlags(next, _uiState.value.userSettings)
        _uiState.update { it.copy(liveliness = next) }
    }

    fun updateChatConfig(config: ChatServiceConfig) {
        store.saveConfig(config)
        _uiState.update { it.copy(chatConfig = config) }
        showToast("Backend / AI configuration saved!", "green")
        refreshHealth()
    }

    fun savePersonalInstructions(text: String) {
        val clean = text.take(6000)
        store.savePersonalInstructions(clean)
        _uiState.update { it.copy(personalInstructions = clean) }
        showToast("Personal instructions saved!", "green")
    }

    fun selectActiveFlavour(flavour: ActiveFlavour) {
        store.saveActiveFlavour(flavour)
        sfx.playSfx(SfxId.PICKER_TILE)
        _uiState.update { it.copy(activeFlavour = flavour) }
        showToast("Active Flavour: ${flavour.name}", "yellow")
    }

    fun resetAllPreferences() {
        viewModelScope.launch {
            store.clearAllLocalAppPreferences()
            val settings = store.loadUserSettings()
            val liveliness = store.loadLivelinessPrefs()
            val flavour = store.loadActiveFlavour()
            syncAudioFlags(liveliness, settings)
            _uiState.update {
                it.copy(
                    userSettings = settings,
                    liveliness = liveliness,
                    activeFlavour = flavour,
                    personalInstructions = ""
                )
            }
            showToast("Preferences reset cleanly.", "dark")
        }
    }

    fun refreshHealth() {
        viewModelScope.launch {
            val s = _uiState.value
            val health = remote.fetchHealth(s.chatConfig).copy(
                rulesCount = s.knowledgeBase.rules.size,
                notesCount = s.knowledgeBase.notes.size,
                sessionsCount = s.sessions.size,
                defaultModel = s.userSettings.selectedModel
            )
            _uiState.update { it.copy(healthStatus = health) }
        }
    }

    // ---------- Chat Actions ----------

    fun onComposerChanged(next: String) {
        recordUserActivity()
        sfx.onTextInputChanged(next)
        val trimmedUpper = next.trim().uppercase()
        if (trimmedUpper == "BANANA" || trimmedUpper == "PEEL SECRET") {
            unlockBadge(ZineBadgeId.SECRET_BANANA)
            _uiState.update { it.copy(secretClubVisible = true) }
        }
        _uiState.update { it.copy(composerText = next) }
    }

    fun dismissSecretClub() {
        _uiState.update { it.copy(secretClubVisible = false) }
    }

    fun setVibeModifier(vibe: VibeModifier) {
        sfx.playSfx(SfxId.PICKER_TILE)
        _uiState.update { it.copy(vibeModifier = vibe) }
    }

    fun cycleRoastTone() {
        sfx.playSfx(SfxId.PICKER_MENU)
        val all = RoastTone.entries
        val next = all[(all.indexOf(_uiState.value.roastTone) + 1) % all.size]
        _uiState.update { it.copy(roastTone = next) }
    }

    fun attachSnippetToChat(snippet: SnippetDoc?) {
        _uiState.update { it.copy(attachedSnippet = snippet) }
        if (snippet != null) {
            navigateTo(PageId.CHAT)
        }
    }

    fun launchPromptInChat(prompt: String, createNewThread: Boolean = false) {
        if (createNewThread) {
            _uiState.update { it.copy(activeSessionId = null, messages = emptyList()) }
        }
        _uiState.update { it.copy(composerText = prompt) }
        navigateTo(PageId.CHAT)
        sendMessage(prompt)
    }

    fun startNewConversation() {
        activeSendJob?.cancel()
        sfx.playSfx(SfxId.SNAP_CLICK)
        sfx.resetTypingDiffTracker("")
        _uiState.update {
            it.copy(
                activeSessionId = null,
                messages = emptyList(),
                composerText = "",
                isSending = false,
                streamStatus = null,
                partialStreamReply = null,
                partialStreamThought = null,
                attachedSnippet = null,
                pinnedMessageId = null
            )
        }
    }

    fun selectSession(sessionId: String) {
        viewModelScope.launch {
            activeSendJob?.cancel()
            sfx.playSfx(SfxId.PICKER_TILE)
            val msgs = store.loadMessages(sessionId)
            _uiState.update {
                it.copy(
                    activeSessionId = sessionId,
                    messages = msgs,
                    isSending = false,
                    streamStatus = null,
                    partialStreamReply = null,
                    partialStreamThought = null
                )
            }
        }
    }

    fun renameSession(sessionId: String, newTitle: String) {
        val clean = newTitle.trim().take(60)
        if (clean.isBlank()) return
        viewModelScope.launch {
            val updated = _uiState.value.sessions.map {
                if (it.id == sessionId) it.copy(title = clean, updatedAt = Instant.now().toString()) else it
            }
            store.saveSessions(updated)
            _uiState.update { it.copy(sessions = updated) }
        }
    }

    fun promptDeleteSession(session: SessionSummary) {
        sfx.playSfx(SfxId.SNAP_CLICK)
        _uiState.update { it.copy(deleteTargetSession = session) }
    }

    fun cancelDeleteSession() {
        _uiState.update { it.copy(deleteTargetSession = null, isDeletingSession = false) }
    }

    fun confirmDeleteSession() {
        val target = _uiState.value.deleteTargetSession ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isDeletingSession = true) }
            store.deleteSessionFiles(target.id)
            val remaining = _uiState.value.sessions.filterNot { it.id == target.id }
            val wasActive = _uiState.value.activeSessionId == target.id
            val nextActive = if (wasActive) remaining.firstOrNull()?.id else _uiState.value.activeSessionId
            val nextMsgs = if (wasActive && nextActive != null) store.loadMessages(nextActive)
            else if (wasActive) emptyList() else _uiState.value.messages

            recordZineStat(chatsShredded = 1)
            unlockBadge(ZineBadgeId.EVIDENCE_SHREDDER)
            emitCombo("Shredded!")
            showToast(ZineCatalogs.POST_DELETE_TOASTS.random(), "dark")

            _uiState.update {
                it.copy(
                    sessions = remaining,
                    activeSessionId = nextActive,
                    messages = nextMsgs,
                    deleteTargetSession = null,
                    isDeletingSession = false
                )
            }
        }
    }

    fun deleteAllConversations() {
        viewModelScope.launch {
            activeSendJob?.cancel()
            store.deleteAllSessionsFiles()
            _uiState.update {
                it.copy(
                    sessions = emptyList(),
                    activeSessionId = null,
                    messages = emptyList(),
                    isSending = false
                )
            }
            showToast("All local conversations wiped.", "dark")
        }
    }

    fun sendMessage(overridePrompt: String? = null) {
        val state = _uiState.value
        val prompt = (overridePrompt ?: state.composerText).trim()
        if (prompt.isBlank() || state.isSending) return

        recordUserActivity()
        sfx.playSfx(SfxId.SNAP_CLICK)
        sfx.resetTypingDiffTracker("")
        emitCombo("Asked!")

        val nowIso = Instant.now().toString()
        val sessionId = state.activeSessionId ?: "sess_${UUID.randomUUID().toString().take(10)}"
        val userMsg = ChatMessage(
            sender = MessageSender.USER,
            text = prompt,
            sessionId = sessionId
        )
        val historyBefore = state.messages
        val updatedMessages = historyBefore + userMsg

        val existingSession = state.sessions.firstOrNull { it.id == sessionId }
        val updatedSessions = if (existingSession == null) {
            listOf(
                SessionSummary(
                    id = sessionId,
                    title = prompt.take(42).ifBlank { "Untitled Peel" },
                    createdAt = nowIso,
                    updatedAt = nowIso,
                    messageCount = updatedMessages.size
                )
            ) + state.sessions
        } else {
            state.sessions.map {
                if (it.id == sessionId) it.copy(updatedAt = nowIso, messageCount = updatedMessages.size) else it
            }
        }

        _uiState.update {
            it.copy(
                activeSessionId = sessionId,
                sessions = updatedSessions,
                messages = updatedMessages,
                composerText = if (overridePrompt == null) "" else it.composerText,
                isSending = true,
                streamStatus = "Peeling a thought...",
                partialStreamReply = null,
                partialStreamThought = null
            )
        }

        activeSendJob?.cancel()
        activeSendJob = viewModelScope.launch {
            store.saveSessions(updatedSessions)
            store.saveMessages(sessionId, updatedMessages)

            val mode = ReasoningMode.entries.firstOrNull { it.wireValue == state.userSettings.reasoningMode }
                ?: ReasoningMode.FAST

            val result = chatRepo.sendRichMessage(
                userPrompt = prompt,
                history = historyBefore,
                config = state.chatConfig,
                activeFlavour = state.activeFlavour,
                vibeModifier = state.vibeModifier,
                roastTone = state.roastTone,
                reasoningMode = mode,
                selectedModel = state.userSettings.selectedModel,
                personalInstructions = state.personalInstructions,
                knowledgeBase = state.knowledgeBase,
                attachedSnippet = state.attachedSnippet,
                sessionId = sessionId,
                onStatusUpdate = { status ->
                    _uiState.update { it.copy(streamStatus = status) }
                },
                onPartialStream = { partialReply, partialThought ->
                    _uiState.update {
                        it.copy(
                            partialStreamReply = partialReply.ifBlank { null },
                            partialStreamThought = partialThought
                        )
                    }
                }
            )

            val replyMsg = when (result) {
                is ChatTurnResult.Success -> result.message
                is ChatTurnResult.SafetyBlocked -> result.message
                is ChatTurnResult.Failure -> ChatMessage(
                    sender = MessageSender.BANANABOT,
                    text = result.userMessage,
                    source = ResponseSource.LOCAL_ERROR,
                    isError = true,
                    sessionId = sessionId
                )
            }

            val finalMsgs = _uiState.value.messages + replyMsg
            val finalSessions = _uiState.value.sessions.map {
                if (it.id == sessionId) it.copy(messageCount = finalMsgs.size, updatedAt = Instant.now().toString()) else it
            }
            store.saveMessages(sessionId, finalMsgs)
            store.saveSessions(finalSessions)
            sfx.playSfx(SfxId.REWARD_PING)

            _uiState.update {
                it.copy(
                    sessions = finalSessions,
                    messages = finalMsgs,
                    attachedSnippet = null,
                    isSending = false,
                    streamStatus = null,
                    partialStreamReply = null,
                    partialStreamThought = null
                )
            }
        }
    }

    fun stopGeneration() {
        val job = activeSendJob ?: return
        job.cancel()
        val s = _uiState.value
        val sid = s.activeSessionId
        val partial = s.partialStreamReply?.trim()
        if (!partial.isNullOrBlank() && sid != null) {
            val stoppedMsg = ChatMessage(
                sender = MessageSender.BANANABOT,
                text = partial,
                thoughtSummary = s.partialStreamThought,
                stopped = true,
                sessionId = sid
            )
            val nextMsgs = s.messages + stoppedMsg
            viewModelScope.launch { store.saveMessages(sid, nextMsgs) }
            _uiState.update {
                it.copy(
                    messages = nextMsgs,
                    isSending = false,
                    streamStatus = null,
                    partialStreamReply = null,
                    partialStreamThought = null
                )
            }
        } else {
            _uiState.update {
                it.copy(
                    isSending = false,
                    streamStatus = null,
                    partialStreamReply = null,
                    partialStreamThought = null
                )
            }
        }
    }

    fun regenerateLastResponse() {
        val s = _uiState.value
        if (s.isSending) return
        val lastUserIdx = s.messages.indexOfLast { it.sender == MessageSender.USER }
        if (lastUserIdx < 0) return
        val lastPrompt = s.messages[lastUserIdx].text
        val trimmedHistory = s.messages.take(lastUserIdx)
        _uiState.update { it.copy(messages = trimmedHistory) }
        sendMessage(lastPrompt)
    }

    fun applyChatTransform(toolLabel: String) {
        val s = _uiState.value
        val lastAi = s.messages.lastOrNull { it.sender == MessageSender.BANANABOT && !it.isError }
        if (lastAi == null) {
            showToast("Ask something first so BananaBot has an answer to remix!", "dark")
            return
        }
        val quote = SafetyGuard.sanitizeUntrustedSnippetQuote(lastAi.text, 900)
        val prompt = when (toolLabel) {
            "Plot Twist" -> "Rewrite your previous answer with an unexpected wild plot twist — keep the core facts true!\n\nPrevious answer:\n$quote"
            "TL;DR" -> "Compress your previous answer into 3 crisp, punchy TL;DR bullets:\n\n$quote"
            "Yappatron" -> "Go full enthusiastic Yappatron storyteller mode expanding on your previous answer with funny tangents!\n\n$quote"
            "Debate Yourself" -> "Play two rival debaters arguing both sides of your previous answer:\n\n$quote"
            "→ Rap Verse" -> "Turn your previous answer into a rhythmic 8-bar rap verse with crisp internal rhymes:\n\n$quote"
            "→ Group Chat" -> "Rewrite your previous answer as a chaotic 5-message friend group chat:\n\n$quote"
            "→ Meme Caption" -> "Condense your previous answer into 3 hilarious viral meme top/bottom captions:\n\n$quote"
            else -> "Turn your previous answer into an ultra-scannable 1-page exam cheat-sheet:\n\n$quote"
        }
        sendMessage(prompt)
    }

    fun togglePinnedMessage(msgId: String) {
        sfx.playSfx(SfxId.CHECKBOX_TICK)
        _uiState.update {
            it.copy(pinnedMessageId = if (it.pinnedMessageId == msgId) null else msgId)
        }
    }

    fun fetchMonkeyTermsForMessage(msg: ChatMessage) {
        if (_uiState.value.monkeyTermsLoadingIds.contains(msg.id)) return
        if (_uiState.value.monkeyTermsByMsgId.containsKey(msg.id)) {
            _uiState.update { it.copy(monkeyTermsByMsgId = it.monkeyTermsByMsgId - msg.id) }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(monkeyTermsLoadingIds = it.monkeyTermsLoadingIds + msg.id) }
            val result = remote.explainInMonkeyTerms(_uiState.value.chatConfig, msg.text, "chat reply")
            val explanation = result.getOrElse {
                "🍌 Monkey-Terms Peel: ${SafetyGuard.sanitizeUntrustedSnippetQuote(msg.text, 220)}"
            }
            sfx.playSfx(SfxId.REWARD_PING)
            _uiState.update {
                it.copy(
                    monkeyTermsLoadingIds = it.monkeyTermsLoadingIds - msg.id,
                    monkeyTermsByMsgId = it.monkeyTermsByMsgId + (msg.id to explanation)
                )
            }
        }
    }

    fun triggerLongPressCopy(msg: ChatMessage) {
        val ctx = getApplication<Application>()
        val cb = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cb?.setPrimaryClip(ClipData.newPlainText("BananaBot Reply", msg.text))
        triggerHaptic(18)
        sfx.playSfx(SfxId.REWARD_DING)
        unlockBadge(ZineBadgeId.LONG_PRESS_PRO)
        recordZineStat(longPressCopies = 1)
        emitCombo("Golden Copy!")
        _uiState.update { it.copy(longPressBurstMsgId = msg.id) }
        showToast("Copied with golden banana burst! ✨", "yellow")
        burstClearJob?.cancel()
        burstClearJob = viewModelScope.launch {
            delay(1_100L)
            _uiState.update { it.copy(longPressBurstMsgId = null) }
        }
    }

    fun saveChatMessageToScrapbook(msg: ChatMessage) {
        val user = _uiState.value.authUser ?: return
        viewModelScope.launch {
            val item = ScrapbookItemDoc(
                id = "sb_${msg.id}",
                uid = user.uid,
                kind = "answer",
                sourceId = msg.id,
                title = msg.text.lines().firstOrNull()?.take(50) ?: "BananaBot Gem",
                excerpt = SafetyGuard.sanitizeUntrustedSnippetQuote(msg.text, 320),
                label = ScrapbookLabel.SAVED.label,
                createdAt = Instant.now().toString(),
                updatedAt = Instant.now().toString()
            )
            communityRepo.saveScrapbookItem(item)
            refreshCommunitySnapshot()
            sfx.playSfx(SfxId.CHECKBOX_TICK)
            showToast("Saved answer to your Scrapbook!", "green")
        }
    }

    fun exportCurrentChat(asDocx: Boolean) {
        val s = _uiState.value
        if (s.messages.isEmpty()) {
            showToast("Nothing to export yet — ask BananaBot first!", "dark")
            return
        }
        val title = s.sessions.firstOrNull { it.id == s.activeSessionId }?.title ?: "BananaBot Chat"
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            _uiState.update { it.copy(exportStatusText = "Packing your bananas...") }
            delay(280L)
            val result = if (asDocx) {
                ChatExportUtils.exportChatToDocx(ctx, title, s.activeFlavour.name, s.userSettings.reasoningMode, s.messages)
            } else {
                ChatExportUtils.exportChatToPdf(ctx, title, s.activeFlavour.name, s.userSettings.reasoningMode, s.messages)
            }
            result.onSuccess { uri ->
                _uiState.update { it.copy(exportModalOpen = false, exportStatusText = null) }
                val mime = if (asDocx) {
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                } else {
                    "application/pdf"
                }
                ChatExportUtils.launchShareIntent(ctx, uri, mime, "Export BananaBot Chat")
            }.onFailure { err ->
                _uiState.update { it.copy(exportStatusText = "Export failed: ${err.message}") }
            }
        }
    }

    fun exportAllConversationsJson() {
        val ctx = getApplication<Application>()
        viewModelScope.launch(Dispatchers.IO) {
            val exportObj = _uiState.value.sessions.map { sess ->
                sess.title to store.loadMessages(sess.id).map { "${it.sender.name}: ${it.text}" }
            }
            val raw = json.encodeToString(exportObj)
            val cb = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            withContext(Dispatchers.Main) {
                cb?.setPrimaryClip(ClipData.newPlainText("BananaBot Export", raw))
                showToast("All ${exportObj.size} chats copied as JSON to clipboard!", "green")
            }
        }
    }

    // ---------- Brain (Knowledge Base) & House Personas ----------

    fun saveKbRule(rule: KbRule) {
        viewModelScope.launch {
            val kb = _uiState.value.knowledgeBase
            val next = kb.copy(
                rules = (kb.rules.filterNot { it.id == rule.id } + rule),
                updatedAt = Instant.now().toString()
            )
            store.saveKnowledgeBase(next)
            _uiState.update { it.copy(knowledgeBase = next) }
            showToast("Rule saved!", "green")
        }
    }

    fun deleteKbRule(ruleId: String) {
        viewModelScope.launch {
            val kb = _uiState.value.knowledgeBase
            val next = kb.copy(rules = kb.rules.filterNot { it.id == ruleId }, updatedAt = Instant.now().toString())
            store.saveKnowledgeBase(next)
            _uiState.update { it.copy(knowledgeBase = next) }
        }
    }

    fun saveKbNote(note: KbNote) {
        viewModelScope.launch {
            val kb = _uiState.value.knowledgeBase
            val next = kb.copy(
                notes = (kb.notes.filterNot { it.id == note.id } + note),
                updatedAt = Instant.now().toString()
            )
            store.saveKnowledgeBase(next)
            _uiState.update { it.copy(knowledgeBase = next) }
            showToast("Knowledge note saved!", "green")
        }
    }

    fun deleteKbNote(noteId: String) {
        viewModelScope.launch {
            val kb = _uiState.value.knowledgeBase
            val next = kb.copy(notes = kb.notes.filterNot { it.id == noteId }, updatedAt = Instant.now().toString())
            store.saveKnowledgeBase(next)
            _uiState.update { it.copy(knowledgeBase = next) }
        }
    }

    fun saveKbCustomInstructions(text: String) {
        viewModelScope.launch {
            val kb = _uiState.value.knowledgeBase.copy(
                customInstructions = text.take(6000),
                updatedAt = Instant.now().toString()
            )
            store.saveKnowledgeBase(kb)
            _uiState.update { it.copy(knowledgeBase = kb) }
            showToast("Global Brain persona updated!", "green")
        }
    }

    fun runKbMatchTest(samplePrompt: String) {
        viewModelScope.launch(Dispatchers.Default) {
            val res = LocalKbMatcher.matchKnowledgeBase(samplePrompt, _uiState.value.knowledgeBase)
            _uiState.update { it.copy(kbTestResult = res) }
        }
    }

    fun exportBrainJson(): String = json.encodeToString(_uiState.value.knowledgeBase)

    fun importBrainJson(raw: String): Boolean {
        val parsed = runCatching { json.decodeFromString<KnowledgeBase>(raw) }.getOrNull() ?: return false
        viewModelScope.launch {
            store.saveKnowledgeBase(parsed)
            _uiState.update { it.copy(knowledgeBase = parsed) }
            showToast("Imported Brain JSON cleanly!", "green")
        }
        return true
    }

    fun saveHousePersona(persona: HousePersonaDoc, onDone: (Result<Unit>) -> Unit = {}) {
        viewModelScope.launch {
            val res = communityRepo.saveHousePersona(persona)
            res.onSuccess { list ->
                _uiState.update { it.copy(housePersonas = list) }
                showToast("Persona ${persona.displayName} saved!", "green")
                onDone(Result.success(Unit))
            }.onFailure { err ->
                showToast(err.message ?: "Invalid persona", "dark")
                onDone(Result.failure(err))
            }
        }
    }

    fun deleteHousePersona(id: String) {
        viewModelScope.launch {
            val list = communityRepo.deleteHousePersona(id)
            _uiState.update { it.copy(housePersonas = list) }
            showToast("Persona deleted.", "dark")
        }
    }

    // ---------- Community: Snippets, Memes, Snideos, Scrapbook, Flavours, Profiles ----------

    private suspend fun refreshCommunitySnapshot() {
        val snap = communityRepo.loadSnapshot()
        val uid = _uiState.value.authUser?.uid
        val profile = uid?.let { u -> snap.profiles.firstOrNull { it.uid == u } }
        _uiState.update {
            it.copy(
                snippets = snap.snippets,
                comments = snap.comments,
                profiles = snap.profiles,
                publicProfile = profile ?: it.publicProfile,
                scrapbookItems = snap.scrapbook.filter { item -> item.uid == uid },
                myFlavours = snap.myFlavours.filter { f -> f.ownerUid == uid },
                sharedFlavours = snap.sharedFlavours,
                housePersonas = snap.housePersonas,
                blockedUsers = snap.blocks,
                mutedUsers = snap.mutes,
                reports = snap.reports
            )
        }
    }

    fun passWildcardQuiz() {
        val user = _uiState.value.authUser ?: return
        val currentAcc = _uiState.value.privateAccount ?: PrivateAccount(uid = user.uid, email = user.email)
        val next = currentAcc.copy(quizPassed = true)
        store.savePrivateAccount(next)
        _uiState.update { it.copy(privateAccount = next) }
        sfx.playSfx(SfxId.REWARD_PING)
        showToast("Snippets unlocked! Finish your @username profile next.", "green")
    }

    fun acceptRulesAndAge() {
        val user = _uiState.value.authUser ?: return
        val currentAcc = _uiState.value.privateAccount ?: PrivateAccount(uid = user.uid, email = user.email)
        val next = currentAcc.copy(rulesAccepted = true, ageConfirmed18Plus = true)
        store.savePrivateAccount(next)
        _uiState.update { it.copy(privateAccount = next) }
    }

    fun saveMyProfile(
        username: String,
        displayName: String,
        bio: String,
        avatarType: String,
        bananaAvatarId: String,
        avatarDataUrl: String?,
        accentColor: String,
        profileTheme: String,
        weeklyPeelOptIn: Boolean,
        onResult: (Result<Unit>) -> Unit
    ) {
        val user = _uiState.value.authUser ?: return
        val acc = (_uiState.value.privateAccount ?: PrivateAccount(uid = user.uid, email = user.email)).copy(
            rulesAccepted = true,
            ageConfirmed18Plus = true,
            quizPassed = true,
            weeklyPeelOptIn = weeklyPeelOptIn
        )
        val profile = PublicProfile(
            uid = user.uid,
            username = username.trim().lowercase(),
            displayName = displayName.trim().ifBlank { username.trim() },
            bio = bio.trim().take(180),
            avatarType = avatarType,
            bananaAvatarId = bananaAvatarId,
            avatarDataUrl = avatarDataUrl,
            accentColor = accentColor,
            profileTheme = profileTheme,
            status = "active",
            isAdmin = user.isAdmin,
            weeklyPeelOptIn = weeklyPeelOptIn,
            snippetCount = _uiState.value.snippets.count { it.authorId == user.uid },
            createdAt = _uiState.value.publicProfile?.createdAt?.ifBlank { Instant.now().toString() }
                ?: Instant.now().toString()
        )
        viewModelScope.launch {
            val res = communityRepo.saveProfileAndAccount(profile, acc)
            if (res.isSuccess) {
                refreshCommunitySnapshot()
                _uiState.update { it.copy(privateAccount = acc, publicProfile = profile) }
                sfx.playSfx(SfxId.REWARD_DING)
                showToast("Profile @${profile.username} saved!", "green")
            }
            onResult(res)
        }
    }

    fun publishSnippetOrMeme(
        kind: String,
        content: String,
        topic: SnippetTopic,
        persona: HousePersonaDoc?,
        showPersonaBadge: Boolean,
        personaBadgeLabel: String,
        imageDataUrl: String?,
        imageAlt: String?,
        videoDataUrl: String?,
        videoMimeType: String?,
        videoDurationSec: Double?,
        videoBytes: Int?,
        markAsDemo: Boolean,
        onResult: (Result<SnippetDoc>) -> Unit
    ) {
        val state = _uiState.value
        val profile = state.publicProfile ?: run {
            onResult(Result.failure(IllegalStateException("Create your @username profile first.")))
            return
        }
        viewModelScope.launch {
            val res = communityRepo.publishSnippetOrMeme(
                kind = kind,
                content = content,
                topic = topic,
                authorProfile = profile,
                persona = persona,
                showPersonaBadge = showPersonaBadge,
                personaBadgeLabel = personaBadgeLabel,
                imageDataUrl = imageDataUrl,
                imageAlt = imageAlt,
                videoDataUrl = videoDataUrl,
                videoMimeType = videoMimeType,
                videoDurationSec = videoDurationSec,
                videoBytes = videoBytes,
                markAsDemo = markAsDemo,
                authUser = state.authUser
            )
            if (res.isSuccess) {
                refreshCommunitySnapshot()
                sfx.playSfx(SfxId.REWARD_PING)
                emitCombo(if (kind == "meme") "Meme Drop!" else "Snippet!")
            }
            onResult(res)
        }
    }

    fun toggleSnippetReaction(snippetId: String, type: String) {
        val uid = _uiState.value.authUser?.uid ?: return
        sfx.playSfx(SfxId.CHECKBOX_TICK)
        viewModelScope.launch {
            communityRepo.toggleReaction(snippetId, uid, type)
            refreshCommunitySnapshot()
        }
    }

    fun editSnippet(snippetId: String, newText: String, onDone: (Result<SnippetDoc>) -> Unit = {}) {
        viewModelScope.launch {
            val res = communityRepo.editSnippetContent(snippetId, newText)
            if (res.isSuccess) refreshCommunitySnapshot()
            onDone(res)
        }
    }

    fun deleteSnippet(snippetId: String) {
        viewModelScope.launch {
            communityRepo.deleteSnippet(snippetId)
            refreshCommunitySnapshot()
            showToast("Post removed.", "dark")
        }
    }

    fun setSnippetVisibility(snippetId: String, status: String) {
        viewModelScope.launch {
            communityRepo.setSnippetVisibility(snippetId, status)
            refreshCommunitySnapshot()
        }
    }

    fun toggleSnippetDemo(snippetId: String, isDemo: Boolean) {
        viewModelScope.launch {
            communityRepo.toggleSnippetDemo(snippetId, isDemo)
            refreshCommunitySnapshot()
        }
    }

    fun addComment(snippetId: String, text: String, onDone: (Result<SnippetCommentDoc>) -> Unit = {}) {
        val profile = _uiState.value.publicProfile ?: run {
            onDone(Result.failure(IllegalStateException("Finish your profile to reply.")))
            return
        }
        viewModelScope.launch {
            val res = communityRepo.addComment(snippetId, profile, text)
            if (res.isSuccess) {
                refreshCommunitySnapshot()
                sfx.playSfx(SfxId.SNAP_CLICK)
            }
            onDone(res)
        }
    }

    fun explainSnippetInMonkeyTerms(snippet: SnippetDoc, onResult: (String) -> Unit) {
        viewModelScope.launch {
            val text = snippet.content.ifBlank { snippet.imageAlt ?: "Meme drop" }
            val res = remote.explainInMonkeyTerms(_uiState.value.chatConfig, text, "community snippet")
            onResult(res.getOrElse { "🍌 Monkey-Terms Peel: ${SafetyGuard.sanitizeUntrustedSnippetQuote(text, 200)}" })
        }
    }

    fun saveSnippetToScrapbook(snippet: SnippetDoc) {
        val uid = _uiState.value.authUser?.uid ?: return
        viewModelScope.launch {
            communityRepo.saveScrapbookItem(
                ScrapbookItemDoc(
                    id = "sb_${snippet.id}",
                    uid = uid,
                    kind = "snippet",
                    sourceId = snippet.id,
                    title = "@${snippet.displayAuthorHandle ?: snippet.authorUsername}",
                    excerpt = snippet.content.ifBlank { snippet.imageAlt ?: "Media drop" },
                    authorHandle = snippet.displayAuthorHandle ?: snippet.authorUsername,
                    topic = snippet.topic,
                    label = ScrapbookLabel.SAVED.label,
                    createdAt = Instant.now().toString(),
                    updatedAt = Instant.now().toString()
                )
            )
            refreshCommunitySnapshot()
            sfx.playSfx(SfxId.CHECKBOX_TICK)
            showToast("Pinned to Scrapbook!", "green")
        }
    }

    fun updateScrapbookItem(item: ScrapbookItemDoc) {
        viewModelScope.launch {
            communityRepo.saveScrapbookItem(item.copy(updatedAt = Instant.now().toString()))
            refreshCommunitySnapshot()
            showToast("Scrapbook note saved!", "green")
        }
    }

    fun removeScrapbookItem(id: String) {
        viewModelScope.launch {
            communityRepo.removeScrapbookItem(id)
            refreshCommunitySnapshot()
        }
    }

    fun clearAllScrapbook() {
        val uid = _uiState.value.authUser?.uid ?: return
        viewModelScope.launch {
            communityRepo.clearAllScrapbook(uid)
            refreshCommunitySnapshot()
            showToast("Scrapbook cleared.", "dark")
        }
    }

    fun addCorkboardSticker(item: com.bananabot.app.data.model.StickerPaletteItem, xPct: Float, yPct: Float) {
        val sticker = CorkboardSticker(
            uid = UUID.randomUUID().toString(),
            id = item.id,
            label = item.label,
            emoji = item.emoji,
            xPct = xPct.coerceIn(0.08f, 0.90f),
            yPct = yPct.coerceIn(0.12f, 0.88f),
            rotateDeg = (-12..12).random().toFloat()
        )
        val next = (_uiState.value.corkboardStickers + sticker).takeLast(32)
        store.saveCorkboardStickers(next)
        _uiState.update { it.copy(corkboardStickers = next) }
        sfx.playSfx(SfxId.PICKER_TILE)
        unlockBadge(ZineBadgeId.STICKER_SLAPPER)
        emitCombo("Stickered!")
    }

    fun clearCorkboardStickers() {
        store.saveCorkboardStickers(emptyList())
        _uiState.update { it.copy(corkboardStickers = emptyList()) }
    }

    // Flavours
    fun saveCustomFlavour(id: String?, name: String, instructions: String, sharePublicly: Boolean) {
        val user = _uiState.value.authUser ?: return
        val profile = _uiState.value.publicProfile
        viewModelScope.launch {
            val now = Instant.now().toString()
            val doc = FlavourDoc(
                id = id ?: "flv_${UUID.randomUUID().toString().take(10)}",
                ownerUid = user.uid,
                name = name.trim().take(48),
                instructions = instructions.trim().take(2400),
                createdAt = now,
                updatedAt = now
            )
            communityRepo.saveCustomFlavour(doc)
            if (sharePublicly && profile != null) {
                communityRepo.shareFlavourToCommunity(doc, profile)
            }
            refreshCommunitySnapshot()
            sfx.playSfx(SfxId.REWARD_DING)
            showToast("Flavour '${doc.name}' saved!", "green")
        }
    }

    fun deleteCustomFlavour(id: String) {
        viewModelScope.launch {
            communityRepo.deleteCustomFlavour(id)
            refreshCommunitySnapshot()
        }
    }

    fun shareFlavourToCommunity(flavour: FlavourDoc) {
        val profile = _uiState.value.publicProfile ?: run {
            showToast("Finish your @username profile first to share publicly.", "dark")
            return
        }
        viewModelScope.launch {
            communityRepo.shareFlavourToCommunity(flavour, profile)
            refreshCommunitySnapshot()
            showToast("Shared '${flavour.name}' to Community Flavours!", "green")
        }
    }

    fun removeSharedFlavour(sharedId: String) {
        viewModelScope.launch {
            communityRepo.removeSharedFlavour(sharedId)
            refreshCommunitySnapshot()
        }
    }

    fun blockOrMuteUser(uid: String, username: String, isBlock: Boolean, remove: Boolean = false) {
        viewModelScope.launch {
            communityRepo.blockOrMute(uid, username, isBlock, remove)
            refreshCommunitySnapshot()
            val verb = if (isBlock) if (remove) "Unblocked" else "Blocked" else if (remove) "Unmuted" else "Muted"
            showToast("$verb @$username", "dark")
        }
    }

    fun submitReport(
        targetType: String,
        targetId: String,
        snippetId: String?,
        targetAuthorId: String,
        targetUsername: String,
        reason: ReportReason,
        details: String
    ) {
        val reporter = _uiState.value.publicProfile ?: return
        viewModelScope.launch {
            communityRepo.submitReport(reporter, targetType, targetId, snippetId, targetAuthorId, targetUsername, reason, details)
            refreshCommunitySnapshot()
            showToast("Report logged for moderators.", "dark")
        }
    }

    fun updateReportStatus(reportId: String, status: String) {
        viewModelScope.launch {
            communityRepo.updateReportStatus(reportId, status)
            refreshCommunitySnapshot()
        }
    }

    fun setChillModeOpen(open: Boolean, startSnippetId: String? = null) {
        sfx.chillModeOpen = open
        _uiState.update { it.copy(chillModeOpen = open, chillStartSnippetId = startSnippetId) }
    }

    // ---------- Auth & Admin ----------

    fun signInWithEmail(email: String, password: String, createAccount: Boolean, onDone: (Result<Unit>) -> Unit) {
        viewModelScope.launch {
            val res = firebase.signInWithEmailPassword(email, password, createAccount)
            res.onSuccess { auth ->
                store.saveAuthUser(auth)
                val acc = store.loadPrivateAccount(auth.uid) ?: PrivateAccount(
                    uid = auth.uid,
                    email = auth.email,
                    isAdmin = auth.isAdmin,
                    createdAt = Instant.now().toString()
                ).also { store.savePrivateAccount(it) }
                _uiState.update { it.copy(authUser = auth, privateAccount = acc) }
                refreshCommunitySnapshot()
                showToast("Signed in as ${auth.displayName}!", "green")
                onDone(Result.success(Unit))
            }.onFailure { err ->
                onDone(Result.failure(err))
            }
        }
    }

    fun toggleDemoAdminPrivileges(enable: Boolean) {
        val user = _uiState.value.authUser ?: return
        val nextUser = user.copy(isAdmin = enable)
        store.saveAuthUser(nextUser)
        val nextAcc = (_uiState.value.privateAccount ?: PrivateAccount(uid = user.uid)).copy(isAdmin = enable)
        store.savePrivateAccount(nextAcc)
        _uiState.update { it.copy(authUser = nextUser, privateAccount = nextAcc) }
        showToast(if (enable) "Admin Lab tools enabled" else "Admin Lab tools hidden", "dark")
    }

    fun openSignOutModal() {
        sfx.playSfx(SfxId.SNAP_CLICK)
        _uiState.update { it.copy(signOutModalOpen = true) }
    }

    fun closeSignOutModal() {
        _uiState.update { it.copy(signOutModalOpen = false) }
    }

    fun confirmSignOut() {
        val guest = ensureDefaultLocalUser()
        _uiState.update {
            it.copy(
                signOutModalOpen = false,
                authUser = guest,
                publicProfile = null
            )
        }
        showToast("Signed out cleanly — switched back to local guest zine mode.", "dark")
    }

    fun deleteAccountCompletely() {
        val uid = _uiState.value.authUser?.uid ?: return
        viewModelScope.launch {
            store.deleteAccountLocal(uid)
            val guest = ensureDefaultLocalUser()
            _uiState.update {
                it.copy(
                    authUser = guest,
                    publicProfile = null,
                    privateAccount = PrivateAccount(uid = guest.uid, createdAt = Instant.now().toString())
                )
            }
            navigateTo(PageId.HOME)
            showToast("Account deleted locally.", "dark")
        }
    }

    fun buildWeeklyPeelRecap() = communityRepo.buildWeeklyPeelRecap(
        StoredCommunitySnapshot(
            snippets = _uiState.value.snippets,
            comments = _uiState.value.comments,
            profiles = _uiState.value.profiles,
            housePersonas = _uiState.value.housePersonas
        )
    )

    fun compressImageUri(uri: Uri, onResult: (Result<Triple<String, Int, Int>>) -> Unit) {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            onResult(ChatExportUtils.compressUriToBase64Jpeg(ctx, uri))
        }
    }

    fun copyToClipboard(label: String, text: String) {
        val ctx = getApplication<Application>()
        val cb = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cb?.setPrimaryClip(ClipData.newPlainText(label, text))
        sfx.playSfx(SfxId.CHECKBOX_TICK)
        showToast("$label copied!", "yellow")
    }

    override fun onCleared() {
        super.onCleared()
        activeSendJob?.cancel()
        sfx.release()
    }
}

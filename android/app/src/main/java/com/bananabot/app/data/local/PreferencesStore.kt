package com.bananabot.app.data.local

import android.content.Context
import com.bananabot.app.BuildConfig
import com.bananabot.app.data.model.ActiveFlavour
import com.bananabot.app.data.model.AuthUser
import com.bananabot.app.data.model.BUILTIN_FLAVOURS
import com.bananabot.app.data.model.BananaFlavour
import com.bananabot.app.data.model.BlockedUserEntry
import com.bananabot.app.data.model.ChatMessage
import com.bananabot.app.data.model.ChatServiceConfig
import com.bananabot.app.data.model.CorkboardSticker
import com.bananabot.app.data.model.FlavourDoc
import com.bananabot.app.data.model.HousePersonaDoc
import com.bananabot.app.data.model.InviteCodeDoc
import com.bananabot.app.data.model.KbSourceRef
import com.bananabot.app.data.model.KnowledgeBase
import com.bananabot.app.data.model.LivelinessPrefs
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.ModerationReportDoc
import com.bananabot.app.data.model.MutedUserEntry
import com.bananabot.app.data.model.PrivateAccount
import com.bananabot.app.data.model.PublicProfile
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.ResponseSource
import com.bananabot.app.data.model.STARTER_HOUSE_PERSONAS
import com.bananabot.app.data.model.ScrapbookItemDoc
import com.bananabot.app.data.model.SessionSummary
import com.bananabot.app.data.model.SharedFlavourDoc
import com.bananabot.app.data.model.SnippetCommentDoc
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.SnippetSourceRef
import com.bananabot.app.data.model.UserSettings
import com.bananabot.app.data.model.ZineBadgeId
import com.bananabot.app.data.model.ZineStats
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID

@Serializable
data class StoredChatMessage(
    val id: String,
    val sender: String,
    val text: String,
    val timestampMillis: Long,
    val source: String,
    val modelLabel: String? = null,
    val isError: Boolean = false,
    val fallbackNotice: String? = null,
    val thoughtSummary: String? = null,
    val thinkingLevel: String? = null,
    val mode: String? = null,
    val kbSources: List<KbSourceRef> = emptyList(),
    val snippetSources: List<SnippetSourceRef> = emptyList(),
    val stopped: Boolean = false,
    val sessionId: String? = null
)

@Serializable
data class StoredCommunitySnapshot(
    val snippets: List<SnippetDoc> = emptyList(),
    val comments: List<SnippetCommentDoc> = emptyList(),
    val profiles: List<PublicProfile> = emptyList(),
    val scrapbook: List<ScrapbookItemDoc> = emptyList(),
    val myFlavours: List<FlavourDoc> = emptyList(),
    val sharedFlavours: List<SharedFlavourDoc> = emptyList(),
    val housePersonas: List<HousePersonaDoc> = STARTER_HOUSE_PERSONAS,
    val blocks: List<BlockedUserEntry> = emptyList(),
    val mutes: List<MutedUserEntry> = emptyList(),
    val reports: List<ModerationReportDoc> = emptyList(),
    val invites: List<InviteCodeDoc> = emptyList()
)

class PreferencesStore(context: Context) {

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("bananabot_zine_prefs_v2", Context.MODE_PRIVATE)
    private val dataDir = File(appContext.filesDir, "bananabot_store").apply { mkdirs() }

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false
    }

    // ---------- Service Config ----------

    fun loadConfig(): ChatServiceConfig = ChatServiceConfig(
        customEndpointUrl = prefs.getString(KEY_CUSTOM_ENDPOINT, BuildConfig.BANANABOT_ENDPOINT)
            ?: BuildConfig.BANANABOT_ENDPOINT,
        authToken = prefs.getString(KEY_AUTH_TOKEN, "") ?: "",
        geminiApiKey = prefs.getString(KEY_GEMINI_KEY, BuildConfig.GEMINI_API_KEY)
            ?: BuildConfig.GEMINI_API_KEY,
        geminiModel = prefs.getString(KEY_GEMINI_MODEL, BuildConfig.GEMINI_FALLBACK_MODEL)
            ?: BuildConfig.GEMINI_FALLBACK_MODEL,
        forceFallbackSimulation = prefs.getBoolean(KEY_FORCE_FALLBACK, false),
        requestTimeoutSeconds = prefs.getInt(KEY_TIMEOUT_SEC, 22)
    )

    fun saveConfig(config: ChatServiceConfig) {
        prefs.edit()
            .putString(KEY_CUSTOM_ENDPOINT, config.customEndpointUrl.trim())
            .putString(KEY_AUTH_TOKEN, config.authToken.trim())
            .putString(KEY_GEMINI_KEY, config.geminiApiKey.trim())
            .putString(KEY_GEMINI_MODEL, config.geminiModel.trim().ifBlank { BuildConfig.GEMINI_FALLBACK_MODEL })
            .putBoolean(KEY_FORCE_FALLBACK, config.forceFallbackSimulation)
            .putInt(KEY_TIMEOUT_SEC, config.requestTimeoutSeconds.coerceIn(8, 60))
            .apply()
    }

    // ---------- Core User Settings & Active Flavour ----------

    fun loadUserSettings(): UserSettings {
        val raw = prefs.getString(KEY_USER_SETTINGS, null)
        return raw?.let { runCatching { json.decodeFromString<UserSettings>(it) }.getOrNull() }
            ?: UserSettings()
    }

    fun saveUserSettings(settings: UserSettings) {
        prefs.edit().putString(KEY_USER_SETTINGS, json.encodeToString(settings)).apply()
    }

    fun loadActiveFlavour(): ActiveFlavour {
        val raw = prefs.getString(KEY_ACTIVE_FLAVOUR, null)
        val decoded = raw?.let { runCatching { json.decodeFromString<ActiveFlavour>(it) }.getOrNull() }
        if (decoded != null) return decoded
        val first = BUILTIN_FLAVOURS.first()
        return ActiveFlavour(first.id, first.name, first.instructions)
    }

    fun saveActiveFlavour(flavour: ActiveFlavour) {
        prefs.edit().putString(KEY_ACTIVE_FLAVOUR, json.encodeToString(flavour)).apply()
    }

    fun loadPersonalInstructions(): String = prefs.getString(KEY_PERSONAL_INSTRUCTIONS, "") ?: ""

    fun savePersonalInstructions(text: String) {
        prefs.edit().putString(KEY_PERSONAL_INSTRUCTIONS, text.take(6000)).apply()
    }

    // Legacy accessors kept for clean compatibility
    fun loadSelectedFlavour(): BananaFlavour {
        val raw = prefs.getString(KEY_FLAVOUR, BananaFlavour.CLASSIC.id)
        return BananaFlavour.entries.firstOrNull { it.id == raw } ?: BananaFlavour.CLASSIC
    }

    fun saveSelectedFlavour(flavour: BananaFlavour) {
        prefs.edit().putString(KEY_FLAVOUR, flavour.id).apply()
    }

    fun loadReasoningMode(): ReasoningMode {
        val raw = prefs.getString(KEY_REASONING_MODE, ReasoningMode.FAST.wireValue)
        return ReasoningMode.entries.firstOrNull { it.wireValue == raw } ?: ReasoningMode.FAST
    }

    fun saveReasoningMode(mode: ReasoningMode) {
        prefs.edit().putString(KEY_REASONING_MODE, mode.wireValue).apply()
    }

    // ---------- Liveliness, Intro, Mute, Streak & Badges ----------

    fun loadLivelinessPrefs(): LivelinessPrefs {
        val raw = prefs.getString(KEY_LIVELINESS_PREFS, null)
        return raw?.let { runCatching { json.decodeFromString<LivelinessPrefs>(it) }.getOrNull() }
            ?: LivelinessPrefs()
    }

    fun saveLivelinessPrefs(liveliness: LivelinessPrefs) {
        prefs.edit().putString(KEY_LIVELINESS_PREFS, json.encodeToString(liveliness)).apply()
    }

    fun hasSeenIntro(): Boolean = prefs.getBoolean(KEY_INTRO_SEEN, false)
    fun setIntroSeen(seen: Boolean) {
        prefs.edit().putBoolean(KEY_INTRO_SEEN, seen).apply()
    }

    fun isRageSfxMuted(): Boolean = prefs.getBoolean(KEY_RAGE_MUTED, false)
    fun setRageSfxMuted(muted: Boolean) {
        prefs.edit().putBoolean(KEY_RAGE_MUTED, muted).apply()
    }

    fun loadGuestToken(): String {
        val existing = prefs.getString(KEY_GUEST_TOKEN, null)
        if (!existing.isNullOrBlank()) return existing
        val created = "guest-${UUID.randomUUID()}"
        prefs.edit().putString(KEY_GUEST_TOKEN, created).apply()
        return created
    }

    fun loadAuthUser(): AuthUser? {
        val raw = prefs.getString(KEY_AUTH_USER, null) ?: return null
        return runCatching { json.decodeFromString<AuthUser>(raw) }.getOrNull()
    }

    fun saveAuthUser(user: AuthUser?) {
        if (user == null) {
            prefs.edit().remove(KEY_AUTH_USER).apply()
        } else {
            prefs.edit().putString(KEY_AUTH_USER, json.encodeToString(user)).apply()
        }
    }

    fun loadPrivateAccount(uid: String): PrivateAccount? {
        val raw = prefs.getString("${KEY_PRIVATE_ACCT_PREFIX}$uid", null) ?: return null
        return runCatching { json.decodeFromString<PrivateAccount>(raw) }.getOrNull()
    }

    fun savePrivateAccount(account: PrivateAccount?) {
        val uid = account?.uid ?: return
        prefs.edit().putString("${KEY_PRIVATE_ACCT_PREFIX}$uid", json.encodeToString(account)).apply()
    }

    fun deleteAccountLocal(uid: String) {
        prefs.edit()
            .remove("${KEY_PRIVATE_ACCT_PREFIX}$uid")
            .remove(KEY_AUTH_USER)
            .apply()
    }

    fun loadZineStatsAndTouchStreak(): ZineStats {
        val raw = prefs.getString(KEY_ZINE_STATS, null)
        val current = raw?.let { runCatching { json.decodeFromString<ZineStats>(it) }.getOrNull() } ?: ZineStats()
        val today = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE)
        if (current.lastVisitDate == today) return current
        val yesterday = LocalDate.now().minusDays(1).format(DateTimeFormatter.ISO_LOCAL_DATE)
        val nextStreak = when (current.lastVisitDate) {
            yesterday -> current.streakCount + 1
            "" -> 1
            else -> 1
        }
        val updated = current.copy(streakCount = nextStreak, lastVisitDate = today)
        saveZineStats(updated)
        return updated
    }

    fun loadZineStats(): ZineStats {
        val raw = prefs.getString(KEY_ZINE_STATS, null)
        return raw?.let { runCatching { json.decodeFromString<ZineStats>(it) }.getOrNull() } ?: ZineStats()
    }

    fun saveZineStats(stats: ZineStats) {
        prefs.edit().putString(KEY_ZINE_STATS, json.encodeToString(stats)).apply()
    }

    fun unlockBadge(badgeId: ZineBadgeId): Pair<ZineStats, Boolean> {
        val current = loadZineStats()
        if (badgeId.id in current.badges) return current to false
        val updated = current.copy(badges = current.badges + badgeId.id)
        saveZineStats(updated)
        return updated to true
    }

    // ---------- Corkboard Stickers ----------

    fun loadCorkboardStickers(): List<CorkboardSticker> {
        val raw = prefs.getString(KEY_CORKBOARD_STICKERS, null) ?: return emptyList()
        return runCatching { json.decodeFromString<List<CorkboardSticker>>(raw) }.getOrDefault(emptyList())
    }

    fun saveCorkboardStickers(stickers: List<CorkboardSticker>) {
        prefs.edit().putString(KEY_CORKBOARD_STICKERS, json.encodeToString(stickers.take(40))).apply()
    }

    // ---------- Shuffle Queues (Non-repeating Pop Quiz & Idle Roasts) ----------

    fun nextIdleWakeupIndex(totalCount: Int, currentIdx: Int?): Int {
        if (totalCount <= 1) return 0
        val rawQueue = prefs.getString(KEY_IDLE_QUEUE, null)
        var queue = rawQueue?.let { runCatching { json.decodeFromString<List<Int>>(it) }.getOrNull() }
            .orEmpty()
            .filter { it in 0 until totalCount }
            .distinct()
            .toMutableList()
        val lastIdx = currentIdx ?: prefs.getInt(KEY_IDLE_LAST, -1).takeIf { it in 0 until totalCount }
        if (queue.isEmpty()) {
            queue = (0 until totalCount).shuffled().toMutableList()
        }
        if (queue.size > 1 && lastIdx != null && queue[0] == lastIdx) {
            val swap = 1 + (0 until (queue.size - 1)).random()
            val tmp = queue[0]
            queue[0] = queue[swap]
            queue[swap] = tmp
        }
        val next = queue.removeAt(0)
        prefs.edit()
            .putString(KEY_IDLE_QUEUE, json.encodeToString(queue))
            .putInt(KEY_IDLE_LAST, next)
            .apply()
        return next
    }

    fun nextPopQuizDraw(validIds: List<String>, currentId: String?): Pair<String, Int> {
        if (validIds.isEmpty()) return "" to 1
        val validSet = validIds.toSet()
        val lastId = currentId ?: prefs.getString(KEY_QUIZ_LAST, null)?.takeIf { it in validSet }
        var seen = prefs.getString(KEY_QUIZ_SEEN, null)
            ?.let { runCatching { json.decodeFromString<List<String>>(it) }.getOrNull() }
            .orEmpty()
            .filter { it in validSet }
            .distinct()
            .toMutableList()
        val seenSet = seen.toMutableSet()
        var queue = prefs.getString(KEY_QUIZ_QUEUE, null)
            ?.let { runCatching { json.decodeFromString<List<String>>(it) }.getOrNull() }
            .orEmpty()
            .filter { it in validSet && it !in seenSet }
            .distinct()
            .toMutableList()

        if (queue.isEmpty()) {
            val remaining = validIds.filter { it !in seenSet }
            if (remaining.isNotEmpty()) {
                queue = remaining.shuffled().toMutableList()
            } else {
                seen = mutableListOf()
                seenSet.clear()
                queue = validIds.shuffled().toMutableList()
            }
        }
        if (queue.size > 1 && lastId != null && queue[0] == lastId) {
            val swap = 1 + (0 until (queue.size - 1)).random()
            val tmp = queue[0]
            queue[0] = queue[swap]
            queue[swap] = tmp
        }
        val nextId = queue.removeAt(0)
        if (seenSet.add(nextId)) seen.add(nextId)
        prefs.edit()
            .putString(KEY_QUIZ_QUEUE, json.encodeToString(queue))
            .putString(KEY_QUIZ_SEEN, json.encodeToString(seen))
            .putString(KEY_QUIZ_LAST, nextId)
            .apply()
        return nextId to seen.size
    }

    // ---------- File-Backed Persistence (Off Main Thread via Dispatchers.IO) ----------

    suspend fun loadSessions(): List<SessionSummary> = withContext(Dispatchers.IO) {
        readJsonFile("sessions.json", emptyList())
    }

    suspend fun saveSessions(sessions: List<SessionSummary>) = withContext(Dispatchers.IO) {
        writeJsonFile("sessions.json", sessions)
    }

    suspend fun loadMessages(sessionId: String): List<ChatMessage> = withContext(Dispatchers.IO) {
        val raw = readJsonFile<List<StoredChatMessage>>("chat_${safeFileKey(sessionId)}.json", emptyList())
        raw.map { s ->
            ChatMessage(
                id = s.id,
                sender = MessageSender.entries.firstOrNull { it.name == s.sender } ?: MessageSender.BANANABOT,
                text = s.text,
                timestampMillis = s.timestampMillis,
                source = ResponseSource.entries.firstOrNull { it.name == s.source } ?: ResponseSource.CUSTOM_BANANABOT,
                modelLabel = s.modelLabel,
                isError = s.isError,
                fallbackNotice = s.fallbackNotice,
                thoughtSummary = s.thoughtSummary,
                thinkingLevel = s.thinkingLevel,
                mode = s.mode,
                kbSources = s.kbSources,
                snippetSources = s.snippetSources,
                stopped = s.stopped,
                sessionId = s.sessionId
            )
        }
    }

    suspend fun saveMessages(sessionId: String, messages: List<ChatMessage>) = withContext(Dispatchers.IO) {
        val stored = messages.map { m ->
            StoredChatMessage(
                id = m.id,
                sender = m.sender.name,
                text = m.text,
                timestampMillis = m.timestampMillis,
                source = m.source.name,
                modelLabel = m.modelLabel,
                isError = m.isError,
                fallbackNotice = m.fallbackNotice,
                thoughtSummary = m.thoughtSummary,
                thinkingLevel = m.thinkingLevel,
                mode = m.mode,
                kbSources = m.kbSources,
                snippetSources = m.snippetSources,
                stopped = m.stopped,
                sessionId = m.sessionId
            )
        }
        writeJsonFile("chat_${safeFileKey(sessionId)}.json", stored)
    }

    suspend fun deleteSessionFiles(sessionId: String) = withContext(Dispatchers.IO) {
        File(dataDir, "chat_${safeFileKey(sessionId)}.json").delete()
        val sessions = loadSessions().filterNot { it.id == sessionId }
        saveSessions(sessions)
    }

    suspend fun deleteAllSessionsFiles() = withContext(Dispatchers.IO) {
        dataDir.listFiles()?.filter { it.name.startsWith("chat_") || it.name == "sessions.json" }
            ?.forEach { it.delete() }
    }

    suspend fun loadKnowledgeBase(): KnowledgeBase = withContext(Dispatchers.IO) {
        readJsonFile("knowledge_base.json", KnowledgeBase())
    }

    suspend fun saveKnowledgeBase(kb: KnowledgeBase) = withContext(Dispatchers.IO) {
        writeJsonFile("knowledge_base.json", kb)
    }

    suspend fun loadCommunitySnapshot(): StoredCommunitySnapshot = withContext(Dispatchers.IO) {
        readJsonFile("community_snapshot.json", StoredCommunitySnapshot())
    }

    suspend fun saveCommunitySnapshot(snapshot: StoredCommunitySnapshot) = withContext(Dispatchers.IO) {
        writeJsonFile("community_snapshot.json", snapshot)
    }

    suspend fun clearAllLocalAppPreferences() = withContext(Dispatchers.IO) {
        saveUserSettings(UserSettings())
        saveLivelinessPrefs(LivelinessPrefs())
        val first = BUILTIN_FLAVOURS.first()
        saveActiveFlavour(ActiveFlavour(first.id, first.name, first.instructions))
        savePersonalInstructions("")
    }

    private inline fun <reified T> readJsonFile(fileName: String, fallback: T): T {
        val f = File(dataDir, fileName)
        if (!f.exists()) return fallback
        return runCatching {
            json.decodeFromString<T>(f.readText())
        }.getOrDefault(fallback)
    }

    private inline fun <reified T> writeJsonFile(fileName: String, value: T) {
        runCatching {
            val f = File(dataDir, fileName)
            f.writeText(json.encodeToString(value))
        }
    }

    private fun safeFileKey(raw: String): String =
        raw.replace(Regex("""[^a-zA-Z0-9_-]"""), "_").take(80)

    companion object {
        private const val KEY_CUSTOM_ENDPOINT = "custom_endpoint"
        private const val KEY_AUTH_TOKEN = "auth_token"
        private const val KEY_GEMINI_KEY = "gemini_key"
        private const val KEY_GEMINI_MODEL = "gemini_model"
        private const val KEY_FORCE_FALLBACK = "force_fallback_sim"
        private const val KEY_TIMEOUT_SEC = "timeout_sec"
        private const val KEY_FLAVOUR = "selected_flavour"
        private const val KEY_REASONING_MODE = "reasoning_mode"
        private const val KEY_USER_SETTINGS = "user_settings_json"
        private const val KEY_LIVELINESS_PREFS = "liveliness_prefs_json"
        private const val KEY_ACTIVE_FLAVOUR = "active_flavour_json"
        private const val KEY_PERSONAL_INSTRUCTIONS = "personal_instructions"
        private const val KEY_INTRO_SEEN = "intro_seen_v1"
        private const val KEY_RAGE_MUTED = "rage_sfx_muted_v1"
        private const val KEY_GUEST_TOKEN = "guest_token_v1"
        private const val KEY_AUTH_USER = "auth_user_json_v1"
        private const val KEY_PRIVATE_ACCT_PREFIX = "private_account_v1_"
        private const val KEY_ZINE_STATS = "zine_stats_v1"
        private const val KEY_CORKBOARD_STICKERS = "corkboard_stickers_v1"
        private const val KEY_IDLE_QUEUE = "idle_queue_v1"
        private const val KEY_IDLE_LAST = "idle_last_v1"
        private const val KEY_QUIZ_QUEUE = "quiz_queue_v1"
        private const val KEY_QUIZ_SEEN = "quiz_seen_v1"
        private const val KEY_QUIZ_LAST = "quiz_last_v1"
    }
}

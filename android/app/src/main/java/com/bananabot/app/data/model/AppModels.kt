package com.bananabot.app.data.model

import kotlinx.serialization.Serializable

// ==================== NAVIGATION & CORE SETTINGS ====================

enum class PageId(
    val hashRoute: String,
    val title: String,
    val shortLabel: String
) {
    HOME("home", "Home", "Home"),
    DECK("deck", "Zine Deck", "Deck"),
    CHAT("chat", "Chat", "Chat"),
    SNIPPETS("snippets", "Snippets", "Snippets"),
    MEMES("memes", "Meme Zone", "Memes"),
    SCRAPBOOK("scrapbook", "Scrapbook", "Scrapbook"),
    FLAVOURS("flavours", "Flavours", "Flavours"),
    DO_NOT_CLICK("do-not-click", "Do Not Click", "Don't Click"),
    BRAIN("brain", "Brain", "Brain"),
    EXPLORE("explore", "Explore", "Explore"),
    PROFILE("profile", "My Profile", "My Profile"),
    PUBLIC_PROFILE("public-profile", "Profile", "Profile"),
    ABOUT("about", "About", "About"),
    SETTINGS("settings", "Settings", "Settings")
}

enum class ThemeId(val id: String, val label: String, val subtitle: String) {
    CHARCOAL("charcoal", "Paper on Charcoal", "Signature warm ink & banana paper contrast"),
    NEWSPRINT("newsprint", "Warm Newsprint", "Classic sunny editorial paper sheet"),
    BROADSHEET("broadsheet", "Aged Broadsheet", "Rich espresso ink on vintage broadsheet")
}

enum class MotionMode(val id: String, val label: String) {
    FULL("full", "Full motion"),
    REDUCED("reduced", "Reduced"),
    OFF("off", "Off")
}

enum class DensityMode(val id: String, val label: String) {
    COMFORTABLE("comfortable", "Comfortable"),
    COMPACT("compact", "Compact")
}

enum class FontSizeMode(val id: String, val label: String) {
    SMALL("small", "Small"),
    DEFAULT("default", "Default"),
    LARGE("large", "Large")
}

enum class PaperMoodPreset(val id: String, val label: String, val tintHex: Long) {
    CLASSIC("classic", "Classic Cream", 0xFFFFFBF2),
    INKED("inked", "Warm Inked Paper", 0xFFF3E6CB),
    SUNNY("sunny", "Sunny Zine Tint", 0xFFFFF8D6)
}

enum class DeckTypingSpeed(val id: String, val label: String, val delayMs: Long) {
    SNAPPY("snappy", "Snappy (12ms)", 12L),
    COZY("cozy", "Cozy (22ms)", 22L),
    INSTANT("instant", "Instant", 0L)
}

@Serializable
data class UserSettings(
    val theme: String = ThemeId.CHARCOAL.id,
    val motion: String = MotionMode.FULL.id,
    val showGrain: Boolean = true,
    val density: String = DensityMode.COMFORTABLE.id,
    val fontSize: String = FontSizeMode.DEFAULT.id,
    val showTimestamps: Boolean = true,
    val showThoughts: Boolean = true,
    val enterToSend: Boolean = true,
    val selectedModel: String = "gemini-3.5-flash-lite",
    val reasoningMode: String = "fast"
)

@Serializable
data class LivelinessPrefs(
    val swooshEnabled: Boolean = true,
    val idleWakeUpEnabled: Boolean = true,
    val popQuizEnabled: Boolean = true,
    val deckTypingSpeed: String = DeckTypingSpeed.SNAPPY.id,
    val paperMood: String = PaperMoodPreset.CLASSIC.id,
    val xrayMode: Boolean = false,
    val warmLampEnabled: Boolean = false,
    val soundEffectsEnabled: Boolean = false,
    val desktopDoodlesEnabled: Boolean = true,
    val touchGrassEnabled: Boolean = true
)

data class ModelCatalogEntry(
    val id: String,
    val label: String,
    val shortLabel: String,
    val tag: String,
    val description: String
)

val MODEL_CATALOG = listOf(
    ModelCatalogEntry(
        id = "gemini-3.5-flash-lite",
        label = "BananaBot Flash-Lite",
        shortLabel = "Flash-Lite",
        tag = "Default · Instant",
        description = "Ultra-snappy everyday replies & zine banter."
    ),
    ModelCatalogEntry(
        id = "gemini-helium",
        label = "BananaBot Helium",
        shortLabel = "Helium",
        tag = "Heavy Thinker",
        description = "Deeper reasoning, multi-step proofs & rich debugging."
    )
)

// ==================== ZINE BADGES & STATS ====================

enum class ZineBadgeId(
    val id: String,
    val emoji: String,
    val title: String,
    val description: String
) {
    FIRST_PEEL("first_peel", "🍌", "First Peel", "Swiped through the Zine Deck"),
    QUIZ_ACE("quiz_ace", "🧠", "Quiz Ace", "Nailed a Surprise Pop Quiz question"),
    CHILL_MARATHONER("chill_marathoner", "😎", "Chill Marathoner", "Cruised 5+ memes in Chill Mode"),
    LONG_PRESS_PRO("long_press_pro", "✨", "Long-Press Pro", "Copied a reply with golden banana burst"),
    EVIDENCE_SHREDDER("evidence_shredder", "🗂️", "Evidence Shredder", "Shredded a chat thread cleanly"),
    SECRET_BANANA("secret_banana", "🤫", "Secret Banana", "Triggered the secret BANANA code"),
    FORTUNE_SEEKER("fortune_seeker", "🔮", "Fortune Seeker", "Cracked open a banana fortune cookie"),
    STICKER_SLAPPER("sticker_slapper", "📌", "Sticker Slapper", "Decorated the Scrapbook Corkboard"),
    DO_NOT_PRESS("do_not_press", "💣", "Pressed It Anyway", "Refused to obey the giant red button"),
    SUSPICIOUSLY_THOUGHTFUL("suspiciously_thoughtful", "🤔", "Suspiciously Thoughtful", "Disturbed the sneaky thinking-face sticker"),
    BADDIE_BAD_BOY("baddie_bad_boy", "📞", "Baddie Bad Boy", "Picked up the forbidden call to China")
}

@Serializable
data class ZineStats(
    val streakCount: Int = 1,
    val lastVisitDate: String = "",
    val deckSwipes: Int = 0,
    val quizWins: Int = 0,
    val chillViewed: Int = 0,
    val longPressCopies: Int = 0,
    val chatsShredded: Int = 0,
    val badges: List<String> = emptyList()
)

@Serializable
data class CorkboardSticker(
    val uid: String,
    val id: String,
    val label: String,
    val emoji: String,
    val xPct: Float,
    val yPct: Float,
    val rotateDeg: Float
)

data class TimeOfDayFlavor(
    val badge: String,
    val greeting: String
) {
    companion object {
        fun forHour(hour: Int): TimeOfDayFlavor = when (hour) {
            in 0..4 -> TimeOfDayFlavor("🌙 Owl Shift", "Still awake? BananaBot runs on 3 AM juice.")
            in 5..11 -> TimeOfDayFlavor("☀️ Morning Peel", "Fresh coffee & crispy cream paper vibes.")
            in 12..17 -> TimeOfDayFlavor("⚡ Afternoon Zine", "Midday brainwaves, hot takes & zero stiffness.")
            else -> TimeOfDayFlavor("🪔 Night Desk", "Evening thoughts hit harder under yellow desk ink.")
        }
    }
}

// ==================== FLAVOURS & CHAT EXTRAS ====================

@Serializable
data class ActiveFlavour(
    val id: String,
    val name: String,
    val instructions: String
)

@Serializable
data class BuiltinFlavourSpec(
    val id: String,
    val name: String,
    val tagline: String,
    val instructions: String
)

val BUILTIN_FLAVOURS = listOf(
    BuiltinFlavourSpec(
        id = "builtin-classic",
        name = "BananaBot Classic",
        tagline = "Warm, clever, human-sounding & crisp",
        instructions = "Keep BananaBot's natural warm, witty, human-sounding personality with direct clarity and zero corporate filler."
    ),
    BuiltinFlavourSpec(
        id = "builtin-roast",
        name = "Sarcastic Roast Master",
        tagline = "Playful comedic roasting before helpful answers",
        instructions = "Open with a witty, affectionate roast of the prompt's premise (friendly banter only, never mean-spirited or unsafe), then deliver a genuinely stellar answer."
    ),
    BuiltinFlavourSpec(
        id = "builtin-tutor",
        name = "Patient Hype Tutor",
        tagline = "Encouraging step-by-step teacher energy",
        instructions = "Break complex topics into calm, bite-sized steps with concrete mini-examples, enthusiasm, and quick understanding checks."
    ),
    BuiltinFlavourSpec(
        id = "builtin-formal",
        name = "Strict Formal Editor",
        tagline = "Tight, executive-ready & razor-sharp",
        instructions = "Write with formal editorial precision: tight sentences, structured headings, zero slang, and high analytical rigor."
    )
)

@Serializable
data class FlavourDoc(
    val id: String,
    val ownerUid: String,
    val name: String,
    val instructions: String,
    val createdAt: String = "",
    val updatedAt: String = ""
)

@Serializable
data class SharedFlavourDoc(
    val id: String,
    val sourceFlavourId: String = "",
    val name: String,
    val instructions: String,
    val creatorUid: String = "",
    val creatorUsername: String = "",
    val creatorDisplayName: String = "",
    val status: String = "active",
    val createdAt: String = "",
    val updatedAt: String = ""
)

enum class VibeModifier(val id: String, val label: String, val promptDirective: String) {
    CLASSIC("", "Classic", ""),
    MONKEY("monkey", "Monkey Terms", "Explain the whole answer in playful, crystal-clear 'Monkey Terms' — everyday analogies and zero pretentious jargon."),
    ELI5("eli5", "ELI5", "Explain this like I'm 5 years old with super short, vivid sentences."),
    CODER("coder", "Sleepy Coder", "Write like a chill 2 AM senior engineer: concise, practical, runnable snippets, zero lectures."),
    VILLAIN("villain", "Villain", "Deliver the helpful truth in dramatic theatrical supervillain monologue style without compromising accuracy.")
}

enum class RoastTone(val id: String, val label: String, val promptDirective: String) {
    NEUTRAL("neutral", "Tone: Chill", ""),
    HYPEMAN("hypeman", "🎉 Hypeman", "Add enthusiastic best-friend hypeman energy praising the curiosity while still giving real, accurate facts."),
    ROAST("roast", "🔥 Gentle Roast", "Open with one cheeky, harmless roast of the question before giving a rock-solid helpful answer.")
}

// ==================== KNOWLEDGE BASE (BRAIN) ====================

@Serializable
data class KbRule(
    val id: String,
    val trigger: String,
    val keywords: List<String> = emptyList(),
    val response: String,
    val exactMatch: Boolean = false,
    val enabled: Boolean = true,
    val updatedAt: String = ""
)

@Serializable
data class KbNote(
    val id: String,
    val title: String,
    val tags: List<String> = emptyList(),
    val content: String,
    val alwaysInclude: Boolean = false,
    val enabled: Boolean = true,
    val updatedAt: String = ""
)

@Serializable
data class KnowledgeBase(
    val rules: List<KbRule> = emptyList(),
    val notes: List<KbNote> = emptyList(),
    val customInstructions: String = "",
    val updatedAt: String = ""
)

data class KbMatchedNote(
    val note: KbNote,
    val reason: String, // "always" | "keyword"
    val score: Int
)

data class KbMatchResult(
    val directRule: KbRule? = null,
    val groundedRules: List<KbRule> = emptyList(),
    val matchedNotes: List<KbMatchedNote> = emptyList(),
    val systemAddendum: String = ""
)

// ==================== SESSIONS, AUTH & HEALTH ====================

@Serializable
data class SessionSummary(
    val id: String,
    val title: String,
    val createdAt: String = "",
    val updatedAt: String = "",
    val messageCount: Int = 0
)

@Serializable
data class KbSourceRef(
    val type: String, // "rule" | "note"
    val label: String,
    val mode: String? = null
)

@Serializable
data class SnippetSourceRef(
    val id: String,
    val authorUsername: String,
    val topic: String,
    val excerpt: String,
    val url: String = "#/s/$id"
)

@Serializable
data class AuthUser(
    val uid: String,
    val email: String = "",
    val displayName: String = "",
    val photoUrl: String? = null,
    val idToken: String = "",
    val isGuest: Boolean = false,
    val isAdmin: Boolean = false
)

@Serializable
data class HealthStatus(
    val ok: Boolean = true,
    val service: String = "bananabot-android",
    val version: String = "1.7.0",
    val aiConfigured: Boolean = false,
    val aiMode: String = "gemini",
    val firebaseEnabled: Boolean = false,
    val rulesCount: Int = 0,
    val notesCount: Int = 0,
    val sessionsCount: Int = 0,
    val defaultModel: String = "gemini-3.5-flash-lite",
    val timestamp: String = ""
)

// ==================== COMMUNITY: SNIPPETS, MEMES, PROFILES, MODERATION ====================

enum class SnippetTopic(val id: String, val label: String, val description: String) {
    SHOWER_THOUGHTS("shower-thoughts", "Shower Thoughts", "Sudden 2 AM brainwaves & odd realizations."),
    TECH_AI("tech-ai", "Tech & AI", "AI tools, code hacks, gadgets, and weird bugs."),
    HOT_TAKES("hot-takes", "Hot Takes", "Unfiltered (but respectful) spicy opinions."),
    FUNNY("funny", "Funny", "Jokes, one-liners, absurd moments, and memes."),
    QUOTES("quotes", "Quotes", "Memorable lines from people, books, or chats."),
    STUDY("study", "Study", "Notes, exam hacks, concepts in monkey terms."),
    DAILY_LOG("daily-log", "Daily Log", "Little life updates & wins from your day."),
    RANDOM("random", "Random", "Anything else that didn't fit in a neat jar.");

    companion object {
        fun fromId(id: String): SnippetTopic = entries.firstOrNull { it.id == id } ?: RANDOM
    }
}

enum class ReportReason(val id: String, val label: String) {
    HARASSMENT("harassment", "Harassment or hate speech"),
    SPAM("spam", "Spam, scam, or flood"),
    NSFW("nsfw", "Explicit / unsafe content"),
    PRIVACY("privacy", "Sharing private info"),
    OTHER("other", "Other community concern")
}

val REPORT_REASONS = ReportReason.entries

enum class ScrapbookLabel(val label: String) {
    SAVED("Saved"),
    READ_LATER("Read later"),
    IDEAS("Ideas"),
    CODE("Code"),
    FAVORITES("Favorites")
}

enum class ProfileThemeId(
    val id: String,
    val label: String,
    val bgHex: Long,
    val inkHex: Long,
    val mutedHex: Long,
    val borderHex: Long
) {
    CLASSIC("classic", "Classic Cream", 0xFFF4EBDD, 0xFF242321, 0xFF5D4D3A, 0xFF242321),
    YELLOW_STAMP("yellow-stamp", "Banana Stamp", 0xFFF5CE42, 0xFF242321, 0xFF4F3F2C, 0xFF242321),
    ESPRESSO("espresso", "Espresso Dark", 0xFF242321, 0xFFF4EBDD, 0xFFC2B6A1, 0xFF856B4F),
    NEWSPRINT("newsprint", "Aged Newsprint", 0xFFE9DCC2, 0xFF272119, 0xFF655035, 0xFF6F5438)
}

data class ProfileAccentOption(val hex: String, val hexLong: Long, val label: String)

val PROFILE_ACCENTS = listOf(
    ProfileAccentOption("#F5CE42", 0xFFF5CE42, "Banana Gold"),
    ProfileAccentOption("#D96B4D", 0xFFD96B4D, "Terracotta"),
    ProfileAccentOption("#4D8B6F", 0xFF4D8B6F, "Forest Sage"),
    ProfileAccentOption("#4A7CA5", 0xFF4A7CA5, "Ink Blue"),
    ProfileAccentOption("#9C6B98", 0xFF9C6B98, "Plum"),
    ProfileAccentOption("#C9A43A", 0xFFC9A43A, "Brass")
)

data class BananaAvatarOption(val id: String, val label: String, val bgHex: Long)

val BANANA_AVATAR_OPTIONS = listOf(
    BananaAvatarOption("classic", "Classic Peel", 0xFFF5CE42),
    BananaAvatarOption("cool", "Shade Banana", 0xFF242321),
    BananaAvatarOption("scholar", "Nerd Nana", 0xFF856B4F),
    BananaAvatarOption("chef", "Zine Chef", 0xFFC9A43A),
    BananaAvatarOption("mint", "Fresh Mint", 0xFF7EC495),
    BananaAvatarOption("sleepy", "Late Night", 0xFF8CC4F0)
)

val RESERVED_USERNAMES = setOf(
    "admin", "administrator", "bananabot", "bot", "support", "help", "helpdesk",
    "mod", "moderator", "moderators", "staff", "system", "security", "root",
    "official", "verified", "snippets", "api", "www", "settings", "explore",
    "about", "brain", "chat", "home", "profile", "profiles", "user", "users",
    "null", "undefined"
)

val HOUSE_PERSONA_BADGE_PRESETS = listOf("Zine Crew", "Curated")

@Serializable
data class HousePersonaDoc(
    val id: String,
    val displayName: String,
    val handle: String,
    val avatar: String = "classic",
    val color: String = "#F5CE42",
    val bio: String = "",
    val badgeLabel: String = "Zine Crew",
    val showBadge: Boolean = true,
    val active: Boolean = true,
    val isStarter: Boolean = false
)

val STARTER_HOUSE_PERSONAS = listOf(
    HousePersonaDoc(
        id = "persona_midnight_peel",
        displayName = "Midnight Peel",
        handle = "midnight_peel",
        avatar = "classic",
        color = "#F5CE42",
        bio = "3 AM thoughts, half-peeled questions, and quiet late-night notes.",
        badgeLabel = "Zine Crew",
        showBadge = true,
        active = true,
        isStarter = true
    ),
    HousePersonaDoc(
        id = "persona_zine_desk",
        displayName = "Zine Desk",
        handle = "zine_desk",
        avatar = "scholar",
        color = "#4A7CA5",
        bio = "Curated prompts, crisp analogies, and odd little web clippings.",
        badgeLabel = "Curated",
        showBadge = true,
        active = true,
        isStarter = true
    ),
    HousePersonaDoc(
        id = "persona_potassium_chaos",
        displayName = "Potassium Chaos",
        handle = "potassium_chaos",
        avatar = "cool",
        color = "#D96B4D",
        bio = "Unsolicited hot takes and suspiciously confident meme drops.",
        badgeLabel = "Zine Crew",
        showBadge = true,
        active = true,
        isStarter = true
    ),
    HousePersonaDoc(
        id = "persona_riso_chef",
        displayName = "Riso Chef",
        handle = "riso_chef",
        avatar = "chef",
        color = "#4D8B6F",
        bio = "Slow-simmered study tricks and clean kitchen metaphors.",
        badgeLabel = "Curated",
        showBadge = true,
        active = true,
        isStarter = true
    ),
    HousePersonaDoc(
        id = "persona_lofi_tape",
        displayName = "Lo-Fi Tape",
        handle = "lofi_tape",
        avatar = "sleepy",
        color = "#9C6B98",
        bio = "Headphones on, 47 browser tabs open, vibes somehow steady.",
        badgeLabel = "Zine Crew",
        showBadge = true,
        active = true,
        isStarter = true
    )
)

@Serializable
data class PublicProfile(
    val uid: String,
    val username: String,
    val displayName: String,
    val bio: String = "",
    val avatarType: String = "banana", // "banana" | "upload" | "google"
    val bananaAvatarId: String = "classic",
    val avatarDataUrl: String? = null,
    val accentColor: String = "#F5CE42",
    val profileTheme: String = ProfileThemeId.CLASSIC.id,
    val status: String = "active", // "active" | "suspended"
    val isAdmin: Boolean = false,
    val weeklyPeelOptIn: Boolean = false,
    val snippetCount: Int = 0,
    val createdAt: String = ""
)

@Serializable
data class PrivateAccount(
    val uid: String,
    val email: String = "",
    val isAdmin: Boolean = false,
    val inviteVerified: Boolean = false,
    val quizPassed: Boolean = false,
    val rulesAccepted: Boolean = false,
    val ageConfirmed18Plus: Boolean = false,
    val weeklyPeelOptIn: Boolean = false,
    val suspended: Boolean = false,
    val usernameLastChangedAt: String? = null,
    val snippetPersonalInstructions: String = "",
    val createdAt: String = ""
)

@Serializable
data class SnippetDoc(
    val id: String,
    val kind: String = "snippet", // "snippet" | "meme"
    val authorId: String,
    val authorUsername: String,
    val authorDisplayName: String,
    val isPersonaPost: Boolean = false,
    val personaId: String? = null,
    val displayAuthorName: String? = null,
    val displayAuthorHandle: String? = null,
    val displayAuthorAvatar: String? = null,
    val displayAuthorColor: String? = null,
    val showPersonaBadge: Boolean = false,
    val personaBadgeLabel: String? = null,
    val content: String,
    val topic: String = SnippetTopic.RANDOM.id,
    val imageDataUrl: String? = null,
    val imageAlt: String? = null,
    val videoDataUrl: String? = null,
    val videoMimeType: String? = null,
    val videoDurationSec: Double? = null,
    val videoBytes: Int? = null,
    val status: String = "active", // "active" | "hidden" | "deleted"
    val isDemo: Boolean = false,
    val likeCount: Int = 0,
    val commentCount: Int = 0,
    val stampBananaCount: Int = 0,
    val stampFireCount: Int = 0,
    val stampMindblownCount: Int = 0,
    val likedByUids: List<String> = emptyList(),
    val stampedBananaByUids: List<String> = emptyList(),
    val stampedFireByUids: List<String> = emptyList(),
    val stampedMindblownByUids: List<String> = emptyList(),
    val createdAt: String = "",
    val updatedAt: String = ""
)

@Serializable
data class SnippetCommentDoc(
    val id: String,
    val snippetId: String,
    val authorId: String,
    val authorUsername: String,
    val authorDisplayName: String,
    val content: String,
    val status: String = "active",
    val createdAt: String = ""
)

@Serializable
data class ScrapbookItemDoc(
    val id: String,
    val uid: String,
    val kind: String, // "snippet" | "answer"
    val sourceId: String,
    val title: String,
    val excerpt: String,
    val authorHandle: String? = null,
    val topic: String? = null,
    val label: String = ScrapbookLabel.SAVED.label,
    val note: String = "",
    val createdAt: String = "",
    val updatedAt: String = ""
)

@Serializable
data class ModerationReportDoc(
    val id: String,
    val reporterUid: String,
    val reporterUsername: String,
    val targetType: String, // "snippet" | "comment" | "profile"
    val targetId: String,
    val snippetId: String? = null,
    val targetAuthorId: String,
    val targetUsername: String,
    val reason: String,
    val details: String = "",
    val status: String = "open", // "open" | "reviewed" | "dismissed"
    val createdAt: String = ""
)

@Serializable
data class InviteCodeDoc(
    val code: String,
    val createdAt: String = "",
    val usedByUid: String? = null,
    val usedAt: String? = null,
    val disabled: Boolean = false
)

@Serializable
data class BlockedUserEntry(
    val blockedUid: String,
    val blockedUsername: String
)

@Serializable
data class MutedUserEntry(
    val mutedUid: String,
    val mutedUsername: String
)

data class WeeklyPeelRecap(
    val weekLabel: String,
    val totalSnippetsThisWeek: Int,
    val topSnippets: List<SnippetDoc>,
    val mostActiveBunch: SnippetTopic?,
    val spotlightMembers: List<PublicProfile>
)

// ==================== CATALOGS: EXPLORE, ZINE DECK, DO NOT CLICK ====================

data class ExplorePromptItem(val title: String, val prompt: String)
data class ExploreCategory(val id: String, val title: String, val items: List<ExplorePromptItem>)

val EXPLORE_CATEGORIES = listOf(
    ExploreCategory(
        id = "monkey-terms",
        title = "Monkey Terms",
        items = listOf(
            ExplorePromptItem("Microservices vs Monolith", "Explain microservices vs monolith in monkey terms with a restaurant analogy."),
            ExplorePromptItem("How HTTPS & TLS Handshake Work", "Explain how HTTPS encryption and certificates keep me safe in plain monkey terms."),
            ExplorePromptItem("Docker Containers Without Jargon", "What is Docker and how is it different from a virtual machine? Explain simply with a concrete example.")
        )
    ),
    ExploreCategory(
        id = "coding",
        title = "Coding & Debugging",
        items = listOf(
            ExplorePromptItem("Optimize a Slow React List", "My React list stutters with 2,000 items. Give me practical debugging steps and clean code examples."),
            ExplorePromptItem("Clean TypeScript Retry Utility", "Write a well-typed TypeScript fetch retry helper with exponential backoff, timeout, and abort support."),
            ExplorePromptItem("SQL Joins Made Visual", "Show INNER, LEFT, RIGHT, and FULL OUTER joins with small sample tables and expected output rows.")
        )
    ),
    ExploreCategory(
        id = "math-science",
        title = "Math & Science",
        items = listOf(
            ExplorePromptItem("Why Bayes' Theorem Matters", "Explain Bayes' theorem step by step using a medical test example and show the intuition clearly."),
            ExplorePromptItem("Calculus Derivatives Visually", "Give me an intuitive picture of derivatives and integrals as motion and accumulated area."),
            ExplorePromptItem("Entropy Without Mysticism", "Explain thermodynamic vs information entropy clearly without hand-waving.")
        )
    ),
    ExploreCategory(
        id = "hinglish-vibes",
        title = "Hinglish & Vibes",
        items = listOf(
            ExplorePromptItem("Exam Night Prep Plan (Hinglish)", "Kal subah exam hai aur abhi 4 chapters baaki hain. Realistic panic-free Hinglish strategy batao."),
            ExplorePromptItem("Roast My Procrastination Gently", "Give me a funny, friendly reality check to stop doomscrolling and finish my 45-minute study block."),
            ExplorePromptItem("Weekend Side-Project Ideas", "Pitch 5 fun weekend software projects I can actually finish in 48 hours without burning out.")
        )
    ),
    ExploreCategory(
        id = "writing",
        title = "Writing & Thinking",
        items = listOf(
            ExplorePromptItem("Rewrite Cold Outreach Humanly", "Rewrite a stiff, corporate email into a warm, concise 4-sentence note that people actually read."),
            ExplorePromptItem("Steelman Both Sides of a Debate", "Give the strongest fair arguments on both sides of remote-first vs in-office engineering teams."),
            ExplorePromptItem("10-Minute Daily Journal Prompts", "Give me 5 sharp reflection prompts that avoid cheesy clichés.")
        )
    ),
    ExploreCategory(
        id = "history-culture",
        title = "History & Culture",
        items = listOf(
            ExplorePromptItem("How Printing Changed Power", "How did the printing press reshape literacy, rebellion, and science within a single century?"),
            ExplorePromptItem("Origin of Zine Culture", "Tell the story of DIY zines from 1930s sci-fi fanzines and punk flyers to indie internet publishing."),
            ExplorePromptItem("Why Silk Roads Were Networks", "Explain why the Silk Road was less a single highway and more a decentralized relay network.")
        )
    ),
    ExploreCategory(
        id = "learning-study",
        title = "Study & Career",
        items = listOf(
            ExplorePromptItem("Feynman Technique Drill", "Teach me how to test whether I actually understand a topic using the Feynman technique."),
            ExplorePromptItem("System Design Mock Warmup", "Quiz me step by step on designing a URL shortener, waiting for my answers before revealing yours."),
            ExplorePromptItem("Resume Bullet Critique Guide", "Show me 4 weak software resume bullets and transform each into strong, measurable impact bullets.")
        )
    ),
    ExploreCategory(
        id = "creative",
        title = "Creative & Weird",
        items = listOf(
            ExplorePromptItem("Tiny Fiction in 120 Words", "Write a warm, mysterious 120-word story set at a 2 AM chai stall during a power cut."),
            ExplorePromptItem("Invent a Board Game Mechanic", "Design a crisp 2-player strategy card game playable with a standard 52-card deck."),
            ExplorePromptItem("Shawarma Menu Copywriting", "Write hilarious yet mouth-watering menu descriptions for 4 signature shawarma wraps.")
        )
    ),
    ExploreCategory(
        id = "chill",
        title = "Chill & Random",
        items = listOf(
            ExplorePromptItem("Weirdly Fascinating Ocean Facts", "Tell me 5 genuinely astonishing deep-sea biology facts that sound fake but are 100% real."),
            ExplorePromptItem("Rainy Evening Movie Double-Feature", "Recommend a tight 2-movie double feature with great pacing and explain why they pair well."),
            ExplorePromptItem("Debate: Cereal Is Technically Soup?", "Argue both yes and no cleanly like a mock Supreme Court hearing.")
        )
    )
)

data class DeckCard(
    val id: String,
    val tag: String,
    val headline: String,
    val body: String,
    val ctaLabel: String? = null,
    val prompt: String? = null,
    val targetPage: PageId? = null
)

data class DeckCategory(
    val id: String,
    val label: String,
    val stamp: String,
    val accentHex: Long,
    val cards: List<DeckCard>
)

val ZINE_DECK_CATEGORIES = listOf(
    DeckCategory(
        id = "prompts",
        label = "Prompt Starters",
        stamp = "ASK WILD",
        accentHex = 0xFFF5CE42,
        cards = listOf(
            DeckCard("p1", "Starter 01", "Roast my messy code nicely", "Paste a gnarly function and ask BananaBot to spot bugs, simplify the logic, and explain why each fix matters in plain English.", "Try this prompt", prompt = "Review my messy function, find sneaky bugs, and rewrite it cleanly with short explanations."),
            DeckCard("p2", "Starter 02", "Explain it like a dramatic trailer", "Turn any boring exam topic into a blockbuster movie preview so it actually sticks in your brain.", "Try this prompt", prompt = "Explain how photosynthesis works like a dramatic movie trailer voiceover — then give me 3 quick exam bullets."),
            DeckCard("p3", "Starter 03", "Weekend side-project generator", "Want to ship something chaotic by Sunday night? Pitch your mood and get 3 tiny, buildable app ideas.", "Try this prompt", prompt = "Give me 3 funny, genuinely useful weekend mobile app ideas I can build in under 3 hours."),
            DeckCard("p4", "Starter 04", "Beat procrastination in 5 minutes", "Break down a terrifying assignment or ticket into ridiculously tiny first steps you cannot argue with.", "Try this prompt", prompt = "I'm procrastinating on a huge project. Give me a ridiculous 5-minute starter plan to break the ice."),
            DeckCard("p5", "Starter 05", "Quantum physics via bananas", "Deep reasoning mode shines when you ask for analogies that shouldn't work — and somehow do.", "Try this prompt", prompt = "Explain quantum entanglement using only two bananas, a group chat, and mild chaos."),
            DeckCard("p6", "Starter 06", "Debate me on a hot take", "Drop an unpopular opinion and tell BananaBot to steelman the other side without pulling punches.", "Try this prompt", prompt = "Let's debate: tabs vs spaces, dark mode vs light mode — steelman the side most devs underestimate.")
        )
    ),
    DeckCategory(
        id = "capabilities",
        label = "Capabilities",
        stamp = "TOOLS & POWER",
        accentHex = 0xFFFFF3B0,
        cards = listOf(
            DeckCard("c1", "Power 01", "Deep, Standard & Fast modes", "Dial reasoning depth right inside the composer. Go Fast for quick edits or Deep when math and architecture get spicy.", "Open Chat", targetPage = PageId.CHAT),
            DeckCard("c2", "Power 02", "Export as real PDF or Word", "Save any chat transcript as a zine-styled vector PDF or an editable MS Word (.docx) document in one tap.", "Start chatting", targetPage = PageId.CHAT),
            DeckCard("c3", "Power 03", "Memes & unmuted Snideos", "Jump into the Meme Zone to drop image memes or short MP4/WebM snideos with sound on and true portrait/landscape framing.", "Go to Meme Zone", targetPage = PageId.MEMES),
            DeckCard("c4", "Power 04", "Custom Brain & Bot Flavours", "Teach BananaBot your own rules, notes, and custom tone presets so it sounds like your personal sidekick.", "Open Flavours", targetPage = PageId.FLAVOURS),
            DeckCard("c5", "Power 05", "Chill Mode carousel viewer", "Focus on one meme or snideo at a time with swipe nav, replies drawer, Blind Rate Sprint, and automatic pause on exit.", "Launch Meme Zone", targetPage = PageId.MEMES)
        )
    ),
    DeckCategory(
        id = "lore",
        label = "Monkey Terms",
        stamp = "BETA LORE",
        accentHex = 0xFFF5CE42,
        cards = listOf(
            DeckCard("l1", "Lore 01", "Jai baba Dhyey ki!", "The sacred homepage motto of BananaBot 1.7. Built with coffee, sharp cream paper edges, and zero boring corporate vibes.", "Back to Home", targetPage = PageId.HOME),
            DeckCard("l2", "Lore 02", "Secret long-press banana burst", "Press and hold any BananaBot AI reply for half a second — it copies the text with a golden glow and exploding bananas.", "Test it in Chat", targetPage = PageId.CHAT),
            DeckCard("l3", "Lore 03", "No invite codes ever again", "Snippets and Meme Zone unlock with the hilarious 5-Question Bananas & AI Wildcard Quiz. Just don't pick the railgun.", "Visit Snippets", targetPage = PageId.SNIPPETS),
            DeckCard("l4", "Lore 04", "Monkey terms explainer", "Hit 'Monkey terms' on any dense AI reply or Snippet to translate wall-of-text jargon into crisp everyday talk.", "Open Snippets", targetPage = PageId.SNIPPETS),
            DeckCard("l5", "Lore 05", "What is a Snideo?", "Short for Snippet + Video. Upright clips stay tall, widescreen clips stay wide, and audio plays normally when you hit Play.", "Watch Snideos", targetPage = PageId.MEMES)
        )
    ),
    DeckCategory(
        id = "ideas",
        label = "Quick Ideas",
        stamp = "VIBE CHECK",
        accentHex = 0xFFFFF3B0,
        cards = listOf(
            DeckCard("i1", "Idea 01", "Late-night rabbit hole mode", "Ask a weird 'what if' question and chase every follow-up until you learn something genuinely wild.", "Try this prompt", prompt = "Hit me with 3 mind-bending real science rabbit holes I haven't heard about yet."),
            DeckCard("i2", "Idea 02", "One-line commit message rescue", "Tired of typing 'fix stuff'? Paste your diff summary and get crisp, witty commit messages.", "Try this prompt", prompt = "Write 5 crisp, slightly funny git commit messages for fixing a sneaky mobile UI overflow bug."),
            DeckCard("i3", "Idea 03", "Exam cheat-sheet builder", "Drop your syllabus bullets and turn them into rapid-fire recall flashcards.", "Try this prompt", prompt = "Turn any chapter into a 10-point rapid-fire memory cheat sheet with bold hooks."),
            DeckCard("i4", "Idea 04", "Random Peel roulette", "Can't decide what to scroll? Hit Random Peel in Meme Zone to spin straight into a random drop in Chill Mode.", "Open Meme Zone", targetPage = PageId.MEMES),
            DeckCard("i5", "Idea 05", "Explore Zine Paper Moods", "Head to Settings > Animation & paper texture to toggle Classic Cream, Warm Inked, Sunny Zine Tint, and X-Ray Blueprint.", "Open Settings", targetPage = PageId.SETTINGS)
        )
    )
)

// ==================== DO NOT CLICK MISSION RECORDER ====================

@Serializable
data class MissionEvent(
    val offsetSec: Double,
    val label: String,
    val icon: String
)

@Serializable
data class MissionRecap(
    val startedAt: Long,
    val endedAt: Long = 0L,
    val durationSec: Double = 0.0,
    val maxStageLabel: String = "Button Whisperer",
    val outcomeTitle: String = "Survivor of Nothing",
    val triggeredNuke: Boolean = false,
    val triggeredChina: Boolean = false,
    val score: Int = 0,
    val events: List<MissionEvent> = emptyList()
)

val COMMUNITY_RULES = listOf(
    "You must be 18 or older to participate on Snippets.",
    "Plain text & safe images/snideos only. Keep links, HTML, and spam out.",
    "No harassment, hate speech, doxxing, self-harm promotion, or NSFW content.",
    "Respect fellow BananaBot members. Moderators can hide, suspend, or remove rule-breaking accounts."
)

const val SNIPPETS_PRIVACY_NOTE =
    "Only your profile details (@username, display name, bio, avatar theme), public Snippets, replies, and reactions are visible to other members. Your private BananaBot conversations, personal chatbot instructions, emails, block/mute lists, and reports never appear on Snippets."

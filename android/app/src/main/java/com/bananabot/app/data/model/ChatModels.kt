package com.bananabot.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import java.util.UUID

enum class MessageSender {
    USER,
    BANANABOT,
    SAFETY_SYSTEM
}

enum class ResponseSource(val badgeLabel: String) {
    CUSTOM_BANANABOT("BananaBot Engine"),
    GEMINI_FALLBACK("Gemini Fallback"),
    SAFETY_GUARDRAIL("Safety & Tele-MANAS"),
    LOCAL_ERROR("Connection Issue")
}

enum class ReasoningMode(
    val wireValue: String,
    val label: String,
    val emoji: String
) {
    FAST("fast", "Fast", "⚡"),
    NORMAL("normal", "Balanced", "🍌"),
    DEEP("deep", "Deep", "🧠")
}

enum class BananaFlavour(
    val id: String,
    val title: String,
    val emoji: String,
    val tagline: String,
    val promptAddendum: String
) {
    CLASSIC(
        id = "builtin-classic",
        title = "BananaBot Classic",
        emoji = "🍌",
        tagline = "Warm, clever, human-sounding & crisp",
        promptAddendum = "Keep BananaBot's natural warm, witty, human-sounding personality with direct clarity and zero corporate filler."
    ),
    MONKEY_TERMS(
        id = "monkey-terms",
        title = "Monkey Terms",
        emoji = "🐒",
        tagline = "Explain big brain topics like we're sharing snacks",
        promptAddendum = "Explain complex ideas in crystal-clear everyday 'monkey terms' with relatable analogies while staying accurate."
    ),
    ZINE_CHAOS(
        id = "builtin-roast",
        title = "Sarcastic Roast Master",
        emoji = "🔥",
        tagline = "Playful comedic roasting before helpful answers",
        promptAddendum = "Open with a witty, affectionate roast of the prompt's premise (friendly banter only, never mean-spirited or unsafe), then deliver a genuinely stellar answer."
    ),
    DEEP_CODER(
        id = "builtin-tutor",
        title = "Patient Hype Tutor",
        emoji = "📚",
        tagline = "Encouraging step-by-step teacher energy",
        promptAddendum = "Break complex topics into calm, bite-sized steps with concrete mini-examples, enthusiasm, and quick understanding checks."
    )
}

data class SafetyAlert(
    val title: String,
    val body: String,
    val helplineName: String = "Tele-MANAS",
    val helplineNumber: String = "14416",
    val tollFreeAlternate: String = "1-800-891-4416",
    val availability: String = "24/7 · Free · Confidential (India)"
)

data class ChatMessage(
    val id: String = UUID.randomUUID().toString(),
    val sender: MessageSender,
    val text: String,
    val timestampMillis: Long = System.currentTimeMillis(),
    val source: ResponseSource = ResponseSource.CUSTOM_BANANABOT,
    val modelLabel: String? = null,
    val isError: Boolean = false,
    val safetyAlert: SafetyAlert? = null,
    val fallbackNotice: String? = null,
    val thoughtSummary: String? = null,
    val thinkingLevel: String? = null,
    val mode: String? = null,
    val kbSources: List<KbSourceRef> = emptyList(),
    val snippetSources: List<SnippetSourceRef> = emptyList(),
    val stopped: Boolean = false,
    val sessionId: String? = null
)

data class ChatServiceConfig(
    val customEndpointUrl: String = "",
    val authToken: String = "",
    val geminiApiKey: String = "",
    val geminiModel: String = "gemini-2.5-flash",
    val forceFallbackSimulation: Boolean = false,
    val requestTimeoutSeconds: Int = 22
)

data class ExamplePrompt(
    val emoji: String,
    val title: String,
    val subtitle: String,
    val prompt: String
)

object BananaStarterPrompts {
    val defaults: List<ExamplePrompt> = listOf(
        ExamplePrompt(
            emoji = "🧠",
            title = "Teach me like I know nothing",
            subtitle = "Break down a complex system into simple mental models you can actually remember.",
            prompt = "Explain how hash maps work vs binary search trees in plain everyday terms, and when each actually wins."
        ),
        ExamplePrompt(
            emoji = "🚀",
            title = "Build something ambitious",
            subtitle = "Clean architecture, edge cases handled, no hand-waving or half-finished code.",
            prompt = "Design a resilient offline-first sync queue in TypeScript with retry backoff and clean separation of concerns."
        ),
        ExamplePrompt(
            emoji = "📐",
            title = "Think through a tricky problem",
            subtitle = "Step-by-step reasoning across math, logic, debugging, or system trade-offs.",
            prompt = "Suppose an API has 99.9% uptime per call and a page makes 8 sequential calls. What's the real user failure rate, and how do we fix it?"
        ),
        ExamplePrompt(
            emoji = "✍️",
            title = "Write with real voice",
            subtitle = "Sharp, honest prose without robotic filler or corporate throat-clearing.",
            prompt = "Write a crisp, human launch note for an indie neighborhood coffee shop opening at 6 AM — warm, grounded, zero clichés."
        )
    )
}

// ---------- Wire DTOs for Custom BananaBot Backend & Gemini Fallback ----------

@Serializable
data class BananaBotApiRequest(
    val message: String,
    val sessionId: String? = null,
    val mode: String = "fast",
    val model: String? = null,
    val flavour: FlavourPayload? = null,
    val history: List<HistoryTurnPayload> = emptyList(),
    val vibeModifier: String? = null,
    val roastTone: String? = null,
    val snippetContext: AttachedSnippetPayload? = null,
    val personalInstructions: String? = null,
    val guestUserId: String? = null
)

@Serializable
data class AttachedSnippetPayload(
    val id: String,
    val authorUsername: String,
    val topic: String,
    val content: String
)

@Serializable
data class FlavourPayload(
    val id: String,
    val name: String,
    val instructions: String
)

@Serializable
data class HistoryTurnPayload(
    val role: String,
    val content: String
)

@Serializable
data class BananaBotApiResponse(
    val sessionId: String? = null,
    val reply: String? = null,
    val model: String? = null,
    val mode: String? = null,
    val thinkingLevel: String? = null,
    val thoughtSummary: String? = null,
    val kbSources: List<KbSourceRef> = emptyList(),
    val snippetSources: List<SnippetSourceRef> = emptyList(),
    val fallback: Boolean = false,
    @SerialName("fallbackReason")
    val fallbackReason: String? = null,
    val error: String? = null
)

@Serializable
data class GeminiGenerateRequest(
    @SerialName("system_instruction")
    val systemInstruction: GeminiContent? = null,
    val contents: List<GeminiContent>,
    @SerialName("generationConfig")
    val generationConfig: GeminiGenerationConfig? = null
)

@Serializable
data class GeminiContent(
    val role: String? = null,
    val parts: List<GeminiPart>
)

@Serializable
data class GeminiPart(
    val text: String
)

@Serializable
data class GeminiGenerationConfig(
    val temperature: Double = 0.7,
    @SerialName("maxOutputTokens")
    val maxOutputTokens: Int = 2048
)

@Serializable
data class GeminiGenerateResponse(
    val candidates: List<GeminiCandidate> = emptyList(),
    val error: GeminiErrorBody? = null
)

@Serializable
data class GeminiCandidate(
    val content: GeminiContent? = null,
    @SerialName("finishReason")
    val finishReason: String? = null
)

@Serializable
data class GeminiErrorBody(
    val code: Int? = null,
    val message: String? = null,
    val status: String? = null
)

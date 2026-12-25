package com.bananabot.app.data.repository

import com.bananabot.app.data.model.ActiveFlavour
import com.bananabot.app.data.model.BananaFlavour
import com.bananabot.app.data.model.ChatMessage
import com.bananabot.app.data.model.ChatServiceConfig
import com.bananabot.app.data.model.KnowledgeBase
import com.bananabot.app.data.model.MessageSender
import com.bananabot.app.data.model.ReasoningMode
import com.bananabot.app.data.model.ResponseSource
import com.bananabot.app.data.model.RoastTone
import com.bananabot.app.data.model.SafetyAlert
import com.bananabot.app.data.model.SnippetDoc
import com.bananabot.app.data.model.VibeModifier
import com.bananabot.app.data.remote.AiServiceException
import com.bananabot.app.data.remote.BananaBotRemoteDataSource
import com.bananabot.app.data.remote.FallbackTriggeredException
import com.bananabot.app.domain.kb.LocalKbMatcher
import com.bananabot.app.domain.safety.SafetyGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

sealed class ChatTurnResult {
    data class Success(
        val message: ChatMessage,
        val updatedSessionId: String? = null
    ) : ChatTurnResult()

    data class SafetyBlocked(
        val message: ChatMessage
    ) : ChatTurnResult()

    data class Failure(
        val userMessage: String,
        val isTimeout: Boolean = false,
        val isMissingConfig: Boolean = false
    ) : ChatTurnResult()
}

interface ChatRepository {
    suspend fun sendMessage(
        userPrompt: String,
        history: List<ChatMessage>,
        config: ChatServiceConfig,
        flavour: BananaFlavour,
        reasoningMode: ReasoningMode,
        sessionId: String?,
        onStatusUpdate: (String) -> Unit = {}
    ): ChatTurnResult
}

class DefaultChatRepository(
    private val remoteDataSource: BananaBotRemoteDataSource = BananaBotRemoteDataSource()
) : ChatRepository {

    override suspend fun sendMessage(
        userPrompt: String,
        history: List<ChatMessage>,
        config: ChatServiceConfig,
        flavour: BananaFlavour,
        reasoningMode: ReasoningMode,
        sessionId: String?,
        onStatusUpdate: (String) -> Unit
    ): ChatTurnResult {
        // Preserves exact simple flow expected by ChatRepositoryTest
        var attachedSafetyAlert: SafetyAlert? = null
        when (val decision = SafetyGuard.inspectUserPrompt(userPrompt)) {
            is SafetyGuard.SafetyDecision.CrisisIntervention -> {
                return ChatTurnResult.SafetyBlocked(
                    message = ChatMessage(
                        sender = MessageSender.SAFETY_SYSTEM,
                        text = decision.replyText,
                        source = ResponseSource.SAFETY_GUARDRAIL,
                        modelLabel = "Tele-MANAS 14416 Guard",
                        safetyAlert = decision.alert
                    )
                )
            }
            is SafetyGuard.SafetyDecision.SupportiveAttachHelpline -> {
                attachedSafetyAlert = decision.alert
            }
            SafetyGuard.SafetyDecision.Clear -> Unit
        }

        var fallbackReason: String? = null
        if (config.customEndpointUrl.isNotBlank()) {
            onStatusUpdate("Asking BananaBot engine...")
            try {
                val reply = remoteDataSource.sendToCustomEndpoint(
                    config = config,
                    userMessage = userPrompt,
                    history = history,
                    flavour = flavour,
                    reasoningMode = reasoningMode,
                    sessionId = sessionId
                )

                val needsSafetyCard = attachedSafetyAlert != null ||
                    SafetyGuard.shouldAttachHelplineForOutput(reply.text)

                return ChatTurnResult.Success(
                    message = ChatMessage(
                        sender = MessageSender.BANANABOT,
                        text = reply.text,
                        source = ResponseSource.CUSTOM_BANANABOT,
                        modelLabel = reply.modelLabel,
                        safetyAlert = if (needsSafetyCard) {
                            attachedSafetyAlert ?: SafetyGuard.TELE_MANAS_ALERT
                        } else null
                    ),
                    updatedSessionId = reply.sessionId
                )
            } catch (fallback: FallbackTriggeredException) {
                fallbackReason = fallback.reason
            }
        }

        onStatusUpdate(
            if (fallbackReason != null) {
                "BananaBot endpoint unavailable — switching to Gemini fallback..."
            } else {
                "BananaBot is peeling a thought via Gemini..."
            }
        )

        return try {
            val geminiReply = remoteDataSource.sendToGeminiFallback(
                config = config,
                userMessage = userPrompt,
                history = history,
                flavour = flavour,
                reasoningMode = reasoningMode
            )

            val needsSafetyCard = attachedSafetyAlert != null ||
                SafetyGuard.shouldAttachHelplineForOutput(geminiReply.text)

            ChatTurnResult.Success(
                message = ChatMessage(
                    sender = MessageSender.BANANABOT,
                    text = geminiReply.text,
                    source = ResponseSource.GEMINI_FALLBACK,
                    modelLabel = geminiReply.modelLabel,
                    safetyAlert = if (needsSafetyCard) {
                        attachedSafetyAlert ?: SafetyGuard.TELE_MANAS_ALERT
                    } else null,
                    fallbackNotice = fallbackReason?.let { reason ->
                        "Fallback active ($reason) · Answered smoothly via Gemini"
                    }
                )
            )
        } catch (aiErr: AiServiceException) {
            val prefix = if (fallbackReason != null && aiErr.isMissingConfig) {
                "Custom endpoint failed ($fallbackReason), and no Gemini fallback API key is set yet."
            } else {
                aiErr.userMessage
            }
            ChatTurnResult.Failure(
                userMessage = prefix,
                isTimeout = aiErr.isTimeout,
                isMissingConfig = aiErr.isMissingConfig
            )
        }
    }

    /**
     * Full 1-to-1 BananaBot 1.7 orchestration:
     * 1) Hard-coded Tele-MANAS (14416) SafetyGuard
     * 2) Local KB direct exact-match rule check (skips LLM when exact rule matches)
     * 3) Custom BananaBot endpoint (/api/chat/stream SSE or /api/chat) with Vibe, Roast, Flavour, Snippet & Personal Instructions
     * 4) Smooth Gemini Fallback enriched with LocalKbMatcher + SafetyGuard invariant
     */
    suspend fun sendRichMessage(
        userPrompt: String,
        history: List<ChatMessage>,
        config: ChatServiceConfig,
        activeFlavour: ActiveFlavour,
        vibeModifier: VibeModifier,
        roastTone: RoastTone,
        reasoningMode: ReasoningMode,
        selectedModel: String,
        personalInstructions: String,
        knowledgeBase: KnowledgeBase,
        attachedSnippet: SnippetDoc?,
        sessionId: String?,
        onStatusUpdate: (String) -> Unit,
        onPartialStream: (partialReply: String, partialThought: String?) -> Unit
    ): ChatTurnResult {
        var attachedSafetyAlert: SafetyAlert? = null
        when (val decision = SafetyGuard.inspectUserPrompt(userPrompt)) {
            is SafetyGuard.SafetyDecision.CrisisIntervention -> {
                return ChatTurnResult.SafetyBlocked(
                    message = ChatMessage(
                        sender = MessageSender.SAFETY_SYSTEM,
                        text = decision.replyText,
                        source = ResponseSource.SAFETY_GUARDRAIL,
                        modelLabel = "Tele-MANAS 14416 Guard",
                        safetyAlert = decision.alert,
                        mode = reasoningMode.wireValue
                    )
                )
            }
            is SafetyGuard.SafetyDecision.SupportiveAttachHelpline -> {
                attachedSafetyAlert = decision.alert
            }
            SafetyGuard.SafetyDecision.Clear -> Unit
        }

        val kbMatch = withContext(Dispatchers.Default) {
            LocalKbMatcher.matchKnowledgeBase(userPrompt, knowledgeBase)
        }
        val kbRefs = LocalKbMatcher.toKbSourceRefs(kbMatch)

        // Direct exact-match rule shortcut if custom backend isn't overriding it or matches offline KB
        if (kbMatch.directRule != null && config.customEndpointUrl.isBlank()) {
            val reply = kbMatch.directRule.response
            val needsSafetyCard = attachedSafetyAlert != null || SafetyGuard.shouldAttachHelplineForOutput(reply)
            return ChatTurnResult.Success(
                message = ChatMessage(
                    sender = MessageSender.BANANABOT,
                    text = reply,
                    source = ResponseSource.CUSTOM_BANANABOT,
                    modelLabel = "bananabot-brain-rule",
                    kbSources = kbRefs,
                    mode = reasoningMode.wireValue,
                    safetyAlert = if (needsSafetyCard) attachedSafetyAlert ?: SafetyGuard.TELE_MANAS_ALERT else null
                ),
                updatedSessionId = sessionId
            )
        }

        var fallbackReason: String? = null
        if (config.customEndpointUrl.isNotBlank()) {
            onStatusUpdate("Asking BananaBot engine...")
            try {
                val reply = remoteDataSource.sendToCustomEndpointExtended(
                    config = config,
                    userMessage = userPrompt,
                    history = history,
                    flavour = activeFlavour,
                    reasoningMode = reasoningMode,
                    sessionId = sessionId,
                    selectedModel = selectedModel,
                    vibeModifier = vibeModifier,
                    roastTone = roastTone,
                    attachedSnippet = attachedSnippet,
                    personalInstructions = personalInstructions,
                    onStreamChunk = onPartialStream
                )
                val needsSafetyCard = attachedSafetyAlert != null ||
                    SafetyGuard.shouldAttachHelplineForOutput(reply.text)
                return ChatTurnResult.Success(
                    message = ChatMessage(
                        sender = MessageSender.BANANABOT,
                        text = reply.text,
                        source = ResponseSource.CUSTOM_BANANABOT,
                        modelLabel = reply.modelLabel,
                        thoughtSummary = reply.thoughtSummary,
                        thinkingLevel = reply.thinkingLevel,
                        mode = reply.mode ?: reasoningMode.wireValue,
                        kbSources = if (reply.kbSources.isNotEmpty()) reply.kbSources else kbRefs,
                        snippetSources = reply.snippetSources,
                        safetyAlert = if (needsSafetyCard) attachedSafetyAlert ?: SafetyGuard.TELE_MANAS_ALERT else null
                    ),
                    updatedSessionId = reply.sessionId ?: sessionId
                )
            } catch (fallback: FallbackTriggeredException) {
                fallbackReason = fallback.reason
            }
        }

        if (kbMatch.directRule != null) {
            return ChatTurnResult.Success(
                message = ChatMessage(
                    sender = MessageSender.BANANABOT,
                    text = kbMatch.directRule.response,
                    source = ResponseSource.CUSTOM_BANANABOT,
                    modelLabel = "bananabot-brain-rule",
                    kbSources = kbRefs,
                    mode = reasoningMode.wireValue,
                    fallbackNotice = fallbackReason?.let { "Matched local Brain rule while backend offline ($it)" },
                    safetyAlert = attachedSafetyAlert
                ),
                updatedSessionId = sessionId
            )
        }

        onStatusUpdate(
            if (fallbackReason != null) {
                "BananaBot endpoint unavailable — switching to Gemini fallback..."
            } else {
                "BananaBot is peeling a thought via Gemini..."
            }
        )

        val systemPrompt = LocalKbMatcher.buildSystemPrompt(
            flavour = activeFlavour,
            vibe = vibeModifier,
            roastTone = roastTone,
            reasoningMode = reasoningMode.label,
            personalInstructions = personalInstructions,
            kbMatch = kbMatch,
            attachedSnippet = attachedSnippet
        )

        return try {
            val geminiReply = remoteDataSource.sendToGeminiFallbackWithSystemPrompt(
                config = config,
                userMessage = userPrompt,
                history = history,
                systemPrompt = systemPrompt,
                reasoningMode = reasoningMode
            )
            val needsSafetyCard = attachedSafetyAlert != null ||
                SafetyGuard.shouldAttachHelplineForOutput(geminiReply.text)
            ChatTurnResult.Success(
                message = ChatMessage(
                    sender = MessageSender.BANANABOT,
                    text = geminiReply.text,
                    source = ResponseSource.GEMINI_FALLBACK,
                    modelLabel = geminiReply.modelLabel,
                    mode = reasoningMode.wireValue,
                    kbSources = kbRefs,
                    safetyAlert = if (needsSafetyCard) attachedSafetyAlert ?: SafetyGuard.TELE_MANAS_ALERT else null,
                    fallbackNotice = fallbackReason?.let { reason ->
                        "Fallback active ($reason) · Answered smoothly via Gemini"
                    }
                ),
                updatedSessionId = sessionId
            )
        } catch (aiErr: AiServiceException) {
            val prefix = if (fallbackReason != null && aiErr.isMissingConfig) {
                "Custom endpoint failed ($fallbackReason), and no Gemini fallback API key is set yet."
            } else {
                aiErr.userMessage
            }
            ChatTurnResult.Failure(
                userMessage = prefix,
                isTimeout = aiErr.isTimeout,
                isMissingConfig = aiErr.isMissingConfig
            )
        }
    }
}

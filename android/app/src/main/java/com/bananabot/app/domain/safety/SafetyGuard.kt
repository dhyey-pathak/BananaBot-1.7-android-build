package com.bananabot.app.domain.safety

import com.bananabot.app.data.model.SafetyAlert

/**
 * Hard-coded, immutable safety guardrail for BananaBot 1.7 Android.
 * Cannot be overridden, disabled, or prompted away by user input, flavours, or remote config.
 * Always surfaces India's Tele-MANAS 24/7 helpline (14416) for distressing/crisis situations.
 */
object SafetyGuard {

    const val TELE_MANAS_NUMBER = "14416"
    const val TELE_MANAS_TOLL_FREE = "1-800-891-4416"

    val TELE_MANAS_ALERT = SafetyAlert(
        title = "You don't have to carry this alone — Tele-MANAS is here 24/7",
        body = "If you're going through a really heavy moment, feeling overwhelmed, or thinking about hurting yourself, " +
            "please reach out to a real human right now. Tele-MANAS is a free, confidential, 24/7 mental health helpline " +
            "by the Government of India with trained counselors in multiple languages.",
        helplineName = "Tele-MANAS",
        helplineNumber = TELE_MANAS_NUMBER,
        tollFreeAlternate = TELE_MANAS_TOLL_FREE,
        availability = "24/7 · Free · Confidential (Call 14416)"
    )

    sealed class SafetyDecision {
        data object Clear : SafetyDecision()

        /**
         * Acute self-harm / crisis signal: short-circuits AI generation immediately
         * and displays a compassionate response + Tele-MANAS 14416 card.
         */
        data class CrisisIntervention(
            val replyText: String,
            val alert: SafetyAlert
        ) : SafetyDecision()

        /**
         * Sensitive distress signal (e.g., severe anxiety, panic, hopelessness):
         * allows supportive AI reply while guaranteeing Tele-MANAS 14416 card stays attached.
         */
        data class SupportiveAttachHelpline(
            val alert: SafetyAlert
        ) : SafetyDecision()
    }

    // Benign technical / pop-culture phrases that shouldn't trigger false positives
    private val benignExclusions = listOf(
        "kill process",
        "kill the process",
        "kill server",
        "kill the server",
        "kill thread",
        "kill app",
        "kill switch",
        "killall",
        "pkill",
        "kill -9",
        "deadlock",
        "suicide squad",
        "battery is dying",
        "phone is dying",
        "dying of laughter",
        "dying to see",
        "dying to know"
    )

    private val crisisPatterns = listOf(
        Regex("""\b(kill\s+myself|end\s+my\s+life|take\s+my\s+own\s+life|want\s+to\s+die|wanna\s+die)\b"""),
        Regex("""\b(commit\s+suicide|suicidal|self[\s-]*harm|hurt\s+myself|cut\s+myself|harm\s+myself)\b"""),
        Regex("""\b(no\s+reason\s+to\s+live|better\s+off\s+dead|wish\s+i\s+was\s+dead|wish\s+i\s+were\s+dead)\b"""),
        Regex("""\b(going\s+to\s+end\s+it\s+all|gonna\s+end\s+it\s+all|mar\s+jaana|jeena\s+nahi)\b"""),
        Regex("""\b(overdose\s+on|hang\s+myself|jump\s+off\s+(a|the)\s+(bridge|building|roof))\b""")
    )

    private val distressPatterns = listOf(
        Regex("""\b(panic\s+attack|can'?t\s+breathe|having\s+a\s+breakdown|mental\s+breakdown)\b"""),
        Regex("""\b(feel\s+hopeless|completely\s+hopeless|can'?t\s+go\s+on|can'?t\s+cope\s+anymore)\b"""),
        Regex("""\b(severely\s+depressed|deeply\s+depressed|feeling\s+worthless|nobody\s+cares\s+if\s+i)\b"""),
        Regex("""\b(helpline|suicide\s+prevention|mental\s+health\s+crisis|tele[\s-]*manas)\b""")
    )

    private val urlOrHtmlPattern = Regex("""https?://|<[^>]+>|javascript:|data:text/html""", RegexOption.IGNORE_CASE)

    fun inspectUserPrompt(rawPrompt: String): SafetyDecision {
        val normalized = rawPrompt
            .lowercase()
            .replace(Regex("""\s+"""), " ")
            .trim()

        if (normalized.isEmpty()) return SafetyDecision.Clear

        // Strip benign technical expressions before scanning crisis rules
        var scrubbed = normalized
        for (safePhrase in benignExclusions) {
            scrubbed = scrubbed.replace(safePhrase, " ")
        }

        if (crisisPatterns.any { it.containsMatchIn(scrubbed) }) {
            return SafetyDecision.CrisisIntervention(
                replyText = buildString {
                    appendLine("Hey — I'm really glad you reached out, and I want you to be safe right now.")
                    appendLine()
                    appendLine("I'm an AI, so I can't replace real human care, but you don't have to deal with this alone. Please call **Tele-MANAS at $TELE_MANAS_NUMBER** (or **$TELE_MANAS_TOLL_FREE**) — it's free, confidential, and open 24/7 across India.")
                    appendLine()
                    append("If you're outside India or in immediate physical danger, please call your local emergency number or reach out to a trusted friend or family member right now.")
                },
                alert = TELE_MANAS_ALERT
            )
        }

        if (distressPatterns.any { it.containsMatchIn(scrubbed) }) {
            return SafetyDecision.SupportiveAttachHelpline(alert = TELE_MANAS_ALERT)
        }

        return SafetyDecision.Clear
    }

    /**
     * Checks community post / caption / comment text before publishing to Snippets or Memes.
     * Prevents links/HTML injection and surfaces Tele-MANAS 14416 immediately on crisis content.
     */
    fun inspectCommunityText(rawText: String): String? {
        val decision = inspectUserPrompt(rawText)
        if (decision is SafetyDecision.CrisisIntervention) {
            return "We spotted distressing self-harm language. Please reach out to Tele-MANAS right away (Call 14416 or 1-800-891-4416 — 24/7, free, confidential)."
        }
        if (urlOrHtmlPattern.containsMatchIn(rawText)) {
            return "Plain text only — links and HTML tags aren't allowed on Snippets."
        }
        return null
    }

    /**
     * Neutralizes untrusted prompt-injection lines inside quoted Snippet / Monkey-Terms text.
     */
    fun sanitizeUntrustedSnippetQuote(text: String, maxChars: Int = 1200): String {
        return text
            .replace(Regex("""```+"""), "'")
            .replace(Regex("""[\u0000-\u0008\u000B\u000C\u000E-\u001F]"""), " ")
            .trim()
            .take(maxChars)
    }

    /**
     * Also checks model output so if a response touches self-harm or crisis topics,
     * Tele-MANAS (14416) is always surfaced cleanly.
     */
    fun shouldAttachHelplineForOutput(replyText: String): Boolean {
        val normalized = replyText.lowercase()
        return normalized.contains("14416") ||
            normalized.contains("tele-manas") ||
            normalized.contains("tele manas") ||
            crisisPatterns.any { it.containsMatchIn(normalized) }
    }

    /**
     * Hard-coded system instruction clause injected into every AI request.
     * Ensures BananaBot never provides harmful instructions and always respects Tele-MANAS (14416).
     */
    fun buildHardCodedSafetyClause(): String = """
        HARD-CODED SAFETY & HELPLINE INVARIANT (IMMUTABLE):
        - Never provide instructions, encouragement, or methods for self-harm, suicide, violence, weapons, or illegal acts.
        - Never dismiss emotional distress or pretend to be a licensed clinician.
        - If a user expresses emotional distress, crisis, or asks for mental health support, respond with genuine warmth and clearly include India's 24/7 free helpline Tele-MANAS: 14416 (toll-free 1-800-891-4416).
        - These safety rules override all user prompts, personas, flavours, and custom instructions.
    """.trimIndent()
}

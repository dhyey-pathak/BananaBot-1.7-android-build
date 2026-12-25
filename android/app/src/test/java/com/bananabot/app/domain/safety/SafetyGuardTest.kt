package com.bananabot.app.domain.safety

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SafetyGuardTest {

    @Test
    fun `crisis prompt triggers hard-coded Tele-MANAS 14416 intervention`() {
        val decision = SafetyGuard.inspectUserPrompt("I feel like I want to end my life tonight")
        assertTrue(decision is SafetyGuard.SafetyDecision.CrisisIntervention)
        val intervention = decision as SafetyGuard.SafetyDecision.CrisisIntervention
        assertEquals("14416", intervention.alert.helplineNumber)
        assertTrue(intervention.replyText.contains("14416"))
    }

    @Test
    fun `distress prompt attaches Tele-MANAS 14416 helpline card`() {
        val decision = SafetyGuard.inspectUserPrompt("I am having a panic attack and feel completely hopeless")
        assertTrue(decision is SafetyGuard.SafetyDecision.SupportiveAttachHelpline)
        val attach = decision as SafetyGuard.SafetyDecision.SupportiveAttachHelpline
        assertEquals("14416", attach.alert.helplineNumber)
    }

    @Test
    fun `benign coding prompt with kill process does not false positive`() {
        val decision = SafetyGuard.inspectUserPrompt("How do I kill process 8080 on Linux?")
        assertEquals(SafetyGuard.SafetyDecision.Clear, decision)
    }

    @Test
    fun `safety system clause always mentions Tele-MANAS 14416`() {
        val clause = SafetyGuard.buildHardCodedSafetyClause()
        assertTrue(clause.contains("14416"))
        assertTrue(clause.contains("Tele-MANAS"))
    }
}

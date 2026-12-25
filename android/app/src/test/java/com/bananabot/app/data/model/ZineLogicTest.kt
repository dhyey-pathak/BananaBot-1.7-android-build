package com.bananabot.app.data.model

import com.bananabot.app.domain.safety.SafetyGuard
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ZineLogicTest {

    @Test
    fun `pop quiz has all 25 unique questions and wildcard quiz has 5 questions`() {
        assertEquals(25, ZineCatalogs.POP_QUESTIONS.size)
        assertEquals(25, ZineCatalogs.POP_QUESTIONS.map { it.id }.distinct().size)
        assertEquals(25, ZineCatalogs.WAKEUP_LINES.size)
        assertEquals("Are you alive bruh? You slept or what?", ZineCatalogs.WAKEUP_LINES.first())
        assertEquals(5, ZineCatalogs.WILDCARD_QUESTIONS.size)
    }

    @Test
    fun `zine badges catalog contains all 11 unlockable achievements`() {
        assertEquals(11, ZineBadgeId.entries.size)
    }

    @Test
    fun `community safety blocks external links HTML and crisis content while quoting safely`() {
        assertNotNull(SafetyGuard.inspectCommunityText("Click https://spam.example.com now"))
        assertNotNull(SafetyGuard.inspectCommunityText("<script>alert(1)</script>"))
        val crisisErr = SafetyGuard.inspectCommunityText("I want to kill myself tonight")
        assertNotNull(crisisErr)
        assertTrue(crisisErr!!.contains("14416"))
    }
}

package com.bananabot.app.data.audio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SfxTypingProfileTest {

    @Test
    fun `space backspace and enter produce distinct low-end tactile profiles`() {
        val space = TypingAudioProfiles.getProfile(" ")
        val bs = TypingAudioProfiles.getProfile("Backspace")
        val enter = TypingAudioProfiles.getProfile("Enter")

        assertEquals(TypingCategory.SPACE, space.category)
        assertEquals(0.90f, space.playbackRate, 0.001f)

        assertEquals(TypingCategory.BACKSPACE, bs.category)
        assertEquals(0.92f, bs.playbackRate, 0.001f)

        assertEquals(TypingCategory.ENTER, enter.category)
        assertEquals(0.93f, enter.playbackRate, 0.001f)
    }

    @Test
    fun `letters digits and symbols stay within tight harmonic pitch band`() {
        val samples = listOf("a", "e", "z", "B", "7", "!")
        for (sample in samples) {
            val profile = TypingAudioProfiles.getProfile(sample)
            assertTrue(
                "Playback rate for '$sample' out of band: ${profile.playbackRate}",
                profile.playbackRate in 0.94f..1.08f
            )
        }
    }
}

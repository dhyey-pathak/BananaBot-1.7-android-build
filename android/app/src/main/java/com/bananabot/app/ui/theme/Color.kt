package com.bananabot.app.ui.theme

import androidx.compose.ui.graphics.Color
import com.bananabot.app.data.model.PaperMoodPreset
import com.bananabot.app.data.model.ThemeId

data class ZinePalette(
    val bgCream: Color,
    val surfaceCard: Color,
    val surfaceMuted: Color,
    val accentYellow: Color,
    val accentYellowSoft: Color,
    val inkCharcoal: Color,
    val mutedBrown: Color,
    val borderInk: Color,
    val crisisRed: Color,
    val mintGreen: Color,
    val inkBlue: Color,
    val terracotta: Color,
    val grainAlpha: Float,
    val headerBg: Color,
    val headerInk: Color
)

object ZineColors {
    val CreamDefault = Color(0xFFFFFBF2)
    val CardDefault = Color(0xFFF4EBDD)
    val AccentYellow = Color(0xFFF5CE42)
    val AccentYellowSoft = Color(0xFFFFF3B0)
    val InkCharcoal = Color(0xFF242321)
    val MutedBrown = Color(0xFF856B4F)
    val CrisisRed = Color(0xFFD64545)
    val MintGreen = Color(0xFF3F8E63)
    val InkBlue = Color(0xFF4A7CA5)
    val Terracotta = Color(0xFFD96B4D)

    fun resolve(themeId: String, paperMood: String): ZinePalette {
        val paperBg = when (paperMood) {
            PaperMoodPreset.INKED.id -> Color(0xFFF3E6CB)
            PaperMoodPreset.SUNNY.id -> Color(0xFFFFF8D6)
            else -> CreamDefault
        }
        return when (themeId) {
            ThemeId.NEWSPRINT.id -> ZinePalette(
                bgCream = if (paperMood == PaperMoodPreset.CLASSIC.id) Color(0xFFFFFAED) else paperBg,
                surfaceCard = Color(0xFFF4EBDD),
                surfaceMuted = Color(0xFFEAE0CE),
                accentYellow = AccentYellow,
                accentYellowSoft = AccentYellowSoft,
                inkCharcoal = InkCharcoal,
                mutedBrown = MutedBrown,
                borderInk = InkCharcoal,
                crisisRed = CrisisRed,
                mintGreen = MintGreen,
                inkBlue = InkBlue,
                terracotta = Terracotta,
                grainAlpha = 0.035f,
                headerBg = Color(0xFFFFFBF2),
                headerInk = InkCharcoal
            )
            ThemeId.BROADSHEET.id -> ZinePalette(
                bgCream = if (paperMood == PaperMoodPreset.CLASSIC.id) Color(0xFFF2E6D0) else paperBg,
                surfaceCard = Color(0xFFE8D8BD),
                surfaceMuted = Color(0xFFDCC9A8),
                accentYellow = Color(0xFFEBC334),
                accentYellowSoft = Color(0xFFF7E599),
                inkCharcoal = Color(0xFF272119),
                mutedBrown = Color(0xFF6F5438),
                borderInk = Color(0xFF5C442B),
                crisisRed = Color(0xFFC23B3B),
                mintGreen = Color(0xFF357A54),
                inkBlue = Color(0xFF3C6A8F),
                terracotta = Color(0xFFC45B3E),
                grainAlpha = 0.055f,
                headerBg = Color(0xFFE8D8BD),
                headerInk = Color(0xFF272119)
            )
            else -> ZinePalette( // Paper on Charcoal
                bgCream = paperBg,
                surfaceCard = CardDefault,
                surfaceMuted = Color(0xFFE9DEC9),
                accentYellow = AccentYellow,
                accentYellowSoft = AccentYellowSoft,
                inkCharcoal = InkCharcoal,
                mutedBrown = MutedBrown,
                borderInk = InkCharcoal,
                crisisRed = CrisisRed,
                mintGreen = MintGreen,
                inkBlue = InkBlue,
                terracotta = Terracotta,
                grainAlpha = 0.04f,
                headerBg = InkCharcoal,
                headerInk = CreamDefault
            )
        }
    }
}

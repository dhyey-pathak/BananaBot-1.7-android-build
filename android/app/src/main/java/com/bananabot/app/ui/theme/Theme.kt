package com.bananabot.app.ui.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.shape.RoundedCornerShape
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.bananabot.app.data.model.DensityMode
import com.bananabot.app.data.model.FontSizeMode
import com.bananabot.app.data.model.MotionMode
import com.bananabot.app.data.model.PaperMoodPreset
import com.bananabot.app.data.model.ThemeId

val LocalZinePalette = staticCompositionLocalOf {
    ZineColors.resolve(ThemeId.CHARCOAL.id, PaperMoodPreset.CLASSIC.id)
}
val LocalMotionMode = staticCompositionLocalOf { MotionMode.FULL }
val LocalDensityMode = staticCompositionLocalOf { DensityMode.COMFORTABLE }
val LocalFontSizeMode = staticCompositionLocalOf { FontSizeMode.DEFAULT }
val LocalXrayMode = staticCompositionLocalOf { false }
val LocalShowGrain = staticCompositionLocalOf { true }

object ZineTheme {
    val palette: ZinePalette
        @Composable
        @ReadOnlyComposable
        get() = LocalZinePalette.current
}

@Composable
fun BananaBotTheme(
    themeId: String = ThemeId.CHARCOAL.id,
    paperMood: String = PaperMoodPreset.CLASSIC.id,
    motionMode: MotionMode = MotionMode.FULL,
    densityMode: DensityMode = DensityMode.COMFORTABLE,
    fontSizeMode: FontSizeMode = FontSizeMode.DEFAULT,
    xrayMode: Boolean = false,
    showGrain: Boolean = true,
    content: @Composable () -> Unit
) {
    val palette = ZineColors.resolve(themeId, paperMood)
    val colorScheme = lightColorScheme(
        primary = palette.accentYellow,
        onPrimary = palette.inkCharcoal,
        secondary = palette.accentYellowSoft,
        onSecondary = palette.inkCharcoal,
        background = palette.bgCream,
        onBackground = palette.inkCharcoal,
        surface = palette.surfaceCard,
        onSurface = palette.inkCharcoal,
        surfaceVariant = palette.surfaceMuted,
        onSurfaceVariant = palette.mutedBrown,
        outline = palette.borderInk,
        error = palette.crisisRed,
        onError = Color.White
    )

    CompositionLocalProvider(
        LocalZinePalette provides palette,
        LocalMotionMode provides motionMode,
        LocalDensityMode provides densityMode,
        LocalFontSizeMode provides fontSizeMode,
        LocalXrayMode provides xrayMode,
        LocalShowGrain provides showGrain
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = buildZineTypography(fontSizeMode),
            content = content
        )
    }
}

/**
 * Signature Zine-Core card modifier: hard ink border, optional X-Ray dashed blueprint stroke,
 * and clean offset stamp shadow drawn efficiently in a single DrawBehind pass.
 */
@Composable
fun Modifier.zineBox(
    bgColor: Color = ZineTheme.palette.surfaceCard,
    borderColor: Color = ZineTheme.palette.borderInk,
    shadowColor: Color = ZineTheme.palette.borderInk,
    cornerRadius: Dp = 12.dp,
    shadowOffset: Dp = 3.dp,
    borderWidth: Dp = 2.dp
): Modifier {
    val xray = LocalXrayMode.current
    val shape = RoundedCornerShape(cornerRadius)
    return this
        .drawBehind {
            if (shadowOffset > 0.dp && !xray) {
                val offPx = shadowOffset.toPx()
                val rPx = cornerRadius.toPx()
                drawRoundRect(
                    color = shadowColor,
                    topLeft = Offset(offPx, offPx),
                    size = size,
                    cornerRadius = androidx.compose.ui.geometry.CornerRadius(rPx, rPx)
                )
            }
            if (xray) {
                drawRect(
                    color = Color(0xFF1F6FEB),
                    style = Stroke(
                        width = 1.5.dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 6f), 0f)
                    )
                )
            }
        }
        .background(if (xray) bgColor.copy(alpha = 0.65f) else bgColor, shape)
        .border(borderWidth, if (xray) Color(0xFF1F6FEB) else borderColor, shape)
}

package com.bananabot.app.data.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import com.bananabot.app.R
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.round

enum class SfxId(
    val resId: Int,
    val label: String,
    val timing: String,
    val delayMs: Long,
    val startOffsetMs: Int,
    val maxDurationMs: Long,
    val fadeOutMs: Long,
    val volume: Float,
    val cooldownMs: Long,
    val desktopOnly: Boolean = false,
    val skipWhenReducedMotion: Boolean = false
) {
    RAGE_CORE(R.raw.sfx_rage_core, "Rage-click core meme hit", "easter-egg", 0L, 0, 3000L, 120L, 0.85f, 8000L),
    SNAP_CLICK(R.raw.sfx_snap_click, "Primary buttons, tabs & Pages / Home", "pointer-down", 0L, 0, 140L, 25L, 0.34f, 75L),
    SECONDARY_CLICK(R.raw.sfx_secondary_click, "Secondary buttons & Enlarge Tabs", "pointer-down", 0L, 0, 140L, 25L, 0.30f, 75L),
    PICKER_TILE(R.raw.sfx_picker_tile, "Custom zine picker option select", "option-select", 0L, 0, 180L, 30L, 0.42f, 80L),
    PICKER_MENU(R.raw.sfx_picker_menu, "Secondary / persona picker option select", "option-select", 0L, 0, 180L, 30L, 0.36f, 80L),
    CHECKBOX_TICK(R.raw.sfx_checkbox_tick, "Checkbox & tick confirmation", "toggle", 0L, 0, 220L, 30L, 0.42f, 90L),
    TOGGLE_ON(R.raw.sfx_toggle_on, "Switch / toggle ON", "toggle", 0L, 0, 220L, 30L, 0.44f, 90L),
    TOGGLE_OFF(R.raw.sfx_toggle_off, "Switch / toggle OFF", "toggle", 0L, 0, 220L, 30L, 0.42f, 90L),
    ROUTE_SWIPE(R.raw.sfx_route_swipe, "Route swipes & Zine Deck flings", "anim-start", 0L, 0, 280L, 40L, 0.30f, 140L, skipWhenReducedMotion = true),
    DRAWER_CHIME(R.raw.sfx_drawer_chime, "Pages drawer open/close & deck switches", "anim-start", 0L, 0, 280L, 40L, 0.30f, 140L, skipWhenReducedMotion = true),
    REWARD_PING(R.raw.sfx_reward_ping, "Pop Quiz win & completion ping", "post-state", 50L, 0, 350L, 50L, 0.46f, 200L),
    REWARD_DING(R.raw.sfx_reward_ding, "Badge unlocked / toaster completion ding", "post-state", 50L, 0, 350L, 50L, 0.46f, 200L),
    AWKWARD_MOMENT(R.raw.sfx_awkward_moment, "Idle wake-up roast / awkward pause", "anim-start", 20L, 0, 1200L, 60L, 0.42f, 500L),
    BLUSH_RIZZ(R.raw.sfx_blush_rizz, "Idle wake-up rizz reaction", "anim-start", 20L, 0, 1200L, 60L, 0.38f, 500L),
    GASP_POP(R.raw.sfx_gasp_pop, "Pop quiz / idle gasp reaction", "anim-start", 0L, 0, 180L, 60L, 0.42f, 500L),
    LIP_POP(R.raw.sfx_lip_pop, "Cheeky lip-pop reaction", "anim-start", 0L, 0, 180L, 60L, 0.42f, 500L),
    LEGO_DIE(R.raw.sfx_lego_die, "Prank flow impact / collapse", "state-change", 0L, 0, 900L, 50L, 0.65f, 250L),
    FINGER_SNAP(R.raw.sfx_finger_snap, "Prank warning snap", "state-change", 0L, 0, 250L, 50L, 0.56f, 250L),
    HOVER_TICK(R.raw.sfx_hover_tick, "Desktop-only subtle button hover", "pointer-enter", 0L, 0, 120L, 25L, 0.18f, 160L, desktopOnly = true),
    HOVER_BUBBLE(R.raw.sfx_hover_bubble, "Desktop-only soft tab hover bubble", "pointer-enter", 0L, 0, 120L, 25L, 0.18f, 160L, desktopOnly = true),
    TYPING_DOT(R.raw.sfx_typing_dot, "Per-character mechanical dot keystroke", "typing-key", 0L, 188, 56L, 18L, 0.34f, 38L, skipWhenReducedMotion = true)
}

enum class TypingCategory {
    SPACE, BACKSPACE, ENTER, UPPER, VOWEL, CONSONANT, DIGIT, SYMBOL
}

data class TypingCharacterProfile(
    val playbackRate: Float,
    val gainScale: Float,
    val category: TypingCategory
)

object TypingAudioProfiles {
    private val vowels = setOf('a', 'e', 'i', 'o', 'u', 'A', 'E', 'I', 'O', 'U')

    /**
     * Deterministic per-character audio profile matching web `sfxEngine.ts` 1-to-1:
     * - Letters/digits/symbols stay within a tight 0.94–1.08 pitch band
     * - Space (0.90), Backspace (0.92), and Enter (0.93) have tactile low-end distinction
     */
    fun getProfile(keyOrChar: String): TypingCharacterProfile {
        if (keyOrChar == " " || keyOrChar == "Spacebar") {
            return TypingCharacterProfile(0.90f, 1.06f, TypingCategory.SPACE)
        }
        if (keyOrChar == "Backspace" || keyOrChar == "Delete") {
            return TypingCharacterProfile(0.92f, 0.86f, TypingCategory.BACKSPACE)
        }
        if (keyOrChar == "Enter") {
            return TypingCharacterProfile(0.93f, 1.10f, TypingCategory.ENTER)
        }

        val ch = keyOrChar.lastOrNull() ?: 'a'
        val cp = ch.code
        fun round3(v: Float): Float = (round(v * 1000f) / 1000f)

        return when {
            ch in '0'..'9' -> TypingCharacterProfile(
                playbackRate = round3(1.02f + (cp % 5) * 0.012f),
                gainScale = 1.0f,
                category = TypingCategory.DIGIT
            )
            ch in 'A'..'Z' -> TypingCharacterProfile(
                playbackRate = round3(1.03f + (cp % 5) * 0.012f),
                gainScale = 1.04f,
                category = TypingCategory.UPPER
            )
            ch in vowels -> TypingCharacterProfile(
                playbackRate = round3(0.97f + (cp % 4) * 0.013f),
                gainScale = 0.98f,
                category = TypingCategory.VOWEL
            )
            ch in 'a'..'z' || cp > 127 -> TypingCharacterProfile(
                playbackRate = round3(0.94f + ((cp * 7) % 9) * 0.011f),
                gainScale = 0.99f,
                category = TypingCategory.CONSONANT
            )
            else -> TypingCharacterProfile(
                playbackRate = round3(1.01f + (cp % 6) * 0.013f),
                gainScale = 0.94f,
                category = TypingCategory.SYMBOL
            )
        }
    }
}

/**
 * Off-main-thread SFX & Prank Audio Engine for BananaBot 1.7 Android.
 * Uses MediaPlayer on a background executor so seek offsets, max duration clamping,
 * cooldowns, typing speed throttling, and clean lifecycle teardown never stutter UI frames.
 */
class SfxManager(private val appContext: Context) {

    private val audioExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val lastPlayedAt = ConcurrentHashMap<SfxId, Long>()
    private val activePlayers = ConcurrentHashMap.newKeySet<MediaPlayer>()
    private val reactionQueue = ArrayDeque<SfxId>()
    private var lastReactionId: SfxId? = null

    private var soundPool: SoundPool? = null
    private val loadedPoolIds = ConcurrentHashMap<SfxId, Int>()
    private val isPoolReady = ConcurrentHashMap<Int, Boolean>()

    @Volatile
    var sfxEnabled: Boolean = false

    @Volatile
    var reducedMotion: Boolean = false

    @Volatile
    var chillModeOpen: Boolean = false

    @Volatile
    var videoOrPrankAudioPlaying: Boolean = false

    @Volatile
    private var prankPlayer: MediaPlayer? = null
    private val released = AtomicBoolean(false)

    private var lastTypingKeystrokeMs = 0L
    private var lastTypingPlayedMs = 0L
    private var prevTypedText = ""

    private fun ensureSoundPool(): SoundPool {
        soundPool?.let { return it }
        val pool = SoundPool.Builder()
            .setMaxStreams(6)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .build()
        pool.setOnLoadCompleteListener { _, sampleId, status ->
            if (status == 0) {
                isPoolReady[sampleId] = true
            }
        }
        soundPool = pool
        return pool
    }

    fun playSfx(
        id: SfxId,
        volumeScale: Float = 1f,
        playbackRate: Float = 1f,
        durationScale: Float = 1f,
        delayMs: Long? = null,
        bypassPref: Boolean = false,
        ignoreCooldown: Boolean = false,
        allowDuringVideo: Boolean = false
    ): Boolean {
        if (released.get()) return false
        if (id.desktopOnly) return false
        if (id.skipWhenReducedMotion && reducedMotion) return false
        if (!bypassPref && !sfxEnabled) return false
        if (chillModeOpen) return false
        if (!allowDuringVideo && videoOrPrankAudioPlaying) return false

        val now = System.currentTimeMillis()
        if (!ignoreCooldown) {
            val prev = lastPlayedAt[id] ?: 0L
            if (now - prev < id.cooldownMs) return false
        }
        lastPlayedAt[id] = now

        val effectiveDelay = delayMs ?: id.delayMs
        val targetVol = (id.volume * volumeScale).coerceIn(0f, 1f)
        if (targetVol <= 0f) return false

        val runnable = Runnable {
            playInternal(id, targetVol, playbackRate.coerceIn(0.75f, 1.5f), durationScale)
        }

        if (effectiveDelay > 0L) {
            mainHandler.postDelayed({ audioExecutor.execute(runnable) }, effectiveDelay)
        } else {
            audioExecutor.execute(runnable)
        }
        return true
    }

    private fun playInternal(id: SfxId, volume: Float, rate: Float, durationScale: Float) {
        if (released.get()) return
        // Fast SoundPool path for short untrimmed UI ticks when preloaded
        if (id.startOffsetMs == 0 && id.maxDurationMs <= 360L) {
            val pool = ensureSoundPool()
            val sampleId = loadedPoolIds[id]
            if (sampleId == null) {
                val sid = runCatching { pool.load(appContext, id.resId, 1) }.getOrNull()
                if (sid != null) loadedPoolIds[id] = sid
            } else if (isPoolReady[sampleId] == true) {
                pool.play(sampleId, volume, volume, 1, 0, rate)
                return
            }
        }

        // Trimmed MediaPlayer path with startOffset + maxDuration clamp
        runCatching {
            val player = MediaPlayer.create(appContext, id.resId) ?: return
            activePlayers.add(player)
            player.setVolume(volume, volume)
            if (id.startOffsetMs > 0) {
                runCatching { player.seekTo(id.startOffsetMs) }
            }
            if (rate != 1f) {
                runCatching {
                    player.playbackParams = player.playbackParams.setSpeed(rate)
                }
            }
            val stopDelay = (id.maxDurationMs * durationScale).toLong().coerceAtLeast(35L)
            player.setOnCompletionListener { mp ->
                activePlayers.remove(mp)
                runCatching { mp.release() }
            }
            player.start()
            mainHandler.postDelayed({
                if (activePlayers.remove(player)) {
                    runCatching {
                        if (player.isPlaying) player.stop()
                        player.release()
                    }
                }
            }, stopDelay)
        }
    }

    fun playRandomReactionSfx(): Boolean {
        if (reactionQueue.isEmpty()) {
            val shuffled = listOf(
                SfxId.AWKWARD_MOMENT,
                SfxId.BLUSH_RIZZ,
                SfxId.GASP_POP,
                SfxId.LIP_POP
            ).shuffled()
            reactionQueue.addAll(shuffled)
            if (reactionQueue.size > 1 && lastReactionId != null && reactionQueue.first() == lastReactionId) {
                val first = reactionQueue.removeFirst()
                reactionQueue.addLast(first)
            }
        }
        val next = if (reactionQueue.isEmpty()) SfxId.AWKWARD_MOMENT else reactionQueue.removeFirst()
        lastReactionId = next
        return playSfx(next)
    }

    /**
     * Diff-based per-character typing sound for Compose TextField `onValueChange`
     * so single keystrokes never double-fire and bursts stay smoothly throttled.
     */
    fun onTextInputChanged(nextText: String) {
        val oldText = prevTypedText
        prevTypedText = nextText
        if (nextText == oldText) return
        val delta = nextText.length - oldText.length
        when {
            delta == 1 -> playTypingKeySfx(nextText.last().toString())
            delta == -1 -> playTypingKeySfx("Backspace")
            delta > 1 -> Unit // Ignore multi-char paste bursts
        }
    }

    fun resetTypingDiffTracker(currentText: String = "") {
        prevTypedText = currentText
    }

    fun playTypingKeySfx(keyOrChar: String): Boolean {
        if (!sfxEnabled || reducedMotion || chillModeOpen || videoOrPrankAudioPlaying) return false
        val now = System.currentTimeMillis()
        val dtMs = if (lastTypingKeystrokeMs > 0L) now - lastTypingKeystrokeMs else 1000L
        lastTypingKeystrokeMs = now

        var minCooldown = 0L
        var speedGainScale = 1.0f
        var durationScale = 1.0f
        when {
            dtMs < 65L -> {
                minCooldown = 48L
                speedGainScale = 0.72f
                durationScale = 0.82f
            }
            dtMs < 90L -> {
                minCooldown = 38L
                speedGainScale = 0.85f
                durationScale = 0.90f
            }
        }
        if (minCooldown > 0L && now - lastTypingPlayedMs < minCooldown) return false
        lastTypingPlayedMs = now

        val profile = TypingAudioProfiles.getProfile(keyOrChar)
        return playSfx(
            id = SfxId.TYPING_DOT,
            volumeScale = profile.gainScale * speedGainScale,
            playbackRate = profile.playbackRate,
            durationScale = durationScale,
            ignoreCooldown = true
        )
    }

    fun playPrankClip(rawResId: Int, onComplete: () -> Unit = {}) {
        stopPrankClip()
        audioExecutor.execute {
            if (released.get()) return@execute
            runCatching {
                val mp = MediaPlayer.create(appContext, rawResId) ?: return@execute
                prankPlayer = mp
                videoOrPrankAudioPlaying = true
                mp.setVolume(0.9f, 0.9f)
                mp.setOnCompletionListener { finished ->
                    if (prankPlayer === finished) {
                        prankPlayer = null
                        videoOrPrankAudioPlaying = false
                    }
                    runCatching { finished.release() }
                    mainHandler.post(onComplete)
                }
                mp.start()
            }
        }
    }

    fun stopPrankClip() {
        val current = prankPlayer
        prankPlayer = null
        videoOrPrankAudioPlaying = false
        if (current != null) {
            audioExecutor.execute {
                runCatching {
                    if (current.isPlaying) current.stop()
                    current.release()
                }
            }
        }
    }

    fun stopAllSfx() {
        mainHandler.removeCallbacksAndMessages(null)
        stopPrankClip()
        val snapshot = activePlayers.toList()
        activePlayers.clear()
        audioExecutor.execute {
            snapshot.forEach { mp ->
                runCatching {
                    if (mp.isPlaying) mp.stop()
                    mp.release()
                }
            }
        }
    }

    fun release() {
        if (!released.compareAndSet(false, true)) return
        stopAllSfx()
        soundPool?.let { pool ->
            runCatching { pool.release() }
        }
        soundPool = null
        loadedPoolIds.clear()
        isPoolReady.clear()
        audioExecutor.shutdownNow()
    }
}

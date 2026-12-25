import {
  BADGE_UNLOCKED_EVENT_NAME,
  isReducedMotionActive,
  loadLivelinessPrefs,
  saveLivelinessPref,
} from "../lib/livelinessPrefs";

export type SfxId =
  | "rage_core"
  | "snap_click"
  | "secondary_click"
  | "picker_tile"
  | "picker_menu"
  | "checkbox_tick"
  | "toggle_on"
  | "toggle_off"
  | "route_swipe"
  | "drawer_chime"
  | "reward_ping"
  | "reward_ding"
  | "awkward_moment"
  | "blush_rizz"
  | "gasp_pop"
  | "lip_pop"
  | "lego_die"
  | "finger_snap"
  | "hover_tick"
  | "hover_bubble"
  | "typing_dot";

export type SfxTiming =
  | "pointer-down"
  | "option-select"
  | "toggle"
  | "anim-start"
  | "post-state"
  | "state-change"
  | "pointer-enter"
  | "easter-egg"
  | "typing-key";

export interface SfxEntry {
  id: SfxId;
  src: string;
  label: string;
  timing: SfxTiming;
  delayMs: number;
  startOffsetSec: number;
  maxDurationSec: number;
  fadeOutMs: number;
  volume: number;
  cooldownMs: number;
  desktopOnly?: boolean;
  skipWhenReducedMotion?: boolean;
  note?: string;
}

/**
 * Modular BananaBot 1.7 SFX Registry (all 21 uploaded SFX assets in /public/assets/aistudio/).
 * Every clip is lazily fetched/decoded on first trigger (never preloaded upfront) and
 * auto-clamped to Math.min(maxDurationSec, actualDuration - startOffsetSec).
 */
export const SFX_REGISTRY: Record<SfxId, SfxEntry> = {
  rage_core: {
    id: "rage_core",
    src: "/assets/aistudio/core-sound-effect_0ead4ef1.mp3",
    label: "Rage-click core meme hit",
    timing: "easter-egg",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 3.0,
    fadeOutMs: 120,
    volume: 0.85,
    cooldownMs: 8000,
    note: "Fallback slot also ready for optional core-sound-effect_2.mp3 if uploaded later.",
  },
  snap_click: {
    id: "snap_click",
    src: "/assets/aistudio/Short_Snap_Click_-_sfxfree.com_6ff801c2.mp3",
    label: "Primary buttons, tabs & Pages / Home",
    timing: "pointer-down",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.14,
    fadeOutMs: 25,
    volume: 0.34,
    cooldownMs: 75,
  },
  secondary_click: {
    id: "secondary_click",
    src: "/assets/aistudio/pauliuw_-_Click_sound_d7b93e11.mp3",
    label: "Secondary buttons & Enlarge Tabs",
    timing: "pointer-down",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.14,
    fadeOutMs: 25,
    volume: 0.3,
    cooldownMs: 75,
  },
  picker_tile: {
    id: "picker_tile",
    src: "/assets/aistudio/Wooden_Tile_Click_-_sfxfree.com_32c74497.mp3",
    label: "Custom zine picker option select",
    timing: "option-select",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.18,
    fadeOutMs: 30,
    volume: 0.42,
    cooldownMs: 80,
  },
  picker_menu: {
    id: "picker_menu",
    src: "/assets/aistudio/phoenix1291_-_Menu_009_ba03f6a1.ogg",
    label: "Secondary / persona picker option select",
    timing: "option-select",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.18,
    fadeOutMs: 30,
    volume: 0.36,
    cooldownMs: 80,
  },
  checkbox_tick: {
    id: "checkbox_tick",
    src: "/assets/aistudio/checkbox-tick_fb388224.mp3",
    label: "Checkbox & tick confirmation",
    timing: "toggle",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.22,
    fadeOutMs: 30,
    volume: 0.42,
    cooldownMs: 90,
  },
  toggle_on: {
    id: "toggle_on",
    src: "/assets/aistudio/toggle-on_09606cbe.mp3",
    label: "Switch / toggle ON",
    timing: "toggle",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.22,
    fadeOutMs: 30,
    volume: 0.44,
    cooldownMs: 90,
  },
  toggle_off: {
    id: "toggle_off",
    src: "/assets/aistudio/toggle-off_f34e1e1e.mp3",
    label: "Switch / toggle OFF",
    timing: "toggle",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.22,
    fadeOutMs: 30,
    volume: 0.42,
    cooldownMs: 90,
  },
  route_swipe: {
    id: "route_swipe",
    src: "/assets/aistudio/Synthesized_UI_Blip_Jump_-_sfxfree.com_224f280a.mp3",
    label: "Route swipes & Zine Deck flings",
    timing: "anim-start",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.28,
    fadeOutMs: 40,
    volume: 0.3,
    cooldownMs: 140,
    skipWhenReducedMotion: true,
  },
  drawer_chime: {
    id: "drawer_chime",
    src: "/assets/aistudio/Futuristic_Synth_Menu_Chime_-_sfxfree.com_6ef9faf2.mp3",
    label: "Pages drawer open/close & deck switches",
    timing: "anim-start",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.28,
    fadeOutMs: 40,
    volume: 0.3,
    cooldownMs: 140,
    skipWhenReducedMotion: true,
  },
  reward_ping: {
    id: "reward_ping",
    src: "/assets/aistudio/Synthetic_UI_Menu_Ping_-_sfxfree.com_2fa67a09.mp3",
    label: "Pop Quiz win & completion ping",
    timing: "post-state",
    delayMs: 50,
    startOffsetSec: 0,
    maxDurationSec: 0.35,
    fadeOutMs: 50,
    volume: 0.46,
    cooldownMs: 200,
  },
  reward_ding: {
    id: "reward_ding",
    src: "/assets/aistudio/soundza-toaster-oven-ding_d5995709.wav",
    label: "Badge unlocked / toaster completion ding",
    timing: "post-state",
    delayMs: 50,
    startOffsetSec: 0,
    maxDurationSec: 0.35,
    fadeOutMs: 50,
    volume: 0.46,
    cooldownMs: 200,
  },
  awkward_moment: {
    id: "awkward_moment",
    src: "/assets/aistudio/awkward-moment_f91ef5f8.mp3",
    label: "Idle wake-up roast / awkward pause",
    timing: "anim-start",
    delayMs: 20,
    startOffsetSec: 0,
    maxDurationSec: 1.2,
    fadeOutMs: 60,
    volume: 0.42,
    cooldownMs: 500,
  },
  blush_rizz: {
    id: "blush_rizz",
    src: "/assets/aistudio/blush-rizz-sound-effect_dbbde7a7.mp3",
    label: "Idle wake-up rizz reaction",
    timing: "anim-start",
    delayMs: 20,
    startOffsetSec: 0,
    maxDurationSec: 1.2,
    fadeOutMs: 60,
    volume: 0.38,
    cooldownMs: 500,
  },
  gasp_pop: {
    id: "gasp_pop",
    src: "/assets/aistudio/soundza-gasp-ui-pop_a70bae1a.wav",
    label: "Pop quiz / idle gasp reaction",
    timing: "anim-start",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.18,
    fadeOutMs: 60,
    volume: 0.42,
    cooldownMs: 500,
  },
  lip_pop: {
    id: "lip_pop",
    src: "/assets/aistudio/soundza-lip-pop-ui_3ae3a48b.wav",
    label: "Cheeky lip-pop reaction",
    timing: "anim-start",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.18,
    fadeOutMs: 60,
    volume: 0.42,
    cooldownMs: 500,
  },
  lego_die: {
    id: "lego_die",
    src: "/assets/aistudio/lego-die_52863c02.mp3",
    label: "Prank flow impact / collapse",
    timing: "state-change",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.9,
    fadeOutMs: 50,
    volume: 0.65,
    cooldownMs: 250,
  },
  finger_snap: {
    id: "finger_snap",
    src: "/assets/aistudio/OwlishMedia_-_Click-finger-snap_343b0e00.wav",
    label: "Prank warning snap",
    timing: "state-change",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.25,
    fadeOutMs: 50,
    volume: 0.56,
    cooldownMs: 250,
  },
  hover_tick: {
    id: "hover_tick",
    src: "/assets/aistudio/sfxmint-ui-hover-02_f603ebee.mp3",
    label: "Desktop-only subtle button hover",
    timing: "pointer-enter",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.12,
    fadeOutMs: 25,
    volume: 0.18,
    cooldownMs: 160,
    desktopOnly: true,
  },
  hover_bubble: {
    id: "hover_bubble",
    src: "/assets/aistudio/Tiny_Soft_Bubble_Pop_-_sfxfree.com_485ad6fe.mp3",
    label: "Desktop-only soft tab hover bubble",
    timing: "pointer-enter",
    delayMs: 0,
    startOffsetSec: 0,
    maxDurationSec: 0.12,
    fadeOutMs: 25,
    volume: 0.18,
    cooldownMs: 160,
    desktopOnly: true,
  },
  typing_dot: {
    id: "typing_dot",
    src: "/assets/aistudio/freesound_community-click-1-94229_cf622451.mp3",
    label: "Per-character mechanical dot keystroke",
    timing: "typing-key",
    delayMs: 0,
    startOffsetSec: 0.188,
    maxDurationSec: 0.056,
    fadeOutMs: 18,
    volume: 0.34,
    cooldownMs: 38,
    skipWhenReducedMotion: true,
    note: "Waveform-trimmed to 0.188s–0.244s transient slice (~188ms leading silence skipped) with dynamic per-character pitch & speed adaptation.",
  },
};

export interface PlaySfxOptions {
  /** Override entry volume multiplier (0..1). */
  volumeScale?: number;
  /** Override playback speed/pitch multiplier (default 1.0). */
  playbackRate?: number;
  /** Override max playback duration multiplier (0..1+). */
  durationScale?: number;
  /** Override entry delay in ms. */
  delayMs?: number;
  /** Skip the Sound Effects preference check (used by Rage-Click Easter Egg which has its own mute toggle). */
  bypassPref?: boolean;
  /** Allow playing even if cooldown hasn't elapsed (e.g. explicit Replay SFX button). */
  ignoreCooldown?: boolean;
  /** Allow playing while a <video> is playing (used only by explicit prank/easter-egg interactions). */
  allowDuringVideo?: boolean;
  /** Optional fallback callback if audio decoding/playback fails. */
  onFallback?: () => void;
}

const REACTION_IDS: SfxId[] = ["awkward_moment", "blush_rizz", "gasp_pop", "lip_pop"];
let reactionQueue: SfxId[] = [];
let lastReactionId: SfxId | null = null;

// Shared Web Audio state (created lazily on first real play request)
let audioCtx: AudioContext | null = null;
const bufferCache = new Map<SfxId, AudioBuffer>();
let typingSliceBuffer: AudioBuffer | null = null;
const failedDecodeIds = new Set<SfxId>();
const inflightFetches = new Map<SfxId, Promise<AudioBuffer | null>>();

// Tracking active nodes, HTML audio fallbacks, timers, and cooldowns for full cleanup
interface ActiveWebAudioHandle {
  kind: "webaudio";
  id: SfxId;
  source: AudioBufferSourceNode;
  gain: GainNode;
}
interface ActiveHtmlAudioHandle {
  kind: "html";
  id: SfxId;
  audio: HTMLAudioElement;
  fadeTimer: number | null;
  stopTimer: number | null;
}
type ActiveHandle = ActiveWebAudioHandle | ActiveHtmlAudioHandle;

const activeHandles = new Set<ActiveHandle>();
const pendingDelayTimers = new Set<number>();
const lastPlayedAt = new Map<SfxId, number>();

export function isSfxMuted(): boolean {
  try {
    return !loadLivelinessPrefs().soundEffectsEnabled;
  } catch {
    return true;
  }
}

export function setSfxMuted(muted: boolean): void {
  saveLivelinessPref("soundEffectsEnabled", !muted);
  if (muted) {
    stopAllSfx();
  }
}

export function isFinePointerDesktop(): boolean {
  try {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(pointer: fine)").matches;
  } catch {
    return false;
  }
}

export function isChillModeOpen(): boolean {
  try {
    return Boolean(
      document.querySelector('[role="dialog"][aria-label="Chill Mode meme viewer"]')
    );
  } catch {
    return false;
  }
}

export function isSnideoOrPrankAudioPlaying(): boolean {
  try {
    const media = document.querySelectorAll<HTMLMediaElement>("video, audio");
    for (let i = 0; i < media.length; i += 1) {
      const el = media[i];
      if (!el.paused && !el.ended && !el.muted && el.currentTime > 0) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function buildTypingTransientSlice(ctx: AudioContext, raw: AudioBuffer): AudioBuffer {
  const entry = SFX_REGISTRY.typing_dot;
  const sr = raw.sampleRate || ctx.sampleRate || 44100;
  const maxStart = Math.max(0, raw.duration - 0.03);
  const startSec = Math.max(0, Math.min(entry.startOffsetSec, maxStart));
  const sliceSec = Math.max(0.03, Math.min(entry.maxDurationSec, raw.duration - startSec));

  const startSample = Math.min(raw.length - 1, Math.max(0, Math.floor(startSec * sr)));
  const frameCount = Math.max(
    64,
    Math.min(raw.length - startSample, Math.round(sliceSec * sr))
  );

  const sliced = ctx.createBuffer(raw.numberOfChannels, frameCount, sr);
  const fadeInSamples = Math.min(Math.floor(frameCount * 0.15), Math.max(16, Math.round(0.0015 * sr)));
  const fadeOutSamples = Math.min(
    Math.floor(frameCount * 0.5),
    Math.max(32, Math.round((entry.fadeOutMs / 1000) * sr))
  );

  for (let ch = 0; ch < raw.numberOfChannels; ch += 1) {
    const src = raw.getChannelData(ch);
    const dst = sliced.getChannelData(ch);
    for (let i = 0; i < frameCount; i += 1) {
      let sample = src[startSample + i] ?? 0;
      if (i < fadeInSamples) {
        sample *= i / fadeInSamples;
      }
      const fromEnd = frameCount - 1 - i;
      if (fromEnd < fadeOutSamples) {
        sample *= fromEnd / fadeOutSamples;
      }
      dst[i] = sample;
    }
  }
  return sliced;
}

function loadBufferLazy(id: SfxId, ctx: AudioContext): Promise<AudioBuffer | null> {
  if (id === "typing_dot" && typingSliceBuffer) {
    return Promise.resolve(typingSliceBuffer);
  }
  const cached = bufferCache.get(id);
  if (cached) return Promise.resolve(cached);
  if (failedDecodeIds.has(id)) return Promise.resolve(null);

  const existing = inflightFetches.get(id);
  if (existing) return existing;

  const entry = SFX_REGISTRY[id];
  const promise = fetch(entry.src)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((ab) => ctx.decodeAudioData(ab))
    .then((decoded) => {
      bufferCache.set(id, decoded);
      if (id === "typing_dot") {
        typingSliceBuffer = buildTypingTransientSlice(ctx, decoded);
      }
      inflightFetches.delete(id);
      return id === "typing_dot" && typingSliceBuffer ? typingSliceBuffer : decoded;
    })
    .catch(() => {
      failedDecodeIds.add(id);
      inflightFetches.delete(id);
      return null;
    });

  inflightFetches.set(id, promise);
  return promise;
}

function stopHandle(handle: ActiveHandle): void {
  activeHandles.delete(handle);
  if (handle.kind === "webaudio") {
    try {
      handle.source.stop();
    } catch {
      // Ignore already-stopped source nodes
    }
    try {
      handle.source.disconnect();
      handle.gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    return;
  }

  if (handle.fadeTimer !== null) {
    window.clearInterval(handle.fadeTimer);
    handle.fadeTimer = null;
  }
  if (handle.stopTimer !== null) {
    window.clearTimeout(handle.stopTimer);
    handle.stopTimer = null;
  }
  try {
    handle.audio.pause();
    handle.audio.currentTime = 0;
  } catch {
    // Ignore detached media errors
  }
}

export function stopAllSfx(filterId?: SfxId): void {
  if (!filterId) {
    lastTypingKeystrokeAtMs = 0;
    lastTypingPlayedAtMs = 0;
  }
  for (const timer of Array.from(pendingDelayTimers)) {
    if (!filterId) {
      window.clearTimeout(timer);
      pendingDelayTimers.delete(timer);
    }
  }
  for (const handle of Array.from(activeHandles)) {
    if (!filterId || handle.id === filterId) {
      stopHandle(handle);
    }
  }
}

function playWithHtmlAudio(
  entry: SfxEntry,
  targetVolume: number,
  options: PlaySfxOptions = {}
): void {
  try {
    const audio = new Audio();
    audio.preload = "none";
    audio.src = entry.src;
    audio.volume = targetVolume;
    const rate = options.playbackRate ?? 1;
    if (rate !== 1 && Number.isFinite(rate)) {
      audio.playbackRate = Math.max(0.75, Math.min(1.5, rate));
    }

    const handle: ActiveHtmlAudioHandle = {
      kind: "html",
      id: entry.id,
      audio,
      fadeTimer: null,
      stopTimer: null,
    };
    activeHandles.add(handle);

    const beginTrimmedPlay = () => {
      if (!activeHandles.has(handle)) return;
      const rawDur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : entry.startOffsetSec + entry.maxDurationSec;
      const startAt = Math.max(0, Math.min(entry.startOffsetSec, Math.max(0, rawDur - 0.03)));
      if (startAt > 0) {
        try {
          audio.currentTime = startAt;
        } catch {
          // Ignore seek errors
        }
      }

      const scaledMax = entry.maxDurationSec * (options.durationScale ?? 1);
      const clampedDurationSec = Math.max(
        0.03,
        Math.min(scaledMax, Math.max(0.03, rawDur - startAt))
      );
      const totalMs = Math.round(clampedDurationSec * 1000);
      const fadeMs = Math.min(entry.fadeOutMs, Math.max(15, Math.floor(totalMs * 0.6)));
      const fadeStartMs = Math.max(0, totalMs - fadeMs);

      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          stopHandle(handle);
          options.onFallback?.();
        });
      }

      handle.stopTimer = window.setTimeout(() => {
        if (!activeHandles.has(handle)) return;
        const steps = 4;
        const stepMs = Math.max(8, Math.floor(fadeMs / steps));
        let tick = 0;
        handle.fadeTimer = window.setInterval(() => {
          tick += 1;
          if (!activeHandles.has(handle)) return;
          const nextVol = Math.max(0, targetVolume * (1 - tick / steps));
          try {
            audio.volume = nextVol;
          } catch {
            // Ignore volume errors on iOS
          }
          if (tick >= steps) {
            stopHandle(handle);
          }
        }, stepMs);
      }, fadeStartMs);
    };

    audio.onended = () => {
      if (activeHandles.has(handle)) stopHandle(handle);
    };
    audio.onerror = () => {
      if (activeHandles.has(handle)) {
        stopHandle(handle);
        options.onFallback?.();
      }
    };

    if (audio.readyState >= 1) {
      beginTrimmedPlay();
    } else {
      audio.addEventListener("loadedmetadata", beginTrimmedPlay, { once: true });
      audio.load();
    }
  } catch {
    options.onFallback?.();
  }
}

function playNow(id: SfxId, options: PlaySfxOptions): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (document.hidden) return;

  const entry = SFX_REGISTRY[id];
  if (!entry) return;
  if (entry.desktopOnly && !isFinePointerDesktop()) return;
  if (entry.skipWhenReducedMotion && isReducedMotionActive()) return;
  if (!options.bypassPref && isSfxMuted()) return;
  if (isChillModeOpen()) return;
  if (!options.allowDuringVideo && isSnideoOrPrankAudioPlaying()) return;

  const targetVolume = Math.max(
    0,
    Math.min(1, entry.volume * (options.volumeScale ?? 1))
  );
  if (targetVolume <= 0) return;

  const ctx = getOrCreateAudioContext();
  if (!ctx || failedDecodeIds.has(id)) {
    playWithHtmlAudio(entry, targetVolume, options);
    return;
  }

  const requestedAtMs = performance.now();
  void loadBufferLazy(id, ctx).then((buffer) => {
    if (!buffer) {
      playWithHtmlAudio(entry, targetVolume, options);
      return;
    }
    if (document.hidden || (!options.bypassPref && isSfxMuted())) return;
    // Skip stale typing keystrokes queued while the very first lazy fetch was still downloading
    if (id === "typing_dot" && performance.now() - requestedAtMs > 180) return;

    // Limit concurrent typing_dot voices to 2 so ultra-fast bursts never clip
    if (id === "typing_dot") {
      const activeTyping = Array.from(activeHandles).filter((h) => h.id === "typing_dot");
      if (activeTyping.length >= 2) {
        stopHandle(activeTyping[0]);
      }
    }

    const isPreSlicedTyping = id === "typing_dot" && buffer === typingSliceBuffer;
    const startOffset = isPreSlicedTyping
      ? 0
      : Math.max(0, Math.min(entry.startOffsetSec, Math.max(0, buffer.duration - 0.03)));
    const availableSec = Math.max(0.03, buffer.duration - startOffset);
    const scaledMax = entry.maxDurationSec * (options.durationScale ?? 1);
    const clampedDurationSec = Math.max(0.03, Math.min(scaledMax, availableSec));
    const fadeSec = isPreSlicedTyping
      ? 0
      : Math.min(entry.fadeOutMs / 1000, clampedDurationSec * 0.6);

    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      const rate = options.playbackRate ?? 1;
      if (rate !== 1 && Number.isFinite(rate)) {
        source.playbackRate.setValueAtTime(Math.max(0.75, Math.min(1.5, rate)), ctx.currentTime);
      }

      const now = ctx.currentTime;
      const stopAt = now + clampedDurationSec;
      const fadeStart = Math.max(now, stopAt - fadeSec);

      gain.gain.setValueAtTime(targetVolume, now);
      if (fadeSec > 0.005) {
        gain.gain.setValueAtTime(targetVolume, fadeStart);
        gain.gain.linearRampToValueAtTime(0.0001, stopAt);
      }

      source.connect(gain);
      gain.connect(ctx.destination);

      const handle: ActiveWebAudioHandle = {
        kind: "webaudio",
        id,
        source,
        gain,
      };
      activeHandles.add(handle);

      source.onended = () => {
        if (activeHandles.has(handle)) {
          activeHandles.delete(handle);
          try {
            source.disconnect();
            gain.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        }
      };

      source.start(now, startOffset, clampedDurationSec);
    } catch {
      playWithHtmlAudio(entry, targetVolume, options);
    }
  });
}

/**
 * Play a sound effect from SFX_REGISTRY with automatic lazy loading, duration clamping,
 * click-free fade-out, cooldown throttling, and motion/mute/video guards.
 */
export function playSfx(id: SfxId, options: PlaySfxOptions = {}): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (document.hidden) return false;

  const entry = SFX_REGISTRY[id];
  if (!entry) return false;
  if (entry.desktopOnly && !isFinePointerDesktop()) return false;
  if (entry.skipWhenReducedMotion && isReducedMotionActive()) return false;
  if (!options.bypassPref && isSfxMuted()) return false;
  if (isChillModeOpen()) return false;
  if (!options.allowDuringVideo && isSnideoOrPrankAudioPlaying()) return false;

  const nowMs = Date.now();
  if (!options.ignoreCooldown) {
    const prev = lastPlayedAt.get(id) ?? 0;
    if (nowMs - prev < entry.cooldownMs) return false;
  }
  lastPlayedAt.set(id, nowMs);

  const delay = options.delayMs ?? entry.delayMs;
  if (delay > 0) {
    const timer = window.setTimeout(() => {
      pendingDelayTimers.delete(timer);
      playNow(id, options);
    }, delay);
    pendingDelayTimers.add(timer);
    return true;
  }

  playNow(id, options);
  return true;
}

/**
 * Rotates cleanly through the 4 reaction sounds without immediate back-to-back repeats.
 */
export function playRandomReactionSfx(): boolean {
  if (reactionQueue.length === 0) {
    reactionQueue = [...REACTION_IDS];
    for (let i = reactionQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [reactionQueue[i], reactionQueue[j]] = [reactionQueue[j], reactionQueue[i]];
    }
    if (reactionQueue.length > 1 && lastReactionId && reactionQueue[0] === lastReactionId) {
      [reactionQueue[0], reactionQueue[1]] = [reactionQueue[1], reactionQueue[0]];
    }
  }
  const next = reactionQueue.shift() ?? "awkward_moment";
  lastReactionId = next;
  return playSfx(next);
}

export interface TypingCharacterProfile {
  playbackRate: number;
  gainScale: number;
  category:
    | "space"
    | "backspace"
    | "enter"
    | "upper"
    | "vowel"
    | "consonant"
    | "digit"
    | "symbol";
}

const VOWELS = new Set(["a", "e", "i", "o", "u", "A", "E", "I", "O", "U"]);

/**
 * Deterministic per-character audio profile:
 * - Letters/digits/symbols stay within a tight 0.94–1.08 pitch band
 * - Spacebar (0.90) & Backspace (0.92) & Enter (0.93) have tactile low-end distinction
 */
export function getTypingCharacterProfile(keyOrChar: string): TypingCharacterProfile {
  if (keyOrChar === " " || keyOrChar === "Spacebar") {
    return { playbackRate: 0.9, gainScale: 1.06, category: "space" };
  }
  if (keyOrChar === "Backspace" || keyOrChar === "Delete") {
    return { playbackRate: 0.92, gainScale: 0.86, category: "backspace" };
  }
  if (keyOrChar === "Enter") {
    return { playbackRate: 0.93, gainScale: 1.1, category: "enter" };
  }

  const ch = keyOrChar.slice(-1) || "a";
  const cp = ch.codePointAt(0) ?? 97;

  if (ch >= "0" && ch <= "9") {
    const rate = 1.02 + (cp % 5) * 0.012; // 1.02 .. 1.068
    return { playbackRate: Number(rate.toFixed(3)), gainScale: 1.0, category: "digit" };
  }
  if (ch >= "A" && ch <= "Z") {
    const rate = 1.03 + (cp % 5) * 0.012; // 1.03 .. 1.078
    return { playbackRate: Number(rate.toFixed(3)), gainScale: 1.04, category: "upper" };
  }
  if (VOWELS.has(ch)) {
    const rate = 0.97 + (cp % 4) * 0.013; // 0.97 .. 1.009
    return { playbackRate: Number(rate.toFixed(3)), gainScale: 0.98, category: "vowel" };
  }
  if ((ch >= "a" && ch <= "z") || cp > 127) {
    const rate = 0.94 + ((cp * 7) % 9) * 0.011; // 0.94 .. 1.028
    return { playbackRate: Number(rate.toFixed(3)), gainScale: 0.99, category: "consonant" };
  }
  // Punctuation / symbols
  const rate = 1.01 + (cp % 6) * 0.013; // 1.01 .. 1.075
  return { playbackRate: Number(rate.toFixed(3)), gainScale: 0.94, category: "symbol" };
}

let lastTypingKeystrokeAtMs = 0;
let lastTypingPlayedAtMs = 0;

/**
 * Plays the waveform-trimmed mechanical dot sound synchronized to typing speed and character identity.
 */
export function playTypingKeySfx(keyOrChar: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (document.hidden) return false;
  if (isReducedMotionActive()) return false;
  if (isSfxMuted()) return false;
  if (isChillModeOpen()) return false;
  if (isSnideoOrPrankAudioPlaying()) return false;

  const now = performance.now();
  const dtMs = lastTypingKeystrokeAtMs > 0 ? now - lastTypingKeystrokeAtMs : 1000;
  lastTypingKeystrokeAtMs = now;

  let minCooldownMs = 0;
  let speedGainScale = 1.0;
  let durationScale = 1.0;

  if (dtMs < 65) {
    minCooldownMs = 48;
    speedGainScale = 0.72;
    durationScale = 0.82;
  } else if (dtMs < 90) {
    minCooldownMs = 38;
    speedGainScale = 0.85;
    durationScale = 0.9;
  }

  if (minCooldownMs > 0 && now - lastTypingPlayedAtMs < minCooldownMs) {
    return false;
  }
  lastTypingPlayedAtMs = now;

  const profile = getTypingCharacterProfile(keyOrChar);
  return playSfx("typing_dot", {
    ignoreCooldown: true,
    playbackRate: profile.playbackRate,
    volumeScale: profile.gainScale * speedGainScale,
    durationScale,
  });
}

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "date",
  "datetime-local",
  "file",
  "hidden",
  "image",
  "month",
  "radio",
  "range",
  "reset",
  "submit",
  "time",
  "week",
]);

function isEditableTypingTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  if (target.getAttribute("data-sfx") === "none") return null;

  if (target instanceof HTMLTextAreaElement) {
    if (target.disabled || target.readOnly) return null;
    return target;
  }
  if (target instanceof HTMLInputElement) {
    if (target.disabled || target.readOnly) return null;
    const type = (target.type || "text").toLowerCase();
    if (NON_TEXT_INPUT_TYPES.has(type)) return null;
    return target;
  }
  if (target.isContentEditable) {
    return target;
  }
  return null;
}

/**
 * Global delegated listener for buttons, tabs, Enlarge Tabs, Pages/Home escape,
 * checkboxes, switches/toggles, desktop-only subtle hovers, and per-character typing SFX.
 * Returns a cleanup function suitable for useEffect unmount.
 */
export function installGlobalSfxListeners(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => undefined;
  }

  let lastHoverTarget: Element | null = null;
  let hoverToggle = false;
  let lastKeydownHandledAt = 0;
  let lastKeydownTarget: HTMLElement | null = null;

  const findInteractive = (target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null;
    const el = target.closest(
      'button, a[href], [role="tab"], [role="switch"], [role="option"], input[type="checkbox"]'
    );
    if (!(el instanceof HTMLElement)) return null;
    if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") {
      return null;
    }
    if (el.getAttribute("data-sfx") === "none") return null;
    return el;
  };

  const onPointerDown = (e: PointerEvent) => {
    const el = findInteractive(e.target);
    if (!el) return;

    // Checkbox / toggle clicks are handled in their dedicated state-change feedback
    if (
      el.matches('input[type="checkbox"]') ||
      el.getAttribute("role") === "switch" ||
      el.getAttribute("role") === "option"
    ) {
      if (el.getAttribute("role") === "switch") {
        const checked = el.getAttribute("aria-checked") === "true";
        playSfx(checked ? "toggle_off" : "toggle_on");
      }
      return;
    }

    const label = `${el.getAttribute("aria-label") || ""} ${el.textContent || ""}`.toLowerCase();
    const isSecondary =
      label.includes("enlarge tabs") ||
      label.includes("compact tabs") ||
      label.includes("cancel") ||
      label.includes("dismiss") ||
      label.includes("keep");

    playSfx(isSecondary ? "secondary_click" : "snap_click");
  };

  const onChange = (e: Event) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      playSfx("checkbox_tick");
    }
  };

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !isFinePointerDesktop()) return;
    const el = findInteractive(e.target);
    if (!el || el === lastHoverTarget) return;
    lastHoverTarget = el;

    const isTab =
      el.getAttribute("role") === "tab" ||
      Boolean(el.closest("nav"));
    if (isTab) {
      playSfx("hover_bubble");
    } else {
      hoverToggle = !hoverToggle;
      playSfx(hoverToggle ? "hover_tick" : "hover_bubble");
    }
  };

  const onPointerLeaveDoc = () => {
    lastHoverTarget = null;
  };

  const onFocusIn = (e: FocusEvent) => {
    const editable = isEditableTypingTarget(e.target);
    if (!editable) return;
    if (!isSfxMuted() && !isReducedMotionActive() && !document.hidden) {
      const ctx = getOrCreateAudioContext();
      if (ctx) void loadBufferLazy("typing_dot", ctx);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const editable = isEditableTypingTarget(e.target);
    if (!editable) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;

    const key = e.key;
    if (!key || key === "Unidentified" || key === "Process" || key === "Dead") {
      return;
    }

    const isActionKey =
      key.length === 1 || key === "Backspace" || key === "Delete" || key === "Enter";
    if (!isActionKey) return;

    lastKeydownHandledAt = performance.now();
    lastKeydownTarget = editable;
    playTypingKeySfx(key);
  };

  const onInput = (e: Event) => {
    const editable = isEditableTypingTarget(e.target);
    if (!editable) return;

    const now = performance.now();
    if (lastKeydownTarget === editable && now - lastKeydownHandledAt < 45) {
      return;
    }

    const ie = e as InputEvent;
    const inputType = typeof ie.inputType === "string" ? ie.inputType : "";
    if (inputType.startsWith("insertFromPaste") || inputType === "historyUndo" || inputType === "historyRedo") {
      return;
    }
    if (inputType === "deleteContentBackward" || inputType === "deleteWordBackward") {
      playTypingKeySfx("Backspace");
      return;
    }
    if (inputType === "deleteContentForward") {
      playTypingKeySfx("Delete");
      return;
    }
    if (inputType === "insertLineBreak" || inputType === "insertParagraph") {
      playTypingKeySfx("Enter");
      return;
    }

    const data = typeof ie.data === "string" ? ie.data : "";
    const char = data.length > 0 ? data[data.length - 1] : "a";
    playTypingKeySfx(char);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopAllSfx();
    }
  };

  const onBadgeUnlocked = () => {
    playSfx("reward_ding");
  };

  document.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
  document.addEventListener("change", onChange, { passive: true, capture: true });
  document.addEventListener("pointerover", onPointerOver, { passive: true });
  document.addEventListener("pointerleave", onPointerLeaveDoc, { passive: true });
  document.addEventListener("focusin", onFocusIn, { passive: true, capture: true });
  document.addEventListener("keydown", onKeyDown, { passive: true, capture: true });
  document.addEventListener("input", onInput, { passive: true, capture: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener(BADGE_UNLOCKED_EVENT_NAME, onBadgeUnlocked);

  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("pointerover", onPointerOver);
    document.removeEventListener("pointerleave", onPointerLeaveDoc);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener(BADGE_UNLOCKED_EVENT_NAME, onBadgeUnlocked);
    lastHoverTarget = null;
    lastKeydownTarget = null;
    stopAllSfx();
  };
}

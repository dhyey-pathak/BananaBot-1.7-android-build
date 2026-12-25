import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Volume2, VolumeX, X } from "lucide-react";
import { useAuth } from "./AuthContext";
import { isReducedMotionActive } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { SFX_REGISTRY, playSfx, stopAllSfx } from "../utils/sfxEngine";

/** Static uploaded meme image asset (served from /public/assets/aistudio/). */
export const RAGE_CORE_MEME_SRC = "/assets/aistudio/download__11__05ff5fa4.jpeg";

/**
 * Sound effect source & trim timestamps managed by SFX_REGISTRY.rage_core.
 * Preserves exported constants for backward compatibility.
 */
export const RAGE_CORE_SFX_SRC = SFX_REGISTRY.rage_core.src;
export const RAGE_CORE_SFX_START_SEC = SFX_REGISTRY.rage_core.startOffsetSec;
export const RAGE_CORE_SFX_END_SEC: number | null = SFX_REGISTRY.rage_core.maxDurationSec;

/** Burst detection tuning */
export const RAGE_TRIGGER_COUNT = 25;
export const RAGE_WINDOW_MS = 2800;
export const RAGE_MAX_GAP_MS = 1400;
export const RAGE_COOLDOWN_MS = 9000;
export const RAGE_AUTO_DISMISS_MS = 5200;
const DRAG_THRESHOLD_PX = 14;
const TOUCH_MOUSE_GUARD_MS = 700;
const MUTE_STORAGE_KEY = "bananabot_rage_sfx_muted_v1";

function readMutePref(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMutePref(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""]'
    )
  );
}

function isBlockedContext(introOpen: boolean): boolean {
  if (introOpen) return true;
  if (document.querySelector('[role="dialog"][aria-label="Chill Mode meme viewer"]')) {
    return true;
  }
  return false;
}

export function resolveRageUserName(
  profileDisplayName?: string | null,
  profileUsername?: string | null,
  authDisplayName?: string | null
): string {
  const candidates = [profileDisplayName, profileUsername, authDisplayName];
  for (const raw of candidates) {
    const clean = (raw || "").trim();
    if (clean) return clean.slice(0, 36);
  }
  return "bro";
}

interface RageClickEasterEggProps {
  introOpen: boolean;
}

export function RageClickEasterEgg({ introOpen }: RageClickEasterEggProps) {
  const { publicProfile, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => readMutePref());
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [displayNameSnapshot, setDisplayNameSnapshot] = useState<string>("bro");

  const openRef = useRef(false);
  const mutedRef = useRef(muted);
  const introOpenRef = useRef(introOpen);
  const userNameRef = useRef("bro");

  const hitsRef = useRef<number[]>([]);
  const lastHitAtRef = useRef<number>(0);
  const cooldownUntilRef = useRef<number>(0);
  const lastTouchAtRef = useRef<number>(0);

  const touchStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const mouseStartRef = useRef<{ x: number; y: number } | null>(null);

  const dismissTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const resolvedUserName = resolveRageUserName(
    publicProfile?.displayName,
    publicProfile?.username,
    user?.displayName
  );

  useEffect(() => {
    userNameRef.current = resolvedUserName;
  }, [resolvedUserName]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    introOpenRef.current = introOpen;
  }, [introOpen]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const stopAudio = useCallback(() => {
    stopAllSfx("rage_core");
    const ctx = audioCtxRef.current;
    if (ctx) {
      void ctx.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const playSynthFallback = useCallback(() => {
    if (mutedRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.38);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
        if (audioCtxRef.current === ctx) {
          void ctx.close().catch(() => undefined);
          audioCtxRef.current = null;
        }
      };
      osc.start(now);
      osc.stop(now + 0.42);
    } catch {
      // Ignore blocked audio gracefully
    }
  }, []);

  const playCoreSfx = useCallback(
    (isManualReplay = false) => {
      stopAudio();
      if (mutedRef.current) return;
      const started = playSfx("rage_core", {
        bypassPref: true,
        allowDuringVideo: true,
        ignoreCooldown: isManualReplay,
        onFallback: playSynthFallback,
      });
      if (!started && isManualReplay) {
        playSynthFallback();
      }
    },
    [playSynthFallback, stopAudio]
  );

  const dismiss = useCallback(() => {
    clearDismissTimer();
    stopAudio();
    setOpen(false);
  }, [clearDismissTimer, stopAudio]);

  const triggerEasterEgg = useCallback(() => {
    const now = Date.now();
    hitsRef.current = [];
    lastHitAtRef.current = 0;
    cooldownUntilRef.current = now + RAGE_COOLDOWN_MS;
    setReducedMotion(isReducedMotionActive());
    setDisplayNameSnapshot(userNameRef.current);
    setOpen(true);
    triggerHaptic(18);
    playCoreSfx();
    clearDismissTimer();
    dismissTimerRef.current = window.setTimeout(() => {
      dismiss();
    }, RAGE_AUTO_DISMISS_MS);
  }, [clearDismissTimer, dismiss, playCoreSfx]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      writeMutePref(next);
      mutedRef.current = next;
      if (next) stopAudio();
      return next;
    });
  }, [stopAudio]);

  // Global passive rapid-tap / primary left-click burst listener
  useEffect(() => {
    const registerHit = (target: EventTarget | null) => {
      if (openRef.current) return;
      if (isBlockedContext(introOpenRef.current)) return;
      if (isEditableTarget(target)) return;
      if (overlayRef.current && target instanceof Node && overlayRef.current.contains(target)) {
        return;
      }

      const now = Date.now();
      if (now < cooldownUntilRef.current) return;

      if (lastHitAtRef.current && now - lastHitAtRef.current > RAGE_MAX_GAP_MS) {
        hitsRef.current = [];
      }
      lastHitAtRef.current = now;

      const cutoff = now - RAGE_WINDOW_MS;
      const recent = hitsRef.current.filter((ts) => ts >= cutoff);
      recent.push(now);
      hitsRef.current = recent;

      if (recent.length >= RAGE_TRIGGER_COUNT) {
        triggerEasterEgg();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      lastTouchAtRef.current = Date.now();
      if (e.touches.length !== 1) {
        touchStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY, moved: false };
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = touchStartRef.current;
      if (!start || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (
        Math.abs(touch.clientX - start.x) > DRAG_THRESHOLD_PX ||
        Math.abs(touch.clientY - start.y) > DRAG_THRESHOLD_PX
      ) {
        start.moved = true;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      lastTouchAtRef.current = Date.now();
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || start.moved) return;
      registerHit(e.target);
    };

    const onTouchCancel = () => {
      touchStartRef.current = null;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) {
        mouseStartRef.current = null;
        return;
      }
      if (Date.now() - lastTouchAtRef.current < TOUCH_MOUSE_GUARD_MS) return;
      mouseStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) {
        mouseStartRef.current = null;
        return;
      }
      if (Date.now() - lastTouchAtRef.current < TOUCH_MOUSE_GUARD_MS) {
        mouseStartRef.current = null;
        return;
      }
      const start = mouseStartRef.current;
      mouseStartRef.current = null;
      if (!start) return;
      if (
        Math.abs(e.clientX - start.x) > DRAG_THRESHOLD_PX ||
        Math.abs(e.clientY - start.y) > DRAG_THRESHOLD_PX
      ) {
        return;
      }
      registerHit(e.target);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        hitsRef.current = [];
        lastHitAtRef.current = 0;
        touchStartRef.current = null;
        mouseStartRef.current = null;
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchCancel, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearDismissTimer();
      stopAudio();
    };
  }, [clearDismissTimer, stopAudio, triggerEasterEgg]);

  // Escape dismissal & focus close button when shown
  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dismiss]);

  if (!open || typeof document === "undefined") return null;

  const caption = `${displayNameSnapshot} core.. bro what the hell are you doing/`;

  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-rage-egg-caption"
      onClick={dismiss}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]"
      style={{ backgroundColor: "rgba(24, 22, 19, 0.72)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[360px] sm:max-w-[400px] rounded-md overflow-hidden ${
          reducedMotion ? "" : "bb-modal-enter"
        }`}
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "7px 7px 0 #F5CE42",
        }}
      >
        {/* Top Zine Strip */}
        <div
          className="px-3.5 py-2 flex items-center justify-between gap-2 border-b-2"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
          >
            Calm Down Chief
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute sound effect" : "Mute sound effect"}
              aria-pressed={muted}
              data-sfx="none"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded cursor-pointer hover:bg-black/10"
              style={{ color: "#242321" }}
            >
              {muted ? (
                <VolumeX size={18} aria-hidden="true" />
              ) : (
                <Volume2 size={18} aria-hidden="true" />
              )}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={dismiss}
              aria-label="Dismiss popup"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded cursor-pointer hover:bg-black/10"
              style={{ color: "#242321" }}
            >
              <X size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Meme Image */}
        <div className="p-3.5 sm:p-4 space-y-3" style={{ backgroundColor: "#FFFBF2" }}>
          <div
            className="w-full rounded-sm overflow-hidden flex items-center justify-center"
            style={{
              backgroundColor: "#F4EBDD",
              border: "2px solid #242321",
            }}
          >
            <img
              src={RAGE_CORE_MEME_SRC}
              alt="Exasperated kid reaching out with raised eyebrows asking what you are doing"
              decoding="async"
              className="block w-full h-auto max-h-[46dvh] object-contain"
            />
          </div>

          <p
            id="bb-rage-egg-caption"
            className="font-display text-lg sm:text-xl font-black leading-snug text-center break-words"
            style={{ color: "#242321" }}
          >
            {caption}
          </p>

          <p
            className="font-mono-code text-[11px] font-semibold text-center"
            style={{ color: "#856B4F" }}
          >
            Caught you spamming {RAGE_TRIGGER_COUNT}+ taps in under 3s.
          </p>
        </div>

        {/* Footer Dismiss */}
        <div
          className="px-3.5 py-2.5 border-t-2 flex items-center justify-between gap-2"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          <button
            type="button"
            data-sfx="none"
            onClick={() => playCoreSfx(true)}
            disabled={muted}
            className="min-h-[44px] px-3.5 py-2 rounded font-mono-code text-[11px] font-bold uppercase tracking-wider border cursor-pointer disabled:opacity-45 active:scale-[0.97]"
            style={{
              backgroundColor: "#FFFBF2",
              borderColor: "#242321",
              color: "#242321",
            }}
          >
            Replay SFX
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="min-h-[44px] px-4 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97]"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            Okay my bad
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

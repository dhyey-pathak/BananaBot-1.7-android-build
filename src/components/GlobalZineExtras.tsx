import React, { useEffect, useRef, useState } from "react";
import { Coffee, Sparkles, X } from "lucide-react";
import {
  ZINE_TOAST_EVENT_NAME,
  emitComboAction,
  getTimeOfDayFlavor,
  isReducedMotionActive,
  unlockZineBadge,
  type LivelinessPrefs,
} from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";

interface ToastItem {
  id: number;
  message: string;
  tone: "yellow" | "green" | "dark";
}

interface GlobalZineExtrasProps {
  prefs: LivelinessPrefs;
  introOpen: boolean;
  onLaunchPrompt: (prompt: string) => void;
}

const TOUCH_GRASS_MS = 18 * 60 * 1000; // 18 minutes continuous session

export function GlobalZineExtras({
  prefs,
  introOpen,
  onLaunchPrompt,
}: GlobalZineExtrasProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [cornerOpen, setCornerOpen] = useState(false);
  const [touchGrassOpen, setTouchGrassOpen] = useState(false);
  const typedBufferRef = useRef("");
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef<Set<number>>(new Set());
  const lampRef = useRef<HTMLDivElement | null>(null);

  const timeFlavor = getTimeOfDayFlavor();

  // Global Zine Toast listener (badge unlocks, delete chat toasts, easter eggs)
  useEffect(() => {
    const timers = toastTimersRef.current;
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string; tone?: "yellow" | "green" | "dark" }>).detail;
      if (!detail?.message) return;
      toastSeqRef.current += 1;
      const id = toastSeqRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, message: detail.message!, tone: detail.tone || "yellow" }]);
      const tid = window.setTimeout(() => {
        timers.delete(tid);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
      timers.add(tid);
    };
    window.addEventListener(ZINE_TOAST_EVENT_NAME, onToast);
    return () => {
      window.removeEventListener(ZINE_TOAST_EVENT_NAME, onToast);
      timers.forEach((tid) => window.clearTimeout(tid));
      timers.clear();
    };
  }, []);

  // Secret typed word "BANANA" easter egg (strictly ignores form fields!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.key.length !== 1) return;
      typedBufferRef.current = (typedBufferRef.current + e.key.toUpperCase()).slice(-8);
      if (typedBufferRef.current.endsWith("BANANA")) {
        typedBufferRef.current = "";
        triggerHaptic(12);
        emitComboAction("SECRET BANANA!");
        const newlyUnlocked = unlockZineBadge("secret_banana");
        if (!newlyUnlocked) {
          window.dispatchEvent(
            new CustomEvent(ZINE_TOAST_EVENT_NAME, {
              detail: { message: "🍌 Secret BANANA code recognized! Peak potassium!", tone: "yellow" },
            })
          );
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Cozy "Touch Grass" nudge after long continuous session
  useEffect(() => {
    if (!prefs.touchGrassEnabled || introOpen) return;
    const t = window.setTimeout(() => {
      if (!document.hidden) setTouchGrassOpen(true);
    }, TOUCH_GRASS_MS);
    return () => window.clearTimeout(t);
  }, [introOpen, prefs.touchGrassEnabled]);

  // Apply X-Ray Mode & Paper Mood attributes onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.xray = prefs.xrayMode ? "on" : "off";
    root.dataset.paperMood = prefs.paperMood;
  }, [prefs.paperMood, prefs.xrayMode]);

  // Desktop Warm Lamp Spotlight cursor tracking (zero React re-renders via rAF + CSS vars)
  useEffect(() => {
    if (!prefs.warmLampEnabled || isReducedMotionActive()) return;
    if (typeof window.matchMedia === "function" && !window.matchMedia("(pointer: fine)").matches) {
      return;
    }
    let rafId: number | null = null;
    let latestX = 0;
    let latestY = 0;
    const flush = () => {
      rafId = null;
      const el = lampRef.current;
      if (!el) return;
      el.style.setProperty("--bb-lamp-x", `${latestX}px`);
      el.style.setProperty("--bb-lamp-y", `${latestY}px`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      latestX = Math.round(e.clientX);
      latestY = Math.round(e.clientY);
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [prefs.warmLampEnabled]);

  return (
    <>
      {/* Desktop Warm Lamp Spotlight */}
      {prefs.warmLampEnabled && (
        <div
          ref={lampRef}
          aria-hidden="true"
          className="hidden md:block bb-warm-lamp"
          style={
            {
              "--bb-lamp-x": "50vw",
              "--bb-lamp-y": "35vh",
            } as React.CSSProperties
          }
        />
      )}

      {/* Desktop Side-Margin Reactive Vibe Status Pill (ultra-wide gutter only, never overlaps cards) */}
      {prefs.desktopDoodlesEnabled && !introOpen && (
        <div
          className="hidden 2xl:flex flex-col items-start gap-1.5 fixed left-4 bottom-5 z-0 pointer-events-none select-none opacity-85"
          aria-hidden="true"
        >
          <span
            className="px-2.5 py-1 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest -rotate-2"
            style={{
              backgroundColor: "#FFF3B0",
              color: "#242321",
              border: "1.5px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            {timeFlavor.badge} · Vibe OK
          </span>
        </div>
      )}

      {/* Tear-Off Zine Corner Easter Egg (bottom-left on desktop, subtle) */}
      {prefs.desktopDoodlesEnabled && !introOpen && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setCornerOpen((v) => !v);
          }}
          aria-label="Secret tear-off zine corner"
          title="Psst... peel this corner"
          className="hidden lg:block fixed bottom-0 left-0 w-7 h-7 z-30 cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
          style={{
            background: "linear-gradient(225deg, #F5CE42 0 50%, #242321 50% 100%)",
            clipPath: "polygon(0 0, 0 100%, 100% 100%)",
          }}
        />
      )}

      {cornerOpen && (
        <div
          role="dialog"
          aria-label="Secret torn zine corner"
          className="fixed left-4 bottom-12 z-40 max-w-xs rounded-md p-3.5 space-y-2 bb-panel-enter"
          style={{
            backgroundColor: "#FFFBF2",
            color: "#242321",
            border: "2.5px solid #242321",
            boxShadow: "4px 4px 0 #F5CE42",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-code text-[10px] font-black uppercase tracking-widest text-[#856B4F]">
              Secret Torn Corner
            </span>
            <button
              type="button"
              onClick={() => setCornerOpen(false)}
              aria-label="Close torn corner note"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 rounded cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
          <p className="text-xs font-bold leading-snug">
            Secret mission: try typing <span className="font-mono-code px-1 rounded bg-[#FFF3B0]">BANANA</span> anywhere outside a text box!
          </p>
          <button
            type="button"
            onClick={() => {
              setCornerOpen(false);
              onLaunchPrompt("Write a secret society welcome letter for the BananaBot Corner-Peel Club.");
            }}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold underline cursor-pointer"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>Open secret club prompt</span>
          </button>
        </div>
      )}

      {/* X-Ray Mode subtle indicator pill */}
      {prefs.xrayMode && (
        <div
          aria-hidden="true"
          className="fixed top-[calc(4.15rem+env(safe-area-inset-top))] right-3 z-30 pointer-events-none px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest"
          style={{
            backgroundColor: "#242321",
            color: "#F5CE42",
            border: "1.5px dashed #F5CE42",
          }}
        >
          X-Ray Blueprint On
        </div>
      )}

      {/* Cozy "Touch Grass" Session Nudge */}
      {touchGrassOpen && (
        <div
          role="status"
          className="fixed left-3 right-3 sm:left-5 sm:right-auto sm:max-w-xs bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-5 z-[45] rounded-md p-3.5 space-y-2 bb-panel-enter"
          style={{
            backgroundColor: "#D7F0DF",
            color: "#1B3B21",
            border: "2.5px solid #1F6E43",
            boxShadow: "4px 4px 0 #1F6E43",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono-code text-[10px] font-black uppercase pt-1">
              <Coffee size={13} aria-hidden="true" />
              <span>Cozy Hydration Check</span>
            </div>
            <button
              type="button"
              onClick={() => setTouchGrassOpen(false)}
              aria-label="Dismiss hydration check"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 rounded cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>
          <p className="text-xs font-bold leading-snug">
            You&apos;ve been vibing for a while! Sip water, stretch your neck, maybe glance at a tree.
          </p>
        </div>
      )}

      {/* Global Zine Toast Stack (Badge unlocks, Shredded evidence notice, Secret BANANA) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-[calc(4.25rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[65] flex flex-col items-center gap-2 pointer-events-none max-w-[92vw]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="px-4 py-2 rounded-sm font-mono-code text-xs font-black tracking-wide bb-panel-enter text-center"
              style={
                t.tone === "dark"
                  ? {
                      backgroundColor: "#242321",
                      color: "#F5CE42",
                      border: "2px solid #F5CE42",
                      boxShadow: "3px 3px 0 rgba(36, 35, 33, 0.4)",
                    }
                  : t.tone === "green"
                    ? {
                        backgroundColor: "#F5CE42",
                        color: "#1B3B21",
                        border: "2px solid #1F6E43",
                        boxShadow: "3px 3px 0 #1F6E43",
                      }
                    : {
                        backgroundColor: "#F5CE42",
                        color: "#242321",
                        border: "2px solid #242321",
                        boxShadow: "3px 3px 0 #242321",
                      }
              }
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

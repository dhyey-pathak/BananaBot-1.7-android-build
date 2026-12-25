import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { ThinkingSticker } from "./ThinkingSticker";

export const INTRO_SEEN_STORAGE_KEY = "bananabot_intro_seen_v1";

type IntroBeat = 1 | 2 | 3 | 4;

interface WelcomeIntroOverlayProps {
  open: boolean;
  onDismiss: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  const motionAttr = document.documentElement.dataset.motion;
  if (motionAttr === "reduced" || motionAttr === "off") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function BananaDoodle({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M19 10c2.5 1 4 4.5 3.6 8.6-.6 6.2 2.4 16 10.6 22.8 7 5.8 14.8 7.8 21.1 7 2-.2 3.2 2.2 1.6 3.7C47.7 59.8 33.4 58.6 22.4 49 12.2 40.1 8.6 26.8 12.5 15.2c1.1-3.3 3.4-6.3 6.5-5.2Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.6 10.2c-.4-2.5.4-4.7 2.2-5.4"
        stroke="#856B4F"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M19.5 23.5c1.5 6.8 5.2 13.7 11.4 18.8"
        stroke="#242321"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="3 4"
        opacity="0.55"
      />
      <path
        d="M52.8 49.4c1.3.2 2.6.9 3 2.1"
        stroke="#856B4F"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SparkleDoodle({ className = "", color = "#F5CE42" }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 2.5 16.4 11.6 25.5 14 16.4 16.4 14 25.5 11.6 16.4 2.5 14 11.6 11.6Z"
        fill={color}
        stroke="#242321"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CoffeeSteamDoodle({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 42"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <g className="bb-intro-steam">
        <path
          d="M12 19c-2-3 2-5.5 0-8.5s2-4.5.8-6.5"
          stroke="#856B4F"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M19.5 18.5c-2-3 2-5 0-8s1.8-4 .7-5.8"
          stroke="#856B4F"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M7 22h18v9a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7v-9Z"
        fill="#FFFBF2"
        stroke="#242321"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M25 24.5h3a3.2 3.2 0 0 1 0 6.4h-3"
        stroke="#242321"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M5 39.5h22"
        stroke="#856B4F"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function UnderlineSweepDoodle({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 20"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 12.5C58 6.5 126 15.5 186 9.5C224 5.8 255 11.2 276 8.2"
        stroke="#F5CE42"
        strokeWidth="7"
        strokeLinecap="round"
        className="bb-intro-underline-path"
      />
      <path
        d="M10 15.5C68 10.5 142 17.5 212 12.2C242 9.8 260 12.4 272 11"
        stroke="#242321"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.35"
        className="bb-intro-underline-path"
      />
    </svg>
  );
}

export function WelcomeIntroOverlay({ open, onDismiss }: WelcomeIntroOverlayProps) {
  const [beat, setBeat] = useState<IntroBeat>(() => (prefersReducedMotion() ? 4 : 1));
  const [leavingBeat, setLeavingBeat] = useState<boolean>(false);
  const [exiting, setExiting] = useState<boolean>(false);
  const [runKey, setRunKey] = useState<number>(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const skipBtnRef = useRef<HTMLButtonElement>(null);
  const letsGoBtnRef = useRef<HTMLButtonElement>(null);
  const noteScrollRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const dismissTimerRef = useRef<number | null>(null);
  const closingRef = useRef<boolean>(false);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    clearTimers();

    const finish = () => {
      clearDismissTimer();
      onDismiss();
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // ignore focus restore failure
        }
      }
      previousFocusRef.current = null;
    };

    if (prefersReducedMotion()) {
      finish();
      return;
    }

    setExiting(true);
    dismissTimerRef.current = window.setTimeout(finish, 220);
  }, [clearTimers, clearDismissTimer, onDismiss]);

  const startSequence = useCallback(() => {
    clearTimers();
    setLeavingBeat(false);

    if (noteScrollRef.current) {
      noteScrollRef.current.scrollTop = 0;
    }

    if (prefersReducedMotion()) {
      setBeat(3);
      setRunKey((k) => k + 1);
      return;
    }

    setBeat(1);
    setRunKey((k) => k + 1);

    // Beat 1: 0.0s - 1.8s (paper-slip lift starts at 1.52s)
    timersRef.current.push(
      window.setTimeout(() => {
        setLeavingBeat(true);
      }, 1520)
    );
    timersRef.current.push(
      window.setTimeout(() => {
        setLeavingBeat(false);
        setBeat(2);
      }, 1800)
    );
    // Beat 2: 1.8s - 3.6s (lift/settle starts at 3.32s)
    timersRef.current.push(
      window.setTimeout(() => {
        setLeavingBeat(true);
      }, 3320)
    );
    // Beat 3 ("What Is a Zine?") lands and stays until the user taps Next (or Skip)
    timersRef.current.push(
      window.setTimeout(() => {
        setLeavingBeat(false);
        setBeat(3);
      }, 3600)
    );
  }, [clearTimers]);

  const goToBeat = useCallback(
    (next: IntroBeat) => {
      clearTimers();
      setLeavingBeat(false);
      setBeat(next);
    },
    [clearTimers]
  );

  // Open / close lifecycle
  useEffect(() => {
    if (!open) {
      clearTimers();
      clearDismissTimer();
      closingRef.current = false;
      setExiting(false);
      setLeavingBeat(false);
      return;
    }

    closingRef.current = false;
    setExiting(false);
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    startSequence();

    const focusTimer = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        letsGoBtnRef.current?.focus({ preventScroll: true });
      } else {
        skipBtnRef.current?.focus({ preventScroll: true });
      }
    }, 20);

    return () => {
      window.clearTimeout(focusTimer);
      clearTimers();
      clearDismissTimer();
      document.body.style.overflow = prevOverflow;
    };
  }, [open, startSequence, clearTimers, clearDismissTimer]);

  // Move focus gently to "Let's go" once Beat 4 lands (without hijacking if user focused Skip)
  useEffect(() => {
    if (!open || beat !== 4 || exiting) return;
    if (prefersReducedMotion()) return;
    const t = window.setTimeout(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        letsGoBtnRef.current?.focus({ preventScroll: true });
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [open, beat, exiting]);

  // Escape to close + focus trap inside dialog
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }

      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (!active || active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, handleClose]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to BananaBot"
      className={`fixed inset-0 z-[90] bb-intro-backdrop flex flex-col overflow-hidden ${
        exiting ? "bb-intro-exit" : "bb-intro-enter"
      }`}
    >
      {/* Subtle CSS paper-grain layer */}
      <div className="bb-intro-grain pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Crisp always-visible Skip button in top-right from frame 1 */}
      <div className="relative z-20 flex items-center justify-between px-4 sm:px-7 pt-4 sm:pt-6 shrink-0">
        <span
          className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.16em] hidden sm:inline"
          style={{ color: "#856B4F" }}
          aria-hidden="true"
        >
          BananaBot · Edition 6.0
        </span>
        <button
          ref={skipBtnRef}
          type="button"
          onClick={handleClose}
          className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded font-mono-code text-xs font-bold uppercase tracking-wider cursor-pointer stamp-shadow"
          style={{
            backgroundColor: "#F4EBDD",
            color: "#242321",
            border: "2px solid #242321",
          }}
        >
          Skip
        </button>
      </div>

      {/* Center stage */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 sm:px-6 py-4 sm:py-6 overflow-y-auto bb-scroll">
        {/* BEAT 1 — 0.0s to 1.8s */}
        {beat === 1 && (
          <div
            key={`beat1-${runKey}`}
            className={`relative flex flex-col items-center text-center max-w-2xl px-6 py-10 ${
              leavingBeat ? "bb-intro-beat-out" : "bb-intro-beat-in"
            }`}
          >
            <SparkleDoodle
              className="bb-intro-sparkle-l w-6 h-6 sm:w-7 sm:h-7 absolute -top-2 left-2 sm:left-6 pointer-events-none"
              color="#F5CE42"
            />
            <SparkleDoodle
              className="bb-intro-sparkle-r w-5 h-5 absolute bottom-4 right-1 sm:right-6 pointer-events-none"
              color="#E8DAC1"
            />

            <p
              className="font-mono-code text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] mb-4"
              style={{ color: "#856B4F" }}
            >
              A solo project by
            </p>

            <div className="relative inline-flex items-center gap-2 sm:gap-4">
              <h2
                className="font-display font-black tracking-[-0.03em] leading-[1.05] relative inline-block"
                style={{
                  fontSize: "clamp(2.35rem, 7vw, 4.4rem)",
                  color: "#242321",
                }}
              >
                <span className="relative z-10">Dhyey Pathak..</span>
                <UnderlineSweepDoodle className="absolute -bottom-1.5 sm:-bottom-2 left-0 w-full h-4 sm:h-5 z-0 pointer-events-none" />
              </h2>
              <BananaDoodle className="bb-intro-banana-tilt w-10 h-10 sm:w-14 sm:h-14 shrink-0 -mt-5 sm:-mt-8 pointer-events-none" />
            </div>
          </div>
        )}

        {/* BEAT 2 — 1.8s to 3.6s */}
        {beat === 2 && (
          <div
            key={`beat2-${runKey}`}
            className={`relative flex flex-col items-center text-center max-w-2xl px-6 py-10 ${
              leavingBeat ? "bb-intro-beat-out" : "bb-intro-beat-in"
            }`}
          >
            <div className="relative inline-flex items-center justify-center">
              <SparkleDoodle
                className="bb-intro-sparkle-l w-8 h-8 sm:w-10 sm:h-10 absolute -left-8 sm:-left-12 -top-4 sm:-top-5 pointer-events-none"
                color="#F5CE42"
              />
              <BananaDoodle className="bb-intro-banana-tilt w-9 h-9 sm:w-12 sm:h-12 absolute -left-5 sm:-left-10 -bottom-6 sm:-bottom-7 -rotate-12 pointer-events-none opacity-95" />

              <div
                className="bb-intro-stamp px-7 sm:px-11 py-3.5 sm:py-5 rounded-sm"
                style={{
                  backgroundColor: "#F5CE42",
                  border: "3.5px solid #242321",
                  boxShadow: "7px 8px 0 #242321",
                }}
              >
                <h2
                  className="font-display font-black tracking-[-0.035em] leading-none"
                  style={{
                    fontSize: "clamp(2.5rem, 8vw, 4.9rem)",
                    color: "#242321",
                  }}
                >
                  BananaBot
                </h2>
              </div>

              <SparkleDoodle
                className="bb-intro-sparkle-r w-7 h-7 sm:w-9 sm:h-9 absolute -right-7 sm:-right-11 -bottom-3 sm:-bottom-4 pointer-events-none"
                color="#E8DAC1"
              />
            </div>

            <p
              className="mt-7 font-mono-code text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] px-3 py-1 rounded-sm"
              style={{
                color: "#856B4F",
                backgroundColor: "#F4EBDD",
                border: "1.5px dashed rgba(133, 107, 79, 0.55)",
              }}
            >
              EST. 3 AM · BUILT BY HAND
            </p>
          </div>
        )}

        {/* BEAT 3 — Animated "What Is a Zine?" Slide (in BananaBot's own voice) */}
        {beat === 3 && (
          <div
            key={`beat3-zine-${runKey}`}
            className="relative w-full max-w-2xl my-auto py-3 sm:py-4"
          >
            <div
              className="bb-intro-tape hidden sm:block absolute top-0 left-10 w-24 h-6 -rotate-8 z-20 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="bb-intro-tape hidden sm:block absolute top-0 right-10 w-20 h-6 rotate-10 z-20 pointer-events-none"
              aria-hidden="true"
            />

            <div className="bb-intro-card-in bb-intro-note-card relative rounded-sm p-5 sm:p-8 space-y-5 overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b-2 pb-4" style={{ borderColor: "rgba(36,35,33,0.22)" }}>
                <div className="space-y-1.5 min-w-0">
                  <span
                    className="bb-zine-slide-stagger inline-block px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest -rotate-1"
                    style={{ backgroundColor: "#F5CE42", color: "#242321", border: "1.5px solid #242321" }}
                  >
                    Quick Lore · Wait, What&apos;s a Zine?
                  </span>
                  <h2
                    className="bb-zine-slide-stagger font-display font-black text-3xl sm:text-4xl tracking-tight leading-[1.06]"
                    style={{ color: "#242321", animationDelay: "70ms" }}
                  >
                    Not a boring textbook.{" "}
                    <span className="inline-block px-1.5 rounded-sm rotate-1" style={{ backgroundColor: "#FFF3B0", border: "2px solid #242321" }}>
                      A Zine.
                    </span>
                  </h2>
                </div>
                <ThinkingSticker size={84} bob tilt="right" className="shrink-0" />
              </div>

              <p
                className="bb-zine-slide-stagger text-[15px] sm:text-base leading-relaxed font-medium"
                style={{ color: "#3A3127", animationDelay: "130ms" }}
              >
                Say it like <em>&ldquo;magazine&rdquo;</em> without the fancy budget. A{" "}
                <strong>zine</strong> is an indie, DIY pocket booklet held together by masking
                tape, ink, inside jokes, weird rabbit holes, and zero corporate stiffness.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    stamp: "01 · DIY Energy",
                    text: "Torn edges, yellow stamps & real personality — not sterile beige.",
                    bg: "#FFFBF2",
                    delay: "190ms",
                    rot: "-rotate-1",
                  },
                  {
                    stamp: "02 · Zero Stiffness",
                    text: "Be curious, chaotic, or nerdy without needing a million-dollar suit.",
                    bg: "#FFF3B0",
                    delay: "260ms",
                    rot: "rotate-1",
                  },
                  {
                    stamp: "03 · Built to Play",
                    text: "Swipe decks, slap stickers, ask wild stuff & stash gems in your Scrapbook.",
                    bg: "#F4EBDD",
                    delay: "330ms",
                    rot: "-rotate-1",
                  },
                ].map((card) => (
                  <div
                    key={card.stamp}
                    className={`bb-zine-slide-stagger rounded-sm p-3 border-2 ${card.rot}`}
                    style={{
                      backgroundColor: card.bg,
                      borderColor: "#242321",
                      boxShadow: "3px 3px 0 #242321",
                      animationDelay: card.delay,
                    }}
                  >
                    <p className="font-mono-code text-[10px] font-black uppercase tracking-wider text-[#856B4F] mb-1">
                      {card.stamp}
                    </p>
                    <p className="text-xs font-bold leading-snug text-[#242321]">{card.text}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: "rgba(36,35,33,0.18)" }}>
                <button
                  type="button"
                  onClick={() => goToBeat(4)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider rounded-sm cursor-pointer stamp-shadow"
                  style={{
                    backgroundColor: "#F5CE42",
                    color: "#242321",
                    border: "2.5px solid #242321",
                    boxShadow: "4px 4px 0 #242321",
                  }}
                >
                  <span>Got it, next</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3.5 py-2 text-xs font-bold rounded-sm cursor-pointer hover:bg-[#242321]/8"
                  style={{
                    color: "#856B4F",
                    border: "1.5px solid rgba(133, 107, 79, 0.55)",
                    backgroundColor: "#FFFBF2",
                  }}
                >
                  Skip intro
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BEAT 4 — Developer's note card (stays open until dismissed) */}
        {beat === 4 && (
          <div
            key={`beat4-${runKey}`}
            className="relative w-full max-w-2xl my-auto py-3 sm:py-4"
          >
            {/* Tilted masking-tape strips holding the top corners */}
            <div
              className="bb-intro-tape hidden sm:block absolute top-0 left-7 w-24 h-6 -rotate-12 z-20 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="bb-intro-tape hidden sm:block absolute top-0 right-7 w-24 h-6 rotate-12 z-20 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="bb-intro-tape sm:hidden absolute top-0 left-1/2 -translate-x-1/2 w-24 h-5 -rotate-3 z-20 pointer-events-none"
              aria-hidden="true"
            />

            <div className="bb-intro-card-in bb-intro-note-card relative rounded-sm flex flex-col max-h-[calc(100dvh-6.25rem)] overflow-hidden">
              {/* Top folio header */}
              <div
                className="flex items-center justify-between gap-3 px-5 sm:px-8 pt-6 pb-3 border-b shrink-0"
                style={{ borderColor: "rgba(36, 35, 33, 0.2)" }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: "#F5CE42", border: "1.5px solid #242321" }}
                    aria-hidden="true"
                  />
                  <h2
                    className="font-mono-code text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em] truncate"
                    style={{ color: "#856B4F" }}
                  >
                    A note from the developer
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0" aria-hidden="true">
                  <span
                    className="font-mono-code text-sm font-black px-1.5 py-0.5 rounded-sm -rotate-6"
                    style={{
                      color: "#856B4F",
                      backgroundColor: "rgba(245, 206, 66, 0.35)",
                      border: "1px solid rgba(36, 35, 33, 0.2)",
                    }}
                  >
                    ;
                  </span>
                  <CoffeeSteamDoodle className="w-6 h-7 -mt-1" />
                </div>
              </div>

              {/* Keyboard-scrollable body with subtle dashed notebook margin line */}
              <div
                ref={noteScrollRef}
                tabIndex={0}
                aria-label="Developer note"
                className="relative flex-1 min-h-0 overflow-y-auto bb-scroll px-5 sm:px-8 py-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#242321]"
              >
                <div
                  className="relative pl-4 sm:pl-5 space-y-4 text-[14.5px] sm:text-[15.5px] leading-[1.68]"
                  style={{
                    color: "#242321",
                    borderLeft: "2px dashed rgba(133, 107, 79, 0.45)",
                  }}
                >
                  <p>
                    Look, it’s been a real honour getting to cook up an app like this. BananaBot
                    literally started as a dumb little inside joke in my class before it hit me...{" "}
                    <em className="font-medium">
                      &apos;Bruh, why we just joking about this when I can frickin build the whole
                      thing?!&apos;
                    </em>{" "}
                    Fast forward through months of testing, straight-up war with bugs, and an
                    unhealthy amount of coffee, and I’m finally dropping my finest piece of work...
                  </p>

                  <p className="font-display text-2xl sm:text-3xl font-black tracking-tight py-0.5">
                    <span
                      className="inline-block px-2 -mx-1 rounded-sm -rotate-1"
                      style={{
                        backgroundColor: "#F5CE42",
                        border: "2px solid #242321",
                        boxShadow: "3px 3px 0 #242321",
                      }}
                    >
                      BananaBot.
                    </span>
                  </p>

                  <p>
                    What started as a random class joke turned into 3 AM lock-in sessions, boxing
                    with Firestore security rules like they owed me lunch money, and losing my
                    entire mind over one missing semicolon. While everybody else was outside
                    touching grass, I was in the trenches locking down prompt-injection defenses,
                    building a whole social feed from scratch, squeezing banana avatars down to
                    size, and making sure nobody could break this app before I did. (Spoiler alert:
                    I broke it plenty of times first so y’all don’t have to.)
                  </p>

                  <p>
                    If everything runs smooth,{" "}
                    <em className="font-medium">say less, you’re welcome.</em> If you catch a bug?
                    Nah, congrats—you just unlocked a rare Easter egg, keep it moving and pretend
                    it’s a feature.
                  </p>

                  <p>
                    Anyway, hop on the Snippets, mess around with the Flavours, don&apos;t forget
                    to pass that Banana Check on your way out, and remember:{" "}
                    <strong className="font-extrabold">Jai baba Dhyey ki!</strong> Now go ask it
                    whatever you want, bruh.
                  </p>
                </div>
              </div>

              {/* Footer actions */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-4 border-t shrink-0"
                style={{
                  borderColor: "rgba(36, 35, 33, 0.2)",
                  backgroundColor: "rgba(232, 218, 193, 0.45)",
                }}
              >
                <button
                  ref={letsGoBtnRef}
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider rounded-sm cursor-pointer stamp-shadow"
                  style={{
                    backgroundColor: "#F5CE42",
                    color: "#242321",
                    border: "2.5px solid #242321",
                    boxShadow: "4px 4px 0 #242321",
                  }}
                >
                  Let&apos;s go
                </button>

                <button
                  type="button"
                  onClick={startSequence}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-sm cursor-pointer hover:bg-[#242321]/8"
                  style={{
                    color: "#856B4F",
                    border: "1.5px solid rgba(133, 107, 79, 0.55)",
                    backgroundColor: "#FFFBF2",
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Replay intro</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Subtle beat progress indicator (clickable for easy back/forth) */}
      <div className="relative z-20 flex items-center justify-center gap-2 pb-4 shrink-0">
        {([1, 2, 3, 4] as IntroBeat[]).map((step) => (
          <button
            key={step}
            type="button"
            onClick={() => goToBeat(step)}
            aria-label={`Go to intro slide ${step}`}
            aria-current={beat === step ? "step" : undefined}
            className="h-2 rounded-full transition-all duration-200 cursor-pointer"
            style={{
              width: beat === step ? "26px" : "9px",
              backgroundColor: beat === step ? "#242321" : "rgba(133, 107, 79, 0.35)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

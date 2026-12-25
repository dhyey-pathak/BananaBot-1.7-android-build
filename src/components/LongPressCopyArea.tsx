import React, { useCallback, useEffect, useRef, useState } from "react";
import { triggerHaptic } from "../lib/zineMood";
import { emitComboAction, unlockZineBadge } from "../lib/livelinessPrefs";
import type { MotionMode } from "../types";

const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 9;
const GLOW_MS = 950;
const TOAST_MS = 1650;

interface BananaParticle {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  rot: number;
  scale: number;
}

interface LongPressCopyAreaProps {
  text: string;
  disabled?: boolean;
  motionMode: MotionMode;
  children: React.ReactNode;
}

function copyTextFallback(value: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function MiniBananaSvg({ scale = 1 }: { scale?: number }) {
  const size = Math.round(18 * scale);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M17.5 3.5C17.2 7.8 15.8 12.2 12.5 15.6C9.6 18.6 6.2 20 3.5 20.1C4.4 21.4 7.5 21.9 11.2 20.4C15.5 18.7 19.3 14.5 20.4 8.2C20.7 6.3 20.2 4.6 19.4 3.4C18.8 2.6 17.6 2.6 17.5 3.5Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18.6 3.5C19 2.4 19.5 1.8 20.2 1.6"
        stroke="#856B4F"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function shouldIgnoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, summary, [role="button"], [data-no-longpress="true"]'
    )
  );
}

export function LongPressCopyArea({
  text,
  disabled = false,
  motionMode,
  children,
}: LongPressCopyAreaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const glowTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const burstSeqRef = useRef(0);

  const [glowing, setGlowing] = useState(false);
  const [toast, setToast] = useState<{ x: number; y: number; key: number } | null>(null);
  const [bananas, setBananas] = useState<BananaParticle[]>([]);

  const clearLongPressTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      if (glowTimerRef.current !== null) window.clearTimeout(glowTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, [clearLongPressTimer]);

  const triggerLongPressCopy = useCallback(
    async (clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container || !text) return;

      // Prefer user's selected text if it sits inside this AI message
      let copyPayload = text;
      try {
        const sel = window.getSelection();
        const selText = sel?.toString().trim() || "";
        if (sel && selText && sel.rangeCount > 0) {
          const anchor = sel.anchorNode;
          const focus = sel.focusNode;
          if (
            (anchor && container.contains(anchor)) ||
            (focus && container.contains(focus))
          ) {
            copyPayload = selText;
          }
        }
      } catch {
        copyPayload = text;
      }

      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(copyPayload);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        copied = copyTextFallback(copyPayload);
      }
      if (!copied) return;

      const rect = container.getBoundingClientRect();
      const relX = Math.max(24, Math.min(rect.width - 24, clientX - rect.left));
      const relY = Math.max(16, Math.min(rect.height - 16, clientY - rect.top));

      // Trigger yellow glow pulse
      setGlowing(false);
      window.requestAnimationFrame(() => setGlowing(true));
      if (glowTimerRef.current !== null) window.clearTimeout(glowTimerRef.current);
      glowTimerRef.current = window.setTimeout(() => setGlowing(false), GLOW_MS);
      unlockZineBadge("long_press_pro");

      // Show "Copied! 🍌" pill near press point
      burstSeqRef.current += 1;
      const key = burstSeqRef.current;
      setToast({ x: relX, y: Math.max(8, relY - 30), key });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), TOAST_MS);

      // Celebratory banana burst (skipped cleanly when reduced/off motion is active)
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (motionMode === "full" && !prefersReduced) {
        triggerHaptic(10);
        emitComboAction("Banana burst!");
        const count = 5;
        const nextBananas: BananaParticle[] = Array.from({ length: count }, (_, idx) => {
          const spread = -58 + idx * (116 / (count - 1)) + (Math.random() - 0.5) * 14;
          const lift = -46 - Math.random() * 44;
          return {
            id: key * 100 + idx,
            x: relX,
            y: relY,
            tx: Math.round(spread),
            ty: Math.round(lift),
            rot: Math.round((idx % 2 === 0 ? 1 : -1) * (24 + Math.random() * 48)),
            scale: 0.8 + Math.random() * 0.35,
          };
        });
        setBananas(nextBananas);
        if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = window.setTimeout(() => setBananas([]), 850);
      }
    },
    [motionMode, text]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !text) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (shouldIgnoreTarget(e.target)) return;

    clearLongPressTimer();
    const startX = e.clientX;
    const startY = e.clientY;
    startRef.current = { x: startX, y: startY };

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      startRef.current = null;
      void triggerLongPressCopy(startX, startY);
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) {
      clearLongPressTimer();
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearLongPressTimer}
      onPointerCancel={clearLongPressTimer}
      onPointerLeave={clearLongPressTimer}
      className={`relative px-1.5 py-1 -mx-1.5 -my-1 transition-colors ${glowing ? "bb-longpress-glow" : ""}`}
    >
      {children}

      {/* Celebratory inline SVG banana burst */}
      {bananas.length > 0 && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-visible z-20">
          {bananas.map((b) => (
            <span
              key={b.id}
              className="bb-banana-burst-item"
              style={
                {
                  left: `${b.x}px`,
                  top: `${b.y}px`,
                  "--bb-tx": `${b.tx}px`,
                  "--bb-ty": `${b.ty}px`,
                  "--bb-rot": `${b.rot}deg`,
                } as React.CSSProperties
              }
            >
              <MiniBananaSvg scale={b.scale} />
            </span>
          ))}
        </div>
      )}

      {/* Crisp zine feedback pill */}
      {toast && (
        <div
          key={toast.key}
          role="status"
          aria-live="polite"
          className="absolute z-30 pointer-events-none px-2.5 py-1 rounded-sm font-mono-code text-[11px] font-extrabold whitespace-nowrap bb-copied-pill-pop"
          style={{
            left: `${toast.x}px`,
            top: `${toast.y}px`,
            backgroundColor: "#F5CE42",
            color: "#242321",
            border: "2px solid #242321",
            boxShadow: "2px 2px 0 #242321",
          }}
        >
          Copied! 🍌
        </div>
      )}
    </div>
  );
}

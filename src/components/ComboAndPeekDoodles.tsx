import React, { useEffect, useRef, useState } from "react";
import {
  COMBO_EVENT_NAME,
  PEEK_EVENT_NAME,
  isReducedMotionActive,
  unlockZineBadge,
} from "../lib/livelinessPrefs";
import { ThinkingSticker } from "./ThinkingSticker";

type PeekCorner = "tl" | "tr" | "bl" | "br";
const PEEK_CORNERS: PeekCorner[] = ["tl", "tr", "bl", "br"];

const COMBO_WINDOW_MS = 4500;
const PILL_HIDE_MS = 3200;

function getComboTitle(count: number): string {
  if (count >= 7) return `${count}x Potassium Overdrive!`;
  if (count >= 5) return `${count}x Banana Rush!`;
  if (count >= 3) return `${count}x Double-Peel Flow!`;
  return `${count}x Peel!`;
}

export function ComboAndPeekDoodles() {
  const [comboCount, setComboCount] = useState(0);
  const [comboVisible, setComboVisible] = useState(false);
  const [comboSeq, setComboSeq] = useState(0);
  const [peekSide, setPeekSide] = useState<"left" | "right" | null>(null);
  const [peekSticker, setPeekSticker] = useState<"banana" | "hmm">("banana");
  const [cornerPeek, setCornerPeek] = useState<PeekCorner | null>(null);
  const [cornerSeq, setCornerSeq] = useState(0);

  const lastActionRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const cornerScheduleRef = useRef<number | null>(null);
  const cornerHideRef = useRef<number | null>(null);
  const lastScrollPeekRef = useRef(0);

  // Listen to playful combo actions (stamps, roulette, deck swipes, pop quiz, long-press)
  useEffect(() => {
    const onCombo = () => {
      const now = Date.now();
      const withinWindow = now - lastActionRef.current <= COMBO_WINDOW_MS;
      lastActionRef.current = now;

      setComboCount((prev) => {
        const next = withinWindow ? prev + 1 : 1;
        if (next >= 2) {
          setComboVisible(true);
          setComboSeq((s) => s + 1);
          if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = window.setTimeout(() => {
            setComboVisible(false);
          }, PILL_HIDE_MS);
        }
        return next;
      });
    };

    window.addEventListener(COMBO_EVENT_NAME, onCombo);
    return () => {
      window.removeEventListener(COMBO_EVENT_NAME, onCombo);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Peek-a-boo inline SVG doodle triggered on deck swipes or lively scrolling
  useEffect(() => {
    const triggerPeek = () => {
      if (isReducedMotionActive()) return;
      const side = Math.random() > 0.5 ? "right" : "left";
      setPeekSticker(Math.random() > 0.45 ? "hmm" : "banana");
      setPeekSide(side);
      if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = window.setTimeout(() => {
        setPeekSide(null);
      }, 1500);
    };

    const onScroll = () => {
      if (isReducedMotionActive()) return;
      const now = Date.now();
      if (now - lastScrollPeekRef.current < 16000) return;
      if (window.scrollY > 260) {
        lastScrollPeekRef.current = now;
        triggerPeek();
      }
    };

    window.addEventListener(PEEK_EVENT_NAME, triggerPeek);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener(PEEK_EVENT_NAME, triggerPeek);
      window.removeEventListener("scroll", onScroll);
      if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
    };
  }, []);

  // Randomly peek the thonk sticker in from any of the 4 screen corners at random times
  useEffect(() => {
    const scheduleNext = (minMs: number, maxMs: number) => {
      const delay = minMs + Math.floor(Math.random() * (maxMs - minMs));
      cornerScheduleRef.current = window.setTimeout(() => {
        if (
          !document.hidden &&
          !isReducedMotionActive() &&
          !document.querySelector('[role="dialog"][aria-modal="true"]')
        ) {
          const picked = PEEK_CORNERS[Math.floor(Math.random() * PEEK_CORNERS.length)];
          setCornerPeek(picked);
          setCornerSeq((s) => s + 1);
          if (cornerHideRef.current !== null) window.clearTimeout(cornerHideRef.current);
          cornerHideRef.current = window.setTimeout(() => setCornerPeek(null), 2650);
        }
        scheduleNext(18_000, 38_000);
      }, delay);
    };

    // First cheeky peek between 7s and 13s after load
    scheduleNext(7_000, 13_000);

    return () => {
      if (cornerScheduleRef.current !== null) window.clearTimeout(cornerScheduleRef.current);
      if (cornerHideRef.current !== null) window.clearTimeout(cornerHideRef.current);
    };
  }, []);

  return (
    <>
      {/* Peel Combo Streak Pill */}
      {comboVisible && comboCount >= 2 && (
        <div
          key={comboSeq}
          role="status"
          aria-live="polite"
          className="fixed right-3 sm:right-5 bottom-[calc(4.65rem+env(safe-area-inset-bottom))] md:bottom-5 pointer-events-none px-3 py-1.5 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-wider -rotate-2 bb-combo-pill"
          style={{
            zIndex: 44,
            backgroundColor: comboCount >= 5 ? "#242321" : "#F5CE42",
            color: comboCount >= 5 ? "#F5CE42" : "#242321",
            border: "2px solid #242321",
            boxShadow: comboCount >= 5 ? "3px 3px 0 #F5CE42" : "3px 3px 0 #242321",
          }}
        >
          <span aria-hidden="true" className="mr-1">
            🍌
          </span>
          {getComboTitle(comboCount)}
        </div>
      )}

      {/* Peek-a-Boo Edge Doodles */}
      {peekSide && (
        <div
          aria-hidden="true"
          className={`fixed top-[38%] pointer-events-none select-none ${
            peekSide === "right"
              ? "right-0 bb-peek-right"
              : "left-0 bb-peek-left"
          }`}
          style={{ zIndex: 35 }}
        >
          {peekSticker === "hmm" ? (
            <div className={peekSide === "left" ? "pl-1" : "pr-1"}>
              <ThinkingSticker
                size={84}
                tilt={peekSide === "left" ? "right" : "left"}
                className="bb-sticker-on-dark"
              />
            </div>
          ) : (
            <svg
              width="44"
              height="56"
              viewBox="0 0 44 56"
              fill="none"
              className={peekSide === "left" ? "-scale-x-100" : undefined}
            >
              {/* Cheeky peeking banana with googly eyes */}
              <path
                d="M44 8C26 9 11 19 10 34C10 44 21 51 44 50Z"
                fill="#F5CE42"
                stroke="#242321"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="24" cy="27" r="4.2" fill="#FFFBF2" stroke="#242321" strokeWidth="1.8" />
              <circle cx="22.8" cy="27" r="1.8" fill="#242321" />
              <circle cx="33" cy="25" r="4.2" fill="#FFFBF2" stroke="#242321" strokeWidth="1.8" />
              <circle cx="31.8" cy="25" r="1.8" fill="#242321" />
              <path
                d="M22 36C25 39 30 39 34 36"
                stroke="#242321"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      )}

      {/* Random Corner Thonk Peek */}
      {cornerPeek && (
        <button
          key={cornerSeq}
          type="button"
          onClick={() => {
            unlockZineBadge("suspiciously_thoughtful");
            setCornerPeek(null);
          }}
          aria-label="You spotted the sneaky sticker"
          className={`fixed cursor-pointer select-none ${
            cornerPeek === "tl"
              ? "top-[calc(3.85rem+env(safe-area-inset-top))] md:top-0 left-0 bb-corner-peek-tl"
              : cornerPeek === "tr"
                ? "top-[calc(3.85rem+env(safe-area-inset-top))] md:top-0 right-0 bb-corner-peek-tr"
                : cornerPeek === "bl"
                  ? "bottom-[calc(3.85rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 bb-corner-peek-bl"
                  : "bottom-[calc(3.85rem+env(safe-area-inset-bottom))] md:bottom-0 right-0 bb-corner-peek-br"
          }`}
          style={{ zIndex: 39 }}
        >
          <ThinkingSticker size={104} tilt="none" className="bb-sticker-on-dark" />
        </button>
      )}
    </>
  );
}

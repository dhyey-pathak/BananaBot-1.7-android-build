import React, { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import {
  emitComboAction,
  pickRandomWakeupPrompt,
} from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { playRandomReactionSfx } from "../utils/sfxEngine";
import { ThinkingSticker } from "./ThinkingSticker";

const IDLE_TIMEOUT_MS = 40_000;
const IDLE_QUEUE_STORAGE_KEY = "bananabot_idle_wakeup_queue_v1";
const IDLE_LAST_STORAGE_KEY = "bananabot_idle_wakeup_last_v1";

const WAKEUP_LINES = [
  "Are you alive bruh? You slept or what?",
  "Bro evaporated mid-session. Did your Wi-Fi pass away or did you?",
  "Hello?? Earth to user. Blink twice if the screen is still attached to your hand.",
  "Bro went AFK so hard even the bananas started aging.",
  "Did you fall asleep on the phone or are you telepathically typing right now?",
  "Silence detected. Either you're a master thinker or you're snoring in 4K.",
  "Yo, I'm not a screensaver. Poke me or type something before I start charging rent.",
  "Bro stared into the void and the void asked what took so long.",
  "Checking pulse... still breathing? Good. Now stop zoning out and ask something wild.",
  "You left me hanging longer than a group chat after a bad joke.",
  "Did you go touch grass or did you get pulled into a side quest?",
  "Wake up, bestie—your attention span just hit a red light.",
  "Bro went on airplane mode mentally while still holding the phone.",
  "Are we meditating, napping, or pretending to work?",
  "I waited so long my thinking-face sticker grew a beard.",
  "Knock knock. Anyone home in that skull or is it strictly echo in there?",
  "Bro paused life without pressing pause on the tab.",
  "If you're sleeping, at least snore to a beat. Otherwise, type something!",
  "Long time no see—it has been literally 45 seconds.",
  "Did your brain buffer at 99% or did you just forget what you opened me for?",
  "Warning: Extreme inactivity detected. Side effects include mild BananaBot sass.",
  "Alright, break's over—back to chaos, questions, or pressing buttons you shouldn't.",
  "Bro went AFK mid-vibe. Blink twice if you're still awake.",
  "BananaBot is staring at you waiting... say something wild.",
  "Hello?? Earth to human — the peels are getting cold!",
];

// In-memory mirror in case sessionStorage is unavailable (e.g. strict iframe contexts)
let memoryQueue: number[] = [];
let memoryLastIdx: number | null = null;

function shuffleIndices(indices: number[]): number[] {
  const arr = [...indices];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function readStoredQueue(): number[] {
  try {
    const raw = window.sessionStorage.getItem(IDLE_QUEUE_STORAGE_KEY);
    if (!raw) return [...memoryQueue];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...memoryQueue];
    return parsed.filter(
      (n): n is number =>
        typeof n === "number" && Number.isInteger(n) && n >= 0 && n < WAKEUP_LINES.length
    );
  } catch {
    return [...memoryQueue];
  }
}

function writeStoredQueue(queue: number[]): void {
  memoryQueue = [...queue];
  try {
    window.sessionStorage.setItem(IDLE_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota/privacy errors and rely on in-memory mirror
  }
}

function readLastIdx(): number | null {
  try {
    const raw = window.sessionStorage.getItem(IDLE_LAST_STORAGE_KEY);
    if (raw === null) return memoryLastIdx;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0 && n < WAKEUP_LINES.length) return n;
  } catch {
    // Ignore storage errors
  }
  return memoryLastIdx;
}

function writeLastIdx(idx: number): void {
  memoryLastIdx = idx;
  try {
    window.sessionStorage.setItem(IDLE_LAST_STORAGE_KEY, String(idx));
  } catch {
    // Ignore storage errors
  }
}

function drawNextWakeupIndex(currentIdx: number | null): number {
  const lastIdx = currentIdx ?? readLastIdx();
  let queue = readStoredQueue();

  // Deduplicate and discard any invalid indices
  const seenInQueue = new Set<number>();
  queue = queue.filter((n) => {
    if (seenInQueue.has(n)) return false;
    seenInQueue.add(n);
    return true;
  });

  if (queue.length === 0) {
    queue = shuffleIndices(WAKEUP_LINES.map((_, idx) => idx));
  }

  // Prevent repeating the immediately previous line across a cycle boundary
  if (queue.length > 1 && lastIdx !== null && queue[0] === lastIdx) {
    const swapIdx = 1 + Math.floor(Math.random() * (queue.length - 1));
    [queue[0], queue[swapIdx]] = [queue[swapIdx], queue[0]];
  }

  const nextIdx = queue.shift() ?? 0;
  writeStoredQueue(queue);
  writeLastIdx(nextIdx);
  return nextIdx;
}

interface IdleWakeUpBannerProps {
  enabled: boolean;
  introOpen: boolean;
  onLaunchRandomPrompt: (prompt: string) => void;
}

function isUserBusyOrWatchingMedia(): boolean {
  try {
    if (document.hidden) return true;
    // Skip if any modal dialog (e.g. Chill Mode, Export Chat, Pop Quiz) is open
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return true;
    // Skip if any video is actively playing
    const videos = document.querySelectorAll("video");
    for (let i = 0; i < videos.length; i += 1) {
      if (!videos[i].paused && !videos[i].ended) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function IdleWakeUpBanner({
  enabled,
  introOpen,
  onLaunchRandomPrompt,
}: IdleWakeUpBannerProps) {
  const [open, setOpen] = useState(false);
  const [lineIdx, setLineIdx] = useState(0);
  const timerRef = useRef<number | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(false);
  const lastThrottleRef = useRef(0);
  const lastLineIdxRef = useRef<number | null>(null);

  useEffect(() => {
    isOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!enabled || introOpen) {
      setOpen(false);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const scheduleCheck = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        if (isUserBusyOrWatchingMedia()) {
          // Check again later without interrupting active media/dialogs
          scheduleCheck();
          return;
        }
        const nextIdx = drawNextWakeupIndex(lastLineIdxRef.current);
        lastLineIdxRef.current = nextIdx;
        setLineIdx(nextIdx);
        setOpen(true);
        playRandomReactionSfx();
      }, IDLE_TIMEOUT_MS);
    };

    const onActivity = (e: Event) => {
      const now = Date.now();
      if (!isOpenRef.current && now - lastThrottleRef.current < 300) {
        return;
      }
      lastThrottleRef.current = now;
      if (
        bannerRef.current &&
        e.target instanceof Node &&
        bannerRef.current.contains(e.target)
      ) {
        scheduleCheck();
        return;
      }
      if (isOpenRef.current) {
        setOpen(false);
      }
      scheduleCheck();
    };

    scheduleCheck();
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
      "input",
    ];
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      for (const ev of events) {
        window.removeEventListener(ev, onActivity);
      }
    };
  }, [enabled, introOpen]);

  if (!enabled || !open || introOpen) return null;

  return (
    <div
      ref={bannerRef}
      role="status"
      aria-live="polite"
      className="fixed left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 z-[46] rounded-md p-4 space-y-3 bb-panel-enter"
      style={{
        backgroundColor: "#FFF3B0",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: "5px 5px 0 #242321",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <ThinkingSticker size={68} bob tilt="left" className="mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <span
              className="inline-block px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest -rotate-1"
              style={{ backgroundColor: "#242321", color: "#F5CE42" }}
            >
              Idle Check
            </span>
            <p className="font-display text-lg font-black leading-snug break-words">
              {WAKEUP_LINES[lineIdx] ?? WAKEUP_LINES[0]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Dismiss wake-up prompt"
          className="bb-touch-target inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-1.5 p-1.5 rounded border border-[#242321] bg-[#FFFBF2] cursor-pointer shrink-0"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            emitComboAction("Awake!");
            setOpen(false);
          }}
          className="min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold border-2 border-[#242321] bg-[#FFFBF2] text-[#242321] cursor-pointer active:scale-[0.97]"
        >
          I&apos;m awake!
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            emitComboAction("Wake-up prompt!");
            setOpen(false);
            onLaunchRandomPrompt(pickRandomWakeupPrompt());
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold border-2 border-[#242321] bg-[#F5CE42] text-[#242321] cursor-pointer active:scale-[0.97]"
          style={{ boxShadow: "2px 2px 0 #242321" }}
        >
          <Sparkles size={13} aria-hidden="true" />
          <span>Wake me up with a random prompt</span>
        </button>
      </div>
    </div>
  );
}

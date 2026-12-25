import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  HelpCircle,
  MessageSquare,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  emitComboAction,
  emitOpenPopQuiz,
  emitPeekDoodle,
  isReducedMotionActive,
  type DeckTypingSpeed,
} from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { playSfx } from "../utils/sfxEngine";
import type { MotionMode, PageId } from "../types";

interface DeckCard {
  id: string;
  tag: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  prompt?: string;
  targetPage?: PageId;
}

interface DeckCategory {
  id: string;
  label: string;
  stamp: string;
  accent: string;
  cards: DeckCard[];
}

const DECK_CATEGORIES: DeckCategory[] = [
  {
    id: "prompts",
    label: "Prompt Starters",
    stamp: "ASK WILD",
    accent: "#F5CE42",
    cards: [
      {
        id: "p1",
        tag: "Starter 01",
        headline: "Roast my messy code nicely",
        body: "Paste a gnarly function and ask BananaBot to spot bugs, simplify the logic, and explain why each fix matters in plain English.",
        ctaLabel: "Try this prompt",
        prompt: "Review my messy function, find sneaky bugs, and rewrite it cleanly with short explanations.",
      },
      {
        id: "p2",
        tag: "Starter 02",
        headline: "Explain it like a dramatic trailer",
        body: "Turn any boring exam topic into a blockbuster movie preview so it actually sticks in your brain.",
        ctaLabel: "Try this prompt",
        prompt: "Explain how photosynthesis works like a dramatic movie trailer voiceover — then give me 3 quick exam bullets.",
      },
      {
        id: "p3",
        tag: "Starter 03",
        headline: "Weekend side-project generator",
        body: "Want to ship something chaotic by Sunday night? Pitch your mood and get 3 tiny, buildable app ideas.",
        ctaLabel: "Try this prompt",
        prompt: "Give me 3 funny, genuinely useful weekend web app ideas I can build in under 3 hours.",
      },
      {
        id: "p4",
        tag: "Starter 04",
        headline: "Beat procrastination in 5 minutes",
        body: "Break down a terrifying assignment or ticket into ridiculously tiny first steps you cannot argue with.",
        ctaLabel: "Try this prompt",
        prompt: "I'm procrastinating on a huge project. Give me a ridiculous 5-minute starter plan to break the ice.",
      },
      {
        id: "p5",
        tag: "Starter 05",
        headline: "Quantum physics via bananas",
        body: "Deep reasoning mode shines when you ask for analogies that shouldn't work — and somehow do.",
        ctaLabel: "Try this prompt",
        prompt: "Explain quantum entanglement using only two bananas, a group chat, and mild chaos.",
      },
      {
        id: "p6",
        tag: "Starter 06",
        headline: "Debate me on a hot take",
        body: "Drop an unpopular opinion and tell BananaBot to steelman the other side without pulling punches.",
        ctaLabel: "Try this prompt",
        prompt: "Let's debate: tabs vs spaces, dark mode vs light mode — steelman the side most devs underestimate.",
      },
    ],
  },
  {
    id: "capabilities",
    label: "Capabilities",
    stamp: "TOOLS & POWER",
    accent: "#FFF3B0",
    cards: [
      {
        id: "c1",
        tag: "Power 01",
        headline: "Deep, Standard & Fast modes",
        body: "Dial reasoning depth right inside the composer. Go Fast for quick edits or Deep when math and architecture get spicy.",
        ctaLabel: "Open Chat",
        targetPage: "chat",
      },
      {
        id: "c2",
        tag: "Power 02",
        headline: "Export as real PDF or Word",
        body: "Save any chat transcript as a zine-styled vector PDF or an editable MS Word (.docx) document in one tap.",
        ctaLabel: "Start chatting",
        targetPage: "chat",
      },
      {
        id: "c3",
        tag: "Power 03",
        headline: "Memes & unmuted Snideos",
        body: "Jump into the Meme Zone to drop image memes or short MP4/WebM snideos with sound on and true portrait/landscape framing.",
        ctaLabel: "Go to Meme Zone",
        targetPage: "memes",
      },
      {
        id: "c4",
        tag: "Power 04",
        headline: "Custom Brain & Bot Flavours",
        body: "Teach BananaBot your own rules, notes, and custom tone presets so it sounds like your personal sidekick.",
        ctaLabel: "Open Flavours",
        targetPage: "flavours",
      },
      {
        id: "c5",
        tag: "Power 05",
        headline: "Chill Mode carousel viewer",
        body: "Focus on one meme or snideo at a time with swipe nav, keyboard arrows, replies drawer, and automatic pause on exit.",
        ctaLabel: "Launch Meme Zone",
        targetPage: "memes",
      },
    ],
  },
  {
    id: "lore",
    label: "Monkey Terms",
    stamp: "BETA LORE",
    accent: "#F5CE42",
    cards: [
      {
        id: "l1",
        tag: "Lore 01",
        headline: "Jai baba Dhyey ki!",
        body: "The sacred homepage motto of BananaBot 1.7. Built with coffee, sharp cream paper edges, and zero boring corporate vibes.",
        ctaLabel: "Back to Home",
        targetPage: "home",
      },
      {
        id: "l2",
        tag: "Lore 02",
        headline: "Secret long-press banana burst",
        body: "Press and hold any BananaBot AI reply for half a second — it copies the text with a golden glow and exploding SVG bananas.",
        ctaLabel: "Test it in Chat",
        targetPage: "chat",
      },
      {
        id: "l3",
        tag: "Lore 03",
        headline: "No invite codes ever again",
        body: "Snippets and Meme Zone unlock with the hilarious 5-Question Bananas & AI Wildcard Quiz. Just don't pick the railgun.",
        ctaLabel: "Visit Snippets",
        targetPage: "snippets",
      },
      {
        id: "l4",
        tag: "Lore 04",
        headline: "Monkey terms explainer",
        body: "Hit 'Monkey terms' on any dense AI reply or Snippet to translate wall-of-text jargon into crisp everyday talk.",
        ctaLabel: "Open Snippets",
        targetPage: "snippets",
      },
      {
        id: "l5",
        tag: "Lore 05",
        headline: "What is a Snideo?",
        body: "Short for Snippet + Video. Upright clips stay tall, widescreen clips stay wide, and audio plays normally when you hit Play.",
        ctaLabel: "Watch Snideos",
        targetPage: "memes",
      },
    ],
  },
  {
    id: "ideas",
    label: "Quick Ideas",
    stamp: "VIBE CHECK",
    accent: "#FFF3B0",
    cards: [
      {
        id: "i1",
        tag: "Idea 01",
        headline: "Late-night rabbit hole mode",
        body: "Ask a weird 'what if' question and chase every follow-up until you learn something genuinely wild.",
        ctaLabel: "Try this prompt",
        prompt: "Hit me with 3 mind-bending real science rabbit holes I haven't heard about yet.",
      },
      {
        id: "i2",
        tag: "Idea 02",
        headline: "One-line commit message rescue",
        body: "Tired of typing 'fix stuff'? Paste your diff summary and get crisp, witty commit messages.",
        ctaLabel: "Try this prompt",
        prompt: "Write 5 crisp, slightly funny git commit messages for fixing a sneaky mobile CSS overflow bug.",
      },
      {
        id: "i3",
        tag: "Idea 03",
        headline: "Exam cheat-sheet builder",
        body: "Drop your syllabus bullets and turn them into rapid-fire recall flashcards.",
        ctaLabel: "Try this prompt",
        prompt: "Turn any chapter into a 10-point rapid-fire memory cheat sheet with bold hooks.",
      },
      {
        id: "i4",
        tag: "Idea 04",
        headline: "Random Peel roulette",
        body: "Can't decide what to scroll? Hit Random Peel in Meme Zone to spin straight into a random drop in Chill Mode.",
        ctaLabel: "Open Meme Zone",
        targetPage: "memes",
      },
      {
        id: "i5",
        tag: "Idea 05",
        headline: "Turn on Cursor Trail (PC)",
        body: "Head to Settings > Animation & paper texture to unleash VIBGYOR, Black+Yellow, or Cream+Yellow cursor specks.",
        ctaLabel: "Open Settings",
        targetPage: "settings",
      },
    ],
  },
];

const SCRAMBLE_CHARS = "▓▒░/#*?!@";

function useTypedText(
  fullText: string,
  triggerKey: string,
  enabled: boolean,
  speedMs = 16
): { displayed: string; done: boolean; finishNow: () => void } {
  const [displayed, setDisplayed] = useState(() => (enabled ? "" : fullText));
  const [done, setDone] = useState(!enabled);
  const timerRef = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finishNow = useCallback(() => {
    stopTimer();
    setDisplayed(fullText);
    setDone(true);
  }, [fullText, stopTimer]);

  useEffect(() => {
    stopTimer();
    if (!enabled) {
      setDisplayed(fullText);
      setDone(true);
      return;
    }

    let idx = 0;
    setDisplayed("");
    setDone(false);

    const step = () => {
      idx = Math.min(fullText.length, idx + 2);
      if (idx >= fullText.length) {
        setDisplayed(fullText);
        setDone(true);
        return;
      }
      // Subtle brief scramble-to-char lead edge for playful zine typing flair
      const glitch =
        idx < fullText.length - 1
          ? SCRAMBLE_CHARS[idx % SCRAMBLE_CHARS.length]
          : "";
      setDisplayed(fullText.slice(0, idx) + glitch);
      timerRef.current = window.setTimeout(step, speedMs);
    };

    timerRef.current = window.setTimeout(step, 35);
    return stopTimer;
  }, [enabled, fullText, speedMs, stopTimer, triggerKey]);

  return { displayed, done, finishNow };
}

interface ZineDeckPageProps {
  motionMode: MotionMode;
  typingSpeed?: DeckTypingSpeed;
  onLaunchPrompt: (prompt: string) => void;
  onNavigate: (page: PageId) => void;
}

type SwipeDir = "up" | "down" | "left" | "right";

export function ZineDeckPage({
  motionMode,
  typingSpeed = "snappy",
  onLaunchPrompt,
  onNavigate,
}: ZineDeckPageProps) {
  const [deckIdx, setDeckIdx] = useState(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardAnim, setCardAnim] = useState<SwipeDir | null>(null);
  const [bannerFlash, setBannerFlash] = useState<string | null>(null);

  // Drag feedback (rubber-band offset during pointer/touch drag)
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const didSwipeRef = useRef(false);
  const bannerTimerRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const deck = DECK_CATEGORIES[deckIdx];
  const card = deck.cards[Math.min(cardIdx, deck.cards.length - 1)];
  const animationsAllowed = useMemo(
    () => motionMode === "full" && !isReducedMotionActive(),
    [motionMode]
  );

  const typingEnabled = animationsAllowed && typingSpeed !== "instant";
  const headlineMs = typingSpeed === "dramatic" ? 36 : 18;
  const bodyMs = typingSpeed === "dramatic" ? 22 : 11;

  const triggerKey = `${deck.id}:${card.id}`;
  const headlineTyping = useTypedText(card.headline, triggerKey, typingEnabled, headlineMs);
  const bodyTyping = useTypedText(card.body, triggerKey, typingEnabled, bodyMs);
  const isTyping = !headlineTyping.done || !bodyTyping.done;

  const flashBanner = useCallback((label: string) => {
    setBannerFlash(label);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerFlash(null), 900);
  }, []);

  const bumpAnim = useCallback(
    (dir: SwipeDir) => {
      if (!animationsAllowed) return;
      setCardAnim(dir);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => setCardAnim(null), 240);
    },
    [animationsAllowed]
  );

  const goCard = useCallback(
    (delta: 1 | -1) => {
      const len = deck.cards.length;
      const next = cardIdx + delta;
      if (next < 0 || next >= len) {
        // Gentle boundary nudge
        triggerHaptic(8);
        return;
      }
      setCardIdx(next);
      bumpAnim(delta > 0 ? "up" : "down");
      playSfx("route_swipe");
      triggerHaptic(8);
      emitComboAction("Card flip");
      if (Math.random() < 0.35) emitPeekDoodle();
    },
    [bumpAnim, cardIdx, deck.cards.length]
  );

  const goDeck = useCallback(
    (delta: 1 | -1) => {
      const len = DECK_CATEGORIES.length;
      const nextIdx = (deckIdx + delta + len) % len;
      setDeckIdx(nextIdx);
      setCardIdx(0);
      bumpAnim(delta > 0 ? "left" : "right");
      playSfx("drawer_chime");
      flashBanner(DECK_CATEGORIES[nextIdx].label);
      triggerHaptic(10);
      emitComboAction("Deck switch");
      emitPeekDoodle();
    },
    [bumpAnim, deckIdx, flashBanner]
  );

  const selectDeck = useCallback(
    (nextIdx: number) => {
      if (nextIdx === deckIdx) return;
      const dir: SwipeDir = nextIdx > deckIdx ? "left" : "right";
      setDeckIdx(nextIdx);
      setCardIdx(0);
      bumpAnim(dir);
      playSfx("drawer_chime");
      flashBanner(DECK_CATEGORIES[nextIdx].label);
      triggerHaptic(8);
      emitComboAction("Deck switch");
    },
    [bumpAnim, deckIdx, flashBanner]
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Keyboard 4-way navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowUp") {
        e.preventDefault();
        goCard(-1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        goCard(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goDeck(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goDeck(1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (card.prompt) {
          triggerHaptic(10);
          emitComboAction("Prompt launch");
          onLaunchPrompt(card.prompt);
        } else if (card.targetPage) {
          triggerHaptic(8);
          onNavigate(card.targetPage);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card.prompt, card.targetPage, goCard, goDeck, onLaunchPrompt, onNavigate]);

  // 4-way pointer/touch swipe handlers on the card stage
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    didSwipeRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const atTopBoundary = cardIdx === 0 && dy > 0;
    const atBottomBoundary = cardIdx === deck.cards.length - 1 && dy < 0;
    const dampY = atTopBoundary || atBottomBoundary ? 0.24 : 0.65;
    setDragOffset({
      x: Math.max(-72, Math.min(72, dx * 0.65)),
      y: Math.max(-72, Math.min(72, dy * dampY)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    dragStartRef.current = null;
    setDragOffset({ x: 0, y: 0 });

    const THRESHOLD = 42;
    if (Math.abs(dx) >= THRESHOLD || Math.abs(dy) >= THRESHOLD) {
      didSwipeRef.current = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        goDeck(dx < 0 ? 1 : -1);
      } else {
        goCard(dy < 0 ? 1 : -1);
      }
    }
  };

  const handleCardTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (isTyping) {
      headlineTyping.finishNow();
      bodyTyping.finishNow();
    }
  };

  const animClass =
    cardAnim === "up"
      ? "bb-deck-in-up"
      : cardAnim === "down"
        ? "bb-deck-in-down"
        : cardAnim === "left"
          ? "bb-deck-in-left"
          : cardAnim === "right"
            ? "bb-deck-in-right"
            : "";

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-4 min-w-0 max-w-full">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest -rotate-1"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              4-Way Zine Deck
            </span>
            <span className="font-mono-code text-[11px] font-bold" style={{ color: "var(--bb-ink-subtle)" }}>
              Swipe ↑↓ cards · ←→ decks
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight" style={{ color: "var(--bb-ink)" }}>
            Swipe the Stack
          </h1>
        </div>

        <button
          type="button"
          onClick={() => emitOpenPopQuiz()}
          className="bb-yellow-hover-glow inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97]"
          style={{
            backgroundColor: "#FFF3B0",
            color: "#242321",
            border: "2px solid #242321",
            boxShadow: "2px 2px 0 #242321",
          }}
        >
          <HelpCircle size={15} aria-hidden="true" />
          <span>Pop Quiz</span>
        </button>
      </div>

      {/* Deck Category Pills */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 bb-scroll"
        role="tablist"
        aria-label="Zine Deck categories"
      >
        {DECK_CATEGORIES.map((d, idx) => {
          const active = idx === deckIdx;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectDeck(idx)}
              className="min-h-[40px] px-3 py-1.5 rounded-sm text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.97]"
              style={{
                backgroundColor: active ? "#F5CE42" : "var(--bb-surface)",
                color: active ? "#242321" : "var(--bb-ink-muted)",
                border: active ? "2px solid #242321" : "1.5px solid var(--bb-border-strong)",
                boxShadow: active ? "2px 2px 0 #242321" : "none",
              }}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      {/* 4-Way Swipe Card Stage */}
      <div className="relative pt-1">
        {/* Stacked card depth hints */}
        <div
          aria-hidden="true"
          className="absolute inset-x-3 top-4 bottom-0 rounded-md pointer-events-none"
          style={{
            backgroundColor: "#F5CE42",
            border: "2px solid #242321",
            transform: "rotate(-1.6deg)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-1.5 top-2.5 bottom-1 rounded-md pointer-events-none"
          style={{
            backgroundColor: "#F4EBDD",
            border: "2px solid #242321",
            transform: "rotate(1.1deg)",
          }}
        />

        {/* Category flash banner on deck switch */}
        {bannerFlash && (
          <div
            role="status"
            aria-live="polite"
            className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-widest whitespace-nowrap bb-panel-enter"
            style={{
              backgroundColor: "#242321",
              color: "#F5CE42",
              border: "2px solid #F5CE42",
              boxShadow: "3px 3px 0 rgba(36, 35, 33, 0.35)",
            }}
          >
            {bannerFlash}
          </div>
        )}

        {/* Active Interactive Card */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleCardTap}
          style={{
            touchAction: "none",
            backgroundColor: "#FFFBF2",
            color: "#242321",
            border: "3px solid #242321",
            boxShadow: "6px 7px 0 #242321",
            transform:
              dragOffset.x !== 0 || dragOffset.y !== 0
                ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.04}deg)`
                : undefined,
            transition: dragStartRef.current ? "none" : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={`relative z-10 rounded-md p-5 sm:p-8 min-h-[310px] sm:min-h-[350px] flex flex-col justify-between select-none cursor-grab active:cursor-grabbing ${animClass}`}
        >
          {/* Subtle drag direction edge stamp */}
          {(Math.abs(dragOffset.x) > 16 || Math.abs(dragOffset.y) > 16) && (
            <div
              aria-hidden="true"
              className="absolute top-3 right-3 z-20 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider rotate-6 pointer-events-none"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              {Math.abs(dragOffset.x) > Math.abs(dragOffset.y)
                ? dragOffset.x < 0
                  ? "Next Deck →"
                  : "← Prev Deck"
                : dragOffset.y < 0
                  ? "Next Card ↓"
                  : "Prev Card ↑"}
            </div>
          )}

          {/* Card top strip */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#242321]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider shrink-0"
                style={{
                  backgroundColor: deck.accent,
                  color: "#242321",
                  border: "1.5px solid #242321",
                }}
              >
                {deck.stamp}
              </span>
              <span className="font-mono-code text-[11px] font-bold truncate text-[#856B4F]">
                {card.tag}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono-code text-xs font-black tabular-nums" aria-live="polite">
                {cardIdx + 1} / {deck.cards.length}
              </span>
            </div>
          </div>

          {/* Typed Headline & Body */}
          <div className="my-auto py-5 space-y-3">
            <h2 className="font-display text-2xl sm:text-4xl font-black leading-tight tracking-tight min-h-[2.4em]">
              <span>{headlineTyping.displayed}</span>
              {!headlineTyping.done && (
                <span className="inline-block ml-0.5 w-2.5 h-6 sm:h-8 align-middle bb-cursor-blink" style={{ backgroundColor: "#F5CE42", border: "1px solid #242321" }} aria-hidden="true" />
              )}
            </h2>
            <p className="text-[15px] sm:text-base leading-relaxed font-medium text-[#4A3F32] min-h-[4.2em]">
              <span>{bodyTyping.displayed}</span>
              {headlineTyping.done && !bodyTyping.done && (
                <span className="inline-block ml-0.5 w-2 h-4 align-middle bb-cursor-blink" style={{ backgroundColor: "#F5CE42", border: "1px solid #242321" }} aria-hidden="true" />
              )}
            </p>
            {isTyping && (
              <p className="font-mono-code text-[10px] uppercase tracking-wider text-[#856B4F]">
                Tap card to reveal instantly
              </p>
            )}
          </div>

          {/* Card Footer Action */}
          <div className="pt-3 border-t-2 border-[#242321]/20 flex flex-wrap items-center justify-between gap-2.5">
            {card.prompt ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  emitComboAction("Prompt launch");
                  onLaunchPrompt(card.prompt!);
                }}
                className="bb-yellow-hover-glow inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                <MessageSquare size={14} aria-hidden="true" />
                <span>{card.ctaLabel || "Try this prompt"}</span>
              </button>
            ) : card.targetPage ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onNavigate(card.targetPage!);
                }}
                className="bb-yellow-hover-glow inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                <Zap size={14} aria-hidden="true" />
                <span>{card.ctaLabel || "Go"}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {deck.cards.map((c, idx) => (
                <span
                  key={c.id}
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: idx === cardIdx ? "18px" : "7px",
                    backgroundColor: idx === cardIdx ? "#242321" : "rgba(36, 35, 33, 0.25)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Accessible 4-Way Button Controls */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
        <button
          type="button"
          onClick={() => goDeck(-1)}
          aria-label="Previous deck category"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded border-2 border-[#242321] text-xs font-extrabold cursor-pointer active:scale-[0.97]"
          style={{ backgroundColor: "var(--bb-surface)", color: "var(--bb-ink)" }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Prev deck</span>
        </button>
        <button
          type="button"
          disabled={cardIdx === 0}
          onClick={() => goCard(-1)}
          aria-label="Previous card"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded border-2 border-[#242321] text-xs font-extrabold cursor-pointer disabled:opacity-40 active:scale-[0.97]"
          style={{ backgroundColor: "#F4EBDD", color: "#242321" }}
        >
          <ArrowUp size={14} aria-hidden="true" />
          <span>Prev card</span>
        </button>
        <button
          type="button"
          disabled={cardIdx === deck.cards.length - 1}
          onClick={() => goCard(1)}
          aria-label="Next card"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded border-2 border-[#242321] text-xs font-extrabold cursor-pointer disabled:opacity-40 active:scale-[0.97]"
          style={{ backgroundColor: "#F5CE42", color: "#242321" }}
        >
          <ArrowDown size={14} aria-hidden="true" />
          <span>Next card</span>
        </button>
        <button
          type="button"
          onClick={() => goDeck(1)}
          aria-label="Next deck category"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded border-2 border-[#242321] text-xs font-extrabold cursor-pointer active:scale-[0.97]"
          style={{ backgroundColor: "var(--bb-surface)", color: "var(--bb-ink)" }}
        >
          <span>Next deck</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      {/* Quick shortcut footer */}
      <div className="pt-1 flex flex-wrap items-center justify-center gap-3 text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
        <button
          type="button"
          onClick={() => onNavigate("chat")}
          className="inline-flex items-center gap-1 font-bold underline underline-offset-4 cursor-pointer min-h-[36px]"
          style={{ color: "var(--bb-gold)" }}
        >
          <Sparkles size={13} aria-hidden="true" />
          <span>Jump straight to Chat</span>
        </button>
        <span>·</span>
        <button
          type="button"
          onClick={() => onNavigate("memes")}
          className="font-bold underline underline-offset-4 cursor-pointer min-h-[36px]"
        >
          Visit Meme Zone
        </button>
      </div>
    </main>
  );
}

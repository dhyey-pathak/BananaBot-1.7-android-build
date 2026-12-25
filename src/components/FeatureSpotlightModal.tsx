import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Globe,
  Layers,
  Lock,
  MessageSquare,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { ThinkingSticker } from "./ThinkingSticker";
import { triggerHaptic } from "../lib/zineMood";

export interface CapabilitySpotlightItem {
  index: string;
  title: string;
  copy: string;
  spotlightTagline: string;
  starterPrompt: string;
  ctaLabel?: string;
}

export const CAPABILITY_SPOTLIGHT_DATA: CapabilitySpotlightItem[] = [
  {
    index: "01",
    title: "Multi-step reasoning & math",
    copy: "so that you stop getting those C's in maths anymore",
    spotlightTagline: "Breaks tricky questions into clean, verifiable steps before stamping the final answer.",
    starterPrompt: "Walk me step by step through solving a tricky algebra word problem and double-check the answer.",
  },
  {
    index: "02",
    title: "Code & debugging",
    copy: "Its got complete runnable snippets with syntax highlighting, edge- case checks, and clean shiny copy buttons, (ignore if u don't undertand it",
    spotlightTagline: "Spots sneaky bugs fast and hands you clean, copy-ready snippets with zero guesswork.",
    starterPrompt: "Show me a common JavaScript bug, explain why it breaks, and give me the clean fixed snippet.",
  },
  {
    index: "03",
    title: "Multilingual & casual intent",
    copy: "My dawg here reads Hindi, English, Hinglish and of course.. Da slang of da hood!",
    spotlightTagline: "Switch languages or slang mid-sentence — BananaBot still catches the exact vibe.",
    starterPrompt: "Explain what APIs are in Hinglish like a chill friend texting me before an exam.",
  },
  {
    index: "04",
    title: "Persistent chat history",
    copy: "It saves and remembers convos unlike my friends who didn't even remember my birthday :(",
    spotlightTagline: "Every thread stays neatly filed away so you can pick up right where you left off.",
    starterPrompt: "Give me 3 fun ideas for naming and organizing my saved chat threads.",
  },
  {
    index: "05",
    title: "Real-time streaming replies",
    copy: "Watch those tokens stream live as Gemini writes. If ur poor like me then stop generation early or just regenerate whenever you want a fresh take",
    spotlightTagline: "Replies flow in live word by word — stop early or reroll a fresh angle anytime.",
    starterPrompt: "Give me a super punchy 4-bullet pitch for a midnight shawarma truck.",
  },
  {
    index: "06",
    title: "Clear, honest writing",
    copy: 'This bad boy can give you clean essays, sumaries, zine editorials (short articles/opinions) and research comparisons that skip the "Corporate throat clearing".',
    spotlightTagline: "Cuts fluffy filler straight out so the sharp, useful takeaway lands immediately.",
    starterPrompt: "Rewrite this corporate fluff into one blunt, human sentence: 'We are synergistically leveraging core competencies to optimize outcomes.'",
  },
];

const CAPABILITY_ICONS = [Sparkles, Code2, Globe, Layers, Zap, BookOpen];

interface FeatureSpotlightModalProps {
  openIndex: number | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
  onLaunchPrompt: (prompt: string) => void;
}

function ReasoningVisual({ replayKey }: { replayKey: string }) {
  const steps = [
    { num: "STEP 1", label: "Identify knowns: 2x + 6 = 18" },
    { num: "STEP 2", label: "Subtract 6 → 2x = 12" },
    { num: "STEP 3", label: "Divide by 2 → x = 6" },
  ];
  return (
    <div key={replayKey} className="w-full max-w-md mx-auto space-y-2.5">
      {steps.map((s, idx) => (
        <div
          key={s.num}
          className="bb-fs-step-in flex items-center gap-3 px-4 py-3 rounded-md"
          style={{
            backgroundColor: "#FFFBF2",
            color: "#242321",
            border: "2px solid #242321",
            boxShadow: "3px 3px 0 #242321",
            animationDelay: `${idx * 170}ms`,
          }}
        >
          <span
            className="font-mono-code text-[10px] font-black px-2 py-0.5 rounded-sm shrink-0"
            style={{ backgroundColor: "#F5CE42", color: "#242321", border: "1.5px solid #242321" }}
          >
            {s.num}
          </span>
          <span className="font-mono-code text-xs sm:text-sm font-bold truncate">{s.label}</span>
        </div>
      ))}
      <div className="pt-1 flex justify-end">
        <span
          className="bb-fs-stamp-pop inline-flex items-center gap-1.5 px-3 py-1 rounded-sm font-mono-code text-xs font-black uppercase tracking-wider"
          style={{
            backgroundColor: "#F5CE42",
            color: "#242321",
            border: "2.5px solid #242321",
            boxShadow: "3px 3px 0 #856B4F",
            animationDelay: "560ms",
          }}
        >
          <Check size={14} strokeWidth={3} aria-hidden="true" />
          <span>Verified ✓</span>
        </span>
      </div>
    </div>
  );
}

function CodeVisual({ replayKey }: { replayKey: string }) {
  return (
    <div
      key={replayKey}
      className="w-full max-w-md mx-auto rounded-md overflow-hidden"
      style={{
        backgroundColor: "#1f1d1a",
        border: "2.5px solid #242321",
        boxShadow: "4px 4px 0 #F5CE42",
      }}
    >
      <div
        className="px-3.5 py-2 flex items-center justify-between text-[11px] font-mono-code font-bold border-b"
        style={{ backgroundColor: "#2c2925", borderColor: "rgba(245,206,66,0.28)", color: "#F5CE42" }}
      >
        <span>fix-sum.ts</span>
        <span className="px-2 py-0.5 rounded-sm bg-[#F5CE42] text-[#242321] text-[10px] font-black">
          PATCHED
        </span>
      </div>
      <div className="p-4 font-mono-code text-xs sm:text-sm space-y-2 leading-relaxed">
        <p className="bb-fs-step-in text-[#c2b6a1]" style={{ animationDelay: "60ms" }}>
          <span className="text-[#856B4F] mr-2">1</span>function add(a: number, b: number) {"{"}
        </p>
        <p
          className="bb-fs-step-in relative px-2 py-0.5 rounded-sm line-through opacity-75"
          style={{
            backgroundColor: "rgba(200, 75, 42, 0.24)",
            color: "#ffb4a2",
            animationDelay: "220ms",
          }}
        >
          <span className="mr-2">−</span>return String(a) + b;
        </p>
        <p
          className="bb-fs-step-in px-2 py-0.5 rounded-sm font-bold flex items-center gap-1"
          style={{
            backgroundColor: "rgba(245, 206, 66, 0.22)",
            color: "#FFF3B0",
            border: "1px solid #F5CE42",
            animationDelay: "420ms",
          }}
        >
          <span className="mr-1 text-[#7ec495]">+</span>
          <span>return a + b;</span>
          <span
            className="inline-block w-2 h-4 ml-1 align-middle bb-fs-cursor"
            style={{ backgroundColor: "#F5CE42" }}
            aria-hidden="true"
          />
        </p>
        <p className="bb-fs-step-in text-[#c2b6a1]" style={{ animationDelay: "560ms" }}>
          <span className="text-[#856B4F] mr-2">4</span>{"}"}
        </p>
      </div>
    </div>
  );
}

function MultilingualVisual({ replayKey }: { replayKey: string }) {
  const pills = [
    { lang: "ENGLISH", text: "Keep it simple, bro.", bg: "#FFFBF2", rot: "-2deg", delay: "40ms" },
    { lang: "HINDI", text: "भाई, सीधा और साफ समझा!", bg: "#FFF3B0", rot: "2deg", delay: "210ms" },
    { lang: "HINGLISH", text: "Scene sorted hai, no stress.", bg: "#F5CE42", rot: "-1deg", delay: "380ms" },
  ];
  return (
    <div key={replayKey} className="w-full max-w-md mx-auto flex flex-col gap-3">
      {pills.map((p, idx) => (
        <div
          key={p.lang}
          className={`bb-fs-step-in flex ${idx === 1 ? "justify-end" : "justify-start"}`}
          style={{ animationDelay: p.delay }}
        >
          <div
            className="bb-fs-pill-bob px-4 py-2.5 rounded-md max-w-[90%]"
            style={
              {
                "--bb-pill-rot": p.rot,
                backgroundColor: p.bg,
                color: "#242321",
                border: "2.5px solid #242321",
                boxShadow: "3px 3px 0 #242321",
                animationDelay: `${idx * 250}ms`,
              } as React.CSSProperties
            }
          >
            <span className="block font-mono-code text-[10px] font-black uppercase tracking-widest text-[#856B4F]">
              {p.lang}
            </span>
            <span className="block text-sm sm:text-base font-extrabold leading-snug">
              {p.text}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HistoryVisual({ replayKey }: { replayKey: string }) {
  const cards = [
    {
      title: "Midnight Physics Notes",
      meta: "Yesterday · 12 msgs",
      bg: "#FFF3B0",
      tx: "rotate(-6deg) translate(-18px, 6px)",
      delay: "80ms",
    },
    {
      title: "React Debug Rescue",
      meta: "Mon · 8 msgs",
      bg: "#F4EBDD",
      tx: "rotate(5deg) translate(16px, -2px)",
      delay: "220ms",
    },
    {
      title: "Shawarma Pitch Deck",
      meta: "Saved just now · Synced",
      bg: "#F5CE42",
      tx: "rotate(-1deg) translate(0px, -10px)",
      delay: "360ms",
    },
  ];
  return (
    <div key={replayKey} className="w-full max-w-md mx-auto pt-4 pb-2 space-y-2 relative">
      <div className="relative h-[168px] flex items-center justify-center">
        {cards.map((c, idx) => (
          <div
            key={c.title}
            className="bb-fs-fan absolute w-[86%] max-w-[300px] px-4 py-3.5 rounded-md"
            style={
              {
                "--bb-fan-transform": c.tx,
                backgroundColor: c.bg,
                color: "#242321",
                border: "2.5px solid #242321",
                boxShadow: "4px 4px 0 #242321",
                zIndex: idx + 1,
                top: `${idx * 28 + 10}px`,
                animationDelay: c.delay,
              } as React.CSSProperties
            }
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-black truncate">{c.title}</span>
              {idx === 2 && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#242321] text-[#F5CE42] font-mono-code text-[10px] font-black shrink-0">
                  <Lock size={10} aria-hidden="true" />
                  <span>SAVED</span>
                </span>
              )}
            </div>
            <span className="block font-mono-code text-[11px] font-semibold text-[#554635] mt-0.5">
              {c.meta}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StreamingVisual({ replayKey }: { replayKey: string }) {
  const tokens = [
    "Fresh",
    "takes",
    "stream",
    "in",
    "live,",
    "word",
    "by",
    "word",
    "—",
    "stop",
    "early",
    "or",
    "reroll",
    "anytime.",
  ];
  return (
    <div
      key={replayKey}
      className="w-full max-w-md mx-auto rounded-md p-4 sm:p-5 space-y-3"
      style={{
        backgroundColor: "#FFFBF2",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: "4px 4px 0 #242321",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-black uppercase tracking-widest text-[#856B4F]">
          <Zap size={13} className="text-[#C84B2A]" aria-hidden="true" />
          <span>Live SSE Tokens</span>
        </span>
        <span
          className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase"
          style={{ backgroundColor: "#F5CE42", color: "#242321", border: "1.5px solid #242321" }}
        >
          FAST
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5 leading-snug">
        {tokens.map((tok, i) => (
          <span
            key={`${tok}-${i}`}
            className="bb-fs-token px-2 py-1 rounded-sm text-sm font-extrabold"
            style={{
              backgroundColor: i % 4 === 0 ? "#F5CE42" : "#F4EBDD",
              color: "#242321",
              border: "1.5px solid #242321",
              animationDelay: `${i * 75}ms`,
            }}
          >
            {tok}
          </span>
        ))}
        <span
          className="inline-block w-2.5 h-6 self-center rounded-[1px] bb-fs-cursor"
          style={{ backgroundColor: "#242321" }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function HonestWritingVisual({ replayKey }: { replayKey: string }) {
  return (
    <div key={replayKey} className="w-full max-w-md mx-auto space-y-3">
      <div
        className="p-4 rounded-md space-y-2.5"
        style={{
          backgroundColor: "#F4EBDD",
          color: "#554635",
          border: "2px dashed #856B4F",
        }}
      >
        <p className="relative text-xs sm:text-sm font-semibold leading-snug">
          <span>We are synergistically pivoting our core paradigms...</span>
          <span
            className="bb-fs-strike absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full"
            style={{ backgroundColor: "#242321", animationDelay: "120ms" }}
            aria-hidden="true"
          />
        </p>
        <p className="relative text-xs sm:text-sm font-semibold leading-snug">
          <span>Per my previous circle-back, let&apos;s touch base offline...</span>
          <span
            className="bb-fs-strike absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full"
            style={{ backgroundColor: "#242321", animationDelay: "340ms" }}
            aria-hidden="true"
          />
        </p>
      </div>

      <div
        className="bb-fs-stamp-pop p-4 rounded-md"
        style={{
          backgroundColor: "#F5CE42",
          color: "#242321",
          border: "2.5px solid #242321",
          boxShadow: "4px 4px 0 #242321",
          animationDelay: "580ms",
        }}
      >
        <span className="block font-mono-code text-[10px] font-black uppercase tracking-widest mb-1">
          No Fluff Version
        </span>
        <p className="text-base sm:text-lg font-black leading-snug">
          Here&apos;s the real answer in one crisp sentence.
        </p>
      </div>
    </div>
  );
}

function renderVisualForIndex(index: number, replayKey: string) {
  switch (index) {
    case 0:
      return <ReasoningVisual replayKey={replayKey} />;
    case 1:
      return <CodeVisual replayKey={replayKey} />;
    case 2:
      return <MultilingualVisual replayKey={replayKey} />;
    case 3:
      return <HistoryVisual replayKey={replayKey} />;
    case 4:
      return <StreamingVisual replayKey={replayKey} />;
    default:
      return <HonestWritingVisual replayKey={replayKey} />;
  }
}

export function FeatureSpotlightModal({
  openIndex,
  onClose,
  onSelectIndex,
  onLaunchPrompt,
}: FeatureSpotlightModalProps) {
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [swooshKey, setSwooshKey] = useState(0);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const total = CAPABILITY_SPOTLIGHT_DATA.length;
  const isOpen = openIndex !== null && openIndex >= 0 && openIndex < total;

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (openIndex === null) return;
      const clamped = Math.max(0, Math.min(total - 1, nextIdx));
      if (clamped === openIndex) return;
      setDirection(clamped > openIndex ? "next" : "prev");
      setSwooshKey((k) => k + 1);
      triggerHaptic(8);
      onSelectIndex(clamped);
    },
    [onSelectIndex, openIndex, total]
  );

  const handlePrev = useCallback(() => {
    if (openIndex === null) return;
    if (openIndex > 0) goToIndex(openIndex - 1);
  }, [goToIndex, openIndex]);

  const handleNext = useCallback(() => {
    if (openIndex === null) return;
    if (openIndex < total - 1) {
      goToIndex(openIndex + 1);
    } else {
      triggerHaptic(12);
      const last = CAPABILITY_SPOTLIGHT_DATA[openIndex];
      onClose();
      onLaunchPrompt(last.starterPrompt);
    }
  }, [goToIndex, onClose, onLaunchPrompt, openIndex, total]);

  // Body scroll lock while open
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Keyboard ArrowLeft / ArrowRight / Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (openIndex !== null && openIndex < total - 1) goToIndex(openIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (openIndex !== null && openIndex > 0) goToIndex(openIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToIndex, isOpen, onClose, openIndex, total]);

  if (!isOpen || openIndex === null || typeof document === "undefined") return null;

  const item = CAPABILITY_SPOTLIGHT_DATA[openIndex];
  const Icon = CAPABILITY_ICONS[openIndex] || Sparkles;
  const isLast = openIndex === total - 1;
  const replayKey = `${openIndex}-${swooshKey}`;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    if (dx < 0 && openIndex < total - 1) {
      goToIndex(openIndex + 1);
    } else if (dx > 0 && openIndex > 0) {
      goToIndex(openIndex - 1);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-feature-spotlight-title"
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] overflow-hidden"
      style={{ backgroundColor: "rgba(28, 27, 25, 0.88)" }}
    >
      {/* Backdrop click closes */}
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Main Spotlight Card */}
      <div
        className="relative z-10 w-full max-w-2xl max-h-[92dvh] rounded-md overflow-hidden flex flex-col bb-modal-enter"
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "8px 8px 0 #F5CE42",
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        {/* Snappy Yellow Swoosh Transition Overlay */}
        {swooshKey > 0 && (
          <div
            key={`swoosh-${swooshKey}`}
            className="pointer-events-none absolute inset-y-0 left-0 w-2/3 z-30 bb-fs-swoosh"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(245,206,66,0.75) 50%, transparent 100%)",
            }}
            aria-hidden="true"
          />
        )}

        {/* Header Bar */}
        <div
          className="shrink-0 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b-2"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="px-2.5 py-1 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest shrink-0"
              style={{
                backgroundColor: "#242321",
                color: "#F5CE42",
              }}
            >
              {item.index} / 0{total} · CAPABILITY
            </span>
            <ThinkingSticker
              size={34}
              bob={isLast}
              tilt={isLast ? "right" : "left"}
              className="shrink-0 hidden sm:inline-block"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close feature spotlight"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded cursor-pointer transition-transform active:scale-95 shrink-0"
            style={{
              backgroundColor: "#FFFBF2",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            <X size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Spotlight Body */}
        <div
          key={`body-${replayKey}`}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-8 py-5 sm:py-7 space-y-5 bb-scroll ${
            direction === "next" ? "bb-fs-slide-next" : "bb-fs-slide-prev"
          }`}
        >
          {/* High-readability Title & Copy */}
          <div className="flex items-start gap-3.5">
            <div
              className="w-11 h-11 rounded-md flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2.5px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
              aria-hidden="true"
            >
              <Icon size={22} strokeWidth={2.4} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <h2
                id="bb-feature-spotlight-title"
                className="font-display text-2xl sm:text-4xl font-black tracking-tight leading-[1.08] text-balance"
                style={{ color: "#242321" }}
              >
                {item.title}
              </h2>
              <p className="text-sm sm:text-base font-bold leading-relaxed text-[#554635]">
                {item.spotlightTagline}
              </p>
            </div>
          </div>

          {/* Dedicated Bespoke Animation Stage */}
          <div
            className="rounded-md p-4 sm:p-6 min-h-[205px] flex items-center justify-center"
            style={{
              backgroundColor: "#F4EBDD",
              border: "2px dashed #856B4F",
            }}
          >
            {renderVisualForIndex(openIndex, replayKey)}
          </div>

          {/* Original Card Zine Copy preserved verbatim */}
          <div
            className="px-4 py-3 rounded border-l-4 text-sm sm:text-base leading-relaxed"
            style={{
              backgroundColor: "#FFF3B0",
              borderColor: "#242321",
              color: "#242321",
            }}
          >
            {item.copy}
          </div>

          {/* Finish slide cheeky mascot note */}
          {isLast && (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-md border-2 border-[#242321] bg-[#FFFBF2]">
              <ThinkingSticker size={44} bob tilt="right" className="shrink-0" />
              <p className="font-mono-code text-xs sm:text-sm font-black text-[#242321]">
                That&apos;s all 6 — go break something in Chat!
              </p>
            </div>
          )}

          {/* One-Tap Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onClose();
                onLaunchPrompt(item.starterPrompt);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2.5px solid #242321",
                boxShadow: "3px 3px 0 #242321",
              }}
            >
              <MessageSquare size={16} aria-hidden="true" />
              <span>Try This in Chat</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <span className="hidden sm:inline font-mono-code text-[11px] font-bold text-[#856B4F]">
              Swipe, drag, or use ← / → keys
            </span>
          </div>
        </div>

        {/* Tactile Bottom Navigation & Progress Stamp Rail */}
        <div
          className="shrink-0 px-4 sm:px-6 py-3.5 border-t-2 space-y-3"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          {/* Clickable Progress Stamp Rail */}
          <div
            className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap"
            role="tablist"
            aria-label="Jump to capability feature"
          >
            {CAPABILITY_SPOTLIGHT_DATA.map((cap, idx) => {
              const active = idx === openIndex;
              return (
                <button
                  key={`rail-${cap.index}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`View feature ${cap.index}: ${cap.title}`}
                  onClick={() => goToIndex(idx)}
                  className="min-w-[40px] sm:min-w-[44px] min-h-[36px] px-2 rounded-sm font-mono-code text-xs font-black cursor-pointer transition-transform active:scale-95"
                  style={
                    active
                      ? {
                          backgroundColor: "#F5CE42",
                          color: "#242321",
                          border: "2px solid #242321",
                          boxShadow: "2px 2px 0 #242321",
                        }
                      : {
                          backgroundColor: "#FFFBF2",
                          color: "#856B4F",
                          border: "1.5px solid #856B4F",
                        }
                  }
                >
                  {cap.index}
                </button>
              );
            })}
          </div>

          {/* Thumb-friendly Prev / Next */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={openIndex === 0}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded font-extrabold text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="flex-[1.35] inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: "#242321",
                color: "#F5CE42",
                border: "2px solid #242321",
                boxShadow: "3px 3px 0 #856B4F",
              }}
            >
              <span>{isLast ? "Open in Chat" : "Next Feature"}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

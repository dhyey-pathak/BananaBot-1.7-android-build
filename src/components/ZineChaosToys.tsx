import React, { useEffect, useState } from "react";
import { AlertTriangle, Award, Flame, MessageSquare, Shuffle, Sparkles } from "lucide-react";
import {
  BADGE_UNLOCKED_EVENT_NAME,
  ZINE_BADGES,
  emitComboAction,
  emitPeekDoodle,
  loadZineStats,
  recordZineStat,
  unlockZineBadge,
  type ZineStats,
} from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { ThinkingSticker } from "./ThinkingSticker";
import type { PageId } from "../types";

const FORBIDDEN_REACTIONS = [
  "Bro... I literally wrote DO NOT PRESS and you clicked instantly.",
  "Prophecy: your next bug will be a single missing comma.",
  "Certified rebel energy! Here's a virtual banana peel.",
  "Nothing exploded. Wait — check your posture though.",
  "Okay fine, you win curiosity points. Drink some water!",
];

const SHOWER_THOUGHTS = [
  "Your stomach thinks all potatoes are mashed.",
  "Every bug you fix today is future-you writing a thank-you note.",
  "Sleep is just clearing your brain's RAM cache.",
  "The word 'short' is longer than the word 'long'.",
  "Ctrl+Z is the closest thing humans have to time travel.",
];

const FORTUNES = [
  "Today's code compiles on the second try — and that's practically magic.",
  "A weird snack combo will unlock a genius idea tonight.",
  "Skip perfectionism for 20 minutes and ship the fun version.",
  "Someone is going to laugh hard at something you send today.",
  "Your phone charger is right where you forgot to look.",
];

const MASHUP_A = ["Medieval", "Cyberpunk", "Sleep-deprived", "Tiny", "Overly dramatic", "Caffeinated"];
const MASHUP_B = ["banana farmer", "React hook", "pigeon CEO", "calculator", "study playlist", "time traveler"];
const MASHUP_C = ["explaining recursion", "ordering shawarma", "surviving finals week", "pitching a startup", "fixing CSS centering"];

interface ZineChaosToysProps {
  onLaunchPrompt: (prompt: string) => void;
  onNavigate?: (page: PageId) => void;
  compact?: boolean;
}

export function ZineChaosToys({ onLaunchPrompt, onNavigate, compact = false }: ZineChaosToysProps) {
  const [forbiddenIdx, setForbiddenIdx] = useState<number | null>(null);
  const [thoughtIdx, setThoughtIdx] = useState(0);
  const [fortuneIdx, setFortuneIdx] = useState<number | null>(null);
  const [mashup, setMashup] = useState<string>(
    "Sleep-deprived pigeon CEO explaining recursion"
  );
  const [stats, setStats] = useState<ZineStats>(loadZineStats);

  useEffect(() => {
    const refresh = () => setStats(loadZineStats());
    window.addEventListener(BADGE_UNLOCKED_EVENT_NAME, refresh);
    return () => window.removeEventListener(BADGE_UNLOCKED_EVENT_NAME, refresh);
  }, []);

  const handlePressForbidden = () => {
    triggerHaptic(12);
    emitComboAction("Rebel!");
    emitPeekDoodle();
    setForbiddenIdx((prev) =>
      prev === null ? 0 : (prev + 1) % FORBIDDEN_REACTIONS.length
    );
    unlockZineBadge("do_not_press");
    unlockZineBadge("suspiciously_thoughtful");
    setStats(recordZineStat("totalActions", 1));
  };

  const handlePeelFortune = () => {
    triggerHaptic(10);
    emitComboAction("Fortune!");
    setFortuneIdx((prev) => (prev === null ? Math.floor(Math.random() * FORTUNES.length) : (prev + 1) % FORTUNES.length));
    setStats(recordZineStat("fortunesPeeled", 1));
  };

  const handleRollMashup = () => {
    triggerHaptic(8);
    emitComboAction("Mashup!");
    const a = MASHUP_A[Math.floor(Math.random() * MASHUP_A.length)];
    const b = MASHUP_B[Math.floor(Math.random() * MASHUP_B.length)];
    const c = MASHUP_C[Math.floor(Math.random() * MASHUP_C.length)];
    setMashup(`${a} ${b} ${c}`);
  };

  const currentThought = SHOWER_THOUGHTS[thoughtIdx];

  return (
    <div className={`grid grid-cols-1 ${compact ? "md:grid-cols-2" : "md:grid-cols-3"} gap-4`}>
      {/* Do Not Press This Peel */}
      <div
        className="rounded-md p-4 flex flex-col justify-between gap-3 bb-yellow-hover-glow"
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "2.5px solid #242321",
          boxShadow: "4px 4px 0 #242321",
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase bg-[#FCE8E3] text-[#9B2C16] border border-[#242321]">
              <AlertTriangle size={11} aria-hidden="true" /> Forbidden Toy
            </span>
            <ThinkingSticker size={56} bob={forbiddenIdx !== null} tilt="right" />
          </div>
          <p className="font-display text-lg font-black leading-tight">
            Do Not Press This Peel
          </p>
          <p className="text-xs leading-relaxed text-[#554635]">
            {forbiddenIdx !== null
              ? FORBIDDEN_REACTIONS[forbiddenIdx]
              : "Seriously, leave this button alone. Absolutely nothing helpful happens."}
          </p>
        </div>
        <div className="space-y-2">
          <button
            type="button"
            onClick={handlePressForbidden}
            className="bb-magnetic w-full min-h-[42px] px-3 py-2 rounded border-2 border-[#242321] text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97]"
            style={{
              backgroundColor: forbiddenIdx === null ? "#C84B2A" : "#F5CE42",
              color: forbiddenIdx === null ? "#FFFBF2" : "#242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            {forbiddenIdx === null ? "Do Not Press" : "Press Again Anyway"}
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onNavigate("do-not-click");
              }}
              className="w-full text-[11px] font-bold underline underline-offset-4 text-left cursor-pointer text-[#856B4F] hover:text-[#242321]"
            >
              Open the full Do Not Click page →
            </button>
          )}
        </div>
      </div>

      {/* Shower Thought / Hot Take */}
      <div
        className="rounded-md p-4 flex flex-col justify-between gap-3 bb-yellow-hover-glow"
        style={{
          backgroundColor: "#F4EBDD",
          color: "#242321",
          border: "2.5px solid #242321",
          boxShadow: "4px 4px 0 #F5CE42",
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase bg-[#F5CE42] border border-[#242321]">
              Shower Thought
            </span>
            <button
              type="button"
              onClick={() => setThoughtIdx((i) => (i + 1) % SHOWER_THOUGHTS.length)}
              className="font-mono-code text-[10px] font-bold underline cursor-pointer text-[#856B4F]"
            >
              Next →
            </button>
          </div>
          <p className="font-display text-lg font-bold leading-snug">
            &ldquo;{currentThought}&rdquo;
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onLaunchPrompt(`Let's debate this shower thought like two passionate nerds: "${currentThought}"`);
          }}
          className="bb-magnetic w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded border-2 border-[#242321] bg-[#FFFBF2] text-xs font-extrabold cursor-pointer active:scale-[0.97]"
        >
          <MessageSquare size={13} aria-hidden="true" />
          <span>Debate in Chat</span>
        </button>
      </div>

      {/* Peel a Fortune + Word Mashup */}
      <div
        className="rounded-md p-4 flex flex-col justify-between gap-3 bb-yellow-hover-glow"
        style={{
          backgroundColor: "#FFF3B0",
          color: "#242321",
          border: "2.5px solid #242321",
          boxShadow: "4px 4px 0 #242321",
        }}
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase bg-[#242321] text-[#F5CE42]">
            <Sparkles size={11} aria-hidden="true" /> Fortune &amp; Mashup
          </span>
          <p className="text-xs font-bold leading-relaxed">
            {fortuneIdx !== null
              ? `Fortune: ${FORTUNES[fortuneIdx]}`
              : "Crack open a zine fortune slip or spin a random mashup prompt."}
          </p>
          <p className="text-[11px] font-mono-code text-[#554635] bg-[#FFFBF2] border border-[#242321]/30 rounded px-2 py-1">
            Mashup: {mashup}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handlePeelFortune}
            className="min-h-[40px] px-2.5 rounded border-2 border-[#242321] bg-[#FFFBF2] text-[11px] font-extrabold cursor-pointer active:scale-[0.97]"
          >
            Peel Fortune
          </button>
          <button
            type="button"
            onClick={handleRollMashup}
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 rounded border-2 border-[#242321] bg-[#F5CE42] text-[11px] font-extrabold cursor-pointer active:scale-[0.97]"
          >
            <Shuffle size={12} aria-hidden="true" />
            <span>Spin</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => onLaunchPrompt(`Write a funny, punchy story starring: ${mashup}.`)}
          className="text-[11px] font-bold underline underline-offset-4 text-left cursor-pointer text-[#242321]"
        >
          Prompt Chat with this mashup →
        </button>
      </div>

      {/* Mini-Recap, Daily Streak & Badges Shelf */}
      <div
        className={`${compact ? "md:col-span-2" : "md:col-span-3"} rounded-md p-4 space-y-3`}
        style={{
          backgroundColor: "var(--bb-surface)",
          color: "var(--bb-ink)",
          border: "2px solid var(--bb-border-strong)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Award size={16} style={{ color: "var(--bb-accent)" }} aria-hidden="true" />
            <span className="font-mono-code text-xs font-black uppercase tracking-wider">
              Local Zine Badges ({stats.badges.length}/{ZINE_BADGES.length})
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono-code text-[11px] font-bold">
            <span className="inline-flex items-center gap-1" style={{ color: "var(--bb-gold)" }}>
              <Flame size={13} aria-hidden="true" />
              {stats.streakCount}d streak
            </span>
            <span className="opacity-75">
              {stats.chillViewed} chill · {stats.quizWins} quiz wins · {stats.chatsShredded} shredded
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {ZINE_BADGES.map((b) => {
            const unlocked = stats.badges.includes(b.id);
            return (
              <span
                key={b.id}
                title={`${b.label}: ${b.desc}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-[11px] font-bold border"
                style={{
                  backgroundColor: unlocked ? "#F5CE42" : "var(--bb-bg-alt)",
                  color: unlocked ? "#242321" : "var(--bb-ink-subtle)",
                  borderColor: unlocked ? "#242321" : "var(--bb-border)",
                  opacity: unlocked ? 1 : 0.6,
                }}
              >
                <span aria-hidden="true">{unlocked ? b.emoji : "🔒"}</span>
                <span>{b.label}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

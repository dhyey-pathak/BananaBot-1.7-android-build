import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import {
  OPEN_POP_QUIZ_EVENT_NAME,
  emitComboAction,
  isReducedMotionActive,
  recordZineStat,
  unlockZineBadge,
} from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { playSfx } from "../utils/sfxEngine";
import { ThinkingSticker } from "./ThinkingSticker";

interface PopQuestion {
  id: string;
  prompt: string;
  options: Array<{ key: "A" | "B" | "C" | "D"; label: string }>;
  correct: "A" | "B" | "C" | "D";
  winLine: string;
  missLine: string;
}

const POP_QUESTIONS: PopQuestion[] = [
  {
    id: "q-snack",
    prompt: "Emergency! What belongs inside a late-night BananaBot milkshake?",
    options: [
      { key: "A", label: "M142 High Mobility Artillery Rocket System" },
      { key: "B", label: "Frozen bananas & milk" },
      { key: "C", label: "Liquid-Cooled Multi-Socket Server Motherboard VRM" },
      { key: "D", label: "Three unclosed curly braces" },
    ],
    correct: "B",
    winLine: "Certified chef energy! Zero artillery was blended today.",
    missLine: "Bold flavor choice… our blender just filed a bug report!",
  },
  {
    id: "q-code",
    prompt: "Your app works locally but explodes in prod. What's the classic culprit?",
    options: [
      { key: "A", label: "Orbital Kinetic Bombardment Railgun Platform" },
      { key: "B", label: "Autonomous Stealth Interceptor Drone Swarm" },
      { key: "C", label: "A missing env variable or typo" },
      { key: "D", label: "A haunted banana peel in node_modules" },
    ],
    correct: "C",
    winLine: "10/10 debugger instincts. Check .env and breathe!",
    missLine: "Funny answer, but sadly prod usually just hates one missing env key.",
  },
  {
    id: "q-yellow",
    prompt: "Which color objectively makes zine UI buttons 147% cooler?",
    options: [
      { key: "A", label: "Banana Yellow (#F5CE42)" },
      { key: "B", label: "Super-Heavy Siege Howitzer Crawler Division" },
      { key: "C", label: "Optical Fiber Transceiver Retimer Signal Bridge" },
      { key: "D", label: "Sad invisible beige #fefefe" },
    ],
    correct: "A",
    winLine: "Pure visual science. Respect the #F5CE42!",
    missLine: "Close, if by close you mean terrifying the design system!",
  },
  {
    id: "q-robot",
    prompt: "A clumsy robot steps on a ripe banana peel. Predict its next action:",
    options: [
      { key: "A", label: "PCI Express Gen 5 x16 Copper Interconnect Bus" },
      { key: "B", label: "Heavy Armored Infantry Assault Walker Mark IV" },
      { key: "C", label: "Calmly refactoring CSS grid into tables" },
      { key: "D", label: "Legendary cartoon slip" },
    ],
    correct: "D",
    winLine: "Physics stays undefeated! Cue the slide whistle.",
    missLine: "That robot definitely still went airborne anyway!",
  },
  {
    id: "q-study",
    prompt: "It's 1:30 AM and your exam is at 9 AM. What should you actually open?",
    options: [
      { key: "A", label: "Solid-State NVMe RAID Controller Cache Array" },
      { key: "B", label: "Quick bullet notes, then sleep" },
      { key: "C", label: "A 6-hour video about medieval spoons" },
      { key: "D", label: "Brand new side project repo v0.0.1" },
    ],
    correct: "B",
    winLine: "Big brain move. Rest actually helps your memory compile!",
    missLine: "Classic trap… we both know medieval spoons are tempting though.",
  },
  // --- 20 New Zine Pop Quiz Variations ---
  {
    id: "q-reply-all",
    prompt: 'You accidentally hit "Reply All" on a cringe message. What\'s the pro move?',
    options: [
      { key: "A", label: "Throw your phone in the microwave" },
      { key: "B", label: "Move to Antarctica and become a penguin" },
      { key: "C", label: "Own it with a single banana emoji" },
      { key: "D", label: "Fake your own Wi-Fi outage forever" },
    ],
    correct: "C",
    winLine: "Maximum aura recovery. A single 🍌 establishes dominance.",
    missLine: "Bold escape plan, though penguins don't even appreciate good cringe.",
  },
  {
    id: "q-penguins-knees",
    prompt: 'It\'s 2:14 AM and your brain suddenly asks: "Do penguins have knees?" What do you do?',
    options: [
      { key: "A", label: "Ask BananaBot immediately" },
      { key: "B", label: "Go to sleep like a normal human (impossible)" },
      { key: "C", label: "Call your math teacher" },
      { key: "D", label: "Stare at the ceiling fan until sunrise" },
    ],
    correct: "A",
    winLine: "Correct! Fun fact: they DO have knees, just hidden under floof.",
    missLine: "Your math teacher definitely didn't sign up for 2 AM penguin lore.",
  },
  {
    id: "q-deadline-fuel",
    prompt: "What is the scientifically proven fuel of a student finishing an assignment 10 minutes before the deadline?",
    options: [
      { key: "A", label: "Calm meditation" },
      { key: "B", label: "Panic + 3 sips of warm water" },
      { key: "C", label: "A well-balanced breakfast" },
      { key: "D", label: "Pure cosmic luck" },
    ],
    correct: "B",
    winLine: "Peer-reviewed by every student ever at 11:50 PM!",
    missLine: "Zero mortals have ever finished a rush essay with calm meditation.",
  },
  {
    id: "q-red-button",
    prompt: 'You see a big red button labeled "DO NOT CLICK". Who are you?',
    options: [
      { key: "A", label: "A responsible citizen" },
      { key: "B", label: "Already clicking it 3 times" },
      { key: "C", label: "Reading the Terms & Conditions first" },
      { key: "D", label: "Asking the button how its day went" },
    ],
    correct: "B",
    winLine: "True BananaBot energy. You already heard the orphanage scream, didn't you?",
    missLine: "Nice try pretending to have impulse control on THIS site.",
  },
  {
    id: "q-group-silence",
    prompt: "If a group chat goes dead silent right after you send a joke, what just happened?",
    options: [
      { key: "A", label: "Everyone is crying laughing" },
      { key: "B", label: "You just got mentally muted for 48 hours" },
      { key: "C", label: "Their phones ran out of battery simultaneously" },
      { key: "D", label: "The Wi-Fi server exploded" },
    ],
    correct: "B",
    winLine: "Emotional damage acknowledged. Time to drop a distraction meme!",
    missLine: "Strong cope! We've all prayed it was a synchronized phone outage.",
  },
  {
    id: "q-browser-tabs",
    prompt: 'How many open browser tabs is considered "emotionally unstable"?',
    options: [
      { key: "A", label: "3 tabs" },
      { key: "B", label: "12 tabs" },
      { key: "C", label: "47 tabs where 2 are playing audio and you can't find which" },
      { key: "D", label: "Whatever tab shows the calculator" },
    ],
    correct: "C",
    winLine: "Your laptop fan just sounded like a jet engine agreeing with you.",
    missLine: "Sweet summer child… 12 tabs is basically a fresh install.",
  },
  {
    id: "q-five-minutes",
    prompt: 'What does "just 5 more minutes of scrolling" legally translate to?',
    options: [
      { key: "A", label: "5 literal minutes" },
      { key: "B", label: "1 hour and 42 minutes" },
      { key: "C", label: "You wake up in 2029" },
      { key: "D", label: "Learning how to make concrete in the jungle" },
    ],
    correct: "B",
    winLine: "Time dilation is real and algorithms hold the stopwatch.",
    missLine: "Honestly concrete tutorials DO hit weird at 3 AM, fair guess.",
  },
  {
    id: "q-first-try",
    prompt: "Your code works on the first try. What should you do?",
    options: [
      { key: "A", label: "Celebrate loudly" },
      { key: "B", label: "Be deeply suspicious and check for ghosts" },
      { key: "C", label: "Print it and frame it on the wall" },
      { key: "D", label: "Delete one semicolon just to feel something" },
    ],
    correct: "B",
    winLine: "Senior dev instinct unlocked! You're probably editing the wrong file.",
    missLine: "Careful—celebrating early wakes up the hidden prod bug immediately.",
  },
  {
    id: "q-mythical-charger",
    prompt: "Which mythical creature is rarer than a unicorn?",
    options: [
      { key: "A", label: "A dragon" },
      { key: "B", label: "A friend who returns your charger" },
      { key: "C", label: "A calm Monday morning" },
      { key: "D", label: "A pencil you didn't lose in 2 days" },
    ],
    correct: "B",
    winLine: "That charger has legally changed citizenships three times by now.",
    missLine: "Dragons are believable. Returned chargers? Pure fantasy.",
  },
  {
    id: "q-omw-bed",
    prompt: 'You say "On my way!" while still in bed. How far away are you?',
    options: [
      { key: "A", label: "2 minutes" },
      { key: "B", label: "15 minutes" },
      { key: "C", label: "Emotionally in another zip code" },
      { key: "D", label: "Haven't even found my left sock" },
    ],
    correct: "D",
    winLine: "The left sock dimension remains undefeated.",
    missLine: "2 minutes?! Respectfully, the blanket still has full custody of you.",
  },
  {
    id: "q-opposite-monkey",
    prompt: 'What is the official opposite of "Monkey Terms"?',
    options: [
      { key: "A", label: 'Corporate email jargon ("Per my last email...")' },
      { key: "B", label: "Banana Terms" },
      { key: "C", label: "Whispering loudly" },
      { key: "D", label: "Caveman grunts" },
    ],
    correct: "A",
    winLine: "Zero throat-clearing detected! May we never 'circle back' again.",
    missLine: "Close, but nothing freezes a room quite like 'Per my last email...'",
  },
  {
    id: "q-forget-room",
    prompt: "When you walk into a room and instantly forget why you went in, what happened?",
    options: [
      { key: "A", label: "Someone canceled your action in the Sims" },
      { key: "B", label: "Gravity glitched" },
      { key: "C", label: "The room ate your thoughts" },
      { key: "D", label: "You unlocked a secret side quest" },
    ],
    correct: "A",
    winLine: "The invisible cursor clicked X right at the doorway!",
    missLine: "Honestly the doorway tax claims another innocent memory every day.",
  },
  {
    id: "q-mcq-strategy",
    prompt: "Best strategy when you don't know the answer to a multiple-choice question?",
    options: [
      { key: "A", label: "Pick C and pray to the universe" },
      { key: "B", label: "Invent option E in the margins" },
      { key: "C", label: "Draw a tiny banana next to it" },
      { key: "D", label: "Stare at the smartest kid's aura" },
    ],
    correct: "A",
    winLine: "Statistically questionable, spiritually rock solid.",
    missLine: "Inventing option E shows guts, though the grader might disagree.",
  },
  {
    id: "q-delete-chat",
    prompt: "What happens if you delete a chat thread on BananaBot?",
    options: [
      { key: "A", label: "It quietly disappears" },
      { key: "B", label: "BananaBot interrogates you about the evidence" },
      { key: "C", label: "Your toaster judges you" },
      { key: "D", label: "Nothing, chats are eternal" },
    ],
    correct: "B",
    winLine: "You've met the detective sticker! Nothing leaves without a confession.",
    missLine: "Oh it definitely does NOT go quietly around here…",
  },
  {
    id: "q-teen-fear",
    prompt: "Which sound strikes the most fear into a teenager's soul?",
    options: [
      { key: "A", label: "Thunder" },
      { key: "B", label: '"We need to talk" + full name' },
      { key: "C", label: "Low battery at 2%" },
      { key: "D", label: "A sneeze in a silent exam hall" },
    ],
    correct: "B",
    winLine: "Instant boss music! Suddenly you're reviewing every decision since 2019.",
    missLine: "Scary, yes, but the middle name combo is instant heart-rate 180 BPM.",
  },
  {
    id: "q-president",
    prompt: "If BananaBot became president, what would its first law be?",
    options: [
      { key: "A", label: "Free Wi-Fi and mandatory nap breaks" },
      { key: "B", label: "Ban Mondays forever" },
      { key: "C", label: "Everyone must use comic sans" },
      { key: "D", label: "Taxes paid in memes" },
    ],
    correct: "A",
    winLine: "A landslide 100% victory! Nap pods deployed nationwide.",
    missLine: "Solid campaign promise, just slightly behind mandatory naps.",
  },
  {
    id: "q-terms-checkbox",
    prompt: 'What is the real purpose of the "Terms & Conditions" checkbox?',
    options: [
      { key: "A", label: "Legal protection" },
      { key: "B", label: "World's fastest speedrun click" },
      { key: "C", label: "Reading practice" },
      { key: "D", label: "Summoning a lawyer" },
    ],
    correct: "B",
    winLine: "Any% Glitched World Record: 0.18 seconds without blinking.",
    missLine: "Nobody on Earth has ever read past paragraph 2 voluntarily.",
  },
  {
    id: "q-trust-me-bro",
    prompt: 'Your friend says "trust me bro" before giving life advice. What\'s the accuracy rate?',
    options: [
      { key: "A", label: "100% peer-reviewed" },
      { key: "B", label: "50% genius, 50% jail time" },
      { key: "C", label: "0% but 100% entertaining" },
      { key: "D", label: "Depends on what they ate" },
    ],
    correct: "B",
    winLine: "Flip a coin—either a billion-dollar idea or a legendary story.",
    missLine: "Respect the optimism, still maybe keep a lawyer on speed dial.",
  },
  {
    id: "q-what-is-zine",
    prompt: "What is a Zine, in BananaBot's humble opinion?",
    options: [
      { key: "A", label: "A boring textbook" },
      { key: "B", label: "A scrappy DIY pocket magazine with zero corporate stiffness" },
      { key: "C", label: "A fancy French cheese" },
      { key: "D", label: "A secret government file" },
    ],
    correct: "B",
    winLine: "Stapled with love, tape, and suspiciously high yellow highlighter levels!",
    missLine: "Mmm, French cheese sounds great, but you're literally standing inside a Zine!",
  },
  {
    id: "q-call-china",
    prompt: 'Who is most likely to trigger the "Do Not Click" button twice AND call China?',
    options: [
      { key: "A", label: "A monk" },
      { key: "B", label: "Literally you right now" },
      { key: "C", label: "A very polite toaster" },
      { key: "D", label: "Someone who reads manuals" },
    ],
    correct: "B",
    winLine: "Baddie Bad Boy energy confirmed! Your phone linging right now.",
    missLine: "Don't look around—the mirror already snitched on you.",
  },
];

const QUIZ_QUEUE_STORAGE_KEY = "bananabot_pop_quiz_queue_v1";
const QUIZ_SEEN_STORAGE_KEY = "bananabot_pop_quiz_seen_v1";
const QUIZ_LAST_STORAGE_KEY = "bananabot_pop_quiz_last_v1";

// In-memory mirror in case sessionStorage is unavailable (e.g. strict iframe contexts)
let memoryQueue: string[] = [];
let memorySeen: string[] = [];
let memoryLastId: string | null = null;

const VALID_QUIZ_IDS = new Set(POP_QUESTIONS.map((q) => q.id));

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function readStoredIdList(key: string, fallback: string[]): string[] {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [...fallback];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...fallback];
    return parsed.filter((id): id is string => typeof id === "string" && VALID_QUIZ_IDS.has(id));
  } catch {
    return [...fallback];
  }
}

function writeStoredIdList(key: string, ids: string[]): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Ignore storage errors and rely on in-memory mirror
  }
}

function readLastQuizId(): string | null {
  try {
    const raw = window.sessionStorage.getItem(QUIZ_LAST_STORAGE_KEY);
    if (raw && VALID_QUIZ_IDS.has(raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return memoryLastId;
}

function writeLastQuizId(id: string): void {
  memoryLastId = id;
  try {
    window.sessionStorage.setItem(QUIZ_LAST_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

function drawNextQuizState(currentId: string | null): { index: number; deckPos: number } {
  const lastId = currentId ?? readLastQuizId();
  let queue = readStoredIdList(QUIZ_QUEUE_STORAGE_KEY, memoryQueue);
  let seen = readStoredIdList(QUIZ_SEEN_STORAGE_KEY, memorySeen);

  // Deduplicate seen against valid IDs
  const seenSet = new Set(seen);
  // Keep queue strictly limited to valid unseen IDs
  queue = queue.filter((id, idx) => !seenSet.has(id) && queue.indexOf(id) === idx);

  if (queue.length === 0) {
    // Check if there are any unseen IDs left not yet queued
    const remaining = POP_QUESTIONS.map((q) => q.id).filter((id) => !seenSet.has(id));
    if (remaining.length > 0) {
      queue = shuffleIds(remaining);
    } else {
      // Full cycle completed! Reset seen set and reshuffle all questions
      seen = [];
      seenSet.clear();
      queue = shuffleIds(POP_QUESTIONS.map((q) => q.id));
    }
    // Avoid repeating the immediately previous question across a cycle boundary
    if (queue.length > 1 && lastId && queue[0] === lastId) {
      const swapIdx = 1 + Math.floor(Math.random() * (queue.length - 1));
      [queue[0], queue[swapIdx]] = [queue[swapIdx], queue[0]];
    }
  } else if (queue.length > 1 && lastId && queue[0] === lastId) {
    const swapIdx = 1 + Math.floor(Math.random() * (queue.length - 1));
    [queue[0], queue[swapIdx]] = [queue[swapIdx], queue[0]];
  }

  const nextId = queue.shift() ?? POP_QUESTIONS[0].id;
  if (!seenSet.has(nextId)) {
    seen.push(nextId);
  }

  memoryQueue = [...queue];
  memorySeen = [...seen];
  writeStoredIdList(QUIZ_QUEUE_STORAGE_KEY, queue);
  writeStoredIdList(QUIZ_SEEN_STORAGE_KEY, seen);
  writeLastQuizId(nextId);

  const index = Math.max(
    0,
    POP_QUESTIONS.findIndex((q) => q.id === nextId)
  );
  return { index, deckPos: seen.length };
}

const AUTO_ROUTE_TRIGGER_COUNT = 4;
const AUTO_COOLDOWN_MS = 180_000;

interface SurprisePopQuizProps {
  enabled: boolean;
  routeKey: string;
  introOpen: boolean;
}

export function SurprisePopQuiz({
  enabled,
  routeKey,
  introOpen,
}: SurprisePopQuizProps) {
  const [open, setOpen] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [deckPos, setDeckPos] = useState(1);
  const [picked, setPicked] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [burst, setBurst] = useState(false);

  const routeVisitsRef = useRef(0);
  const lastAutoAtRef = useRef(0);
  const prevRouteRef = useRef(routeKey);
  const burstTimerRef = useRef<number | null>(null);
  const currentIdRef = useRef<string | null>(null);

  const openRandomQuiz = useCallback(() => {
    const next = drawNextQuizState(currentIdRef.current);
    currentIdRef.current = POP_QUESTIONS[next.index].id;
    setQIdx(next.index);
    setDeckPos(next.deckPos);
    setPicked(null);
    setBurst(false);
    setOpen(true);
  }, []);

  // Manual trigger from Zine Deck or More menu
  useEffect(() => {
    const onManual = () => {
      openRandomQuiz();
    };
    window.addEventListener(OPEN_POP_QUIZ_EVENT_NAME, onManual);
    return () => window.removeEventListener(OPEN_POP_QUIZ_EVENT_NAME, onManual);
  }, [openRandomQuiz]);

  // Occasional surprise trigger after several route hops (with generous cooldown)
  useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    if (!enabled || introOpen || open) return;
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

    routeVisitsRef.current += 1;
    const now = Date.now();
    if (
      routeVisitsRef.current >= AUTO_ROUTE_TRIGGER_COUNT &&
      now - lastAutoAtRef.current >= AUTO_COOLDOWN_MS
    ) {
      routeVisitsRef.current = 0;
      lastAutoAtRef.current = now;
      openRandomQuiz();
    }
  }, [enabled, introOpen, open, openRandomQuiz, routeKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const q = POP_QUESTIONS[qIdx];
  const isCorrect = picked === q.correct;

  const handleAnswer = (key: "A" | "B" | "C" | "D") => {
    if (picked) return;
    setPicked(key);
    triggerHaptic(key === q.correct ? 12 : 8);
    emitComboAction("Pop Quiz!");
    if (key === q.correct) {
      playSfx("reward_ping");
      recordZineStat("quizWins", 1);
      if (!isReducedMotionActive()) {
        setBurst(true);
        if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = window.setTimeout(() => setBurst(false), 900);
      }
    } else {
      playSfx("gasp_pop");
      unlockZineBadge("suspiciously_thoughtful");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-pop-quiz-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 bg-black/60 bb-backdrop-enter"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md max-h-[90dvh] flex flex-col rounded-md overflow-hidden bb-modal-enter ${
          burst ? "bb-longpress-glow" : ""
        }`}
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "6px 6px 0 #F5CE42",
        }}
      >
        {/* Header */}
        <div
          className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-2 border-b-2 border-[#242321]"
          style={{ backgroundColor: "#F5CE42" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ThinkingSticker size={44} bob />
            <Sparkles size={15} aria-hidden="true" className="shrink-0" />
            <h2
              id="bb-pop-quiz-title"
              className="font-mono-code text-xs font-black uppercase tracking-widest truncate"
            >
              Surprise 1-Question Pop Quiz!
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Skip pop quiz"
            className="bb-touch-target inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-1.5 rounded border-2 border-[#242321] bg-[#FFFBF2] cursor-pointer shrink-0"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <p className="font-display text-lg sm:text-xl font-black leading-snug">
            {q.prompt}
          </p>

          <div className="space-y-2">
            {q.options.map((opt) => {
              const selected = picked === opt.key;
              const rightOpt = opt.key === q.correct;
              let bg = "#F4EBDD";
              if (picked) {
                if (rightOpt) bg = "#D7F0DF";
                else if (selected) bg = "#FCE8E3";
              }
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={Boolean(picked)}
                  onClick={() => handleAnswer(opt.key)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded border-2 text-left text-sm font-bold flex items-center gap-2.5 cursor-pointer transition-transform active:scale-[0.98] disabled:cursor-default"
                  style={{
                    backgroundColor: bg,
                    color: "#242321",
                    borderColor: picked && rightOpt ? "#1F6E43" : "#242321",
                    boxShadow: selected ? "2px 2px 0 #242321" : "none",
                  }}
                >
                  <span className="font-mono-code text-xs font-black px-1.5 py-0.5 rounded bg-[#FFFBF2] border border-[#242321]">
                    {opt.key}
                  </span>
                  <span className="min-w-0 leading-snug">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {picked && (
            <div
              role="status"
              className="rounded px-3.5 py-2.5 border-2 text-xs sm:text-sm font-bold flex items-center gap-2.5 bb-panel-enter"
              style={{
                backgroundColor: isCorrect ? "#FFF3B0" : "#FCE8E3",
                borderColor: isCorrect ? "#1F6E43" : "#C14D30",
                color: "#242321",
              }}
            >
              {!isCorrect && <ThinkingSticker size={54} tilt="right" className="shrink-0" />}
              <span>{isCorrect ? `🍌 ${q.winLine}` : q.missLine}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={openRandomQuiz}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border-2 border-[#242321] bg-[#F4EBDD] text-xs font-extrabold cursor-pointer active:scale-[0.97] shrink-0"
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>Another one</span>
              </button>
              <span
                className="font-mono-code text-[11px] font-bold whitespace-nowrap"
                style={{ color: "#856B4F" }}
                aria-label={`Quiz ${deckPos} of ${POP_QUESTIONS.length} in current shuffle`}
              >
                {deckPos} / {POP_QUESTIONS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] px-4 rounded border-2 border-[#242321] bg-[#F5CE42] text-xs font-extrabold cursor-pointer active:scale-[0.97] shrink-0"
              style={{ boxShadow: "2px 2px 0 #242321" }}
            >
              {picked ? "Back to vibe" : "Skip"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useMemo, useState } from "react";
import { Check, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { triggerHaptic } from "../lib/zineMood";
import { ThinkingSticker } from "./ThinkingSticker";

type QuizChoice = "A" | "B" | "C" | "D";

interface QuizQuestion {
  number: number;
  prompt: string;
  options: Array<{ key: QuizChoice; label: string }>;
  correct: QuizChoice;
}

const WILDCARD_QUESTIONS: QuizQuestion[] = [
  {
    number: 1,
    prompt: "What one-word fruit does a vision AI spot first in a bowl of yellow snacks?",
    options: [
      { key: "A", label: "Banana" },
      { key: "B", label: "M142 High Mobility Artillery Rocket System" },
      { key: "C", label: "Pedro Pascal" },
      { key: "D", label: "Non-Volatile Dual In-Line Memory Module" },
    ],
    correct: "A",
  },
  {
    number: 2,
    prompt: "Which one-word action does a banana peel do best when a clumsy robot steps on it?",
    options: [
      { key: "A", label: "Slip" },
      { key: "B", label: "Heavy Armored Infantry Assault Walker Mark IV" },
      { key: "C", label: "Shakira" },
      { key: "D", label: "PCI Express Gen 5 x16 Copper Interconnect Bus" },
    ],
    correct: "A",
  },
  {
    number: 3,
    prompt: "What one-word color does an AI most often guess for a ripe banana?",
    options: [
      { key: "A", label: "Yellow" },
      { key: "B", label: "Orbital Kinetic Bombardment Railgun Platform" },
      { key: "C", label: "MrBeast" },
      { key: "D", label: "Liquid-Cooled Multi-Socket Server Motherboard VRM" },
    ],
    correct: "A",
  },
  {
    number: 4,
    prompt: "What one-word snack does a blender AI make when you toss in milk and bananas?",
    options: [
      { key: "A", label: "Smoothie" },
      { key: "B", label: "Super-Heavy Siege Howitzer Crawler Division" },
      { key: "C", label: "Zendaya" },
      { key: "D", label: "Solid-State NVMe RAID Controller Cache Array" },
    ],
    correct: "A",
  },
  {
    number: 5,
    prompt: "Which one-word word describes what you do to a banana before taking a bite?",
    options: [
      { key: "A", label: "Peel" },
      { key: "B", label: "Autonomous Stealth Interceptor Drone Swarm" },
      { key: "C", label: "Shah Rukh Khan" },
      { key: "D", label: "Optical Fiber Transceiver Retimer Signal Bridge" },
    ],
    correct: "A",
  },
];

const FUNNY_FAIL_LINES = [
  "Whoa there, chief — our banana detector just spit out its coffee!",
  "Plot twist: at least one of those answers is definitely NOT snack-certified.",
  "Close… if by close you mean confusing produce with heavy hardware!",
  "The kitchen AI says nice try, but give those answers another peel.",
];

export interface SnippetWildcardQuizProps {
  onPassed: () => Promise<void> | void;
  passingLabel?: string;
  submitLabel?: string;
  compact?: boolean;
  onContinue?: () => void;
  continueLabel?: string;
}

export function SnippetWildcardQuiz({
  onPassed,
  passingLabel = "Unlocking Snippets...",
  submitLabel = "Check My Answers & Unlock",
  compact = false,
  onContinue,
  continueLabel = "Continue",
}: SnippetWildcardQuizProps) {
  const [answers, setAnswers] = useState<Partial<Record<number, QuizChoice>>>({});
  const [missedNumbers, setMissedNumbers] = useState<number[]>([]);
  const [failLineIndex, setFailLineIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [passed, setPassed] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const answeredCount = useMemo(
    () => WILDCARD_QUESTIONS.filter((q) => Boolean(answers[q.number])).length,
    [answers]
  );
  const allAnswered = answeredCount === WILDCARD_QUESTIONS.length;

  const handleSelect = (qNum: number, choice: QuizChoice) => {
    setAnswers((prev) => ({ ...prev, [qNum]: choice }));
    if (missedNumbers.length > 0) {
      setMissedNumbers((prev) => prev.filter((n) => n !== qNum));
    }
    if (saveError) setSaveError(null);
  };

  const handleTryAgain = () => {
    setAnswers({});
    setMissedNumbers([]);
    setSaveError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allAnswered || submitting) return;

    const wrong = WILDCARD_QUESTIONS.filter((q) => answers[q.number] !== q.correct).map((q) => q.number);
    if (wrong.length > 0) {
      setMissedNumbers(wrong);
      setFailLineIndex((prev) => (prev + 1) % FUNNY_FAIL_LINES.length);
      return;
    }

    setSubmitting(true);
    setSaveError(null);
    setMissedNumbers([]);
    try {
      await onPassed();
      triggerHaptic(12);
      setPassed(true);
    } catch (err) {
      setSaveError((err as Error)?.message || "Could not save your quiz result right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (passed) {
    return (
      <div
        role="status"
        className="rounded-md p-6 sm:p-7 text-center space-y-4 stamp-shadow motion-safe:animate-[bb-panel-in_200ms_ease-out]"
        style={{
          backgroundColor: "#FFF3B0",
          color: "#242321",
          border: "2.5px solid #242321",
        }}
      >
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ backgroundColor: "#242321", color: "#F5CE42" }}>
          <Sparkles size={22} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-mono-code text-[11px] font-black uppercase tracking-[0.2em]" style={{ color: "#856B4F" }}>
            5 / 5 · Certified Banana Brain
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
            Boom! Wildcard Quiz Passed!
          </h3>
          <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: "#554635" }}>
            Not a single railgun, server rack, or surprise movie star fooled you. Welcome to the Snippets desk!
          </p>
        </div>
        {onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="bb-btn bb-yellow-hover-glow inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            <Check size={14} aria-hidden="true" />
            <span>{continueLabel}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-md text-left space-y-5 ${compact ? "p-4 sm:p-5" : "p-5 sm:p-6"}`}
      style={{
        backgroundColor: "#FFFBF2",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: "5px 5px 0 #F5CE42",
      }}
    >
      {/* Zine Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2" style={{ borderColor: "#242321" }}>
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span
              className="px-2 py-0.5 font-mono-code text-[10px] font-black uppercase tracking-widest rounded -rotate-1"
              style={{ backgroundColor: "#F5CE42", color: "#242321", border: "1.5px solid #242321" }}
            >
              No Invite Code Needed
            </span>
            <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider" style={{ color: "#856B4F" }}>
              5 Questions
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-black tracking-tight leading-tight">
            BANANAS &amp; AI ONE-WORD WILDCARD QUIZ
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "#554635" }}>
            Answer all 5 questions right once to unlock Snippets, Memes, Bunches, and The Weekly Peel forever.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThinkingSticker size={58} bob={missedNumbers.length > 0} tilt="right" />
          <div
            className="px-2.5 py-1 rounded font-mono-code text-[11px] font-black"
            style={{
              backgroundColor: allAnswered ? "#7EC495" : "#F4EBDD",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
          >
            {answeredCount}/5 answered
          </div>
        </div>
      </div>

      {/* Wrong-answer banner (no spoilers!) */}
      {missedNumbers.length > 0 && (
        <div
          role="alert"
          className="rounded-md px-4 py-3 flex flex-wrap items-start justify-between gap-3 motion-safe:animate-[bb-panel-in_180ms_ease-out]"
          style={{
            backgroundColor: "#FCE8E3",
            color: "#7A271A",
            border: "2px solid #C14D30",
          }}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <XCircle size={18} className="shrink-0 mt-0.5" style={{ color: "#C14D30" }} aria-hidden="true" />
            <div className="space-y-0.5 text-xs sm:text-sm">
              <p className="font-extrabold">{FUNNY_FAIL_LINES[failLineIndex]}</p>
              <p className="font-medium">
                Missed question{missedNumbers.length > 1 ? "s" : ""}:{" "}
                <strong>{missedNumbers.map((n) => `Q${n}`).join(", ")}</strong>. Give {missedNumbers.length > 1 ? "them" : "it"} another look — zero cooldown!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTryAgain}
            className="bb-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer shrink-0"
            style={{
              backgroundColor: "#FFFBF2",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
          >
            <RefreshCw size={12} aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-md px-4 py-2.5 text-xs font-bold"
          style={{
            backgroundColor: "#FCE8E3",
            color: "#7A271A",
            border: "1.5px solid #C14D30",
          }}
        >
          {saveError}
        </div>
      )}

      {/* Questions */}
      <div className="space-y-4">
        {WILDCARD_QUESTIONS.map((q) => {
          const picked = answers[q.number];
          const isMissed = missedNumbers.includes(q.number);
          return (
            <fieldset
              key={q.number}
              className="rounded-md p-3.5 sm:p-4 space-y-2.5 transition-colors"
              style={{
                backgroundColor: isMissed ? "#FFF1EC" : "#F4EBDD",
                border: isMissed ? "2px solid #C14D30" : "1.5px solid rgba(36,35,33,0.45)",
              }}
            >
              <legend className="text-sm sm:text-[15px] font-bold leading-snug px-1" style={{ color: "#242321" }}>
                <span
                  className="inline-block mr-2 px-1.5 py-0.5 rounded font-mono-code text-[11px] font-black align-middle"
                  style={{
                    backgroundColor: isMissed ? "#C14D30" : "#242321",
                    color: isMissed ? "#FFFBF2" : "#F5CE42",
                  }}
                >
                  Q{q.number}
                </span>
                {q.prompt}
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {q.options.map((opt) => {
                  const selected = picked === opt.key;
                  const inputId = `bb-quiz-q${q.number}-${opt.key}`;
                  return (
                    <label
                      key={opt.key}
                      htmlFor={inputId}
                      className="bb-yellow-hover-glow flex items-center gap-2.5 min-h-[46px] px-3.5 py-2.5 rounded cursor-pointer text-sm font-medium transition-transform motion-safe:active:translate-y-px"
                      style={{
                        backgroundColor: selected ? "#F5CE42" : "#FFFBF2",
                        color: "#242321",
                        border: selected ? "2px solid #242321" : "1.5px solid rgba(36,35,33,0.35)",
                        boxShadow: selected ? "2px 2px 0 #242321" : "none",
                      }}
                    >
                      <input
                        id={inputId}
                        type="radio"
                        name={`bb-wildcard-q${q.number}`}
                        value={opt.key}
                        checked={selected}
                        onChange={() => handleSelect(q.number, opt.key)}
                        className="mt-0.5 accent-[#242321] shrink-0"
                      />
                      <span className="min-w-0 leading-snug">
                        <strong className="font-mono-code mr-1.5">{opt.key})</strong>
                        {opt.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: "rgba(36,35,33,0.2)" }}>
        <p className="text-[11px] font-medium" style={{ color: "#6E5A44" }}>
          {allAnswered ? "All 5 answered — ready to submit!" : `Pick an answer for all 5 questions (${5 - answeredCount} left).`}
        </p>

        <div className="flex items-center gap-2">
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleTryAgain}
              className="bb-btn px-3 py-2 rounded text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "#F4EBDD",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              Reset
            </button>
          )}
          <button
            type="submit"
            disabled={!allAnswered || submitting}
            className="bb-btn bb-yellow-hover-glow inline-flex items-center justify-center gap-2 min-h-[46px] w-full sm:w-auto px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 18C9 18 17 14 20 5C18 10 14 14 4 18Z" fill="#242321" />
              <circle cx="9" cy="11" r="1.4" fill="#242321" />
            </svg>
            <span>{submitting ? passingLabel : submitLabel}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

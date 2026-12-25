import React, { useEffect, useRef, useState } from "react";
import { LogOut, X } from "lucide-react";
import { BananaMark } from "./BananaArt";
import { useAnimatedPresence } from "../lib/useAnimatedPresence";

interface BananaCheckQuestion {
  prompt: string;
  options: [string, string];
  correctIndex: 0 | 1;
  wrongFeedback: string;
}

const BANANA_CHECKS: BananaCheckQuestion[] = [
  {
    prompt: "What colour is a banana?",
    options: ["Blue", "Yellow"],
    correctIndex: 1,
    wrongFeedback: "Nice try bruh, try again.",
  },
  {
    prompt: "What do monkeys love most?",
    options: ["Bananas", "Homework"],
    correctIndex: 0,
    wrongFeedback: "Wrong snack! Try again.",
  },
  {
    prompt: "What should you peel before eating a banana?",
    options: ["The peel", "The phone"],
    correctIndex: 0,
    wrongFeedback: "Nope, potassium denied! Try again.",
  },
  {
    prompt: "Which one grows on a banana plant?",
    options: ["Wi-Fi routers", "Bananas"],
    correctIndex: 1,
    wrongFeedback: "Bruh really? Try again.",
  },
];

interface SignOutBananaModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirmSignOut: () => Promise<void>;
}

export function SignOutBananaModal({
  open,
  onCancel,
  onConfirmSignOut,
}: SignOutBananaModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const { shouldRender, exiting } = useAnimatedPresence(open, 140);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    setStep(1);
    setWrongMsg(null);
    setSigningOut(false);
    setQuestionIdx(Math.floor(Math.random() * BANANA_CHECKS.length));

    const focusTimer = window.setTimeout(() => {
      primaryBtnRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!signingOut) onCancel();
        return;
      }
      if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      lastFocusedRef.current?.focus?.();
    };
  }, [open, onCancel, signingOut]);

  if (!shouldRender) return null;

  const currentQuestion = BANANA_CHECKS[questionIdx];

  const handleAnswer = async (idx: 0 | 1) => {
    if (signingOut) return;
    if (idx !== currentQuestion.correctIndex) {
      setWrongMsg(currentQuestion.wrongFeedback);
      return;
    }
    setWrongMsg(null);
    setSigningOut(true);
    try {
      await onConfirmSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        exiting ? "bb-backdrop-exit" : "bb-backdrop-enter"
      }`}
      style={{ backgroundColor: "rgba(18, 17, 15, 0.78)" }}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !signingOut) onCancel();
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="banana-signout-title"
        className={`relative w-full max-w-md paper-sheet torn-card stamp-shadow-lg px-6 py-7 sm:px-8 sm:py-8 ${
          exiting ? "bb-modal-exit" : "bb-modal-enter"
        }`}
        style={{
          border: "2.5px solid #242321",
          color: "#242321",
        }}
      >
        <div
          className="masking-tape absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 pointer-events-none"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onCancel}
          disabled={signingOut}
          aria-label="Close sign-out confirmation"
          className="absolute top-3 right-3 w-8 h-8 rounded flex items-center justify-center cursor-pointer transition-colors hover:bg-[#242321]/10 disabled:opacity-40"
          style={{ color: "#242321" }}
        >
          <X size={18} />
        </button>

        <div className="flex flex-col items-center text-center">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center mb-4 stamp-shadow"
            style={{
              backgroundColor: "#F5CE42",
              border: "2.5px solid #242321",
            }}
          >
            <BananaMark size={30} />
          </div>

          <p
            className="font-mono-code text-[11px] font-semibold uppercase tracking-widest mb-1.5"
            style={{ color: "#856B4F" }}
          >
            {step === 1 ? "Step 1 of 2 · Quick Check" : "Step 2 of 2 · Banana Check"}
          </p>

          {step === 1 ? (
            <>
              <h2
                id="banana-signout-title"
                className="font-display text-2xl sm:text-3xl font-black tracking-tight"
                style={{ color: "#242321" }}
              >
                Wait—really leaving?
              </h2>
              <p
                className="mt-2.5 text-sm leading-relaxed max-w-xs"
                style={{ color: "#554635" }}
              >
                Your saved conversations, personal instructions, and profile stay safe while you&apos;re gone.
              </p>

              <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  ref={primaryBtnRef}
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-3 text-sm font-extrabold uppercase tracking-wider rounded cursor-pointer transition-transform hover:-translate-y-0.5 stamp-shadow"
                  style={{
                    backgroundColor: "#F5CE42",
                    color: "#242321",
                    border: "2px solid #242321",
                  }}
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep(2);
                    setWrongMsg(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold rounded cursor-pointer transition-colors hover:bg-[#242321]/10"
                  style={{
                    backgroundColor: "#EBE0CC",
                    color: "#242321",
                    border: "2px solid #242321",
                  }}
                >
                  <LogOut size={15} />
                  <span>Yes, sign me out</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h2
                id="banana-signout-title"
                className="font-display text-2xl font-black tracking-tight"
                style={{ color: "#242321" }}
              >
                {currentQuestion.prompt}
              </h2>
              <p
                className="mt-2 text-xs font-medium"
                style={{ color: "#66523b" }}
              >
                Pick the right answer to prove you&apos;re really ready to bounce.
              </p>

              <div className="mt-5 w-full grid grid-cols-2 gap-3">
                {currentQuestion.options.map((label, idx) => (
                  <button
                    key={label}
                    ref={idx === 0 ? primaryBtnRef : undefined}
                    type="button"
                    disabled={signingOut}
                    onClick={() => void handleAnswer(idx as 0 | 1)}
                    className="px-4 py-3.5 text-sm font-extrabold rounded cursor-pointer transition-transform hover:-translate-y-0.5 stamp-shadow disabled:opacity-50"
                    style={{
                      backgroundColor: idx === 0 ? "#EBE0CC" : "#F5CE42",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {signingOut && idx === currentQuestion.correctIndex ? "Signing out..." : label}
                  </button>
                ))}
              </div>

              {wrongMsg && (
                <p
                  role="alert"
                  className="mt-4 w-full text-xs font-bold px-3 py-2 rounded"
                  style={{
                    backgroundColor: "rgba(168, 60, 36, 0.14)",
                    color: "#8f2c17",
                    border: "1.5px solid #a83c24",
                  }}
                >
                  {wrongMsg}
                </p>
              )}

              <button
                type="button"
                disabled={signingOut}
                onClick={onCancel}
                className="mt-4 text-xs font-bold underline underline-offset-4 cursor-pointer"
                style={{ color: "#554635" }}
              >
                Cancel and stay signed in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { ShieldAlert, Trash2, X } from "lucide-react";
import { emitComboAction, recordZineStat, unlockZineBadge } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { ThinkingSticker } from "./ThinkingSticker";

export const DELETE_INTERROGATIONS = [
  "Deleting the evidence already? What did you ask me, bro?",
  "Whoa, burning the chat logs? Should I be worried or impressed?",
  "Why are we wiping this, bruh? Did the homework get too real?",
  "Shredding the files before anyone sees, huh? Respect.",
  "Vanishing this chat into the void? No witnesses?",
];

export const POST_DELETE_TOASTS = [
  "Gone. I didn't see anything.",
  "Shredded cleanly. Your secret stays between us and zero clouds.",
  "Poof! Evidence recycled into banana compost.",
  "Wiped. Alibi officially spotless.",
];

interface DeleteChatModalProps {
  open: boolean;
  chatTitle: string;
  deleting?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteChatModal({
  open,
  chatTitle,
  deleting = false,
  onCancel,
  onConfirm,
}: DeleteChatModalProps) {
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    setLineIdx((prev) => (prev + 1 + Math.floor(Math.random() * 2)) % DELETE_INTERROGATIONS.length);
    unlockZineBadge("suspiciously_thoughtful");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleting, onCancel, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-delete-chat-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/65 bb-backdrop-enter"
      onClick={() => {
        if (!deleting) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-md overflow-hidden bb-modal-enter"
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "6px 6px 0 #D96B4D",
        }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between gap-2 border-b-2 border-[#242321]"
          style={{ backgroundColor: "#F5CE42" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert size={17} aria-hidden="true" className="shrink-0" />
            <h2
              id="bb-delete-chat-title"
              className="font-mono-code text-xs font-black uppercase tracking-widest truncate"
            >
              Suspicious Deletion Check
            </h2>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            aria-label="Cancel deletion"
            className="bb-touch-target inline-flex items-center justify-center p-1.5 rounded border-2 border-[#242321] bg-[#FFFBF2] cursor-pointer disabled:opacity-50"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3">
            <ThinkingSticker size={82} bob tilt="left" className="mt-0.5 shrink-0" />
            <p className="font-display text-xl font-black leading-snug min-w-0">
              &ldquo;{DELETE_INTERROGATIONS[lineIdx]}&rdquo;
            </p>
          </div>

          <div
            className="p-3 rounded border-2 border-dashed text-xs space-y-1"
            style={{ backgroundColor: "#F4EBDD", borderColor: "#856B4F" }}
          >
            <p className="font-mono-code text-[10px] font-black uppercase tracking-wider text-[#856B4F]">
              File marked for shredding
            </p>
            <p className="font-bold text-sm truncate text-[#242321]">
              {chatTitle || "Untitled conversation"}
            </p>
            <p className="text-[11px] text-[#554635]">
              This permanently removes this chat thread and its messages. There is no undo button.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                triggerHaptic(8);
                onCancel();
              }}
              className="min-h-[44px] px-4 py-2 rounded border-2 border-[#242321] bg-[#F4EBDD] text-[#242321] text-xs font-extrabold cursor-pointer active:scale-[0.97] disabled:opacity-50"
            >
              Nah, I&apos;m innocent
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                triggerHaptic(12);
                await onConfirm();
                recordZineStat("chatsShredded", 1);
                emitComboAction("Shredded!");
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded border-2 border-[#242321] text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-[0.97] disabled:opacity-50"
              style={{
                backgroundColor: "#C84B2A",
                color: "#FFFBF2",
                boxShadow: "3px 3px 0 #242321",
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>{deleting ? "Shredding..." : "Shred the evidence"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

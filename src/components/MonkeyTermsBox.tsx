import React from "react";
import { AlertTriangle, Lightbulb, RefreshCw, X } from "lucide-react";

interface MonkeyTermsBoxProps {
  loading: boolean;
  explanation: string | null;
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
  sourceLabel: "Snippet" | "answer";
}

export function MonkeyTermsBox({
  loading,
  explanation,
  error,
  onRetry,
  onClose,
  sourceLabel,
}: MonkeyTermsBoxProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      role="region"
      aria-label={`Monkey terms explanation for this ${sourceLabel}`}
      aria-live="polite"
      onKeyDown={handleKeyDown}
      className="mt-2.5 rounded border p-3.5 space-y-2 bb-panel-enter"
      style={{
        backgroundColor: "var(--bb-bg-alt)",
        borderColor: "var(--bb-accent)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Lightbulb size={13} style={{ color: "var(--bb-gold)" }} className="shrink-0" />
          <span
            className="font-mono-code text-[11px] uppercase tracking-wider font-bold truncate"
            style={{ color: "var(--bb-gold)" }}
          >
            Monkey terms
          </span>
          <span
            className="text-[11px] shrink-0"
            style={{ color: "var(--bb-ink-subtle)" }}
          >
            · Plain &amp; simple
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Monkey terms explanation"
          title="Close Monkey terms"
          className="p-1 rounded cursor-pointer hover:bg-black/10 focus:outline-none focus:ring-2"
          style={{ color: "var(--bb-ink-subtle)" }}
        >
          <X size={13} />
        </button>
      </div>

      {loading ? (
        <p
          className="text-xs motion-safe:animate-pulse"
          style={{ color: "var(--bb-ink-subtle)" }}
        >
          Peeling this down into plain, simple words...
        </p>
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs flex items-center gap-1.5" style={{ color: "var(--bb-danger)" }}>
            <AlertTriangle size={13} className="shrink-0" />
            <span>{error}</span>
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-2 cursor-pointer"
            style={{ color: "var(--bb-ink)" }}
          >
            <RefreshCw size={11} />
            <span>Try again</span>
          </button>
        </div>
      ) : explanation ? (
        <>
          <p
            className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words"
            style={{ color: "var(--bb-ink)" }}
          >
            {explanation}
          </p>
          <p className="text-[10px]" style={{ color: "var(--bb-ink-subtle)" }}>
            Simplified from quoted {sourceLabel} text (treated as untrusted input) · Nothing is posted to Snippets.
          </p>
        </>
      ) : null}
    </div>
  );
}

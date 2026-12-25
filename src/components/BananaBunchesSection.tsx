import React from "react";
import {
  ArrowLeft,
  Code2,
  HelpCircle,
  Laugh,
  Layers,
  Music,
  Palette,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import { SNIPPET_TOPICS_META, type SnippetTopic } from "../types";

const BUNCH_ICONS: Record<SnippetTopic, React.ReactNode> = {
  general: <Layers size={18} />,
  code: <Code2 size={18} />,
  art: <Palette size={18} />,
  music: <Music size={18} />,
  "shower-thought": <Sun size={18} />,
  question: <HelpCircle size={18} />,
  banana: <Sparkles size={18} />,
  meme: <Laugh size={18} />,
};

interface BananaBunchesSectionProps {
  selectedBunch: SnippetTopic | null;
  counts: Partial<Record<SnippetTopic, number>>;
  countsLoading: boolean;
  onSelectBunch: (topic: SnippetTopic | null) => void;
  onRefreshCounts: () => void;
}

export function BananaBunchesSection({
  selectedBunch,
  counts,
  countsLoading,
  onSelectBunch,
  onRefreshCounts,
}: BananaBunchesSectionProps) {
  if (selectedBunch) {
    const meta = SNIPPET_TOPICS_META.find((t) => t.id === selectedBunch);
    const count = counts[selectedBunch];
    return (
      <section
        aria-label={`Banana Bunch: ${meta?.label || selectedBunch}`}
        className="rounded-md p-5 border-2 flex flex-wrap items-center justify-between gap-4 stamp-shadow"
        style={{
          backgroundColor: "var(--bb-bg-alt)",
          borderColor: "var(--bb-accent)",
        }}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
            aria-hidden="true"
          >
            {BUNCH_ICONS[selectedBunch]}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-code text-[10px] font-bold uppercase tracking-widest"
                style={{ color: "var(--bb-gold)" }}
              >
                Banana Bunch
              </span>
              {typeof count === "number" && (
                <span
                  className="font-mono-code text-[11px] font-semibold"
                  style={{ color: "var(--bb-ink-subtle)" }}
                >
                  · {count} active {count === 1 ? "Snippet" : "Snippets"}
                </span>
              )}
            </div>
            <h2
              className="font-display text-2xl font-black leading-tight"
              style={{ color: "var(--bb-ink)" }}
            >
              {meta?.label || selectedBunch}
            </h2>
            {meta?.description && (
              <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-muted)" }}>
                {meta.description}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectBunch(null)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer hover:opacity-90 focus:outline-none focus:ring-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            color: "var(--bb-ink)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          <ArrowLeft size={13} />
          <span>All Bunches</span>
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="banana-bunches-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p
            className="font-mono-code text-[11px] font-bold uppercase tracking-widest"
            style={{ color: "var(--bb-gold)" }}
          >
            Topic Spaces · Members Only
          </p>
          <h2
            id="banana-bunches-heading"
            className="font-display text-2xl sm:text-3xl font-black tracking-tight"
            style={{ color: "var(--bb-ink)" }}
          >
            Banana Bunches
          </h2>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: "var(--bb-ink-muted)" }}>
            Pick a Bunch to browse, filter, and post Snippets inside that topic. Counts are live from Firestore—zero fake numbers.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshCounts}
          disabled={countsLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
            color: "var(--bb-ink)",
          }}
        >
          <RefreshCw size={12} />
          <span>{countsLoading ? "Counting..." : "Refresh counts"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {SNIPPET_TOPICS_META.map((bunch) => {
          const count = counts[bunch.id];
          return (
            <button
              key={bunch.id}
              type="button"
              onClick={() => onSelectBunch(bunch.id)}
              className="text-left rounded-md p-4 border-2 cursor-pointer transition-transform motion-safe:hover:-translate-y-0.5 stamp-shadow flex flex-col justify-between gap-3 focus:outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className="w-9 h-9 rounded flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: "var(--bb-accent)",
                    color: "#242321",
                    border: "1.5px solid #242321",
                  }}
                  aria-hidden="true"
                >
                  {BUNCH_ICONS[bunch.id]}
                </div>
                <span
                  className="font-mono-code text-xs font-bold tabular-nums px-2 py-0.5 rounded border"
                  style={{
                    backgroundColor: "var(--bb-bg-alt)",
                    color: "var(--bb-ink)",
                    borderColor: "var(--bb-border)",
                  }}
                >
                  {countsLoading
                    ? "—"
                    : `${typeof count === "number" ? count : 0} ${count === 1 ? "post" : "posts"}`}
                </span>
              </div>

              <div className="space-y-1">
                <h3
                  className="font-display text-lg font-black leading-snug"
                  style={{ color: "var(--bb-ink)" }}
                >
                  {bunch.label}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                  {bunch.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

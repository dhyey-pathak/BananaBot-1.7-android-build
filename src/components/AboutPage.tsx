import React, { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { BananaPeeledIllustration } from "./BananaArt";
import type { HealthResponse } from "../types";

interface AboutPageProps {
  health: HealthResponse | null;
  onStartChat: () => void;
}

const PRINCIPLES = [
  {
    num: "01",
    title: "Intent over perfection",
    body: "Understand what you actually mean even when spelling, punctuation, slang, transliteration, or mixed-language phrasing is messy.",
  },
  {
    num: "02",
    title: "Take difficult prompts seriously",
    body: "It can break the long and boring tasks to simple and clear parts cuz it knows me and you only understand monkey terms",
  },
  {
    num: "03",
    title: "Honesty about limits",
    body: "Don't you ever invent your own sources,citations,test results or live web access.. NEVER EVER RAGEBAIT IT.. (cuz it's kina dumb and it lowkey falls for it then you'll sue me so I would be waiting under ur bed tonight). Just separate the facts,estimates,assumptions and opinions cleanly.",
  },
  {
    num: "04",
    title: "Context continuity",
    body: "Track the active thread across turns using server-side interaction chains , with automatic local transcript recovery if a chain expires. (ask BananaBot what it means if it sounds too geeked out)",
  },
  {
    num: "05",
    title: "Distinctive personality, zero noise",
    body: "Warm, sharp, and occasionally playful on the wrapper—while keeping serious technical or analytical answers crisp and direct.",
  },
  {
    num: "06",
    title: "Safe, private architecture",
    body: "All Gemini API requests run strictly on the server with your key stored outside the browser, paired with input validation and rate limiting.",
  },
];

export function AboutPage({ health, onStartChat }: AboutPageProps) {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      {/* Editorial Hero Spread */}
      <div className="paper-sheet torn-hero stamp-shadow-lg px-7 py-12 sm:px-12 sm:py-16 mb-16 relative">
        <div
          className="masking-tape absolute -top-3.5 left-16 w-28 h-7 -rotate-3 pointer-events-none"
          aria-hidden="true"
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "#6b5539" }}>
              About Bananabot · Edition 5.0
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-black tracking-tight leading-[1.06]"
              style={{ color: "#242321" }}
            >
              An AI assistant that refuses to look like sterile software.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed max-w-2xl" style={{ color: "#4f3f2c" }}>
              Most assistants look like identical frosted-glass rectangles. Bananabot pairs a tactile, paper-cut editorial personality with a serious Gemini Interactions backend built for heavy reasoning, code, math, writing, and multilingual chatter.
            </p>
          </div>
          <div className="lg:col-span-4 flex justify-center">
            <BananaPeeledIllustration className="w-48 h-48 sm:w-56 sm:h-56" />
          </div>
        </div>
      </div>

      {/* Operating Principles Accordion */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-16">
        <div className="lg:col-span-4 space-y-3">
          <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
            How it thinks
          </p>
          <h2 className="font-display text-3xl font-bold leading-tight" style={{ color: "var(--bb-ink)" }}>
            Six rules baked into every prompt
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            These principles come straight from Bananabot 5.0&apos;s system instructions and are sent with every request on the server.
          </p>
        </div>

        <div className="lg:col-span-8 border-t" style={{ borderColor: "var(--bb-border-strong)" }}>
          {PRINCIPLES.map((item, idx) => {
            const expanded = openIndex === idx;
            return (
              <div
                key={item.num}
                className="border-b"
                style={{ borderColor: "var(--bb-border)" }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(expanded ? -1 : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  aria-expanded={expanded}
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono-code text-xs" style={{ color: "var(--bb-gold)" }}>
                      {item.num}.
                    </span>
                    <span className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                      {item.title}
                    </span>
                  </div>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                    style={{ color: "var(--bb-ink-subtle)" }}
                  />
                </button>
                {expanded && (
                  <p
                    className="pb-5 pl-9 pr-6 text-sm sm:text-base leading-relaxed animate-rise"
                    style={{ color: "var(--bb-ink-muted)" }}
                  >
                    {item.body}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Engine Spec Ledger (grounded strictly in real /api/health data) */}
      <section
        className="p-7 sm:p-10 rounded-sm"
        style={{
          backgroundColor: "var(--bb-surface)",
          border: "1px solid var(--bb-border-strong)",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b" style={{ borderColor: "var(--bb-border)" }}>
          <div>
            <p className="font-mono-code text-xs uppercase tracking-widest mb-1" style={{ color: "var(--bb-gold)" }}>
              Under the hood
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: "var(--bb-ink)" }}>
              Server &amp; AI specification
            </h2>
          </div>
          <button
            type="button"
            onClick={onStartChat}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow self-start sm:self-auto"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "var(--bb-accent-ink)",
              border: "2px solid #242321",
            }}
          >
            <span>Open chat</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-sm">
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              Provider
            </dt>
            <dd className="font-semibold" style={{ color: "var(--bb-ink)" }}>
              {health?.provider || "Google Gemini Interactions API"}
            </dd>
          </div>
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              Default model
            </dt>
            <dd className="font-semibold font-mono-code" style={{ color: "var(--bb-ink)" }}>
              {health?.defaultModel || health?.availableModels?.[0]?.id || "gemini-3.5-flash-lite"}
            </dd>
          </div>
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              Prompt limit
            </dt>
            <dd className="font-semibold tabular-nums" style={{ color: "var(--bb-ink)" }}>
              {(health?.messageLimit || 30000).toLocaleString()} characters
            </dd>
          </div>
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              Conversation storage
            </dt>
            <dd className="font-semibold" style={{ color: "var(--bb-ink)" }}>
              Isolated server-side storage
            </dd>
          </div>
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              Transport
            </dt>
            <dd className="font-semibold" style={{ color: "var(--bb-ink)" }}>
              Server-Sent Events (SSE) live streaming
            </dd>
          </div>
          <div>
            <dt className="font-mono-code text-xs uppercase tracking-wider mb-1" style={{ color: "var(--bb-ink-subtle)" }}>
              API key boundary
            </dt>
            <dd className="font-semibold" style={{ color: "var(--bb-ink)" }}>
              Server-only environment variable
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}

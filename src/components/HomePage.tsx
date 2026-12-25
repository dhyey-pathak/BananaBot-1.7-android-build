import React, { Suspense, lazy, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Code2, Globe, Layers, MessageSquare, Play, Sparkles, Zap } from "lucide-react";
import {
  BananaMark,
  BananaPeeledIllustration,
  BananaSketch,
  DoodleArrow,
  DoodleStar,
  DoodleUnderline,
} from "./BananaArt";
import { HOMEPAGE_STARTERS } from "../data/exploreCatalog";
import { emitComboAction, getTimeOfDayFlavor, unlockZineBadge } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { ZineChaosToys } from "./ZineChaosToys";
import { ThinkingSticker } from "./ThinkingSticker";
import type { PageId } from "../types";

const FeatureSpotlightModal = lazy(() =>
  import("./FeatureSpotlightModal").then((m) => ({ default: m.FeatureSpotlightModal }))
);

interface HomePageProps {
  onStartChat: () => void;
  onLaunchPrompt: (prompt: string) => void;
  onNavigate: (page: PageId) => void;
}

const CAPABILITIES = [
  {
    index: "01",
    title: "Multi-step reasoning & math",
    copy: "so that you stop getting those C's in maths anymore",
    icon: Sparkles,
    span: "lg:col-span-7",
  },
  {
    index: "02",
    title: "Code & debugging",
    copy: "Its got complete runnable snippets with syntax highlighting, edge- case checks, and clean shiny copy buttons, (ignore if u don't undertand it",
    icon: Code2,
    span: "lg:col-span-5",
  },
  {
    index: "03",
    title: "Multilingual & casual intent",
    copy: "My dawg here reads Hindi, English, Hinglish and of course.. Da slang of da hood!",
    icon: Globe,
    span: "lg:col-span-5",
  },
  {
    index: "04",
    title: "Persistent chat history",
    copy: "It saves and remembers convos unlike my friends who didn't even remember my birthday :(",
    icon: Layers,
    span: "lg:col-span-7",
  },
  {
    index: "05",
    title: "Real-time streaming replies",
    copy: "Watch those tokens stream live as Gemini writes. If ur poor like me then stop generation early or just regenerate whenever you want a fresh take",
    icon: Zap,
    span: "lg:col-span-6",
  },
  {
    index: "06",
    title: "Clear, honest writing",
    copy: 'This bad boy can give you clean essays, sumaries, zine editorials (short articles/opinions) and research comparisons that skip the "Corporate throat clearing".',
    icon: BookOpen,
    span: "lg:col-span-6",
  },
];

export function HomePage({ onStartChat, onLaunchPrompt, onNavigate }: HomePageProps) {
  const timeFlavor = getTimeOfDayFlavor();
  const [spotlightIndex, setSpotlightIndex] = useState<number | null>(null);
  return (
    <main className="overflow-x-clip">
      {/* ================= HERO SECTION (Scrapbook Torn Paper Masthead) ================= */}
      <section className="relative pt-10 sm:pt-14 pb-16 sm:pb-24 px-5 sm:px-8">
        {/* Permanent Homepage Thonk sticker sitting top-left right below the BananaBot logo */}
        <div className="max-w-7xl mx-auto relative">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              emitComboAction("🤔!");
              unlockZineBadge("suspiciously_thoughtful");
            }}
            aria-label="Tap the thinking face sticker"
            className="absolute -top-9 left-0 sm:left-1 z-30 inline-flex items-center justify-center p-1 rounded-full cursor-pointer -rotate-6 transition-transform hover:rotate-6 hover:scale-110 active:scale-95"
            style={{
              backgroundColor: "transparent",
            }}
          >
            <ThinkingSticker size={78} bob tilt="left" />
          </button>
          {/* Decorative floating bananas around the torn hero sheet */}
          <div
            className="hidden lg:block absolute -left-8 top-12 w-24 h-24 z-20 pointer-events-none animate-drift-slow"
            aria-hidden="true"
          >
            <BananaSketch className="w-full h-full drop-shadow-[4px_6px_0_rgba(0,0,0,0.28)]" />
          </div>
          <div
            className="hidden lg:block absolute -right-6 -bottom-10 w-28 h-28 z-20 pointer-events-none animate-drift-alt"
            aria-hidden="true"
          >
            <BananaSketch className="w-full h-full -scale-x-100 drop-shadow-[4px_6px_0_rgba(0,0,0,0.28)]" />
          </div>

          {/* Halftone pattern corner accent */}
          <div
            className="hidden md:block absolute -right-4 top-8 w-40 h-40 halftone-band pointer-events-none opacity-25"
            style={{ color: "var(--bb-accent)" }}
            aria-hidden="true"
          />

          {/* Main Torn Paper Collage Sheet */}
          <div className="relative max-w-6xl mx-auto">
            {/* Masking tape strips */}
            <div
              className="masking-tape absolute -top-4 left-12 sm:left-24 w-28 sm:w-36 h-8 -rotate-6 z-20 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="masking-tape absolute -top-3 right-12 sm:right-28 w-24 sm:w-32 h-7 rotate-5 z-20 pointer-events-none"
              aria-hidden="true"
            />

            {/* Floating rubber stamp scrap */}
            <div
              className="hidden sm:flex flex-col items-center justify-center absolute -right-3 -top-7 z-30 w-24 h-24 rounded-full rotate-12 pointer-events-none stamp-shadow font-mono-code font-semibold text-[10px] leading-tight tracking-widest uppercase text-center"
              style={{
                backgroundColor: "var(--bb-accent)",
                color: "#242321",
                border: "2.5px solid #242321",
              }}
              aria-hidden="true"
            >
              <span>Issue</span>
              <span className="text-lg font-black leading-none my-0.5">5.0</span>
              <span>Fresh</span>
            </div>

            <div className="paper-sheet torn-hero stamp-shadow-lg relative px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20">
              {/* Top newspaper folio rule */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-8 sm:mb-10 border-b-2 text-[11px] font-mono-code tracking-widest uppercase"
                style={{
                  borderColor: "rgba(36, 35, 33, 0.28)",
                  color: "#6b5539",
                }}
              >
                <span>Bananabot Press · Unconventional AI Edition</span>
                <span className="inline-flex items-center gap-1.5">
                  <ThinkingSticker size={38} tilt="right" />
                  <span>{timeFlavor.badge} · Powered by Gemini</span>
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                {/* Left Headline Column */}
                <div className="lg:col-span-7 relative">
                  <h1
                    className="font-display font-black tracking-[-0.035em] leading-[1.01] text-balance"
                    style={{
                      fontSize: "clamp(2.85rem, 6.2vw, 5.2rem)",
                      color: "#242321",
                    }}
                  >
                    Jai baba{" "}
                    <span className="relative inline-block italic" style={{ color: "#242321" }}>
                      Dhyey
                      <DoodleUnderline className="absolute -bottom-1 sm:-bottom-2 left-0 w-full h-3 sm:h-4 -z-0 pointer-events-none" />
                    </span>{" "}
                    ki!
                  </h1>

                  <p
                    className="mt-6 text-xl sm:text-2xl font-medium tracking-tight max-w-xl"
                    style={{ color: "#4f3f2c" }}
                  >
                    Ask me whatever want bruh
                  </p>

                  <figure
                    className="mt-5 pl-4 py-1 max-w-lg"
                    style={{ borderLeft: "3px solid #856B4F" }}
                  >
                    <blockquote
                      className="font-display italic text-base sm:text-lg leading-relaxed"
                      style={{ color: "#4f3f2c" }}
                    >
                      &ldquo;Runs on Gemini AI but I spiced it up with my own shi..&rdquo;
                    </blockquote>
                    <figcaption
                      className="mt-1.5 font-mono-code text-xs sm:text-sm font-semibold tracking-wide"
                      style={{ color: "#6b5539" }}
                    >
                      &mdash; Dhyey
                    </figcaption>
                  </figure>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={onStartChat}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm sm:text-base font-extrabold uppercase tracking-wider rounded cursor-pointer hover:-translate-y-0.5 active:translate-y-0 stamp-shadow bb-yellow-hover-glow"
                      style={{
                        backgroundColor: "#F5CE42",
                        color: "#242321",
                        border: "2.5px solid #242321",
                      }}
                    >
                      <MessageSquare size={18} strokeWidth={2.5} />
                      <span>Start chatting</span>
                      <ArrowRight size={17} strokeWidth={2.6} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate("deck")}
                      className="inline-flex items-center gap-1.5 px-5 py-3.5 text-sm font-extrabold rounded cursor-pointer stamp-shadow bb-yellow-hover-glow"
                      style={{
                        backgroundColor: "#FFF3B0",
                        color: "#242321",
                        border: "2px solid #242321",
                      }}
                    >
                      <Layers size={16} />
                      <span>Open Zine Deck</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate("explore")}
                      className="inline-flex items-center gap-1.5 px-5 py-3.5 text-sm font-bold rounded cursor-pointer transition-colors hover:bg-[#242321]/8"
                      style={{
                        color: "#242321",
                        border: "2px solid rgba(36, 35, 33, 0.35)",
                      }}
                    >
                      <span>Explore prompts</span>
                      <ArrowUpRight size={16} />
                    </button>
                  </div>

                  {/* Scribbled arrow pointing from tagline area toward illustration on lg */}
                  <div
                    className="hidden lg:block absolute -right-2 bottom-2 w-20 opacity-45 rotate-6 pointer-events-none"
                    style={{ color: "#856B4F" }}
                    aria-hidden="true"
                  >
                    <DoodleArrow className="w-full h-auto" />
                  </div>
                </div>

                {/* Right Hand-drawn Banana Collage Column */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
                  <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center">
                    {/* Backing torn yellow square scrap */}
                    <div
                      className="absolute inset-6 -rotate-6 torn-card"
                      style={{
                        backgroundColor: "#F5CE42",
                        border: "2px solid #242321",
                      }}
                      aria-hidden="true"
                    />
                    <div
                      className="absolute top-3 left-2 w-10 h-10 animate-wiggle pointer-events-none"
                      style={{ color: "#F5CE42" }}
                      aria-hidden="true"
                    >
                      <DoodleStar className="w-full h-full" />
                    </div>
                    <BananaPeeledIllustration className="relative z-10 w-60 h-60 sm:w-72 sm:h-72 drop-shadow-[5px_7px_0_rgba(36,35,33,0.18)] animate-drift-slow" />

                    {/* Pinned paper snippet */}
                    <div
                      className="absolute -bottom-2 -left-2 sm:left-0 z-20 px-3.5 py-2 -rotate-4 stamp-shadow font-mono-code text-[11px] font-semibold leading-tight"
                      style={{
                        backgroundColor: "#242321",
                        color: "#F4EBDD",
                      }}
                      aria-hidden="true"
                    >
                      Be Habibi,
                      <br />
                      Eat Shwarma
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom torn caption strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 mt-6 px-2 text-xs font-mono-code" style={{ color: "var(--bb-ink-subtle)" }}>
              <span>Streaming replies · Deep reasoning · Markdown &amp; code</span>
              <span>Scroll for prompts &amp; capabilities ↓</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= EXAMPLE PROMPTS (Instant Launch) ================= */}
      <section className="py-16 sm:py-20 px-5 sm:px-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
                Press play
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight"
                style={{ color: "var(--bb-ink)" }}
              >
                Don&apos;t be shy bruh! go ahead and chat.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("explore")}
              className="inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer hover:underline underline-offset-4 self-start md:self-auto"
              style={{ color: "var(--bb-accent)" }}
            >
              <span>Browse all 9 categories</span>
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOMEPAGE_STARTERS.map((item, idx) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onLaunchPrompt(item.prompt)}
                className="group text-left p-6 rounded-sm cursor-pointer hover:-translate-y-1 flex flex-col justify-between stamp-shadow bb-yellow-hover-glow"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div>
                  <span
                    className="font-mono-code text-xs block mb-3"
                    style={{ color: "var(--bb-gold)" }}
                  >
                    0{idx + 1}.
                  </span>
                  <h3
                    className="font-display text-lg font-bold leading-snug mb-2"
                    style={{ color: "var(--bb-ink)" }}
                  >
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                    {item.description}
                  </p>
                </div>
                <div
                  className="mt-5 pt-3 border-t flex items-center justify-between text-xs font-bold"
                  style={{ borderColor: "var(--bb-border)", color: "var(--bb-ink)" }}
                >
                  <span>Try this prompt</span>
                  <ArrowUpRight
                    size={15}
                    className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    style={{ color: "var(--bb-accent)" }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CHAOS TOYS, FORTUNES & BADGES ================= */}
      <section className="py-12 sm:py-16 px-5 sm:px-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <div className="max-w-7xl mx-auto">
          <ZineChaosToys onLaunchPrompt={onLaunchPrompt} onNavigate={onNavigate} />
        </div>
      </section>

      {/* ================= CAPABILITIES BENTO ================= */}
      <section className="py-16 sm:py-24 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
                Handles crap better than your usual AIs
              </p>
              <h2
                className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
                style={{ color: "var(--bb-ink)" }}
              >
                Built like a Zine, but sadly doesn&apos;t taste like Fine Wine..
              </h2>
            </div>
            <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-start md:items-end gap-2.5 shrink-0">
              <span
                className="inline-block max-w-xs px-3 py-1.5 text-xs font-mono-code font-semibold leading-snug rounded-sm -rotate-1 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "#242321",
                  border: "1.5px solid #242321",
                }}
              >
                It&apos;s still in BETA testing. Isn&apos;t fully smart yet yk
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setSpotlightIndex(0);
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow transition-transform hover:-translate-y-0.5 active:translate-y-0 bb-yellow-hover-glow"
                style={{
                  backgroundColor: "#FFF3B0",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <Play size={14} strokeWidth={2.5} fill="#242321" />
                <span>Launch Feature Tour</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <button
                  key={cap.index}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setSpotlightIndex(idx);
                  }}
                  className={`${cap.span} group text-left w-full p-7 sm:p-8 flex flex-col justify-between cursor-pointer transition-transform hover:-translate-y-1 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5CE42] focus-visible:ring-offset-2 bb-yellow-hover-glow`}
                  style={{
                    backgroundColor: "var(--bb-surface)",
                    border: "1px solid var(--bb-border)",
                  }}
                >
                  <div className="w-full">
                    <div className="flex items-start justify-between gap-4 mb-6">
                      <span className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                        {cap.index} / Capability
                      </span>
                      <div
                        className="w-10 h-10 rounded flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 group-hover:rotate-3"
                        style={{
                          backgroundColor: "var(--bb-accent)",
                          color: "#242321",
                          border: "1.5px solid #242321",
                        }}
                      >
                        <Icon size={19} strokeWidth={2.2} />
                      </div>
                    </div>
                    <div>
                      <h3
                        className="font-display text-2xl font-bold tracking-tight mb-2.5"
                        style={{ color: "var(--bb-ink)" }}
                      >
                        {cap.title}
                      </h3>
                      <p className="text-sm sm:text-base leading-relaxed max-w-xl" style={{ color: "var(--bb-ink-muted)" }}>
                        {cap.copy}
                      </p>
                    </div>
                  </div>
                  <div
                    className="w-full mt-6 pt-3 border-t flex items-center justify-between text-xs font-mono-code font-bold uppercase tracking-wider"
                    style={{ borderColor: "var(--bb-border)", color: "var(--bb-ink)" }}
                  >
                    <span>Watch / Explore</span>
                    <ArrowRight
                      size={15}
                      className="transition-transform group-hover:translate-x-1"
                      style={{ color: "var(--bb-accent)" }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= FEATURE SHOWCASE (Editorial Broadsheet Spread) ================= */}
      <section className="py-16 sm:py-24 px-5 sm:px-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
              My school only toured till Manali, You can tour MY ENRTIRE FRICKIN WORKSPACE! (better than manali trust me heheh)
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
              style={{ color: "var(--bb-ink)" }}
            >
              Everything stays organsized.. unlike ur desk :P
            </h2>
            <p className="text-base leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
              BananaBot keeps your chats saved on Dhyey&apos;s wonderful aura filled majestic server so u don&apos;t loose ur previous chats like you always do LOL
            </p>

            <div className="space-y-4 pt-2">
              {[
                {
                  title: "Switch thinking depth on the fly",
                  desc: "Use it's Deep Reasoning for debugging or proofs (if ur nerdy like me). Use Standard Mode for everyday work (like making the grocery list to forward your wife). Use the Fast Mode if your teacher asks for random assignments ASAP!",
                },
                {
                  title: "Markdown & syntax-highlighted code",
                  desc: "It even supports Excel type shi like Tables, Lists, blockquotes and fenced code blocks render cleanly with a shiny copy button waiting to be clicked like BLOOPP! (If you ever think of bringing the majestic power of BananaBot to your Corporate office)",
                },
                {
                  title: "Three distinct visual themes",
                  desc: `I'm the type of guy that costomizes every little teeny-tiny bit of thing to my own liking, from my desktop to even my socks collection! So if u were also the "Costomizer Colonizer personality" like me then I added 3 lovely themes which are:- Paper on Charcoal, Warm Newsprint and Aged Broadsheet. (Plus some motion and typography controls in the settings if u costomize ur socks as well :D )`,
                },
              ].map((row, i) => (
                <div
                  key={row.title}
                  className="pt-4 border-t"
                  style={{ borderColor: "var(--bb-border)" }}
                >
                  <h3 className="text-sm font-bold mb-1" style={{ color: "var(--bb-ink)" }}>
                    0{i + 1}. {row.title}
                  </h3>
                  <p
                    className="text-[13px] leading-snug"
                    style={{ color: "var(--bb-ink-muted)" }}
                  >
                    {row.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onStartChat}
                className="px-6 py-3 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow hover:-translate-y-0.5 bb-yellow-hover-glow"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                }}
              >
                Open chat workspace
              </button>
              <button
                type="button"
                onClick={() => onNavigate("about")}
                className="px-5 py-3 text-xs font-bold uppercase tracking-wider rounded cursor-pointer transition-colors"
                style={{
                  color: "var(--bb-ink)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                Read the manifesto
              </button>
            </div>
          </div>

          {/* Right Paper-Collage Preview Card */}
          <div className="lg:col-span-6 relative">
            <div
              className="masking-tape absolute -top-3.5 left-1/2 -translate-x-1/2 w-28 h-7 rotate-2 z-10 pointer-events-none"
              aria-hidden="true"
            />
            <div className="paper-sheet torn-card stamp-shadow-lg p-7 sm:p-9 space-y-5 bb-yellow-hover-glow">
              <div
                className="flex items-center justify-between pb-3 border-b text-xs font-mono-code"
                style={{ borderColor: "rgba(36,35,33,0.22)", color: "#6b5539" }}
              >
                <span className="inline-flex items-center gap-2">
                  <ThinkingSticker size={42} tilt="left" />
                  <span>Bananabot Workspace Anatomy</span>
                </span>
                <span>Live SSE</span>
              </div>

              <div className="flex justify-end">
                <div
                  className="max-w-[85%] px-4 py-3 text-sm font-medium rounded-sm stamp-shadow"
                  style={{
                    backgroundColor: "#F5CE42",
                    color: "#242321",
                    border: "1.5px solid #242321",
                  }}
                >
                  Compare hash maps vs binary search trees in a quick table.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div
                  className="w-8 h-8 rounded shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: "#242321" }}
                >
                  <BananaMark size={22} />
                </div>
                <div className="flex-1 min-w-0 space-y-2.5 text-sm" style={{ color: "#242321" }}>
                  <p className="font-bold text-xs uppercase tracking-wider" style={{ color: "#6b5539" }}>
                    Bananabot · Markdown &amp; tables supported
                  </p>
                  <table className="w-full text-xs border-collapse" style={{ borderColor: "rgba(36,35,33,0.28)" }}>
                    <thead>
                      <tr style={{ backgroundColor: "rgba(36,35,33,0.08)" }}>
                        <th className="text-left p-2 border" style={{ borderColor: "rgba(36,35,33,0.24)" }}>Operation</th>
                        <th className="text-left p-2 border" style={{ borderColor: "rgba(36,35,33,0.24)" }}>Hash Map</th>
                        <th className="text-left p-2 border" style={{ borderColor: "rgba(36,35,33,0.24)" }}>Balanced BST</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 border font-medium" style={{ borderColor: "rgba(36,35,33,0.2)" }}>Lookup</td>
                        <td className="p-2 border font-mono-code" style={{ borderColor: "rgba(36,35,33,0.2)" }}>O(1) avg</td>
                        <td className="p-2 border font-mono-code" style={{ borderColor: "rgba(36,35,33,0.2)" }}>O(log n)</td>
                      </tr>
                      <tr>
                        <td className="p-2 border font-medium" style={{ borderColor: "rgba(36,35,33,0.2)" }}>Sorted order</td>
                        <td className="p-2 border" style={{ borderColor: "rgba(36,35,33,0.2)" }}>No</td>
                        <td className="p-2 border" style={{ borderColor: "rgba(36,35,33,0.2)" }}>Yes</td>
                      </tr>
                      <tr>
                        <td className="p-2 border font-medium" style={{ borderColor: "rgba(36,35,33,0.2)" }}>Range queries</td>
                        <td className="p-2 border" style={{ borderColor: "rgba(36,35,33,0.2)" }}>Slow scan</td>
                        <td className="p-2 border font-mono-code" style={{ borderColor: "rgba(36,35,33,0.2)" }}>O(log n + k)</td>
                      </tr>
                    </tbody>
                  </table>
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchPrompt(
                        "Compare hash maps vs balanced binary search trees in a clear table, including worst-case behavior, memory overhead, and when to pick each."
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 cursor-pointer"
                    style={{ color: "#242321" }}
                  >
                    <span>Ask Bananabot this for real</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {spotlightIndex !== null && (
        <Suspense
          fallback={
            <div
              role="status"
              aria-live="polite"
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
            >
              <div
                className="px-5 py-3 rounded-md font-mono-code text-xs font-black uppercase tracking-widest"
                style={{
                  backgroundColor: "#FFFBF2",
                  color: "#242321",
                  border: "2.5px solid #242321",
                  boxShadow: "4px 4px 0 #F5CE42",
                }}
              >
                Opening tour...
              </div>
            </div>
          }
        >
          <FeatureSpotlightModal
            openIndex={spotlightIndex}
            onClose={() => setSpotlightIndex(null)}
            onSelectIndex={setSpotlightIndex}
            onLaunchPrompt={onLaunchPrompt}
          />
        </Suspense>
      )}
    </main>
  );
}

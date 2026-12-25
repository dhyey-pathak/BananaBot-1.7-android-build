import React, { useMemo, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { EXPLORE_CATEGORIES } from "../data/exploreCatalog";

interface ExplorePageProps {
  onLaunchPrompt: (prompt: string) => void;
}

export function ExplorePage({ onLaunchPrompt }: ExplorePageProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXPLORE_CATEGORIES.filter(
      (cat) => activeCategory === "all" || cat.id === activeCategory
    )
      .map((cat) => {
        if (!q) return cat;
        const matchedPrompts = cat.prompts.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.prompt.toLowerCase().includes(q) ||
            cat.name.toLowerCase().includes(q)
        );
        return { ...cat, prompts: matchedPrompts };
      })
      .filter((cat) => cat.prompts.length > 0);
  }, [activeCategory, searchQuery]);

  return (
    <main className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      {/* Masthead */}
      <div className="max-w-3xl mb-10">
        <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
          Prompt archive
        </p>
        <h1
          className="font-display text-4xl sm:text-5xl font-black tracking-tight leading-[1.06]"
          style={{ color: "var(--bb-ink)" }}
        >
          Explore what Bananabot can tackle
        </h1>
        <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
          There&apos;s 9 fields, ready-to-launch prompts. Just click any card to open a fresh conversation and send it straight to BananaBot
        </p>
      </div>

      {/* Search + Category Filter Controls */}
      <div
        className="pb-6 mb-10 border-b space-y-4"
        style={{ borderColor: "var(--bb-border-strong)" }}
      >
        <div className="relative max-w-md">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--bb-ink-subtle)" }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search prompts or topics..."
            aria-label="Search prompts"
            className="w-full pl-10 pr-9 py-2.5 text-sm rounded focus:outline-none"
            style={{
              backgroundColor: "var(--bb-surface)",
              color: "var(--bb-ink)",
              border: "1px solid var(--bb-border-strong)",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
              style={{ color: "var(--bb-ink-subtle)" }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Categories">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
            className="px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer whitespace-nowrap transition-colors"
            style={{
              backgroundColor: activeCategory === "all" ? "var(--bb-accent)" : "var(--bb-surface)",
              color: activeCategory === "all" ? "var(--bb-accent-ink)" : "var(--bb-ink-muted)",
              border:
                activeCategory === "all"
                  ? "1.5px solid #242321"
                  : "1px solid var(--bb-border)",
            }}
          >
            All categories
          </button>
          {EXPLORE_CATEGORIES.map((cat) => {
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(cat.id)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: selected ? "var(--bb-accent)" : "var(--bb-surface)",
                  color: selected ? "var(--bb-accent-ink)" : "var(--bb-ink-muted)",
                  border: selected ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                }}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Sections */}
      {filteredCategories.length === 0 ? (
        <div
          className="p-12 text-center rounded"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "1px solid var(--bb-border)",
          }}
        >
          <p className="font-display text-xl font-bold mb-2" style={{ color: "var(--bb-ink)" }}>
            No matching prompts found
          </p>
          <p className="text-sm mb-4" style={{ color: "var(--bb-ink-muted)" }}>
            Try a different keyword or reset the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveCategory("all");
            }}
            className="px-4 py-2 text-xs font-bold rounded cursor-pointer"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "var(--bb-accent-ink)",
              border: "1.5px solid #242321",
            }}
          >
            Show all prompts
          </button>
        </div>
      ) : (
        <div className="space-y-14">
          {filteredCategories.map((cat) => (
            <section key={cat.id}>
              <div
                className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 mb-6 border-b"
                style={{ borderColor: "var(--bb-border-strong)" }}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-code text-xs" style={{ color: "var(--bb-gold)" }}>
                    {cat.index}.
                  </span>
                  <h2
                    className="font-display text-2xl sm:text-3xl font-bold"
                    style={{ color: "var(--bb-ink)" }}
                  >
                    {cat.name}
                  </h2>
                </div>
                <p className="text-sm" style={{ color: "var(--bb-ink-muted)" }}>
                  {cat.tagline}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {cat.prompts.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onLaunchPrompt(item.prompt)}
                    className="group text-left p-6 rounded-sm flex flex-col justify-between cursor-pointer transition-transform duration-150 hover:-translate-y-1 stamp-shadow"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      border: "1px solid var(--bb-border)",
                    }}
                  >
                    <div>
                      <h3
                        className="font-display text-lg font-bold leading-snug mb-2"
                        style={{ color: "var(--bb-ink)" }}
                      >
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--bb-ink-muted)" }}>
                        {item.description}
                      </p>
                    </div>
                    <div
                      className="pt-3 border-t flex items-center justify-between text-xs font-bold"
                      style={{ borderColor: "var(--bb-border)", color: "var(--bb-ink)" }}
                    >
                      <span>Start conversation</span>
                      <ArrowUpRight
                        size={15}
                        className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        style={{ color: "var(--bb-accent)" }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bottom Quote & Footnote */}
      <div className="mt-16 flex flex-col items-start gap-2.5 max-w-2xl">
        <blockquote
          className="w-full px-6 py-5 rounded-sm font-display italic text-base sm:text-lg leading-relaxed stamp-shadow"
          style={{
            backgroundColor: "var(--bb-surface)",
            color: "var(--bb-ink)",
            border: "1px solid var(--bb-border-strong)",
            borderLeft: "4px solid var(--bb-accent)",
          }}
        >
          &ldquo;Pheww!! took me a while to nerd out all those topics! Heck even I don&apos;t know all these! But you can ofc, just click a topic and BananaBot will be under ur bed if u don&apos;t undertand it*&rdquo;
        </blockquote>
        <div
          className="px-4 py-2 rounded-sm font-mono-code text-[11px] sm:text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--bb-bg-alt)",
            color: "var(--bb-ink-muted)",
            border: "1px solid var(--bb-border)",
          }}
        >
          *don&apos;t worry BananaBot doesn&apos;t bite.. it will guide you step-by-step with your problems :)
        </div>
      </div>
    </main>
  );
}

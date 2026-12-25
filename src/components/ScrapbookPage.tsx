import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Lock,
  LogIn,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import {
  clearAllScrapbookItems,
  deleteScrapbookItem,
  listScrapbookItems,
  updateScrapbookItem,
} from "../lib/scrapbookStore";
import {
  SCRAPBOOK_LABELS,
  type PageId,
  type ScrapbookItemDoc,
  type ScrapbookLabel,
} from "../types";
import { emitComboAction, playZineClickTick, unlockZineBadge } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { ThinkingSticker } from "./ThinkingSticker";

interface PlacedSticker {
  id: string;
  glyph: string;
  x: number;
  y: number;
  rot: number;
}

const STICKER_STORAGE_KEY = "bananabot_scrapbook_stickers_v1";
const STICKER_HMM_KEY = "__HMM__";
const STICKER_PALETTE = [STICKER_HMM_KEY, "🍌", "⭐", "🔥", "📌", "😎", "💥", "📎", "✨"];
const MOOD_BOARD_TAGS: Array<{ label: string; value: "all" | ScrapbookLabel; emoji: string }> = [
  { label: "All Boards", value: "all", emoji: "📚" },
  ...SCRAPBOOK_LABELS.map((lbl, idx) => ({
    label: lbl,
    value: lbl,
    emoji: ["💡", "⚡", "🤣", "📌", "✨"][idx] || "🏷️",
  })),
];

function loadPlacedStickers(): PlacedSticker[] {
  try {
    const raw = localStorage.getItem(STICKER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
  } catch {
    return [];
  }
}

interface ScrapbookPageProps {
  onNavigate: (page: PageId) => void;
}

function formatSavedDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "recently";
  }
}

export function ScrapbookPage({ onNavigate }: ScrapbookPageProps) {
  const { authReady, user, signingIn, signInWithGoogle } = useAuth();

  const [items, setItems] = useState<ScrapbookItemDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<"all" | "snippet" | "answer">("all");
  const [labelFilter, setLabelFilter] = useState<"all" | ScrapbookLabel>("all");
  const [queryText, setQueryText] = useState("");

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [selectedSticker, setSelectedSticker] = useState<string>("🍌");
  const [stickers, setStickers] = useState<PlacedSticker[]>(loadPlacedStickers);

  const handleSlapSticker = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    const next: PlacedSticker = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      glyph: selectedSticker,
      x,
      y,
      rot: Math.round((Math.random() - 0.5) * 28),
    };
    const updated = [...stickers.slice(-23), next];
    setStickers(updated);
    try {
      localStorage.setItem(STICKER_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
    triggerHaptic(8);
    playZineClickTick();
    emitComboAction("Sticker slapped");
    unlockZineBadge("sticker_slapper");
  };

  const handleClearStickers = () => {
    setStickers([]);
    try {
      localStorage.removeItem(STICKER_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3200);
  };

  const loadItems = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listScrapbookItems(user.uid);
      setItems(list);
    } catch {
      setError("Could not load your private Scrapbook right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      void loadItems();
    } else if (!user) {
      setItems([]);
      setConfirmClearAll(false);
    }
  }, [authReady, user, loadItems]);

  const filteredItems = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (labelFilter !== "all" && item.label !== labelFilter) return false;
      if (!q) return true;
      const hay = `${item.content} ${item.note} ${item.authorUsername || ""} ${item.authorDisplayName || ""} ${item.label}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, kindFilter, labelFilter, queryText]);

  const handleLabelChange = async (item: ScrapbookItemDoc, nextLabel: ScrapbookLabel) => {
    if (!user) return;
    setSavingId(item.id);
    try {
      await updateScrapbookItem(user.uid, item.id, { label: nextLabel, note: item.note });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, label: nextLabel, updatedAt: new Date().toISOString() } : it
        )
      );
      showToast(`Moved to "${nextLabel}".`);
    } catch {
      setError("Could not update label right now.");
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveNote = async (item: ScrapbookItemDoc) => {
    if (!user) return;
    setSavingId(item.id);
    try {
      const cleanNote = noteDraft.trim().slice(0, 280);
      await updateScrapbookItem(user.uid, item.id, { label: item.label, note: cleanNote });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, note: cleanNote, updatedAt: new Date().toISOString() } : it
        )
      );
      setEditingNoteId(null);
      setNoteDraft("");
      showToast("Note saved.");
    } catch {
      setError("Could not save note right now.");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    if (!user) return;
    setSavingId(itemId);
    try {
      await deleteScrapbookItem(user.uid, itemId);
      setItems((prev) => prev.filter((it) => it.id !== itemId));
      showToast("Removed from Scrapbook.");
    } catch {
      setError("Could not remove item right now.");
    } finally {
      setSavingId(null);
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    setClearingAll(true);
    setError(null);
    try {
      await clearAllScrapbookItems(user.uid);
      setItems([]);
      setConfirmClearAll(false);
      showToast("Scrapbook cleared.");
    } catch {
      setError("Could not clear your Scrapbook right now.");
    } finally {
      setClearingAll(false);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16 text-center">
        <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
          Opening your Scrapbook...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-2xl mx-auto px-5 sm:px-8 py-16">
        <div
          className="paper-sheet torn-card stamp-shadow-lg px-7 py-10 text-center space-y-5"
          style={{ border: "2.5px solid #242321", color: "#242321" }}
        >
          <Lock size={40} className="mx-auto" style={{ color: "#856B4F" }} />
          <h1 className="font-display text-3xl font-black">Private Scrapbook</h1>
          <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "#554635" }}>
            Sign in with Google to keep your own private shelf of saved Snippets and BananaBot answers. Nobody else—not even admins or BananaBot—can see what you save here.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-60 focus:outline-none focus:ring-2"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              <LogIn size={14} />
              <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="px-4 py-2.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: "#FFFDF5",
                color: "#242321",
                borderColor: "#856B4F",
              }}
            >
              Open Chat
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p
            className="font-mono-code text-xs uppercase tracking-widest flex items-center gap-1.5"
            style={{ color: "var(--bb-gold)" }}
          >
            <Lock size={12} />
            <span>Private to your account · Never public or sent to BananaBot</span>
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-black tracking-tight"
            style={{ color: "var(--bb-ink)" }}
          >
            Scrapbook
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void loadItems()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded border cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2"
            style={{
              backgroundColor: "var(--bb-surface)",
              borderColor: "var(--bb-border-strong)",
              color: "var(--bb-ink)",
            }}
          >
            <RefreshCw size={12} />
            <span>Refresh</span>
          </button>
          {items.length > 0 && !confirmClearAll && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded border cursor-pointer focus:outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-danger)",
                color: "var(--bb-danger)",
              }}
            >
              <Trash2 size={12} />
              <span>Clear all</span>
            </button>
          )}
        </div>
      </header>

      {confirmClearAll && (
        <div
          role="region"
          aria-label="Confirm clearing Scrapbook"
          className="rounded-md p-4 border-2 flex flex-wrap items-center justify-between gap-3 bb-panel-enter"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
          }}
        >
          <p className="text-xs sm:text-sm font-semibold" style={{ color: "var(--bb-ink)" }}>
            Delete all {items.length} saved {items.length === 1 ? "item" : "items"} from your Scrapbook? This cannot be undone.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={clearingAll}
              onClick={() => void handleClearAll()}
              className="px-3.5 py-1.5 text-xs font-extrabold rounded cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--bb-danger)",
                color: "#FFFFFF",
              }}
            >
              {clearingAll ? "Clearing..." : "Yes, clear all"}
            </button>
            <button
              type="button"
              disabled={clearingAll}
              onClick={() => setConfirmClearAll(false)}
              className="px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="px-4 py-2 rounded border text-xs font-bold"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "var(--bb-accent-ink)",
            borderColor: "#242321",
          }}
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded border flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadItems()}
            className="underline font-bold cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {/* Filter & search controls */}
      <section
        className="rounded-md p-4 border space-y-3"
        style={{
          backgroundColor: "var(--bb-surface)",
          borderColor: "var(--bb-border-strong)",
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-6 relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--bb-ink-subtle)" }}
            />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Filter your saved text, notes, or @authors..."
              aria-label="Filter Scrapbook items"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded border"
              style={{
                backgroundColor: "var(--bb-bg)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as "all" | "snippet" | "answer")}
              aria-label="Filter by saved item type"
              className="w-full px-2.5 py-2 text-xs font-semibold rounded border"
              style={{
                backgroundColor: "var(--bb-bg)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            >
              <option value="all">All types ({items.length})</option>
              <option value="snippet">
                Snippets ({items.filter((i) => i.kind === "snippet").length})
              </option>
              <option value="answer">
                Answers ({items.filter((i) => i.kind === "answer").length})
              </option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value as "all" | ScrapbookLabel)}
              aria-label="Filter by Scrapbook label"
              className="w-full px-2.5 py-2 text-xs font-semibold rounded border"
              style={{
                backgroundColor: "var(--bb-bg)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            >
              <option value="all">All labels</option>
              {SCRAPBOOK_LABELS.map((lbl) => (
                <option key={lbl} value={lbl}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mood Board Quick Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1" role="group" aria-label="Scrapbook Mood Boards">
          {MOOD_BOARD_TAGS.map((mb) => {
            const active = labelFilter === mb.value;
            return (
              <button
                key={mb.value}
                type="button"
                aria-pressed={active}
                onClick={() => setLabelFilter(mb.value)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: active ? "#F5CE42" : "var(--bb-bg)",
                  color: active ? "#242321" : "var(--bb-ink-muted)",
                  border: active ? "1.5px solid #242321" : "1px solid var(--bb-border-strong)",
                }}
              >
                <span aria-hidden="true">{mb.emoji}</span>
                <span>{mb.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Slap-a-Sticker Corkboard (Local Only) */}
      <section
        className="rounded-md p-3.5 border-2 space-y-2.5"
        style={{
          backgroundColor: "var(--bb-surface)",
          borderColor: "var(--bb-border-strong)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase"
              style={{ backgroundColor: "#F5CE42", color: "#242321", border: "1px solid #242321" }}
            >
              Sticker Board
            </span>
            <span className="text-xs font-semibold" style={{ color: "var(--bb-ink-muted)" }}>
              Pick a sticker &amp; tap the sheet (saved locally)
            </span>
          </div>
          {stickers.length > 0 && (
            <button
              type="button"
              onClick={handleClearStickers}
              className="font-mono-code text-[10px] font-bold underline cursor-pointer"
              style={{ color: "var(--bb-ink-subtle)" }}
            >
              Peel all off
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {STICKER_PALETTE.map((glyph) => {
            const active = selectedSticker === glyph;
            return (
              <button
                key={glyph}
                type="button"
                aria-label={glyph === STICKER_HMM_KEY ? "Select Thinking sticker" : `Select sticker ${glyph}`}
                aria-pressed={active}
                onClick={() => {
                  setSelectedSticker(glyph);
                  if (glyph === STICKER_HMM_KEY) unlockZineBadge("suspiciously_thoughtful");
                }}
                className="w-8 h-8 rounded text-base flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                style={{
                  backgroundColor: active ? "#FFF3B0" : "var(--bb-bg)",
                  border: active ? "2px solid #242321" : "1px solid var(--bb-border)",
                  boxShadow: active ? "2px 2px 0 #242321" : "none",
                }}
              >
                {glyph === STICKER_HMM_KEY ? <ThinkingSticker size={32} tilt="none" /> : glyph}
              </button>
            );
          })}
        </div>
        <div
          onClick={handleSlapSticker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              const next: PlacedSticker = {
                id: `${Date.now()}`,
                glyph: selectedSticker,
                x: 20 + Math.random() * 60,
                y: 25 + Math.random() * 50,
                rot: Math.round((Math.random() - 0.5) * 28),
              };
              const updated = [...stickers.slice(-23), next];
              setStickers(updated);
              try {
                localStorage.setItem(STICKER_STORAGE_KEY, JSON.stringify(updated));
              } catch {
                // ignore
              }
              unlockZineBadge("sticker_slapper");
            }
          }}
          aria-label="Slap selected sticker onto zine corkboard"
          className="relative h-24 sm:h-28 rounded-sm border-2 border-dashed overflow-hidden cursor-crosshair select-none"
          style={{
            backgroundColor: "#FFFBF2",
            borderColor: "#856B4F",
          }}
        >
          {stickers.length === 0 ? (
            <div className="h-full flex items-center justify-center gap-1.5 text-xs font-mono-code font-semibold text-[#856B4F]">
              <span>Tap anywhere here to slap</span>
              {selectedSticker === STICKER_HMM_KEY ? <ThinkingSticker size={44} bob /> : <span>{selectedSticker}</span>}
            </div>
          ) : (
            stickers.map((s) => (
              <span
                key={s.id}
                aria-hidden="true"
                className="absolute text-2xl sm:text-3xl pointer-events-none drop-shadow-[1px_2px_0_rgba(36,35,33,0.3)]"
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
                }}
              >
                {s.glyph === STICKER_HMM_KEY ? <ThinkingSticker size={64} tilt="none" /> : s.glyph}
              </span>
            ))
          )}
        </div>
      </section>

      {/* Content states */}
      {loading ? (
        <div className="space-y-3" aria-live="polite">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="h-28 rounded-md border motion-safe:animate-pulse"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border)",
              }}
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div
          className="p-10 rounded-md border text-center space-y-3"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border)",
          }}
        >
          <Bookmark size={28} className="mx-auto" style={{ color: "var(--bb-ink-subtle)" }} />
          <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            {items.length === 0 ? "Your Scrapbook is empty" : "No matching saved items"}
          </h2>
          <p className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            {items.length === 0
              ? "Click Save on any BananaBot answer or active Snippet to tuck it safely onto this private shelf. Nothing here is shared publicly or posted to Snippets."
              : "Try clearing your search or switching the type and label filters."}
          </p>
          {items.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("chat")}
                className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                }}
              >
                Open Chat
              </button>
              <button
                type="button"
                onClick={() => onNavigate("snippets")}
                className="px-4 py-2 text-xs font-bold rounded border cursor-pointer"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              >
                Browse Snippets
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const isEditingNote = editingNoteId === item.id;
            const busy = savingId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-md p-5 space-y-3 border"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border-strong)",
                  borderLeft:
                    item.kind === "snippet"
                      ? "4px solid var(--bb-accent)"
                      : "4px solid var(--bb-gold)",
                }}
              >
                {/* Meta header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className="inline-flex items-center gap-1 font-mono-code text-[11px] uppercase tracking-wider font-bold"
                      style={{ color: "var(--bb-gold)" }}
                    >
                      {item.kind === "snippet" ? <MessageSquare size={12} /> : <Sparkles size={12} />}
                      {item.kind === "snippet" ? "Snippet" : "BananaBot answer"}
                    </span>
                    {item.authorUsername && (
                      <span className="font-bold" style={{ color: "var(--bb-ink)" }}>
                        @{item.authorUsername}
                      </span>
                    )}
                    {item.topic && (
                      <span className="font-mono-code text-[10px]" style={{ color: "var(--bb-ink-subtle)" }}>
                        ({item.topic})
                      </span>
                    )}
                    <span className="text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                      · Saved {formatSavedDate(item.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={item.label}
                      disabled={busy}
                      onChange={(e) => void handleLabelChange(item, e.target.value as ScrapbookLabel)}
                      aria-label={`Label for saved ${item.kind}`}
                      className="px-2 py-1 text-[11px] font-bold rounded border cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        borderColor: "var(--bb-border-strong)",
                        color: "var(--bb-ink)",
                      }}
                    >
                      {SCRAPBOOK_LABELS.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(item.id)}
                      title="Remove from Scrapbook"
                      aria-label="Remove from Scrapbook"
                      className="p-1.5 rounded cursor-pointer hover:bg-black/10 disabled:opacity-50 focus:outline-none focus:ring-2"
                      style={{ color: "var(--bb-danger)" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Saved content */}
                <p
                  className="text-sm leading-relaxed whitespace-pre-wrap break-words"
                  style={{ color: "var(--bb-ink)" }}
                >
                  {item.content}
                </p>

                {/* Personal note editor */}
                {isEditingNote ? (
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--bb-border)" }}>
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add a private note for yourself (max 280 characters)..."
                      aria-label="Private note for this saved item"
                      className="w-full px-3 py-2 text-xs rounded border resize-none"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        borderColor: "var(--bb-border-strong)",
                        color: "var(--bb-ink)",
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-[10px]" style={{ color: "var(--bb-ink-subtle)" }}>
                        {noteDraft.length}/280
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNoteDraft("");
                          }}
                          className="px-2.5 py-1 text-xs font-bold rounded border cursor-pointer"
                          style={{
                            borderColor: "var(--bb-border-strong)",
                            color: "var(--bb-ink-muted)",
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveNote(item)}
                          className="px-3 py-1 text-xs font-extrabold rounded cursor-pointer stamp-shadow disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--bb-accent)",
                            color: "var(--bb-accent-ink)",
                            border: "1.5px solid #242321",
                          }}
                        >
                          Save note
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{ borderColor: "var(--bb-border)" }}
                  >
                    <div className="min-w-0 flex-1">
                      {item.note ? (
                        <p className="italic break-words" style={{ color: "var(--bb-ink-muted)" }}>
                          Note: {item.note}
                        </p>
                      ) : (
                        <span style={{ color: "var(--bb-ink-subtle)" }}>No private note yet.</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(item.id);
                          setNoteDraft(item.note);
                        }}
                        className="font-bold underline underline-offset-2 cursor-pointer"
                        style={{ color: "var(--bb-ink-muted)" }}
                      >
                        {item.note ? "Edit note" : "Add note"}
                      </button>
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          className="inline-flex items-center gap-1 font-mono-code text-[11px] underline underline-offset-2 hover:opacity-80"
                          style={{ color: "var(--bb-gold)" }}
                        >
                          <span>Original</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

import React from "react";
import { Check, Heart, MessageSquare, Newspaper, RefreshCw, ShieldCheck } from "lucide-react";
import { SnippetCard } from "./SnippetCard";
import type { WeeklyPeelRecap } from "../lib/snippetsStore";
import {
  SNIPPET_TOPICS_META,
  type PageId,
  type PublicProfile,
  type ReportTargetType,
  type SnippetDoc,
  type SnippetTopic,
} from "../types";

interface WeeklyPeelSectionProps {
  recap: WeeklyPeelRecap | null;
  loading: boolean;
  error: string | null;
  myOptIn: boolean;
  togglingOptIn: boolean;
  optInError: string | null;
  onToggleOptIn: () => void;
  onRefresh: () => void;
  onOpenBunch: (topic: SnippetTopic) => void;
  onNavigate: (page: PageId) => void;
  myProfile: PublicProfile | null;
  isAdmin: boolean;
  blockedUids: Set<string>;
  mutedUids: Set<string>;
  profilesCache: Record<string, PublicProfile>;
  onViewProfile: (username: string) => void;
  onEdit: (snippetId: string, nextContent: string) => Promise<void>;
  onDelete: (snippetId: string) => Promise<void>;
  onAdminVisibility?: (snippetId: string, next: "active" | "hidden" | "removed") => Promise<void>;
  onAdminToggleDemo?: (snippetId: string, nextDemo: boolean) => Promise<void>;
  onAdminUpdatePersonaBadge?: (snippetId: string, nextBadge: string) => Promise<void>;
  onBlock: (targetUid: string, targetUsername: string) => Promise<void>;
  onMute: (targetUid: string, targetUsername: string) => Promise<void>;
  onRequestReport: (target: {
    targetType: ReportTargetType;
    targetId: string;
    snippetId?: string;
    targetAuthorId: string;
    targetUsername: string;
    label: string;
  }) => void;
  onAskAboutSnippet?: (snippet: SnippetDoc) => void;
}

function formatDateRange(startIso?: string, endIso?: string): string {
  if (!startIso || !endIso) return "Past 7 days";
  try {
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
    return `${new Date(startIso).toLocaleDateString(undefined, opts)} – ${new Date(endIso).toLocaleDateString(undefined, opts)}`;
  } catch {
    return "Past 7 days";
  }
}

export function WeeklyPeelSection({
  recap,
  loading,
  error,
  myOptIn,
  togglingOptIn,
  optInError,
  onToggleOptIn,
  onRefresh,
  onOpenBunch,
  onNavigate,
  myProfile,
  isAdmin,
  blockedUids,
  mutedUids,
  profilesCache,
  onViewProfile,
  onEdit,
  onDelete,
  onAdminVisibility,
  onAdminToggleDemo,
  onAdminUpdatePersonaBadge,
  onBlock,
  onMute,
  onRequestReport,
  onAskAboutSnippet,
}: WeeklyPeelSectionProps) {
  const mergedProfiles = recap
    ? { ...profilesCache, ...recap.profilesCache }
    : profilesCache;
  const visibleEntries = recap
    ? recap.entries.filter((entry) => {
        if (entry.snippet.visibility !== "active") return false;
        if (blockedUids.has(entry.snippet.authorId) || mutedUids.has(entry.snippet.authorId)) {
          return false;
        }
        if (myProfile && entry.snippet.authorId === myProfile.uid) {
          return myOptIn === true;
        }
        const author = mergedProfiles[entry.snippet.authorId];
        return Boolean(author && author.status === "active" && author.weeklyPeelOptIn === true);
      })
    : [];

  return (
    <section aria-labelledby="weekly-peel-heading" className="space-y-6">
      {/* Zine masthead */}
      <div
        className="rounded-md overflow-hidden stamp-shadow-lg"
        style={{
          backgroundColor: "#FFFBF2",
          border: "2.5px solid #242321",
          color: "#242321",
        }}
      >
        <div
          className="px-5 sm:px-7 py-5 border-b-2 flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: "#F5CE42",
            borderColor: "#242321",
          }}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-black uppercase tracking-[0.18em]">
              <Newspaper size={14} />
              <span>Zine Recap · {formatDateRange(recap?.windowStartIso, recap?.windowEndIso)}</span>
            </div>
            <h2
              id="weekly-peel-heading"
              className="font-display text-3xl sm:text-4xl font-black leading-none tracking-tight"
            >
              The Weekly Peel
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2"
            style={{
              backgroundColor: "#242321",
              color: "#F5CE42",
            }}
          >
            <RefreshCw size={12} />
            <span>{loading ? "Refreshing..." : "Refresh issue"}</span>
          </button>
        </div>

        {/* Cream editorial body with opt-in control */}
        <div
          className="px-5 sm:px-7 py-5 space-y-4"
          style={{
            backgroundColor: "#F4EBDD",
            borderLeft: "6px solid #856B4F",
            color: "#2B241C",
          }}
        >
          <p className="text-xs sm:text-sm leading-relaxed">
            A weekly round-up of the most liked and discussed public Snippets from active invited members.{" "}
            <strong style={{ color: "#242321" }}>Strict opt-in only:</strong>{" "}
            posts appear here <em>only</em> if their author explicitly opts in. Hidden, deleted, blocked, muted, and suspended accounts are always excluded, and every count is real.
          </p>

          <div
            className="rounded border-2 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: "#FFFBF2",
              borderColor: "#242321",
            }}
          >
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <ShieldCheck size={17} className="shrink-0 mt-0.5" style={{ color: "#856B4F" }} />
              <div className="space-y-0.5">
                <p className="font-bold" style={{ color: "#242321" }}>
                  Your status:{" "}
                  {myOptIn ? "Opted in (your public Snippets may appear)" : "Opted out (your Snippets are excluded)"}
                </p>
                <p className="text-xs" style={{ color: "#554635" }}>
                  You can also change this anytime in{" "}
                  <button
                    type="button"
                    onClick={() => onNavigate("profile")}
                    className="font-bold underline underline-offset-2 cursor-pointer"
                  >
                    My Profile
                  </button>
                  .
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleOptIn}
              disabled={togglingOptIn}
              aria-pressed={myOptIn}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-50 shrink-0 focus:outline-none focus:ring-2"
              style={{
                backgroundColor: myOptIn ? "#242321" : "#F5CE42",
                color: myOptIn ? "#F5CE42" : "#242321",
                border: "2px solid #242321",
              }}
            >
              {myOptIn && <Check key="opted-in" size={13} className="bb-action-pop" />}
              <span>
                {togglingOptIn
                  ? "Saving..."
                  : myOptIn
                    ? "Opt out now"
                    : "Opt in to Weekly Peel"}
              </span>
            </button>
          </div>

          {optInError && (
            <p role="alert" className="text-xs font-bold text-red-800">
              {optInError}
            </p>
          )}
        </div>
      </div>

      {/* Recap content states */}
      {error ? (
        <div
          role="alert"
          className="p-5 rounded border text-sm space-y-3"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
            style={{ borderColor: "var(--bb-danger)", color: "var(--bb-danger)" }}
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-32 rounded-md border motion-safe:animate-pulse"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border)",
              }}
            />
          ))}
        </div>
      ) : !recap || visibleEntries.length === 0 ? (
        <div
          className="p-8 sm:p-10 rounded-md border text-center space-y-2.5"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border)",
          }}
        >
          <Newspaper size={30} className="mx-auto" style={{ color: "var(--bb-ink-subtle)" }} />
          <h3 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            Quiet week on the Peel press
          </h3>
          <p className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            No opted-in members have published active Snippets in the past 7 days yet. We never backfill or fabricate entries—check back once opted-in members post!
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {recap.usedIndexFallback && (
            <p className="text-[11px] font-mono-code" style={{ color: "var(--bb-ink-subtle)" }}>
              Compiled from newest loaded active posts.
            </p>
          )}

          {/* Bunch breakdown from eligible opted-in posts */}
          {recap.featuredBunches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-code text-[10px] font-bold uppercase tracking-widest mr-1"
                style={{ color: "var(--bb-gold)" }}
              >
                Active Bunches this week:
              </span>
              {recap.featuredBunches.map((item) => {
                const label =
                  SNIPPET_TOPICS_META.find((t) => t.id === item.topic)?.label || item.topic;
                return (
                  <button
                    key={item.topic}
                    type="button"
                    onClick={() => onOpenBunch(item.topic)}
                    className="px-2.5 py-1 text-xs font-bold rounded border cursor-pointer hover:opacity-85 focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      color: "var(--bb-ink)",
                      borderColor: "var(--bb-border-strong)",
                    }}
                  >
                    {label} ({item.count})
                  </button>
                );
              })}
            </div>
          )}

          <p className="font-mono-code text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
            Showing {visibleEntries.length} opted-in{" "}
            {visibleEntries.length === 1 ? "Snippet" : "Snippets"} from the past 7 days (ranked by real likes &amp; replies).
          </p>

          <div className="space-y-4">
            {visibleEntries.map((entry, idx) => (
              <div key={entry.snippet.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="inline-flex items-center gap-2">
                    <span
                      className="font-mono-code text-xs font-black px-2 py-0.5 rounded"
                      style={{
                        backgroundColor: "var(--bb-accent)",
                        color: "#242321",
                        border: "1.5px solid #242321",
                      }}
                    >
                      #{String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      className="font-mono-code text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--bb-gold)" }}
                    >
                      {SNIPPET_TOPICS_META.find((t) => t.id === entry.snippet.topic)?.label ||
                        entry.snippet.topic}
                    </span>
                  </div>
                  <div
                    className="inline-flex items-center gap-3 font-mono-code text-[11px] tabular-nums"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Heart size={11} /> {entry.likeCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare size={11} /> {entry.commentCount}
                    </span>
                    <a
                      href={`#/s/${encodeURIComponent(entry.snippet.id)}`}
                      className="underline underline-offset-2 font-bold hover:opacity-80"
                      style={{ color: "var(--bb-ink)" }}
                    >
                      Permalink
                    </a>
                  </div>
                </div>

                <SnippetCard
                  snippet={entry.snippet}
                  authorProfile={mergedProfiles[entry.snippet.authorId]}
                  myProfile={myProfile}
                  isAdmin={isAdmin}
                  blockedUids={blockedUids}
                  mutedUids={mutedUids}
                  onViewProfile={onViewProfile}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onAdminVisibility={onAdminVisibility}
                  onAdminToggleDemo={onAdminToggleDemo}
                  onAdminUpdatePersonaBadge={onAdminUpdatePersonaBadge}
                  onBlock={onBlock}
                  onMute={onMute}
                  onRequestReport={onRequestReport}
                  onAskAboutSnippet={onAskAboutSnippet}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Film,
  Flag,
  Heart,
  Laugh,
  MessageSquare,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { getSnippetAuthorDisplay } from "../lib/housePersonas";
import { MemberAvatar } from "./BananaAvatars";
import { formatRelativeTime } from "./SnippetCard";
import { SnideoPlayer } from "./SnideoPlayer";
import { isSafeSnippetImageDataUrl } from "../lib/snippetImageUpload";
import { isSafeSnippetVideoDataUrl } from "../lib/memeVideoUpload";
import {
  ZINE_STAMPS,
  getSavedZineStamp,
  toggleSavedZineStamp,
  triggerHaptic,
  type ZineStampId,
} from "../lib/zineMood";
import { emitComboAction, recordZineStat } from "../lib/livelinessPrefs";
import { validateSnippetTextOnServer } from "../lib/api";
import {
  createSnippetComment,
  deleteSnippetComment,
  getActiveCommentCount,
  getLikeStatusAndCount,
  getProfilesByUids,
  likeSnippet,
  listSnippetComments,
  unlikeSnippet,
} from "../lib/snippetsStore";
import {
  deleteScrapbookItem,
  getSnippetScrapbookId,
  isScrapbookItemSaved,
  saveSnippetToScrapbook,
} from "../lib/scrapbookStore";
import type {
  PublicProfile,
  ReportTargetType,
  SnippetCommentDoc,
  SnippetDoc,
} from "../types";

interface MemeChillViewerProps {
  items: SnippetDoc[];
  index: number;
  hasMore: boolean;
  loadingMore: boolean;
  profilesCache: Record<string, PublicProfile>;
  myProfile: PublicProfile | null;
  isAdmin: boolean;
  blockedUids: Set<string>;
  mutedUids: Set<string>;
  onChangeIndex: (nextIndex: number) => void;
  onLoadMore: () => void;
  onExit: () => void;
  onViewProfile: (username: string) => void;
  onRequestReport: (target: {
    targetType: ReportTargetType;
    targetId: string;
    snippetId?: string;
    targetAuthorId: string;
    targetUsername: string;
    label: string;
  }) => void;
}

export function MemeChillViewer({
  items,
  index,
  hasMore,
  loadingMore,
  profilesCache,
  myProfile,
  isAdmin,
  blockedUids,
  mutedUids,
  onChangeIndex,
  onLoadMore,
  onExit,
  onViewProfile,
  onRequestReport,
}: MemeChillViewerProps) {
  const [channel, setChannel] = useState<"all" | "snideos" | "picks" | "fresh">("all");
  const [sprintOpen, setSprintOpen] = useState(false);
  const [sprintRatings, setSprintRatings] = useState<Record<string, "hof" | "jail">>({});
  const filteredItems = React.useMemo(() => {
    if (channel === "snideos") return items.filter((it) => Boolean(it.videoData));
    if (channel === "picks") return items.filter((it) => Boolean(it.isDemo));
    if (channel === "fresh") return [...items].slice(0, 8);
    return items;
  }, [channel, items]);
  const displayItems = filteredItems.length > 0 ? filteredItems : items;
  const safeIndex = displayItems.length > 0 ? Math.min(Math.max(0, index), displayItems.length - 1) : 0;
  const meme = displayItems[safeIndex] || null;
  const authorProfile = meme ? profilesCache[meme.authorId] : undefined;

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [likeBusy, setLikeBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<SnippetCommentDoc[]>([]);
  const [commentAuthors, setCommentAuthors] = useState<Record<string, PublicProfile>>({});
  const [commentCount, setCommentCount] = useState<number | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const [activeStamp, setActiveStamp] = useState<ZineStampId | null>(() =>
    meme ? getSavedZineStamp(meme.id, myProfile?.uid) : null
  );

  useEffect(() => {
    setActiveStamp(meme ? getSavedZineStamp(meme.id, myProfile?.uid) : null);
  }, [meme?.id, myProfile?.uid]);

  const goPrev = useCallback(() => {
    if (displayItems.length <= 1) return;
    triggerHaptic(8);
    recordZineStat("chillViewed", 1);
    onChangeIndex(safeIndex > 0 ? safeIndex - 1 : displayItems.length - 1);
  }, [displayItems.length, onChangeIndex, safeIndex]);

  const goNext = useCallback(() => {
    if (displayItems.length === 0) return;
    if (safeIndex < displayItems.length - 1) {
      triggerHaptic(8);
      recordZineStat("chillViewed", 1);
      const next = safeIndex + 1;
      onChangeIndex(next);
      if (hasMore && !loadingMore && next >= displayItems.length - 2) {
        onLoadMore();
      }
      return;
    }
    if (hasMore && !loadingMore) {
      onLoadMore();
      return;
    }
    if (displayItems.length > 1) {
      triggerHaptic(8);
      recordZineStat("chillViewed", 1);
      onChangeIndex(0);
    }
  }, [displayItems.length, hasMore, loadingMore, onChangeIndex, onLoadMore, safeIndex]);

  // Lock background page scroll while Chill Mode is open and focus Exit button
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Keyboard navigation: ← / → to browse, Esc to exit Chill Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "Escape") {
        e.preventDefault();
        if (commentsOpen) setCommentsOpen(false);
        else onExit();
        return;
      }
      if (inInput) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commentsOpen, goNext, goPrev, onExit]);

  // Load real like/comment/scrapbook state whenever active meme changes
  useEffect(() => {
    if (!meme) return;
    let cancelled = false;
    setActionError(null);
    setCommentsOpen(false);
    setComments([]);
    setCommentError(null);
    setCommentText("");

    void Promise.all([
      getLikeStatusAndCount(meme.id, myProfile?.uid || null),
      getActiveCommentCount(meme.id),
      myProfile
        ? isScrapbookItemSaved(myProfile.uid, getSnippetScrapbookId(meme.id)).catch(() => false)
        : Promise.resolve(false),
    ]).then(([likeRes, cmtCount, isSaved]) => {
      if (cancelled) return;
      setLiked(likeRes.liked);
      setLikeCount(likeRes.count);
      setCommentCount(cmtCount);
      setSaved(isSaved);
    });

    return () => {
      cancelled = true;
    };
  }, [meme?.id, myProfile?.uid]);

  const loadComments = useCallback(async () => {
    if (!meme) return;
    setLoadingComments(true);
    setCommentError(null);
    try {
      const list = await listSnippetComments(meme.id);
      const authorMap = await getProfilesByUids(list.map((c) => c.authorId));
      setComments(list);
      setCommentAuthors(authorMap);
      setCommentCount(list.filter((c) => c.visibility === "active").length);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Could not load replies.");
    } finally {
      setLoadingComments(false);
    }
  }, [isAdmin, meme]);

  const handleToggleComments = () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) void loadComments();
  };

  const handleToggleLike = async () => {
    if (!meme || !myProfile || likeBusy) return;
    setLikeBusy(true);
    setActionError(null);
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(Math.max(0, prevCount + (prevLiked ? -1 : 1)));
    try {
      if (prevLiked) await unlikeSnippet(meme.id, myProfile.uid);
      else await likeSnippet(meme.id, myProfile.uid);
    } catch (err) {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      setActionError(err instanceof Error ? err.message : "Could not update like.");
    } finally {
      setLikeBusy(false);
    }
  };

  const handleToggleSave = async () => {
    if (!meme || !myProfile || saveBusy) return;
    setSaveBusy(true);
    setActionError(null);
    try {
      if (saved) {
        await deleteScrapbookItem(myProfile.uid, getSnippetScrapbookId(meme.id));
        setSaved(false);
      } else {
        await saveSnippetToScrapbook(myProfile.uid, meme, "Saved");
        setSaved(true);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update Scrapbook.");
    } finally {
      setSaveBusy(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meme || !myProfile || postingComment) return;
    const raw = commentText.trim();
    if (!raw) return;
    setPostingComment(true);
    setCommentError(null);
    try {
      const checked = await validateSnippetTextOnServer({ text: raw, kind: "comment" });
      if (!checked.ok || !checked.text) {
        setCommentError(checked.error || "Please use plain text only.");
        return;
      }
      const created = await createSnippetComment({
        snippetId: meme.id,
        authorProfile: myProfile,
        content: checked.text,
      });
      setComments((prev) => [...prev, created]);
      setCommentAuthors((prev) => ({ ...prev, [myProfile.uid]: myProfile }));
      setCommentCount((prev) => (prev === null ? 1 : prev + 1));
      setCommentText("");
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Could not post reply.");
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!meme) return;
    try {
      await deleteSnippetComment(meme.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((prev) => (prev === null ? 0 : Math.max(0, prev - 1)));
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Could not delete reply.");
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    const startY = touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (startX === null || startY === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  if (!meme) {
    return null;
  }

  const author = getSnippetAuthorDisplay(meme, authorProfile);
  const username = author.handle;
  const displayName = author.displayName;
  const mediaAllowed =
    !blockedUids.has(meme.authorId) &&
    !mutedUids.has(meme.authorId) &&
    !(authorProfile && authorProfile.status === "suspended") &&
    (isAdmin || meme.visibility === "active");

  const safeImage = isSafeSnippetImageDataUrl(meme.imageData, { allowAdminSize: true }) && mediaAllowed ? meme.imageData : null;
  const safeVideo =
    isSafeSnippetVideoDataUrl(meme.videoData, meme.videoMimeType, { allowAdminSize: true }) && mediaAllowed
      ? meme.videoData
      : null;

  const visibleComments = comments.filter((c) => {
    if (!isAdmin && c.visibility !== "active") return false;
    if (blockedUids.has(c.authorId) || mutedUids.has(c.authorId)) return false;
    const auth = commentAuthors[c.authorId];
    if (auth && auth.status === "suspended") return false;
    return true;
  });

  const canNavigate = displayItems.length > 1 || hasMore;

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chill Mode meme viewer"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bb-modal-enter bb-chill-overlay"
      style={{ backgroundColor: "rgba(24, 22, 19, 0.96)", color: "#F4EBDD" }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Compact Single-Row Top Bar */}
      <div
        className="px-3.5 sm:px-6 py-2 min-h-[48px] flex items-center justify-between gap-2 sm:gap-3 border-b shrink-0"
        style={{ borderColor: "rgba(245, 206, 66, 0.28)", backgroundColor: "#1F1D1A" }}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm font-mono-code text-[11px] font-extrabold uppercase tracking-wider shrink-0"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            <Laugh size={12} aria-hidden="true" />
            <span>Chill Mode</span>
          </span>
          <span
            className="font-mono-code text-xs font-bold tabular-nums shrink-0"
            style={{ color: "#F4EBDD" }}
            aria-live="polite"
          >
            {safeIndex + 1} / {displayItems.length}
            {hasMore && channel === "all" ? "+" : ""}
          </span>
          <div className="hidden md:flex items-center gap-1 ml-1" role="tablist" aria-label="Chill Mode mood channels">
            {(
              [
                { id: "all", label: "All" },
                { id: "snideos", label: "Snideos" },
                { id: "picks", label: "Admin Picks" },
                { id: "fresh", label: "Fresh" },
              ] as const
            ).map((ch) => (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={channel === ch.id}
                onClick={() => {
                  setChannel(ch.id);
                  onChangeIndex(0);
                }}
                className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-bold uppercase cursor-pointer border"
                style={{
                  backgroundColor: channel === ch.id ? "#F5CE42" : "transparent",
                  color: channel === ch.id ? "#242321" : "#F4EBDD",
                  borderColor: channel === ch.id ? "#242321" : "rgba(244,235,221,0.28)",
                }}
              >
                {ch.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSprintOpen((v) => !v)}
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase cursor-pointer border"
            style={{
              backgroundColor: sprintOpen ? "#FFF3B0" : "#2E2B27",
              color: sprintOpen ? "#242321" : "#F5CE42",
              borderColor: "#F5CE42",
            }}
          >
            {sprintOpen ? "Hide Podium" : "Rate Sprint"}
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canNavigate && (
            <div className="hidden sm:flex items-center gap-1.5 mr-1">
              <button
                type="button"
                disabled={displayItems.length <= 1}
                onClick={goPrev}
                aria-label="Previous meme"
                className="bb-yellow-hover-glow inline-flex items-center justify-center gap-0.5 min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer border disabled:opacity-40"
                style={{
                  backgroundColor: "#2E2B27",
                  borderColor: "rgba(244, 235, 221, 0.3)",
                  color: "#F4EBDD",
                }}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span className="hidden md:inline">Prev</span>
              </button>
              <button
                type="button"
                disabled={loadingMore && safeIndex >= displayItems.length - 1}
                onClick={goNext}
                aria-label={hasMore && safeIndex >= displayItems.length - 1 ? "Load more memes" : "Next meme"}
                className="bb-yellow-hover-glow inline-flex items-center justify-center gap-0.5 min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded text-xs font-extrabold cursor-pointer border disabled:opacity-45"
                style={{
                  backgroundColor: "#F5CE42",
                  borderColor: "#242321",
                  color: "#242321",
                }}
              >
                <span className="hidden md:inline">Next</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onExit}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer border shrink-0"
            style={{
              backgroundColor: "#2E2B27",
              borderColor: "rgba(244, 235, 221, 0.35)",
              color: "#F4EBDD",
            }}
          >
            <X size={14} aria-hidden="true" />
            <span className="sm:hidden">Exit</span>
            <span className="hidden sm:inline">Exit Chill Mode</span>
          </button>
        </div>
      </div>

      {/* Main Viewport-Fit Stage */}
      <div className="flex-1 min-h-0 flex flex-col relative px-2.5 sm:px-16 lg:px-20 py-2 sm:py-2.5 overflow-y-auto bb-chill-stage">
        {/* Previous Arrow (side) */}
        {displayItems.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous meme"
            className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full cursor-pointer absolute left-3 lg:left-6 top-1/2 -translate-y-1/2 z-10 transition-transform motion-safe:hover:scale-105 focus:outline-none focus:ring-2 bb-yellow-hover-glow"
            style={{
              backgroundColor: "#F4EBDD",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "3px 3px 0 #F5CE42",
            }}
          >
            <ChevronLeft size={22} />
          </button>
        )}

        {/* Active Meme Card */}
        <article
          key={meme.id}
          className="w-full max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto my-auto flex flex-col min-h-0 rounded-md overflow-hidden bb-tab-enter bb-chill-card"
          style={{
            backgroundColor: "#F4EBDD",
            color: "#242321",
            border: "3px solid #242321",
            boxShadow: "6px 6px 0 #F5CE42",
          }}
        >
          {/* Card Author Strip */}
          <div
            className="px-3.5 sm:px-4 py-2 flex items-center justify-between gap-3 border-b-2 shrink-0"
            style={{ borderColor: "#242321", backgroundColor: "#FFFBF2" }}
          >
            {author.isPersona ? (
              <div
                className="flex items-center gap-2.5 text-left min-w-0"
                title="Curated House Persona · Snippets-only"
              >
                <MemberAvatar
                  displayName={displayName}
                  avatarType={author.avatarType}
                  bananaAvatarId={author.bananaAvatarId}
                  avatarDataUrl={author.avatarDataUrl}
                  size={32}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm truncate">
                      {displayName}
                    </span>
                    <span className="font-mono-code text-[11px] opacity-70 truncate">
                      @{username}
                    </span>
                    {author.badgeLabel && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-extrabold uppercase"
                        style={{
                          backgroundColor: "#FFF3B0",
                          color: "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        <Sparkles size={9} aria-hidden="true" /> {author.badgeLabel}
                      </span>
                    )}
                    {meme.isDemo && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-extrabold uppercase"
                        style={{
                          backgroundColor: "#F5CE42",
                          color: "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        <Tag size={9} aria-hidden="true" /> Demo
                      </span>
                    )}
                    {safeVideo && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-extrabold uppercase"
                        style={{ backgroundColor: "#242321", color: "#F5CE42" }}
                      >
                        <Film size={9} aria-hidden="true" /> Snideo
                      </span>
                    )}
                  </div>
                  <p className="font-mono-code text-[10px] opacity-65">
                    {formatRelativeTime(meme.createdAt)}
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onExit();
                  onViewProfile(username);
                }}
                className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
              >
                <MemberAvatar
                  displayName={displayName}
                  avatarType={author.avatarType}
                  bananaAvatarId={author.bananaAvatarId}
                  avatarDataUrl={author.avatarDataUrl}
                  size={32}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm truncate group-hover:underline">
                      {displayName}
                    </span>
                    <span className="font-mono-code text-[11px] opacity-70 truncate">
                      @{username}
                    </span>
                    {meme.isDemo && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-extrabold uppercase"
                        style={{
                          backgroundColor: "#F5CE42",
                          color: "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        <Tag size={9} aria-hidden="true" /> Demo
                      </span>
                    )}
                    {safeVideo && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-extrabold uppercase"
                        style={{ backgroundColor: "#242321", color: "#F5CE42" }}
                      >
                        <Film size={9} aria-hidden="true" /> Snideo
                      </span>
                    )}
                  </div>
                  <p className="font-mono-code text-[10px] opacity-65">
                    {formatRelativeTime(meme.createdAt)}
                  </p>
                </div>
              </button>
            )}

            {myProfile && myProfile.uid !== meme.authorId && (
              <button
                type="button"
                onClick={() =>
                  onRequestReport({
                    targetType: "snippet",
                    targetId: meme.id,
                    snippetId: meme.id,
                    targetAuthorId: meme.authorId,
                    targetUsername: username,
                    label: `@${username}'s meme`,
                  })
                }
                aria-label="Report meme"
                title="Report meme"
                className="p-1.5 rounded cursor-pointer hover:bg-black/10 shrink-0"
              >
                <Flag size={14} />
              </button>
            )}
          </div>

          {/* Media Stage */}
          <div
            className="flex-1 min-h-0 flex flex-col px-3.5 sm:px-5 py-2.5 sm:py-3 overflow-y-auto bb-chill-media-scroll"
            style={{ backgroundColor: "#F4EBDD" }}
          >
            <div className="w-full my-auto flex flex-col items-center gap-2.5">
              {meme.content.trim() && (
                <p className="w-full shrink-0 text-sm sm:text-base font-semibold leading-snug whitespace-pre-wrap break-words">
                  {meme.content}
                </p>
              )}
              {safeImage && (
                <div
                  className="w-full shrink-0 rounded overflow-hidden flex items-center justify-center"
                  style={{
                    backgroundColor: "#FFFBF2",
                    border: "2px solid #242321",
                  }}
                >
                  <img
                    src={safeImage}
                    alt={meme.imageAlt || `Meme posted by @${username}`}
                    decoding="async"
                    className="block w-auto h-auto max-w-full object-contain bb-chill-image"
                  />
                </div>
              )}
              {safeVideo && (
                <div className="w-full max-w-full shrink-0">
                  <SnideoPlayer
                    key={meme.id}
                    src={safeVideo}
                    mimeType={meme.videoMimeType}
                    ariaLabel={meme.content.trim() || `Snideo posted by @${username}`}
                    maxHeight="var(--bb-chill-video-max-h)"
                    tagLabel={`@${username}`}
                    compact
                    loop
                  />
                </div>
              )}
              {!safeImage && !safeVideo && !meme.content.trim() && (
                <p className="text-sm font-mono-code opacity-65 text-center py-8">
                  Media unavailable for this meme.
                </p>
              )}
              {actionError && (
                <p className="w-full shrink-0 text-xs font-bold text-[#B91C1C]" role="alert">
                  {actionError}
                </p>
              )}
            </div>
          </div>

          {/* Action Bar */}
          <div
            className="px-3.5 sm:px-4 py-2 border-t-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0"
            style={{ borderColor: "#242321", backgroundColor: "#FFFBF2" }}
          >
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              <button
                type="button"
                disabled={!myProfile || likeBusy}
                onClick={() => {
                  triggerHaptic(8);
                  void handleToggleLike();
                }}
                aria-pressed={liked}
                className="bb-touch-target inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                style={{ color: liked ? "#C84B2A" : "#242321" }}
              >
                <Heart size={16} fill={liked ? "#C84B2A" : "none"} />
                <span className="font-mono-code tabular-nums">{likeCount}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleComments}
                aria-expanded={commentsOpen}
                className="bb-touch-target inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer"
                style={{ color: "#242321" }}
              >
                <MessageSquare size={15} />
                <span className="font-mono-code tabular-nums">
                  {commentCount === null ? "…" : commentCount}
                </span>
                <span>{commentsOpen ? "Hide replies" : "Replies"}</span>
              </button>

              <button
                type="button"
                disabled={!myProfile || saveBusy}
                onClick={() => void handleToggleSave()}
                aria-pressed={saved}
                className="bb-touch-target inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                style={{ color: saved ? "#856B4F" : "#242321" }}
              >
                <Bookmark size={15} fill={saved ? "#F5CE42" : "none"} />
                <span>{saved ? "Saved" : "Save"}</span>
              </button>

              {/* Compact Zine Stamp Mood Row */}
              <div className="hidden md:flex items-center gap-1 pl-1 border-l border-[#242321]/20" role="group" aria-label="Zine stamp reactions">
                {ZINE_STAMPS.map((s) => {
                  const active = activeStamp === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        const next = toggleSavedZineStamp(meme.id, s.id, myProfile?.uid);
                        setActiveStamp(next);
                        triggerHaptic(10);
                      }}
                      title={s.label}
                      aria-label={s.label}
                      aria-pressed={active}
                      className="px-1.5 py-0.5 rounded-sm text-xs cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: active ? "#F5CE42" : "transparent",
                        border: active ? "1.5px solid #242321" : "1.5px solid transparent",
                      }}
                    >
                      <span aria-hidden="true">{s.emoji}</span>
                    </button>
                  );
                })}
              </div>

              {/* Blind Rating: Hall of Fame vs Straight to Jail */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    emitComboAction("Hall of Fame!");
                    setSprintRatings((prev) => ({ ...prev, [meme.id]: "hof" }));
                    if (displayItems.length > 1) goNext();
                  }}
                  className="px-2 py-1 rounded-sm font-mono-code text-[10px] font-black border-2 border-[#242321] cursor-pointer"
                  style={{
                    backgroundColor: sprintRatings[meme.id] === "hof" ? "#F5CE42" : "#FFF3B0",
                    color: "#242321",
                  }}
                >
                  🏆 Hall of Fame
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setSprintRatings((prev) => ({ ...prev, [meme.id]: "jail" }));
                    if (displayItems.length > 1) goNext();
                  }}
                  className="px-2 py-1 rounded-sm font-mono-code text-[10px] font-black border-2 border-[#242321] cursor-pointer"
                  style={{
                    backgroundColor: sprintRatings[meme.id] === "jail" ? "#D96B4D" : "#FCE8E3",
                    color: sprintRatings[meme.id] === "jail" ? "#FFFBF2" : "#7A271A",
                  }}
                >
                  🚨 To Jail
                </button>
              </div>
            </div>

            {/* Mobile Prev/Next inside card bar */}
            {displayItems.length > 1 && (
              <div className="flex sm:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous meme"
                  className="bb-touch-target inline-flex items-center justify-center p-2 rounded border-2 border-[#242321] cursor-pointer active:scale-[0.96]"
                  style={{ backgroundColor: "#F4EBDD" }}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next meme"
                  className="bb-touch-target inline-flex items-center justify-center p-2 rounded border-2 border-[#242321] cursor-pointer active:scale-[0.96]"
                  style={{ backgroundColor: "#F5CE42" }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Inline Replies Drawer */}
          {commentsOpen && (
            <div
              className="px-3.5 sm:px-4 py-3 border-t-2 space-y-2.5 overflow-y-auto shrink-0 bb-panel-enter bb-chill-replies"
              style={{ borderColor: "#242321", backgroundColor: "#F4EBDD" }}
            >
              {loadingComments ? (
                <p className="text-xs font-mono-code opacity-70">Loading replies...</p>
              ) : visibleComments.length === 0 ? (
                <p className="text-xs opacity-70">No replies yet. Drop the first reaction!</p>
              ) : (
                <ul className="space-y-2">
                  {visibleComments.map((c) => {
                    const isMine = myProfile && myProfile.uid === c.authorId;
                    return (
                      <li
                        key={c.id}
                        className="p-2 rounded border flex items-start justify-between gap-2 text-xs"
                        style={{
                          backgroundColor: "#FFFBF2",
                          borderColor: "rgba(36, 35, 33, 0.25)",
                        }}
                      >
                        <div className="min-w-0">
                          <span className="font-bold mr-1.5">@{c.authorUsername}</span>
                          <span className="break-words whitespace-pre-wrap">{c.content}</span>
                        </div>
                        {(isMine || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(c.id)}
                            aria-label="Delete reply"
                            className="p-1 rounded cursor-pointer text-[#B91C1C] shrink-0"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {commentError && (
                <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                  {commentError}
                </p>
              )}

              {myProfile && (
                <form onSubmit={handlePostComment} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={280}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a quick reply..."
                    aria-label="Reply to this meme"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border-2 border-[#242321] bg-[#FFFBF2] text-[#242321]"
                  />
                  <button
                    type="submit"
                    disabled={postingComment || !commentText.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "#F5CE42",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    <Send size={12} aria-hidden="true" />
                    <span>{postingComment ? "..." : "Reply"}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </article>

        {/* Next Arrow (side) */}
        {canNavigate && (
          <button
            type="button"
            disabled={loadingMore && safeIndex >= displayItems.length - 1}
            onClick={goNext}
            aria-label={hasMore && safeIndex >= displayItems.length - 1 ? "Load more memes" : "Next meme"}
            className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full cursor-pointer absolute right-3 lg:right-6 top-1/2 -translate-y-1/2 z-10 transition-transform motion-safe:hover:scale-105 disabled:opacity-50 focus:outline-none focus:ring-2 bb-yellow-hover-glow"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "3px 3px 0 #F4EBDD",
            }}
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Mini Top-3 Podium Summary */}
      {sprintOpen && (
        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-mono-code shrink-0"
          style={{
            backgroundColor: "#1F1D1A",
            borderColor: "rgba(245, 206, 66, 0.35)",
            color: "#F4EBDD",
          }}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-black text-[#F5CE42]">Top 3 Podium:</span>
            {Object.entries(sprintRatings).filter(([, r]) => r === "hof").length === 0 ? (
              <span className="opacity-70">Tap Hall of Fame on drops to crown winners!</span>
            ) : (
              Object.entries(sprintRatings)
                .filter(([, r]) => r === "hof")
                .slice(0, 3)
                .map(([id], i) => {
                  const found = items.find((it) => it.id === id);
                  const foundHandle = found ? getSnippetAuthorDisplay(found).handle : "drop";
                  return (
                    <span
                      key={id}
                      className="px-2 py-0.5 rounded-sm bg-[#F5CE42] text-[#242321] font-bold truncate max-w-[160px]"
                    >
                      #{i + 1} @{foundHandle}
                    </span>
                  );
                })
            )}
          </div>
          <button
            type="button"
            onClick={() => setSprintRatings({})}
            className="underline opacity-75 cursor-pointer text-[10px]"
          >
            Reset sprint
          </button>
        </div>
      )}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(overlay, document.body) : overlay;
}

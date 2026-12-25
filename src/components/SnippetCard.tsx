import React, { useEffect, useState } from "react";
import {
  Ban,
  Bookmark,
  Check,
  Edit3,
  EyeOff,
  Film,
  Flag,
  Heart,
  Laugh,
  Lightbulb,
  Maximize2,
  MessageSquare,
  Send,
  Sparkles,
  Tag,
  Trash2,
  VolumeX,
  X,
} from "lucide-react";
import { MemberAvatar } from "./BananaAvatars";
import { MonkeyTermsBox } from "./MonkeyTermsBox";
import { SnideoPlayer } from "./SnideoPlayer";
import { useAnimatedPresence } from "../lib/useAnimatedPresence";
import { isSafeSnippetImageDataUrl } from "../lib/snippetImageUpload";
import { isSafeSnippetVideoDataUrl } from "../lib/memeVideoUpload";
import {
  ZINE_EXTRA_STAMPS,
  ZINE_STAMPS,
  getSavedZineStamp,
  toggleSavedZineStamp,
  triggerHaptic,
  type ZineStampId,
} from "../lib/zineMood";
import { emitComboAction } from "../lib/livelinessPrefs";
import {
  adminSetCommentVisibility,
  createSnippetComment,
  deleteSnippetComment,
  getActiveCommentCount,
  getLikeStatusAndCount,
  getProfilesByUids,
  likeSnippet,
  listSnippetComments,
  unlikeSnippet,
} from "../lib/snippetsStore";
import { explainInMonkeyTerms, validateSnippetTextOnServer } from "../lib/api";
import {
  deleteScrapbookItem,
  getSnippetScrapbookId,
  isScrapbookItemSaved,
  saveSnippetToScrapbook,
} from "../lib/scrapbookStore";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  SNIPPET_TOPICS_META,
  type PublicProfile,
  type ReportTargetType,
  type SnippetCommentDoc,
  type SnippetDoc,
} from "../types";
import { getSnippetAuthorDisplay } from "../lib/housePersonas";

export function formatRelativeTime(iso: string): string {
  const diff = Math.max(0, Date.now() - Date.parse(iso));
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 14) return `${day}d ago`;
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "recently";
  }
}

interface SnippetCardProps {
  snippet: SnippetDoc;
  authorProfile?: PublicProfile;
  myProfile: PublicProfile | null;
  isAdmin: boolean;
  blockedUids: Set<string>;
  mutedUids: Set<string>;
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

export function SnippetCard({
  snippet,
  authorProfile,
  myProfile,
  isAdmin,
  blockedUids,
  mutedUids,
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
}: SnippetCardProps) {
  const canUseMemberActions = Boolean(
    myProfile &&
      myProfile.status === "active" &&
      snippet.visibility === "active" &&
      !blockedUids.has(snippet.authorId) &&
      !mutedUids.has(snippet.authorId) &&
      !(authorProfile && authorProfile.status === "suspended")
  );
  const canAskAboutSnippet = Boolean(onAskAboutSnippet && canUseMemberActions);
  const isOwner = Boolean(myProfile && myProfile.uid === snippet.authorId);
  const topicLabel =
    SNIPPET_TOPICS_META.find((t) => t.id === snippet.topic)?.label || "General";

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(snippet.content);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingDemo, setTogglingDemo] = useState(false);
  const [updatingBadge, setUpdatingBadge] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const { shouldRender: lightboxMounted, exiting: lightboxExiting } = useAnimatedPresence(lightboxOpen, 140);

  const mediaAllowed =
    !blockedUids.has(snippet.authorId) &&
    !mutedUids.has(snippet.authorId) &&
    !(authorProfile && authorProfile.status === "suspended") &&
    (isAdmin || snippet.visibility === "active");

  const safeImageData =
    isSafeSnippetImageDataUrl(snippet.imageData, { allowAdminSize: true }) && mediaAllowed
      ? snippet.imageData
      : null;

  const safeVideoData =
    isSafeSnippetVideoDataUrl(snippet.videoData, snippet.videoMimeType, { allowAdminSize: true }) && mediaAllowed
      ? snippet.videoData
      : null;

  const isMemePost = Boolean(snippet.isMeme || snippet.topic === "meme" || snippet.category === "meme");
  const hasCaption = Boolean(snippet.content.trim());

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const handleToggleDemo = async () => {
    if (!isAdmin || !onAdminToggleDemo || togglingDemo) return;
    setActionError(null);
    setTogglingDemo(true);
    try {
      await onAdminToggleDemo(snippet.id, !snippet.isDemo);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update Demo badge.");
    } finally {
      setTogglingDemo(false);
    }
  };

  const handleUpdatePersonaBadge = async (nextBadge: string) => {
    if (!isAdmin || !onAdminUpdatePersonaBadge || !snippet.isPersonaPost || updatingBadge) return;
    setActionError(null);
    setUpdatingBadge(true);
    try {
      await onAdminUpdatePersonaBadge(snippet.id, nextBadge);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update curator badge.");
    } finally {
      setUpdatingBadge(false);
    }
  };

  // Likes state (strictly loaded from Firestore, zero fake counts)
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState<number>(0);
  const [likeLoading, setLikeLoading] = useState(true);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likePulse, setLikePulse] = useState(false);

  // Expressive personal Zine Stamp mood (persisted locally so firestore.rules stays untouched)
  const [activeStamp, setActiveStamp] = useState<ZineStampId | null>(() =>
    getSavedZineStamp(snippet.id, myProfile?.uid)
  );
  useEffect(() => {
    setActiveStamp(getSavedZineStamp(snippet.id, myProfile?.uid));
  }, [snippet.id, myProfile?.uid]);

  const [extraStampsOpen, setExtraStampsOpen] = useState(false);
  const [remixOpen, setRemixOpen] = useState(false);
  const [remixText, setRemixText] = useState("");
  const [rainKey, setRainKey] = useState(0);

  const handleToggleStamp = (stampId: ZineStampId) => {
    const next = toggleSavedZineStamp(snippet.id, stampId, myProfile?.uid);
    setActiveStamp(next);
    triggerHaptic(10);
    if (next) {
      emitComboAction("Stamp!");
      setRainKey((k) => k + 1);
    }
    // Sync real Firestore like on first stamp tap if eligible (never fakes counts)
    if (next && myProfile && !liked && !likeBusy && !likeLoading && snippet.visibility === "active") {
      void handleToggleLike();
    }
  };

  // Comments state
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<SnippetCommentDoc[]>([]);
  const [commentAuthors, setCommentAuthors] = useState<Record<string, PublicProfile>>({});
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentCount, setCommentCount] = useState<number | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Stage 6 Feature #2: Monkey terms state (resets if Snippet content changes)
  const [monkeyOpen, setMonkeyOpen] = useState(false);
  const [monkeyLoading, setMonkeyLoading] = useState(false);
  const [monkeyText, setMonkeyText] = useState<string | null>(null);
  const [monkeyError, setMonkeyError] = useState<string | null>(null);

  useEffect(() => {
    setMonkeyText(null);
    setMonkeyError(null);
    setMonkeyOpen(false);
  }, [snippet.content]);

  const fetchMonkeyTerms = async () => {
    setMonkeyLoading(true);
    setMonkeyError(null);
    try {
      const res = await explainInMonkeyTerms({ text: snippet.content, kind: "snippet" });
      setMonkeyText(res.explanation);
    } catch (err) {
      setMonkeyError(err instanceof Error ? err.message : "Could not simplify this Snippet right now.");
    } finally {
      setMonkeyLoading(false);
    }
  };

  const handleToggleMonkeyTerms = () => {
    if (monkeyOpen) {
      setMonkeyOpen(false);
      return;
    }
    setMonkeyOpen(true);
    if (!monkeyText && !monkeyLoading) {
      void fetchMonkeyTerms();
    }
  };

  // Stage 6 Feature #3: Private Scrapbook save toggle
  const [savedToScrapbook, setSavedToScrapbook] = useState(false);
  const [scrapbookBusy, setScrapbookBusy] = useState(false);
  const [savePulse, setSavePulse] = useState(false);

  useEffect(() => {
    if (!myProfile || myProfile.status !== "active" || snippet.visibility !== "active") {
      setSavedToScrapbook(false);
      return;
    }
    let cancelled = false;
    isScrapbookItemSaved(myProfile.uid, getSnippetScrapbookId(snippet.id))
      .then((yes) => {
        if (!cancelled) setSavedToScrapbook(yes);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [myProfile, snippet.id, snippet.visibility]);

  const handleToggleScrapbook = async () => {
    if (!myProfile || !canUseMemberActions || scrapbookBusy) return;
    setActionError(null);
    setScrapbookBusy(true);
    const itemId = getSnippetScrapbookId(snippet.id);
    try {
      if (savedToScrapbook) {
        await deleteScrapbookItem(myProfile.uid, itemId);
        setSavedToScrapbook(false);
      } else {
        await saveSnippetToScrapbook(myProfile.uid, snippet);
        setSavedToScrapbook(true);
        setSavePulse(true);
        window.setTimeout(() => setSavePulse(false), 260);
      }
    } catch {
      setActionError("Could not update your Scrapbook right now.");
    } finally {
      setScrapbookBusy(false);
    }
  };

  const author = getSnippetAuthorDisplay(snippet, authorProfile);
  const displayName = author.displayName;
  const username = author.handle;
  const avatarType = author.avatarType;
  const bananaAvatarId = author.bananaAvatarId;
  const avatarDataUrl = author.avatarDataUrl;
  const accentColor = author.accentColor;

  // Hydrate accurate live like status, like count, and comment count from Firestore
  useEffect(() => {
    let cancelled = false;
    setLikeLoading(true);
    Promise.all([
      getLikeStatusAndCount(snippet.id, myProfile?.uid || null),
      getActiveCommentCount(snippet.id),
    ])
      .then(([likeInfo, cCount]) => {
        if (cancelled) return;
        setLiked(likeInfo.liked);
        setLikeCount(likeInfo.count);
        setCommentCount(cCount);
      })
      .finally(() => {
        if (!cancelled) setLikeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [snippet.id, myProfile?.uid]);

  const handleToggleLike = async () => {
    if (!myProfile || likeBusy || snippet.visibility !== "active") return;
    setActionError(null);
    setLikeBusy(true);
    try {
      if (liked) {
        await unlikeSnippet(snippet.id, myProfile.uid);
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
      } else {
        await likeSnippet(snippet.id, myProfile.uid);
        setLiked(true);
        setLikeCount((c) => c + 1);
        setLikePulse(true);
        window.setTimeout(() => setLikePulse(false), 280);
      }
    } catch {
      // Re-sync exact truth from server (e.g., if duplicate-like rule rejected a concurrent click)
      const truth = await getLikeStatusAndCount(snippet.id, myProfile.uid);
      setLiked(truth.liked);
      setLikeCount(truth.count);
      setActionError("Could not update like right now. Synced latest count.");
    } finally {
      setLikeBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    setActionError(null);
    setSavingEdit(true);
    try {
      const check = await validateSnippetTextOnServer({
        text: draft,
        kind: "snippet",
        topic: snippet.topic,
      });
      if (!check.ok) {
        setActionError(check.error || "Please check your text.");
        return;
      }
      await onEdit(snippet.id, check.text);
      setEditing(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save edit.");
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleComments = async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && !commentsLoaded) {
      setLoadingComments(true);
      setCommentError(null);
      try {
        const list = await listSnippetComments(snippet.id);
        setComments(list);
        setCommentCount(list.length);
        setCommentsLoaded(true);
        const authors = await getProfilesByUids(list.map((c) => c.authorId));
        setCommentAuthors(authors);
      } catch {
        setCommentError("Could not load comments right now.");
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myProfile) return;
    setCommentError(null);
    setPostingComment(true);
    try {
      const check = await validateSnippetTextOnServer({
        text: commentText,
        kind: "comment",
      });
      if (!check.ok) {
        setCommentError(check.error || "Please check your reply.");
        return;
      }
      const created = await createSnippetComment({
        snippetId: snippet.id,
        authorProfile: myProfile,
        content: check.text,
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
    setCommentError(null);
    try {
      await deleteSnippetComment(snippet.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((prev) => (prev && prev > 0 ? prev - 1 : 0));
    } catch {
      setCommentError("Could not delete reply right now.");
    }
  };

  const handleAdminModerateComment = async (commentId: string, next: "hidden" | "removed") => {
    setCommentError(null);
    try {
      await adminSetCommentVisibility(snippet.id, commentId, next);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((prev) => (prev && prev > 0 ? prev - 1 : 0));
    } catch {
      setCommentError("Could not moderate reply right now.");
    }
  };

  const visibleComments = comments.filter((c) => {
    if (blockedUids.has(c.authorId) || mutedUids.has(c.authorId)) return false;
    const prof = commentAuthors[c.authorId];
    if (prof && prof.status === "suspended") return false;
    return true;
  });

  return (
    <article
      className="bb-feed-card rounded-md p-4 sm:p-5 space-y-3 transition-colors max-w-full min-w-0"
      style={{
        backgroundColor: "var(--bb-surface)",
        border:
          snippet.visibility !== "active"
            ? "2px dashed var(--bb-danger)"
            : "1.5px solid var(--bb-border-strong)",
        borderLeft: `4px solid ${accentColor}`,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        {author.isPersona ? (
          <div
            className="flex items-center gap-3 text-left min-w-0"
            title="Curated House Persona · Snippets-only"
          >
            <MemberAvatar
              displayName={displayName}
              avatarType={avatarType}
              bananaAvatarId={bananaAvatarId}
              avatarDataUrl={avatarDataUrl}
              size={40}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span
                  className="font-bold text-sm truncate"
                  style={{ color: "var(--bb-ink)" }}
                >
                  {displayName}
                </span>
                <span className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                  @{username}
                </span>
                {author.badgeLabel && (
                  <span
                    aria-label={`House persona badge: ${author.badgeLabel}`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-extrabold uppercase tracking-wider leading-none shrink-0"
                    style={{
                      backgroundColor: "#FFF3B0",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Sparkles size={9} aria-hidden="true" />
                    <span>{author.badgeLabel}</span>
                  </span>
                )}
                {snippet.isDemo && (
                  <span
                    title="Example Snippet for first-time visitors"
                    aria-label="Demo: Example Snippet for first-time visitors"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider leading-none"
                    style={{
                      background: "linear-gradient(135deg, #F5CE42 0%, #FFF3B0 100%)",
                      color: "#242321",
                      border: "1.5px solid #242321",
                      boxShadow: "1.5px 2px 0 rgba(36, 35, 33, 0.32)",
                    }}
                  >
                    <Tag size={9} strokeWidth={2.6} aria-hidden="true" />
                    <span>Demo</span>
                  </span>
                )}
                {safeVideoData ? (
                  <span
                    aria-label="Short video meme (snideo)"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                    style={{
                      backgroundColor: "#242321",
                      color: "#F5CE42",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Film size={9} aria-hidden="true" />
                    <span>Snideo</span>
                  </span>
                ) : isMemePost ? (
                  <span
                    aria-label="Meme post"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                    style={{
                      backgroundColor: "#FFF3B0",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Laugh size={9} aria-hidden="true" />
                    <span>Meme</span>
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-[11px] flex-wrap" style={{ color: "var(--bb-ink-subtle)" }}>
                <span>{formatRelativeTime(snippet.createdAt)}</span>
                <span>·</span>
                <span className="font-semibold" style={{ color: "var(--bb-gold)" }}>
                  {topicLabel}
                </span>
                {isAdmin && (
                  <>
                    <span>·</span>
                    <span className="font-mono-code text-[10px]" title="Only admins can see which account published this persona post">
                      via @{snippet.authorUsername}
                    </span>
                  </>
                )}
                {snippet.edited && (
                  <>
                    <span>·</span>
                    <span className="italic">edited</span>
                  </>
                )}
                {snippet.visibility !== "active" && (
                  <>
                    <span>·</span>
                    <span className="font-bold uppercase" style={{ color: "var(--bb-danger)" }}>
                      {snippet.visibility}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onViewProfile(username)}
            className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
          >
            <MemberAvatar
              displayName={displayName}
              avatarType={avatarType}
              bananaAvatarId={bananaAvatarId}
              avatarDataUrl={avatarDataUrl}
              size={40}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="font-bold text-sm truncate group-hover:underline underline-offset-2"
                  style={{ color: "var(--bb-ink)" }}
                >
                  {displayName}
                </span>
                <span className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                  @{username}
                </span>
                {snippet.isDemo && (
                  <span
                    title="Example Snippet for first-time visitors"
                    aria-label="Demo: Example Snippet for first-time visitors"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider leading-none"
                    style={{
                      background: "linear-gradient(135deg, #F5CE42 0%, #FFF3B0 100%)",
                      color: "#242321",
                      border: "1.5px solid #242321",
                      boxShadow: "1.5px 2px 0 rgba(36, 35, 33, 0.32)",
                    }}
                  >
                    <Tag size={9} strokeWidth={2.6} aria-hidden="true" />
                    <span>Demo</span>
                  </span>
                )}
                {safeVideoData ? (
                  <span
                    aria-label="Short video meme (snideo)"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                    style={{
                      backgroundColor: "#242321",
                      color: "#F5CE42",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Film size={9} aria-hidden="true" />
                    <span>Snideo</span>
                  </span>
                ) : isMemePost ? (
                  <span
                    aria-label="Meme post"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                    style={{
                      backgroundColor: "#FFF3B0",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Laugh size={9} aria-hidden="true" />
                    <span>Meme</span>
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-[11px] flex-wrap" style={{ color: "var(--bb-ink-subtle)" }}>
                <span>{formatRelativeTime(snippet.createdAt)}</span>
                <span>·</span>
                <span className="font-semibold" style={{ color: "var(--bb-gold)" }}>
                  {topicLabel}
                </span>
                {snippet.edited && (
                  <>
                    <span>·</span>
                    <span className="italic">edited</span>
                  </>
                )}
                {snippet.visibility !== "active" && (
                  <>
                    <span>·</span>
                    <span className="font-bold uppercase" style={{ color: "var(--bb-danger)" }}>
                      {snippet.visibility}
                    </span>
                  </>
                )}
              </div>
            </div>
          </button>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {isOwner && !editing && snippet.visibility === "active" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraft(snippet.content);
                  setActionError(null);
                  setEditing(true);
                }}
                title="Edit snippet"
                aria-label="Edit snippet"
                className="p-1.5 rounded cursor-pointer hover:bg-black/10"
                style={{ color: "var(--bb-ink-muted)" }}
              >
                <Edit3 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete((prev) => !prev)}
                title="Delete snippet"
                aria-label="Delete snippet"
                className="p-1.5 rounded cursor-pointer hover:bg-black/10"
                style={{ color: "var(--bb-danger)" }}
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
          {!isOwner && myProfile && (
            <>
              <button
                type="button"
                onClick={() =>
                  onRequestReport({
                    targetType: "snippet",
                    targetId: snippet.id,
                    snippetId: snippet.id,
                    targetAuthorId: snippet.authorId,
                    targetUsername: username,
                    label: `@${username}'s snippet`,
                  })
                }
                title="Report snippet"
                aria-label="Report snippet"
                className="p-1.5 rounded cursor-pointer hover:bg-black/10"
                style={{ color: "var(--bb-ink-subtle)" }}
              >
                <Flag size={14} />
              </button>
              {!author.isPersona && (
                <>
                  <button
                    type="button"
                    onClick={() => void onMute(snippet.authorId, username)}
                    title={`Mute @${username}`}
                    aria-label={`Mute @${username}`}
                    className="p-1.5 rounded cursor-pointer hover:bg-black/10"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  >
                    <VolumeX size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onBlock(snippet.authorId, username)}
                    title={`Block @${username}`}
                    aria-label={`Block @${username}`}
                    className="p-1.5 rounded cursor-pointer hover:bg-black/10"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  >
                    <Ban size={14} />
                  </button>
                </>
              )}
            </>
          )}
          {isAdmin && onAdminToggleDemo && (
            <button
              type="button"
              disabled={togglingDemo}
              onClick={() => void handleToggleDemo()}
              title={snippet.isDemo ? "Admin: remove Demo badge" : "Admin: mark as Demo"}
              aria-label={snippet.isDemo ? "Remove Demo badge" : "Mark as Demo"}
              aria-pressed={Boolean(snippet.isDemo)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold font-mono-code uppercase tracking-wider cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: snippet.isDemo ? "#F5CE42" : "var(--bb-bg-alt)",
                color: snippet.isDemo ? "#242321" : "var(--bb-ink-muted)",
                border: snippet.isDemo ? "1.5px solid #242321" : "1px solid var(--bb-border-strong)",
              }}
            >
              <Tag size={11} aria-hidden="true" />
              <span className="hidden sm:inline">{togglingDemo ? "..." : snippet.isDemo ? "Unmark Demo" : "Mark Demo"}</span>
            </button>
          )}
          {isAdmin && onAdminVisibility && !isOwner && snippet.visibility === "active" && (
            <button
              type="button"
              onClick={() => void onAdminVisibility(snippet.id, "hidden")}
              title="Admin: hide snippet"
              aria-label="Admin: hide snippet"
              className="p-1.5 rounded cursor-pointer hover:bg-black/10"
              style={{ color: "var(--bb-danger)" }}
            >
              <EyeOff size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div
          className="px-3 py-2.5 rounded border text-xs flex flex-wrap items-center justify-between gap-2 bb-panel-enter"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          <span className="font-semibold">Delete this Snippet permanently?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2.5 py-1 rounded font-bold cursor-pointer border"
              style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                void onDelete(snippet.id);
              }}
              className="px-2.5 py-1 rounded font-bold cursor-pointer text-white"
              style={{ backgroundColor: "var(--bb-danger)" }}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Body or inline editor (strictly plain React text, zero raw HTML) */}
      {editing ? (
        <div className="space-y-2 bb-panel-enter">
          <textarea
            rows={3}
            maxLength={280}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded border resize-none"
            style={{
              backgroundColor: "var(--bb-bg)",
              borderColor: "var(--bb-border-strong)",
              color: "var(--bb-ink)",
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono-code text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                {draft.length}/280 · Will be marked as edited
              </span>
              {isAdmin && onAdminToggleDemo && (
                <button
                  type="button"
                  disabled={togglingDemo}
                  onClick={() => void handleToggleDemo()}
                  aria-pressed={Boolean(snippet.isDemo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: snippet.isDemo ? "#F5CE42" : "var(--bb-bg-alt)",
                    color: snippet.isDemo ? "#242321" : "var(--bb-ink)",
                    border: snippet.isDemo ? "1.5px solid #242321" : "1px solid var(--bb-border-strong)",
                  }}
                >
                  <Tag size={11} aria-hidden="true" />
                  <span>{snippet.isDemo ? "Remove Demo badge" : "Mark as Demo"}</span>
                </button>
              )}
              {isAdmin && author.isPersona && onAdminUpdatePersonaBadge && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Persona badge label">
                  {HOUSE_PERSONA_BADGE_PRESETS.map((preset) => {
                    const active = author.badgeLabel === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={updatingBadge}
                        onClick={() => void handleUpdatePersonaBadge(active ? "" : preset)}
                        aria-pressed={active}
                        className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] px-3 sm:px-2.5 py-1.5 sm:py-1 rounded text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: active ? "#FFF3B0" : "var(--bb-bg-alt)",
                          color: active ? "#242321" : "var(--bb-ink-muted)",
                          border: active ? "1.5px solid #242321" : "1px solid var(--bb-border-strong)",
                        }}
                      >
                        <Sparkles size={10} aria-hidden="true" />
                        <span>{preset}</span>
                      </button>
                    );
                  })}
                  {author.badgeLabel && (
                    <button
                      type="button"
                      disabled={updatingBadge}
                      onClick={() => void handleUpdatePersonaBadge("")}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] px-3 sm:px-2 py-1.5 sm:py-1 rounded text-[11px] font-bold cursor-pointer disabled:opacity-50 border"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        color: "var(--bb-ink-muted)",
                        borderColor: "var(--bb-border-strong)",
                      }}
                    >
                      <span>Badge off</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setActionError(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
                style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
              >
                <X size={12} /> Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit || !draft.trim()}
                onClick={() => void handleSaveEdit()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold rounded cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "1.5px solid #242321",
                }}
              >
                <Check size={12} /> {savingEdit ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {hasCaption && (
            <p
              className="text-[15px] leading-relaxed whitespace-pre-wrap break-words"
              style={{ color: "var(--bb-ink)" }}
            >
              {snippet.content}
            </p>
          )}
          {safeImageData && (
            <figure className="space-y-1.5">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="View attached image full size"
                className="relative group block w-full overflow-hidden rounded-md cursor-zoom-in text-left focus-visible:outline-2"
                style={{
                  backgroundColor: "var(--bb-bg-alt)",
                  border: "2px solid var(--bb-border-strong)",
                  boxShadow: "3px 3px 0 rgba(36, 35, 33, 0.22)",
                }}
              >
                <img
                  src={safeImageData}
                  alt={snippet.imageAlt || `Image attached by @${username}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full max-h-[420px] object-contain mx-auto block"
                />
                <span
                  className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-sm font-mono-code text-[10px] font-bold opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  style={{
                    backgroundColor: "rgba(36, 35, 33, 0.86)",
                    color: "#FFFBF2",
                    border: "1px solid rgba(245, 206, 66, 0.65)",
                  }}
                >
                  <Maximize2 size={10} aria-hidden="true" />
                  <span>Full size</span>
                </span>
              </button>
              {remixOpen && (
                <div
                  className="p-2.5 rounded border-2 space-y-1.5 bb-panel-enter"
                  style={{
                    backgroundColor: "#FFF3B0",
                    color: "#242321",
                    borderColor: "#242321",
                  }}
                >
                  <input
                    type="text"
                    maxLength={60}
                    value={remixText}
                    onChange={(e) => setRemixText(e.target.value)}
                    placeholder="Type a funny remix caption preview..."
                    className="w-full px-2.5 py-1.5 text-xs font-bold rounded border-2 border-[#242321] bg-[#FFFBF2] text-[#242321]"
                  />
                  {remixText.trim() && (
                    <p className="font-display font-black uppercase text-center text-sm tracking-wide py-1 px-2 rounded bg-[#242321] text-[#F5CE42]">
                      {remixText.trim()}
                    </p>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-1">
                {snippet.imageAlt ? (
                  <figcaption
                    className="text-[11px] font-mono-code truncate"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  >
                    Alt: {snippet.imageAlt}
                  </figcaption>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setRemixOpen((v) => !v)}
                  className="font-mono-code text-[10px] font-bold underline cursor-pointer shrink-0"
                  style={{ color: "var(--bb-gold)" }}
                >
                  {remixOpen ? "Hide remix" : "Remix caption"}
                </button>
              </div>
            </figure>
          )}
          {safeVideoData && (
            <div className="pt-1">
              <SnideoPlayer
                src={safeVideoData}
                mimeType={snippet.videoMimeType}
                ariaLabel={hasCaption ? snippet.content : `Snideo posted by @${username}`}
                maxHeight="62vh"
                tagLabel={`@${username}`}
                loop
              />
            </div>
          )}
        </div>
      )}

      {actionError && (
        <p className="text-xs font-semibold" style={{ color: "var(--bb-danger)" }}>
          {actionError}
        </p>
      )}

      {/* Expressive Zine Stamp Reactions + Curse/Blessing Pack */}
      {snippet.visibility === "active" && (
        <div className="relative pt-1 space-y-1.5">
          {rainKey > 0 && (
            <div key={rainKey} aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-2 h-0 overflow-visible z-10">
              {["🍌", "✨", "🔥", "🍌"].map((em, idx) => (
                <span
                  key={idx}
                  className="bb-rain-item"
                  style={
                    {
                      left: `${18 + idx * 20}%`,
                      "--bb-rx": `${idx % 2 === 0 ? 14 : -14}px`,
                    } as React.CSSProperties
                  }
                >
                  {em}
                </span>
              ))}
            </div>
          )}
          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Zine stamp reactions"
          >
            {ZINE_STAMPS.map((stamp) => {
              const active = activeStamp === stamp.id;
              return (
                <button
                  key={stamp.id}
                  type="button"
                  onClick={() => handleToggleStamp(stamp.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] sm:min-h-[30px] rounded-sm text-[11px] font-extrabold cursor-pointer transition-transform active:scale-[0.96] ${
                    active ? stamp.tiltClass : ""
                  }`}
                  style={{
                    backgroundColor: active ? "#F5CE42" : "var(--bb-bg-alt)",
                    color: active ? "#242321" : "var(--bb-ink-muted)",
                    border: active ? "2px solid #242321" : "1px solid var(--bb-border-strong)",
                    boxShadow: active ? "2px 2px 0 #242321" : "none",
                  }}
                >
                  <span aria-hidden="true">{stamp.emoji}</span>
                  <span>{stamp.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setExtraStampsOpen((v) => !v)}
              className="px-2 py-1 min-h-[36px] sm:min-h-[30px] rounded-sm text-[10px] font-mono-code font-bold cursor-pointer border"
              style={{
                backgroundColor: extraStampsOpen ? "#242321" : "transparent",
                color: extraStampsOpen ? "#F5CE42" : "var(--bb-ink-subtle)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              {extraStampsOpen ? "Less −" : "+ Pack"}
            </button>
          </div>
          {extraStampsOpen && (
            <div className="flex items-center gap-1.5 flex-wrap bb-panel-enter">
              {ZINE_EXTRA_STAMPS.map((stamp) => {
                const active = activeStamp === stamp.id;
                return (
                  <button
                    key={stamp.id}
                    type="button"
                    onClick={() => handleToggleStamp(stamp.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] sm:min-h-[28px] rounded-sm text-[11px] font-extrabold cursor-pointer transition-transform active:scale-[0.96] ${
                      active ? stamp.tiltClass : ""
                    }`}
                    style={{
                      backgroundColor: active ? "#FFF3B0" : "var(--bb-bg-alt)",
                      color: active ? "#242321" : "var(--bb-ink-muted)",
                      border: active ? "2px solid #242321" : "1px solid var(--bb-border-strong)",
                    }}
                  >
                    <span aria-hidden="true">{stamp.emoji}</span>
                    <span>{stamp.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Footer: Like toggle, replies toggle & Ask about this Snippet */}
      <div
        className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 sm:gap-3"
        style={{ borderColor: "var(--bb-border)" }}
      >
        <div className="flex items-center gap-4 sm:gap-5">
          <button
            type="button"
            disabled={!myProfile || likeBusy || likeLoading || snippet.visibility !== "active"}
            onClick={() => {
              triggerHaptic(8);
              void handleToggleLike();
            }}
            aria-pressed={liked}
            aria-label={liked ? "Unlike snippet" : "Like snippet"}
            className="bb-touch-target inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
            style={{ color: liked ? "#D96B4D" : "var(--bb-ink-muted)" }}
          >
            <Heart
              size={15}
              fill={liked ? "#D96B4D" : "none"}
              className={likePulse ? "bb-heart-pop" : undefined}
            />
            <span className="font-mono-code">
              {likeLoading ? "…" : likeCount}
            </span>
            <span>{likeCount === 1 ? "like" : "likes"}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleComments()}
            aria-expanded={commentsOpen}
            className="bb-touch-target inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer hover:underline underline-offset-2"
            style={{ color: "var(--bb-ink-muted)" }}
          >
            <MessageSquare size={15} />
            <span className="font-mono-code">
              {commentCount === null ? "…" : commentCount}
            </span>
            <span>
              {commentsOpen
                ? "Hide replies"
                : commentCount === 1
                  ? "reply"
                  : "replies"}
            </span>
          </button>
        </div>

        {canUseMemberActions && (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={scrapbookBusy}
              onClick={() => void handleToggleScrapbook()}
              aria-pressed={savedToScrapbook}
              aria-label={savedToScrapbook ? "Remove Snippet from Scrapbook" : "Save Snippet to Scrapbook"}
              className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline underline-offset-2 disabled:opacity-50 focus:outline-none focus:ring-2 rounded"
              style={{ color: savedToScrapbook ? "var(--bb-accent)" : "var(--bb-ink-muted)" }}
            >
              <Bookmark
                size={13}
                fill={savedToScrapbook ? "currentColor" : "none"}
                className={savePulse ? "bb-action-pop" : undefined}
              />
              <span>{savedToScrapbook ? "Saved" : "Save"}</span>
            </button>
            {hasCaption && (
              <button
                type="button"
                onClick={handleToggleMonkeyTerms}
                aria-expanded={monkeyOpen}
                className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline underline-offset-2 focus:outline-none focus:ring-2 rounded"
                style={{ color: monkeyOpen ? "var(--bb-ink)" : "var(--bb-ink-muted)" }}
              >
                <Lightbulb size={13} />
                <span>Monkey terms</span>
              </button>
            )}
            {canAskAboutSnippet && onAskAboutSnippet && hasCaption && (
              <button
                type="button"
                onClick={() => onAskAboutSnippet(snippet)}
                className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline underline-offset-2 focus:outline-none focus:ring-2 rounded"
                style={{ color: "var(--bb-gold)" }}
              >
                <Sparkles size={13} />
                <span>Ask about this Snippet</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Monkey terms explanation */}
      {canUseMemberActions && monkeyOpen && (
        <MonkeyTermsBox
          loading={monkeyLoading}
          explanation={monkeyText}
          error={monkeyError}
          sourceLabel="Snippet"
          onRetry={() => void fetchMonkeyTerms()}
          onClose={() => setMonkeyOpen(false)}
        />
      )}

      {/* Comments drawer */}
      {commentsOpen && (
        <div
          className="pt-3 border-t space-y-3 bb-panel-enter"
          style={{ borderColor: "var(--bb-border)" }}
        >
          {loadingComments ? (
            <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
              Loading replies...
            </p>
          ) : visibleComments.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
              No replies yet. Start the thread politely.
            </p>
          ) : (
            <div className="space-y-2.5">
              {visibleComments.map((c) => {
                const mine = myProfile?.uid === c.authorId;
                const prof = commentAuthors[c.authorId];
                const cDisplayName = prof?.displayName || c.authorDisplayName;
                const cUsername = prof?.username || c.authorUsername;
                const cAvatarType = prof?.avatarType || c.authorAvatarType;
                const cBananaId = prof?.bananaAvatarId || c.authorBananaAvatarId;
                const cAvatarUrl = prof?.avatarDataUrl;
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-sm space-y-2 bb-passing-note"
                    style={{
                      color: "#242321",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewProfile(cUsername)}
                        className="flex items-center gap-2 text-left cursor-pointer group min-w-0"
                      >
                        <MemberAvatar
                          displayName={cDisplayName}
                          avatarType={cAvatarType}
                          bananaAvatarId={cBananaId}
                          avatarDataUrl={cAvatarUrl}
                          size={26}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <span
                              className="font-bold group-hover:underline truncate"
                              style={{ color: "#242321" }}
                            >
                              {cDisplayName}
                            </span>
                            <span className="font-mono-code font-normal" style={{ color: "#856B4F" }}>
                              @{cUsername}
                            </span>
                          </div>
                          <span className="block text-[10px]" style={{ color: "#66523b" }}>
                            {formatRelativeTime(c.createdAt)} ·{" "}
                            {new Date(c.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {mine && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(c.id)}
                            aria-label="Delete reply"
                            title="Delete reply"
                            className="p-1 rounded cursor-pointer hover:bg-black/10"
                            style={{ color: "var(--bb-danger)" }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                        {!mine && isAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleAdminModerateComment(c.id, "hidden")}
                            aria-label="Admin: hide reply"
                            title="Admin: hide reply"
                            className="p-1 rounded cursor-pointer hover:bg-black/10"
                            style={{ color: "var(--bb-danger)" }}
                          >
                            <EyeOff size={12} />
                          </button>
                        )}
                        {!mine && myProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onRequestReport({
                                targetType: "comment",
                                targetId: c.id,
                                snippetId: snippet.id,
                                targetAuthorId: c.authorId,
                                targetUsername: cUsername,
                                label: `@${cUsername}'s reply`,
                              })
                            }
                            aria-label="Report reply"
                            title="Report reply"
                            className="p-1 rounded cursor-pointer hover:bg-black/10"
                            style={{ color: "var(--bb-ink-subtle)" }}
                          >
                            <Flag size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p
                      className="text-xs leading-relaxed whitespace-pre-wrap break-words pl-8"
                      style={{ color: "#242321" }}
                    >
                      {c.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {commentError && (
            <p className="text-xs font-semibold" style={{ color: "var(--bb-danger)" }}>
              {commentError}
            </p>
          )}

          {myProfile && snippet.visibility === "active" && (
            <form onSubmit={handlePostComment} className="flex items-start gap-2">
              <textarea
                rows={1}
                maxLength={280}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a reply (plain text, max 280)..."
                className="flex-1 px-3 py-2 text-xs rounded border resize-none"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
              <button
                type="submit"
                disabled={postingComment || !commentText.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-extrabold rounded cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "1.5px solid #242321",
                }}
              >
                <Send size={12} />
                <span>{postingComment ? "..." : "Reply"}</span>
              </button>
            </form>
          )}
        </div>
      )}
      {/* Full-size image lightbox modal */}
      {lightboxMounted && safeImageData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Snippet image preview"
          onClick={() => setLightboxOpen(false)}
          className={`fixed inset-0 z-[85] flex items-center justify-center p-4 sm:p-8 bg-black/80 ${
            lightboxExiting ? "bb-backdrop-exit" : "bb-backdrop-enter"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative max-w-4xl w-full max-h-[90dvh] rounded-md p-3 sm:p-4 flex flex-col gap-2.5 ${
              lightboxExiting ? "bb-modal-exit" : "bb-modal-enter"
            }`}
            style={{
              backgroundColor: "#FFFBF2",
              border: "2.5px solid #242321",
              boxShadow: "6px 8px 0 #242321",
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono-code text-xs font-bold truncate" style={{ color: "#242321" }}>
                @{username} · {topicLabel}
              </p>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close full size image"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "1.5px solid #242321",
                }}
              >
                <X size={14} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>
            <div className="overflow-auto flex items-center justify-center bg-[#F4EBDD] rounded border border-[#242321]/20 p-2 min-h-0">
              <img
                src={safeImageData}
                alt={snippet.imageAlt || `Image attached by @${username}`}
                decoding="async"
                className="max-h-[75dvh] w-auto max-w-full object-contain rounded-sm"
              />
            </div>
            {snippet.imageAlt && (
              <p className="text-xs font-medium px-1" style={{ color: "#4f3f2c" }}>
                {snippet.imageAlt}
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

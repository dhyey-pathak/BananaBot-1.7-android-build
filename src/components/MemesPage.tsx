import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Film,
  ImagePlus,
  Laugh,
  LayoutList,
  Lock,
  LogIn,
  Maximize2,
  MessageSquare,
  RefreshCw,
  Send,
  Shuffle,
  Tag,
  X,
} from "lucide-react";
import { getZineLoadingLine, triggerHaptic } from "../lib/zineMood";
import { emitComboAction } from "../lib/livelinessPrefs";
import { ThinkingSticker } from "./ThinkingSticker";
import { useAuth } from "./AuthContext";
import { MemberAvatar } from "./BananaAvatars";
import { SnippetCard } from "./SnippetCard";
import { ReportModal } from "./ReportModal";
import { MemeChillViewer } from "./MemeChillViewer";
import { PostAsPersonaPicker } from "./PostAsPersonaPicker";
import { SnideoPlayer } from "./SnideoPlayer";
import { SnippetWildcardQuiz } from "./SnippetWildcardQuiz";
import { validateSnippetTextOnServer } from "../lib/api";
import {
  getSnippetAuthorDisplay,
  listHousePersonas,
  mergePersonasWithStarters,
} from "../lib/housePersonas";
import {
  hasActiveSnippetAccess,
  hasPassedSnippetQuiz,
  markSnippetQuizPassed,
} from "../lib/profileStore";
import {
  compressSnippetImageFile,
  formatImageSize,
  SNIPPET_IMAGE_MAX_ALT_LEN,
  type CompressedSnippetImage,
} from "../lib/snippetImageUpload";
import {
  formatVideoSize,
  prepareSnideoFile,
  SNIDEO_MAX_DURATION_SEC,
  type PreparedSnideo,
} from "../lib/memeVideoUpload";
import {
  adminSetSnippetDemo,
  adminSetSnippetPersonaBadge,
  adminSetSnippetVisibility,
  blockMember,
  createSnippet,
  deleteSnippetDoc,
  filterVisibleSnippets,
  getProfilesByUids,
  listActiveSnippetsPage,
  loadMyBlocksAndMutes,
  muteMember,
  submitReport,
  updateSnippetContent,
} from "../lib/snippetsStore";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  type BlockEntryDoc,
  type HousePersonaDoc,
  type MuteEntryDoc,
  type PageId,
  type PublicProfile,
  type ReportReason,
  type ReportTargetType,
  type SnippetDoc,
} from "../types";

type MemeFilter = "all" | "images" | "snideos";

const MEMES_PAGE_SIZE = 12;

interface MemesPageProps {
  onNavigate: (page: PageId) => void;
  onViewPublicProfile: (username: string) => void;
  onAskAboutSnippet?: (snippet: SnippetDoc) => void;
}

export function MemesPage({
  onNavigate,
  onViewPublicProfile,
  onAskAboutSnippet,
}: MemesPageProps) {
  const {
    authReady,
    user,
    privateAccount,
    publicProfile,
    isAdmin,
    signingIn,
    signInWithGoogle,
    refreshMyProfile,
  } = useAuth();

  const isSuspended = Boolean(privateAccount && privateAccount.status === "suspended" && !isAdmin);
  const isMember = hasActiveSnippetAccess({
    user,
    privateAccount,
    publicProfile,
    isAdmin,
  });
  const quizAlreadyPassed = hasPassedSnippetQuiz(privateAccount, isAdmin, user?.uid);

  // Feed state
  const [memes, setMemes] = useState<SnippetDoc[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [profilesCache, setProfilesCache] = useState<Record<string, PublicProfile>>({});
  const [blocks, setBlocks] = useState<BlockEntryDoc[]>([]);
  const [mutes, setMutes] = useState<MuteEntryDoc[]>([]);

  // View mode & filters
  const [filter, setFilter] = useState<MemeFilter>("all");
  const [chillOpen, setChillOpen] = useState(false);
  const [chillIndex, setChillIndex] = useState(0);

  // Composer state ("Drop a Meme")
  const [composerOpen, setComposerOpen] = useState(true);
  const [caption, setCaption] = useState("");
  const [attachedImage, setAttachedImage] = useState<CompressedSnippetImage | null>(null);
  const [imageAlt, setImageAlt] = useState("");
  const [attachedVideo, setAttachedVideo] = useState<PreparedSnideo | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [preparingVideo, setPreparingVideo] = useState(false);
  const [markAsDemo, setMarkAsDemo] = useState(false);
  const [posting, setPosting] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [publishFeedback, setPublishFeedback] = useState<{
    kind: "success" | "error";
    title: string;
    detail?: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Admin-only House Personas ("Post As") state
  const [personas, setPersonas] = useState<HousePersonaDoc[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState("");
  const [personaShowBadge, setPersonaShowBadge] = useState(true);
  const [personaBadgeLabel, setPersonaBadgeLabel] = useState<string>(HOUSE_PERSONA_BADGE_PRESETS[0]);

  useEffect(() => {
    if (!isAdmin) {
      setPersonas([]);
      setSelectedPersonaId("");
      return;
    }
    let cancelled = false;
    listHousePersonas()
      .then((rows) => {
        if (!cancelled) setPersonas(mergePersonasWithStarters(rows));
      })
      .catch(() => {
        if (!cancelled) setPersonas(mergePersonasWithStarters([]));
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const activePersona = useMemo(
    () =>
      isAdmin && selectedPersonaId
        ? personas.find((p) => p.id === selectedPersonaId && p.active) || null
        : null,
    [isAdmin, personas, selectedPersonaId]
  );

  const handleSelectPersonaId = useCallback(
    (nextId: string) => {
      setSelectedPersonaId(nextId);
      const found = personas.find((p) => p.id === nextId);
      if (found) {
        setPersonaShowBadge(found.showBadge);
        setPersonaBadgeLabel(found.badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0]);
      }
    },
    [personas]
  );

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    snippetId?: string;
    targetAuthorId: string;
    targetUsername: string;
    label: string;
  } | null>(null);

  const blockedUids = useMemo(() => new Set(blocks.map((b) => b.blockedUid)), [blocks]);
  const mutedUids = useMemo(() => new Set(mutes.map((m) => m.mutedUid)), [mutes]);

  const hydrateAuthors = useCallback(async (items: SnippetDoc[]) => {
    const uids = items.map((s) => s.authorId);
    if (uids.length === 0) return;
    const loaded = await getProfilesByUids(uids);
    setProfilesCache((prev) => ({ ...prev, ...loaded }));
  }, []);

  const loadFeed = useCallback(
    async (opts?: { reset?: boolean }) => {
      if (!isMember || !user) return;
      const isReset = opts?.reset !== false;
      if (isReset) {
        setLoading(true);
        setFeedError(null);
      } else {
        setLoadingMore(true);
      }
      try {
        const page = await listActiveSnippetsPage({
          topic: "meme",
          cursor: isReset ? null : cursor,
          pageSize: MEMES_PAGE_SIZE,
        });
        await hydrateAuthors(page.snippets);
        if (isReset) {
          setMemes(page.snippets);
        } else {
          setMemes((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            return [...prev, ...page.snippets.filter((m) => !seen.has(m.id))];
          });
        }
        setCursor(page.lastCursor);
        setHasMore(page.hasMore);
      } catch (err) {
        setFeedError(err instanceof Error ? err.message : "Could not load Meme Zone right now.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [cursor, hydrateAuthors, isMember, user]
  );

  useEffect(() => {
    if (!authReady || !isMember || !user) return;
    void Promise.all([
      loadMyBlocksAndMutes(user.uid).catch(() => ({ blocks: [], mutes: [] })),
    ]).then(([bm]) => {
      setBlocks(bm.blocks);
      setMutes(bm.mutes);
    });
    void loadFeed({ reset: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isMember, user?.uid]);

  // Auto-dismiss success banners
  useEffect(() => {
    if (!publishFeedback || publishFeedback.kind !== "success") return;
    const t = window.setTimeout(() => setPublishFeedback(null), 4800);
    return () => window.clearTimeout(t);
  }, [publishFeedback]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const visibleMemes = useMemo(() => {
    const base = filterVisibleSnippets(memes, {
      blockedUids,
      mutedUids,
      profilesCache,
      includeNonActive: isAdmin,
    });
    if (filter === "images") return base.filter((m) => Boolean(m.imageData) && !m.videoData);
    if (filter === "snideos") return base.filter((m) => Boolean(m.videoData));
    return base;
  }, [blockedUids, filter, isAdmin, memes, mutedUids, profilesCache]);

  // Keep chillIndex clamped if filtering/deleting shrinks the list
  useEffect(() => {
    if (chillOpen && visibleMemes.length === 0) {
      setChillOpen(false);
      setChillIndex(0);
    } else if (chillIndex >= visibleMemes.length && visibleMemes.length > 0) {
      setChillIndex(visibleMemes.length - 1);
    }
  }, [chillIndex, chillOpen, visibleMemes.length]);

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setComposerError(null);
    setPublishFeedback(null);
    setCompressingImage(true);
    try {
      const compressed = await compressSnippetImageFile(file, { bypassLimits: isAdmin });
      setAttachedVideo(null); // one primary media type per meme keeps doc safely under 1 MB
      setAttachedImage(compressed);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : "Could not process that image.");
    } finally {
      setCompressingImage(false);
    }
  };

  const handleSelectVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setComposerError(null);
    setPublishFeedback(null);
    setPreparingVideo(true);
    try {
      const prepared = await prepareSnideoFile(file, { bypassLimits: isAdmin });
      setAttachedImage(null);
      setImageAlt("");
      setAttachedVideo(prepared);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : "Could not attach that snideo.");
    } finally {
      setPreparingVideo(false);
    }
  };

  const handleDropMeme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicProfile || posting) return;
    const rawCaption = caption.trim();
    if (!rawCaption && !attachedImage && !attachedVideo) {
      setComposerError("Add a punchline caption, a meme image, or a short snideo first!");
      return;
    }

    setPosting(true);
    setComposerError(null);
    setPublishFeedback(null);

    try {
      let cleanCaption = "";
      if (rawCaption) {
        const checked = await validateSnippetTextOnServer({ text: rawCaption, kind: "snippet" });
        if (!checked.ok || !checked.text) {
          const msg = checked.error || "Please use plain text only in your caption.";
          setComposerError(msg);
          setPublishFeedback({ kind: "error", title: "Could not publish meme", detail: msg });
          return;
        }
        cleanCaption = checked.text;
      }

      const created = await createSnippet({
        authorProfile: publicProfile,
        content: cleanCaption,
        topic: "meme",
        category: "meme",
        isMeme: true,
        imageData: attachedImage?.dataUrl,
        imageAlt: attachedImage ? imageAlt : undefined,
        videoData: attachedVideo?.dataUrl,
        videoMimeType: attachedVideo?.mimeType,
        isDemo: isAdmin && markAsDemo,
        isAdmin,
        persona: activePersona,
        personaBadgeLabel:
          activePersona && personaShowBadge
            ? personaBadgeLabel.trim() || activePersona.badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0]
            : undefined,
      });

      setMemes((prev) => [created, ...prev]);
      setProfilesCache((prev) => ({ ...prev, [publicProfile.uid]: publicProfile }));
      setCaption("");
      setAttachedImage(null);
      setImageAlt("");
      setAttachedVideo(null);
      setMarkAsDemo(false);
      setPublishFeedback({
        kind: "success",
        title: "Published",
        detail: activePersona
          ? `Posted as @${activePersona.handle} in the Meme Zone.`
          : attachedVideo
            ? "Your snideo is live in the Meme Zone."
            : "Your meme is live in the Meme Zone.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not publish meme right now.";
      setComposerError(msg);
      setPublishFeedback({ kind: "error", title: "Could not publish meme", detail: msg });
    } finally {
      setPosting(false);
    }
  };

  const handleEditMeme = async (snippetId: string, nextContent: string) => {
    const existing = memes.find((m) => m.id === snippetId);
    const updated = await updateSnippetContent(
      snippetId,
      nextContent,
      existing
        ? {
            authorUsername: existing.authorUsername,
            authorDisplayName: existing.authorDisplayName,
            displayAuthorHandle: existing.displayAuthorHandle,
            displayAuthorName: existing.displayAuthorName,
            topic: existing.topic,
          }
        : undefined
    );
    setMemes((prev) => prev.map((m) => (m.id === snippetId ? updated : m)));
  };

  const handleDeleteMeme = async (snippetId: string) => {
    await deleteSnippetDoc(snippetId);
    setMemes((prev) => prev.filter((m) => m.id !== snippetId));
    setNotice("Meme deleted.");
  };

  const handleAdminVisibility = async (
    snippetId: string,
    next: "active" | "hidden" | "removed"
  ) => {
    await adminSetSnippetVisibility(snippetId, next);
    setMemes((prev) =>
      prev.map((m) => (m.id === snippetId ? { ...m, visibility: next } : m))
    );
  };

  const handleAdminToggleDemo = async (snippetId: string, nextDemo: boolean) => {
    await adminSetSnippetDemo(snippetId, nextDemo);
    setMemes((prev) =>
      prev.map((m) => (m.id === snippetId ? { ...m, isDemo: nextDemo } : m))
    );
    setNotice(nextDemo ? "Demo badge enabled." : "Demo badge removed.");
  };

  const handleAdminUpdatePersonaBadge = async (snippetId: string, nextBadge: string) => {
    await adminSetSnippetPersonaBadge(snippetId, nextBadge);
    setMemes((prev) =>
      prev.map((m) =>
        m.id === snippetId ? { ...m, displayAuthorBadge: nextBadge.trim() || undefined } : m
      )
    );
    setNotice(nextBadge.trim() ? `Badge set to "${nextBadge.trim()}".` : "Persona badge hidden.");
  };

  const handleBlock = async (targetUid: string, targetUsername: string) => {
    if (!user) return;
    await blockMember(user.uid, targetUid, targetUsername);
    setBlocks((prev) => [
      ...prev.filter((b) => b.blockedUid !== targetUid),
      { blockedUid: targetUid, blockedUsername: targetUsername, createdAt: new Date().toISOString() },
    ]);
    setNotice(`Blocked @${targetUsername}.`);
  };

  const handleMute = async (targetUid: string, targetUsername: string) => {
    if (!user) return;
    await muteMember(user.uid, targetUid, targetUsername);
    setMutes((prev) => [
      ...prev.filter((m) => m.mutedUid !== targetUid),
      { mutedUid: targetUid, mutedUsername: targetUsername, createdAt: new Date().toISOString() },
    ]);
    setNotice(`Muted @${targetUsername}.`);
  };

  const handleSubmitReport = async ({
    reason,
    details,
  }: {
    reason: ReportReason;
    details: string;
  }) => {
    if (!publicProfile || !reportTarget) return;
    await submitReport({
      reporterProfile: publicProfile,
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      snippetId: reportTarget.snippetId,
      targetAuthorId: reportTarget.targetAuthorId,
      targetUsername: reportTarget.targetUsername,
      reason,
      details,
    });
    setReportTarget(null);
    setNotice("Report submitted privately to moderators.");
  };

  // ==================== AUTH / INVITE GATES ====================
  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-5 py-16 text-center">
        <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-ink-subtle)" }}>
          Loading Meme Zone...
        </p>
      </main>
    );
  }

  if (!user || !isMember) {
    const showQuiz = Boolean(user && !isSuspended && !quizAlreadyPassed);
    const needsProfile = Boolean(user && !isSuspended && quizAlreadyPassed && !publicProfile);

    return (
      <main className="max-w-3xl mx-auto px-5 py-12 space-y-6">
        <section
          className="rounded-md p-6 sm:p-7 stamp-shadow text-center space-y-5"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "2px solid var(--bb-border-strong)",
          }}
        >
          <div
            className="w-12 h-12 rounded-full mx-auto flex items-center justify-center"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            <Lock size={22} aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-black" style={{ color: "var(--bb-ink)" }}>
            {isSuspended ? "Meme Zone Locked" : "Unlock Meme Zone"}
          </h1>
          <p className="text-sm leading-relaxed max-w-lg mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
            {isSuspended
              ? "Your Snippets account is currently suspended, so Memes and Snideos are locked. Normal BananaBot chat still works for you."
              : !user
                ? "No invite code needed! Sign in with Google and pass the quick 5-question Wildcard Quiz to browse memes, watch snideos, and use Chill Mode. Guest BananaBot chat is still wide open!"
                : needsProfile
                  ? "You already passed the Wildcard Quiz! Finish setting up your profile to unlock Memes and Snideos."
                  : "Pass the goofy 5-question Wildcard Quiz once below to unlock Meme Zone, Snideos, and Chill Mode."}
          </p>

          {showQuiz && user && (
            <SnippetWildcardQuiz
              onPassed={async () => {
                await markSnippetQuizPassed(user.uid);
                await refreshMyProfile();
              }}
              onContinue={() => {
                if (!publicProfile) onNavigate("profile");
              }}
              continueLabel={publicProfile ? "Enter Meme Zone" : "Finish Profile Setup"}
            />
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {!user ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded text-sm font-extrabold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                <LogIn size={16} aria-hidden="true" />
                <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
              </button>
            ) : needsProfile ? (
              <button
                type="button"
                onClick={() => onNavigate("profile")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded text-sm font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                <span>Finish Profile Setup</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded text-sm font-bold border cursor-pointer"
              style={{
                backgroundColor: "var(--bb-bg-alt)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            >
              <MessageSquare size={15} aria-hidden="true" />
              <span>Go to Chat</span>
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-9 sm:py-12 space-y-6">
      {/* Zine-Themed Meme Zone Header */}
      <header
        className="relative rounded-md p-5 sm:p-6 overflow-hidden stamp-shadow"
        style={{
          backgroundColor: "#F4EBDD",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "6px 6px 0 #F5CE42",
        }}
      >
        {/* Subtle inline SVG zine doodles */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 80"
          className="hidden sm:block absolute right-3 top-2 w-28 h-20 opacity-20 pointer-events-none"
          fill="none"
          stroke="#856B4F"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M12 52 L28 18 L44 42 L68 12 L84 46 L108 26" />
          <circle cx="24" cy="64" r="5" />
          <path d="M90 62 l6 6 m0 -6 l-6 6" />
        </svg>

        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate("snippets")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border-2 border-[#242321] cursor-pointer bg-[#FFFBF2] hover:bg-[#FFF3B0] transition-colors"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>Back to Snippets</span>
            </button>

            {/* Viewing Mode Toggle: Scroll vs. Chill Mode */}
            <div
              className="inline-flex items-center p-1 rounded border-2 border-[#242321] gap-1"
              style={{ backgroundColor: "#FFFBF2" }}
              role="group"
              aria-label="Meme viewing mode"
            >
              <button
                type="button"
                onClick={() => setChillOpen(false)}
                aria-pressed={!chillOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-extrabold cursor-pointer transition-colors"
                style={{
                  backgroundColor: !chillOpen ? "#242321" : "transparent",
                  color: !chillOpen ? "#F5CE42" : "#242321",
                }}
              >
                <LayoutList size={13} aria-hidden="true" />
                <span>Scroll</span>
              </button>
              <button
                type="button"
                disabled={visibleMemes.length === 0}
                onClick={() => {
                  setChillIndex(0);
                  setChillOpen(true);
                }}
                aria-pressed={chillOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-extrabold cursor-pointer disabled:opacity-45 transition-colors"
                style={{
                  backgroundColor: chillOpen ? "#F5CE42" : "transparent",
                  color: "#242321",
                }}
              >
                <Maximize2 size={13} aria-hidden="true" />
                <span>Chill Mode</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm font-mono-code text-[11px] font-extrabold uppercase tracking-widest -rotate-1"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <Laugh size={12} aria-hidden="true" />
                <span>Certified Chaos</span>
              </span>
              <span className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-[#856B4F]">
                Images · Short &ldquo;Snideos&rdquo; · Sound on &amp; true aspect
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight leading-none">
              Meme Zone
            </h1>
            <p className="text-[15px] sm:text-sm text-[#4A433A] max-w-xl">
              Drop image memes or short MP4/WebM snideos, scroll casually, or flip into distraction-free Chill Mode with keyboard &amp; swipe nav.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={visibleMemes.length === 0}
                onClick={() => {
                  if (visibleMemes.length === 0) return;
                  const pick = Math.floor(Math.random() * visibleMemes.length);
                  triggerHaptic(10);
                  emitComboAction("Random Peel!");
                  setChillIndex(pick);
                  setChillOpen(true);
                }}
                className="bb-yellow-hover-glow inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-45 active:scale-[0.97]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                <Shuffle size={14} aria-hidden="true" />
                <span>Random Peel</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Peel of the Moment Spotlight + Finish the Line */}
      {visibleMemes.length > 0 && (
        <div
          className="rounded-md p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: "#FFF3B0",
            color: "#242321",
            border: "2.5px solid #242321",
            boxShadow: "4px 4px 0 #242321",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="min-w-0 space-y-0.5">
              <span className="inline-block px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase bg-[#242321] text-[#F5CE42]">
                Peel of the Moment
              </span>
              <p className="text-xs sm:text-sm font-bold truncate">
                @{getSnippetAuthorDisplay(visibleMemes[0], profilesCache[visibleMemes[0].authorId]).handle}: {visibleMemes[0].content.trim() || "Fresh visual drop inside Meme Zone!"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              emitComboAction("Spotlight!");
              setChillIndex(0);
              setChillOpen(true);
            }}
            className="shrink-0 min-h-[38px] px-3 rounded border-2 border-[#242321] bg-[#FFFBF2] text-xs font-extrabold cursor-pointer active:scale-[0.97]"
          >
            Open in Chill →
          </button>
        </div>
      )}

      {/* Published / Error Banner (sticky near top on mobile so it stays visible while scrolled) */}
      {publishFeedback && (
        <div
          role={publishFeedback.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:static z-30 px-4 py-3 rounded-md border-2 flex items-center justify-between gap-3 bb-panel-enter"
          style={
            publishFeedback.kind === "success"
              ? {
                  backgroundColor: "#F5CE42",
                  borderColor: "#1E7E34",
                  color: "#1B3B21",
                  boxShadow: "3px 3px 0 #1E7E34",
                }
              : {
                  backgroundColor: "var(--bb-danger-bg)",
                  borderColor: "var(--bb-danger)",
                  color: "var(--bb-danger)",
                }
          }
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold min-w-0">
            {publishFeedback.kind === "success" ? (
              <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" />
            ) : (
              <AlertTriangle size={16} aria-hidden="true" className="shrink-0" />
            )}
            <span className="truncate">
              {publishFeedback.title}
              {publishFeedback.detail ? ` — ${publishFeedback.detail}` : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPublishFeedback(null)}
            aria-label="Dismiss banner"
            className="p-1 rounded cursor-pointer hover:bg-black/10 shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2.5 rounded border text-xs font-bold flex items-center justify-between gap-3 bb-panel-enter"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "var(--bb-accent-ink)",
            borderColor: "#242321",
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 rounded cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Drop a Meme Composer */}
      {publicProfile && (
        <section
          className="rounded-md p-5 stamp-shadow space-y-3"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "2px solid var(--bb-border-strong)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              className="font-display text-xl font-black flex items-center gap-2"
              style={{ color: "var(--bb-ink)" }}
            >
              <span>Drop a Meme</span>
            </h2>
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="font-mono-code text-[11px] font-bold underline cursor-pointer"
              style={{ color: "var(--bb-gold)" }}
            >
              {composerOpen ? "Hide composer" : "Open composer"}
            </button>
          </div>

          {composerOpen && (
            <form onSubmit={handleDropMeme} className="space-y-3 bb-panel-enter">
              {isAdmin && (
                <PostAsPersonaPicker
                  isAdmin={isAdmin}
                  adminProfile={publicProfile}
                  personas={personas}
                  selectedPersonaId={selectedPersonaId}
                  onSelectPersonaId={handleSelectPersonaId}
                  showBadge={personaShowBadge}
                  onToggleShowBadge={setPersonaShowBadge}
                  badgeLabel={personaBadgeLabel}
                  onChangeBadgeLabel={setPersonaBadgeLabel}
                  onManagePersonas={() => onNavigate("settings")}
                />
              )}
              <div className="flex items-start gap-3">
                <MemberAvatar
                  displayName={activePersona ? activePersona.displayName : publicProfile.displayName}
                  avatarType={activePersona ? "banana" : publicProfile.avatarType}
                  bananaAvatarId={activePersona ? activePersona.avatar : publicProfile.bananaAvatarId}
                  avatarDataUrl={activePersona ? undefined : publicProfile.avatarDataUrl}
                  size={38}
                />
                <div className="flex-1 space-y-2.5 min-w-0">
                  <div className="space-y-1">
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Optional punchline / caption (plain text only, max 280 chars)..."
                      aria-label="Meme caption"
                      className="w-full px-3 py-2 text-sm rounded border resize-none"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        borderColor: "var(--bb-border-strong)",
                        color: "var(--bb-ink)",
                      }}
                    />
                    {caption.trim().length > 0 && (
                      <p className="font-mono-code text-[10px] font-semibold" style={{ color: "var(--bb-ink-subtle)" }}>
                        Draft kept locally until you post · {caption.length}/280
                      </p>
                    )}
                  </div>

                  {/* Image preview (Desk Polaroid) */}
                  {attachedImage && (
                    <div
                      className="p-3 rounded border-2 space-y-2 bb-panel-enter"
                      style={{
                        backgroundColor: "var(--bb-bg-alt)",
                        borderColor: "var(--bb-border-strong)",
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                        <div className="bb-polaroid-preview w-full sm:w-40 shrink-0 rounded-sm">
                          <img
                            src={attachedImage.dataUrl}
                            alt={imageAlt.trim() || "Meme preview"}
                            decoding="async"
                            className="w-full h-32 sm:h-28 object-cover rounded-sm"
                            style={{ backgroundColor: "#FFFBF2" }}
                          />
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono-code text-[11px] font-semibold" style={{ color: "var(--bb-gold)" }}>
                              Meme Image · {attachedImage.width}×{attachedImage.height} · ~{formatImageSize(attachedImage.approxBytes)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachedImage(null);
                                setImageAlt("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                              style={{
                                backgroundColor: "var(--bb-danger-bg)",
                                borderColor: "var(--bb-danger)",
                                color: "var(--bb-danger)",
                              }}
                            >
                              <X size={12} aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={SNIPPET_IMAGE_MAX_ALT_LEN}
                            value={imageAlt}
                            onChange={(e) => setImageAlt(e.target.value)}
                            placeholder="Optional alt text for accessibility..."
                            aria-label="Meme image alt text"
                            className="w-full px-2.5 py-1.5 text-xs rounded border"
                            style={{
                              backgroundColor: "var(--bb-bg)",
                              borderColor: "var(--bb-border-strong)",
                              color: "var(--bb-ink)",
                            }}
                          />
                          {attachedImage.warning && (
                            <p
                              role="status"
                              className="flex items-start gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded border"
                              style={{
                                backgroundColor: "#FFF3B0",
                                borderColor: "#242321",
                                color: "#242321",
                              }}
                            >
                              <AlertTriangle size={13} className="shrink-0 mt-0.5" style={{ color: "#856B4F" }} aria-hidden="true" />
                              <span>{attachedImage.warning}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Snideo preview */}
                  {attachedVideo && (
                    <div
                      className="p-3 rounded border-2 space-y-2 bb-panel-enter"
                      style={{
                        backgroundColor: "var(--bb-bg-alt)",
                        borderColor: "var(--bb-border-strong)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-code text-[11px] font-semibold" style={{ color: "var(--bb-gold)" }}>
                          Snideo ready · {attachedVideo.mimeType === "video/webm" ? "WebM" : "MP4"} · {formatVideoSize(attachedVideo.bytes)}
                          {typeof attachedVideo.durationSec === "number"
                            ? ` · ${attachedVideo.durationSec.toFixed(1)}s`
                            : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAttachedVideo(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                          style={{
                            backgroundColor: "var(--bb-danger-bg)",
                            borderColor: "var(--bb-danger)",
                            color: "var(--bb-danger)",
                          }}
                        >
                          <X size={12} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                      <SnideoPlayer
                        src={attachedVideo.dataUrl}
                        mimeType={attachedVideo.mimeType}
                        ariaLabel="Attached snideo preview"
                        maxHeight="40vh"
                        tagLabel="PREVIEW"
                        compact
                        loop
                      />
                      {attachedVideo.warning && (
                        <p
                          role="status"
                          className="flex items-start gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded border"
                          style={{
                            backgroundColor: "#FFF3B0",
                            borderColor: "#242321",
                            color: "#242321",
                          }}
                        >
                          <AlertTriangle size={13} className="shrink-0 mt-0.5" style={{ color: "#856B4F" }} aria-hidden="true" />
                          <span>{attachedVideo.warning}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {composerError && (
                <p
                  role="alert"
                  className="text-xs font-bold px-3 py-2 rounded border"
                  style={{
                    backgroundColor: "var(--bb-danger-bg)",
                    borderColor: "var(--bb-danger)",
                    color: "var(--bb-danger)",
                  }}
                >
                  {composerError}
                </p>
              )}

              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleSelectImage(e)}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={compressingImage || preparingVideo || posting}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-bold border cursor-pointer disabled:opacity-50 active:scale-[0.97]"
                    style={{
                      backgroundColor: "var(--bb-bg-alt)",
                      borderColor: "var(--bb-border-strong)",
                      color: "var(--bb-ink)",
                    }}
                  >
                    {compressingImage ? <ThinkingSticker size={28} bob /> : <ImagePlus size={15} aria-hidden="true" />}
                    <span>{compressingImage ? "Compressing..." : "Meme Image"}</span>
                  </button>

                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={(e) => void handleSelectVideo(e)}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={preparingVideo || compressingImage || posting}
                    onClick={() => videoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-bold border cursor-pointer disabled:opacity-50 active:scale-[0.97]"
                    style={{
                      backgroundColor: "var(--bb-bg-alt)",
                      borderColor: "var(--bb-border-strong)",
                      color: "var(--bb-ink)",
                    }}
                    title={
                      isAdmin
                        ? "Admin mode: MP4/WebM snideo (client size & duration caps bypassed; Firestore hard limit is 1 MB/doc)"
                        : `Short MP4/WebM snideo (max ~540 KB, ≤ ${SNIDEO_MAX_DURATION_SEC}s)`
                    }
                  >
                    {preparingVideo ? <ThinkingSticker size={28} bob /> : <Film size={15} aria-hidden="true" />}
                    <span>{preparingVideo ? "Checking..." : "Snideo (MP4/WebM)"}</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setMarkAsDemo((prev) => !prev)}
                      aria-pressed={markAsDemo}
                      className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded text-[11px] font-bold border cursor-pointer active:scale-[0.97]"
                      style={{
                        backgroundColor: markAsDemo ? "#F5CE42" : "var(--bb-bg-alt)",
                        color: markAsDemo ? "#242321" : "var(--bb-ink-muted)",
                        borderColor: "var(--bb-border-strong)",
                      }}
                    >
                      <Tag size={11} aria-hidden="true" />
                      <span>{markAsDemo ? "Demo badge ON" : "Mark Demo"}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                  <span className="font-mono-code text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                    {caption.length}/280
                  </span>
                  <button
                    type="submit"
                    disabled={posting || compressingImage || preparingVideo || (!caption.trim() && !attachedImage && !attachedVideo)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded text-xs font-extrabold cursor-pointer disabled:opacity-50 active:scale-[0.97]"
                    style={{
                      backgroundColor: "#F5CE42",
                      color: "#242321",
                      border: "2px solid #242321",
                      boxShadow: "3px 3px 0 #242321",
                    }}
                  >
                    <Send size={14} aria-hidden="true" />
                    <span>{posting ? "Publishing..." : "Post Meme"}</span>
                  </button>
                </div>
              </div>
              <p className="font-mono-code text-[10px]" style={{ color: "var(--bb-ink-subtle)" }}>
                Images: JPEG/PNG/WebP auto-compressed under 700 KB (max 10 MB raw). Snideos: MP4/WebM only, ≤540 KB raw / ≤{SNIDEO_MAX_DURATION_SEC}s.
              </p>
            </form>
          )}
        </section>
      )}

      {/* Filter Bar + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Filter memes">
          {(
            [
              { id: "all", label: "All Memes" },
              { id: "images", label: "Images" },
              { id: "snideos", label: "Snideos" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className="bb-tab-btn px-3.5 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: filter === f.id ? "var(--bb-accent)" : "var(--bb-surface)",
                color: filter === f.id ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadFeed({ reset: true })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
            color: "var(--bb-ink)",
          }}
        >
          <RefreshCw size={12} className={loading ? "animate-spin" : undefined} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Scroll Mode Feed */}
      {loading ? (
        <div
          className="rounded-md p-10 text-center font-mono-code text-xs uppercase tracking-widest border-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
            color: "var(--bb-ink-subtle)",
          }}
        >
          {getZineLoadingLine("memes")}
        </div>
      ) : feedError ? (
        <div
          role="alert"
          className="rounded-md p-6 border-2 text-center space-y-3"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          <p className="text-sm font-bold">{feedError}</p>
          <button
            type="button"
            onClick={() => void loadFeed({ reset: true })}
            className="px-3.5 py-1.5 rounded text-xs font-bold border border-current cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : visibleMemes.length === 0 ? (
        <div
          className="rounded-md p-10 text-center space-y-2 border-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          <Laugh size={28} className="mx-auto opacity-60" style={{ color: "var(--bb-gold)" }} aria-hidden="true" />
          <p className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
            {filter === "all"
              ? "No memes dropped yet"
              : filter === "snideos"
                ? "No snideos yet"
                : "No image memes yet"}
          </p>
          <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
            Be the first invited member to drop something iconic in the Meme Zone!
          </p>
        </div>
      ) : (
        <section aria-label="Meme feed" className="space-y-4">
          {visibleMemes.map((meme, idx) => (
            <div key={meme.id} className="relative space-y-1.5">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setChillIndex(idx);
                    setChillOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:underline"
                  style={{ color: "var(--bb-gold)" }}
                >
                  <Maximize2 size={10} aria-hidden="true" />
                  <span>Open in Chill Mode</span>
                </button>
              </div>
              <SnippetCard
                snippet={meme}
                authorProfile={profilesCache[meme.authorId]}
                myProfile={publicProfile}
                isAdmin={isAdmin}
                blockedUids={blockedUids}
                mutedUids={mutedUids}
                onViewProfile={onViewPublicProfile}
                onEdit={handleEditMeme}
                onDelete={handleDeleteMeme}
                onAdminVisibility={isAdmin ? handleAdminVisibility : undefined}
                onAdminToggleDemo={isAdmin ? handleAdminToggleDemo : undefined}
                onAdminUpdatePersonaBadge={isAdmin ? handleAdminUpdatePersonaBadge : undefined}
                onBlock={handleBlock}
                onMute={handleMute}
                onRequestReport={(target) => setReportTarget(target)}
                onAskAboutSnippet={isMember ? onAskAboutSnippet : undefined}
              />
            </div>
          ))}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadFeed({ reset: false })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded text-xs font-extrabold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                {loadingMore ? "Loading more memes..." : "Load more memes"}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Chill Mode Focus Viewer */}
      {chillOpen && visibleMemes.length > 0 && (
        <MemeChillViewer
          items={visibleMemes}
          index={chillIndex}
          hasMore={hasMore}
          loadingMore={loadingMore}
          profilesCache={profilesCache}
          myProfile={publicProfile}
          isAdmin={isAdmin}
          blockedUids={blockedUids}
          mutedUids={mutedUids}
          onChangeIndex={setChillIndex}
          onLoadMore={() => void loadFeed({ reset: false })}
          onExit={() => setChillOpen(false)}
          onViewProfile={onViewPublicProfile}
          onRequestReport={(target) => setReportTarget(target)}
        />
      )}

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          targetType={reportTarget.targetType}
          targetLabel={reportTarget.label}
          onClose={() => setReportTarget(null)}
          onSubmit={handleSubmitReport}
        />
      )}
    </main>
  );
}

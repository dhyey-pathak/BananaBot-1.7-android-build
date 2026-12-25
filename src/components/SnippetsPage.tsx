import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Compass,
  Eye,
  ImagePlus,
  Laugh,
  Layers,
  Lock,
  LogIn,
  MessageSquare,
  Newspaper,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { MemberAvatar } from "./BananaAvatars";
import { SnippetCard } from "./SnippetCard";
import { ReportModal } from "./ReportModal";
import { ModerationPanel } from "./ModerationPanel";
import { PostAsPersonaPicker } from "./PostAsPersonaPicker";
import { BananaBunchesSection } from "./BananaBunchesSection";
import { WeeklyPeelSection } from "./WeeklyPeelSection";
import { SnippetWildcardQuiz } from "./SnippetWildcardQuiz";
import { ThinkingSticker } from "./ThinkingSticker";
import { COMMUNITY_RULES, SNIPPETS_PRIVACY_NOTE } from "../constants/community";
import { validateSnippetTextOnServer } from "../lib/api";
import { listHousePersonas, mergePersonasWithStarters } from "../lib/housePersonas";
import {
  hasActiveSnippetAccess,
  hasPassedSnippetQuiz,
  markSnippetQuizPassed,
  setWeeklyPeelOptIn,
} from "../lib/profileStore";
import {
  compressSnippetImageFile,
  formatImageSize,
  SNIPPET_IMAGE_MAX_ALT_LEN,
  type CompressedSnippetImage,
} from "../lib/snippetImageUpload";
import {
  adminSetSnippetDemo,
  adminSetSnippetPersonaBadge,
  adminSetSnippetVisibility,
  blockMember,
  createSnippet,
  deleteSnippetDoc,
  filterVisibleSnippets,
  getActiveSnippetById,
  getBunchCounts,
  getProfilesByUids,
  listActiveMembers,
  listActiveSnippetsPage,
  loadMyBlocksAndMutes,
  loadWeeklyPeelRecap,
  muteMember,
  searchActiveSnippetsPage,
  submitReport,
  unblockMember,
  unmuteMember,
  updateSnippetContent,
  type WeeklyPeelRecap,
} from "../lib/snippetsStore";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  SNIPPET_TOPICS_META,
  type BlockEntryDoc,
  type HousePersonaDoc,
  type MuteEntryDoc,
  type PageId,
  type PublicProfile,
  type ReportReason,
  type ReportTargetType,
  type SnippetDoc,
  type SnippetTopic,
} from "../types";

type SnippetsTab = "latest" | "explore" | "bunches" | "peel" | "search" | "safety" | "moderation";

interface SnippetsPageProps {
  focusedSnippetId?: string;
  onClearFocusedSnippet?: () => void;
  onNavigate: (page: PageId) => void;
  onViewPublicProfile: (username: string) => void;
  onAskAboutSnippet?: (snippet: SnippetDoc) => void;
}

export function SnippetsPage({
  focusedSnippetId,
  onClearFocusedSnippet,
  onNavigate,
  onViewPublicProfile,
  onAskAboutSnippet,
}: SnippetsPageProps) {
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

  const [tab, setTab] = useState<SnippetsTab>("latest");
  const [snippets, setSnippets] = useState<SnippetDoc[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [profilesCache, setProfilesCache] = useState<Record<string, PublicProfile>>({});
  const [members, setMembers] = useState<PublicProfile[]>([]);
  const [exploreTopic, setExploreTopic] = useState<SnippetTopic | "all">("all");

  // Stage 6 Feature #5: Banana Bunches state
  const [selectedBunch, setSelectedBunch] = useState<SnippetTopic | null>(null);
  const [bunchCounts, setBunchCounts] = useState<Partial<Record<SnippetTopic, number>>>({});
  const [bunchCountsLoading, setBunchCountsLoading] = useState(false);

  // Stage 6 Feature #6: The Weekly Peel state
  const [peelRecap, setPeelRecap] = useState<WeeklyPeelRecap | null>(null);
  const [peelLoading, setPeelLoading] = useState(false);
  const [peelError, setPeelError] = useState<string | null>(null);
  const [peelToggling, setPeelToggling] = useState(false);
  const [peelOptInError, setPeelOptInError] = useState<string | null>(null);

  // Stage 4 dedicated paginated Search state
  const [searchText, setSearchText] = useState("");
  const [searchUsername, setSearchUsername] = useState("");
  const [searchTopic, setSearchTopic] = useState<SnippetTopic | "all">("all");
  const [searchResults, setSearchResults] = useState<SnippetDoc[]>([]);
  const [searchCursor, setSearchCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchFallback, setSearchFallback] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchLoadingMore, setSearchLoadingMore] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchExecuted, setSearchExecuted] = useState(false);

  // Private blocks & mutes
  const [blocks, setBlocks] = useState<BlockEntryDoc[]>([]);
  const [mutes, setMutes] = useState<MuteEntryDoc[]>([]);

  // Composer state
  const [draft, setDraft] = useState("");
  const [topic, setTopic] = useState<SnippetTopic>("general");
  const [showPreview, setShowPreview] = useState(false);
  const [posting, setPosting] = useState(false);
  const [attachedImage, setAttachedImage] = useState<CompressedSnippetImage | null>(null);
  const [imageAlt, setImageAlt] = useState("");
  const [compressingImage, setCompressingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [publishFeedback, setPublishFeedback] = useState<{
    kind: "success" | "error";
    message: string;
    detail?: string;
    id: number;
  } | null>(null);
  const publishTimerRef = useRef<number | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);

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

  const handlePersonasUpdated = useCallback((updated: HousePersonaDoc[]) => {
    setPersonas(mergePersonasWithStarters(updated));
  }, []);

  const clearPublishTimer = useCallback(() => {
    if (publishTimerRef.current !== null) {
      window.clearTimeout(publishTimerRef.current);
      publishTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPublishTimer, [clearPublishTimer]);

  const showPublishSuccess = useCallback(
    (detail?: string) => {
      clearPublishTimer();
      setComposerError(null);
      setPublishFeedback({
        kind: "success",
        message: "Published",
        detail,
        id: Date.now(),
      });
      publishTimerRef.current = window.setTimeout(() => {
        setPublishFeedback((prev) => (prev?.kind === "success" ? null : prev));
        publishTimerRef.current = null;
      }, 4000);
    },
    [clearPublishTimer]
  );

  const showPublishError = useCallback(
    (reason: string) => {
      clearPublishTimer();
      setComposerError(reason);
      setPublishFeedback({
        kind: "error",
        message: reason,
        id: Date.now(),
      });
    },
    [clearPublishTimer]
  );

  const dismissPublishFeedback = useCallback(() => {
    clearPublishTimer();
    setComposerError(null);
    setPublishFeedback(null);
  }, [clearPublishTimer]);

  // Stage 5 permalink (#/s/:snippetId) state
  const [focusedSnippet, setFocusedSnippet] = useState<SnippetDoc | null>(null);
  const [focusedLoading, setFocusedLoading] = useState(false);
  const [focusedUnavailable, setFocusedUnavailable] = useState(false);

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

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const hydrateAuthors = useCallback(async (items: SnippetDoc[]) => {
    const uids = items.map((s) => s.authorId);
    if (uids.length === 0) return;
    const loaded = await getProfilesByUids(uids);
    setProfilesCache((prev) => ({ ...prev, ...loaded }));
  }, []);

  const loadFeed = useCallback(
    async (opts?: { topicFilter?: SnippetTopic | "all"; append?: boolean }) => {
      if (!isMember || !user) return;
      const append = Boolean(opts?.append);
      const topicFilter =
        opts?.topicFilter ??
        (tab === "bunches" && selectedBunch
          ? selectedBunch
          : tab === "explore"
            ? exploreTopic
            : "all");
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const page = await listActiveSnippetsPage({
          topic: topicFilter,
          cursor: append ? cursor : null,
        });
        setSnippets((prev) => {
          if (!append) return page.snippets;
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...page.snippets.filter((s) => !seen.has(s.id))];
        });
        setCursor(page.lastCursor);
        setHasMore(page.hasMore);
        setUsedFallback(page.usedIndexFallback);
        void hydrateAuthors(page.snippets);
      } catch {
        setError("Could not load Snippets right now. Please try again.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [isMember, user, tab, exploreTopic, selectedBunch, cursor, hydrateAuthors]
  );

  const loadBunchCounts = useCallback(async () => {
    if (!isMember) return;
    setBunchCountsLoading(true);
    try {
      const counts = await getBunchCounts(SNIPPET_TOPICS_META.map((t) => t.id));
      setBunchCounts(counts);
    } finally {
      setBunchCountsLoading(false);
    }
  }, [isMember]);

  const loadWeeklyPeel = useCallback(
    async (overrideBlocks?: Set<string>, overrideMutes?: Set<string>) => {
      if (!isMember) return;
      setPeelLoading(true);
      setPeelError(null);
      try {
        const data = await loadWeeklyPeelRecap({
          blockedUids: overrideBlocks ?? blockedUids,
          mutedUids: overrideMutes ?? mutedUids,
          maxFeatured: 6,
        });
        setPeelRecap(data);
        setProfilesCache((prev) => ({ ...prev, ...data.profilesCache }));
      } catch {
        setPeelError("Could not compile The Weekly Peel right now. Please try again.");
      } finally {
        setPeelLoading(false);
      }
    },
    [isMember, blockedUids, mutedUids]
  );

  const handleToggleWeeklyPeelOptIn = async () => {
    if (!user || !publicProfile) return;
    const currentOptIn = Boolean(publicProfile.weeklyPeelOptIn ?? privateAccount?.weeklyPeelOptIn);
    const nextOptIn = !currentOptIn;
    setPeelToggling(true);
    setPeelOptInError(null);
    try {
      await setWeeklyPeelOptIn(user.uid, nextOptIn);
      await refreshMyProfile();
      showToast(
        nextOptIn
          ? "Opted in to The Weekly Peel!"
          : "Opted out — your Snippets are excluded immediately."
      );
      void loadWeeklyPeel();
    } catch (err) {
      setPeelOptInError(
        err instanceof Error ? err.message : "Could not update your Weekly Peel preference."
      );
    } finally {
      setPeelToggling(false);
    }
  };

  const handleSelectBunch = (next: SnippetTopic | null) => {
    setSelectedBunch(next);
    if (next) {
      setTopic(next);
    }
    setTab("bunches");
  };

  const runSearch = useCallback(
    async (append = false) => {
      if (!isMember || !user) return;
      if (append) setSearchLoadingMore(true);
      else setSearchLoading(true);
      setSearchError(null);
      try {
        const page = await searchActiveSnippetsPage({
          text: searchText,
          username: searchUsername,
          topic: searchTopic,
          cursor: append ? searchCursor : null,
        });
        setSearchResults((prev) => {
          if (!append) return page.snippets;
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...page.snippets.filter((s) => !seen.has(s.id))];
        });
        setSearchCursor(page.lastCursor);
        setSearchHasMore(page.hasMore);
        setSearchFallback(page.usedIndexFallback);
        setSearchExecuted(true);
        void hydrateAuthors(page.snippets);
      } catch {
        setSearchError("Could not search Snippets right now. Please try again.");
      } finally {
        setSearchLoading(false);
        setSearchLoadingMore(false);
      }
    },
    [isMember, user, searchText, searchUsername, searchTopic, searchCursor, hydrateAuthors]
  );

  // Load safety lists once when member enters Snippets
  useEffect(() => {
    if (!isMember || !user) return;
    loadMyBlocksAndMutes(user.uid)
      .then(({ blocks: b, mutes: m }) => {
        setBlocks(b);
        setMutes(m);
      })
      .catch(() => undefined);
  }, [isMember, user]);

  // Load focused Snippet for #/s/:snippetId permalink strictly enforcing visibility, blocks, mutes & suspension
  useEffect(() => {
    if (!focusedSnippetId || !isMember || !user) {
      setFocusedSnippet(null);
      setFocusedUnavailable(false);
      setFocusedLoading(false);
      return;
    }
    let cancelled = false;
    setFocusedLoading(true);
    setFocusedUnavailable(false);
    setFocusedSnippet(null);
    Promise.all([
      getActiveSnippetById(focusedSnippetId),
      loadMyBlocksAndMutes(user.uid).catch(() => ({ blocks: [] as BlockEntryDoc[], mutes: [] as MuteEntryDoc[] })),
    ])
      .then(async ([docItem, safety]) => {
        if (cancelled) return;
        if (!docItem) {
          setFocusedUnavailable(true);
          return;
        }
        const loadedProfiles = await getProfilesByUids([docItem.authorId]);
        if (cancelled) return;
        setProfilesCache((prev) => ({ ...prev, ...loadedProfiles }));
        const bSet = new Set(safety.blocks.map((b) => b.blockedUid));
        const mSet = new Set(safety.mutes.map((m) => m.mutedUid));
        const allowed = filterVisibleSnippets([docItem], {
          blockedUids: bSet,
          mutedUids: mSet,
          profilesCache: loadedProfiles,
          includeNonActive: false,
        });
        if (allowed.length === 0) {
          setFocusedUnavailable(true);
        } else {
          setFocusedSnippet(allowed[0]);
        }
      })
      .catch(() => {
        if (!cancelled) setFocusedUnavailable(true);
      })
      .finally(() => {
        if (!cancelled) setFocusedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [focusedSnippetId, isMember, user]);

  // Reload feed when switching tabs, topic, or selected Banana Bunch
  useEffect(() => {
    if (!isMember) return;
    if (tab === "latest") {
      void loadFeed({ topicFilter: "all", append: false });
    } else if (tab === "explore") {
      void loadFeed({ topicFilter: exploreTopic, append: false });
      listActiveMembers(24)
        .then((list) => setMembers(list))
        .catch(() => undefined);
    } else if (tab === "bunches") {
      if (selectedBunch) {
        setTopic(selectedBunch);
        void loadFeed({ topicFilter: selectedBunch, append: false });
      }
      void loadBunchCounts();
    } else if (tab === "peel") {
      void loadWeeklyPeel();
    } else if (tab === "search" && !searchExecuted) {
      void runSearch(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMember, tab, exploreTopic, selectedBunch]);

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so re-selecting the same file fires onChange again
    e.target.value = "";
    if (!file) return;
    setCompressingImage(true);
    try {
      const compressed = await compressSnippetImageFile(file, { bypassLimits: isAdmin });
      setAttachedImage(compressed);
      if (publishFeedback?.kind === "error" || composerError) {
        dismissPublishFeedback();
      }
    } catch (err) {
      setAttachedImage(null);
      setImageAlt("");
      showPublishError(
        err instanceof Error ? err.message : "Could not process that image."
      );
    } finally {
      setCompressingImage(false);
    }
  };

  const handleRemoveImage = () => {
    setAttachedImage(null);
    setImageAlt("");
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicProfile) return;
    if (compressingImage) {
      showPublishError("Hold on—still compressing your image...");
      return;
    }
    if (Date.now() < cooldownUntil) {
      showPublishError("Please wait a few seconds before posting again.");
      return;
    }
    clearPublishTimer();
    setComposerError(null);
    setPublishFeedback(null);
    setPosting(true);
    try {
      const check = await validateSnippetTextOnServer({
        text: draft,
        kind: "snippet",
        topic,
      });
      if (!check.ok) {
        showPublishError(check.error || "Please check your Snippet text.");
        return;
      }
      const created = await createSnippet({
        authorProfile: publicProfile,
        content: check.text,
        topic,
        imageData: attachedImage?.dataUrl,
        imageAlt: attachedImage ? imageAlt : undefined,
        isAdmin,
        persona: activePersona,
        personaBadgeLabel:
          activePersona && personaShowBadge
            ? personaBadgeLabel.trim() || activePersona.badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0]
            : undefined,
      });
      setSnippets((prev) => [created, ...prev]);
      setBunchCounts((prev) =>
        typeof prev[topic] === "number" ? { ...prev, [topic]: (prev[topic] || 0) + 1 } : prev
      );
      setProfilesCache((prev) => ({ ...prev, [publicProfile.uid]: publicProfile }));
      setDraft("");
      setAttachedImage(null);
      setImageAlt("");
      if (imageInputRef.current) imageInputRef.current.value = "";
      setShowPreview(false);
      setCooldownUntil(Date.now() + 5_000);
      const topicLabel = SNIPPET_TOPICS_META.find((t) => t.id === topic)?.label || "General";
      showPublishSuccess(
        activePersona
          ? `Posted as @${activePersona.handle} in ${topicLabel}.`
          : `Your Snippet is live in ${topicLabel}.`
      );
    } catch (err) {
      showPublishError(err instanceof Error ? err.message : "Could not publish Snippet.");
    } finally {
      setPosting(false);
    }
  };

  const handleEditSnippet = async (snippetId: string, nextContent: string) => {
    const existing =
      snippets.find((s) => s.id === snippetId) ||
      searchResults.find((s) => s.id === snippetId) ||
      peelRecap?.entries.find((e) => e.snippet.id === snippetId)?.snippet;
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
    setSnippets((prev) => prev.map((s) => (s.id === snippetId ? updated : s)));
    setSearchResults((prev) => prev.map((s) => (s.id === snippetId ? updated : s)));
    setPeelRecap((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.map((e) =>
              e.snippet.id === snippetId ? { ...e, snippet: updated } : e
            ),
          }
        : prev
    );
    setFocusedSnippet((prev) => (prev && prev.id === snippetId ? updated : prev));
    showToast("Snippet updated.");
  };

  const handleDeleteSnippet = async (snippetId: string) => {
    const removed =
      snippets.find((s) => s.id === snippetId) ||
      searchResults.find((s) => s.id === snippetId) ||
      peelRecap?.entries.find((e) => e.snippet.id === snippetId)?.snippet;
    await deleteSnippetDoc(snippetId);
    setSnippets((prev) => prev.filter((s) => s.id !== snippetId));
    setSearchResults((prev) => prev.filter((s) => s.id !== snippetId));
    setPeelRecap((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.filter((e) => e.snippet.id !== snippetId),
          }
        : prev
    );
    if (removed) {
      setBunchCounts((prev) =>
        typeof prev[removed.topic] === "number"
          ? { ...prev, [removed.topic]: Math.max(0, (prev[removed.topic] || 0) - 1) }
          : prev
      );
    }
    setFocusedSnippet((prev) => (prev && prev.id === snippetId ? null : prev));
    showToast("Snippet deleted.");
  };

  const handleAdminVisibility = async (
    snippetId: string,
    next: "active" | "hidden" | "removed"
  ) => {
    const target =
      snippets.find((s) => s.id === snippetId) ||
      searchResults.find((s) => s.id === snippetId) ||
      peelRecap?.entries.find((e) => e.snippet.id === snippetId)?.snippet;
    await adminSetSnippetVisibility(snippetId, next);
    setSnippets((prev) => prev.filter((s) => s.id !== snippetId));
    setSearchResults((prev) => prev.filter((s) => s.id !== snippetId));
    setPeelRecap((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.filter((e) => e.snippet.id !== snippetId),
          }
        : prev
    );
    if (target && next !== "active") {
      setBunchCounts((prev) =>
        typeof prev[target.topic] === "number"
          ? { ...prev, [target.topic]: Math.max(0, (prev[target.topic] || 0) - 1) }
          : prev
      );
    }
    setFocusedSnippet((prev) => (prev && prev.id === snippetId ? null : prev));
    showToast(`Snippet marked ${next}.`);
  };

  const handleAdminToggleDemo = async (snippetId: string, nextDemo: boolean) => {
    const updated = await adminSetSnippetDemo(snippetId, nextDemo);
    setSnippets((prev) => prev.map((s) => (s.id === snippetId ? updated : s)));
    setSearchResults((prev) => prev.map((s) => (s.id === snippetId ? updated : s)));
    setPeelRecap((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.map((e) =>
              e.snippet.id === snippetId ? { ...e, snippet: updated } : e
            ),
          }
        : prev
    );
    setFocusedSnippet((prev) => (prev && prev.id === snippetId ? updated : prev));
    showToast(nextDemo ? "Marked as Demo Snippet." : "Demo badge removed.");
  };

  const handleAdminUpdatePersonaBadge = async (snippetId: string, nextBadge: string) => {
    await adminSetSnippetPersonaBadge(snippetId, nextBadge);
    const apply = (s: SnippetDoc): SnippetDoc =>
      s.id === snippetId ? { ...s, displayAuthorBadge: nextBadge.trim() || undefined } : s;
    setSnippets((prev) => prev.map(apply));
    setSearchResults((prev) => prev.map(apply));
    setPeelRecap((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.map((e) => ({ ...e, snippet: apply(e.snippet) })),
          }
        : prev
    );
    setFocusedSnippet((prev) => (prev ? apply(prev) : prev));
    showToast(nextBadge.trim() ? `Badge set to "${nextBadge.trim()}".` : "Persona badge hidden.");
  };

  const handleBlock = async (targetUid: string, targetUsername: string) => {
    if (!user || targetUid === user.uid) return;
    await blockMember(user.uid, targetUid, targetUsername);
    setBlocks((prev) =>
      prev.some((b) => b.blockedUid === targetUid)
        ? prev
        : [...prev, { blockedUid: targetUid, blockedUsername: targetUsername, createdAt: new Date().toISOString() }]
    );
    showToast(`Blocked @${targetUsername}. Their posts and replies are hidden.`);
  };

  const handleUnblock = async (targetUid: string) => {
    if (!user) return;
    await unblockMember(user.uid, targetUid);
    setBlocks((prev) => prev.filter((b) => b.blockedUid !== targetUid));
    showToast("Member unblocked.");
  };

  const handleMute = async (targetUid: string, targetUsername: string) => {
    if (!user || targetUid === user.uid) return;
    await muteMember(user.uid, targetUid, targetUsername);
    setMutes((prev) =>
      prev.some((m) => m.mutedUid === targetUid)
        ? prev
        : [...prev, { mutedUid: targetUid, mutedUsername: targetUsername, createdAt: new Date().toISOString() }]
    );
    showToast(`Muted @${targetUsername}.`);
  };

  const handleUnmute = async (targetUid: string) => {
    if (!user) return;
    await unmuteMember(user.uid, targetUid);
    setMutes((prev) => prev.filter((m) => m.mutedUid !== targetUid));
    showToast("Member unmuted.");
  };

  const handleSubmitReport = async ({ reason, details }: { reason: ReportReason; details: string }) => {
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
    showToast("Report sent privately to the moderation queue.");
  };

  const visibleSnippets = useMemo(
    () => filterVisibleSnippets(snippets, { blockedUids, mutedUids, profilesCache }),
    [snippets, blockedUids, mutedUids, profilesCache]
  );

  const visibleSearchResults = useMemo(
    () => filterVisibleSnippets(searchResults, { blockedUids, mutedUids, profilesCache }),
    [searchResults, blockedUids, mutedUids, profilesCache]
  );

  // Loading auth state
  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16 text-center">
        <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
          Checking membership...
        </p>
      </main>
    );
  }

  // Strict gate: signed-out visitors, guests, users who haven't passed the Wildcard Quiz, and suspended accounts CANNOT read, search, or interact
  if (!user || !isMember) {
    const showQuiz = Boolean(user && !isSuspended && !quizAlreadyPassed);
    const needsProfile = Boolean(user && !isSuspended && quizAlreadyPassed && !publicProfile);

    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-6">
        <div
          className="paper-sheet torn-card stamp-shadow-lg px-6 sm:px-8 py-8 sm:py-9 text-center space-y-5"
          style={{ border: "2.5px solid #242321", color: "#242321" }}
        >
          {isSuspended ? (
            <>
              <AlertTriangle size={42} className="mx-auto" style={{ color: "#C14D30" }} />
              <h1 className="font-display text-3xl font-black">Account Suspended</h1>
              <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "#554635" }}>
                Your member access to Snippets, likes, comments, and search is currently suspended by moderation. Private AI chat still works.
              </p>
            </>
          ) : !user ? (
            <>
              <Lock size={42} className="mx-auto" style={{ color: "#856B4F" }} />
              <h1 className="font-display text-3xl font-black">Snippets · Members Only</h1>
              <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "#554635" }}>
                No invite code needed! Sign in with Google and pass the quick 5-question Wildcard Quiz to unlock Snippets (18+). Guests can still use AI Chat anytime.
              </p>
            </>
          ) : needsProfile ? (
            <>
              <CheckCircle2 size={42} className="mx-auto" style={{ color: "#2D8A55" }} />
              <h1 className="font-display text-3xl font-black">Quiz Passed — One Last Step!</h1>
              <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "#554635" }}>
                You already aced the Wildcard Quiz! Pick your username and display name on your profile page to jump straight into Snippets.
              </p>
            </>
          ) : (
            <>
              <Lock size={38} className="mx-auto" style={{ color: "#856B4F" }} />
              <h1 className="font-display text-3xl font-black">Unlock Snippets</h1>
              <p className="text-sm leading-relaxed max-w-lg mx-auto" style={{ color: "#554635" }}>
                No invite code required anymore! Pass the goofy 5-question quiz below once to unlock Snippets, Memes, Bunches, and The Weekly Peel.
              </p>
            </>
          )}

          {showQuiz && user && (
            <div className="pt-2">
              <SnippetWildcardQuiz
                onPassed={async () => {
                  await markSnippetQuizPassed(user.uid);
                  await refreshMyProfile();
                }}
                onContinue={() => {
                  if (!publicProfile) onNavigate("profile");
                }}
                continueLabel={publicProfile ? "Enter Snippets" : "Finish Profile Setup"}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {!user ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-60"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <LogIn size={14} />
                <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
              </button>
            ) : needsProfile ? (
              <button
                type="button"
                onClick={() => onNavigate("profile")}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <span>Finish Profile Setup</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              <MessageSquare size={14} />
              <span>Go to Chat</span>
            </button>
          </div>
        </div>

        <section
          className="rounded-md p-5 border space-y-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border)",
          }}
        >
          <h2 className="font-mono-code text-xs font-bold uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
            Privacy Note
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            {SNIPPETS_PRIVACY_NOTE}
          </p>
        </section>

        <section
          aria-label="Important: Note from the Developer himself"
          className="relative rounded-md overflow-hidden stamp-shadow-lg"
          style={{
            backgroundColor: "#FFFBF2",
            border: "2.5px solid #242321",
            color: "#242321",
          }}
        >
          {/* Bold editorial top banner marking it as Important */}
          <div
            className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2"
            style={{
              backgroundColor: "#F5CE42",
              borderColor: "#242321",
            }}
          >
            <div className="space-y-0.5">
              <p
                className="font-mono-code text-[11px] font-black uppercase tracking-[0.18em]"
                style={{ color: "#242321" }}
              >
                ★ Important · Don&apos;t Skip This
              </p>
              <h2
                className="font-display text-2xl sm:text-[26px] font-black leading-tight tracking-tight"
                style={{ color: "#242321" }}
              >
                Note from the Developer himself
              </h2>
            </div>
            <span
              className="px-3 py-1 font-mono-code text-[10px] font-extrabold uppercase tracking-widest rounded shrink-0"
              style={{
                backgroundColor: "#242321",
                color: "#F5CE42",
              }}
            >
              Must Read
            </span>
          </div>

          {/* Warm cream paper body with inviting, easy-to-scan spacing */}
          <div
            className="px-6 sm:px-7 py-6 space-y-4 text-sm sm:text-[15px] leading-[1.7]"
            style={{
              backgroundColor: "#F4EBDD",
              borderLeft: "6px solid #856B4F",
              color: "#2B241C",
            }}
          >
            <p className="font-semibold" style={{ color: "#242321" }}>
              Yo, before you scroll past this, take a second. We know nobody reads privacy policies until something goes wrong, but we&apos;d rather be upfront than play hide-and-seek with your data.
            </p>
            <p>
              Here&apos;s what actually goes down: we store your Google email, age/rules confirmation timestamps, Wildcard Quiz pass status (plus any legacy invite code), and account status privately. That&apos;s our backend business, not something other members get to peek at. Your public profile — username, display name, bio, avatar, accent colour, and theme — is visible only to active members. Anything you decide to publish, including snippets and comments, is stored as plain text and shared only with those members.
            </p>
            <p>
              And no, we&apos;re not secretly posting stuff from your ChatGPT conversations, tracking your location, throwing ads at you, or running some undercover private messaging operation. Reports are strictly admin-only, while your block and mute lists stay yours and yours alone. Your conversations and personal instructions remain private, too.
            </p>
            <p>
              We aren&apos;t here to collect every little thing about you like it&apos;s some sort of Pokémon collection. We collect what&apos;s necessary, protect what&apos;s private, and leave the rest alone. No shady business, no hidden agenda.
            </p>
            <p
              className="pt-3 border-t font-bold italic"
              style={{
                borderColor: "rgba(133, 107, 79, 0.35)",
                color: "#242321",
              }}
            >
              You deserve to know what&apos;s happening with your data, and we&apos;re not about to make you read a 40-page legal document just to find out. Now that&apos;s what we call keeping it real.
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-7">
      {/* Page Heading */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
              18+ social desk · Plain text · No ads
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight" style={{ color: "var(--bb-ink)" }}>
              Snippets
            </h1>
          </div>
          <div className="w-full rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: "#FFF3B0",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "3px 3px 0 #242321",
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="min-w-0">
                <span className="font-mono-code text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-[#242321] text-[#F5CE42] mr-2">
                  Question of the Day
                </span>
                <span className="font-bold">
                  Finish the line: &ldquo;My browser has 47 open tabs because...&rdquo;
                </span>
              </div>
            </div>
            <span className="font-mono-code text-[10px] font-bold text-[#856B4F] shrink-0">
              Drop yours below ↓
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setTab("latest")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "latest" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "latest" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Sparkles size={13} /> Latest
            </button>
            <button
              type="button"
              onClick={() => setTab("explore")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "explore" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "explore" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Compass size={13} /> Explore
            </button>
            <button
              type="button"
              onClick={() => setTab("bunches")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "bunches" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "bunches" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Layers size={13} /> Bunches
            </button>
            <button
              type="button"
              onClick={() => setTab("peel")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "peel" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "peel" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Newspaper size={13} /> Weekly Peel
            </button>
            <button
              type="button"
              onClick={() => setTab("search")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "search" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "search" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Search size={13} /> Search
            </button>
            <button
              type="button"
              onClick={() => setTab("safety")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: tab === "safety" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: tab === "safety" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Shield size={13} /> Rules & Safety
            </button>
            <button
              type="button"
              onClick={() => onNavigate("memes")}
              className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded border-2 cursor-pointer -rotate-1 hover:rotate-0 transition-transform"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                borderColor: "#242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              <Laugh size={13} aria-hidden="true" /> Meme Zone
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setTab("moderation")}
                className="bb-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border cursor-pointer"
                style={{
                  backgroundColor: tab === "moderation" ? "var(--bb-accent)" : "var(--bb-surface)",
                  color: tab === "moderation" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                  borderColor: "var(--bb-border-strong)",
                }}
              >
                <ShieldCheck size={13} /> Moderation
              </button>
            )}
          </div>
        </div>
      </header>

      {notice && (
        <div
          className="px-4 py-2.5 rounded border text-xs font-bold flex items-center justify-between gap-3 bb-panel-enter"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "var(--bb-accent-ink)",
            borderColor: "#242321",
          }}
          role="status"
          aria-live="polite"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 rounded cursor-pointer hover:bg-black/10 shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Stage 5 Permalink View (#/s/:snippetId) */}
      {focusedSnippetId && (
        <section
          className="rounded-md p-4 sm:p-5 space-y-3 border-2"
          style={{
            backgroundColor: "var(--bb-bg-alt)",
            borderColor: "var(--bb-accent)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className="font-mono-code text-xs uppercase tracking-wider font-bold"
              style={{ color: "var(--bb-gold)" }}
            >
              Linked Snippet
            </p>
            {onClearFocusedSnippet && (
              <button
                type="button"
                onClick={onClearFocusedSnippet}
                className="text-xs font-bold underline underline-offset-4 cursor-pointer"
                style={{ color: "var(--bb-ink)" }}
              >
                Back to all Snippets
              </button>
            )}
          </div>
          {focusedLoading ? (
            <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
              Loading Snippet...
            </p>
          ) : focusedUnavailable || !focusedSnippet ? (
            <p className="text-sm font-medium" style={{ color: "var(--bb-ink-subtle)" }}>
              This Snippet is unavailable. It may have been deleted, hidden by moderation, or posted by a blocked, muted, or suspended member.
            </p>
          ) : (
            <SnippetCard
              snippet={focusedSnippet}
              authorProfile={profilesCache[focusedSnippet.authorId]}
              myProfile={publicProfile}
              isAdmin={isAdmin}
              blockedUids={blockedUids}
              mutedUids={mutedUids}
              onViewProfile={onViewPublicProfile}
              onEdit={handleEditSnippet}
              onDelete={handleDeleteSnippet}
              onAdminVisibility={isAdmin ? handleAdminVisibility : undefined}
              onAdminToggleDemo={isAdmin ? handleAdminToggleDemo : undefined}
              onAdminUpdatePersonaBadge={isAdmin ? handleAdminUpdatePersonaBadge : undefined}
              onBlock={handleBlock}
              onMute={handleMute}
              onRequestReport={(target) => setReportTarget(target)}
              onAskAboutSnippet={isMember ? onAskAboutSnippet : undefined}
            />
          )}
        </section>
      )}

      {/* Banana Bunches Directory / Active Bunch Banner */}
      {tab === "bunches" && (
        <div key={selectedBunch ? `bunch-${selectedBunch}` : "bunches-dir"} className="bb-tab-enter">
          <BananaBunchesSection
            selectedBunch={selectedBunch}
            counts={bunchCounts}
            countsLoading={bunchCountsLoading}
            onSelectBunch={handleSelectBunch}
            onRefreshCounts={() => void loadBunchCounts()}
          />
        </div>
      )}

      {/* The Weekly Peel (strictly opt-in zine recap) */}
      {tab === "peel" && (
        <div key="tab-peel" className="bb-tab-enter">
          <WeeklyPeelSection
            recap={peelRecap}
            loading={peelLoading}
            error={peelError}
            myOptIn={Boolean(publicProfile?.weeklyPeelOptIn ?? privateAccount?.weeklyPeelOptIn)}
            togglingOptIn={peelToggling}
            optInError={peelOptInError}
            onToggleOptIn={() => void handleToggleWeeklyPeelOptIn()}
            onRefresh={() => void loadWeeklyPeel()}
            onOpenBunch={handleSelectBunch}
            onNavigate={onNavigate}
            myProfile={publicProfile}
            isAdmin={isAdmin}
            blockedUids={blockedUids}
            mutedUids={mutedUids}
            profilesCache={profilesCache}
            onViewProfile={onViewPublicProfile}
            onEdit={handleEditSnippet}
            onDelete={handleDeleteSnippet}
            onAdminVisibility={isAdmin ? handleAdminVisibility : undefined}
            onAdminToggleDemo={isAdmin ? handleAdminToggleDemo : undefined}
            onAdminUpdatePersonaBadge={isAdmin ? handleAdminUpdatePersonaBadge : undefined}
            onBlock={handleBlock}
            onMute={handleMute}
            onRequestReport={(target) => setReportTarget(target)}
            onAskAboutSnippet={isMember ? onAskAboutSnippet : undefined}
          />
        </div>
      )}

      {/* Composer (shown on Latest, Explore, and inside a selected Banana Bunch) */}
      {(tab === "latest" || tab === "explore" || (tab === "bunches" && selectedBunch)) && publicProfile && (
        <section
          className="rounded-md p-5 sm:p-6 stamp-shadow space-y-4"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "2px solid var(--bb-border-strong)",
          }}
        >
          <form onSubmit={handlePublish} className="space-y-3">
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
                onManagePersonas={() => setTab("moderation")}
              />
            )}
            <div className="flex items-start gap-3">
              <MemberAvatar
                displayName={activePersona ? activePersona.displayName : publicProfile.displayName}
                avatarType={activePersona ? "banana" : publicProfile.avatarType}
                bananaAvatarId={activePersona ? activePersona.avatar : publicProfile.bananaAvatarId}
                avatarDataUrl={activePersona ? undefined : publicProfile.avatarDataUrl}
                size={40}
              />
              <div className="flex-1 space-y-2 min-w-0">
                <textarea
                  rows={3}
                  maxLength={280}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Share a quick thought with invited members (max 280 characters, plain text only)..."
                  aria-label="New Snippet text"
                  className="w-full px-3 py-2.5 text-base sm:text-sm rounded border resize-none"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    borderColor: "var(--bb-border-strong)",
                    color: "var(--bb-ink)",
                  }}
                />
                {attachedImage && (
                  <div
                    className="p-3 rounded-md border-2 space-y-2.5 bb-panel-enter"
                    style={{
                      backgroundColor: "var(--bb-bg-alt)",
                      borderColor: "var(--bb-border-strong)",
                    }}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      <img
                        src={attachedImage.dataUrl}
                        alt={imageAlt.trim() || "Attached image preview"}
                        decoding="async"
                        className="w-full sm:w-32 h-32 sm:h-24 object-cover rounded border shrink-0"
                        style={{ borderColor: "var(--bb-border-strong)", backgroundColor: "#FFFBF2" }}
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span
                            className="font-mono-code text-[11px] font-semibold"
                            style={{ color: "var(--bb-gold)" }}
                          >
                            Ready · {attachedImage.width}×{attachedImage.height} · ~{formatImageSize(attachedImage.approxBytes)}
                          </span>
                          <button
                            type="button"
                            onClick={handleRemoveImage}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                            style={{
                              backgroundColor: "var(--bb-danger-bg)",
                              borderColor: "var(--bb-danger)",
                              color: "var(--bb-danger)",
                            }}
                          >
                            <X size={12} aria-hidden="true" />
                            <span>Remove image</span>
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={SNIPPET_IMAGE_MAX_ALT_LEN}
                          value={imageAlt}
                          onChange={(e) => setImageAlt(e.target.value)}
                          placeholder="Optional alt text (describe this image for accessibility)..."
                          aria-label="Optional image alt text"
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

                {showPreview && draft.trim() && (
                  <div
                    className="p-3.5 rounded border-2 border-dashed space-y-2 bb-panel-enter"
                    style={{
                      backgroundColor: "var(--bb-bg-alt)",
                      borderColor: activePersona ? activePersona.color : publicProfile.accentColor,
                    }}
                  >
                    <p className="font-mono-code text-[10px] uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
                      Preview before publishing · {activePersona ? `@${activePersona.handle}` : `@${publicProfile.username}`} · {SNIPPET_TOPICS_META.find((t) => t.id === topic)?.label}
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words" style={{ color: "var(--bb-ink)" }}>
                      {draft.trim()}
                    </p>
                    {attachedImage && (
                      <img
                        src={attachedImage.dataUrl}
                        alt={imageAlt.trim() || "Snippet image preview"}
                        className="max-h-56 rounded border object-contain"
                        style={{ borderColor: "var(--bb-border-strong)", backgroundColor: "#FFFBF2" }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>

            {publishFeedback?.kind === "success" && (
              <div
                key={publishFeedback.id}
                role="status"
                aria-live="polite"
                className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:static z-30 bb-publish-success bb-feedback-pop rounded-md pl-4 pr-3 py-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2
                    size={18}
                    className="shrink-0 mt-0.5 bb-action-pop"
                    style={{ color: "#1F6E43" }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className="font-display text-sm font-black leading-tight"
                      style={{ color: "#1F6E43" }}
                    >
                      {publishFeedback.message}
                    </p>
                    {publishFeedback.detail && (
                      <p className="text-xs font-semibold leading-snug break-words" style={{ color: "#242321" }}>
                        {publishFeedback.detail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissPublishFeedback}
                  aria-label="Dismiss published confirmation"
                  className="p-1 rounded cursor-pointer hover:bg-[#1F6E43]/15 shrink-0"
                  style={{ color: "#242321" }}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {(publishFeedback?.kind === "error" || composerError) && (
              <div
                key={publishFeedback?.id || composerError}
                role="alert"
                aria-live="assertive"
                className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:static z-30 bb-publish-error bb-feedback-pop rounded-md pl-4 pr-3 py-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    size={18}
                    className="shrink-0 mt-0.5"
                    style={{ color: "#B91C1C" }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className="font-display text-sm font-black leading-tight"
                      style={{ color: "#991B1B" }}
                    >
                      Could not publish
                    </p>
                    <p className="text-xs font-semibold leading-snug break-words" style={{ color: "#7F1D1D" }}>
                      {publishFeedback?.kind === "error" ? publishFeedback.message : composerError}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissPublishFeedback}
                  aria-label="Dismiss publish error"
                  className="p-1 rounded cursor-pointer hover:bg-[#B91C1C]/15 shrink-0"
                  style={{ color: "#7F1D1D" }}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as SnippetTopic)}
                  aria-label="Snippet topic"
                  className="px-2.5 py-1.5 text-xs font-semibold rounded border"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    borderColor: "var(--bb-border-strong)",
                    color: "var(--bb-ink)",
                  }}
                >
                  {SNIPPET_TOPICS_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <span
                  className="font-mono-code text-xs"
                  style={{ color: draft.length > 260 ? "var(--bb-danger)" : "var(--bb-ink-subtle)" }}
                >
                  {draft.length}/280
                </span>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handlePickImage(e)}
                  className="sr-only"
                  aria-label="Attach image to Snippet"
                />
                <button
                  type="button"
                  disabled={compressingImage || posting}
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold rounded border cursor-pointer disabled:opacity-45 active:scale-[0.97]"
                  style={{
                    backgroundColor: attachedImage ? "var(--bb-bg-alt)" : "var(--bb-bg)",
                    borderColor: attachedImage ? "var(--bb-accent)" : "var(--bb-border-strong)",
                    color: "var(--bb-ink)",
                  }}
                >
                  {compressingImage ? <ThinkingSticker size={26} bob /> : <ImagePlus size={13} aria-hidden="true" />}
                  <span>
                    {compressingImage
                      ? "Compressing..."
                      : attachedImage
                        ? "Change image"
                        : "Add image"}
                  </span>
                </button>
                {!attachedImage && (
                  <span className="font-mono-code text-[10px] hidden sm:inline" style={{ color: "var(--bb-ink-subtle)" }}>
                    JPG/PNG/WebP · max 10 MB
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded border cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    borderColor: "var(--bb-border-strong)",
                    color: "var(--bb-ink)",
                  }}
                >
                  <Eye size={13} />
                  <span>{showPreview ? "Hide preview" : "Preview"}</span>
                </button>
                <button
                  type="submit"
                  disabled={posting || compressingImage || !draft.trim()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-50 active:scale-[0.97]"
                  style={{
                    backgroundColor: "var(--bb-accent)",
                    color: "var(--bb-accent-ink)",
                    border: "2px solid #242321",
                  }}
                >
                  <Send size={13} />
                  <span>{posting ? "Publishing..." : "Publish"}</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* EXPLORE FILTERS & ACTIVE MEMBERS */}
      {tab === "explore" && (
        <div key="tab-explore-filters" className="space-y-4 bb-tab-enter">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setExploreTopic("all")}
              className="px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: exploreTopic === "all" ? "var(--bb-accent)" : "var(--bb-surface)",
                color: exploreTopic === "all" ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              All
            </button>
            {SNIPPET_TOPICS_META.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setExploreTopic(t.id)}
                className="px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
                style={{
                  backgroundColor: exploreTopic === t.id ? "var(--bb-accent)" : "var(--bb-surface)",
                  color: exploreTopic === t.id ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                  borderColor: "var(--bb-border-strong)",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {members.length > 0 && (
            <section
              className="rounded-md p-4 border space-y-3"
              style={{
                backgroundColor: "var(--bb-bg-alt)",
                borderColor: "var(--bb-border)",
              }}
            >
              <h2 className="font-mono-code text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
                Active Members
              </h2>
              <div className="flex flex-wrap gap-2">
                {members
                  .filter((m) => !blockedUids.has(m.uid) && m.status === "active")
                  .map((m) => (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => onViewPublicProfile(m.username)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer hover:underline"
                      style={{
                        backgroundColor: "var(--bb-surface)",
                        borderColor: "var(--bb-border-strong)",
                        color: "var(--bb-ink)",
                      }}
                    >
                      <MemberAvatar
                        displayName={m.displayName}
                        avatarType={m.avatarType}
                        bananaAvatarId={m.bananaAvatarId}
                        avatarDataUrl={m.avatarDataUrl}
                        size={20}
                      />
                      <span>@{m.username}</span>
                    </button>
                  ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* FEED (Latest, Explore, or inside a selected Banana Bunch) */}
      {(tab === "latest" || tab === "explore" || (tab === "bunches" && selectedBunch)) && (
        <section
          key={tab === "bunches" ? `feed-bunch-${selectedBunch}` : `feed-${tab}`}
          className="space-y-4 bb-tab-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
              {tab === "latest"
                ? "Latest Snippets"
                : tab === "bunches" && selectedBunch
                  ? `${SNIPPET_TOPICS_META.find((t) => t.id === selectedBunch)?.label || selectedBunch} Bunch`
                  : "Explore Feed"}
            </h2>
            <button
              type="button"
              onClick={() => void loadFeed({ append: false })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {usedFallback && (
            <p className="text-[11px] font-mono-code" style={{ color: "var(--bb-ink-subtle)" }}>
              Showing newest loaded posts (composite index pending deployment).
            </p>
          )}

          {error ? (
            <div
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
                onClick={() => void loadFeed({ append: false })}
                className="px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
                style={{ borderColor: "var(--bb-danger)", color: "var(--bb-danger)" }}
              >
                Retry
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-md border animate-pulse"
                  style={{
                    backgroundColor: "var(--bb-surface)",
                    borderColor: "var(--bb-border)",
                  }}
                />
              ))}
            </div>
          ) : visibleSnippets.length === 0 ? (
            <div
              className="p-10 rounded-md border text-center space-y-2"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border)",
              }}
            >
              <MessageSquare size={28} className="mx-auto" style={{ color: "var(--bb-ink-subtle)" }} />
              <p className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                No Snippets here yet
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
                {tab === "explore" && exploreTopic !== "all"
                  ? "No active posts match that topic yet. Try another topic."
                  : "No fake posts or filler here—publish the very first real Snippet above!"}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleSnippets.map((snippet) => (
                <SnippetCard
                  key={snippet.id}
                  snippet={snippet}
                  authorProfile={profilesCache[snippet.authorId]}
                  myProfile={publicProfile}
                  isAdmin={isAdmin}
                  blockedUids={blockedUids}
                  mutedUids={mutedUids}
                  onViewProfile={onViewPublicProfile}
                  onEdit={handleEditSnippet}
                  onDelete={handleDeleteSnippet}
                  onAdminVisibility={isAdmin ? handleAdminVisibility : undefined}
                  onAdminToggleDemo={isAdmin ? handleAdminToggleDemo : undefined}
                  onAdminUpdatePersonaBadge={isAdmin ? handleAdminUpdatePersonaBadge : undefined}
                  onBlock={handleBlock}
                  onMute={handleMute}
                  onRequestReport={(target) => setReportTarget(target)}
                  onAskAboutSnippet={isMember ? onAskAboutSnippet : undefined}
                />
              ))}
              {hasMore && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadFeed({ append: true })}
                    className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded border cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      borderColor: "var(--bb-border-strong)",
                      color: "var(--bb-ink)",
                    }}
                  >
                    {loadingMore ? "Loading more..." : "Load more Snippets"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* STAGE 4: PAGINATED SEARCH TAB */}
      {tab === "search" && (
        <section key="tab-search" className="space-y-5 bb-tab-enter">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(false);
            }}
            className="rounded-md p-5 border space-y-4 stamp-shadow"
            style={{
              backgroundColor: "var(--bb-surface)",
              borderColor: "var(--bb-border-strong)",
            }}
          >
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
                Search Snippets
              </h2>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Active invited members only. Hidden, deleted, blocked, muted, and suspended accounts are strictly excluded.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Keywords or phrase..."
                aria-label="Search text"
                className="px-3 py-2 text-xs rounded border"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
              <input
                type="search"
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
                placeholder="@username (exact)"
                aria-label="Search by username"
                className="px-3 py-2 text-xs rounded border font-mono-code"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
              <select
                value={searchTopic}
                onChange={(e) => setSearchTopic(e.target.value as SnippetTopic | "all")}
                aria-label="Filter by topic"
                className="px-3 py-2 text-xs font-semibold rounded border"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              >
                <option value="all">All topics</option>
                {SNIPPET_TOPICS_META.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="submit"
                disabled={searchLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "var(--bb-accent-ink)",
                  border: "2px solid #242321",
                }}
              >
                <Search size={13} />
                <span>{searchLoading ? "Searching..." : "Search"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchText("");
                  setSearchUsername("");
                  setSearchTopic("all");
                  setSearchCursor(null);
                  setSearchResults([]);
                  setSearchExecuted(false);
                }}
                className="px-3 py-2 text-xs font-bold rounded border cursor-pointer"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink-muted)",
                }}
              >
                Clear
              </button>
            </div>
          </form>

          {searchFallback && (
            <p className="text-[11px] font-mono-code" style={{ color: "var(--bb-ink-subtle)" }}>
              Showing matching active posts (composite index pending deployment).
            </p>
          )}

          {searchError ? (
            <div
              className="p-5 rounded border text-sm"
              style={{
                backgroundColor: "var(--bb-danger-bg)",
                borderColor: "var(--bb-danger)",
                color: "var(--bb-danger)",
              }}
            >
              {searchError}
            </div>
          ) : searchLoading ? (
            <p className="text-xs py-8 text-center" style={{ color: "var(--bb-ink-subtle)" }}>
              Searching active Snippets...
            </p>
          ) : visibleSearchResults.length === 0 ? (
            <div
              className="p-10 rounded-md border text-center space-y-2"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border)",
              }}
            >
              <Search size={26} className="mx-auto" style={{ color: "var(--bb-ink-subtle)" }} />
              <p className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                No matching Snippets
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
                {searchHasMore
                  ? "No matches in this batch yet. Click below to search older posts."
                  : "Try a different keyword, topic, or exact @username."}
              </p>
              {searchHasMore && (
                <button
                  type="button"
                  disabled={searchLoadingMore}
                  onClick={() => void runSearch(true)}
                  className="mt-2 px-4 py-2 text-xs font-bold rounded border cursor-pointer"
                  style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                >
                  {searchLoadingMore ? "Searching..." : "Search older posts"}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-mono-code text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                Showing {visibleSearchResults.length} matching active{" "}
                {visibleSearchResults.length === 1 ? "Snippet" : "Snippets"}
              </p>
              {visibleSearchResults.map((snippet) => (
                <SnippetCard
                  key={snippet.id}
                  snippet={snippet}
                  authorProfile={profilesCache[snippet.authorId]}
                  myProfile={publicProfile}
                  isAdmin={isAdmin}
                  blockedUids={blockedUids}
                  mutedUids={mutedUids}
                  onViewProfile={onViewPublicProfile}
                  onEdit={handleEditSnippet}
                  onDelete={handleDeleteSnippet}
                  onAdminVisibility={isAdmin ? handleAdminVisibility : undefined}
                  onAdminToggleDemo={isAdmin ? handleAdminToggleDemo : undefined}
                  onAdminUpdatePersonaBadge={isAdmin ? handleAdminUpdatePersonaBadge : undefined}
                  onBlock={handleBlock}
                  onMute={handleMute}
                  onRequestReport={(target) => setReportTarget(target)}
                  onAskAboutSnippet={isMember ? onAskAboutSnippet : undefined}
                />
              ))}
              {searchHasMore && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    disabled={searchLoadingMore}
                    onClick={() => void runSearch(true)}
                    className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded border cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      borderColor: "var(--bb-border-strong)",
                      color: "var(--bb-ink)",
                    }}
                  >
                    {searchLoadingMore ? "Loading more..." : "Load more results"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* SAFETY, RULES & PRIVACY TAB */}
      {tab === "safety" && (
        <div key="tab-safety" className="space-y-6 bb-tab-enter">
          <section
            className="rounded-md p-6 border space-y-3"
            style={{
              backgroundColor: "var(--bb-surface)",
              borderColor: "var(--bb-border-strong)",
            }}
          >
            <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
              Community Rules
            </h2>
            <ul className="space-y-2 text-sm list-disc pl-5" style={{ color: "var(--bb-ink-muted)" }}>
              {COMMUNITY_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </section>

          <section
            className="rounded-md p-6 border space-y-2"
            style={{
              backgroundColor: "var(--bb-bg-alt)",
              borderColor: "var(--bb-border-strong)",
            }}
          >
            <h2 className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
              Privacy Note — What Is Saved
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
              {SNIPPETS_PRIVACY_NOTE}
            </p>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section
              className="rounded-md p-5 border space-y-3"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <div className="flex items-center gap-2">
                <Ban size={16} style={{ color: "var(--bb-danger)" }} />
                <h3 className="font-display text-lg font-bold" style={{ color: "var(--bb-ink)" }}>
                  Blocked ({blocks.length})
                </h3>
              </div>
              {blocks.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                  You haven&apos;t blocked anyone.
                </p>
              ) : (
                <ul className="space-y-2">
                  {blocks.map((b) => (
                    <li key={b.blockedUid} className="flex items-center justify-between text-xs">
                      <span className="font-mono-code font-bold" style={{ color: "var(--bb-ink)" }}>
                        @{b.blockedUsername}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleUnblock(b.blockedUid)}
                        className="px-2.5 py-1 rounded border font-bold cursor-pointer"
                        style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                      >
                        Unblock
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              className="rounded-md p-5 border space-y-3"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <div className="flex items-center gap-2">
                <VolumeX size={16} style={{ color: "var(--bb-gold)" }} />
                <h3 className="font-display text-lg font-bold" style={{ color: "var(--bb-ink)" }}>
                  Muted ({mutes.length})
                </h3>
              </div>
              {mutes.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                  You haven&apos;t muted anyone.
                </p>
              ) : (
                <ul className="space-y-2">
                  {mutes.map((m) => (
                    <li key={m.mutedUid} className="flex items-center justify-between text-xs">
                      <span className="font-mono-code font-bold" style={{ color: "var(--bb-ink)" }}>
                        @{m.mutedUsername}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleUnmute(m.mutedUid)}
                        className="px-2.5 py-1 rounded border font-bold cursor-pointer"
                        style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                      >
                        Unmute
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ADMIN MODERATION TAB */}
      {tab === "moderation" && isAdmin && user && (
        <div key="tab-moderation" className="bb-tab-enter">
          <ModerationPanel
            adminUid={user.uid}
            onViewProfile={onViewPublicProfile}
            onPersonasUpdated={handlePersonasUpdated}
          />
        </div>
      )}

      {/* Report Dialog */}
      <ReportModal
        open={Boolean(reportTarget)}
        targetType={reportTarget?.targetType || "snippet"}
        targetLabel={reportTarget?.label || "item"}
        onClose={() => setReportTarget(null)}
        onSubmit={handleSubmitReport}
      />
    </main>
  );
}

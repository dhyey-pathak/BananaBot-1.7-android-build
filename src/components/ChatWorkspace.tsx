import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playSfx } from "../utils/sfxEngine";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Bomb,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Database,
  Download,
  Eraser,
  Home,
  Info,
  Laugh,
  Layers,
  LayoutGrid,
  Lightbulb,
  MessageSquare,
  MessageSquarePlus,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
  Zap,
} from "lucide-react";
import { BananaMark, BananaThinkingLoader } from "./BananaArt";
import { MarkdownMessage } from "./MarkdownMessage";
import { MonkeyTermsBox } from "./MonkeyTermsBox";
import { LongPressCopyArea } from "./LongPressCopyArea";
import { ExportChatModal } from "./ExportChatModal";
import { DeleteChatModal, POST_DELETE_TOASTS } from "./DeleteChatModal";
import { ThinkingSticker } from "./ThinkingSticker";
import { ZinePicker, type ZinePickerOption } from "./ZinePicker";
import { emitComboAction, emitZineToast } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import { useAuth } from "./AuthContext";
import { HOMEPAGE_STARTERS } from "../data/exploreCatalog";
import {
  clearSessionMessages,
  deleteSession,
  explainInMonkeyTerms,
  fetchHistory,
  fetchSessions,
  renameSession,
  streamChat,
} from "../lib/api";
import {
  deleteSessionFromFirestore,
  listUserSessionsFromFirestore,
  loadSessionMessagesFromFirestore,
  upsertSessionWithMessagesToFirestore,
} from "../lib/firestoreStore";
import {
  detectSnippetsQueryIntent,
  retrieveSnippetsForChat,
} from "../lib/snippetChatContext";
import {
  deleteScrapbookItem,
  getAnswerScrapbookId,
  listScrapbookItems,
  saveAnswerToScrapbook,
} from "../lib/scrapbookStore";
import { listMyFlavours, listSharedFlavours } from "../lib/flavoursStore";
import {
  BUILTIN_FLAVOURS,
  type ActiveFlavourInput,
  type ChatMessage,
  type FlavourDoc,
  type HealthResponse,
  type PageId,
  type ReasoningMode,
  type SessionSummary,
  type SharedFlavourDoc,
  type SnippetContextInput,
  type UserSettings,
} from "../types";

interface ChatWorkspaceProps {
  health: HealthResponse | null;
  settings: UserSettings;
  sessions: SessionSummary[];
  activeSessionId: string | null;
  pendingPrompt: string | null;
  attachedSnippet: SnippetContextInput | null;
  activeFlavour: ActiveFlavourInput;
  onSelectFlavour: (flavour: ActiveFlavourInput) => void;
  onClearPendingPrompt: () => void;
  onClearAttachedSnippet: () => void;
  onSessionsChange: (sessions: SessionSummary[]) => void;
  onSelectSession: (id: string | null) => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onNavigate: (page: PageId) => void;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function groupSessionsByDate(sessions: SessionSummary[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: SessionSummary[] = [];
  const week: SessionSummary[] = [];
  const older: SessionSummary[] = [];

  for (const s of sessions) {
    const t = Date.parse(s.updatedAt || s.createdAt);
    if (t >= startOfToday) today.push(s);
    else if (t >= sevenDaysAgo) week.push(s);
    else older.push(s);
  }

  return [
    { label: "Today", items: today },
    { label: "Previous 7 days", items: week },
    { label: "Older", items: older },
  ].filter((g) => g.items.length > 0);
}

export function ChatWorkspace({
  health,
  settings,
  sessions,
  activeSessionId,
  pendingPrompt,
  attachedSnippet,
  activeFlavour,
  onSelectFlavour,
  onClearPendingPrompt,
  onClearAttachedSnippet,
  onSessionsChange,
  onSelectSession,
  onUpdateSettings,
  onNavigate,
}: ChatWorkspaceProps) {
  const { user, privateAccount, publicProfile, isAdmin, personalInstructions } = useAuth();
  const isActiveMember = Boolean(
    user && publicProfile && (isAdmin || (privateAccount && privateAccount.status === "active"))
  );
  const [myFlavours, setMyFlavours] = useState<FlavourDoc[]>([]);
  const [sharedFlavours, setSharedFlavours] = useState<SharedFlavourDoc[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setMyFlavours([]);
      setSharedFlavours([]);
      return;
    }
    listMyFlavours(user.uid)
      .then((list) => {
        if (!cancelled) setMyFlavours(list);
      })
      .catch(() => {
        if (!cancelled) setMyFlavours([]);
      });
    if (isActiveMember || isAdmin) {
      listSharedFlavours()
        .then((list) => {
          if (!cancelled) setSharedFlavours(list);
        })
        .catch(() => {
          if (!cancelled) setSharedFlavours([]);
        });
    } else {
      setSharedFlavours([]);
    }
    return () => {
      cancelled = true;
    };
  }, [user, isActiveMember, isAdmin]);

  const flavourOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string; instructions: string }>();
    for (const p of BUILTIN_FLAVOURS) {
      map.set(p.id, { id: p.id, label: p.name, instructions: p.instructions });
    }
    for (const f of myFlavours) {
      map.set(f.id, { id: f.id, label: f.name, instructions: f.instructions });
    }
    for (const s of sharedFlavours) {
      if (!map.has(s.id)) {
        map.set(s.id, {
          id: s.id,
          label: `${s.name} (@${s.authorUsername})`,
          instructions: s.instructions,
        });
      }
    }
    if (!map.has(activeFlavour.id)) {
      map.set(activeFlavour.id, {
        id: activeFlavour.id,
        label: activeFlavour.name,
        instructions: activeFlavour.instructions,
      });
    }
    return Array.from(map.values());
  }, [myFlavours, sharedFlavours, activeFlavour]);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeTitle, setActiveTitle] = useState<string>("New conversation");
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string>("Thinking...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [mobileViewportH, setMobileViewportH] = useState<number | null>(null);
  const [mobileViewportTop, setMobileViewportTop] = useState<number>(0);
  const [keyboardOpen, setKeyboardOpen] = useState<boolean>(false);
  const [extrasOpen, setExtrasOpen] = useState<boolean>(false);

  // Track visualViewport height & offsetTop on mobile so composer & Send stay cleanly above the keyboard
  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;
    const sync = () => {
      if (window.innerWidth < 768 && vv) {
        const vh = Math.round(vv.height);
        const top = Math.max(0, Math.round(vv.offsetTop));
        setMobileViewportH(vh);
        setMobileViewportTop(top);
        setKeyboardOpen(window.innerHeight - vh > 120);
      } else {
        setMobileViewportH(null);
        setMobileViewportTop(0);
        setKeyboardOpen(false);
      }
    };
    sync();
    vv?.addEventListener("resize", sync, { passive: true });
    vv?.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [filteredSessions, setFilteredSessions] = useState<SessionSummary[]>(sessions);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteModalSession, setDeleteModalSession] = useState<{ id: string; title: string } | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [vibeModifier, setVibeModifier] = useState<"" | "monkey" | "eli5" | "coder" | "villain">("");
  const [roastTone, setRoastTone] = useState<"neutral" | "hypeman" | "roast">("neutral");
  const [madLibsOpen, setMadLibsOpen] = useState(false);
  const [madTopic, setMadTopic] = useState("");
  const [madRole, setMadRole] = useState("");
  const [pinnedMsgId, setPinnedMsgId] = useState<string | null>(null);
  const [convertMenuMsgId, setConvertMenuMsgId] = useState<string | null>(null);
  const VIBE_MODIFIER_PROMPTS: Record<string, string> = {
    monkey: "Explain in dead-simple everyday 'Monkey Terms' — short punchy sentences, zero corporate jargon.",
    eli5: "Explain like I'm 5 using vivid everyday analogies.",
    coder: "Respond like a witty sleep-deprived senior coder leaving helpful terminal notes.",
    villain: "Deliver the answer with playful theatrical villain-monologue flair while keeping facts 100% accurate.",
  };
  const [headerRenaming, setHeaderRenaming] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [pagesMenuOpen, setPagesMenuOpen] = useState(false);

  // Lock body scroll & support Escape when Quick-Switch Pages menu is open
  useEffect(() => {
    if (!pagesMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setPagesMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pagesMenuOpen]);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const [monkeyByMsg, setMonkeyByMsg] = useState<
    Record<string, { open: boolean; loading: boolean; text: string | null; error: string | null }>
  >({});

  const fetchAnswerMonkeyTerms = async (msg: ChatMessage) => {
    setMonkeyByMsg((prev) => ({
      ...prev,
      [msg.id]: { open: true, loading: true, text: prev[msg.id]?.text || null, error: null },
    }));
    try {
      const res = await explainInMonkeyTerms({ text: msg.content, kind: "answer" });
      setMonkeyByMsg((prev) => ({
        ...prev,
        [msg.id]: { open: true, loading: false, text: res.explanation, error: null },
      }));
    } catch (err) {
      setMonkeyByMsg((prev) => ({
        ...prev,
        [msg.id]: {
          open: true,
          loading: false,
          text: null,
          error: err instanceof Error ? err.message : "Could not simplify this answer right now.",
        },
      }));
    }
  };

  const handleToggleAnswerMonkeyTerms = (msg: ChatMessage) => {
    const current = monkeyByMsg[msg.id];
    if (current?.open) {
      setMonkeyByMsg((prev) => ({
        ...prev,
        [msg.id]: { ...current, open: false },
      }));
      return;
    }
    if (current?.text) {
      setMonkeyByMsg((prev) => ({
        ...prev,
        [msg.id]: { ...current, open: true, error: null },
      }));
      return;
    }
    void fetchAnswerMonkeyTerms(msg);
  };

  // Stage 6 Feature #3: Private Scrapbook saves for signed-in Google users
  const [savedAnswerIds, setSavedAnswerIds] = useState<Set<string>>(new Set());
  const [savingScrapbookMsgId, setSavingScrapbookMsgId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setSavedAnswerIds(new Set());
      return;
    }
    let cancelled = false;
    listScrapbookItems(user.uid)
      .then((list) => {
        if (cancelled) return;
        setSavedAnswerIds(new Set(list.filter((i) => i.kind === "answer").map((i) => i.id)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleToggleSaveAnswer = async (msg: ChatMessage) => {
    if (!user || !msg.content.trim() || savingScrapbookMsgId === msg.id) return;
    const itemId = getAnswerScrapbookId(msg.id);
    setSavingScrapbookMsgId(msg.id);
    setErrorMsg(null);
    try {
      if (savedAnswerIds.has(itemId)) {
        await deleteScrapbookItem(user.uid, itemId);
        setSavedAnswerIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
      } else {
        await saveAnswerToScrapbook(user.uid, { messageId: msg.id, content: msg.content });
        setSavedAnswerIds((prev) => {
          const next = new Set(prev);
          next.add(itemId);
          return next;
        });
      }
    } catch {
      setErrorMsg("Could not update your private Scrapbook right now.");
    } finally {
      setSavingScrapbookMsgId(null);
    }
  };

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const skipNextHistoryLoadRef = useRef<string | null>(null);
  const sessionsRef = useRef<SessionSummary[]>(sessions);
  sessionsRef.current = sessions;

  const messageLimit = health?.messageLimit || 30000;
  const models = health?.availableModels || [
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini Flash Lite",
      tagline: "Fastest / Default",
      description:
        "Ultra-low-latency answers suited for quick brainstorming, short edits, and rapid mobile chat.",
      thinkingLevels: ["minimal", "low", "medium"],
      defaultThinking: "minimal",
    },
    {
      id: "gemini-helium",
      label: "Gemini Helium",
      tagline: "Deeper reasoning",
      description:
        "Balanced depth and speed for difficult questions, multi-step code, math, research, and long conversations.",
      thinkingLevels: ["minimal", "low", "medium", "high"],
      defaultThinking: "high",
    },
  ];
  const currentModelObj =
    models.find((m) => m.id === settings.selectedModel) || models[0];

  const modePickerOptions: ZinePickerOption[] = useMemo(
    () => [
      {
        value: "fast",
        label: "Fast",
        badge: "Default",
        description: "Snappiest replies with minimal thinking delay.",
      },
      {
        value: "normal",
        label: "Standard",
        description: "Balanced speed and everyday reasoning depth.",
      },
      {
        value: "deep",
        label: "Deep",
        description: "Extra thinking depth for tricky or multi-step prompts.",
      },
    ],
    []
  );

  const modelPickerOptions: ZinePickerOption[] = useMemo(
    () =>
      models.map((m) => {
        const isLite = /flash-lite/i.test(m.id);
        return {
          value: m.id,
          label: m.label,
          badge: isLite ? "Fastest / Default" : undefined,
          description: m.tagline || m.description,
        };
      }),
    [models]
  );

  const flavourPickerOptions: ZinePickerOption[] = useMemo(
    () =>
      flavourOptions.map((opt) => ({
        value: opt.id,
        label: opt.label,
        badge: opt.id === BUILTIN_FLAVOURS[0]?.id ? "Default" : undefined,
        description: opt.instructions
          ? `${opt.instructions.slice(0, 72)}${opt.instructions.length > 72 ? "..." : ""}`
          : "Balanced BananaBot personality.",
      })),
    [flavourOptions]
  );

  const activeExtrasCount =
    (vibeModifier ? 1 : 0) +
    (roastTone !== "neutral" ? 1 : 0) +
    (activeFlavour.id !== BUILTIN_FLAVOURS[0]?.id ? 1 : 0) +
    (madLibsOpen ? 1 : 0);

  const currentModeLabel =
    settings.reasoningMode === "deep"
      ? "Deep"
      : settings.reasoningMode === "normal"
        ? "Standard"
        : "Fast";

  const shortModelLabel = /flash-lite/i.test(currentModelObj.id)
    ? "Flash Lite"
    : /helium/i.test(currentModelObj.id)
      ? "Helium"
      : currentModelObj.label;

  // Keep filteredSessions synced when sessions list updates without active search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredSessions(sessions);
    }
  }, [sessions, searchQuery]);

  // Debounced server search across titles + message contents
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setFilteredSessions(sessions);
      return;
    }
    const timer = window.setTimeout(() => {
      fetchSessions(q)
        .then(setFilteredSessions)
        .catch(() => {
          setFilteredSessions(
            sessions.filter((s) => s.title.toLowerCase().includes(q.toLowerCase()))
          );
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery, sessions]);

  // Load conversation history whenever activeSessionId changes
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      setActiveTitle("New conversation");
      setErrorMsg(null);
      return;
    }
    if (skipNextHistoryLoadRef.current === activeSessionId) {
      skipNextHistoryLoadRef.current = null;
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    setErrorMsg(null);
    const loadHistory = async () => {
      try {
        const { session, messages: loaded } = await fetchHistory(activeSessionId);
        if (cancelled) return;
        if (loaded.length > 0 || !user) {
          setMessages(loaded);
          setActiveTitle(session?.title || "New conversation");
          return;
        }
      } catch {
        // Fall through to Firestore recovery if signed in
      }
      if (user) {
        try {
          const fsMsgs = await loadSessionMessagesFromFirestore(user.uid, activeSessionId);
          if (cancelled) return;
          setMessages(fsMsgs);
          const match = sessionsRef.current.find((s) => s.id === activeSessionId);
          if (match) setActiveTitle(match.title);
        } catch (err) {
          if (!cancelled) {
            setErrorMsg((err as Error)?.message || "Could not load conversation history.");
          }
        }
      }
    };
    void loadHistory().finally(() => {
      if (!cancelled) setLoadingHistory(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSessionId, user]);

  // Auto-scroll gently via requestAnimationFrame when near the bottom to avoid layout thrashing during streaming
  useEffect(() => {
    if (!isNearBottomRef.current) return;
    const rafId = window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({
        behavior: settings.motion === "off" || isStreaming ? "auto" : "smooth",
        block: "end",
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length, isStreaming, messages[messages.length - 1]?.content, settings.motion]);

  // Auto-resize composer textarea (~4-5 lines max on mobile, ~200px on desktop)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const maxH = typeof window !== "undefined" && window.innerWidth < 640 ? 116 : 200;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
  }, [input]);

  // Consume pendingPrompt launched from Home or Explore pages
  useEffect(() => {
    if (pendingPrompt && !isStreaming) {
      const promptToRun = pendingPrompt;
      onClearPendingPrompt();
      void sendMessage(promptToRun, { forceNewSession: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  // Focus composer gently when a Snippet is attached (never auto-sends)
  useEffect(() => {
    if (attachedSnippet && isActiveMember) {
      textareaRef.current?.focus();
    }
  }, [attachedSnippet, isActiveMember]);

  // Abort stream cleanly on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const refreshSessions = async () => {
    try {
      const list = user
        ? await listUserSessionsFromFirestore(user.uid).catch(() => fetchSessions())
        : await fetchSessions();
      onSessionsChange(list);
    } catch {
      // ignore transient refresh failure
    }
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m, idx) =>
        idx === prev.length - 1 && m.role === "assistant" && m.id.startsWith("stream-")
          ? { ...m, stopped: true }
          : m
      )
    );
  };

  const sendMessage = async (
    textOverride?: string,
    opts?: { forceNewSession?: boolean; regenerate?: boolean }
  ) => {
    const regenerate = Boolean(opts?.regenerate);
    const trimmed = (textOverride ?? input).trim();
    if (isStreaming) return;
    if (!regenerate && !trimmed) return;
    if (!regenerate && trimmed.length > messageLimit) {
      setErrorMsg(`Prompt is too long. Limit is ${messageLimit.toLocaleString()} characters.`);
      return;
    }

    setErrorMsg(null);
    setLastFailedPrompt(null);

    const targetSessionId = opts?.forceNewSession ? null : activeSessionId;
    const tempAssistantId = `stream-${Date.now()}`;
    const nowIso = new Date().toISOString();

    if (regenerate) {
      setMessages((prev) => {
        const next = [...prev];
        while (next.length > 0 && next[next.length - 1].role === "assistant") {
          next.pop();
        }
        return [
          ...next,
          {
            id: tempAssistantId,
            role: "assistant",
            content: "",
            at: nowIso,
            model: currentModelObj.id,
            mode: settings.reasoningMode,
          },
        ];
      });
    } else {
      setInput("");
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
        at: nowIso,
      };
      const assistantPlaceholder: ChatMessage = {
        id: tempAssistantId,
        role: "assistant",
        content: "",
        at: nowIso,
        model: currentModelObj.id,
        mode: settings.reasoningMode,
      };
      setMessages((prev) =>
        opts?.forceNewSession
          ? [userMsg, assistantPlaceholder]
          : [...prev, userMsg, assistantPlaceholder]
      );
    }

    setIsStreaming(true);
    setStreamStatus(
      settings.reasoningMode === "deep"
        ? "Working through this carefully..."
        : settings.reasoningMode === "fast"
          ? "Peeling a quick answer..."
          : "Thinking..."
    );

    const controller = new AbortController();
    abortRef.current = controller;
    let streamedSessionId = targetSessionId;
    let receivedAnyText = false;

    try {
      let snippetContext: SnippetContextInput[] | undefined;
      if (!regenerate && isActiveMember && user) {
        if (attachedSnippet) {
          snippetContext = [attachedSnippet];
          onClearAttachedSnippet();
        } else if (detectSnippetsQueryIntent(trimmed).shouldSearch) {
          setStreamStatus("Checking public Snippets...");
          try {
            const retrieved = await retrieveSnippetsForChat({
              prompt: trimmed,
              myUid: user.uid,
              isActiveMember,
            });
            if (retrieved.snippets.length > 0) {
              snippetContext = retrieved.snippets;
            }
          } catch {
            // Proceed cleanly without Snippet context if retrieval fails
          }
          setStreamStatus(
            settings.reasoningMode === "deep"
              ? "Working through this carefully..."
              : settings.reasoningMode === "fast"
                ? "Peeling a quick answer..."
                : "Thinking..."
          );
        }
      }

      const effectiveFlavour = (() => {
        const parts: string[] = [];
        if (activeFlavour.instructions.trim()) parts.push(activeFlavour.instructions.trim());
        if (vibeModifier && VIBE_MODIFIER_PROMPTS[vibeModifier]) {
          parts.push(VIBE_MODIFIER_PROMPTS[vibeModifier]);
        }
        if (roastTone === "hypeman") {
          parts.push("Adopt an encouraging, celebratory hypeman energy while staying accurate.");
        } else if (roastTone === "roast") {
          parts.push("Add one playful, harmless gentle roast before giving a genuinely helpful answer.");
        }
        const joined = parts.join("\n\n").trim();
        if (!joined) return undefined;
        return {
          id: activeFlavour.id,
          name: activeFlavour.name,
          instructions: joined,
        };
      })();

      await streamChat({
        message: regenerate ? undefined : trimmed,
        sessionId: targetSessionId,
        model: currentModelObj.id,
        mode: settings.reasoningMode,
        regenerate,
        personalInstructions,
        snippetContext,
        flavour: effectiveFlavour,
        signal: controller.signal,
        onMeta: (meta) => {
          streamedSessionId = meta.sessionId;
          setActiveTitle(meta.title);
          if (meta.sessionId !== activeSessionId) {
            skipNextHistoryLoadRef.current = meta.sessionId;
            onSelectSession(meta.sessionId);
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    model: meta.model,
                    mode: meta.mode,
                    thinkingLevel: meta.thinkingLevel,
                    kbSources: meta.kbSources,
                    snippetSources: meta.snippetSources,
                  }
                : m
            )
          );
        },
        onThought: (chunk) => {
          setStreamStatus("Synthesizing thoughts...");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? { ...m, thoughtSummary: `${m.thoughtSummary || ""}${chunk}` }
                : m
            )
          );
        },
        onDelta: (chunk) => {
          receivedAnyText = true;
          setStreamStatus("Writing response...");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: `${m.content}${chunk}` } : m
            )
          );
        },
        onDone: (done) => {
          setActiveTitle(done.title);
          setMessages((prev) => {
            const next = prev.map((m) => (m.id === tempAssistantId ? done.message : m));
            if (user) {
              void upsertSessionWithMessagesToFirestore(user.uid, {
                id: done.sessionId,
                title: done.title,
                model: done.message.model || currentModelObj.id,
                mode: done.message.mode || settings.reasoningMode,
                messages: next,
              })
                .then(() => refreshSessions())
                .catch(() => refreshSessions());
            } else {
              void refreshSessions();
            }
            return next;
          });
        },
        onError: (err) => {
          setErrorMsg(err);
          if (!regenerate) setLastFailedPrompt(trimmed);
          setMessages((prev) =>
            prev.filter((m) => !(m.id === tempAssistantId && !m.content.trim()))
          );
        },
      });
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        // User stopped stream cleanly; preserve partial output if any
        void refreshSessions();
      } else {
        const message = (err as Error)?.message || "Bananabot couldn't complete that request.";
        setErrorMsg(message);
        if (!regenerate) setLastFailedPrompt(trimmed);
        if (!receivedAnyText) {
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
        }
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsStreaming(false);
      if (streamedSessionId) void refreshSessions();
      textareaRef.current?.focus();
    }
  };

  const handleNewChat = () => {
    stopGeneration();
    onSelectSession(null);
    setMessages([]);
    setActiveTitle("New conversation");
    setErrorMsg(null);
    setLastFailedPrompt(null);
    setConfirmClear(false);
    if (window.innerWidth < 1024) setSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const handleSelectSessionClick = (id: string) => {
    if (id === activeSessionId) {
      if (window.innerWidth < 1024) setSidebarOpen(false);
      return;
    }
    stopGeneration();
    onSelectSession(id);
    setConfirmClear(false);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const handleSaveRename = async (id: string, nextRaw: string) => {
    const clean = nextRaw.trim();
    setEditingSessionId(null);
    setHeaderRenaming(false);
    if (!clean) return;
    try {
      const updated = await renameSession(id, { title: clean });
      if (id === activeSessionId) setActiveTitle(updated.title);
      await refreshSessions();
    } catch (err) {
      setErrorMsg((err as Error)?.message || "Could not rename conversation.");
    }
  };

  const handleDeleteSession = async (id: string) => {
    setDeletingSessionId(id);
    try {
      if (user) await deleteSessionFromFirestore(user.uid, id).catch(() => undefined);
      await deleteSession(id);
      setConfirmDeleteId(null);
      setDeleteModalSession(null);
      if (id === activeSessionId) {
        onSelectSession(null);
        setMessages([]);
        setActiveTitle("New conversation");
        setPinnedMsgId(null);
      }
      await refreshSessions();
      const toastMsg =
        POST_DELETE_TOASTS[Math.floor(Math.random() * POST_DELETE_TOASTS.length)] ||
        "Gone. I didn't see anything.";
      emitZineToast(toastMsg, "dark");
    } catch (err) {
      setErrorMsg((err as Error)?.message || "Could not delete conversation.");
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleClearCurrent = async () => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    try {
      stopGeneration();
      await clearSessionMessages(activeSessionId);
      setMessages([]);
      setConfirmClear(false);
      await refreshSessions();
    } catch (err) {
      setErrorMsg((err as Error)?.message || "Could not clear conversation.");
    }
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1500);
    } catch {
      setCopiedMsgId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ignore Enter while composing text with Hindi/Devanagari/CJK IME keyboards
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (settings.enterToSend) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void sendMessage();
      }
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const groupedSessions = useMemo(
    () => groupSessionsByDate(filteredSessions),
    [filteredSessions]
  );

  const fontSizeValue =
    settings.fontSize === "small"
      ? "0.875rem"
      : settings.fontSize === "large"
        ? "1.06rem"
        : "0.96rem";

  const gapClass = settings.density === "compact" ? "space-y-4" : "space-y-7";
  const lastAssistantIdx = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant") return i;
    }
    return -1;
  }, [messages]);

  return (
    <div
      className="h-dvh w-full max-w-full min-w-0 flex overflow-hidden overflow-x-clip relative"
      style={
        {
          height: mobileViewportH ? `${mobileViewportH}px` : undefined,
          transform: mobileViewportTop > 0 ? `translateY(${mobileViewportTop}px)` : undefined,
          backgroundColor: "var(--bb-bg)",
          color: "var(--bb-ink)",
          "--bb-chat-font-size": fontSizeValue,
        } as React.CSSProperties
      }
    >
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ================= LEFT CONVERSATION SIDEBAR ================= */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[280px] shrink-0 flex flex-col border-r transition-transform duration-200 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:hidden"
        }`}
        style={{
          backgroundColor: "var(--bb-bg-alt)",
          borderColor: "var(--bb-border)",
        }}
        aria-label="Conversation history"
      >
        {/* Sidebar Header */}
        <div className="p-4 flex items-center justify-between gap-2 border-b" style={{ borderColor: "var(--bb-border)" }}>
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-2 cursor-pointer"
          >
            <BananaMark size={24} />
            <span className="font-display font-black text-lg tracking-tight" style={{ color: "var(--bb-ink)" }}>
              BANANABOT
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded cursor-pointer hover:bg-white/5"
            style={{ color: "var(--bb-ink-muted)" }}
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        {/* New chat button + Search */}
        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full py-2.5 px-3.5 rounded text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer stamp-shadow transition-transform hover:-translate-y-0.5"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "var(--bb-accent-ink)",
              border: "2px solid #242321",
            }}
          >
            <MessageSquarePlus size={15} />
            <span>New conversation</span>
          </button>

          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--bb-ink-subtle)" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats..."
              aria-label="Search previous conversations"
              className="w-full pl-8 pr-10 py-2 text-base sm:text-xs rounded focus:outline-none"
              style={{
                backgroundColor: "var(--bb-surface)",
                color: "var(--bb-ink)",
                border: "1px solid var(--bb-border)",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center cursor-pointer"
                style={{ color: "var(--bb-ink-subtle)" }}
                aria-label="Clear chat search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable History List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-1 space-y-5 bb-scroll">
          {groupedSessions.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                {searchQuery.trim()
                  ? "No matching conversations."
                  : "Your saved conversations will appear here. (in case you keep on forgetting)"}
              </p>
            </div>
          ) : (
            groupedSessions.map((group) => (
              <div key={group.label} className="space-y-1">
                <p
                  className="px-2.5 text-[10px] font-bold uppercase tracking-widest mb-1.5"
                  style={{ color: "var(--bb-ink-subtle)" }}
                >
                  {group.label}
                </p>
                {group.items.map((session) => {
                  const isActive = session.id === activeSessionId;
                  const isEditing = editingSessionId === session.id;
                  const isConfirmDelete = confirmDeleteId === session.id;
                  return (
                    <div
                      key={session.id}
                      className="group relative rounded px-2.5 py-2 transition-colors"
                      style={{
                        backgroundColor: isActive
                          ? "var(--bb-surface-elevated)"
                          : "transparent",
                        border: isActive
                          ? "1px solid var(--bb-border-strong)"
                          : "1px solid transparent",
                      }}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveRename(session.id, editingTitle);
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setEditingSessionId(null);
                            }}
                            onBlur={() => void handleSaveRename(session.id, editingTitle)}
                            className="flex-1 min-w-0 px-2 py-1 text-base sm:text-xs rounded focus:outline-none"
                            style={{
                              backgroundColor: "var(--bb-bg)",
                              color: "var(--bb-ink)",
                              border: "1px solid var(--bb-accent)",
                            }}
                          />
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectSessionClick(session.id)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <p
                              className="text-xs font-semibold truncate"
                              style={{
                                color: isActive ? "var(--bb-ink)" : "var(--bb-ink-muted)",
                              }}
                            >
                              {session.title}
                            </p>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0 opacity-85 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSessionId(session.id);
                                setEditingTitle(session.title);
                              }}
                              className="p-1 rounded cursor-pointer hover:bg-black/15"
                              style={{ color: "var(--bb-ink-subtle)" }}
                              aria-label="Rename conversation"
                              title="Rename"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerHaptic(8);
                                setDeleteModalSession({ id: session.id, title: session.title });
                              }}
                              className="p-1 rounded cursor-pointer hover:bg-black/15"
                              style={{
                                color: isConfirmDelete
                                  ? "var(--bb-danger)"
                                  : "var(--bb-ink-subtle)",
                              }}
                              aria-label="Delete conversation"
                              title="Delete"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Sidebar Navigation Footer */}
        <nav
          className="p-3 border-t grid grid-cols-2 gap-1 text-xs font-semibold"
          style={{ borderColor: "var(--bb-border)" }}
          aria-label="Site links"
        >
          {[
            { id: "home" as PageId, label: "Home", icon: Home },
            { id: "brain" as PageId, label: "Brain", icon: Database },
            { id: "explore" as PageId, label: "Explore", icon: Compass },
            { id: "settings" as PageId, label: "Settings", icon: Settings },
          ].map((nav) => {
            const Icon = nav.icon;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => onNavigate(nav.id)}
                className="flex items-center gap-2 px-2.5 py-2 rounded cursor-pointer transition-colors hover:bg-white/5"
                style={{ color: "var(--bb-ink-muted)" }}
              >
                <Icon size={14} />
                <span>{nav.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ================= MAIN CONVERSATION PANEL ================= */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Chat Bar */}
        <header
          className="min-h-[56px] pt-[env(safe-area-inset-top)] shrink-0 px-2 sm:px-5 flex items-center justify-between gap-1 sm:gap-3 border-b"
          style={{
            backgroundColor: "var(--bb-bg)",
            borderColor: "var(--bb-border)",
          }}
        >
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
            {/* Always-reachable Quick-Switch Pages Escape Button (Mobile & Desktop) */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                playSfx("drawer_chime");
                setPagesMenuOpen((open) => !open);
              }}
              aria-expanded={pagesMenuOpen}
              aria-haspopup="dialog"
              aria-label="Open pages menu to leave chat"
              title="Jump to any page"
              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2 sm:px-3 rounded cursor-pointer shrink-0 font-black text-[11px] sm:text-xs uppercase tracking-wider transition-transform active:scale-[0.97] bb-yellow-hover-glow"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              <LayoutGrid size={15} strokeWidth={2.4} aria-hidden="true" />
              <span>Pages</span>
            </button>

            {/* 1-Click Back to Home on Desktop/PC */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onNavigate("home");
              }}
              aria-label="Back to BananaBot home"
              title="Back to Home"
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded cursor-pointer shrink-0 font-bold text-xs transition-colors hover:opacity-90"
              style={{
                backgroundColor: "#F4EBDD",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
              <BananaMark size={18} />
              <span>Home</span>
            </button>

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="bb-touch-target inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded cursor-pointer hover:bg-white/5 shrink-0"
                style={{ color: "var(--bb-ink-muted)" }}
                aria-label="Open sidebar"
                title="Open chat history"
              >
                <PanelLeftOpen size={18} />
              </button>
            )}

            {headerRenaming && activeSessionId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveRename(activeSessionId, headerTitleDraft);
                }}
                className="min-w-0 flex-1"
              >
                <input
                  type="text"
                  autoFocus
                  value={headerTitleDraft}
                  onChange={(e) => setHeaderTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setHeaderRenaming(false);
                  }}
                  onBlur={() => void handleSaveRename(activeSessionId, headerTitleDraft)}
                  className="px-2.5 py-1 text-base sm:text-sm font-bold rounded focus:outline-none w-full max-w-[280px]"
                  style={{
                    backgroundColor: "var(--bb-surface)",
                    color: "var(--bb-ink)",
                    border: "1px solid var(--bb-accent)",
                  }}
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeSessionId) {
                    setHeaderTitleDraft(activeTitle);
                    setHeaderRenaming(true);
                  }
                }}
                className={`text-sm font-bold truncate min-w-0 text-left ${
                  activeSessionId ? "cursor-pointer hover:underline underline-offset-4" : "cursor-default"
                }`}
                style={{ color: "var(--bb-ink)" }}
                title={activeSessionId ? "Click to rename" : undefined}
              >
                {activeTitle}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  className="bb-yellow-hover-glow bb-touch-target inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded cursor-pointer hover:bg-white/5 shrink-0"
                  style={{ color: "var(--bb-ink-muted)" }}
                  title="Export conversation as PDF or MS Word (.docx)"
                  aria-label="Export conversation"
                >
                  <Download size={15} />
                  <span className="hidden md:inline">Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearCurrent()}
                  onBlur={() => setConfirmClear(false)}
                  className="bb-touch-target inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors shrink-0"
                  style={{
                    color: confirmClear ? "var(--bb-danger)" : "var(--bb-ink-muted)",
                    backgroundColor: confirmClear ? "var(--bb-danger-bg)" : "transparent",
                  }}
                  title="Clear messages in this conversation"
                  aria-label="Clear messages"
                >
                  <Eraser size={15} />
                  <span className="hidden md:inline">{confirmClear ? "Confirm clear" : "Clear"}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleNewChat}
              className="bb-touch-target inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1.5 text-xs font-bold rounded cursor-pointer shrink-0"
              style={{
                backgroundColor: "var(--bb-surface)",
                color: "var(--bb-ink)",
                border: "1px solid var(--bb-border)",
              }}
              aria-label="New conversation"
            >
              <MessageSquarePlus size={15} />
              <span className="hidden md:inline">New</span>
            </button>
          </div>
        </header>

        {/* Scrollable Message Stream */}
        <div
          ref={scrollContainerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
          className="flex-1 min-w-0 max-w-full overflow-y-auto overflow-x-clip bb-scroll"
        >
          <div className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-8 pb-24 sm:pb-28 min-w-0">
            {/* Configuration warning if GEMINI_API_KEY is missing */}
            {health && !health.aiConfigured && (
              <div
                className="mb-6 p-4 rounded-sm flex items-start gap-3 text-sm"
                style={{
                  backgroundColor: "var(--bb-danger-bg)",
                  border: "1px solid var(--bb-danger)",
                  color: "var(--bb-ink)",
                }}
                role="alert"
              >
                <AlertTriangle size={18} className="shrink-0 mt-0.5" style={{ color: "var(--bb-danger)" }} />
                <div>
                  <p className="font-bold">Gemini backend is not configured yet</p>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                    Add <span className="font-mono-code">GEMINI_API_KEY</span> in the AI Studio <strong>Settings &gt; Secrets</strong> panel so Bananabot can answer live prompts.
                  </p>
                </div>
              </div>
            )}

            {loadingHistory ? (
              <div className="py-20 flex justify-center">
                <BananaThinkingLoader label="Loading conversation..." />
              </div>
            ) : messages.length === 0 ? (
              /* Charming Empty Chat Welcome */
              <div className="py-8 sm:py-14 space-y-10">
                <div className="paper-sheet torn-card stamp-shadow-lg px-6 py-10 sm:px-10 text-center max-w-xl mx-auto relative">
                  <div
                    className="masking-tape absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 -rotate-2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <BananaMark size={42} className="mx-auto mb-3 animate-wiggle" />
                  <h1
                    className="font-display text-3xl sm:text-4xl font-black tracking-tight"
                    style={{ color: "#242321" }}
                  >
                    BananaBot 1.7
                  </h1>
                  <p className="mt-2 text-base font-medium" style={{ color: "#554635" }}>
                    Ask me whatever want bruh
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
                  {HOMEPAGE_STARTERS.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() => void sendMessage(starter.prompt)}
                      className="text-left p-4 rounded-sm cursor-pointer transition-transform hover:-translate-y-0.5 stamp-shadow"
                      style={{
                        backgroundColor: "var(--bb-surface)",
                        border: "1px solid var(--bb-border-strong)",
                      }}
                    >
                      <p className="text-sm font-bold mb-1" style={{ color: "var(--bb-ink)" }}>
                        {starter.title}
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                        {starter.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Messages List */
              <div className={gapClass} aria-live="polite">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const isLastAssistant = idx === lastAssistantIdx;
                  const isActivePlaceholder =
                    isStreaming && idx === messages.length - 1 && !isUser;
                  const thoughtOpen = Boolean(expandedThoughts[msg.id]);

                  return (
                    <article
                      key={msg.id}
                      data-msg-id={msg.id}
                      className={`flex gap-3 sm:gap-4 animate-rise ${
                        isUser ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      {/* Avatar */}
                      <div
                        className="w-8 h-8 rounded shrink-0 flex items-center justify-center mt-0.5"
                        style={
                          isUser
                            ? {
                                backgroundColor: "var(--bb-accent)",
                                color: "#242321",
                                border: "1.5px solid #242321",
                              }
                            : {
                                backgroundColor: "#242321",
                                border: "1px solid var(--bb-border-strong)",
                              }
                        }
                        aria-hidden="true"
                      >
                        {isUser ? (
                          <span className="text-[10px] font-black tracking-wider">YOU</span>
                        ) : (
                          <BananaMark size={20} />
                        )}
                      </div>

                      {/* Body */}
                      <div
                        className={`min-w-0 flex-1 flex flex-col ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1.5 text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                          <span className="font-bold uppercase tracking-wider">
                            {isUser ? "You" : "Bananabot"}
                          </span>
                          {!isUser && msg.thinkingLevel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-code">
                                {msg.mode === "deep"
                                  ? "Deep"
                                  : msg.mode === "fast"
                                    ? "Fast"
                                    : "Standard"}{" "}
                                ({msg.thinkingLevel})
                              </span>
                            </>
                          )}
                          {settings.showTimestamps && msg.at && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{formatTime(msg.at)}</span>
                            </>
                          )}
                        </div>

                        {isUser ? (
                          <div
                            className="max-w-[88%] sm:max-w-[78%] px-4 py-3 text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words rounded-sm stamp-shadow"
                            style={{
                              backgroundColor: "var(--bb-paper)",
                              color: "var(--bb-paper-ink)",
                              border: "1.5px solid #242321",
                            }}
                          >
                            {msg.content}
                          </div>
                        ) : (
                          <div className="w-full min-w-0">
                            {/* Optional collapsible Thinking Summary */}
                            {settings.showThoughts && msg.thoughtSummary && (
                              <div
                                className="mb-3 rounded-sm overflow-hidden"
                                style={{
                                  backgroundColor: "var(--bb-surface)",
                                  border: "1px solid var(--bb-border)",
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedThoughts((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }))
                                  }
                                  className="w-full px-3 py-2 flex items-center gap-2 text-xs font-semibold cursor-pointer"
                                  style={{ color: "var(--bb-ink-muted)" }}
                                >
                                  {thoughtOpen ? (
                                    <ChevronDown size={14} />
                                  ) : (
                                    <ChevronRight size={14} />
                                  )}
                                  <span>Thinking summary</span>
                                </button>
                                {thoughtOpen && (
                                  <div
                                    className="px-3.5 pb-3 pt-1 text-xs leading-relaxed whitespace-pre-wrap border-t"
                                    style={{
                                      color: "var(--bb-ink-subtle)",
                                      borderColor: "var(--bb-border)",
                                    }}
                                  >
                                    {msg.thoughtSummary}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Loading banana or streamed Markdown (supports 500ms long-press copy) */}
                            {isActivePlaceholder && !msg.content ? (
                              <BananaThinkingLoader label={streamStatus} />
                            ) : (
                              <LongPressCopyArea
                                text={msg.content}
                                disabled={isActivePlaceholder}
                                motionMode={settings.motion}
                              >
                                <MarkdownMessage content={msg.content} />
                              </LongPressCopyArea>
                            )}

                            {msg.kbSources && msg.kbSources.length > 0 && (
                              <p
                                className="mt-2.5 text-[11px] font-mono-code"
                                style={{ color: "var(--bb-gold)" }}
                              >
                                Custom database:{" "}
                                {msg.kbSources
                                  .map((s) =>
                                    s.type === "rule"
                                      ? s.mode === "direct"
                                        ? `exact rule "${s.label}"`
                                        : `rule "${s.label}"`
                                      : `note "${s.label}"`
                                  )
                                  .join(" · ")}
                              </p>
                            )}

                            {msg.snippetSources && msg.snippetSources.length > 0 && (
                              <div
                                className="mt-3 rounded border p-3 space-y-2"
                                style={{
                                  backgroundColor: "var(--bb-bg-alt)",
                                  borderColor: "var(--bb-border-strong)",
                                }}
                              >
                                <p
                                  className="text-[11px] font-mono-code uppercase tracking-wider font-bold"
                                  style={{ color: "var(--bb-gold)" }}
                                >
                                  Referenced public Snippets ({msg.snippetSources.length})
                                </p>
                                <ul className="space-y-1.5">
                                  {msg.snippetSources.map((src) => (
                                    <li
                                      key={src.id}
                                      className="text-xs flex flex-wrap items-baseline justify-between gap-2"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <span
                                          className="font-bold"
                                          style={{ color: "var(--bb-ink)" }}
                                        >
                                          @{src.authorUsername}
                                        </span>{" "}
                                        <span
                                          className="font-mono-code text-[10px]"
                                          style={{ color: "var(--bb-ink-subtle)" }}
                                        >
                                          ({src.topic})
                                        </span>
                                        <span
                                          className="ml-1.5"
                                          style={{ color: "var(--bb-ink-subtle)" }}
                                        >
                                          “{src.excerpt}”
                                        </span>
                                      </div>
                                      <a
                                        href={src.url}
                                        className="font-mono-code text-[11px] underline underline-offset-2 shrink-0 hover:opacity-80"
                                        style={{ color: "var(--bb-accent)" }}
                                      >
                                        Open Snippet →
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {msg.stopped && (
                              <p className="mt-2 text-xs font-mono-code" style={{ color: "var(--bb-gold)" }}>
                                Generation stopped early.
                              </p>
                            )}

                            {/* Actions row */}
                            {!isActivePlaceholder && msg.content && (
                              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyMessage(msg)}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer transition-colors hover:underline underline-offset-4"
                                  style={{ color: "var(--bb-ink-subtle)" }}
                                >
                                  {copiedMsgId === msg.id ? (
                                    <>
                                      <Check size={13} style={{ color: "var(--bb-accent)" }} className="bb-action-pop" />
                                      <span style={{ color: "var(--bb-ink)" }}>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={13} />
                                      <span>Copy response</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleAnswerMonkeyTerms(msg)}
                                  aria-expanded={Boolean(monkeyByMsg[msg.id]?.open)}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer transition-colors hover:underline underline-offset-4 focus:outline-none focus:ring-2 rounded"
                                  style={{
                                    color: monkeyByMsg[msg.id]?.open
                                      ? "var(--bb-gold)"
                                      : "var(--bb-ink-subtle)",
                                  }}
                                >
                                  <Lightbulb size={13} />
                                  <span>Monkey terms</span>
                                </button>

                                {user && (() => {
                                  const savedId = getAnswerScrapbookId(msg.id);
                                  const isSaved = savedAnswerIds.has(savedId);
                                  const isBusy = savingScrapbookMsgId === msg.id;
                                  return (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleToggleSaveAnswer(msg)}
                                      aria-pressed={isSaved}
                                      aria-label={isSaved ? "Remove answer from Scrapbook" : "Save answer to Scrapbook"}
                                      className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer transition-colors hover:underline underline-offset-4 disabled:opacity-50 focus:outline-none focus:ring-2 rounded"
                                      style={{
                                        color: isSaved ? "var(--bb-accent)" : "var(--bb-ink-subtle)",
                                      }}
                                    >
                                      <Bookmark
                                        key={isSaved ? "saved" : "unsaved"}
                                        size={13}
                                        fill={isSaved ? "currentColor" : "none"}
                                        className={isSaved ? "bb-action-pop" : undefined}
                                      />
                                      <span>{isSaved ? "Saved" : "Save"}</span>
                                    </button>
                                  );
                                })()}

                                {isLastAssistant && !isStreaming && (
                                  <button
                                    type="button"
                                    onClick={() => void sendMessage(undefined, { regenerate: true })}
                                    className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer transition-colors hover:underline underline-offset-4"
                                    style={{ color: "var(--bb-ink-subtle)" }}
                                  >
                                    <RefreshCw size={13} />
                                    <span>Regenerate</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic(8);
                                    emitComboAction("Pinned!");
                                    setPinnedMsgId((prev) => (prev === msg.id ? null : msg.id));
                                  }}
                                  aria-pressed={pinnedMsgId === msg.id}
                                  className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer hover:underline underline-offset-4"
                                  style={{
                                    color: pinnedMsgId === msg.id ? "var(--bb-accent)" : "var(--bb-ink-subtle)",
                                  }}
                                >
                                  <Pin size={12} />
                                  <span>{pinnedMsgId === msg.id ? "Pinned Gem" : "Pin"}</span>
                                </button>

                                {!isStreaming && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConvertMenuMsgId((prev) => (prev === msg.id ? null : msg.id))
                                    }
                                    className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 sm:px-0 cursor-pointer hover:underline underline-offset-4"
                                    style={{ color: "var(--bb-gold)" }}
                                  >
                                    <Sparkles size={12} />
                                    <span>Toys</span>
                                  </button>
                                )}

                                {!isStreaming && (
                                  <span
                                    className="inline-flex items-center gap-1 font-mono-code text-[10px] px-1.5 py-0.5 rounded-sm border"
                                    style={{
                                      borderColor: "var(--bb-border)",
                                      color: "var(--bb-ink-subtle)",
                                    }}
                                    title="Playful zine Chaos & Confidence meter"
                                  >
                                    <ThinkingSticker size={26} tilt="left" className="bb-sticker-on-dark" />
                                    <span>Chaos {Math.min(99, 18 + (msg.content.length % 47))}% · Conf {msg.mode === "deep" ? "94%" : msg.mode === "fast" ? "78%" : "86%"}</span>
                                  </span>
                                )}
                              </div>
                            )}

                            {!isActivePlaceholder && msg.content && !isStreaming && convertMenuMsgId === msg.id && (
                              <div
                                className="mt-2 p-2.5 rounded border flex flex-wrap items-center gap-1.5 bb-panel-enter"
                                style={{
                                  backgroundColor: "var(--bb-surface)",
                                  borderColor: "var(--bb-border-strong)",
                                }}
                              >
                                {(
                                  [
                                    { label: "Plot Twist", prompt: "Give me a sharp plot twist / second opinion on your last answer." },
                                    { label: "TL;DR", prompt: "Summarize your last answer in 2 ultra-punchy TL;DR lines." },
                                    { label: "Yappatron", prompt: "Expand your last answer into a delightfully dramatic deep-dive." },
                                    { label: "Debate Yourself", prompt: "Stage a quick two-bubble showdown on that topic: Serious Bot vs. Unhinged Bot." },
                                    { label: "→ Rap Verse", prompt: "Rewrite your last answer as a tight, witty 8-bar rap verse." },
                                    { label: "→ Group Chat", prompt: "Rewrite your last answer like chaotic friends texting in a group chat." },
                                    { label: "→ Meme Caption", prompt: "Turn your last answer into 3 punchy meme captions." },
                                    { label: "→ Cheat-Sheet", prompt: "Convert your last answer into bold study cheat-sheet bullets." },
                                  ] as const
                                ).map((toy) => (
                                  <button
                                    key={toy.label}
                                    type="button"
                                    onClick={() => {
                                      setConvertMenuMsgId(null);
                                      triggerHaptic(8);
                                      emitComboAction("AI Toy!");
                                      void sendMessage(toy.prompt);
                                    }}
                                    className="px-2.5 py-1 rounded-sm text-[11px] font-bold cursor-pointer border"
                                    style={{
                                      backgroundColor: "var(--bb-bg-alt)",
                                      borderColor: "var(--bb-border-strong)",
                                      color: "var(--bb-ink)",
                                    }}
                                  >
                                    {toy.label}
                                  </button>
                                ))}
                              </div>
                            )}

                            {!isActivePlaceholder && msg.content && (
                              <p
                                className="mt-1 font-mono-code text-[10px] leading-snug opacity-70"
                                style={{ color: "var(--bb-ink-subtle)" }}
                              >
                                Tip: long pressing copies the text (just in case you want to copy the fun way)
                              </p>
                            )}

                            {!isActivePlaceholder && msg.content && monkeyByMsg[msg.id]?.open && (
                              <MonkeyTermsBox
                                loading={monkeyByMsg[msg.id].loading}
                                explanation={monkeyByMsg[msg.id].text}
                                error={monkeyByMsg[msg.id].error}
                                sourceLabel="answer"
                                onRetry={() => void fetchAnswerMonkeyTerms(msg)}
                                onClose={() =>
                                  setMonkeyByMsg((prev) => ({
                                    ...prev,
                                    [msg.id]: { ...prev[msg.id], open: false },
                                  }))
                                }
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Inline error banner with Retry */}
            {errorMsg && (
              <div
                className="mt-6 p-4 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                style={{
                  backgroundColor: "var(--bb-danger-bg)",
                  border: "1px solid var(--bb-danger)",
                  color: "var(--bb-ink)",
                }}
                role="alert"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={17} className="shrink-0 mt-0.5" style={{ color: "var(--bb-danger)" }} />
                  <p className="text-xs sm:text-sm leading-relaxed">{errorMsg}</p>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastFailedPrompt)}
                    className="px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer shrink-0 self-start sm:self-auto"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} className="h-6" />
          </div>
        </div>

        {/* ================= STICKY BOTTOM COMPOSER ================= */}
        <div
          className={`shrink-0 px-2.5 sm:px-6 pt-2 sm:pt-3 ${
            keyboardOpen ? "pb-2" : "pb-2.5 sm:pb-4"
          } border-t max-w-full min-w-0`}
          style={{
            backgroundColor: "var(--bb-bg)",
            borderColor: "var(--bb-border)",
          }}
        >
          <div className="max-w-3xl mx-auto min-w-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="rounded-md p-2 sm:p-3 stamp-shadow transition-colors min-w-0"
              style={{
                backgroundColor: "var(--bb-surface-elevated)",
                border: "1.5px solid var(--bb-border-strong)",
              }}
            >
              {isActiveMember && attachedSnippet && (
                <div
                  className="mb-2 rounded border px-2.5 py-2 flex items-start justify-between gap-2"
                  style={{
                    backgroundColor: "var(--bb-bg-alt)",
                    borderColor: "var(--bb-accent)",
                  }}
                >
                  <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="font-mono-code text-[10px] uppercase tracking-wider font-bold"
                        style={{ color: "var(--bb-gold)" }}
                      >
                        Asking about Snippet
                      </span>
                      <span className="font-bold" style={{ color: "var(--bb-ink)" }}>
                        @{attachedSnippet.authorUsername}
                      </span>
                      <span
                        className="font-mono-code text-[10px]"
                        style={{ color: "var(--bb-ink-subtle)" }}
                      >
                        ({attachedSnippet.topic})
                      </span>
                      <a
                        href={`#/s/${encodeURIComponent(attachedSnippet.id)}`}
                        className="font-mono-code text-[10px] underline underline-offset-2 hover:opacity-80"
                        style={{ color: "var(--bb-accent)" }}
                      >
                        Open →
                      </a>
                    </div>
                    <p
                      className="text-xs leading-snug line-clamp-2 break-words"
                      style={{ color: "var(--bb-ink-subtle)" }}
                    >
                      “{attachedSnippet.content.slice(0, 160)}
                      {attachedSnippet.content.length > 160 ? "..." : ""}”
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClearAttachedSnippet}
                    aria-label="Remove attached Snippet"
                    title="Remove attached Snippet"
                    className="p-1.5 rounded cursor-pointer hover:bg-black/10 shrink-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Pinned Gem Shortcut */}
              {pinnedMsgId && messages.some((m) => m.id === pinnedMsgId) && (
                <div
                  className="mb-2 flex items-center justify-between gap-2 px-2.5 py-1 rounded-sm text-[11px] font-mono-code font-bold border"
                  style={{
                    backgroundColor: "#FFF3B0",
                    color: "#242321",
                    borderColor: "#242321",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.querySelector(`[data-msg-id="${pinnedMsgId}"]`);
                      const reduced =
                        settings.motion === "reduced" || settings.motion === "off";
                      el?.scrollIntoView({
                        behavior: reduced ? "auto" : "smooth",
                        block: "center",
                      });
                    }}
                    className="inline-flex items-center gap-1 truncate cursor-pointer text-left min-w-0"
                  >
                    <Pin size={11} className="shrink-0" />
                    <span className="truncate">
                      Pinned Gem: {messages.find((m) => m.id === pinnedMsgId)?.content.slice(0, 48)}...
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinnedMsgId(null)}
                    aria-label="Unpin gem"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] -my-1 cursor-pointer shrink-0 rounded hover:bg-black/10"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}

              {/* Collapsible Extras / Tools Drawer (collapsed by default so mobile stays spacious) */}
              {extrasOpen && (
                <div
                  role="region"
                  aria-label="Chat extras and tools"
                  className="mb-2.5 p-2.5 sm:p-3 rounded-md space-y-2.5 bb-tab-tray-enter max-h-[38vh] overflow-y-auto overscroll-contain bb-scroll"
                  style={{
                    backgroundColor: "#F4EBDD",
                    color: "#242321",
                    border: "2px solid #242321",
                    boxShadow: "3px 3px 0 #242321",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[11px] font-black uppercase tracking-widest text-[#856B4F]">
                      Extras &amp; Style Tools
                    </span>
                    <button
                      type="button"
                      onClick={() => setExtrasOpen(false)}
                      aria-label="Close extras"
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-1.5 rounded cursor-pointer hover:bg-black/10 text-[#242321]"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Flavour custom zine picker */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#554635]">
                      Flavour
                    </span>
                    <div className="flex items-center gap-2">
                      <ZinePicker
                        value={activeFlavour.id}
                        options={flavourPickerOptions}
                        onChange={(nextId) => {
                          const found = flavourOptions.find((opt) => opt.id === nextId);
                          if (!found) return;
                          onSelectFlavour({
                            id: found.id,
                            name: found.label.replace(/\s*\(@[^)]+\)$/, ""),
                            instructions: found.instructions,
                          });
                        }}
                        title="Choose Bot Flavour"
                        ariaLabel="Select bot Flavour"
                        triggerMaxWidthClass="max-w-[180px]"
                        triggerHighlight={activeFlavour.id !== BUILTIN_FLAVOURS[0]?.id}
                        footerAction={{
                          label: "Manage Flavours →",
                          onClick: () => {
                            setExtrasOpen(false);
                            onNavigate("flavours");
                          },
                        }}
                      />
                    </div>
                  </div>

                  {/* Vibe Modifiers */}
                  <div className="space-y-1">
                    <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#554635]">
                      Vibe
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: "", label: "Classic" },
                          { id: "monkey", label: "Monkey Terms" },
                          { id: "eli5", label: "ELI5" },
                          { id: "coder", label: "Sleepy Coder" },
                          { id: "villain", label: "Villain" },
                        ] as const
                      ).map((v) => {
                        const active = vibeModifier === v.id;
                        return (
                          <button
                            key={v.id || "classic"}
                            type="button"
                            onClick={() => {
                              triggerHaptic(8);
                              setVibeModifier(v.id);
                            }}
                            className="min-h-[36px] px-2.5 py-1 rounded text-xs font-extrabold whitespace-nowrap cursor-pointer border-2"
                            style={{
                              backgroundColor: active ? "#F5CE42" : "#FFFBF2",
                              color: "#242321",
                              borderColor: active ? "#242321" : "#856B4F",
                            }}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tone & Mad-Libs toggle */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setRoastTone((prev) =>
                          prev === "neutral" ? "hypeman" : prev === "hypeman" ? "roast" : "neutral"
                        )
                      }
                      className="min-h-[36px] px-3 py-1 rounded text-xs font-extrabold whitespace-nowrap cursor-pointer border-2"
                      style={{
                        backgroundColor: roastTone === "neutral" ? "#FFFBF2" : "#FFF3B0",
                        color: "#242321",
                        borderColor: roastTone === "neutral" ? "#856B4F" : "#242321",
                      }}
                    >
                      {roastTone === "hypeman"
                        ? "🎉 Hypeman"
                        : roastTone === "roast"
                          ? "🔥 Gentle Roast"
                          : "Tone: Chill"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMadLibsOpen((o) => !o)}
                      className="min-h-[36px] px-3 py-1 rounded text-xs font-extrabold whitespace-nowrap cursor-pointer border-2"
                      style={{
                        backgroundColor: madLibsOpen ? "#242321" : "#FFFBF2",
                        color: madLibsOpen ? "#F5CE42" : "#242321",
                        borderColor: "#242321",
                      }}
                    >
                      {madLibsOpen ? "Hide Mad-Libs" : "Mad-Libs"}
                    </button>
                  </div>

                  {madLibsOpen && (
                    <div
                      className="p-2.5 rounded border-2 flex flex-wrap items-center gap-2 text-xs bb-panel-enter"
                      style={{
                        backgroundColor: "#FFFBF2",
                        color: "#242321",
                        borderColor: "#242321",
                      }}
                    >
                      <span className="font-bold">Explain</span>
                      <input
                        type="text"
                        value={madTopic}
                        onChange={(e) => setMadTopic(e.target.value)}
                        placeholder="topic (e.g. gravity)"
                        className="px-2.5 py-1.5 text-base sm:text-xs rounded border border-[#242321] bg-[#F4EBDD] w-36"
                      />
                      <span className="font-bold">like a</span>
                      <input
                        type="text"
                        value={madRole}
                        onChange={(e) => setMadRole(e.target.value)}
                        placeholder="persona (e.g. pirate)"
                        className="px-2.5 py-1.5 text-base sm:text-xs rounded border border-[#242321] bg-[#F4EBDD] w-36"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const t = madTopic.trim() || "Wi-Fi";
                          const r = madRole.trim() || "dramatic sports commentator";
                          setInput(`Explain ${t} like a ${r} in 5 punchy bullets.`);
                          setMadLibsOpen(false);
                          setExtrasOpen(false);
                          emitComboAction("Mad-Lib!");
                          textareaRef.current?.focus();
                        }}
                        className="min-h-[38px] px-3 py-1 rounded text-xs font-extrabold cursor-pointer border-2 border-[#242321] bg-[#F5CE42]"
                      >
                        Fill Prompt
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Slim Compact Control Chip Row: Mode, Model, Extras */}
              <div className="mb-2 flex items-center gap-1.5 bb-top-tab-strip pt-0.5 pb-1 pl-0.5 pr-1 max-w-full min-w-0">
                <ZinePicker
                  value={settings.reasoningMode}
                  options={modePickerOptions}
                  onChange={(val) => onUpdateSettings({ reasoningMode: val as ReasoningMode })}
                  title="Response Speed & Mode"
                  ariaLabel="Select reasoning mode"
                  triggerLabel={currentModeLabel}
                  triggerIcon={<Zap size={13} aria-hidden="true" />}
                  triggerHighlight={settings.reasoningMode === "fast"}
                  triggerMaxWidthClass="max-w-[120px]"
                />

                <ZinePicker
                  value={currentModelObj.id}
                  options={modelPickerOptions}
                  onChange={(val) => onUpdateSettings({ selectedModel: val })}
                  title="Choose Gemini Model"
                  ariaLabel="Select Gemini model"
                  triggerLabel={shortModelLabel}
                  triggerMaxWidthClass="max-w-[140px]"
                />

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setExtrasOpen((prev) => !prev);
                  }}
                  aria-expanded={extrasOpen}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.97]"
                  style={
                    extrasOpen || activeExtrasCount > 0
                      ? {
                          backgroundColor: extrasOpen ? "#242321" : "#FFF3B0",
                          color: extrasOpen ? "#F5CE42" : "#242321",
                          border: "2px solid #242321",
                          boxShadow: "2px 2px 0 #242321",
                        }
                      : {
                          backgroundColor: "#FFFBF2",
                          color: "#242321",
                          border: "1.5px solid #856B4F",
                        }
                  }
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  <span>Extras</span>
                  {activeExtrasCount > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-full font-mono-code text-[10px] font-black leading-none"
                      style={{
                        backgroundColor: extrasOpen ? "#F5CE42" : "#242321",
                        color: extrasOpen ? "#242321" : "#F5CE42",
                      }}
                    >
                      {activeExtrasCount}
                    </span>
                  )}
                </button>

                {input.length >= 6 && input === input.toUpperCase() && /[A-Z]/.test(input) && (
                  <span className="inline-flex items-center gap-1 font-mono-code text-[10px] font-black px-2 py-1 rounded-sm bg-[#FCE8E3] text-[#9B2C16] whitespace-nowrap shrink-0 border border-[#C84B2A]">
                    <ThinkingSticker size={22} tilt="right" />
                    <span>SCREAMING</span>
                  </span>
                )}

                {input.length > messageLimit * 0.8 && (
                  <span
                    className="text-[11px] font-mono-code tabular-nums whitespace-nowrap shrink-0 px-1"
                    style={{ color: "var(--bb-gold)" }}
                  >
                    {input.length.toLocaleString()} / {messageLimit.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Main Compact Typing Row: Auto-growing 16px textarea + Send/Stop right beside it */}
              <div className="flex items-end gap-2 min-w-0">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  maxLength={messageLimit}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => {
                    if (typeof window !== "undefined" && window.innerWidth < 768) {
                      window.setTimeout(() => {
                        const sc = scrollContainerRef.current;
                        if (sc && isNearBottomRef.current) {
                          const reduced =
                            settings.motion === "reduced" || settings.motion === "off";
                          sc.scrollTo({
                            top: sc.scrollHeight,
                            behavior: reduced ? "auto" : "smooth",
                          });
                        }
                      }, 180);
                    }
                  }}
                  placeholder={
                    isActiveMember && attachedSnippet
                      ? `Ask about @${attachedSnippet.authorUsername}'s Snippet...`
                      : "Ask BananaBot anything..."
                  }
                  aria-label="Message Bananabot"
                  className="flex-1 min-w-0 resize-none bg-transparent border-0 outline-none text-base leading-snug px-2 py-2.5 max-h-[116px] sm:max-h-[200px] bb-scroll"
                  style={{ color: "var(--bb-ink)" }}
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    aria-label="Stop generation"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer active:scale-[0.97] shrink-0"
                    style={{
                      backgroundColor: "var(--bb-danger)",
                      color: "#fff",
                      border: "2px solid #242321",
                    }}
                  >
                    <ThinkingSticker size={22} bob className="bb-sticker-on-dark hidden sm:inline-block" />
                    <Square size={12} fill="currentColor" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-transform hover:-translate-y-0.5 active:translate-y-0 shrink-0"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "2px solid #242321",
                      boxShadow: "2px 2px 0 #242321",
                    }}
                  >
                    <span className="hidden sm:inline">Send</span>
                    <ArrowUp size={16} strokeWidth={2.8} aria-hidden="true" />
                  </button>
                )}
              </div>
            </form>

            {!keyboardOpen && (
              <p
                className="mt-1.5 pb-[env(safe-area-inset-bottom)] text-center text-[11px]"
                style={{ color: "var(--bb-ink-subtle)" }}
              >
                <span className="hidden sm:inline mr-2">
                  {settings.enterToSend ? "Enter to send ·" : "Ctrl/Cmd+Enter to send ·"}
                </span>
                AI can make mistakes. Double-check important answers.
              </p>
            )}
          </div>
        </div>
      </div>

      <ExportChatModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        payload={{
          title: activeTitle,
          messages,
          activeFlavourName: activeFlavour?.name,
          activeMode: settings.reasoningMode,
        }}
      />
      <DeleteChatModal
        open={Boolean(deleteModalSession)}
        chatTitle={deleteModalSession?.title || ""}
        deleting={Boolean(deletingSessionId)}
        onCancel={() => {
          if (!deletingSessionId) setDeleteModalSession(null);
        }}
        onConfirm={async () => {
          if (deleteModalSession) {
            await handleDeleteSession(deleteModalSession.id);
          }
        }}
      />

      {/* Lightweight Quick-Switch Pages Escape Drawer (Mobile) / Popover (Desktop) */}
      {pagesMenuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Jump to any BananaBot page"
            onClick={() => {
              playSfx("drawer_chime");
              setPagesMenuOpen(false);
            }}
            className="fixed inset-0 z-[75] flex items-end sm:items-start justify-center sm:justify-start p-0 sm:p-4 sm:pt-[calc(4rem+env(safe-area-inset-top))] bg-black/55 sm:bg-black/35 bb-backdrop-enter"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-sm max-h-[82dvh] overflow-y-auto overscroll-contain rounded-t-xl sm:rounded-md px-4 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 space-y-3 bb-modal-enter shadow-[0_-6px_0_#F5CE42] sm:shadow-[5px_5px_0_#F5CE42]"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "3px solid #242321",
              }}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[#242321]">
                <div className="flex items-center gap-2 min-w-0">
                  <BananaMark size={22} />
                  <span
                    className="px-2 py-0.5 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-widest -rotate-1"
                    style={{ backgroundColor: "#F5CE42", border: "1.5px solid #242321" }}
                  >
                    Jump to Page
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSfx("drawer_chime");
                    setPagesMenuOpen(false);
                  }}
                  aria-label="Close pages menu"
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded border-2 border-[#242321] bg-[#F4EBDD] cursor-pointer active:scale-[0.97] shrink-0"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "home", label: "Home", Icon: Home },
                    { id: "deck", label: "Zine Deck", Icon: Layers },
                    { id: "chat", label: "Chat", Icon: MessageSquare },
                    { id: "snippets", label: "Snippets", Icon: Newspaper },
                    { id: "memes", label: "Memes", Icon: Laugh },
                    { id: "scrapbook", label: "Scrapbook", Icon: BookOpen },
                    { id: "brain", label: "Brain", Icon: Database },
                    { id: "explore", label: "Explore", Icon: Compass },
                    { id: "do-not-click", label: "Don't Click", Icon: Bomb },
                    { id: "profile", label: "My Profile", Icon: User },
                    { id: "about", label: "About", Icon: Info },
                    { id: "settings", label: "Settings", Icon: Settings },
                  ] as Array<{
                    id: PageId;
                    label: string;
                    Icon: React.ComponentType<{ size?: number; className?: string }>;
                  }>
                ).map(({ id, label, Icon }) => {
                  const isCurrent = id === "chat";
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-current={isCurrent ? "page" : undefined}
                      onClick={() => {
                        triggerHaptic(8);
                        setPagesMenuOpen(false);
                        if (!isCurrent) {
                          onNavigate(id);
                        }
                      }}
                      className="flex items-center justify-between gap-2 min-h-[48px] sm:min-h-[44px] px-3 py-2 rounded border-2 border-[#242321] text-left text-sm font-extrabold cursor-pointer transition-transform active:scale-[0.97]"
                      style={{
                        backgroundColor: isCurrent ? "#F5CE42" : "#F4EBDD",
                        color: "#242321",
                        boxShadow: isCurrent ? "2px 2px 0 #242321" : "none",
                      }}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Icon size={16} className="shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {isCurrent && (
                        <span className="font-mono-code text-[9px] font-black uppercase px-1 py-0.5 rounded bg-[#242321] text-[#F5CE42] shrink-0">
                          Now
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setPagesMenuOpen(false);
                  onNavigate("home");
                }}
                className="w-full min-h-[46px] px-4 rounded border-2 border-[#242321] flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wider cursor-pointer active:scale-[0.97]"
                style={{
                  backgroundColor: "#FFF3B0",
                  color: "#242321",
                  boxShadow: "2px 2px 0 #242321",
                }}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Leave Chat &amp; Go Home</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

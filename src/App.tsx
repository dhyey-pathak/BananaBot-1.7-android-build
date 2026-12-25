import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SiteHeader } from "./components/SiteHeader";
import { SiteFooter } from "./components/SiteFooter";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { HomePage } from "./components/HomePage";
import { ExplorePage } from "./components/ExplorePage";
import { BrainPage } from "./components/BrainPage";
import { AboutPage } from "./components/AboutPage";
import { ChatWorkspace } from "./components/ChatWorkspace";
import { BananaMark } from "./components/BananaArt";
import { INTRO_SEEN_STORAGE_KEY, WelcomeIntroOverlay } from "./components/WelcomeIntroOverlay";
import {
  CURSOR_TRAIL_ENABLED_KEY,
  CURSOR_TRAIL_STYLE_KEY,
  CursorParticleTrail,
  loadCursorTrailEnabled,
  loadCursorTrailStyle,
  type CursorTrailStyle,
} from "./components/CursorParticleTrail";
import { IdleWakeUpBanner } from "./components/IdleWakeUpBanner";
import { SurprisePopQuiz } from "./components/SurprisePopQuiz";
import { ComboAndPeekDoodles } from "./components/ComboAndPeekDoodles";
import { GlobalZineExtras } from "./components/GlobalZineExtras";
import { FakeDiagnosticsModal } from "./components/FakeDiagnosticsModal";
import { RageClickEasterEgg } from "./components/RageClickEasterEgg";
import { ThinkingSticker } from "./components/ThinkingSticker";
import { installGlobalSfxListeners, playSfx, stopAllSfx } from "./utils/sfxEngine";
import {
  emitComboAction,
  loadLivelinessPrefs,
  saveLivelinessPref,
  unlockZineBadge,
  type LivelinessPrefs,
} from "./lib/livelinessPrefs";
import { triggerHaptic } from "./lib/zineMood";
import { AuthProvider, useAuth } from "./components/AuthContext";
import { getSnippetAuthorDisplay } from "./lib/housePersonas";
import { deleteAllSessions, fetchHealth, fetchSessions } from "./lib/api";
import {
  deleteSessionFromFirestore,
  listUserSessionsFromFirestore,
} from "./lib/firestoreStore";
import { hasActiveSnippetAccess } from "./lib/profileStore";
import {
  BUILTIN_FLAVOURS,
  DEFAULT_SETTINGS,
  type ActiveFlavourInput,
  type HealthResponse,
  type PageId,
  type SessionSummary,
  type SnippetContextInput,
  type SnippetDoc,
  type UserSettings,
} from "./types";

const SnippetsPage = lazy(() =>
  import("./components/SnippetsPage").then((m) => ({ default: m.SnippetsPage }))
);
const MemesPage = lazy(() =>
  import("./components/MemesPage").then((m) => ({ default: m.MemesPage }))
);
const ScrapbookPage = lazy(() =>
  import("./components/ScrapbookPage").then((m) => ({ default: m.ScrapbookPage }))
);
const FlavoursPage = lazy(() =>
  import("./components/FlavoursPage").then((m) => ({ default: m.FlavoursPage }))
);
const MyProfilePage = lazy(() =>
  import("./components/MyProfilePage").then((m) => ({ default: m.MyProfilePage }))
);
const PublicProfilePage = lazy(() =>
  import("./components/PublicProfilePage").then((m) => ({ default: m.PublicProfilePage }))
);
const ZineDeckPage = lazy(() =>
  import("./components/ZineDeckPage").then((m) => ({ default: m.ZineDeckPage }))
);
const SettingsPage = lazy(() =>
  import("./components/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const DoNotClickPage = lazy(() =>
  import("./components/DoNotClickPage").then((m) => ({ default: m.DoNotClickPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-3xl mx-auto px-5 py-16 flex flex-col items-center justify-center gap-3"
    >
      <div
        className="px-5 py-3.5 rounded-sm flex items-center gap-3 stamp-shadow"
        style={{
          backgroundColor: "#F4EBDD",
          color: "#242321",
          border: "2px solid #242321",
          boxShadow: "4px 4px 0 #F5CE42",
        }}
      >
        <BananaMark size={24} className="animate-banana-load shrink-0" />
        <span className="font-mono-code text-xs font-bold uppercase tracking-widest">
          Loading page...
        </span>
      </div>
    </div>
  );
}

const SETTINGS_KEY = "bananabot5_settings";
const FAST_LITE_MIGRATION_KEY = "bb_default_flashlite_v1";
const ACTIVE_SESSION_KEY = "bananabot5_active_session";

function loadInitialSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(FAST_LITE_MIGRATION_KEY, "1");
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const merged: UserSettings = {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
    if (!localStorage.getItem(FAST_LITE_MIGRATION_KEY)) {
      localStorage.setItem(FAST_LITE_MIGRATION_KEY, "1");
      const next: UserSettings = {
        ...merged,
        selectedModel: "gemini-3.5-flash-lite",
        reasoningMode: "fast",
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function parseRouteFromHash(): { page: PageId; username: string; snippetId: string } {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  const lower = raw.toLowerCase();
  if (lower.startsWith("u/")) {
    const uname = raw.slice(2).split(/[/?#]/)[0]?.toLowerCase() || "";
    if (uname) return { page: "public-profile", username: uname, snippetId: "" };
  }
  if (lower.startsWith("s/")) {
    const rawId = decodeURIComponent(raw.slice(2).split(/[/?#]/)[0] || "").trim();
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(rawId)) {
      return { page: "snippets", username: "", snippetId: rawId };
    }
  }
  if (lower === "snippets/memes" || lower === "memes") {
    return { page: "memes", username: "", snippetId: "" };
  }
  if (lower === "do-not-click" || lower === "dont-click") {
    return { page: "do-not-click", username: "", snippetId: "" };
  }
  if (
    lower === "deck" ||
    lower === "chat" ||
    lower === "brain" ||
    lower === "explore" ||
    lower === "snippets" ||
    lower === "scrapbook" ||
    lower === "flavours" ||
    lower === "about" ||
    lower === "settings" ||
    lower === "profile"
  ) {
    return { page: lower, username: "", snippetId: "" };
  }
  return { page: "home", username: "", snippetId: "" };
}

const ROUTE_ORDER: PageId[] = [
  "home",
  "deck",
  "chat",
  "snippets",
  "memes",
  "scrapbook",
  "flavours",
  "brain",
  "explore",
  "do-not-click",
  "profile",
  "public-profile",
  "about",
  "settings",
];

function getRouteOrderIndex(key: string): number {
  const base = key.startsWith("u:") ? "public-profile" : key;
  const idx = ROUTE_ORDER.indexOf(base as PageId);
  return idx === -1 ? 0 : idx;
}

function BananabotApp() {
  const { user, authReady, signingIn, privateAccount, publicProfile, isAdmin, migrationNotice, clearMigrationNotice } = useAuth();
  const isActiveMember = hasActiveSnippetAccess({
    user,
    privateAccount,
    publicProfile,
    isAdmin,
  });
  const [page, setPage] = useState<PageId>(() => parseRouteFromHash().page);
  const [profileUsername, setProfileUsername] = useState<string>(
    () => parseRouteFromHash().username
  );
  const [focusedSnippetId, setFocusedSnippetId] = useState<string>(
    () => parseRouteFromHash().snippetId
  );
  const [settings, setSettings] = useState<UserSettings>(loadInitialSettings);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_SESSION_KEY) || null;
    } catch {
      return null;
    }
  });
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [attachedSnippet, setAttachedSnippet] = useState<SnippetContextInput | null>(null);
  const [activeFlavour, setActiveFlavour] = useState<ActiveFlavourInput>(() => ({
    id: BUILTIN_FLAVOURS[0].id,
    name: BUILTIN_FLAVOURS[0].name,
    instructions: BUILTIN_FLAVOURS[0].instructions,
  }));
  const [introOpen, setIntroOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(INTRO_SEEN_STORAGE_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const [cursorTrailEnabled, setCursorTrailEnabled] = useState<boolean>(loadCursorTrailEnabled);
  const [cursorTrailStyle, setCursorTrailStyle] = useState<CursorTrailStyle>(loadCursorTrailStyle);
  const [livelinessPrefs, setLivelinessPrefs] = useState<LivelinessPrefs>(loadLivelinessPrefs);

  const handleUpdateCursorTrail = useCallback(
    (next: { enabled?: boolean; style?: CursorTrailStyle }) => {
      if (typeof next.enabled === "boolean") {
        setCursorTrailEnabled(next.enabled);
        try {
          localStorage.setItem(CURSOR_TRAIL_ENABLED_KEY, next.enabled ? "1" : "0");
        } catch {
          // ignore storage quota errors
        }
      }
      if (next.style) {
        setCursorTrailStyle(next.style);
        try {
          localStorage.setItem(CURSOR_TRAIL_STYLE_KEY, next.style);
        } catch {
          // ignore storage quota errors
        }
      }
    },
    []
  );

  const handleUpdateLiveliness = useCallback(
    <K extends keyof LivelinessPrefs>(key: K, value: LivelinessPrefs[K]) => {
      setLivelinessPrefs((prev) => ({ ...prev, [key]: value }));
      saveLivelinessPref(key, value);
      if (key === "soundEffectsEnabled") {
        if (value) {
          playSfx("toggle_on", { bypassPref: true, ignoreCooldown: true });
        } else {
          stopAllSfx();
          playSfx("toggle_off", { bypassPref: true, ignoreCooldown: true });
        }
      }
    },
    []
  );

  // Sync Paper & Ink Mood and Inspect the Paper X-Ray attributes onto <html>
  useEffect(() => {
    const html = document.documentElement;
    if (livelinessPrefs.paperMood === "classic") {
      html.removeAttribute("data-paper-mood");
    } else {
      html.setAttribute("data-paper-mood", livelinessPrefs.paperMood);
    }
    if (livelinessPrefs.xrayMode) {
      html.setAttribute("data-xray", "on");
    } else {
      html.removeAttribute("data-xray");
    }
  }, [livelinessPrefs.paperMood, livelinessPrefs.xrayMode]);

  // Never block an active Google sign-in popup with the welcome intro
  useEffect(() => {
    if (signingIn && introOpen) {
      setIntroOpen(false);
    }
  }, [signingIn, introOpen]);

  const handleDismissIntro = useCallback(() => {
    const wasOnHome = page === "home";
    const isReplaying = (() => {
      try {
        return localStorage.getItem(INTRO_SEEN_STORAGE_KEY) === "1";
      } catch {
        return false;
      }
    })();
    setIntroOpen(false);
    try {
      localStorage.setItem(INTRO_SEEN_STORAGE_KEY, "1");
    } catch {
      // ignore storage quota errors
    }
    if (!isReplaying && wasOnHome && !signingIn) {
      setPage("deck");
      if (window.location.hash !== "#/deck") {
        window.location.hash = "#/deck";
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [page, signingIn]);

  const handleReplayIntro = useCallback(() => {
    setIntroOpen(true);
  }, []);

  // Clear any attached Snippet immediately if the user signs out or loses active member status
  useEffect(() => {
    if (!isActiveMember && attachedSnippet) {
      setAttachedSnippet(null);
    }
  }, [isActiveMember, attachedSnippet]);

  // Reset any custom/private Flavour back to Classic preset immediately on sign-out
  useEffect(() => {
    if (authReady && !user && !activeFlavour.id.startsWith("builtin-")) {
      setActiveFlavour({
        id: BUILTIN_FLAVOURS[0].id,
        name: BUILTIN_FLAVOURS[0].name,
        instructions: BUILTIN_FLAVOURS[0].instructions,
      });
    }
  }, [authReady, user, activeFlavour.id]);

  // Apply theme, grain, and motion attributes cleanly onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.grain = settings.showGrain ? "on" : "off";
    root.dataset.motion = settings.motion;
    if (settings.theme === "charcoal") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  // Persist activeSessionId
  useEffect(() => {
    try {
      if (activeSessionId) localStorage.setItem(ACTIVE_SESSION_KEY, activeSessionId);
      else localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch {
      // ignore
    }
  }, [activeSessionId]);

  // Keep browser tab title locked to BananaBot 1.7 on load and across all pages
  useEffect(() => {
    document.title = "BananaBot 1.7";
  }, [page]);

  // Sync URL hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteFromHash();
      setPage(next.page);
      setProfileUsername(next.username);
      setFocusedSnippetId(next.snippetId);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Load server health once at startup
  useEffect(() => {
    fetchHealth()
      .then((data) => {
        setHealth(data);
        setSettings((prev) => {
          const valid = data.availableModels.some((m) => m.id === prev.selectedModel);
          if (valid) return prev;
          return {
            ...prev,
            selectedModel: data.defaultModel || data.availableModels[0]?.id || "gemini-3.5-flash-lite",
          };
        });
      })
      .catch(() => {
        // leave health null so UI degrades honestly
      });
  }, []);

  // Load conversations from Firestore when signed in, or isolated guest store when browsing as guest
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    const loader = user
      ? listUserSessionsFromFirestore(user.uid).catch(() => fetchSessions())
      : fetchSessions();
    loader
      .then((list) => {
        if (cancelled) return;
        setSessions(list);
        setActiveSessionId((prev) =>
          prev && list.some((s) => s.id === prev) ? prev : null
        );
      })
      .catch(() => {
        // ignore transient startup failure
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const navigate = useCallback((next: PageId) => {
    setPage(next);
    setFocusedSnippetId("");
    if (next !== "public-profile") {
      setProfileUsername("");
      const targetHash =
        next === "home" ? "#/" : next === "memes" ? "#/snippets/memes" : `#/${next}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    if (next !== "chat") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  const clearFocusedSnippet = useCallback(() => {
    setFocusedSnippetId("");
    if (window.location.hash !== "#/snippets") {
      window.location.hash = "#/snippets";
    }
  }, []);

  const viewPublicProfile = useCallback((uname: string) => {
    const clean = uname.trim().toLowerCase();
    if (!clean) return;
    setProfileUsername(clean);
    setPage("public-profile");
    const targetHash = `#/u/${encodeURIComponent(clean)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleStartChat = useCallback(() => {
    navigate("chat");
  }, [navigate]);

  const handleLaunchPrompt = useCallback(
    (prompt: string) => {
      setActiveSessionId(null);
      setAttachedSnippet(null);
      setPendingPrompt(prompt);
      navigate("chat");
    },
    [navigate]
  );

  const handleAskAboutSnippet = useCallback(
    (snippet: SnippetDoc) => {
      if (!isActiveMember || snippet.visibility !== "active") return;
      const author = getSnippetAuthorDisplay(snippet);
      setAttachedSnippet({
        id: snippet.id,
        authorUsername: author.handle,
        authorDisplayName: author.displayName,
        topic: snippet.topic,
        content: snippet.content.slice(0, 280),
        createdAt: snippet.createdAt,
      });
      navigate("chat");
    },
    [isActiveMember, navigate]
  );

  const handleUpdateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleDeleteAllSessions = useCallback(async () => {
    if (user) {
      for (const s of sessions) {
        await deleteSessionFromFirestore(user.uid, s.id).catch(() => undefined);
      }
    }
    await deleteAllSessions();
    setSessions([]);
    setActiveSessionId(null);
  }, [user, sessions]);

  const routeKey = page === "public-profile" ? `u:${profileUsername}` : page;
  const [routeTransition, setRouteTransition] = useState<{
    key: string;
    dir: "none" | "next" | "prev";
  }>({ key: routeKey, dir: "none" });

  if (routeTransition.key !== routeKey) {
    const prevIdx = getRouteOrderIndex(routeTransition.key);
    const nextIdx = getRouteOrderIndex(routeKey);
    setRouteTransition({
      key: routeKey,
      dir: nextIdx >= prevIdx ? "next" : "prev",
    });
  }

  const swipeEnabled = livelinessPrefs.swooshEnabled && settings.motion === "full";

  useEffect(() => {
    return installGlobalSfxListeners();
  }, []);

  useEffect(() => {
    if (routeTransition.dir === "none" || !swipeEnabled) return;
    playSfx("route_swipe");
  }, [routeTransition.key, routeTransition.dir, swipeEnabled]);
  const swipeClass =
    !swipeEnabled || routeTransition.dir === "none"
      ? ""
      : routeTransition.dir === "next"
        ? "bb-route-swipe-next"
        : "bb-route-swipe-prev";

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      {/* Subtle vintage paper grain film overlay */}
      <div className="paper-grain-overlay" aria-hidden="true" />
      {migrationNotice && (
        <div
          className="px-4 py-2 text-xs font-semibold flex items-center justify-center gap-3 border-b"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "var(--bb-accent-ink)",
            borderColor: "#242321",
          }}
        >
          <span>{migrationNotice}</span>
          <button
            type="button"
            onClick={clearMigrationNotice}
            className="underline cursor-pointer font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {page === "chat" ? (
        <div className={`flex-1 min-w-0 overflow-x-clip ${swipeClass}`} key="chat-route">
          <ChatWorkspace
            health={health}
            settings={settings}
            sessions={sessions}
            activeSessionId={activeSessionId}
            pendingPrompt={pendingPrompt}
            attachedSnippet={isActiveMember ? attachedSnippet : null}
            activeFlavour={activeFlavour}
            onSelectFlavour={setActiveFlavour}
            onClearPendingPrompt={() => setPendingPrompt(null)}
            onClearAttachedSnippet={() => setAttachedSnippet(null)}
            onSessionsChange={setSessions}
            onSelectSession={setActiveSessionId}
            onUpdateSettings={handleUpdateSettings}
            onNavigate={navigate}
          />
        </div>
      ) : (
        <>
          <SiteHeader
            activePage={page === "memes" ? "snippets" : page}
            currentPage={page}
            onNavigate={navigate}
            onStartChat={handleStartChat}
          />
          <div
            className={`flex-1 min-w-0 max-w-full relative overflow-x-clip flex flex-col ${swipeClass}`}
            key={page === "public-profile" ? `u-${profileUsername}` : page}
          >
            <div className="flex-1 min-w-0 relative z-10">
            {page === "home" && (
              <HomePage
                onStartChat={handleStartChat}
                onLaunchPrompt={handleLaunchPrompt}
                onNavigate={navigate}
              />
            )}
            {page === "explore" && (
              <ExplorePage onLaunchPrompt={handleLaunchPrompt} />
            )}
            {page === "brain" && (
              <BrainPage onLaunchPrompt={handleLaunchPrompt} />
            )}
            {page === "about" && (
              <AboutPage health={health} onStartChat={handleStartChat} />
            )}
            <Suspense fallback={<RouteLoadingFallback />}>
              {page === "deck" && (
                <ZineDeckPage
                  motionMode={settings.motion}
                  typingSpeed={livelinessPrefs.deckTypingSpeed}
                  onLaunchPrompt={handleLaunchPrompt}
                  onNavigate={navigate}
                />
              )}
              {page === "snippets" && (
                <SnippetsPage
                  focusedSnippetId={focusedSnippetId || undefined}
                  onClearFocusedSnippet={clearFocusedSnippet}
                  onNavigate={navigate}
                  onViewPublicProfile={viewPublicProfile}
                  onAskAboutSnippet={isActiveMember ? handleAskAboutSnippet : undefined}
                />
              )}
              {page === "memes" && (
                <MemesPage
                  onNavigate={navigate}
                  onViewPublicProfile={viewPublicProfile}
                  onAskAboutSnippet={isActiveMember ? handleAskAboutSnippet : undefined}
                />
              )}
              {page === "scrapbook" && (
                <ScrapbookPage onNavigate={navigate} />
              )}
              {page === "flavours" && (
                <FlavoursPage
                  activeFlavourId={activeFlavour.id}
                  onSelectFlavour={setActiveFlavour}
                  onNavigate={navigate}
                />
              )}
              {page === "profile" && (
                <MyProfilePage
                  onNavigate={navigate}
                  onViewPublicProfile={viewPublicProfile}
                />
              )}
              {page === "public-profile" && (
                <PublicProfilePage
                  username={profileUsername}
                  onNavigate={navigate}
                  onViewPublicProfile={viewPublicProfile}
                  onAskAboutSnippet={isActiveMember ? handleAskAboutSnippet : undefined}
                />
              )}
              {page === "do-not-click" && (
                <DoNotClickPage
                  motionMode={settings.motion}
                  onNavigate={navigate}
                />
              )}
              {page === "settings" && (
                <SettingsPage
                  settings={settings}
                  health={health}
                  sessionCount={sessions.length}
                  cursorTrailEnabled={cursorTrailEnabled}
                  cursorTrailStyle={cursorTrailStyle}
                  livelinessPrefs={livelinessPrefs}
                  onUpdateCursorTrail={handleUpdateCursorTrail}
                  onUpdateLiveliness={handleUpdateLiveliness}
                  onUpdateSettings={handleUpdateSettings}
                  onDeleteAllSessions={handleDeleteAllSessions}
                  onReplayIntro={handleReplayIntro}
                />
              )}
            </Suspense>
            </div>
            {page !== "home" && page !== "do-not-click" && (
              <div className="w-full py-4 flex items-center justify-center relative z-10">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    emitComboAction("🤔!");
                    unlockZineBadge("suspiciously_thoughtful");
                  }}
                  aria-label="Tap the thinking face sticker"
                  className="inline-flex items-center justify-center p-1 rounded-full cursor-pointer transition-transform hover:scale-110 hover:rotate-6 active:scale-95"
                  style={{ backgroundColor: "transparent" }}
                >
                  <ThinkingSticker
                    size={32}
                    tilt="left"
                    className="bb-sticker-on-dark"
                  />
                </button>
              </div>
            )}
          </div>
          <SiteFooter onNavigate={navigate} />
          <MobileBottomNav activePage={page} onNavigate={navigate} />
        </>
      )}

      <ComboAndPeekDoodles />
      <IdleWakeUpBanner
        enabled={livelinessPrefs.idleWakeUpEnabled}
        introOpen={introOpen}
        onLaunchRandomPrompt={handleLaunchPrompt}
      />
      <SurprisePopQuiz
        enabled={livelinessPrefs.popQuizEnabled}
        routeKey={routeKey}
        introOpen={introOpen}
      />
      <CursorParticleTrail
        enabled={cursorTrailEnabled}
        style={cursorTrailStyle}
        motionMode={settings.motion}
      />
      <GlobalZineExtras
        prefs={livelinessPrefs}
        introOpen={introOpen}
        onLaunchPrompt={handleLaunchPrompt}
      />
      <FakeDiagnosticsModal />
      <RageClickEasterEgg introOpen={introOpen} />
      <WelcomeIntroOverlay open={introOpen} onDismiss={handleDismissIntro} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BananabotApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}

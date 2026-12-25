import React, { useEffect, useState } from "react";
import { Check, Download, LogIn, LogOut, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import type {
  DensityMode,
  FontSizeMode,
  HealthResponse,
  MotionMode,
  ReasoningMode,
  ThemeId,
  UserSettings,
} from "../types";
import { DEFAULT_SETTINGS } from "../types";
import { exportChatsJson } from "../lib/api";
import { useAuth } from "./AuthContext";
import { MemberAvatar } from "./BananaAvatars";
import { HousePersonasManager } from "./HousePersonasManager";
import type { CursorTrailStyle } from "./CursorParticleTrail";
import type {
  DeckTypingSpeed,
  LivelinessPrefs,
  PaperMoodPreset,
} from "../lib/livelinessPrefs";

interface SettingsPageProps {
  settings: UserSettings;
  health: HealthResponse | null;
  sessionCount: number;
  cursorTrailEnabled: boolean;
  cursorTrailStyle: CursorTrailStyle;
  livelinessPrefs: LivelinessPrefs;
  onUpdateCursorTrail: (next: { enabled?: boolean; style?: CursorTrailStyle }) => void;
  onUpdateLiveliness: <K extends keyof LivelinessPrefs>(
    key: K,
    value: LivelinessPrefs[K]
  ) => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onDeleteAllSessions: () => Promise<void>;
  onReplayIntro?: () => void;
}

const THEMES: Array<{
  id: ThemeId;
  label: string;
  desc: string;
  swatches: [string, string, string];
}> = [
  {
    id: "charcoal",
    label: "Paper on charcoal",
    desc: "Warm charcoal desk with crisp cream paper sheets and banana yellow stamps.",
    swatches: ["#1c1b19", "#f4ebdd", "#f5ce42"],
  },
  {
    id: "newsprint",
    label: "Warm newsprint",
    desc: "Daylight archival cream background with dark charcoal ink.",
    swatches: ["#f4ebdd", "#242321", "#f5ce42"],
  },
  {
    id: "broadsheet",
    label: "Aged broadsheet",
    desc: "Vintage sepia-gold newspaper palette with rich espresso ink.",
    swatches: ["#e9dcc2", "#272119", "#c9a43a"],
  },
];

export function SettingsPage({
  settings,
  health,
  sessionCount,
  cursorTrailEnabled,
  cursorTrailStyle,
  livelinessPrefs,
  onUpdateCursorTrail,
  onUpdateLiveliness,
  onUpdateSettings,
  onDeleteAllSessions,
  onReplayIntro,
}: SettingsPageProps) {
  const {
    user,
    role,
    isAdmin,
    publicProfile,
    personalInstructions,
    signingIn,
    authError,
    signInWithGoogle,
    requestSignOut,
    updatePersonalInstructions,
  } = useAuth();
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState<string>("");
  const [personalDraft, setPersonalDraft] = useState(personalInstructions);
  const [savingPersonal, setSavingPersonal] = useState(false);

  useEffect(() => {
    setPersonalDraft(personalInstructions);
  }, [personalInstructions]);

  const models = health?.availableModels || [
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini Flash Lite",
      tagline: "Fast lightweight mode",
      description:
        "Low-latency answers suited for quick brainstorming, short edits, and rapid back-and-forth exchanges.",
      thinkingLevels: ["minimal", "low", "medium"],
      defaultThinking: "low",
    },
    {
      id: "gemini-helium",
      label: "Gemini Helium",
      tagline: "Primary reasoning model",
      description:
        "Balanced depth and speed for difficult questions, multi-step code, math, research, and long conversations.",
      thinkingLevels: ["minimal", "low", "medium", "high"],
      defaultThinking: "high",
    },
  ];

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2400);
  };

  const handleClearAll = async () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    setClearing(true);
    try {
      await onDeleteAllSessions();
      setConfirmClearAll(false);
      showNotice("All conversations deleted.");
    } catch {
      showNotice("Could not delete conversations.");
    } finally {
      setClearing(false);
    }
  };

  const handleResetPrefs = () => {
    onUpdateSettings({
      ...DEFAULT_SETTINGS,
      selectedModel: health?.defaultModel || DEFAULT_SETTINGS.selectedModel,
    });
    showNotice("Preferences restored to defaults.");
  };

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-6" style={{ borderColor: "var(--bb-border-strong)" }}>
        <div>
          <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
            Preferences
          </p>
          <h1 className="font-display text-4xl font-black tracking-tight" style={{ color: "var(--bb-ink)" }}>
            Settings
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--bb-ink-muted)" }}>
            Appearance options save locally in your browser; signed-in account preferences and personal instructions sync securely.
          </p>
        </div>

        {notice && (
          <div
            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded animate-rise"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
          >
            <Check size={14} />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* 0. Account & Personal Instructions */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            00. Account &amp; personal instructions
          </h2>
          {user && (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded font-mono-code"
              style={{
                backgroundColor: isAdmin ? "var(--bb-accent)" : "var(--bb-surface)",
                color: isAdmin ? "#242321" : "var(--bb-ink-muted)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              {isAdmin && <ShieldCheck size={13} />}
              <span>{isAdmin ? "Admin (server-verified)" : `Role: ${role}`}</span>
            </span>
          )}
        </div>

        <div
          className="p-5 rounded border space-y-4"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          {!user ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                  Using an isolated guest session
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                  Sign in with Google to save your chats across devices, keep your own personal chatbot instructions, and automatically carry over your current guest conversations.
                </p>
              </div>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer shrink-0 disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "#242321",
                  border: "1.5px solid #242321",
                }}
              >
                <LogIn size={15} />
                <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: "var(--bb-border)" }}>
                <div className="flex items-center gap-3 min-w-0">
                  <MemberAvatar
                    displayName={publicProfile?.displayName || user.displayName || user.email || "B"}
                    avatarType={publicProfile?.avatarType || (user.photoURL ? "google" : "banana")}
                    bananaAvatarId={publicProfile?.bananaAvatarId}
                    avatarDataUrl={publicProfile?.avatarDataUrl || user.photoURL || undefined}
                    size={42}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate" style={{ color: "var(--bb-ink)" }}>
                      {publicProfile?.displayName || user.displayName || user.email || "Signed-in account"}
                    </p>
                    <p className="font-mono-code text-xs truncate" style={{ color: "var(--bb-ink-subtle)" }}>
                      {publicProfile ? `@${publicProfile.username} · ` : ""}
                      {user.email || ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestSignOut}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded cursor-pointer shrink-0"
                  style={{
                    backgroundColor: "var(--bb-bg-alt)",
                    color: "var(--bb-ink)",
                    border: "1px solid var(--bb-border-strong)",
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="bb-personal-instructions"
                    className="text-xs font-bold uppercase tracking-wider font-mono-code"
                    style={{ color: "var(--bb-ink)" }}
                  >
                    My personal chatbot instructions
                  </label>
                  <span className="font-mono-code text-[11px] tabular-nums" style={{ color: "var(--bb-ink-subtle)" }}>
                    {personalDraft.length} / 6000
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                  Applies only to your own chats (tone, preferred examples, level of detail). Global safety rules and the shared Knowledge Base stay protected and admin-only.
                </p>
                <textarea
                  id="bb-personal-instructions"
                  value={personalDraft}
                  maxLength={6000}
                  onChange={(e) => setPersonalDraft(e.target.value)}
                  rows={4}
                  placeholder="Example: Explain things with simple analogies, keep code comments concise, and quiz me with one follow-up question."
                  className="w-full rounded p-3 text-sm leading-relaxed border focus:outline-none"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    color: "var(--bb-ink)",
                    borderColor: "var(--bb-border-strong)",
                  }}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingPersonal || personalDraft === personalInstructions}
                    onClick={async () => {
                      setSavingPersonal(true);
                      try {
                        await updatePersonalInstructions(personalDraft);
                        showNotice("Personal instructions saved.");
                      } catch (err) {
                        showNotice((err as Error)?.message || "Could not save personal instructions.");
                      } finally {
                        setSavingPersonal(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded cursor-pointer disabled:opacity-45"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Check size={14} />
                    <span>{savingPersonal ? "Saving..." : "Save personal instructions"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {authError && (
            <p
              className="text-xs font-medium px-3 py-2 rounded border"
              style={{
                backgroundColor: "var(--bb-danger-bg)",
                color: "var(--bb-danger)",
                borderColor: "var(--bb-danger)",
              }}
            >
              {authError}
            </p>
          )}
        </div>
        {isAdmin && user && (
          <HousePersonasManager isAdmin={isAdmin} adminUid={user.uid} />
        )}
      </section>

      {/* 1. Theme Selection */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
          01. Visual theme
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {THEMES.map((theme) => {
            const active = settings.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: theme.id })}
                className="text-left p-5 rounded-sm cursor-pointer transition-transform hover:-translate-y-0.5 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: active
                    ? "2px solid var(--bb-accent)"
                    : "1px solid var(--bb-border-strong)",
                }}
                aria-pressed={active}
              >
                <div className="flex items-center gap-2 mb-3">
                  {theme.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-6 h-6 rounded-sm border"
                      style={{ backgroundColor: hex, borderColor: "rgba(0,0,0,0.28)" }}
                    />
                  ))}
                  {active && (
                    <span className="ml-auto font-mono-code text-[11px] font-bold" style={{ color: "var(--bb-gold)" }}>
                      Active
                    </span>
                  )}
                </div>
                <p className="font-bold text-sm mb-1" style={{ color: "var(--bb-ink)" }}>
                  {theme.label}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                  {theme.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Model & Reasoning Mode */}
      <section className="space-y-5 pt-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            02. Model &amp; reasoning mode
          </h2>
          <p className="text-sm mt-1" style={{ color: "var(--bb-ink-muted)" }}>
            Only models enabled by the Bananabot server are listed here.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {models.map((m) => {
            const active = settings.selectedModel === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdateSettings({ selectedModel: m.id })}
                className="text-left p-5 rounded-sm cursor-pointer transition-colors"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: active
                    ? "2px solid var(--bb-accent)"
                    : "1px solid var(--bb-border-strong)",
                }}
                aria-pressed={active}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-sm" style={{ color: "var(--bb-ink)" }}>
                    {m.label}
                  </span>
                  {active && (
                    <span className="font-mono-code text-[11px] font-bold" style={{ color: "var(--bb-gold)" }}>
                      Selected
                    </span>
                  )}
                </div>
                <p className="font-mono-code text-[11px] mb-2" style={{ color: "var(--bb-ink-subtle)" }}>
                  {m.id} · thinking: {m.thinkingLevels.join(" / ")}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                  {m.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
            Default reasoning mode
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: "deep",
                  label: "Deep reasoning",
                  desc: "Highest thinking depth supported by the active model.",
                },
                {
                  id: "normal",
                  label: "Standard",
                  desc: "Balanced speed and depth for general conversations.",
                },
                {
                  id: "fast",
                  label: "Fast",
                  desc: "Minimal thinking for snappy replies and quick edits.",
                },
              ] as Array<{ id: ReasoningMode; label: string; desc: string }>
            ).map((opt) => {
              const active = settings.reasoningMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ reasoningMode: opt.id })}
                  className="text-left p-4 rounded-sm cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--bb-accent)" : "var(--bb-surface)",
                    color: active ? "#242321" : "var(--bb-ink)",
                    border: active ? "2px solid #242321" : "1px solid var(--bb-border)",
                  }}
                  aria-pressed={active}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p
                    className="text-xs mt-1 leading-relaxed"
                    style={{ color: active ? "#3a3222" : "var(--bb-ink-muted)" }}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Animation & Texture Preferences */}
      <section className="space-y-5 pt-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
          03. Animation &amp; paper texture
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
              Motion intensity
            </p>
            <div className="flex items-center gap-2">
              {(
                [
                  { id: "full", label: "Full" },
                  { id: "reduced", label: "Reduced" },
                  { id: "off", label: "Off" },
                ] as Array<{ id: MotionMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ motion: m.id })}
                  className="flex-1 py-2 text-xs font-bold rounded cursor-pointer"
                  style={{
                    backgroundColor: settings.motion === m.id ? "var(--bb-accent)" : "var(--bb-surface)",
                    color: settings.motion === m.id ? "#242321" : "var(--bb-ink-muted)",
                    border:
                      settings.motion === m.id
                        ? "1.5px solid #242321"
                        : "1px solid var(--bb-border)",
                  }}
                  aria-pressed={settings.motion === m.id}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 rounded-sm" style={{ backgroundColor: "var(--bb-surface)", border: "1px solid var(--bb-border)" }}>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                Paper grain overlay
              </p>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Subtle vintage print noise across the canvas.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showGrain}
              onClick={() => onUpdateSettings({ showGrain: !settings.showGrain })}
              className="px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer shrink-0"
              style={{
                backgroundColor: settings.showGrain ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                color: settings.showGrain ? "#242321" : "var(--bb-ink-muted)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              {settings.showGrain ? "On" : "Off"}
            </button>
          </div>
        </div>

        {/* Cursor Particle Trail Controls */}
        <div
          className="p-4 rounded-sm space-y-4"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "1px solid var(--bb-border-strong)",
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                Cursor particle trail
              </p>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Playful zine specks that follow your desktop cursor. Auto-pauses on touch &amp; reduced motion.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={cursorTrailEnabled}
              onClick={() => onUpdateCursorTrail({ enabled: !cursorTrailEnabled })}
              className="px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer shrink-0"
              style={{
                backgroundColor: cursorTrailEnabled ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                color: cursorTrailEnabled ? "#242321" : "var(--bb-ink-muted)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              {cursorTrailEnabled ? "On" : "Off"}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
              Trail style
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "vibgyor",
                    label: "VIBGYOR",
                    swatches: ["#8F00FF", "#0000FF", "#00FF00", "#FF7F00", "#FF0000"],
                  },
                  {
                    id: "black-yellow",
                    label: "Dual: Black + Yellow",
                    swatches: ["#242321", "#F5CE42"],
                  },
                  {
                    id: "cream-yellow",
                    label: "Dual: Cream + Yellow",
                    swatches: ["#FFFBF2", "#F5CE42"],
                  },
                ] as Array<{ id: CursorTrailStyle; label: string; swatches: string[] }>
              ).map((opt) => {
                const selected = cursorTrailStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!cursorTrailEnabled}
                    aria-pressed={selected}
                    onClick={() => onUpdateCursorTrail({ style: opt.id })}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: selected ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                      color: selected ? "#242321" : "var(--bb-ink)",
                      border: selected ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                    }}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                      {opt.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-2.5 h-2.5 rounded-full border border-[#242321]/60"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zine Deck Typing Speed & Paper Mood Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className="p-4 rounded-sm space-y-2.5"
            style={{
              backgroundColor: "var(--bb-surface)",
              border: "1px solid var(--bb-border-strong)",
            }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                Zine Deck typing speed
              </p>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Controls animated letter-by-letter typing inside the 4-way Deck.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "snappy", label: "Snappy" },
                  { id: "dramatic", label: "Dramatic" },
                  { id: "instant", label: "Instant" },
                ] as Array<{ id: DeckTypingSpeed; label: string }>
              ).map((opt) => {
                const active = livelinessPrefs.deckTypingSpeed === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateLiveliness("deckTypingSpeed", opt.id)}
                    className="flex-1 py-1.5 text-xs font-bold rounded cursor-pointer"
                    style={{
                      backgroundColor: active ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                      color: active ? "#242321" : "var(--bb-ink-muted)",
                      border: active ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="p-4 rounded-sm space-y-2.5"
            style={{
              backgroundColor: "var(--bb-surface)",
              border: "1px solid var(--bb-border-strong)",
            }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                Paper &amp; ink mood
              </p>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Subtle print contrast preset layered on top of your active theme.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "classic", label: "Classic" },
                  { id: "inked", label: "Inked" },
                  { id: "sunny", label: "Sunny" },
                ] as Array<{ id: PaperMoodPreset; label: string }>
              ).map((opt) => {
                const active = livelinessPrefs.paperMood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateLiveliness("paperMood", opt.id)}
                    className="flex-1 py-1.5 text-xs font-bold rounded cursor-pointer"
                    style={{
                      backgroundColor: active ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                      color: active ? "#242321" : "var(--bb-ink-muted)",
                      border: active ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Liveliness & Playful Micro-Interaction Controls */}
        <div className="space-y-3">
          {(
            [
              {
                key: "swooshEnabled",
                title: "Swipe page transitions",
                desc: "Smooth horizontal swipe when switching pages. Auto-disabled on reduced motion.",
                value: livelinessPrefs.swooshEnabled,
              },
              {
                key: "idleWakeUpEnabled",
                title: "Idle wake-up check",
                desc: "Cheeky nudge after ~40 seconds of inactivity (pauses for videos and open dialogs).",
                value: livelinessPrefs.idleWakeUpEnabled,
              },
              {
                key: "popQuizEnabled",
                title: "Surprise pop quizzes",
                desc: "Enable or disable occasional 1-question hilarious pop quizzes while browsing (just in case you have ADHD, like Dhyey).",
                value: livelinessPrefs.popQuizEnabled,
              },
              {
                key: "desktopDoodlesEnabled",
                title: "Desktop margin doodles & vibe pill",
                desc: "Reactive side-margin zine doodles and corner tear-off easter egg on wide screens.",
                value: livelinessPrefs.desktopDoodlesEnabled,
              },
              {
                key: "warmLampEnabled",
                title: "Desktop warm lamp spotlight",
                desc: "Soft radial desk-lamp glow that subtly tracks your cursor on desktop.",
                value: livelinessPrefs.warmLampEnabled,
              },
              {
                key: "xrayMode",
                title: "Inspect the paper (X-Ray mode)",
                desc: "Reveals playful dashed zine blueprint outlines across sections and buttons.",
                value: livelinessPrefs.xrayMode,
              },
              {
                key: "touchGrassEnabled",
                title: "Touch grass nudge",
                desc: "Friendly water & stretch reminder after 18 minutes of continuous browsing.",
                value: livelinessPrefs.touchGrassEnabled,
              },
              {
                key: "soundEffectsEnabled",
                title: "SFX Soundboard (off by default)",
                desc: "Mechanical dot keystroke typing, trimmed UI clicks, toggles, pickers, route swipes, pop-quiz pings, idle roasts & desktop-only hovers.",
                value: livelinessPrefs.soundEffectsEnabled,
              },
            ] as Array<{
              key:
                | "swooshEnabled"
                | "idleWakeUpEnabled"
                | "popQuizEnabled"
                | "desktopDoodlesEnabled"
                | "warmLampEnabled"
                | "xrayMode"
                | "touchGrassEnabled"
                | "soundEffectsEnabled";
              title: string;
              desc: string;
              value: boolean;
            }>
          ).map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 p-4 rounded-sm"
              style={{
                backgroundColor: "var(--bb-surface)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                  {item.title}
                </p>
                <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                  {item.desc}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.value}
                data-sfx={item.key === "soundEffectsEnabled" ? "none" : undefined}
                onClick={() => onUpdateLiveliness(item.key, !item.value)}
                className="min-h-[44px] min-w-[56px] px-3.5 py-2 text-xs font-bold rounded cursor-pointer shrink-0"
                style={{
                  backgroundColor: item.value ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                  color: item.value ? "#242321" : "var(--bb-ink-muted)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                {item.value ? "On" : "Off"}
              </button>
            </div>
          ))}
        </div>

        {onReplayIntro && (
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-sm"
            style={{
              backgroundColor: "var(--bb-surface)",
              border: "1px solid var(--bb-border-strong)",
            }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                Welcome intro
              </p>
              <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                Replay the opening animation and developer note anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded cursor-pointer shrink-0 stamp-shadow"
              style={{
                backgroundColor: "var(--bb-accent)",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Replay intro</span>
            </button>
          </div>
        )}
      </section>

      {/* 4. Chat & Response Display */}
      <section className="space-y-5 pt-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
          04. Chat &amp; response display
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
              Message spacing
            </p>
            <div className="flex items-center gap-2">
              {(["comfortable", "compact"] as DensityMode[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings({ density: d })}
                  className="flex-1 py-2 text-xs font-bold capitalize rounded cursor-pointer"
                  style={{
                    backgroundColor: settings.density === d ? "var(--bb-accent)" : "var(--bb-surface)",
                    color: settings.density === d ? "#242321" : "var(--bb-ink-muted)",
                    border:
                      settings.density === d ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
              Response font size
            </p>
            <div className="flex items-center gap-2">
              {(["small", "default", "large"] as FontSizeMode[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: sz })}
                  className="flex-1 py-2 text-xs font-bold capitalize rounded cursor-pointer"
                  style={{
                    backgroundColor: settings.fontSize === sz ? "var(--bb-accent)" : "var(--bb-surface)",
                    color: settings.fontSize === sz ? "#242321" : "var(--bb-ink-muted)",
                    border:
                      settings.fontSize === sz ? "1.5px solid #242321" : "1px solid var(--bb-border)",
                  }}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {[
            {
              key: "showTimestamps" as const,
              title: "Show message timestamps",
              desc: "Display local clock times below each turn.",
              value: settings.showTimestamps,
            },
            {
              key: "showThoughts" as const,
              title: "Show thinking summaries",
              desc: "Display collapsible reasoning summaries when provided by Gemini.",
              value: settings.showThoughts,
            },
            {
              key: "enterToSend" as const,
              title: "Enter key sends message",
              desc: "When off, use Ctrl+Enter or Cmd+Enter to send and Enter for a new line.",
              value: settings.enterToSend,
            },
          ].map((toggle) => (
            <div
              key={toggle.key}
              className="flex items-center justify-between gap-4 p-4 rounded-sm"
              style={{
                backgroundColor: "var(--bb-surface)",
                border: "1px solid var(--bb-border)",
              }}
            >
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--bb-ink)" }}>
                  {toggle.title}
                </p>
                <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                  {toggle.desc}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={toggle.value}
                onClick={() => onUpdateSettings({ [toggle.key]: !toggle.value })}
                className="px-3.5 py-1.5 text-xs font-bold rounded cursor-pointer shrink-0"
                style={{
                  backgroundColor: toggle.value ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                  color: toggle.value ? "#242321" : "var(--bb-ink-muted)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                {toggle.value ? "On" : "Off"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Conversation Management */}
      <section className="space-y-4 pt-8 border-t" style={{ borderColor: "var(--bb-border)" }}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            05. Conversation management
          </h2>
          <span className="font-mono-code text-xs tabular-nums" style={{ color: "var(--bb-ink-subtle)" }}>
            {sessionCount} saved {sessionCount === 1 ? "conversation" : "conversations"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              void exportChatsJson()
                .then(() => showNotice("Exported your conversations."))
                .catch((err) => showNotice((err as Error)?.message || "Could not export conversations."));
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer transition-colors"
            style={{
              backgroundColor: "var(--bb-surface)",
              color: "var(--bb-ink)",
              border: "1px solid var(--bb-border-strong)",
            }}
          >
            <Download size={15} />
            <span>Export my chats (JSON)</span>
          </button>

          <button
            type="button"
            onClick={handleResetPrefs}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer transition-colors"
            style={{
              backgroundColor: "var(--bb-surface)",
              color: "var(--bb-ink)",
              border: "1px solid var(--bb-border-strong)",
            }}
          >
            <RotateCcw size={15} />
            <span>Reset preferences</span>
          </button>

          <button
            type="button"
            disabled={clearing || sessionCount === 0}
            onClick={handleClearAll}
            onBlur={() => setConfirmClearAll(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer disabled:opacity-45 transition-colors"
            style={{
              backgroundColor: confirmClearAll ? "var(--bb-danger)" : "var(--bb-danger-bg)",
              color: confirmClearAll ? "#fff" : "var(--bb-danger)",
              border: "1px solid var(--bb-danger)",
            }}
          >
            <Trash2 size={15} />
            <span>
              {clearing
                ? "Deleting..."
                : confirmClearAll
                  ? "Click again to confirm"
                  : "Delete all my conversations"}
            </span>
          </button>
        </div>
      </section>
    </main>
  );
}

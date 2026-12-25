export const SWOOSH_ENABLED_KEY = "bananabot_swoosh_enabled_v1";
export const IDLE_WAKEUP_ENABLED_KEY = "bananabot_idle_wakeup_enabled_v1";
export const POP_QUIZ_ENABLED_KEY = "bananabot_pop_quiz_enabled_v1";
export const LIVELINESS_EXTRA_KEY = "bananabot_liveliness_extra_v1";
export const ZINE_STATS_KEY = "bananabot_zine_stats_v1";

export const COMBO_EVENT_NAME = "bb:combo-action";
export const PEEK_EVENT_NAME = "bb:peek-doodle";
export const OPEN_POP_QUIZ_EVENT_NAME = "bb:open-pop-quiz";
export const OPEN_DIAGNOSTICS_EVENT_NAME = "bb:open-diagnostics";
export const ZINE_TOAST_EVENT_NAME = "bb:zine-toast";
export const BADGE_UNLOCKED_EVENT_NAME = "bb:badge-unlocked";

export type DeckTypingSpeed = "snappy" | "dramatic" | "instant";
export type PaperMoodPreset = "classic" | "inked" | "sunny";

export interface LivelinessPrefs {
  swooshEnabled: boolean;
  idleWakeUpEnabled: boolean;
  popQuizEnabled: boolean;
  deckTypingSpeed: DeckTypingSpeed;
  paperMood: PaperMoodPreset;
  xrayMode: boolean;
  warmLampEnabled: boolean;
  soundEffectsEnabled: boolean;
  desktopDoodlesEnabled: boolean;
  touchGrassEnabled: boolean;
}

export const DEFAULT_LIVELINESS_PREFS: LivelinessPrefs = {
  swooshEnabled: true,
  idleWakeUpEnabled: true,
  popQuizEnabled: true,
  deckTypingSpeed: "snappy",
  paperMood: "classic",
  xrayMode: false,
  warmLampEnabled: false,
  soundEffectsEnabled: false,
  desktopDoodlesEnabled: true,
  touchGrassEnabled: true,
};

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "1" || raw === "true";
  } catch {
    return fallback;
  }
}

export function loadLivelinessPrefs(): LivelinessPrefs {
  let extra: Partial<LivelinessPrefs> = {};
  try {
    const raw = localStorage.getItem(LIVELINESS_EXTRA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        extra = parsed as Partial<LivelinessPrefs>;
      }
    }
  } catch {
    extra = {};
  }

  const speed: DeckTypingSpeed =
    extra.deckTypingSpeed === "dramatic" || extra.deckTypingSpeed === "instant"
      ? extra.deckTypingSpeed
      : "snappy";
  const paperMood: PaperMoodPreset =
    extra.paperMood === "inked" || extra.paperMood === "sunny"
      ? extra.paperMood
      : "classic";

  return {
    swooshEnabled: readBoolPref(SWOOSH_ENABLED_KEY, true),
    idleWakeUpEnabled: readBoolPref(IDLE_WAKEUP_ENABLED_KEY, true),
    popQuizEnabled: readBoolPref(POP_QUIZ_ENABLED_KEY, true),
    deckTypingSpeed: speed,
    paperMood,
    xrayMode: Boolean(extra.xrayMode),
    warmLampEnabled: Boolean(extra.warmLampEnabled),
    soundEffectsEnabled: Boolean(extra.soundEffectsEnabled),
    desktopDoodlesEnabled:
      typeof extra.desktopDoodlesEnabled === "boolean" ? extra.desktopDoodlesEnabled : true,
    touchGrassEnabled:
      typeof extra.touchGrassEnabled === "boolean" ? extra.touchGrassEnabled : true,
  };
}

export function saveLivelinessPref<K extends keyof LivelinessPrefs>(
  key: K,
  value: LivelinessPrefs[K]
): void {
  try {
    if (key === "swooshEnabled") {
      localStorage.setItem(SWOOSH_ENABLED_KEY, value ? "1" : "0");
      return;
    }
    if (key === "idleWakeUpEnabled") {
      localStorage.setItem(IDLE_WAKEUP_ENABLED_KEY, value ? "1" : "0");
      return;
    }
    if (key === "popQuizEnabled") {
      localStorage.setItem(POP_QUIZ_ENABLED_KEY, value ? "1" : "0");
      return;
    }
    const current = loadLivelinessPrefs();
    const updated = { ...current, [key]: value };
    localStorage.setItem(
      LIVELINESS_EXTRA_KEY,
      JSON.stringify({
        deckTypingSpeed: updated.deckTypingSpeed,
        paperMood: updated.paperMood,
        xrayMode: updated.xrayMode,
        warmLampEnabled: updated.warmLampEnabled,
        soundEffectsEnabled: updated.soundEffectsEnabled,
        desktopDoodlesEnabled: updated.desktopDoodlesEnabled,
        touchGrassEnabled: updated.touchGrassEnabled,
      })
    );
  } catch {
    // Ignore private-mode / quota errors gracefully
  }
}

export function isReducedMotionActive(): boolean {
  try {
    if (typeof window === "undefined") return true;
    const attr = document.documentElement.getAttribute("data-motion");
    if (attr === "reduced" || attr === "off") return true;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

let sharedAudioCtx: AudioContext | null = null;

/**
 * Optional tiny retro zine click tick.
 * Strictly silent when soundEffectsEnabled is off, reduced motion is on, or Chill Mode dialog is open.
 */
export function playZineClickTick(pitchHz = 520): void {
  try {
    if (typeof window === "undefined") return;
    const prefs = loadLivelinessPrefs();
    if (!prefs.soundEffectsEnabled || isReducedMotionActive()) return;
    if (document.querySelector('[role="dialog"][aria-label="Chill Mode meme viewer"]')) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => undefined);
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(Math.max(220, Math.min(1200, pitchHz)), now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.032);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore blocked audio gracefully
  }
}

export function emitComboAction(reason = "Peel"): void {
  try {
    if (typeof window === "undefined") return;
    playZineClickTick(560);
    window.dispatchEvent(
      new CustomEvent(COMBO_EVENT_NAME, { detail: { reason } })
    );
  } catch {
    // Ignore event dispatch failures
  }
}

export function emitPeekDoodle(): void {
  try {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(PEEK_EVENT_NAME));
  } catch {
    // Ignore event dispatch failures
  }
}

export function emitOpenPopQuiz(): void {
  try {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(OPEN_POP_QUIZ_EVENT_NAME));
  } catch {
    // Ignore event dispatch failures
  }
}

export function emitOpenDiagnostics(): void {
  try {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(OPEN_DIAGNOSTICS_EVENT_NAME));
  } catch {
    // Ignore event dispatch failures
  }
}

export function emitZineToast(message: string, tone: "yellow" | "green" | "dark" = "yellow"): void {
  try {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent(ZINE_TOAST_EVENT_NAME, { detail: { message, tone } })
    );
  } catch {
    // Ignore event dispatch failures
  }
}

export const RANDOM_WAKEUP_PROMPTS: string[] = [
  "Explain quantum tunneling using only bananas, skateboards, and mild panic.",
  "Pitch me a ridiculous weekend app idea I could actually build in 2 hours.",
  "Give me 3 brutally honest study hacks that actually beat procrastination.",
  "Write a dramatic movie trailer monologue about forgetting a semicolon in prod.",
  "Compare two wildly different ways to learn TypeScript fast — keep it punchy.",
  "Invent a fake scientific law about why cables always tangle inside pockets.",
];

export function pickRandomWakeupPrompt(): string {
  return (
    RANDOM_WAKEUP_PROMPTS[
      Math.floor(Math.random() * RANDOM_WAKEUP_PROMPTS.length)
    ] || RANDOM_WAKEUP_PROMPTS[0]
  );
}

/* ==================== UNLOCKABLE LOCAL ZINE BADGES & STREAKS ==================== */
export type ZineBadgeId =
  | "first_peel"
  | "quiz_ace"
  | "chill_marathoner"
  | "long_press_pro"
  | "evidence_shredder"
  | "secret_banana"
  | "fortune_seeker"
  | "sticker_slapper"
  | "do_not_press"
  | "suspiciously_thoughtful"
  | "baddie_bad_boy";

export interface ZineBadgeMeta {
  id: ZineBadgeId;
  emoji: string;
  label: string;
  desc: string;
}

export const ZINE_BADGES: ZineBadgeMeta[] = [
  { id: "first_peel", emoji: "🍌", label: "First Peel", desc: "Triggered your first playful action." },
  { id: "quiz_ace", emoji: "🧠", label: "Quiz Ace", desc: "Nailed a Surprise Pop Quiz." },
  { id: "chill_marathoner", emoji: "🎬", label: "Chill Marathoner", desc: "Flipped through 5+ Chill Mode drops." },
  { id: "long_press_pro", emoji: "✨", label: "Long-Press Pro", desc: "Copied an AI reply the fun way." },
  { id: "evidence_shredder", emoji: "🗂️", label: "Evidence Shredder", desc: "Deleted a chat under interrogation." },
  { id: "secret_banana", emoji: "🕵️", label: "Banana Whisperer", desc: "Typed the secret word BANANA." },
  { id: "fortune_seeker", emoji: "🥠", label: "Fortune Seeker", desc: "Peeled a zine fortune slip." },
  { id: "sticker_slapper", emoji: "🏷️", label: "Sticker Slapper", desc: "Slapped a sticker on the board." },
  { id: "do_not_press", emoji: "🚨", label: "Rebellious Thumb", desc: "Pressed the forbidden peel button." },
  { id: "suspiciously_thoughtful", emoji: "🤔", label: "Suspiciously Thoughtful", desc: "Spotted the hmm thinking sticker." },
  { id: "baddie_bad_boy", emoji: "😈", label: "Baddie Bad Boy", desc: "Called China, heard Dexter Morgan, and survived the final blast." },
];

export interface ZineStats {
  badges: ZineBadgeId[];
  streakCount: number;
  lastStampDate: string;
  totalActions: number;
  chillViewed: number;
  quizWins: number;
  chatsShredded: number;
  fortunesPeeled: number;
}

const EMPTY_STATS: ZineStats = {
  badges: [],
  streakCount: 0,
  lastStampDate: "",
  totalActions: 0,
  chillViewed: 0,
  quizWins: 0,
  chatsShredded: 0,
  fortunesPeeled: 0,
};

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadZineStats(): ZineStats {
  try {
    const raw = localStorage.getItem(ZINE_STATS_KEY);
    if (!raw) return { ...EMPTY_STATS };
    const parsed = JSON.parse(raw) as Partial<ZineStats>;
    return {
      badges: Array.isArray(parsed.badges) ? (parsed.badges as ZineBadgeId[]) : [],
      streakCount: typeof parsed.streakCount === "number" ? parsed.streakCount : 0,
      lastStampDate: typeof parsed.lastStampDate === "string" ? parsed.lastStampDate : "",
      totalActions: typeof parsed.totalActions === "number" ? parsed.totalActions : 0,
      chillViewed: typeof parsed.chillViewed === "number" ? parsed.chillViewed : 0,
      quizWins: typeof parsed.quizWins === "number" ? parsed.quizWins : 0,
      chatsShredded: typeof parsed.chatsShredded === "number" ? parsed.chatsShredded : 0,
      fortunesPeeled: typeof parsed.fortunesPeeled === "number" ? parsed.fortunesPeeled : 0,
    };
  } catch {
    return { ...EMPTY_STATS };
  }
}

function saveZineStats(stats: ZineStats): void {
  try {
    localStorage.setItem(ZINE_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore quota errors
  }
}

export function unlockZineBadge(badgeId: ZineBadgeId): boolean {
  const stats = loadZineStats();
  if (stats.badges.includes(badgeId)) return false;
  stats.badges = [...stats.badges, badgeId];
  saveZineStats(stats);
  const meta = ZINE_BADGES.find((b) => b.id === badgeId);
  if (meta && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BADGE_UNLOCKED_EVENT_NAME, { detail: meta }));
    emitZineToast(`${meta.emoji} Badge unlocked: ${meta.label}!`, "yellow");
  }
  return true;
}

export function recordZineStat(
  field: "totalActions" | "chillViewed" | "quizWins" | "chatsShredded" | "fortunesPeeled",
  amount = 1
): ZineStats {
  const stats = loadZineStats();
  stats[field] = Math.max(0, stats[field] + amount);
  if (field !== "totalActions") {
    stats.totalActions += 1;
  }
  const today = todayKey();
  if (stats.lastStampDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    stats.streakCount = stats.lastStampDate === yKey ? stats.streakCount + 1 : 1;
    stats.lastStampDate = today;
  }
  saveZineStats(stats);
  if (stats.totalActions >= 1) unlockZineBadge("first_peel");
  if (stats.chillViewed >= 5) unlockZineBadge("chill_marathoner");
  if (stats.quizWins >= 1) unlockZineBadge("quiz_ace");
  if (stats.chatsShredded >= 1) unlockZineBadge("evidence_shredder");
  if (stats.fortunesPeeled >= 1) unlockZineBadge("fortune_seeker");
  return stats;
}

export function getTimeOfDayFlavor(): {
  badge: string;
  greeting: string;
  idleLine: string;
  isLateNight: boolean;
} {
  const hour = new Date().getHours();
  if (hour >= 0 && hour < 5) {
    return {
      badge: "Owl Shift",
      greeting: "Still up? Hydrate & ship wild ideas.",
      idleLine: "Bro it's past midnight — did your brain reboot or what?",
      isLateNight: true,
    };
  }
  if (hour >= 5 && hour < 12) {
    return {
      badge: "Morning Peel",
      greeting: "Fresh brew, crisp cream paper, big plans.",
      idleLine: "Morning check-in! Are you alive bruh or waiting on coffee?",
      isLateNight: false,
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      badge: "Afternoon Zine",
      greeting: "Peak snack & side-project hours.",
      idleLine: "Are you alive bruh? You slept or what?",
      isLateNight: false,
    };
  }
  return {
    badge: "Night Desk",
    greeting: "Warm lamp vibes, zero corporate fluff.",
    idleLine: "Evening drift detected... blink twice if you're still here!",
    isLateNight: false,
  };
}

export type ZineStampId =
  | "peel"
  | "fire"
  | "cooked"
  | "brain"
  | "blessed"
  | "cursed"
  | "goof"
  | "gold";

export interface ZineStampOption {
  id: ZineStampId;
  emoji: string;
  label: string;
  tiltClass: string;
  pack?: "core" | "extra";
}

export const ZINE_STAMPS: ZineStampOption[] = [
  { id: "peel", emoji: "🍌", label: "Peel-Out", tiltClass: "-rotate-1", pack: "core" },
  { id: "fire", emoji: "🔥", label: "Certified", tiltClass: "rotate-1", pack: "core" },
  { id: "cooked", emoji: "💀", label: "Cooked", tiltClass: "-rotate-2", pack: "core" },
  { id: "brain", emoji: "🧠", label: "Big Brain", tiltClass: "rotate-1", pack: "core" },
];

export const ZINE_EXTRA_STAMPS: ZineStampOption[] = [
  { id: "blessed", emoji: "✨", label: "Blessed Peel", tiltClass: "rotate-2", pack: "extra" },
  { id: "cursed", emoji: "🫣", label: "Slightly Cursed", tiltClass: "-rotate-2", pack: "extra" },
  { id: "goof", emoji: "🤡", label: "Peak Goof", tiltClass: "rotate-1", pack: "extra" },
  { id: "gold", emoji: "🏆", label: "Gold Tape", tiltClass: "-rotate-1", pack: "extra" },
];

const VALID_STAMPS = new Set<ZineStampId>([
  "peel",
  "fire",
  "cooked",
  "brain",
  "blessed",
  "cursed",
  "goof",
  "gold",
]);

const STAMPS_STORAGE_KEY = "bananabot_zine_stamps_v1";

type StampMap = Record<string, ZineStampId>;

function readStampMap(): StampMap {
  try {
    const raw = localStorage.getItem(STAMPS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as StampMap;
  } catch {
    return {};
  }
}

function writeStampMap(map: StampMap): void {
  try {
    localStorage.setItem(STAMPS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function getSavedZineStamp(snippetId: string, uid?: string | null): ZineStampId | null {
  const key = uid ? `${uid}:${snippetId}` : snippetId;
  const map = readStampMap();
  const val = map[key];
  if (val && VALID_STAMPS.has(val)) {
    return val;
  }
  return null;
}

export function toggleSavedZineStamp(
  snippetId: string,
  stampId: ZineStampId,
  uid?: string | null
): ZineStampId | null {
  const key = uid ? `${uid}:${snippetId}` : snippetId;
  const map = readStampMap();
  const next = map[key] === stampId ? null : stampId;
  if (next) {
    map[key] = next;
  } else {
    delete map[key];
  }
  writeStampMap(map);
  return next;
}

function isMotionReduced(): boolean {
  try {
    if (typeof window === "undefined") return true;
    const motionAttr = document.documentElement.getAttribute("data-motion");
    if (motionAttr === "reduced" || motionAttr === "off") return true;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Tiny optional haptic pulse (8-12ms) for rewarding mobile interactions.
 * Safely no-ops on unsupported browsers and whenever reduced/off motion is active.
 */
export function triggerHaptic(durationMs = 10): void {
  try {
    if (isMotionReduced()) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator && typeof navigator.vibrate === "function") {
      const clamped = Math.max(8, Math.min(12, Math.round(durationMs)));
      navigator.vibrate(clamped);
    }
  } catch {
    // Silently ignore unsupported or blocked vibration calls
  }
}

const LOADING_LINES: Record<"memes" | "snippets" | "general", string[]> = {
  memes: [
    "Shuffling fresh memes & snideos...",
    "Warming up the banana peel physics...",
    "Calibrating certified chaos levels...",
    "Unpacking sticky notes from the Meme Zone...",
  ],
  snippets: [
    "Peeling fresh Snippets off the press...",
    "Asking vision AI to spot the yellow fruit...",
    "Inking the zine feed...",
    "Straightening the masking tape...",
  ],
  general: [
    "Warming up the banana peel physics...",
    "Flipping to the next zine page...",
    "Brewing one more espresso shot...",
  ],
};

export function getZineLoadingLine(kind: "memes" | "snippets" | "general" = "general"): string {
  const pool = LOADING_LINES[kind];
  const idx = Math.floor((Date.now() / 4000) % pool.length);
  return pool[idx] || pool[0];
}

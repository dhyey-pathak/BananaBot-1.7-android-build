import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  PROFILE_ACCENTS,
  type AvatarType,
  type HousePersonaDoc,
  type ProfileAccentColor,
  type PublicProfile,
  type SnippetDoc,
} from "../types";

export const PERSONA_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
export const PERSONA_HANDLE_RE = /^[a-z0-9_]{3,20}$/;
export const PERSONA_MAX_NAME_LEN = 40;
export const PERSONA_MAX_BIO_LEN = 160;
export const PERSONA_MAX_BADGE_LEN = 20;
export const PERSONA_LIST_LIMIT = 50;

export const ALLOWED_PERSONA_AVATARS = [
  "classic",
  "cool",
  "scholar",
  "chef",
  "mint",
  "sleepy",
] as const;

const ALLOWED_ACCENTS = new Set<string>(PROFILE_ACCENTS.map((a) => a.hex));
const ALLOWED_AVATARS = new Set<string>(ALLOWED_PERSONA_AVATARS);

/**
 * 5 starter zine-flavored House Personas (Snippets-only curators, never Firebase Auth accounts).
 * Kept deterministic so editing or saving a starter writes cleanly under the same document ID.
 */
export const STARTER_HOUSE_PERSONAS: HousePersonaDoc[] = [
  {
    id: "persona_midnight_peel",
    displayName: "Midnight Peel",
    handle: "midnight_peel",
    avatar: "sleepy",
    color: "#8CC4F0",
    bio: "Late-night shower thoughts, weird tabs, and cold-brew philosophy.",
    badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[0],
    showBadge: true,
    active: true,
    isStarter: true,
  },
  {
    id: "persona_zine_desk",
    displayName: "Zine Desk",
    handle: "zine_desk",
    avatar: "scholar",
    color: "#856B4F",
    bio: "Editorial clippings, field dispatches, and crisp community notes.",
    badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[1],
    showBadge: true,
    active: true,
    isStarter: true,
  },
  {
    id: "persona_potassium_chaos",
    displayName: "Potassium Chaos",
    handle: "potassium_chaos",
    avatar: "cool",
    color: "#F5CE42",
    bio: "Certified memes, hallway humor, and absurd late-afternoon drops.",
    badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[0],
    showBadge: true,
    active: true,
    isStarter: true,
  },
  {
    id: "persona_riso_chef",
    displayName: "Riso Chef",
    handle: "riso_chef",
    avatar: "chef",
    color: "#D96B4D",
    bio: "Art scraps, warm color palettes, and weekend creative prompts.",
    badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[1],
    showBadge: true,
    active: true,
    isStarter: true,
  },
  {
    id: "persona_lofi_tape",
    displayName: "Lo-Fi Tape",
    handle: "lofi_tape",
    avatar: "mint",
    color: "#7EC495",
    bio: "Evening playlists, tiny code wins, and calm corner dispatches.",
    badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[0],
    showBadge: true,
    active: true,
    isStarter: true,
  },
];

function toIso(value: unknown): string | undefined {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return undefined;
}

export function normalizePersonaAvatar(raw: unknown): string {
  return typeof raw === "string" && ALLOWED_AVATARS.has(raw) ? raw : "classic";
}

export function normalizePersonaColor(raw: unknown): ProfileAccentColor {
  return typeof raw === "string" && ALLOWED_ACCENTS.has(raw)
    ? (raw as ProfileAccentColor)
    : "#F5CE42";
}

export function normalizePersonaHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20);
}

export function makePersonaId(handle: string): string {
  const safe = normalizePersonaHandle(handle).slice(0, 28) || "curator";
  const rand = Math.random().toString(36).slice(2, 6);
  return `persona_${safe}_${rand}`.slice(0, 64);
}

export function validatePersonaDraft(draft: {
  displayName: string;
  handle: string;
  avatar: string;
  color: ProfileAccentColor;
  bio: string;
  badgeLabel?: string;
  showBadge: boolean;
  active: boolean;
}): { ok: true; value: Omit<HousePersonaDoc, "id" | "createdBy" | "createdAt" | "updatedAt"> } | { ok: false; error: string } {
  const displayName = draft.displayName.trim().slice(0, PERSONA_MAX_NAME_LEN);
  if (!displayName) {
    return { ok: false, error: "Give this persona a display name." };
  }
  const handle = normalizePersonaHandle(draft.handle);
  if (!PERSONA_HANDLE_RE.test(handle)) {
    return {
      ok: false,
      error: "Handle must be 3–20 lowercase letters, numbers, or underscores.",
    };
  }
  const bio = draft.bio.trim().slice(0, PERSONA_MAX_BIO_LEN);
  const badgeLabel = (draft.badgeLabel || "").trim().slice(0, PERSONA_MAX_BADGE_LEN);
  return {
    ok: true,
    value: {
      displayName,
      handle,
      avatar: normalizePersonaAvatar(draft.avatar),
      color: normalizePersonaColor(draft.color),
      bio,
      badgeLabel: badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0],
      showBadge: Boolean(draft.showBadge),
      active: Boolean(draft.active),
    },
  };
}

export function mapHousePersona(id: string, data: Record<string, unknown>): HousePersonaDoc {
  const badgeRaw = typeof data.badgeLabel === "string" ? data.badgeLabel.trim().slice(0, PERSONA_MAX_BADGE_LEN) : "";
  return {
    id: typeof data.id === "string" && PERSONA_ID_RE.test(data.id) ? data.id : id,
    displayName: String(data.displayName || "House Curator").slice(0, PERSONA_MAX_NAME_LEN),
    handle: normalizePersonaHandle(String(data.handle || "curator")) || "curator",
    avatar: normalizePersonaAvatar(data.avatar),
    color: normalizePersonaColor(data.color),
    bio: String(data.bio || "").slice(0, PERSONA_MAX_BIO_LEN),
    badgeLabel: badgeRaw || undefined,
    showBadge: data.showBadge !== false,
    active: data.active !== false,
    isStarter: false,
    createdBy: typeof data.createdBy === "string" ? data.createdBy : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/**
 * If an admin has not yet saved any House Personas in Firestore, expose the 5 curated
 * starters inside the admin-only picker/manager so they can post immediately or save them with one tap.
 * Once Firestore has persisted docs, Firestore is strictly the source of truth.
 */
export function mergePersonasWithStarters(stored: HousePersonaDoc[]): HousePersonaDoc[] {
  if (stored.length > 0) return stored;
  return STARTER_HOUSE_PERSONAS;
}

export interface ResolvedSnippetAuthor {
  isPersona: boolean;
  displayName: string;
  handle: string;
  avatarType: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  accentColor: ProfileAccentColor;
  badgeLabel?: string;
}

/**
 * Single source of truth for displaying a Snippet / Meme / Snideo author.
 * Falls back gracefully to the real member profile or snapshot when persona metadata is absent/incomplete.
 */
export function getSnippetAuthorDisplay(
  snippet: SnippetDoc,
  authorProfile?: PublicProfile
): ResolvedSnippetAuthor {
  const hasPersonaIdentity =
    snippet.isPersonaPost === true &&
    Boolean(snippet.displayAuthorName?.trim()) &&
    Boolean(snippet.displayAuthorHandle?.trim());

  if (hasPersonaIdentity) {
    return {
      isPersona: true,
      displayName: snippet.displayAuthorName!.trim().slice(0, PERSONA_MAX_NAME_LEN),
      handle: normalizePersonaHandle(snippet.displayAuthorHandle!) || "curator",
      avatarType: "banana",
      bananaAvatarId: normalizePersonaAvatar(snippet.displayAuthorAvatar),
      avatarDataUrl: undefined,
      accentColor: normalizePersonaColor(snippet.displayAuthorColor || snippet.authorAccentColor),
      badgeLabel:
        snippet.displayAuthorBadge && snippet.displayAuthorBadge.trim()
          ? snippet.displayAuthorBadge.trim().slice(0, PERSONA_MAX_BADGE_LEN)
          : undefined,
    };
  }

  return {
    isPersona: false,
    displayName: authorProfile?.displayName || snippet.authorDisplayName,
    handle: authorProfile?.username || snippet.authorUsername,
    avatarType: authorProfile?.avatarType || snippet.authorAvatarType,
    bananaAvatarId: authorProfile?.bananaAvatarId || snippet.authorBananaAvatarId,
    avatarDataUrl: authorProfile?.avatarDataUrl,
    accentColor: authorProfile?.accentColor || snippet.authorAccentColor,
    badgeLabel: undefined,
  };
}

// ==================== ADMIN-ONLY FIRESTORE CRUD ====================
export async function listHousePersonas(): Promise<HousePersonaDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "housePersonas"), limit(PERSONA_LIST_LIMIT))
    );
    return snap.docs
      .map((d) => mapHousePersona(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "housePersonas");
  }
}

export async function saveHousePersona(
  adminUid: string,
  persona: Omit<HousePersonaDoc, "createdBy" | "createdAt" | "updatedAt" | "isStarter">
): Promise<HousePersonaDoc> {
  const cleanId = PERSONA_ID_RE.test(persona.id) ? persona.id : makePersonaId(persona.handle);
  const validated = validatePersonaDraft(persona);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const ref = doc(db, "housePersonas", cleanId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const updates: Record<string, unknown> = {
        displayName: validated.value.displayName,
        handle: validated.value.handle,
        avatar: validated.value.avatar,
        color: validated.value.color,
        bio: validated.value.bio,
        showBadge: validated.value.showBadge,
        active: validated.value.active,
        updatedAt: serverTimestamp(),
      };
      if (validated.value.badgeLabel) {
        updates.badgeLabel = validated.value.badgeLabel;
      }
      await updateDoc(ref, updates);
    } else {
      const payload: Record<string, unknown> = {
        id: cleanId,
        displayName: validated.value.displayName,
        handle: validated.value.handle,
        avatar: validated.value.avatar,
        color: validated.value.color,
        bio: validated.value.bio,
        showBadge: validated.value.showBadge,
        active: validated.value.active,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (validated.value.badgeLabel) {
        payload.badgeLabel = validated.value.badgeLabel;
      }
      await setDoc(ref, payload);
    }
    const snap = await getDoc(ref);
    return mapHousePersona(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `housePersonas/${cleanId}`);
  }
}

export async function toggleHousePersonaActive(
  personaId: string,
  active: boolean
): Promise<void> {
  const ref = doc(db, "housePersonas", personaId);
  try {
    await updateDoc(ref, {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `housePersonas/${personaId}`);
  }
}

export async function deleteHousePersona(personaId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "housePersonas", personaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `housePersonas/${personaId}`);
  }
}

export async function seedStarterHousePersonas(
  adminUid: string,
  customStarters: HousePersonaDoc[] = STARTER_HOUSE_PERSONAS
): Promise<HousePersonaDoc[]> {
  try {
    const batch = writeBatch(db);
    for (const starter of customStarters) {
      const ref = doc(db, "housePersonas", starter.id);
      const badge = (starter.badgeLabel || "").trim().slice(0, PERSONA_MAX_BADGE_LEN);
      const docData: Record<string, unknown> = {
        id: starter.id,
        displayName: starter.displayName.trim().slice(0, PERSONA_MAX_NAME_LEN),
        handle: normalizePersonaHandle(starter.handle),
        avatar: normalizePersonaAvatar(starter.avatar),
        color: normalizePersonaColor(starter.color),
        bio: starter.bio.trim().slice(0, PERSONA_MAX_BIO_LEN),
        showBadge: Boolean(starter.showBadge),
        active: Boolean(starter.active),
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (badge) {
        docData.badgeLabel = badge;
      }
      batch.set(ref, docData);
    }
    await batch.commit();
    return listHousePersonas();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "housePersonas");
  }
}

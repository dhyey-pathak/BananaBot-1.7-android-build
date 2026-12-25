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
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "./firebase";
import type {
  AvatarType,
  InviteCodeDoc,
  PrivateAccount,
  ProfileAccentColor,
  ProfileThemeId,
  PublicProfile,
} from "../types";
import { RESERVED_USERNAMES_CLIENT } from "../types";

// In-memory publicProfiles TTL cache (90s) to cut redundant reads across feed/comment/search renders
export const PUBLIC_PROFILE_CACHE_TTL_MS = 90_000;
const MAX_PUBLIC_PROFILE_CACHE_SIZE = 200;

interface CachedProfileEntry {
  profile: PublicProfile;
  expiresAt: number;
}

const publicProfileCache = new Map<string, CachedProfileEntry>();
const usernameToUidCache = new Map<string, string>();

export function getCachedPublicProfile(uid: string): PublicProfile | null {
  if (!uid) return null;
  const entry = publicProfileCache.get(uid);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    publicProfileCache.delete(uid);
    if (entry.profile.username) {
      usernameToUidCache.delete(entry.profile.username);
    }
    return null;
  }
  return entry.profile;
}

export function setCachedPublicProfile(profile: PublicProfile): void {
  if (!profile?.uid) return;
  if (publicProfileCache.size >= MAX_PUBLIC_PROFILE_CACHE_SIZE && !publicProfileCache.has(profile.uid)) {
    const oldestKey = publicProfileCache.keys().next().value;
    if (typeof oldestKey === "string") {
      const old = publicProfileCache.get(oldestKey);
      if (old?.profile.username) usernameToUidCache.delete(old.profile.username);
      publicProfileCache.delete(oldestKey);
    }
  }
  const existing = publicProfileCache.get(profile.uid);
  if (existing?.profile.username && existing.profile.username !== profile.username) {
    usernameToUidCache.delete(existing.profile.username);
  }
  publicProfileCache.set(profile.uid, {
    profile,
    expiresAt: Date.now() + PUBLIC_PROFILE_CACHE_TTL_MS,
  });
  if (profile.username) {
    usernameToUidCache.set(profile.username.toLowerCase(), profile.uid);
  }
}

export function invalidatePublicProfileCache(uid?: string): void {
  if (!uid) {
    publicProfileCache.clear();
    usernameToUidCache.clear();
    return;
  }
  const existing = publicProfileCache.get(uid);
  if (existing?.profile.username) {
    usernameToUidCache.delete(existing.profile.username.toLowerCase());
  }
  publicProfileCache.delete(uid);
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

const GOOGLE_AVATAR_RE = /^https:\/\/lh[1-6]\.googleusercontent\.com\/[A-Za-z0-9._~:/?#\-@!$&*+,;=%]+$/;

export function formatProfileError(error: unknown, fallback: string, contextPath?: string): string {
  if (!error) return fallback;
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";
  let message = error instanceof Error ? error.message : String(error);

  // Unwrap structured JSON thrown by handleFirestoreError so UI shows clean plain text
  if (message.startsWith("{") && message.includes("\"operationType\"")) {
    try {
      const parsed = JSON.parse(message) as { error?: string; path?: string; authInfo?: { emailVerified?: boolean } };
      if (parsed.authInfo?.emailVerified === false) {
        return "Your Google email address is not verified yet. Please verify it and sign in again.";
      }
      if (parsed.error) {
        message = parsed.error;
      }
      if (parsed.path && !contextPath) {
        contextPath = parsed.path;
      }
    } catch {
      // Keep original message
    }
  }

  if (auth.currentUser && auth.currentUser.emailVerified === false && (code === "permission-denied" || /permission/i.test(message))) {
    return "Your Google email address is not verified yet. Please verify it and sign in again.";
  }

  const label = code ? `[${code}] ` : "";
  if (code === "permission-denied" || /Missing or insufficient permissions/i.test(message)) {
    const where = contextPath ? ` (${contextPath})` : "";
    return `${label}Permission denied while saving${where}. Please double-check your Wildcard Quiz status, username, profile picture, and signed-in Google account, then try again.`;
  }
  if (code === "unavailable" || code === "deadline-exceeded" || /offline/i.test(message)) {
    return `${label}Could not reach the database right now. Check your connection and try again.`;
  }
  if (message.trim()) {
    return code && !message.includes(code) ? `${label}${message}` : message;
  }
  return fallback;
}

const QUIZ_PASS_CACHE_PREFIX = "bananabot_snippet_quiz_passed_v1_";

export function hasCachedQuizPass(uid?: string | null): boolean {
  if (!uid) return false;
  try {
    return localStorage.getItem(`${QUIZ_PASS_CACHE_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

export function setCachedQuizPass(uid?: string | null): void {
  if (!uid) return;
  try {
    localStorage.setItem(`${QUIZ_PASS_CACHE_PREFIX}${uid}`, "1");
  } catch {
    // Ignore storage quota/privacy failures
  }
}

export function clearCachedQuizPass(uid?: string | null): void {
  if (!uid) return;
  try {
    localStorage.removeItem(`${QUIZ_PASS_CACHE_PREFIX}${uid}`);
  } catch {
    // Ignore storage failures
  }
}

export function hasPassedSnippetQuiz(
  privateAccount: PrivateAccount | null | undefined,
  isAdmin: boolean,
  uid?: string | null
): boolean {
  if (isAdmin) return true;
  if (privateAccount?.snippetQuizPassed === true) return true;
  // Legacy members who joined via an invite code stay unlocked
  if (privateAccount?.inviteCodeUsed && privateAccount.inviteCodeUsed.trim() !== "") return true;
  return hasCachedQuizPass(uid);
}

export function hasActiveSnippetAccess({
  user,
  privateAccount,
  publicProfile,
  isAdmin,
}: {
  user: { uid: string } | null | undefined;
  privateAccount: PrivateAccount | null | undefined;
  publicProfile: PublicProfile | null | undefined;
  isAdmin: boolean;
}): boolean {
  if (!user) return false;
  if (isAdmin) return Boolean(publicProfile);
  if (!privateAccount || privateAccount.status !== "active") return false;
  if (!publicProfile) return false;
  return (
    privateAccount.snippetQuizPassed === true ||
    Boolean(privateAccount.inviteCodeUsed && privateAccount.inviteCodeUsed.trim() !== "")
  );
}

export async function markSnippetQuizPassed(uid: string): Promise<{ updatedAccount: boolean }> {
  if (!uid) throw new Error("You need to be signed in to save your quiz result.");
  setCachedQuizPass(uid);

  const privRef = doc(db, "users", uid, "private", "account");
  const snap = await getDoc(privRef).catch(() => null);
  if (snap && snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    if (data.status === "suspended") {
      throw new Error("Your community profile is currently suspended.");
    }
    if (data.snippetQuizPassed !== true) {
      await updateDoc(privRef, {
        snippetQuizPassed: true,
        snippetQuizPassedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { updatedAccount: true };
  }
  return { updatedAccount: false };
}

export function validateUsernameClient(raw: string): { ok: boolean; normalized: string; error?: string } {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 3) return { ok: false, normalized, error: "Username must be at least 3 characters." };
  if (normalized.length > 20) return { ok: false, normalized, error: "Username must be 20 characters or fewer." };
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return { ok: false, normalized, error: "Use only lowercase letters, numbers, and underscores." };
  }
  if (RESERVED_USERNAMES_CLIENT.has(normalized)) {
    return { ok: false, normalized, error: "That username is reserved." };
  }
  return { ok: true, normalized };
}

export function mapPublicProfile(id: string, data: Record<string, unknown>): PublicProfile {
  return {
    uid: typeof data.uid === "string" ? data.uid : id,
    username: typeof data.username === "string" ? data.username : "",
    displayName: typeof data.displayName === "string" ? data.displayName : "Banana Member",
    bio: typeof data.bio === "string" ? data.bio : "",
    avatarType:
      data.avatarType === "banana" ||
      data.avatarType === "upload" ||
      data.avatarType === "google" ||
      data.avatarType === "none"
        ? data.avatarType
        : "banana",
    bananaAvatarId: typeof data.bananaAvatarId === "string" ? data.bananaAvatarId : "classic",
    avatarDataUrl: typeof data.avatarDataUrl === "string" ? data.avatarDataUrl : undefined,
    accentColor:
      data.accentColor === "#F5CE42" ||
      data.accentColor === "#C9A43A" ||
      data.accentColor === "#856B4F" ||
      data.accentColor === "#7EC495" ||
      data.accentColor === "#D96B4D" ||
      data.accentColor === "#8CC4F0"
        ? data.accentColor
        : "#F5CE42",
    profileTheme:
      data.profileTheme === "classic" ||
      data.profileTheme === "yellow-stamp" ||
      data.profileTheme === "espresso" ||
      data.profileTheme === "newsprint"
        ? data.profileTheme
        : "classic",
    snippetCount: typeof data.snippetCount === "number" ? data.snippetCount : 0,
    status: data.status === "suspended" ? "suspended" : "active",
    weeklyPeelOptIn: data.weeklyPeelOptIn === true,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapPrivateAccount(data: Record<string, unknown>): PrivateAccount {
  return {
    uid: String(data.uid || ""),
    email: String(data.email || ""),
    ageConfirmedAt: toIso(data.ageConfirmedAt),
    rulesAcceptedAt: toIso(data.rulesAcceptedAt),
    snippetQuizPassed: data.snippetQuizPassed === true,
    snippetQuizPassedAt: data.snippetQuizPassedAt ? toIso(data.snippetQuizPassedAt) : undefined,
    inviteCodeUsed: typeof data.inviteCodeUsed === "string" ? data.inviteCodeUsed : undefined,
    status: data.status === "suspended" ? "suspended" : "active",
    usernameChangedAt: data.usernameChangedAt ? toIso(data.usernameChangedAt) : undefined,
    weeklyPeelOptIn: Boolean(data.weeklyPeelOptIn),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapInviteDoc(id: string, data: Record<string, unknown>): InviteCodeDoc {
  return {
    code: typeof data.code === "string" ? data.code : id,
    label: typeof data.label === "string" ? data.label : "",
    maxUses: typeof data.maxUses === "number" ? data.maxUses : 1,
    usedCount: typeof data.usedCount === "number" ? data.usedCount : 0,
    status:
      data.status === "used" || data.status === "cancelled" ? data.status : "active",
    createdBy: String(data.createdBy || ""),
    lastUsedBy: typeof data.lastUsedBy === "string" ? data.lastUsedBy : undefined,
    expiresAt: data.expiresAt ? toIso(data.expiresAt) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function loadMyAccountAndProfile(uid: string): Promise<{
  privateAccount: PrivateAccount | null;
  publicProfile: PublicProfile | null;
}> {
  const [privSnap, pubSnap] = await Promise.all([
    getDoc(doc(db, "users", uid, "private", "account")).catch(() => null),
    getDoc(doc(db, "publicProfiles", uid)).catch(() => null),
  ]);
  const publicProfile =
    pubSnap && pubSnap.exists() ? mapPublicProfile(pubSnap.id, pubSnap.data() as Record<string, unknown>) : null;
  if (publicProfile) {
    setCachedPublicProfile(publicProfile);
  }
  return {
    privateAccount: privSnap && privSnap.exists() ? mapPrivateAccount(privSnap.data() as Record<string, unknown>) : null,
    publicProfile,
  };
}

export async function checkUsernameAvailable(username: string, currentUid?: string): Promise<boolean> {
  const check = validateUsernameClient(username);
  if (!check.ok) return false;
  const snap = await getDoc(doc(db, "usernames", check.normalized));
  if (!snap.exists()) return true;
  return Boolean(currentUid && (snap.data() as Record<string, unknown>)?.uid === currentUid);
}

export async function checkInviteCodeValid(rawCode: string): Promise<InviteCodeDoc | null> {
  const code = normalizeInviteCode(rawCode);
  if (!/^[A-Z0-9-]{6,32}$/.test(code)) return null;
  const snap = await getDoc(doc(db, "invites", code));
  if (!snap.exists()) return null;
  const inv = mapInviteDoc(snap.id, snap.data() as Record<string, unknown>);
  if (inv.status !== "active" || inv.usedCount >= inv.maxUses) return null;
  if (inv.expiresAt && Date.parse(inv.expiresAt) < Date.now()) return null;
  return inv;
}

export async function completeOnboardingAndCreateProfile({
  uid,
  email,
  isAdmin,
  snippetQuizPassed,
  username,
  displayName,
  bio,
  avatarType,
  bananaAvatarId,
  avatarDataUrl,
  accentColor,
  profileTheme,
  weeklyPeelOptIn,
}: {
  uid: string;
  email: string;
  isAdmin: boolean;
  snippetQuizPassed?: boolean;
  username: string;
  displayName: string;
  bio: string;
  avatarType: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  accentColor: ProfileAccentColor;
  profileTheme: ProfileThemeId;
  weeklyPeelOptIn: boolean;
}): Promise<{ privateAccount: PrivateAccount; publicProfile: PublicProfile }> {
  const cleanUser = validateUsernameClient(username);
  if (!cleanUser.ok) throw new Error(cleanUser.error || "Invalid username.");

  if (auth.currentUser && auth.currentUser.emailVerified === false) {
    throw new Error("Your Google email address is not verified yet. Please verify it and sign in again.");
  }

  let effectiveAvatarType: AvatarType = avatarType;
  let effectiveAvatarDataUrl = avatarDataUrl;
  if (effectiveAvatarType === "google") {
    if (!effectiveAvatarDataUrl || !GOOGLE_AVATAR_RE.test(effectiveAvatarDataUrl)) {
      throw new Error("That Google profile photo URL isn't supported. Choose a banana avatar or upload a JPEG, PNG, or WebP picture instead.");
    }
  } else if (effectiveAvatarType === "upload") {
    if (
      !effectiveAvatarDataUrl ||
      effectiveAvatarDataUrl.length > 90000 ||
      !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(effectiveAvatarDataUrl)
    ) {
      throw new Error("That uploaded profile picture isn't valid or is too large. Please re-upload a JPEG, PNG, or WebP image.");
    }
  } else {
    effectiveAvatarDataUrl = undefined;
  }

  const effectiveEmail = (auth.currentUser?.email || email).trim().slice(0, 320);
  if (!effectiveEmail) {
    throw new Error("Could not read your Google email address. Please sign out and sign back in.");
  }

  const privRef = doc(db, "users", uid, "private", "account");
  const pubRef = doc(db, "publicProfiles", uid);
  const unameRef = doc(db, "usernames", cleanUser.normalized);

  let stepPath = `publicProfiles/${uid}`;
  try {
    // Check existing docs so a partial prior state repairs cleanly instead of hitting allow-update failures
    stepPath = `users/${uid}/private/account`;
    const [existingPrivSnap, existingPubSnap, existingUnameSnap] = await Promise.all([
      getDoc(privRef),
      getDoc(pubRef),
      getDoc(unameRef),
    ]);

    const hasPriv = existingPrivSnap.exists();
    const hasPub = existingPubSnap.exists();

    if (hasPriv) {
      const privStatus = (existingPrivSnap.data() as Record<string, unknown>)?.status;
      if (privStatus === "suspended") {
        throw new Error("Your community profile is currently suspended.");
      }
    }

    const existingPubData = hasPub ? (existingPubSnap.data() as Record<string, unknown>) : null;
    const effectiveUsername =
      hasPub && typeof existingPubData?.username === "string" && existingPubData.username
        ? existingPubData.username
        : cleanUser.normalized;

    if (!hasPub && existingUnameSnap.exists()) {
      const unameOwner = (existingUnameSnap.data() as Record<string, unknown>)?.uid;
      if (unameOwner !== uid) {
        throw new Error("That username is already taken. Try another one.");
      }
    }

    const quizOk = isAdmin || Boolean(snippetQuizPassed) || hasCachedQuizPass(uid);
    if (!hasPriv && !quizOk) {
      throw new Error("Pass the 5-question Wildcard Quiz first to unlock Snippets.");
    }

    const batch = writeBatch(db);
    let wroteAnything = false;

    if (!hasPriv) {
      stepPath = `users/${uid}/private/account`;
      const privPayload: Record<string, unknown> = {
        uid,
        email: effectiveEmail,
        ageConfirmedAt: serverTimestamp(),
        rulesAcceptedAt: serverTimestamp(),
        status: "active",
        usernameChangedAt: serverTimestamp(),
        weeklyPeelOptIn: Boolean(weeklyPeelOptIn),
        snippetQuizPassed: true,
        snippetQuizPassedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(privRef, privPayload);
      wroteAnything = true;
    } else if (quizOk) {
      const privData = existingPrivSnap.data() as Record<string, unknown>;
      const hasLegacyInvite = typeof privData.inviteCodeUsed === "string" && privData.inviteCodeUsed.trim() !== "";
      if (privData.snippetQuizPassed !== true && !hasLegacyInvite) {
        stepPath = `users/${uid}/private/account`;
        batch.update(privRef, {
          snippetQuizPassed: true,
          snippetQuizPassedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wroteAnything = true;
      }
    }

    if (!hasPub && !existingUnameSnap.exists()) {
      stepPath = `usernames/${effectiveUsername}`;
      batch.set(unameRef, {
        uid,
        username: effectiveUsername,
        claimedAt: serverTimestamp(),
      });
      wroteAnything = true;
    }

    if (!hasPub) {
      stepPath = `publicProfiles/${uid}`;
      const pubPayload: Record<string, unknown> = {
        uid,
        username: effectiveUsername,
        displayName: displayName.trim().slice(0, 40) || effectiveUsername,
        bio: bio.trim().slice(0, 200),
        avatarType: effectiveAvatarType,
        accentColor,
        profileTheme,
        snippetCount: 0,
        status: "active",
        weeklyPeelOptIn: Boolean(weeklyPeelOptIn),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (effectiveAvatarType === "banana") pubPayload.bananaAvatarId = bananaAvatarId || "classic";
      if ((effectiveAvatarType === "upload" || effectiveAvatarType === "google") && effectiveAvatarDataUrl) {
        pubPayload.avatarDataUrl = effectiveAvatarDataUrl;
      }
      batch.set(pubRef, pubPayload);
      wroteAnything = true;
    }

    if (wroteAnything) {
      stepPath = `onboarding batch (${!hasPriv ? "private/account, " : ""}${!hasPub ? "username, publicProfile" : "repair"})`;
      await batch.commit();
    }
    if (quizOk) setCachedQuizPass(uid);

    let loaded = await loadMyAccountAndProfile(uid);
    if (!loaded.privateAccount || !loaded.publicProfile) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      loaded = await loadMyAccountAndProfile(uid);
    }
    if (!loaded.privateAccount || !loaded.publicProfile) {
      throw new Error("Profile was saved, please refresh the page to finish loading it.");
    }
    return {
      privateAccount: loaded.privateAccount,
      publicProfile: loaded.publicProfile,
    };
  } catch (error) {
    console.error("Onboarding profile creation failed:", { path: stepPath, error });
    throw new Error(formatProfileError(error, "Could not create your profile.", stepPath));
  }
}

export async function updateMyProfile({
  currentProfile,
  username,
  displayName,
  bio,
  avatarType,
  bananaAvatarId,
  avatarDataUrl,
  accentColor,
  profileTheme,
  weeklyPeelOptIn,
}: {
  currentProfile: PublicProfile;
  username: string;
  displayName: string;
  bio: string;
  avatarType: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  accentColor: ProfileAccentColor;
  profileTheme: ProfileThemeId;
  weeklyPeelOptIn: boolean;
}): Promise<{ privateAccount: PrivateAccount | null; publicProfile: PublicProfile | null }> {
  const cleanUser = validateUsernameClient(username);
  if (!cleanUser.ok) throw new Error(cleanUser.error || "Invalid username.");

  const uid = currentProfile.uid;
  const usernameChanged = cleanUser.normalized !== currentProfile.username;

  try {
    const batch = writeBatch(db);
    const pubRef = doc(db, "publicProfiles", uid);
    const privRef = doc(db, "users", uid, "private", "account");

    if (usernameChanged) {
      const nextUnameRef = doc(db, "usernames", cleanUser.normalized);
      const taken = await getDoc(nextUnameRef);
      if (taken.exists()) {
        throw new Error("That username is already taken.");
      }
      batch.set(nextUnameRef, {
        uid,
        username: cleanUser.normalized,
        claimedAt: serverTimestamp(),
      });
      if (currentProfile.username) {
        batch.delete(doc(db, "usernames", currentProfile.username));
      }
      batch.update(privRef, {
        usernameChangedAt: serverTimestamp(),
        weeklyPeelOptIn: Boolean(weeklyPeelOptIn),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(privRef, {
        weeklyPeelOptIn: Boolean(weeklyPeelOptIn),
        updatedAt: serverTimestamp(),
      });
    }

    const pubUpdates: Record<string, unknown> = {
      username: cleanUser.normalized,
      displayName: displayName.trim().slice(0, 40) || cleanUser.normalized,
      bio: bio.trim().slice(0, 200),
      avatarType,
      accentColor,
      profileTheme,
      avatarDataUrl:
        (avatarType === "upload" || avatarType === "google") && avatarDataUrl
          ? avatarDataUrl
          : "",
      weeklyPeelOptIn: Boolean(weeklyPeelOptIn),
      updatedAt: serverTimestamp(),
    };
    if (avatarType === "banana") pubUpdates.bananaAvatarId = bananaAvatarId || "classic";
    batch.update(pubRef, pubUpdates);

    await batch.commit();
    invalidatePublicProfileCache(uid);
    return loadMyAccountAndProfile(uid);
  } catch (error) {
    console.error("Profile update failed:", { uid, error });
    throw new Error(formatProfileError(error, "Could not update your profile.", `publicProfiles/${uid}`));
  }
}

export async function setWeeklyPeelOptIn(uid: string, optIn: boolean): Promise<void> {
  const value = Boolean(optIn);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "users", uid, "private", "account"), {
      weeklyPeelOptIn: value,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "publicProfiles", uid), {
      weeklyPeelOptIn: value,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    invalidatePublicProfileCache(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function getPublicProfileByUsername(rawUsername: string): Promise<PublicProfile | null> {
  const clean = rawUsername.trim().toLowerCase().replace(/^@/, "");
  if (!/^[a-z0-9_]{3,20}$/.test(clean)) return null;
  const cachedUid = usernameToUidCache.get(clean);
  if (cachedUid) {
    const cached = getCachedPublicProfile(cachedUid);
    if (cached && cached.username === clean) return cached;
  }
  try {
    const q = query(
      collection(db, "publicProfiles"),
      where("username", "==", clean),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const mapped = mapPublicProfile(d.id, d.data() as Record<string, unknown>);
    setCachedPublicProfile(mapped);
    return mapped;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `publicProfiles/${clean}`);
  }
}

// ==================== ADMIN INVITE MANAGEMENT ====================
export function generateInviteCodeString(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `BN-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export async function listAllInvites(): Promise<InviteCodeDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, "invites"), limit(100)));
    return snap.docs
      .map((d) => mapInviteDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "invites");
  }
}

export async function createInviteCode({
  adminUid,
  label,
  maxUses,
  expiresInDays,
}: {
  adminUid: string;
  label: string;
  maxUses: number;
  expiresInDays?: number;
}): Promise<InviteCodeDoc> {
  const code = generateInviteCodeString();
  const payload: Record<string, unknown> = {
    code,
    label: label.trim().slice(0, 80) || "Member invite",
    maxUses: Math.min(500, Math.max(1, Math.round(maxUses || 1))),
    usedCount: 0,
    status: "active",
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (expiresInDays && expiresInDays > 0) {
    payload.expiresAt = Timestamp.fromDate(new Date(Date.now() + expiresInDays * 86_400_000));
  }
  try {
    await setDoc(doc(db, "invites", code), payload);
    const snap = await getDoc(doc(db, "invites", code));
    return mapInviteDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invites/${code}`);
  }
}

export async function cancelInviteCode(code: string): Promise<void> {
  const clean = normalizeInviteCode(code);
  try {
    await updateDoc(doc(db, "invites", clean), {
      status: "cancelled",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invites/${clean}`);
  }
}

// ==================== ACCOUNT DELETION CLEANUP ====================
export async function deleteAllMyAccountData(
  uid: string,
  username?: string | null
): Promise<void> {
  try {
    // 1. Delete chat sessions and their messages
    const sessSnap = await getDocs(
      query(collection(db, "users", uid, "sessions"), where("ownerId", "==", uid), limit(100))
    );
    for (const sDoc of sessSnap.docs) {
      const msgSnap = await getDocs(
        query(
          collection(db, "users", uid, "sessions", sDoc.id, "messages"),
          where("ownerId", "==", uid),
          limit(240)
        )
      );
      const b = writeBatch(db);
      for (const m of msgSnap.docs) b.delete(m.ref);
      b.delete(sDoc.ref);
      await b.commit();
    }

    // 1b. Delete user's own blocks, mutes, and authored snippets (while private/account is still active)
    const [blockSnap, muteSnap, mySnipSnap] = await Promise.all([
      getDocs(query(collection(db, "users", uid, "blocks"), limit(200))).catch(() => null),
      getDocs(query(collection(db, "users", uid, "mutes"), limit(200))).catch(() => null),
      getDocs(query(collection(db, "snippets"), where("authorId", "==", uid), where("visibility", "==", "active"), limit(100))).catch(() => null),
    ]);
    const extraDeletes: Array<Promise<unknown>> = [];
    if (blockSnap) blockSnap.docs.forEach((d) => extraDeletes.push(deleteDoc(d.ref).catch(() => undefined)));
    if (muteSnap) muteSnap.docs.forEach((d) => extraDeletes.push(deleteDoc(d.ref).catch(() => undefined)));
    if (mySnipSnap) mySnipSnap.docs.forEach((d) => extraDeletes.push(deleteDoc(d.ref).catch(() => undefined)));
    await Promise.all(extraDeletes);

    // 2. Delete preferences, legacy profile, private account, public profile, and username lock
    const cleanupDeletes = [
      deleteDoc(doc(db, "users", uid, "preferences", "main")).catch(() => undefined),
      deleteDoc(doc(db, "users", uid, "profile", "info")).catch(() => undefined),
      deleteDoc(doc(db, "users", uid, "private", "account")).catch(() => undefined),
      deleteDoc(doc(db, "publicProfiles", uid)).catch(() => undefined),
    ];
    if (username) {
      cleanupDeletes.push(deleteDoc(doc(db, "usernames", username)).catch(() => undefined));
    }
    await Promise.all(cleanupDeletes);
    invalidatePublicProfileCache(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

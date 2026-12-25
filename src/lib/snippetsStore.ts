import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  type QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  getCachedPublicProfile,
  invalidatePublicProfileCache,
  mapPublicProfile,
  setCachedPublicProfile,
} from "./profileStore";
import {
  FIRESTORE_DOC_LIMIT_ERROR,
  isSafeSnippetImageDataUrl,
  SNIPPET_IMAGE_MAX_ALT_LEN,
} from "./snippetImageUpload";
import { inferSnideoMimeFromDataUrl, isSafeSnippetVideoDataUrl } from "./memeVideoUpload";
import {
  normalizePersonaAvatar,
  normalizePersonaColor,
  normalizePersonaHandle,
  PERSONA_HANDLE_RE,
  PERSONA_ID_RE,
  PERSONA_MAX_BADGE_LEN,
  PERSONA_MAX_NAME_LEN,
} from "./housePersonas";
import type {
  BlockEntryDoc,
  ContentVisibility,
  HousePersonaDoc,
  ModerationReportDoc,
  MuteEntryDoc,
  PublicProfile,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  SnideoMimeType,
  SnippetCategory,
  SnippetCommentDoc,
  SnippetDoc,
  SnippetTopic,
} from "../types";

export const SNIPPETS_PAGE_SIZE = 10;
export const COMMENTS_PAGE_SIZE = 30;
export const SEARCH_PAGE_SIZE = 10;
export const SEARCH_SCAN_LIMIT = 40;

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function isMissingIndexError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "failed-precondition" || msg.includes("requires an index");
}

function mapTopic(raw: unknown): SnippetTopic {
  if (
    raw === "general" ||
    raw === "shower-thought" ||
    raw === "code" ||
    raw === "art" ||
    raw === "music" ||
    raw === "question" ||
    raw === "banana" ||
    raw === "meme"
  ) {
    return raw;
  }
  return "general";
}

function mapVisibility(raw: unknown): ContentVisibility {
  if (raw === "hidden" || raw === "removed") return raw;
  return "active";
}

function mapAvatarType(raw: unknown): "banana" | "upload" | "google" | "none" {
  if (raw === "upload" || raw === "google" || raw === "none") return raw;
  return "banana";
}

function mapAccent(raw: unknown): SnippetDoc["authorAccentColor"] {
  if (
    raw === "#F5CE42" ||
    raw === "#C9A43A" ||
    raw === "#856B4F" ||
    raw === "#7EC495" ||
    raw === "#D96B4D" ||
    raw === "#8CC4F0"
  ) {
    return raw;
  }
  return "#F5CE42";
}

export function buildSearchTokens({
  content,
  authorUsername,
  authorDisplayName,
  displayAuthorHandle,
  displayAuthorName,
  topic,
}: {
  content: string;
  authorUsername: string;
  authorDisplayName: string;
  displayAuthorHandle?: string;
  displayAuthorName?: string;
  topic: SnippetTopic;
}): string[] {
  const raw = `${content} ${authorUsername} ${authorDisplayName} ${displayAuthorHandle || ""} ${displayAuthorName || ""} ${topic}`.toLowerCase();
  const parts = raw.split(/[^a-z0-9_]+/).filter((t) => t.length >= 2 && t.length <= 32);
  return Array.from(new Set(parts)).slice(0, 30);
}

export function filterVisibleSnippets(
  items: SnippetDoc[],
  {
    blockedUids,
    mutedUids,
    profilesCache,
    includeNonActive = false,
  }: {
    blockedUids: Set<string>;
    mutedUids: Set<string>;
    profilesCache: Record<string, PublicProfile>;
    includeNonActive?: boolean;
  }
): SnippetDoc[] {
  return items.filter((s) => {
    if (!includeNonActive && s.visibility !== "active") return false;
    if (blockedUids.has(s.authorId) || mutedUids.has(s.authorId)) return false;
    const author = profilesCache[s.authorId];
    if (author && author.status === "suspended") return false;
    return true;
  });
}

export function mapSnippet(id: string, data: Record<string, unknown>): SnippetDoc {
  const rawMime =
    data.videoMimeType === "video/mp4" || data.videoMimeType === "video/webm"
      ? data.videoMimeType
      : inferSnideoMimeFromDataUrl(data.videoData);
  const safeVideoData =
    rawMime && isSafeSnippetVideoDataUrl(data.videoData, rawMime, { allowAdminSize: true })
      ? data.videoData
      : undefined;
  const isPersonaPost =
    data.isPersonaPost === true &&
    typeof data.displayAuthorId === "string" &&
    PERSONA_ID_RE.test(data.displayAuthorId) &&
    typeof data.displayAuthorName === "string" &&
    data.displayAuthorName.trim().length > 0 &&
    typeof data.displayAuthorHandle === "string" &&
    PERSONA_HANDLE_RE.test(normalizePersonaHandle(data.displayAuthorHandle));

  const topic = mapTopic(data.topic);
  return {
    id: typeof data.id === "string" ? data.id : id,
    authorId: String(data.authorId || ""),
    authorUsername: String(data.authorUsername || ""),
    authorDisplayName: String(data.authorDisplayName || "Member"),
    authorAvatarType: mapAvatarType(data.authorAvatarType),
    authorBananaAvatarId: typeof data.authorBananaAvatarId === "string" ? data.authorBananaAvatarId : undefined,
    authorAccentColor: mapAccent(data.authorAccentColor),
    isPersonaPost: isPersonaPost || undefined,
    displayAuthorId: isPersonaPost ? String(data.displayAuthorId) : undefined,
    displayAuthorName: isPersonaPost
      ? String(data.displayAuthorName).trim().slice(0, PERSONA_MAX_NAME_LEN)
      : undefined,
    displayAuthorHandle: isPersonaPost
      ? normalizePersonaHandle(String(data.displayAuthorHandle))
      : undefined,
    displayAuthorAvatar: isPersonaPost ? normalizePersonaAvatar(data.displayAuthorAvatar) : undefined,
    displayAuthorColor: isPersonaPost ? normalizePersonaColor(data.displayAuthorColor) : undefined,
    displayAuthorBadge:
      isPersonaPost && typeof data.displayAuthorBadge === "string" && data.displayAuthorBadge.trim()
        ? data.displayAuthorBadge.trim().slice(0, PERSONA_MAX_BADGE_LEN)
        : undefined,
    topic,
    category: data.category === "meme" ? "meme" : data.category === "snippet" ? "snippet" : undefined,
    isMeme: data.isMeme === true || topic === "meme",
    content: String(data.content || ""),
    visibility: mapVisibility(data.visibility),
    edited: Boolean(data.edited),
    editedAt: data.editedAt ? toIso(data.editedAt) : undefined,
    searchTokens: Array.isArray(data.searchTokens)
      ? data.searchTokens.filter((t): t is string => typeof t === "string").slice(0, 30)
      : undefined,
    isDemo: data.isDemo === true,
    imageData: isSafeSnippetImageDataUrl(data.imageData, { allowAdminSize: true }) ? data.imageData : undefined,
    imageAlt:
      typeof data.imageAlt === "string" && data.imageAlt.trim()
        ? data.imageAlt.trim().slice(0, SNIPPET_IMAGE_MAX_ALT_LEN)
        : undefined,
    videoData: safeVideoData,
    videoMimeType: safeVideoData ? rawMime : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function mapComment(id: string, data: Record<string, unknown>): SnippetCommentDoc {
  return {
    id: typeof data.id === "string" ? data.id : id,
    snippetId: String(data.snippetId || ""),
    authorId: String(data.authorId || ""),
    authorUsername: String(data.authorUsername || ""),
    authorDisplayName: String(data.authorDisplayName || "Member"),
    authorAvatarType: mapAvatarType(data.authorAvatarType),
    authorBananaAvatarId: typeof data.authorBananaAvatarId === "string" ? data.authorBananaAvatarId : undefined,
    authorAccentColor: mapAccent(data.authorAccentColor),
    content: String(data.content || ""),
    visibility: mapVisibility(data.visibility),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function mapReport(id: string, data: Record<string, unknown>): ModerationReportDoc {
  const reasonRaw = data.reason;
  const reason: ReportReason =
    reasonRaw === "harassment" ||
    reasonRaw === "impersonation" ||
    reasonRaw === "private-info" ||
    reasonRaw === "spam"
      ? reasonRaw
      : "other";
  const statusRaw = data.status;
  const status: ReportStatus =
    statusRaw === "actioned" || statusRaw === "dismissed" ? statusRaw : "open";
  const targetTypeRaw = data.targetType;
  const targetType: ReportTargetType =
    targetTypeRaw === "comment" || targetTypeRaw === "profile" ? targetTypeRaw : "snippet";

  return {
    id: typeof data.id === "string" ? data.id : id,
    reporterId: String(data.reporterId || ""),
    reporterUsername: String(data.reporterUsername || ""),
    targetType,
    targetId: String(data.targetId || ""),
    snippetId: typeof data.snippetId === "string" ? data.snippetId : undefined,
    targetAuthorId: String(data.targetAuthorId || ""),
    targetUsername: typeof data.targetUsername === "string" ? data.targetUsername : undefined,
    reason,
    details: String(data.details || ""),
    status,
    resolutionNote: typeof data.resolutionNote === "string" ? data.resolutionNote : undefined,
    resolvedBy: typeof data.resolvedBy === "string" ? data.resolvedBy : undefined,
    resolvedAt: data.resolvedAt ? toIso(data.resolvedAt) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

// ==================== SNIPPET CRUD ====================
export async function createSnippet({
  authorProfile,
  content,
  topic,
  category,
  isMeme,
  imageData,
  imageAlt,
  videoData,
  videoMimeType,
  isDemo,
  isAdmin,
  persona,
  personaBadgeLabel,
}: {
  authorProfile: PublicProfile;
  content: string;
  topic: SnippetTopic;
  category?: SnippetCategory;
  isMeme?: boolean;
  imageData?: string;
  imageAlt?: string;
  videoData?: string;
  videoMimeType?: SnideoMimeType;
  isDemo?: boolean;
  isAdmin?: boolean;
  persona?: HousePersonaDoc | null;
  personaBadgeLabel?: string;
}): Promise<SnippetDoc> {
  const id = makeDocId(isMeme || topic === "meme" ? "mem" : "snp");
  const trimmed = content.slice(0, 280);
  const usePersona = isAdmin === true && Boolean(persona);
  const personaHandle = usePersona ? normalizePersonaHandle(persona!.handle) : "";
  const personaName = usePersona ? persona!.displayName.trim().slice(0, PERSONA_MAX_NAME_LEN) : "";
  const cleanPersonaBadge = usePersona
    ? (personaBadgeLabel ?? (persona!.showBadge ? persona!.badgeLabel || "" : "")).trim().slice(0, PERSONA_MAX_BADGE_LEN)
    : "";

  const searchTokens = buildSearchTokens({
    content: trimmed,
    authorUsername: authorProfile.username,
    authorDisplayName: authorProfile.displayName,
    displayAuthorHandle: usePersona ? personaHandle : undefined,
    displayAuthorName: usePersona ? personaName : undefined,
    topic,
  });
  const payload: Record<string, unknown> = {
    id,
    authorId: authorProfile.uid,
    authorUsername: authorProfile.username,
    authorDisplayName: authorProfile.displayName.slice(0, 40),
    authorAvatarType: authorProfile.avatarType,
    authorAccentColor: authorProfile.accentColor,
    topic,
    content: trimmed,
    visibility: "active",
    edited: false,
    searchTokens,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (usePersona && persona) {
    if (!PERSONA_ID_RE.test(persona.id) || !PERSONA_HANDLE_RE.test(personaHandle) || !personaName) {
      throw new Error("Invalid House Persona details. Please check its name and handle.");
    }
    payload.isPersonaPost = true;
    payload.displayAuthorId = persona.id;
    payload.displayAuthorName = personaName;
    payload.displayAuthorHandle = personaHandle;
    payload.displayAuthorAvatar = normalizePersonaAvatar(persona.avatar);
    payload.displayAuthorColor = normalizePersonaColor(persona.color);
    if (cleanPersonaBadge) {
      payload.displayAuthorBadge = cleanPersonaBadge;
    }
  }
  if (category) {
    payload.category = category;
  }
  if (isMeme === true || topic === "meme") {
    payload.isMeme = true;
    if (!payload.category) payload.category = "meme";
  }
  if (authorProfile.avatarType === "banana") {
    payload.authorBananaAvatarId = authorProfile.bananaAvatarId || "classic";
  }
  if (imageData) {
    if (!isSafeSnippetImageDataUrl(imageData, { allowAdminSize: isAdmin === true })) {
      throw new Error("Invalid or unsupported image attachment.");
    }
    payload.imageData = imageData;
    const cleanAlt = (imageAlt || "").trim().slice(0, SNIPPET_IMAGE_MAX_ALT_LEN);
    if (cleanAlt) payload.imageAlt = cleanAlt;
  }
  if (videoData || videoMimeType) {
    if (!videoMimeType || !isSafeSnippetVideoDataUrl(videoData, videoMimeType, { allowAdminSize: isAdmin === true })) {
      throw new Error("Invalid or unsupported snideo attachment.");
    }
    payload.videoData = videoData;
    payload.videoMimeType = videoMimeType;
  }
  if (!trimmed && !payload.imageData && !payload.videoData) {
    throw new Error("Add a caption, meme image, or short snideo before posting.");
  }
  if (isDemo === true) {
    payload.isDemo = true;
  }
  try {
    const ref = doc(db, "snippets", id);
    await setDoc(ref, payload);
    const snap = await getDoc(ref);
    return mapSnippet(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    const errText = error instanceof Error ? error.message : String(error || "");
    const errCode =
      typeof error === "object" && error !== null && "code" in error && typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : "";
    if (
      errCode === "resource-exhausted" ||
      /exceeds the maximum allowed size|maximum size of|1,?048,?576|1\s*mib|document.*too large|invalid-argument.*size/i.test(
        errText
      )
    ) {
      throw new Error(FIRESTORE_DOC_LIMIT_ERROR);
    }
    handleFirestoreError(error, OperationType.CREATE, `snippets/${id}`);
  }
}

export async function updateSnippetContent(
  snippetId: string,
  content: string,
  existingMeta?: Pick<
    SnippetDoc,
    "authorUsername" | "authorDisplayName" | "displayAuthorHandle" | "displayAuthorName" | "topic"
  >
): Promise<SnippetDoc> {
  const ref = doc(db, "snippets", snippetId);
  const trimmed = content.slice(0, 280);
  try {
    const updates: Record<string, unknown> = {
      content: trimmed,
      edited: true,
      editedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingMeta) {
      updates.searchTokens = buildSearchTokens({
        content: trimmed,
        authorUsername: existingMeta.authorUsername,
        authorDisplayName: existingMeta.authorDisplayName,
        displayAuthorHandle: existingMeta.displayAuthorHandle,
        displayAuthorName: existingMeta.displayAuthorName,
        topic: existingMeta.topic,
      });
    }
    await updateDoc(ref, updates);
    const snap = await getDoc(ref);
    return mapSnippet(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `snippets/${snippetId}`);
  }
}

export async function deleteSnippetDoc(snippetId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "snippets", snippetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `snippets/${snippetId}`);
  }
}

// ==================== LIKES (STRICTLY ONE PER USER PER SNIPPET) ====================
export async function getLikeStatusAndCount(
  snippetId: string,
  myUid: string | null
): Promise<{ liked: boolean; count: number }> {
  try {
    const countPromise = getCountFromServer(collection(db, "snippets", snippetId, "likes"))
      .then((snap) => snap.data().count)
      .catch(() => 0);
    const likedPromise = myUid
      ? getDoc(doc(db, "snippets", snippetId, "likes", myUid))
          .then((snap) => snap.exists())
          .catch(() => false)
      : Promise.resolve(false);
    const [count, liked] = await Promise.all([countPromise, likedPromise]);
    return { liked, count };
  } catch {
    return { liked: false, count: 0 };
  }
}

export async function likeSnippet(snippetId: string, myUid: string): Promise<void> {
  const ref = doc(db, "snippets", snippetId, "likes", myUid);
  try {
    await setDoc(ref, {
      snippetId,
      userId: myUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `snippets/${snippetId}/likes/${myUid}`);
  }
}

export async function unlikeSnippet(snippetId: string, myUid: string): Promise<void> {
  const ref = doc(db, "snippets", snippetId, "likes", myUid);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `snippets/${snippetId}/likes/${myUid}`);
  }
}

// ==================== SNIPPET FEEDS, SEARCH & COUNTS ====================
export interface SnippetFeedPage {
  snippets: SnippetDoc[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  usedIndexFallback: boolean;
}

export async function listActiveSnippetsPage({
  topic,
  authorId,
  cursor,
  pageSize = SNIPPETS_PAGE_SIZE,
}: {
  topic?: SnippetTopic | "all";
  authorId?: string;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
} = {}): Promise<SnippetFeedPage> {
  try {
    const constraints = [where("visibility", "==", "active")];
    if (authorId) constraints.push(where("authorId", "==", authorId));
    if (topic && topic !== "all") constraints.push(where("topic", "==", topic));

    const q = cursor
      ? query(
          collection(db, "snippets"),
          ...constraints,
          orderBy("createdAt", "desc"),
          startAfter(cursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, "snippets"),
          ...constraints,
          orderBy("createdAt", "desc"),
          limit(pageSize + 1)
        );

    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      snippets: docs.map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>)),
      lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
      usedIndexFallback: false,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const fallbackConstraints = [where("visibility", "==", "active")];
      if (authorId) fallbackConstraints.push(where("authorId", "==", authorId));
      if (topic && topic !== "all") fallbackConstraints.push(where("topic", "==", topic));
      const snap = await getDocs(
        query(collection(db, "snippets"), ...fallbackConstraints, limit(60))
      );
      const sorted = snap.docs
        .map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      return {
        snippets: sorted,
        lastCursor: null,
        hasMore: false,
        usedIndexFallback: true,
      };
    }
    handleFirestoreError(error, OperationType.LIST, "snippets");
  }
}

export async function searchActiveSnippetsPage({
  text,
  username,
  topic = "all",
  cursor,
  pageSize = SEARCH_PAGE_SIZE,
}: {
  text?: string;
  username?: string;
  topic?: SnippetTopic | "all";
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
}): Promise<SnippetFeedPage> {
  const cleanUser = (username || "").trim().toLowerCase().replace(/^@/, "");
  const cleanText = (text || "").trim().toLowerCase();
  const terms = cleanText
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // Username-targeted search uses exact Firestore equality (works on both old & new Snippets)
  if (cleanUser) {
    if (!/^[a-z0-9_]{1,20}$/.test(cleanUser)) {
      return { snippets: [], lastCursor: null, hasMore: false, usedIndexFallback: false };
    }
    try {
      const constraints = [
        where("visibility", "==", "active"),
        where("authorUsername", "==", cleanUser),
      ];
      if (topic && topic !== "all") constraints.push(where("topic", "==", topic));
      const q = cursor
        ? query(
            collection(db, "snippets"),
            ...constraints,
            orderBy("createdAt", "desc"),
            startAfter(cursor),
            limit(pageSize + 1)
          )
        : query(
            collection(db, "snippets"),
            ...constraints,
            orderBy("createdAt", "desc"),
            limit(pageSize + 1)
          );
      const snap = await getDocs(q);
      const hasMore = snap.docs.length > pageSize;
      const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      let items = docs
        .map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>))
        .filter((s) => !s.isPersonaPost);
      if (terms.length > 0) {
        items = items.filter((s) => {
          const hay = `${s.content} ${s.authorDisplayName} ${s.authorUsername} ${s.displayAuthorName || ""} ${s.displayAuthorHandle || ""} ${s.topic}`.toLowerCase();
          return terms.every((t) => hay.includes(t));
        });
      }
      return {
        snippets: items,
        lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
        hasMore,
        usedIndexFallback: false,
      };
    } catch (error) {
      if (isMissingIndexError(error)) {
        const fb = [
          where("visibility", "==", "active"),
          where("authorUsername", "==", cleanUser),
        ];
        if (topic && topic !== "all") fb.push(where("topic", "==", topic));
        const snap = await getDocs(query(collection(db, "snippets"), ...fb, limit(60)));
        let items = snap.docs
          .map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>))
          .filter((s) => !s.isPersonaPost)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        if (terms.length > 0) {
          items = items.filter((s) => {
            const hay = `${s.content} ${s.authorDisplayName} ${s.authorUsername} ${s.displayAuthorName || ""} ${s.displayAuthorHandle || ""} ${s.topic}`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          });
        }
        return { snippets: items, lastCursor: null, hasMore: false, usedIndexFallback: true };
      }
      handleFirestoreError(error, OperationType.LIST, "snippets");
    }
  }

  // Text & topic search: scans bounded chunks of active Snippets (strictly visibility == "active")
  // so both Stage 3 (without searchTokens) and Stage 4 Snippets match accurately.
  try {
    const constraints = [where("visibility", "==", "active")];
    if (topic && topic !== "all") constraints.push(where("topic", "==", topic));
    const q = cursor
      ? query(
          collection(db, "snippets"),
          ...constraints,
          orderBy("createdAt", "desc"),
          startAfter(cursor),
          limit(SEARCH_SCAN_LIMIT)
        )
      : query(
          collection(db, "snippets"),
          ...constraints,
          orderBy("createdAt", "desc"),
          limit(SEARCH_SCAN_LIMIT)
        );
    const snap = await getDocs(q);
    const docs = snap.docs;
    const rawItems = docs.map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>));
    const matched =
      terms.length === 0
        ? rawItems
        : rawItems.filter((s) => {
            const hay = `${s.content} ${s.authorDisplayName} ${s.authorUsername} ${s.displayAuthorName || ""} ${s.displayAuthorHandle || ""} ${s.topic}`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          });
    return {
      snippets: matched,
      lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore: docs.length === SEARCH_SCAN_LIMIT,
      usedIndexFallback: false,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const fb = [where("visibility", "==", "active")];
      if (topic && topic !== "all") fb.push(where("topic", "==", topic));
      const snap = await getDocs(query(collection(db, "snippets"), ...fb, limit(60)));
      const rawItems = snap.docs
        .map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const matched =
        terms.length === 0
          ? rawItems
          : rawItems.filter((s) => {
              const hay = `${s.content} ${s.authorDisplayName} ${s.authorUsername} ${s.displayAuthorName || ""} ${s.displayAuthorHandle || ""} ${s.topic}`.toLowerCase();
              return terms.every((t) => hay.includes(t));
            });
      return { snippets: matched, lastCursor: null, hasMore: false, usedIndexFallback: true };
    }
    handleFirestoreError(error, OperationType.LIST, "snippets");
  }
}

export async function getActiveSnippetCountForUser(authorId: string): Promise<number> {
  try {
    const q = query(
      collection(db, "snippets"),
      where("visibility", "==", "active"),
      where("authorId", "==", authorId)
    );
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function getBunchCounts(
  topics: SnippetTopic[]
): Promise<Partial<Record<SnippetTopic, number>>> {
  const entries = await Promise.all(
    topics.map(async (topic) => {
      try {
        const q = query(
          collection(db, "snippets"),
          where("visibility", "==", "active"),
          where("topic", "==", topic)
        );
        const snap = await getCountFromServer(q);
        return [topic, snap.data().count] as const;
      } catch {
        return [topic, 0] as const;
      }
    })
  );
  const counts: Partial<Record<SnippetTopic, number>> = {};
  for (const [topic, count] of entries) {
    counts[topic] = count;
  }
  return counts;
}

export interface WeeklyPeelEntry {
  snippet: SnippetDoc;
  likeCount: number;
  commentCount: number;
  score: number;
}

export interface WeeklyPeelRecap {
  entries: WeeklyPeelEntry[];
  featuredBunches: Array<{ topic: SnippetTopic; count: number }>;
  profilesCache: Record<string, PublicProfile>;
  eligibleCount: number;
  windowStartIso: string;
  windowEndIso: string;
  usedIndexFallback: boolean;
}

const WEEKLY_PEEL_WINDOW_MS = 7 * 86_400_000;
const WEEKLY_PEEL_SCAN_LIMIT = 60;

/**
 * Pure filter ensuring The Weekly Peel strictly includes ONLY active Snippets
 * authored by active members who explicitly opted in (weeklyPeelOptIn === true),
 * while respecting the viewer's private block and mute lists.
 */
export function filterWeeklyPeelEligibleSnippets(
  items: SnippetDoc[],
  {
    blockedUids,
    mutedUids,
    profilesCache,
    nowMs = Date.now(),
  }: {
    blockedUids: Set<string>;
    mutedUids: Set<string>;
    profilesCache: Record<string, PublicProfile>;
    nowMs?: number;
  }
): SnippetDoc[] {
  const cutoffMs = nowMs - WEEKLY_PEEL_WINDOW_MS;
  return items.filter((s) => {
    if (s.visibility !== "active") return false;
    const ts = Date.parse(s.createdAt);
    if (!Number.isFinite(ts) || ts < cutoffMs) return false;
    if (blockedUids.has(s.authorId) || mutedUids.has(s.authorId)) return false;
    const author = profilesCache[s.authorId];
    // Strict opt-in gate: missing profile, suspended account, or opt-in !== true are excluded.
    if (!author || author.status !== "active" || author.weeklyPeelOptIn !== true) {
      return false;
    }
    return true;
  });
}

export async function loadWeeklyPeelRecap({
  blockedUids,
  mutedUids,
  maxFeatured = 6,
}: {
  blockedUids: Set<string>;
  mutedUids: Set<string>;
  maxFeatured?: number;
}): Promise<WeeklyPeelRecap> {
  const nowMs = Date.now();
  const windowEndIso = new Date(nowMs).toISOString();
  const windowStartIso = new Date(nowMs - WEEKLY_PEEL_WINDOW_MS).toISOString();

  let rawSnippets: SnippetDoc[] = [];
  let usedIndexFallback = false;

  try {
    const snap = await getDocs(
      query(
        collection(db, "snippets"),
        where("visibility", "==", "active"),
        orderBy("createdAt", "desc"),
        limit(WEEKLY_PEEL_SCAN_LIMIT)
      )
    );
    rawSnippets = snap.docs.map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (isMissingIndexError(error)) {
      usedIndexFallback = true;
      const snap = await getDocs(
        query(
          collection(db, "snippets"),
          where("visibility", "==", "active"),
          limit(WEEKLY_PEEL_SCAN_LIMIT)
        )
      );
      rawSnippets = snap.docs
        .map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    } else {
      handleFirestoreError(error, OperationType.LIST, "snippets");
    }
  }

  // Hydrate author profiles strictly to verify active status + explicit weeklyPeelOptIn === true
  const profilesCache = await getProfilesByUids(rawSnippets.map((s) => s.authorId));
  const eligible = filterWeeklyPeelEligibleSnippets(rawSnippets, {
    blockedUids,
    mutedUids,
    profilesCache,
    nowMs,
  });

  // Compute real Bunch breakdown across eligible opted-in posts
  const bunchMap = new Map<SnippetTopic, number>();
  for (const s of eligible) {
    bunchMap.set(s.topic, (bunchMap.get(s.topic) || 0) + 1);
  }
  const featuredBunches = Array.from(bunchMap.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count);

  // Pull real live like and comment counts for up to 20 most recent eligible opted-in posts
  const scoredPool = eligible.slice(0, 20);
  const scoredEntries: WeeklyPeelEntry[] = await Promise.all(
    scoredPool.map(async (snippet) => {
      const [likeInfo, commentCount] = await Promise.all([
        getLikeStatusAndCount(snippet.id, null),
        getActiveCommentCount(snippet.id),
      ]);
      return {
        snippet,
        likeCount: likeInfo.count,
        commentCount,
        score: likeInfo.count * 2 + commentCount,
      };
    })
  );

  scoredEntries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return Date.parse(b.snippet.createdAt) - Date.parse(a.snippet.createdAt);
  });

  return {
    entries: scoredEntries.slice(0, maxFeatured),
    featuredBunches,
    profilesCache,
    eligibleCount: eligible.length,
    windowStartIso,
    windowEndIso,
    usedIndexFallback,
  };
}

export async function getActiveSnippetById(snippetId: string): Promise<SnippetDoc | null> {
  const cleanId = snippetId.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) return null;
  try {
    const snap = await getDoc(doc(db, "snippets", cleanId));
    if (!snap.exists()) return null;
    const mapped = mapSnippet(snap.id, snap.data() as Record<string, unknown>);
    if (mapped.visibility !== "active") return null;
    return mapped;
  } catch {
    return null;
  }
}

export async function getProfilesByUids(uids: string[]): Promise<Record<string, PublicProfile>> {
  const unique = Array.from(new Set(uids.filter(Boolean))).slice(0, 30);
  const out: Record<string, PublicProfile> = {};
  const missing: string[] = [];

  for (const uid of unique) {
    const cached = getCachedPublicProfile(uid);
    if (cached) {
      out[uid] = cached;
    } else {
      missing.push(uid);
    }
  }

  if (missing.length > 0) {
    await Promise.all(
      missing.map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, "publicProfiles", uid));
          if (snap.exists()) {
            const mapped = mapPublicProfile(snap.id, snap.data() as Record<string, unknown>);
            setCachedPublicProfile(mapped);
            out[uid] = mapped;
          }
        } catch {
          // leave unhydrated so card gracefully uses saved display name/avatar type
        }
      })
    );
  }
  return out;
}

export async function listActiveMembers(maxCount = 24): Promise<PublicProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "publicProfiles"), where("status", "==", "active"), limit(maxCount))
    );
    const list = snap.docs
      .map((d) => {
        const mapped = mapPublicProfile(d.id, d.data() as Record<string, unknown>);
        setCachedPublicProfile(mapped);
        return mapped;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "publicProfiles");
  }
}

// ==================== COMMENTS ====================
export async function listSnippetComments(snippetId: string): Promise<SnippetCommentDoc[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, "snippets", snippetId, "comments"),
        where("visibility", "==", "active"),
        orderBy("createdAt", "asc"),
        limit(COMMENTS_PAGE_SIZE)
      )
    );
    return snap.docs.map((d) => mapComment(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(
        query(
          collection(db, "snippets", snippetId, "comments"),
          where("visibility", "==", "active"),
          limit(COMMENTS_PAGE_SIZE)
        )
      );
      return snap.docs
        .map((d) => mapComment(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    }
    handleFirestoreError(error, OperationType.LIST, `snippets/${snippetId}/comments`);
  }
}

export async function getActiveCommentCount(snippetId: string): Promise<number> {
  try {
    const snap = await getCountFromServer(
      query(collection(db, "snippets", snippetId, "comments"), where("visibility", "==", "active"))
    );
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function createSnippetComment({
  snippetId,
  authorProfile,
  content,
}: {
  snippetId: string;
  authorProfile: PublicProfile;
  content: string;
}): Promise<SnippetCommentDoc> {
  const id = makeDocId("cmt");
  const payload: Record<string, unknown> = {
    id,
    snippetId,
    authorId: authorProfile.uid,
    authorUsername: authorProfile.username,
    authorDisplayName: authorProfile.displayName.slice(0, 40),
    authorAvatarType: authorProfile.avatarType,
    authorAccentColor: authorProfile.accentColor,
    content: content.slice(0, 280),
    visibility: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (authorProfile.avatarType === "banana") {
    payload.authorBananaAvatarId = authorProfile.bananaAvatarId || "classic";
  }
  try {
    const ref = doc(db, "snippets", snippetId, "comments", id);
    await setDoc(ref, payload);
    const snap = await getDoc(ref);
    return mapComment(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `snippets/${snippetId}/comments/${id}`);
  }
}

export async function deleteSnippetComment(snippetId: string, commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "snippets", snippetId, "comments", commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `snippets/${snippetId}/comments/${commentId}`);
  }
}

// ==================== BLOCKS & MUTES (PRIVATE) ====================
export async function loadMyBlocksAndMutes(uid: string): Promise<{
  blocks: BlockEntryDoc[];
  mutes: MuteEntryDoc[];
}> {
  const [bSnap, mSnap] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "blocks"), limit(200))).catch(() => null),
    getDocs(query(collection(db, "users", uid, "mutes"), limit(200))).catch(() => null),
  ]);
  const blocks: BlockEntryDoc[] = bSnap
    ? bSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          blockedUid: String(data.blockedUid || d.id),
          blockedUsername: String(data.blockedUsername || ""),
          createdAt: toIso(data.createdAt),
        };
      })
    : [];
  const mutes: MuteEntryDoc[] = mSnap
    ? mSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          mutedUid: String(data.mutedUid || d.id),
          mutedUsername: String(data.mutedUsername || ""),
          createdAt: toIso(data.createdAt),
        };
      })
    : [];
  return { blocks, mutes };
}

export async function blockMember(myUid: string, targetUid: string, targetUsername: string): Promise<void> {
  try {
    await setDoc(doc(db, "users", myUid, "blocks", targetUid), {
      blockedUid: targetUid,
      blockedUsername: targetUsername.slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${myUid}/blocks/${targetUid}`);
  }
}

export async function unblockMember(myUid: string, targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "users", myUid, "blocks", targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${myUid}/blocks/${targetUid}`);
  }
}

export async function muteMember(myUid: string, targetUid: string, targetUsername: string): Promise<void> {
  try {
    await setDoc(doc(db, "users", myUid, "mutes", targetUid), {
      mutedUid: targetUid,
      mutedUsername: targetUsername.slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${myUid}/mutes/${targetUid}`);
  }
}

export async function unmuteMember(myUid: string, targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "users", myUid, "mutes", targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${myUid}/mutes/${targetUid}`);
  }
}

// ==================== REPORTS ====================
export async function submitReport({
  reporterProfile,
  targetType,
  targetId,
  snippetId,
  targetAuthorId,
  targetUsername,
  reason,
  details,
}: {
  reporterProfile: PublicProfile;
  targetType: ReportTargetType;
  targetId: string;
  snippetId?: string;
  targetAuthorId: string;
  targetUsername?: string;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const id = makeDocId("rpt");
  const payload: Record<string, unknown> = {
    id,
    reporterId: reporterProfile.uid,
    reporterUsername: reporterProfile.username.slice(0, 20),
    targetType,
    targetId,
    targetAuthorId,
    reason,
    details: details.trim().slice(0, 500),
    status: "open",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (snippetId) payload.snippetId = snippetId;
  if (targetUsername) payload.targetUsername = targetUsername.slice(0, 20);
  try {
    await setDoc(doc(db, "reports", id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

// ==================== ADMIN MODERATION ====================
export async function adminListReports(statusFilter: ReportStatus | "all" = "open"): Promise<ModerationReportDoc[]> {
  try {
    const q =
      statusFilter === "all"
        ? query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(50))
        : query(
            collection(db, "reports"),
            where("status", "==", statusFilter),
            orderBy("createdAt", "desc"),
            limit(50)
          );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReport(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const q =
        statusFilter === "all"
          ? query(collection(db, "reports"), limit(60))
          : query(collection(db, "reports"), where("status", "==", statusFilter), limit(60));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapReport(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    handleFirestoreError(error, OperationType.LIST, "reports");
  }
}

export async function adminListAllSnippetsForMod(maxCount = 40): Promise<SnippetDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "snippets"), orderBy("createdAt", "desc"), limit(maxCount))
    );
    return snap.docs.map((d) => mapSnippet(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "snippets");
  }
}

export async function adminSetSnippetVisibility(
  snippetId: string,
  visibility: ContentVisibility
): Promise<void> {
  try {
    await updateDoc(doc(db, "snippets", snippetId), {
      visibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `snippets/${snippetId}`);
  }
}

export async function adminSetSnippetDemo(
  snippetId: string,
  isDemo: boolean
): Promise<SnippetDoc> {
  try {
    const ref = doc(db, "snippets", snippetId);
    await updateDoc(ref, {
      isDemo,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return mapSnippet(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `snippets/${snippetId}`);
  }
}

export async function adminSetSnippetPersonaBadge(
  snippetId: string,
  badgeLabel: string
): Promise<SnippetDoc> {
  try {
    const ref = doc(db, "snippets", snippetId);
    await updateDoc(ref, {
      displayAuthorBadge: badgeLabel.trim().slice(0, PERSONA_MAX_BADGE_LEN),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return mapSnippet(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `snippets/${snippetId}`);
  }
}

export async function adminSetCommentVisibility(
  snippetId: string,
  commentId: string,
  visibility: ContentVisibility
): Promise<void> {
  try {
    await updateDoc(doc(db, "snippets", snippetId, "comments", commentId), {
      visibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `snippets/${snippetId}/comments/${commentId}`);
  }
}

export async function adminResolveReport({
  reportId,
  adminUid,
  status,
  resolutionNote,
}: {
  reportId: string;
  adminUid: string;
  status: "actioned" | "dismissed";
  resolutionNote?: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, "reports", reportId), {
      status,
      resolutionNote: (resolutionNote || "").trim().slice(0, 300),
      resolvedBy: adminUid,
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminSetMemberSuspension(targetUid: string, suspended: boolean): Promise<void> {
  const nextStatus = suspended ? "suspended" : "active";
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "users", targetUid, "private", "account"), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "publicProfiles", targetUid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    invalidatePublicProfileCache(targetUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}/private/account`);
  }
}

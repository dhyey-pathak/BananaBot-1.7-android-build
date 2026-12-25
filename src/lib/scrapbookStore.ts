import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { getSnippetAuthorDisplay } from "./housePersonas";
import {
  SCRAPBOOK_LABELS,
  type ScrapbookItemDoc,
  type ScrapbookItemKind,
  type ScrapbookLabel,
  type SnippetDoc,
  type SnippetTopic,
} from "../types";

export const SCRAPBOOK_MAX_ITEMS = 150;

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

function sanitizeIdPart(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/_+/g, "_").slice(0, 100);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

export function getSnippetScrapbookId(snippetId: string): string {
  return `snp_${sanitizeIdPart(snippetId, "s")}`.slice(0, 128);
}

export function getAnswerScrapbookId(messageId: string): string {
  return `ans_${sanitizeIdPart(messageId, "m")}`.slice(0, 128);
}

function normalizeLabel(raw: unknown): ScrapbookLabel {
  if (typeof raw === "string" && (SCRAPBOOK_LABELS as string[]).includes(raw)) {
    return raw as ScrapbookLabel;
  }
  return "Saved";
}

function normalizeTopic(raw: unknown): SnippetTopic | undefined {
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
  return undefined;
}

function mapScrapbookItem(id: string, data: Record<string, unknown>): ScrapbookItemDoc {
  const kind: ScrapbookItemKind = data.kind === "snippet" ? "snippet" : "answer";
  return {
    id: typeof data.id === "string" ? data.id : id,
    ownerId: String(data.ownerId || ""),
    kind,
    sourceId: typeof data.sourceId === "string" ? data.sourceId : undefined,
    sourceUrl: typeof data.sourceUrl === "string" ? data.sourceUrl : undefined,
    authorUsername: typeof data.authorUsername === "string" ? data.authorUsername : undefined,
    authorDisplayName: typeof data.authorDisplayName === "string" ? data.authorDisplayName : undefined,
    topic: normalizeTopic(data.topic),
    content: typeof data.content === "string" ? data.content : "",
    label: normalizeLabel(data.label),
    note: typeof data.note === "string" ? data.note : "",
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function listScrapbookItems(uid: string): Promise<ScrapbookItemDoc[]> {
  const path = `users/${uid}/scrapbook`;
  try {
    const q = query(
      collection(db, "users", uid, "scrapbook"),
      where("ownerId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(SCRAPBOOK_MAX_ITEMS)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapScrapbookItem(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    // Fallback without orderBy in case an environment has delayed single-field metadata
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (msg.includes("requires an index")) {
      const snap = await getDocs(
        query(collection(db, "users", uid, "scrapbook"), where("ownerId", "==", uid), limit(SCRAPBOOK_MAX_ITEMS))
      );
      return snap.docs
        .map((d) => mapScrapbookItem(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function isScrapbookItemSaved(uid: string, itemId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, "users", uid, "scrapbook", itemId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function saveSnippetToScrapbook(
  uid: string,
  snippet: SnippetDoc,
  label: ScrapbookLabel = "Saved"
): Promise<ScrapbookItemDoc> {
  const id = getSnippetScrapbookId(snippet.id);
  const path = `users/${uid}/scrapbook/${id}`;
  const cleanContent = (
    snippet.content.trim() ||
    snippet.imageAlt?.trim() ||
    (snippet.videoData ? "Saved snideo meme" : snippet.imageData ? "Saved meme image" : "Saved Snippet")
  ).slice(0, 12000);
  const sourceId = sanitizeIdPart(snippet.id, "snp").slice(0, 128);
  const sourceUrl = `#/s/${encodeURIComponent(snippet.id)}`.slice(0, 200);
  const author = getSnippetAuthorDisplay(snippet);
  const authorUsername = author.handle.slice(0, 20);
  const authorDisplayName = author.displayName.slice(0, 40);

  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    kind: "snippet",
    sourceId,
    sourceUrl,
    authorUsername,
    authorDisplayName,
    topic: snippet.topic,
    content: cleanContent,
    label,
    note: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "users", uid, "scrapbook", id), payload);
    const now = new Date().toISOString();
    return {
      id,
      ownerId: uid,
      kind: "snippet",
      sourceId,
      sourceUrl,
      authorUsername,
      authorDisplayName,
      topic: snippet.topic,
      content: cleanContent,
      label,
      note: "",
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAnswerToScrapbook(
  uid: string,
  params: { messageId: string; content: string; label?: ScrapbookLabel }
): Promise<ScrapbookItemDoc> {
  const id = getAnswerScrapbookId(params.messageId);
  const path = `users/${uid}/scrapbook/${id}`;
  const cleanContent = params.content.trim().slice(0, 12000);
  const sourceId = sanitizeIdPart(params.messageId, "msg").slice(0, 128);
  const label = params.label || "Saved";

  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    kind: "answer",
    sourceId,
    authorDisplayName: "BananaBot",
    content: cleanContent,
    label,
    note: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "users", uid, "scrapbook", id), payload);
    const now = new Date().toISOString();
    return {
      id,
      ownerId: uid,
      kind: "answer",
      sourceId,
      authorDisplayName: "BananaBot",
      content: cleanContent,
      label,
      note: "",
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateScrapbookItem(
  uid: string,
  itemId: string,
  updates: { label: ScrapbookLabel; note: string }
): Promise<void> {
  const path = `users/${uid}/scrapbook/${itemId}`;
  try {
    await updateDoc(doc(db, "users", uid, "scrapbook", itemId), {
      label: normalizeLabel(updates.label),
      note: updates.note.trim().slice(0, 280),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScrapbookItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/scrapbook/${itemId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "scrapbook", itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllScrapbookItems(uid: string): Promise<number> {
  const path = `users/${uid}/scrapbook`;
  try {
    const snap = await getDocs(
      query(collection(db, "users", uid, "scrapbook"), where("ownerId", "==", uid), limit(SCRAPBOOK_MAX_ITEMS))
    );
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

import type { User } from "firebase/auth";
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
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type {
  ChatMessage,
  KbNote,
  KbRule,
  KnowledgeBase,
  ReasoningMode,
  SessionSummary,
  ThemeId,
} from "../types";

const ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const syncedMessageIdsBySession = new Map<string, Set<string>>();

function assertValidId(id: string, fallbackPrefix = "doc"): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
  if (ID_RE.test(clean)) return clean;
  return `${fallbackPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

export interface UserPreferencesDoc {
  personalInstructions: string;
  theme?: ThemeId;
  selectedModel?: string;
  reasoningMode?: ReasoningMode;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  const uid = assertValidId(user.uid, "u");
  const path = `users/${uid}/profile/info`;
  const ref = doc(db, "users", uid, "profile", "info");
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email.split("@")[0] || "BananaBot User").slice(
      0,
      120
    );
    const photoURL = (user.photoURL || "").slice(0, 1000);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: user.email.slice(0, 320),
        displayName,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserPreferences(uid: string): Promise<UserPreferencesDoc> {
  const safeUid = assertValidId(uid, "u");
  const path = `users/${safeUid}/preferences/main`;
  try {
    const snap = await getDoc(doc(db, "users", safeUid, "preferences", "main"));
    if (!snap.exists()) return { personalInstructions: "" };
    const data = snap.data() as Record<string, unknown>;
    return {
      personalInstructions:
        typeof data.personalInstructions === "string"
          ? data.personalInstructions.slice(0, 6000)
          : "",
      theme:
        data.theme === "charcoal" || data.theme === "newsprint" || data.theme === "broadsheet"
          ? data.theme
          : undefined,
      selectedModel:
        typeof data.selectedModel === "string" ? data.selectedModel.slice(0, 80) : undefined,
      reasoningMode:
        data.reasoningMode === "deep" ||
        data.reasoningMode === "normal" ||
        data.reasoningMode === "fast"
          ? data.reasoningMode
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: UserPreferencesDoc
): Promise<void> {
  const safeUid = assertValidId(uid, "u");
  const path = `users/${safeUid}/preferences/main`;
  const ref = doc(db, "users", safeUid, "preferences", "main");
  const payload: Record<string, unknown> = {
    ownerId: safeUid,
    personalInstructions: (prefs.personalInstructions || "").slice(0, 6000),
    updatedAt: serverTimestamp(),
  };
  if (prefs.theme) payload.theme = prefs.theme;
  if (prefs.selectedModel) payload.selectedModel = prefs.selectedModel.slice(0, 80);
  if (prefs.reasoningMode) payload.reasoningMode = prefs.reasoningMode;
  try {
    await setDoc(ref, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserSessionsFromFirestore(uid: string): Promise<SessionSummary[]> {
  const safeUid = assertValidId(uid, "u");
  const path = `users/${safeUid}/sessions`;
  try {
    const q = query(
      collection(db, "users", safeUid, "sessions"),
      where("ownerId", "==", safeUid),
      limit(100)
    );
    const snap = await getDocs(q);
    const list: SessionSummary[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: typeof data.title === "string" ? data.title : "Untitled chat",
        preview: typeof data.preview === "string" ? data.preview : "",
        messageCount: typeof data.messageCount === "number" ? data.messageCount : 0,
        model: typeof data.model === "string" ? data.model : undefined,
        mode:
          data.mode === "deep" || data.mode === "normal" || data.mode === "fast"
            ? data.mode
            : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
    return list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSessionMessagesFromFirestore(
  uid: string,
  sessionId: string
): Promise<ChatMessage[]> {
  const safeUid = assertValidId(uid, "u");
  const safeSid = assertValidId(sessionId, "s");
  const path = `users/${safeUid}/sessions/${safeSid}/messages`;
  try {
    const q = query(
      collection(db, "users", safeUid, "sessions", safeSid, "messages"),
      where("ownerId", "==", safeUid),
      limit(240)
    );
    const snap = await getDocs(q);
    const msgs: ChatMessage[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        role: data.role === "assistant" ? "assistant" : "user",
        content: typeof data.content === "string" ? data.content : "",
        at: typeof data.at === "string" ? data.at : toIsoString(data.createdAt),
        model: typeof data.model === "string" ? data.model : undefined,
        mode:
          data.mode === "deep" || data.mode === "normal" || data.mode === "fast"
            ? data.mode
            : undefined,
        thinkingLevel:
          data.thinkingLevel === "minimal" ||
          data.thinkingLevel === "low" ||
          data.thinkingLevel === "medium" ||
          data.thinkingLevel === "high"
            ? data.thinkingLevel
            : undefined,
        thoughtSummary:
          typeof data.thoughtSummary === "string" ? data.thoughtSummary : undefined,
        stopped: typeof data.stopped === "boolean" ? data.stopped : undefined,
      };
    });
    const sorted = msgs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const known = syncedMessageIdsBySession.get(`${safeUid}:${safeSid}`) || new Set<string>();
    for (const m of sorted) known.add(m.id);
    syncedMessageIdsBySession.set(`${safeUid}:${safeSid}`, known);
    return sorted;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertSessionWithMessagesToFirestore(
  uid: string,
  session: {
    id: string;
    title: string;
    model?: string;
    mode?: ReasoningMode;
    messages: ChatMessage[];
  }
): Promise<void> {
  const safeUid = assertValidId(uid, "u");
  const safeSid = assertValidId(session.id, "s");
  const sessionPath = `users/${safeUid}/sessions/${safeSid}`;
  const sessionRef = doc(db, "users", safeUid, "sessions", safeSid);
  const lastMsg = session.messages[session.messages.length - 1];
  const preview = (lastMsg?.content || "").replace(/\s+/g, " ").trim().slice(0, 300);

  const sessionKey = `${safeUid}:${safeSid}`;
  try {
    const existing = await getDoc(sessionRef);
    const batch = writeBatch(db);
    if (!existing.exists()) {
      const data: Record<string, unknown> = {
        id: safeSid,
        ownerId: safeUid,
        title: (session.title || "Untitled chat").slice(0, 160),
        preview,
        messageCount: Math.min(session.messages.length, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (session.model) data.model = session.model.slice(0, 80);
      if (session.mode) data.mode = session.mode;
      batch.set(sessionRef, data);
    } else {
      const updates: Record<string, unknown> = {
        title: (session.title || "Untitled chat").slice(0, 160),
        preview,
        messageCount: Math.min(session.messages.length, 1000),
        updatedAt: serverTimestamp(),
      };
      if (session.model) updates.model = session.model.slice(0, 80);
      if (session.mode) updates.mode = session.mode;
      batch.update(sessionRef, updates);
    }

    // Write only NEW immutable message docs (existing message IDs have allow update: if false in rules)
    const knownIds = syncedMessageIdsBySession.get(sessionKey) || new Set<string>();
    const pendingMsgs: ChatMessage[] = [];
    for (const msg of session.messages.slice(-40)) {
      const safeMid = assertValidId(msg.id, "m");
      if (!knownIds.has(safeMid)) pendingMsgs.push({ ...msg, id: safeMid });
    }

    if (pendingMsgs.length > 0 && existing.exists()) {
      const checks = await Promise.all(
        pendingMsgs.map(async (msg) => {
          const msgRef = doc(db, "users", safeUid, "sessions", safeSid, "messages", msg.id);
          const snap = await getDoc(msgRef);
          return { msg, exists: snap.exists() };
        })
      );
      for (const item of checks) {
        if (item.exists) {
          knownIds.add(item.msg.id);
        }
      }
    }

    const newlyWrittenIds: string[] = [];
    for (const msg of pendingMsgs) {
      if (knownIds.has(msg.id)) continue;
      const msgRef = doc(db, "users", safeUid, "sessions", safeSid, "messages", msg.id);
      const msgData: Record<string, unknown> = {
        id: msg.id,
        sessionId: safeSid,
        ownerId: safeUid,
        role: msg.role === "assistant" ? "assistant" : "user",
        content: (msg.content || "").slice(0, 60000),
        at: (msg.at || new Date().toISOString()).slice(0, 64),
        createdAt: serverTimestamp(),
      };
      if (msg.model) msgData.model = msg.model.slice(0, 80);
      if (msg.mode) msgData.mode = msg.mode;
      if (msg.thinkingLevel) msgData.thinkingLevel = msg.thinkingLevel;
      if (msg.thoughtSummary) msgData.thoughtSummary = msg.thoughtSummary.slice(0, 16000);
      if (typeof msg.stopped === "boolean") msgData.stopped = msg.stopped;
      batch.set(msgRef, msgData);
      newlyWrittenIds.push(msg.id);
    }

    await batch.commit();
    for (const id of newlyWrittenIds) knownIds.add(id);
    syncedMessageIdsBySession.set(sessionKey, knownIds);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function deleteSessionFromFirestore(uid: string, sessionId: string): Promise<void> {
  const safeUid = assertValidId(uid, "u");
  const safeSid = assertValidId(sessionId, "s");
  const path = `users/${safeUid}/sessions/${safeSid}`;
  try {
    const msgsSnap = await getDocs(
      query(
        collection(db, "users", safeUid, "sessions", safeSid, "messages"),
        where("ownerId", "==", safeUid),
        limit(240)
      )
    );
    const batch = writeBatch(db);
    for (const d of msgsSnap.docs) batch.delete(d.ref);
    batch.delete(doc(db, "users", safeUid, "sessions", safeSid));
    await batch.commit();
    syncedMessageIdsBySession.delete(`${safeUid}:${safeSid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== ADMIN-ONLY SHARED KNOWLEDGE BASE ====================
export async function loadSharedKbFromFirestore(): Promise<KnowledgeBase> {
  try {
    const [rulesSnap, notesSnap, globalSnap] = await Promise.all([
      getDocs(query(collection(db, "kbRules"), limit(500))),
      getDocs(query(collection(db, "kbNotes"), limit(300))),
      getDoc(doc(db, "kbSettings", "global")),
    ]);

    const rules: KbRule[] = rulesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        trigger: String(data.trigger || ""),
        matchType: data.matchType === "exact" ? "exact" : "contains",
        responseMode: data.responseMode === "ground" ? "ground" : "direct",
        response: String(data.response || ""),
        category: String(data.category || "General"),
        enabled: data.enabled !== false,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    const notes: KbNote[] = notesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || ""),
        category: String(data.category || "General"),
        content: String(data.content || ""),
        alwaysInclude: Boolean(data.alwaysInclude),
        enabled: data.enabled !== false,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    const customInstructions = globalSnap.exists()
      ? String((globalSnap.data() as Record<string, unknown>).customInstructions || "").slice(
          0,
          6000
        )
      : "";

    return { customInstructions, rules, notes };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "kbRules/kbNotes/kbSettings");
  }
}

export async function saveKbGlobalInstructionsInFirestore(
  adminUid: string,
  customInstructions: string
): Promise<void> {
  const safeUid = assertValidId(adminUid, "admin");
  const path = "kbSettings/global";
  try {
    await setDoc(doc(db, "kbSettings", "global"), {
      customInstructions: customInstructions.slice(0, 6000),
      updatedBy: safeUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertKbRuleInFirestore(adminUid: string, rule: KbRule): Promise<void> {
  const safeUid = assertValidId(adminUid, "admin");
  const safeId = assertValidId(rule.id, "rule");
  const path = `kbRules/${safeId}`;
  const ref = doc(db, "kbRules", safeId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        trigger: rule.trigger.slice(0, 500),
        matchType: rule.matchType === "exact" ? "exact" : "contains",
        responseMode: rule.responseMode === "ground" ? "ground" : "direct",
        response: rule.response.slice(0, 12000),
        category: (rule.category || "General").slice(0, 80),
        enabled: Boolean(rule.enabled),
        createdBy: safeUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          trigger: rule.trigger.slice(0, 500),
          matchType: rule.matchType === "exact" ? "exact" : "contains",
          responseMode: rule.responseMode === "ground" ? "ground" : "direct",
          response: rule.response.slice(0, 12000),
          category: (rule.category || "General").slice(0, 80),
          enabled: Boolean(rule.enabled),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteKbRuleInFirestore(ruleId: string): Promise<void> {
  const safeId = assertValidId(ruleId, "rule");
  const path = `kbRules/${safeId}`;
  try {
    await deleteDoc(doc(db, "kbRules", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertKbNoteInFirestore(adminUid: string, note: KbNote): Promise<void> {
  const safeUid = assertValidId(adminUid, "admin");
  const safeId = assertValidId(note.id, "note");
  const path = `kbNotes/${safeId}`;
  const ref = doc(db, "kbNotes", safeId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        title: note.title.slice(0, 200),
        category: (note.category || "General").slice(0, 80),
        content: note.content.slice(0, 16000),
        alwaysInclude: Boolean(note.alwaysInclude),
        enabled: Boolean(note.enabled),
        createdBy: safeUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          title: note.title.slice(0, 200),
          category: (note.category || "General").slice(0, 80),
          content: note.content.slice(0, 16000),
          alwaysInclude: Boolean(note.alwaysInclude),
          enabled: Boolean(note.enabled),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteKbNoteInFirestore(noteId: string): Promise<void> {
  const safeId = assertValidId(noteId, "note");
  const path = `kbNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, "kbNotes", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

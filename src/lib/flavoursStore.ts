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
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type { FlavourDoc, PublicProfile, SharedFlavourDoc } from "../types";

export const FLAVOURS_MAX_NAME = 40;
export const FLAVOURS_MAX_TAGLINE = 100;
export const FLAVOURS_MAX_INSTRUCTIONS = 600;
export const FLAVOURS_MAX_LIST = 60;

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

function generateFlavourId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `flv_${Date.now().toString(36)}_${rand}`;
}

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .trim()
    .slice(0, maxLen);
}

function mapPrivateFlavour(id: string, data: Record<string, unknown>): FlavourDoc {
  return {
    id: typeof data.id === "string" ? data.id : id,
    ownerId: String(data.ownerId || ""),
    name: typeof data.name === "string" ? data.name : "Custom Flavour",
    tagline: typeof data.tagline === "string" ? data.tagline : "",
    instructions: typeof data.instructions === "string" ? data.instructions : "",
    shared: data.shared === true,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function mapSharedFlavour(id: string, data: Record<string, unknown>): SharedFlavourDoc {
  return {
    id: typeof data.id === "string" ? data.id : id,
    ownerId: String(data.ownerId || ""),
    authorUsername: typeof data.authorUsername === "string" ? data.authorUsername : "member",
    name: typeof data.name === "string" ? data.name : "Shared Flavour",
    tagline: typeof data.tagline === "string" ? data.tagline : "",
    instructions: typeof data.instructions === "string" ? data.instructions : "",
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function listMyFlavours(uid: string): Promise<FlavourDoc[]> {
  const path = `users/${uid}/flavours`;
  try {
    const q = query(
      collection(db, "users", uid, "flavours"),
      where("ownerId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(FLAVOURS_MAX_LIST)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPrivateFlavour(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (msg.includes("requires an index")) {
      const snap = await getDocs(
        query(collection(db, "users", uid, "flavours"), where("ownerId", "==", uid), limit(FLAVOURS_MAX_LIST))
      );
      return snap.docs
        .map((d) => mapPrivateFlavour(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listSharedFlavours(): Promise<SharedFlavourDoc[]> {
  const path = "sharedFlavours";
  try {
    const q = query(
      collection(db, "sharedFlavours"),
      orderBy("createdAt", "desc"),
      limit(FLAVOURS_MAX_LIST)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapSharedFlavour(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (msg.includes("requires an index")) {
      const snap = await getDocs(query(collection(db, "sharedFlavours"), limit(FLAVOURS_MAX_LIST)));
      return snap.docs
        .map((d) => mapSharedFlavour(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function validateFlavourFields(input: {
  name: string;
  tagline: string;
  instructions: string;
}): { ok: boolean; error?: string; name: string; tagline: string; instructions: string } {
  const name = cleanText(input.name, FLAVOURS_MAX_NAME);
  const tagline = cleanText(input.tagline, FLAVOURS_MAX_TAGLINE);
  const instructions = cleanText(input.instructions, FLAVOURS_MAX_INSTRUCTIONS);

  if (!name) {
    return { ok: false, error: "Give your Flavour a short name.", name, tagline, instructions };
  }
  if (!instructions) {
    return {
      ok: false,
      error: "Write short tone/style instructions for this Flavour.",
      name,
      tagline,
      instructions,
    };
  }
  const combined = `${name}\n${tagline}\n${instructions}`;
  if (/<\s*(?:script|iframe|object|embed|style|svg)\b|\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html\b/i.test(combined)) {
    return {
      ok: false,
      error: "Plain text only—HTML or script markup isn't allowed in Flavours.",
      name,
      tagline,
      instructions,
    };
  }
  return { ok: true, name, tagline, instructions };
}

export async function createFlavour(params: {
  ownerId: string;
  name: string;
  tagline: string;
  instructions: string;
  share: boolean;
  authorProfile: PublicProfile | null;
}): Promise<FlavourDoc> {
  const check = validateFlavourFields(params);
  if (!check.ok) {
    throw new Error(check.error || "Invalid Flavour.");
  }

  const canShare = Boolean(
    params.share && params.authorProfile && params.authorProfile.status === "active"
  );
  const id = generateFlavourId();
  const privatePath = `users/${params.ownerId}/flavours/${id}`;

  try {
    await setDoc(doc(db, "users", params.ownerId, "flavours", id), {
      id,
      ownerId: params.ownerId,
      name: check.name,
      tagline: check.tagline,
      instructions: check.instructions,
      shared: canShare,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  if (canShare && params.authorProfile) {
    const sharedPath = `sharedFlavours/${id}`;
    try {
      await setDoc(doc(db, "sharedFlavours", id), {
        id,
        ownerId: params.ownerId,
        authorUsername: params.authorProfile.username,
        name: check.name,
        tagline: check.tagline,
        instructions: check.instructions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      // Keep the private copy safely saved even if publishing the shared copy fails
      await updateDoc(doc(db, "users", params.ownerId, "flavours", id), {
        shared: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      handleFirestoreError(error, OperationType.WRITE, sharedPath);
    }
  }

  const now = new Date().toISOString();
  return {
    id,
    ownerId: params.ownerId,
    name: check.name,
    tagline: check.tagline,
    instructions: check.instructions,
    shared: canShare,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateFlavour(params: {
  ownerId: string;
  flavourId: string;
  name: string;
  tagline: string;
  instructions: string;
  shared: boolean;
  authorProfile: PublicProfile | null;
}): Promise<FlavourDoc> {
  const check = validateFlavourFields(params);
  if (!check.ok) {
    throw new Error(check.error || "Invalid Flavour.");
  }

  const canShare = Boolean(
    params.shared && params.authorProfile && params.authorProfile.status === "active"
  );
  const privateRef = doc(db, "users", params.ownerId, "flavours", params.flavourId);
  const privatePath = `users/${params.ownerId}/flavours/${params.flavourId}`;

  try {
    await updateDoc(privateRef, {
      name: check.name,
      tagline: check.tagline,
      instructions: check.instructions,
      shared: canShare,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privatePath);
  }

  const sharedRef = doc(db, "sharedFlavours", params.flavourId);
  const sharedPath = `sharedFlavours/${params.flavourId}`;

  if (canShare && params.authorProfile) {
    try {
      const existingShared = await getDoc(sharedRef).catch(() => null);
      if (existingShared && existingShared.exists()) {
        await updateDoc(sharedRef, {
          name: check.name,
          tagline: check.tagline,
          instructions: check.instructions,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(sharedRef, {
          id: params.flavourId,
          ownerId: params.ownerId,
          authorUsername: params.authorProfile.username,
          name: check.name,
          tagline: check.tagline,
          instructions: check.instructions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      await updateDoc(privateRef, {
        shared: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      handleFirestoreError(error, OperationType.WRITE, sharedPath);
    }
  } else {
    // Owner explicitly switched to private: remove shared copy if it exists.
    await deleteDoc(sharedRef).catch(() => undefined);
  }

  const now = new Date().toISOString();
  return {
    id: params.flavourId,
    ownerId: params.ownerId,
    name: check.name,
    tagline: check.tagline,
    instructions: check.instructions,
    shared: canShare,
    createdAt: now,
    updatedAt: now,
  };
}

export async function deleteFlavour(ownerId: string, flavourId: string): Promise<void> {
  const privatePath = `users/${ownerId}/flavours/${flavourId}`;
  try {
    await deleteDoc(doc(db, "users", ownerId, "flavours", flavourId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, privatePath);
  }
  await deleteDoc(doc(db, "sharedFlavours", flavourId)).catch(() => undefined);
}

export async function adminDeleteSharedFlavour(flavourId: string): Promise<void> {
  const sharedPath = `sharedFlavours/${flavourId}`;
  try {
    await deleteDoc(doc(db, "sharedFlavours", flavourId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, sharedPath);
  }
}

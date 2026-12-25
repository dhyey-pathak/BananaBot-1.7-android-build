import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import {
  fetchAuthMe,
  fetchKnowledgeBase,
  getAuthToken,
  migrateGuestToAccount,
  setAuthToken,
  setTokenProvider,
  syncKnowledgeBaseToServer,
} from "../lib/api";
import {
  ensureUserProfile,
  loadSharedKbFromFirestore,
  loadUserPreferences,
  saveKbGlobalInstructionsInFirestore,
  saveUserPreferences,
  upsertKbNoteInFirestore,
  upsertKbRuleInFirestore,
  upsertSessionWithMessagesToFirestore,
} from "../lib/firestoreStore";
import { invalidatePublicProfileCache, loadMyAccountAndProfile } from "../lib/profileStore";
import { SignOutBananaModal } from "./SignOutBananaModal";
import type {
  ChatMessage,
  KnowledgeBase,
  PrivateAccount,
  PublicProfile,
  ReasoningMode,
} from "../types";

export interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  role: "admin" | "user" | "guest";
  isAdmin: boolean;
  privateAccount: PrivateAccount | null;
  publicProfile: PublicProfile | null;
  profileLoading: boolean;
  personalInstructions: string;
  signingIn: boolean;
  authError: string | null;
  migrationNotice: string | null;
  clearMigrationNotice: () => void;
  signInWithGoogle: () => Promise<void>;
  requestSignOut: () => void;
  signOutUser: () => void;
  refreshMyProfile: () => Promise<void>;
  clearDeletedAccountState: () => void;
  updatePersonalInstructions: (text: string) => Promise<void>;
  syncKbAdminOnDemand: () => Promise<KnowledgeBase | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  onAuthChanged,
}: {
  children: React.ReactNode;
  onAuthChanged?: () => void;
}) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<"admin" | "user" | "guest">("guest");
  const [isAdmin, setIsAdmin] = useState(false);
  const [privateAccount, setPrivateAccount] = useState<PrivateAccount | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);
  const [personalInstructions, setPersonalInstructions] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);
  const previousGuestTokenRef = useRef<string | null>(null);

  const refreshMyProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setPrivateAccount(null);
      setPublicProfile(null);
      return;
    }
    setProfileLoading(true);
    try {
      const loaded = await loadMyAccountAndProfile(current.uid);
      setPrivateAccount(loaded.privateAccount);
      setPublicProfile(loaded.publicProfile);
    } catch {
      // Keep prior profile state if transient fetch fails
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const clearDeletedAccountState = useCallback(() => {
    setPrivateAccount(null);
    setPublicProfile(null);
    setPersonalInstructions("");
    setRole("guest");
    setIsAdmin(false);
    setAuthToken(null);
  }, []);

  const syncKbAdminOnDemand = useCallback(async (): Promise<KnowledgeBase | null> => {
    const current = auth.currentUser;
    if (!current) return null;
    try {
      const fsKb = await loadSharedKbFromFirestore();
      const fsEmpty =
        !fsKb.customInstructions.trim() && fsKb.rules.length === 0 && fsKb.notes.length === 0;
      if (fsEmpty) {
        // One-time safe import of legacy server KB into Firestore (never deletes data/db.json)
        const serverKb = await fetchKnowledgeBase();
        const serverHasData =
          Boolean(serverKb.customInstructions.trim()) ||
          serverKb.rules.length > 0 ||
          serverKb.notes.length > 0;
        if (serverHasData) {
          if (serverKb.customInstructions.trim()) {
            await saveKbGlobalInstructionsInFirestore(current.uid, serverKb.customInstructions);
          }
          for (const rule of serverKb.rules) {
            await upsertKbRuleInFirestore(current.uid, rule);
          }
          for (const note of serverKb.notes) {
            await upsertKbNoteInFirestore(current.uid, note);
          }
          return serverKb;
        }
        return fsKb;
      }
      // Keep server runtime KB cache synchronized with persistent Firestore KB
      await syncKnowledgeBaseToServer(fsKb);
      return fsKb;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    setTokenProvider(async () => {
      if (auth.currentUser) {
        return auth.currentUser.getIdToken();
      }
      return null;
    });

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setRole("guest");
        setIsAdmin(false);
        setPrivateAccount(null);
        setPublicProfile(null);
        setProfileLoading(false);
        setPersonalInstructions("");
        setSignOutModalOpen(false);
        const currentTok = getAuthToken();
        if (currentTok && !currentTok.startsWith("gt1.")) {
          setAuthToken(null);
        }
        setAuthReady(true);
        onAuthChanged?.();
        return;
      }

      try {
        const idToken = await nextUser.getIdToken();
        // Preserve any active guest token so guest conversations can migrate cleanly
        const prevToken = previousGuestTokenRef.current || getAuthToken();
        const guestTokenToMigrate = prevToken && prevToken.startsWith("gt1.") ? prevToken : null;
        previousGuestTokenRef.current = null;
        setAuthToken(idToken);

        // Verify role strictly on the server (never trust client-editable profile fields)
        const me = await fetchAuthMe().catch(() => ({
          role: "user" as const,
          isAdmin: false,
          email: nextUser.email,
        }));
        setRole(me.role);
        setIsAdmin(me.isAdmin);

        await ensureUserProfile(nextUser).catch(() => undefined);
        setProfileLoading(true);
        const [prefs, acctData] = await Promise.all([
          loadUserPreferences(nextUser.uid).catch(() => ({
            personalInstructions: "",
          })),
          loadMyAccountAndProfile(nextUser.uid).catch(() => ({
            privateAccount: null,
            publicProfile: null,
          })),
        ]);
        setPersonalInstructions(prefs.personalInstructions || "");
        setPrivateAccount(acctData.privateAccount);
        setPublicProfile(acctData.publicProfile);
        setProfileLoading(false);

        // Seamless guest -> account conversation migration into Firestore
        if (guestTokenToMigrate) {
          const migrated = await migrateGuestToAccount(guestTokenToMigrate).catch(() => []);
          if (migrated.length > 0) {
            for (const s of migrated) {
              await upsertSessionWithMessagesToFirestore(nextUser.uid, {
                id: s.id,
                title: s.title,
                model: s.model,
                mode: s.mode as ReasoningMode | undefined,
                messages: s.messages as ChatMessage[],
              }).catch(() => undefined);
            }
            setMigrationNotice(
              `Moved ${migrated.length} guest ${migrated.length === 1 ? "conversation" : "conversations"} into your account.`
            );
          }
        }

        if (me.isAdmin) {
          void syncKbAdminOnDemand();
        }
      } catch (err) {
        setAuthError((err as Error)?.message || "Could not finalize sign-in.");
      } finally {
        setAuthReady(true);
        onAuthChanged?.();
      }
    });

    return unsubscribe;
  }, [onAuthChanged, syncKbAdminOnDemand]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    const currentTok = getAuthToken();
    if (currentTok && currentTok.startsWith("gt1.")) {
      previousGuestTokenRef.current = currentTok;
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/popup-closed-by-user") {
        setAuthError(null);
      } else if (code === "auth/unauthorized-domain") {
        setAuthError(
          "This domain needs to be authorized in Firebase Console > Authentication > Settings > Authorized domains."
        );
      } else if (code === "auth/operation-not-allowed") {
        setAuthError(
          "Google Sign-In is not enabled yet in Firebase Console > Authentication > Sign-in method."
        );
      } else {
        setAuthError((err as Error)?.message || "Google Sign-In failed. Please try again.");
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const performSignOut = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    invalidatePublicProfileCache();
    setSignOutModalOpen(false);
    setAuthToken(null);
    setRole("guest");
    setIsAdmin(false);
    setPrivateAccount(null);
    setPublicProfile(null);
    setPersonalInstructions("");
    setMigrationNotice(null);
  }, []);

  const requestSignOut = useCallback(() => {
    if (!auth.currentUser) return;
    setSignOutModalOpen(true);
  }, []);

  const updatePersonalInstructions = useCallback(
    async (text: string) => {
      const clean = text.slice(0, 6000);
      setPersonalInstructions(clean);
      if (auth.currentUser) {
        await saveUserPreferences(auth.currentUser.uid, { personalInstructions: clean });
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        role,
        isAdmin,
        privateAccount,
        publicProfile,
        profileLoading,
        personalInstructions,
        signingIn,
        authError,
        migrationNotice,
        clearMigrationNotice: () => setMigrationNotice(null),
        signInWithGoogle,
        requestSignOut,
        signOutUser: requestSignOut,
        refreshMyProfile,
        clearDeletedAccountState,
        updatePersonalInstructions,
        syncKbAdminOnDemand,
      }}
    >
      {children}
      <SignOutBananaModal
        open={signOutModalOpen}
        onCancel={() => setSignOutModalOpen(false)}
        onConfirmSignOut={performSignOut}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

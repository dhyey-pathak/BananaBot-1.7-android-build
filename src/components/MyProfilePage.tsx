import React, { useEffect, useRef, useState } from "react";
import { deleteUser } from "firebase/auth";
import {
  AlertTriangle,
  Ban,
  Check,
  Eye,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  Upload,
  UserCircle2,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { BANANA_AVATARS, BananaAvatarSvg, isSafeGoogleAvatarUrl, MemberAvatar } from "./BananaAvatars";
import { PROFILE_THEME_META, ProfileCard } from "./ProfileCard";
import { SnippetWildcardQuiz } from "./SnippetWildcardQuiz";
import { compressAvatarFile } from "../lib/avatarUpload";
import {
  deleteAllSessions,
  validateAvatarOnServer,
  validateUsernameOnServer,
} from "../lib/api";
import {
  checkUsernameAvailable,
  clearCachedQuizPass,
  completeOnboardingAndCreateProfile,
  deleteAllMyAccountData,
  formatProfileError,
  hasPassedSnippetQuiz,
  listAllInvites,
  markSnippetQuizPassed,
  updateMyProfile,
  validateUsernameClient,
} from "../lib/profileStore";
import { getActiveSnippetCountForUser } from "../lib/snippetsStore";
import { auth } from "../lib/firebase";
import { useAnimatedPresence } from "../lib/useAnimatedPresence";
import type {
  AvatarType,
  InviteCodeDoc,
  PageId,
  ProfileAccentColor,
  ProfileThemeId,
} from "../types";
import { PROFILE_ACCENTS } from "../types";
import { COMMUNITY_RULES, SNIPPETS_PRIVACY_NOTE } from "../constants/community";

const PRIVACY_NOTE = SNIPPETS_PRIVACY_NOTE;

interface MyProfilePageProps {
  onNavigate: (page: PageId) => void;
  onViewPublicProfile: (username: string) => void;
}

export function MyProfilePage({ onNavigate, onViewPublicProfile }: MyProfilePageProps) {
  const {
    authReady,
    user,
    isAdmin,
    privateAccount,
    publicProfile,
    profileLoading,
    signingIn,
    authError,
    signInWithGoogle,
    requestSignOut,
    refreshMyProfile,
    clearDeletedAccountState,
  } = useAuth();

  // Form fields (shared between onboarding and edit mode)
  const [quizPassedLocal, setQuizPassedLocal] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);

  const [username, setUsername] = useState("");
  const [usernameFeedback, setUsernameFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarType, setAvatarType] = useState<AvatarType>("banana");
  const [bananaAvatarId, setBananaAvatarId] = useState("classic");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [accentColor, setAccentColor] = useState<ProfileAccentColor>("#F5CE42");
  const [profileTheme, setProfileTheme] = useState<ProfileThemeId>("classic");
  const [weeklyPeelOptIn, setWeeklyPeelOptIn] = useState(false);

  const [showPreview, setShowPreview] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Legacy admin invite records (read-only archive)
  const [invites, setInvites] = useState<InviteCodeDoc[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);

  // Account deletion state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const { shouldRender: showDeleteModal, exiting: deleteModalExiting } = useAnimatedPresence(confirmDeleteOpen, 140);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [liveSnippetCount, setLiveSnippetCount] = useState(0);

  useEffect(() => {
    if (publicProfile) {
      setUsername(publicProfile.username);
      setDisplayName(publicProfile.displayName);
      setBio(publicProfile.bio);
      setAvatarType(publicProfile.avatarType);
      setBananaAvatarId(publicProfile.bananaAvatarId || "classic");
      setAvatarDataUrl(publicProfile.avatarDataUrl);
      setAccentColor(publicProfile.accentColor);
      setProfileTheme(publicProfile.profileTheme);
      setWeeklyPeelOptIn(Boolean(privateAccount?.weeklyPeelOptIn));
    } else if (user) {
      setDisplayName((prev) => prev || (user.displayName || "").slice(0, 40));
    }
  }, [publicProfile, privateAccount, user]);

  useEffect(() => {
    if (!isAdmin || !user) return;
    setInvitesLoading(true);
    listAllInvites()
      .then(setInvites)
      .catch(() => undefined)
      .finally(() => setInvitesLoading(false));
  }, [isAdmin, user]);

  useEffect(() => {
    if (!publicProfile || !user) {
      setLiveSnippetCount(0);
      return;
    }
    getActiveSnippetCountForUser(user.uid)
      .then(setLiveSnippetCount)
      .catch(() => undefined);
  }, [publicProfile, user]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const nextUsernameChangeAllowedAt = (() => {
    if (!privateAccount?.usernameChangedAt) return null;
    const ms = Date.parse(privateAccount.usernameChangedAt) + 7 * 86_400_000;
    return Number.isFinite(ms) && ms > Date.now() ? new Date(ms) : null;
  })();

  const quizPassed =
    quizPassedLocal || hasPassedSnippetQuiz(privateAccount, isAdmin, user?.uid);

  const handleQuizPassed = async () => {
    if (!user) return;
    await markSnippetQuizPassed(user.uid);
    setQuizPassedLocal(true);
    await refreshMyProfile().catch(() => undefined);
    flashNotice("Wildcard Quiz passed! Finish your profile below to unlock Snippets.");
  };

  const handleCheckUsername = async (): Promise<boolean> => {
    const local = validateUsernameClient(username);
    if (!local.ok) {
      setUsernameFeedback({ ok: false, text: local.error || "Invalid username." });
      return false;
    }
    if (publicProfile && local.normalized === publicProfile.username) {
      setUsernameFeedback({ ok: true, text: "This is your current username." });
      return true;
    }
    const server = await validateUsernameOnServer(local.normalized).catch(() => local);
    if (!server.ok) {
      setUsernameFeedback({ ok: false, text: server.error || "Username rejected." });
      return false;
    }
    try {
      const available = await checkUsernameAvailable(local.normalized, !publicProfile ? user?.uid : undefined);
      if (!available) {
        setUsernameFeedback({ ok: false, text: "That username is already taken." });
        return false;
      }
    } catch (err) {
      setUsernameFeedback({
        ok: false,
        text: formatProfileError(err, "Could not check username availability right now.", `usernames/${local.normalized}`),
      });
      return false;
    }
    setUsername(local.normalized);
    setUsernameFeedback({ ok: true, text: `@${local.normalized} is available!` });
    return true;
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setUploadingAvatar(true);
    try {
      const compressed = await compressAvatarFile(file);
      const serverCheck = await validateAvatarOnServer(compressed);
      if (!serverCheck.ok) {
        throw new Error(serverCheck.error || "Image rejected by server check.");
      }
      setAvatarDataUrl(compressed);
      setAvatarType("upload");
      flashNotice("Picture compressed and ready. Save to apply.");
    } catch (err) {
      setError((err as Error)?.message || "Could not process that picture.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmitOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setError(null);
    if (!ageConfirmed) {
      setError("Please confirm you are 18 or older to join BananaBot members.");
      return;
    }
    if (!rulesAccepted) {
      setError("Please accept the community rules to continue.");
      return;
    }
    if (!quizPassed) {
      setError("Pass the 5-question Wildcard Quiz above to unlock Snippets.");
      return;
    }
    const okName = await handleCheckUsername();
    if (!okName) {
      setError("Please fix your username above before creating your profile.");
      return;
    }
    if (!displayName.trim()) {
      setError("Enter a display name.");
      return;
    }

    setSaving(true);
    try {
      await completeOnboardingAndCreateProfile({
        uid: user.uid,
        email: user.email,
        isAdmin,
        snippetQuizPassed: quizPassed,
        username,
        displayName,
        bio,
        avatarType,
        bananaAvatarId,
        avatarDataUrl,
        accentColor,
        profileTheme,
        weeklyPeelOptIn,
      });
      await refreshMyProfile();
      flashNotice("Welcome! Your BananaBot profile is live.");
    } catch (err) {
      setError(formatProfileError(err, "Could not create your profile."));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicProfile) return;
    setError(null);
    const normalized = username.trim().toLowerCase();
    if (normalized !== publicProfile.username) {
      if (nextUsernameChangeAllowedAt) {
        setError(
          `You can change your username again on ${nextUsernameChangeAllowedAt.toLocaleDateString()}.`
        );
        return;
      }
      const okName = await handleCheckUsername();
      if (!okName) return;
    }
    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      await updateMyProfile({
        currentProfile: publicProfile,
        username: normalized,
        displayName,
        bio,
        avatarType,
        bananaAvatarId,
        avatarDataUrl,
        accentColor,
        profileTheme,
        weeklyPeelOptIn,
      });
      await refreshMyProfile();
      setShowPreview(false);
      flashNotice("Profile saved.");
    } catch (err) {
      setError(formatProfileError(err, "Could not update your profile."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setDeletingAccount(true);
    setError(null);
    try {
      await deleteAllMyAccountData(user.uid, publicProfile?.username);
      await deleteAllSessions().catch(() => undefined);
      clearCachedQuizPass(user.uid);
      clearDeletedAccountState();
      if (auth.currentUser) {
        await deleteUser(auth.currentUser);
      }
      setConfirmDeleteOpen(false);
      onNavigate("home");
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/requires-recent-login") {
        setError(
          "Your account data was removed. For security, please sign out and sign back in once to remove the Google login link."
        );
      } else {
        setError((err as Error)?.message || "Could not finish deleting your account.");
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  // Loading state
  if (!authReady || profileLoading) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16 text-center space-y-3">
        <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
          Loading profile...
        </p>
      </main>
    );
  }

  // Signed-out / guest gate
  if (!user) {
    return (
      <main className="max-w-2xl mx-auto px-5 sm:px-8 py-16">
        <div
          className="paper-sheet torn-card stamp-shadow-lg px-7 py-10 text-center space-y-5"
          style={{ border: "2.5px solid #242321", color: "#242321" }}
        >
          <UserCircle2 size={46} className="mx-auto" style={{ color: "#856B4F" }} />
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">
            Member Profiles
          </h1>
          <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "#554635" }}>
            You can keep using BananaBot chat as a guest anytime. To create a profile and unlock Snippets (18+, no invite code needed — just pass the quick 5-question Wildcard Quiz), sign in with Google first.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-60"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2.5px solid #242321",
            }}
          >
            <LogIn size={16} />
            <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
          </button>
          {authError && (
            <p className="text-xs font-bold text-red-800">{authError}</p>
          )}
        </div>
      </main>
    );
  }

  const isOnboarding = !publicProfile || !privateAccount;

  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Header */}
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-6"
        style={{ borderColor: "var(--bb-border-strong)" }}
      >
        <div>
          <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
            {isOnboarding ? "Wildcard Quiz onboarding" : "Member account"}
          </p>
          <h1 className="font-display text-4xl font-black tracking-tight" style={{ color: "var(--bb-ink)" }}>
            {isOnboarding ? "Create Your Profile" : "My Profile"}
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--bb-ink-muted)" }}>
            {isOnboarding
              ? "Pass the 5-question Wildcard Quiz, confirm your age, accept the rules, and set up how you appear to other members."
              : "Your public profile never shows your email, private chats, or personal instructions."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {publicProfile && (
            <button
              type="button"
              onClick={() => onViewPublicProfile(publicProfile.username)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded cursor-pointer"
              style={{
                backgroundColor: "var(--bb-surface)",
                color: "var(--bb-ink)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              <Eye size={14} />
              <span>View public page</span>
            </button>
          )}
          <button
            type="button"
            onClick={requestSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded cursor-pointer"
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
      </div>

      {notice && (
        <div
          role="status"
          className="inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded"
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

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 text-sm font-medium px-4 py-3 rounded border"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            color: "var(--bb-danger)",
            borderColor: "var(--bb-danger)",
          }}
        >
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {privateAccount?.status === "suspended" && (
        <div
          className="flex items-start gap-2.5 text-sm font-semibold px-4 py-3 rounded border"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            color: "var(--bb-danger)",
            borderColor: "var(--bb-danger)",
          }}
        >
          <Ban size={16} className="shrink-0 mt-0.5" />
          <span>Your community profile is currently suspended. Private chat still works as normal.</span>
        </div>
      )}

      {/* Live Preview Card */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-code text-xs font-bold uppercase tracking-widest" style={{ color: "var(--bb-ink-subtle)" }}>
            {showPreview || isOnboarding ? "Live profile preview" : "Your public card"}
          </h2>
          {!isOnboarding && (
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="text-xs font-bold underline underline-offset-4 cursor-pointer"
              style={{ color: "var(--bb-gold)" }}
            >
              {showPreview ? "Hide preview" : "Preview before saving"}
            </button>
          )}
        </div>
        <ProfileCard
          displayName={displayName}
          username={username}
          bio={bio}
          avatarType={avatarType}
          bananaAvatarId={bananaAvatarId}
          avatarDataUrl={avatarDataUrl}
          accentColor={accentColor}
          profileTheme={profileTheme}
          joinedAt={publicProfile?.createdAt}
          isAdminBadge={isAdmin}
          snippetCount={liveSnippetCount}
          isPreview={isOnboarding || showPreview}
        />
      </section>

      {/* Onboarding / Profile Editor Form */}
      <form
        onSubmit={isOnboarding ? handleSubmitOnboarding : handleSaveProfile}
        className="p-6 sm:p-7 rounded-md border space-y-6"
        style={{
          backgroundColor: "var(--bb-surface)",
          borderColor: "var(--bb-border-strong)",
        }}
      >
        {isOnboarding && (
          <div className="space-y-4 pb-6 border-b" style={{ borderColor: "var(--bb-border)" }}>
            {isAdmin ? (
              <p className="text-xs font-bold inline-flex items-center gap-1.5" style={{ color: "var(--bb-gold)" }}>
                <ShieldCheck size={14} />
                Verified administrator — no quiz required for your owner profile.
              </p>
            ) : quizPassed ? (
              <div
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-extrabold"
                style={{
                  backgroundColor: "#E4F4E8",
                  color: "#1B5E36",
                  border: "1.5px solid #2D8A55",
                }}
              >
                <Check size={14} />
                <span>Wildcard Quiz passed — finish your profile below to unlock Snippets!</span>
              </div>
            ) : (
              <SnippetWildcardQuiz
                compact
                onPassed={handleQuizPassed}
                passingLabel="Saving pass..."
                submitLabel="Check My Answers"
              />
            )}

            {/* Community rules */}
            <div
              className="p-4 rounded border space-y-2"
              style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-border)" }}
            >
              <p className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
                Community rules
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                {COMMUNITY_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <p className="pt-2 text-[11px] leading-relaxed" style={{ color: "var(--bb-ink-subtle)" }}>
                <strong>Privacy note:</strong> {PRIVACY_NOTE}
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  className="mt-1 accent-[#F5CE42]"
                />
                <span style={{ color: "var(--bb-ink)" }}>
                  I confirm that I am <strong>18 years or older</strong>.
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={rulesAccepted}
                  onChange={(e) => setRulesAccepted(e.target.checked)}
                  className="mt-1 accent-[#F5CE42]"
                />
                <span style={{ color: "var(--bb-ink)" }}>
                  I agree to follow the BananaBot community rules.
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Username */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="bb-username"
              className="text-xs font-mono-code font-bold uppercase tracking-wider"
              style={{ color: "var(--bb-ink)" }}
            >
              Username (unique)
            </label>
            <span className="text-[11px] font-mono-code" style={{ color: "var(--bb-ink-subtle)" }}>
              {nextUsernameChangeAllowedAt
                ? `Next change: ${nextUsernameChangeAllowedAt.toLocaleDateString()}`
                : "3–20 chars · a-z, 0-9, _ · changes limited to once/7 days"}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="bb-username"
              type="text"
              value={username}
              disabled={Boolean(!isOnboarding && nextUsernameChangeAllowedAt)}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                setUsernameFeedback(null);
              }}
              maxLength={20}
              placeholder="e.g. peel_master"
              className="flex-1 px-3 py-2.5 text-sm font-mono-code rounded border focus:outline-none disabled:opacity-55"
              style={{
                backgroundColor: "var(--bb-bg)",
                color: "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            />
            <button
              type="button"
              onClick={() => void handleCheckUsername()}
              disabled={Boolean(!isOnboarding && nextUsernameChangeAllowedAt)}
              className="px-4 py-2.5 text-xs font-bold rounded cursor-pointer shrink-0 disabled:opacity-50"
              style={{
                backgroundColor: "var(--bb-bg-alt)",
                color: "var(--bb-ink)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              Check availability
            </button>
          </div>
          {usernameFeedback && (
            <p
              className="text-xs font-medium"
              style={{ color: usernameFeedback.ok ? "var(--bb-ok)" : "var(--bb-danger)" }}
            >
              {usernameFeedback.text}
            </p>
          )}
        </div>

        {/* Display Name & Bio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="bb-display-name" className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
                Display name
              </label>
              <span className="text-[11px] font-mono-code tabular-nums" style={{ color: "var(--bb-ink-subtle)" }}>
                {displayName.length} / 40
              </span>
            </div>
            <input
              id="bb-display-name"
              type="text"
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How should people see your name?"
              className="w-full px-3 py-2.5 text-sm rounded border focus:outline-none"
              style={{
                backgroundColor: "var(--bb-bg)",
                color: "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="bb-bio" className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
                Bio
              </label>
              <span className="text-[11px] font-mono-code tabular-nums" style={{ color: "var(--bb-ink-subtle)" }}>
                {bio.length} / 200
              </span>
            </div>
            <textarea
              id="bb-bio"
              rows={3}
              maxLength={200}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short intro about yourself (never include email or private info)."
              className="w-full px-3 py-2.5 text-sm rounded border focus:outline-none"
              style={{
                backgroundColor: "var(--bb-bg)",
                color: "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            />
          </div>
        </div>

        {/* Avatar picker & upload */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
              Profile picture
            </p>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bb-bg-alt)",
                  color: "var(--bb-ink)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <Upload size={13} />
                <span>{uploadingAvatar ? "Compressing..." : "Upload picture"}</span>
              </button>
              {user.photoURL && isSafeGoogleAvatarUrl(user.photoURL) && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarDataUrl(user.photoURL || undefined);
                    setAvatarType("google");
                    setError(null);
                  }}
                  className="px-3 py-1.5 text-xs font-bold rounded cursor-pointer"
                  style={{
                    backgroundColor: "var(--bb-bg-alt)",
                    color: "var(--bb-ink)",
                    border: "1px solid var(--bb-border-strong)",
                  }}
                >
                  Use Google photo
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAvatarDataUrl(undefined);
                  setAvatarType("none");
                }}
                className="px-3 py-1.5 text-xs font-bold rounded cursor-pointer"
                style={{
                  backgroundColor: "transparent",
                  color: "var(--bb-ink-muted)",
                  border: "1px solid var(--bb-border)",
                }}
              >
                Remove
              </button>
            </div>
          </div>

          <p className="text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
            JPEG, PNG, or WebP only (max 2 MB, auto-compressed to 160×160 before saving). SVGs are blocked.
          </p>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {BANANA_AVATARS.map((opt) => {
              const active = avatarType === "banana" && bananaAvatarId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAvatarType("banana");
                    setBananaAvatarId(opt.id);
                    setAvatarDataUrl(undefined);
                  }}
                  className="flex flex-col items-center gap-1.5 p-2 rounded cursor-pointer border transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: active ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                    color: active ? "#242321" : "var(--bb-ink-muted)",
                    borderColor: active ? "#242321" : "var(--bb-border)",
                    borderWidth: active ? 2 : 1,
                  }}
                >
                  <BananaAvatarSvg id={opt.id} size={42} />
                  <span className="text-[10px] font-bold truncate w-full text-center">{opt.label}</span>
                </button>
              );
            })}
          </div>
          {avatarType === "upload" && avatarDataUrl && (
            <div className="flex items-center gap-2.5 text-xs pt-1" style={{ color: "var(--bb-ink-muted)" }}>
              <MemberAvatar
                displayName={displayName}
                avatarType="upload"
                avatarDataUrl={avatarDataUrl}
                size={36}
              />
              <span>Uploaded picture selected (ready to save).</span>
            </div>
          )}
        </div>

        {/* Accent color & Theme */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
              Accent colour
            </p>
            <div className="flex flex-wrap gap-2">
              {PROFILE_ACCENTS.map((acc) => {
                const active = accentColor === acc.hex;
                return (
                  <button
                    key={acc.hex}
                    type="button"
                    onClick={() => setAccentColor(acc.hex)}
                    title={acc.label}
                    aria-label={acc.label}
                    className="w-9 h-9 rounded cursor-pointer transition-transform hover:scale-105"
                    style={{
                      backgroundColor: acc.hex,
                      border: active ? "3px solid var(--bb-ink)" : "1.5px solid #242321",
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink)" }}>
              Profile card theme
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PROFILE_THEME_META) as ProfileThemeId[]).map((tid) => {
                const meta = PROFILE_THEME_META[tid];
                const active = profileTheme === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setProfileTheme(tid)}
                    className="px-3 py-2 text-xs font-bold rounded cursor-pointer border text-left"
                    style={{
                      backgroundColor: meta.bg,
                      color: meta.ink,
                      borderColor: active ? "#F5CE42" : meta.border,
                      borderWidth: active ? 2.5 : 1,
                    }}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Weekly Peel opt-in */}
        <label className="flex items-start gap-2.5 text-sm cursor-pointer pt-2 border-t" style={{ borderColor: "var(--bb-border)" }}>
          <input
            type="checkbox"
            checked={weeklyPeelOptIn}
            onChange={(e) => setWeeklyPeelOptIn(e.target.checked)}
            className="mt-1 accent-[#F5CE42]"
          />
          <span style={{ color: "var(--bb-ink)" }}>
            Opt in to <strong>The Weekly Peel</strong> zine recap (off by default — only authors who opt in are ever featured, and turning this off excludes your Snippets immediately).
          </span>
        </label>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-50"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            <Check size={16} />
            <span>{saving ? "Saving..." : isOnboarding ? "Create my profile" : "Save profile"}</span>
          </button>
        </div>
      </form>

      {/* Legacy Invite Codes Notice (Admin Only) */}
      {isAdmin && (
        <section
          className="p-5 sm:p-6 rounded-md border space-y-3"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono-code text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
                Admin only · Retired
              </p>
              <h2 className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                Invite Codes Replaced by Wildcard Quiz
              </h2>
            </div>
            <span className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
              {invitesLoading ? "Loading..." : `${invites.length} legacy record${invites.length === 1 ? "" : "s"}`}
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            New members no longer need an invite code. Any signed-in, non-suspended user unlocks Snippets by passing the 5-Question Wildcard Quiz. Existing members who joined with legacy invite codes remain unlocked automatically.
          </p>
        </section>
      )}

      {/* Privacy Note & Account Deletion */}
      <section
        className="p-6 rounded-md border space-y-4"
        style={{
          backgroundColor: "var(--bb-bg-alt)",
          borderColor: "var(--bb-border)",
        }}
      >
        <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
          <strong>Privacy summary:</strong> {PRIVACY_NOTE}
        </p>

        <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: "var(--bb-border)" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--bb-danger)" }}>
              Delete account
            </p>
            <p className="text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
              Permanently deletes your profile, username reservation, private account record, personal instructions, and saved chats.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText("");
              setConfirmDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded cursor-pointer border"
            style={{
              backgroundColor: "var(--bb-danger-bg)",
              color: "var(--bb-danger)",
              borderColor: "var(--bb-danger)",
            }}
          >
            <Trash2 size={14} />
            <span>Delete account</span>
          </button>
        </div>
      </section>

      {/* Account deletion confirmation dialog */}
      {showDeleteModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
            deleteModalExiting ? "bb-backdrop-exit" : "bb-backdrop-enter"
          }`}
          style={{ backgroundColor: "rgba(18, 17, 15, 0.8)" }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-acct-title"
        >
          <div
            className={`w-full max-w-md rounded-md p-6 space-y-4 border-2 ${
              deleteModalExiting ? "bb-modal-exit" : "bb-modal-enter"
            }`}
            style={{
              backgroundColor: "var(--bb-surface)",
              borderColor: "var(--bb-danger)",
              color: "var(--bb-ink)",
            }}
          >
            <h2 id="delete-acct-title" className="font-display text-2xl font-black" style={{ color: "var(--bb-danger)" }}>
              Delete your account?
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
              This permanently removes your private account info, preferences, personal chatbot instructions, saved conversations and messages, public profile, and releases <strong>@{publicProfile?.username || "your username"}</strong>. This cannot be undone.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="bb-delete-confirm" className="text-xs font-bold">
                Type <code>DELETE</code> to confirm:
              </label>
              <input
                id="bb-delete-confirm"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-code rounded border focus:outline-none"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  color: "var(--bb-ink)",
                  borderColor: "var(--bb-border-strong)",
                }}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded cursor-pointer border"
                style={{ borderColor: "var(--bb-border-strong)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                onClick={() => void handleDeleteAccount()}
                className="px-4 py-2 text-xs font-bold rounded cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: "var(--bb-danger)",
                  color: "#fff",
                }}
              >
                {deletingAccount ? "Deleting..." : "Permanently delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

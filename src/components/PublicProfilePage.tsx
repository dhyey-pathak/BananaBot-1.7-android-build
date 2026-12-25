import React, { useEffect, useState } from "react";
import { ArrowLeft, Ban, Flag, Lock, MessageSquare, VolumeX } from "lucide-react";
import { useAuth } from "./AuthContext";
import { ProfileCard } from "./ProfileCard";
import { SnippetCard } from "./SnippetCard";
import { ReportModal } from "./ReportModal";
import { getPublicProfileByUsername, hasActiveSnippetAccess } from "../lib/profileStore";
import {
  blockMember,
  deleteSnippetDoc,
  getActiveSnippetCountForUser,
  listActiveSnippetsPage,
  loadMyBlocksAndMutes,
  muteMember,
  submitReport,
  unblockMember,
  unmuteMember,
  updateSnippetContent,
  adminSetSnippetDemo,
  adminSetSnippetVisibility,
} from "../lib/snippetsStore";
import type { PageId, PublicProfile, ReportReason, ReportTargetType, SnippetDoc } from "../types";

interface PublicProfilePageProps {
  username: string;
  onNavigate: (page: PageId) => void;
  onViewPublicProfile?: (username: string) => void;
  onAskAboutSnippet?: (snippet: SnippetDoc) => void;
}

export function PublicProfilePage({
  username,
  onNavigate,
  onViewPublicProfile,
  onAskAboutSnippet,
}: PublicProfilePageProps) {
  const { authReady, user, privateAccount, publicProfile: myProfile, isAdmin } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [snippets, setSnippets] = useState<SnippetDoc[]>([]);
  const [realCount, setRealCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [mutedUids, setMutedUids] = useState<Set<string>>(new Set());
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    snippetId?: string;
    targetAuthorId: string;
    targetUsername: string;
    label: string;
  } | null>(null);

  const isMember = hasActiveSnippetAccess({
    user,
    privateAccount,
    publicProfile: myProfile,
    isAdmin,
  });

  useEffect(() => {
    if (!authReady) return;
    if (!user || !isMember) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    Promise.all([
      getPublicProfileByUsername(username),
      loadMyBlocksAndMutes(user.uid).catch(() => ({ blocks: [], mutes: [] })),
    ])
      .then(async ([found, safety]) => {
        setProfile(found);
        setBlockedUids(new Set(safety.blocks.map((b) => b.blockedUid)));
        setMutedUids(new Set(safety.mutes.map((m) => m.mutedUid)));
        if (found) {
          const [page, cnt] = await Promise.all([
            listActiveSnippetsPage({ authorId: found.uid, pageSize: 20 }),
            getActiveSnippetCountForUser(found.uid),
          ]);
          const personalSnippets = page.snippets.filter((s) => !s.isPersonaPost);
          const personaCountInPage = page.snippets.length - personalSnippets.length;
          setSnippets(personalSnippets);
          setRealCount(page.hasMore ? Math.max(0, cnt - personaCountInPage) : personalSnippets.length);
        }
      })
      .catch(() => {
        setError("Could not load this profile right now.");
      })
      .finally(() => setLoading(false));
  }, [authReady, user, isMember, username]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleToggleBlock = async (targetUid: string, targetUsername: string) => {
    if (!user || targetUid === user.uid) return;
    if (blockedUids.has(targetUid)) {
      await unblockMember(user.uid, targetUid);
      setBlockedUids((prev) => {
        const next = new Set(prev);
        next.delete(targetUid);
        return next;
      });
      showToast(`Unblocked @${targetUsername}.`);
    } else {
      await blockMember(user.uid, targetUid, targetUsername);
      setBlockedUids((prev) => new Set(prev).add(targetUid));
      showToast(`Blocked @${targetUsername}.`);
    }
  };

  const handleToggleMute = async (targetUid: string, targetUsername: string) => {
    if (!user || targetUid === user.uid) return;
    if (mutedUids.has(targetUid)) {
      await unmuteMember(user.uid, targetUid);
      setMutedUids((prev) => {
        const next = new Set(prev);
        next.delete(targetUid);
        return next;
      });
      showToast(`Unmuted @${targetUsername}.`);
    } else {
      await muteMember(user.uid, targetUid, targetUsername);
      setMutedUids((prev) => new Set(prev).add(targetUid));
      showToast(`Muted @${targetUsername}.`);
    }
  };

  const handleSubmitReport = async ({ reason, details }: { reason: ReportReason; details: string }) => {
    if (!myProfile || !reportTarget) return;
    await submitReport({
      reporterProfile: myProfile,
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      snippetId: reportTarget.snippetId,
      targetAuthorId: reportTarget.targetAuthorId,
      targetUsername: reportTarget.targetUsername,
      reason,
      details,
    });
    showToast("Report sent privately to the moderation queue.");
  };

  const handleViewUser = (u: string) => {
    if (onViewPublicProfile) onViewPublicProfile(u);
    else window.location.hash = `#/u/${encodeURIComponent(u)}`;
  };

  if (!authReady || loading) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16 text-center">
        <p className="font-mono-code text-xs uppercase tracking-widest" style={{ color: "var(--bb-gold)" }}>
          Loading @{username}...
        </p>
      </main>
    );
  }

  if (!user || !isMember) {
    return (
      <main className="max-w-2xl mx-auto px-5 sm:px-8 py-16">
        <div
          className="paper-sheet torn-card stamp-shadow-lg px-7 py-10 text-center space-y-4"
          style={{ border: "2.5px solid #242321", color: "#242321" }}
        >
          <Lock size={40} className="mx-auto" style={{ color: "#856B4F" }} />
          <h1 className="font-display text-3xl font-black">Members Only</h1>
          <p className="text-sm leading-relaxed" style={{ color: "#554635" }}>
            Public profiles are visible only to active members. Sign in with Google, pass the 5-question Wildcard Quiz, and complete your profile to view member pages.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
            }}
          >
            Go to My Profile
          </button>
        </div>
      </main>
    );
  }

  const isMe = Boolean(user && profile && profile.uid === user.uid);
  const isBlocked = Boolean(profile && blockedUids.has(profile.uid));
  const isMuted = Boolean(profile && mutedUids.has(profile.uid));

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => onNavigate("snippets")}
          className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline underline-offset-4"
          style={{ color: "var(--bb-ink-muted)" }}
        >
          <ArrowLeft size={14} />
          <span>Back to Snippets</span>
        </button>

        {profile && !isMe && myProfile && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void handleToggleMute(profile.uid, profile.username)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: isMuted ? "var(--bb-accent)" : "var(--bb-surface)",
                color: isMuted ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <VolumeX size={13} />
              <span>{isMuted ? "Unmute" : "Mute"}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleToggleBlock(profile.uid, profile.username)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: isBlocked ? "var(--bb-danger)" : "var(--bb-surface)",
                color: isBlocked ? "#fff" : "var(--bb-danger)",
                borderColor: "var(--bb-danger)",
              }}
            >
              <Ban size={13} />
              <span>{isBlocked ? "Unblock" : "Block"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setReportTarget({
                  targetType: "profile",
                  targetId: profile.uid,
                  targetAuthorId: profile.uid,
                  targetUsername: profile.username,
                  label: `@${profile.username}'s profile`,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: "var(--bb-surface)",
                color: "var(--bb-ink-muted)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <Flag size={13} />
              <span>Report</span>
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          className="px-4 py-2 rounded border text-xs font-bold"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "var(--bb-accent-ink)",
            borderColor: "#242321",
          }}
        >
          {notice}
        </div>
      )}

      {error ? (
        <div
          className="p-5 rounded border text-sm"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          {error}
        </div>
      ) : !profile ? (
        <div
          className="p-8 rounded border text-center space-y-2"
          style={{
            backgroundColor: "var(--bb-surface)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          <h1 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
            Member not found
          </h1>
          <p className="text-sm" style={{ color: "var(--bb-ink-muted)" }}>
            No active member profile exists for @{username}.
          </p>
        </div>
      ) : (
        <>
          <ProfileCard
            displayName={profile.displayName}
            username={profile.username}
            bio={profile.bio}
            avatarType={profile.avatarType}
            bananaAvatarId={profile.bananaAvatarId}
            avatarDataUrl={profile.avatarDataUrl}
            accentColor={profile.accentColor}
            profileTheme={profile.profileTheme}
            joinedAt={profile.createdAt}
            snippetCount={realCount}
          />

          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
              Snippets by @{profile.username}
            </h2>
            {isBlocked ? (
              <div
                className="p-6 rounded border text-center text-xs"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border)",
                  color: "var(--bb-ink-muted)",
                }}
              >
                You blocked @{profile.username}. Unblock them above to view their Snippets.
              </div>
            ) : snippets.length === 0 ? (
              <div
                className="p-7 rounded-md border text-center space-y-2"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border)",
                }}
              >
                <MessageSquare size={24} className="mx-auto" style={{ color: "var(--bb-ink-subtle)" }} />
                <p className="text-xs leading-relaxed max-w-md mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
                  No Snippets published yet. Emails, private chats, and settings are never shown.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {snippets.map((s) => (
                  <SnippetCard
                    key={s.id}
                    snippet={s}
                    authorProfile={profile}
                    myProfile={myProfile}
                    isAdmin={isAdmin}
                    blockedUids={blockedUids}
                    mutedUids={mutedUids}
                    onViewProfile={handleViewUser}
                    onEdit={async (id, nextText) => {
                      const updated = await updateSnippetContent(id, nextText, {
                        authorUsername: s.authorUsername,
                        authorDisplayName: s.authorDisplayName,
                        displayAuthorHandle: s.displayAuthorHandle,
                        displayAuthorName: s.displayAuthorName,
                        topic: s.topic,
                      });
                      setSnippets((prev) => prev.map((item) => (item.id === id ? updated : item)));
                      showToast("Snippet updated.");
                    }}
                    onDelete={async (id) => {
                      await deleteSnippetDoc(id);
                      setSnippets((prev) => prev.filter((item) => item.id !== id));
                      setRealCount((c) => Math.max(0, c - 1));
                      showToast("Snippet deleted.");
                    }}
                    onAdminVisibility={
                      isAdmin
                        ? async (id, next) => {
                            await adminSetSnippetVisibility(id, next);
                            setSnippets((prev) => prev.filter((item) => item.id !== id));
                            setRealCount((c) => Math.max(0, c - 1));
                            showToast(`Snippet marked ${next}.`);
                          }
                        : undefined
                    }
                    onAdminToggleDemo={
                      isAdmin
                        ? async (id, nextDemo) => {
                            const updated = await adminSetSnippetDemo(id, nextDemo);
                            setSnippets((prev) => prev.map((item) => (item.id === id ? updated : item)));
                            showToast(nextDemo ? "Marked as Demo Snippet." : "Demo badge removed.");
                          }
                        : undefined
                    }
                    onBlock={handleToggleBlock}
                    onMute={handleToggleMute}
                    onRequestReport={(target) => setReportTarget(target)}
                    onAskAboutSnippet={myProfile && myProfile.status === "active" ? onAskAboutSnippet : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <ReportModal
        open={Boolean(reportTarget)}
        targetType={reportTarget?.targetType || "profile"}
        targetLabel={reportTarget?.label || "profile"}
        onClose={() => setReportTarget(null)}
        onSubmit={handleSubmitReport}
      />
    </main>
  );
}

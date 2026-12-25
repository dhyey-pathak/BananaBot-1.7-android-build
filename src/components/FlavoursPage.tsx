import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Globe,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import {
  adminDeleteSharedFlavour,
  createFlavour,
  deleteFlavour,
  FLAVOURS_MAX_INSTRUCTIONS,
  FLAVOURS_MAX_NAME,
  FLAVOURS_MAX_TAGLINE,
  listMyFlavours,
  listSharedFlavours,
  updateFlavour,
} from "../lib/flavoursStore";
import { hasActiveSnippetAccess } from "../lib/profileStore";
import {
  BUILTIN_FLAVOURS,
  type ActiveFlavourInput,
  type FlavourDoc,
  type PageId,
  type SharedFlavourDoc,
} from "../types";

interface FlavoursPageProps {
  activeFlavourId: string;
  onSelectFlavour: (flavour: ActiveFlavourInput) => void;
  onNavigate: (page: PageId) => void;
}

export function FlavoursPage({
  activeFlavourId,
  onSelectFlavour,
  onNavigate,
}: FlavoursPageProps) {
  const { user, authReady, privateAccount, publicProfile, isAdmin, signInWithGoogle } = useAuth();
  const isActiveMember = hasActiveSnippetAccess({
    user,
    privateAccount,
    publicProfile,
    isAdmin,
  });

  const [myFlavours, setMyFlavours] = useState<FlavourDoc[]>([]);
  const [sharedFlavours, setSharedFlavours] = useState<SharedFlavourDoc[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [loadingShared, setLoadingShared] = useState(false);
  const [errorMine, setErrorMine] = useState<string | null>(null);
  const [errorShared, setErrorShared] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [taglineDraft, setTaglineDraft] = useState("");
  const [instructionsDraft, setInstructionsDraft] = useState("");
  const [shareDraft, setShareDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmAdminRemoveId, setConfirmAdminRemoveId] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyFlavours([]);
      return;
    }
    setLoadingMine(true);
    setErrorMine(null);
    try {
      const list = await listMyFlavours(user.uid);
      setMyFlavours(list);
    } catch (err) {
      setErrorMine((err as Error)?.message || "Could not load your saved Flavours.");
    } finally {
      setLoadingMine(false);
    }
  }, [user]);

  const loadShared = useCallback(async () => {
    if (!isActiveMember && !isAdmin) {
      setSharedFlavours([]);
      return;
    }
    setLoadingShared(true);
    setErrorShared(null);
    try {
      const list = await listSharedFlavours();
      setSharedFlavours(list);
    } catch (err) {
      setErrorShared((err as Error)?.message || "Could not load shared Flavours.");
    } finally {
      setLoadingShared(false);
    }
  }, [isActiveMember, isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    void loadMine();
    void loadShared();
  }, [authReady, loadMine, loadShared]);

  const resetForm = () => {
    setEditingId(null);
    setNameDraft("");
    setTaglineDraft("");
    setInstructionsDraft("");
    setShareDraft(false);
    setFormError(null);
    setFormOpen(false);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setNameDraft("");
    setTaglineDraft("");
    setInstructionsDraft("");
    setShareDraft(false); // Strictly private by default
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (flavour: FlavourDoc) => {
    setEditingId(flavour.id);
    setNameDraft(flavour.name);
    setTaglineDraft(flavour.tagline);
    setInstructionsDraft(flavour.instructions);
    setShareDraft(flavour.shared);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setSaving(true);
    try {
      if (editingId) {
        const updated = await updateFlavour({
          ownerId: user.uid,
          flavourId: editingId,
          name: nameDraft,
          tagline: taglineDraft,
          instructions: instructionsDraft,
          shared: isActiveMember ? shareDraft : false,
          authorProfile: publicProfile,
        });
        setMyFlavours((prev) =>
          prev.map((item) => (item.id === editingId ? { ...item, ...updated, createdAt: item.createdAt } : item))
        );
        if (activeFlavourId === editingId) {
          onSelectFlavour({
            id: updated.id,
            name: updated.name,
            instructions: updated.instructions,
          });
        }
        showNotice(updated.shared ? "Flavour updated and shared." : "Flavour updated (private).");
      } else {
        const created = await createFlavour({
          ownerId: user.uid,
          name: nameDraft,
          tagline: taglineDraft,
          instructions: instructionsDraft,
          share: isActiveMember ? shareDraft : false,
          authorProfile: publicProfile,
        });
        setMyFlavours((prev) => [created, ...prev]);
        showNotice(created.shared ? "Flavour saved and shared." : "Flavour saved privately.");
      }
      resetForm();
      if (isActiveMember || isAdmin) {
        void loadShared();
      }
    } catch (err) {
      setFormError((err as Error)?.message || "Could not save Flavour.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleShare = async (flavour: FlavourDoc) => {
    if (!user || !isActiveMember) return;
    setBusyId(flavour.id);
    setErrorMine(null);
    try {
      const nextShared = !flavour.shared;
      const updated = await updateFlavour({
        ownerId: user.uid,
        flavourId: flavour.id,
        name: flavour.name,
        tagline: flavour.tagline,
        instructions: flavour.instructions,
        shared: nextShared,
        authorProfile: publicProfile,
      });
      setMyFlavours((prev) =>
        prev.map((item) => (item.id === flavour.id ? { ...item, shared: updated.shared, updatedAt: updated.updatedAt } : item))
      );
      showNotice(nextShared ? "Shared with active members." : "Switched back to private.");
      void loadShared();
    } catch (err) {
      setErrorMine((err as Error)?.message || "Could not update sharing setting.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (flavourId: string) => {
    if (!user) return;
    setBusyId(flavourId);
    setErrorMine(null);
    try {
      await deleteFlavour(user.uid, flavourId);
      setMyFlavours((prev) => prev.filter((item) => item.id !== flavourId));
      setSharedFlavours((prev) => prev.filter((item) => item.id !== flavourId));
      setConfirmDeleteId(null);
      if (activeFlavourId === flavourId) {
        onSelectFlavour({
          id: BUILTIN_FLAVOURS[0].id,
          name: BUILTIN_FLAVOURS[0].name,
          instructions: BUILTIN_FLAVOURS[0].instructions,
        });
      }
      showNotice("Flavour deleted.");
    } catch (err) {
      setErrorMine((err as Error)?.message || "Could not delete Flavour.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminRemoveShared = async (flavourId: string) => {
    if (!isAdmin) return;
    setBusyId(flavourId);
    setErrorShared(null);
    try {
      await adminDeleteSharedFlavour(flavourId);
      setSharedFlavours((prev) => prev.filter((item) => item.id !== flavourId));
      setConfirmAdminRemoveId(null);
      showNotice("Shared Flavour removed from community list.");
    } catch (err) {
      setErrorShared((err as Error)?.message || "Could not remove shared Flavour.");
    } finally {
      setBusyId(null);
    }
  };

  const useFlavourInChat = (flavour: ActiveFlavourInput) => {
    onSelectFlavour(flavour);
    onNavigate("chat");
  };

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono-code text-xs uppercase tracking-widest font-bold" style={{ color: "var(--bb-gold)" }}>
              <Sparkles size={14} />
              <span>Bot Personalities</span>
            </div>
            <h1 className="font-display font-black text-3xl sm:text-5xl tracking-tight" style={{ color: "var(--bb-ink)" }}>
              Flavours
            </h1>
            <p className="text-sm sm:text-base max-w-2xl leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
              Save reusable tone presets for your BananaBot chats. Custom Flavours stay strictly private unless you explicitly choose to share them with active members.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer transition-colors hover:opacity-90 focus:outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bb-bg-alt)",
                color: "var(--bb-ink)",
                border: "1.5px solid var(--bb-border-strong)",
              }}
            >
              Back to Chat
            </button>
            {user && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow transition-transform motion-safe:hover:-translate-y-0.5 focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <Plus size={14} />
                <span>New Flavour</span>
              </button>
            )}
          </div>
        </div>

        {/* Strict safety notice */}
        <div
          className="rounded-sm px-4 py-3 flex items-start gap-3 border"
          style={{
            backgroundColor: "var(--bb-bg-alt)",
            borderColor: "var(--bb-border-strong)",
          }}
        >
          <ShieldCheck size={18} className="shrink-0 mt-0.5" style={{ color: "var(--bb-gold)" }} />
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            <strong style={{ color: "var(--bb-ink)" }}>Safety stays locked:</strong>{" "}
            Flavours only adjust writing tone and style. They never override platform safety, security, privacy, abuse-prevention, or moderation rules, and never grant admin access or reveal private data.
          </p>
        </div>

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="rounded px-3.5 py-2 text-xs font-bold border inline-flex items-center gap-2"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "#242321",
              borderColor: "#242321",
            }}
          >
            <Check size={14} />
            <span>{statusNotice}</span>
          </div>
        )}
      </header>

      {/* Section 1: Built-in Presets */}
      <section aria-labelledby="builtin-flavours-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="builtin-flavours-heading" className="font-display font-black text-2xl" style={{ color: "var(--bb-ink)" }}>
            Built-in presets
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-subtle)" }}>
            Ready for everyone—pick one to jump straight into Chat with that tone.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BUILTIN_FLAVOURS.map((preset) => {
            const isActive = activeFlavourId === preset.id;
            return (
              <article
                key={preset.id}
                className="rounded-sm p-4 flex flex-col justify-between gap-4 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-surface-elevated)",
                  border: isActive ? "2px solid var(--bb-accent)" : "1.5px solid var(--bb-border-strong)",
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-black text-lg" style={{ color: "var(--bb-ink)" }}>
                      {preset.name}
                    </h3>
                    {isActive && (
                      <span
                        className="font-mono-code text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: "var(--bb-accent)", color: "#242321" }}
                      >
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                    {preset.tagline}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    useFlavourInChat({
                      id: preset.id,
                      name: preset.name,
                      instructions: preset.instructions,
                    })
                  }
                  className="w-full py-2 px-3 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: isActive ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                    color: isActive ? "#242321" : "var(--bb-ink)",
                    border: "1.5px solid var(--bb-border-strong)",
                  }}
                >
                  {isActive ? "Continue in Chat" : "Use in Chat"}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Create / Edit form */}
      {user && formOpen && (
        <section
          aria-labelledby="flavour-form-heading"
          className="rounded-sm p-5 sm:p-6 stamp-shadow space-y-4"
          style={{
            backgroundColor: "var(--bb-surface-elevated)",
            border: "2px solid var(--bb-border-strong)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="flavour-form-heading" className="font-display font-black text-xl" style={{ color: "var(--bb-ink)" }}>
              {editingId ? "Edit Flavour" : "Create custom Flavour"}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close Flavour form"
              className="p-1.5 rounded cursor-pointer hover:bg-black/10 focus:outline-none focus:ring-2"
              style={{ color: "var(--bb-ink-muted)" }}
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="flavour-name" className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-muted)" }}>
                  Name ({nameDraft.length}/{FLAVOURS_MAX_NAME})
                </label>
                <input
                  id="flavour-name"
                  type="text"
                  required
                  maxLength={FLAVOURS_MAX_NAME}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Strict Code Reviewer"
                  className="w-full px-3 py-2 text-sm rounded border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    color: "var(--bb-ink)",
                    borderColor: "var(--bb-border-strong)",
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="flavour-tagline" className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-muted)" }}>
                  Short tagline ({taglineDraft.length}/{FLAVOURS_MAX_TAGLINE})
                </label>
                <input
                  id="flavour-tagline"
                  type="text"
                  maxLength={FLAVOURS_MAX_TAGLINE}
                  value={taglineDraft}
                  onChange={(e) => setTaglineDraft(e.target.value)}
                  placeholder="Optional one-line description"
                  className="w-full px-3 py-2 text-sm rounded border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    color: "var(--bb-ink)",
                    borderColor: "var(--bb-border-strong)",
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="flavour-instructions" className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-muted)" }}>
                Tone &amp; style instructions ({instructionsDraft.length}/{FLAVOURS_MAX_INSTRUCTIONS})
              </label>
              <textarea
                id="flavour-instructions"
                required
                rows={4}
                maxLength={FLAVOURS_MAX_INSTRUCTIONS}
                value={instructionsDraft}
                onChange={(e) => setInstructionsDraft(e.target.value)}
                placeholder="Describe how BananaBot should sound—e.g. concise bullet points, friendly analogies, ask a short follow-up question..."
                className="w-full px-3 py-2 text-sm rounded border resize-y focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  color: "var(--bb-ink)",
                  borderColor: "var(--bb-border-strong)",
                }}
              />
            </div>

            <label
              className={`flex items-start gap-2.5 text-xs sm:text-sm ${
                isActiveMember ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
              }`}
              style={{ color: "var(--bb-ink-muted)" }}
            >
              <input
                type="checkbox"
                checked={isActiveMember ? shareDraft : false}
                disabled={!isActiveMember}
                onChange={(e) => setShareDraft(e.target.checked)}
                className="mt-0.5 accent-[#242321]"
              />
              <span>
                <strong style={{ color: "var(--bb-ink)" }}>Share with active members</strong>{" "}
                (unchecked by default—stays strictly private to your account unless you turn this on).
                {!isActiveMember && " Pass the Wildcard Quiz & finish profile setup to share Flavours."}
              </span>
            </label>

            {formError && (
              <p role="alert" className="text-xs font-semibold" style={{ color: "var(--bb-danger)" }}>
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--bb-accent)",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                {saving ? "Saving..." : editingId ? "Save changes" : "Save Flavour"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-xs font-bold rounded cursor-pointer border focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--bb-bg-alt)",
                  color: "var(--bb-ink-muted)",
                  borderColor: "var(--bb-border-strong)",
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Section 2: My Saved Flavours */}
      <section aria-labelledby="my-flavours-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 id="my-flavours-heading" className="font-display font-black text-2xl" style={{ color: "var(--bb-ink)" }}>
              My saved Flavours
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-subtle)" }}>
              Private by default—only your account can see your private Flavours.
            </p>
          </div>
          {user && !formOpen && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 cursor-pointer hover:opacity-80"
              style={{ color: "var(--bb-ink)" }}
            >
              <Plus size={13} />
              <span>Create one</span>
            </button>
          )}
        </div>

        {!user ? (
          <div
            className="rounded-sm p-6 border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            style={{
              backgroundColor: "var(--bb-bg-alt)",
              borderColor: "var(--bb-border-strong)",
            }}
          >
            <div className="space-y-1">
              <p className="font-display font-bold text-lg" style={{ color: "var(--bb-ink)" }}>
                Sign in to save your own Flavours
              </p>
              <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-muted)" }}>
                Guests can still use the four built-in presets right away inside Chat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow shrink-0"
              style={{
                backgroundColor: "var(--bb-accent)",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              Sign in with Google
            </button>
          </div>
        ) : loadingMine ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-36 rounded-sm border motion-safe:animate-pulse"
                style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-border)" }}
              />
            ))}
          </div>
        ) : errorMine ? (
          <div
            role="alert"
            className="rounded-sm p-4 border flex items-center justify-between gap-3 text-xs sm:text-sm"
            style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-danger)", color: "var(--bb-danger)" }}
          >
            <span>{errorMine}</span>
            <button
              type="button"
              onClick={() => void loadMine()}
              className="font-bold underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : myFlavours.length === 0 ? (
          <div
            className="rounded-sm p-6 border text-center space-y-2"
            style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-border)" }}
          >
            <p className="font-display font-bold text-lg" style={{ color: "var(--bb-ink)" }}>
              No custom Flavours saved yet
            </p>
            <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-muted)" }}>
              Create your own private bot tone—like a study buddy, rubber duck, or crisp editor.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myFlavours.map((flavour) => {
              const isActive = activeFlavourId === flavour.id;
              const isBusy = busyId === flavour.id;
              return (
                <article
                  key={flavour.id}
                  className="rounded-sm p-5 flex flex-col justify-between gap-4 stamp-shadow"
                  style={{
                    backgroundColor: "var(--bb-surface-elevated)",
                    border: isActive ? "2px solid var(--bb-accent)" : "1.5px solid var(--bb-border-strong)",
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-display font-black text-xl leading-tight" style={{ color: "var(--bb-ink)" }}>
                        {flavour.name}
                      </h3>
                      <span
                        className="inline-flex items-center gap-1 font-mono-code text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
                        style={{
                          backgroundColor: flavour.shared ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                          color: flavour.shared ? "#242321" : "var(--bb-ink-muted)",
                          borderColor: "var(--bb-border-strong)",
                        }}
                      >
                        {flavour.shared ? <Globe size={11} /> : <Lock size={11} />}
                        <span>{flavour.shared ? "Shared" : "Private"}</span>
                      </span>
                    </div>
                    {flavour.tagline && (
                      <p className="text-xs font-semibold" style={{ color: "var(--bb-ink-muted)" }}>
                        {flavour.tagline}
                      </p>
                    )}
                    <p
                      className="text-xs leading-relaxed whitespace-pre-wrap break-words rounded p-2.5 border"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        borderColor: "var(--bb-border)",
                        color: "var(--bb-ink-subtle)",
                      }}
                    >
                      {flavour.instructions}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: "var(--bb-border)" }}>
                    <button
                      type="button"
                      onClick={() =>
                        useFlavourInChat({
                          id: flavour.id,
                          name: flavour.name,
                          instructions: flavour.instructions,
                        })
                      }
                      className="px-3 py-1.5 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer focus:outline-none focus:ring-2"
                      style={{
                        backgroundColor: isActive ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                        color: isActive ? "#242321" : "var(--bb-ink)",
                        border: "1.5px solid var(--bb-border-strong)",
                      }}
                    >
                      {isActive ? "Active in Chat" : "Use in Chat"}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(flavour)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer border disabled:opacity-50 hover:opacity-85"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        color: "var(--bb-ink-muted)",
                        borderColor: "var(--bb-border)",
                      }}
                    >
                      <Pencil size={12} />
                      <span>Edit</span>
                    </button>

                    {isActiveMember && (
                      <button
                        type="button"
                        onClick={() => void handleToggleShare(flavour)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer border disabled:opacity-50 hover:opacity-85"
                        style={{
                          backgroundColor: "var(--bb-bg)",
                          color: "var(--bb-ink-muted)",
                          borderColor: "var(--bb-border)",
                        }}
                      >
                        {flavour.shared ? <Lock size={12} /> : <Globe size={12} />}
                        <span>{flavour.shared ? "Make private" : "Share"}</span>
                      </button>
                    )}

                    {confirmDeleteId === flavour.id ? (
                      <span className="inline-flex items-center gap-1.5 ml-auto bb-panel-enter">
                        <button
                          type="button"
                          onClick={() => void handleDelete(flavour.id)}
                          disabled={isBusy}
                          className="px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer"
                          style={{ backgroundColor: "var(--bb-danger)", color: "#fff" }}
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs font-semibold underline cursor-pointer"
                          style={{ color: "var(--bb-ink-subtle)" }}
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(flavour.id)}
                        disabled={isBusy}
                        aria-label={`Delete ${flavour.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ml-auto border disabled:opacity-50 hover:opacity-85"
                        style={{
                          backgroundColor: "var(--bb-bg)",
                          color: "var(--bb-danger)",
                          borderColor: "var(--bb-border)",
                        }}
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Shared by Members */}
      <section aria-labelledby="shared-flavours-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="shared-flavours-heading" className="font-display font-black text-2xl" style={{ color: "var(--bb-ink)" }}>
            Shared by members
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-subtle)" }}>
            Flavours explicitly shared by active members. Never includes anyone&apos;s private Flavours.
          </p>
        </div>

        {!isActiveMember && !isAdmin ? (
          <div
            className="rounded-sm p-5 border text-xs sm:text-sm"
            style={{
              backgroundColor: "var(--bb-bg-alt)",
              borderColor: "var(--bb-border)",
              color: "var(--bb-ink-muted)",
            }}
          >
            Community-shared Flavours are visible only to active members.
          </div>
        ) : loadingShared ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-32 rounded-sm border motion-safe:animate-pulse"
                style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-border)" }}
              />
            ))}
          </div>
        ) : errorShared ? (
          <div
            role="alert"
            className="rounded-sm p-4 border flex items-center justify-between gap-3 text-xs sm:text-sm"
            style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-danger)", color: "var(--bb-danger)" }}
          >
            <span>{errorShared}</span>
            <button
              type="button"
              onClick={() => void loadShared()}
              className="font-bold underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : sharedFlavours.length === 0 ? (
          <div
            className="rounded-sm p-6 border text-center space-y-1.5"
            style={{ backgroundColor: "var(--bb-bg-alt)", borderColor: "var(--bb-border)" }}
          >
            <p className="font-display font-bold text-lg" style={{ color: "var(--bb-ink)" }}>
              No shared Flavours yet
            </p>
            <p className="text-xs sm:text-sm" style={{ color: "var(--bb-ink-muted)" }}>
              When a member explicitly shares a Flavour, it will appear here for active members to try.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sharedFlavours.map((flavour) => {
              const isActive = activeFlavourId === flavour.id;
              const isBusy = busyId === flavour.id;
              return (
                <article
                  key={flavour.id}
                  className="rounded-sm p-5 flex flex-col justify-between gap-4 stamp-shadow"
                  style={{
                    backgroundColor: "var(--bb-surface-elevated)",
                    border: isActive ? "2px solid var(--bb-accent)" : "1.5px solid var(--bb-border-strong)",
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display font-black text-xl leading-tight" style={{ color: "var(--bb-ink)" }}>
                        {flavour.name}
                      </h3>
                      <span className="font-mono-code text-xs font-bold" style={{ color: "var(--bb-gold)" }}>
                        @{flavour.authorUsername}
                      </span>
                    </div>
                    {flavour.tagline && (
                      <p className="text-xs font-semibold" style={{ color: "var(--bb-ink-muted)" }}>
                        {flavour.tagline}
                      </p>
                    )}
                    <p
                      className="text-xs leading-relaxed whitespace-pre-wrap break-words rounded p-2.5 border"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        borderColor: "var(--bb-border)",
                        color: "var(--bb-ink-subtle)",
                      }}
                    >
                      {flavour.instructions}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: "var(--bb-border)" }}>
                    <button
                      type="button"
                      onClick={() =>
                        useFlavourInChat({
                          id: flavour.id,
                          name: flavour.name,
                          instructions: flavour.instructions,
                        })
                      }
                      className="px-3 py-1.5 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer focus:outline-none focus:ring-2"
                      style={{
                        backgroundColor: isActive ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                        color: isActive ? "#242321" : "var(--bb-ink)",
                        border: "1.5px solid var(--bb-border-strong)",
                      }}
                    >
                      {isActive ? "Active in Chat" : "Use in Chat"}
                    </button>

                    {isAdmin && (
                      confirmAdminRemoveId === flavour.id ? (
                        <span className="inline-flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => void handleAdminRemoveShared(flavour.id)}
                            disabled={isBusy}
                            className="px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer"
                            style={{ backgroundColor: "var(--bb-danger)", color: "#fff" }}
                          >
                            Confirm remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAdminRemoveId(null)}
                            className="text-xs font-semibold underline cursor-pointer"
                            style={{ color: "var(--bb-ink-subtle)" }}
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmAdminRemoveId(flavour.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ml-auto border disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--bb-bg)",
                            color: "var(--bb-danger)",
                            borderColor: "var(--bb-border)",
                          }}
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      )
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { BANANA_AVATARS, MemberAvatar } from "./BananaAvatars";
import {
  deleteHousePersona,
  listHousePersonas,
  makePersonaId,
  mergePersonasWithStarters,
  normalizePersonaHandle,
  PERSONA_MAX_BADGE_LEN,
  PERSONA_MAX_BIO_LEN,
  PERSONA_MAX_NAME_LEN,
  saveHousePersona,
  seedStarterHousePersonas,
  STARTER_HOUSE_PERSONAS,
  toggleHousePersonaActive,
  validatePersonaDraft,
} from "../lib/housePersonas";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  PROFILE_ACCENTS,
  type HousePersonaDoc,
  type ProfileAccentColor,
} from "../types";

interface HousePersonasManagerProps {
  isAdmin: boolean;
  adminUid: string;
  onUpdated?: (personas: HousePersonaDoc[]) => void;
}

interface DraftState {
  id: string | null;
  displayName: string;
  handle: string;
  avatar: string;
  color: ProfileAccentColor;
  bio: string;
  badgeLabel: string;
  showBadge: boolean;
  active: boolean;
}

const EMPTY_DRAFT: DraftState = {
  id: null,
  displayName: "",
  handle: "",
  avatar: "classic",
  color: "#F5CE42",
  bio: "",
  badgeLabel: HOUSE_PERSONA_BADGE_PRESETS[0],
  showBadge: true,
  active: true,
};

export function HousePersonasManager({
  isAdmin,
  adminUid,
  onUpdated,
}: HousePersonasManagerProps) {
  const [stored, setStored] = useState<HousePersonaDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<DraftState>(EMPTY_DRAFT);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const onUpdatedRef = useRef(onUpdated);
  useEffect(() => {
    onUpdatedRef.current = onUpdated;
  }, [onUpdated]);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listHousePersonas();
      setStored(list);
      onUpdatedRef.current?.(mergePersonasWithStarters(list));
    } catch {
      setError("Could not load House Personas right now.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!isAdmin) return null;

  const personas = mergePersonasWithStarters(stored);
  const usingStartersOnly = stored.length === 0;

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const openNew = () => {
    setDraft(EMPTY_DRAFT);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (p: HousePersonaDoc) => {
    setDraft({
      id: p.id,
      displayName: p.displayName,
      handle: p.handle,
      avatar: p.avatar,
      color: p.color,
      bio: p.bio,
      badgeLabel: p.badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0],
      showBadge: p.showBadge,
      active: p.active,
    });
    setError(null);
    setEditorOpen(true);
  };

  const handleSeedStarters = async () => {
    setBusy(true);
    setError(null);
    try {
      const seeded = await seedStarterHousePersonas(adminUid);
      setStored(seeded);
      onUpdated?.(seeded);
      showToast("Loaded 5 starter House Personas.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save starter personas.");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const targetId = draft.id || makePersonaId(draft.handle);
      const nextEntry = {
        id: targetId,
        displayName: draft.displayName,
        handle: normalizePersonaHandle(draft.handle),
        avatar: draft.avatar,
        color: draft.color,
        bio: draft.bio,
        badgeLabel: draft.badgeLabel,
        showBadge: draft.showBadge,
        active: draft.active,
      };
      let next: HousePersonaDoc[];
      if (usingStartersOnly) {
        const validated = validatePersonaDraft(nextEntry);
        if (!validated.ok) {
          throw new Error(validated.error);
        }
        const safeEntry: HousePersonaDoc = { id: targetId, ...validated.value };
        const merged = STARTER_HOUSE_PERSONAS.some((s) => s.id === targetId)
          ? STARTER_HOUSE_PERSONAS.map((s) => (s.id === targetId ? { ...s, ...safeEntry } : s))
          : [...STARTER_HOUSE_PERSONAS, safeEntry];
        next = await seedStarterHousePersonas(adminUid, merged);
      } else {
        await saveHousePersona(adminUid, nextEntry);
        next = await listHousePersonas();
      }
      setEditorOpen(false);
      setDraft(EMPTY_DRAFT);
      setStored(next);
      onUpdatedRef.current?.(mergePersonasWithStarters(next));
      showToast("House Persona saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save persona.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (p: HousePersonaDoc) => {
    setBusy(true);
    setError(null);
    try {
      let next: HousePersonaDoc[];
      if (usingStartersOnly) {
        const merged = STARTER_HOUSE_PERSONAS.map((s) =>
          s.id === p.id ? { ...s, active: !s.active } : s
        );
        next = await seedStarterHousePersonas(adminUid, merged);
      } else {
        await toggleHousePersonaActive(p.id, !p.active);
        next = await listHousePersonas();
      }
      setStored(next);
      onUpdatedRef.current?.(mergePersonasWithStarters(next));
      showToast(!p.active ? `${p.displayName} activated.` : `${p.displayName} paused.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update persona status.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (personaId: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteHousePersona(personaId);
      setConfirmDeleteId(null);
      const next = await listHousePersonas();
      setStored(next);
      onUpdatedRef.current?.(mergePersonasWithStarters(next));
      showToast("House Persona deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete persona.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="House Personas manager"
      className="rounded-md p-5 sm:p-6 border space-y-4"
      style={{
        backgroundColor: "var(--bb-surface)",
        borderColor: "var(--bb-border-strong)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles size={18} style={{ color: "var(--bb-gold)" }} aria-hidden="true" />
            <h3 className="font-display text-xl sm:text-2xl font-black" style={{ color: "var(--bb-ink)" }}>
              House Personas
            </h3>
          </div>
          <p className="text-xs leading-relaxed max-w-xl" style={{ color: "var(--bb-ink-muted)" }}>
            Snippets-only curator personas for admins. No fake Auth accounts, no sign-ins, never listed as real members. Ownership always stays tied to your real admin UID.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {usingStartersOnly && (
            <button
              type="button"
              disabled={busy || loading}
              onClick={() => void handleSeedStarters()}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "#FFF3B0",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Save 5 Starters</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold cursor-pointer"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Add Persona</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            aria-label="Refresh House Personas"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded border cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: "var(--bb-bg)",
              borderColor: "var(--bb-border-strong)",
              color: "var(--bb-ink)",
            }}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : undefined} aria-hidden="true" />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="px-3 py-2 rounded border text-xs font-bold flex items-center gap-2"
          style={{
            backgroundColor: "#FFF3B0",
            borderColor: "#242321",
            color: "#242321",
          }}
        >
          <Check size={14} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-3 py-2 rounded border text-xs font-bold"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            borderColor: "var(--bb-danger)",
            color: "var(--bb-danger)",
          }}
        >
          {error}
        </div>
      )}

      {/* Editor form */}
      {editorOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-md p-4 border-2 space-y-3 bb-panel-enter"
          style={{
            backgroundColor: "var(--bb-bg)",
            borderColor: "#242321",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono-code text-xs font-black uppercase tracking-wider" style={{ color: "var(--bb-gold)" }}>
              {draft.id ? "Edit Persona" : "New House Persona"}
            </p>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              aria-label="Close persona editor"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 rounded cursor-pointer"
              style={{ color: "var(--bb-ink)" }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-[11px] font-bold" style={{ color: "var(--bb-ink-muted)" }}>
                Display name
              </span>
              <input
                type="text"
                maxLength={PERSONA_MAX_NAME_LEN}
                value={draft.displayName}
                onChange={(e) => setDraft((prev) => ({ ...prev, displayName: e.target.value }))}
                placeholder="Midnight Peel"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded border"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] font-bold" style={{ color: "var(--bb-ink-muted)" }}>
                Handle (3–20, lowercase)
              </span>
              <input
                type="text"
                maxLength={20}
                value={draft.handle}
                onChange={(e) => setDraft((prev) => ({ ...prev, handle: e.target.value }))}
                placeholder="midnight_peel"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs font-mono-code rounded border"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="text-[11px] font-bold" style={{ color: "var(--bb-ink-muted)" }}>
              Short bio ({draft.bio.length}/{PERSONA_MAX_BIO_LEN})
            </span>
            <input
              type="text"
              maxLength={PERSONA_MAX_BIO_LEN}
              value={draft.bio}
              onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
              placeholder="Late-night thoughts and zine clippings."
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded border"
              style={{
                backgroundColor: "var(--bb-surface)",
                borderColor: "var(--bb-border-strong)",
                color: "var(--bb-ink)",
              }}
            />
          </label>

          {/* Avatar swatches */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold block" style={{ color: "var(--bb-ink-muted)" }}>
              Avatar
            </span>
            <div className="flex flex-wrap gap-2">
              {BANANA_AVATARS.map((opt) => {
                const selected = draft.avatar === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, avatar: opt.id }))}
                    aria-pressed={selected}
                    title={opt.label}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: selected ? "#F5CE42" : "var(--bb-surface)",
                      color: selected ? "#242321" : "var(--bb-ink)",
                      border: selected ? "2px solid #242321" : "1px solid var(--bb-border-strong)",
                    }}
                  >
                    <MemberAvatar displayName={opt.label} avatarType="banana" bananaAvatarId={opt.id} size={24} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color swatches */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold block" style={{ color: "var(--bb-ink-muted)" }}>
              Accent color
            </span>
            <div className="flex flex-wrap gap-2">
              {PROFILE_ACCENTS.map((acc) => {
                const selected = draft.color === acc.hex;
                return (
                  <button
                    key={acc.hex}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, color: acc.hex }))}
                    aria-pressed={selected}
                    aria-label={acc.label}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded text-[11px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      color: "var(--bb-ink)",
                      border: selected ? "2.5px solid #242321" : "1px solid var(--bb-border-strong)",
                      boxShadow: selected ? "2px 2px 0 #F5CE42" : "none",
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-sm border border-[#242321]"
                      style={{ backgroundColor: acc.hex }}
                      aria-hidden="true"
                    />
                    <span>{acc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Badge options */}
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 flex-1 min-w-[160px]">
              <span className="text-[11px] font-bold" style={{ color: "var(--bb-ink-muted)" }}>
                Badge label
              </span>
              <input
                type="text"
                maxLength={PERSONA_MAX_BADGE_LEN}
                value={draft.badgeLabel}
                onChange={(e) => setDraft((prev) => ({ ...prev, badgeLabel: e.target.value }))}
                placeholder="Zine Crew"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded border"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  borderColor: "var(--bb-border-strong)",
                  color: "var(--bb-ink)",
                }}
              />
            </label>

            <div className="flex items-center gap-2 flex-wrap">
              {HOUSE_PERSONA_BADGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, badgeLabel: preset }))}
                  className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold border cursor-pointer"
                  style={{
                    backgroundColor: draft.badgeLabel === preset ? "#FFF3B0" : "var(--bb-surface)",
                    color: "#242321",
                    borderColor: "#242321",
                  }}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                role="switch"
                aria-checked={draft.showBadge}
                onClick={() => setDraft((prev) => ({ ...prev, showBadge: !prev.showBadge }))}
                className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold border cursor-pointer"
                style={{
                  backgroundColor: draft.showBadge ? "#F5CE42" : "var(--bb-bg-alt)",
                  color: draft.showBadge ? "#242321" : "var(--bb-ink-muted)",
                  borderColor: "var(--bb-border-strong)",
                }}
              >
                {draft.showBadge ? "Badge ON" : "Badge OFF"}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded text-xs font-bold border cursor-pointer"
              style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 py-2 rounded text-xs font-extrabold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              {busy ? "Saving..." : "Save Persona"}
            </button>
          </div>
        </form>
      )}

      {/* Roster */}
      {loading ? (
        <p className="text-xs py-4 text-center" style={{ color: "var(--bb-ink-subtle)" }}>
          Loading personas...
        </p>
      ) : (
        <div className="space-y-2.5">
          {usingStartersOnly && (
            <p className="font-mono-code text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
              Showing 5 built-in starter personas ready to post with. Edit any card or tap &ldquo;Save 5 Starters&rdquo; to persist them to Firestore.
            </p>
          )}
          {personas.map((p) => (
            <div
              key={p.id}
              className="rounded border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--bb-bg)",
                borderColor: "var(--bb-border-strong)",
                borderLeft: `4px solid ${p.color}`,
                opacity: p.active ? 1 : 0.68,
              }}
            >
              <div className="flex items-start gap-3 min-w-0">
                <MemberAvatar displayName={p.displayName} avatarType="banana" bananaAvatarId={p.avatar} size={36} />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm truncate" style={{ color: "var(--bb-ink)" }}>
                      {p.displayName}
                    </span>
                    <span className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                      @{p.handle}
                    </span>
                    {p.showBadge && p.badgeLabel && (
                      <span
                        className="px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase leading-none"
                        style={{
                          backgroundColor: "#FFF3B0",
                          color: "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        {p.badgeLabel}
                      </span>
                    )}
                    {!p.active && (
                      <span className="font-mono-code text-[10px] font-bold uppercase" style={{ color: "var(--bb-danger)" }}>
                        Paused
                      </span>
                    )}
                  </div>
                  {p.bio && (
                    <p className="text-xs leading-snug" style={{ color: "var(--bb-ink-muted)" }}>
                      {p.bio}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleActive(p)}
                  className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold border cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: p.active ? "var(--bb-bg-alt)" : "#F5CE42",
                    color: p.active ? "var(--bb-ink)" : "#242321",
                    borderColor: "var(--bb-border-strong)",
                  }}
                >
                  {p.active ? "Pause" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  aria-label={`Edit ${p.displayName}`}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bb-surface)",
                    borderColor: "var(--bb-border-strong)",
                    color: "var(--bb-ink)",
                  }}
                >
                  <Edit3 size={14} aria-hidden="true" />
                </button>
                {!p.isStarter && (
                  confirmDeleteId === p.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold border cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: "var(--bb-surface)",
                          borderColor: "var(--bb-border-strong)",
                          color: "var(--bb-ink)",
                        }}
                      >
                        Keep
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(p.id)}
                        className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer text-white disabled:opacity-50"
                        style={{ backgroundColor: "var(--bb-danger)" }}
                      >
                        Confirm delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      aria-label={`Delete ${p.displayName}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded border cursor-pointer"
                      style={{
                        borderColor: "var(--bb-danger)",
                        color: "var(--bb-danger)",
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

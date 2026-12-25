import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Sparkles, Tag, X } from "lucide-react";
import { MemberAvatar } from "./BananaAvatars";
import {
  HOUSE_PERSONA_BADGE_PRESETS,
  type HousePersonaDoc,
  type PublicProfile,
} from "../types";
import { playSfx } from "../utils/sfxEngine";

interface PostAsPersonaPickerProps {
  isAdmin: boolean;
  adminProfile: PublicProfile;
  personas: HousePersonaDoc[];
  selectedPersonaId: string;
  onSelectPersonaId: (personaId: string) => void;
  showBadge: boolean;
  onToggleShowBadge: (next: boolean) => void;
  badgeLabel: string;
  onChangeBadgeLabel: (next: string) => void;
  onManagePersonas?: () => void;
}

/**
 * Admin-only custom zine-styled "Post As" picker for Snippets, Meme Zone & Snideos.
 * Strictly returns null for non-admins so regular users never see persona controls.
 * - Mobile (< 640px): cream/yellow zine bottom sheet with backdrop & body scroll lock.
 * - Desktop (>= 640px): crisp anchored zine popover with >= 44px option targets.
 */
export function PostAsPersonaPicker({
  isAdmin,
  adminProfile,
  personas,
  selectedPersonaId,
  onSelectPersonaId,
  showBadge,
  onToggleShowBadge,
  badgeLabel,
  onChangeBadgeLabel,
  onManagePersonas,
}: PostAsPersonaPickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const [popoverPos, setPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 120, left: 16, width: 310 });

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const activePersonas = personas.filter((p) => p.active);
  const selectedPersona =
    selectedPersonaId
      ? activePersonas.find((p) => p.id === selectedPersonaId) || null
      : null;

  const updatePosition = useCallback(() => {
    const mobile = window.innerWidth < 640;
    setIsMobile(mobile);
    if (mobile) return;
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(340, Math.max(268, rect.width + 64));
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const left = Math.max(12, Math.min(rect.left, maxLeft));
    const estimatedHeight = 360;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const top =
      spaceBelow >= Math.min(260, estimatedHeight)
        ? rect.bottom + 8
        : Math.max(12, rect.top - estimatedHeight - 8);
    setPopoverPos({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = isMobile ? document.body.style.overflow : "";
    if (isMobile) {
      document.body.style.overflow = "hidden";
    }

    const onResizeOrScroll = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener("resize", onResizeOrScroll, { passive: true });
    window.addEventListener("scroll", onResizeOrScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      if (isMobile) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, isMobile, updatePosition]);

  // Hard UI guard: never render for non-admins
  if (!isAdmin) return null;

  const handleSelect = (nextId: string) => {
    playSfx("picker_menu");
    onSelectPersonaId(nextId);
    const picked = nextId ? activePersonas.find((p) => p.id === nextId) : null;
    if (picked) {
      onToggleShowBadge(picked.showBadge);
      onChangeBadgeLabel(picked.badgeLabel || HOUSE_PERSONA_BADGE_PRESETS[0]);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderPanelContent = () => (
    <div
      className="rounded-md overflow-hidden flex flex-col max-h-[82dvh] sm:max-h-[420px]"
      style={{
        backgroundColor: "#FFFBF2",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: isMobile ? "0 -6px 0 rgba(36, 35, 33, 0.25)" : "5px 5px 0 #242321",
      }}
    >
      <div
        className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b-2 shrink-0"
        style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
      >
        <div className="min-w-0">
          <p className="font-mono-code text-[11px] font-black uppercase tracking-widest text-[#856B4F]">
            Post As (Admin Only)
          </p>
          <p className="text-[11px] text-[#554635] truncate">
            Real ownership stays tied to your admin account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            triggerRef.current?.focus();
          }}
          aria-label="Close Post As picker"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-1 rounded cursor-pointer hover:bg-black/10 shrink-0"
          style={{ color: "#242321" }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div
        id={listboxId}
        role="listbox"
        aria-label="Choose author account or house persona"
        className="p-2 space-y-1.5 overflow-y-auto overscroll-contain bb-scroll"
      >
        {/* Default: Admin's own real account */}
        <button
          type="button"
          role="option"
          aria-selected={!selectedPersona}
          onClick={() => handleSelect("")}
          className="w-full min-h-[52px] px-3 py-2 rounded flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.985]"
          style={
            !selectedPersona
              ? {
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                  boxShadow: "2px 2px 0 #242321",
                }
              : {
                  backgroundColor: "#FFFBF2",
                  color: "#242321",
                  border: "1.5px solid #856B4F",
                }
          }
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <MemberAvatar
              displayName={adminProfile.displayName}
              avatarType={adminProfile.avatarType}
              bananaAvatarId={adminProfile.bananaAvatarId}
              avatarDataUrl={adminProfile.avatarDataUrl}
              size={32}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-extrabold truncate">
                  {adminProfile.displayName}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-black uppercase"
                  style={{
                    backgroundColor: !selectedPersona ? "#242321" : "#F4EBDD",
                    color: !selectedPersona ? "#F5CE42" : "#242321",
                    border: "1px solid #242321",
                  }}
                >
                  You
                </span>
              </div>
              <p className="font-mono-code text-[11px] text-[#554635] truncate">
                @{adminProfile.username} · Default account
              </p>
            </div>
          </div>
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
            style={
              !selectedPersona
                ? { backgroundColor: "#242321", color: "#F5CE42" }
                : { border: "1.5px solid #856B4F", color: "transparent" }
            }
            aria-hidden="true"
          >
            <Check size={13} strokeWidth={3} />
          </span>
        </button>

        {/* Active House Personas */}
        {activePersonas.length > 0 && (
          <p className="px-1 pt-1.5 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#856B4F]">
            House Personas ({activePersonas.length})
          </p>
        )}

        {activePersonas.map((p) => {
          const active = selectedPersona?.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => handleSelect(p.id)}
              className="w-full min-h-[54px] px-3 py-2 rounded flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.985]"
              style={
                active
                  ? {
                      backgroundColor: "#F5CE42",
                      color: "#242321",
                      border: "2px solid #242321",
                      borderLeft: `5px solid ${p.color}`,
                      boxShadow: "2px 2px 0 #242321",
                    }
                  : {
                      backgroundColor: "#FFFBF2",
                      color: "#242321",
                      border: "1.5px solid #856B4F",
                      borderLeft: `5px solid ${p.color}`,
                    }
              }
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <MemberAvatar
                  displayName={p.displayName}
                  avatarType="banana"
                  bananaAvatarId={p.avatar}
                  size={32}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-extrabold truncate">
                      {p.displayName}
                    </span>
                    {p.showBadge && p.badgeLabel && (
                      <span
                        className="px-1.5 py-0.5 rounded-sm font-mono-code text-[9px] font-black uppercase leading-none shrink-0"
                        style={{
                          backgroundColor: active ? "#242321" : "#FFF3B0",
                          color: active ? "#F5CE42" : "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        {p.badgeLabel}
                      </span>
                    )}
                    {p.isStarter && (
                      <span className="font-mono-code text-[9px] font-bold uppercase text-[#856B4F]">
                        Starter
                      </span>
                    )}
                  </div>
                  <p className="font-mono-code text-[11px] text-[#554635] truncate">
                    @{p.handle}
                  </p>
                </div>
              </div>
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                style={
                  active
                    ? { backgroundColor: "#242321", color: "#F5CE42" }
                    : { border: "1.5px solid #856B4F", color: "transparent" }
                }
                aria-hidden="true"
              >
                <Check size={13} strokeWidth={3} />
              </span>
            </button>
          );
        })}

        {activePersonas.length === 0 && (
          <p className="px-2 py-3 text-xs text-[#554635] text-center">
            All house personas are paused right now.
          </p>
        )}
      </div>

      {onManagePersonas && (
        <div
          className="px-3 py-2 border-t-2 shrink-0"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onManagePersonas();
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: "#FFF3B0",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            Manage House Personas
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={
          selectedPersona
            ? `Post as ${selectedPersona.displayName} (@${selectedPersona.handle})`
            : `Post as ${adminProfile.displayName} (your account)`
        }
        className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded text-xs font-extrabold whitespace-nowrap max-w-full cursor-pointer transition-transform active:scale-[0.97]"
        style={
          selectedPersona || open
            ? {
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }
            : {
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "1.5px solid #856B4F",
              }
        }
      >
        <Sparkles size={13} aria-hidden="true" className="shrink-0" />
        <span className="font-mono-code text-[10px] uppercase tracking-wider opacity-80 shrink-0">
          Post As:
        </span>
        <span className="truncate max-w-[140px] sm:max-w-[180px]">
          {selectedPersona ? selectedPersona.displayName : "You"}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {/* Compact badge toggle when a persona is selected */}
      {selectedPersona && (
        <div className="inline-flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-sfx="none"
            onClick={() => {
              playSfx(showBadge ? "toggle_off" : "toggle_on");
              onToggleShowBadge(!showBadge);
            }}
            aria-pressed={showBadge}
            className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded text-[11px] font-bold border cursor-pointer active:scale-[0.97]"
            style={{
              backgroundColor: showBadge ? "#FFF3B0" : "var(--bb-bg-alt)",
              color: showBadge ? "#242321" : "var(--bb-ink-muted)",
              borderColor: showBadge ? "#242321" : "var(--bb-border-strong)",
            }}
          >
            <Tag size={11} aria-hidden="true" />
            <span>{showBadge ? `Badge: ${badgeLabel || "Zine Crew"}` : "Badge: Off"}</span>
          </button>

          {showBadge && (
            <button
              type="button"
              onClick={() =>
                onChangeBadgeLabel(
                  badgeLabel === HOUSE_PERSONA_BADGE_PRESETS[0]
                    ? HOUSE_PERSONA_BADGE_PRESETS[1]
                    : HOUSE_PERSONA_BADGE_PRESETS[0]
                )
              }
              title="Switch persona badge label"
              className="min-h-[44px] px-2.5 py-1.5 rounded font-mono-code text-[10px] font-bold uppercase border cursor-pointer active:scale-[0.97]"
              style={{
                backgroundColor: "var(--bb-bg)",
                color: "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              Switch
            </button>
          )}
        </div>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          isMobile ? (
            <div className="fixed inset-0 z-[45] flex flex-col justify-end">
              <div
                className="fixed inset-0 bg-black/45"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />
              <div
                ref={panelRef}
                className="relative z-10 w-full px-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] bb-tab-tray-enter"
              >
                {renderPanelContent()}
              </div>
            </div>
          ) : (
            <div
              ref={panelRef}
              className="fixed z-[45] bb-tab-tray-enter"
              style={{
                top: `${popoverPos.top}px`,
                left: `${popoverPos.left}px`,
                width: `${popoverPos.width}px`,
              }}
            >
              {renderPanelContent()}
            </div>
          ),
          document.body
        )}
    </div>
  );
}

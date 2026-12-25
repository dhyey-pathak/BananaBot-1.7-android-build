import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";
import { playSfx } from "../utils/sfxEngine";

export interface ZinePickerOption {
  value: string;
  label: string;
  badge?: string;
  description?: string;
}

interface ZinePickerProps {
  value: string;
  options: ZinePickerOption[];
  onChange: (value: string) => void;
  title: string;
  ariaLabel: string;
  triggerLabel?: string;
  triggerIcon?: React.ReactNode;
  triggerHighlight?: boolean;
  triggerMaxWidthClass?: string;
  footerAction?: {
    label: string;
    onClick: () => void;
  };
}

/**
 * Custom zine-styled picker that replaces native OS <select> popups.
 * - Mobile (< 640px): compact cream/yellow zine bottom sheet with backdrop.
 * - Desktop (>= 640px): crisp zine popover anchored cleanly above the trigger.
 * Z-index sits at z-[45] so it layers above chat cards/header (z-40) without
 * ever blocking modals, Chill Mode, or Pop Quizzes (z-50+).
 */
export function ZinePicker({
  value,
  options,
  onChange,
  title,
  ariaLabel,
  triggerLabel,
  triggerIcon,
  triggerHighlight = false,
  triggerMaxWidthClass = "max-w-[140px]",
  footerAction,
}: ZinePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const [popoverPos, setPopoverPos] = useState<{ bottom: number; left: number; width: number }>({
    bottom: 80,
    left: 16,
    width: 260,
  });

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  const updatePosition = useCallback(() => {
    const mobile = window.innerWidth < 640;
    setIsMobile(mobile);
    if (mobile) return;
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(300, Math.max(230, rect.width + 72));
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const left = Math.max(12, Math.min(rect.left, maxLeft));
    const bottom = Math.max(12, window.innerHeight - rect.top + 8);
    setPopoverPos({ bottom, left, width });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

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
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };

    window.addEventListener("resize", onResizeOrScroll, { passive: true });
    window.addEventListener("scroll", onResizeOrScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, updatePosition]);

  const handleSelect = (nextValue: string) => {
    playSfx("picker_tile");
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderPanelContent = () => (
    <div
      className="rounded-md overflow-hidden flex flex-col"
      style={{
        backgroundColor: "#FFFBF2",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: isMobile ? "0 -6px 0 rgba(36, 35, 33, 0.25)" : "5px 5px 0 #242321",
      }}
    >
      {/* Header */}
      <div
        className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b-2"
        style={{
          backgroundColor: "#F4EBDD",
          borderColor: "#242321",
        }}
      >
        <span className="font-mono-code text-[11px] font-black uppercase tracking-widest text-[#856B4F]">
          {title}
        </span>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            triggerRef.current?.focus();
          }}
          aria-label={`Close ${title}`}
          className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded cursor-pointer hover:bg-black/10"
          style={{ color: "#242321" }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Options list */}
      <div
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel}
        className="p-2 space-y-1.5 max-h-[52vh] overflow-y-auto overscroll-contain bb-scroll"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => handleSelect(opt.value)}
              className="w-full min-h-[48px] px-3 py-2 rounded flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.985]"
              style={
                active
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
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-extrabold leading-tight truncate">
                    {opt.label}
                  </span>
                  {opt.badge && (
                    <span
                      className="px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider leading-none shrink-0"
                      style={{
                        backgroundColor: active ? "#242321" : "#FFF3B0",
                        color: active ? "#F5CE42" : "#242321",
                        border: "1px solid #242321",
                      }}
                    >
                      {opt.badge}
                    </span>
                  )}
                </div>
                {opt.description && (
                  <p className="text-[11px] leading-snug text-[#554635]">
                    {opt.description}
                  </p>
                )}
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
      </div>

      {/* Optional footer action */}
      {footerAction && (
        <div
          className="px-3 py-2 border-t-2"
          style={{ backgroundColor: "#F4EBDD", borderColor: "#242321" }}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              footerAction.onClick();
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: "#FFF3B0",
              color: "#242321",
              border: "2px solid #242321",
              boxShadow: "2px 2px 0 #242321",
            }}
          >
            {footerAction.label}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.97] ${triggerMaxWidthClass}`}
        style={
          open || triggerHighlight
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
        {triggerIcon && <span className="shrink-0">{triggerIcon}</span>}
        <span className="truncate">{triggerLabel ?? selectedOption?.label ?? title}</span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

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
                bottom: `${popoverPos.bottom}px`,
                left: `${popoverPos.left}px`,
                width: `${popoverPos.width}px`,
              }}
            >
              {renderPanelContent()}
            </div>
          ),
          document.body
        )}
    </>
  );
}

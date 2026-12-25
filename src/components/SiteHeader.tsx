import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Compass,
  FileImage,
  Home,
  Info,
  Layers,
  LogIn,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import { BananaMark } from "./BananaArt";
import { MemberAvatar } from "./BananaAvatars";
import { useAuth } from "./AuthContext";
import { emitOpenDiagnostics } from "../lib/livelinessPrefs";
import type { PageId } from "../types";

interface SiteHeaderProps {
  activePage: PageId;
  currentPage?: PageId;
  onNavigate: (page: PageId) => void;
  onStartChat: () => void;
}

const PAGE_TITLES: Record<PageId, string> = {
  home: "Home",
  deck: "Zine Deck",
  chat: "Chat",
  snippets: "Snippets",
  memes: "Meme Zone",
  scrapbook: "Scrapbook",
  flavours: "Flavours",
  "do-not-click": "Do Not Click",
  brain: "Brain",
  explore: "Explore",
  profile: "My Profile",
  "public-profile": "Profile",
  about: "About",
  settings: "Settings",
};

interface NavLinkItem {
  id: PageId;
  label: string;
  Icon: React.ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
}

const NAV_LINKS: NavLinkItem[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "deck", label: "Deck", Icon: Layers },
  { id: "chat", label: "Chat", Icon: MessageSquare },
  { id: "snippets", label: "Snippets", Icon: FileImage },
  { id: "scrapbook", label: "Scrapbook", Icon: BookOpen },
  { id: "brain", label: "Brain", Icon: Brain },
  { id: "explore", label: "Explore", Icon: Compass },
  { id: "do-not-click", label: "Don't Click", Icon: AlertTriangle },
  { id: "profile", label: "My Profile", Icon: User },
  { id: "about", label: "About", Icon: Info },
  { id: "settings", label: "Settings", Icon: Settings },
];

function shouldReduceMotion(): boolean {
  if (typeof window === "undefined") return false;
  const htmlMotion = document.documentElement.dataset.motion;
  if (htmlMotion === "reduced" || htmlMotion === "off") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function SiteHeader({ activePage, currentPage, onNavigate, onStartChat }: SiteHeaderProps) {
  const { user, isAdmin, publicProfile, signingIn, signInWithGoogle, requestSignOut } = useAuth();
  const displayLabel =
    publicProfile?.displayName ||
    user?.displayName?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Account";

  const resolvedPage = currentPage || activePage;
  const mobileTitle = PAGE_TITLES[resolvedPage] || "BananaBot";

  const [isExpanded, setIsExpanded] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLElement | null>(null);
  const enlargeBtnRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Partial<Record<PageId, HTMLButtonElement | null>>>({});
  const brandTapsRef = useRef<number[]>([]);

  // Drag-to-scroll guard so horizontal touch/mouse dragging never triggers a tab switch on release
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    dragged: boolean;
    isMouse: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    dragged: false,
    isMouse: false,
  });
  const suppressClickRef = useRef(false);
  const suppressResetTimerRef = useRef<number | null>(null);

  const clearSuppressTimer = useCallback(() => {
    if (suppressResetTimerRef.current !== null) {
      window.clearTimeout(suppressResetTimerRef.current);
      suppressResetTimerRef.current = null;
    }
  }, []);

  const updateScrollHints = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    setCanScrollLeft(strip.scrollLeft > 2);
    setCanScrollRight(maxScroll - strip.scrollLeft > 2);
  }, []);

  useEffect(() => {
    updateScrollHints();
    const strip = stripRef.current;
    if (!strip) return;

    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateScrollHints();
      });
    };

    strip.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(scheduleUpdate);
      ro.observe(strip);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      strip.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      ro?.disconnect();
    };
  }, [updateScrollHints, isExpanded]);

  useEffect(() => {
    return () => {
      clearSuppressTimer();
    };
  }, [clearSuppressTimer]);

  // Auto-scroll active tab cleanly into view inside the horizontal strip (without jumping page Y)
  useEffect(() => {
    if (isExpanded) return;
    const strip = stripRef.current;
    const activeEl = tabRefs.current[activePage];
    if (!strip || !activeEl) return;

    const stripRect = strip.getBoundingClientRect();
    const tabRect = activeEl.getBoundingClientRect();
    const pad = 16;

    let targetLeft = strip.scrollLeft;
    if (tabRect.left < stripRect.left + pad) {
      targetLeft += tabRect.left - stripRect.left - pad;
    } else if (tabRect.right > stripRect.right - pad) {
      targetLeft += tabRect.right - stripRect.right + pad;
    } else {
      return;
    }

    const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
    const clamped = Math.max(0, Math.min(maxScroll, targetLeft));
    strip.scrollTo({
      left: clamped,
      behavior: shouldReduceMotion() ? "auto" : "smooth",
    });
  }, [activePage, isExpanded]);

  // Escape & outside-click collapse when Enlarge Tabs tray is open
  useEffect(() => {
    if (!isExpanded) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsExpanded(false);
        enlargeBtnRef.current?.focus();
      }
    };

    const onPointerDownOutside = (e: PointerEvent) => {
      const header = headerRef.current;
      if (header && e.target instanceof Node && !header.contains(e.target)) {
        setIsExpanded(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDownOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDownOutside);
    };
  }, [isExpanded]);

  const handleNav = (page: PageId, closeTray = false) => {
    if (closeTray) setIsExpanded(false);
    onNavigate(page);
  };

  const handleStripPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const strip = stripRef.current;
    if (!strip || e.button > 0) return;
    clearSuppressTimer();
    suppressClickRef.current = false;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: strip.scrollLeft,
      dragged: false,
      isMouse: e.pointerType === "mouse",
    };
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    const strip = stripRef.current;
    if (!state.active || !strip || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const threshold = state.isMouse ? 6 : 8;
    if (!state.dragged && Math.abs(dx) > threshold) {
      state.dragged = true;
      suppressClickRef.current = true;
      if (state.isMouse) {
        try {
          strip.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unavailable
        }
      }
    }

    if (state.dragged && state.isMouse) {
      strip.scrollLeft = state.startScrollLeft - dx;
    }
  };

  const finishStripPointer = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    const strip = stripRef.current;
    if (!state.active || (state.pointerId !== null && state.pointerId !== e.pointerId)) return;

    if (state.dragged && strip && state.isMouse) {
      try {
        if (strip.hasPointerCapture(e.pointerId)) {
          strip.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }

    const wasDragged = state.dragged;
    dragStateRef.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startScrollLeft: 0,
      dragged: false,
      isMouse: false,
    };

    if (wasDragged) {
      suppressClickRef.current = true;
      clearSuppressTimer();
      suppressResetTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressResetTimerRef.current = null;
      }, 120);
    }
  };

  const handleStripTabClick = (e: React.MouseEvent<HTMLButtonElement>, page: PageId) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
      clearSuppressTimer();
      return;
    }
    handleNav(page);
  };

  const handleBrandClick = () => {
    const now = Date.now();
    brandTapsRef.current = [...brandTapsRef.current.filter((t) => now - t < 2500), now];
    if (brandTapsRef.current.length >= 5) {
      brandTapsRef.current = [];
      emitOpenDiagnostics();
      return;
    }
    handleNav("home", true);
  };

  // Single contextual primary action on slim mobile header
  const renderMobileAction = () => {
    if (resolvedPage === "snippets") {
      return (
        <button
          type="button"
          onClick={() => handleNav("memes", true)}
          className="inline-flex items-center justify-center min-h-[40px] px-3 rounded text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
          style={{
            backgroundColor: "#F5CE42",
            color: "#242321",
            border: "2px solid #242321",
            boxShadow: "2px 2px 0 #242321",
          }}
        >
          Memes
        </button>
      );
    }
    if (resolvedPage === "memes") {
      return (
        <button
          type="button"
          onClick={() => handleNav("snippets", true)}
          className="inline-flex items-center justify-center min-h-[40px] px-3 rounded text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
          style={{
            backgroundColor: "#FFFBF2",
            color: "#242321",
            border: "2px solid #242321",
          }}
        >
          Snippets
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => {
          setIsExpanded(false);
          onStartChat();
        }}
        className="inline-flex items-center justify-center min-h-[40px] px-3 rounded text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        style={{
          backgroundColor: "#F5CE42",
          color: "#242321",
          border: "2px solid #242321",
          boxShadow: "2px 2px 0 #242321",
        }}
      >
        Chat
      </button>
    );
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full max-w-full border-b pt-[env(safe-area-inset-top)] md:backdrop-blur-md"
      style={{
        backgroundColor: "var(--bb-bg)",
        borderColor: "var(--bb-border)",
      }}
    >
      {/* Row 1A: Slim Mobile Single-Row Header (< 768px) */}
      <div className="md:hidden px-3.5 h-[52px] flex items-center justify-between gap-2 w-full max-w-full min-w-0 overflow-hidden">
        <button
          type="button"
          onClick={handleBrandClick}
          className="inline-flex items-center gap-2 min-h-[44px] pr-1 cursor-pointer shrink-0 whitespace-nowrap"
          aria-label="BananaBot 1.7 home"
        >
          <BananaMark size={22} />
          <span
            className="px-1.5 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-wider leading-none"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "1.5px solid #242321",
            }}
          >
            BB 1.7
          </span>
        </button>

        <span
          className="font-display text-base font-black tracking-tight truncate min-w-0 text-center flex-1"
          style={{ color: "var(--bb-ink)" }}
        >
          {mobileTitle}
        </span>

        <div className="shrink-0">{renderMobileAction()}</div>
      </div>

      {/* Row 1B: Full Desktop Brand + Account Bar (>= 768px) */}
      <div className="hidden md:flex max-w-7xl mx-auto px-5 sm:px-8 h-14 items-center justify-between gap-4 min-w-0">
        <button
          type="button"
          onClick={handleBrandClick}
          className="flex items-center gap-2.5 px-1.5 py-1 cursor-pointer whitespace-nowrap shrink-0 group bb-yellow-hover-glow-nav"
          aria-label="Bananabot home"
        >
          <BananaMark
            size={26}
            className="transition-transform duration-200 group-hover:-rotate-12"
          />
          <span
            className="font-display font-black text-xl tracking-tight"
            style={{ color: "var(--bb-ink)" }}
          >
            BANANABOT
          </span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNav("profile", true)}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-bold rounded cursor-pointer whitespace-nowrap shrink-0 transition-colors min-h-[38px]"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  color: "var(--bb-ink)",
                  border: "1px solid var(--bb-border-strong)",
                }}
                title={publicProfile ? `@${publicProfile.username}` : "My Profile"}
              >
                <MemberAvatar
                  displayName={displayLabel}
                  avatarType={publicProfile?.avatarType || (user.photoURL ? "google" : "banana")}
                  bananaAvatarId={publicProfile?.bananaAvatarId}
                  avatarDataUrl={publicProfile?.avatarDataUrl || user.photoURL || undefined}
                  size={22}
                />
                {isAdmin && <ShieldCheck size={13} style={{ color: "var(--bb-gold)" }} />}
                <span className="max-w-[120px] truncate">{displayLabel}</span>
              </button>
              <button
                type="button"
                onClick={requestSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center justify-center w-9 h-9 rounded cursor-pointer transition-colors"
                style={{
                  backgroundColor: "var(--bb-bg-alt)",
                  color: "var(--bb-ink-muted)",
                  border: "1px solid var(--bb-border)",
                }}
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 min-h-[38px]"
              style={{
                backgroundColor: "var(--bb-surface)",
                color: "var(--bb-ink)",
                border: "1px solid var(--bb-border-strong)",
              }}
            >
              <LogIn size={13} />
              <span>{signingIn ? "Signing in..." : "Sign in"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsExpanded(false);
              onStartChat();
            }}
            className="inline-flex items-center justify-center px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer whitespace-nowrap shrink-0 hover:-translate-y-0.5 active:translate-y-0 stamp-shadow bb-yellow-hover-glow min-h-[38px]"
            style={{
              backgroundColor: "var(--bb-accent)",
              color: "var(--bb-accent-ink)",
              border: "2px solid #242321",
            }}
          >
            Start chatting
          </button>
        </div>
      </div>

      {/* Row 2: Dedicated Scrollable Top Tab Navigation Bar + In-Place Enlarge Tabs Toggle */}
      <div
        className="w-full max-w-full border-t"
        style={{
          backgroundColor: "var(--bb-bg-alt)",
          borderColor: "var(--bb-border)",
        }}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 md:px-8 py-1.5 flex items-center gap-2 min-w-0 max-w-full">
          {/* Compact horizontally scrollable tab strip */}
          <div className="relative flex-1 min-w-0 max-w-full">
            {canScrollLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 bottom-0 w-5 z-10"
                style={{
                  background: "linear-gradient(to right, var(--bb-bg-alt), transparent)",
                }}
              />
            )}
            {canScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 z-10"
                style={{
                  background: "linear-gradient(to left, var(--bb-bg-alt), transparent)",
                }}
              />
            )}
            <nav
              ref={stripRef}
              onPointerDown={handleStripPointerDown}
              onPointerMove={handleStripPointerMove}
              onPointerUp={finishStripPointer}
              onPointerCancel={finishStripPointer}
              onPointerLeave={finishStripPointer}
              aria-label="Primary navigation"
              className="bb-top-tab-strip flex items-center gap-2 min-w-0 max-w-full pt-0.5 pb-1 pl-0.5 pr-1.5 select-none"
            >
              {NAV_LINKS.map((link) => {
                const active = activePage === link.id;
                return (
                  <button
                    key={link.id}
                    ref={(el) => {
                      tabRefs.current[link.id] = el;
                    }}
                    type="button"
                    onClick={(e) => handleStripTabClick(e, link.id)}
                    aria-current={active ? "page" : undefined}
                    className={`bb-top-tab-item inline-flex items-center justify-center min-h-[44px] px-3.5 rounded text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer bb-yellow-hover-glow-nav ${
                      active ? "" : "hover:-translate-y-[1px]"
                    }`}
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
                    {link.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* In-place Enlarge Tabs Toggle Button */}
          <button
            ref={enlargeBtnRef}
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-controls="bb-enlarged-tab-tray"
            aria-label={isExpanded ? "Collapse enlarged tabs" : "Enlarge tabs"}
            title={isExpanded ? "Collapse tabs (Esc)" : "Enlarge tabs"}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 rounded text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.97] bb-yellow-hover-glow-nav"
            style={
              isExpanded
                ? {
                    backgroundColor: "#242321",
                    color: "#F5CE42",
                    border: "2px solid #F5CE42",
                    boxShadow: "2px 2px 0 #856B4F",
                  }
                : {
                    backgroundColor: "#FFF3B0",
                    color: "#242321",
                    border: "2px solid #242321",
                    boxShadow: "2px 2px 0 #242321",
                  }
            }
          >
            {isExpanded ? (
              <Minimize2 size={15} aria-hidden="true" />
            ) : (
              <Maximize2 size={15} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isExpanded ? "Shrink Tabs" : "Enlarge Tabs"}
            </span>
          </button>
        </div>

        {/* In-Place Expanded Tab Picker Tray (not a full-screen modal takeover) */}
        {isExpanded && (
          <div
            id="bb-enlarged-tab-tray"
            role="region"
            aria-label="Enlarged tab picker"
            className="bb-tab-tray-enter w-full max-w-full border-t max-h-[60vh] overflow-y-auto overscroll-contain"
            style={{
              backgroundColor: "#F4EBDD",
              borderColor: "#242321",
              boxShadow: "0 8px 0 rgba(36, 35, 33, 0.22)",
            }}
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-5 md:px-8 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p
                  className="font-mono-code text-[11px] font-black uppercase tracking-widest"
                  style={{ color: "#856B4F" }}
                >
                  All Tabs · Tap one to jump
                </p>
                <span
                  className="hidden sm:inline font-mono-code text-[11px] font-bold"
                  style={{ color: "#856B4F" }}
                >
                  Press Esc to collapse
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {NAV_LINKS.map((link) => {
                  const active = activePage === link.id;
                  const TabIcon = link.Icon;
                  return (
                    <button
                      key={`tray-${link.id}`}
                      type="button"
                      onClick={() => handleNav(link.id, true)}
                      aria-current={active ? "page" : undefined}
                      className="inline-flex items-center justify-start gap-2.5 min-h-[48px] px-3.5 py-2.5 rounded-md text-sm sm:text-[15px] font-extrabold text-left cursor-pointer transition-transform active:scale-[0.98] min-w-0"
                      style={
                        active
                          ? {
                              backgroundColor: "#F5CE42",
                              color: "#242321",
                              border: "2.5px solid #242321",
                              boxShadow: "3px 3px 0 #242321",
                            }
                          : {
                              backgroundColor: "#FFFBF2",
                              color: "#242321",
                              border: "2px solid #856B4F",
                              boxShadow: "2px 2px 0 rgba(36, 35, 33, 0.18)",
                            }
                      }
                    >
                      <TabIcon
                        size={17}
                        className="shrink-0"
                        aria-hidden={true}
                      />
                      <span className="truncate">{link.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

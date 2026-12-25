import React, { useEffect, useState } from "react";
import {
  Bomb,
  Bookmark,
  Compass,
  Database,
  HelpCircle,
  Info,
  Laugh,
  Layers,
  LogIn,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Newspaper,
  Settings,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { emitOpenPopQuiz } from "../lib/livelinessPrefs";
import { triggerHaptic } from "../lib/zineMood";
import type { PageId } from "../types";

interface MobileBottomNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}

const MORE_LINKS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { id: "deck", label: "Zine Deck", icon: Layers },
  { id: "profile", label: "My Profile", icon: User },
  { id: "scrapbook", label: "Scrapbook", icon: Bookmark },
  { id: "flavours", label: "Flavours", icon: Sparkles },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "do-not-click", label: "Don't Click", icon: Bomb },
  { id: "brain", label: "Brain", icon: Database },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "about", label: "About", icon: Info },
];

export function MobileBottomNav({ activePage, onNavigate }: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { user, publicProfile, signingIn, signInWithGoogle, requestSignOut } = useAuth();

  useEffect(() => {
    setMoreOpen(false);
  }, [activePage]);

  useEffect(() => {
    if (!moreOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const handleGo = (page: PageId) => {
    triggerHaptic(8);
    setMoreOpen(false);
    onNavigate(page);
  };

  const isMoreActive =
    moreOpen ||
    activePage === "deck" ||
    activePage === "profile" ||
    activePage === "public-profile" ||
    activePage === "scrapbook" ||
    activePage === "flavours" ||
    activePage === "settings" ||
    activePage === "explore" ||
    activePage === "do-not-click" ||
    activePage === "brain" ||
    activePage === "about";

  const displayLabel =
    publicProfile?.displayName ||
    user?.displayName?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Account";

  return (
    <>
      {/* Slide-up More / Profile Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden flex flex-col justify-end bg-black/55 bb-backdrop-enter"
          onClick={() => setMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="More destinations"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-xl border-t-[3px] border-x-[2px] px-4 pt-3.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] space-y-3 bb-panel-enter"
            style={{
              backgroundColor: "#FFFBF2",
              borderColor: "#242321",
              color: "#242321",
              boxShadow: "0 -6px 0 rgba(245, 206, 66, 0.9)",
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#242321]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="px-2 py-0.5 rounded-sm font-mono-code text-[10px] font-black uppercase tracking-widest -rotate-1"
                  style={{ backgroundColor: "#F5CE42", border: "1.5px solid #242321" }}
                >
                  More Pages
                </span>
                <span className="font-mono-code text-[11px] font-bold truncate text-[#856B4F]">
                  {user ? displayLabel : "Guest Mode"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close more menu"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded border-2 border-[#242321] bg-[#F4EBDD] cursor-pointer active:scale-[0.97]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MORE_LINKS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleGo(item.id)}
                    className="flex items-center gap-2.5 min-h-[46px] px-3 py-2 rounded border-2 border-[#242321] text-left text-sm font-bold cursor-pointer transition-transform active:scale-[0.97]"
                    style={{
                      backgroundColor: active ? "#F5CE42" : "#F4EBDD",
                      color: "#242321",
                      boxShadow: active ? "2px 2px 0 #242321" : "none",
                    }}
                  >
                    <Icon size={17} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setMoreOpen(false);
                emitOpenPopQuiz();
              }}
              className="w-full min-h-[46px] px-4 rounded border-2 border-[#242321] flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer active:scale-[0.97]"
              style={{
                backgroundColor: "#FFF3B0",
                color: "#242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              <HelpCircle size={16} aria-hidden="true" />
              <span>Surprise Pop Quiz</span>
            </button>

            <div className="pt-1">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    requestSignOut();
                  }}
                  className="w-full min-h-[46px] px-4 rounded border-2 border-[#242321] flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer active:scale-[0.97]"
                  style={{ backgroundColor: "#FCE8E3", color: "#7A271A" }}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>Sign out ({displayLabel})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => {
                    setMoreOpen(false);
                    void signInWithGoogle();
                  }}
                  className="w-full min-h-[46px] px-4 rounded border-2 border-[#242321] flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer active:scale-[0.97] disabled:opacity-60"
                  style={{ backgroundColor: "#F5CE42", color: "#242321", boxShadow: "3px 3px 0 #242321" }}
                >
                  <LogIn size={16} aria-hidden="true" />
                  <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Thumb Navigation Dock (< 768px only) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 w-full z-40 border-t-[2.5px] pb-[env(safe-area-inset-bottom)]"
        style={{
          backgroundColor: "#FFFBF2",
          borderColor: "#242321",
          color: "#242321",
        }}
      >
        <div className="grid grid-cols-4 h-[60px] px-1.5 gap-1 items-center max-w-full">
          {(
            [
              { id: "chat", label: "Chat", icon: MessageSquare, active: activePage === "chat" },
              { id: "snippets", label: "Snippets", icon: Newspaper, active: activePage === "snippets" },
              { id: "memes", label: "Memes", icon: Laugh, active: activePage === "memes" },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                aria-current={item.active ? "page" : undefined}
                className="flex flex-col items-center justify-center min-h-[46px] min-w-[44px] px-1 rounded-md cursor-pointer transition-transform active:scale-[0.97]"
                style={{
                  backgroundColor: item.active ? "#F5CE42" : "transparent",
                  color: "#242321",
                  border: item.active ? "2px solid #242321" : "2px solid transparent",
                  boxShadow: item.active ? "2px 2px 0 #242321" : "none",
                }}
              >
                <Icon size={19} strokeWidth={item.active ? 2.4 : 2} aria-hidden="true" />
                <span className="text-[11px] font-extrabold leading-tight mt-0.5 tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setMoreOpen((prev) => !prev);
            }}
            aria-expanded={moreOpen}
            aria-label="More pages and profile"
            className="flex flex-col items-center justify-center min-h-[46px] min-w-[44px] px-1 rounded-md cursor-pointer transition-transform active:scale-[0.97]"
            style={{
              backgroundColor: isMoreActive ? "#F5CE42" : "transparent",
              color: "#242321",
              border: isMoreActive ? "2px solid #242321" : "2px solid transparent",
              boxShadow: isMoreActive ? "2px 2px 0 #242321" : "none",
            }}
          >
            {moreOpen ? (
              <X size={19} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <MoreHorizontal size={19} strokeWidth={isMoreActive ? 2.4 : 2} aria-hidden="true" />
            )}
            <span className="text-[11px] font-extrabold leading-tight mt-0.5 tracking-tight">
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}

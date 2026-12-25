import React from "react";
import { BananaMark } from "./BananaArt";
import type { PageId } from "../types";

interface SiteFooterProps {
  onNavigate: (page: PageId) => void;
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer className="relative mt-14 sm:mt-20">
      <div
        className="torn-edge-top pt-14 sm:pt-16 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12"
        style={{
          backgroundColor: "var(--bb-bg-alt)",
          borderTop: "2px solid var(--bb-border-strong)",
        }}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b" style={{ borderColor: "var(--bb-border)" }}>
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <BananaMark size={28} />
                <span className="font-display font-black text-2xl tracking-tight" style={{ color: "var(--bb-ink)" }}>
                  BANANABOT
                </span>
              </div>
              <p className="text-sm leading-relaxed max-w-sm" style={{ color: "var(--bb-ink-muted)" }}>
                Playful surface, serious reasoning underneath. Built to work through tough code, math, writing, and late-night rabbit holes.
              </p>
              <p className="font-mono-code text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
                Edition 5.0 · Powered by Google Gemini Interactions API and a bit of Dhyey&apos;s coffee overdosed brain
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--bb-ink-subtle)" }}>
                Pages
              </h3>
              <ul className="space-y-0.5 sm:space-y-2 text-sm">
                {(
                  [
                    { id: "home", label: "Homepage" },
                    { id: "chat", label: "Chat workspace" },
                    { id: "flavours", label: "Bot Flavours" },
                    { id: "snippets", label: "Snippets feed" },
                    { id: "scrapbook", label: "Private Scrapbook" },
                    { id: "brain", label: "Custom database (Brain)" },
                    { id: "explore", label: "Explore prompts" },
                    { id: "do-not-click", label: "Do Not Click" },
                    { id: "profile", label: "My Profile" },
                    { id: "about", label: "About Bananabot" },
                    { id: "settings", label: "Settings" },
                  ] as Array<{ id: PageId; label: string }>
                ).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className="inline-flex items-center min-h-[40px] py-1.5 sm:min-h-0 sm:py-0 cursor-pointer transition-colors hover:underline underline-offset-4"
                      style={{ color: "var(--bb-ink-muted)" }}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--bb-ink-subtle)" }}>
                A quick note
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                The AI responses may sometimes contain mistakes but not as many as in your math exam paper. So just like your math teacher, kindly double-check the important calculations , citations, legal details or code before straight up shooting them up in ur work
              </p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs" style={{ color: "var(--bb-ink-subtle)" }}>
            <span>© {new Date().getFullYear()} Bananabot 5.0 · Independent editorial edition</span>
            <span>Jai baba Dhyey ki!</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

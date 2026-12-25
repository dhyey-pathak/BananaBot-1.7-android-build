import React, { useEffect, useState } from "react";
import { Cpu, X } from "lucide-react";
import {
  OPEN_DIAGNOSTICS_EVENT_NAME,
  ZINE_BADGES,
  loadZineStats,
} from "../lib/livelinessPrefs";
import { ThinkingSticker } from "./ThinkingSticker";

export function FakeDiagnosticsModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_DIAGNOSTICS_EVENT_NAME, onOpen);
    return () => window.removeEventListener(OPEN_DIAGNOSTICS_EVENT_NAME, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const stats = loadZineStats();
  const rows = [
    { label: "Potassium Reserve", value: "98.4% (Peak Yellow)" },
    { label: "Masking Tape Tension", value: "Crisp · Slightly Crooked" },
    { label: "Monkey-Term Density", value: "High (Zero Jargon Leak)" },
    { label: "Snideo Volume Bias", value: "Unmuted & Unapologetic" },
    { label: "Local Badges Unlocked", value: `${stats.badges.length} / ${ZINE_BADGES.length}` },
    { label: "Daily Stamp Streak", value: `${stats.streakCount} day${stats.streakCount === 1 ? "" : "s"}` },
    { label: "Real Telemetry Sent", value: "0 bytes (100% fake gag card)" },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-diag-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 bb-backdrop-enter"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-md overflow-hidden bb-modal-enter font-mono-code"
        style={{
          backgroundColor: "#242321",
          color: "#F4EBDD",
          border: "3px solid #F5CE42",
          boxShadow: "6px 6px 0 rgba(245, 206, 66, 0.45)",
        }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between gap-2 border-b-2 border-[#F5CE42]/40"
          style={{ backgroundColor: "#1B1A18" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ThinkingSticker size={42} bob className="bb-sticker-on-dark" />
            <Cpu size={15} style={{ color: "#F5CE42" }} aria-hidden="true" />
            <h2 id="bb-diag-title" className="text-xs font-black uppercase tracking-widest text-[#F5CE42] truncate">
              BB 1.7 Fake System Diagnostics
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close fake diagnostics"
            className="p-1.5 rounded border border-[#F5CE42]/50 text-[#F4EBDD] cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 text-xs">
          <p className="text-[11px] opacity-75 pb-1">
            You tapped the logo 5 times! Welcome to the secret parody spec sheet:
          </p>
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F4EBDD]/12"
            >
              <span className="opacity-75">{r.label}</span>
              <span className="font-bold text-[#F5CE42] text-right">{r.value}</span>
            </div>
          ))}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-4 rounded font-extrabold text-xs uppercase cursor-pointer"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              Neat, close it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

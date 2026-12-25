import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Printer, X } from "lucide-react";
import { useAnimatedPresence } from "../lib/useAnimatedPresence";
import type { ChatExportPayload } from "../lib/chatExportParse";
import { ThinkingSticker } from "./ThinkingSticker";

interface ExportChatModalProps {
  open: boolean;
  onClose: () => void;
  payload: ChatExportPayload;
}

type ExportFormat = "pdf" | "docx";

export function ExportChatModal({ open, onClose, payload }: ExportChatModalProps) {
  const { shouldRender, exiting } = useAnimatedPresence(open, 150);
  const [busyFormat, setBusyFormat] = useState<ExportFormat | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    setBusyFormat(null);
    const id = window.setTimeout(() => closeBtnRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyFormat) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busyFormat, onClose]);

  if (!shouldRender) return null;

  const handleExport = async (format: ExportFormat) => {
    if (busyFormat) return;
    setBusyFormat(format);
    setStatus(null);
    try {
      if (format === "pdf") {
        const { exportChatAsPdf } = await import("../lib/chatExportPdf");
        const filename = await exportChatAsPdf(payload);
        setStatus({
          kind: "ok",
          text: `Ready! Choose "Save as PDF" in the print dialog (${filename}).`,
        });
      } else {
        const { exportChatAsDocx } = await import("../lib/chatExportDocx");
        const filename = await exportChatAsDocx(payload);
        setStatus({
          kind: "ok",
          text: `Downloaded ${filename}! Open it in Word, Google Docs, or LibreOffice.`,
        });
      }
    } catch (err) {
      setStatus({
        kind: "error",
        text: (err as Error)?.message || "Could not export this conversation. Please try again.",
      });
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bb-export-modal-title"
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 ${
        exiting ? "motion-safe:animate-[bb-backdrop-out_140ms_ease-in_forwards]" : "motion-safe:animate-[bb-backdrop-in_150ms_ease-out]"
      }`}
      style={{ backgroundColor: "rgba(24, 22, 20, 0.72)" }}
      onClick={() => {
        if (!busyFormat) onClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-md overflow-hidden stamp-shadow-lg ${
          exiting ? "motion-safe:animate-[bb-modal-out_140ms_ease-in_forwards]" : "motion-safe:animate-[bb-modal-in_180ms_ease-out]"
        }`}
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "2.5px solid #242321",
          boxShadow: "6px 6px 0 #F5CE42",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header strip */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-3 border-b-2"
          style={{ backgroundColor: "#F5CE42", borderColor: "#242321" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden="true" className="shrink-0">
              <rect x="2" y="2" width="36" height="36" rx="8" fill="#242321" />
              <path d="M11 27C18 29 27 23 29 11C28 19 21 26 11 27Z" fill="#F5CE42" stroke="#FFFBF2" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="17.5" cy="19" r="1.4" fill="#FFFBF2" />
              <circle cx="22.5" cy="16.5" r="1.4" fill="#FFFBF2" />
            </svg>
            <div className="min-w-0">
              <h2 id="bb-export-modal-title" className="font-display text-xl font-black leading-tight tracking-tight">
                Export Chat
              </h2>
              <p className="font-mono-code text-[10px] font-bold uppercase tracking-wider truncate" style={{ color: "#3A3122" }}>
                {payload.messages.length} message{payload.messages.length === 1 ? "" : "s"} · BananaBot 1.7
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            disabled={Boolean(busyFormat)}
            onClick={onClose}
            aria-label="Close export menu"
            className="bb-touch-target inline-flex items-center justify-center p-2 rounded cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: "#FFFBF2", color: "#242321", border: "1.5px solid #242321" }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5" style={{ backgroundColor: "#FFFBF2" }}>
          <p className="text-xs leading-relaxed truncate" style={{ color: "#554635" }}>
            <strong style={{ color: "#242321" }}>Chat:</strong> {payload.title || "Untitled Chat"}
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={Boolean(busyFormat)}
              onClick={() => void handleExport("pdf")}
              className="bb-btn bb-yellow-hover-glow w-full text-left rounded-md p-3.5 flex items-start gap-3 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: "#FFF3B0",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "3px 3px 0 #242321",
              }}
            >
              <div
                className="w-9 h-9 rounded flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#242321", color: "#F5CE42" }}
              >
                {busyFormat === "pdf" ? <Loader2 size={18} className="animate-spin" /> : <Printer size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-black">PDF (.pdf)</span>
                  <span
                    className="font-mono-code text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: "#F5CE42", border: "1px solid #242321" }}
                  >
                    Vector
                  </span>
                </div>
                <p className="text-xs mt-0.5 leading-snug" style={{ color: "#554635" }}>
                  Zine-styled chat transcript (best for viewing &amp; printing)
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={Boolean(busyFormat)}
              onClick={() => void handleExport("docx")}
              className="bb-btn bb-yellow-hover-glow w-full text-left rounded-md p-3.5 flex items-start gap-3 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: "#F4EBDD",
                color: "#242321",
                border: "2px solid #242321",
                boxShadow: "3px 3px 0 #242321",
              }}
            >
              <div
                className="w-9 h-9 rounded flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#856B4F", color: "#FFFBF2", border: "1.5px solid #242321" }}
              >
                {busyFormat === "docx" ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-black">MS Word (.docx)</span>
                  <span
                    className="font-mono-code text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: "#FFFBF2", border: "1px solid #242321" }}
                  >
                    Editable
                  </span>
                </div>
                <p className="text-xs mt-0.5 leading-snug" style={{ color: "#554635" }}>
                  Editable Word document (best for notes &amp; editing)
                </p>
              </div>
            </button>
          </div>

          {busyFormat && (
            <div
              role="status"
              className="rounded px-3.5 py-2.5 flex items-center gap-2 text-xs font-extrabold"
              style={{
                backgroundColor: "#FFF3B0",
                color: "#242321",
                border: "1.5px solid #242321",
              }}
            >
              <Loader2 size={14} className="animate-spin shrink-0" />
              <span>Packing your bananas...</span>
              <ThinkingSticker size={40} bob className="ml-auto" />
            </div>
          )}

          {status?.kind === "ok" && (
            <div
              role="status"
              className="rounded px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold motion-safe:animate-[bb-panel-in_160ms_ease-out]"
              style={{
                backgroundColor: "#E4F4E8",
                color: "#1B5E36",
                border: "2px solid #2D8A55",
                boxShadow: "3px 3px 0 #F5CE42",
              }}
            >
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" style={{ color: "#2D8A55" }} />
              <span>{status.text}</span>
            </div>
          )}

          {status?.kind === "error" && (
            <div
              role="alert"
              className="rounded px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold motion-safe:animate-[bb-panel-in_160ms_ease-out]"
              style={{
                backgroundColor: "#FCE8E3",
                color: "#7A271A",
                border: "2px solid #C14D30",
              }}
            >
              <AlertTriangle size={15} className="shrink-0 mt-0.5" style={{ color: "#C14D30" }} />
              <span>{status.text}</span>
            </div>
          )}

          <p className="text-[11px] leading-snug pt-1 border-t" style={{ color: "#856B4F", borderColor: "rgba(36,35,33,0.18)" }}>
            Styled with BananaBot bubbles, metadata header, and page footers. All message text is exported safely as plain text.
          </p>
        </div>
      </div>
    </div>
  );
}

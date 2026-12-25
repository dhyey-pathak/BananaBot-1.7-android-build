import React, { useEffect, useState } from "react";
import { Flag, X } from "lucide-react";
import { REPORT_REASONS_META, type ReportReason, type ReportTargetType } from "../types";
import { validateSnippetTextOnServer } from "../lib/api";
import { useAnimatedPresence } from "../lib/useAnimatedPresence";

interface ReportModalProps {
  open: boolean;
  targetType: ReportTargetType;
  targetLabel: string;
  onClose: () => void;
  onSubmit: (payload: { reason: ReportReason; details: string }) => Promise<void>;
}

export function ReportModal({ open, targetType, targetLabel, onClose, onSubmit }: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { shouldRender, exiting } = useAnimatedPresence(open, 140);

  useEffect(() => {
    if (!open) return;
    setReason("harassment");
    setDetails("");
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!shouldRender) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const check = await validateSnippetTextOnServer({
        text: details,
        kind: "report",
        reason,
      });
      if (!check.ok) {
        setError(check.error || "Please review your report details.");
        return;
      }
      await onSubmit({ reason, details: check.text });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit report right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        exiting ? "bb-backdrop-exit" : "bb-backdrop-enter"
      }`}
      style={{ backgroundColor: "rgba(20, 19, 17, 0.72)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-md rounded-md p-6 stamp-shadow-lg space-y-4 ${
          exiting ? "bb-modal-exit" : "bb-modal-enter"
        }`}
        style={{
          backgroundColor: "#F4EBDD",
          color: "#242321",
          border: "2.5px solid #242321",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag size={18} style={{ color: "#D96B4D" }} />
            <h2 id="report-modal-title" className="font-display text-xl font-black">
              Report {targetType}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-1 rounded cursor-pointer hover:bg-black/5"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: "#554635" }}>
          Reporting <span className="font-bold">{targetLabel}</span>. Reports are private and reviewed only by BananaBot admins.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="report-reason" className="block text-xs font-bold uppercase tracking-wider">
              Reason
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick report reasons">
              {REPORT_REASONS_META.map((r) => {
                const active = reason === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReason(r.id)}
                    className="px-2.5 py-1.5 rounded-sm text-[11px] font-extrabold border-2 cursor-pointer transition-transform active:scale-[0.97]"
                    style={{
                      backgroundColor: active ? "#F5CE42" : "#FFFBF2",
                      borderColor: "#242321",
                      color: "#242321",
                      boxShadow: active ? "2px 2px 0 #242321" : "none",
                    }}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="w-full px-3 py-2 text-sm rounded border-2"
              style={{
                backgroundColor: "#FFFBF2",
                borderColor: "#242321",
                color: "#242321",
              }}
            >
              {REPORT_REASONS_META.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="report-details" className="block text-xs font-bold uppercase tracking-wider">
                Context (optional)
              </label>
              <span className="font-mono-code text-[11px]" style={{ color: "#856B4F" }}>
                {details.length}/500
              </span>
            </div>
            <textarea
              id="report-details"
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Briefly describe what happened (do not include private passwords or sensitive personal info)."
              className="w-full px-3 py-2 text-sm rounded border-2 resize-none"
              style={{
                backgroundColor: "#FFFBF2",
                borderColor: "#242321",
                color: "#242321",
              }}
            />
          </div>

          {error && (
            <p
              className="text-xs font-semibold px-3 py-2 rounded border"
              style={{
                backgroundColor: "#FCEAE4",
                borderColor: "#C14D30",
                color: "#9B2C16",
              }}
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded border-2 cursor-pointer"
              style={{
                backgroundColor: "#FFFBF2",
                borderColor: "#242321",
                color: "#242321",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider rounded border-2 cursor-pointer stamp-shadow disabled:opacity-60"
              style={{
                backgroundColor: "#F5CE42",
                borderColor: "#242321",
                color: "#242321",
              }}
            >
              {submitting ? "Sending..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import {
  adminListAllSnippetsForMod,
  adminListReports,
  adminResolveReport,
  adminSetCommentVisibility,
  adminSetMemberSuspension,
  adminSetSnippetVisibility,
} from "../lib/snippetsStore";
import { formatRelativeTime } from "./SnippetCard";
import { HousePersonasManager } from "./HousePersonasManager";
import { getSnippetAuthorDisplay } from "../lib/housePersonas";
import type { HousePersonaDoc, ModerationReportDoc, ReportStatus, SnippetDoc } from "../types";

interface ModerationPanelProps {
  adminUid: string;
  onViewProfile: (username: string) => void;
  onPersonasUpdated?: (personas: HousePersonaDoc[]) => void;
}

export function ModerationPanel({ adminUid, onViewProfile, onPersonasUpdated }: ModerationPanelProps) {
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "all">("open");
  const [reports, setReports] = useState<ModerationReportDoc[]>([]);
  const [snippets, setSnippets] = useState<SnippetDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rList, sList] = await Promise.all([
        adminListReports(statusFilter),
        adminListAllSnippetsForMod(30),
      ]);
      setReports(rList);
      setSnippets(sList);
    } catch {
      setError("Could not load the moderation queue right now.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleActionContent = async (
    report: ModerationReportDoc,
    action: "hide" | "remove"
  ) => {
    setBusyId(report.id);
    setError(null);
    const vis = action === "hide" ? "hidden" : "removed";
    try {
      if (report.targetType === "snippet") {
        await adminSetSnippetVisibility(report.targetId, vis);
      } else if (report.targetType === "comment" && report.snippetId) {
        await adminSetCommentVisibility(report.snippetId, report.targetId, vis);
      }
      await adminResolveReport({
        reportId: report.id,
        adminUid,
        status: "actioned",
        resolutionNote: noteById[report.id] || `Marked target ${vis}.`,
      });
      showNotice(`Target marked ${vis} and report resolved.`);
      await refresh();
    } catch {
      setError("Could not complete moderation action.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspendFromReport = async (report: ModerationReportDoc) => {
    setBusyId(report.id);
    setError(null);
    try {
      await adminSetMemberSuspension(report.targetAuthorId, true);
      await adminResolveReport({
        reportId: report.id,
        adminUid,
        status: "actioned",
        resolutionNote: noteById[report.id] || "Account suspended.",
      });
      showNotice(`Suspended @${report.targetUsername || report.targetAuthorId}.`);
      await refresh();
    } catch {
      setError("Could not suspend this account. Confirm their profile exists.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (report: ModerationReportDoc) => {
    setBusyId(report.id);
    setError(null);
    try {
      await adminResolveReport({
        reportId: report.id,
        adminUid,
        status: "dismissed",
        resolutionNote: noteById[report.id] || "Reviewed and dismissed.",
      });
      showNotice("Report dismissed.");
      await refresh();
    } catch {
      setError("Could not dismiss report.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSnippetVisibility = async (
    snippetId: string,
    next: "active" | "hidden" | "removed"
  ) => {
    setBusyId(snippetId);
    setError(null);
    try {
      await adminSetSnippetVisibility(snippetId, next);
      showNotice(`Snippet visibility set to ${next}.`);
      await refresh();
    } catch {
      setError("Could not update snippet visibility.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSuspendUid = async (uid: string, username: string, suspend: boolean) => {
    setBusyId(uid);
    setError(null);
    try {
      await adminSetMemberSuspension(uid, suspend);
      showNotice(suspend ? `Suspended @${username}.` : `Restored @${username}.`);
      await refresh();
    } catch {
      setError("Could not update account status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <HousePersonasManager isAdmin adminUid={adminUid} onUpdated={onPersonasUpdated} />
      <section
        className="rounded-md p-6 border space-y-4"
        style={{
          backgroundColor: "var(--bb-surface)",
          borderColor: "var(--bb-border-strong)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert size={20} style={{ color: "var(--bb-gold)" }} />
            <h2 className="font-display text-2xl font-black" style={{ color: "var(--bb-ink)" }}>
              Moderation Queue
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(["open", "actioned", "dismissed", "all"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded border cursor-pointer"
                style={{
                  backgroundColor: statusFilter === st ? "var(--bb-accent)" : "var(--bb-bg)",
                  color: statusFilter === st ? "var(--bb-accent-ink)" : "var(--bb-ink)",
                  borderColor: "var(--bb-border-strong)",
                }}
              >
                {st}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer"
              style={{
                backgroundColor: "var(--bb-bg)",
                color: "var(--bb-ink)",
                borderColor: "var(--bb-border-strong)",
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {notice && (
          <div
            className="px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2"
            style={{
              backgroundColor: "var(--bb-bg-alt)",
              borderColor: "var(--bb-gold)",
              color: "var(--bb-ink)",
            }}
          >
            <CheckCircle2 size={14} style={{ color: "var(--bb-gold)" }} />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            className="px-3 py-2 rounded border text-xs font-semibold"
            style={{
              backgroundColor: "var(--bb-danger-bg)",
              borderColor: "var(--bb-danger)",
              color: "var(--bb-danger)",
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-xs py-6 text-center" style={{ color: "var(--bb-ink-subtle)" }}>
            Loading reports...
          </p>
        ) : reports.length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: "var(--bb-ink-muted)" }}>
            No {statusFilter === "all" ? "" : `${statusFilter} `}reports right now.
          </p>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => {
              const busy = busyId === report.id;
              return (
                <div
                  key={report.id}
                  className="p-4 rounded border space-y-3"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    borderColor: "var(--bb-border-strong)",
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="font-mono-code font-bold uppercase px-2 py-0.5 rounded"
                          style={{ backgroundColor: "var(--bb-accent)", color: "var(--bb-accent-ink)" }}
                        >
                          {report.targetType}
                        </span>
                        <span className="font-bold uppercase" style={{ color: "var(--bb-danger)" }}>
                          {report.reason}
                        </span>
                        <span style={{ color: "var(--bb-ink-subtle)" }}>
                          · {formatRelativeTime(report.createdAt)}
                        </span>
                      </div>
                      <p style={{ color: "var(--bb-ink-muted)" }}>
                        Reported by{" "}
                        <button
                          type="button"
                          onClick={() => onViewProfile(report.reporterUsername)}
                          className="font-bold underline cursor-pointer"
                          style={{ color: "var(--bb-ink)" }}
                        >
                          @{report.reporterUsername}
                        </button>
                        {report.targetUsername && (
                          <>
                            {" "}against{" "}
                            <button
                              type="button"
                              onClick={() => onViewProfile(report.targetUsername!)}
                              className="font-bold underline cursor-pointer"
                              style={{ color: "var(--bb-ink)" }}
                            >
                              @{report.targetUsername}
                            </button>
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className="font-mono-code uppercase text-[11px] font-bold"
                      style={{ color: "var(--bb-gold)" }}
                    >
                      {report.status}
                    </span>
                  </div>

                  {report.details && (
                    <p
                      className="text-xs px-3 py-2 rounded border whitespace-pre-wrap break-words"
                      style={{
                        backgroundColor: "var(--bb-surface)",
                        borderColor: "var(--bb-border)",
                        color: "var(--bb-ink)",
                      }}
                    >
                      {report.details}
                    </p>
                  )}

                  {report.resolutionNote && (
                    <p className="text-[11px] italic" style={{ color: "var(--bb-ink-subtle)" }}>
                      Note: {report.resolutionNote}
                    </p>
                  )}

                  {report.status === "open" && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        maxLength={300}
                        placeholder="Optional moderation note..."
                        value={noteById[report.id] || ""}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [report.id]: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 text-xs rounded border"
                        style={{
                          backgroundColor: "var(--bb-surface)",
                          borderColor: "var(--bb-border-strong)",
                          color: "var(--bb-ink)",
                        }}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {report.targetType !== "profile" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleActionContent(report, "hide")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer disabled:opacity-50"
                              style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                            >
                              <EyeOff size={12} /> Hide {report.targetType}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleActionContent(report, "remove")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded cursor-pointer text-white disabled:opacity-50"
                              style={{ backgroundColor: "var(--bb-danger)" }}
                            >
                              <Trash2 size={12} /> Remove {report.targetType}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busy || report.targetAuthorId === adminUid}
                          onClick={() => void handleSuspendFromReport(report)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded cursor-pointer text-white disabled:opacity-50"
                          style={{ backgroundColor: "#7F1D1D" }}
                        >
                          <UserX size={12} /> Suspend account
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDismiss(report)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded border cursor-pointer disabled:opacity-50"
                          style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink-muted)" }}
                        >
                          <XCircle size={12} /> Dismiss
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Snippets Oversight */}
      <section
        className="rounded-md p-6 border space-y-4"
        style={{
          backgroundColor: "var(--bb-surface)",
          borderColor: "var(--bb-border-strong)",
        }}
      >
        <h3 className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
          Recent Snippets Oversight
        </h3>
        {snippets.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
            No Snippets posted yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {snippets.map((s) => {
              const author = getSnippetAuthorDisplay(s);
              return (
              <div
                key={s.id}
                className="p-3 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: "var(--bb-bg)",
                  borderColor: s.visibility === "active" ? "var(--bb-border)" : "var(--bb-danger)",
                }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    <span className="font-bold" style={{ color: "var(--bb-ink)" }}>
                      @{author.handle}
                    </span>
                    {author.isPersona && (
                      <span
                        className="font-mono-code text-[10px] px-1.5 py-0.5 rounded-sm font-bold"
                        style={{
                          backgroundColor: "#FFF3B0",
                          color: "#242321",
                          border: "1px solid #242321",
                        }}
                      >
                        via @{s.authorUsername}
                      </span>
                    )}
                    <span className="font-mono-code uppercase text-[10px]" style={{ color: s.visibility === "active" ? "var(--bb-gold)" : "var(--bb-danger)" }}>
                      {s.visibility}
                    </span>
                    <span style={{ color: "var(--bb-ink-subtle)" }}>
                      {formatRelativeTime(s.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs truncate max-w-xl" style={{ color: "var(--bb-ink-muted)" }}>
                    {s.content}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {s.visibility !== "active" ? (
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void handleSnippetVisibility(s.id, "active")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                      style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                    >
                      <Eye size={12} /> Restore
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => void handleSnippetVisibility(s.id, "hidden")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                        style={{ borderColor: "var(--bb-border-strong)", color: "var(--bb-ink)" }}
                      >
                        <EyeOff size={12} /> Hide
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => void handleSnippetVisibility(s.id, "removed")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer text-white"
                        style={{ backgroundColor: "var(--bb-danger)" }}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </>
                  )}
                  {s.authorId !== adminUid && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === s.authorId}
                        onClick={() => void handleToggleSuspendUid(s.authorId, s.authorUsername, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                        style={{ borderColor: "var(--bb-danger)", color: "var(--bb-danger)" }}
                        title="Suspend author"
                      >
                        <UserX size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.authorId}
                        onClick={() => void handleToggleSuspendUid(s.authorId, s.authorUsername, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer"
                        style={{ borderColor: "var(--bb-gold)", color: "var(--bb-gold)" }}
                        title="Restore author"
                      >
                        <UserCheck size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

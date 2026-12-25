import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Download,
  FlaskConical,
  LogIn,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import {
  deleteKbNoteInFirestore,
  deleteKbRuleInFirestore,
  loadSharedKbFromFirestore,
  saveKbGlobalInstructionsInFirestore,
  upsertKbNoteInFirestore,
  upsertKbRuleInFirestore,
} from "../lib/firestoreStore";
import {
  createKbNote,
  createKbRule,
  deleteKbNote,
  deleteKbRule,
  exportKnowledgeBaseJson,
  fetchKnowledgeBase,
  importKnowledgeBase,
  saveCustomInstructions,
  testKbMatch,
  updateKbNote,
  updateKbRule,
} from "../lib/api";
import type {
  KbMatchType,
  KbNote,
  KbResponseMode,
  KbRule,
  KbTestResult,
  KnowledgeBase,
} from "../types";

interface BrainPageProps {
  onLaunchPrompt: (prompt: string) => void;
}

type BrainTab = "rules" | "notes" | "persona";

export function BrainPage({ onLaunchPrompt }: BrainPageProps) {
  const { user, isAdmin, authReady, signingIn, authError, signInWithGoogle, syncKbAdminOnDemand } =
    useAuth();
  const [tab, setTab] = useState<BrainTab>("rules");
  const [kb, setKb] = useState<KnowledgeBase>({
    customInstructions: "",
    rules: [],
    notes: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Rule form state
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleTrigger, setRuleTrigger] = useState("");
  const [ruleResponse, setRuleResponse] = useState("");
  const [ruleCategory, setRuleCategory] = useState("General");
  const [ruleMatchType, setRuleMatchType] = useState<KbMatchType>("contains");
  const [ruleResponseMode, setRuleResponseMode] = useState<KbResponseMode>("direct");
  const [savingRule, setSavingRule] = useState(false);
  const [ruleSearch, setRuleSearch] = useState("");
  const [confirmDelRuleId, setConfirmDelRuleId] = useState<string | null>(null);

  // Note form state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] = useState("General");
  const [noteContent, setNoteContent] = useState("");
  const [noteAlways, setNoteAlways] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSearch, setNoteSearch] = useState("");
  const [confirmDelNoteId, setConfirmDelNoteId] = useState<string | null>(null);

  // Persona instructions + tester + import
  const [instructionsDraft, setInstructionsDraft] = useState("");
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [testPrompt, setTestPrompt] = useState("");
  const [testResult, setTestResult] = useState<KbTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  useEffect(() => {
    if (!authReady || !isAdmin || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    loadSharedKbFromFirestore()
      .then(async (fsKb) => {
        const synced = await syncKbAdminOnDemand();
        const active = synced || fsKb;
        setKb(active);
        setInstructionsDraft(active.customInstructions || "");
      })
      .catch(() =>
        fetchKnowledgeBase()
          .then((data) => {
            setKb(data);
            setInstructionsDraft(data.customInstructions || "");
          })
          .catch((err) => setError((err as Error)?.message || "Could not load database."))
      )
      .finally(() => setLoading(false));
  }, [authReady, isAdmin, user, syncKbAdminOnDemand]);

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleTrigger("");
    setRuleResponse("");
    setRuleCategory("General");
    setRuleMatchType("contains");
    setRuleResponseMode("direct");
  };

  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteCategory("General");
    setNoteContent("");
    setNoteAlways(false);
  };

  const handleRuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleTrigger.trim() || !ruleResponse.trim()) {
      setError("Please fill in both the trigger phrase and the custom response.");
      return;
    }
    setError(null);
    setSavingRule(true);
    try {
      if (editingRuleId) {
        const updated = await updateKbRule(editingRuleId, {
          trigger: ruleTrigger.trim(),
          response: ruleResponse.trim(),
          category: ruleCategory.trim() || "General",
          matchType: ruleMatchType,
          responseMode: ruleResponseMode,
        });
        if (user) await upsertKbRuleInFirestore(user.uid, updated);
        setKb((prev) => ({
          ...prev,
          rules: prev.rules.map((r) => (r.id === updated.id ? updated : r)),
        }));
        flashNotice("Rule updated & synced to cloud.");
      } else {
        const created = await createKbRule({
          trigger: ruleTrigger.trim(),
          response: ruleResponse.trim(),
          category: ruleCategory.trim() || "General",
          matchType: ruleMatchType,
          responseMode: ruleResponseMode,
        });
        if (user) await upsertKbRuleInFirestore(user.uid, created);
        setKb((prev) => ({ ...prev, rules: [created, ...prev.rules] }));
        flashNotice("Rule saved to custom cloud database.");
      }
      resetRuleForm();
    } catch (err) {
      setError((err as Error)?.message || "Could not save rule.");
    } finally {
      setSavingRule(false);
    }
  };

  const startEditRule = (rule: KbRule) => {
    setEditingRuleId(rule.id);
    setRuleTrigger(rule.trigger);
    setRuleResponse(rule.response);
    setRuleCategory(rule.category);
    setRuleMatchType(rule.matchType);
    setRuleResponseMode(rule.responseMode);
    setTab("rules");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleRule = async (rule: KbRule) => {
    try {
      const updated = await updateKbRule(rule.id, { enabled: !rule.enabled });
      if (user) await upsertKbRuleInFirestore(user.uid, updated);
      setKb((prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.id === updated.id ? updated : r)),
      }));
    } catch (err) {
      setError((err as Error)?.message || "Could not toggle rule.");
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (confirmDelRuleId !== id) {
      setConfirmDelRuleId(id);
      return;
    }
    try {
      await deleteKbRule(id);
      if (user) await deleteKbRuleInFirestore(id);
      setKb((prev) => ({ ...prev, rules: prev.rules.filter((r) => r.id !== id) }));
      if (editingRuleId === id) resetRuleForm();
      setConfirmDelRuleId(null);
      flashNotice("Rule removed.");
    } catch (err) {
      setError((err as Error)?.message || "Could not delete rule.");
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) {
      setError("Please fill in both the note title and content.");
      return;
    }
    setError(null);
    setSavingNote(true);
    try {
      if (editingNoteId) {
        const updated = await updateKbNote(editingNoteId, {
          title: noteTitle.trim(),
          category: noteCategory.trim() || "General",
          content: noteContent.trim(),
          alwaysInclude: noteAlways,
        });
        if (user) await upsertKbNoteInFirestore(user.uid, updated);
        setKb((prev) => ({
          ...prev,
          notes: prev.notes.map((n) => (n.id === updated.id ? updated : n)),
        }));
        flashNotice("Knowledge note updated & synced to cloud.");
      } else {
        const created = await createKbNote({
          title: noteTitle.trim(),
          category: noteCategory.trim() || "General",
          content: noteContent.trim(),
          alwaysInclude: noteAlways,
        });
        if (user) await upsertKbNoteInFirestore(user.uid, created);
        setKb((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
        flashNotice("Knowledge note saved to cloud.");
      }
      resetNoteForm();
    } catch (err) {
      setError((err as Error)?.message || "Could not save note.");
    } finally {
      setSavingNote(false);
    }
  };

  const startEditNote = (note: KbNote) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteCategory(note.category);
    setNoteContent(note.content);
    setNoteAlways(note.alwaysInclude);
    setTab("notes");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleNote = async (note: KbNote) => {
    try {
      const updated = await updateKbNote(note.id, { enabled: !note.enabled });
      if (user) await upsertKbNoteInFirestore(user.uid, updated);
      setKb((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === updated.id ? updated : n)),
      }));
    } catch (err) {
      setError((err as Error)?.message || "Could not toggle note.");
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (confirmDelNoteId !== id) {
      setConfirmDelNoteId(id);
      return;
    }
    try {
      await deleteKbNote(id);
      if (user) await deleteKbNoteInFirestore(id);
      setKb((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
      if (editingNoteId === id) resetNoteForm();
      setConfirmDelNoteId(null);
      flashNotice("Note removed.");
    } catch (err) {
      setError((err as Error)?.message || "Could not delete note.");
    }
  };

  const handleSaveInstructions = async () => {
    setError(null);
    setSavingInstructions(true);
    try {
      const saved = await saveCustomInstructions(instructionsDraft);
      if (user) await saveKbGlobalInstructionsInFirestore(user.uid, saved);
      setKb((prev) => ({ ...prev, customInstructions: saved }));
      flashNotice("Global AI instructions saved & synced to cloud.");
    } catch (err) {
      setError((err as Error)?.message || "Could not save instructions.");
    } finally {
      setSavingInstructions(false);
    }
  };

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPrompt.trim()) return;
    setError(null);
    setTesting(true);
    try {
      const res = await testKbMatch(testPrompt.trim());
      setTestResult(res);
    } catch (err) {
      setError((err as Error)?.message || "Could not test prompt.");
    } finally {
      setTesting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<KnowledgeBase>;
      const result = await importKnowledgeBase(parsed, importMode);
      if (user) {
        if (result.knowledgeBase.customInstructions.trim()) {
          await saveKbGlobalInstructionsInFirestore(
            user.uid,
            result.knowledgeBase.customInstructions
          );
        }
        for (const r of result.knowledgeBase.rules) {
          await upsertKbRuleInFirestore(user.uid, r);
        }
        for (const n of result.knowledgeBase.notes) {
          await upsertKbNoteInFirestore(user.uid, n);
        }
      }
      setKb(result.knowledgeBase);
      setInstructionsDraft(result.knowledgeBase.customInstructions || "");
      flashNotice(
        `Imported ${result.importedRules} rules and ${result.importedNotes} notes (${importMode}) & synced to cloud.`
      );
    } catch (err) {
      setError((err as Error)?.message || "Invalid JSON file. Use an exported Bananabot database JSON.");
    }
  };

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return kb.rules;
    return kb.rules.filter(
      (r) =>
        r.trigger.toLowerCase().includes(q) ||
        r.response.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [kb.rules, ruleSearch]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return kb.notes;
    return kb.notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [kb.notes, noteSearch]);

  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center text-sm" style={{ color: "var(--bb-ink-muted)" }}>
        Checking administrator access...
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-2xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div
          className="p-8 rounded-sm space-y-5 text-center"
          style={{
            backgroundColor: "var(--bb-surface)",
            border: "2px solid var(--bb-border-strong)",
          }}
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-sm mx-auto" style={{ backgroundColor: "var(--bb-accent)", color: "var(--bb-accent-ink)", border: "2px solid #242321" }}>
            <ShieldCheck size={24} />
          </div>
          <h1 className="font-display text-3xl font-black tracking-tight" style={{ color: "var(--bb-ink)" }}>
            Administrator access required
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            The shared Bananabot Brain (global custom instructions, prompt rules, and reference notes) is restricted to the site administrator.
            {user ? ` You are currently signed in as ${user.email}.` : " Sign in with the administrator Google account to manage it."}
          </p>
          {authError && (
            <p className="text-xs font-semibold" style={{ color: "var(--bb-danger)" }} role="alert">
              {authError}
            </p>
          )}
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer stamp-shadow disabled:opacity-60"
              style={{
                backgroundColor: "var(--bb-accent)",
                color: "var(--bb-accent-ink)",
                border: "2px solid #242321",
              }}
            >
              <LogIn size={15} />
              <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
            </button>
          )}
          <p className="text-xs pt-2" style={{ color: "var(--bb-ink-subtle)" }}>
            Looking to customize your own private chat style? Head to Settings &rarr; Personal instructions.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b pb-6" style={{ borderColor: "var(--bb-border-strong)" }}>
        <div className="max-w-2xl">
          <p className="font-mono-code text-xs uppercase tracking-widest mb-2" style={{ color: "var(--bb-gold)" }}>
            Custom cloud database · Admin only
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight leading-[1.06]" style={{ color: "var(--bb-ink)" }}>
            Bananabot Brain
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
            Teach Bananabot exact answers for specific prompts, save reference notes Gemini draws from automatically, and customize its personality instructions. Everything is saved securely on the server for administrators only.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono-code tabular-nums shrink-0" style={{ color: "var(--bb-ink-subtle)" }}>
          <span>{kb.rules.length} rules</span>
          <span aria-hidden="true">·</span>
          <span>{kb.notes.length} notes</span>
          <span aria-hidden="true">·</span>
          <span>{kb.customInstructions.trim() ? "Custom persona active" : "Default persona"}</span>
        </div>
      </div>

      {/* Notices / Errors */}
      {notice && (
        <div
          className="px-4 py-3 rounded-sm text-xs font-bold inline-flex items-center gap-2 animate-rise"
          style={{
            backgroundColor: "var(--bb-accent)",
            color: "#242321",
            border: "1.5px solid #242321",
          }}
        >
          <Check size={14} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          className="p-4 rounded-sm text-sm flex items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--bb-danger-bg)",
            border: "1px solid var(--bb-danger)",
            color: "var(--bb-ink)",
          }}
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="p-1 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Knowledge Base sections">
        {(
          [
            { id: "rules", label: "Prompt Rules", icon: Sparkles, count: kb.rules.length },
            { id: "notes", label: "Knowledge Notes", icon: BookOpen, count: kb.notes.length },
            { id: "persona", label: "Persona & Tester", icon: FlaskConical },
          ] as Array<{ id: BrainTab; label: string; icon: React.ComponentType<{ size?: number }>; count?: number }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? "var(--bb-accent)" : "var(--bb-surface)",
                color: active ? "#242321" : "var(--bb-ink-muted)",
                border: active ? "2px solid #242321" : "1px solid var(--bb-border-strong)",
              }}
            >
              <Icon size={14} />
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span className="font-mono-code opacity-75 tabular-nums">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-12 text-sm" style={{ color: "var(--bb-ink-muted)" }}>
          Loading your custom database...
        </div>
      ) : (
        <>
          {/* ================= TAB 1: PROMPT RULES ================= */}
          {tab === "rules" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Rule Form */}
              <form
                onSubmit={handleRuleSubmit}
                className="lg:col-span-5 p-6 rounded-sm space-y-4 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                    {editingRuleId ? "Edit prompt rule" : "Add a prompt rule"}
                  </h2>
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={resetRuleForm}
                      className="text-xs font-semibold cursor-pointer underline underline-offset-4"
                      style={{ color: "var(--bb-ink-muted)" }}
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    Trigger prompt or keywords
                  </label>
                  <input
                    type="text"
                    value={ruleTrigger}
                    onChange={(e) => setRuleTrigger(e.target.value)}
                    placeholder="e.g. who made you, creator, founder"
                    className="w-full px-3 py-2 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                  <p className="text-[11px]" style={{ color: "var(--bb-ink-subtle)" }}>
                    Separate multiple trigger phrases with commas.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                      Match type
                    </label>
                    <select
                      value={ruleMatchType}
                      onChange={(e) => setRuleMatchType(e.target.value as KbMatchType)}
                      className="w-full px-2.5 py-2 text-xs font-semibold rounded focus:outline-none cursor-pointer"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        color: "var(--bb-ink)",
                        border: "1px solid var(--bb-border-strong)",
                      }}
                    >
                      <option value="contains">Contains phrase</option>
                      <option value="exact">Exact match</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                      Category
                    </label>
                    <input
                      type="text"
                      value={ruleCategory}
                      onChange={(e) => setRuleCategory(e.target.value)}
                      placeholder="General"
                      className="w-full px-3 py-2 text-xs rounded focus:outline-none"
                      style={{
                        backgroundColor: "var(--bb-bg)",
                        color: "var(--bb-ink)",
                        border: "1px solid var(--bb-border-strong)",
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    How Bananabot answers
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRuleResponseMode("direct")}
                      className="p-2.5 text-left rounded cursor-pointer"
                      style={{
                        backgroundColor:
                          ruleResponseMode === "direct" ? "var(--bb-accent)" : "var(--bb-bg)",
                        color: ruleResponseMode === "direct" ? "#242321" : "var(--bb-ink-muted)",
                        border:
                          ruleResponseMode === "direct"
                            ? "1.5px solid #242321"
                            : "1px solid var(--bb-border)",
                      }}
                    >
                      <p className="text-xs font-bold">Instant exact reply</p>
                      <p className="text-[11px] opacity-80 mt-0.5">Returns your exact text.</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRuleResponseMode("ground")}
                      className="p-2.5 text-left rounded cursor-pointer"
                      style={{
                        backgroundColor:
                          ruleResponseMode === "ground" ? "var(--bb-accent)" : "var(--bb-bg)",
                        color: ruleResponseMode === "ground" ? "#242321" : "var(--bb-ink-muted)",
                        border:
                          ruleResponseMode === "ground"
                            ? "1.5px solid #242321"
                            : "1px solid var(--bb-border)",
                      }}
                    >
                      <p className="text-xs font-bold">Guide Gemini</p>
                      <p className="text-[11px] opacity-80 mt-0.5">AI weaves facts naturally.</p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    Custom response / answer facts
                  </label>
                  <textarea
                    rows={5}
                    value={ruleResponse}
                    onChange={(e) => setRuleResponse(e.target.value)}
                    placeholder="Write the exact answer Bananabot should return (Markdown supported)..."
                    className="w-full px-3 py-2.5 text-sm rounded focus:outline-none resize-y leading-relaxed"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingRule}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bb-accent)",
                    color: "#242321",
                    border: "2px solid #242321",
                  }}
                >
                  <Plus size={15} />
                  <span>{savingRule ? "Saving..." : editingRuleId ? "Save changes" : "Add rule"}</span>
                </button>
              </form>

              {/* Saved Rules List */}
              <div className="lg:col-span-7 space-y-4">
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  />
                  <input
                    type="text"
                    value={ruleSearch}
                    onChange={(e) => setRuleSearch(e.target.value)}
                    placeholder="Search saved rules..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border)",
                    }}
                  />
                </div>

                {filteredRules.length === 0 ? (
                  <div
                    className="p-10 text-center rounded-sm"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      border: "1px dashed var(--bb-border-strong)",
                    }}
                  >
                    <p className="font-display text-xl font-bold mb-2" style={{ color: "var(--bb-ink)" }}>
                      {kb.rules.length === 0 ? "No custom rules yet" : "No rules match your search"}
                    </p>
                    <p className="text-sm max-w-md mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
                      Add your first trigger-to-answer rule on the left—for example, specific answers about your brand, project, study notes, or inside jokes.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredRules.map((rule) => {
                      const firstTrigger = rule.trigger.split(/[,\n|]+/)[0]?.trim() || rule.trigger;
                      const confirming = confirmDelRuleId === rule.id;
                      return (
                        <article
                          key={rule.id}
                          className="p-5 rounded-sm space-y-3"
                          style={{
                            backgroundColor: "var(--bb-surface)",
                            border: "1px solid var(--bb-border-strong)",
                            opacity: rule.enabled ? 1 : 0.62,
                          }}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-code mb-1" style={{ color: "var(--bb-gold)" }}>
                                <span>{rule.category}</span>
                                <span aria-hidden="true">·</span>
                                <span>{rule.matchType === "exact" ? "Exact match" : "Contains"}</span>
                                <span aria-hidden="true">·</span>
                                <span>{rule.responseMode === "direct" ? "Instant reply" : "Guides Gemini"}</span>
                              </div>
                              <h3 className="font-bold text-sm break-words" style={{ color: "var(--bb-ink)" }}>
                                Trigger: &ldquo;{rule.trigger}&rdquo;
                              </h3>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleToggleRule(rule)}
                                className="px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer"
                                style={{
                                  backgroundColor: rule.enabled ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                                  color: rule.enabled ? "#242321" : "var(--bb-ink-muted)",
                                  border: "1px solid var(--bb-border-strong)",
                                }}
                              >
                                {rule.enabled ? "On" : "Off"}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditRule(rule)}
                                className="p-1.5 rounded cursor-pointer hover:bg-white/10"
                                style={{ color: "var(--bb-ink-muted)" }}
                                aria-label="Edit rule"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteRule(rule.id)}
                                onBlur={() => {
                                  if (confirming) setConfirmDelRuleId(null);
                                }}
                                className="p-1.5 rounded cursor-pointer hover:bg-white/10"
                                style={{ color: confirming ? "var(--bb-danger)" : "var(--bb-ink-muted)" }}
                                aria-label={confirming ? "Confirm delete rule" : "Delete rule"}
                                title={confirming ? "Click again to delete" : "Delete"}
                              >
                                {confirming ? <Check size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          </div>

                          <p className="text-sm whitespace-pre-wrap leading-relaxed border-t pt-3" style={{ color: "var(--bb-ink-muted)", borderColor: "var(--bb-border)" }}>
                            {rule.response}
                          </p>

                          <button
                            type="button"
                            onClick={() => onLaunchPrompt(firstTrigger)}
                            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer hover:underline underline-offset-4"
                            style={{ color: "var(--bb-accent)" }}
                          >
                            <span>Test &ldquo;{firstTrigger}&rdquo; in chat</span>
                            <ArrowUpRight size={13} />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 2: KNOWLEDGE NOTES ================= */}
          {tab === "notes" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleNoteSubmit}
                className="lg:col-span-5 p-6 rounded-sm space-y-4 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold" style={{ color: "var(--bb-ink)" }}>
                    {editingNoteId ? "Edit knowledge note" : "Add a knowledge note"}
                  </h2>
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={resetNoteForm}
                      className="text-xs font-semibold cursor-pointer underline underline-offset-4"
                      style={{ color: "var(--bb-ink-muted)" }}
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    Title
                  </label>
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="e.g. Product FAQ, Class syllabus, Team glossary"
                    className="w-full px-3 py-2 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    Category
                  </label>
                  <input
                    type="text"
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value)}
                    placeholder="General"
                    className="w-full px-3 py-2 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bb-ink-subtle)" }}>
                    Reference facts &amp; content
                  </label>
                  <textarea
                    rows={7}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Paste documentation, facts, schedules, definitions, or rules Gemini should cite when relevant..."
                    className="w-full px-3 py-2.5 text-sm rounded focus:outline-none resize-y leading-relaxed"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={noteAlways}
                    onChange={(e) => setNoteAlways(e.target.checked)}
                    className="mt-0.5 accent-[#F5CE42]"
                  />
                  <span className="text-xs leading-relaxed" style={{ color: "var(--bb-ink-muted)" }}>
                    <strong style={{ color: "var(--bb-ink)" }}>Always include</strong> in every chat (leave unchecked to auto-match only when relevant by topic).
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={savingNote}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bb-accent)",
                    color: "#242321",
                    border: "2px solid #242321",
                  }}
                >
                  <Plus size={15} />
                  <span>{savingNote ? "Saving..." : editingNoteId ? "Save note" : "Add note"}</span>
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: "var(--bb-ink-subtle)" }}
                  />
                  <input
                    type="text"
                    value={noteSearch}
                    onChange={(e) => setNoteSearch(e.target.value)}
                    placeholder="Search knowledge notes..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border)",
                    }}
                  />
                </div>

                {filteredNotes.length === 0 ? (
                  <div
                    className="p-10 text-center rounded-sm"
                    style={{
                      backgroundColor: "var(--bb-surface)",
                      border: "1px dashed var(--bb-border-strong)",
                    }}
                  >
                    <p className="font-display text-xl font-bold mb-2" style={{ color: "var(--bb-ink)" }}>
                      {kb.notes.length === 0 ? "No reference notes yet" : "No notes match your search"}
                    </p>
                    <p className="text-sm max-w-md mx-auto" style={{ color: "var(--bb-ink-muted)" }}>
                      Store longer context documents here. Bananabot automatically pulls the most relevant notes into Gemini whenever a question matches their topic.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredNotes.map((note) => {
                      const confirming = confirmDelNoteId === note.id;
                      return (
                        <article
                          key={note.id}
                          className="p-5 rounded-sm space-y-3"
                          style={{
                            backgroundColor: "var(--bb-surface)",
                            border: "1px solid var(--bb-border-strong)",
                            opacity: note.enabled ? 1 : 0.62,
                          }}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-code mb-1" style={{ color: "var(--bb-gold)" }}>
                                <span>{note.category}</span>
                                <span aria-hidden="true">·</span>
                                <span>{note.alwaysInclude ? "Always included" : "Auto-matched"}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{note.content.length} chars</span>
                              </div>
                              <h3 className="font-display text-lg font-bold" style={{ color: "var(--bb-ink)" }}>
                                {note.title}
                              </h3>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleToggleNote(note)}
                                className="px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer"
                                style={{
                                  backgroundColor: note.enabled ? "var(--bb-accent)" : "var(--bb-bg-alt)",
                                  color: note.enabled ? "#242321" : "var(--bb-ink-muted)",
                                  border: "1px solid var(--bb-border-strong)",
                                }}
                              >
                                {note.enabled ? "On" : "Off"}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditNote(note)}
                                className="p-1.5 rounded cursor-pointer hover:bg-white/10"
                                style={{ color: "var(--bb-ink-muted)" }}
                                aria-label="Edit note"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteNote(note.id)}
                                onBlur={() => {
                                  if (confirming) setConfirmDelNoteId(null);
                                }}
                                className="p-1.5 rounded cursor-pointer hover:bg-white/10"
                                style={{ color: confirming ? "var(--bb-danger)" : "var(--bb-ink-muted)" }}
                                aria-label={confirming ? "Confirm delete note" : "Delete note"}
                              >
                                {confirming ? <Check size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          </div>

                          <p className="text-sm whitespace-pre-wrap leading-relaxed border-t pt-3 line-clamp-6" style={{ color: "var(--bb-ink-muted)", borderColor: "var(--bb-border)" }}>
                            {note.content}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 3: PERSONA, TESTER & IMPORT/EXPORT ================= */}
          {tab === "persona" && (
            <div className="space-y-8">
              {/* Global Custom Instructions */}
              <section
                className="p-6 sm:p-7 rounded-sm space-y-4 stamp-shadow"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div>
                  <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
                    Custom system instructions
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "var(--bb-ink-muted)" }}>
                    These extra instructions are appended to every Gemini call. Use them to lock in tone, formatting, preferred language, or domain rules.
                  </p>
                </div>

                <textarea
                  rows={5}
                  maxLength={6000}
                  value={instructionsDraft}
                  onChange={(e) => setInstructionsDraft(e.target.value)}
                  placeholder="Example: Always answer coding questions in TypeScript first. Keep explanations concise and use bullet points when comparing options."
                  className="w-full px-3.5 py-3 text-sm rounded focus:outline-none resize-y leading-relaxed"
                  style={{
                    backgroundColor: "var(--bb-bg)",
                    color: "var(--bb-ink)",
                    border: "1px solid var(--bb-border-strong)",
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono-code text-xs tabular-nums" style={{ color: "var(--bb-ink-subtle)" }}>
                    {instructionsDraft.length.toLocaleString()} / 6,000 characters
                  </span>
                  <button
                    type="button"
                    disabled={savingInstructions}
                    onClick={() => void handleSaveInstructions()}
                    className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {savingInstructions ? "Saving..." : "Save instructions"}
                  </button>
                </div>
              </section>

              {/* Live Match Tester */}
              <section
                className="p-6 sm:p-7 rounded-sm space-y-4"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div>
                  <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
                    Test what matches a prompt
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "var(--bb-ink-muted)" }}>
                    Preview which custom rule or knowledge notes Bananabot will activate before you send a message.
                  </p>
                </div>

                <form onSubmit={handleRunTest} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={testPrompt}
                    onChange={(e) => setTestPrompt(e.target.value)}
                    placeholder="Type a sample user prompt..."
                    className="flex-1 px-3.5 py-2.5 text-sm rounded focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={testing || !testPrompt.trim()}
                    className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded cursor-pointer disabled:opacity-50 shrink-0"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {testing ? "Checking..." : "Test match"}
                  </button>
                </form>

                {testResult && (
                  <div
                    className="p-4 rounded-sm space-y-3 text-sm"
                    style={{
                      backgroundColor: "var(--bb-bg-alt)",
                      border: "1px solid var(--bb-border)",
                    }}
                  >
                    <div>
                      <span className="font-mono-code text-xs uppercase" style={{ color: "var(--bb-gold)" }}>
                        Outcome:{" "}
                      </span>
                      <span className="font-semibold" style={{ color: "var(--bb-ink)" }}>
                        {testResult.directRule
                          ? `Instant exact reply from rule "${testResult.directRule.trigger}" (skips Gemini)`
                          : testResult.groundedRules.length > 0 || testResult.matchedNotes.length > 0
                            ? "Sends to Gemini with custom database context attached"
                            : "No custom rule or note matched — answers with Gemini + base instructions"}
                      </span>
                    </div>

                    {testResult.groundedRules.length > 0 && (
                      <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                        Grounded rules: {testResult.groundedRules.map((r) => `"${r.trigger}"`).join(", ")}
                      </p>
                    )}

                    {testResult.matchedNotes.length > 0 && (
                      <p className="text-xs" style={{ color: "var(--bb-ink-muted)" }}>
                        Matched notes:{" "}
                        {testResult.matchedNotes
                          .map((n) => `${n.title} (${n.reason === "always" ? "always" : `score ${n.score}`})`)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* Export / Import */}
              <section
                className="p-6 sm:p-7 rounded-sm space-y-4"
                style={{
                  backgroundColor: "var(--bb-surface)",
                  border: "1px solid var(--bb-border-strong)",
                }}
              >
                <div>
                  <h2 className="font-display text-2xl font-bold" style={{ color: "var(--bb-ink)" }}>
                    Backup, export &amp; import
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "var(--bb-ink-muted)" }}>
                    Move your custom prompt rules and reference notes in bulk using JSON.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      void exportKnowledgeBaseJson()
                        .then(() => flashNotice("Exported knowledge base JSON."))
                        .catch((err) => setError((err as Error)?.message || "Could not export database."));
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  >
                    <Download size={14} />
                    <span>Export database (JSON)</span>
                  </button>

                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value as "merge" | "replace")}
                    aria-label="Import mode"
                    className="px-3 py-2.5 text-xs font-semibold rounded cursor-pointer focus:outline-none"
                    style={{
                      backgroundColor: "var(--bb-bg)",
                      color: "var(--bb-ink)",
                      border: "1px solid var(--bb-border-strong)",
                    }}
                  >
                    <option value="merge">Import mode: Merge</option>
                    <option value="replace">Import mode: Replace</option>
                  </select>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded cursor-pointer"
                    style={{
                      backgroundColor: "var(--bb-accent)",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    <Upload size={14} />
                    <span>Import JSON file</span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}

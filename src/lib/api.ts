import type {
  ActiveFlavourInput,
  ChatMessage,
  HealthResponse,
  KbMatchType,
  KbNote,
  KbResponseMode,
  KbRule,
  KbSourceRef,
  KbTestResult,
  KnowledgeBase,
  ReasoningMode,
  SessionSummary,
  SnippetContextInput,
  SnippetSourceRef,
  ThinkingLevel,
} from "../types";

// Server-verified bearer token held strictly in JS memory (never stored in localStorage/sessionStorage).
let inMemoryToken: string | null = null;
let guestTokenPromise: Promise<string | null> | null = null;
let externalTokenProvider: (() => Promise<string | null>) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function setTokenProvider(provider: (() => Promise<string | null>) | null): void {
  externalTokenProvider = provider;
}

async function ensureGuestToken(forceRefresh = false): Promise<string | null> {
  if (inMemoryToken && !forceRefresh) return inMemoryToken;
  if (guestTokenPromise && !forceRefresh) return guestTokenPromise;
  guestTokenPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        const res = await fetch("/api/auth/guest", {
          method: "POST",
          headers: { "X-Requested-With": "XMLHttpRequest" },
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const data = (await parseJsonSafe(res)) as { token?: unknown };
        if (typeof data.token === "string" && data.token) {
          inMemoryToken = data.token;
          return inMemoryToken;
        }
        return null;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    } finally {
      guestTokenPromise = null;
    }
  })();
  return guestTokenPromise;
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs: number
): Promise<Response> {
  if (init?.signal) {
    return fetch(input, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("The request timed out on your connection. Please retry.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  options?: { requiresAuth?: boolean; timeoutMs?: number }
): Promise<Response> {
  const requiresAuth = options?.requiresAuth !== false;
  const timeoutMs = options?.timeoutMs ?? 25_000;
  let token = inMemoryToken;
  if (requiresAuth && externalTokenProvider) {
    const fresh = await externalTokenProvider().catch(() => null);
    if (fresh) {
      token = fresh;
      inMemoryToken = fresh;
    }
  }
  if (requiresAuth && !token) {
    token = await ensureGuestToken();
  }
  const headers = new Headers(init?.headers || undefined);
  if (!headers.has("X-Requested-With")) {
    headers.set("X-Requested-With", "XMLHttpRequest");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetchWithTimeout(input, { ...init, headers }, timeoutMs);
  // If an in-memory guest token expired or server restarted, silently mint a fresh guest session once
  if (requiresAuth && res.status === 401 && (!token || token.startsWith("gt1."))) {
    const refreshed = await ensureGuestToken(true);
    if (refreshed) {
      const retryHeaders = new Headers(init?.headers || undefined);
      retryHeaders.set("X-Requested-With", "XMLHttpRequest");
      retryHeaders.set("Authorization", `Bearer ${refreshed}`);
      return fetchWithTimeout(input, { ...init, headers: retryHeaders }, timeoutMs);
    }
  }
  return res;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function extractError(data: Record<string, unknown>, fallback: string, res: Response): string {
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  if (res.status === 429) return "Too many requests right now. Please pause a few seconds and try again.";
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return "The server is briefly busy. Please retry in a second.";
  }
  return fallback;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await apiFetch("/api/health", { cache: "no-store" }, { requiresAuth: false });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not check server status.", res));
  return data as unknown as HealthResponse;
}

export async function fetchSessions(query = ""): Promise<SessionSummary[]> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  const res = await apiFetch(`/api/sessions${qs}`, { cache: "no-store" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not load conversations.", res));
  return (data.sessions || []) as SessionSummary[];
}

export async function createSession(params?: {
  title?: string;
  model?: string;
  mode?: ReasoningMode;
}): Promise<SessionSummary> {
  const res = await apiFetch("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params || {}),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not create conversation.", res));
  return data.session as SessionSummary;
}

export async function fetchHistory(
  sessionId: string
): Promise<{ session: SessionSummary | null; messages: ChatMessage[] }> {
  const res = await apiFetch(`/api/history/${encodeURIComponent(sessionId)}`, {
    cache: "no-store",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not load conversation history.", res));
  return {
    session: (data.session || null) as SessionSummary | null,
    messages: (data.messages || []) as ChatMessage[],
  };
}

export async function renameSession(
  sessionId: string,
  updates: { title?: string; model?: string; mode?: ReasoningMode }
): Promise<SessionSummary> {
  const res = await apiFetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not update conversation.", res));
  return data.session as SessionSummary;
}

export async function clearSessionMessages(sessionId: string): Promise<void> {
  const res = await apiFetch(`/api/sessions/${encodeURIComponent(sessionId)}/clear`, {
    method: "POST",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not clear conversation.", res));
}

export async function deleteSession(sessionId: string): Promise<void> {
  const res = await apiFetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not delete conversation.", res));
}

export async function deleteAllSessions(): Promise<void> {
  const res = await apiFetch("/api/my-sessions", { method: "DELETE" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not delete your conversations.", res));
}

export async function fetchAuthMe(): Promise<{
  uid: string | null;
  role: "admin" | "user" | "guest";
  email: string | null;
  isAdmin: boolean;
  provider?: string;
}> {
  const res = await apiFetch("/api/auth/me", { cache: "no-store" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not verify account status.", res));
  return {
    uid: typeof data.uid === "string" ? data.uid : null,
    role: data.role === "admin" ? "admin" : data.role === "user" ? "user" : "guest",
    email: typeof data.email === "string" ? data.email : null,
    isAdmin: data.isAdmin === true,
    provider: typeof data.provider === "string" ? data.provider : undefined,
  };
}

export async function migrateGuestToAccount(guestToken: string): Promise<
  Array<{
    id: string;
    title: string;
    model?: string;
    mode?: string;
    createdAt: string;
    updatedAt: string;
    messages: ChatMessage[];
  }>
> {
  const res = await apiFetch("/api/auth/migrate-guest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ guestToken }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) return [];
  return (Array.isArray(data.sessions) ? data.sessions : []) as Array<{
    id: string;
    title: string;
    model?: string;
    mode?: string;
    createdAt: string;
    updatedAt: string;
    messages: ChatMessage[];
  }>;
}

export async function syncKnowledgeBaseToServer(kb: KnowledgeBase): Promise<void> {
  const res = await apiFetch("/api/kb/sync", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(kb),
  });
  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw new Error(extractError(data, "Could not synchronize knowledge base cache.", res));
  }
}

export async function validateUsernameOnServer(
  username: string
): Promise<{ ok: boolean; normalized: string; error?: string }> {
  const res = await apiFetch("/api/profile/validate-username", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  const data = await parseJsonSafe(res);
  return {
    ok: res.ok && data.ok === true,
    normalized: typeof data.normalized === "string" ? data.normalized : username.trim().toLowerCase(),
    error: typeof data.error === "string" ? data.error : undefined,
  };
}

export async function validateAvatarOnServer(
  dataUrl: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch("/api/profile/validate-avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataUrl }),
  });
  const data = await parseJsonSafe(res);
  return {
    ok: res.ok && data.ok === true,
    error: typeof data.error === "string" ? data.error : undefined,
  };
}

export async function validateSnippetTextOnServer({
  text,
  kind = "snippet",
  topic,
  reason,
}: {
  text: string;
  kind?: "snippet" | "comment" | "report";
  topic?: string;
  reason?: string;
}): Promise<{ ok: boolean; text: string; error?: string }> {
  const res = await apiFetch("/api/snippets/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, kind, topic, reason }),
  });
  const data = await parseJsonSafe(res);
  return {
    ok: res.ok && data.ok === true,
    text: typeof data.text === "string" ? data.text : "",
    error:
      typeof data.error === "string"
        ? data.error
        : res.status === 429
          ? "Slow down a bit—too many Snippets checks right now."
          : undefined,
  };
}

export async function explainInMonkeyTerms({
  text,
  kind,
  signal,
}: {
  text: string;
  kind: "snippet" | "answer";
  signal?: AbortSignal;
}): Promise<{ explanation: string; model?: string }> {
  const res = await apiFetch(
    "/api/monkey-terms",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, kind }),
      signal,
    },
    { timeoutMs: 32_000 }
  );
  const data = await parseJsonSafe(res);
  if (!res.ok || typeof data.explanation !== "string" || !data.explanation.trim()) {
    throw new Error(
      extractError(data, "Could not put that in Monkey terms right now. Please try again.", res)
    );
  }
  return {
    explanation: data.explanation.trim(),
    model: typeof data.model === "string" ? data.model : undefined,
  };
}

export interface StreamMetaEvent {
  sessionId: string;
  title: string;
  model: string;
  modelLabel: string;
  mode: ReasoningMode;
  thinkingLevel: ThinkingLevel;
  userMessageId: string;
  kbSources?: KbSourceRef[];
  snippetSources?: SnippetSourceRef[];
}

export interface StreamDoneEvent {
  sessionId: string;
  title: string;
  message: ChatMessage;
  stopped: boolean;
}

export async function streamChat({
  message,
  sessionId,
  model,
  mode,
  regenerate,
  personalInstructions,
  snippetContext,
  flavour,
  signal,
  onMeta,
  onThought,
  onDelta,
  onDone,
  onError,
}: {
  message?: string;
  sessionId?: string | null;
  model?: string;
  mode: ReasoningMode;
  regenerate?: boolean;
  personalInstructions?: string;
  snippetContext?: SnippetContextInput[];
  flavour?: ActiveFlavourInput | null;
  signal: AbortSignal;
  onMeta: (meta: StreamMetaEvent) => void;
  onThought: (text: string) => void;
  onDelta: (text: string) => void;
  onDone: (done: StreamDoneEvent) => void;
  onError: (err: string) => void;
}): Promise<void> {
  const res = await apiFetch("/api/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      sessionId: sessionId || undefined,
      model,
      mode,
      regenerate: Boolean(regenerate),
      personalInstructions: personalInstructions ? personalInstructions.slice(0, 6000) : undefined,
      snippetContext: Array.isArray(snippetContext) && snippetContext.length > 0 ? snippetContext.slice(0, 6) : undefined,
      flavour:
        flavour && flavour.instructions.trim()
          ? {
              id: flavour.id,
              name: flavour.name.slice(0, 40),
              instructions: flavour.instructions.slice(0, 600),
            }
          : undefined,
    }),
    signal,
  });

  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw new Error(extractError(data, "Bananabot couldn't finish that request.", res));
  }

  if (!res.body) {
    throw new Error("Streaming response was unavailable.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith(":")) continue; // ignore SSE keepalive comments
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === "meta") {
      onMeta(parsed as unknown as StreamMetaEvent);
    } else if (eventName === "thought" && typeof parsed.text === "string") {
      onThought(parsed.text);
    } else if (eventName === "delta" && typeof parsed.text === "string") {
      onDelta(parsed.text);
    } else if (eventName === "done") {
      onDone(parsed as unknown as StreamDoneEvent);
    } else if (eventName === "error") {
      onError(typeof parsed.error === "string" ? parsed.error : "Generation failed.");
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf("\n\n");
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      if (block.trim()) processBlock(block);
      sepIndex = buffer.indexOf("\n\n");
    }
  }

  if (buffer.trim()) {
    processBlock(buffer);
  }
}

export function exportSessionAsMarkdown(title: string, messages: ChatMessage[]): void {
  const lines: string[] = [`# ${title}`, "", `Exported from Bananabot 5.0`, "", "---", ""];
  for (const msg of messages) {
    const who = msg.role === "user" ? "You" : "Bananabot";
    lines.push(`### ${who}`);
    lines.push("");
    lines.push(msg.content);
    lines.push("");
  }
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bananabot-chat"}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ================= KNOWLEDGE BASE API =================
export async function fetchKnowledgeBase(): Promise<KnowledgeBase> {
  const res = await apiFetch("/api/kb", { cache: "no-store" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not load custom database.", res));
  return data as unknown as KnowledgeBase;
}

export async function saveCustomInstructions(customInstructions: string): Promise<string> {
  const res = await apiFetch("/api/kb/instructions", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customInstructions }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not save custom instructions.", res));
  return data.customInstructions as string;
}

export async function createKbRule(input: {
  trigger: string;
  matchType: KbMatchType;
  responseMode: KbResponseMode;
  response: string;
  category: string;
  enabled?: boolean;
}): Promise<KbRule> {
  const res = await apiFetch("/api/kb/rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not create prompt rule.", res));
  return data.rule as KbRule;
}

export async function updateKbRule(id: string, updates: Partial<KbRule>): Promise<KbRule> {
  const res = await apiFetch(`/api/kb/rules/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not update prompt rule.", res));
  return data.rule as KbRule;
}

export async function deleteKbRule(id: string): Promise<void> {
  const res = await apiFetch(`/api/kb/rules/${encodeURIComponent(id)}`, { method: "DELETE" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not delete prompt rule.", res));
}

export async function createKbNote(input: {
  title: string;
  category: string;
  content: string;
  alwaysInclude: boolean;
  enabled?: boolean;
}): Promise<KbNote> {
  const res = await apiFetch("/api/kb/notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not create knowledge note.", res));
  return data.note as KbNote;
}

export async function updateKbNote(id: string, updates: Partial<KbNote>): Promise<KbNote> {
  const res = await apiFetch(`/api/kb/notes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not update knowledge note.", res));
  return data.note as KbNote;
}

export async function deleteKbNote(id: string): Promise<void> {
  const res = await apiFetch(`/api/kb/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not delete knowledge note.", res));
}

export async function testKbMatch(prompt: string): Promise<KbTestResult> {
  const res = await apiFetch("/api/kb/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not test prompt match.", res));
  return data as unknown as KbTestResult;
}

export async function importKnowledgeBase(
  payload: Partial<KnowledgeBase>,
  mode: "merge" | "replace"
): Promise<{ importedRules: number; importedNotes: number; knowledgeBase: KnowledgeBase }> {
  const res = await apiFetch("/api/kb/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, mode }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(extractError(data, "Could not import database.", res));
  return data as unknown as {
    importedRules: number;
    importedNotes: number;
    knowledgeBase: KnowledgeBase;
  };
}

async function triggerAuthenticatedDownload(url: string, filename: string, fallbackError: string): Promise<void> {
  const res = await apiFetch(url, { cache: "no-store" });
  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw new Error(extractError(data, fallbackError, res));
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function exportChatsJson(): Promise<void> {
  await triggerAuthenticatedDownload(
    "/api/export",
    "bananabot-conversations.json",
    "Could not export conversations."
  );
}

export async function exportKnowledgeBaseJson(): Promise<void> {
  await triggerAuthenticatedDownload(
    "/api/kb/export",
    "bananabot-knowledge-base.json",
    "Administrator sign-in is required to export the Knowledge Base."
  );
}

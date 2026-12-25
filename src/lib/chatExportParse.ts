import type { ChatMessage } from "../types";

export interface ChatExportPayload {
  title: string;
  messages: ChatMessage[];
  activeFlavourName?: string;
  activeMode?: string;
}

export type InlineRun =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "bolditalic"; text: string }
  | { kind: "code"; text: string };

export type MessageBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "bullet"; items: string[] }
  | { kind: "ordered"; items: string[] }
  | { kind: "code"; language: string; code: string }
  | { kind: "hr" };

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strip raw base64 media payloads and obvious auth/API token patterns so
 * untrusted chat text never embeds oversized binary blobs or secrets in exports.
 */
export function sanitizeMessageText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/data:(?:image|video|audio|application)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{64,}/gi, "[embedded media omitted]")
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [redacted]")
    .replace(/\bya29\.[A-Za-z0-9\-_]{20,}/g, "[token redacted]")
    .replace(/\bAIza[0-9A-Za-z\-_]{30,}/g, "[api-key redacted]")
    .replace(/\r\n/g, "\n");
}

export function formatExportDateSlug(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function sanitizeTitleSlug(title: string): string {
  const cleaned = (title || "chat")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);
  return cleaned || "chat";
}

export function buildExportBaseName(title: string, date: Date = new Date()): string {
  return `BananaBot-Chat-${sanitizeTitleSlug(title)}-${formatExportDateSlug(date)}`;
}

export function buildExportFilename(title: string, ext: "pdf" | "docx", date: Date = new Date()): string {
  return `${buildExportBaseName(title, date)}.${ext}`;
}

export function formatExportDateTime(date: Date = new Date()): string {
  try {
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toISOString();
  }
}

export function formatMessageTimestamp(iso?: string): string {
  if (!iso) return "";
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function resolveModeLabel(messages: ChatMessage[], fallbackMode?: string): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i]?.mode;
    if (m === "deep") return "Deep";
    if (m === "normal") return "Normal";
    if (m === "fast") return "Fast";
  }
  if (fallbackMode === "deep") return "Deep";
  if (fallbackMode === "fast") return "Fast";
  if (fallbackMode === "normal") return "Normal";
  return "";
}

/**
 * Tokenize inline Markdown (**bold**, *italic*, ***bold italic***, `code`)
 * strictly as plain text runs — never executing or passing through raw HTML.
 */
export function parseInlineRuns(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  if (!text) return runs;

  const pattern = /(`[^`\n]+`|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ kind: "text", text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      runs.push({ kind: "code", text: token.slice(1, -1) });
    } else if (token.startsWith("***") && token.endsWith("***")) {
      runs.push({ kind: "bolditalic", text: token.slice(3, -3) });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      runs.push({ kind: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      runs.push({ kind: "italic", text: token.slice(1, -1) });
    } else {
      runs.push({ kind: "text", text: token });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    runs.push({ kind: "text", text: text.slice(lastIndex) });
  }
  return runs;
}

/**
 * Parse Markdown message content into structured blocks for safe PDF & .docx rendering.
 */
export function parseMarkdownBlocks(rawText: string): MessageBlock[] {
  const safe = sanitizeMessageText(rawText);
  const lines = safe.split("\n");
  const blocks: MessageBlock[] = [];

  let i = 0;
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    const joined = paragraphLines.join("\n").trim();
    if (joined) {
      blocks.push({ kind: "paragraph", text: joined });
    }
    paragraphLines = [];
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Fenced code block (```lang ... ```)
    if (trimmed.startsWith("```")) {
      flushParagraph();
      const language = trimmed.slice(3).trim().slice(0, 32);
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({ kind: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Blank line
    if (!trimmed) {
      flushParagraph();
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      blocks.push({ kind: "hr" });
      i += 1;
      continue;
    }

    // Heading (# / ## / ###)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      const rawLevel = headingMatch[1].length;
      const level: 1 | 2 | 3 = rawLevel <= 1 ? 1 : rawLevel === 2 ? 2 : 3;
      blocks.push({ kind: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      flushParagraph();
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, "").trim());
        i += 1;
      }
      blocks.push({ kind: "bullet", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, "").trim());
        i += 1;
      }
      blocks.push({ kind: "ordered", items });
      continue;
    }

    paragraphLines.push(line);
    i += 1;
  }

  flushParagraph();
  if (blocks.length === 0 && safe.trim()) {
    blocks.push({ kind: "paragraph", text: safe.trim() });
  }
  return blocks;
}

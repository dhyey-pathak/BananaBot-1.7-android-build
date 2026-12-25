import {
  buildExportBaseName,
  escapeHtml,
  formatExportDateTime,
  formatMessageTimestamp,
  parseInlineRuns,
  parseMarkdownBlocks,
  resolveModeLabel,
  type ChatExportPayload,
  type MessageBlock,
} from "./chatExportParse";

const BANANA_DOODLE_SVG = `<svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="2" y="2" width="36" height="36" rx="8" fill="#F5CE42" stroke="#242321" stroke-width="2.5"/>
  <path d="M11 27C18 29 27 23 29 11C28 19 21 26 11 27Z" fill="#FFFBF2" stroke="#242321" stroke-width="2" stroke-linejoin="round"/>
  <path d="M29 11L31.5 8.5" stroke="#242321" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="17.5" cy="19" r="1.4" fill="#242321"/>
  <circle cx="22.5" cy="16.5" r="1.4" fill="#242321"/>
</svg>`;

function renderInlineHtml(text: string): string {
  return parseInlineRuns(text)
    .map((run) => {
      const safe = escapeHtml(run.text);
      switch (run.kind) {
        case "bold":
          return `<strong>${safe}</strong>`;
        case "italic":
          return `<em>${safe}</em>`;
        case "bolditalic":
          return `<strong><em>${safe}</em></strong>`;
        case "code":
          return `<code class="inline-code">${safe}</code>`;
        default:
          return safe;
      }
    })
    .join("");
}

function renderBlockHtml(block: MessageBlock): string {
  switch (block.kind) {
    case "heading": {
      const cls = block.level === 1 ? "msg-h1" : block.level === 2 ? "msg-h2" : "msg-h3";
      return `<p class="${cls}">${renderInlineHtml(block.text)}</p>`;
    }
    case "paragraph":
      return `<p class="msg-p">${renderInlineHtml(block.text).replace(/\n/g, "<br/>")}</p>`;
    case "bullet":
      return `<ul class="msg-list">${block.items
        .map((item) => `<li>${renderInlineHtml(item)}</li>`)
        .join("")}</ul>`;
    case "ordered":
      return `<ol class="msg-list msg-ol">${block.items
        .map((item) => `<li>${renderInlineHtml(item)}</li>`)
        .join("")}</ol>`;
    case "code": {
      const langBadge = block.language
        ? `<div class="code-lang">${escapeHtml(block.language)}</div>`
        : "";
      return `<div class="code-wrap">${langBadge}<pre class="code-block"><code>${escapeHtml(block.code)}</code></pre></div>`;
    }
    case "hr":
      return `<hr class="msg-hr"/>`;
  }
}

export function buildPrintableChatHtml(payload: ChatExportPayload, exportedAt: Date = new Date()): string {
  const baseName = buildExportBaseName(payload.title, exportedAt);
  const safeTitle = escapeHtml(payload.title || "Untitled Chat");
  const safeDate = escapeHtml(formatExportDateTime(exportedAt));
  const msgCount = payload.messages.length;
  const modeLabel = resolveModeLabel(payload.messages, payload.activeMode);
  const flavourText = [payload.activeFlavourName, modeLabel].filter(Boolean).join(" · ");

  const messagesHtml = payload.messages
    .map((msg) => {
      const isUser = msg.role === "user";
      const roleLabel = isUser ? "You" : "BananaBot";
      const timeText = formatMessageTimestamp(msg.at);
      const timeHtml = timeText ? `<span class="bubble-time">${escapeHtml(timeText)}</span>` : "";
      const blocks = parseMarkdownBlocks(msg.content);
      const bodyHtml = blocks.length
        ? blocks.map(renderBlockHtml).join("")
        : `<p class="msg-p"><em>(empty message)</em></p>`;
      const isLong = msg.content.length > 900 || blocks.some((b) => b.kind === "code" && b.code.length > 450);

      return `
        <div class="bubble-row ${isUser ? "is-user" : "is-bot"}">
          <article class="bubble ${isUser ? "bubble-user" : "bubble-bot"} ${isLong ? "allow-break" : "keep-together"}">
            <div class="bubble-meta">
              <span class="bubble-author">${roleLabel}</span>
              ${timeHtml}
            </div>
            <div class="bubble-body">
              ${bodyHtml}
            </div>
            <span class="bubble-tail" aria-hidden="true"></span>
          </article>
        </div>
      `;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(baseName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 12mm 16mm 12mm;
      @bottom-center {
        content: "BananaBot 1.7 · Page " counter(page) " of " counter(pages);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 8.5pt;
        color: #856B4F;
        letter-spacing: 0.04em;
      }
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #FFFBF2;
      color: #242321;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 10.5pt;
      line-height: 1.5;
    }

    .sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
    }

    /* Header / Info Banner */
    .banner {
      border: 2.5px solid #242321;
      border-radius: 8px;
      overflow: hidden;
      background: #FFFBF2;
      margin-bottom: 16px;
      box-shadow: 4px 4px 0 #F5CE42;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .banner-strip {
      height: 8px;
      background: #F5CE42;
      border-bottom: 2px solid #242321;
    }

    .banner-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      background: #FFFBF2;
      border-bottom: 1.5px solid #242321;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .brand-title {
      margin: 0;
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 19pt;
      font-weight: 900;
      letter-spacing: -0.02em;
      line-height: 1.05;
      color: #242321;
    }

    .tagline {
      margin: 2px 0 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 8pt;
      color: #856B4F;
      letter-spacing: 0.03em;
    }

    .stamp {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      background: #242321;
      color: #F5CE42;
      padding: 4px 8px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .meta-bar {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px 14px;
      padding: 10px 16px;
      background: #F4EBDD;
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 8.5pt;
      color: #242321;
    }

    .meta-item {
      min-width: 0;
    }

    .meta-label {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #856B4F;
      margin-right: 6px;
    }

    .meta-value {
      font-weight: 700;
      word-break: break-word;
    }

    /* Directional Chat Bubbles */
    .transcript {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-bottom: 12px;
    }

    .bubble-row {
      display: flex;
      width: 100%;
    }

    .bubble-row.is-user {
      justify-content: flex-end;
    }

    .bubble-row.is-bot {
      justify-content: flex-start;
    }

    .bubble {
      position: relative;
      max-width: 82%;
      min-width: 34%;
      padding: 10px 14px 11px;
      border: 2px solid #242321;
      border-radius: 10px;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }

    .keep-together {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .allow-break {
      break-inside: auto;
      page-break-inside: auto;
    }

    .bubble-user {
      background: #F4EBDD;
      border-right: 5px solid #856B4F;
      border-bottom-right-radius: 3px;
    }

    .bubble-bot {
      background: #FFF3B0;
      border-left: 5px solid #F5CE42;
      border-bottom-left-radius: 3px;
    }

    .bubble-tail {
      position: absolute;
      bottom: -2px;
      width: 9px;
      height: 9px;
      border-bottom: 2px solid #242321;
      transform: rotate(45deg);
    }

    .bubble-user .bubble-tail {
      right: -6px;
      background: #F4EBDD;
      border-right: 2px solid #242321;
    }

    .bubble-bot .bubble-tail {
      left: -6px;
      background: #FFF3B0;
      border-left: 2px solid #242321;
    }

    .bubble-meta {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 5px;
      padding-bottom: 4px;
      border-bottom: 1px dashed rgba(36, 35, 33, 0.28);
      break-after: avoid;
      page-break-after: avoid;
    }

    .bubble-author {
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 9pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #242321;
    }

    .bubble-time {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7.5pt;
      color: #856B4F;
      white-space: nowrap;
    }

    .bubble-body {
      font-family: "Segoe UI", -apple-system, Arial, sans-serif;
      font-size: 9.8pt;
      line-height: 1.5;
      color: #242321;
    }

    .msg-p {
      margin: 0 0 6px;
    }

    .msg-p:last-child {
      margin-bottom: 0;
    }

    .msg-h1 {
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 12pt;
      font-weight: 900;
      margin: 8px 0 4px;
      break-after: avoid;
    }

    .msg-h2 {
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 11pt;
      font-weight: 800;
      margin: 7px 0 4px;
      break-after: avoid;
    }

    .msg-h3 {
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 10pt;
      font-weight: 800;
      margin: 6px 0 3px;
      break-after: avoid;
    }

    .msg-list {
      margin: 4px 0 6px;
      padding-left: 18px;
    }

    .msg-list li {
      margin-bottom: 2px;
    }

    .msg-hr {
      border: none;
      border-top: 1px dashed rgba(36, 35, 33, 0.35);
      margin: 8px 0;
    }

    .inline-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 8.8pt;
      background: rgba(36, 35, 33, 0.09);
      padding: 1px 4px;
      border-radius: 3px;
      color: #242321;
    }

    .code-wrap {
      margin: 6px 0;
      border: 1.5px solid #242321;
      border-radius: 5px;
      overflow: hidden;
      background: #242321;
      color: #FFFBF2;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .code-lang {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7pt;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #F5CE42;
      background: #33302C;
      padding: 3px 8px;
      border-bottom: 1px solid rgba(245, 206, 66, 0.28);
    }

    .code-block {
      margin: 0;
      padding: 8px 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 8.2pt;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
      color: #FFFBF2;
    }

    .end-note {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1.5px dashed rgba(133, 107, 79, 0.45);
      text-align: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 7.5pt;
      color: #856B4F;
      break-inside: avoid;
    }

    @media screen {
      body {
        padding: 20px;
      }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="banner">
      <div class="banner-strip"></div>
      <div class="banner-top">
        <div class="brand">
          ${BANANA_DOODLE_SVG}
          <div>
            <h1 class="brand-title">BananaBot 1.7</h1>
            <p class="tagline">Jai baba Dhyey ki! — Exported from BananaBot</p>
          </div>
        </div>
        <span class="stamp">Chat Transcript</span>
      </div>
      <div class="meta-bar">
        <div class="meta-item"><span class="meta-label">Title</span><span class="meta-value">${safeTitle}</span></div>
        <div class="meta-item"><span class="meta-label">Exported</span><span class="meta-value">${safeDate}</span></div>
        <div class="meta-item"><span class="meta-label">Messages</span><span class="meta-value">${msgCount}</span></div>
        <div class="meta-item"><span class="meta-label">Flavour / Mode</span><span class="meta-value">${escapeHtml(flavourText || "Default")}</span></div>
      </div>
    </header>

    <main class="transcript">
      ${messagesHtml}
    </main>

    <footer class="end-note">
      BananaBot 1.7 · End of transcript (${msgCount} message${msgCount === 1 ? "" : "s"})
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Trigger crisp vector-text PDF export via a hidden same-origin printable iframe
 * (never uses window.open so iframe preview environments stay happy).
 */
export async function exportChatAsPdf(payload: ChatExportPayload): Promise<string> {
  if (!payload.messages.length) {
    throw new Error("There are no messages to export yet.");
  }
  const now = new Date();
  const baseName = buildExportBaseName(payload.title, now);
  const html = buildPrintableChatHtml(payload, now);

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.title = "BananaBot PDF Export";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  const previousTitle = document.title;

  await new Promise<void>((resolve, reject) => {
    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      document.title = previousTitle;
      window.setTimeout(() => {
        iframe.remove();
      }, 800);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          reject(new Error("Could not open print preview frame."));
          return;
        }
        // Temporarily set document.title so browsers default the Save-as-PDF filename cleanly
        document.title = baseName;
        win.focus();
        const afterPrint = () => cleanup();
        win.addEventListener("afterprint", afterPrint, { once: true });
        window.setTimeout(() => {
          try {
            win.print();
            resolve();
            // Fallback cleanup in case afterprint isn't fired
            window.setTimeout(cleanup, 3000);
          } catch (err) {
            cleanup();
            reject(err instanceof Error ? err : new Error("Could not start PDF print dialog."));
          }
        }, 120);
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error("Could not prepare PDF export."));
      }
    };

    iframe.onerror = () => {
      cleanup();
      reject(new Error("Could not load printable chat view."));
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
  });

  return `${baseName}.pdf`;
}

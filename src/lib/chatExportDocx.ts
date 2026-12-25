import {
  buildExportFilename,
  formatExportDateTime,
  formatMessageTimestamp,
  parseInlineRuns,
  parseMarkdownBlocks,
  resolveModeLabel,
  type ChatExportPayload,
} from "./chatExportParse";

// Render a tiny crisp PNG of our inline banana doodle SVG for Word's header
async function renderBananaBadgePng(): Promise<Uint8Array | null> {
  try {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 40 40">
      <rect x="2" y="2" width="36" height="36" rx="8" fill="#F5CE42" stroke="#242321" stroke-width="2.5"/>
      <path d="M11 27C18 29 27 23 29 11C28 19 21 26 11 27Z" fill="#FFFBF2" stroke="#242321" stroke-width="2" stroke-linejoin="round"/>
      <path d="M29 11L31.5 8.5" stroke="#242321" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="17.5" cy="19" r="1.4" fill="#242321"/>
      <circle cx="22.5" cy="16.5" r="1.4" fill="#242321"/>
    </svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.width = 96;
      img.height = 96;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("SVG render failed"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, 96, 96);
      const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!pngBlob) return null;
      return new Uint8Array(await pngBlob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export async function exportChatAsDocx(payload: ChatExportPayload): Promise<string> {
  if (!payload.messages.length) {
    throw new Error("There are no messages to export yet.");
  }

  // Lazy-load docx so initial bundle stays lean
  const [docx, bananaPng] = await Promise.all([import("docx"), renderBananaBadgePng()]);
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    ImageRun,
    Packer,
    PageNumber,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const COLORS = {
    cream: "FFFBF2",
    card: "F4EBDD",
    yellow: "F5CE42",
    botBg: "FFF3B0",
    charcoal: "242321",
    codeHead: "33302C",
    brown: "856B4F",
  };

  const FONT_BODY = "Calibri";
  const FONT_MONO = "Consolas";

  const borderCharcoal = (size = 8) => ({
    style: BorderStyle.SINGLE,
    size,
    color: COLORS.charcoal,
  });
  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };

  const makeInlineTextRuns = (text: string, baseSize = 20, color = COLORS.charcoal) => {
    const runs = parseInlineRuns(text);
    if (runs.length === 0) {
      return [new TextRun({ text: "", font: FONT_BODY, size: baseSize, color })];
    }
    return runs.map((run) => {
      if (run.kind === "code") {
        return new TextRun({
          text: run.text,
          font: FONT_MONO,
          size: Math.max(17, baseSize - 2),
          color: COLORS.charcoal,
          shading: { type: ShadingType.CLEAR, color: "auto", fill: "E6DEC8" },
        });
      }
      return new TextRun({
        text: run.text,
        font: FONT_BODY,
        size: baseSize,
        color,
        bold: run.kind === "bold" || run.kind === "bolditalic",
        italics: run.kind === "italic" || run.kind === "bolditalic",
      });
    });
  };

  const now = new Date();
  const filename = buildExportFilename(payload.title, "docx", now);
  const modeLabel = resolveModeLabel(payload.messages, payload.activeMode);
  const flavourText = [payload.activeFlavourName, modeLabel].filter(Boolean).join(" · ") || "Default";
  const msgCount = payload.messages.length;

  // Header Banner Table
  const brandRuns: Array<InstanceType<typeof TextRun> | InstanceType<typeof ImageRun>> = [];
  if (bananaPng) {
    brandRuns.push(
      new ImageRun({
        data: bananaPng,
        type: "png",
        transformation: { width: 32, height: 32 },
      })
    );
    brandRuns.push(new TextRun({ text: "  ", font: FONT_BODY, size: 20 }));
  }
  brandRuns.push(
    new TextRun({
      text: "BananaBot 1.7",
      font: FONT_BODY,
      size: 38,
      bold: true,
      color: COLORS.charcoal,
    })
  );

  const bannerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      // Yellow top accent strip
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.yellow },
            borders: {
              top: borderCharcoal(12),
              left: borderCharcoal(12),
              right: borderCharcoal(12),
              bottom: borderCharcoal(8),
            },
            margins: { top: 40, bottom: 40, left: 160, right: 160 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: "CHAT TRANSCRIPT  ·  BANANABOT ZINE EDITION",
                    font: FONT_MONO,
                    size: 14,
                    bold: true,
                    color: COLORS.charcoal,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      // Title & Tagline
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.cream },
            borders: {
              top: noBorder,
              left: borderCharcoal(12),
              right: borderCharcoal(12),
              bottom: borderCharcoal(6),
            },
            margins: { top: 140, bottom: 120, left: 180, right: 180 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: brandRuns,
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: "Jai baba Dhyey ki! — Exported from BananaBot",
                    font: FONT_MONO,
                    size: 16,
                    color: COLORS.brown,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      // Metadata Row 1
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 55, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.card },
            borders: {
              top: noBorder,
              left: borderCharcoal(12),
              right: noBorder,
              bottom: noBorder,
            },
            margins: { top: 90, bottom: 40, left: 180, right: 100 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: "TITLE: ", font: FONT_MONO, size: 15, bold: true, color: COLORS.brown }),
                  new TextRun({ text: payload.title || "Untitled Chat", font: FONT_BODY, size: 18, bold: true, color: COLORS.charcoal }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 45, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.card },
            borders: {
              top: noBorder,
              left: noBorder,
              right: borderCharcoal(12),
              bottom: noBorder,
            },
            margins: { top: 90, bottom: 40, left: 100, right: 180 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: "EXPORTED: ", font: FONT_MONO, size: 15, bold: true, color: COLORS.brown }),
                  new TextRun({ text: formatExportDateTime(now), font: FONT_BODY, size: 17, bold: true, color: COLORS.charcoal }),
                ],
              }),
            ],
          }),
        ],
      }),
      // Metadata Row 2
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 55, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.card },
            borders: {
              top: noBorder,
              left: borderCharcoal(12),
              right: noBorder,
              bottom: borderCharcoal(12),
            },
            margins: { top: 20, bottom: 90, left: 180, right: 100 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: "MESSAGES: ", font: FONT_MONO, size: 15, bold: true, color: COLORS.brown }),
                  new TextRun({ text: String(msgCount), font: FONT_BODY, size: 18, bold: true, color: COLORS.charcoal }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 45, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.card },
            borders: {
              top: noBorder,
              left: noBorder,
              right: borderCharcoal(12),
              bottom: borderCharcoal(12),
            },
            margins: { top: 20, bottom: 90, left: 100, right: 180 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: "FLAVOUR / MODE: ", font: FONT_MONO, size: 15, bold: true, color: COLORS.brown }),
                  new TextRun({ text: flavourText, font: FONT_BODY, size: 17, bold: true, color: COLORS.charcoal }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    bannerTable,
    new Paragraph({ spacing: { before: 160, after: 80 }, children: [] }),
  ];

  // Directional Chat Bubbles
  for (const msg of payload.messages) {
    const isUser = msg.role === "user";
    const author = isUser ? "YOU" : "BANANABOT";
    const timeText = formatMessageTimestamp(msg.at);
    const blocks = parseMarkdownBlocks(msg.content);

    const bubbleChildren: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
      new Paragraph({
        spacing: { before: 0, after: 70 },
        border: {
          bottom: { style: BorderStyle.DASHED, size: 4, color: "A89882", space: 3 },
        },
        keepNext: true,
        children: [
          new TextRun({
            text: isUser ? `${author}  ▸` : `◂  ${author}`,
            font: FONT_BODY,
            size: 17,
            bold: true,
            color: COLORS.charcoal,
          }),
          ...(timeText
            ? [
                new TextRun({
                  text: `    ${timeText}`,
                  font: FONT_MONO,
                  size: 15,
                  color: COLORS.brown,
                }),
              ]
            : []),
        ],
      }),
    ];

    if (blocks.length === 0) {
      bubbleChildren.push(
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: "(empty message)", italics: true, font: FONT_BODY, size: 19, color: COLORS.brown })],
        })
      );
    }

    for (const block of blocks) {
      if (block.kind === "heading") {
        bubbleChildren.push(
          new Paragraph({
            spacing: { before: 80, after: 40 },
            keepNext: true,
            children: makeInlineTextRuns(block.text, block.level === 1 ? 24 : block.level === 2 ? 22 : 20),
          })
        );
      } else if (block.kind === "paragraph") {
        const lines = block.text.split("\n");
        lines.forEach((line, idx) => {
          bubbleChildren.push(
            new Paragraph({
              spacing: { before: 0, after: idx === lines.length - 1 ? 60 : 20 },
              children: makeInlineTextRuns(line, 19),
            })
          );
        });
      } else if (block.kind === "bullet") {
        for (const item of block.items) {
          bubbleChildren.push(
            new Paragraph({
              spacing: { before: 0, after: 35 },
              indent: { left: 260, hanging: 140 },
              children: [
                new TextRun({ text: "•  ", font: FONT_BODY, size: 19, bold: true, color: COLORS.charcoal }),
                ...makeInlineTextRuns(item, 19),
              ],
            })
          );
        }
      } else if (block.kind === "ordered") {
        block.items.forEach((item, idx) => {
          bubbleChildren.push(
            new Paragraph({
              spacing: { before: 0, after: 35 },
              indent: { left: 290, hanging: 170 },
              children: [
                new TextRun({ text: `${idx + 1}. `, font: FONT_BODY, size: 19, bold: true, color: COLORS.charcoal }),
                ...makeInlineTextRuns(item, 19),
              ],
            })
          );
        });
      } else if (block.kind === "hr") {
        bubbleChildren.push(
          new Paragraph({
            spacing: { before: 60, after: 60 },
            border: { bottom: { style: BorderStyle.DASHED, size: 4, color: "A89882", space: 1 } },
            children: [],
          })
        );
      } else if (block.kind === "code") {
        const codeLines = block.code.split("\n");
        const codeRows: Array<InstanceType<typeof TableRow>> = [];
        if (block.language) {
          codeRows.push(
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.codeHead },
                  borders: {
                    top: borderCharcoal(6),
                    left: borderCharcoal(6),
                    right: borderCharcoal(6),
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: "5A5238" },
                  },
                  margins: { top: 40, bottom: 40, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: block.language.toUpperCase(),
                          font: FONT_MONO,
                          size: 14,
                          bold: true,
                          color: COLORS.yellow,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
        }
        codeRows.push(
          new TableRow({
            cantSplit: codeLines.length <= 28,
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, color: "auto", fill: COLORS.charcoal },
                borders: {
                  top: block.language ? noBorder : borderCharcoal(6),
                  left: borderCharcoal(6),
                  right: borderCharcoal(6),
                  bottom: borderCharcoal(6),
                },
                margins: { top: 80, bottom: 80, left: 120, right: 120 },
                children: codeLines.map(
                  (cl, idx) =>
                    new Paragraph({
                      spacing: { before: 0, after: idx === codeLines.length - 1 ? 0 : 12 },
                      children: [
                        new TextRun({
                          text: cl || " ",
                          font: FONT_MONO,
                          size: 16,
                          color: COLORS.cream,
                        }),
                      ],
                    })
                ),
              }),
            ],
          })
        );
        bubbleChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: codeRows,
          })
        );
        bubbleChildren.push(new Paragraph({ spacing: { before: 0, after: 40 }, children: [] }));
      }
    }

    const isLong = msg.content.length > 900 || blocks.some((b) => b.kind === "code" && b.code.length > 450);

    const bubbleCell = new TableCell({
      width: { size: 80, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: isUser ? COLORS.card : COLORS.botBg },
      borders: isUser
        ? {
            top: borderCharcoal(10),
            left: borderCharcoal(10),
            bottom: borderCharcoal(10),
            right: { style: BorderStyle.SINGLE, size: 28, color: COLORS.brown },
          }
        : {
            top: borderCharcoal(10),
            left: { style: BorderStyle.SINGLE, size: 28, color: COLORS.yellow },
            bottom: borderCharcoal(10),
            right: borderCharcoal(10),
          },
      margins: { top: 110, bottom: 110, left: 160, right: 160 },
      children: bubbleChildren,
    });

    const spacerCell = new TableCell({
      width: { size: 20, type: WidthType.PERCENTAGE },
      borders: { top: noBorder, left: noBorder, bottom: noBorder, right: noBorder },
      children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
    });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: !isLong,
            children: isUser ? [spacerCell, bubbleCell] : [bubbleCell, spacerCell],
          }),
        ],
      })
    );

    // Gap between bubbles
    children.push(new Paragraph({ spacing: { before: 0, after: 110 }, children: [] }));
  }

  // End note
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 0 },
      border: { top: { style: BorderStyle.DASHED, size: 4, color: COLORS.brown, space: 6 } },
      children: [
        new TextRun({
          text: `BananaBot 1.7 · End of transcript (${msgCount} message${msgCount === 1 ? "" : "s"})`,
          font: FONT_MONO,
          size: 15,
          color: COLORS.brown,
        }),
      ],
    })
  );

  const doc = new Document({
    title: payload.title || "BananaBot Chat",
    creator: "BananaBot 1.7",
    description: "Exported BananaBot 1.7 chat transcript",
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 840,
              left: 720,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: "D4C7B2", space: 4 },
                },
                children: [
                  new TextRun({
                    text: "BananaBot 1.7 · Page ",
                    font: FONT_MONO,
                    size: 16,
                    color: COLORS.brown,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT_MONO,
                    size: 16,
                    color: COLORS.brown,
                  }),
                  new TextRun({
                    text: " of ",
                    font: FONT_MONO,
                    size: 16,
                    color: COLORS.brown,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT_MONO,
                    size: 16,
                    color: COLORS.brown,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}

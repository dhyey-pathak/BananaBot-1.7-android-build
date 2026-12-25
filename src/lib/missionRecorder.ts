export type MissionBeatId =
  | "start"
  | "warning1"
  | "warning2"
  | "first_playing"
  | "first_explosion"
  | "nuke_button"
  | "nuke_flashbang"
  | "china_ringing"
  | "china_dexter"
  | "china_explosion"
  | "baddie_unlocked";

export interface MissionLogEntry {
  id: MissionBeatId;
  label: string;
  atMs: number;
}

export interface MissionResult {
  kind: "video" | "image";
  blob: Blob;
  url: string;
  mimeType: string;
  filename: string;
  durationMs: number;
  log: MissionLogEntry[];
  fallbackReason?: string;
}

export interface MissionAssets {
  avatarImg: HTMLImageElement | null;
  stickerImg: HTMLImageElement | null;
}

const CANVAS_W = 720;
const CANVAS_H = 900;
const PNG_W = 1080;
const PNG_H = 1350;

export const MISSION_SHARE_TEXT =
  "I ignored every warning, survived the flashbang, called China, and unlocked the Baddie Bad Boy badge on BananaBot 1.7.";

function formatElapsed(ms: number): string {
  const secs = Math.max(0, ms / 1000);
  if (secs < 60) return `${secs.toFixed(1)}s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function getSupportedVideoMimeType(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return null;
  }
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const mime of candidates) {
    try {
      if (typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // ignore unsupported probe error
    }
  }
  return null;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function loadMissionAssets(
  avatarSrc: string,
  stickerSrc: string
): Promise<MissionAssets> {
  const [avatarImg, stickerImg] = await Promise.all([
    loadImageSafe(avatarSrc),
    loadImageSafe(stickerSrc),
  ]);
  return { avatarImg, stickerImg };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = "center"
) {
  ctx.textAlign = align;
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  borderColor: string,
  fallbackText: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#242321";
  ctx.fill();
  ctx.clip();
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max((radius * 2) / img.naturalWidth, (radius * 2) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = "#F5CE42";
    ctx.font = `900 ${Math.round(radius * 0.7)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fallbackText, cx, cy);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

function drawDebrisBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  accent: string,
  assets: MissionAssets
) {
  const count = 14;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.2;
    const dist = 40 + t * (260 + (i % 3) * 70);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    const rot = t * (i % 2 === 0 ? 5.2 : -4.4) + i;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.65) / 0.35);
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (i % 4 === 0 && assets.stickerImg) {
      ctx.drawImage(assets.stickerImg, -26, -26, 52, 52);
    } else {
      ctx.fillStyle = i % 3 === 0 ? "#F5CE42" : i % 3 === 1 ? accent : "#FFFBF2";
      ctx.strokeStyle = "#242321";
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, -18, -10, 36, 20, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawZineReplayFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  beat: MissionBeatId,
  elapsedMs: number,
  beatElapsedMs: number,
  log: MissionLogEntry[],
  assets: MissionAssets,
  reduced: boolean
) {
  const isDark =
    beat === "first_playing" ||
    beat === "first_explosion" ||
    beat === "nuke_flashbang" ||
    beat === "china_dexter" ||
    beat === "china_explosion";

  const vibX =
    !reduced && beat === "china_ringing" ? Math.sin(beatElapsedMs / 32) * 7 : 0;
  const shakeX =
    !reduced && (beat === "first_explosion" || beat === "china_explosion") && beatElapsedMs < 950
      ? Math.sin(beatElapsedMs / 24) * 10
      : 0;
  const shakeY =
    !reduced && (beat === "first_explosion" || beat === "china_explosion") && beatElapsedMs < 950
      ? Math.cos(beatElapsedMs / 29) * 8
      : 0;

  ctx.save();
  ctx.fillStyle = isDark ? "#242321" : "#FFFBF2";
  ctx.fillRect(0, 0, w, h);

  // Subtle cream grid texture
  ctx.strokeStyle = isDark ? "rgba(245,206,66,0.08)" : "rgba(36,35,33,0.06)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  ctx.translate(shakeX, shakeY);

  // Top zine masthead
  ctx.fillStyle = "#242321";
  ctx.fillRect(36, 36, w - 72, 62);
  ctx.strokeStyle = "#F5CE42";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, w - 72, 62);

  ctx.fillStyle = "#F5CE42";
  ctx.font = "900 22px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("BANANABOT 1.7 · MISSION REPLAY", 58, 67);

  ctx.fillStyle = "#FFFBF2";
  ctx.textAlign = "right";
  ctx.font = "800 20px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(formatElapsed(elapsedMs), w - 58, 67);

  // Main zine card
  const cardX = 48 + vibX;
  const cardY = 128;
  const cardW = w - 96;
  const cardH = 560;

  ctx.fillStyle = beat === "baddie_unlocked" || beat === "nuke_button" ? "#F5CE42" : "#242321";
  drawRoundedRect(ctx, cardX + 10, cardY + 10, cardW, cardH, 16);
  ctx.fill();

  ctx.fillStyle =
    beat === "warning1"
      ? "#FFF3B0"
      : beat === "warning2"
      ? "#FCE8E3"
      : beat === "nuke_button" || beat === "baddie_unlocked"
      ? "#F5CE42"
      : isDark
      ? "#33302c"
      : "#F4EBDD";
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = isDark ? "#F5CE42" : "#242321";
  ctx.stroke();

  const cx = cardX + cardW / 2;

  if (beat === "start") {
    ctx.fillStyle = "#856B4F";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("STAGE 1 · FORBIDDEN EXHIBIT", cx, cardY + 100);
    ctx.fillStyle = "#242321";
    ctx.font = "900 44px Georgia, serif";
    drawWrappedText(ctx, "Do Not Click This Button", cx, cardY + 170, cardW - 80, 52);
    drawRoundedRect(ctx, cx - 210, cardY + 300, 420, 118, 14);
    ctx.fillStyle = "#C84B2A";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#242321";
    ctx.stroke();
    ctx.fillStyle = "#FFFBF2";
    ctx.font = "900 32px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DO NOT CLICK THIS", cx, cardY + 370);
  } else if (beat === "warning1") {
    if (assets.stickerImg) ctx.drawImage(assets.stickerImg, cx - 54, cardY + 60, 108, 108);
    ctx.fillStyle = "#856B4F";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("WARNING 1 OF 2 · IGNORED", cx, cardY + 210);
    ctx.fillStyle = "#242321";
    ctx.font = "900 36px Georgia, serif";
    drawWrappedText(ctx, "Hold on—why are you touching buttons that say DO NOT CLICK?", cx, cardY + 290, cardW - 90, 46);
  } else if (beat === "warning2") {
    if (assets.stickerImg) ctx.drawImage(assets.stickerImg, cx - 56, cardY + 56, 112, 112);
    ctx.fillStyle = "#C84B2A";
    ctx.font = "900 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("FINAL WARNING · IGNORED", cx, cardY + 210);
    ctx.fillStyle = "#7A271A";
    ctx.font = "900 38px Georgia, serif";
    drawWrappedText(ctx, "Next click is on your head bro!", cx, cardY + 300, cardW - 90, 48);
  } else if (beat === "first_playing") {
    if (assets.stickerImg) ctx.drawImage(assets.stickerImg, cx - 56, cardY + 86, 112, 112);
    ctx.fillStyle = "#F5CE42";
    ctx.font = "900 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("AUDIO PLAYING...", cx, cardY + 250);
    ctx.fillStyle = "#FFFBF2";
    ctx.font = "900 34px Georgia, serif";
    drawWrappedText(ctx, "Brace yourself for impact!", cx, cardY + 320, cardW - 90, 44);
  } else if (beat === "first_explosion" || beat === "china_explosion") {
    const t = Math.min(1, beatElapsedMs / 1600);
    if (!reduced) {
      drawDebrisBurst(ctx, cx, cardY + cardH / 2, t, "#C84B2A", assets);
    }
    ctx.save();
    ctx.translate(cx, cardY + cardH / 2);
    ctx.rotate(reduced ? 0 : -0.06);
    drawRoundedRect(ctx, -210, -68, 420, 136, 14);
    ctx.fillStyle = "#F5CE42";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#242321";
    ctx.stroke();
    ctx.fillStyle = "#242321";
    ctx.font = "900 50px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(beat === "china_explosion" ? "BADDIE BOOM!" : "KABOOM!", 0, 2);
    ctx.restore();
  } else if (beat === "nuke_button") {
    if (assets.stickerImg) ctx.drawImage(assets.stickerImg, cx - 52, cardY + 60, 104, 104);
    ctx.fillStyle = "#242321";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("STAGE 2 · UNLOCKED", cx, cardY + 208);
    ctx.font = "900 42px Georgia, serif";
    ctx.fillText("The Nuke Button", cx, cardY + 275);
    drawRoundedRect(ctx, cx - 200, cardY + 340, 400, 104, 14);
    ctx.fillStyle = "#242321";
    ctx.fill();
    ctx.fillStyle = "#F5CE42";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("NUKE + FLASHBANG", cx, cardY + 402);
  } else if (beat === "nuke_flashbang") {
    ctx.fillStyle = "#F5CE42";
    ctx.font = "900 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("FLASHBANG ACTIVE", cx, cardY + 180);
    ctx.fillStyle = "#FFFBF2";
    ctx.font = "900 54px Georgia, serif";
    ctx.fillText("GAH DAYUM!!", cx, cardY + 270);
    if (assets.stickerImg) ctx.drawImage(assets.stickerImg, cx - 56, cardY + 320, 112, 112);
    const fade = Math.max(0, 1 - beatElapsedMs / 3200);
    ctx.save();
    ctx.fillStyle = reduced ? "#FFF3B0" : "#FFFFFF";
    ctx.globalAlpha = reduced ? fade * 0.35 : fade * 0.78;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (beat === "china_ringing" || beat === "china_dexter") {
    ctx.fillStyle = beat === "china_ringing" ? "#856B4F" : "#F5CE42";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      beat === "china_ringing" ? "CALLING CHINA..." : "LINE CONNECTED...",
      cx,
      cardY + 78
    );
    ctx.fillStyle = beat === "china_ringing" ? "#242321" : "#FFFBF2";
    ctx.font = "900 36px Georgia, serif";
    ctx.fillText(
      beat === "china_ringing" ? "YOUR PHONE LINGING" : "HOLD ON... DEXTER?!",
      cx,
      cardY + 132
    );
    drawCircularImage(
      ctx,
      assets.avatarImg,
      cx,
      cardY + 315,
      115,
      beat === "china_ringing" ? "#242321" : "#F5CE42",
      "?"
    );
    if (assets.stickerImg) {
      ctx.drawImage(assets.stickerImg, cx + 68, cardY + 360, 82, 82);
    }
    ctx.fillStyle = beat === "china_ringing" ? "#554635" : "#FFF3B0";
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillText(
      beat === "china_ringing" ? "Big boy pick up your phone!" : "Hello Dexter Morgan...",
      cx,
      cardY + 495
    );
  } else if (beat === "baddie_unlocked") {
    drawCircularImage(ctx, assets.avatarImg, cx - 72, cardY + 150, 62, "#242321", "😈");
    if (assets.stickerImg) {
      ctx.drawImage(assets.stickerImg, cx + 10, cardY + 86, 124, 124);
    }
    drawRoundedRect(ctx, cx - 190, cardY + 255, 380, 64, 10);
    ctx.fillStyle = "#242321";
    ctx.fill();
    ctx.fillStyle = "#F5CE42";
    ctx.font = "900 26px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("😈 BADDIE BAD BOY", cx, cardY + 296);

    ctx.fillStyle = "#242321";
    ctx.font = "900 40px Georgia, serif";
    drawWrappedText(ctx, "Mission Complete!", cx, cardY + 390, cardW - 80, 48);
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillStyle = "#3f321e";
    drawWrappedText(ctx, "Survived every warning, the nuke flashbang, and the China call.", cx, cardY + 455, cardW - 96, 30);
  }

  // Bottom Mission Timeline strip
  ctx.fillStyle = isDark ? "#1a1816" : "#F4EBDD";
  drawRoundedRect(ctx, 48, 720, w - 96, 134, 12);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isDark ? "#F5CE42" : "#242321";
  ctx.stroke();

  ctx.fillStyle = isDark ? "#F5CE42" : "#856B4F";
  ctx.font = "900 16px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`MISSION LOG · ${log.length} STEP${log.length === 1 ? "" : "S"} RECORDED`, 72, 752);

  const tail = log.slice(-3);
  ctx.font = "700 17px ui-monospace, monospace";
  ctx.fillStyle = isDark ? "#FFFBF2" : "#242321";
  tail.forEach((entry, idx) => {
    ctx.fillText(`✓ +${formatElapsed(entry.atMs)}  ${entry.label}`, 72, 786 + idx * 24);
  });

  ctx.restore();
}

export async function generateMissionRecapPng(
  log: MissionLogEntry[],
  durationMs: number,
  assets: MissionAssets,
  fallbackReason?: string
): Promise<MissionResult> {
  const canvas = document.createElement("canvas");
  canvas.width = PNG_W;
  canvas.height = PNG_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  // Cream zine canvas
  ctx.fillStyle = "#FFFBF2";
  ctx.fillRect(0, 0, PNG_W, PNG_H);

  // Outer charcoal frame
  ctx.fillStyle = "#242321";
  drawRoundedRect(ctx, 52, 52, PNG_W - 92, PNG_H - 96, 24);
  ctx.fill();
  ctx.fillStyle = "#F4EBDD";
  drawRoundedRect(ctx, 40, 40, PNG_W - 92, PNG_H - 96, 24);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#242321";
  ctx.stroke();

  const cardCenter = 40 + (PNG_W - 92) / 2;

  // Header band
  ctx.fillStyle = "#242321";
  ctx.fillRect(40, 40, PNG_W - 92, 110);
  ctx.fillStyle = "#F5CE42";
  ctx.font = "900 32px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("BANANABOT 1.7 · MISSION RECAP", 80, 96);
  ctx.fillStyle = "#FFFBF2";
  ctx.textAlign = "right";
  ctx.fillText(formatElapsed(durationMs), PNG_W - 92, 96);

  // Avatar & sticker hero
  drawCircularImage(ctx, assets.avatarImg, cardCenter - 110, 290, 92, "#242321", "😈");
  if (assets.stickerImg) {
    ctx.drawImage(assets.stickerImg, cardCenter + 18, 200, 180, 180);
  }

  // Badge stamp
  drawRoundedRect(ctx, cardCenter - 280, 420, 560, 88, 14);
  ctx.fillStyle = "#F5CE42";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#242321";
  ctx.stroke();
  ctx.fillStyle = "#242321";
  ctx.font = "900 40px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText("😈 BADDIE BAD BOY", cardCenter, 466);

  ctx.font = "900 50px Georgia, serif";
  ctx.fillStyle = "#242321";
  drawWrappedText(ctx, "I Survived Every Warning.", cardCenter, 575, PNG_W - 180, 60);

  // Timeline card
  ctx.fillStyle = "#FFFBF2";
  drawRoundedRect(ctx, 88, 640, PNG_W - 188, 510, 16);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#242321";
  ctx.stroke();

  ctx.fillStyle = "#856B4F";
  ctx.font = "900 24px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`TIMELINE LOG (${log.length} MILESTONES)`, 124, 692);

  const visible = log.slice(0, 10);
  ctx.font = "700 25px ui-monospace, monospace";
  visible.forEach((entry, idx) => {
    const ry = 742 + idx * 38;
    ctx.fillStyle = "#C84B2A";
    ctx.fillText(`+${formatElapsed(entry.atMs).padEnd(6, " ")}`, 124, ry);
    ctx.fillStyle = "#242321";
    ctx.fillText(entry.label, 254, ry);
  });

  // Footer
  ctx.fillStyle = "#554635";
  ctx.font = "700 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("bananabot 1.7 · #/do-not-click · go traumatize your group chat", cardCenter, 1215);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("PNG export failed"))),
      "image/png"
    );
  });
  const url = URL.createObjectURL(blob);
  return {
    kind: "image",
    blob,
    url,
    mimeType: "image/png",
    filename: "bananabot-baddie-mission.png",
    durationMs,
    log,
    fallbackReason,
  };
}

export class MissionCanvasRecorder {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private timerId: number | null = null;
  private startedAt = 0;
  private beatStartedAt = 0;
  private currentBeat: MissionBeatId = "start";
  private log: MissionLogEntry[] = [];
  private assets: MissionAssets;
  private reduced: boolean;
  private active = false;
  private mimeType: string | null = null;

  constructor(assets: MissionAssets, reduced: boolean) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;
    this.assets = assets;
    this.reduced = reduced;
  }

  public isRecordingVideo(): boolean {
    return this.active && this.recorder !== null;
  }

  public setAssets(assets: MissionAssets) {
    this.assets = assets;
  }

  public start(initialBeat: MissionBeatId, initialLog: MissionLogEntry[]): boolean {
    this.cancel();
    this.startedAt = performance.now();
    this.beatStartedAt = this.startedAt;
    this.currentBeat = initialBeat;
    this.log = [...initialLog];
    this.chunks = [];

    const mime = getSupportedVideoMimeType();
    if (
      !mime ||
      typeof this.canvas.captureStream !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      return false;
    }

    try {
      this.stream = this.canvas.captureStream(30);
      this.recorder = new MediaRecorder(this.stream, {
        mimeType: mime,
        videoBitsPerSecond: 1_800_000,
      });
      this.mimeType = mime;
      this.recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
      };
      this.drawNow();
      this.recorder.start(250);
      this.active = true;
      this.timerId = window.setInterval(() => this.drawNow(), 34);
      return true;
    } catch {
      this.cancel();
      return false;
    }
  }

  public updateBeat(beat: MissionBeatId, log: MissionLogEntry[]) {
    if (beat !== this.currentBeat) {
      this.currentBeat = beat;
      this.beatStartedAt = performance.now();
    }
    this.log = [...log];
    if (this.active) this.drawNow();
  }

  private drawNow() {
    const now = performance.now();
    drawZineReplayFrame(
      this.ctx,
      CANVAS_W,
      CANVAS_H,
      this.currentBeat,
      now - this.startedAt,
      now - this.beatStartedAt,
      this.log,
      this.assets,
      this.reduced
    );
  }

  public async finish(finalLog: MissionLogEntry[], totalDurationMs: number): Promise<MissionResult> {
    this.log = [...finalLog];
    this.currentBeat = "baddie_unlocked";
    this.beatStartedAt = performance.now();

    if (!this.active || !this.recorder) {
      this.cancel();
      return generateMissionRecapPng(
        finalLog,
        totalDurationMs,
        this.assets,
        "Video recorder unavailable on this browser — generated a high-res PNG recap card instead!"
      );
    }

    // Hold the final Baddie Bad Boy frame briefly inside the clip
    this.drawNow();
    await new Promise((r) => window.setTimeout(r, 950));
    this.drawNow();

    const rec = this.recorder;
    const chunks = this.chunks;
    const mime = this.mimeType || "video/webm";

    this.stopTimer();
    this.active = false;

    const blob = await new Promise<Blob | null>((resolve) => {
      const safety = window.setTimeout(() => resolve(null), 2000);
      rec.onstop = () => {
        window.clearTimeout(safety);
        if (chunks.length === 0) {
          resolve(null);
          return;
        }
        resolve(new Blob(chunks, { type: mime }));
      };
      try {
        if (rec.state !== "inactive") rec.stop();
        else {
          window.clearTimeout(safety);
          resolve(chunks.length ? new Blob(chunks, { type: mime }) : null);
        }
      } catch {
        window.clearTimeout(safety);
        resolve(null);
      }
    });

    this.releaseStream();
    this.recorder = null;
    this.chunks = [];

    if (!blob || blob.size === 0) {
      return generateMissionRecapPng(
        finalLog,
        totalDurationMs,
        this.assets,
        "Could not finalize video clip — generated a high-res PNG recap card instead!"
      );
    }

    const url = URL.createObjectURL(blob);
    return {
      kind: "video",
      blob,
      url,
      mimeType: mime,
      filename: "bananabot-baddie-mission.webm",
      durationMs: totalDurationMs,
      log: finalLog,
    };
  }

  private stopTimer() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private releaseStream() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.stream = null;
    }
  }

  public cancel() {
    this.stopTimer();
    this.active = false;
    if (this.recorder) {
      try {
        this.recorder.ondataavailable = null;
        this.recorder.onstop = null;
        if (this.recorder.state !== "inactive") this.recorder.stop();
      } catch {
        // ignore
      }
      this.recorder = null;
    }
    this.releaseStream();
    this.chunks = [];
  }
}

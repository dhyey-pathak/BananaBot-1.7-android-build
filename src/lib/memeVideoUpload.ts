import type { SnideoMimeType } from "../types";

const ALLOWED_SNIDEO_MIME_TYPES = new Set<SnideoMimeType>([
  "video/mp4",
  "video/webm",
]);

// Base64 expands bytes by ~4/3. Keeping raw <= 540 KB keeps encoded data URLs safely
// under ~725 KB (below the 750,000-char Firestore rule & 1 MB document limit for non-admins).
export const SNIDEO_MAX_RAW_BYTES = 540 * 1024; // ~540 KB raw (non-admin)
export const SNIDEO_MAX_DATA_URL_CHARS = 740_000;
export const SNIDEO_MAX_RULE_CHARS = 750_000;
export const SNIDEO_ADMIN_WARN_CHARS = 700_000;
export const SNIDEO_MAX_DURATION_SEC = 15;
export const SNIDEO_TOO_BIG_ERROR =
  "Too big files size, try something smaller bruh — keep snideos short & light!";

const SAFE_SNIDEO_DATA_URL_RE = /^data:video\/(mp4|webm);base64,[A-Za-z0-9+/=]+$/;

export function isSafeSnippetVideoDataUrl(
  value: unknown,
  expectedMime?: unknown,
  options?: { allowAdminSize?: boolean }
): value is string {
  if (typeof value !== "string") return false;
  if (value.length < 32) return false;
  if (!options?.allowAdminSize && value.length > SNIDEO_MAX_RULE_CHARS) return false;
  if (!SAFE_SNIDEO_DATA_URL_RE.test(value)) return false;
  if (expectedMime === "video/mp4") {
    return value.startsWith("data:video/mp4;base64,");
  }
  if (expectedMime === "video/webm") {
    return value.startsWith("data:video/webm;base64,");
  }
  return true;
}

export function inferSnideoMimeFromDataUrl(value: unknown): SnideoMimeType | undefined {
  if (typeof value !== "string") return undefined;
  if (value.startsWith("data:video/mp4;base64,")) return "video/mp4";
  if (value.startsWith("data:video/webm;base64,")) return "video/webm";
  return undefined;
}

export interface PreparedSnideo {
  dataUrl: string;
  mimeType: SnideoMimeType;
  bytes: number;
  durationSec?: number;
  warning?: string;
}

function buildAdminVideoWarning(encodedChars: number): string | undefined {
  if (encodedChars <= SNIDEO_ADMIN_WARN_CHARS) return undefined;
  const approxMb = (encodedChars / (1024 * 1024)).toFixed(2);
  if (encodedChars >= 1_000_000) {
    return `Admin bypass active: encoded snideo is ~${approxMb} MB (${Math.round(encodedChars / 1024)} KB chars). Firestore enforces a hard 1 MB single-document limit, so publishing this directly will likely be rejected by Firestore.`;
  }
  return `Admin bypass active: encoded snideo is ~${Math.round(encodedChars / 1024)} KB chars (above the standard 700 KB limit). It is approaching Firestore's 1 MB single-document limit.`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read that video file."));
    };
    reader.onerror = () => reject(new Error("Could not read that video file."));
    reader.readAsDataURL(file);
  });
}

function probeVideoDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;

    const finish = (val?: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(undefined), 2500);
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      finish(dur);
    };
    video.onerror = () => finish(undefined);
    video.src = objectUrl;
  });
}

/**
 * Validates and encodes an MP4/WebM video meme ("snideo") client-side.
 * Non-admins stay capped at 540 KB raw / 15s / ~740 KB encoded so documents stay safely
 * under Firestore's 1 MB limit. Verified admins (`bypassLimits: true`) bypass size and
 * duration caps and receive an informational warning when approaching/exceeding 1 MB.
 */
export async function prepareSnideoFile(
  file: File,
  options?: { bypassLimits?: boolean }
): Promise<PreparedSnideo> {
  const bypassLimits = options?.bypassLimits === true;
  const mimeType = file.type as SnideoMimeType;
  if (!ALLOWED_SNIDEO_MIME_TYPES.has(mimeType)) {
    throw new Error("Only MP4 or WebM videos are supported for snideos.");
  }
  if (file.size <= 0) {
    throw new Error("That video file appears to be empty.");
  }
  if (!bypassLimits && file.size > SNIDEO_MAX_RAW_BYTES) {
    throw new Error(SNIDEO_TOO_BIG_ERROR);
  }

  const [durationSec, dataUrl] = await Promise.all([
    probeVideoDuration(file),
    readFileAsDataUrl(file),
  ]);

  if (!bypassLimits && typeof durationSec === "number" && durationSec > SNIDEO_MAX_DURATION_SEC) {
    throw new Error(
      `Too big files size, try something smaller bruh — snideos should be ${SNIDEO_MAX_DURATION_SEC}s or shorter.`
    );
  }

  if (!bypassLimits && dataUrl.length > SNIDEO_MAX_DATA_URL_CHARS) {
    throw new Error(SNIDEO_TOO_BIG_ERROR);
  }

  if (!isSafeSnippetVideoDataUrl(dataUrl, mimeType, { allowAdminSize: bypassLimits })) {
    throw new Error(
      bypassLimits
        ? "Could not encode that video as a safe MP4 or WebM data URL."
        : SNIDEO_TOO_BIG_ERROR
    );
  }

  return {
    dataUrl,
    mimeType,
    bytes: file.size,
    durationSec,
    warning: bypassLimits ? buildAdminVideoWarning(dataUrl.length) : undefined,
  };
}

export function formatVideoSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

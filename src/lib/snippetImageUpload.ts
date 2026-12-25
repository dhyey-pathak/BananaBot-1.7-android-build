const ALLOWED_SNIPPET_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const SNIPPET_IMAGE_MAX_RAW_BYTES = 10 * 1024 * 1024; // 10 MB raw upload limit (non-admin)
export const SNIPPET_IMAGE_MAX_DATA_URL_CHARS = 700_000; // safe margin under 750 KB rule & 1 MB Firestore doc limit
export const SNIPPET_IMAGE_MAX_RULE_CHARS = 750_000;
export const SNIPPET_IMAGE_ADMIN_WARN_CHARS = 700_000;
export const SNIPPET_IMAGE_MAX_ALT_LEN = 200;
export const SNIPPET_IMAGE_TOO_BIG_ERROR = "Too big files size, try something smaller bruh";
export const FIRESTORE_DOC_LIMIT_ERROR =
  "Firestore's 1 MB single-document limit was exceeded by this post. Try a slightly smaller or more compressed file to save it directly in Firestore.";

const SAFE_SNIPPET_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeSnippetImageDataUrl(
  value: unknown,
  options?: { allowAdminSize?: boolean }
): value is string {
  if (typeof value !== "string" || value.length < 24) return false;
  if (!options?.allowAdminSize && value.length > SNIPPET_IMAGE_MAX_RULE_CHARS) {
    return false;
  }
  return SAFE_SNIPPET_DATA_URL_RE.test(value);
}

export interface CompressedSnippetImage {
  dataUrl: string;
  width: number;
  height: number;
  approxBytes: number;
  mimeType: "image/webp" | "image/jpeg" | "image/png";
  warning?: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read that image file."));
    };
    reader.onerror = () => reject(new Error("Could not read that image file."));
    reader.readAsDataURL(file);
  });
}

function buildAdminImageWarning(encodedChars: number): string | undefined {
  if (encodedChars <= SNIPPET_IMAGE_ADMIN_WARN_CHARS) return undefined;
  const approxMb = (encodedChars / (1024 * 1024)).toFixed(2);
  if (encodedChars >= 1_000_000) {
    return `Admin bypass active: encoded image is ~${approxMb} MB (${Math.round(encodedChars / 1024)} KB chars). Firestore enforces a hard 1 MB single-document limit, so publishing this directly will likely be rejected by Firestore.`;
  }
  return `Admin bypass active: encoded image is ~${Math.round(encodedChars / 1024)} KB chars (above the standard 700 KB limit). It is close to Firestore's 1 MB single-document limit.`;
}

function drawResizedToCanvas(
  img: HTMLImageElement,
  maxDim: number,
  bgFill: string
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const srcW = img.naturalWidth || maxDim;
  const srcH = img.naturalHeight || maxDim;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas image compression is unavailable in this browser.");
  }
  // Fill neutral cream backing so transparent PNGs render cleanly as WebP/JPEG
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, width, height };
}

/**
 * Compresses a user-selected JPEG/PNG/WebP image client-side via <canvas> so it fits
 * comfortably under ~700 KB as a Base64 data URL (no Firebase Storage required).
 * Rejects SVGs and non-images for everyone. Non-admins are capped at 10 MB raw and
 * ~700 KB encoded; verified admins (`bypassLimits: true`) never hit size rejection.
 */
export async function compressSnippetImageFile(
  file: File,
  options?: { bypassLimits?: boolean }
): Promise<CompressedSnippetImage> {
  const bypassLimits = options?.bypassLimits === true;
  const lowerName = (file.name || "").toLowerCase();
  if (file.type === "image/svg+xml" || lowerName.endsWith(".svg")) {
    throw new Error("SVG files are not allowed. Choose a JPEG, PNG, or WebP image.");
  }
  if (!ALLOWED_SNIPPET_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image only.");
  }
  if (file.size <= 0) {
    throw new Error("That image file appears to be empty.");
  }
  if (!bypassLimits && file.size > SNIPPET_IMAGE_MAX_RAW_BYTES) {
    throw new Error(SNIPPET_IMAGE_TOO_BIG_ERROR);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image file. Try a JPEG, PNG, or WebP."));
      el.src = objectUrl;
    });

    // Progressive resize + quality ladder keeps normal photos crisp while fitting 5–10 MB phone shots
    const attempts: Array<{ maxDim: number; qualities: number[] }> = [
      { maxDim: 1440, qualities: [0.84, 0.74, 0.62] },
      { maxDim: 1280, qualities: [0.76, 0.64, 0.52] },
      { maxDim: 1024, qualities: [0.68, 0.54, 0.42] },
      { maxDim: 820, qualities: [0.58, 0.44, 0.34] },
    ];

    const mimeOrder: Array<"image/webp" | "image/jpeg"> = ["image/webp", "image/jpeg"];

    for (const step of attempts) {
      const { canvas, width, height } = drawResizedToCanvas(img, step.maxDim, "#FFFBF2");
      for (const quality of step.qualities) {
        for (const mime of mimeOrder) {
          const dataUrl = canvas.toDataURL(mime, quality);
          if (
            dataUrl.startsWith(`data:${mime};base64,`) &&
            dataUrl.length <= SNIPPET_IMAGE_MAX_DATA_URL_CHARS &&
            isSafeSnippetImageDataUrl(dataUrl)
          ) {
            const base64Part = dataUrl.slice(dataUrl.indexOf(",") + 1);
            const approxBytes = Math.round((base64Part.length * 3) / 4);
            return {
              dataUrl,
              width,
              height,
              approxBytes,
              mimeType: mime,
            };
          }
        }
      }
    }

    if (bypassLimits) {
      // Admin bypass: fall back to the original image data URL without rejecting by size
      const rawDataUrl = await readFileAsDataUrl(file);
      if (!isSafeSnippetImageDataUrl(rawDataUrl, { allowAdminSize: true })) {
        throw new Error("Could not encode that image as a safe JPEG, PNG, or WebP data URL.");
      }
      const base64Part = rawDataUrl.slice(rawDataUrl.indexOf(",") + 1);
      const approxBytes = Math.round((base64Part.length * 3) / 4);
      const mimeType =
        file.type === "image/png" || file.type === "image/webp" || file.type === "image/jpeg"
          ? file.type
          : "image/jpeg";
      return {
        dataUrl: rawDataUrl,
        width: img.naturalWidth || 0,
        height: img.naturalHeight || 0,
        approxBytes,
        mimeType,
        warning: buildAdminImageWarning(rawDataUrl.length),
      };
    }

    throw new Error(SNIPPET_IMAGE_TOO_BIG_ERROR);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatImageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_BYTES = 2 * 1024 * 1024; // 2 MB raw input max
const MAX_DATA_URL_LENGTH = 85_000; // safe margin below Firestore rule cap (90,000)

export async function compressAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image (SVGs and GIFs are not allowed).");
  }
  if (file.size <= 0 || file.size > MAX_RAW_BYTES) {
    throw new Error("Image must be smaller than 2 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image file."));
      el.src = objectUrl;
    });

    const maxDim = 160;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas image compression is unavailable in this browser.");
    ctx.fillStyle = "#F4EBDD";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL("image/webp", 0.82);
    if (!dataUrl.startsWith("data:image/webp;base64,") || dataUrl.length > MAX_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.62);
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error("Could not compress that image small enough. Try a simpler picture.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

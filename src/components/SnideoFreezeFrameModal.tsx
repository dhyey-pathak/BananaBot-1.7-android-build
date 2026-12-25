import React, { useEffect, useRef, useState } from "react";
import { Camera, Download, X } from "lucide-react";

interface SnideoFreezeFrameModalProps {
  open: boolean;
  videoEl: HTMLVideoElement | null;
  onClose: () => void;
}

const STICKER_PRESETS = ["CERTIFIED", "COOKED", "PEAK ZINE", "NO THOUGHTS", "WAIT WHAT"];

export function SnideoFreezeFrameModal({
  open,
  videoEl,
  onClose,
}: SnideoFreezeFrameModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [caption, setCaption] = useState("WHEN THE CODE WORKS FIRST TRY");
  const [sticker, setSticker] = useState(STICKER_PRESETS[0]);
  const [captureError, setCaptureError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !videoEl || !canvasRef.current) return;
    setCaptureError(null);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const vw = videoEl.videoWidth || 640;
    const vh = videoEl.videoHeight || 360;
    const maxW = 720;
    const scale = vw > maxW ? maxW / vw : 1;
    const drawW = Math.max(240, Math.round(vw * scale));
    const drawH = Math.max(180, Math.round(vh * scale));
    const pad = 20;
    const footerH = 74;

    canvas.width = drawW + pad * 2;
    canvas.height = drawH + pad * 2 + footerH;

    // Cream Polaroid frame
    ctx.fillStyle = "#FFFBF2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#242321";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    try {
      ctx.drawImage(videoEl, pad, pad, drawW, drawH);
    } catch {
      ctx.fillStyle = "#242321";
      ctx.fillRect(pad, pad, drawW, drawH);
      setCaptureError("Could not capture frame from this video stream.");
      return;
    }

    // Tilted zine sticker stamp
    ctx.save();
    ctx.translate(pad + 94, pad + 34);
    ctx.rotate(-0.08);
    ctx.fillStyle = "#F5CE42";
    ctx.fillRect(-80, -18, 160, 36);
    ctx.strokeStyle = "#242321";
    ctx.lineWidth = 3;
    ctx.strokeRect(-80, -18, 160, 36);
    ctx.fillStyle = "#242321";
    ctx.font = "900 15px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sticker, 0, 1);
    ctx.restore();

    // Caption bar
    ctx.fillStyle = "#242321";
    ctx.font = "900 22px 'Public Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const safeCaption = caption.trim().slice(0, 48) || "BANANABOT 1.7 SNIDEO";
    ctx.fillText(safeCaption, canvas.width / 2, pad + drawH + footerH / 2 + 4);
  }, [caption, open, sticker, videoEl]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "bananabot-snideo-frame.png";
      a.click();
    } catch {
      setCaptureError("Browser blocked canvas export for this frame.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Snideo freeze-frame sticker preview"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 bb-backdrop-enter"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-md overflow-hidden bb-modal-enter max-h-[92vh] flex flex-col"
        style={{
          backgroundColor: "#FFFBF2",
          color: "#242321",
          border: "3px solid #242321",
          boxShadow: "6px 6px 0 #F5CE42",
        }}
      >
        <div
          className="px-4 py-2.5 flex items-center justify-between border-b-2 border-[#242321]"
          style={{ backgroundColor: "#F5CE42" }}
        >
          <span className="inline-flex items-center gap-1.5 font-mono-code text-xs font-black uppercase tracking-widest">
            <Camera size={15} aria-hidden="true" />
            Freeze-Frame Sticker
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close freeze-frame tool"
            className="p-1.5 rounded border-2 border-[#242321] bg-[#FFFBF2] cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <canvas
            ref={canvasRef}
            className="w-full h-auto max-h-[46vh] object-contain rounded-sm border border-[#242321]/20 mx-auto block"
          />

          {captureError && (
            <p className="text-xs font-bold text-[#B91C1C]" role="alert">
              {captureError}
            </p>
          )}

          <div className="space-y-2">
            <label htmlFor="bb-freeze-caption" className="block font-mono-code text-[10px] font-black uppercase tracking-wider text-[#856B4F]">
              Polaroid Caption
            </label>
            <input
              id="bb-freeze-caption"
              type="text"
              maxLength={48}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-3 py-2 text-sm font-bold rounded border-2 border-[#242321] bg-[#F4EBDD] text-[#242321]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STICKER_PRESETS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSticker(s)}
                className="px-2.5 py-1 rounded-sm font-mono-code text-[10px] font-black cursor-pointer border-2 border-[#242321]"
                style={{
                  backgroundColor: sticker === s ? "#F5CE42" : "#F4EBDD",
                  color: "#242321",
                }}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 rounded border-2 border-[#242321] bg-[#F4EBDD] text-xs font-extrabold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded border-2 border-[#242321] bg-[#F5CE42] text-xs font-extrabold cursor-pointer"
              style={{ boxShadow: "2px 2px 0 #242321" }}
            >
              <Download size={14} aria-hidden="true" />
              <span>Save PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

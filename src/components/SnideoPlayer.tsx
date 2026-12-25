import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Volume2,
  VolumeX,
} from "lucide-react";
import { isSafeSnippetVideoDataUrl } from "../lib/memeVideoUpload";
import { SnideoFreezeFrameModal } from "./SnideoFreezeFrameModal";
import type { SnideoMimeType } from "../types";

export interface SnideoPlayerProps {
  src: string;
  mimeType?: SnideoMimeType;
  ariaLabel?: string;
  /** CSS max-height for the video stage so portrait clips fit comfortably (e.g. "56vh" or "420px"). */
  maxHeight?: string;
  /** Optional subtle label in the top zine strip (e.g. "PREVIEW" or "@username"). */
  tagLabel?: string;
  loop?: boolean;
  /** Pause playback whenever this turns false (useful for Chill Mode slide switching/closing). */
  active?: boolean;
  compact?: boolean;
}

type OrientationLabel = "PORTRAIT" | "LANDSCAPE" | "SQUARE";
const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function SnideoPlayer({
  src,
  mimeType,
  ariaLabel = "Uploaded snideo video",
  maxHeight = "62vh",
  tagLabel,
  loop = true,
  active = true,
  compact = false,
}: SnideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastVolumeRef = useRef<number>(1);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  // Unmuted by default so audio plays normally when the user hits play
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [loopEnabled, setLoopEnabled] = useState(loop);
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const safeSrc = useMemo(
    () => (isSafeSnippetVideoDataUrl(src, mimeType, { allowAdminSize: true }) ? src : null),
    [src, mimeType]
  );

  const speed = SPEED_OPTIONS[speedIndex];

  const orientation: OrientationLabel | null = useMemo(() => {
    if (!videoDims || videoDims.w <= 0 || videoDims.h <= 0) return null;
    if (videoDims.h > videoDims.w * 1.08) return "PORTRAIT";
    if (videoDims.w > videoDims.h * 1.08) return "LANDSCAPE";
    return "SQUARE";
  }, [videoDims]);

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volumePct = isMuted ? 0 : Math.round(volume * 100);

  // Sync mute, volume, and playback speed to the underlying <video>
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = isMuted;
    el.volume = volume;
  }, [isMuted, volume, safeSrc]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed, safeSrc]);

  // Reset state & pause cleanly when source changes or player becomes inactive
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!active) {
      el.pause();
      setPlaying(false);
    }
  }, [active]);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setVideoDims(null);
    setPlaybackError(null);
    setSpeedIndex(1);
    setFreezeOpen(false);

    const videoEl = videoRef.current;
    return () => {
      // Stop audio immediately when switching slides or unmounting (e.g., exiting Chill Mode)
      if (videoEl) {
        videoEl.pause();
        videoEl.muted = true;
      }
    };
  }, [safeSrc]);

  // Auto-pause snideos when scrolled off-screen or when the tab/page goes into the background
  useEffect(() => {
    const wrapper = containerRef.current;
    const videoEl = videoRef.current;
    if (!wrapper || !videoEl || !safeSrc) return;

    const pauseIfPlaying = () => {
      if (!videoEl.paused) {
        videoEl.pause();
        setPlaying(false);
      }
    };

    const onVisibility = () => {
      if (document.hidden) pauseIfPlaying();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && !entry.isIntersecting && entry.intersectionRatio < 0.2) {
            pauseIfPlaying();
          }
        },
        { threshold: [0, 0.2] }
      );
      observer.observe(wrapper);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (observer) observer.disconnect();
    };
  }, [safeSrc]);

  // Track fullscreen transitions cleanly
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(fsEl && containerRef.current && fsEl === containerRef.current));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleTogglePlay = useCallback(async () => {
    const el = videoRef.current;
    if (!el || !safeSrc) return;
    setPlaybackError(null);
    if (el.paused || el.ended) {
      try {
        el.muted = isMuted;
        el.volume = volume;
        el.playbackRate = speed;
        await el.play();
        setPlaying(true);
      } catch {
        setPlaybackError("Tap play again or check your browser audio permissions.");
        setPlaying(false);
      }
    } else {
      el.pause();
      setPlaying(false);
    }
  }, [isMuted, safeSrc, speed, volume]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    const el = videoRef.current;
    if (!el || !Number.isFinite(nextTime)) return;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleToggleMute = () => {
    if (isMuted || volume === 0) {
      const restore = lastVolumeRef.current > 0 ? lastVolumeRef.current : 1;
      setVolume(restore);
      setIsMuted(false);
    } else {
      lastVolumeRef.current = volume;
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = Number(e.target.value);
    if (!Number.isFinite(nextVol)) return;
    const clamped = Math.min(1, Math.max(0, nextVol));
    setVolume(clamped);
    if (clamped > 0) {
      lastVolumeRef.current = clamped;
      if (isMuted) setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  };

  const handleCycleSpeed = () => {
    setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length);
  };

  const handleToggleFullscreen = async () => {
    const wrapper = containerRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!wrapper) return;
    try {
      if (document.fullscreenElement === wrapper) {
        await document.exitFullscreen();
      } else if (wrapper.requestFullscreen) {
        await wrapper.requestFullscreen();
      } else if (videoEl?.webkitEnterFullscreen) {
        videoEl.webkitEnterFullscreen();
      }
    } catch {
      // Ignore fullscreen permission rejections gracefully
    }
  };

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
    if (el.videoWidth > 0 && el.videoHeight > 0) {
      setVideoDims({ w: el.videoWidth, h: el.videoHeight });
    }
    el.muted = isMuted;
    el.volume = volume;
    el.playbackRate = speed;
  };

  if (!safeSrc) {
    return (
      <div
        className="rounded-md p-5 text-center font-mono-code text-xs"
        style={{
          backgroundColor: "#F4EBDD",
          color: "#856B4F",
          border: "2px solid #242321",
        }}
      >
        Snideo unavailable or unsupported video source.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`bb-snideo-shell relative rounded-md select-none ${isFullscreen ? "is-fullscreen" : ""}`}
      style={{
        backgroundColor: "#FFFBF2",
        color: "#242321",
        border: "2.5px solid #242321",
        boxShadow: isFullscreen ? "none" : "4px 4px 0 #242321",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Subtle tilted corner tape accent (decorative) */}
      {!isFullscreen && !compact && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 left-5 z-10 h-4 w-14 -rotate-2 rounded-[2px]"
          style={{
            backgroundColor: "rgba(245, 206, 66, 0.85)",
            border: "1.5px solid #242321",
          }}
        />
      )}

      {/* Zine Top Strip */}
      <div
        className="px-3 py-1.5 flex items-center justify-between gap-2 border-b-2 rounded-t-[4px]"
        style={{
          backgroundColor: "#F4EBDD",
          borderColor: "#242321",
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="2" y="2" width="20" height="20" rx="4" fill="#F5CE42" stroke="#242321" strokeWidth="2" />
            <path d="M7 17C11 18 16 14 17 7C16 12 12 16 7 17Z" fill="#FFFBF2" stroke="#242321" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span
            className="px-1.5 py-0.5 rounded font-mono-code text-[10px] font-black uppercase tracking-widest shrink-0"
            style={{
              backgroundColor: "#242321",
              color: "#F5CE42",
            }}
          >
            Snideo
          </span>
          {orientation && (
            <span
              className="px-1.5 py-0.5 rounded font-mono-code text-[9px] font-bold uppercase tracking-wider shrink-0"
              style={{
                backgroundColor: "#FFF3B0",
                color: "#242321",
                border: "1px solid #242321",
              }}
            >
              {orientation}
            </span>
          )}
          {tagLabel && (
            <span className="font-mono-code text-[10px] truncate" style={{ color: "#856B4F" }}>
              {tagLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 font-mono-code text-[10px] font-bold" style={{ color: "#856B4F" }}>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 1L9.8 6.2L15 8L9.8 9.8L8 15L6.2 9.8L1 8L6.2 6.2L8 1Z" fill="#F5CE42" stroke="#242321" strokeWidth="1.2" />
          </svg>
          <span className="hidden sm:inline">{mimeType === "video/webm" ? "WEBM" : "MP4"}</span>
        </div>
      </div>

      {/* Video Stage — adapts naturally to portrait / landscape / square without cropping */}
      <div
        className="bb-snideo-stage relative flex items-center justify-center w-full overflow-hidden"
        style={{
          backgroundColor: "#1D1B18",
          padding: isFullscreen ? "0" : "8px",
        }}
      >
        <div
          className="relative inline-flex items-center justify-center max-w-full cursor-pointer rounded-[3px] overflow-hidden"
          style={{
            maxHeight: isFullscreen ? "calc(100dvh - 122px)" : maxHeight,
            maxWidth: "100%",
            backgroundColor: "#11100E",
          }}
          onClick={() => void handleTogglePlay()}
          role="presentation"
        >
          <video
            ref={videoRef}
            src={safeSrc}
            playsInline
            loop={loopEnabled}
            preload="metadata"
            aria-label={ariaLabel}
            className="block w-auto h-auto max-w-full object-contain"
            style={{
              maxHeight: isFullscreen ? "calc(100dvh - 122px)" : maxHeight,
              aspectRatio: videoDims ? `${videoDims.w} / ${videoDims.h}` : undefined,
            }}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onDurationChange={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              if (!loopEnabled) setPlaying(false);
            }}
            onError={() => setPlaybackError("Could not play this video in your browser.")}
          />

          {/* Bold Zine Play Stamp Overlay when paused */}
          {!playing && !playbackError && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleTogglePlay();
              }}
              aria-label={`Play ${ariaLabel}`}
              className="bb-btn bb-yellow-hover-glow absolute inset-0 m-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center cursor-pointer transition-transform motion-safe:hover:scale-105"
              style={{
                backgroundColor: "rgba(245, 206, 66, 0.94)",
                color: "#242321",
                border: "3px solid #242321",
                boxShadow: "4px 4px 0 #242321",
              }}
            >
              <Play size={26} fill="#242321" className="ml-1" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {playbackError && (
        <p
          role="alert"
          className="px-3 py-1.5 text-[11px] font-bold border-t"
          style={{
            backgroundColor: "#FCE8E3",
            color: "#7A271A",
            borderColor: "#C14D30",
          }}
        >
          {playbackError}
        </p>
      )}

      {/* Custom Zine Control Bar */}
      <div
        className="px-3 py-2.5 space-y-2 border-t-2 rounded-b-[4px]"
        style={{
          backgroundColor: "#F4EBDD",
          borderColor: "#242321",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scrubbable Progress Track + Time Readout */}
        <div className="flex items-center gap-2.5">
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 0}
            step={0.05}
            value={duration > 0 ? Math.min(currentTime, duration) : 0}
            disabled={duration <= 0}
            onChange={handleSeek}
            aria-label="Seek video position"
            className="bb-snideo-range flex-1 min-w-0 cursor-pointer disabled:opacity-45"
            style={{
              background: `linear-gradient(to right, #F5CE42 0%, #F5CE42 ${progressPct}%, #FFFBF2 ${progressPct}%, #FFFBF2 100%)`,
            }}
          />
          <span
            className="font-mono-code text-[11px] font-bold tabular-nums shrink-0"
            style={{ color: "#242321" }}
          >
            {formatClock(currentTime)} / {formatClock(duration)}
          </span>
        </div>

        {/* Tactile Button Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={() => void handleTogglePlay()}
              aria-label={playing ? "Pause video" : "Play video"}
              className="bb-btn bb-yellow-hover-glow bb-touch-target inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor: playing ? "#242321" : "#F5CE42",
                color: playing ? "#F5CE42" : "#242321",
                border: "2px solid #242321",
                boxShadow: "2px 2px 0 #242321",
              }}
            >
              {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} fill="currentColor" aria-hidden="true" />}
              <span className="hidden sm:inline">{playing ? "Pause" : "Play"}</span>
            </button>

            {/* Mute / Unmute */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted || volume === 0 ? "Unmute video" : "Mute video"}
              aria-pressed={isMuted || volume === 0}
              className="bb-btn bb-touch-target inline-flex items-center justify-center p-2 rounded cursor-pointer"
              style={{
                backgroundColor: isMuted || volume === 0 ? "#FCE8E3" : "#FFFBF2",
                color: isMuted || volume === 0 ? "#C14D30" : "#242321",
                border: "2px solid #242321",
              }}
              title={isMuted || volume === 0 ? "Unmute" : "Mute"}
            >
              {isMuted || volume === 0 ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            </button>

            {/* Volume Slider */}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Video volume"
              className="bb-snideo-range bb-snideo-vol w-16 sm:w-20 cursor-pointer"
              style={{
                background: `linear-gradient(to right, #856B4F 0%, #856B4F ${volumePct}%, #FFFBF2 ${volumePct}%, #FFFBF2 100%)`,
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Loop Toggle */}
            <button
              type="button"
              onClick={() => setLoopEnabled((v) => !v)}
              aria-pressed={loopEnabled}
              aria-label={loopEnabled ? "Disable loop" : "Enable loop"}
              title={loopEnabled ? "Looping on" : "Looping off"}
              className="bb-btn bb-touch-target inline-flex items-center justify-center p-2 rounded cursor-pointer"
              style={{
                backgroundColor: loopEnabled ? "#F5CE42" : "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              <Repeat size={14} aria-hidden="true" />
            </button>

            {/* Playback Speed Toggle */}
            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label={`Playback speed ${speed}x. Click to change speed.`}
              className="bb-btn bb-touch-target inline-flex items-center justify-center px-2.5 py-1.5 rounded font-mono-code text-[11px] font-black cursor-pointer"
              style={{
                backgroundColor: speed !== 1 ? "#F5CE42" : "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
              }}
              title="Toggle playback speed (0.5x / 1x / 1.5x / 2x)"
            >
              {speed}x
            </button>

            {/* Freeze-Frame Sticker Capture */}
            <button
              type="button"
              onClick={() => {
                if (videoRef.current && !videoRef.current.paused) {
                  videoRef.current.pause();
                  setPlaying(false);
                }
                setFreezeOpen(true);
              }}
              aria-label="Freeze-frame sticker preview"
              title="Capture Freeze-Frame Sticker"
              className="bb-btn bb-touch-target inline-flex items-center justify-center p-2 rounded cursor-pointer"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
              }}
            >
              <Camera size={14} aria-hidden="true" />
            </button>

            {/* Fullscreen / Expand */}
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? "Exit fullscreen" : "Open fullscreen"}
              className="bb-btn bb-touch-target inline-flex items-center justify-center p-2 rounded cursor-pointer"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "2px solid #242321",
              }}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      <SnideoFreezeFrameModal
        open={freezeOpen}
        videoEl={videoRef.current}
        onClose={() => setFreezeOpen(false)}
      />
    </div>
  );
}

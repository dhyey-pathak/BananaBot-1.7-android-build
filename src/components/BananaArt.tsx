import React from "react";
import { ThinkingSticker } from "./ThinkingSticker";

interface SvgProps {
  className?: string;
  size?: number;
}

/** Crisp inked banana mark for brand lockup and chat avatar */
export function BananaMark({ className = "", size = 28 }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M45.5 11.2c2.1-.6 4.4.8 4.2 3-.8 10.6-5.2 22.8-13.9 31.3-8.5 8.3-19.1 11.2-26.2 10.1-2.2-.3-3.1-2.9-1.6-4.5 4.4-4.7 11.6-9 18.6-16.6 7-7.7 12.1-15.4 14.3-21.3.5-1.3 1.7-1.9 3-1.9l1.6-.1Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M42.3 13.5c-2.6 8.3-8.2 17.1-15.2 24.4-4.7 4.9-9.7 8.8-14.6 11.8"
        stroke="#C9A43A"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M45 10.8c1-2.8 2.4-4.6 4.3-5.2 1.8-.5 3.1.8 2.5 2.7l-1.5 4.4"
        stroke="#242321"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#856B4F"
      />
      <path
        d="M9.4 51.6c-1.4 1.3-2.5 2.6-2.9 3.9"
        stroke="#242321"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M43 18.2c-.8 2.3-1.8 4.6-3.1 6.8"
        stroke="#FFF4C2"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Hand-drawn peeled banana editorial illustration for the hero collage */
export function BananaPeeledIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ink offset shadow */}
      <ellipse cx="114" cy="192" rx="64" ry="12" fill="#242321" opacity="0.16" />
      {/* Inner fruit body */}
      <path
        d="M111 26c16 2 24 22 25 58 1 30-5 58-22 65-17-7-24-35-23-65 1-36 8-58 20-58Z"
        fill="#F8F0DC"
        stroke="#242321"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Subtle fruit ridges */}
      <path d="M107 44c-1 22-1 51 2 76" stroke="#D9CAA8" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M119 42c1 24 1 52-1 79" stroke="#D9CAA8" strokeWidth="2.5" strokeLinecap="round" />
      {/* Fruit tip */}
      <ellipse cx="111" cy="27" rx="7" ry="4" fill="#856B4F" stroke="#242321" strokeWidth="3" />
      {/* Left peel wing */}
      <path
        d="M104 97c-21-5-46 5-63 29-7 10-8 17-3 19 8 3 19-4 32-4 14 0 25 9 37 22l4-66Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M99 107c-18-1-37 9-49 26"
        stroke="#C9A43A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Right peel wing */}
      <path
        d="M119 95c22-6 49 6 65 32 6 10 5 18-1 20-9 3-20-6-34-5-13 1-24 10-36 22l6-69Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M124 107c18-1 37 10 48 28"
        stroke="#C9A43A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Center front peel tongue */}
      <path
        d="M84 103c11 4 19 20 22 44 1 11 1 20-1 28-8 5-15 8-24 9-5-15-6-33-2-51 2-12 3-22 5-30Z"
        fill="#F4D45C"
        stroke="#242321"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Front stem base */}
      <path
        d="M96 168c-2 10-3 17-1 23 11 5 24 5 35 0 2-6 1-14-1-23-10 4-22 4-33 0Z"
        fill="#C9A43A"
        stroke="#242321"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M98 189h28" stroke="#242321" strokeWidth="4" strokeLinecap="round" />
      {/* Playful hand-drawn eyes */}
      <circle cx="105" cy="68" r="3.4" fill="#242321" />
      <circle cx="119" cy="68" r="3.4" fill="#242321" />
      <path
        d="M107 79c3 4 9 4 12-1"
        stroke="#242321"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Little zine spark ticks */}
      <path d="M148 34l9-9M156 51l12-3M142 22l3-11" stroke="#242321" strokeWidth="3" strokeLinecap="round" />
      <path d="M72 34l-9-9M64 51l-12-3" stroke="#856B4F" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/** Curved hand-drawn bunch sketch for floating accents */
export function BananaSketch({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <path
        d="M84 20c8 22 4 49-16 68-19 18-42 22-56 15 17-8 31-20 42-35 12-16 20-32 23-47l7-1Z"
        fill="#F5CE42"
        stroke="#242321"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M78 27c-3 18-11 35-24 50-8 9-17 17-27 23"
        stroke="#C9A43A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M82 19c2-6 5-10 9-10 3 0 5 3 3 7l-3 7"
        fill="#856B4F"
        stroke="#242321"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 103l-5 6"
        stroke="#242321"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Highlight stroke */}
      <path
        d="M71 39c-4 10-9 20-16 29"
        stroke="#FFF6CB"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Hand-drawn scribbled arrow doodle */
export function DoodleArrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 42" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 32C22 14 48 9 84 21"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="1 0"
      />
      <path
        d="M71 10l16 11-18 8"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Hand-drawn wavy underline doodle for hero highlight */
export function DoodleUnderline({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 18"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 11.5C38 5.5 76 15.5 118 8.5C156 2.5 204 14.5 257 6.5"
        stroke="#F5CE42"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M8 14C44 9 88 16.5 130 11C171 6 210 14 252 10"
        stroke="#242321"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

/** Vintage circular sunburst / starburst doodle */
export function DoodleStar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M24 3l4.2 13.4L41 11l-8.2 11.2L45 27l-13.7 1.6L36 42l-12-7.8L12 42l4.7-13.4L3 27l12.2-4.8L7 11l12.8 5.4L24 3Z"
        fill="currentColor"
        stroke="#242321"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Charming animated banana loader shown while Bananabot thinks/streams */
export function BananaThinkingLoader({ label = "Thinking..." }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-1" role="status" aria-live="polite">
      <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
        <BananaMark size={30} className="animate-banana-load" />
      </div>
      <div className="flex flex-col">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: "var(--bb-ink)" }}>
          <span>{label}</span>
          <ThinkingSticker size={46} bob className="bb-sticker-on-dark" />
        </span>
        <span className="flex items-center gap-1 mt-1" aria-hidden="true">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--bb-accent)" }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--bb-gold)", animationDelay: "180ms" }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--bb-brown)", animationDelay: "360ms" }}
          />
        </span>
      </div>
    </div>
  );
}

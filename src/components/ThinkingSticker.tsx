import React, { useState } from "react";

export const THINKING_STICKER_SRC = "/assets/aistudio/thonk_42c9bdee.png";

interface ThinkingStickerProps {
  size?: number;
  bob?: boolean;
  tilt?: "left" | "right" | "none";
  className?: string;
  alt?: string;
}

/**
 * Reusable zine sticker-outlined Thinking Face mascot.
 * Uses the attached local sticker image directly with a crisp matching inline SVG
 * fallback if the image ever fails to load.
 */
export function ThinkingSticker({
  size = 32,
  bob = false,
  tilt = "left",
  className = "",
  alt = "",
}: ThinkingStickerProps) {
  const [failed, setFailed] = useState(false);

  const tiltClass =
    tilt === "left" ? "-rotate-6" : tilt === "right" ? "rotate-6" : "";
  const decorative = alt === "";

  if (failed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : alt}
        aria-hidden={decorative ? true : undefined}
        className={`inline-block shrink-0 select-none ${tiltClass} ${
          bob ? "bb-thinking-bob" : ""
        } ${className}`}
        style={{
          filter: "drop-shadow(0 1.5px 0 rgba(36,35,33,0.28))",
        }}
      >
        {/* Outer white die-cut sticker border */}
        <path
          d="M14 29C12 18 22 9 35 10C48 11 56 20 55 34C54 47 44 55 31 54C19 53 16 42 14 29Z"
          fill="#F5CE42"
          stroke="#FFFBF2"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M14 29C12 18 22 9 35 10C48 11 56 20 55 34C54 47 44 55 31 54C19 53 16 42 14 29Z"
          fill="#F5CE42"
          stroke="rgba(36,35,33,0.16)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Squinty left brow + eye */}
        <path
          d="M18.5 21.5L23.5 16L29.5 19.5"
          stroke="#593B00"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24.5" cy="23.5" r="2.8" fill="#593B00" />
        {/* Lower right brow + eye */}
        <path
          d="M35 24.5L47.5 21.5"
          stroke="#593B00"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <circle cx="42" cy="27" r="2.6" fill="#593B00" />
        {/* Slanted hmm mouth */}
        <path
          d="M23.5 34L48.5 41"
          stroke="#593B00"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Orange raised hand on chin */}
        <path
          d="M20 40.5L22.5 35.5C23.4 34 25.6 34.4 25.8 36.2L26 39.5L36.5 41C38.6 41.3 38.4 44.5 36.2 44.8L29.5 45.2L27.5 48.8C26.5 50.6 24 50.2 22.8 48.2L20 44Z"
          fill="#F28C00"
          stroke="#F28C00"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={THINKING_STICKER_SRC}
      alt={alt}
      aria-hidden={decorative ? true : undefined}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className={`bb-thinking-sticker inline-block shrink-0 object-contain select-none rounded-full ${tiltClass} ${
        bob ? "bb-thinking-bob" : ""
      } ${className}`}
      style={{
        width: size,
        height: size,
      }}
    />
  );
}

import React from "react";
import type { AvatarType } from "../types";

export interface BananaAvatarOption {
  id: string;
  label: string;
  bg: string;
}

export const BANANA_AVATARS: BananaAvatarOption[] = [
  { id: "classic", label: "Classic Peel", bg: "#F5CE42" },
  { id: "cool", label: "Shade Banana", bg: "#242321" },
  { id: "scholar", label: "Nerd Nana", bg: "#856B4F" },
  { id: "chef", label: "Zine Chef", bg: "#C9A43A" },
  { id: "mint", label: "Fresh Mint", bg: "#7EC495" },
  { id: "sleepy", label: "Late Night", bg: "#8CC4F0" },
];

export function BananaAvatarSvg({ id, size = 40 }: { id?: string; size?: number }) {
  const key = BANANA_AVATARS.some((a) => a.id === id) ? id! : "classic";
  const opt = BANANA_AVATARS.find((a) => a.id === key)!;
  const darkInk = "#242321";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 block"
    >
      <rect width="64" height="64" rx="12" fill={opt.bg} />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="10"
        stroke={darkInk}
        strokeWidth="2.5"
        strokeOpacity="0.85"
      />
      {/* Main banana body */}
      <path
        d="M21 15C26 26 28 37 22 49C22 50 23 51 25 50C38 46 46 33 43 17C42.5 14.5 39 14 37.5 15.5C35.5 17.5 33 22 30 22C26.5 22 24 16 22.5 14.5C21.8 13.8 20.6 14.2 21 15Z"
        fill="#F4EBDD"
        stroke={darkInk}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Stem tip */}
      <path d="M21 14L19 10" stroke="#5A452F" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M40 15L42 11" stroke="#5A452F" strokeWidth="3.5" strokeLinecap="round" />

      {/* Peel collar */}
      <path
        d="M17 44C24 41 37 42 46 48C42 52 34 55 24 54C18 53 15 49 17 44Z"
        fill="#F5CE42"
        stroke={darkInk}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Variant expression / accessory */}
      {key === "cool" && (
        <g>
          <rect x="24" y="27" width="9" height="6" rx="1.5" fill={darkInk} />
          <rect x="35" y="27" width="8" height="6" rx="1.5" fill={darkInk} />
          <path d="M33 29H35" stroke={darkInk} strokeWidth="2.2" />
          <path d="M29 38C32 40 35 40 38 38" stroke={darkInk} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {key === "scholar" && (
        <g>
          <circle cx="29" cy="30" r="4.2" stroke={darkInk} strokeWidth="2.2" fill="#FFF8E8" fillOpacity="0.55" />
          <circle cx="38.5" cy="30" r="4.2" stroke={darkInk} strokeWidth="2.2" fill="#FFF8E8" fillOpacity="0.55" />
          <path d="M33.2 30H34.3" stroke={darkInk} strokeWidth="2" />
          <circle cx="29" cy="30" r="1.4" fill={darkInk} />
          <circle cx="38.5" cy="30" r="1.4" fill={darkInk} />
          <path d="M30 38.5C32.5 40 35 40 37.5 38.5" stroke={darkInk} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {key === "chef" && (
        <g>
          <path
            d="M23 19C21 12 27 8 32 10C37 8 43 12 41 19Z"
            fill="#FFFDF7"
            stroke={darkInk}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="31" r="1.9" fill={darkInk} />
          <circle cx="38" cy="31" r="1.9" fill={darkInk} />
          <path d="M29.5 37.5C32 40.5 35.5 40.5 37.8 37.5" stroke={darkInk} strokeWidth="2.3" strokeLinecap="round" />
        </g>
      )}
      {key === "mint" && (
        <g>
          <path d="M27 30C28 28 30 28 31 30" stroke={darkInk} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M36 30C37 28 39 28 40 30" stroke={darkInk} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M29 36.5Q33.5 42 38 36.5" stroke={darkInk} strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <path d="M41 16C46 11 52 13 50 19C47 21 43 19 41 16Z" fill="#2D6A4F" stroke={darkInk} strokeWidth="1.8" />
        </g>
      )}
      {key === "sleepy" && (
        <g>
          <path d="M26.5 31H31.5" stroke={darkInk} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M36 31H41" stroke={darkInk} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="34" cy="38" rx="2.6" ry="2" fill={darkInk} />
          <path d="M45 19H51L45 25H51" stroke={darkInk} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {key === "classic" && (
        <g>
          <circle cx="29" cy="30" r="2.1" fill={darkInk} />
          <circle cx="38" cy="30" r="2.1" fill={darkInk} />
          <path d="M29.5 37C32 40.5 35.5 40.5 38 37" stroke={darkInk} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export const GOOGLE_AVATAR_URL_RE =
  /^https:\/\/lh[1-6]\.googleusercontent\.com\/[A-Za-z0-9._~:/?#\-@!$&*+,;=%]+$/;

export function isSafeGoogleAvatarUrl(url?: string | null): boolean {
  return typeof url === "string" && url.length <= 90000 && GOOGLE_AVATAR_URL_RE.test(url);
}

export function MemberAvatar({
  displayName,
  avatarType,
  bananaAvatarId,
  avatarDataUrl,
  size = 40,
  className = "",
}: {
  displayName?: string | null;
  avatarType?: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  size?: number;
  className?: string;
}) {
  const safeUrl =
    avatarDataUrl &&
    (avatarDataUrl.startsWith("data:image/jpeg;base64,") ||
      avatarDataUrl.startsWith("data:image/png;base64,") ||
      avatarDataUrl.startsWith("data:image/webp;base64,") ||
      isSafeGoogleAvatarUrl(avatarDataUrl))
      ? avatarDataUrl
      : "";

  if ((avatarType === "upload" || avatarType === "google") && safeUrl) {
    return (
      <img
        src={safeUrl}
        alt={displayName || "Member avatar"}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`rounded-lg object-cover shrink-0 border-2 ${className}`}
        style={{
          width: size,
          height: size,
          borderColor: "#242321",
        }}
      />
    );
  }

  if (avatarType === "banana" || !displayName) {
    return (
      <div
        className={`rounded-lg overflow-hidden shrink-0 ${className}`}
        style={{ width: size, height: size }}
      >
        <BananaAvatarSvg id={bananaAvatarId || "classic"} size={size} />
      </div>
    );
  }

  const initial = displayName.trim().slice(0, 1).toUpperCase() || "B";
  return (
    <div
      className={`rounded-lg flex items-center justify-center font-display font-black shrink-0 border-2 ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.44)),
        backgroundColor: "#F5CE42",
        color: "#242321",
        borderColor: "#242321",
      }}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}

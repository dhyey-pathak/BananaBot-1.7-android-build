import React from "react";
import { Calendar, ShieldCheck } from "lucide-react";
import { MemberAvatar } from "./BananaAvatars";
import type { AvatarType, ProfileAccentColor, ProfileThemeId } from "../types";

export const PROFILE_THEME_META: Record<
  ProfileThemeId,
  { label: string; bg: string; ink: string; muted: string; border: string }
> = {
  classic: {
    label: "Classic Cream",
    bg: "#F4EBDD",
    ink: "#242321",
    muted: "#5D4D3A",
    border: "#242321",
  },
  "yellow-stamp": {
    label: "Banana Stamp",
    bg: "#F5CE42",
    ink: "#242321",
    muted: "#4F3F2C",
    border: "#242321",
  },
  espresso: {
    label: "Espresso Dark",
    bg: "#242321",
    ink: "#F4EBDD",
    muted: "#C2B6A1",
    border: "#856B4F",
  },
  newsprint: {
    label: "Aged Newsprint",
    bg: "#E9DCC2",
    ink: "#272119",
    muted: "#655035",
    border: "#6F5438",
  },
};

export function ProfileCard({
  displayName,
  username,
  bio,
  avatarType,
  bananaAvatarId,
  avatarDataUrl,
  accentColor,
  profileTheme,
  joinedAt,
  isAdminBadge,
  snippetCount,
  isPreview,
}: {
  displayName: string;
  username: string;
  bio: string;
  avatarType: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  accentColor: ProfileAccentColor;
  profileTheme: ProfileThemeId;
  joinedAt?: string;
  isAdminBadge?: boolean;
  snippetCount?: number;
  isPreview?: boolean;
}) {
  const theme = PROFILE_THEME_META[profileTheme] || PROFILE_THEME_META.classic;
  const formattedJoin = (() => {
    if (!joinedAt) return "New member";
    try {
      return `Joined ${new Date(joinedAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`;
    } catch {
      return "Member";
    }
  })();

  return (
    <div
      className="relative rounded-md p-6 sm:p-7 stamp-shadow-lg transition-colors"
      style={{
        backgroundColor: theme.bg,
        color: theme.ink,
        border: `2.5px solid ${theme.border}`,
      }}
    >
      {/* Accent bar strip */}
      <div
        className="absolute top-0 left-0 right-0 h-2 rounded-t-[4px]"
        style={{ backgroundColor: accentColor }}
        aria-hidden="true"
      />

      {isPreview && (
        <span
          className="absolute top-4 right-4 font-mono-code text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded"
          style={{
            backgroundColor: accentColor,
            color: "#242321",
            border: "1.5px solid #242321",
          }}
        >
          Preview
        </span>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start gap-5 pt-2">
        <MemberAvatar
          displayName={displayName || username || "B"}
          avatarType={avatarType}
          bananaAvatarId={bananaAvatarId}
          avatarDataUrl={avatarDataUrl}
          size={84}
        />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight break-words">
              {displayName.trim() || "Your Display Name"}
            </h2>
            {isAdminBadge && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded font-mono-code"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "1.5px solid #242321",
                }}
              >
                <ShieldCheck size={12} />
                Admin
              </span>
            )}
          </div>

          <p className="font-mono-code text-sm font-semibold" style={{ color: theme.muted }}>
            @{username.trim().toLowerCase() || "username"}
          </p>

          <p className="text-sm leading-relaxed pt-1 whitespace-pre-line break-words" style={{ color: theme.ink }}>
            {bio.trim() || "Add a short bio so other members know what you're curious about."}
          </p>

          <div
            className="pt-3 flex flex-wrap items-center gap-4 text-xs font-mono-code"
            style={{ color: theme.muted }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Calendar size={13} />
              {formattedJoin}
            </span>
            <span>
              <strong style={{ color: theme.ink }}>{snippetCount ?? 0}</strong> Snippets
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

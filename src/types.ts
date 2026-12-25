export type ThemeId = "charcoal" | "newsprint" | "broadsheet";

export type ReasoningMode = "deep" | "normal" | "fast";

export type DensityMode = "comfortable" | "compact";

export type FontSizeMode = "small" | "default" | "large";

export type MotionMode = "full" | "reduced" | "off";

export type PageId = "home" | "chat" | "deck" | "brain" | "explore" | "snippets" | "memes" | "scrapbook" | "flavours" | "do-not-click" | "about" | "settings" | "profile" | "public-profile";

export type KbMatchType = "exact" | "contains";
export type KbResponseMode = "direct" | "ground";

export interface KbRule {
  id: string;
  trigger: string;
  matchType: KbMatchType;
  responseMode: KbResponseMode;
  response: string;
  category: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KbNote {
  id: string;
  title: string;
  category: string;
  content: string;
  alwaysInclude: boolean;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeBase {
  customInstructions: string;
  rules: KbRule[];
  notes: KbNote[];
}

export interface KbSourceRef {
  type: "rule" | "note";
  id: string;
  label: string;
  mode?: KbResponseMode;
}

export interface KbTestResult {
  directRule: KbRule | null;
  groundedRules: KbRule[];
  matchedNotes: Array<KbNote & { score: number; reason: "always" | "keyword" }>;
  hasCustomInstructions: boolean;
}

export interface ModelOption {
  id: string;
  label: string;
  tagline: string;
  description: string;
  thinkingLevels: ThinkingLevel[];
  defaultThinking: ThinkingLevel;
}

export type ThinkingLevel = "minimal" | "low" | "medium" | "high";

export interface SnippetContextInput {
  id: string;
  authorUsername: string;
  authorDisplayName: string;
  topic: SnippetTopic;
  content: string;
  createdAt: string;
}

export interface SnippetSourceRef {
  id: string;
  authorUsername: string;
  authorDisplayName: string;
  topic: SnippetTopic;
  excerpt: string;
  createdAt: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  at: string;
  model?: string;
  mode?: ReasoningMode;
  thinkingLevel?: ThinkingLevel;
  thoughtSummary?: string;
  stopped?: boolean;
  kbSources?: KbSourceRef[];
  snippetSources?: SnippetSourceRef[];
}

export interface SessionSummary {
  id: string;
  title: string;
  preview: string;
  messageCount: number;
  model?: string;
  mode?: ReasoningMode;
  createdAt: string;
  updatedAt: string;
}

export interface HealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  authEnabled?: boolean;
  dbHealthy?: boolean;
  defaultModel: string | null;
  availableModels: ModelOption[];
  defaultDeepThinking: ThinkingLevel;
  defaultNormalThinking: ThinkingLevel;
  messageLimit: number;
  provider: string;
  storedInteractions: boolean;
}

export interface UserSettings {
  theme: ThemeId;
  motion: MotionMode;
  showGrain: boolean;
  density: DensityMode;
  fontSize: FontSizeMode;
  showTimestamps: boolean;
  showThoughts: boolean;
  enterToSend: boolean;
  selectedModel: string;
  reasoningMode: ReasoningMode;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "charcoal",
  motion: "full",
  showGrain: true,
  density: "comfortable",
  fontSize: "default",
  showTimestamps: true,
  showThoughts: true,
  enterToSend: true,
  selectedModel: "gemini-3.5-flash-lite",
  reasoningMode: "fast",
};

// ================= STAGE 2: ACCOUNTS, INVITES & PROFILES =================
export type AvatarType = "banana" | "upload" | "google" | "none";
export type ProfileThemeId = "classic" | "yellow-stamp" | "espresso" | "newsprint";
export type ProfileAccentColor =
  | "#F5CE42"
  | "#C9A43A"
  | "#856B4F"
  | "#7EC495"
  | "#D96B4D"
  | "#8CC4F0";

export const PROFILE_ACCENTS: Array<{ hex: ProfileAccentColor; label: string }> = [
  { hex: "#F5CE42", label: "Banana Yellow" },
  { hex: "#C9A43A", label: "Muted Gold" },
  { hex: "#856B4F", label: "Vintage Brown" },
  { hex: "#7EC495", label: "Mint Leaf" },
  { hex: "#D96B4D", label: "Terracotta" },
  { hex: "#8CC4F0", label: "Sky Ink" },
];

export const RESERVED_USERNAMES_CLIENT = new Set([
  "admin", "administrator", "bananabot", "bananabot5", "bananabot6",
  "system", "mod", "moderator", "official", "support", "staff",
  "dhyey", "snippets", "snippet", "root", "owner", "help",
  "security", "api", "null", "undefined", "settings", "profile",
  "brain", "explore", "about", "chat", "invites", "invite", "home", "me",
]);

export interface PrivateAccount {
  uid: string;
  email: string;
  ageConfirmedAt: string;
  rulesAcceptedAt: string;
  snippetQuizPassed?: boolean;
  snippetQuizPassedAt?: string;
  inviteCodeUsed?: string;
  status: "active" | "suspended";
  usernameChangedAt?: string;
  weeklyPeelOptIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarType: AvatarType;
  bananaAvatarId?: string;
  avatarDataUrl?: string;
  accentColor: ProfileAccentColor;
  profileTheme: ProfileThemeId;
  snippetCount: number;
  status: "active" | "suspended";
  weeklyPeelOptIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InviteCodeDoc {
  code: string;
  label: string;
  maxUses: number;
  usedCount: number;
  status: "active" | "used" | "cancelled";
  createdBy: string;
  lastUsedBy?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ================= STAGE 3: SNIPPETS, SAFETY & MODERATION =================
export type SnippetTopic =
  | "general"
  | "shower-thought"
  | "code"
  | "art"
  | "music"
  | "question"
  | "banana"
  | "meme";

export const SNIPPET_TOPICS_META: Array<{ id: SnippetTopic; label: string; description: string }> = [
  { id: "general", label: "General", description: "Everyday thoughts and updates" },
  { id: "code", label: "Code", description: "Debugging wins and tiny snippets" },
  { id: "art", label: "Art", description: "Zines, design, sketches, and writing" },
  { id: "music", label: "Music", description: "Tracks, playlists, lyrics, and jams" },
  { id: "shower-thought", label: "Shower Thought", description: "Late-night realizations" },
  { id: "question", label: "Question", description: "Ask the community something" },
  { id: "banana", label: "Banana", description: "Pure potassium energy" },
  { id: "meme", label: "Memes", description: "Image memes & short snideos" },
];

export type ContentVisibility = "active" | "hidden" | "removed";
export type SnippetCategory = "snippet" | "meme";
export type SnideoMimeType = "video/mp4" | "video/webm";

export const HOUSE_PERSONA_BADGE_PRESETS = ["Zine Crew", "Curated"] as const;

export interface HousePersonaDoc {
  id: string;
  displayName: string;
  handle: string;
  avatar: string;
  color: ProfileAccentColor;
  bio: string;
  badgeLabel?: string;
  showBadge: boolean;
  active: boolean;
  isStarter?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SnippetDoc {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarType: AvatarType;
  authorBananaAvatarId?: string;
  authorAccentColor: ProfileAccentColor;
  isPersonaPost?: boolean;
  displayAuthorId?: string;
  displayAuthorName?: string;
  displayAuthorHandle?: string;
  displayAuthorAvatar?: string;
  displayAuthorColor?: ProfileAccentColor;
  displayAuthorBadge?: string;
  topic: SnippetTopic;
  category?: SnippetCategory;
  isMeme?: boolean;
  content: string;
  visibility: ContentVisibility;
  edited: boolean;
  editedAt?: string;
  searchTokens?: string[];
  isDemo?: boolean;
  imageData?: string;
  imageAlt?: string;
  videoData?: string;
  videoMimeType?: SnideoMimeType;
  createdAt: string;
  updatedAt: string;
}

export interface SnippetCommentDoc {
  id: string;
  snippetId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarType: AvatarType;
  authorBananaAvatarId?: string;
  authorAccentColor: ProfileAccentColor;
  content: string;
  visibility: ContentVisibility;
  createdAt: string;
  updatedAt: string;
}

export type ReportTargetType = "snippet" | "comment" | "profile";
export type ReportReason = "harassment" | "impersonation" | "private-info" | "spam" | "other";
export type ReportStatus = "open" | "actioned" | "dismissed";

export const REPORT_REASONS_META: Array<{ id: ReportReason; label: string }> = [
  { id: "harassment", label: "Harassment or abuse" },
  { id: "impersonation", label: "Impersonation" },
  { id: "private-info", label: "Private personal information" },
  { id: "spam", label: "Spam or scam" },
  { id: "other", label: "Other rule concern" },
];

export interface ModerationReportDoc {
  id: string;
  reporterId: string;
  reporterUsername: string;
  targetType: ReportTargetType;
  targetId: string;
  snippetId?: string;
  targetAuthorId: string;
  targetUsername?: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockEntryDoc {
  blockedUid: string;
  blockedUsername: string;
  createdAt: string;
}

export interface MuteEntryDoc {
  mutedUid: string;
  mutedUsername: string;
  createdAt: string;
}

// ================= STAGE 6 FEATURE #3: PRIVATE SCRAPBOOK =================
export type ScrapbookItemKind = "snippet" | "answer";
export type ScrapbookLabel = "Saved" | "Read later" | "Ideas" | "Code" | "Favorites";

export const SCRAPBOOK_LABELS: ScrapbookLabel[] = [
  "Saved",
  "Read later",
  "Ideas",
  "Code",
  "Favorites",
];

export interface ScrapbookItemDoc {
  id: string;
  ownerId: string;
  kind: ScrapbookItemKind;
  sourceId?: string;
  sourceUrl?: string;
  authorUsername?: string;
  authorDisplayName?: string;
  topic?: SnippetTopic;
  content: string;
  label: ScrapbookLabel;
  note: string;
  createdAt: string;
  updatedAt: string;
}

// ================= STAGE 6 FEATURE #4: FLAVOURS =================
export interface FlavourDoc {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  instructions: string;
  shared: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SharedFlavourDoc {
  id: string;
  ownerId: string;
  authorUsername: string;
  name: string;
  tagline: string;
  instructions: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveFlavourInput {
  id: string;
  name: string;
  instructions: string;
}

export const BUILTIN_FLAVOURS: Array<{
  id: string;
  name: string;
  tagline: string;
  instructions: string;
}> = [
  {
    id: "builtin-classic",
    name: "Classic BananaBot",
    tagline: "Warm, sharp, grounded default tone.",
    instructions: "",
  },
  {
    id: "builtin-roast",
    name: "Roast",
    tagline: "Playful witty teasing with real helpful answers.",
    instructions:
      "Use playful, witty, lighthearted roasting and cheeky banter while still answering the user's question accurately. Keep roasts friendly and clever—never hateful, abusive, harassing, slurs, or mean-spirited.",
  },
  {
    id: "builtin-tutor",
    name: "Tutor",
    tagline: "Patient step-by-step teacher that checks understanding.",
    instructions:
      "Act as a patient, encouraging tutor. Break concepts into clear numbered steps, give a simple concrete example, explain why each step works, and end with one quick optional check-in question.",
  },
  {
    id: "builtin-formal",
    name: "Formal",
    tagline: "Crisp, structured, editorial tone with zero slang.",
    instructions:
      "Respond in a polished, concise, formal editorial tone with clear headings or bullet points where useful. Avoid slang, jokes, or casual filler.",
  },
];


import {
  filterVisibleSnippets,
  getProfilesByUids,
  listActiveSnippetsPage,
  loadMyBlocksAndMutes,
  searchActiveSnippetsPage,
} from "./snippetsStore";
import { getSnippetAuthorDisplay } from "./housePersonas";
import type { SnippetContextInput, SnippetTopic } from "../types";

export const MAX_BOT_SNIPPETS = 6;
const CANDIDATE_FETCH_LIMIT = 10;

export interface SnippetsQueryIntent {
  shouldSearch: boolean;
  mode: "community" | "topic" | "username";
  topic?: SnippetTopic;
  queryText?: string;
  username?: string;
}

const STOP_WORDS = new Set([
  "what", "whats", "is", "are", "was", "were", "the", "a", "an", "in", "on", "at",
  "of", "for", "to", "from", "with", "by", "about", "around", "people", "community",
  "members", "member", "users", "user", "everyone", "folks", "snippets", "snippet",
  "posts", "post", "posted", "posting", "discussing", "talking", "saying", "said",
  "share", "shared", "sharing", "recent", "recently", "latest", "today", "feed",
  "search", "find", "show", "me", "list", "give", "summarize", "summary", "recap",
  "tell", "has", "have", "had", "did", "do", "does", "any", "some", "been", "all",
  "bananabot", "hey", "yo", "please", "can", "you", "check", "look", "up", "my",
  "our", "their", "this", "that", "there", "here", "written", "wrote", "topic",
  "topics", "public", "social", "discussion", "discussions", "trending", "popular",
  "happening", "going", "buzz", "chatting", "regarding", "concerning", "anything",
  "something", "stuff", "things", "mentioned", "mention", "mentions", "say",
  "talk", "talks", "ever", "lately", "past", "week", "days", "day", "new",
  "newest", "read", "reading", "browse", "view", "see", "seen", "know", "anybody",
  "anyone", "someone", "think", "thoughts", "made", "make", "like", "just",
]);

function inferTopicFromText(lower: string): SnippetTopic | undefined {
  if (/\b(shower[\s-]?thoughts?)\b/.test(lower)) return "shower-thought";
  if (/\b(code|coding|programming|debug|debugging|typescript|javascript|python)\b/.test(lower)) return "code";
  if (/\b(music|song|songs|album|playlist|track|band|lyrics?|beats?)\b/.test(lower)) return "music";
  if (/\b(art|creative|zine|design|drawing|writing)\b/.test(lower)) return "art";
  if (/\b(questions?|asking)\b/.test(lower)) return "question";
  if (/\b(banana|bananas|potassium)\b/.test(lower) && /\b(topic|tag|snippets?|posts?)\b/.test(lower)) return "banana";
  if (/\b(general)\b/.test(lower) && /\b(topic|tag|snippets?)\b/.test(lower)) return "general";
  return undefined;
}

function extractMeaningfulQueryTerms(lower: string): string {
  const cleaned = lower
    .replace(/@[a-z0-9_]{1,20}/gi, " ")
    .replace(/[^a-z0-9_\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(cleaned)).slice(0, 4).join(" ");
}

/**
 * Detects whether a user's chat prompt is asking BananaBot to inspect public Snippets
 * (community discussion, topic search in Snippets, or what a @username has posted).
 * Returns shouldSearch: false for ordinary unrelated chats so we never waste reads or leak context.
 */
export function detectSnippetsQueryIntent(prompt: string): SnippetsQueryIntent {
  const raw = (prompt || "").trim();
  if (!raw || raw.length < 3) {
    return { shouldSearch: false, mode: "community" };
  }
  const lower = raw.toLowerCase();

  // Check explicit @username mention combined with community/post/snippet cue
  const atMatch = raw.match(/@([a-zA-Z0-9_]{3,20})\b/);
  const hasSnippetOrPostCue =
    /\b(snippets?|posts?|posted|posting|wrote|written|said|saying|talking|sharing|shared|profile|feed)\b/.test(lower);

  if (atMatch && (hasSnippetOrPostCue || /\bwhat\b/.test(lower))) {
    const username = atMatch[1].toLowerCase();
    const extraText = extractMeaningfulQueryTerms(lower);
    return {
      shouldSearch: true,
      mode: "username",
      username,
      queryText: extraText || undefined,
    };
  }

  // Check "what has <username> posted/shared on snippets" without '@'
  const namedUserMatch = lower.match(
    /\b(?:what(?:'s|\s+has|\s+did)?|show(?:\s+me)?|find|list|summarize)\s+(?:user\s+)?([a-z0-9_]{3,20})\s+(?:has\s+)?(?:posted|shared|written|wrote|said)\b/
  );
  if (namedUserMatch && !STOP_WORDS.has(namedUserMatch[1])) {
    const candidate = namedUserMatch[1].toLowerCase();
    if (/^[a-z0-9_]{3,20}$/.test(candidate)) {
      return {
        shouldSearch: true,
        mode: "username",
        username: candidate,
      };
    }
  }

  // Explicit mention of Snippets or community discussion
  const mentionsSnippets = /\bsnippets?\b/.test(lower);
  const mentionsCommunityDiscussion =
    /\b(?:community|members?|everyone|people|folks|the feed)\b/.test(lower) &&
    /\b(?:discussing|talking about|posting|posted|saying|sharing|shared|trending|buzz|up to|on the feed|today|lately|recently|summary|recap|summarize)\b/.test(lower);
  const asksWhatsTrending =
    /\b(?:what(?:'s| is) happening|what(?:'s| is) trending|what are people talking about|what are members discussing|catch me up)\b/.test(lower);

  if (!mentionsSnippets && !mentionsCommunityDiscussion && !asksWhatsTrending) {
    return { shouldSearch: false, mode: "community" };
  }

  const topic = inferTopicFromText(lower);
  const queryText = extractMeaningfulQueryTerms(lower);

  // If the user explicitly asked for a topic/keyword inside Snippets
  if (topic && !queryText) {
    return { shouldSearch: true, mode: "topic", topic };
  }
  if (queryText) {
    return { shouldSearch: true, mode: "topic", topic, queryText };
  }
  return { shouldSearch: true, mode: "community", topic };
}

/**
 * Fetches a small, bounded set of active public Snippets for an active invited member's chat prompt.
 * Strictly returns [] for guests, signed-out users, uninvited users, and suspended accounts.
 * Excludes hidden/removed/deleted posts, blocked/muted authors, and suspended accounts.
 * Projects ONLY safe public fields (no emails, UIDs, drafts, private chats, or personal instructions).
 */
export async function retrieveSnippetsForChat({
  prompt,
  myUid,
  isActiveMember,
}: {
  prompt: string;
  myUid: string | null | undefined;
  isActiveMember: boolean;
}): Promise<{ intent: SnippetsQueryIntent; snippets: SnippetContextInput[] }> {
  const intent = detectSnippetsQueryIntent(prompt);
  if (!intent.shouldSearch || !isActiveMember || !myUid) {
    return { intent, snippets: [] };
  }

  const [{ blocks, mutes }, page] = await Promise.all([
    loadMyBlocksAndMutes(myUid).catch(() => ({ blocks: [], mutes: [] })),
    intent.mode === "username" && intent.username
      ? searchActiveSnippetsPage({
          username: intent.username,
          text: intent.queryText,
          topic: intent.topic || "all",
          pageSize: CANDIDATE_FETCH_LIMIT,
        })
      : intent.mode === "topic" && (intent.queryText || intent.topic)
        ? searchActiveSnippetsPage({
            text: intent.queryText,
            topic: intent.topic || "all",
            pageSize: CANDIDATE_FETCH_LIMIT,
          })
        : listActiveSnippetsPage({
            topic: intent.topic || "all",
            pageSize: CANDIDATE_FETCH_LIMIT,
          }),
  ]);

  if (page.snippets.length === 0) {
    return { intent, snippets: [] };
  }

  // Hydrate author public profiles so suspended accounts are always excluded
  const profilesCache = await getProfilesByUids(page.snippets.map((s) => s.authorId));
  const blockedUids = new Set(blocks.map((b) => b.blockedUid));
  const mutedUids = new Set(mutes.map((m) => m.mutedUid));

  const visible = filterVisibleSnippets(page.snippets, {
    blockedUids,
    mutedUids,
    profilesCache,
    includeNonActive: false,
  }).slice(0, MAX_BOT_SNIPPETS);

  const projected: SnippetContextInput[] = visible.map((s) => {
    const author = getSnippetAuthorDisplay(s);
    return {
      id: s.id,
      authorUsername: author.handle,
      authorDisplayName: author.displayName,
      topic: s.topic,
      content: s.content.slice(0, 280),
      createdAt: s.createdAt,
    };
  });

  return { intent, snippets: projected };
}

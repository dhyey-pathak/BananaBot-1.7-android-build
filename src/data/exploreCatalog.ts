export interface ExplorePrompt {
  title: string;
  description: string;
  prompt: string;
}

export interface ExploreCategory {
  id: string;
  name: string;
  index: string;
  tagline: string;
  prompts: ExplorePrompt[];
}

export const HOMEPAGE_STARTERS: ExplorePrompt[] = [
  {
    title: "Understand a hella big topic",
    description: 'I coded it from my own point of view so it can also explain you in "monkey terms" like it explains to me heheheh',
    prompt:
      "Explain how database indexing works (B-trees vs hash indexes vs GIN) step by step, with a simple analogy and practical advice on when indexes hurt write speed.",
  },
  {
    title: "Build something ambitious",
    description: "It can make ur ideas into some crazy shi",
    prompt:
      "Design and write a complete TypeScript rate-limiter utility using a sliding window log algorithm, including unit tests and edge-case handling for burst traffic.",
  },
  {
    title: "Solve a hard math problem",
    description: "I know some of ya'll are out there getting a C in maths (like me heheheh)",
    prompt:
      "A bag has 4 red balls and 6 blue balls. You draw two without replacement. What is the exact probability both are red, and how does the answer change if you draw with replacement? Show the derivation clearly.",
  },
  {
    title: "Brainstorm original ideas",
    description: "can ideate but not as good as the human brain..",
    prompt:
      "Give me 5 genuinely unusual side-project web apps that solve everyday friction for students or indie creators, then flesh out the strongest concept into an MVP spec.",
  },
];

export const EXPLORE_CATEGORIES: ExploreCategory[] = [
  {
    id: "programming",
    name: "Programming and development",
    index: "01",
    tagline: "Architecture, full-stack code, debugging, refactoring, and edge-case audits.",
    prompts: [
      {
        title: "Debug a subtle race condition",
        description: "Analyze async state updates in React and propose a clean fix.",
        prompt:
          "Explain why stale closures and race conditions happen in React useEffect data fetches, and write a reusable TypeScript hook using AbortController that handles cancellations, retries, and error states cleanly.",
      },
      {
        title: "Design a REST API contract",
        description: "Structure endpoints, validation, pagination, and error schemas.",
        prompt:
          "Design a clean REST API schema for a collaborative bookmark manager with tags, folders, full-text search, and cursor-based pagination. Include JSON examples and HTTP status conventions.",
      },
      {
        title: "Write a high-performance SQL query",
        description: "Window functions, CTEs, and query-plan reasoning.",
        prompt:
          "Write a PostgreSQL query using CTEs and window functions to calculate each customer's 7-day rolling spend and rank their top 3 product categories, then explain how to index the tables for speed.",
      },
    ],
  },
  {
    id: "mathematics",
    name: "Mathematics",
    index: "02",
    tagline: "Step-by-step proofs, calculus, linear algebra, probability, and sanity checks.",
    prompts: [
      {
        title: "Intuition behind eigenvalues",
        description: "Connect matrix algebra directly to geometric transformations.",
        prompt:
          "Teach me eigenvalues and eigenvectors from geometric intuition first, then work through a full 2x2 matrix example by hand, checking the trace and determinant at the end.",
      },
      {
        title: "Bayes' theorem in practice",
        description: "Avoid base-rate neglect with worked numerical steps.",
        prompt:
          "A diagnostic test is 98% sensitive and 95% specific for a condition affecting 1 in 500 people. Calculate the probability a person actually has it given a positive result, and show a 10,000-person frequency table.",
      },
      {
        title: "Solve a recurrence relation",
        description: "Derive a closed form and verify the first five terms.",
        prompt:
          "Solve the recurrence a(n) = 5a(n-1) - 6a(n-2) with initial values a(0) = 1 and a(1) = 4. Find the closed-form formula and verify it against n = 0, 1, 2, 3, and 4.",
      },
    ],
  },
  {
    id: "science",
    name: "Science",
    index: "03",
    tagline: "Physics, biology, chemistry, systems thinking, and clear mental models.",
    prompts: [
      {
        title: "How CRISPR edits genes",
        description: "Walk through Cas9, guide RNA, and repair pathways.",
        prompt:
          "Explain how CRISPR-Cas9 locates and edits a target DNA sequence, comparing NHEJ and HDR repair pathways, and summarize the main current technical limits like off-target effects.",
      },
      {
        title: "Entropy without the clichés",
        description: "Separate disorder metaphors from microstates and probability.",
        prompt:
          "Explain thermodynamic entropy in terms of microstates and multiplicity instead of 'messiness.' Include a small coin-flip or dice example and connect it to why heat flows from hot to cold.",
      },
      {
        title: "Battery chemistry trade-offs",
        description: "Compare LFP, NMC, and solid-state designs fairly.",
        prompt:
          "Compare LFP, NMC, and sodium-ion battery chemistries across energy density, cycle life, thermal stability, cost, and cold-weather performance in a clean comparison table.",
      },
    ],
  },
  {
    id: "education",
    name: "Education",
    index: "04",
    tagline: "Structured lessons, Socratic tutoring, study schedules, and practice quizzes.",
    prompts: [
      {
        title: "Two-week crash course plan",
        description: "Daily exercises built around active recall and projects.",
        prompt:
          "Build a practical 14-day study plan to learn Git branching, rebasing, conflict resolution, and interactive history cleanup. Give each day a 30-minute hands-on drill.",
      },
      {
        title: "Explain at three depth levels",
        description: "From curious beginner to technical graduate nuance.",
        prompt:
          "Explain Fourier transforms at three levels: (1) a visual intuition for a high school student, (2) the math for an engineering undergrad, and (3) a practical DSP example like audio filtering.",
      },
      {
        title: "Generate a diagnostic quiz",
        description: "Questions designed to expose misconceptions, not trivia.",
        prompt:
          "Write a 6-question multiple-choice quiz on Big-O time and space complexity focused on common traps (like recursive stack space and amortized arrays). Put the answer key and brief explanations at the bottom.",
      },
    ],
  },
  {
    id: "creative-writing",
    name: "Creative writing",
    index: "05",
    tagline: "Fiction, sharp scripts, editorial punch-ups, worldbuilding, and satire.",
    prompts: [
      {
        title: "Write an underground zine editorial",
        description: "Punchy voice, concrete imagery, zero corporate fluff.",
        prompt:
          "Write a sharp, funny 400-word editorial column for an independent print zine defending weird personal websites against identical corporate templates. Avoid clichés.",
      },
      {
        title: "Develop a sci-fi premise",
        description: "World rules, central conflict, and a first scene.",
        prompt:
          "Invent a near-future city where people rent out their unused dreams as storage for archival memories. Outline three unexpected societal consequences and write a tense 250-word opening scene.",
      },
      {
        title: "Tighten rough prose",
        description: "Cut throat-clearing while keeping the author's rhythm.",
        prompt:
          "Show me how to edit a stiff, overly formal paragraph into crisp, vivid prose. Write a short 'before' example, a tightened 'after' version, and list the 4 specific cuts that improved it most.",
      },
    ],
  },
  {
    id: "research",
    name: "Research",
    index: "06",
    tagline: "Structured comparisons, literature framing, hypothesis checks, and synthesis.",
    prompts: [
      {
        title: "Frame a balanced comparison",
        description: "Weigh trade-offs across cost, complexity, and failure modes.",
        prompt:
          "Compare monolith, modular monolith, and microservices architectures for a 6-person startup building a B2B SaaS app. Clearly separate facts, assumptions, and concrete warning signs for when to split services.",
      },
      {
        title: "Stress-test a hypothesis",
        description: "Identify confounders, selection bias, and rival explanations.",
        prompt:
          "Suppose a company switched to a 4-day workweek and saw revenue rise 15% over 3 months. List five alternative explanations or confounding variables and explain what data would actually test causation.",
      },
      {
        title: "Design a user interview guide",
        description: "Non-leading questions anchored in past behavior.",
        prompt:
          "Create a 25-minute user research interview script for discovering how freelancers track unpaid invoices. Avoid hypothetical 'would you pay' questions and focus on real past incidents.",
      },
    ],
  },
  {
    id: "productivity",
    name: "Productivity",
    index: "07",
    tagline: "Decision matrices, crisp briefs, meeting notes cleanup, and realistic systems.",
    prompts: [
      {
        title: "Turn messy notes into an action plan",
        description: "Owners, deadlines, open questions, and decisions.",
        prompt:
          "Give me a crisp template and worked example for turning chaotic meeting transcripts into a 1-page project memo with Decisions Made, Action Items (owner + due date), Risks, and Open Questions.",
      },
      {
        title: "Prioritize a packed backlog",
        description: "Cut scope ruthlessly without stalling momentum.",
        prompt:
          "I have 12 tasks competing for 10 focused hours before a launch deadline. Build a simple scoring rubric comparing impact, unblock value, and effort, and show me how to drop the bottom 5 gracefully.",
      },
      {
        title: "Draft a tough but polite email",
        description: "Firm boundaries, zero passive aggression.",
        prompt:
          "Write three short variations of an email telling a client their new scope request requires either an extra two weeks or a separate quote—keep one warm, one direct, and one executive-brief.",
      },
    ],
  },
  {
    id: "brainstorming",
    name: "Brainstorming",
    index: "08",
    tagline: "Divergent concepts, sharp naming, positioning angles, and wild constraints.",
    prompts: [
      {
        title: "Name an indie product",
        description: "Distinctive, spellable, memorable brand names by theme.",
        prompt:
          "Brainstorm 12 original brand names for a local-first Markdown notebook designed for messy thinkers. Group them into playful, editorial, and minimal directions with a 1-line rationale each.",
      },
      {
        title: "Flip the obvious constraint",
        description: "Generate ideas that invert industry defaults.",
        prompt:
          "Take a standard calendar app and brainstorm 6 bold product concepts created by inverting one core assumption (for example: no time slots, or visible energy budgets instead of hours).",
      },
      {
        title: "Plan a weekend hackathon build",
        description: "High demo impact within 36 realistic hours.",
        prompt:
          "Suggest 5 genuinely memorable hackathon projects I could build solo in 36 hours with React, TypeScript, and Express. Include the core 'aha' demo moment and the biggest scope trap to avoid.",
      },
    ],
  },
  {
    id: "general-knowledge",
    name: "General knowledge",
    index: "09",
    tagline: "History, culture, etymology, economics, languages, and curious rabbit holes.",
    prompts: [
      {
        title: "How printing reshaped society",
        description: "Trace the jump from movable type to newspapers and literacy.",
        prompt:
          "Summarize how movable-type printing spread across East Asia and Europe, and highlight three non-obvious ways cheap printed pamphlets changed everyday politics and science.",
      },
      {
        title: "Translate with cultural nuance",
        description: "Handle idioms, transliteration, and mixed-language phrasing.",
        prompt:
          "Explain the cultural vibe and everyday nuances of five expressive Hindi/Hinglish phrases (like 'jugaad', 'chalta hai', 'bas kar', 'scene kya hai', and 'mast') and show how each translates in casual vs formal English.",
      },
      {
        title: "How container ships changed trade",
        description: "The surprisingly radical story of one standardized metal box.",
        prompt:
          "Explain why the standardized 20-foot shipping container dramatically reshaped global manufacturing, port cities, and consumer prices—using clear concrete examples.",
      },
    ],
  },
];

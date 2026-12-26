export type CreationMode = "CREATOR" | "AI_ASSISTANCE" | "LIMITED_AI";

export type ReadingDirection = "RTL" | "LTR";

export type ProjectStatus =
  | "DRAFT"
  | "ACTIVE"
  | "ON_HIATUS"
  | "COMPLETED"
  | "ARCHIVED";

export type RoleKey =
  | "OWNER"
  | "ADMIN"
  | "WRITER"
  | "ILLUSTRATOR"
  | "EDITOR"
  | "VIEWER";

export type AiCapability =
  | "STORY_GENERATION"
  | "CHARACTER_GENERATION"
  | "DIALOGUE_ASSISTANCE"
  | "PLOT_ANALYSIS"
  | "GRAMMAR_ASSISTANCE"
  | "CHARACTER_IMAGE_GENERATION"
  | "BACKGROUND_GENERATION"
  | "PANEL_GENERATION"
  | "CONTINUITY_CHECKS";

export type AiCapabilityMap = Record<AiCapability, boolean>;

export interface AiCapabilityMeta {
  key: AiCapability;
  label: string;
  description: string;
  category: "story" | "analysis" | "visual";
}

export const AI_CAPABILITIES: AiCapabilityMeta[] = [
  {
    key: "STORY_GENERATION",
    label: "Story generation",
    description: "Draft story arcs, outlines, scene beats, and narrative expansions.",
    category: "story",
  },
  {
    key: "CHARACTER_GENERATION",
    label: "Character generation",
    description: "Propose character concepts, backstories, personalities, and relationship arcs.",
    category: "story",
  },
  {
    key: "DIALOGUE_ASSISTANCE",
    label: "Dialogue assistance",
    description: "Suggest character-voice dialogue lines, pacing edits, and tone variations.",
    category: "story",
  },
  {
    key: "PLOT_ANALYSIS",
    label: "Plot analysis",
    description: "Detect plot holes, pacing dips, and unresolved dramatic tension.",
    category: "analysis",
  },
  {
    key: "GRAMMAR_ASSISTANCE",
    label: "Grammar assistance",
    description: "Proofread spelling, clarity, and phrasing without altering creative voice.",
    category: "analysis",
  },
  {
    key: "CONTINUITY_CHECKS",
    label: "Story continuity checks",
    description: "Cross-check character traits, world rules, and timeline facts across chapters.",
    category: "analysis",
  },
  {
    key: "CHARACTER_IMAGE_GENERATION",
    label: "Character image generation",
    description: "Generate character reference sheets, expressions, and poses from profiles.",
    category: "visual",
  },
  {
    key: "BACKGROUND_GENERATION",
    label: "Background generation",
    description: "Create architectural, atmospheric, and location backdrop artwork.",
    category: "visual",
  },
  {
    key: "PANEL_GENERATION",
    label: "Panel generation",
    description: "Draft illustrated manga panels conditioned on scene descriptions and refs.",
    category: "visual",
  },
];

export const DEFAULT_CAPABILITIES_BY_MODE: Record<CreationMode, AiCapabilityMap> = {
  CREATOR: {
    STORY_GENERATION: false,
    CHARACTER_GENERATION: false,
    DIALOGUE_ASSISTANCE: false,
    PLOT_ANALYSIS: false,
    GRAMMAR_ASSISTANCE: false,
    CONTINUITY_CHECKS: false,
    CHARACTER_IMAGE_GENERATION: false,
    BACKGROUND_GENERATION: false,
    PANEL_GENERATION: false,
  },
  AI_ASSISTANCE: {
    STORY_GENERATION: true,
    CHARACTER_GENERATION: true,
    DIALOGUE_ASSISTANCE: true,
    PLOT_ANALYSIS: true,
    GRAMMAR_ASSISTANCE: true,
    CONTINUITY_CHECKS: true,
    CHARACTER_IMAGE_GENERATION: true,
    BACKGROUND_GENERATION: true,
    PANEL_GENERATION: true,
  },
  LIMITED_AI: {
    STORY_GENERATION: false,
    CHARACTER_GENERATION: false,
    DIALOGUE_ASSISTANCE: false,
    PLOT_ANALYSIS: false,
    GRAMMAR_ASSISTANCE: true,
    CONTINUITY_CHECKS: true,
    CHARACTER_IMAGE_GENERATION: true,
    BACKGROUND_GENERATION: true,
    PANEL_GENERATION: false,
  },
};

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  handle: string;
  bio: string;
  primaryCraft: "WRITER" | "ILLUSTRATOR" | "EDITOR" | "SOLO_CREATOR";
  preferredTheme: "dark" | "light" | "system";
  defaultCreationMode: CreationMode;
  avatarColor: string;
  onboardingCompleted: boolean;
}

export interface ProjectSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  genre: string;
  coverImage: string;
  creationMode: CreationMode;
  readingDirection: ReadingDirection;
  status: ProjectStatus;
  role: RoleKey;
  aiCapabilities: AiCapabilityMap;
  worldName: string;
  worldSetting: string;
  counts: {
    arcs: number;
    chapters: number;
    scenes: number;
    characters: number;
    locations: number;
    pages: number;
    assets: number;
    pendingReviews: number;
  };
  collaborators: Array<{
    id: string;
    name: string;
    initials: string;
    role: RoleKey;
    color: string;
    online: boolean;
  }>;
  updatedAt: string;
  createdAt: string;
}

export interface ProjectInvitation {
  id: string;
  projectId: string;
  projectTitle: string;
  projectCover: string;
  creationMode: CreationMode;
  role: RoleKey;
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
}

export interface ActivityItem {
  id: string;
  projectId?: string;
  projectTitle?: string;
  actorName: string;
  actorInitials: string;
  actorColor: string;
  action: string;
  target: string;
  timestamp: string;
  category: "story" | "visual" | "collab" | "policy" | "export";
}

export interface ProjectTemplate {
  id: string;
  title: string;
  genre: string;
  description: string;
  suggestedMode: CreationMode;
  readingDirection: ReadingDirection;
  coverImage: string;
  defaultWorldName: string;
  defaultWorldSetting: string;
}

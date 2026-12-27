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

/* ─── Phase 2 Core Backend RBAC & API Contract Types ─── */

export type PermissionKey =
  | "project.read"
  | "project.update"
  | "project.delete"
  | "project.policy.update"
  | "project.audit.read"
  | "member.invite"
  | "member.remove"
  | "member.role.update"
  | "world.write"
  | "character.write"
  | "story.write"
  | "story.approve"
  | "asset.upload"
  | "asset.delete"
  | "page.compose"
  | "comment.create"
  | "comment.resolve"
  | "ai.story.invoke"
  | "ai.visual.invoke"
  | "ai.analysis.invoke"
  | "ai.result.approve"
  | "export.create";

export const ALL_PERMISSIONS: Array<{ key: PermissionKey; category: string }> = [
  { key: "project.read", category: "project" },
  { key: "project.update", category: "project" },
  { key: "project.delete", category: "project" },
  { key: "project.policy.update", category: "policy" },
  { key: "project.audit.read", category: "policy" },
  { key: "member.invite", category: "membership" },
  { key: "member.remove", category: "membership" },
  { key: "member.role.update", category: "membership" },
  { key: "world.write", category: "universe" },
  { key: "character.write", category: "universe" },
  { key: "story.write", category: "story" },
  { key: "story.approve", category: "story" },
  { key: "asset.upload", category: "assets" },
  { key: "asset.delete", category: "assets" },
  { key: "page.compose", category: "publishing" },
  { key: "comment.create", category: "collaboration" },
  { key: "comment.resolve", category: "collaboration" },
  { key: "ai.story.invoke", category: "ai" },
  { key: "ai.visual.invoke", category: "ai" },
  { key: "ai.analysis.invoke", category: "ai" },
  { key: "ai.result.approve", category: "ai" },
  { key: "export.create", category: "publishing" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  OWNER: ALL_PERMISSIONS.map((p) => p.key),
  ADMIN: [
    "project.read",
    "project.update",
    "project.audit.read",
    "member.invite",
    "member.remove",
    "member.role.update",
    "world.write",
    "character.write",
    "story.write",
    "story.approve",
    "asset.upload",
    "asset.delete",
    "page.compose",
    "comment.create",
    "comment.resolve",
    "ai.story.invoke",
    "ai.visual.invoke",
    "ai.analysis.invoke",
    "ai.result.approve",
    "export.create",
  ],
  WRITER: [
    "project.read",
    "world.write",
    "character.write",
    "story.write",
    "asset.upload",
    "comment.create",
    "comment.resolve",
    "ai.story.invoke",
    "ai.analysis.invoke",
    "ai.result.approve",
  ],
  ILLUSTRATOR: [
    "project.read",
    "character.write",
    "asset.upload",
    "asset.delete",
    "page.compose",
    "comment.create",
    "comment.resolve",
    "ai.visual.invoke",
    "ai.result.approve",
    "export.create",
  ],
  EDITOR: [
    "project.read",
    "story.approve",
    "comment.create",
    "comment.resolve",
    "ai.analysis.invoke",
    "ai.result.approve",
    "export.create",
  ],
  VIEWER: ["project.read"],
};

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "INVALID_CREDENTIALS"
  | "SESSION_EXPIRED"
  | "CSRF_INVALID"
  | "FORBIDDEN"
  | "NOT_PROJECT_MEMBER"
  | "INSUFFICIENT_PERMISSION"
  | "AI_DISABLED_IN_CREATOR_MODE"
  | "AI_CAPABILITY_DISABLED"
  | "AI_SERVICE_UNAVAILABLE"
  | "VERSION_CONFLICT"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "INVITATION_EXPIRED"
  | "INVITATION_INVALID"
  | "OWNER_CONSTRAINT_VIOLATION"
  | "INTERNAL_ERROR";

export interface ApiEnvelope<T> {
  data: T;
  meta: {
    requestId: string;
    nextCursor?: string | null;
    hasMore?: boolean;
    total?: number;
  };
}

export interface ApiErrorEnvelope {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: Record<string, unknown>;
    requestId: string;
  };
}

export interface AiPolicyDto {
  id: string;
  projectId: string;
  creationMode: CreationMode;
  capabilities: AiCapabilityMap;
  version: number;
  updatedAt: string;
}

export interface ProjectDetailDto {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  description: string;
  genre: string;
  coverImage: string;
  creationMode: CreationMode;
  readingDirection: ReadingDirection;
  status: ProjectStatus;
  role: RoleKey;
  permissions: PermissionKey[];
  aiCapabilities: AiCapabilityMap;
  worldName: string;
  worldSetting: string;
  version: number;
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
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMemberDto {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  handle: string;
  avatarColor: string;
  role: RoleKey;
  joinedAt: string;
}

export interface SessionInfoDto {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: string;
  createdAt: string;
  current?: boolean;
}

/* ─── Phase 2B Creative Studio DTOs ─── */

export type LoreCategory =
  | "HISTORY"
  | "FACTION"
  | "ARTIFACT"
  | "RULE"
  | "CULTURE"
  | "MYTH";

export interface WorldDto {
  id: string;
  projectId: string;
  name: string;
  description: string;
  settingSummary: string;
  historicalBackground: string;
  rulesAndLaws: string;
  powerSystems: string;
  factionsMeta: string[];
  version: number;
  updatedAt: string;
}

export interface LoreEntryDto {
  id: string;
  projectId: string;
  title: string;
  category: LoreCategory;
  content: string;
  tags: string[];
  version: number;
  updatedAt: string;
}

export interface TimelineEventDto {
  id: string;
  timelineId: string;
  title: string;
  dateLabel: string;
  summary: string;
  sortOrder: number;
}

export interface StoryTimelineDto {
  id: string;
  projectId: string;
  name: string;
  eraLabel: string;
  events: TimelineEventDto[];
}

export interface LocationDto {
  id: string;
  projectId: string;
  name: string;
  region: string;
  atmosphere: string;
  description: string;
  version: number;
  updatedAt: string;
}

export type CharacterRoleType =
  | "PROTAGONIST"
  | "ANTAGONIST"
  | "SUPPORTING"
  | "MINOR";

export interface CharacterRelationshipDto {
  id: string;
  sourceCharacterId: string;
  targetCharacterId: string;
  targetCharacterName: string;
  relationshipType: string;
  description: string;
  isBidirectional: boolean;
}

export interface CharacterDto {
  id: string;
  projectId: string;
  name: string;
  ageLabel: string;
  genderPresentation: string;
  roleType: CharacterRoleType;
  personality: string;
  backstory: string;
  physicalAppearance: string;
  abilities: string[];
  weaknesses: string[];
  motivations: string;
  developmentArc: string;
  version: number;
  relationships: CharacterRelationshipDto[];
  updatedAt: string;
}

export type DialogueDelivery =
  | "SPEECH"
  | "THOUGHT"
  | "SHOUT"
  | "WHISPER"
  | "NARRATION";

export interface DialogueLineDto {
  id: string;
  sceneId: string;
  characterId: string | null;
  speakerLabel: string;
  lineText: string;
  emotionCue: string;
  deliveryStyle: DialogueDelivery;
  sortOrder: number;
}

export interface SceneDto {
  id: string;
  chapterId: string;
  title: string;
  summary: string;
  proseContent: string;
  tiptapJson: Record<string, unknown> | null;
  wordCount: number;
  sortOrder: number;
  status: "DRAFT" | "IN_REVIEW" | "APPROVED";
  version: number;
  dialogueLines: DialogueLineDto[];
  updatedAt: string;
}

export interface ChapterDto {
  id: string;
  arcId: string;
  chapterNumber: number;
  title: string;
  summary: string;
  status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED";
  sortOrder: number;
  version: number;
  scenes: SceneDto[];
  updatedAt: string;
}

export interface StoryArcDto {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  sortOrder: number;
  version: number;
  chapters: ChapterDto[];
}

export type AssetKind =
  | "CHARACTER_REF"
  | "BACKGROUND"
  | "PANEL"
  | "UPLOAD"
  | "EXPORT";

export interface AssetDto {
  id: string;
  projectId: string;
  assetKind: AssetKind;
  filename: string;
  storageProvider: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  tags: string[];
  isAiGenerated: boolean;
  downloadUrl: string;
  createdAt: string;
}

export interface DocumentVersionDto {
  id: string;
  entityType: "CHAPTER" | "SCENE";
  entityId: string;
  versionNumber: number;
  label: string;
  source: "MANUAL" | "AI_APPROVED" | "RESTORE";
  snapshotPayload: Record<string, unknown>;
  createdByName: string;
  createdAt: string;
}

export interface CommentDto {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  body: string;
  createdAt: string;
}

export interface CommentThreadDto {
  id: string;
  projectId: string;
  targetType: "CHAPTER" | "SCENE" | "PANEL" | "ASSET" | "CHARACTER";
  targetId: string;
  status: "OPEN" | "RESOLVED";
  createdByName: string;
  comments: CommentDto[];
  createdAt: string;
}

/* ─── Phase 3 & 4 Realtime Collaboration & AI Jobs DTOs ─── */

export interface PresenceMemberDto {
  socketId: string;
  userId: string;
  displayName: string;
  avatarColor: string;
  role: RoleKey;
  sceneId: string | null;
  lastSeenAt: string;
}

export interface ActivityEntryDto {
  id: string;
  projectId: string;
  actorName: string;
  actorInitials: string;
  actorColor: string;
  actionType: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type AiJobStatus =
  | "PENDING"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCEL_REQUESTED"
  | "CANCELLED";

export type AiApprovalStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export interface AiGenerationResultDto {
  id: string;
  jobId: string;
  projectId: string;
  capability: AiCapability;
  targetType: "SCENE" | "CHARACTER" | "WORLD" | "DIALOGUE";
  targetId: string | null;
  outputText: string;
  modelName: string;
  promptSummary: string;
  approvalStatus: AiApprovalStatus;
  reviewedByName: string | null;
  reviewNote: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AiGenerationJobDto {
  id: string;
  projectId: string;
  requestedByName: string;
  capability: AiCapability;
  idempotencyKey: string;
  status: AiJobStatus;
  attemptCount: number;
  maxAttempts: number;
  errorCode: string | null;
  errorMessage: string | null;
  inputPayload: Record<string, unknown>;
  result: AiGenerationResultDto | null;
  deduplicated?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface AiEngineHealthDto {
  engineReachable: boolean;
  ollamaReachable: boolean;
  defaultModel: string | null;
  queueConnected: boolean;
  message?: string;
}

/* ─── Phase 5 Visual Studio & Manga Composer DTOs ─── */

export type PageLayoutTemplate =
  | "4-panel-classic"
  | "yonkoma"
  | "action-splash"
  | "dialogue-spread"
  | "blank";

export type BubbleStyle =
  | "SPEECH"
  | "THOUGHT"
  | "SHOUT"
  | "WHISPER"
  | "NARRATION";

export type TailDirection = "LEFT" | "RIGHT" | "BOTTOM" | "NONE";

export interface MangaPanelDto {
  id: string;
  pageId: string;
  assetId: string | null;
  imageUrl: string | null;
  sortOrder: number;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  borderWidth: number;
  borderColor: string;
  bgColor: string;
  cropX: number;
  cropY: number;
  cropScale: number;
}

export interface SpeechBubbleDto {
  id: string;
  pageId: string;
  panelId: string | null;
  characterId: string | null;
  style: BubbleStyle;
  speakerLabel: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tailDirection: TailDirection;
  fontSize: number;
  sortOrder: number;
}

export interface MangaPageDto {
  id: string;
  projectId: string;
  chapterId: string | null;
  pageNumber: number;
  title: string;
  layoutTemplate: PageLayoutTemplate;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  readingDirection: ReadingDirection;
  version: number;
  panels: MangaPanelDto[];
  speechBubbles: SpeechBubbleDto[];
  updatedAt: string;
}

export type VisualCapability =
  | "CHARACTER_IMAGE_GENERATION"
  | "BACKGROUND_GENERATION"
  | "PANEL_GENERATION";

export interface VisualVariationDto {
  id: string;
  jobId: string;
  projectId: string;
  assetId: string | null;
  variationIndex: number;
  seed: number;
  mimeType: string;
  imageUrl: string | null;
  approvalStatus: AiApprovalStatus;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface VisualGenerationJobDto {
  id: string;
  projectId: string;
  requestedByName: string;
  capability: VisualCapability;
  characterId: string | null;
  characterName: string | null;
  referenceAssetIds: string[];
  prompt: string;
  negativePrompt: string;
  width: number;
  height: number;
  steps: number;
  seed: number | null;
  variations: number;
  idempotencyKey: string;
  status: AiJobStatus;
  errorCode: string | null;
  errorMessage: string | null;
  deduplicated?: boolean;
  results: VisualVariationDto[];
  createdAt: string;
  completedAt: string | null;
}

export interface ComfyUiHealthDto {
  engineReachable: boolean;
  configured: boolean;
  reachable: boolean;
  baseUrl?: string;
  message?: string;
}


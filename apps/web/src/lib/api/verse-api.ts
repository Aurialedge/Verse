import type {
  ActivityEntryDto,
  AiCapability,
  AiCapabilityMap,
  AiEngineHealthDto,
  AiGenerationJobDto,
  AiPolicyDto,
  AssetDto,
  ChapterDto,
  CharacterDto,
  CharacterRelationshipDto,
  CharacterRoleType,
  ComfyUiHealthDto,
  CommentDto,
  CommentThreadDto,
  CreationMode,
  DialogueDelivery,
  DialogueLineDto,
  DocumentVersionDto,
  LocationDto,
  LoreCategory,
  LoreEntryDto,
  MangaPageDto,
  MangaPanelDto,
  PageLayoutTemplate,
  ProjectDetailDto,
  ProjectInvitation,
  ProjectMemberDto,
  ReadingDirection,
  RoleKey,
  SceneDto,
  SessionInfoDto,
  SpeechBubbleDto,
  StoryArcDto,
  StoryTimelineDto,
  TimelineEventDto,
  UserProfile,
  VisualCapability,
  VisualGenerationJobDto,
  WorldDto,
} from "@verse/shared-types";
import {
  MOCK_ACTIVITY,
  MOCK_INVITATIONS,
  MOCK_PROJECTS,
  MOCK_TEMPLATES,
  MOCK_USER,
} from "@/lib/mock/mock-data";
import { apiRequest } from "./http-client";

/**
 * Typed VERSE API client targeting the real NestJS `/api/v1` backend.
 *
 * Explicitly separates:
 * - Real network methods (`verseApi.*`) — zero fake fallbacks; real errors surface cleanly.
 * - Optional local preview bootstrap (`apiBootstrap.*`) — static templates & Phase 1 preview seed.
 */
export const verseApi = {
  health: {
    check: () => apiRequest<{ status: string; service: string }>("/health", { skipAuthRefresh: true }),
    ready: () => apiRequest<{ status: string; checks: { postgres: string; redis: string } }>("/health/ready", { skipAuthRefresh: true }),
  },

  auth: {
    register: (body: { email: string; password: string; displayName: string }) =>
      apiRequest<{ user: UserProfile; csrfToken: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string; rememberMe?: boolean }) =>
      apiRequest<{ user: UserProfile; csrfToken: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" }),
    me: () => apiRequest<{ user: UserProfile }>("/auth/me"),
    forgotPassword: (email: string) =>
      apiRequest<{ accepted: boolean }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    resetPassword: (token: string, newPassword: string) =>
      apiRequest<{ reset: boolean }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword }),
      }),
  },

  users: {
    updateProfile: (patch: Partial<UserProfile>) =>
      apiRequest<UserProfile>("/users/me/profile", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    listSessions: () => apiRequest<SessionInfoDto[]>("/users/me/sessions"),
    revokeSession: (sessionId: string) =>
      apiRequest<void>(`/users/me/sessions/${sessionId}`, { method: "DELETE" }),
  },

  projects: {
    list: (params?: { search?: string; mode?: string; genre?: string }) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.mode && params.mode !== "ALL") qs.set("mode", params.mode);
      if (params?.genre && params.genre !== "ALL") qs.set("genre", params.genre);
      const q = qs.toString();
      return apiRequest<ProjectDetailDto[]>(`/projects${q ? `?${q}` : ""}`);
    },
    get: (projectId: string) => apiRequest<ProjectDetailDto>(`/projects/${projectId}`),
    create: (body: {
      title: string;
      description?: string;
      genre?: string;
      coverImage?: string;
      creationMode: CreationMode;
      readingDirection: ReadingDirection;
      aiCapabilities?: AiCapabilityMap;
      worldName?: string;
      worldSetting?: string;
    }) =>
      apiRequest<ProjectDetailDto>("/projects", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      projectId: string,
      body: {
        title?: string;
        description?: string;
        genre?: string;
        readingDirection?: ReadingDirection;
        expectedVersion: number;
      }
    ) =>
      apiRequest<ProjectDetailDto>(`/projects/${projectId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    delete: (projectId: string, confirmTitle: string) =>
      apiRequest<void>(`/projects/${projectId}`, {
        method: "DELETE",
        body: JSON.stringify({ confirmTitle }),
      }),
    getAiPolicy: (projectId: string) =>
      apiRequest<AiPolicyDto>(`/projects/${projectId}/ai-policy`),
    updateAiPolicy: (
      projectId: string,
      body: {
        creationMode: CreationMode;
        capabilities?: AiCapabilityMap;
        expectedVersion: number;
        reason?: string;
      }
    ) =>
      apiRequest<AiPolicyDto & { cancelledJobs: number; flaggedProcessingJobs: number }>(
        `/projects/${projectId}/ai-policy`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      ),
    listMembers: (projectId: string) =>
      apiRequest<ProjectMemberDto[]>(`/projects/${projectId}/members`),
    inviteMember: (
      projectId: string,
      body: { email: string; roleKey: Exclude<RoleKey, "OWNER">; expiresInDays?: number }
    ) =>
      apiRequest<{ id: string; inviteToken: string; expiresAt: string }>(
        `/projects/${projectId}/invitations`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    changeMemberRole: (projectId: string, userId: string, roleKey: RoleKey) =>
      apiRequest<{ id: string; userId: string; role: RoleKey }>(
        `/projects/${projectId}/members/${userId}`,
        { method: "PATCH", body: JSON.stringify({ roleKey }) }
      ),
    removeMember: (projectId: string, userId: string) =>
      apiRequest<void>(`/projects/${projectId}/members/${userId}`, {
        method: "DELETE",
      }),
    activity: (projectId: string) =>
      apiRequest<ActivityEntryDto[]>(`/projects/${projectId}/activity`),
  },

  ai: {
    health: (projectId: string) =>
      apiRequest<AiEngineHealthDto>(`/projects/${projectId}/ai/health`),
    listJobs: (projectId: string) =>
      apiRequest<AiGenerationJobDto[]>(`/projects/${projectId}/ai/jobs`),
    createJob: (
      projectId: string,
      body: {
        capability: AiCapability;
        prompt: string;
        targetType?: "SCENE" | "CHARACTER" | "WORLD" | "DIALOGUE";
        targetId?: string | null;
        context?: Record<string, string>;
        idempotencyKey?: string;
      }
    ) =>
      apiRequest<AiGenerationJobDto>(`/projects/${projectId}/ai/jobs`, {
        method: "POST",
        headers: body.idempotencyKey
          ? { "Idempotency-Key": body.idempotencyKey }
          : undefined,
        body: JSON.stringify(body),
      }),
    approveResult: (
      projectId: string,
      resultId: string,
      body: { applyMode: "APPEND" | "REPLACE"; reviewNote?: string }
    ) =>
      apiRequest<{ id: string; approvalStatus: string; appliedToSceneVersion: number | null }>(
        `/projects/${projectId}/ai/results/${resultId}/approve`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    rejectResult: (projectId: string, resultId: string, reviewNote?: string) =>
      apiRequest<{ id: string; approvalStatus: string }>(
        `/projects/${projectId}/ai/results/${resultId}/reject`,
        { method: "POST", body: JSON.stringify({ reviewNote: reviewNote ?? "" }) }
      ),
    recoverStaleJobs: (projectId: string) =>
      apiRequest<{ requeued: number; failed: number }>(
        `/projects/${projectId}/ai/jobs/recover`,
        { method: "POST" }
      ),
  },

  invitations: {
    pending: () => apiRequest<ProjectInvitation[]>("/invitations/pending"),
    accept: (token: string) =>
      apiRequest<{ status: string; projectId: string }>(`/invitations/${token}/accept`, {
        method: "POST",
      }),
    decline: (token: string) =>
      apiRequest<{ status: string; projectId: string }>(`/invitations/${token}/decline`, {
        method: "POST",
      }),
  },

  universe: {
    getWorld: (projectId: string) =>
      apiRequest<WorldDto>(`/projects/${projectId}/world`),
    updateWorld: (
      projectId: string,
      body: Partial<Omit<WorldDto, "id" | "projectId" | "version" | "updatedAt">> & {
        expectedVersion: number;
      }
    ) =>
      apiRequest<WorldDto>(`/projects/${projectId}/world`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    listLore: (projectId: string) =>
      apiRequest<LoreEntryDto[]>(`/projects/${projectId}/lore`),
    createLore: (
      projectId: string,
      body: { title: string; category: LoreCategory; content: string; tags?: string[] }
    ) =>
      apiRequest<LoreEntryDto>(`/projects/${projectId}/lore`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deleteLore: (projectId: string, loreId: string) =>
      apiRequest<void>(`/projects/${projectId}/lore/${loreId}`, {
        method: "DELETE",
      }),
    listTimelines: (projectId: string) =>
      apiRequest<StoryTimelineDto[]>(`/projects/${projectId}/timelines`),
    createTimeline: (
      projectId: string,
      body: { name: string; eraLabel?: string }
    ) =>
      apiRequest<StoryTimelineDto>(`/projects/${projectId}/timelines`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    addTimelineEvent: (
      projectId: string,
      timelineId: string,
      body: { title: string; dateLabel?: string; summary?: string }
    ) =>
      apiRequest<TimelineEventDto>(
        `/projects/${projectId}/timelines/${timelineId}/events`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    listLocations: (projectId: string) =>
      apiRequest<LocationDto[]>(`/projects/${projectId}/locations`),
    createLocation: (
      projectId: string,
      body: { name: string; region?: string; atmosphere?: string; description?: string }
    ) =>
      apiRequest<LocationDto>(`/projects/${projectId}/locations`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateLocation: (
      projectId: string,
      locationId: string,
      body: {
        name?: string;
        region?: string;
        atmosphere?: string;
        description?: string;
        expectedVersion?: number;
      }
    ) =>
      apiRequest<LocationDto>(`/projects/${projectId}/locations/${locationId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    deleteLocation: (projectId: string, locationId: string) =>
      apiRequest<void>(`/projects/${projectId}/locations/${locationId}`, {
        method: "DELETE",
      }),
  },

  characters: {
    list: (projectId: string) =>
      apiRequest<CharacterDto[]>(`/projects/${projectId}/characters`),
    create: (
      projectId: string,
      body: {
        name: string;
        ageLabel?: string;
        genderPresentation?: string;
        roleType?: CharacterRoleType;
        personality?: string;
        backstory?: string;
        physicalAppearance?: string;
        abilities?: string[];
        weaknesses?: string[];
        motivations?: string;
        developmentArc?: string;
      }
    ) =>
      apiRequest<CharacterDto>(`/projects/${projectId}/characters`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      projectId: string,
      characterId: string,
      body: Partial<Omit<CharacterDto, "id" | "projectId" | "version" | "relationships" | "updatedAt">> & {
        expectedVersion: number;
      }
    ) =>
      apiRequest<CharacterDto>(`/projects/${projectId}/characters/${characterId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    remove: (projectId: string, characterId: string) =>
      apiRequest<void>(`/projects/${projectId}/characters/${characterId}`, {
        method: "DELETE",
      }),
    addRelationship: (
      projectId: string,
      characterId: string,
      body: {
        targetCharacterId: string;
        relationshipType: string;
        description?: string;
      }
    ) =>
      apiRequest<CharacterRelationshipDto>(
        `/projects/${projectId}/characters/${characterId}/relationships`,
        { method: "POST", body: JSON.stringify(body) }
      ),
  },

  story: {
    getTree: (projectId: string) =>
      apiRequest<StoryArcDto[]>(`/projects/${projectId}/story/tree`),
    createArc: (projectId: string, body: { title: string; summary?: string }) =>
      apiRequest<StoryArcDto>(`/projects/${projectId}/story/arcs`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createChapter: (
      projectId: string,
      arcId: string,
      body: { title: string; summary?: string }
    ) =>
      apiRequest<ChapterDto>(`/projects/${projectId}/story/arcs/${arcId}/chapters`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createScene: (
      projectId: string,
      chapterId: string,
      body: { title: string; summary?: string }
    ) =>
      apiRequest<SceneDto>(
        `/projects/${projectId}/story/chapters/${chapterId}/scenes`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    updateScene: (
      projectId: string,
      sceneId: string,
      body: {
        title?: string;
        summary?: string;
        proseContent?: string;
        tiptapJson?: Record<string, unknown> | null;
        status?: "DRAFT" | "IN_REVIEW" | "APPROVED";
        expectedVersion: number;
      }
    ) =>
      apiRequest<SceneDto>(`/projects/${projectId}/story/scenes/${sceneId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    addDialogue: (
      projectId: string,
      sceneId: string,
      body: {
        speakerLabel: string;
        lineText: string;
        emotionCue?: string;
        deliveryStyle?: DialogueDelivery;
      }
    ) =>
      apiRequest<DialogueLineDto>(
        `/projects/${projectId}/story/scenes/${sceneId}/dialogues`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    deleteDialogue: (projectId: string, lineId: string) =>
      apiRequest<void>(`/projects/${projectId}/story/dialogues/${lineId}`, {
        method: "DELETE",
      }),
    listVersions: (projectId: string, sceneId: string) =>
      apiRequest<DocumentVersionDto[]>(
        `/projects/${projectId}/story/scenes/${sceneId}/versions`
      ),
    createSnapshot: (projectId: string, sceneId: string, label: string) =>
      apiRequest<DocumentVersionDto>(
        `/projects/${projectId}/story/scenes/${sceneId}/versions`,
        { method: "POST", body: JSON.stringify({ label }) }
      ),
    restoreVersion: (projectId: string, sceneId: string, versionId: string) =>
      apiRequest<SceneDto>(
        `/projects/${projectId}/story/scenes/${sceneId}/versions/${versionId}/restore`,
        { method: "POST" }
      ),
  },

  assets: {
    list: (projectId: string) =>
      apiRequest<AssetDto[]>(`/projects/${projectId}/assets`),
    upload: (projectId: string, file: File, assetKind: string, tags: string) => {
      const form = new FormData();
      form.append("file", file);
      form.append("assetKind", assetKind);
      form.append("tags", tags);
      return apiRequest<AssetDto>(`/projects/${projectId}/assets`, {
        method: "POST",
        body: form,
      });
    },
    remove: (projectId: string, assetId: string) =>
      apiRequest<void>(`/projects/${projectId}/assets/${assetId}`, {
        method: "DELETE",
      }),
  },

  comments: {
    list: (projectId: string, targetType?: string, targetId?: string) => {
      const qs = new URLSearchParams();
      if (targetType) qs.set("targetType", targetType);
      if (targetId) qs.set("targetId", targetId);
      const q = qs.toString();
      return apiRequest<CommentThreadDto[]>(
        `/projects/${projectId}/comments${q ? `?${q}` : ""}`
      );
    },
    createThread: (
      projectId: string,
      body: {
        targetType: "CHAPTER" | "SCENE" | "PANEL" | "ASSET" | "CHARACTER";
        targetId: string;
        body: string;
      }
    ) =>
      apiRequest<CommentThreadDto>(`/projects/${projectId}/comments`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    reply: (projectId: string, threadId: string, body: string) =>
      apiRequest<CommentDto>(
        `/projects/${projectId}/comments/${threadId}/replies`,
        { method: "POST", body: JSON.stringify({ body }) }
      ),
    setStatus: (
      projectId: string,
      threadId: string,
      status: "OPEN" | "RESOLVED"
    ) =>
      apiRequest<{ id: string; status: string }>(
        `/projects/${projectId}/comments/${threadId}/status`,
        { method: "PATCH", body: JSON.stringify({ status }) }
      ),
  },

  visual: {
    health: (projectId: string) =>
      apiRequest<ComfyUiHealthDto>(`/projects/${projectId}/visual/health`),
    listJobs: (projectId: string) =>
      apiRequest<VisualGenerationJobDto[]>(`/projects/${projectId}/visual/jobs`),
    createJob: (
      projectId: string,
      body: {
        capability: VisualCapability;
        characterId?: string | null;
        referenceAssetIds?: string[];
        prompt: string;
        negativePrompt?: string;
        width?: number;
        height?: number;
        steps?: number;
        variations?: number;
        seed?: number | null;
        idempotencyKey?: string;
      }
    ) =>
      apiRequest<VisualGenerationJobDto>(`/projects/${projectId}/visual/jobs`, {
        method: "POST",
        headers: body.idempotencyKey
          ? { "Idempotency-Key": body.idempotencyKey }
          : undefined,
        body: JSON.stringify(body),
      }),
    approveVariation: (projectId: string, variationId: string) =>
      apiRequest<{ id: string; approvalStatus: string; assetId: string | null }>(
        `/projects/${projectId}/visual/variations/${variationId}/approve`,
        { method: "POST" }
      ),
    rejectVariation: (projectId: string, variationId: string) =>
      apiRequest<{ id: string; approvalStatus: string }>(
        `/projects/${projectId}/visual/variations/${variationId}/reject`,
        { method: "POST" }
      ),
  },

  pages: {
    list: (projectId: string) =>
      apiRequest<MangaPageDto[]>(`/projects/${projectId}/pages`),
    create: (
      projectId: string,
      body: {
        title?: string;
        layoutTemplate: PageLayoutTemplate;
        readingDirection?: ReadingDirection;
      }
    ) =>
      apiRequest<MangaPageDto>(`/projects/${projectId}/pages`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    saveComposition: (
      projectId: string,
      pageId: string,
      body: {
        title?: string;
        layoutTemplate?: PageLayoutTemplate;
        backgroundColor?: string;
        readingDirection?: ReadingDirection;
        expectedVersion: number;
        panels: Array<Omit<MangaPanelDto, "pageId" | "imageUrl">>;
        speechBubbles: Array<Omit<SpeechBubbleDto, "pageId">>;
      }
    ) =>
      apiRequest<MangaPageDto>(`/projects/${projectId}/pages/${pageId}/composition`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    remove: (projectId: string, pageId: string) =>
      apiRequest<void>(`/projects/${projectId}/pages/${pageId}`, {
        method: "DELETE",
      }),
  },
};

export const apiBootstrap = {
  getSeedState() {
    return {
      user: MOCK_USER,
      projects: MOCK_PROJECTS,
      invitations: MOCK_INVITATIONS,
      activity: MOCK_ACTIVITY,
    };
  },
  getProjectTemplates() {
    return MOCK_TEMPLATES;
  },
};

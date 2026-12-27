import type {
  AiCapabilityMap,
  AiPolicyDto,
  CreationMode,
  ProjectDetailDto,
  ProjectInvitation,
  ProjectMemberDto,
  ReadingDirection,
  RoleKey,
  SessionInfoDto,
  UserProfile,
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

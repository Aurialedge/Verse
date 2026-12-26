"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  ActivityItem,
  AiCapabilityMap,
  CreationMode,
  ProjectInvitation,
  ProjectSummary,
  ReadingDirection,
  UserProfile,
} from "@verse/shared-types";
import { DEFAULT_CAPABILITIES_BY_MODE } from "@verse/shared-types";
import {
  SEED_ACTIVITY,
  SEED_INVITATIONS,
  SEED_PROJECTS,
  SEED_USER,
} from "@/lib/seed-data";
import { getInitials, slugify } from "@/lib/utils";

/**
 * Typed client-side workspace store for Phase 1 (Frontend Foundation).
 * All mutations mirror the /api/v1 contract so Phase 2 can swap directly
 * to NestJS + PostgreSQL persistence via TanStack Query without refactoring UI.
 */
interface VerseWorkspaceState {
  isAuthenticated: boolean;
  user: UserProfile | null;
  projects: ProjectSummary[];
  invitations: ProjectInvitation[];
  activity: ActivityItem[];
  commandPaletteOpen: boolean;
  sidebarCollapsed: boolean;

  setCommandPaletteOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  login: (email: string) => void;
  signup: (displayName: string, email: string) => void;
  logout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;

  createProject: (input: {
    title: string;
    description: string;
    genre: string;
    coverImage: string;
    creationMode: CreationMode;
    readingDirection: ReadingDirection;
    aiCapabilities: AiCapabilityMap;
    worldName: string;
    worldSetting: string;
  }) => ProjectSummary;
  updateProject: (projectId: string, patch: Partial<ProjectSummary>) => void;
  deleteProject: (projectId: string) => void;

  respondInvitation: (id: string, status: "ACCEPTED" | "DECLINED") => void;
}

export const useVerseStore = create<VerseWorkspaceState>()(
  persist(
    (set, get) => ({
      isAuthenticated: true,
      user: SEED_USER,
      projects: SEED_PROJECTS,
      invitations: SEED_INVITATIONS,
      activity: SEED_ACTIVITY,
      commandPaletteOpen: false,
      sidebarCollapsed: false,

      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

      login: (email) =>
        set((state) => ({
          isAuthenticated: true,
          user: state.user
            ? { ...state.user, email }
            : { ...SEED_USER, email },
        })),

      signup: (displayName, email) =>
        set({
          isAuthenticated: true,
          user: {
            ...SEED_USER,
            id: `usr-${Date.now()}`,
            displayName,
            email,
            handle: slugify(displayName).replace(/-/g, "."),
            onboardingCompleted: false,
          },
        }),

      logout: () => set({ isAuthenticated: false }),

      updateProfile: (patch) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : null,
        })),

      createProject: (input) => {
        const currentUser = get().user ?? SEED_USER;
        const id = `prj-${slugify(input.title)}-${Date.now().toString(36)}`;
        const now = new Date().toISOString();
        const project: ProjectSummary = {
          id,
          title: input.title,
          slug: slugify(input.title),
          description: input.description,
          genre: input.genre,
          coverImage: input.coverImage,
          creationMode: input.creationMode,
          readingDirection: input.readingDirection,
          status: "ACTIVE",
          role: "OWNER",
          aiCapabilities:
            input.creationMode === "LIMITED_AI"
              ? input.aiCapabilities
              : { ...DEFAULT_CAPABILITIES_BY_MODE[input.creationMode] },
          worldName: input.worldName || `${input.title} Universe`,
          worldSetting: input.worldSetting,
          counts: {
            arcs: 1,
            chapters: 1,
            scenes: 0,
            characters: 0,
            locations: 0,
            pages: 1,
            assets: 0,
            pendingReviews: 0,
          },
          collaborators: [
            {
              id: currentUser.id,
              name: currentUser.displayName,
              initials: getInitials(currentUser.displayName) || "CR",
              role: "OWNER",
              color: currentUser.avatarColor,
              online: true,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };

        const activityEntry: ActivityItem = {
          id: `act-${Date.now()}`,
          projectId: project.id,
          projectTitle: project.title,
          actorName: currentUser.displayName,
          actorInitials: getInitials(currentUser.displayName) || "CR",
          actorColor: currentUser.avatarColor,
          action: "created project",
          target: `${project.title} (${
            project.creationMode === "CREATOR"
              ? "Creator Mode"
              : project.creationMode === "AI_ASSISTANCE"
                ? "AI Assistance"
                : "Limited AI"
          })`,
          timestamp: now,
          category: "policy",
        };

        set((state) => ({
          projects: [project, ...state.projects],
          activity: [activityEntry, ...state.activity],
        }));
        return project;
      },

      updateProject: (projectId, patch) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId
              ? { ...p, ...patch, updatedAt: new Date().toISOString() }
              : p
          ),
        })),

      deleteProject: (projectId) =>
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== projectId),
        })),

      respondInvitation: (id, status) => {
        const invite = get().invitations.find((inv) => inv.id === id);
        if (!invite) return;

        set((state) => {
          const updatedInvitations = state.invitations.map((inv) =>
            inv.id === id ? { ...inv, status } : inv
          );
          if (status !== "ACCEPTED") {
            return { invitations: updatedInvitations };
          }
          const alreadyExists = state.projects.some(
            (p) => p.id === invite.projectId
          );
          const now = new Date().toISOString();
          const newProject: ProjectSummary | null = alreadyExists
            ? null
            : {
                id: invite.projectId,
                title: invite.projectTitle,
                slug: slugify(invite.projectTitle),
                description: `Collaborative project invited by ${invite.invitedBy}.`,
                genre: "Collaborative",
                coverImage: invite.projectCover,
                creationMode: invite.creationMode,
                readingDirection: "RTL",
                status: "ACTIVE",
                role: invite.role,
                aiCapabilities: {
                  ...DEFAULT_CAPABILITIES_BY_MODE[invite.creationMode],
                },
                worldName: `${invite.projectTitle} World`,
                worldSetting: "Shared collaborative manga universe.",
                counts: {
                  arcs: 1,
                  chapters: 2,
                  scenes: 6,
                  characters: 4,
                  locations: 3,
                  pages: 10,
                  assets: 14,
                  pendingReviews: 1,
                },
                collaborators: [
                  {
                    id: "inv-owner",
                    name: invite.invitedBy,
                    initials: getInitials(invite.invitedBy),
                    role: "OWNER",
                    color: "#5B9CF5",
                    online: true,
                  },
                ],
                updatedAt: now,
                createdAt: now,
              };

          return {
            invitations: updatedInvitations,
            projects: newProject ? [newProject, ...state.projects] : state.projects,
          };
        });
      },
    }),
    {
      name: "verse-studio-preview-v1",
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        projects: state.projects,
        invitations: state.invitations,
        activity: state.activity,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);

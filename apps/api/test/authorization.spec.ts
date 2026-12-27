import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  type AiCapability,
} from "@verse/shared-types";
import { AuthorizationService } from "../src/modules/authorization/authorization.module";
import { ApiException } from "../src/common/errors/api-error";

describe("AuthorizationService — RBAC, Isolation & 3-Mode AI Policy", () => {
  const makeMocks = () => {
    const prisma = {
      projectMember: { findUnique: jest.fn() },
      mangaProject: { findUnique: jest.fn() },
    };
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      setEx: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const audit = {
      logAudit: jest.fn().mockResolvedValue({}),
      logActivity: jest.fn().mockResolvedValue({}),
    };
    const service = new AuthorizationService(
      prisma as never,
      redis as never,
      audit as never
    );
    return { prisma, redis, audit, service };
  };

  it("denies access when user is not a member of the target project (tenant isolation)", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectMember.findUnique.mockResolvedValue(null);

    await expect(
      service.resolveProjectAuth("prj-secret", "usr-outsider")
    ).rejects.toMatchObject({ code: "NOT_PROJECT_MEMBER" });
  });

  it("denies access when member has been removed", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectMember.findUnique.mockResolvedValue({
      projectId: "prj-1",
      removedAt: new Date(),
      project: { id: "prj-1", creationMode: "CREATOR", deletedAt: null },
      role: { key: "WRITER", rolePermissions: [] },
    });

    await expect(
      service.resolveProjectAuth("prj-1", "usr-removed")
    ).rejects.toBeInstanceOf(ApiException);
  });

  it("grants OWNER all permissions and restricts VIEWER to project.read only", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.OWNER.length).toBe(ALL_PERMISSIONS.length);
    expect(DEFAULT_ROLE_PERMISSIONS.VIEWER).toEqual(["project.read"]);
    expect(DEFAULT_ROLE_PERMISSIONS.ADMIN).not.toContain("project.delete");
    expect(DEFAULT_ROLE_PERMISSIONS.ADMIN).not.toContain("project.policy.update");
  });

  it("blocks EVERY AI capability under CREATOR mode and records AI_DENIED audit log", async () => {
    const { prisma, audit, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-creator",
      creationMode: "CREATOR",
      deletedAt: null,
      aiPolicy: null,
    });

    const caps: AiCapability[] = [
      "STORY_GENERATION",
      "CHARACTER_GENERATION",
      "DIALOGUE_ASSISTANCE",
      "PLOT_ANALYSIS",
      "GRAMMAR_ASSISTANCE",
      "CHARACTER_IMAGE_GENERATION",
      "BACKGROUND_GENERATION",
      "PANEL_GENERATION",
      "CONTINUITY_CHECKS",
    ];

    for (const capability of caps) {
      await expect(
        service.assertAiCapabilityAllowed({
          projectId: "prj-creator",
          actorId: "usr-1",
          capability,
        })
      ).rejects.toMatchObject({ code: "AI_DISABLED_IN_CREATOR_MODE" });
    }
    expect(audit.logAudit).toHaveBeenCalledTimes(9);
  });

  it("enforces individual capability toggles strictly under LIMITED_AI mode", async () => {
    const { prisma, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-limited",
      creationMode: "LIMITED_AI",
      deletedAt: null,
      aiPolicy: {
        storyGeneration: false,
        characterGeneration: false,
        dialogueAssistance: false,
        plotAnalysis: false,
        grammarAssistance: true,
        characterImageGeneration: true,
        backgroundGeneration: true,
        panelGeneration: false,
        continuityChecks: true,
      },
    });

    await expect(
      service.assertAiCapabilityAllowed({
        projectId: "prj-limited",
        actorId: "usr-1",
        capability: "BACKGROUND_GENERATION",
      })
    ).resolves.toBeUndefined();

    await expect(
      service.assertAiCapabilityAllowed({
        projectId: "prj-limited",
        actorId: "usr-1",
        capability: "PANEL_GENERATION",
      })
    ).rejects.toMatchObject({ code: "AI_CAPABILITY_DISABLED" });

    await expect(
      service.assertAiCapabilityAllowed({
        projectId: "prj-limited",
        actorId: "usr-1",
        capability: "STORY_GENERATION",
      })
    ).rejects.toMatchObject({ code: "AI_CAPABILITY_DISABLED" });
  });

  it("permits all capabilities under AI_ASSISTANCE mode", async () => {
    const { prisma, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-ai",
      creationMode: "AI_ASSISTANCE",
      deletedAt: null,
      aiPolicy: null,
    });

    await expect(
      service.assertAiCapabilityAllowed({
        projectId: "prj-ai",
        actorId: "usr-1",
        capability: "PANEL_GENERATION",
      })
    ).resolves.toBeUndefined();
  });
});

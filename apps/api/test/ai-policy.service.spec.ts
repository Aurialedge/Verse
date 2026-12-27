import { DEFAULT_CAPABILITIES_BY_MODE } from "@verse/shared-types";
import { AiPolicyService } from "../src/modules/ai-policy/ai-policy.module";

describe("AiPolicyService — Optimistic Concurrency & Safe Mode Transitions", () => {
  const makeMocks = () => {
    const tx = {
      mangaProject: {
        update: jest.fn().mockResolvedValue({ id: "prj-1", creationMode: "CREATOR" }),
      },
      aiPolicy: {
        update: jest.fn().mockResolvedValue({
          id: "pol-1",
          storyGeneration: false,
          characterGeneration: false,
          dialogueAssistance: false,
          plotAnalysis: false,
          grammarAssistance: false,
          characterImageGeneration: false,
          backgroundGeneration: false,
          panelGeneration: false,
          continuityChecks: false,
          version: 2,
          updatedAt: new Date(),
        }),
      },
      aiGenerationJob: {
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 3 })
          .mockResolvedValueOnce({ count: 1 }),
      },
    };
    const prisma = {
      mangaProject: { findUnique: jest.fn() },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const audit = {
      logAudit: jest.fn().mockResolvedValue({}),
      logActivity: jest.fn().mockResolvedValue({}),
    };
    const authz = {
      invalidateMemberCache: jest.fn().mockResolvedValue(undefined),
    };
    const service = new AiPolicyService(prisma as never, audit as never, authz as never);
    return { prisma, tx, audit, authz, service };
  };

  it("returns VERSION_CONFLICT when expectedVersion is stale", async () => {
    const { prisma, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-1",
      creationMode: "AI_ASSISTANCE",
      deletedAt: null,
      aiPolicy: { id: "pol-1", version: 5 },
    });

    await expect(
      service.updatePolicy({
        projectId: "prj-1",
        actorId: "usr-owner",
        dto: { creationMode: "CREATOR", expectedVersion: 4 },
      })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
  });

  it("audits mode transition to CREATOR and safely cancels queued / flags running jobs", async () => {
    const { prisma, tx, audit, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-1",
      creationMode: "AI_ASSISTANCE",
      deletedAt: null,
      aiPolicy: {
        id: "pol-1",
        version: 1,
        storyGeneration: true,
        characterGeneration: true,
        dialogueAssistance: true,
        plotAnalysis: true,
        grammarAssistance: true,
        characterImageGeneration: true,
        backgroundGeneration: true,
        panelGeneration: true,
        continuityChecks: true,
      },
    });

    const result = await service.updatePolicy({
      projectId: "prj-1",
      actorId: "usr-owner",
      dto: {
        creationMode: "CREATOR",
        expectedVersion: 1,
        reason: "Switching to manual ink workflow",
      },
    });

    expect(result.creationMode).toBe("CREATOR");
    expect(result.capabilities).toEqual(DEFAULT_CAPABILITIES_BY_MODE.CREATOR);
    expect(result.cancelledJobs).toBe(3);
    expect(result.flaggedProcessingJobs).toBe(1);
    expect(tx.aiGenerationJob.updateMany).toHaveBeenCalledTimes(2);
    expect(audit.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "MODE_CHANGED",
        projectId: "prj-1",
        actorId: "usr-owner",
      })
    );
  });
});

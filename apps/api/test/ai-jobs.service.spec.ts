import { AiJobsService } from "../src/modules/ai-jobs/ai-jobs.module";
import { ApiException } from "../src/common/errors/api-error";
import { HttpStatus } from "@nestjs/common";

const makeAudit = () => ({
  logAudit: jest.fn().mockResolvedValue({}),
  logActivity: jest.fn().mockResolvedValue({}),
});

describe("AiJobsService — Policy Enforcement, Idempotency, Recovery & Approval Gate", () => {
  const makeFixture = () => {
    const prisma = {
      aiGenerationJob: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      aiGenerationResult: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      scene: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      character: {
        findFirst: jest.fn(),
      },
      documentVersion: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: typeof prisma) => Promise<unknown>)(prisma);
      return Promise.all(arg as Promise<unknown>[]);
    });
    const authz = {
      assertAiCapabilityAllowed: jest.fn().mockResolvedValue(undefined),
    };
    const audit = makeAudit();
    const engine = {
      checkHealth: jest.fn().mockResolvedValue({
        engineReachable: true,
        ollamaReachable: true,
        defaultModel: "llama3.2:3b",
      }),
      generateText: jest.fn().mockResolvedValue({
        outputText: "A sharp silence hangs over the rain-soaked bridge.",
        model: "llama3.2:3b",
      }),
    };
    const service = new AiJobsService(
      prisma as never,
      authz as never,
      audit as never,
      engine as never
    );
    return { prisma, authz, audit, engine, service };
  };

  it("blocks unauthorized AI requests under Creator Mode and Limited AI policies", async () => {
    const { authz, prisma, service } = makeFixture();
    authz.assertAiCapabilityAllowed.mockRejectedValueOnce(
      new ApiException("AI_DISABLED_IN_CREATOR_MODE", "Blocked", HttpStatus.FORBIDDEN)
    );

    await expect(
      service.enqueueJob({
        projectId: "prj-creator",
        actorId: "usr-1",
        permissions: ["ai.story.invoke"],
        dto: {
          capability: "STORY_GENERATION",
          prompt: "Write beat",
          targetType: "SCENE",
          context: {},
          temperature: 0.7,
          maxTokens: 512,
        },
      })
    ).rejects.toMatchObject({ code: "AI_DISABLED_IN_CREATOR_MODE" });
    expect(prisma.aiGenerationJob.create).not.toHaveBeenCalled();

    // Missing RBAC role permission (e.g., VIEWER / ILLUSTRATOR invoking story gen)
    await expect(
      service.enqueueJob({
        projectId: "prj-ai",
        actorId: "usr-viewer",
        permissions: ["project.read"],
        dto: {
          capability: "STORY_GENERATION",
          prompt: "Write beat",
          targetType: "SCENE",
          context: {},
          temperature: 0.7,
          maxTokens: 512,
        },
      })
    ).rejects.toMatchObject({ code: "INSUFFICIENT_PERMISSION" });
  });

  it("deduplicates repeated job requests sharing the same idempotencyKey", async () => {
    const now = new Date();
    const { prisma, service } = makeFixture();
    prisma.aiGenerationJob.findUnique.mockResolvedValue({
      id: "job-existing",
      projectId: "prj-1",
      capability: "DIALOGUE_ASSISTANCE",
      idempotencyKey: "req-abc-123",
      status: "QUEUED",
      attemptCount: 0,
      maxAttempts: 3,
      errorCode: null,
      errorMessage: null,
      inputPayload: {},
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      requestedBy: { profile: { displayName: "Aki" } },
      result: null,
    });

    const job = await service.enqueueJob({
      projectId: "prj-1",
      actorId: "usr-1",
      permissions: ["ai.story.invoke"],
      headerIdempotencyKey: "req-abc-123",
      dto: {
        capability: "DIALOGUE_ASSISTANCE",
        prompt: "Tighten line",
        targetType: "SCENE",
        context: {},
        temperature: 0.7,
        maxTokens: 256,
      },
    });

    expect(job.id).toBe("job-existing");
    expect(job.deduplicated).toBe(true);
    expect(prisma.aiGenerationJob.create).not.toHaveBeenCalled();
  });

  it("rejects enqueueing a job targeting a scene from another project", async () => {
    const { prisma, service } = makeFixture();
    prisma.aiGenerationJob.findUnique.mockResolvedValue(null);
    prisma.scene.findFirst.mockResolvedValue(null);

    await expect(
      service.enqueueJob({
        projectId: "prj-a",
        actorId: "usr-1",
        permissions: ["ai.story.invoke"],
        dto: {
          capability: "STORY_GENERATION",
          prompt: "Beat",
          targetType: "SCENE",
          targetId: "scene-from-prj-b",
          context: {},
          temperature: 0.7,
          maxTokens: 256,
        },
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    prisma.character.findFirst.mockResolvedValue(null);
    await expect(
      service.enqueueJob({
        projectId: "prj-a",
        actorId: "usr-1",
        permissions: ["ai.story.invoke"],
        dto: {
          capability: "CHARACTER_GENERATION",
          prompt: "Sheet",
          targetType: "CHARACTER",
          targetId: "char-from-prj-b",
          context: {},
          temperature: 0.7,
          maxTokens: 256,
        },
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("writes PENDING_REVIEW output and never mutates canonical scene during worker execution", async () => {
    const { prisma, engine, service } = makeFixture();
    prisma.aiGenerationJob.findUnique
      .mockResolvedValueOnce({
        id: "job-1",
        projectId: "prj-1",
        requestedById: "usr-1",
        capability: "STORY_GENERATION",
        status: "QUEUED",
        attemptCount: 0,
        maxAttempts: 3,
        inputPayload: { prompt: "Draft rain beat", targetType: "SCENE", targetId: "sc-1" },
      })
      .mockResolvedValueOnce({ status: "PROCESSING" });
    prisma.aiGenerationJob.update.mockResolvedValue({});
    prisma.aiGenerationResult.create.mockResolvedValue({});

    await service.processJob("job-1");

    expect(engine.generateText).toHaveBeenCalledTimes(1);
    expect(prisma.aiGenerationResult.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          approvalStatus: "PENDING_REVIEW",
        }),
      })
    );
    expect(prisma.scene.update).not.toHaveBeenCalled();
  });

  it("cancels job if project switched to Creator Mode before execution", async () => {
    const { prisma, authz, engine, service } = makeFixture();
    prisma.aiGenerationJob.findUnique.mockResolvedValue({
      id: "job-revoked",
      projectId: "prj-1",
      requestedById: "usr-1",
      capability: "STORY_GENERATION",
      status: "QUEUED",
      attemptCount: 0,
      maxAttempts: 3,
      inputPayload: {},
    });
    authz.assertAiCapabilityAllowed.mockRejectedValueOnce(
      new ApiException("AI_DISABLED_IN_CREATOR_MODE", "Blocked", HttpStatus.FORBIDDEN)
    );

    await service.processJob("job-revoked");

    expect(engine.generateText).not.toHaveBeenCalled();
    expect(prisma.aiGenerationJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "CANCELLED", errorCode: "POLICY_REVOKED" }),
      })
    );
  });

  it("recovers stale worker locks by re-queueing retryable jobs and failing exhausted ones", async () => {
    const { prisma, audit, service } = makeFixture();
    prisma.aiGenerationJob.findMany.mockResolvedValue([
      { id: "job-retry", projectId: "prj-1", capability: "PLOT_ANALYSIS", attemptCount: 1, maxAttempts: 3 },
      { id: "job-dead", projectId: "prj-1", capability: "PLOT_ANALYSIS", attemptCount: 3, maxAttempts: 3 },
    ]);
    prisma.aiGenerationJob.update.mockResolvedValue({});

    const summary = await service.recoverStaleJobs(1000);
    expect(summary).toEqual({ requeued: 1, failed: 1 });
    expect(prisma.aiGenerationJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-retry" },
        data: expect.objectContaining({ status: "QUEUED", errorCode: "WORKER_RECOVERED" }),
      })
    );
    expect(prisma.aiGenerationJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-dead" },
        data: expect.objectContaining({ status: "FAILED", errorCode: "WORKER_TIMEOUT" }),
      })
    );
    expect(audit.logAudit).toHaveBeenCalledTimes(2);
  });

  it("appends approved AI output and records AI_APPROVED immutable version snapshot", async () => {
    const { prisma, service } = makeFixture();
    prisma.aiGenerationResult.findFirst.mockResolvedValue({
      id: "res-1",
      projectId: "prj-1",
      capability: "STORY_GENERATION",
      targetType: "SCENE",
      targetId: "sc-1",
      outputText: "A distant bell rings. <script>alert(1)</script>",
      approvalStatus: "PENDING_REVIEW",
    });
    prisma.scene.findFirst.mockResolvedValue({
      id: "sc-1",
      projectId: "prj-1",
      title: "Bridge",
      summary: "",
      proseContent: "<p>Existing line.</p>",
      version: 2,
    });
    prisma.scene.update.mockResolvedValue({
      id: "sc-1",
      title: "Bridge",
      summary: "",
      proseContent: "<p>Existing line.</p><p>A distant bell rings.</p>",
      wordCount: 6,
      version: 3,
    });
    prisma.documentVersion.findFirst.mockResolvedValue({ versionNumber: 4 });
    prisma.documentVersion.create.mockResolvedValue({});
    prisma.aiGenerationResult.update.mockResolvedValue({});

    const res = await service.approveResult({
      projectId: "prj-1",
      resultId: "res-1",
      actorId: "usr-owner",
      applyMode: "APPEND",
      reviewNote: "Fits tone",
    });

    expect(res.approvalStatus).toBe("APPROVED");
    expect(res.appliedToSceneVersion).toBe(3);
    expect(prisma.scene.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          proseContent: "<p>Existing line.</p><p>A distant bell rings. &lt;script&gt;alert(1)&lt;/script&gt;</p>",
        }),
      })
    );
    expect(prisma.documentVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          versionNumber: 5,
          source: "AI_APPROVED",
        }),
      })
    );
  });

  it("blocks cross-project approve/reject and never touches canonical scene on reject", async () => {
    const { prisma, service } = makeFixture();
    prisma.aiGenerationResult.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.approveResult({
        projectId: "prj-a",
        resultId: "res-from-prj-b",
        actorId: "usr-1",
        applyMode: "APPEND",
        reviewNote: "",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    prisma.aiGenerationResult.findFirst.mockResolvedValueOnce({
      id: "res-2",
      projectId: "prj-a",
      capability: "STORY_GENERATION",
      approvalStatus: "PENDING_REVIEW",
    });
    prisma.aiGenerationResult.update.mockResolvedValue({});

    const rejected = await service.rejectResult({
      projectId: "prj-a",
      resultId: "res-2",
      actorId: "usr-1",
      reviewNote: "Off-voice",
    });
    expect(rejected.approvalStatus).toBe("REJECTED");
    expect(prisma.scene.update).not.toHaveBeenCalled();
  });
});

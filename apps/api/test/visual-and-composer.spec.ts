import { HttpStatus } from "@nestjs/common";
import { VisualStudioService } from "../src/modules/visual-studio/visual-studio.module";
import {
  ComposerService,
  presetPanelsForTemplate,
} from "../src/modules/composer/composer.module";
import { ApiException } from "../src/common/errors/api-error";

const makeAudit = () => ({
  logAudit: jest.fn().mockResolvedValue({}),
  logActivity: jest.fn().mockResolvedValue({}),
});

describe("VisualStudioService — Policy, Idempotency, Isolation & Approval Gate", () => {
  const makeFixture = () => {
    const prisma = {
      character: { findFirst: jest.fn() },
      visualGenerationJob: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      visualVariation: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      asset: { create: jest.fn() },
    };
    const authz = { assertAiCapabilityAllowed: jest.fn().mockResolvedValue(undefined) };
    const audit = makeAudit();
    const comfy = {
      checkHealth: jest.fn().mockResolvedValue({
        engineReachable: true,
        configured: false,
        reachable: false,
      }),
      generateVariations: jest.fn(),
    };
    const service = new VisualStudioService(
      prisma as never,
      authz as never,
      audit as never,
      comfy as never
    );
    return { prisma, authz, audit, comfy, service };
  };

  it("blocks visual generation under Creator Mode", async () => {
    const { authz, prisma, service } = makeFixture();
    authz.assertAiCapabilityAllowed.mockRejectedValueOnce(
      new ApiException("AI_DISABLED_IN_CREATOR_MODE", "Blocked", HttpStatus.FORBIDDEN)
    );

    await expect(
      service.createAndRunJob({
        projectId: "prj-creator",
        actorId: "usr-1",
        dto: {
          capability: "PANEL_GENERATION",
          prompt: "Wide city frame",
          negativePrompt: "",
          referenceAssetIds: [],
          width: 768,
          height: 1024,
          steps: 24,
          variations: 2,
        },
      })
    ).rejects.toMatchObject({ code: "AI_DISABLED_IN_CREATOR_MODE" });
    expect(prisma.visualGenerationJob.create).not.toHaveBeenCalled();
  });

  it("rejects referencing a character from another project", async () => {
    const { prisma, service } = makeFixture();
    prisma.character.findFirst.mockResolvedValue(null);

    await expect(
      service.createAndRunJob({
        projectId: "prj-a",
        actorId: "usr-1",
        dto: {
          capability: "CHARACTER_IMAGE_GENERATION",
          characterId: "char-from-prj-b",
          prompt: "Turnaround sheet",
          negativePrompt: "",
          referenceAssetIds: [],
          width: 768,
          height: 1024,
          steps: 24,
          variations: 2,
        },
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("deduplicates duplicate visual generation requests by idempotencyKey", async () => {
    const now = new Date();
    const { prisma, comfy, service } = makeFixture();
    prisma.visualGenerationJob.findUnique.mockResolvedValue({
      id: "vjob-existing",
      projectId: "prj-1",
      capability: "PANEL_GENERATION",
      characterId: null,
      referenceAssetIds: [],
      prompt: "Rain alley",
      negativePrompt: "",
      width: 768,
      height: 1024,
      steps: 24,
      seed: null,
      variations: 2,
      idempotencyKey: "vis-key-1",
      status: "COMPLETED",
      errorCode: null,
      errorMessage: null,
      createdAt: now,
      completedAt: now,
      requestedBy: { profile: { displayName: "Aki" } },
      variationsList: [],
    });

    const job = await service.createAndRunJob({
      projectId: "prj-1",
      actorId: "usr-1",
      headerIdempotencyKey: "vis-key-1",
      dto: {
        capability: "PANEL_GENERATION",
        prompt: "Rain alley",
        negativePrompt: "",
        referenceAssetIds: [],
        width: 768,
        height: 1024,
        steps: 24,
        variations: 2,
      },
    });
    expect(job.deduplicated).toBe(true);
    expect(comfy.generateVariations).not.toHaveBeenCalled();
  });

  it("rejects cross-project variation approval and keeps rejected items out of Assets", async () => {
    const { prisma, service } = makeFixture();
    prisma.visualVariation.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.approveVariation("prj-a", "var-from-prj-b", "usr-1")
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    prisma.visualVariation.findFirst.mockResolvedValueOnce({
      id: "var-1",
      projectId: "prj-a",
      approvalStatus: "PENDING_REVIEW",
    });
    prisma.visualVariation.update.mockResolvedValue({});

    const res = await service.rejectVariation("prj-a", "var-1", "usr-1");
    expect(res.approvalStatus).toBe("REJECTED");
    expect(prisma.asset.create).not.toHaveBeenCalled();
  });
});

describe("ComposerService — Layout Templates, Optimistic Lock & Asset Isolation", () => {
  it("generates accurate panel presets for every layout template", () => {
    expect(presetPanelsForTemplate("yonkoma")).toHaveLength(4);
    expect(presetPanelsForTemplate("action-splash")).toHaveLength(3);
    expect(presetPanelsForTemplate("dialogue-spread")).toHaveLength(5);
    expect(presetPanelsForTemplate("4-panel-classic")).toHaveLength(4);
    expect(presetPanelsForTemplate("blank")).toHaveLength(0);
  });

  it("rejects stale page composition saves with VERSION_CONFLICT", async () => {
    const prisma = {
      mangaPage: { findFirst: jest.fn().mockResolvedValue({ id: "pg-1", version: 5 }) },
    };
    const service = new ComposerService(prisma as never, makeAudit() as never);

    await expect(
      service.saveComposition("prj-1", "pg-1", {
        expectedVersion: 4,
        panels: [],
        speechBubbles: [],
      })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
  });

  it("blocks attaching assets belonging to another project inside manga panels", async () => {
    const prisma = {
      mangaPage: { findFirst: jest.fn().mockResolvedValue({ id: "pg-1", version: 1 }) },
      asset: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new ComposerService(prisma as never, makeAudit() as never);

    await expect(
      service.saveComposition("prj-a", "pg-1", {
        expectedVersion: 1,
        panels: [
          {
            assetId: "asset-from-prj-b",
            sortOrder: 0,
            label: "P1",
            x: 0,
            y: 0,
            width: 300,
            height: 300,
            rotation: 0,
            borderWidth: 3,
            borderColor: "#0E0D0C",
            bgColor: "#EAE2D3",
            cropX: 0,
            cropY: 0,
            cropScale: 1,
          },
        ],
        speechBubbles: [],
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("enforces project isolation when deleting a manga page", async () => {
    const prisma = {
      mangaPage: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const service = new ComposerService(prisma as never, makeAudit() as never);

    await expect(service.deletePage("prj-a", "pg-from-prj-b")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

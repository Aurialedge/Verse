import { UniverseService } from "../src/modules/universe/universe.module";
import { CharactersService } from "../src/modules/characters/characters.module";
import { StoryService } from "../src/modules/story/story.module";
import { AssetsService, detectImageMime } from "../src/modules/assets/assets.module";
import { CommentsService } from "../src/modules/collaboration/comments.module";

const makeAudit = () => ({
  logAudit: jest.fn().mockResolvedValue({}),
  logActivity: jest.fn().mockResolvedValue({}),
});

describe("UniverseService — Optimistic Lock & Project Isolation", () => {
  it("rejects stale world bible updates with VERSION_CONFLICT", async () => {
    const prisma = {
      world: {
        findUnique: jest.fn().mockResolvedValue({
          id: "w-1",
          projectId: "prj-1",
          name: "Aethelgard",
          version: 5,
          updatedAt: new Date(),
        }),
        update: jest.fn(),
      },
    };
    const service = new UniverseService(prisma as never, makeAudit() as never);

    await expect(
      service.updateWorld("prj-1", "usr-1", {
        name: "Renamed",
        expectedVersion: 4,
      })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
    expect(prisma.world.update).not.toHaveBeenCalled();
  });

  it("enforces project isolation when deleting lore entries and locations", async () => {
    const prisma = {
      loreEntry: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      location: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const service = new UniverseService(prisma as never, makeAudit() as never);

    await expect(service.deleteLore("prj-a", "lore-from-prj-b")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(prisma.loreEntry.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "lore-from-prj-b", projectId: "prj-a", deletedAt: null } })
    );

    await expect(service.deleteLocation("prj-a", "loc-from-prj-b")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("CharactersService — Relationships & Concurrency", () => {
  it("rejects self-referencing character relationships", async () => {
    const prisma = { character: { findFirst: jest.fn() } };
    const service = new CharactersService(prisma as never, makeAudit() as never);

    await expect(
      service.addRelationship("prj-1", "char-1", {
        targetCharacterId: "char-1",
        relationshipType: "Rival",
        description: "",
        isBidirectional: true,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rejects relationships linking characters across different projects", async () => {
    const prisma = {
      character: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: "char-1", projectId: "prj-1" })
          .mockResolvedValueOnce(null),
      },
      characterRelationship: { create: jest.fn() },
    };
    const service = new CharactersService(prisma as never, makeAudit() as never);

    await expect(
      service.addRelationship("prj-1", "char-1", {
        targetCharacterId: "char-from-other-project",
        relationshipType: "Sibling",
        description: "",
        isBidirectional: true,
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(prisma.characterRelationship.create).not.toHaveBeenCalled();
  });

  it("rejects stale character sheet updates with VERSION_CONFLICT", async () => {
    const prisma = {
      character: {
        findFirst: jest.fn().mockResolvedValue({ id: "char-1", projectId: "prj-1", version: 3 }),
        update: jest.fn(),
      },
    };
    const service = new CharactersService(prisma as never, makeAudit() as never);

    await expect(
      service.update("prj-1", "char-1", { name: "Ren", expectedVersion: 2 })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
    expect(prisma.character.update).not.toHaveBeenCalled();
  });
});

describe("StoryService — Word Counts, Optimistic Lock & Version Restore", () => {
  it("strips HTML when computing scene wordCount on save", async () => {
    const now = new Date();
    const prisma = {
      scene: {
        findFirst: jest.fn().mockResolvedValue({
          id: "sc-1",
          projectId: "prj-1",
          version: 1,
          proseContent: "",
        }),
        update: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: "sc-1",
            wordCount: data.wordCount,
            version: 2,
            updatedAt: now,
            dialogueLines: [],
          })
        ),
      },
    };
    const service = new StoryService(prisma as never, makeAudit() as never);

    const updated = await service.updateScene("prj-1", "sc-1", {
      proseContent: "<h2>Act I</h2><p>Rain falls over Neo-Tokyo.</p>",
      expectedVersion: 1,
    });
    expect(updated.wordCount).toBe(6);
  });

  it("rejects stale scene updates with VERSION_CONFLICT", async () => {
    const prisma = {
      scene: {
        findFirst: jest.fn().mockResolvedValue({ id: "sc-1", projectId: "prj-1", version: 7 }),
        update: jest.fn(),
      },
    };
    const service = new StoryService(prisma as never, makeAudit() as never);

    await expect(
      service.updateScene("prj-1", "sc-1", { title: "Stale edit", expectedVersion: 6 })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
  });

  it("creates incremental snapshots and records a new snapshot when restoring", async () => {
    const now = new Date();
    const prisma = {
      scene: {
        findFirst: jest.fn().mockResolvedValue({
          id: "sc-1",
          projectId: "prj-1",
          title: "Restored Draft",
          summary: "Sum",
          proseContent: "<p>Old prose</p>",
          tiptapJson: null,
          wordCount: 2,
          dialogueLines: [],
        }),
        update: jest.fn().mockResolvedValue({
          id: "sc-1",
          title: "Old Draft",
          proseContent: "<p>Old prose</p>",
          wordCount: 2,
          version: 3,
          updatedAt: now,
          dialogueLines: [],
        }),
      },
      documentVersion: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: "ver-1",
            versionNumber: 1,
            snapshotPayload: {
              title: "Old Draft",
              summary: "",
              proseContent: "<p>Old prose</p>",
              tiptapJson: null,
            },
          })
          .mockResolvedValueOnce({ versionNumber: 2 }),
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: "ver-3",
            ...data,
            createdBy: { profile: { displayName: "Aki" } },
            createdAt: now,
          })
        ),
      },
    };
    const service = new StoryService(prisma as never, makeAudit() as never);

    const restored = await service.restoreSceneVersion("prj-1", "sc-1", "ver-1", "usr-1");
    expect(restored.version).toBe(3);
    expect(prisma.documentVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          versionNumber: 3,
          label: "Restored from v1",
        }),
      })
    );
  });
});

describe("AssetsService — Magic-Byte Signatures, Size & Quota Guards", () => {
  it("accepts genuine PNG, JPEG, and WebP headers and rejects spoofed bytes", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const webp = Buffer.from("RIFF\x24\x00\x00\x00WEBP");
    const spoofedExe = Buffer.from("MZ\x90\x00\x03\x00\x00\x00not-an-image");

    expect(detectImageMime(png)).toBe("image/png");
    expect(detectImageMime(jpg)).toBe("image/jpeg");
    expect(detectImageMime(webp)).toBe("image/webp");
    expect(detectImageMime(spoofedExe)).toBeNull();
    expect(detectImageMime(Buffer.from("tiny"))).toBeNull();
  });

  it("rejects spoofed image uploads disguised as .png", async () => {
    const prisma = { mangaProject: { findUnique: jest.fn() } };
    const service = new AssetsService(prisma as never, makeAudit() as never);

    await expect(
      service.upload({
        projectId: "prj-1",
        actorId: "usr-1",
        file: {
          originalname: "shell.png",
          mimetype: "image/png",
          size: 32,
          buffer: Buffer.from("#!/bin/sh\necho pwned\n000000000000"),
        } as Express.Multer.File,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rejects uploads exceeding 12 MB", async () => {
    const prisma = { mangaProject: { findUnique: jest.fn() } };
    const service = new AssetsService(prisma as never, makeAudit() as never);
    const oversized = 12 * 1024 * 1024 + 1;

    await expect(
      service.upload({
        projectId: "prj-1",
        actorId: "usr-1",
        file: {
          originalname: "huge.png",
          mimetype: "image/png",
          size: oversized,
          buffer: Buffer.alloc(16, 0x89),
        } as Express.Multer.File,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rejects uploads when project storage quota would be exceeded", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const prisma = {
      mangaProject: {
        findUnique: jest.fn().mockResolvedValue({
          storageQuotaBytes: BigInt(100),
          storageUsedBytes: BigInt(95),
        }),
      },
    };
    const service = new AssetsService(prisma as never, makeAudit() as never);

    await expect(
      service.upload({
        projectId: "prj-1",
        actorId: "usr-1",
        file: {
          originalname: "valid.png",
          mimetype: "image/png",
          size: png.length,
          buffer: png,
        } as Express.Multer.File,
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("CommentsService — Thread Isolation & Status Workflow", () => {
  it("prevents replying to a comment thread belonging to another project", async () => {
    const prisma = {
      commentThread: { findFirst: jest.fn().mockResolvedValue(null) },
      comment: { create: jest.fn() },
    };
    const service = new CommentsService(prisma as never);

    await expect(
      service.reply("prj-a", "thread-from-prj-b", "usr-1", "Hi")
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(prisma.comment.create).not.toHaveBeenCalled();
  });

  it("rejects resolving a missing or cross-project thread", async () => {
    const prisma = {
      commentThread: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const service = new CommentsService(prisma as never);

    await expect(
      service.setStatus("prj-a", "thread-from-prj-b", "RESOLVED")
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

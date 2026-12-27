import { ProjectsService } from "../src/modules/projects/projects.module";

describe("ProjectsService — Optimistic Concurrency & Safe Deletion", () => {
  const makeMocks = () => {
    const prisma = {
      mangaProject: { findUnique: jest.fn(), update: jest.fn() },
    };
    const audit = {
      logAudit: jest.fn().mockResolvedValue({}),
      logActivity: jest.fn().mockResolvedValue({}),
    };
    const service = new ProjectsService(prisma as never, audit as never);
    return { prisma, audit, service };
  };

  it("rejects stale metadata updates with VERSION_CONFLICT", async () => {
    const { prisma, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-1",
      version: 4,
      deletedAt: null,
    });

    await expect(
      service.update("prj-1", "usr-1", "OWNER", {
        title: "Updated",
        expectedVersion: 3,
      })
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
  });

  it("requires exact title match before soft-deleting a project", async () => {
    const { prisma, service } = makeMocks();
    prisma.mangaProject.findUnique.mockResolvedValue({
      id: "prj-1",
      title: "Neon Reverie",
      deletedAt: null,
    });

    await expect(
      service.softDelete("prj-1", "usr-owner", { confirmTitle: "Wrong Name" })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    expect(prisma.mangaProject.update).not.toHaveBeenCalled();
  });
});

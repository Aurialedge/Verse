import * as Y from "yjs";
import { CollabRoomService } from "../src/modules/collaboration/realtime.gateway";

describe("CollabRoomService — Concurrent Yjs Editing, Presence & Project Isolation", () => {
  const makeMocks = () => {
    const prisma = {
      scene: { findFirst: jest.fn() },
      yjsDocumentState: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    const authz = {
      resolveProjectAuth: jest.fn(),
    };
    const service = new CollabRoomService(prisma as never, authz as never);
    return { prisma, authz, service };
  };

  it("merges concurrent Yjs CRDT edits from two writers without losing characters", async () => {
    const { prisma, authz, service } = makeMocks();
    prisma.scene.findFirst.mockResolvedValue({
      id: "sc-1",
      proseContent: "",
    });
    authz.resolveProjectAuth.mockResolvedValue({
      projectId: "prj-1",
      role: "WRITER",
      permissions: ["project.read", "story.write"],
      creationMode: "CREATOR",
    });

    // Two independent writers start from empty document
    const writerA = new Y.Doc();
    writerA.getText("prose").insert(0, "Rain fell. ");
    const updateA = Buffer.from(Y.encodeStateAsUpdate(writerA)).toString("base64");

    const writerB = new Y.Doc();
    writerB.getText("prose").insert(0, "Sirens echoed.");
    const updateB = Buffer.from(Y.encodeStateAsUpdate(writerB)).toString("base64");

    await service.applySceneUpdate({
      projectId: "prj-1",
      sceneId: "sc-1",
      userId: "usr-a",
      updateBase64: updateA,
    });
    const merged = await service.applySceneUpdate({
      projectId: "prj-1",
      sceneId: "sc-1",
      userId: "usr-b",
      updateBase64: updateB,
    });

    expect(merged.plainText).toContain("Rain fell.");
    expect(merged.plainText).toContain("Sirens echoed.");

    // Verify re-synced state matches server CRDT identically
    const syncedDoc = new Y.Doc();
    const stateB64 = await service.encodeStateBase64("prj-1", "sc-1");
    Y.applyUpdate(syncedDoc, new Uint8Array(Buffer.from(stateB64, "base64")));
    expect(syncedDoc.getText("prose").toString()).toBe(merged.plainText);

    await service.onModuleDestroy();
  });

  it("rejects Yjs edits from roles lacking story.write permission", async () => {
    const { authz, service } = makeMocks();
    authz.resolveProjectAuth.mockResolvedValue({
      projectId: "prj-1",
      role: "VIEWER",
      permissions: ["project.read"],
      creationMode: "CREATOR",
    });

    await expect(
      service.applySceneUpdate({
        projectId: "prj-1",
        sceneId: "sc-1",
        userId: "usr-viewer",
        updateBase64: Buffer.from([]).toString("base64"),
      })
    ).rejects.toThrow("INSUFFICIENT_PERMISSION");
  });

  it("prevents cross-project scene document access", async () => {
    const { prisma, service } = makeMocks();
    prisma.scene.findFirst.mockResolvedValue(null);

    await expect(
      service.getOrLoadSceneDoc("prj-a", "scene-belonging-to-prj-b")
    ).rejects.toThrow("NOT_FOUND");
    expect(prisma.scene.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "scene-belonging-to-prj-b", projectId: "prj-a", deletedAt: null },
      })
    );
  });

  it("isolates presence maps by projectId and cleans up on disconnect", () => {
    const { service } = makeMocks();
    service.trackPresence({
      socketId: "sock-1",
      projectId: "prj-a",
      userId: "usr-1",
      displayName: "Aki",
      avatarColor: "#C63A2A",
      role: "OWNER",
      permissions: ["project.read"],
      sceneId: "sc-1",
      lastSeenAt: new Date().toISOString(),
    });
    service.trackPresence({
      socketId: "sock-2",
      projectId: "prj-b",
      userId: "usr-2",
      displayName: "Ken",
      avatarColor: "#466385",
      role: "WRITER",
      permissions: ["project.read"],
      sceneId: "sc-9",
      lastSeenAt: new Date().toISOString(),
    });

    expect(service.getPresence("prj-a")).toHaveLength(1);
    expect(service.getPresence("prj-a")[0].displayName).toBe("Aki");
    expect(service.getPresence("prj-b")).toHaveLength(1);
    expect(service.getPresence("prj-b")[0].displayName).toBe("Ken");

    service.removeSocket("sock-1");
    expect(service.getPresence("prj-a")).toHaveLength(0);
    expect(service.getPresence("prj-b")).toHaveLength(1);
  });
});

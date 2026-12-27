import { JwtService } from "@nestjs/jwt";
import { IdentityService } from "../src/modules/identity/identity.service";

describe("IdentityService — Sessions, Refresh Rotation & Reuse Detection", () => {
  const makeMocks = () => {
    const prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      session: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: "sid-new" }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const jwt = new JwtService({ secret: "test-secret-key-at-least-16-chars" });
    const audit = { logAudit: jest.fn().mockResolvedValue({}) };
    const service = new IdentityService(prisma as never, jwt, audit as never);
    return { prisma, audit, service };
  };

  it("rejects duplicate email registration with CONFLICT", async () => {
    const { prisma, service } = makeMocks();
    prisma.user.findUnique.mockResolvedValue({ id: "usr-existing" });

    await expect(
      service.register(
        { email: "Ren@Studio.com", password: "password123", displayName: "Ren" },
        {}
      )
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("revokes ALL active user sessions when a revoked refresh token is replayed", async () => {
    const { prisma, audit, service } = makeMocks();
    prisma.session.findUnique.mockResolvedValue({
      id: "sid-stolen",
      userId: "usr-victim",
      revokedAt: new Date(Date.now() - 60_000),
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: "usr-victim", email: "victim@studio.com", deletedAt: null, profile: null },
    });

    await expect(
      service.refresh("replayed-raw-token", { ipAddress: "127.0.0.1" })
    ).rejects.toMatchObject({ code: "SESSION_EXPIRED" });

    expect(prisma.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "usr-victim", revokedAt: null },
      })
    );
    expect(audit.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "SESSION_REUSE_DETECTED",
        actorId: "usr-victim",
      })
    );
  });

  it("rotates a valid refresh token cleanly (revokes old, issues new)", async () => {
    const { prisma, service } = makeMocks();
    prisma.session.findUnique.mockResolvedValue({
      id: "sid-old",
      userId: "usr-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3_600_000),
      user: {
        id: "usr-1",
        email: "ren@studio.com",
        deletedAt: null,
        profile: {
          displayName: "Ren",
          handle: "ren.ink",
          bio: "",
          primaryCraft: "SOLO_CREATOR",
          preferredTheme: "dark",
          defaultCreationMode: "CREATOR",
          avatarColor: "#C63A2A",
          onboardingCompleted: true,
        },
      },
    });

    const result = await service.refresh("valid-raw-token", {});
    expect(result.tokens.sessionId).toBe("sid-new");
    expect(prisma.session.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "sid-old" } })
    );
  });
});

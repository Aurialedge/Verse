import { MembershipService } from "../src/modules/membership/membership.module";

describe("MembershipService — Ownership Safeguards & Invitation Security", () => {
  const makeMocks = () => {
    const prisma = {
      projectMember: {
        findUnique: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      role: { findUnique: jest.fn() },
      projectInvitation: { findUnique: jest.fn(), update: jest.fn() },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    const audit = { logAudit: jest.fn().mockResolvedValue({}) };
    const authz = { invalidateMemberCache: jest.fn().mockResolvedValue(undefined) };
    const service = new MembershipService(prisma as never, audit as never, authz as never);
    return { prisma, audit, authz, service };
  };

  it("prevents demoting the last remaining project Owner", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectMember.findUnique.mockResolvedValue({
      id: "mem-1",
      role: { key: "OWNER" },
      removedAt: null,
    });
    prisma.projectMember.count.mockResolvedValue(1);

    await expect(
      service.changeMemberRole({
        projectId: "prj-1",
        actorId: "usr-owner",
        actorRole: "OWNER",
        targetUserId: "usr-owner",
        newRoleKey: "ADMIN",
      })
    ).rejects.toMatchObject({ code: "OWNER_CONSTRAINT_VIOLATION" });
  });

  it("prevents an Admin from removing or promoting an Owner", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectMember.findUnique.mockResolvedValue({
      id: "mem-owner",
      role: { key: "OWNER" },
      removedAt: null,
    });

    await expect(
      service.removeMember({
        projectId: "prj-1",
        actorId: "usr-admin",
        actorRole: "ADMIN",
        targetUserId: "usr-owner",
      })
    ).rejects.toMatchObject({ code: "OWNER_CONSTRAINT_VIOLATION" });
  });

  it("rejects accepting an expired invitation", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectInvitation.findUnique.mockResolvedValue({
      id: "inv-1",
      status: "PENDING",
      inviteeEmail: "writer@studio.com",
      expiresAt: new Date(Date.now() - 10_000),
      role: { key: "WRITER" },
    });

    await expect(
      service.respondToInvitation({
        rawToken: "expired-tok",
        userId: "usr-2",
        userEmail: "writer@studio.com",
        accept: true,
      })
    ).rejects.toMatchObject({ code: "INVITATION_EXPIRED" });
  });

  it("rejects accepting an invitation belonging to a different email", async () => {
    const { prisma, service } = makeMocks();
    prisma.projectInvitation.findUnique.mockResolvedValue({
      id: "inv-2",
      status: "PENDING",
      inviteeEmail: "intended@studio.com",
      expiresAt: new Date(Date.now() + 60_000),
      role: { key: "WRITER" },
    });

    await expect(
      service.respondToInvitation({
        rawToken: "valid-tok",
        userId: "usr-attacker",
        userEmail: "attacker@evil.com",
        accept: true,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

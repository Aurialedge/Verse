import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import type { Request } from "express";
import type { RoleKey } from "@verse/shared-types";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuditService } from "../audit/audit.module";
import {
  AuthorizationService,
  PermissionsGuard,
  ProjectMembershipGuard,
} from "../authorization/authorization.module";
import {
  CurrentUser,
  ProjectAuth,
  RequirePermission,
  type AuthenticatedUser,
  type ProjectAuthContext,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { ApiException } from "../../common/errors/api-error";

export const createInvitationSchema = z.object({
  email: z.string().email().max(254),
  roleKey: z.enum(["ADMIN", "WRITER", "ILLUSTRATOR", "EDITOR", "VIEWER"]),
  expiresInDays: z.number().int().min(1).max(30).optional().default(7),
});

export const updateMemberRoleSchema = z.object({
  roleKey: z.enum(["OWNER", "ADMIN", "WRITER", "ILLUSTRATOR", "EDITOR", "VIEWER"]),
});

export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
export type UpdateMemberRoleDto = z.infer<typeof updateMemberRoleSchema>;

function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

@Injectable()
export class MembershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly authz: AuthorizationService
  ) {}

  async listMembers(projectId: string) {
    const members = await this.prisma.projectMember.findMany({
      where: { projectId, removedAt: null },
      include: {
        role: true,
        user: { include: { profile: true } },
      },
      orderBy: { joinedAt: "asc" },
    });
    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      displayName: m.user.profile?.displayName ?? "Creator",
      email: m.user.email,
      handle: m.user.profile?.handle ?? "creator",
      avatarColor: m.user.profile?.avatarColor ?? "#C63A2A",
      role: m.role.key as RoleKey,
      joinedAt: m.joinedAt.toISOString(),
    }));
  }

  async changeMemberRole(params: {
    projectId: string;
    actorId: string;
    actorRole: RoleKey;
    targetUserId: string;
    newRoleKey: RoleKey;
    ipAddress?: string | null;
  }) {
    const target = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: params.projectId,
          userId: params.targetUserId,
        },
      },
      include: { role: true },
    });
    if (!target || target.removedAt) {
      throw new ApiException("NOT_FOUND", "Project member not found.", HttpStatus.NOT_FOUND);
    }

    const previousRole = target.role.key as RoleKey;

    // Non-OWNER cannot modify or promote to OWNER
    if (params.actorRole !== "OWNER" && (previousRole === "OWNER" || params.newRoleKey === "OWNER")) {
      throw new ApiException(
        "OWNER_CONSTRAINT_VIOLATION",
        "Only a project Owner can assign or modify the Owner role.",
        HttpStatus.FORBIDDEN
      );
    }

    // Cannot demote the last remaining OWNER
    if (previousRole === "OWNER" && params.newRoleKey !== "OWNER") {
      const ownerCount = await this.prisma.projectMember.count({
        where: {
          projectId: params.projectId,
          removedAt: null,
          role: { key: "OWNER" },
        },
      });
      if (ownerCount <= 1) {
        throw new ApiException(
          "OWNER_CONSTRAINT_VIOLATION",
          "Cannot demote the last remaining project Owner.",
          HttpStatus.CONFLICT
        );
      }
    }

    const nextRole = await this.prisma.role.findUnique({
      where: { key: params.newRoleKey },
    });
    if (!nextRole) {
      throw new ApiException("VALIDATION_ERROR", "Unknown role key.", HttpStatus.BAD_REQUEST);
    }

    const updated = await this.prisma.projectMember.update({
      where: { id: target.id },
      data: { roleId: nextRole.id },
      include: { role: true, user: { include: { profile: true } } },
    });

    await this.authz.invalidateMemberCache(params.projectId, params.targetUserId);

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "ROLE_CHANGED",
      beforeState: { userId: params.targetUserId, role: previousRole },
      afterState: { userId: params.targetUserId, role: params.newRoleKey },
      ipAddress: params.ipAddress ?? null,
    });

    return {
      id: updated.id,
      userId: updated.userId,
      role: updated.role.key as RoleKey,
      displayName: updated.user.profile?.displayName ?? "Creator",
    };
  }

  async removeMember(params: {
    projectId: string;
    actorId: string;
    actorRole: RoleKey;
    targetUserId: string;
    ipAddress?: string | null;
  }) {
    const target = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: params.projectId,
          userId: params.targetUserId,
        },
      },
      include: { role: true },
    });
    if (!target || target.removedAt) {
      throw new ApiException("NOT_FOUND", "Project member not found.", HttpStatus.NOT_FOUND);
    }

    const targetRole = target.role.key as RoleKey;
    if (params.actorRole !== "OWNER" && targetRole === "OWNER") {
      throw new ApiException(
        "OWNER_CONSTRAINT_VIOLATION",
        "Only a project Owner can remove another Owner.",
        HttpStatus.FORBIDDEN
      );
    }

    if (targetRole === "OWNER") {
      const ownerCount = await this.prisma.projectMember.count({
        where: {
          projectId: params.projectId,
          removedAt: null,
          role: { key: "OWNER" },
        },
      });
      if (ownerCount <= 1) {
        throw new ApiException(
          "OWNER_CONSTRAINT_VIOLATION",
          "Cannot remove the last remaining project Owner.",
          HttpStatus.CONFLICT
        );
      }
    }

    await this.prisma.projectMember.update({
      where: { id: target.id },
      data: { removedAt: new Date() },
    });

    await this.authz.invalidateMemberCache(params.projectId, params.targetUserId);

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "MEMBER_REMOVED",
      beforeState: { userId: params.targetUserId, role: targetRole },
      ipAddress: params.ipAddress ?? null,
    });
  }

  async createInvitation(params: {
    projectId: string;
    actorId: string;
    dto: CreateInvitationDto;
    ipAddress?: string | null;
  }) {
    const email = params.dto.email.trim().toLowerCase();
    const role = await this.prisma.role.findUnique({
      where: { key: params.dto.roleKey },
    });
    if (!role) {
      throw new ApiException("VALIDATION_ERROR", "Invalid role key.", HttpStatus.BAD_REQUEST);
    }

    const existingMember = await this.prisma.projectMember.findFirst({
      where: {
        projectId: params.projectId,
        removedAt: null,
        user: { email },
      },
    });
    if (existingMember) {
      throw new ApiException(
        "CONFLICT",
        "This user is already a member of the project.",
        HttpStatus.CONFLICT
      );
    }

    const rawToken = randomBytes(24).toString("base64url");
    const expiresAt = new Date(
      Date.now() + params.dto.expiresInDays * 24 * 60 * 60 * 1000
    );

    const invite = await this.prisma.projectInvitation.create({
      data: {
        projectId: params.projectId,
        inviteeEmail: email,
        roleId: role.id,
        tokenHash: hashToken(rawToken),
        invitedById: params.actorId,
        expiresAt,
      },
      include: { role: true, project: { select: { title: true } } },
    });

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "INVITATION_CREATED",
      afterState: { email, role: role.key, invitationId: invite.id },
      ipAddress: params.ipAddress ?? null,
    });

    return {
      id: invite.id,
      projectId: invite.projectId,
      projectTitle: invite.project.title,
      email: invite.inviteeEmail,
      role: invite.role.key as RoleKey,
      status: invite.status,
      expiresAt: invite.expiresAt.toISOString(),
      // Returned once upon creation so the inviter can share the signed invite link
      inviteToken: rawToken,
    };
  }

  async listProjectInvitations(projectId: string) {
    const invites = await this.prisma.projectInvitation.findMany({
      where: { projectId },
      include: { role: true, invitedBy: { include: { profile: true } } },
      orderBy: { createdAt: "desc" },
    });
    return invites.map((i) => ({
      id: i.id,
      email: i.inviteeEmail,
      role: i.role.key as RoleKey,
      status: i.status,
      invitedBy: i.invitedBy.profile?.displayName ?? "Creator",
      expiresAt: i.expiresAt.toISOString(),
      createdAt: i.createdAt.toISOString(),
    }));
  }

  async revokeInvitation(projectId: string, inviteId: string, actorId: string) {
    const invite = await this.prisma.projectInvitation.findFirst({
      where: { id: inviteId, projectId, status: "PENDING" },
    });
    if (!invite) {
      throw new ApiException("NOT_FOUND", "Pending invitation not found.", HttpStatus.NOT_FOUND);
    }
    await this.prisma.projectInvitation.update({
      where: { id: invite.id },
      data: { status: "REVOKED", respondedAt: new Date() },
    });
    await this.audit.logAudit({
      projectId,
      actorId,
      eventType: "INVITATION_REVOKED",
      afterState: { invitationId: invite.id },
    });
  }

  async listPendingForUser(userEmail: string) {
    const email = userEmail.trim().toLowerCase();
    const invites = await this.prisma.projectInvitation.findMany({
      where: {
        inviteeEmail: email,
        status: "PENDING",
        expiresAt: { gt: new Date() },
        project: { deletedAt: null },
      },
      include: {
        role: true,
        invitedBy: { include: { profile: true } },
        project: { select: { id: true, title: true, coverImage: true, creationMode: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return invites.map((i) => ({
      id: i.id,
      projectId: i.projectId,
      projectTitle: i.project.title,
      projectCover: i.project.coverImage,
      creationMode: i.project.creationMode,
      role: i.role.key as RoleKey,
      invitedBy: i.invitedBy.profile?.displayName ?? "Creator",
      invitedAt: i.createdAt.toISOString(),
      expiresAt: i.expiresAt.toISOString(),
      status: i.status,
    }));
  }

  async respondToInvitation(params: {
    rawToken: string;
    userId: string;
    userEmail: string;
    accept: boolean;
  }) {
    const invite = await this.prisma.projectInvitation.findUnique({
      where: { tokenHash: hashToken(params.rawToken) },
      include: { role: true },
    });
    if (!invite || invite.status !== "PENDING") {
      throw new ApiException(
        "INVITATION_INVALID",
        "This invitation is invalid or has already been used.",
        HttpStatus.BAD_REQUEST
      );
    }
    if (invite.expiresAt.getTime() < Date.now()) {
      await this.prisma.projectInvitation.update({
        where: { id: invite.id },
        data: { status: "EXPIRED" },
      });
      throw new ApiException(
        "INVITATION_EXPIRED",
        "This invitation has expired.",
        HttpStatus.GONE
      );
    }
    if (invite.inviteeEmail.toLowerCase() !== params.userEmail.trim().toLowerCase()) {
      throw new ApiException(
        "FORBIDDEN",
        "This invitation was issued to a different email address.",
        HttpStatus.FORBIDDEN
      );
    }

    if (!params.accept) {
      await this.prisma.projectInvitation.update({
        where: { id: invite.id },
        data: { status: "DECLINED", respondedAt: new Date() },
      });
      return { status: "DECLINED", projectId: invite.projectId };
    }

    await this.prisma.$transaction([
      this.prisma.projectInvitation.update({
        where: { id: invite.id },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      }),
      this.prisma.projectMember.upsert({
        where: {
          projectId_userId: {
            projectId: invite.projectId,
            userId: params.userId,
          },
        },
        update: { roleId: invite.roleId, removedAt: null },
        create: {
          projectId: invite.projectId,
          userId: params.userId,
          roleId: invite.roleId,
          invitedBy: invite.invitedById,
        },
      }),
    ]);

    await this.authz.invalidateMemberCache(invite.projectId, params.userId);

    await this.audit.logAudit({
      projectId: invite.projectId,
      actorId: params.userId,
      eventType: "MEMBER_JOINED",
      afterState: { role: invite.role.key, invitationId: invite.id },
    });

    return { status: "ACCEPTED", projectId: invite.projectId };
  }
}

@Controller("projects/:projectId")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class ProjectMembersController {
  constructor(private readonly membership: MembershipService) {}

  @Get("members")
  @RequirePermission("project.read")
  listMembers(@ProjectAuth() auth: ProjectAuthContext) {
    return this.membership.listMembers(auth.projectId);
  }

  @Patch("members/:userId")
  @RequirePermission("member.role.update")
  changeRole(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("userId") targetUserId: string,
    @Body(new ZodValidationPipe(updateMemberRoleSchema)) dto: UpdateMemberRoleDto,
    @Req() req: Request
  ) {
    return this.membership.changeMemberRole({
      projectId: auth.projectId,
      actorId: user.id,
      actorRole: auth.role,
      targetUserId,
      newRoleKey: dto.roleKey,
      ipAddress: req.ip ?? null,
    });
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("members/:userId")
  @RequirePermission("member.remove")
  removeMember(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("userId") targetUserId: string,
    @Req() req: Request
  ) {
    return this.membership.removeMember({
      projectId: auth.projectId,
      actorId: user.id,
      actorRole: auth.role,
      targetUserId,
      ipAddress: req.ip ?? null,
    });
  }

  @Post("invitations")
  @RequirePermission("member.invite")
  createInvite(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createInvitationSchema)) dto: CreateInvitationDto,
    @Req() req: Request
  ) {
    return this.membership.createInvitation({
      projectId: auth.projectId,
      actorId: user.id,
      dto,
      ipAddress: req.ip ?? null,
    });
  }

  @Get("invitations")
  @RequirePermission("member.invite")
  listInvites(@ProjectAuth() auth: ProjectAuthContext) {
    return this.membership.listProjectInvitations(auth.projectId);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("invitations/:inviteId")
  @RequirePermission("member.invite")
  revokeInvite(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("inviteId") inviteId: string
  ) {
    return this.membership.revokeInvitation(auth.projectId, inviteId, user.id);
  }
}

@Controller("invitations")
export class InvitationsController {
  constructor(private readonly membership: MembershipService) {}

  @Get("pending")
  pending(@CurrentUser() user: AuthenticatedUser) {
    return this.membership.listPendingForUser(user.email);
  }

  @Post(":token/accept")
  accept(
    @Param("token") token: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.membership.respondToInvitation({
      rawToken: token,
      userId: user.id,
      userEmail: user.email,
      accept: true,
    });
  }

  @Post(":token/decline")
  decline(
    @Param("token") token: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.membership.respondToInvitation({
      rawToken: token,
      userId: user.id,
      userEmail: user.email,
      accept: false,
    });
  }
}

@Module({
  controllers: [ProjectMembersController, InvitationsController],
  providers: [MembershipService],
  exports: [MembershipService],
})
export class MembershipModule {}

import { Global, Injectable, Module } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async logAudit(params: {
    projectId?: string | null;
    actorId?: string | null;
    eventType:
      | "MODE_CHANGED"
      | "POLICY_UPDATED"
      | "ROLE_CHANGED"
      | "MEMBER_REMOVED"
      | "MEMBER_JOINED"
      | "INVITATION_CREATED"
      | "INVITATION_REVOKED"
      | "PROJECT_CREATED"
      | "PROJECT_DELETED"
      | "AI_DENIED"
      | "AI_JOB_ENQUEUED"
      | "AI_OUTPUT_APPROVED"
      | "AI_OUTPUT_REJECTED"
      | "AI_JOB_RECOVERED"
      | "SESSION_REUSE_DETECTED";
    beforeState?: Record<string, unknown> | null;
    afterState?: Record<string, unknown> | null;
    ipAddress?: string | null;
  }) {
    return this.prisma.auditLog.create({
      data: {
        projectId: params.projectId ?? null,
        actorId: params.actorId ?? null,
        eventType: params.eventType,
        beforeState: params.beforeState
          ? (params.beforeState as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        afterState: params.afterState
          ? (params.afterState as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        ipAddress: params.ipAddress ?? null,
      },
    });
  }

  async logActivity(params: {
    projectId: string;
    actorId?: string | null;
    actionType: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    return this.prisma.activityLog.create({
      data: {
        projectId: params.projectId,
        actorId: params.actorId ?? null,
        actionType: params.actionType,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

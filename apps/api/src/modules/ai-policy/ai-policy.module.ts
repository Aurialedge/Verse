import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Injectable,
  Module,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import type { Request } from "express";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapability,
  type AiCapabilityMap,
  type CreationMode,
} from "@verse/shared-types";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuditService } from "../audit/audit.module";
import {
  AuthorizationService,
  PermissionsGuard,
  ProjectMembershipGuard,
  mapToPolicyRow,
  policyRowToMap,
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

export const capabilityMapSchema = z.object({
  STORY_GENERATION: z.boolean(),
  CHARACTER_GENERATION: z.boolean(),
  DIALOGUE_ASSISTANCE: z.boolean(),
  PLOT_ANALYSIS: z.boolean(),
  GRAMMAR_ASSISTANCE: z.boolean(),
  CHARACTER_IMAGE_GENERATION: z.boolean(),
  BACKGROUND_GENERATION: z.boolean(),
  PANEL_GENERATION: z.boolean(),
  CONTINUITY_CHECKS: z.boolean(),
});

export const updateAiPolicySchema = z.object({
  creationMode: z.enum(["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"]),
  capabilities: capabilityMapSchema.optional(),
  expectedVersion: z.number().int().positive(),
  reason: z.string().max(300).optional(),
});

export type UpdateAiPolicyDto = z.infer<typeof updateAiPolicySchema>;

@Injectable()
export class AiPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly authz: AuthorizationService
  ) {}

  async getPolicy(projectId: string) {
    const project = await this.prisma.mangaProject.findUnique({
      where: { id: projectId },
      include: { aiPolicy: true },
    });
    if (!project || project.deletedAt || !project.aiPolicy) {
      throw new ApiException("NOT_FOUND", "Project AI policy not found.", HttpStatus.NOT_FOUND);
    }
    return {
      id: project.aiPolicy.id,
      projectId: project.id,
      creationMode: project.creationMode,
      capabilities: policyRowToMap(project.aiPolicy),
      version: project.aiPolicy.version,
      updatedAt: project.aiPolicy.updatedAt.toISOString(),
    };
  }

  /**
   * Atomically updates creation mode & 9 capability flags with:
   * - optimistic concurrency check (`expectedVersion`)
   * - immutable `audit_logs` entry
   * - safe cancellation of disallowed PENDING/QUEUED/PROCESSING AI jobs
   * - preservation of all existing creator content
   */
  async updatePolicy(params: {
    projectId: string;
    actorId: string;
    dto: UpdateAiPolicyDto;
    ipAddress?: string | null;
  }) {
    const current = await this.prisma.mangaProject.findUnique({
      where: { id: params.projectId },
      include: { aiPolicy: true },
    });
    if (!current || current.deletedAt || !current.aiPolicy) {
      throw new ApiException("NOT_FOUND", "Project AI policy not found.", HttpStatus.NOT_FOUND);
    }

    if (current.aiPolicy.version !== params.dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "AI policy was modified by another collaborator. Reload and retry.",
        HttpStatus.CONFLICT,
        { currentVersion: current.aiPolicy.version }
      );
    }

    const nextMode: CreationMode = params.dto.creationMode;
    const nextCapabilities: AiCapabilityMap =
      nextMode === "LIMITED_AI"
        ? (params.dto.capabilities ?? policyRowToMap(current.aiPolicy))
        : { ...DEFAULT_CAPABILITIES_BY_MODE[nextMode] };

    const previousCapabilities = policyRowToMap(current.aiPolicy);
    const disallowedCaps = (Object.keys(nextCapabilities) as AiCapability[]).filter(
      (cap) => !nextCapabilities[cap]
    );

    const updatedPolicy = await this.prisma.$transaction(async (tx) => {
      const projUpdate = await tx.mangaProject.update({
        where: { id: current.id },
        data: { creationMode: nextMode },
      });

      const policyUpdate = await tx.aiPolicy.update({
        where: { id: current.aiPolicy!.id },
        data: {
          ...mapToPolicyRow(nextCapabilities),
          version: { increment: 1 },
          updatedById: params.actorId,
        },
      });

      let cancelledJobs = 0;
      let flaggedProcessingJobs = 0;
      if (disallowedCaps.length > 0) {
        const queuedRes = await tx.aiGenerationJob.updateMany({
          where: {
            projectId: current.id,
            capability: { in: disallowedCaps },
            status: { in: ["PENDING", "QUEUED"] },
          },
          data: { status: "CANCELLED", completedAt: new Date() },
        });
        cancelledJobs = queuedRes.count;

        const runningRes = await tx.aiGenerationJob.updateMany({
          where: {
            projectId: current.id,
            capability: { in: disallowedCaps },
            status: "PROCESSING",
          },
          data: { status: "CANCEL_REQUESTED" },
        });
        flaggedProcessingJobs = runningRes.count;
      }

      return { projUpdate, policyUpdate, cancelledJobs, flaggedProcessingJobs };
    });

    await this.audit.logAudit({
      projectId: current.id,
      actorId: params.actorId,
      eventType:
        current.creationMode !== nextMode ? "MODE_CHANGED" : "POLICY_UPDATED",
      beforeState: {
        creationMode: current.creationMode,
        capabilities: previousCapabilities,
      },
      afterState: {
        creationMode: nextMode,
        capabilities: nextCapabilities,
        reason: params.dto.reason ?? null,
        cancelledJobs: updatedPolicy.cancelledJobs,
        flaggedProcessingJobs: updatedPolicy.flaggedProcessingJobs,
      },
      ipAddress: params.ipAddress ?? null,
    });

    await this.audit.logActivity({
      projectId: current.id,
      actorId: params.actorId,
      actionType:
        current.creationMode !== nextMode ? "mode.changed" : "policy.updated",
      targetType: "ai_policy",
      targetId: updatedPolicy.policyUpdate.id,
      metadata: {
        previousMode: current.creationMode,
        creationMode: nextMode,
      },
    });

    await this.authz.invalidateMemberCache(current.id, params.actorId);

    return {
      id: updatedPolicy.policyUpdate.id,
      projectId: current.id,
      creationMode: updatedPolicy.projUpdate.creationMode,
      capabilities: policyRowToMap(updatedPolicy.policyUpdate),
      version: updatedPolicy.policyUpdate.version,
      updatedAt: updatedPolicy.policyUpdate.updatedAt.toISOString(),
      cancelledJobs: updatedPolicy.cancelledJobs,
      flaggedProcessingJobs: updatedPolicy.flaggedProcessingJobs,
    };
  }
}

@Controller("projects/:projectId/ai-policy")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class AiPolicyController {
  constructor(private readonly aiPolicy: AiPolicyService) {}

  @Get()
  @RequirePermission("project.read")
  getPolicy(@ProjectAuth() auth: ProjectAuthContext) {
    return this.aiPolicy.getPolicy(auth.projectId);
  }

  @Patch()
  @RequirePermission("project.policy.update")
  updatePolicy(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateAiPolicySchema)) dto: UpdateAiPolicyDto,
    @Req() req: Request
  ) {
    return this.aiPolicy.updatePolicy({
      projectId: auth.projectId,
      actorId: user.id,
      dto,
      ipAddress: req.ip ?? null,
    });
  }
}

@Module({
  controllers: [AiPolicyController],
  providers: [AiPolicyService],
  exports: [AiPolicyService],
})
export class AiPolicyModule {}

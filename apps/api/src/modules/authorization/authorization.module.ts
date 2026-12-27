import {
  CanActivate,
  ExecutionContext,
  Global,
  HttpStatus,
  Injectable,
  Module,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import {
  DEFAULT_ROLE_PERMISSIONS,
  type AiCapability,
  type AiCapabilityMap,
  type CreationMode,
  type PermissionKey,
  type RoleKey,
} from "@verse/shared-types";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { RedisService } from "../../infrastructure/redis/redis.module";
import { AuditService } from "../audit/audit.module";
import { ApiException } from "../../common/errors/api-error";
import {
  REQUIRED_AI_CAPABILITY_KEY,
  REQUIRED_PERMISSIONS_KEY,
  type AuthenticatedUser,
  type ProjectAuthContext,
} from "../../common/decorators/auth.decorators";

export const CAPABILITY_COLUMN_MAP: Record<AiCapability, keyof AiPolicyFields> = {
  STORY_GENERATION: "storyGeneration",
  CHARACTER_GENERATION: "characterGeneration",
  DIALOGUE_ASSISTANCE: "dialogueAssistance",
  PLOT_ANALYSIS: "plotAnalysis",
  GRAMMAR_ASSISTANCE: "grammarAssistance",
  CHARACTER_IMAGE_GENERATION: "characterImageGeneration",
  BACKGROUND_GENERATION: "backgroundGeneration",
  PANEL_GENERATION: "panelGeneration",
  CONTINUITY_CHECKS: "continuityChecks",
};

export interface AiPolicyFields {
  storyGeneration: boolean;
  characterGeneration: boolean;
  dialogueAssistance: boolean;
  plotAnalysis: boolean;
  grammarAssistance: boolean;
  characterImageGeneration: boolean;
  backgroundGeneration: boolean;
  panelGeneration: boolean;
  continuityChecks: boolean;
}

export function policyRowToMap(row: AiPolicyFields): AiCapabilityMap {
  return {
    STORY_GENERATION: row.storyGeneration,
    CHARACTER_GENERATION: row.characterGeneration,
    DIALOGUE_ASSISTANCE: row.dialogueAssistance,
    PLOT_ANALYSIS: row.plotAnalysis,
    GRAMMAR_ASSISTANCE: row.grammarAssistance,
    CHARACTER_IMAGE_GENERATION: row.characterImageGeneration,
    BACKGROUND_GENERATION: row.backgroundGeneration,
    PANEL_GENERATION: row.panelGeneration,
    CONTINUITY_CHECKS: row.continuityChecks,
  };
}

export function mapToPolicyRow(map: AiCapabilityMap): AiPolicyFields {
  return {
    storyGeneration: map.STORY_GENERATION,
    characterGeneration: map.CHARACTER_GENERATION,
    dialogueAssistance: map.DIALOGUE_ASSISTANCE,
    plotAnalysis: map.PLOT_ANALYSIS,
    grammarAssistance: map.GRAMMAR_ASSISTANCE,
    characterImageGeneration: map.CHARACTER_IMAGE_GENERATION,
    backgroundGeneration: map.BACKGROUND_GENERATION,
    panelGeneration: map.PANEL_GENERATION,
    continuityChecks: map.CONTINUITY_CHECKS,
  };
}

@Injectable()
export class AuthorizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly audit: AuditService
  ) {}

  private cacheKey(projectId: string, userId: string) {
    return `authz:v1:${projectId}:${userId}`;
  }

  async invalidateMemberCache(projectId: string, userId: string) {
    await this.redis.del(this.cacheKey(projectId, userId));
  }

  async resolveProjectAuth(
    projectId: string,
    userId: string
  ): Promise<ProjectAuthContext> {
    const cached = await this.redis.get(this.cacheKey(projectId, userId));
    if (cached) {
      try {
        return JSON.parse(cached) as ProjectAuthContext;
      } catch {
        // Fall through to authoritative PostgreSQL lookup
      }
    }

    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: {
        project: { select: { id: true, creationMode: true, deletedAt: true } },
        role: {
          include: {
            rolePermissions: {
              include: { permission: { select: { key: true } } },
            },
          },
        },
      },
    });

    if (!member || member.removedAt || !member.project || member.project.deletedAt) {
      throw new ApiException(
        "NOT_PROJECT_MEMBER",
        "You do not have access to this project.",
        HttpStatus.FORBIDDEN
      );
    }

    const roleKey = member.role.key as RoleKey;
    const dbPerms = member.role.rolePermissions.map(
      (rp) => rp.permission.key as PermissionKey
    );
    const permissions =
      dbPerms.length > 0 ? dbPerms : DEFAULT_ROLE_PERMISSIONS[roleKey] ?? [];

    const context: ProjectAuthContext = {
      projectId: member.projectId,
      role: roleKey,
      permissions,
      creationMode: member.project.creationMode,
    };

    await this.redis.setEx(
      this.cacheKey(projectId, userId),
      60,
      JSON.stringify(context)
    );
    return context;
  }

  /**
   * Authoritative server-side enforcement of VERSE's 3 Creation Modes.
   * Always reads the live PostgreSQL ai_policies + creation_mode rows.
   */
  async assertAiCapabilityAllowed(params: {
    projectId: string;
    actorId: string;
    capability: AiCapability;
    ipAddress?: string | null;
  }): Promise<void> {
    const project = await this.prisma.mangaProject.findUnique({
      where: { id: params.projectId },
      include: { aiPolicy: true },
    });

    if (!project || project.deletedAt) {
      throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
    }

    if (project.creationMode === "CREATOR") {
      await this.audit.logAudit({
        projectId: project.id,
        actorId: params.actorId,
        eventType: "AI_DENIED",
        afterState: {
          capability: params.capability,
          mode: "CREATOR",
          reason: "AI_DISABLED_IN_CREATOR_MODE",
        },
        ipAddress: params.ipAddress ?? null,
      });
      throw new ApiException(
        "AI_DISABLED_IN_CREATOR_MODE",
        "All AI creative operations are strictly disabled under Creator Mode.",
        HttpStatus.FORBIDDEN,
        { capability: params.capability, mode: "CREATOR" }
      );
    }

    if (project.creationMode === "AI_ASSISTANCE") {
      return;
    }

    // LIMITED_AI: evaluate exact capability flag
    const col = CAPABILITY_COLUMN_MAP[params.capability];
    const allowed = project.aiPolicy ? Boolean(project.aiPolicy[col]) : false;
    if (!allowed) {
      await this.audit.logAudit({
        projectId: project.id,
        actorId: params.actorId,
        eventType: "AI_DENIED",
        afterState: {
          capability: params.capability,
          mode: "LIMITED_AI",
          reason: "AI_CAPABILITY_DISABLED",
        },
        ipAddress: params.ipAddress ?? null,
      });
      throw new ApiException(
        "AI_CAPABILITY_DISABLED",
        `AI capability "${params.capability}" is disabled under this project's Limited AI policy.`,
        HttpStatus.FORBIDDEN,
        { capability: params.capability, mode: "LIMITED_AI" }
      );
    }
  }
}

@Injectable()
export class ProjectMembershipGuard implements CanActivate {
  constructor(private readonly authz: AuthorizationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser; projectAuth?: ProjectAuthContext }
    >();
    const user = req.user;
    if (!user) {
      throw new ApiException("UNAUTHORIZED", "Authentication required.", HttpStatus.UNAUTHORIZED);
    }
    const projectId = (req.params?.projectId ?? req.params?.id) as string | undefined;
    if (!projectId) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "Missing project identifier.",
        HttpStatus.BAD_REQUEST
      );
    }
    req.projectAuth = await this.authz.resolveProjectAuth(projectId, user.id);
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<PermissionKey[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<{ projectAuth?: ProjectAuthContext }>();
    const auth = req.projectAuth;
    if (!auth) {
      throw new ApiException(
        "NOT_PROJECT_MEMBER",
        "Project membership verification required.",
        HttpStatus.FORBIDDEN
      );
    }

    const missing = required.filter((perm) => !auth.permissions.includes(perm));
    if (missing.length > 0) {
      throw new ApiException(
        "INSUFFICIENT_PERMISSION",
        `Your role (${auth.role}) lacks required permission: ${missing.join(", ")}.`,
        HttpStatus.FORBIDDEN,
        { role: auth.role, missing }
      );
    }
    return true;
  }
}

@Injectable()
export class AiPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authz: AuthorizationService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<AiCapability>(
      REQUIRED_AI_CAPABILITY_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!capability) return true;

    const req = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser; projectAuth?: ProjectAuthContext }
    >();
    if (!req.user || !req.projectAuth) {
      throw new ApiException("FORBIDDEN", "Authorization context missing.", HttpStatus.FORBIDDEN);
    }

    await this.authz.assertAiCapabilityAllowed({
      projectId: req.projectAuth.projectId,
      actorId: req.user.id,
      capability,
      ipAddress: req.ip ?? null,
    });
    return true;
  }
}

@Global()
@Module({
  providers: [
    AuthorizationService,
    ProjectMembershipGuard,
    PermissionsGuard,
    AiPolicyGuard,
  ],
  exports: [
    AuthorizationService,
    ProjectMembershipGuard,
    PermissionsGuard,
    AiPolicyGuard,
  ],
})
export class AuthorizationModule {}

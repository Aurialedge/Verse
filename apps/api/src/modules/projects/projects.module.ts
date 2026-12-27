import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import type { Request } from "express";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  DEFAULT_ROLE_PERMISSIONS,
  type RoleKey,
} from "@verse/shared-types";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuditService } from "../audit/audit.module";
import {
  PermissionsGuard,
  ProjectMembershipGuard,
  mapToPolicyRow,
  policyRowToMap,
} from "../authorization/authorization.module";
import { capabilityMapSchema } from "../ai-policy/ai-policy.module";
import {
  CurrentUser,
  ProjectAuth,
  RequirePermission,
  type AuthenticatedUser,
  type ProjectAuthContext,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { ApiException } from "../../common/errors/api-error";

export const createProjectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional().default(""),
  genre: z.string().trim().min(1).max(60).optional().default("Original"),
  coverImage: z.string().max(500).optional().default("/images/cover-neon-reverie.jpg"),
  creationMode: z.enum(["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"]).default("CREATOR"),
  readingDirection: z.enum(["RTL", "LTR"]).default("RTL"),
  aiCapabilities: capabilityMapSchema.optional(),
  worldName: z.string().max(120).optional().default(""),
  worldSetting: z.string().max(1000).optional().default(""),
});

export const updateProjectSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().max(1000).optional(),
  genre: z.string().trim().min(1).max(60).optional(),
  coverImage: z.string().max(500).optional(),
  readingDirection: z.enum(["RTL", "LTR"]).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ON_HIATUS", "COMPLETED", "ARCHIVED"]).optional(),
  expectedVersion: z.number().int().positive(),
});

export const deleteProjectSchema = z.object({
  confirmTitle: z.string().min(1),
});

export type CreateProjectDto = z.infer<typeof createProjectSchema>;
export type UpdateProjectDto = z.infer<typeof updateProjectSchema>;
export type DeleteProjectDto = z.infer<typeof deleteProjectSchema>;

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "manga-project"
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async listForUser(
    userId: string,
    filters: { search?: string; mode?: string; genre?: string }
  ) {
    const memberships = await this.prisma.projectMember.findMany({
      where: {
        userId,
        removedAt: null,
        project: {
          deletedAt: null,
          ...(filters.mode && ["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"].includes(filters.mode)
            ? { creationMode: filters.mode as "CREATOR" | "AI_ASSISTANCE" | "LIMITED_AI" }
            : {}),
          ...(filters.genre && filters.genre !== "ALL"
            ? { genre: filters.genre }
            : {}),
          ...(filters.search
            ? {
                OR: [
                  { title: { contains: filters.search, mode: "insensitive" } },
                  { description: { contains: filters.search, mode: "insensitive" } },
                  { genre: { contains: filters.search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
      },
      include: {
        role: true,
        project: {
          include: {
            aiPolicy: true,
            world: true,
            members: {
              where: { removedAt: null },
              include: { role: true, user: { include: { profile: true } } },
              take: 6,
            },
            _count: {
              select: {
                storyArcs: true,
                chapters: true,
                characters: true,
                locations: true,
                pages: true,
                assets: true,
              },
            },
          },
        },
      },
      orderBy: { project: { updatedAt: "desc" } },
    });

    return memberships.map((m) => this.serialize(m.project, m.role.key as RoleKey));
  }

  async getById(projectId: string, callerRole: RoleKey) {
    const project = await this.prisma.mangaProject.findUnique({
      where: { id: projectId },
      include: {
        aiPolicy: true,
        world: true,
        members: {
          where: { removedAt: null },
          include: { role: true, user: { include: { profile: true } } },
        },
        _count: {
          select: {
            storyArcs: true,
            chapters: true,
            characters: true,
            locations: true,
            pages: true,
            assets: true,
          },
        },
      },
    });
    if (!project || project.deletedAt) {
      throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
    }
    return this.serialize(project, callerRole);
  }

  private serialize(
    project: {
      id: string;
      ownerId: string;
      title: string;
      slug: string;
      description: string;
      genre: string;
      coverImage: string;
      creationMode: "CREATOR" | "AI_ASSISTANCE" | "LIMITED_AI";
      readingDirection: "RTL" | "LTR";
      status: "DRAFT" | "ACTIVE" | "ON_HIATUS" | "COMPLETED" | "ARCHIVED";
      version: number;
      createdAt: Date;
      updatedAt: Date;
      aiPolicy: {
        storyGeneration: boolean;
        characterGeneration: boolean;
        dialogueAssistance: boolean;
        plotAnalysis: boolean;
        grammarAssistance: boolean;
        characterImageGeneration: boolean;
        backgroundGeneration: boolean;
        panelGeneration: boolean;
        continuityChecks: boolean;
      } | null;
      world: { name: string; settingSummary: string } | null;
      members: Array<{
        userId: string;
        role: { key: string };
        user: {
          profile: { displayName: string; avatarColor: string } | null;
        };
      }>;
      _count: {
        storyArcs: number;
        chapters: number;
        characters: number;
        locations: number;
        pages: number;
        assets: number;
      };
    },
    role: RoleKey
  ) {
    return {
      id: project.id,
      ownerId: project.ownerId,
      title: project.title,
      slug: project.slug,
      description: project.description,
      genre: project.genre,
      coverImage: project.coverImage,
      creationMode: project.creationMode,
      readingDirection: project.readingDirection,
      status: project.status,
      role,
      permissions: DEFAULT_ROLE_PERMISSIONS[role] ?? [],
      aiCapabilities: project.aiPolicy
        ? policyRowToMap(project.aiPolicy)
        : DEFAULT_CAPABILITIES_BY_MODE[project.creationMode],
      worldName: project.world?.name ?? `${project.title} Universe`,
      worldSetting: project.world?.settingSummary ?? "",
      version: project.version,
      counts: {
        arcs: project._count.storyArcs,
        chapters: project._count.chapters,
        scenes: 0,
        characters: project._count.characters,
        locations: project._count.locations,
        pages: project._count.pages,
        assets: project._count.assets,
        pendingReviews: 0,
      },
      collaborators: project.members.map((mem) => {
        const name = mem.user.profile?.displayName ?? "Creator";
        return {
          id: mem.userId,
          name,
          initials: initials(name) || "CR",
          role: mem.role.key as RoleKey,
          color: mem.user.profile?.avatarColor ?? "#C63A2A",
          online: false,
        };
      }),
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  async create(userId: string, dto: CreateProjectDto, ipAddress?: string | null) {
    const ownerRole = await this.prisma.role.findUnique({ where: { key: "OWNER" } });
    if (!ownerRole) {
      throw new ApiException(
        "INTERNAL_ERROR",
        "System roles have not been seeded. Run npm run db:seed.",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }

    const capabilities =
      dto.creationMode === "LIMITED_AI"
        ? (dto.aiCapabilities ?? DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI)
        : DEFAULT_CAPABILITIES_BY_MODE[dto.creationMode];

    const created = await this.prisma.$transaction(async (tx) => {
      const project = await tx.mangaProject.create({
        data: {
          ownerId: userId,
          title: dto.title,
          slug: slugify(dto.title),
          description: dto.description,
          genre: dto.genre,
          coverImage: dto.coverImage,
          creationMode: dto.creationMode,
          readingDirection: dto.readingDirection,
          aiPolicy: {
            create: {
              ...mapToPolicyRow(capabilities),
              updatedById: userId,
            },
          },
          world: {
            create: {
              name: dto.worldName || `${dto.title} Universe`,
              settingSummary: dto.worldSetting,
            },
          },
          members: {
            create: {
              userId,
              roleId: ownerRole.id,
            },
          },
        },
        include: {
          aiPolicy: true,
          world: true,
          members: {
            include: { role: true, user: { include: { profile: true } } },
          },
          _count: {
            select: {
              storyArcs: true,
              chapters: true,
              characters: true,
              locations: true,
              pages: true,
              assets: true,
            },
          },
        },
      });
      return project;
    });

    await this.audit.logAudit({
      projectId: created.id,
      actorId: userId,
      eventType: "PROJECT_CREATED",
      afterState: { title: created.title, creationMode: created.creationMode },
      ipAddress: ipAddress ?? null,
    });

    await this.audit.logActivity({
      projectId: created.id,
      actorId: userId,
      actionType: "project.created",
      targetType: "project",
      targetId: created.id,
      metadata: { title: created.title, creationMode: created.creationMode },
    });

    return this.serialize(created, "OWNER");
  }

  async update(
    projectId: string,
    actorId: string,
    callerRole: RoleKey,
    dto: UpdateProjectDto
  ) {
    const existing = await this.prisma.mangaProject.findUnique({
      where: { id: projectId },
    });
    if (!existing || existing.deletedAt) {
      throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
    }

    if (existing.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "Project was updated by another collaborator. Reload and retry.",
        HttpStatus.CONFLICT,
        { currentVersion: existing.version }
      );
    }

    const updated = await this.prisma.mangaProject.update({
      where: { id: projectId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title, slug: slugify(dto.title) } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.genre !== undefined ? { genre: dto.genre } : {}),
        ...(dto.coverImage !== undefined ? { coverImage: dto.coverImage } : {}),
        ...(dto.readingDirection !== undefined
          ? { readingDirection: dto.readingDirection }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        version: { increment: 1 },
      },
      include: {
        aiPolicy: true,
        world: true,
        members: {
          where: { removedAt: null },
          include: { role: true, user: { include: { profile: true } } },
        },
        _count: {
          select: {
            storyArcs: true,
            chapters: true,
            characters: true,
            locations: true,
            pages: true,
            assets: true,
          },
        },
      },
    });

    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "project.updated",
      targetType: "project",
      targetId: projectId,
      metadata: { title: updated.title },
    });

    return this.serialize(updated, callerRole);
  }

  async softDelete(
    projectId: string,
    actorId: string,
    dto: DeleteProjectDto,
    ipAddress?: string | null
  ) {
    const existing = await this.prisma.mangaProject.findUnique({
      where: { id: projectId },
    });
    if (!existing || existing.deletedAt) {
      throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
    }

    if (dto.confirmTitle.trim() !== existing.title) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "Confirmation title does not match the project title.",
        HttpStatus.BAD_REQUEST
      );
    }

    await this.prisma.mangaProject.update({
      where: { id: projectId },
      data: { deletedAt: new Date(), status: "ARCHIVED" },
    });

    await this.audit.logAudit({
      projectId,
      actorId,
      eventType: "PROJECT_DELETED",
      beforeState: { title: existing.title },
      ipAddress: ipAddress ?? null,
    });
  }

  async getActivity(projectId: string) {
    const rows = await this.prisma.activityLog.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { actor: { include: { profile: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      actorName: r.actor?.profile?.displayName ?? "System",
      actorInitials: initials(r.actor?.profile?.displayName ?? "SY") || "SY",
      actorColor: r.actor?.profile?.avatarColor ?? "#5A554E",
      actionType: r.actionType,
      targetType: r.targetType,
      targetId: r.targetId,
      metadata: r.metadata,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async getAuditLogs(projectId: string) {
    const rows = await this.prisma.auditLog.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: { actor: { include: { profile: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      eventType: r.eventType,
      actorName: r.actor?.profile?.displayName ?? "System",
      beforeState: r.beforeState,
      afterState: r.afterState,
      ipAddress: r.ipAddress,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

@Controller("projects")
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query("search") search?: string,
    @Query("mode") mode?: string,
    @Query("genre") genre?: string
  ) {
    return this.projects.listForUser(user.id, { search, mode, genre });
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createProjectSchema)) dto: CreateProjectDto,
    @Req() req: Request
  ) {
    return this.projects.create(user.id, dto, req.ip ?? null);
  }

  @Get(":projectId")
  @UseGuards(ProjectMembershipGuard, PermissionsGuard)
  @RequirePermission("project.read")
  getOne(@ProjectAuth() auth: ProjectAuthContext) {
    return this.projects.getById(auth.projectId, auth.role);
  }

  @Patch(":projectId")
  @UseGuards(ProjectMembershipGuard, PermissionsGuard)
  @RequirePermission("project.update")
  update(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProjectSchema)) dto: UpdateProjectDto
  ) {
    return this.projects.update(auth.projectId, user.id, auth.role, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(":projectId")
  @UseGuards(ProjectMembershipGuard, PermissionsGuard)
  @RequirePermission("project.delete")
  remove(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(deleteProjectSchema)) dto: DeleteProjectDto,
    @Req() req: Request
  ) {
    return this.projects.softDelete(auth.projectId, user.id, dto, req.ip ?? null);
  }

  @Get(":projectId/activity")
  @UseGuards(ProjectMembershipGuard, PermissionsGuard)
  @RequirePermission("project.read")
  activity(@ProjectAuth() auth: ProjectAuthContext) {
    return this.projects.getActivity(auth.projectId);
  }

  @Get(":projectId/audit")
  @UseGuards(ProjectMembershipGuard, PermissionsGuard)
  @RequirePermission("project.audit.read")
  audit(@ProjectAuth() auth: ProjectAuthContext) {
    return this.projects.getAuditLogs(auth.projectId);
  }
}

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}

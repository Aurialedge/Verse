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
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuditService } from "../audit/audit.module";
import {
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

const updateWorldSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(4000).optional(),
  settingSummary: z.string().max(2000).optional(),
  historicalBackground: z.string().max(6000).optional(),
  rulesAndLaws: z.string().max(6000).optional(),
  powerSystems: z.string().max(6000).optional(),
  factionsMeta: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  expectedVersion: z.number().int().positive(),
});

const loreSchema = z.object({
  title: z.string().trim().min(1).max(140),
  category: z.enum(["HISTORY", "FACTION", "ARTIFACT", "RULE", "CULTURE", "MYTH"]),
  content: z.string().max(12000).default(""),
  tags: z.array(z.string().trim().min(1).max(32)).max(20).optional().default([]),
});

const timelineSchema = z.object({
  name: z.string().trim().min(1).max(120),
  eraLabel: z.string().max(80).optional().default(""),
});

const timelineEventSchema = z.object({
  title: z.string().trim().min(1).max(140),
  dateLabel: z.string().max(60).optional().default(""),
  summary: z.string().max(2000).optional().default(""),
  sortOrder: z.number().int().min(0).optional(),
});

const locationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  region: z.string().max(100).optional().default(""),
  atmosphere: z.string().max(200).optional().default(""),
  description: z.string().max(4000).optional().default(""),
});

@Injectable()
export class UniverseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async getWorld(projectId: string) {
    let world = await this.prisma.world.findUnique({ where: { projectId } });
    if (!world) {
      const project = await this.prisma.mangaProject.findUnique({ where: { id: projectId } });
      if (!project || project.deletedAt) {
        throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
      }
      world = await this.prisma.world.create({
        data: { projectId, name: `${project.title} Universe` },
      });
    }
    return { ...world, updatedAt: world.updatedAt.toISOString() };
  }

  async updateWorld(
    projectId: string,
    actorId: string,
    dto: z.infer<typeof updateWorldSchema>
  ) {
    const existing = await this.getWorld(projectId);
    if (existing.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "World bible was updated by another collaborator. Reload and retry.",
        HttpStatus.CONFLICT,
        { currentVersion: existing.version }
      );
    }
    const updated = await this.prisma.world.update({
      where: { projectId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.settingSummary !== undefined ? { settingSummary: dto.settingSummary } : {}),
        ...(dto.historicalBackground !== undefined
          ? { historicalBackground: dto.historicalBackground }
          : {}),
        ...(dto.rulesAndLaws !== undefined ? { rulesAndLaws: dto.rulesAndLaws } : {}),
        ...(dto.powerSystems !== undefined ? { powerSystems: dto.powerSystems } : {}),
        ...(dto.factionsMeta !== undefined ? { factionsMeta: dto.factionsMeta } : {}),
        version: { increment: 1 },
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "world.updated",
      targetType: "world",
      targetId: updated.id,
      metadata: { name: updated.name },
    });
    return { ...updated, updatedAt: updated.updatedAt.toISOString() };
  }

  // Lore Entries
  async listLore(projectId: string) {
    const rows = await this.prisma.loreEntry.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
  }

  async createLore(projectId: string, actorId: string, dto: z.infer<typeof loreSchema>) {
    const world = await this.getWorld(projectId);
    const created = await this.prisma.loreEntry.create({
      data: {
        projectId,
        worldId: world.id,
        title: dto.title,
        category: dto.category,
        content: dto.content,
        tags: dto.tags,
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "lore.created",
      targetType: "lore",
      targetId: created.id,
      metadata: { title: created.title },
    });
    return { ...created, updatedAt: created.updatedAt.toISOString() };
  }

  async deleteLore(projectId: string, loreId: string) {
    const res = await this.prisma.loreEntry.updateMany({
      where: { id: loreId, projectId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Lore entry not found.", HttpStatus.NOT_FOUND);
    }
  }

  // Timelines
  async listTimelines(projectId: string) {
    return this.prisma.storyTimeline.findMany({
      where: { projectId },
      include: { events: { orderBy: { sortOrder: "asc" } } },
      orderBy: { createdAt: "asc" },
    });
  }

  async createTimeline(projectId: string, dto: z.infer<typeof timelineSchema>) {
    const world = await this.getWorld(projectId);
    return this.prisma.storyTimeline.create({
      data: { projectId, worldId: world.id, name: dto.name, eraLabel: dto.eraLabel },
      include: { events: true },
    });
  }

  async addTimelineEvent(
    projectId: string,
    timelineId: string,
    dto: z.infer<typeof timelineEventSchema>
  ) {
    const timeline = await this.prisma.storyTimeline.findFirst({
      where: { id: timelineId, projectId },
      include: { _count: { select: { events: true } } },
    });
    if (!timeline) {
      throw new ApiException("NOT_FOUND", "Timeline not found.", HttpStatus.NOT_FOUND);
    }
    return this.prisma.timelineEvent.create({
      data: {
        timelineId,
        title: dto.title,
        dateLabel: dto.dateLabel,
        summary: dto.summary,
        sortOrder: dto.sortOrder ?? timeline._count.events,
      },
    });
  }

  // Locations
  async listLocations(projectId: string) {
    const rows = await this.prisma.location.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
  }

  async createLocation(
    projectId: string,
    actorId: string,
    dto: z.infer<typeof locationSchema>
  ) {
    const world = await this.getWorld(projectId);
    const created = await this.prisma.location.create({
      data: {
        projectId,
        worldId: world.id,
        name: dto.name,
        region: dto.region,
        atmosphere: dto.atmosphere,
        description: dto.description,
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "location.created",
      targetType: "location",
      targetId: created.id,
      metadata: { name: created.name },
    });
    return { ...created, updatedAt: created.updatedAt.toISOString() };
  }

  async updateLocation(
    projectId: string,
    locationId: string,
    dto: Partial<z.infer<typeof locationSchema>> & { expectedVersion?: number }
  ) {
    const existing = await this.prisma.location.findFirst({
      where: { id: locationId, projectId, deletedAt: null },
    });
    if (!existing) {
      throw new ApiException("NOT_FOUND", "Location not found.", HttpStatus.NOT_FOUND);
    }
    if (dto.expectedVersion && existing.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "Location was updated by another collaborator.",
        HttpStatus.CONFLICT,
        { currentVersion: existing.version }
      );
    }
    const updated = await this.prisma.location.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.region !== undefined ? { region: dto.region } : {}),
        ...(dto.atmosphere !== undefined ? { atmosphere: dto.atmosphere } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        version: { increment: 1 },
      },
    });
    return { ...updated, updatedAt: updated.updatedAt.toISOString() };
  }

  async deleteLocation(projectId: string, locationId: string) {
    const res = await this.prisma.location.updateMany({
      where: { id: locationId, projectId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Location not found.", HttpStatus.NOT_FOUND);
    }
  }
}

@Controller("projects/:projectId")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class UniverseController {
  constructor(private readonly universe: UniverseService) {}

  @Get("world")
  @RequirePermission("project.read")
  getWorld(@ProjectAuth() auth: ProjectAuthContext) {
    return this.universe.getWorld(auth.projectId);
  }

  @Patch("world")
  @RequirePermission("world.write")
  updateWorld(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateWorldSchema)) dto: z.infer<typeof updateWorldSchema>
  ) {
    return this.universe.updateWorld(auth.projectId, user.id, dto);
  }

  @Get("lore")
  @RequirePermission("project.read")
  listLore(@ProjectAuth() auth: ProjectAuthContext) {
    return this.universe.listLore(auth.projectId);
  }

  @Post("lore")
  @RequirePermission("world.write")
  createLore(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(loreSchema)) dto: z.infer<typeof loreSchema>
  ) {
    return this.universe.createLore(auth.projectId, user.id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("lore/:loreId")
  @RequirePermission("world.write")
  deleteLore(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("loreId") loreId: string
  ) {
    return this.universe.deleteLore(auth.projectId, loreId);
  }

  @Get("timelines")
  @RequirePermission("project.read")
  listTimelines(@ProjectAuth() auth: ProjectAuthContext) {
    return this.universe.listTimelines(auth.projectId);
  }

  @Post("timelines")
  @RequirePermission("world.write")
  createTimeline(
    @ProjectAuth() auth: ProjectAuthContext,
    @Body(new ZodValidationPipe(timelineSchema)) dto: z.infer<typeof timelineSchema>
  ) {
    return this.universe.createTimeline(auth.projectId, dto);
  }

  @Post("timelines/:timelineId/events")
  @RequirePermission("world.write")
  addEvent(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("timelineId") timelineId: string,
    @Body(new ZodValidationPipe(timelineEventSchema)) dto: z.infer<typeof timelineEventSchema>
  ) {
    return this.universe.addTimelineEvent(auth.projectId, timelineId, dto);
  }

  @Get("locations")
  @RequirePermission("project.read")
  listLocations(@ProjectAuth() auth: ProjectAuthContext) {
    return this.universe.listLocations(auth.projectId);
  }

  @Post("locations")
  @RequirePermission("world.write")
  createLocation(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(locationSchema)) dto: z.infer<typeof locationSchema>
  ) {
    return this.universe.createLocation(auth.projectId, user.id, dto);
  }

  @Patch("locations/:locationId")
  @RequirePermission("world.write")
  updateLocation(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("locationId") locationId: string,
    @Body(new ZodValidationPipe(locationSchema.partial().extend({ expectedVersion: z.number().int().positive().optional() })))
    dto: Partial<z.infer<typeof locationSchema>> & { expectedVersion?: number }
  ) {
    return this.universe.updateLocation(auth.projectId, locationId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("locations/:locationId")
  @RequirePermission("world.write")
  deleteLocation(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("locationId") locationId: string
  ) {
    return this.universe.deleteLocation(auth.projectId, locationId);
  }
}

@Module({
  controllers: [UniverseController],
  providers: [UniverseService],
  exports: [UniverseService],
})
export class UniverseModule {}

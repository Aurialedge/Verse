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
import { Prisma } from "@prisma/client";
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

const arcSchema = z.object({
  title: z.string().trim().min(1).max(140),
  summary: z.string().max(2000).optional().default(""),
});

const chapterSchema = z.object({
  title: z.string().trim().min(1).max(140),
  summary: z.string().max(2000).optional().default(""),
  chapterNumber: z.number().int().positive().optional(),
  status: z.enum(["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED"]).optional(),
});

const sceneSchema = z.object({
  title: z.string().trim().min(1).max(140),
  summary: z.string().max(2000).optional().default(""),
  proseContent: z.string().max(200000).optional().default(""),
  tiptapJson: z.record(z.unknown()).nullable().optional(),
  status: z.enum(["DRAFT", "IN_REVIEW", "APPROVED"]).optional(),
});

const dialogueSchema = z.object({
  characterId: z.string().uuid().nullable().optional(),
  speakerLabel: z.string().trim().min(1).max(80),
  lineText: z.string().trim().min(1).max(2000),
  emotionCue: z.string().max(60).optional().default(""),
  deliveryStyle: z
    .enum(["SPEECH", "THOUGHT", "SHOUT", "WHISPER", "NARRATION"])
    .optional()
    .default("SPEECH"),
});

const versionLabelSchema = z.object({
  label: z.string().max(120).optional().default(""),
});

function countWords(text: string): number {
  const plain = text.replace(/<[^>]+>/g, " ").trim();
  if (!plain) return 0;
  return plain.split(/\s+/).length;
}

@Injectable()
export class StoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async getTree(projectId: string) {
    const arcs = await this.prisma.storyArc.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: {
        chapters: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          include: {
            scenes: {
              where: { deletedAt: null },
              orderBy: { sortOrder: "asc" },
              include: {
                dialogueLines: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
      },
    });

    return arcs.map((arc) => ({
      id: arc.id,
      projectId: arc.projectId,
      title: arc.title,
      summary: arc.summary,
      sortOrder: arc.sortOrder,
      version: arc.version,
      chapters: arc.chapters.map((ch) => ({
        id: ch.id,
        arcId: ch.arcId,
        chapterNumber: ch.chapterNumber,
        title: ch.title,
        summary: ch.summary,
        status: ch.status,
        sortOrder: ch.sortOrder,
        version: ch.version,
        updatedAt: ch.updatedAt.toISOString(),
        scenes: ch.scenes.map((sc) => ({
          id: sc.id,
          chapterId: sc.chapterId,
          title: sc.title,
          summary: sc.summary,
          proseContent: sc.proseContent,
          tiptapJson: (sc.tiptapJson as Record<string, unknown> | null) ?? null,
          wordCount: sc.wordCount,
          sortOrder: sc.sortOrder,
          status: sc.status,
          version: sc.version,
          updatedAt: sc.updatedAt.toISOString(),
          dialogueLines: sc.dialogueLines,
        })),
      })),
    }));
  }

  async createArc(projectId: string, actorId: string, dto: z.infer<typeof arcSchema>) {
    const count = await this.prisma.storyArc.count({ where: { projectId, deletedAt: null } });
    const arc = await this.prisma.storyArc.create({
      data: { projectId, title: dto.title, summary: dto.summary, sortOrder: count },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "arc.created",
      targetType: "arc",
      targetId: arc.id,
      metadata: { title: arc.title },
    });
    return { ...arc, chapters: [] };
  }

  async createChapter(
    projectId: string,
    arcId: string,
    actorId: string,
    dto: z.infer<typeof chapterSchema>
  ) {
    const arc = await this.prisma.storyArc.findFirst({
      where: { id: arcId, projectId, deletedAt: null },
      include: { _count: { select: { chapters: { where: { deletedAt: null } } } } },
    });
    if (!arc) {
      throw new ApiException("NOT_FOUND", "Story arc not found.", HttpStatus.NOT_FOUND);
    }
    const nextNum = dto.chapterNumber ?? arc._count.chapters + 1;
    const chapter = await this.prisma.chapter.create({
      data: {
        projectId,
        arcId,
        chapterNumber: nextNum,
        title: dto.title,
        summary: dto.summary,
        status: dto.status ?? "DRAFT",
        sortOrder: arc._count.chapters,
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "chapter.created",
      targetType: "chapter",
      targetId: chapter.id,
      metadata: { title: chapter.title, chapterNumber: nextNum },
    });
    return { ...chapter, updatedAt: chapter.updatedAt.toISOString(), scenes: [] };
  }

  async createScene(
    projectId: string,
    chapterId: string,
    actorId: string,
    dto: z.infer<typeof sceneSchema>
  ) {
    const chapter = await this.prisma.chapter.findFirst({
      where: { id: chapterId, projectId, deletedAt: null },
      include: { _count: { select: { scenes: { where: { deletedAt: null } } } } },
    });
    if (!chapter) {
      throw new ApiException("NOT_FOUND", "Chapter not found.", HttpStatus.NOT_FOUND);
    }
    const scene = await this.prisma.scene.create({
      data: {
        projectId,
        chapterId,
        title: dto.title,
        summary: dto.summary,
        proseContent: dto.proseContent,
        tiptapJson: dto.tiptapJson
          ? (dto.tiptapJson as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        wordCount: countWords(dto.proseContent),
        status: dto.status ?? "DRAFT",
        sortOrder: chapter._count.scenes,
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "scene.created",
      targetType: "scene",
      targetId: scene.id,
      metadata: { title: scene.title },
    });
    return { ...scene, updatedAt: scene.updatedAt.toISOString(), dialogueLines: [] };
  }

  async updateScene(
    projectId: string,
    sceneId: string,
    dto: Partial<z.infer<typeof sceneSchema>> & { expectedVersion: number }
  ) {
    const existing = await this.prisma.scene.findFirst({
      where: { id: sceneId, projectId, deletedAt: null },
    });
    if (!existing) {
      throw new ApiException("NOT_FOUND", "Scene not found.", HttpStatus.NOT_FOUND);
    }
    if (existing.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "Scene was modified by another collaborator. Save a snapshot or reload.",
        HttpStatus.CONFLICT,
        { currentVersion: existing.version }
      );
    }

    const prose = dto.proseContent ?? existing.proseContent;
    const updated = await this.prisma.scene.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
        ...(dto.proseContent !== undefined ? { proseContent: dto.proseContent } : {}),
        ...(dto.tiptapJson !== undefined
          ? {
              tiptapJson: dto.tiptapJson
                ? (dto.tiptapJson as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        wordCount: countWords(prose),
        version: { increment: 1 },
      },
      include: { dialogueLines: { orderBy: { sortOrder: "asc" } } },
    });
    return { ...updated, updatedAt: updated.updatedAt.toISOString() };
  }

  async addDialogueLine(
    projectId: string,
    sceneId: string,
    dto: z.infer<typeof dialogueSchema>
  ) {
    const scene = await this.prisma.scene.findFirst({
      where: { id: sceneId, projectId, deletedAt: null },
      include: { _count: { select: { dialogueLines: true } } },
    });
    if (!scene) {
      throw new ApiException("NOT_FOUND", "Scene not found.", HttpStatus.NOT_FOUND);
    }
    return this.prisma.dialogueLine.create({
      data: {
        projectId,
        sceneId,
        characterId: dto.characterId ?? null,
        speakerLabel: dto.speakerLabel,
        lineText: dto.lineText,
        emotionCue: dto.emotionCue,
        deliveryStyle: dto.deliveryStyle,
        sortOrder: scene._count.dialogueLines,
      },
    });
  }

  async deleteDialogueLine(projectId: string, lineId: string) {
    const res = await this.prisma.dialogueLine.deleteMany({
      where: { id: lineId, projectId },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Dialogue line not found.", HttpStatus.NOT_FOUND);
    }
  }

  // Immutable Version Snapshots & Restore
  async snapshotScene(
    projectId: string,
    sceneId: string,
    actorId: string,
    label: string
  ) {
    const scene = await this.prisma.scene.findFirst({
      where: { id: sceneId, projectId, deletedAt: null },
      include: { dialogueLines: { orderBy: { sortOrder: "asc" } } },
    });
    if (!scene) {
      throw new ApiException("NOT_FOUND", "Scene not found.", HttpStatus.NOT_FOUND);
    }
    const latest = await this.prisma.documentVersion.findFirst({
      where: { projectId, entityType: "SCENE", entityId: sceneId },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true },
    });
    const nextNum = (latest?.versionNumber ?? 0) + 1;

    const version = await this.prisma.documentVersion.create({
      data: {
        projectId,
        entityType: "SCENE",
        entityId: sceneId,
        versionNumber: nextNum,
        label: label || `Snapshot v${nextNum}`,
        source: "MANUAL",
        createdById: actorId,
        snapshotPayload: {
          title: scene.title,
          summary: scene.summary,
          proseContent: scene.proseContent,
          tiptapJson: scene.tiptapJson,
          wordCount: scene.wordCount,
        } as Prisma.InputJsonValue,
      },
      include: { createdBy: { include: { profile: true } } },
    });

    return {
      id: version.id,
      entityType: version.entityType,
      entityId: version.entityId,
      versionNumber: version.versionNumber,
      label: version.label,
      source: version.source,
      snapshotPayload: version.snapshotPayload,
      createdByName: version.createdBy?.profile?.displayName ?? "Creator",
      createdAt: version.createdAt.toISOString(),
    };
  }

  async listSceneVersions(projectId: string, sceneId: string) {
    const rows = await this.prisma.documentVersion.findMany({
      where: { projectId, entityType: "SCENE", entityId: sceneId },
      orderBy: { versionNumber: "desc" },
      include: { createdBy: { include: { profile: true } } },
    });
    return rows.map((v) => ({
      id: v.id,
      entityType: v.entityType,
      entityId: v.entityId,
      versionNumber: v.versionNumber,
      label: v.label,
      source: v.source,
      snapshotPayload: v.snapshotPayload,
      createdByName: v.createdBy?.profile?.displayName ?? "Creator",
      createdAt: v.createdAt.toISOString(),
    }));
  }

  async restoreSceneVersion(
    projectId: string,
    sceneId: string,
    versionId: string,
    actorId: string
  ) {
    const version = await this.prisma.documentVersion.findFirst({
      where: { id: versionId, projectId, entityType: "SCENE", entityId: sceneId },
    });
    if (!version) {
      throw new ApiException("NOT_FOUND", "Version snapshot not found.", HttpStatus.NOT_FOUND);
    }
    const payload = version.snapshotPayload as {
      title?: string;
      summary?: string;
      proseContent?: string;
      tiptapJson?: Record<string, unknown> | null;
    };

    const restored = await this.prisma.scene.update({
      where: { id: sceneId },
      data: {
        title: payload.title,
        summary: payload.summary ?? "",
        proseContent: payload.proseContent ?? "",
        tiptapJson: payload.tiptapJson
          ? (payload.tiptapJson as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        wordCount: countWords(payload.proseContent ?? ""),
        version: { increment: 1 },
      },
      include: { dialogueLines: { orderBy: { sortOrder: "asc" } } },
    });

    await this.snapshotScene(projectId, sceneId, actorId, `Restored from v${version.versionNumber}`);
    return { ...restored, updatedAt: restored.updatedAt.toISOString() };
  }
}

@Controller("projects/:projectId/story")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class StoryController {
  constructor(private readonly story: StoryService) {}

  @Get("tree")
  @RequirePermission("project.read")
  getTree(@ProjectAuth() auth: ProjectAuthContext) {
    return this.story.getTree(auth.projectId);
  }

  @Post("arcs")
  @RequirePermission("story.write")
  createArc(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(arcSchema)) dto: z.infer<typeof arcSchema>
  ) {
    return this.story.createArc(auth.projectId, user.id, dto);
  }

  @Post("arcs/:arcId/chapters")
  @RequirePermission("story.write")
  createChapter(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("arcId") arcId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(chapterSchema)) dto: z.infer<typeof chapterSchema>
  ) {
    return this.story.createChapter(auth.projectId, arcId, user.id, dto);
  }

  @Post("chapters/:chapterId/scenes")
  @RequirePermission("story.write")
  createScene(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("chapterId") chapterId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(sceneSchema)) dto: z.infer<typeof sceneSchema>
  ) {
    return this.story.createScene(auth.projectId, chapterId, user.id, dto);
  }

  @Patch("scenes/:sceneId")
  @RequirePermission("story.write")
  updateScene(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("sceneId") sceneId: string,
    @Body(
      new ZodValidationPipe(
        sceneSchema.partial().extend({ expectedVersion: z.number().int().positive() })
      )
    )
    dto: Partial<z.infer<typeof sceneSchema>> & { expectedVersion: number }
  ) {
    return this.story.updateScene(auth.projectId, sceneId, dto);
  }

  @Post("scenes/:sceneId/dialogues")
  @RequirePermission("story.write")
  addDialogue(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("sceneId") sceneId: string,
    @Body(new ZodValidationPipe(dialogueSchema)) dto: z.infer<typeof dialogueSchema>
  ) {
    return this.story.addDialogueLine(auth.projectId, sceneId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("dialogues/:lineId")
  @RequirePermission("story.write")
  deleteDialogue(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("lineId") lineId: string
  ) {
    return this.story.deleteDialogueLine(auth.projectId, lineId);
  }

  @Get("scenes/:sceneId/versions")
  @RequirePermission("project.read")
  listVersions(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("sceneId") sceneId: string
  ) {
    return this.story.listSceneVersions(auth.projectId, sceneId);
  }

  @Post("scenes/:sceneId/versions")
  @RequirePermission("story.write")
  createSnapshot(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("sceneId") sceneId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(versionLabelSchema)) dto: z.infer<typeof versionLabelSchema>
  ) {
    return this.story.snapshotScene(auth.projectId, sceneId, user.id, dto.label);
  }

  @Post("scenes/:sceneId/versions/:versionId/restore")
  @RequirePermission("story.write")
  restoreSnapshot(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("sceneId") sceneId: string,
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.story.restoreSceneVersion(auth.projectId, sceneId, versionId, user.id);
  }
}

@Module({
  controllers: [StoryController],
  providers: [StoryService],
  exports: [StoryService],
})
export class StoryModule {}

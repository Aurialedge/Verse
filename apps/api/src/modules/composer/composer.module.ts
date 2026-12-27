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
  Post,
  Put,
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

const LAYOUT_TEMPLATES = [
  "4-panel-classic",
  "yonkoma",
  "action-splash",
  "dialogue-spread",
  "blank",
] as const;

const createPageSchema = z.object({
  title: z.string().max(120).optional().default(""),
  chapterId: z.string().uuid().optional().nullable(),
  layoutTemplate: z.enum(LAYOUT_TEMPLATES).optional().default("4-panel-classic"),
  readingDirection: z.enum(["RTL", "LTR"]).optional().default("RTL"),
});

const panelInputSchema = z.object({
  id: z.string().optional(),
  assetId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0),
  label: z.string().max(80).optional().default(""),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number().optional().default(0),
  borderWidth: z.number().min(0).max(20).optional().default(3),
  borderColor: z.string().max(32).optional().default("#0E0D0C"),
  bgColor: z.string().max(32).optional().default("#EAE2D3"),
  cropX: z.number().optional().default(0),
  cropY: z.number().optional().default(0),
  cropScale: z.number().min(0.2).max(6).optional().default(1),
});

const bubbleInputSchema = z.object({
  id: z.string().optional(),
  panelId: z.string().nullable().optional(),
  characterId: z.string().uuid().nullable().optional(),
  style: z.enum(["SPEECH", "THOUGHT", "SHOUT", "WHISPER", "NARRATION"]).default("SPEECH"),
  speakerLabel: z.string().max(80).optional().default(""),
  text: z.string().max(1000).default(""),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  tailDirection: z.enum(["LEFT", "RIGHT", "BOTTOM", "NONE"]).optional().default("BOTTOM"),
  fontSize: z.number().min(8).max(48).optional().default(15),
  sortOrder: z.number().int().min(0),
});

const saveCompositionSchema = z.object({
  title: z.string().max(120).optional(),
  layoutTemplate: z.enum(LAYOUT_TEMPLATES).optional(),
  backgroundColor: z.string().max(32).optional(),
  readingDirection: z.enum(["RTL", "LTR"]).optional(),
  expectedVersion: z.number().int().positive(),
  panels: z.array(panelInputSchema).max(30),
  speechBubbles: z.array(bubbleInputSchema).max(60),
});

export function presetPanelsForTemplate(template: (typeof LAYOUT_TEMPLATES)[number]) {
  // B4/B5 print ratio 800 x 1132 with 44px margin
  switch (template) {
    case "yonkoma":
      return [0, 1, 2, 3].map((i) => ({
        sortOrder: i,
        label: `Panel ${i + 1}`,
        x: 110,
        y: 44 + i * 268,
        width: 580,
        height: 244,
      }));
    case "action-splash":
      return [
        { sortOrder: 0, label: "Splash Frame", x: 44, y: 44, width: 712, height: 680 },
        { sortOrder: 1, label: "Reaction Left", x: 44, y: 748, width: 344, height: 340 },
        { sortOrder: 2, label: "Reaction Right", x: 412, y: 748, width: 344, height: 340 },
      ];
    case "dialogue-spread":
      return [
        { sortOrder: 0, label: "Establishing", x: 44, y: 44, width: 712, height: 300 },
        { sortOrder: 1, label: "Beat A", x: 44, y: 368, width: 224, height: 360 },
        { sortOrder: 2, label: "Beat B", x: 288, y: 368, width: 224, height: 360 },
        { sortOrder: 3, label: "Beat C", x: 532, y: 368, width: 224, height: 360 },
        { sortOrder: 4, label: "Closing Beat", x: 44, y: 752, width: 712, height: 336 },
      ];
    case "blank":
      return [];
    case "4-panel-classic":
    default:
      return [
        { sortOrder: 0, label: "Establishing", x: 44, y: 44, width: 712, height: 340 },
        { sortOrder: 1, label: "Action", x: 44, y: 408, width: 344, height: 320 },
        { sortOrder: 2, label: "Counter", x: 412, y: 408, width: 344, height: 320 },
        { sortOrder: 3, label: "Closing", x: 44, y: 752, width: 712, height: 336 },
      ];
  }
}

@Injectable()
export class ComposerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  private serializePage(p: {
    id: string;
    projectId: string;
    chapterId: string | null;
    pageNumber: number;
    title: string;
    layoutTemplate: string;
    canvasWidth: number;
    canvasHeight: number;
    backgroundColor: string;
    readingDirection: string;
    version: number;
    updatedAt: Date;
    panels: Array<{
      id: string;
      pageId: string;
      assetId: string | null;
      sortOrder: number;
      label: string;
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      borderWidth: number;
      borderColor: string;
      bgColor: string;
      cropX: number;
      cropY: number;
      cropScale: number;
    }>;
    speechBubbles: Array<{
      id: string;
      pageId: string;
      panelId: string | null;
      characterId: string | null;
      style: string;
      speakerLabel: string;
      text: string;
      x: number;
      y: number;
      width: number;
      height: number;
      tailDirection: string;
      fontSize: number;
      sortOrder: number;
    }>;
  }) {
    return {
      ...p,
      updatedAt: p.updatedAt.toISOString(),
      panels: p.panels.map((pan) => ({
        ...pan,
        imageUrl: pan.assetId
          ? `/api/v1/projects/${p.projectId}/assets/${pan.assetId}/download`
          : null,
      })),
    };
  }

  async listPages(projectId: string) {
    const rows = await this.prisma.mangaPage.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { pageNumber: "asc" },
      include: {
        panels: { orderBy: { sortOrder: "asc" } },
        speechBubbles: { orderBy: { sortOrder: "asc" } },
      },
    });
    return rows.map((r) => this.serializePage(r));
  }

  async createPage(
    projectId: string,
    actorId: string,
    dto: z.infer<typeof createPageSchema>
  ) {
    const count = await this.prisma.mangaPage.count({
      where: { projectId, deletedAt: null },
    });
    const presets = presetPanelsForTemplate(dto.layoutTemplate);

    const created = await this.prisma.mangaPage.create({
      data: {
        projectId,
        chapterId: dto.chapterId ?? null,
        pageNumber: count + 1,
        title: dto.title || `Page ${count + 1}`,
        layoutTemplate: dto.layoutTemplate,
        readingDirection: dto.readingDirection,
        panels: {
          create: presets.map((p) => ({
            projectId,
            ...p,
          })),
        },
      },
      include: {
        panels: { orderBy: { sortOrder: "asc" } },
        speechBubbles: { orderBy: { sortOrder: "asc" } },
      },
    });

    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "page.created",
      targetType: "page",
      targetId: created.id,
      metadata: { pageNumber: created.pageNumber, layoutTemplate: dto.layoutTemplate },
    });
    return this.serializePage(created);
  }

  async saveComposition(
    projectId: string,
    pageId: string,
    dto: z.infer<typeof saveCompositionSchema>
  ) {
    const page = await this.prisma.mangaPage.findFirst({
      where: { id: pageId, projectId, deletedAt: null },
    });
    if (!page) {
      throw new ApiException("NOT_FOUND", "Manga page not found.", HttpStatus.NOT_FOUND);
    }
    if (page.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "Page composition was modified by another collaborator. Reload to merge.",
        HttpStatus.CONFLICT,
        { currentVersion: page.version }
      );
    }

    // Strict project isolation: verify every referenced assetId belongs to this project
    const assetIds = Array.from(
      new Set(dto.panels.map((p) => p.assetId).filter((x): x is string => Boolean(x)))
    );
    if (assetIds.length > 0) {
      const foundAssets = await this.prisma.asset.findMany({
        where: { id: { in: assetIds }, projectId, deletedAt: null },
        select: { id: true },
      });
      if (foundAssets.length !== assetIds.length) {
        throw new ApiException(
          "NOT_FOUND",
          "One or more panel assets do not belong to this project.",
          HttpStatus.NOT_FOUND
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.mangaPanel.deleteMany({ where: { pageId: page.id, projectId } });
      await tx.speechBubble.deleteMany({ where: { pageId: page.id, projectId } });

      return tx.mangaPage.update({
        where: { id: page.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.layoutTemplate !== undefined ? { layoutTemplate: dto.layoutTemplate } : {}),
          ...(dto.backgroundColor !== undefined ? { backgroundColor: dto.backgroundColor } : {}),
          ...(dto.readingDirection !== undefined ? { readingDirection: dto.readingDirection } : {}),
          version: { increment: 1 },
          panels: {
            create: dto.panels.map((p, idx) => ({
              projectId,
              assetId: p.assetId ?? null,
              sortOrder: idx,
              label: p.label,
              x: p.x,
              y: p.y,
              width: p.width,
              height: p.height,
              rotation: p.rotation,
              borderWidth: p.borderWidth,
              borderColor: p.borderColor,
              bgColor: p.bgColor,
              cropX: p.cropX,
              cropY: p.cropY,
              cropScale: p.cropScale,
            })),
          },
          speechBubbles: {
            create: dto.speechBubbles.map((b, idx) => ({
              projectId,
              characterId: b.characterId ?? null,
              style: b.style,
              speakerLabel: b.speakerLabel,
              text: b.text,
              x: b.x,
              y: b.y,
              width: b.width,
              height: b.height,
              tailDirection: b.tailDirection,
              fontSize: b.fontSize,
              sortOrder: idx,
            })),
          },
        },
        include: {
          panels: { orderBy: { sortOrder: "asc" } },
          speechBubbles: { orderBy: { sortOrder: "asc" } },
        },
      });
    });

    return this.serializePage(updated);
  }

  async deletePage(projectId: string, pageId: string) {
    const res = await this.prisma.mangaPage.updateMany({
      where: { id: pageId, projectId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Manga page not found.", HttpStatus.NOT_FOUND);
    }
  }
}

@Controller("projects/:projectId/pages")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class ComposerController {
  constructor(private readonly composer: ComposerService) {}

  @Get()
  @RequirePermission("project.read")
  list(@ProjectAuth() auth: ProjectAuthContext) {
    return this.composer.listPages(auth.projectId);
  }

  @Post()
  @RequirePermission("page.compose")
  create(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPageSchema)) dto: z.infer<typeof createPageSchema>
  ) {
    return this.composer.createPage(auth.projectId, user.id, dto);
  }

  @Put(":pageId/composition")
  @RequirePermission("page.compose")
  save(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("pageId") pageId: string,
    @Body(new ZodValidationPipe(saveCompositionSchema))
    dto: z.infer<typeof saveCompositionSchema>
  ) {
    return this.composer.saveComposition(auth.projectId, pageId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(":pageId")
  @RequirePermission("page.compose")
  remove(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("pageId") pageId: string
  ) {
    return this.composer.deletePage(auth.projectId, pageId);
  }
}

@Module({
  controllers: [ComposerController],
  providers: [ComposerService],
  exports: [ComposerService],
})
export class ComposerModule {}

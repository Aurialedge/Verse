import {
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Injectable,
  Module,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { createHash, randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";
import type { Request, Response } from "express";
import { z } from "zod";
import type { AiCapability } from "@verse/shared-types";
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
import { loadEnv } from "../../config/env.config";

const createVisualJobSchema = z.object({
  capability: z.enum([
    "CHARACTER_IMAGE_GENERATION",
    "BACKGROUND_GENERATION",
    "PANEL_GENERATION",
  ]),
  characterId: z.string().uuid().optional().nullable(),
  referenceAssetIds: z.array(z.string().uuid()).max(6).optional().default([]),
  prompt: z.string().trim().min(1).max(4000),
  negativePrompt: z.string().max(2000).optional().default("text, watermark, speech bubble, blurry"),
  width: z.number().int().min(256).max(1536).optional().default(768),
  height: z.number().int().min(256).max(1536).optional().default(1024),
  steps: z.number().int().min(4).max(60).optional().default(24),
  variations: z.number().int().min(1).max(4).optional().default(2),
  seed: z.number().int().min(1).optional().nullable(),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
});

export type CreateVisualJobDto = z.infer<typeof createVisualJobSchema>;

export interface ComfyEngineClient {
  checkHealth(): Promise<{
    engineReachable: boolean;
    configured: boolean;
    reachable: boolean;
    baseUrl?: string;
    message?: string;
  }>;
  generateVariations(params: {
    requestId: string;
    projectId: string;
    capability: string;
    prompt: string;
    negativePrompt: string;
    width: number;
    height: number;
    steps: number;
    variations: number;
    seed?: number | null;
  }): Promise<Array<{ variationIndex: number; seed: number; mimeType: string; imageBase64: string }>>;
}

@Injectable()
export class FastApiComfyClient implements ComfyEngineClient {
  async checkHealth() {
    const env = loadEnv();
    try {
      const res = await fetch(`${env.AI_ENGINE_URL.replace(/\/$/, "")}/health/comfyui`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) {
        return {
          engineReachable: true,
          configured: false,
          reachable: false,
          message: `AI engine returned HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as {
        configured?: boolean;
        reachable?: boolean;
        base_url?: string;
        error?: string;
      };
      return {
        engineReachable: true,
        configured: Boolean(data.configured),
        reachable: Boolean(data.reachable),
        baseUrl: data.base_url,
        message: data.error,
      };
    } catch {
      return {
        engineReachable: false,
        configured: false,
        reachable: false,
        message: "FastAPI AI engine offline. Manual uploads & Manga Composer remain fully functional.",
      };
    }
  }

  async generateVariations(params: {
    requestId: string;
    projectId: string;
    capability: string;
    prompt: string;
    negativePrompt: string;
    width: number;
    height: number;
    steps: number;
    variations: number;
    seed?: number | null;
  }) {
    const env = loadEnv();
    const res = await fetch(`${env.AI_ENGINE_URL.replace(/\/$/, "")}/v1/generate/image`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.AI_ENGINE_INTERNAL_KEY
          ? { "X-Verse-Internal-Key": env.AI_ENGINE_INTERNAL_KEY }
          : {}),
      },
      body: JSON.stringify({
        request_id: params.requestId,
        project_id: params.projectId,
        capability: params.capability,
        prompt: params.prompt,
        negative_prompt: params.negativePrompt,
        width: params.width,
        height: params.height,
        steps: params.steps,
        variations: params.variations,
        seed: params.seed ?? null,
      }),
      signal: AbortSignal.timeout(Math.max(env.AI_ENGINE_TIMEOUT_MS, 95_000)),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new ApiException(
        "AI_SERVICE_UNAVAILABLE",
        `Visual engine unavailable (HTTP ${res.status})${txt ? `: ${txt.slice(0, 180)}` : ""}`,
        HttpStatus.SERVICE_UNAVAILABLE
      );
    }

    const data = (await res.json()) as {
      variations: Array<{
        variation_index: number;
        seed: number;
        mime_type: string;
        image_base64: string;
      }>;
    };
    return data.variations.map((v) => ({
      variationIndex: v.variation_index,
      seed: v.seed,
      mimeType: v.mime_type,
      imageBase64: v.image_base64,
    }));
  }
}

@Injectable()
export class VisualStudioService {
  private readonly storageDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationService,
    private readonly audit: AuditService,
    private readonly comfy: FastApiComfyClient
  ) {
    this.storageDir = path.resolve(process.env.LOCAL_STORAGE_DIR ?? "./storage-local");
  }

  private safeJoin(storageKey: string): string {
    const resolved = path.resolve(this.storageDir, storageKey);
    const rootWithSep = this.storageDir.endsWith(path.sep)
      ? this.storageDir
      : `${this.storageDir}${path.sep}`;
    if (resolved !== this.storageDir && !resolved.startsWith(rootWithSep)) {
      throw new ApiException("FORBIDDEN", "Invalid storage key.", HttpStatus.FORBIDDEN);
    }
    return resolved;
  }

  getHealth() {
    return this.comfy.checkHealth();
  }

  private serializeJob(
    j: {
      id: string;
      projectId: string;
      capability: string;
      characterId: string | null;
      referenceAssetIds: string[];
      prompt: string;
      negativePrompt: string;
      width: number;
      height: number;
      steps: number;
      seed: number | null;
      variations: number;
      idempotencyKey: string;
      status: string;
      errorCode: string | null;
      errorMessage: string | null;
      createdAt: Date;
      completedAt: Date | null;
      requestedBy?: { profile: { displayName: string } | null } | null;
      variationsList: Array<{
        id: string;
        jobId: string;
        projectId: string;
        assetId: string | null;
        variationIndex: number;
        seed: number;
        mimeType: string;
        storageKey: string | null;
        approvalStatus: string;
        reviewedAt: Date | null;
        createdAt: Date;
        reviewedBy?: { profile: { displayName: string } | null } | null;
      }>;
    },
    deduplicated = false
  ) {
    return {
      id: j.id,
      projectId: j.projectId,
      requestedByName: j.requestedBy?.profile?.displayName ?? "Creator",
      capability: j.capability,
      characterId: j.characterId,
      characterName: null,
      referenceAssetIds: j.referenceAssetIds,
      prompt: j.prompt,
      negativePrompt: j.negativePrompt,
      width: j.width,
      height: j.height,
      steps: j.steps,
      seed: j.seed,
      variations: j.variations,
      idempotencyKey: j.idempotencyKey,
      status: j.status,
      errorCode: j.errorCode,
      errorMessage: j.errorMessage,
      deduplicated,
      results: j.variationsList.map((v) => ({
        id: v.id,
        jobId: v.jobId,
        projectId: v.projectId,
        assetId: v.assetId,
        variationIndex: v.variationIndex,
        seed: v.seed,
        mimeType: v.mimeType,
        imageUrl: v.storageKey
          ? `/api/v1/projects/${v.projectId}/visual/variations/${v.id}/image`
          : null,
        approvalStatus: v.approvalStatus,
        reviewedByName: v.reviewedBy?.profile?.displayName ?? null,
        reviewedAt: v.reviewedAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
      })),
      createdAt: j.createdAt.toISOString(),
      completedAt: j.completedAt?.toISOString() ?? null,
    };
  }

  async listJobs(projectId: string) {
    const rows = await this.prisma.visualGenerationJob.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        requestedBy: { include: { profile: true } },
        variationsList: {
          orderBy: { variationIndex: "asc" },
          include: { reviewedBy: { include: { profile: true } } },
        },
      },
    });
    return rows.map((r) => this.serializeJob(r));
  }

  async createAndRunJob(params: {
    projectId: string;
    actorId: string;
    dto: CreateVisualJobDto;
    headerIdempotencyKey?: string;
    ipAddress?: string | null;
  }) {
    // 1. Strict server-side Creation Mode & Capability policy check
    await this.authz.assertAiCapabilityAllowed({
      projectId: params.projectId,
      actorId: params.actorId,
      capability: params.dto.capability as AiCapability,
      ipAddress: params.ipAddress ?? null,
    });

    // 2. Verify referenced character belongs to this project
    let characterHint = "";
    if (params.dto.characterId) {
      const char = await this.prisma.character.findFirst({
        where: { id: params.dto.characterId, projectId: params.projectId, deletedAt: null },
        select: { id: true, name: true, physicalAppearance: true },
      });
      if (!char) {
        throw new ApiException(
          "NOT_FOUND",
          "Referenced character does not belong to this project.",
          HttpStatus.NOT_FOUND
        );
      }
      characterHint = `${char.name}${char.physicalAppearance ? ` (${char.physicalAppearance.slice(0, 180)})` : ""}`;
    }

    // 3. Idempotency check
    const idempotencyKey =
      params.headerIdempotencyKey?.trim() ||
      params.dto.idempotencyKey?.trim() ||
      `vis-${randomUUID()}`;
    const existing = await this.prisma.visualGenerationJob.findUnique({
      where: {
        projectId_idempotencyKey: {
          projectId: params.projectId,
          idempotencyKey,
        },
      },
      include: {
        requestedBy: { include: { profile: true } },
        variationsList: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });
    if (existing) {
      return this.serializeJob(existing, true);
    }

    // 4. Create PENDING job
    const job = await this.prisma.visualGenerationJob.create({
      data: {
        projectId: params.projectId,
        requestedById: params.actorId,
        capability: params.dto.capability,
        characterId: params.dto.characterId ?? null,
        referenceAssetIds: params.dto.referenceAssetIds,
        prompt: params.dto.prompt,
        negativePrompt: params.dto.negativePrompt,
        width: params.dto.width,
        height: params.dto.height,
        steps: params.dto.steps,
        seed: params.dto.seed ?? null,
        variations: params.dto.variations,
        idempotencyKey,
        status: "PROCESSING",
      },
      include: {
        requestedBy: { include: { profile: true } },
        variationsList: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });

    const conditionedPrompt = characterHint
      ? `${params.dto.prompt}, character reference: ${characterHint}`
      : params.dto.prompt;

    try {
      const rendered = await this.comfy.generateVariations({
        requestId: job.id,
        projectId: params.projectId,
        capability: params.dto.capability,
        prompt: conditionedPrompt,
        negativePrompt: params.dto.negativePrompt,
        width: params.dto.width,
        height: params.dto.height,
        steps: params.dto.steps,
        variations: params.dto.variations,
        seed: params.dto.seed ?? null,
      });

      const createdVariations = [];
      for (const item of rendered) {
        const bytes = Buffer.from(item.imageBase64, "base64");
        const storageKey = `${params.projectId}/visual-staging/${job.id}-${item.variationIndex}.png`;
        const fullPath = this.safeJoin(storageKey);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, bytes);

        const row = await this.prisma.visualVariation.create({
          data: {
            projectId: params.projectId,
            jobId: job.id,
            variationIndex: item.variationIndex,
            seed: item.seed,
            mimeType: item.mimeType,
            storageKey,
            approvalStatus: "PENDING_REVIEW",
          },
          include: { reviewedBy: { include: { profile: true } } },
        });
        createdVariations.push(row);
      }

      const completed = await this.prisma.visualGenerationJob.update({
        where: { id: job.id },
        data: { status: "COMPLETED", completedAt: new Date() },
        include: {
          requestedBy: { include: { profile: true } },
          variationsList: {
            orderBy: { variationIndex: "asc" },
            include: { reviewedBy: { include: { profile: true } } },
          },
        },
      });
      return this.serializeJob(completed);
    } catch (err) {
      const message = err instanceof Error ? err.message : "ComfyUI generation failed.";
      const failed = await this.prisma.visualGenerationJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorCode: "AI_SERVICE_UNAVAILABLE",
          errorMessage: message,
          completedAt: new Date(),
        },
        include: {
          requestedBy: { include: { profile: true } },
          variationsList: { include: { reviewedBy: { include: { profile: true } } } },
        },
      });
      return this.serializeJob(failed);
    }
  }

  async resolveVariationImage(projectId: string, variationId: string) {
    const v = await this.prisma.visualVariation.findFirst({
      where: { id: variationId, projectId },
    });
    if (!v || !v.storageKey) {
      throw new ApiException("NOT_FOUND", "Generated variation not found.", HttpStatus.NOT_FOUND);
    }
    const fullPath = this.safeJoin(v.storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new ApiException("NOT_FOUND", "Variation file missing.", HttpStatus.NOT_FOUND);
    }
    return { variation: v, fullPath };
  }

  /** Promotes an approved variation into the canonical Assets library. */
  async approveVariation(projectId: string, variationId: string, actorId: string) {
    const v = await this.prisma.visualVariation.findFirst({
      where: { id: variationId, projectId },
      include: { job: true },
    });
    if (!v) {
      throw new ApiException("NOT_FOUND", "Variation not found.", HttpStatus.NOT_FOUND);
    }
    if (v.approvalStatus !== "PENDING_REVIEW") {
      throw new ApiException("CONFLICT", `Variation already ${v.approvalStatus.toLowerCase()}.`, HttpStatus.CONFLICT);
    }

    let assetId: string | null = null;
    if (v.storageKey) {
      const fullPath = this.safeJoin(v.storageKey);
      const buffer = fs.existsSync(fullPath) ? fs.readFileSync(fullPath) : Buffer.alloc(0);
      const sha256 = createHash("sha256").update(buffer).digest("hex");
      const assetKind =
        v.job.capability === "CHARACTER_IMAGE_GENERATION"
          ? "CHARACTER_REF"
          : v.job.capability === "BACKGROUND_GENERATION"
            ? "BACKGROUND"
            : "PANEL";

      const asset = await this.prisma.asset.create({
        data: {
          projectId,
          assetKind,
          filename: `ai-${v.job.capability.toLowerCase()}-s${v.seed}.png`,
          storageProvider: "LOCAL",
          storageKey: v.storageKey,
          mimeType: v.mimeType,
          byteSize: BigInt(buffer.length),
          sha256,
          tags: ["ai-approved", assetKind.toLowerCase()],
          isAiGenerated: true,
        },
      });
      assetId = asset.id;
    }

    await this.prisma.visualVariation.update({
      where: { id: v.id },
      data: {
        approvalStatus: "APPROVED",
        assetId,
        reviewedById: actorId,
        reviewedAt: new Date(),
      },
    });

    await this.audit.logAudit({
      projectId,
      actorId,
      eventType: "AI_OUTPUT_APPROVED",
      afterState: { variationId: v.id, assetId, capability: v.job.capability },
    });

    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "visual.approved",
      targetType: "asset",
      targetId: assetId,
      metadata: { seed: v.seed, capability: v.job.capability },
    });

    return { id: v.id, approvalStatus: "APPROVED", assetId };
  }

  async rejectVariation(projectId: string, variationId: string, actorId: string) {
    const v = await this.prisma.visualVariation.findFirst({
      where: { id: variationId, projectId },
    });
    if (!v) {
      throw new ApiException("NOT_FOUND", "Variation not found.", HttpStatus.NOT_FOUND);
    }
    if (v.approvalStatus !== "PENDING_REVIEW") {
      throw new ApiException("CONFLICT", `Variation already ${v.approvalStatus.toLowerCase()}.`, HttpStatus.CONFLICT);
    }
    await this.prisma.visualVariation.update({
      where: { id: v.id },
      data: { approvalStatus: "REJECTED", reviewedById: actorId, reviewedAt: new Date() },
    });
    await this.audit.logAudit({
      projectId,
      actorId,
      eventType: "AI_OUTPUT_REJECTED",
      afterState: { variationId: v.id },
    });
    return { id: v.id, approvalStatus: "REJECTED" };
  }
}

@Controller("projects/:projectId/visual")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class VisualStudioController {
  constructor(private readonly studio: VisualStudioService) {}

  @Get("health")
  @RequirePermission("project.read")
  health() {
    return this.studio.getHealth();
  }

  @Get("jobs")
  @RequirePermission("project.read")
  listJobs(@ProjectAuth() auth: ProjectAuthContext) {
    return this.studio.listJobs(auth.projectId);
  }

  @Post("jobs")
  @RequirePermission("ai.visual.invoke")
  createJob(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createVisualJobSchema)) dto: CreateVisualJobDto,
    @Headers("idempotency-key") idempotencyHeader?: string,
    @Req() req?: Request
  ) {
    return this.studio.createAndRunJob({
      projectId: auth.projectId,
      actorId: user.id,
      dto,
      headerIdempotencyKey: idempotencyHeader,
      ipAddress: req?.ip ?? null,
    });
  }

  @Get("variations/:variationId/image")
  @RequirePermission("project.read")
  async getImage(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("variationId") variationId: string,
    @Res() res: Response
  ) {
    const { variation, fullPath } = await this.studio.resolveVariationImage(auth.projectId, variationId);
    res.setHeader("Content-Type", variation.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(fullPath);
  }

  @Post("variations/:variationId/approve")
  @RequirePermission("ai.result.approve")
  approve(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("variationId") variationId: string
  ) {
    return this.studio.approveVariation(auth.projectId, variationId, user.id);
  }

  @Post("variations/:variationId/reject")
  @RequirePermission("ai.result.approve")
  reject(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("variationId") variationId: string
  ) {
    return this.studio.rejectVariation(auth.projectId, variationId, user.id);
  }
}

@Module({
  controllers: [VisualStudioController],
  providers: [FastApiComfyClient, VisualStudioService],
  exports: [VisualStudioService],
})
export class VisualStudioModule {}

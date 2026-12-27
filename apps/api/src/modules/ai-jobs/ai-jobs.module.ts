import {
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Injectable,
  Module,
  OnModuleDestroy,
  OnModuleInit,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Request } from "express";
import { Queue, Worker, type Job } from "bullmq";
import { randomUUID } from "crypto";
import { z } from "zod";
import type { AiCapability, PermissionKey } from "@verse/shared-types";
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

export const AI_QUEUE_NAME = "verse-ai-generation";

const ALL_AI_CAPABILITIES = [
  "STORY_GENERATION",
  "CHARACTER_GENERATION",
  "DIALOGUE_ASSISTANCE",
  "PLOT_ANALYSIS",
  "GRAMMAR_ASSISTANCE",
  "CHARACTER_IMAGE_GENERATION",
  "BACKGROUND_GENERATION",
  "PANEL_GENERATION",
  "CONTINUITY_CHECKS",
] as const;

const createJobSchema = z.object({
  capability: z.enum(ALL_AI_CAPABILITIES),
  prompt: z.string().trim().min(1).max(8000),
  targetType: z.enum(["SCENE", "CHARACTER", "WORLD", "DIALOGUE"]).optional().default("SCENE"),
  targetId: z.string().uuid().optional().nullable(),
  context: z.record(z.string()).optional().default({}),
  model: z.string().max(120).optional(),
  temperature: z.number().min(0).max(1.5).optional().default(0.7),
  maxTokens: z.number().int().min(64).max(2048).optional().default(768),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
});

const approveSchema = z.object({
  applyMode: z.enum(["APPEND", "REPLACE"]).optional().default("APPEND"),
  reviewNote: z.string().max(500).optional().default(""),
});

const rejectSchema = z.object({
  reviewNote: z.string().max(500).optional().default(""),
});

export type CreateAiJobDto = z.infer<typeof createJobSchema>;

export function requiredPermissionForCapability(cap: AiCapability): PermissionKey {
  if (
    cap === "CHARACTER_IMAGE_GENERATION" ||
    cap === "BACKGROUND_GENERATION" ||
    cap === "PANEL_GENERATION"
  ) {
    return "ai.visual.invoke";
  }
  if (cap === "PLOT_ANALYSIS" || cap === "CONTINUITY_CHECKS" || cap === "GRAMMAR_ASSISTANCE") {
    return "ai.analysis.invoke";
  }
  return "ai.story.invoke";
}

function countWords(text: string): number {
  const plain = text.replace(/<[^>]+>/g, " ").trim();
  return plain ? plain.split(/\s+/).length : 0;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textToSafeParagraphHtml(text: string): string {
  const paragraphs = text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`);
  return paragraphs.join("");
}

function parseRedisConnection(redisUrl: string) {
  try {
    const parsed = new URL(redisUrl);
    return {
      host: parsed.hostname || "localhost",
      port: Number(parsed.port || 6379),
      password: parsed.password || undefined,
      db: parsed.pathname && parsed.pathname.length > 1 ? Number(parsed.pathname.slice(1)) : 0,
      maxRetriesPerRequest: null,
    };
  } catch {
    return { host: "localhost", port: 6379, maxRetriesPerRequest: null };
  }
}

export interface AiEngineInvoker {
  checkHealth(): Promise<{
    engineReachable: boolean;
    ollamaReachable: boolean;
    defaultModel: string | null;
    message?: string;
  }>;
  generateText(params: {
    requestId: string;
    projectId: string;
    capability: string;
    prompt: string;
    context: Record<string, string>;
    model?: string;
    temperature: number;
    maxTokens: number;
  }): Promise<{ outputText: string; model: string }>;
}

@Injectable()
export class FastApiAiEngineClient implements AiEngineInvoker {
  async checkHealth() {
    const env = loadEnv();
    try {
      const res = await fetch(`${env.AI_ENGINE_URL.replace(/\/$/, "")}/health/ollama`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) {
        return {
          engineReachable: true,
          ollamaReachable: false,
          defaultModel: null,
          message: `AI Engine returned HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as {
        reachable?: boolean;
        default_model?: string;
        error?: string;
      };
      return {
        engineReachable: true,
        ollamaReachable: Boolean(data.reachable),
        defaultModel: data.default_model ?? null,
        message: data.error,
      };
    } catch {
      return {
        engineReachable: false,
        ollamaReachable: false,
        defaultModel: null,
        message: "FastAPI AI engine is unreachable. Core VERSE studio continues normally.",
      };
    }
  }

  async generateText(params: {
    requestId: string;
    projectId: string;
    capability: string;
    prompt: string;
    context: Record<string, string>;
    model?: string;
    temperature: number;
    maxTokens: number;
  }) {
    const env = loadEnv();
    const res = await fetch(`${env.AI_ENGINE_URL.replace(/\/$/, "")}/v1/generate`, {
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
        context: params.context,
        model: params.model,
        temperature: params.temperature,
        max_tokens: params.maxTokens,
      }),
      signal: AbortSignal.timeout(env.AI_ENGINE_TIMEOUT_MS),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new ApiException(
        "AI_SERVICE_UNAVAILABLE",
        `AI service returned HTTP ${res.status}${bodyText ? `: ${bodyText.slice(0, 200)}` : ""}`,
        HttpStatus.SERVICE_UNAVAILABLE
      );
    }

    const data = (await res.json()) as { output_text: string; model: string };
    return {
      outputText: data.output_text,
      model: data.model,
    };
  }
}

@Injectable()
export class AiJobsService implements OnModuleInit, OnModuleDestroy {
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private recoveryTimer: NodeJS.Timeout | null = null;
  private queueConnected = false;
  private readonly workerId = `verse-worker-${randomUUID().slice(0, 8)}`;

  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationService,
    private readonly audit: AuditService,
    private readonly engine: FastApiAiEngineClient
  ) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === "test" || process.env.SKIP_REDIS_CONNECT === "true") {
      return;
    }
    const env = loadEnv();
    const connection = parseRedisConnection(env.REDIS_URL);

    try {
      this.queue = new Queue(AI_QUEUE_NAME, { connection });
      this.queue.on("error", () => {
        this.queueConnected = false;
      });
      this.worker = new Worker(
        AI_QUEUE_NAME,
        async (job: Job<{ jobId: string; projectId: string }>) => {
          await this.processJob(job.data.jobId);
        },
        { connection, concurrency: 2 }
      );
      this.worker.on("ready", () => {
        this.queueConnected = true;
      });
      this.worker.on("error", () => {
        this.queueConnected = false;
      });

      this.recoveryTimer = setInterval(() => {
        void this.recoverStaleJobs().catch(() => undefined);
      }, 60_000);
    } catch {
      this.queueConnected = false;
    }
  }

  async onModuleDestroy() {
    if (this.recoveryTimer) clearInterval(this.recoveryTimer);
    await this.worker?.close().catch(() => undefined);
    await this.queue?.close().catch(() => undefined);
  }

  isQueueConnected(): boolean {
    return this.queueConnected;
  }

  async getHealth() {
    const engineState = await this.engine.checkHealth();
    return {
      ...engineState,
      queueConnected: this.queueConnected,
    };
  }

  private serializeJob(j: {
    id: string;
    projectId: string;
    capability: string;
    idempotencyKey: string;
    status: string;
    attemptCount: number;
    maxAttempts: number;
    errorCode: string | null;
    errorMessage: string | null;
    inputPayload: unknown;
    createdAt: Date;
    updatedAt: Date;
    completedAt: Date | null;
    requestedBy?: { profile: { displayName: string } | null } | null;
    result?: {
      id: string;
      jobId: string;
      projectId: string;
      capability: string;
      targetType: string;
      targetId: string | null;
      outputText: string;
      modelName: string;
      promptSummary: string;
      approvalStatus: string;
      reviewNote: string;
      reviewedAt: Date | null;
      createdAt: Date;
      reviewedBy?: { profile: { displayName: string } | null } | null;
    } | null;
  }, deduplicated = false) {
    return {
      id: j.id,
      projectId: j.projectId,
      requestedByName: j.requestedBy?.profile?.displayName ?? "Creator",
      capability: j.capability,
      idempotencyKey: j.idempotencyKey,
      status: j.status,
      attemptCount: j.attemptCount,
      maxAttempts: j.maxAttempts,
      errorCode: j.errorCode,
      errorMessage: j.errorMessage,
      inputPayload: (j.inputPayload ?? {}) as Record<string, unknown>,
      deduplicated,
      result: j.result
        ? {
            id: j.result.id,
            jobId: j.result.jobId,
            projectId: j.result.projectId,
            capability: j.result.capability,
            targetType: j.result.targetType,
            targetId: j.result.targetId,
            outputText: j.result.outputText,
            modelName: j.result.modelName,
            promptSummary: j.result.promptSummary,
            approvalStatus: j.result.approvalStatus,
            reviewedByName: j.result.reviewedBy?.profile?.displayName ?? null,
            reviewNote: j.result.reviewNote,
            reviewedAt: j.result.reviewedAt?.toISOString() ?? null,
            createdAt: j.result.createdAt.toISOString(),
          }
        : null,
      createdAt: j.createdAt.toISOString(),
      updatedAt: j.updatedAt.toISOString(),
      completedAt: j.completedAt?.toISOString() ?? null,
    };
  }

  async listJobs(projectId: string) {
    const rows = await this.prisma.aiGenerationJob.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        requestedBy: { include: { profile: true } },
        result: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });
    return rows.map((r) => this.serializeJob(r));
  }

  async getJob(projectId: string, jobId: string) {
    const row = await this.prisma.aiGenerationJob.findFirst({
      where: { id: jobId, projectId },
      include: {
        requestedBy: { include: { profile: true } },
        result: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });
    if (!row) {
      throw new ApiException("NOT_FOUND", "AI generation job not found.", HttpStatus.NOT_FOUND);
    }
    return this.serializeJob(row);
  }

  /**
   * Enqueues an AI generation job with strict backend RBAC, AI policy enforcement,
   * and idempotency key deduplication so duplicate requests never enqueue twice.
   */
  async enqueueJob(params: {
    projectId: string;
    actorId: string;
    permissions: PermissionKey[];
    dto: CreateAiJobDto;
    headerIdempotencyKey?: string;
    ipAddress?: string | null;
  }) {
    const requiredPerm = requiredPermissionForCapability(params.dto.capability);
    if (!params.permissions.includes(requiredPerm)) {
      throw new ApiException(
        "INSUFFICIENT_PERMISSION",
        `Your role lacks permission "${requiredPerm}" required for ${params.dto.capability}.`,
        HttpStatus.FORBIDDEN
      );
    }

    // Backend-enforced Creation Mode + Capability Policy (always hits PostgreSQL)
    await this.authz.assertAiCapabilityAllowed({
      projectId: params.projectId,
      actorId: params.actorId,
      capability: params.dto.capability,
      ipAddress: params.ipAddress ?? null,
    });

    const idempotencyKey =
      params.headerIdempotencyKey?.trim() ||
      params.dto.idempotencyKey?.trim() ||
      `auto-${randomUUID()}`;

    // Idempotency check: return existing job instead of duplicating queue work
    const existing = await this.prisma.aiGenerationJob.findUnique({
      where: {
        projectId_idempotencyKey: {
          projectId: params.projectId,
          idempotencyKey,
        },
      },
      include: {
        requestedBy: { include: { profile: true } },
        result: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });
    if (existing) {
      return this.serializeJob(existing, true);
    }

    // If targeting a scene or character, ensure it belongs to this exact project
    if (params.dto.targetType === "SCENE" && params.dto.targetId) {
      const scene = await this.prisma.scene.findFirst({
        where: { id: params.dto.targetId, projectId: params.projectId, deletedAt: null },
        select: { id: true },
      });
      if (!scene) {
        throw new ApiException(
          "NOT_FOUND",
          "Target scene does not belong to this project.",
          HttpStatus.NOT_FOUND
        );
      }
    } else if (params.dto.targetType === "CHARACTER" && params.dto.targetId) {
      const character = await this.prisma.character.findFirst({
        where: { id: params.dto.targetId, projectId: params.projectId, deletedAt: null },
        select: { id: true },
      });
      if (!character) {
        throw new ApiException(
          "NOT_FOUND",
          "Target character does not belong to this project.",
          HttpStatus.NOT_FOUND
        );
      }
    }

    const created = await this.prisma.aiGenerationJob.create({
      data: {
        projectId: params.projectId,
        requestedById: params.actorId,
        capability: params.dto.capability,
        idempotencyKey,
        status: this.queueConnected ? "QUEUED" : "PENDING",
        inputPayload: {
          prompt: params.dto.prompt,
          targetType: params.dto.targetType,
          targetId: params.dto.targetId ?? null,
          context: params.dto.context,
          model: params.dto.model ?? null,
          temperature: params.dto.temperature,
          maxTokens: params.dto.maxTokens,
        } as Prisma.InputJsonValue,
      },
      include: {
        requestedBy: { include: { profile: true } },
        result: { include: { reviewedBy: { include: { profile: true } } } },
      },
    });

    if (this.queue && this.queueConnected) {
      const bullJob = await this.queue.add(
        params.dto.capability,
        { jobId: created.id, projectId: params.projectId },
        {
          jobId: created.id,
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: 50,
          removeOnFail: 100,
        }
      );
      await this.prisma.aiGenerationJob.update({
        where: { id: created.id },
        data: { bullJobId: String(bullJob.id ?? created.id) },
      });
    }

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "AI_JOB_ENQUEUED",
      afterState: {
        jobId: created.id,
        capability: params.dto.capability,
        idempotencyKey,
      },
      ipAddress: params.ipAddress ?? null,
    });

    return this.serializeJob(created, false);
  }

  /**
   * Executes a queued job:
   * - Re-checks policy & CANCEL_REQUESTED right before calling FastAPI
   * - Never overwrites canonical content; writes PENDING_REVIEW AiGenerationResult
   */
  async processJob(jobId: string): Promise<void> {
    const job = await this.prisma.aiGenerationJob.findUnique({ where: { id: jobId } });
    if (!job || ["COMPLETED", "CANCELLED"].includes(job.status)) {
      return;
    }
    if (job.status === "CANCEL_REQUESTED") {
      await this.prisma.aiGenerationJob.update({
        where: { id: job.id },
        data: { status: "CANCELLED", completedAt: new Date(), lockedAt: null, lockedBy: null },
      });
      return;
    }

    // Re-verify live project creation mode & capability policy before invoking AI
    try {
      await this.authz.assertAiCapabilityAllowed({
        projectId: job.projectId,
        actorId: job.requestedById,
        capability: job.capability as AiCapability,
      });
    } catch {
      await this.prisma.aiGenerationJob.update({
        where: { id: job.id },
        data: {
          status: "CANCELLED",
          errorCode: "POLICY_REVOKED",
          errorMessage: "Project AI policy changed before execution.",
          completedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
        },
      });
      return;
    }

    await this.prisma.aiGenerationJob.update({
      where: { id: job.id },
      data: {
        status: "PROCESSING",
        attemptCount: { increment: 1 },
        lockedBy: this.workerId,
        lockedAt: new Date(),
      },
    });

    const input = (job.inputPayload ?? {}) as {
      prompt?: string;
      targetType?: string;
      targetId?: string | null;
      context?: Record<string, string>;
      model?: string | null;
      temperature?: number;
      maxTokens?: number;
    };

    try {
      const output = await this.engine.generateText({
        requestId: job.id,
        projectId: job.projectId,
        capability: job.capability,
        prompt: input.prompt ?? "",
        context: input.context ?? {},
        model: input.model ?? undefined,
        temperature: input.temperature ?? 0.7,
        maxTokens: input.maxTokens ?? 768,
      });

      // Re-check cancellation after slow LLM call finishes
      const latest = await this.prisma.aiGenerationJob.findUnique({
        where: { id: job.id },
        select: { status: true },
      });
      if (latest?.status === "CANCEL_REQUESTED" || latest?.status === "CANCELLED") {
        await this.prisma.aiGenerationJob.update({
          where: { id: job.id },
          data: { status: "CANCELLED", completedAt: new Date(), lockedAt: null, lockedBy: null },
        });
        return;
      }

      await this.prisma.$transaction([
        this.prisma.aiGenerationResult.create({
          data: {
            projectId: job.projectId,
            jobId: job.id,
            capability: job.capability,
            targetType: input.targetType ?? "SCENE",
            targetId: input.targetId ?? null,
            outputText: output.outputText,
            modelName: output.model,
            promptSummary: (input.prompt ?? "").slice(0, 180),
            approvalStatus: "PENDING_REVIEW",
          },
        }),
        this.prisma.aiGenerationJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            lockedAt: null,
            lockedBy: null,
            errorCode: null,
            errorMessage: null,
          },
        }),
      ]);
    } catch (err) {
      const attempts = job.attemptCount + 1;
      const exhausted = attempts >= job.maxAttempts;
      const code =
        err instanceof ApiException ? err.code : "AI_SERVICE_UNAVAILABLE";
      const message = err instanceof Error ? err.message : "AI generation failed.";

      await this.prisma.aiGenerationJob.update({
        where: { id: job.id },
        data: {
          status: exhausted ? "FAILED" : "QUEUED",
          errorCode: code,
          errorMessage: message,
          lockedAt: null,
          lockedBy: null,
          completedAt: exhausted ? new Date() : null,
          nextRetryAt: exhausted ? null : new Date(Date.now() + 2000 * 2 ** attempts),
        },
      });
      if (!exhausted) {
        throw err; // Let BullMQ schedule exponential retry
      }
    }
  }

  /**
   * Worker crash recovery: finds PROCESSING jobs whose lock expired,
   * re-queues retryable ones or permanently marks exhausted ones FAILED.
   */
  async recoverStaleJobs(staleLockMs?: number): Promise<{ requeued: number; failed: number }> {
    const thresholdMs = staleLockMs ?? loadEnv().AI_STALE_LOCK_MS;
    const cutoff = new Date(Date.now() - thresholdMs);

    const stale = await this.prisma.aiGenerationJob.findMany({
      where: {
        status: "PROCESSING",
        lockedAt: { lt: cutoff },
      },
    });

    let requeued = 0;
    let failed = 0;

    for (const job of stale) {
      const canRetry = job.attemptCount < job.maxAttempts;
      await this.prisma.aiGenerationJob.update({
        where: { id: job.id },
        data: {
          status: canRetry ? "QUEUED" : "FAILED",
          lockedAt: null,
          lockedBy: null,
          errorCode: canRetry ? "WORKER_RECOVERED" : "WORKER_TIMEOUT",
          errorMessage: canRetry
            ? "Stale worker lock recovered; job re-queued."
            : "Job exceeded maximum attempts after worker crash.",
          completedAt: canRetry ? null : new Date(),
        },
      });

      if (canRetry && this.queue && this.queueConnected) {
        await this.queue.add(
          job.capability,
          { jobId: job.id, projectId: job.projectId },
          { jobId: `${job.id}-retry-${job.attemptCount}`, attempts: 1 }
        );
      }

      await this.audit.logAudit({
        projectId: job.projectId,
        eventType: "AI_JOB_RECOVERED",
        afterState: {
          jobId: job.id,
          newStatus: canRetry ? "QUEUED" : "FAILED",
          attemptCount: job.attemptCount,
        },
      });

      if (canRetry) requeued += 1;
      else failed += 1;
    }

    return { requeued, failed };
  }

  /**
   * Explicit human approval: NEVER modifies canonical content until this runs.
   * Creates an immutable `document_versions` snapshot with source="AI_APPROVED".
   */
  async approveResult(params: {
    projectId: string;
    resultId: string;
    actorId: string;
    applyMode: "APPEND" | "REPLACE";
    reviewNote: string;
  }) {
    const result = await this.prisma.aiGenerationResult.findFirst({
      where: { id: params.resultId, projectId: params.projectId },
    });
    if (!result) {
      throw new ApiException("NOT_FOUND", "AI generation result not found.", HttpStatus.NOT_FOUND);
    }
    if (result.approvalStatus !== "PENDING_REVIEW") {
      throw new ApiException(
        "CONFLICT",
        `Result has already been ${result.approvalStatus.toLowerCase()}.`,
        HttpStatus.CONFLICT
      );
    }

    let appliedToSceneVersion: number | null = null;

    await this.prisma.$transaction(async (tx) => {
      await tx.aiGenerationResult.update({
        where: { id: result.id },
        data: {
          approvalStatus: "APPROVED",
          reviewedById: params.actorId,
          reviewNote: params.reviewNote,
          reviewedAt: new Date(),
        },
      });

      if (result.targetType === "SCENE" && result.targetId) {
        const scene = await tx.scene.findFirst({
          where: { id: result.targetId, projectId: params.projectId, deletedAt: null },
        });
        if (scene) {
          const safeHtml = textToSafeParagraphHtml(result.outputText);
          const nextProse =
            params.applyMode === "REPLACE"
              ? safeHtml
              : `${scene.proseContent}${safeHtml}`;

          const updatedScene = await tx.scene.update({
            where: { id: scene.id },
            data: {
              proseContent: nextProse,
              wordCount: countWords(nextProse),
              version: { increment: 1 },
            },
          });
          appliedToSceneVersion = updatedScene.version;

          const latestVer = await tx.documentVersion.findFirst({
            where: {
              projectId: params.projectId,
              entityType: "SCENE",
              entityId: scene.id,
            },
            orderBy: { versionNumber: "desc" },
            select: { versionNumber: true },
          });
          await tx.documentVersion.create({
            data: {
              projectId: params.projectId,
              entityType: "SCENE",
              entityId: scene.id,
              versionNumber: (latestVer?.versionNumber ?? 0) + 1,
              label: `AI Approved (${result.capability})`,
              source: "AI_APPROVED",
              createdById: params.actorId,
              snapshotPayload: {
                title: updatedScene.title,
                summary: updatedScene.summary,
                proseContent: updatedScene.proseContent,
                wordCount: updatedScene.wordCount,
                aiResultId: result.id,
                applyMode: params.applyMode,
              } as Prisma.InputJsonValue,
            },
          });
        }
      }
    });

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "AI_OUTPUT_APPROVED",
      afterState: {
        resultId: result.id,
        capability: result.capability,
        applyMode: params.applyMode,
        appliedToSceneVersion,
      },
    });

    await this.audit.logActivity({
      projectId: params.projectId,
      actorId: params.actorId,
      actionType: "ai.approved",
      targetType: result.targetType.toLowerCase(),
      targetId: result.targetId,
      metadata: { capability: result.capability, applyMode: params.applyMode },
    });

    return {
      id: result.id,
      approvalStatus: "APPROVED",
      applyMode: params.applyMode,
      appliedToSceneVersion,
    };
  }

  async rejectResult(params: {
    projectId: string;
    resultId: string;
    actorId: string;
    reviewNote: string;
  }) {
    const result = await this.prisma.aiGenerationResult.findFirst({
      where: { id: params.resultId, projectId: params.projectId },
    });
    if (!result) {
      throw new ApiException("NOT_FOUND", "AI generation result not found.", HttpStatus.NOT_FOUND);
    }
    if (result.approvalStatus !== "PENDING_REVIEW") {
      throw new ApiException(
        "CONFLICT",
        `Result has already been ${result.approvalStatus.toLowerCase()}.`,
        HttpStatus.CONFLICT
      );
    }

    await this.prisma.aiGenerationResult.update({
      where: { id: result.id },
      data: {
        approvalStatus: "REJECTED",
        reviewedById: params.actorId,
        reviewNote: params.reviewNote,
        reviewedAt: new Date(),
      },
    });

    await this.audit.logAudit({
      projectId: params.projectId,
      actorId: params.actorId,
      eventType: "AI_OUTPUT_REJECTED",
      afterState: { resultId: result.id, capability: result.capability, reviewNote: params.reviewNote },
    });

    return { id: result.id, approvalStatus: "REJECTED" };
  }
}

@Controller("projects/:projectId/ai")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class AiJobsController {
  constructor(private readonly aiJobs: AiJobsService) {}

  @Get("health")
  @RequirePermission("project.read")
  health() {
    return this.aiJobs.getHealth();
  }

  @Get("jobs")
  @RequirePermission("project.read")
  list(@ProjectAuth() auth: ProjectAuthContext) {
    return this.aiJobs.listJobs(auth.projectId);
  }

  @Get("jobs/:jobId")
  @RequirePermission("project.read")
  getOne(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("jobId") jobId: string
  ) {
    return this.aiJobs.getJob(auth.projectId, jobId);
  }

  @Post("jobs")
  createJob(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createJobSchema)) dto: CreateAiJobDto,
    @Headers("idempotency-key") idempotencyHeader?: string,
    @Req() req?: Request
  ) {
    return this.aiJobs.enqueueJob({
      projectId: auth.projectId,
      actorId: user.id,
      permissions: auth.permissions,
      dto,
      headerIdempotencyKey: idempotencyHeader,
      ipAddress: req?.ip ?? null,
    });
  }

  @Post("results/:resultId/approve")
  @RequirePermission("ai.result.approve")
  approve(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("resultId") resultId: string,
    @Body(new ZodValidationPipe(approveSchema)) dto: z.infer<typeof approveSchema>
  ) {
    return this.aiJobs.approveResult({
      projectId: auth.projectId,
      resultId,
      actorId: user.id,
      applyMode: dto.applyMode,
      reviewNote: dto.reviewNote,
    });
  }

  @Post("results/:resultId/reject")
  @RequirePermission("ai.result.approve")
  reject(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param("resultId") resultId: string,
    @Body(new ZodValidationPipe(rejectSchema)) dto: z.infer<typeof rejectSchema>
  ) {
    return this.aiJobs.rejectResult({
      projectId: auth.projectId,
      resultId,
      actorId: user.id,
      reviewNote: dto.reviewNote,
    });
  }

  @Post("jobs/recover")
  @RequirePermission("project.policy.update")
  recover() {
    return this.aiJobs.recoverStaleJobs();
  }
}

@Module({
  controllers: [AiJobsController],
  providers: [FastApiAiEngineClient, AiJobsService],
  exports: [AiJobsService],
})
export class AiJobsModule {}

import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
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

const createThreadSchema = z.object({
  targetType: z.enum(["CHAPTER", "SCENE", "PANEL", "ASSET", "CHARACTER"]),
  targetId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

const replySchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

const threadStatusSchema = z.object({
  status: z.enum(["OPEN", "RESOLVED"]),
});

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listThreads(projectId: string, targetType?: string, targetId?: string) {
    const rows = await this.prisma.commentThread.findMany({
      where: {
        projectId,
        ...(targetType ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
      },
      include: {
        createdBy: { include: { profile: true } },
        comments: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          include: { author: { include: { profile: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((t) => ({
      id: t.id,
      projectId: t.projectId,
      targetType: t.targetType,
      targetId: t.targetId,
      status: t.status,
      createdByName: t.createdBy?.profile?.displayName ?? "Creator",
      createdAt: t.createdAt.toISOString(),
      comments: t.comments.map((c) => ({
        id: c.id,
        threadId: c.threadId,
        authorId: c.authorId ?? "",
        authorName: c.author?.profile?.displayName ?? "Creator",
        authorColor: c.author?.profile?.avatarColor ?? "#C63A2A",
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
    }));
  }

  async createThread(
    projectId: string,
    actorId: string,
    dto: z.infer<typeof createThreadSchema>
  ) {
    const thread = await this.prisma.commentThread.create({
      data: {
        projectId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        createdById: actorId,
        comments: {
          create: {
            authorId: actorId,
            body: dto.body,
          },
        },
      },
      include: {
        createdBy: { include: { profile: true } },
        comments: { include: { author: { include: { profile: true } } } },
      },
    });

    return {
      id: thread.id,
      projectId: thread.projectId,
      targetType: thread.targetType,
      targetId: thread.targetId,
      status: thread.status,
      createdByName: thread.createdBy?.profile?.displayName ?? "Creator",
      createdAt: thread.createdAt.toISOString(),
      comments: thread.comments.map((c) => ({
        id: c.id,
        threadId: c.threadId,
        authorId: c.authorId ?? "",
        authorName: c.author?.profile?.displayName ?? "Creator",
        authorColor: c.author?.profile?.avatarColor ?? "#C63A2A",
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async reply(projectId: string, threadId: string, actorId: string, body: string) {
    const thread = await this.prisma.commentThread.findFirst({
      where: { id: threadId, projectId },
    });
    if (!thread) {
      throw new ApiException("NOT_FOUND", "Comment thread not found.", HttpStatus.NOT_FOUND);
    }
    const comment = await this.prisma.comment.create({
      data: { threadId, authorId: actorId, body },
      include: { author: { include: { profile: true } } },
    });
    return {
      id: comment.id,
      threadId: comment.threadId,
      authorId: comment.authorId ?? "",
      authorName: comment.author?.profile?.displayName ?? "Creator",
      authorColor: comment.author?.profile?.avatarColor ?? "#C63A2A",
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    };
  }

  async setStatus(projectId: string, threadId: string, status: "OPEN" | "RESOLVED") {
    const res = await this.prisma.commentThread.updateMany({
      where: { id: threadId, projectId },
      data: { status, resolvedAt: status === "RESOLVED" ? new Date() : null },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Comment thread not found.", HttpStatus.NOT_FOUND);
    }
    return { id: threadId, status };
  }
}

@Controller("projects/:projectId/comments")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get()
  @RequirePermission("project.read")
  list(
    @ProjectAuth() auth: ProjectAuthContext,
    @Query("targetType") targetType?: string,
    @Query("targetId") targetId?: string
  ) {
    return this.comments.listThreads(auth.projectId, targetType, targetId);
  }

  @Post()
  @RequirePermission("comment.create")
  create(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createThreadSchema)) dto: z.infer<typeof createThreadSchema>
  ) {
    return this.comments.createThread(auth.projectId, user.id, dto);
  }

  @Post(":threadId/replies")
  @RequirePermission("comment.create")
  reply(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("threadId") threadId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(replySchema)) dto: z.infer<typeof replySchema>
  ) {
    return this.comments.reply(auth.projectId, threadId, user.id, dto.body);
  }

  @Patch(":threadId/status")
  @RequirePermission("comment.resolve")
  setStatus(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("threadId") threadId: string,
    @Body(new ZodValidationPipe(threadStatusSchema)) dto: z.infer<typeof threadStatusSchema>
  ) {
    return this.comments.setStatus(auth.projectId, threadId, dto.status);
  }
}

@Module({
  controllers: [CommentsController],
  providers: [CommentsService],
  exports: [CommentsService],
})
export class CommentsModule {}

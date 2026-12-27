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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { createHash, randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";
import type { Response } from "express";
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
import { ApiException } from "../../common/errors/api-error";

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB
const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** Verify real file signature (magic bytes) so renamed executables cannot pass MIME check. */
export function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

@Injectable()
export class AssetsService {
  private readonly storageDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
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

  async list(projectId: string) {
    const rows = await this.prisma.asset.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((a) => ({
      id: a.id,
      projectId: a.projectId,
      assetKind: a.assetKind,
      filename: a.filename,
      storageProvider: a.storageProvider,
      mimeType: a.mimeType,
      byteSize: Number(a.byteSize),
      sha256: a.sha256,
      tags: a.tags,
      isAiGenerated: a.isAiGenerated,
      downloadUrl: `/api/v1/projects/${a.projectId}/assets/${a.id}/download`,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async upload(params: {
    projectId: string;
    actorId: string;
    file: Express.Multer.File | undefined;
    assetKind?: string;
    tags?: string[];
  }) {
    const { file } = params;
    if (!file) {
      throw new ApiException("VALIDATION_ERROR", "No file uploaded.", HttpStatus.BAD_REQUEST);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "File exceeds maximum allowed size of 12 MB.",
        HttpStatus.BAD_REQUEST
      );
    }

    const detectedMime = detectImageMime(file.buffer);
    if (!detectedMime || !ALLOWED_MIMES.has(detectedMime)) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "Only valid PNG, JPEG, and WebP images are permitted.",
        HttpStatus.BAD_REQUEST
      );
    }

    const project = await this.prisma.mangaProject.findUnique({
      where: { id: params.projectId },
      select: { storageQuotaBytes: true, storageUsedBytes: true },
    });
    if (!project) {
      throw new ApiException("NOT_FOUND", "Project not found.", HttpStatus.NOT_FOUND);
    }
    if (project.storageUsedBytes + BigInt(file.size) > project.storageQuotaBytes) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "Project storage quota exceeded.",
        HttpStatus.PAYLOAD_TOO_LARGE
      );
    }

    const sha256 = createHash("sha256").update(file.buffer).digest("hex");
    const ext = detectedMime === "image/png" ? "png" : detectedMime === "image/webp" ? "webp" : "jpg";
    const storageKey = `${params.projectId}/${randomUUID()}.${ext}`;
    const fullPath = this.safeJoin(storageKey);

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.buffer);

    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const kind = ["CHARACTER_REF", "BACKGROUND", "PANEL", "UPLOAD", "EXPORT"].includes(
      params.assetKind ?? ""
    )
      ? (params.assetKind as string)
      : "UPLOAD";

    const [asset] = await this.prisma.$transaction([
      this.prisma.asset.create({
        data: {
          projectId: params.projectId,
          assetKind: kind,
          filename: safeName,
          storageProvider: "LOCAL",
          storageKey,
          mimeType: detectedMime,
          byteSize: BigInt(file.size),
          sha256,
          tags: params.tags ?? [],
          isAiGenerated: false,
        },
      }),
      this.prisma.mangaProject.update({
        where: { id: params.projectId },
        data: { storageUsedBytes: { increment: BigInt(file.size) } },
      }),
    ]);

    await this.audit.logActivity({
      projectId: params.projectId,
      actorId: params.actorId,
      actionType: "asset.uploaded",
      targetType: "asset",
      targetId: asset.id,
      metadata: { filename: asset.filename, kind },
    });

    return {
      id: asset.id,
      projectId: asset.projectId,
      assetKind: asset.assetKind,
      filename: asset.filename,
      storageProvider: asset.storageProvider,
      mimeType: asset.mimeType,
      byteSize: Number(asset.byteSize),
      sha256: asset.sha256,
      tags: asset.tags,
      isAiGenerated: asset.isAiGenerated,
      downloadUrl: `/api/v1/projects/${asset.projectId}/assets/${asset.id}/download`,
      createdAt: asset.createdAt.toISOString(),
    };
  }

  async resolveDownload(projectId: string, assetId: string) {
    const asset = await this.prisma.asset.findFirst({
      where: { id: assetId, projectId, deletedAt: null },
    });
    if (!asset) {
      throw new ApiException("NOT_FOUND", "Asset not found.", HttpStatus.NOT_FOUND);
    }
    const fullPath = this.safeJoin(asset.storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new ApiException("NOT_FOUND", "Asset file missing from storage.", HttpStatus.NOT_FOUND);
    }
    return { asset, fullPath };
  }

  async remove(projectId: string, assetId: string) {
    const existing = await this.prisma.asset.findFirst({
      where: { id: assetId, projectId, deletedAt: null },
    });
    if (!existing) {
      throw new ApiException("NOT_FOUND", "Asset not found.", HttpStatus.NOT_FOUND);
    }
    await this.prisma.asset.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
  }
}

@Controller("projects/:projectId/assets")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  @RequirePermission("project.read")
  list(@ProjectAuth() auth: ProjectAuthContext) {
    return this.assets.list(auth.projectId);
  }

  @Post()
  @RequirePermission("asset.upload")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  upload(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body("assetKind") assetKind?: string,
    @Body("tags") tagsRaw?: string
  ) {
    const tags = tagsRaw
      ? tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];
    return this.assets.upload({
      projectId: auth.projectId,
      actorId: user.id,
      file,
      assetKind,
      tags,
    });
  }

  @Get(":assetId/download")
  @RequirePermission("project.read")
  async download(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("assetId") assetId: string,
    @Res() res: Response
  ) {
    const { asset, fullPath } = await this.assets.resolveDownload(auth.projectId, assetId);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `inline; filename="${asset.filename}"`);
    res.sendFile(fullPath);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(":assetId")
  @RequirePermission("asset.delete")
  remove(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("assetId") assetId: string
  ) {
    return this.assets.remove(auth.projectId, assetId);
  }
}

@Module({
  controllers: [AssetsController],
  providers: [AssetsService],
  exports: [AssetsService],
})
export class AssetsModule {}

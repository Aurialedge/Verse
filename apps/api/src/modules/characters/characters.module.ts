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

const characterSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ageLabel: z.string().max(40).optional().default(""),
  genderPresentation: z.string().max(60).optional().default(""),
  roleType: z
    .enum(["PROTAGONIST", "ANTAGONIST", "SUPPORTING", "MINOR"])
    .optional()
    .default("SUPPORTING"),
  personality: z.string().max(3000).optional().default(""),
  backstory: z.string().max(8000).optional().default(""),
  physicalAppearance: z.string().max(4000).optional().default(""),
  abilities: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  weaknesses: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  motivations: z.string().max(2000).optional().default(""),
  developmentArc: z.string().max(4000).optional().default(""),
});

const relationshipSchema = z.object({
  targetCharacterId: z.string().uuid(),
  relationshipType: z.string().trim().min(1).max(60),
  description: z.string().max(500).optional().default(""),
  isBidirectional: z.boolean().optional().default(true),
});

@Injectable()
export class CharactersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  private serialize(c: {
    id: string;
    projectId: string;
    name: string;
    ageLabel: string;
    genderPresentation: string;
    roleType: string;
    personality: string;
    backstory: string;
    physicalAppearance: string;
    abilities: string[];
    weaknesses: string[];
    motivations: string;
    developmentArc: string;
    version: number;
    updatedAt: Date;
    sourceRelations: Array<{
      id: string;
      sourceCharacterId: string;
      targetCharacterId: string;
      relationshipType: string;
      description: string;
      isBidirectional: boolean;
      target: { name: string };
    }>;
  }) {
    return {
      ...c,
      updatedAt: c.updatedAt.toISOString(),
      relationships: c.sourceRelations.map((r) => ({
        id: r.id,
        sourceCharacterId: r.sourceCharacterId,
        targetCharacterId: r.targetCharacterId,
        targetCharacterName: r.target.name,
        relationshipType: r.relationshipType,
        description: r.description,
        isBidirectional: r.isBidirectional,
      })),
    };
  }

  async list(projectId: string) {
    const rows = await this.prisma.character.findMany({
      where: { projectId, deletedAt: null },
      include: {
        sourceRelations: { include: { target: { select: { name: true } } } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => this.serialize(r));
  }

  async create(
    projectId: string,
    actorId: string,
    dto: z.infer<typeof characterSchema>
  ) {
    const created = await this.prisma.character.create({
      data: { projectId, ...dto },
      include: {
        sourceRelations: { include: { target: { select: { name: true } } } },
      },
    });
    await this.audit.logActivity({
      projectId,
      actorId,
      actionType: "character.created",
      targetType: "character",
      targetId: created.id,
      metadata: { name: created.name },
    });
    return this.serialize(created);
  }

  async update(
    projectId: string,
    characterId: string,
    dto: Partial<z.infer<typeof characterSchema>> & { expectedVersion: number }
  ) {
    const existing = await this.prisma.character.findFirst({
      where: { id: characterId, projectId, deletedAt: null },
    });
    if (!existing) {
      throw new ApiException("NOT_FOUND", "Character not found.", HttpStatus.NOT_FOUND);
    }
    if (existing.version !== dto.expectedVersion) {
      throw new ApiException(
        "VERSION_CONFLICT",
        "Character profile was modified by another collaborator.",
        HttpStatus.CONFLICT,
        { currentVersion: existing.version }
      );
    }
    const { expectedVersion: _ev, ...fields } = dto;
    void _ev;
    const updated = await this.prisma.character.update({
      where: { id: existing.id },
      data: { ...fields, version: { increment: 1 } },
      include: {
        sourceRelations: { include: { target: { select: { name: true } } } },
      },
    });
    return this.serialize(updated);
  }

  async remove(projectId: string, characterId: string) {
    const res = await this.prisma.character.updateMany({
      where: { id: characterId, projectId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (res.count === 0) {
      throw new ApiException("NOT_FOUND", "Character not found.", HttpStatus.NOT_FOUND);
    }
  }

  async addRelationship(
    projectId: string,
    sourceId: string,
    dto: z.infer<typeof relationshipSchema>
  ) {
    if (sourceId === dto.targetCharacterId) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "A character cannot have a relationship with themselves.",
        HttpStatus.BAD_REQUEST
      );
    }
    const [src, tgt] = await Promise.all([
      this.prisma.character.findFirst({
        where: { id: sourceId, projectId, deletedAt: null },
      }),
      this.prisma.character.findFirst({
        where: { id: dto.targetCharacterId, projectId, deletedAt: null },
      }),
    ]);
    if (!src || !tgt) {
      throw new ApiException(
        "NOT_FOUND",
        "Both characters must belong to this project.",
        HttpStatus.NOT_FOUND
      );
    }
    const rel = await this.prisma.characterRelationship.create({
      data: {
        projectId,
        sourceCharacterId: sourceId,
        targetCharacterId: dto.targetCharacterId,
        relationshipType: dto.relationshipType,
        description: dto.description,
        isBidirectional: dto.isBidirectional,
      },
      include: { target: { select: { name: true } } },
    });
    return {
      id: rel.id,
      sourceCharacterId: rel.sourceCharacterId,
      targetCharacterId: rel.targetCharacterId,
      targetCharacterName: rel.target.name,
      relationshipType: rel.relationshipType,
      description: rel.description,
      isBidirectional: rel.isBidirectional,
    };
  }
}

@Controller("projects/:projectId/characters")
@UseGuards(ProjectMembershipGuard, PermissionsGuard)
export class CharactersController {
  constructor(private readonly characters: CharactersService) {}

  @Get()
  @RequirePermission("project.read")
  list(@ProjectAuth() auth: ProjectAuthContext) {
    return this.characters.list(auth.projectId);
  }

  @Post()
  @RequirePermission("character.write")
  create(
    @ProjectAuth() auth: ProjectAuthContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(characterSchema)) dto: z.infer<typeof characterSchema>
  ) {
    return this.characters.create(auth.projectId, user.id, dto);
  }

  @Patch(":characterId")
  @RequirePermission("character.write")
  update(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("characterId") characterId: string,
    @Body(
      new ZodValidationPipe(
        characterSchema.partial().extend({ expectedVersion: z.number().int().positive() })
      )
    )
    dto: Partial<z.infer<typeof characterSchema>> & { expectedVersion: number }
  ) {
    return this.characters.update(auth.projectId, characterId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(":characterId")
  @RequirePermission("character.write")
  remove(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("characterId") characterId: string
  ) {
    return this.characters.remove(auth.projectId, characterId);
  }

  @Post(":characterId/relationships")
  @RequirePermission("character.write")
  addRelationship(
    @ProjectAuth() auth: ProjectAuthContext,
    @Param("characterId") characterId: string,
    @Body(new ZodValidationPipe(relationshipSchema)) dto: z.infer<typeof relationshipSchema>
  ) {
    return this.characters.addRelationship(auth.projectId, characterId, dto);
  }
}

@Module({
  controllers: [CharactersController],
  providers: [CharactersService],
  exports: [CharactersService],
})
export class CharactersModule {}

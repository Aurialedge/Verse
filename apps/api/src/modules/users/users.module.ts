import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  Patch,
} from "@nestjs/common";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { ApiException } from "../../common/errors/api-error";
import {
  updateProfileSchema,
  type UpdateProfileDto,
} from "../identity/identity.dto";

@Controller("users/me")
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Patch("profile")
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileDto
  ) {
    if (dto.handle) {
      const taken = await this.prisma.userProfile.findFirst({
        where: { handle: dto.handle.toLowerCase(), NOT: { userId: user.id } },
      });
      if (taken) {
        throw new ApiException(
          "CONFLICT",
          "That handle is already taken.",
          HttpStatus.CONFLICT
        );
      }
    }

    const profile = await this.prisma.userProfile.update({
      where: { userId: user.id },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName } : {}),
        ...(dto.handle !== undefined ? { handle: dto.handle.toLowerCase() } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.primaryCraft !== undefined ? { primaryCraft: dto.primaryCraft } : {}),
        ...(dto.preferredTheme !== undefined ? { preferredTheme: dto.preferredTheme } : {}),
        ...(dto.defaultCreationMode !== undefined
          ? { defaultCreationMode: dto.defaultCreationMode }
          : {}),
        ...(dto.onboardingCompleted !== undefined
          ? { onboardingCompleted: dto.onboardingCompleted }
          : {}),
      },
    });

    return {
      id: user.id,
      email: user.email,
      displayName: profile.displayName,
      handle: profile.handle,
      bio: profile.bio,
      primaryCraft: profile.primaryCraft,
      preferredTheme: profile.preferredTheme,
      defaultCreationMode: profile.defaultCreationMode,
      avatarColor: profile.avatarColor,
      onboardingCompleted: profile.onboardingCompleted,
    };
  }

  @Get("sessions")
  async listSessions(@CurrentUser() user: AuthenticatedUser) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    return sessions.map((s) => ({
      ...s,
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      current: s.id === user.sessionId,
    }));
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete("sessions/:id")
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") sessionId: string
  ) {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      throw new ApiException("NOT_FOUND", "Active session not found.", HttpStatus.NOT_FOUND);
    }
  }
}

@Module({
  controllers: [UsersController],
})
export class UsersModule {}

import { HttpStatus, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuditService } from "../audit/audit.module";
import { ApiException } from "../../common/errors/api-error";
import { loadEnv } from "../../config/env.config";
import type {
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from "./identity.dto";

export const ACCESS_COOKIE = "verse_access_token";
export const REFRESH_COOKIE = "verse_refresh_token";
export const CSRF_COOKIE = "verse_csrf_token";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  refreshMaxAgeMs: number;
}

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService
  ) {}

  hashToken(raw: string): string {
    return createHash("sha256").update(raw).digest("hex");
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private makeHandle(displayName: string): string {
    const base = displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 24);
    const suffix = randomBytes(2).toString("hex");
    return `${base || "creator"}.${suffix}`;
  }

  private async issueSessionTokens(params: {
    userId: string;
    email: string;
    rememberMe?: boolean;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<TokenPair> {
    const env = loadEnv();
    const rawRefresh = randomBytes(48).toString("base64url");
    const refreshHash = this.hashToken(rawRefresh);
    const csrfToken = randomBytes(24).toString("base64url");
    const days = params.rememberMe
      ? env.REFRESH_TOKEN_REMEMBER_DAYS
      : env.REFRESH_TOKEN_TTL_DAYS;
    const refreshMaxAgeMs = days * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + refreshMaxAgeMs);

    const session = await this.prisma.session.create({
      data: {
        userId: params.userId,
        refreshTokenHash: refreshHash,
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
        expiresAt,
      },
    });

    const accessToken = await this.jwt.signAsync(
      { sub: params.userId, email: params.email, sid: session.id },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: env.JWT_ACCESS_TTL_SECONDS }
    );

    return {
      accessToken,
      refreshToken: rawRefresh,
      csrfToken,
      sessionId: session.id,
      refreshMaxAgeMs,
    };
  }

  private serializeUser(user: {
    id: string;
    email: string;
    profile: {
      displayName: string;
      handle: string;
      bio: string;
      primaryCraft: string;
      preferredTheme: string;
      defaultCreationMode: "CREATOR" | "AI_ASSISTANCE" | "LIMITED_AI";
      avatarColor: string;
      onboardingCompleted: boolean;
    } | null;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.profile?.displayName ?? "Creator",
      handle: user.profile?.handle ?? "creator",
      bio: user.profile?.bio ?? "",
      primaryCraft: user.profile?.primaryCraft ?? "SOLO_CREATOR",
      preferredTheme: user.profile?.preferredTheme ?? "dark",
      defaultCreationMode: user.profile?.defaultCreationMode ?? "LIMITED_AI",
      avatarColor: user.profile?.avatarColor ?? "#C63A2A",
      onboardingCompleted: user.profile?.onboardingCompleted ?? false,
    };
  }

  async register(
    dto: RegisterDto,
    meta: { userAgent?: string | null; ipAddress?: string | null }
  ) {
    const email = this.normalizeEmail(dto.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiException(
        "CONFLICT",
        "An account with this email already exists.",
        HttpStatus.CONFLICT
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const handle = this.makeHandle(dto.displayName);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        profile: {
          create: {
            displayName: dto.displayName.trim(),
            handle,
          },
        },
      },
      include: { profile: true },
    });

    const tokens = await this.issueSessionTokens({
      userId: user.id,
      email: user.email,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    return { user: this.serializeUser(user), tokens };
  }

  async login(
    dto: LoginDto,
    meta: { userAgent?: string | null; ipAddress?: string | null }
  ) {
    const email = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user || user.deletedAt) {
      throw new ApiException(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
        HttpStatus.UNAUTHORIZED
      );
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new ApiException(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
        HttpStatus.UNAUTHORIZED
      );
    }

    const tokens = await this.issueSessionTokens({
      userId: user.id,
      email: user.email,
      rememberMe: dto.rememberMe,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    return { user: this.serializeUser(user), tokens };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: { userAgent?: string | null; ipAddress?: string | null }
  ) {
    if (!rawRefreshToken) {
      throw new ApiException(
        "SESSION_EXPIRED",
        "Missing refresh session token.",
        HttpStatus.UNAUTHORIZED
      );
    }

    const hash = this.hashToken(rawRefreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: hash },
      include: { user: { include: { profile: true } } },
    });

    if (!session) {
      throw new ApiException(
        "SESSION_EXPIRED",
        "Invalid or expired refresh session.",
        HttpStatus.UNAUTHORIZED
      );
    }

    // Reuse detection: if an already-revoked token is replayed, revoke ALL user sessions
    if (session.revokedAt) {
      await this.prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.logAudit({
        actorId: session.userId,
        eventType: "SESSION_REUSE_DETECTED",
        ipAddress: meta.ipAddress ?? null,
      });
      throw new ApiException(
        "SESSION_EXPIRED",
        "Session invalidated due to token reuse. Please sign in again.",
        HttpStatus.UNAUTHORIZED
      );
    }

    if (session.expiresAt.getTime() < Date.now() || session.user.deletedAt) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new ApiException(
        "SESSION_EXPIRED",
        "Your session has expired. Please sign in again.",
        HttpStatus.UNAUTHORIZED
      );
    }

    // Rotate refresh token atomically: revoke old, create new
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueSessionTokens({
      userId: session.userId,
      email: session.user.email,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    return { user: this.serializeUser(session.user), tokens };
  }

  async logout(sessionId: string | undefined) {
    if (!sessionId) return;
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user || user.deletedAt) {
      throw new ApiException("UNAUTHORIZED", "Account not found.", HttpStatus.UNAUTHORIZED);
    }
    return this.serializeUser(user);
  }

  async requestPasswordReset(emailRaw: string) {
    const email = this.normalizeEmail(emailRaw);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt) {
      return { accepted: true };
    }
    const rawToken = randomBytes(32).toString("base64url");
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    // Delivery adapter (SMTP / transactional email) hooks here in Phase 6.
    return { accepted: true };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.hashToken(dto.token) },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new ApiException(
        "VALIDATION_ERROR",
        "Password reset token is invalid or expired.",
        HttpStatus.BAD_REQUEST
      );
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { reset: true };
  }
}

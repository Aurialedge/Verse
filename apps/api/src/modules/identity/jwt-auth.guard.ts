import { CanActivate, ExecutionContext, HttpStatus, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import {
  IS_PUBLIC_KEY,
  type AuthenticatedUser,
} from "../../common/decorators/auth.decorators";
import { ApiException } from "../../common/errors/api-error";
import { loadEnv } from "../../config/env.config";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { ACCESS_COOKIE, CSRF_COOKIE } from "./identity.service";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser; cookies?: Record<string, string> }
    >();

    const cookieToken = req.cookies?.[ACCESS_COOKIE];
    const authHeader = req.header("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new ApiException(
        "UNAUTHORIZED",
        "Authentication required.",
        HttpStatus.UNAUTHORIZED
      );
    }

    let payload: { sub: string; email: string; sid: string };
    try {
      const env = loadEnv();
      payload = await this.jwt.verifyAsync(token, {
        secret: env.JWT_ACCESS_SECRET,
      });
    } catch {
      throw new ApiException(
        "SESSION_EXPIRED",
        "Access token is invalid or expired.",
        HttpStatus.UNAUTHORIZED
      );
    }

    // Verify backing session is still active (supports immediate logout/revocation)
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      select: { id: true, userId: true, revokedAt: true, expiresAt: true },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt.getTime() < Date.now()
    ) {
      throw new ApiException(
        "SESSION_EXPIRED",
        "Session has been revoked or expired.",
        HttpStatus.UNAUTHORIZED
      );
    }

    // CSRF double-submit verification for cookie-authenticated state-changing requests
    const isMutating = ["POST", "PATCH", "PUT", "DELETE"].includes(req.method);
    if (cookieToken && isMutating) {
      const csrfCookie = req.cookies?.[CSRF_COOKIE];
      const csrfHeader = req.header("x-csrf-token");
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        throw new ApiException(
          "CSRF_INVALID",
          "Missing or invalid CSRF token header.",
          HttpStatus.FORBIDDEN
        );
      }
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      sessionId: payload.sid,
    };
    return true;
  }
}

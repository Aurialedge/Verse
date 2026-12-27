import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import {
  CurrentUser,
  Public,
  type AuthenticatedUser,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { loadEnv } from "../../config/env.config";
import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  IdentityService,
  REFRESH_COOKIE,
  type TokenPair,
} from "./identity.service";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordDto,
  type LoginDto,
  type RegisterDto,
  type ResetPasswordDto,
} from "./identity.dto";

@Controller("auth")
export class IdentityController {
  constructor(private readonly identity: IdentityService) {}

  private setAuthCookies(res: Response, tokens: TokenPair) {
    const env = loadEnv();
    const secure = env.COOKIE_SECURE ?? env.NODE_ENV === "production";
    const baseOpts = {
      sameSite: "lax" as const,
      secure,
      path: "/",
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };

    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...baseOpts,
      httpOnly: true,
      maxAge: env.JWT_ACCESS_TTL_SECONDS * 1000,
    });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...baseOpts,
      httpOnly: true,
      maxAge: tokens.refreshMaxAgeMs,
    });
    // Readable by frontend to attach X-CSRF-Token header (double-submit pattern)
    res.cookie(CSRF_COOKIE, tokens.csrfToken, {
      ...baseOpts,
      httpOnly: false,
      maxAge: tokens.refreshMaxAgeMs,
    });
  }

  private clearAuthCookies(res: Response) {
    const env = loadEnv();
    const opts = {
      path: "/",
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };
    res.clearCookie(ACCESS_COOKIE, opts);
    res.clearCookie(REFRESH_COOKIE, opts);
    res.clearCookie(CSRF_COOKIE, opts);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Post("register")
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.identity.register(dto, {
      userAgent: req.header("user-agent") ?? null,
      ipAddress: req.ip ?? null,
    });
    this.setAuthCookies(res, result.tokens);
    return { user: result.user, csrfToken: result.tokens.csrfToken };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post("login")
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.identity.login(dto, {
      userAgent: req.header("user-agent") ?? null,
      ipAddress: req.ip ?? null,
    });
    this.setAuthCookies(res, result.tokens);
    return { user: result.user, csrfToken: result.tokens.csrfToken };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post("refresh")
  async refresh(
    @Req() req: Request & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response
  ) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE];
    const result = await this.identity.refresh(rawRefresh, {
      userAgent: req.header("user-agent") ?? null,
      ipAddress: req.ip ?? null,
    });
    this.setAuthCookies(res, result.tokens);
    return { user: result.user, csrfToken: result.tokens.csrfToken };
  }

  @HttpCode(HttpStatus.OK)
  @Post("logout")
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response
  ) {
    await this.identity.logout(user.sessionId);
    this.clearAuthCookies(res);
    return { loggedOut: true };
  }

  @Get("me")
  async me(@CurrentUser() user: AuthenticatedUser) {
    return { user: await this.identity.getMe(user.id) };
  }

  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { ttl: 60_000, limit: 8 } })
  @Post("forgot-password")
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto
  ) {
    return this.identity.requestPasswordReset(dto.email);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post("reset-password")
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto
  ) {
    return this.identity.resetPassword(dto);
  }
}

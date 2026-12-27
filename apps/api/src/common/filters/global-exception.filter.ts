import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import type { ApiErrorCode } from "@verse/shared-types";
import { ApiException } from "../errors/api-error";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId ?? "unknown";

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ApiErrorCode = "INTERNAL_ERROR";
    let message = "An unexpected server error occurred.";
    let details: Record<string, unknown> | undefined;

    if (exception instanceof ApiException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message =
        typeof body === "string"
          ? body
          : ((body as { message?: string | string[] }).message?.toString() ??
            exception.message);
      code =
        status === HttpStatus.UNAUTHORIZED
          ? "UNAUTHORIZED"
          : status === HttpStatus.FORBIDDEN
            ? "FORBIDDEN"
            : status === HttpStatus.NOT_FOUND
              ? "NOT_FOUND"
              : status === HttpStatus.TOO_MANY_REQUESTS
                ? "RATE_LIMITED"
                : status === HttpStatus.CONFLICT
                  ? "CONFLICT"
                  : status === HttpStatus.BAD_REQUEST
                    ? "VALIDATION_ERROR"
                    : "INTERNAL_ERROR";
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === "P2002") {
        status = HttpStatus.CONFLICT;
        code = "CONFLICT";
        message = "A record with this unique value already exists.";
        details = { target: exception.meta?.target };
      } else if (exception.code === "P2025") {
        status = HttpStatus.NOT_FOUND;
        code = "NOT_FOUND";
        message = "Requested record was not found.";
      } else if (exception.code === "P2023") {
        status = HttpStatus.BAD_REQUEST;
        code = "VALIDATION_ERROR";
        message = "Invalid identifier format.";
      }
    }

    if (status >= 500) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          method: req.method,
          path: req.url,
          code,
          error: exception instanceof Error ? exception.message : String(exception),
        })
      );
    }

    res.status(status).json({
      error: {
        code,
        message,
        ...(details ? { details } : {}),
        requestId,
      },
    });
  }
}

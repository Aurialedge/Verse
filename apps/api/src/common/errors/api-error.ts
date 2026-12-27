import { HttpException, HttpStatus } from "@nestjs/common";
import type { ApiErrorCode } from "@verse/shared-types";

export class ApiException extends HttpException {
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ApiErrorCode,
    message: string,
    status: HttpStatus,
    details?: Record<string, unknown>
  ) {
    super({ code, message, details }, status);
    this.code = code;
    this.details = details;
  }
}

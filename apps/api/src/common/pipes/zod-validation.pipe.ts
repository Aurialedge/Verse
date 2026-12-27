import { HttpStatus, Injectable, PipeTransform } from "@nestjs/common";
import type { ZodSchema } from "zod";
import { ApiException } from "../errors/api-error";

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const fields = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      throw new ApiException(
        "VALIDATION_ERROR",
        "Request validation failed.",
        HttpStatus.BAD_REQUEST,
        { fields }
      );
    }
    return result.data;
  }
}

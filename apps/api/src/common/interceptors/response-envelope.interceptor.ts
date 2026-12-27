import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, map } from "rxjs";
import type { Request } from "express";

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId ?? "unknown";

    return next.handle().pipe(
      map((payload) => {
        if (
          payload &&
          typeof payload === "object" &&
          "data" in payload &&
          "meta" in payload
        ) {
          const typed = payload as { data: unknown; meta: Record<string, unknown> };
          return {
            data: typed.data,
            meta: { ...typed.meta, requestId },
          };
        }
        return {
          data: payload ?? null,
          meta: { requestId },
        };
      })
    );
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import type { Request, Response } from "express";

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<
      Request & {
        requestId?: string;
        user?: { id: string };
        projectAuth?: { projectId: string };
      }
    >();
    const res = context.switchToHttp().getResponse<Response>();
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          console.log(
            JSON.stringify({
              level: "info",
              requestId: req.requestId,
              method: req.method,
              path: req.url,
              status: res.statusCode,
              durationMs: Date.now() - start,
              userId: req.user?.id ?? null,
              projectId: req.projectAuth?.projectId ?? null,
            })
          );
        },
      })
    );
  }
}

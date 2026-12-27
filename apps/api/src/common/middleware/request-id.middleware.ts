import { Injectable, NestMiddleware } from "@nestjs/common";
import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(
    req: Request & { requestId?: string },
    res: Response,
    next: NextFunction
  ) {
    const incoming = req.header("x-request-id");
    const requestId =
      incoming && /^[a-zA-Z0-9_-]{6,64}$/.test(incoming)
        ? incoming
        : `req_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    req.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
  }
}

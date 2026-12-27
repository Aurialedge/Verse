import "reflect-metadata";
import * as fs from "fs";
import * as path from "path";

// Load root or app-local .env automatically using Node 22's built-in loader (no extra dep).
for (const candidate of [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
]) {
  if (fs.existsSync(candidate) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(candidate);
    break;
  }
}

import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { loadEnv } from "./config/env.config";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";
import { ResponseEnvelopeInterceptor } from "./common/interceptors/response-envelope.interceptor";
import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });

  app.setGlobalPrefix("api/v1");
  app.use(
    helmet({
      // Allow authenticated artwork previews from localhost:3000 (Assets, Characters, Konva Composer)
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  app.use(cookieParser());

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((o) => o.trim());
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Request-Id", "Idempotency-Key"],
  });

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new ResponseEnvelopeInterceptor());

  app.enableShutdownHooks();

  await app.listen(env.API_PORT);
  console.log(
    JSON.stringify({
      level: "info",
      service: "verse-api",
      message: `VERSE Core API listening on http://localhost:${env.API_PORT}/api/v1`,
      env: env.NODE_ENV,
    })
  );
}

void bootstrap();

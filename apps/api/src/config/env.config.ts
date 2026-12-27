import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://verse:verse_local_dev_only@localhost:5432/verse?schema=public"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16, "JWT_ACCESS_SECRET must be at least 16 characters")
    .default("dev-only-jwt-access-secret-change-in-production"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16, "JWT_REFRESH_SECRET must be at least 16 characters")
    .default("dev-only-jwt-refresh-secret-change-in-production"),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  REFRESH_TOKEN_REMEMBER_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  AI_ENGINE_URL: z.string().url().default("http://localhost:8100"),
  AI_ENGINE_INTERNAL_KEY: z.string().optional(),
  AI_ENGINE_TIMEOUT_MS: z.coerce.number().int().positive().default(65_000),
  AI_STALE_LOCK_MS: z.coerce.number().int().positive().default(300_000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function loadEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === "production") {
    if (
      env.JWT_ACCESS_SECRET.startsWith("dev-only-") ||
      env.JWT_REFRESH_SECRET.startsWith("dev-only-")
    ) {
      throw new Error(
        "Refusing to boot in production with default development JWT secrets."
      );
    }
  }
  cachedEnv = env;
  return env;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

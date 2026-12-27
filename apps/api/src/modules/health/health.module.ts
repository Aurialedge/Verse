import { Controller, Get, Module } from "@nestjs/common";
import { Public } from "../../common/decorators/auth.decorators";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { RedisService } from "../../infrastructure/redis/redis.module";

@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService
  ) {}

  @Public()
  @Get()
  liveness() {
    return { status: "ok", service: "verse-api", timestamp: new Date().toISOString() };
  }

  @Public()
  @Get("ready")
  async readiness() {
    let db = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      db = true;
    } catch {
      db = false;
    }
    const redis = await this.redis.ping();
    return {
      status: db ? "ready" : "degraded",
      checks: {
        postgres: db ? "up" : "down",
        redis: redis ? "up" : "down",
      },
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {}

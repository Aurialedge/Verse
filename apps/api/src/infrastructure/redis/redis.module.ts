import {
  Global,
  Injectable,
  Module,
  OnModuleDestroy,
} from "@nestjs/common";
import Redis from "ioredis";
import { loadEnv } from "../../config/env.config";

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis | null;
  private available = false;

  constructor() {
    if (process.env.NODE_ENV === "test" || process.env.SKIP_REDIS_CONNECT === "true") {
      this.client = null;
      return;
    }
    const env = loadEnv();
    this.client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 400, 1500)),
    });
    this.client.on("ready", () => {
      this.available = true;
    });
    this.client.on("error", () => {
      this.available = false;
    });
    void this.client.connect().catch(() => {
      this.available = false;
      console.warn(
        JSON.stringify({
          level: "warn",
          component: "redis",
          message: "Redis unreachable at startup; ephemeral cache disabled gracefully.",
        })
      );
    });
  }

  isAvailable(): boolean {
    return this.available && this.client !== null;
  }

  async ping(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const pong = await this.client.ping();
      return pong === "PONG";
    } catch {
      return false;
    }
  }

  async get(key: string): Promise<string | null> {
    if (!this.isAvailable() || !this.client) return null;
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    if (!this.isAvailable() || !this.client) return;
    try {
      await this.client.setex(key, ttlSeconds, value);
    } catch {
      // Ephemeral cache failure must never break primary DB operations
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isAvailable() || !this.client) return;
    try {
      await this.client.del(key);
    } catch {
      // Ignore cache invalidation error if Redis is temporarily down
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}

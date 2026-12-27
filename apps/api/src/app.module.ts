import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { RedisModule } from "./infrastructure/redis/redis.module";
import { AuditModule } from "./modules/audit/audit.module";
import { HealthModule } from "./modules/health/health.module";
import { IdentityModule } from "./modules/identity/identity.module";
import { JwtAuthGuard } from "./modules/identity/jwt-auth.guard";
import { UsersModule } from "./modules/users/users.module";
import { AuthorizationModule } from "./modules/authorization/authorization.module";
import { AiPolicyModule } from "./modules/ai-policy/ai-policy.module";
import { ProjectsModule } from "./modules/projects/projects.module";
import { MembershipModule } from "./modules/membership/membership.module";
import { UniverseModule } from "./modules/universe/universe.module";
import { CharactersModule } from "./modules/characters/characters.module";
import { StoryModule } from "./modules/story/story.module";
import { AssetsModule } from "./modules/assets/assets.module";
import { CommentsModule } from "./modules/collaboration/comments.module";
import { RealtimeModule } from "./modules/collaboration/realtime.gateway";
import { AiJobsModule } from "./modules/ai-jobs/ai-jobs.module";
import { VisualStudioModule } from "./modules/visual-studio/visual-studio.module";
import { ComposerModule } from "./modules/composer/composer.module";
import { RequestIdMiddleware } from "./common/middleware/request-id.middleware";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    RedisModule,
    AuditModule,
    HealthModule,
    IdentityModule,
    UsersModule,
    AuthorizationModule,
    AiPolicyModule,
    ProjectsModule,
    MembershipModule,
    UniverseModule,
    CharactersModule,
    StoryModule,
    AssetsModule,
    CommentsModule,
    RealtimeModule,
    AiJobsModule,
    VisualStudioModule,
    ComposerModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes("{*path}");
  }
}

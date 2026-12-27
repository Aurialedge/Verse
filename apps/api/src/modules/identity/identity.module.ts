import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";
import { JwtAuthGuard } from "./jwt-auth.guard";

@Module({
  imports: [JwtModule.register({})],
  controllers: [IdentityController],
  providers: [IdentityService, JwtAuthGuard],
  exports: [IdentityService, JwtAuthGuard, JwtModule],
})
export class IdentityModule {}

import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from "@nestjs/common";
import type { AiCapability, PermissionKey, RoleKey } from "@verse/shared-types";

export const IS_PUBLIC_KEY = "verse:isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const REQUIRED_PERMISSIONS_KEY = "verse:requiredPermissions";
export const RequirePermission = (...permissions: PermissionKey[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

export const REQUIRED_AI_CAPABILITY_KEY = "verse:requiredAiCapability";
export const RequireAiCapability = (capability: AiCapability) =>
  SetMetadata(REQUIRED_AI_CAPABILITY_KEY, capability);

export interface AuthenticatedUser {
  id: string;
  email: string;
  sessionId: string;
}

export interface ProjectAuthContext {
  projectId: string;
  role: RoleKey;
  permissions: PermissionKey[];
  creationMode: "CREATOR" | "AI_ASSISTANCE" | "LIMITED_AI";
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const req = ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    return req.user;
  }
);

export const ProjectAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ProjectAuthContext => {
    const req = ctx.switchToHttp().getRequest<{ projectAuth: ProjectAuthContext }>();
    return req.projectAuth;
  }
);

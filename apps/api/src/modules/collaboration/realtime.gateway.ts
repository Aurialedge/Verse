import {
  Injectable,
  Module,
  OnModuleDestroy,
} from "@nestjs/common";
import { JwtModule, JwtService } from "@nestjs/jwt";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import * as Y from "yjs";
import type { PresenceMemberDto, RoleKey } from "@verse/shared-types";
import { PrismaService } from "../../infrastructure/prisma/prisma.module";
import { AuthorizationService } from "../authorization/authorization.module";
import { ACCESS_COOKIE } from "../identity/identity.service";
import { loadEnv } from "../../config/env.config";

interface SocketUserMeta {
  userId: string;
  email: string;
  sessionId: string;
  displayName: string;
  avatarColor: string;
}

interface RoomMemberState extends PresenceMemberDto {
  projectId: string;
  permissions: string[];
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function stripHtmlBasic(html: string): string {
  return html.replace(/<[^>]+>/g, "").trim();
}

/**
 * Injectable service managing project-isolated Socket.IO presence maps
 * and server-authoritative Yjs CRDT documents persisted in PostgreSQL.
 */
@Injectable()
export class CollabRoomService implements OnModuleDestroy {
  private readonly docs = new Map<string, Y.Doc>();
  private readonly persistTimers = new Map<string, NodeJS.Timeout>();
  private readonly presenceByProject = new Map<string, Map<string, RoomMemberState>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationService
  ) {}

  docKey(projectId: string, sceneId: string): string {
    return `${projectId}:${sceneId}`;
  }

  /**
   * Authorizes and loads (or initializes) a project-scoped Yjs document.
   * Ensures `sceneId` strictly belongs to `projectId`.
   */
  async getOrLoadSceneDoc(projectId: string, sceneId: string): Promise<Y.Doc> {
    const key = this.docKey(projectId, sceneId);
    const existing = this.docs.get(key);
    if (existing) return existing;

    const scene = await this.prisma.scene.findFirst({
      where: { id: sceneId, projectId, deletedAt: null },
      select: { id: true, proseContent: true },
    });
    if (!scene) {
      throw new Error("NOT_FOUND:Scene does not belong to this project.");
    }

    const doc = new Y.Doc();
    const stored = await this.prisma.yjsDocumentState.findUnique({
      where: { entityType_entityId: { entityType: "SCENE", entityId: sceneId } },
    });

    if (stored && stored.projectId === projectId && stored.stateUpdate.byteLength > 0) {
      Y.applyUpdate(doc, new Uint8Array(stored.stateUpdate));
    } else if (scene.proseContent) {
      const yText = doc.getText("prose");
      yText.insert(0, stripHtmlBasic(scene.proseContent));
    }

    this.docs.set(key, doc);
    return doc;
  }

  async encodeStateBase64(projectId: string, sceneId: string): Promise<string> {
    const doc = await this.getOrLoadSceneDoc(projectId, sceneId);
    const bytes = Y.encodeStateAsUpdate(doc);
    return Buffer.from(bytes).toString("base64");
  }

  /**
   * Validates project membership + `story.write` permission before merging a Yjs CRDT update.
   * Concurrent updates from multiple collaborators converge automatically via Yjs CRDT rules.
   */
  async applySceneUpdate(params: {
    projectId: string;
    sceneId: string;
    userId: string;
    updateBase64: string;
  }): Promise<{ mergedBase64: string; plainText: string }> {
    const auth = await this.authz.resolveProjectAuth(params.projectId, params.userId);
    if (!auth.permissions.includes("story.write")) {
      throw new Error("INSUFFICIENT_PERMISSION:Only roles with story.write can edit scene prose.");
    }

    const doc = await this.getOrLoadSceneDoc(params.projectId, params.sceneId);
    const incoming = new Uint8Array(Buffer.from(params.updateBase64, "base64"));
    Y.applyUpdate(doc, incoming);

    const key = this.docKey(params.projectId, params.sceneId);
    this.schedulePersist(params.projectId, params.sceneId, key, doc);

    return {
      mergedBase64: params.updateBase64,
      plainText: doc.getText("prose").toString(),
    };
  }

  private schedulePersist(projectId: string, sceneId: string, key: string, doc: Y.Doc) {
    const prev = this.persistTimers.get(key);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(() => {
      void this.persistDoc(projectId, sceneId, doc).catch(() => undefined);
      this.persistTimers.delete(key);
    }, 1200);
    this.persistTimers.set(key, timer);
  }

  async persistDoc(projectId: string, sceneId: string, doc: Y.Doc): Promise<void> {
    const state = Buffer.from(Y.encodeStateAsUpdate(doc));
    await this.prisma.yjsDocumentState.upsert({
      where: { entityType_entityId: { entityType: "SCENE", entityId: sceneId } },
      create: {
        projectId,
        entityType: "SCENE",
        entityId: sceneId,
        stateUpdate: state,
      },
      update: {
        stateUpdate: state,
      },
    });
  }

  trackPresence(state: RoomMemberState): PresenceMemberDto[] {
    let map = this.presenceByProject.get(state.projectId);
    if (!map) {
      map = new Map();
      this.presenceByProject.set(state.projectId, map);
    }
    map.set(state.socketId, state);
    return this.getPresence(state.projectId);
  }

  updatePresenceScene(projectId: string, socketId: string, sceneId: string | null): PresenceMemberDto[] {
    const map = this.presenceByProject.get(projectId);
    const member = map?.get(socketId);
    if (member) {
      member.sceneId = sceneId;
      member.lastSeenAt = new Date().toISOString();
    }
    return this.getPresence(projectId);
  }

  removeSocket(socketId: string): Array<{ projectId: string; members: PresenceMemberDto[] }> {
    const touched: Array<{ projectId: string; members: PresenceMemberDto[] }> = [];
    for (const [projectId, map] of this.presenceByProject.entries()) {
      if (map.delete(socketId)) {
        touched.push({ projectId, members: this.getPresence(projectId) });
        if (map.size === 0) {
          this.presenceByProject.delete(projectId);
        }
      }
    }
    return touched;
  }

  getPresence(projectId: string): PresenceMemberDto[] {
    const map = this.presenceByProject.get(projectId);
    if (!map) return [];
    return Array.from(map.values()).map((m) => ({
      socketId: m.socketId,
      userId: m.userId,
      displayName: m.displayName,
      avatarColor: m.avatarColor,
      role: m.role,
      sceneId: m.sceneId,
      lastSeenAt: m.lastSeenAt,
    }));
  }

  async onModuleDestroy() {
    for (const timer of this.persistTimers.values()) {
      clearTimeout(timer);
    }
    this.persistTimers.clear();
  }
}

@WebSocketGateway({
  namespace: "/collab",
  cors: {
    origin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",").map((s) => s.trim()),
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly socketUsers = new Map<string, SocketUserMeta>();

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationService,
    private readonly rooms: CollabRoomService
  ) {}

  async handleConnection(client: Socket) {
    try {
      const cookies = parseCookieHeader(client.handshake.headers.cookie);
      const token =
        cookies[ACCESS_COOKIE] ||
        (typeof client.handshake.auth?.token === "string"
          ? client.handshake.auth.token
          : undefined);

      if (!token) {
        client.emit("collab:error", { code: "UNAUTHORIZED", message: "Authentication required." });
        client.disconnect(true);
        return;
      }

      const env = loadEnv();
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; sid: string }>(
        token,
        { secret: env.JWT_ACCESS_SECRET }
      );

      const session = await this.prisma.session.findUnique({
        where: { id: payload.sid },
        select: { id: true, userId: true, revokedAt: true, expiresAt: true },
      });
      if (!session || session.userId !== payload.sub || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
        client.emit("collab:error", { code: "SESSION_EXPIRED", message: "Session revoked or expired." });
        client.disconnect(true);
        return;
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { profile: true },
      });
      if (!user || user.deletedAt) {
        client.disconnect(true);
        return;
      }

      this.socketUsers.set(client.id, {
        userId: user.id,
        email: user.email,
        sessionId: session.id,
        displayName: user.profile?.displayName ?? user.email.split("@")[0],
        avatarColor: user.profile?.avatarColor ?? "#C63A2A",
      });
    } catch {
      client.emit("collab:error", { code: "UNAUTHORIZED", message: "Invalid session token." });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.socketUsers.delete(client.id);
    const affected = this.rooms.removeSocket(client.id);
    for (const item of affected) {
      this.server?.to(`project:${item.projectId}`).emit("presence:update", {
        projectId: item.projectId,
        members: item.members,
      });
    }
  }

  @SubscribeMessage("room:join")
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { projectId: string; sceneId?: string | null }
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user || !body?.projectId) {
      return { ok: false, code: "UNAUTHORIZED" };
    }

    try {
      const auth = await this.authz.resolveProjectAuth(body.projectId, user.userId);
      const projectRoom = `project:${body.projectId}`;
      await client.join(projectRoom);

      if (body.sceneId) {
        await client.join(`project:${body.projectId}:scene:${body.sceneId}`);
      }

      const members = this.rooms.trackPresence({
        socketId: client.id,
        projectId: body.projectId,
        userId: user.userId,
        displayName: user.displayName,
        avatarColor: user.avatarColor,
        role: auth.role as RoleKey,
        permissions: auth.permissions,
        sceneId: body.sceneId ?? null,
        lastSeenAt: new Date().toISOString(),
      });

      this.server?.to(projectRoom).emit("presence:update", {
        projectId: body.projectId,
        members,
      });

      return { ok: true, role: auth.role, members };
    } catch {
      client.emit("collab:error", {
        code: "NOT_PROJECT_MEMBER",
        message: "You do not have access to this project room.",
      });
      return { ok: false, code: "NOT_PROJECT_MEMBER" };
    }
  }

  @SubscribeMessage("scene:focus")
  async handleSceneFocus(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { projectId: string; sceneId: string | null }
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user || !body?.projectId) return { ok: false };

    try {
      await this.authz.resolveProjectAuth(body.projectId, user.userId);
      // Leave prior scene rooms inside this project
      for (const room of client.rooms) {
        if (room.startsWith(`project:${body.projectId}:scene:`)) {
          await client.leave(room);
        }
      }
      if (body.sceneId) {
        await client.join(`project:${body.projectId}:scene:${body.sceneId}`);
      }
      const members = this.rooms.updatePresenceScene(body.projectId, client.id, body.sceneId);
      this.server?.to(`project:${body.projectId}`).emit("presence:update", {
        projectId: body.projectId,
        members,
      });
      return { ok: true };
    } catch {
      return { ok: false, code: "NOT_PROJECT_MEMBER" };
    }
  }

  @SubscribeMessage("yjs:sync-request")
  async handleSyncRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { projectId: string; sceneId: string }
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user || !body?.projectId || !body?.sceneId) return { ok: false };
    try {
      await this.authz.resolveProjectAuth(body.projectId, user.userId);
      const stateBase64 = await this.rooms.encodeStateBase64(body.projectId, body.sceneId);
      client.emit("yjs:sync-state", {
        projectId: body.projectId,
        sceneId: body.sceneId,
        stateBase64,
      });
      return { ok: true };
    } catch {
      client.emit("collab:error", {
        code: "NOT_PROJECT_MEMBER",
        message: "Unable to sync scene document.",
      });
      return { ok: false, code: "NOT_PROJECT_MEMBER" };
    }
  }

  @SubscribeMessage("yjs:update")
  async handleYjsUpdate(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { projectId: string; sceneId: string; updateBase64: string }
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user || !body?.projectId || !body?.sceneId || !body?.updateBase64) {
      return { ok: false };
    }
    try {
      await this.rooms.applySceneUpdate({
        projectId: body.projectId,
        sceneId: body.sceneId,
        userId: user.userId,
        updateBase64: body.updateBase64,
      });
      client
        .to(`project:${body.projectId}:scene:${body.sceneId}`)
        .emit("yjs:update", {
          projectId: body.projectId,
          sceneId: body.sceneId,
          updateBase64: body.updateBase64,
          actorId: user.userId,
        });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Update rejected.";
      const [code, detail] = msg.includes(":") ? msg.split(":", 2) : ["FORBIDDEN", msg];
      client.emit("collab:error", { code, message: detail });
      return { ok: false, code };
    }
  }

  emitProjectEvent(projectId: string, event: string, payload: unknown) {
    this.server?.to(`project:${projectId}`).emit(event, payload);
  }
}

@Module({
  imports: [JwtModule.register({})],
  providers: [CollabRoomService, RealtimeGateway],
  exports: [CollabRoomService, RealtimeGateway],
})
export class RealtimeModule {}

"use client";

import { io, type Socket } from "socket.io-client";
import type { PresenceMemberDto } from "@verse/shared-types";

const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"
)
  .replace(/\/$/, "")
  .replace(/\/api\/v1$/, "");

export function createCollabSocket(): Socket {
  return io(`${API_ORIGIN}/collab`, {
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnectionAttempts: 5,
    reconnectionDelay: 1500,
    autoConnect: true,
  });
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return typeof btoa === "function" ? btoa(binary) : "";
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = typeof atob === "function" ? atob(b64) : "";
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface PresencePayload {
  projectId: string;
  members: PresenceMemberDto[];
}

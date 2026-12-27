import type { ApiEnvelope, ApiErrorCode, ApiErrorEnvelope } from "@verse/shared-types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

/** Resolve a backend-returned path (e.g. `/api/v1/projects/.../download`) against the API origin. */
export function resolveApiUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const origin = API_BASE.replace(/\/api\/v1$/, "");
  return `${origin}${relativePath.startsWith("/") ? "" : "/"}${relativePath}`;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;
  readonly requestId?: string;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)verse_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function attemptSessionRefresh(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh = false, headers, method = "GET", ...rest } = options;
  const isMutating = ["POST", "PATCH", "PUT", "DELETE"].includes(method.toUpperCase());
  const csrf = isMutating ? readCsrfCookie() : null;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      method,
      credentials: "include",
      headers: {
        ...(rest.body && !(rest.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiClientError(
      0,
      "INTERNAL_ERROR",
      "Unable to reach the VERSE API server. Ensure the backend is running."
    );
  }

  if (
    res.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/register") &&
    !path.startsWith("/auth/refresh")
  ) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const parsed = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const errBody = parsed as ApiErrorEnvelope | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? "INTERNAL_ERROR",
      errBody?.error?.message ?? `Request failed with status ${res.status}`,
      errBody?.error?.details,
      errBody?.error?.requestId
    );
  }

  if (parsed && typeof parsed === "object" && "data" in parsed) {
    return (parsed as ApiEnvelope<T>).data;
  }
  return parsed as T;
}

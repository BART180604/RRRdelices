import { getAccessToken } from "./auth-session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function fetchApi<T = unknown>(
  path: string,
  init: RequestInit = {},
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    if (!response.ok) {
      throw new ApiError('REQUEST_FAILED', response.status, `Request failed with status ${response.status}`);
    }
    return undefined as T;
  }

  const body = await response.json();

  if (!response.ok) {
    const errorBody = body as { error?: { code?: string; message?: string } } | null;
    const error = errorBody && typeof errorBody === 'object' && 'error' in errorBody ? errorBody.error : undefined;
    throw new ApiError(
      error?.code ?? 'REQUEST_FAILED',
      response.status,
      error?.message ?? `Request failed with status ${response.status}`,
    );
  }

  return body as T;
}

export function extractTrackingToken(hash: string): string | null {
  const match = hash.match(/#t=([^&]+)/);
  return match ? match[1] : null;
}

export function clearTrackingHash(): void {
  if (typeof window !== "undefined" && window.location.hash) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
}

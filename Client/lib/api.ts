export type UserRole = "ADMIN" | "INSTRUCTOR" | "STUDENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error: { message: string; code?: string } | null;
  meta?: Record<string, unknown> | null;
}

export class ApiRequestError extends Error {
  code: string;

  constructor(message: string, code = "REQUEST_FAILED") {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
  }
}

export const apiBase =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:5000/api";

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; meta: Record<string, unknown> | null }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(
      "Cannot connect to the API. Check that the backend is running.",
      "API_UNAVAILABLE",
    );
  }

  let envelope: ApiEnvelope<T>;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiRequestError("The API returned an invalid response.");
  }

  if (!response.ok || !envelope.success) {
    throw new ApiRequestError(
      envelope.error?.message || `Request failed (${response.status})`,
      envelope.error?.code,
    );
  }
  return { data: envelope.data, meta: envelope.meta || null };
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

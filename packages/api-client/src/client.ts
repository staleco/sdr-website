import type {
  AccountSessionResponse,
  AdminSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const error = (value as { error: unknown }).error;
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string" &&
    typeof (error as { message?: unknown }).message === "string"
  );
}

function createRequester(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "").replace(/\/$/, "");
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  return async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...init?.headers,
      },
    });

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      if (isErrorEnvelope(payload)) {
        throw new ApiError(response.status, payload.error.code, payload.error.message);
      }
      throw new ApiError(
        response.status,
        "unexpected_error",
        `Request failed with status ${response.status}`,
      );
    }

    return (payload as ApiDataEnvelope<T>).data;
  };
}

export function createApiClient(options: ApiClientOptions = {}) {
  const request = createRequester(options);

  return {
    getHealth: () => request<HealthResponse>("/api/health"),
    getMe: () => request<AccountSessionResponse>("/api/me"),
  };
}

export function createAdminApiClient(options: ApiClientOptions = {}) {
  const request = createRequester(options);

  return {
    getHealth: () => request<HealthResponse>("/api/health"),
    getAdminMe: () => request<AdminSessionResponse>("/api/admin/me"),
  };
}

export type SdrApiClient = ReturnType<typeof createApiClient>;
export type SdrAdminApiClient = ReturnType<typeof createAdminApiClient>;

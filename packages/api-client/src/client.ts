import type {
  AccountSessionResponse,
  AdminSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "./types";
import {
  type ReviewCommand,
  type WaitlistChange,
  type WaitlistSearch,
  isWaitlistPage,
} from "./waitlist";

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
    getMe: (signal?: AbortSignal) => request<AccountSessionResponse>("/api/me", { signal }),
  };
}

export function createAdminApiClient(options: ApiClientOptions = {}) {
  const request = createRequester(options);
  function post<T>(action: ReviewCommand["action"], body: object, signal?: AbortSignal) {
    return request<T>(`/api/admin/waitlist/${action}`, {
      method: "POST",
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "strict-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
        : AbortSignal.timeout(8000),
    });
  }

  return {
    getHealth: () => request<HealthResponse>("/api/health"),
    getAdminMe: (signal?: AbortSignal) =>
      request<AdminSessionResponse>("/api/admin/me", {
        cache: "no-store",
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
          : AbortSignal.timeout(8000),
      }),
    searchWaitlist: async (filter: WaitlistSearch, signal?: AbortSignal) => {
      const data = await post<unknown>("search", filter, signal);
      if (!isWaitlistPage(data))
        throw new ApiError(502, "invalid_response", "Invalid waitlist page");
      return data;
    },
    changeWaitlist: async ({ action, ...body }: WaitlistChange) => {
      const data = await post<{ ok: true }>(action, body);
      if (data?.ok !== true) throw new ApiError(502, "invalid_response", "Unconfirmed change");
      return data;
    },
  };
}

export type SdrApiClient = ReturnType<typeof createApiClient>;
export type SdrAdminApiClient = ReturnType<typeof createAdminApiClient>;

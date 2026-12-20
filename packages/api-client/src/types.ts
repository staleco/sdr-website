export interface ApiDataEnvelope<T> {
  data: T;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
}

export type BffServiceName = "sdr-dashboard-bff" | "sdr-admin-bff";

export interface HealthResponse {
  status: "ok";
  service: BffServiceName;
}

export interface AccountSessionResponse {
  userId: string;
}

export interface AdminSessionResponse {
  userId: string;
  role: "admin";
}

export interface ApiKeySummary {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface CreateApiKeyResponse {
  key: ApiKeySummary;
  secret: string;
}

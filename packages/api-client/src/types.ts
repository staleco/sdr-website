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

export interface HealthResponse {
  status: "ok";
  service: "sdr-accounts-bff";
}

export interface AccountSessionResponse {
  userId: string;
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

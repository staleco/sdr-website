import type { ClerkBindings } from "@staleco/sdr-bff-auth";

export interface ServiceFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface BffEnv extends ClerkBindings {
  DASHBOARD_ORIGIN?: string;
  SDR_API?: ServiceFetcher;
  DASHBOARD_ANALYTICS?: string;
  POSTHOG_REGION?: string;
  POSTHOG_PROJECT_TOKEN?: string;
  ANALYTICS_ID_SECRET?: string;
}

export interface AnalyticsDeliveryConfig {
  enabled: boolean;
  region?: string;
  projectToken?: string;
  idSecret?: string;
  fetchImpl?: typeof fetch;
}

export interface VerifiedSession {
  userId: string;
}

export type VerifySessionFn = (request: Request) => Promise<VerifiedSession | null>;

export interface BffDependencies {
  verifySession: VerifySessionFn;
  sdrApi?: ServiceFetcher;
  analytics?: AnalyticsDeliveryConfig;
}

import type { ClerkBindings } from "@staleco/sdr-bff-auth";

export interface ServiceFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface BffEnv extends ClerkBindings {
  DASHBOARD_ORIGIN?: string;
  SDR_API?: ServiceFetcher;
}

export interface VerifiedSession {
  userId: string;
}

export type VerifySessionFn = (request: Request) => Promise<VerifiedSession | null>;

export interface BffDependencies {
  verifySession: VerifySessionFn;
  sdrApi?: ServiceFetcher;
}

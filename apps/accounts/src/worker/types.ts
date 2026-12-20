export interface ServiceFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface BffEnv {
  CLERK_SECRET_KEY?: string;
  CLERK_PUBLISHABLE_KEY?: string;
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

export interface ServiceFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface AdminBffEnv {
  CLERK_SECRET_KEY?: string;
  CLERK_PUBLISHABLE_KEY?: string;
  ADMIN_USER_IDS?: string;
  SDR_API?: ServiceFetcher;
}

export interface VerifiedAdminSession {
  userId: string;
  isAdmin: boolean;
}

export type VerifyAdminSessionFn = (request: Request) => Promise<VerifiedAdminSession | null>;

export interface AdminBffDependencies {
  verifySession: VerifyAdminSessionFn;
  sdrApi?: ServiceFetcher;
}

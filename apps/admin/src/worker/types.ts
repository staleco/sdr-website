import type { ReviewCommand } from "@staleco/sdr-api-client/waitlist";

export interface ServiceFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface AdminBffEnv {
  CLERK_SECRET_KEY?: string;
  CLERK_PUBLISHABLE_KEY?: string;
  ADMIN_USER_IDS?: string;
  SDR_API?: ServiceFetcher;
  WAITLIST_ADMIN?: ReviewService;
}

export interface VerifiedAdminSession {
  userId: string;
  isAdmin: boolean;
}

export type VerifyAdminSessionFn = (request: Request) => Promise<VerifiedAdminSession | null>;

export interface AdminBffDependencies {
  verifySession: VerifyAdminSessionFn;
  sdrApi?: ServiceFetcher;
  waitlist?: ReviewService;
}

export interface ReviewService {
  review(command: ReviewCommand): Promise<unknown>;
}

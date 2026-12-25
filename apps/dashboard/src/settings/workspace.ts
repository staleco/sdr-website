import type { AccountStatus } from "@staleco/sdr-components";

// Presentation input only. An authenticated Clerk user is not evidence of SDR access.
export type Workspace =
  | { status: AccountStatus }
  | { status: "active"; tier: string; dailyQuota: number; maxKeys: number; expiryDays?: number };

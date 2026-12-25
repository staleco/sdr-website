import type { AdminAccountSearch } from "@staleco/sdr-api-client/accounts";
import type { WaitlistSearch } from "@staleco/sdr-api-client/waitlist";

export const adminBffKeys = {
  health: () => ["admin-bff", "health"] as const,
  me: () => ["admin-bff", "me"] as const,
  waitlist: () => ["admin-bff", "waitlist"] as const,
  page: (filter: WaitlistSearch) => [...adminBffKeys.waitlist(), filter] as const,
  accounts: () => ["admin-bff", "accounts"] as const,
  accountPage: (filter: AdminAccountSearch) => [...adminBffKeys.accounts(), filter] as const,
};

import type { ApiKeySummary } from "@staleco/sdr-api-client";

export type KeyRow = Pick<ApiKeySummary, "id" | "name"> & {
  scopes: string[];
  masked: string;
  lastUsed: string;
  expires: string;
  expiring?: boolean;
};

export interface InventoryRow extends KeyRow {
  created: string;
  ended?: "revoked" | "expired";
}

export interface Expiration {
  value: string;
  label: string;
  preview: string;
}

// Policy and display strings come from the owner, not client-side account defaults.
export interface KeySnapshot {
  rows: InventoryRow[];
  limit: number;
  scopes: { value: string; description: string }[];
  expirations: [Expiration, ...Expiration[]];
  defaultExpiry: string;
  securityNote: string;
  connect: { command: string; configuration: string; compactConfiguration: string };
}

export interface KeyDraft {
  name: string;
  scopes: string[];
  expiration: string;
}

export interface CreatedKey {
  key: Pick<KeyRow, "name" | "scopes" | "masked" | "expires">;
  secret: string;
}

export function summarize({ rows, limit }: KeySnapshot) {
  const active = rows.filter((row) => !row.ended);
  return {
    active: active.length,
    available: Math.max(0, limit - active.length),
    expiring: active.filter((row) => row.expiring),
    ended: rows.length - active.length,
  };
}

import type { BarPoint } from "@staleco/sdr-components";
import type { KeyRow, KeySnapshot } from "../keys/model";

export type Range = "24H" | "7D" | "30D";

// Presentation data only, not a wire contract or a source of account defaults.
export interface OverviewSnapshot {
  workspace: string;
  keys: KeyRow[];
  keyLimit: number;
  keyPolicy: string;
  quota: { used: number; limit: number; reset: string };
  surfaces: { CLI: number; MCP: number; HTTP: number };
  requests: number;
  successRate: number | null;
  latency: { median: number; p95: number } | null;
  volume: Record<Range, { points: BarPoint[]; compact: BarPoint[]; maximum: number }>;
  connect: KeySnapshot["connect"];
}

export interface OverviewProps {
  snapshot: OverviewSnapshot | null;
}

export const formatNumber = (count: number) => count.toLocaleString("en-US");

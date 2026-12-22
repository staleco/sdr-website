import type { InventoryRow } from "../keys/model";

export const series = [
  { label: "CLI", name: "SDR CLI", tone: "mint" },
  { label: "MCP", name: "Remote MCP", tone: "pink" },
  { label: "HTTP", name: "HTTP API", tone: "gold" },
] as const;
export const ranges = ["24H", "7D", "30D"] as const;
export type Range = (typeof ranges)[number];
export type Surface = (typeof series)[number]["label"];
type Breakdown = Record<Surface, number>;

export interface UsageRow extends Omit<InventoryRow, "created"> {
  requests: number;
  tone: (typeof series)[number]["tone"] | "neutral";
}

export interface UsageWindow {
  successRate: number | null;
  latency: { median: number; p95: number } | null;
  rateLimited: number;
  authErrors: number;
  points: { label: string; values: Breakdown }[];
  maximum: number;
  rows: UsageRow[];
}

// Presentation inputs only. A quiet reporting window doesn't establish account history.
export interface UsageSnapshot {
  quota: { used: number; limit: number; reset: string; surfaces: Breakdown };
  firstKey: boolean;
  windows: Record<Range, UsageWindow>;
}

export function summarize({ points }: UsageWindow) {
  const surfaces = { CLI: 0, MCP: 0, HTTP: 0 };
  let peak = 0;
  for (const { values } of points) {
    for (const { label } of series) surfaces[label] += values[label];
    peak = Math.max(peak, values.CLI + values.MCP + values.HTTP);
  }
  return { surfaces, peak, count: surfaces.CLI + surfaces.MCP + surfaces.HTTP };
}

export type Report = UsageWindow & ReturnType<typeof summarize>;

export interface WindowProps {
  range: Range;
  data: Report | null;
}

export const formatNumber = (count: number) => count.toLocaleString("en-US");

export function percentage(count: number, sum: number) {
  return sum > 0 ? Math.round((count / sum) * 100) : 0;
}

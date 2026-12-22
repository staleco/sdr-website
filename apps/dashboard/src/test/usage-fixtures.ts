import type { UsageSnapshot, UsageWindow } from "../usage/model";
import { inventory } from "./key-fixtures";
import { active, empty } from "./overview-fixtures";

const daily = [
  260, 330, 375, 445, 275, 345, 490, 560, 600, 670, 440, 510, 220, 290, 430, 500, 570, 640, 510,
  580, 720, 790, 530, 600, 460, 530, 620, 690, 420, 420,
];
const hourly = [
  18, 20, 22, 20, 18, 14, 10, 9, 7, 5, 4, 9, 15, 19, 22, 24, 29, 30, 39, 42, 45, 48, 51, 48,
];
const tones = ["mint", "pink", "gold", "neutral"] as const;

function points(counts: number[], hours: boolean) {
  return counts.map((count, i) => {
    const day = i < 10 ? `Nov ${21 + i}` : `Dec ${String(i - 9).padStart(2, "0")}`;
    const label = hours ? `${String((i + 18) % 24).padStart(2, "0")}:00` : i === 29 ? "Today" : day;
    const CLI = Math.round(count * 0.54);
    const MCP = Math.round(count * 0.38);
    return { label, values: { CLI, MCP, HTTP: count - CLI - MCP } };
  });
}

function report(buckets: UsageWindow["points"], requests: number[], errors: number): UsageWindow {
  const short = buckets.length === 24;
  const count = requests.reduce((a, b) => a + b, 0);
  return {
    points: buckets,
    maximum: short ? 60 : 1000,
    latency: short ? { median: 3, p95: 12 } : active.latency,
    rateLimited: errors,
    authErrors: 0,
    successRate: Number((100 - (errors / count) * 100).toFixed(2)),
    rows: inventory.rows.slice(0, requests.length).map((row, index) => ({
      ...row,
      tone: tones[index] ?? "neutral",
      requests: requests[index] ?? 0,
    })),
  };
}

const days = points(daily, false);
export const usage: UsageSnapshot = {
  quota: { ...active.quota, reset: "in 6h 14m · 00:00 UTC", surfaces: active.surfaces },
  firstKey: false,
  windows: {
    "30D": report(days, [8910, 4742, 1168, 0], 3),
    "7D": report(days.slice(-7), [2200, 1200, 340], 1),
    "24H": report(points(hourly, true), [360, 208], 0),
  },
};

function quiet({ points, maximum }: UsageWindow): UsageWindow {
  return {
    points: points.map(({ label }) => ({ label, values: empty.surfaces })),
    maximum,
    rows: [],
    latency: null,
    successRate: null,
    rateLimited: 0,
    authErrors: 0,
  };
}

export const dayZero: UsageSnapshot = {
  quota: { ...empty.quota, surfaces: empty.surfaces },
  firstKey: true,
  windows: {
    "30D": quiet(usage.windows["30D"]),
    "7D": quiet(usage.windows["7D"]),
    "24H": quiet(usage.windows["24H"]),
  },
};

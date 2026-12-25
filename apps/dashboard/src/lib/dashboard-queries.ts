import type { UsageWindowParam } from "@staleco/sdr-api-client";
import { queryOptions } from "@tanstack/react-query";
import type { Range } from "../usage/model";
import { apiClient } from "./api";
import { apiKeyKeys, usageKeys } from "./query-keys";

export function rangeToWindow(range: Range): UsageWindowParam {
  if (range === "24H") return "24h";
  if (range === "7D") return "7d";
  return "30d";
}

export function keysQuery(sessionId: string) {
  return queryOptions({
    queryKey: apiKeyKeys.list(sessionId),
    queryFn: ({ signal }) => apiClient.getKeys(signal),
    staleTime: 30_000,
    retry: false,
  });
}

export function usageQuery(sessionId: string, range: Range) {
  const window = rangeToWindow(range);
  return queryOptions({
    queryKey: usageKeys.summary(sessionId, window),
    queryFn: ({ signal }) => apiClient.getUsage(window, signal),
    staleTime: 30_000,
    retry: false,
  });
}

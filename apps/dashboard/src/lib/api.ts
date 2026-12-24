import { createApiClient } from "@staleco/sdr-api-client";

export const apiClient = createApiClient({
  fetchImpl: (input, init) =>
    fetch(input, {
      ...init,
      cache: "no-store",
      signal: init?.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000),
    }),
});

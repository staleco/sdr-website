import { isCreateApiKeyRequest } from "@staleco/sdr-api-client/dashboard";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CreateKey } from "../keys/CreateKey";
import type { KeyDraft } from "../keys/model";
import { apiClient } from "../lib/api";
import { toCreatedKey, toKeySnapshot } from "../lib/dashboard-adapters";
import { keysQuery } from "../lib/dashboard-queries";
import { apiKeyKeys, usageKeys } from "../lib/query-keys";

export const Route = createFileRoute("/keys_/new")({
  component: CreateKeyRoute,
});

function CreateKeyRoute() {
  const { session } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const keys = useQuery(keysQuery(session.sessionId));
  const snapshot = keys.data ? toKeySnapshot(keys.data) : null;

  async function handleMint(draft: KeyDraft, signal: AbortSignal) {
    if (!isCreateApiKeyRequest(draft)) {
      throw new Error("Invalid key configuration");
    }
    const created = await apiClient.createKey(draft, signal);
    // Refresh inventory and usage in the background so the one-time secret renders immediately.
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: apiKeyKeys.all() }),
      queryClient.invalidateQueries({ queryKey: usageKeys.all() }),
    ]);
    return toCreatedKey(created);
  }

  return <CreateKey snapshot={snapshot} onMint={handleMint} />;
}

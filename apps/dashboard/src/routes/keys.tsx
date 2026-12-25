import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { KeyInventory } from "../keys/KeyInventory";
import { apiClient } from "../lib/api";
import { toKeySnapshot } from "../lib/dashboard-adapters";
import { keysQuery } from "../lib/dashboard-queries";
import { apiKeyKeys, usageKeys } from "../lib/query-keys";

export const Route = createFileRoute("/keys")({
  component: KeysRoute,
});

function KeysRoute() {
  const { session } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const keys = useQuery(keysQuery(session.sessionId));
  const revoke = useMutation({
    mutationFn: (id: string) => apiClient.revokeKey(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: apiKeyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: usageKeys.all() }),
      ]);
    },
  });

  const snapshot = keys.data ? toKeySnapshot(keys.data) : null;
  return (
    <KeyInventory
      snapshot={snapshot}
      onRevoke={async (id) => {
        await revoke.mutateAsync(id);
      }}
    />
  );
}

import { Button, Card } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { apiClient } from "../lib/api";
import { bffKeys } from "../lib/query-keys";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: DashboardOverviewPage,
});

function DashboardOverviewPage() {
  const healthQuery = useQuery({
    queryKey: bffKeys.health(),
    queryFn: () => apiClient.getHealth(),
  });

  return (
    <Card>
      <h1 className={styles.heading}>Dashboard Overview</h1>
      <p className={styles.muted}>
        Manage your SDR API keys, scopes, usage telemetry, and account settings from this portal.
      </p>
      <div className={styles.statusRow}>
        <span className={styles.muted}>
          BFF status:{" "}
          {healthQuery.isPending
            ? "checking..."
            : healthQuery.isError
              ? "unavailable"
              : healthQuery.data.status}
        </span>
        <Button variant="secondary" onClick={() => healthQuery.refetch()}>
          Refresh
        </Button>
      </div>
    </Card>
  );
}

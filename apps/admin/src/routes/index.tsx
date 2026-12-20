import { Button, Card } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: AdminOperationsPage,
});

function AdminOperationsPage() {
  const healthQuery = useQuery({
    queryKey: adminBffKeys.health(),
    queryFn: () => adminApiClient.getHealth(),
  });

  return (
    <Card>
      <h1 className={styles.heading}>SDR Internal Operations</h1>
      <p className={styles.muted}>
        Isolated admin workspace for waitlist approvals, account status transitions, and quota
        management behind Cloudflare Access and server-side Clerk admin checks.
      </p>
      <div className={styles.statusRow}>
        <span className={styles.muted}>
          Admin BFF status:{" "}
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

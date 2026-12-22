import { Button, Card } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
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
      <h1 className={styles.heading}>Operations</h1>
      <p className={styles.muted}>
        Manage public signups, send invitations to join the waitlist and remove addresses.
      </p>
      <Link to="/waitlist">Manage waitlist →</Link>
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

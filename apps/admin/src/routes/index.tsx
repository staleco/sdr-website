import { Button, Card, SplitTileAction, isometricSealUrl } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: AdminOperationsPage,
});

function AdminOperationsPage() {
  return (
    <div className={styles.operations}>
      <div className={styles.heading}>
        <span className={styles.eyebrow}>Admin &nbsp;/&nbsp; 01</span>
        <h1 className={styles.title}>Operations</h1>
      </div>
      <Card className={styles.workspace}>
        <div className={styles.intro}>
          <h2 className={styles.cardTitle}>Waitlist</h2>
          <p className={styles.description}>
            Review signups, invite people to the waitlist and remove addresses.
          </p>
          <SplitTileAction
            className={styles.action}
            treatment="split"
            label="Manage waitlist"
            renderLink={(props) => <Link to="/waitlist" {...props} />}
          />
        </div>
        <div className={styles.seal}>
          <img src={isometricSealUrl} width={124} height={124} alt="" />
        </div>
      </Card>
      <Card className={styles.workspace}>
        <div className={styles.intro}>
          <h2 className={styles.cardTitle}>Accounts</h2>
          <p className={styles.description}>
            Search SDR accounts and update status between waitlisted, active, inactive and
            suspended.
          </p>
          <SplitTileAction
            className={styles.action}
            treatment="split"
            label="Manage accounts"
            renderLink={(props) => <Link to="/accounts" {...props} />}
          />
        </div>
      </Card>
      <ServiceHealth />
    </div>
  );
}

function ServiceHealth() {
  const health = useQuery({
    queryKey: adminBffKeys.health(),
    queryFn: () => adminApiClient.getHealth(),
  });
  const available =
    health.isSuccess && health.data?.service === "sdr-admin-bff" && health.data.status === "ok";
  const status = health.isFetching ? "Checking…" : available ? "Available" : "Unavailable";
  return (
    <Card className={styles.service}>
      <div className={styles.heading}>
        <h2 className={styles.serviceTitle}>Admin API</h2>
        <p className={styles.scope}>Checks the Admin service only.</p>
      </div>
      <div className={styles.statusRow}>
        <output
          className={styles.status}
          aria-label="Admin API status"
          data-available={health.isFetching ? undefined : available}
        >
          {status}
        </output>
        <Button
          variant="outline"
          className={styles.button}
          disabled={health.isFetching}
          onClick={() => health.refetch()}
        >
          {health.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>
    </Card>
  );
}

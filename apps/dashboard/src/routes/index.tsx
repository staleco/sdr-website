import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toOverviewSnapshot } from "../lib/dashboard-adapters";
import { keysQuery, usageQuery } from "../lib/dashboard-queries";
import { Overview } from "../overview/Overview";
import type { Range } from "../usage/model";

export const Route = createFileRoute("/")({
  component: OverviewRoute,
});

function OverviewRoute() {
  const { session, workspace } = Route.useRouteContext();
  const [range, setRange] = useState<Range>("30D");
  const keys = useQuery(keysQuery(session.sessionId));
  const usage = useQuery(usageQuery(session.sessionId, range));
  const workspaceLabel =
    workspace?.status === "active"
      ? `Personal workspace · ${workspace.tier} tier`
      : "Personal workspace";
  const snapshot =
    keys.data && usage.data ? toOverviewSnapshot(keys.data, usage.data, workspaceLabel) : null;

  return <Overview snapshot={snapshot} range={range} onRangeChange={setRange} />;
}

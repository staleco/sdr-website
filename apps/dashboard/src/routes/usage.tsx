import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toUsageSnapshot } from "../lib/dashboard-adapters";
import { usageQuery } from "../lib/dashboard-queries";
import { Usage } from "../usage/Usage";
import type { Range } from "../usage/model";

export const Route = createFileRoute("/usage")({
  component: UsageRoute,
});

function UsageRoute() {
  const { session } = Route.useRouteContext();
  const [range, setRange] = useState<Range>("30D");
  const usage = useQuery(usageQuery(session.sessionId, range));
  const snapshot = usage.data ? toUsageSnapshot(usage.data) : null;

  return <Usage snapshot={snapshot} range={range} onRangeChange={setRange} />;
}

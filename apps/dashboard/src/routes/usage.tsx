import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toUsageSnapshot } from "../lib/dashboard-adapters";
import { keysQuery, usageQuery } from "../lib/dashboard-queries";
import { Usage } from "../usage/Usage";
import type { Range } from "../usage/model";

export const Route = createFileRoute("/usage")({
  component: UsageRoute,
});

function UsageRoute() {
  const { session } = Route.useRouteContext();
  const [range, setRange] = useState<Range>("30D");
  const keys = useQuery(keysQuery(session.sessionId));
  const usage = useQuery({
    ...usageQuery(session.sessionId, range),
    placeholderData: keepPreviousData,
  });
  const firstKey = keys.data ? keys.data.keys.length === 0 : false;
  const snapshot = usage.data
    ? toUsageSnapshot(usage.data, { firstKey, displayRange: range })
    : null;

  return <Usage snapshot={snapshot} range={range} onRangeChange={setRange} />;
}

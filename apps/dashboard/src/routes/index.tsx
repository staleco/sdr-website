import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toOverviewSnapshot, toWorkspace } from "../lib/dashboard-adapters";
import { keysQuery, usageQuery } from "../lib/dashboard-queries";
import { sessionQuery } from "../lib/session";
import { Overview } from "../overview/Overview";
import type { Range } from "../usage/model";

export const Route = createFileRoute("/")({
  component: OverviewRoute,
});

function OverviewRoute() {
  const { session, workspace } = Route.useRouteContext();
  const [range, setRange] = useState<Range>("30D");
  const identity = useQuery(sessionQuery(session));
  const keys = useQuery(keysQuery(session.sessionId));
  const baselineUsage = useQuery(usageQuery(session.sessionId, "30D"));
  const selectedUsage = useQuery({
    ...usageQuery(session.sessionId, range),
    enabled: range !== "30D",
    placeholderData: keepPreviousData,
  });
  const resolvedWorkspace = workspace ?? toWorkspace(identity.data?.account);
  const workspaceLabel =
    resolvedWorkspace?.status === "active"
      ? `Personal workspace · ${resolvedWorkspace.tier} tier`
      : "Personal workspace";
  const volumeUsage =
    range === "30D" ? baselineUsage.data : (selectedUsage.data ?? baselineUsage.data);
  const snapshot =
    keys.data && baselineUsage.data
      ? toOverviewSnapshot(keys.data, baselineUsage.data, {
          workspaceLabel,
          selectedUsage: volumeUsage,
          displayRange: range,
        })
      : null;

  return <Overview snapshot={snapshot} range={range} onRangeChange={setRange} />;
}

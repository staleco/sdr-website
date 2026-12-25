import { useUser } from "@clerk/clerk-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toWorkspace } from "../lib/dashboard-adapters";
import { sessionQuery } from "../lib/session";
import { Settings } from "../settings/Settings";

export const Route = createFileRoute("/settings")({ component: SettingsRoute });

function SettingsRoute() {
  const { session, workspace } = Route.useRouteContext();
  const { user } = useUser();
  const identity = useQuery(sessionQuery(session));
  const resolvedWorkspace = workspace ?? toWorkspace(identity.data?.account);
  if (!user || user.id !== session.userId) return null;
  return (
    <Settings
      user={user}
      sessionId={session.sessionId}
      workspace={resolvedWorkspace?.status === "active" ? resolvedWorkspace : undefined}
    />
  );
}

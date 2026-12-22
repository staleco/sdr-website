import { useUser } from "@clerk/clerk-react";
import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "../settings/Settings";

export const Route = createFileRoute("/settings")({ component: SettingsRoute });

function SettingsRoute() {
  const { session, workspace } = Route.useRouteContext();
  const { user } = useUser();
  if (!user || user.id !== session.userId) return null;
  return (
    <Settings
      user={user}
      sessionId={session.sessionId}
      workspace={workspace?.status === "active" ? workspace : undefined}
    />
  );
}

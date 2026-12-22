import { useAuth, useUser } from "@clerk/clerk-react";
import { LinkButton, useTheme } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AccountsShell } from "../components/AccountsShell";
import { StatusPanel } from "../components/StatusPanel";
import { authPageUrl } from "../lib/redirect";
import { Manage } from "../manage/Manage";
import { parseSearch, settingsUrl } from "../manage/account";

export const Route = createFileRoute("/manage")({
  validateSearch: parseSearch,
  component: ManageRoute,
});

function ManageRoute() {
  const auth = useAuth();
  const { user } = useUser();
  const { view, theme, linked } = Route.useSearch();
  const { setPreference } = useTheme();
  useEffect(() => {
    if (theme) setPreference(theme);
  }, [theme, setPreference]);
  if (!auth.isLoaded || (auth.isSignedIn && user?.id !== auth.userId)) {
    return (
      <AccountsShell>
        <output>Loading account…</output>
      </AccountsShell>
    );
  }
  if (!auth.isSignedIn || !user) {
    return (
      <AccountsShell>
        <StatusPanel title="Sign in to manage your account">
          <LinkButton href={authPageUrl("/sign-in", settingsUrl())}>Sign in</LinkButton>
        </StatusPanel>
      </AccountsShell>
    );
  }
  return (
    <Manage
      key={`${auth.sessionId}:${user.id}:${view}`}
      user={user}
      currentId={auth.sessionId}
      initial={view}
      linked={linked}
    />
  );
}

import { SignedIn, SignedOut, UserButton } from "@clerk/clerk-react";
import { LinkButton } from "@staleco/sdr-components";
import { Outlet, createRootRoute, useLocation } from "@tanstack/react-router";
import { AccountsShell } from "../components/AccountsShell";
import { StatusPanel } from "../components/StatusPanel";
import { resolveDashboardUrl, resolveSafeRedirectUrl } from "../lib/redirect";

export const Route = createRootRoute({
  // TanStack merges validated fields over raw search, so explicitly clear non-string values.
  validateSearch: (search): { redirect_url?: string } => ({
    redirect_url:
      typeof search.redirect_url === "string"
        ? resolveSafeRedirectUrl(search.redirect_url)
        : undefined,
  }),
  component: AccountsRootLayout,
});

function AccountsRootLayout() {
  const { redirect_url } = Route.useSearch();
  const managing = useLocation({
    select: (location) => location.pathname.replace(/\/$/, "") === "/manage",
  });
  if (managing) return <Outlet />;

  return (
    <AccountsShell
      accountMenu={
        <SignedIn>
          <a href={resolveDashboardUrl()}>Dashboard</a>
          <UserButton />
        </SignedIn>
      }
    >
      <SignedOut>
        <Outlet />
      </SignedOut>
      <SignedIn>
        <StatusPanel title="You’re signed in">
          <LinkButton href={redirect_url ?? resolveDashboardUrl()}>Continue to SDR</LinkButton>
        </StatusPanel>
      </SignedIn>
    </AccountsShell>
  );
}

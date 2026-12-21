import { SignedIn, SignedOut, UserButton } from "@clerk/clerk-react";
import { BrandMark, Card, LinkButton } from "@staleco/sdr-components";
import { Link, Outlet, createRootRoute } from "@tanstack/react-router";
import { resolveDashboardUrl, resolveSafeRedirectUrl } from "../lib/redirect";
import styles from "./index.module.css";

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

function AccountsHeader() {
  const { redirect_url } = Route.useSearch();
  const search = { redirect_url };

  return (
    <header className={styles.header}>
      <Link to="/" search={search} className={styles.brand}>
        <BrandMark tag="Accounts" />
      </Link>
      <nav className={styles.nav} aria-label="Primary">
        <SignedOut>
          <Link to="/sign-in" search={search} className={styles.link}>
            Sign In
          </Link>
          <Link to="/sign-up" search={search} className={styles.link}>
            Sign Up
          </Link>
        </SignedOut>
        <a href={resolveDashboardUrl()} className={styles.link}>
          Dashboard
        </a>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </nav>
    </header>
  );
}

function AccountsRootLayout() {
  const { redirect_url } = Route.useSearch();

  return (
    <div className={styles.shell}>
      <AccountsHeader />
      <main className={styles.main}>
        <SignedOut>
          <Outlet />
        </SignedOut>
        <SignedIn>
          <Card>
            <h1 className={styles.heading}>You’re signed in</h1>
            <LinkButton href={redirect_url ?? resolveDashboardUrl()}>Continue to SDR</LinkButton>
          </Card>
        </SignedIn>
      </main>
    </div>
  );
}

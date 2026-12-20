import { Card } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { resolveSafeRedirectUrl } from "../lib/redirect";
import styles from "./index.module.css";

export interface AuthSearchParams {
  redirect_url?: string;
}

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): AuthSearchParams => ({
    redirect_url: typeof search.redirect_url === "string" ? search.redirect_url : undefined,
  }),
  component: SignInPage,
});

function SignInPage() {
  const { redirect_url } = Route.useSearch();
  const targetUrl = resolveSafeRedirectUrl(redirect_url);

  return (
    <Card>
      <h1 className={styles.heading}>Sign In</h1>
      <p className={styles.muted}>
        Configure <code>VITE_CLERK_PUBLISHABLE_KEY</code> to mount Clerk Sign-In here in Phase 3.
        Post-auth redirects are validated against allowlisted SDR origins (default target:{" "}
        <code>{targetUrl}</code>).
      </p>
    </Card>
  );
}

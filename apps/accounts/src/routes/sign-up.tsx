import { Card } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { resolveSafeRedirectUrl } from "../lib/redirect";
import styles from "./index.module.css";

export interface SignUpSearchParams {
  redirect_url?: string;
}

export const Route = createFileRoute("/sign-up")({
  validateSearch: (search: Record<string, unknown>): SignUpSearchParams => ({
    redirect_url: typeof search.redirect_url === "string" ? search.redirect_url : undefined,
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const { redirect_url } = Route.useSearch();
  const targetUrl = resolveSafeRedirectUrl(redirect_url);

  return (
    <Card>
      <h1 className={styles.heading}>Create Account</h1>
      <p className={styles.muted}>
        Configure <code>VITE_CLERK_PUBLISHABLE_KEY</code> to mount Clerk Sign-Up here in Phase 3.
        New accounts continue to <code>{targetUrl}</code> after verification.
      </p>
    </Card>
  );
}

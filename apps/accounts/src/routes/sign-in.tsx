import { Card } from "@staleco/sdr-design-system";
import { createFileRoute } from "@tanstack/react-router";
import styles from "./index.module.css";

export const Route = createFileRoute("/sign-in")({
  component: SignInPage,
});

function SignInPage() {
  return (
    <Card>
      <h1 className={styles.heading}>Sign In</h1>
      <p className={styles.muted}>
        Configure <code>VITE_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> to
        enable Clerk authentication in Phase 3.
      </p>
    </Card>
  );
}

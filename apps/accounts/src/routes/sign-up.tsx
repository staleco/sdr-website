import { SignUp } from "@clerk/clerk-react";
import { createFileRoute } from "@tanstack/react-router";
import { authPageUrl, resolveDashboardUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
});

function SignUpPage() {
  const { redirect_url } = Route.useSearch();
  const target = redirect_url ?? resolveDashboardUrl();

  return (
    <div className={styles.authForm}>
      <SignUp
        routing="hash"
        signInUrl={authPageUrl("/sign-in", redirect_url)}
        forceRedirectUrl={target}
        signInForceRedirectUrl={target}
      />
    </div>
  );
}

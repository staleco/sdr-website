import { SignIn } from "@clerk/clerk-react";
import { createFileRoute } from "@tanstack/react-router";
import { authPageUrl, resolveDashboardUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createFileRoute("/sign-in")({
  component: SignInPage,
});

function SignInPage() {
  const { redirect_url } = Route.useSearch();
  const target = redirect_url ?? resolveDashboardUrl();

  return (
    <div className={styles.authForm}>
      <SignIn
        routing="hash"
        signUpUrl={authPageUrl("/sign-up", redirect_url)}
        forceRedirectUrl={target}
        signUpForceRedirectUrl={target}
      />
    </div>
  );
}

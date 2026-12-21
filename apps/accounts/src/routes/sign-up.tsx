import { SignUp } from "@clerk/clerk-react";
import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "../components/AccountLayout";
import { authPageUrl, resolveDashboardUrl } from "../lib/redirect";

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
});

function SignUpPage() {
  const { redirect_url } = Route.useSearch();
  const target = redirect_url ?? resolveDashboardUrl();

  return (
    <AccountLayout page="signUp">
      <SignUp
        routing="hash"
        signInUrl={authPageUrl("/sign-in", redirect_url)}
        forceRedirectUrl={target}
        signInForceRedirectUrl={target}
      />
    </AccountLayout>
  );
}

import { SignIn } from "@clerk/clerk-react";
import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "../components/AccountLayout";
import { authPageUrl, resolveDashboardUrl } from "../lib/redirect";

export const Route = createFileRoute("/sign-in")({
  component: SignInPage,
});

function SignInPage() {
  const { redirect_url } = Route.useSearch();
  const target = redirect_url ?? resolveDashboardUrl();

  return (
    <AccountLayout page="signIn">
      <SignIn
        routing="hash"
        signUpUrl={authPageUrl("/sign-up", redirect_url)}
        forceRedirectUrl={target}
        signUpForceRedirectUrl={target}
      />
    </AccountLayout>
  );
}

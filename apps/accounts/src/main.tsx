import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AccountsShell } from "./components/AccountsShell";
import { StatusPanel } from "./components/StatusPanel";
import { appearance, localization } from "./lib/clerk-appearance";
import { allowedRedirectOrigins, resolveDashboardUrl } from "./lib/redirect";
import { routeTree } from "./routeTree.gen";

const router = createRouter({
  routeTree,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
const dashboardUrl = resolveDashboardUrl();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root mount element");
}

createRoot(rootElement).render(
  <StrictMode>
    {publishableKey && dashboardUrl ? (
      <ClerkProvider
        publishableKey={publishableKey}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/"
        allowedRedirectOrigins={allowedRedirectOrigins()}
        signInFallbackRedirectUrl={dashboardUrl}
        signUpFallbackRedirectUrl={dashboardUrl}
        appearance={appearance}
        localization={localization}
      >
        <ClerkLoading>
          <AccountsShell>
            <StatusPanel title="SDR Accounts">
              <output>Loading SDR Accounts…</output>
            </StatusPanel>
          </AccountsShell>
        </ClerkLoading>
        <ClerkFailed>
          <AccountsShell>
            <StatusPanel title="Sign-in could not load" error>
              <a href={window.location.href}>Try again</a>
            </StatusPanel>
          </AccountsShell>
        </ClerkFailed>
        <ClerkLoaded>
          <RouterProvider router={router} />
        </ClerkLoaded>
      </ClerkProvider>
    ) : (
      <AccountsShell>
        <StatusPanel title="Sign-in is unavailable" error>
          {import.meta.env.DEV && (
            <p>Set VITE_CLERK_PUBLISHABLE_KEY in the root .env.local file.</p>
          )}
        </StatusPanel>
      </AccountsShell>
    )}
  </StrictMode>,
);

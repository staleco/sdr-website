import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { allowedRedirectOrigins, resolveDashboardUrl } from "./lib/redirect";
import { routeTree } from "./routeTree.gen";
import styles from "./routes/index.module.css";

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
    {publishableKey ? (
      <ClerkProvider
        publishableKey={publishableKey}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/"
        allowedRedirectOrigins={allowedRedirectOrigins()}
        signInFallbackRedirectUrl={dashboardUrl}
        signUpFallbackRedirectUrl={dashboardUrl}
        appearance={{
          variables: {
            fontFamily: "var(--sdr-font-sans)",
            colorPrimary: "var(--sdr-color-accent)",
            colorPrimaryForeground: "var(--sdr-color-accent-contrast)",
            colorBackground: "var(--sdr-color-surface)",
            colorForeground: "var(--sdr-color-text)",
            colorNeutral: "var(--sdr-color-text)",
            colorMutedForeground: "var(--sdr-color-text-secondary)",
            colorInput: "var(--sdr-color-bg)",
            colorInputForeground: "var(--sdr-color-text)",
            borderRadius: "var(--sdr-radius-md)",
          },
        }}
      >
        <ClerkLoading>
          <main className={styles.main}>
            <output>Loading SDR Accounts…</output>
          </main>
        </ClerkLoading>
        <ClerkFailed>
          <main className={styles.main}>
            <p role="alert">
              Sign-in could not load. <a href={window.location.href}>Try again</a>
            </p>
          </main>
        </ClerkFailed>
        <ClerkLoaded>
          <RouterProvider router={router} />
        </ClerkLoaded>
      </ClerkProvider>
    ) : (
      <main className={styles.main}>
        <h1 className={styles.heading}>Sign-in is unavailable</h1>
        {import.meta.env.DEV && <p>Set VITE_CLERK_PUBLISHABLE_KEY in the root .env.local file.</p>}
      </main>
    )}
  </StrictMode>,
);

import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { applyTheme, readInitialTheme } from "@staleco/sdr-style";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DashboardApp } from "./DashboardApp";
import { SessionNotice } from "./components/SessionNotice";
import { buildAccountsSignInUrl, resolveAccountsUrl } from "./lib/accounts-url";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
applyTheme(readInitialTheme());
const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root mount element");

createRoot(rootElement).render(
  <StrictMode>
    {publishableKey && resolveAccountsUrl() ? (
      <ClerkProvider publishableKey={publishableKey} signInUrl={buildAccountsSignInUrl()}>
        <ClerkFailed>
          <SessionNotice error>
            Sign-in could not load. Refresh the page to try again.
          </SessionNotice>
        </ClerkFailed>
        <ClerkLoading>
          <SessionNotice>Loading sign-in…</SessionNotice>
        </ClerkLoading>
        <ClerkLoaded>
          <DashboardApp />
        </ClerkLoaded>
      </ClerkProvider>
    ) : (
      <SessionNotice error>Dashboard sign-in is not configured.</SessionNotice>
    )}
  </StrictMode>,
);

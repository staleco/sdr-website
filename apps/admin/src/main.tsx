import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { applyTheme, readInitialTheme } from "@staleco/sdr-style";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminApp } from "./AdminApp";
import { buildAdminSignInUrl, resolveAccountsUrl } from "./lib/accounts-url";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root mount element");
applyTheme(readInitialTheme());

createRoot(rootElement).render(
  <StrictMode>
    {publishableKey && resolveAccountsUrl() ? (
      <ClerkProvider publishableKey={publishableKey} signInUrl={buildAdminSignInUrl()}>
        <ClerkLoading>
          <output>Loading sign-in…</output>
        </ClerkLoading>
        <ClerkFailed>
          <p role="alert">Sign-in could not load. Refresh to try again.</p>
        </ClerkFailed>
        <ClerkLoaded>
          <AdminApp />
        </ClerkLoaded>
      </ClerkProvider>
    ) : (
      <p role="alert">Admin sign-in is not configured.</p>
    )}
  </StrictMode>,
);

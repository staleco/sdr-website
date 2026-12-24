import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { applyTheme, readInitialTheme } from "@staleco/sdr-style";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminAccess } from "./AdminAccess";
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
          <AdminAccess state="loading" />
        </ClerkLoading>
        <ClerkFailed>
          <AdminAccess state="failed" />
        </ClerkFailed>
        <ClerkLoaded>
          <AdminApp />
        </ClerkLoaded>
      </ClerkProvider>
    ) : (
      <AdminAccess state="unconfigured" />
    )}
  </StrictMode>,
);

import "@staleco/sdr-style/tokens.css";
import "@staleco/sdr-style/base.css";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { InitialWaitlistLink, captureWaitlistLink } from "./lib/use-waitlist-link";
import { routeTree } from "./routeTree.gen";

const initialLink = captureWaitlistLink();
const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root mount element");
}

createRoot(rootElement).render(
  <StrictMode>
    <InitialWaitlistLink.Provider value={initialLink}>
      <RouterProvider router={router} />
    </InitialWaitlistLink.Provider>
  </StrictMode>,
);

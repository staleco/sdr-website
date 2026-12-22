import { createRouter } from "@tanstack/react-router";
import { routeTree } from "../routeTree.gen";
import type { DashboardRouterContext } from "./session";

export function createDashboardRouter(context: DashboardRouterContext) {
  return createRouter({ routeTree, context });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createDashboardRouter>;
  }
}

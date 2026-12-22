import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { type ReactNode, useState } from "react";

export function TestRouter({ children, path = "/" }: { children: ReactNode; path?: string }) {
  const [router] = useState(() =>
    createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory({ initialEntries: [path] }),
    }),
  );
  return <RouterContextProvider router={router}>{children}</RouterContextProvider>;
}

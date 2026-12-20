import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingHomePage } from "./index";

function renderWithRouter() {
  const rootRoute = createRootRoute();
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: MarketingHomePage,
  });
  const capabilitiesRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/capabilities",
    component: () => null,
  });
  const accessRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/access",
    component: () => null,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, capabilitiesRoute, accessRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return render(<RouterProvider router={router} />);
}

describe("MarketingHomePage", () => {
  it("renders the SDR hero, three technical pillars, and accounts portal links", async () => {
    renderWithRouter();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /systems & data reference, built for real decisions\./i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole("heading", { level: 3, name: "Data Structures" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Algorithms" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Systems Architecture" }),
    ).toBeInTheDocument();

    const accountLink = screen.getByRole("link", { name: /get an sdr account/i });
    expect(accountLink).toHaveAttribute("href", "http://localhost:5174/sign-in");
  });
});

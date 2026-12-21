import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RootLayout } from "./__root";
import { MarketingHomePage } from "./index";

function renderMarketingShell() {
  const rootRoute = createRootRoute({ component: RootLayout });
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

function mockViewport(width: number) {
  const matchMedia = window.matchMedia;
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const limit = /max-width:\s*(\d+)px/.exec(query);
    const media = matchMedia(query);
    return limit ? { ...media, matches: width <= Number(limit[1]) } : media;
  });
}

describe("MarketingHomePage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders all redesigned Signal-A × Format bands and accounts sign-in link", async () => {
    renderMarketingShell();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /system design records for developers and ai agents who ask what works, what it costs, and why\./i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("img", {
        name: /studio illustration of a designer at a desk/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/through the decisions behind them/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "HOW SDR WORKS" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "When to Reconsider" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Why a Heap?" })).toBeInTheDocument();
    expect(screen.getByText("MEMORY · CONCURRENCY · I/O")).toBeInTheDocument();
    const index = screen.getByRole("region", { name: "SYSTEM DESIGN RECORD" });
    expect(within(index).getByRole("figure")).toHaveTextContent(
      /CONSTRAINTS.*EVIDENCE.*TRADE-OFFS/,
    );
    expect(within(index).queryByRole("button")).not.toBeInTheDocument();
    expect(within(index).getByRole("link", { name: "Explore Docs" })).toHaveAttribute(
      "href",
      "/capabilities",
    );

    const signInLinks = screen.getAllByRole("link", { name: /^SIGN IN$/i });
    expect(signInLinks[0]).toHaveAttribute("href", "http://localhost:5174/sign-in");
  });

  it("keeps the longer tablet headline and compact navigation at 768px", async () => {
    mockViewport(768);
    renderMarketingShell();
    expect(
      await screen.findByRole("heading", { level: 1, name: /for developers and ai agents/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DEVS" })).toHaveAttribute("href", "/#developers");
    expect(screen.getByText(/two audiences.*one record format/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /explore sdr capabilities/i })).toHaveAttribute(
      "href",
      "/capabilities",
    );
  });

  it("renders the mobile content at 390px", async () => {
    mockViewport(390);
    renderMarketingShell();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /system design records for developers & ai agents/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/through the decisions behind them/i)).toBeInTheDocument();
    expect(screen.getByText(/R — 1\s+·\s+FOR DEVELOPERS/i)).toBeInTheDocument();
    expect(screen.getByText("CLI · API · DESIGN REFERENCE")).toBeInTheDocument();
    expect(screen.getByText(/EXAMINE THE TRADE-OFFS. RECORD THE REASONING./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sdr · stale co\./i })).toBeInTheDocument();
    expect(screen.queryByText(/two audiences.*one record format/i)).not.toBeInTheDocument();
  });

  it("opens and closes the accessible mobile menu drawer", async () => {
    renderMarketingShell();

    const toggle = await screen.findByRole("button", { name: /menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    const drawer = screen.getByRole("dialog", { name: /mobile navigation/i });
    expect(within(drawer).getByRole("link", { name: /join waitlist/i })).toHaveAttribute(
      "href",
      "/#waitlist",
    );
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /mobile navigation/i })).not.toBeInTheDocument();
  });

  it("distinguishes invalid input from an unavailable signup without claiming success", async () => {
    renderMarketingShell();
    const emailInput = await screen.findByRole("textbox", { name: "Email address" });
    const submitButton = screen.getByRole("button", { name: "Join Waitlist" });

    fireEvent.change(emailInput, { target: { value: "invalid-email" } });
    fireEvent.click(submitButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/enter a valid email address/i);
    expect(emailInput).toBeInvalid();

    fireEvent.change(emailInput, { target: { value: "guest@example.com" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(submitButton);
    expect(emailInput).toBeValid();
    expect(screen.getByRole("alert")).toHaveTextContent(/hasn’t been saved/);
    expect(screen.queryByText(/you're on the waitlist/i)).not.toBeInTheDocument();
  });
});

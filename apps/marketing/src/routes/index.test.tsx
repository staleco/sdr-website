import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
        name: /sdr\s*is\s*a\s*system design\s*record\s*built\s*for\s*developers\s*and\s*ai agents\s*shipping\s*quality\s*code\./i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("img", {
        name: /studio illustration of a designer at a desk/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/easy access to systems programming/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "HOW SDR WORKS" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Structured Context (MCP)" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("SYSTEMS PROGRAMMING").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("MEMORY · CONCURRENCY · LOCKS")).toBeInTheDocument();

    const signInLinks = screen.getAllByRole("link", { name: /^SIGN IN$/i });
    expect(signInLinks[0]).toHaveAttribute("href", "http://localhost:5174/sign-in");
  });

  it("keeps the longer tablet headline and compact navigation at 768px", async () => {
    mockViewport(768);
    renderMarketingShell();
    expect(
      await screen.findByRole("heading", { level: 1, name: /built for developers/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DEVS" })).toHaveAttribute("href", "/#developers");
    expect(screen.getByText(/two audiences.*one record format/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /explore system design docs/i })).toHaveAttribute(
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
        name: /sdr is a system design record for developers & ai agents/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/easy access to systems programming/i)).toBeInTheDocument();
    expect(screen.getByText(/R — 1\s+·\s+FOR DEVELOPERS/i)).toBeInTheDocument();
    expect(screen.getByText("DATA STRUCTURES & ALGORITHMS")).toBeInTheDocument();
    expect(
      screen.getByText(
        /SDR — BRINGS THE DISCIPLINE OF ARCHITECTURE DECISION RECORDS LIVE INTO YOUR EDITOR/i,
      ),
    ).toBeInTheDocument();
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

  it("copies the CLI snippet and validates the waitlist form", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderMarketingShell();

    const copyButton = await screen.findByRole("button", {
      name: /copy sdr cli query command/i,
    });
    fireEvent.click(copyButton);
    await waitFor(() => {
      expect(copyButton).toHaveTextContent("OK");
    });
    expect(writeText).toHaveBeenCalledWith("sdr query lock-free-ring --mcp");

    const emailInput = screen.getByLabelText(/work email address/i);
    const submitButton = screen.getByRole("button", { name: /request access/i });

    fireEvent.change(emailInput, { target: { value: "invalid-email" } });
    fireEvent.click(submitButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/enter a valid email address/i);

    fireEvent.change(emailInput, { target: { value: "guest@example.com" } });
    fireEvent.click(submitButton);
    expect(screen.getByRole("status")).toHaveTextContent(/guest@example\.com/i);
  });
});

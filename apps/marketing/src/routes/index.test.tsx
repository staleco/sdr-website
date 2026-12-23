import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RootLayout } from "./__root";
import { MarketingHomePage } from "./index";

function renderMarketingShell(path = "/") {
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
    history: createMemoryHistory({ initialEntries: [path] }),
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
  const scrollIntoView = vi.fn();
  beforeAll(() => {
    // jsdom does not implement the browser's fragment scrolling API.
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    ScrollTrigger.disable();
  });

  afterEach(() => {
    scrollIntoView.mockClear();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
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
    expect(screen.getByRole("link", { name: "PRIVACY" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "TERMS" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "COOKIES" })).toHaveAttribute("href", "/cookies");
  });

  it("keeps signup available without rendering unconfigured sign-in links", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_ACCOUNTS_URL", undefined);
    renderMarketingShell();
    expect(await screen.findByRole("textbox", { name: "Email address" })).toBeEnabled();
    expect(screen.queryByText(/^SIGN IN$/i)).toBeNull();
    expect(screen.getByRole("link", { name: "PRIVACY" })).toHaveAttribute("href", "/privacy");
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

  it("marks only the current section when the entry URL includes campaign parameters", async () => {
    renderMarketingShell("/?ref=example#agents");
    const primary = within(await screen.findByRole("navigation", { name: "Primary" }));
    expect(primary.getByRole("link", { current: "page" })).toHaveAccessibleName("AGENTS");
    expect(
      within(screen.getByRole("navigation", { name: "Footer" })).getByRole("link", {
        name: "AGENTS",
      }),
    ).toHaveAttribute("href", "/#agents");
  });

  it("returns focus on modal cancellation and closes the drawer when navigating", async () => {
    mockViewport(390);
    renderMarketingShell();

    const toggle = await screen.findByRole("button", { name: /menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    const dialog = screen.getByRole("dialog", { hidden: true });
    Object.assign(dialog, {
      showModal: () => dialog.setAttribute("open", ""),
      close: () => dialog.removeAttribute("open"),
    });
    fireEvent.click(toggle);
    const drawer = screen.getByRole("dialog", { name: /mobile navigation/i });
    expect(drawer).not.toHaveTextContent(/waitlist open/i);
    expect(within(drawer).getByRole("link", { name: /join waitlist/i })).toHaveAttribute(
      "href",
      "/#waitlist",
    );
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const agents = within(drawer).getByRole("link", { name: /AGENTS/ });
    agents.focus();
    // The browser dispatches cancel on the modal when Escape is pressed.
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog", { name: /mobile navigation/i })).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    fireEvent.click(agents);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() =>
      expect(scrollIntoView.mock.contexts).toContain(document.getElementById("agents")),
    );
  });

  it("distinguishes invalid input from an unavailable signup without claiming success", async () => {
    vi.stubEnv("VITE_WAITLIST_INTAKE", undefined);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    renderMarketingShell();
    const emailInput = await screen.findByRole("textbox", { name: "Email address" });
    const submitButton = screen.getByRole("button", { name: "Join Waitlist" });
    expect(screen.getByRole("main")).not.toHaveTextContent(/waitlist open/i);

    fireEvent.change(emailInput, { target: { value: "invalid-email" } });
    fireEvent.click(submitButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/enter a valid email address/i);
    expect(emailInput).toBeInvalid();

    fireEvent.change(emailInput, { target: { value: "guest@example.com" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(submitButton);
    expect(emailInput).toBeValid();
    expect(screen.getByRole("alert")).toHaveTextContent(/signup is temporarily unavailable/i);
    expect(screen.queryByText(/check your inbox/i)).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});

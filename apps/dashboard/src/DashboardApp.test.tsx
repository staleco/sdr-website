// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { ApiKeySummary } from "@staleco/sdr-api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DashboardApp } from "./DashboardApp";
import { dashboardSignInUrl, resolveAccountsUrl } from "./lib/accounts-url";
import { createDashboardRouter } from "./lib/router";
import { requireSession } from "./lib/session";
import type { Workspace } from "./settings/workspace";

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true, sessionId: "session_a", userId: "user_a" },
  signOut: vi.fn(),
  sessions: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => clerk.auth,
  useUser: () => ({
    user: {
      id: clerk.auth.userId,
      fullName: "Test Developer",
      externalAccounts: [],
      getSessions: clerk.sessions,
    },
  }),
  useReverification: (fn: unknown) => fn,
  useClerk: () => ({ signOut: clerk.signOut }),
}));

const request = vi.fn<typeof fetch>();
const me = (userId: string) => Response.json({ data: { userId } });
const unavailable = () =>
  Response.json(
    { error: { code: "unavailable", message: "Account backend unavailable" } },
    { status: 503 },
  );

function routeUnavailable(userId = "user_a") {
  return async (input: RequestInfo | URL) =>
    String(input) === "/api/me" ? me(userId) : unavailable();
}

beforeEach(() => {
  clerk.auth = { isLoaded: true, isSignedIn: true, sessionId: "session_a", userId: "user_a" };
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.example.com");
});

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-preference");
  localStorage.clear();
});

it("rejects missing and unsafe production sign-in destinations", () => {
  vi.stubEnv("DEV", false);
  expect(resolveAccountsUrl("")).toBeUndefined();
  expect(resolveAccountsUrl("javascript:alert(1)")).toBeUndefined();
  expect(resolveAccountsUrl("https://example@accounts.example.com")).toBeUndefined();
  expect(resolveAccountsUrl("http://accounts.example.com")).toBeUndefined();
});

function withWorkspace(workspace: Workspace, pathname = "/settings") {
  history.replaceState(null, "", pathname);
  request.mockImplementation(async () => me("user_a"));
  const queryClient = new QueryClient();
  const router = createDashboardRouter({ queryClient, session: clerk.auth, workspace });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function wideScreen() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

it.each(["waitlisted", "inactive", "suspended"] as const)(
  "replaces protected content for %s access",
  async (status) => {
    wideScreen();
    withWorkspace({ status });
    expect(await screen.findByRole("img", { name: status })).toBeVisible();
    expect(screen.getByRole("complementary")).toHaveAttribute("data-wide", "false");
    for (const name of ["Settings", "Usage", "API Keys"]) {
      expect(screen.getByRole("link", { name })).not.toHaveAttribute("href");
    }
    expect(screen.queryByText("Edit Profile")).toBeNull();
    expect(clerk.sessions).not.toHaveBeenCalled();
  },
);

it("shows verified identity without assuming workspace access and synchronizes appearance", async () => {
  history.replaceState(null, "", "/settings");
  request.mockImplementation(async () => me("user_a"));
  clerk.sessions.mockRejectedValueOnce(new Error("private")).mockResolvedValueOnce([]);
  render(<DashboardApp />);
  expect(await screen.findByText("Workspace status and limits are unavailable.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Delete Account" })).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent("Sessions are unavailable");
  fireEvent.click(screen.getByText("Try again"));
  expect(await screen.findByText("No active sessions reported.")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Paper" }));
  expect(screen.getByRole("link", { name: "Edit Profile" })).toHaveAttribute(
    "href",
    "https://accounts.example.com/manage?view=profile&theme=light",
  );
  fireEvent.click(screen.getByRole("button", { name: "Switch to Obsidian" }));
  expect(screen.getByRole("radio", { name: "Obsidian" })).toBeChecked();
  expect(request).toHaveBeenCalledTimes(1);
});

it("confirms a remote session before revoking and refreshes only the device list", async () => {
  const revoke = vi.fn().mockResolvedValue(undefined);
  const device = { status: "active", lastActiveAt: new Date(0), revoke };
  const current = { ...device, id: "session_a", latestActivity: { browserName: "Current" } };
  const other = { ...device, id: "other", latestActivity: { browserName: "Other" } };
  clerk.sessions
    .mockResolvedValueOnce([current, other, { ...device, id: "expired", status: "ended" }])
    .mockResolvedValueOnce([current]);
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  withWorkspace({ status: "active", tier: "Free", dailyQuota: 1000, maxKeys: 5, expiryDays: 30 });
  const trigger = await screen.findByRole("button", { name: "Revoke Other" });
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(screen.queryByRole("button", { name: "Revoke Current" })).toBeNull();
  expect(screen.getByText("1,000 req / day")).toBeVisible();
  expect(revoke).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Revoke session" }));
  expect(await screen.findByText("1 active")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Security & Sessions" })).toHaveFocus();
  expect(revoke).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledTimes(1);
});

it("sends signed-out users to Accounts with an origin-bound return and no untrusted fragment", async () => {
  const destination = new URL("https://accounts.example.com/sign-in");
  destination.searchParams.set("redirect_url", `${location.origin}/#usage`);
  await expect(
    requireSession(
      { queryClient: new QueryClient(), session: null },
      { pathname: "/", hash: "usage" },
    ),
  ).rejects.toMatchObject({ options: { href: destination.href } });
  const target = new URL(dashboardSignInUrl("//external.example.com", "other"));
  expect(target.searchParams.get("redirect_url")).toBe(`${location.origin}//external.example.com`);
  expect(request).not.toHaveBeenCalled();
});

it("waits for Clerk and verifies the BFF identity before exposing the shell", async () => {
  clerk.auth.isLoaded = false;
  const view = render(
    <StrictMode>
      <DashboardApp />
    </StrictMode>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Loading sign-in");
  expect(request).not.toHaveBeenCalled();
  clerk.auth.isLoaded = true;
  request.mockImplementation(routeUnavailable("user_a"));
  view.rerender(
    <StrictMode>
      <DashboardApp />
    </StrictMode>,
  );
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeVisible();
  expect(request).toHaveBeenCalledWith(
    "/api/me",
    expect.objectContaining({
      credentials: "same-origin",
      cache: "no-store",
    }),
  );
  expect(await screen.findByText(/Key inventory and key creation are unavailable/)).toBeVisible();
  expect(screen.queryByRole("meter")).toBeNull();
  expect(screen.queryByText(/Free tier|Mint your first|No requests/)).toBeNull();
  expect(screen.getByRole("radio", { name: "30D" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Mint API Key" })).toHaveAttribute("href", "/keys/new");
});

it("guards deep links and falls back gracefully when key endpoints return 503", async () => {
  history.replaceState(null, "", "/keys/new");
  request.mockImplementation(routeUnavailable("user_a"));
  render(<DashboardApp />);
  expect(await screen.findByText(/Key creation is unavailable/)).toBeVisible();
  expect(screen.queryByRole("textbox")).toBeNull();
  const link = screen.getByRole("link", { name: "API Keys" });
  expect(link).toHaveAttribute("aria-current", "page");
  fireEvent.click(link);
  expect(
    await screen.findByText(/inventory, creation and revocation are unavailable/),
  ).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByRole("main")).toHaveFocus();
  fireEvent.click(screen.getByRole("link", { name: "Mint API Key" }));
  expect(await screen.findByRole("heading", { name: "Mint API Key" })).toBeVisible();
  expect(screen.getByRole("main")).toHaveFocus();
  expect(request).toHaveBeenCalledWith("/api/me", expect.anything());
  expect(request).toHaveBeenCalledWith("/api/keys", expect.anything());
});

it("guards the Usage deep link and falls back gracefully when telemetry returns 503", async () => {
  wideScreen();
  history.replaceState(null, "", "/usage");
  request.mockImplementation(routeUnavailable("user_a"));
  render(<DashboardApp />);
  expect(await screen.findByRole("heading", { name: "Usage" })).toBeVisible();
  expect(screen.getByRole("complementary")).toHaveAttribute("data-wide", "false");
  expect(screen.getByRole("link", { name: "Usage" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("radio", { name: "30d" })).toBeDisabled();
  expect(screen.getByRole("radio", { name: "CLI" })).toBeDisabled();
  expect(screen.queryByRole("meter")).toBeNull();
  expect(screen.queryByText(/No requests|Mint First Key/)).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  const volume = await screen.findByRole("link", { name: "Request Volume" });
  expect(screen.getByRole("complementary")).toHaveAttribute("data-wide", "true");
  fireEvent.click(volume);
  expect(await screen.findByText("Per-key usage is unavailable.")).toBeVisible();
  expect(request).toHaveBeenCalledWith("/api/usage?window=30d", expect.anything());
});

it("discards a verified match on session switch and rejects an identity mismatch", async () => {
  request.mockImplementation(routeUnavailable("user_a"));
  const view = render(<DashboardApp />);
  await screen.findByRole("navigation");
  clerk.auth.sessionId = "session_b";
  clerk.auth.userId = "user_b";
  view.rerender(<DashboardApp />);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be verified");
  expect(screen.getByRole("link", { name: "Sign in again" })).toHaveAttribute(
    "href",
    dashboardSignInUrl("/", ""),
  );
  expect(request.mock.calls.filter(([url]) => url === "/api/me")).toHaveLength(2);
});

it.each([
  [401, "could not be verified"],
  [403, "don’t have access"],
  [429, "Too many requests"],
] as const)("fails closed on %i without automatic retry", async (status, message) => {
  request.mockResolvedValueOnce(
    Response.json({ error: { code: "denied", message: "internal detail" } }, { status }),
  );
  render(<DashboardApp />);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.queryByText(/internal detail/)).toBeNull();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

it("recovers from rate limiting and reports sign-out failures without losing the session", async () => {
  request
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(me("user_a"));
  clerk.signOut.mockRejectedValueOnce(new Error("unavailable"));
  render(<DashboardApp />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign out");
  expect(clerk.signOut).toHaveBeenCalledWith({
    redirectUrl: "https://accounts.example.com/sign-in",
  });
});

it(
  "bounds 503 retries and keeps non-member routes out of login loops",
  { timeout: 10_000 },
  async () => {
    request.mockResolvedValue(new Response(null, { status: 503 }));
    render(<DashboardApp />);
    expect(await screen.findByRole("alert", {}, { timeout: 5_000 })).toHaveTextContent(
      "Dashboard is unavailable.",
    );
    expect(request).toHaveBeenCalledTimes(3);

    cleanup();
    request.mockReset();
    wideScreen();
    withWorkspace({ status: "waitlisted" }, "/keys");
    expect(await screen.findByRole("img", { name: "waitlisted" })).toBeVisible();
    expect(screen.queryByRole("table")).toBeNull();
    expect(clerk.signOut).not.toHaveBeenCalled();
    expect(location.pathname).toBe("/keys");
  },
);

it("aborts a pending verification and discards stale data when replacing a session for the same user", async () => {
  let finishFirst!: (response: Response) => void;
  let firstSignal: AbortSignal | undefined;
  request
    .mockImplementationOnce(
      (_input, init) =>
        new Promise<Response>((resolve) => {
          firstSignal = init?.signal ?? undefined;
          finishFirst = resolve;
        }),
    )
    .mockImplementation(routeUnavailable("user_a"));

  const view = render(<DashboardApp />);
  expect(request).toHaveBeenCalledTimes(1);
  expect(firstSignal?.aborted).toBe(false);

  clerk.auth.sessionId = "session_b";
  view.rerender(<DashboardApp />);
  expect(firstSignal?.aborted).toBe(true);
  finishFirst(me("user_other"));

  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeVisible();
  expect(request.mock.calls.filter(([url]) => url === "/api/me")).toHaveLength(2);
});

it("renders live keys, mints with one-time reveal, revokes, and switches usage windows", async () => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  let keysList: ApiKeySummary[] = [
    {
      id: "k_1",
      name: "macbook-cli",
      prefix: "sdr_test_····4f9a",
      scopes: ["cli:read"],
      createdAt: "2026-12-20T00:00:00Z",
      lastUsedAt: "2026-12-24T11:55:00Z",
      expiresAt: "2027-01-19T00:00:00Z",
      status: "active",
    },
  ];
  const mintedSecret = "sdr_test_example_only_not_a_real_key_9988";
  const usageFor = (window: "24h" | "7d" | "30d") => {
    const cli = window === "24h" ? 30 : 200;
    const mcp = window === "24h" ? 15 : 80;
    const http = window === "24h" ? 5 : 20;
    return {
      window,
      quota: { used: 420, limit: 1000, resetsAt: "2026-12-25T00:00:00Z" },
      totals: {
        requests: cli + mcp + http,
        cli,
        mcp,
        http,
        rateLimited: 0,
        authErrors: 0,
        successRate: 100,
        latencyMs: { median: 4, p95: 12 },
      },
      series: [{ label: window === "24h" ? "12:00" : "Today", cli, mcp, http }],
      byKey: [],
    };
  };

  request.mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/me") return me("user_a");
    if (url === "/api/keys" && (!init?.method || init.method === "GET")) {
      return Response.json({
        data: { keys: keysList, limits: { maxActiveKeys: 5, defaultExpiration: "30d" } },
      });
    }
    if (url === "/api/keys" && init?.method === "POST") {
      const created: ApiKeySummary = {
        id: "k_2",
        name: "agent-mcp",
        prefix: "sdr_test_····9988",
        scopes: ["mcp:connect"],
        createdAt: "2026-12-24T12:00:00Z",
        lastUsedAt: null,
        expiresAt: "2027-01-23T00:00:00Z",
        status: "active",
      };
      keysList = [...keysList, created];
      return Response.json({ data: { key: created, secret: mintedSecret } }, { status: 201 });
    }
    if (url === "/api/keys/k_1" && init?.method === "DELETE") {
      keysList = keysList.filter((k) => k.id !== "k_1");
      return Response.json({ data: { ok: true } });
    }
    if (url === "/api/usage?window=24h") return Response.json({ data: usageFor("24h") });
    if (url === "/api/usage?window=7d") return Response.json({ data: usageFor("7d") });
    if (url === "/api/usage?window=30d") return Response.json({ data: usageFor("30d") });
    return unavailable();
  });

  history.replaceState(null, "", "/keys");
  render(<DashboardApp />);
  expect(await screen.findByText("sdr_test_····4f9a")).toBeVisible();

  fireEvent.click(screen.getByRole("link", { name: "Mint API Key" }));
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "agent-mcp" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /mcp:connect/ }));
  fireEvent.click(screen.getByRole("button", { name: "Mint API Key" }));
  expect(await screen.findByText(mintedSecret)).toBeVisible();
  expect(JSON.stringify([localStorage, sessionStorage, document.cookie])).not.toContain(
    mintedSecret,
  );
  fireEvent.click(screen.getByRole("button", { name: /saved this key/i }));
  expect(await screen.findByText("sdr_test_····9988")).toBeVisible();
  expect(screen.queryByText(mintedSecret)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Revoke macbook-cli" }));
  fireEvent.click(screen.getByRole("button", { name: "Revoke key" }));
  await screen.findByRole("heading", { name: "API Keys" });
  expect(screen.queryByText("sdr_test_····4f9a")).toBeNull();

  fireEvent.click(screen.getByRole("link", { name: "Usage" }));
  const usageMetrics = await screen.findByRole("region", { name: "Usage metrics" });
  expect(await within(usageMetrics).findByText("300")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "24h" }));
  expect(await within(usageMetrics).findByText("50")).toBeVisible();

  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  const overviewMetrics = await screen.findByRole("region", { name: "Workspace metrics" });
  expect(await within(overviewMetrics).findByText("300")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "24H" }));
  expect(within(overviewMetrics).getByText("300")).toBeVisible();
});

it("gates non-active GET /api/me accounts before key queries and surfaces active limits in Settings", async () => {
  wideScreen();
  history.replaceState(null, "", "/keys");
  request.mockResolvedValueOnce(
    Response.json({
      data: {
        userId: "user_a",
        account: {
          status: "waitlisted",
          tier: "Free",
          limits: { maxActiveKeys: 0, requestsPerDay: 0 },
        },
      },
    }),
  );
  render(<DashboardApp />);
  expect(await screen.findByRole("img", { name: "waitlisted" })).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith("/api/me", expect.anything());

  cleanup();
  request.mockReset();
  history.replaceState(null, "", "/settings");
  clerk.sessions.mockResolvedValueOnce([]);
  request.mockResolvedValueOnce(
    Response.json({
      data: {
        userId: "user_a",
        account: {
          status: "active",
          tier: "Free",
          limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
        },
      },
    }),
  );
  render(<DashboardApp />);
  expect(await screen.findByText("1,000 req / day")).toBeVisible();
  expect(screen.getByText("5 active keys")).toBeVisible();
  expect(request).toHaveBeenCalledTimes(1);
});

it("keeps dashboard analytics off by default and sends Quick Connect events only while opted in", async () => {
  vi.stubEnv("VITE_DASHBOARD_ANALYTICS", "true");
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const analyticsPayloads: Record<string, unknown>[] = [];
  const sampleInventory = {
    keys: [],
    limits: { maxActiveKeys: 5, defaultExpiration: "30d" },
  };
  const sampleUsage = {
    window: "30d",
    quota: { used: 0, limit: 1000, resetsAt: "2026-12-25T00:00:00Z" },
    totals: {
      requests: 0,
      cli: 0,
      mcp: 0,
      http: 0,
      rateLimited: 0,
      authErrors: 0,
      successRate: null,
      latencyMs: null,
    },
    series: [],
    byKey: [],
  };

  request.mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/me") return me("user_a");
    if (url === "/api/keys") return Response.json({ data: sampleInventory });
    if (url === "/api/usage?window=30d") return Response.json({ data: sampleUsage });
    if (url === "/api/analytics" && init?.method === "POST") {
      analyticsPayloads.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 204 });
    }
    return unavailable();
  });

  history.replaceState(null, "", "/");
  render(<DashboardApp />);
  expect(await screen.findByRole("heading", { name: "Quick Connect" })).toBeVisible();
  expect(analyticsPayloads).toHaveLength(0);

  fireEvent.click(screen.getByRole("link", { name: "Settings" }));
  clerk.sessions.mockResolvedValueOnce([]);
  fireEvent.click(await screen.findByRole("button", { name: "Allow analytics" }));
  expect(screen.getByRole("button", { name: "Withdraw consent" })).toBeVisible();

  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  await screen.findByRole("heading", { name: "Quick Connect" });
  const [copyCli] = await screen.findAllByRole("button", { name: "Copy" });
  if (!copyCli) throw new Error("Missing Copy button");
  fireEvent.click(copyCli);
  expect(await screen.findByText("Copied to clipboard")).toBeInTheDocument();

  expect(analyticsPayloads.map((p) => p.name)).toEqual([
    "quick_connect_viewed",
    "quick_connect_selected",
  ]);
  expect(analyticsPayloads[1]?.method).toBe("cli");

  fireEvent.click(screen.getByRole("link", { name: "Settings" }));
  clerk.sessions.mockResolvedValueOnce([]);
  fireEvent.click(await screen.findByRole("button", { name: "Withdraw consent" }));
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  await screen.findByRole("heading", { name: "Quick Connect" });
  const [copyAgain] = await screen.findAllByRole("button", { name: "Copy" });
  if (!copyAgain) throw new Error("Missing Copy button");
  fireEvent.click(copyAgain);
  expect(analyticsPayloads).toHaveLength(2);
});

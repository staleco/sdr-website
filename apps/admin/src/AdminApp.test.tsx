// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { ApiError, type HealthResponse } from "@staleco/sdr-api-client";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminApp } from "./AdminApp";
import { adminApiClient } from "./lib/api";

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, userId: "user_admin", sessionId: "session_a" },
  signOut: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => clerk.auth,
  useClerk: () => ({ signOut: clerk.signOut }),
}));

const healthy: HealthResponse = { status: "ok", service: "sdr-admin-bff" };

function pendingRequest() {
  let finish: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { wait, complete: () => finish() };
}

beforeEach(() => {
  clerk.auth = { isLoaded: true, userId: "user_admin", sessionId: "session_a" };
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.example.test");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.spyOn(adminApiClient, "getAdminMe").mockResolvedValue({ userId: "user_admin", role: "admin" });
  vi.spyOn(adminApiClient, "getHealth").mockResolvedValue(healthy);
  vi.spyOn(adminApiClient, "searchWaitlist").mockResolvedValue({
    totals: { pending: 0, confirmed: 0 },
    entries: [],
    hasMore: false,
  });
  vi.spyOn(adminApiClient, "searchAccounts").mockResolvedValue({
    totals: { waitlisted: 0, active: 0, inactive: 0, suspended: 0 },
    accounts: [],
    nextAfter: null,
    hasMore: false,
  });
});

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  clerk.signOut.mockReset();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-preference");
  localStorage.clear();
});

it("keeps navigation and service requests behind both sign-in and admin verification", async () => {
  clerk.auth.isLoaded = false;
  const view = render(<AdminApp />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading sign-in");
  expect(adminApiClient.getAdminMe).not.toHaveBeenCalled();

  clerk.auth.isLoaded = true;
  const request = pendingRequest();
  vi.mocked(adminApiClient.getAdminMe).mockImplementationOnce(async () => {
    await request.wait;
    return { userId: "user_admin", role: "admin" };
  });
  view.rerender(<AdminApp />);
  expect(await screen.findByRole("status")).toHaveTextContent("Checking admin access");
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(adminApiClient.getHealth).not.toHaveBeenCalled();
  request.complete();
  expect(await screen.findByRole("navigation")).toBeVisible();
});

it.each([
  [401, "Session unavailable"],
  [403, "Admin access required"],
  [503, "Session unavailable"],
] as const)("guards waitlist on %i and keeps only the safe path", async (status, title) => {
  history.replaceState(null, "", "/waitlist?private=discard#fragment");
  vi.mocked(adminApiClient.getAdminMe).mockRejectedValue(new ApiError(status, "error", "private"));
  render(<AdminApp />);
  expect(await screen.findByRole("alert")).toHaveTextContent(title);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(adminApiClient.searchWaitlist).not.toHaveBeenCalled();
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    `https://accounts.example.test/sign-in?redirect_url=${encodeURIComponent(`${location.origin}/waitlist`)}`,
  );
});

it("navigates to Waitlist and clears protected content when a replacement session is denied", async () => {
  const view = render(<AdminApp />);
  const home = await screen.findByRole("link", { name: "Operations" });
  expect(home).toHaveAttribute("aria-current", "page");
  fireEvent.click(screen.getByRole("link", { name: "Manage waitlist" }));
  await screen.findByRole("heading", { level: 1, name: "Waitlist" });
  expect(screen.getByRole("link", { name: "Waitlist" })).toHaveAttribute("aria-current", "page");
  expect(home).not.toHaveAttribute("aria-current");
  expect(adminApiClient.searchWaitlist).toHaveBeenCalledTimes(1);

  clerk.auth.sessionId = "session_b";
  vi.mocked(adminApiClient.getAdminMe).mockResolvedValue({ userId: "other", role: "admin" });
  view.rerender(<AdminApp />);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(await screen.findByRole("alert")).toHaveTextContent("Admin access required");
  expect(adminApiClient.searchWaitlist).toHaveBeenCalledTimes(1);
});

it("switches the saved theme and signs out to Accounts without a return path", async () => {
  localStorage.setItem("sdr-theme", "light");
  render(<AdminApp />);
  fireEvent.click(await screen.findByRole("button", { name: "Switch to dark theme" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("sdr-theme")).toBe("dark");
  expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(clerk.signOut).toHaveBeenCalledWith({
    redirectUrl: "https://accounts.example.test/sign-in",
  });
});

it("replaces stale health during refresh, reports failure and recovers on retry", async () => {
  render(<AdminApp />);
  const status = await screen.findByRole("status", { name: "Admin API status" });
  await waitFor(() => expect(status).toHaveTextContent("Available"));
  const request = pendingRequest();
  vi.mocked(adminApiClient.getHealth).mockImplementationOnce(async () => {
    await request.wait;
    throw new Error("offline");
  });
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByRole("button", { name: "Refreshing…" })).toBeDisabled();
  expect(status).toHaveTextContent("Checking");
  request.complete();
  await waitFor(() => expect(status).toHaveTextContent("Unavailable"));
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(status).toHaveTextContent("Available"));
  expect(adminApiClient.getHealth).toHaveBeenCalledTimes(3);
});

it("does not report another service's successful probe as Admin availability", async () => {
  vi.mocked(adminApiClient.getHealth).mockResolvedValue({
    status: "ok",
    service: "sdr-dashboard-bff",
  });
  render(<AdminApp />);
  expect(await screen.findByText("Unavailable")).toBeVisible();
});

it("clears form state and aborts pending waitlist queries when replacing a session for the same admin", async () => {
  history.replaceState(null, "", "/waitlist");
  let searchSignal: AbortSignal | undefined;
  let finishSearch!: () => void;
  vi.mocked(adminApiClient.searchWaitlist)
    .mockResolvedValueOnce({
      totals: { pending: 1, confirmed: 0 },
      entries: [
        {
          id: 1,
          email: "first@example.test",
          date: "2026-12-24 00:00:00",
          status: "pending",
          invitation: "none",
          canResend: true,
        },
      ],
      hasMore: false,
    })
    .mockImplementationOnce(async (_filter, signal) => {
      searchSignal = signal;
      await new Promise<void>((resolve) => {
        finishSearch = resolve;
      });
      return { totals: { pending: 0, confirmed: 0 }, entries: [], hasMore: false };
    })
    .mockResolvedValueOnce({ totals: { pending: 0, confirmed: 0 }, entries: [], hasMore: false });

  const view = render(<AdminApp />);
  expect(await screen.findByText("first@example.test")).toBeVisible();

  const searchInput = screen.getByLabelText("Search by email");
  const emailInput = screen.getByLabelText("Email address");
  fireEvent.change(emailInput, { target: { value: "unsent@example.test" } });
  fireEvent.change(searchInput, { target: { value: "pending-filter" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => expect(adminApiClient.searchWaitlist).toHaveBeenCalledTimes(2));
  expect(searchSignal?.aborted).toBe(false);
  const verifiedCalls = vi.mocked(adminApiClient.getAdminMe).mock.calls.length;

  clerk.auth.sessionId = "session_b";
  view.rerender(<AdminApp />);
  expect(searchSignal?.aborted).toBe(true);
  finishSearch();

  await waitFor(() =>
    expect(vi.mocked(adminApiClient.getAdminMe).mock.calls.length).toBeGreaterThan(verifiedCalls),
  );
  expect(await screen.findByText("No addresses match these filters.")).toBeVisible();
  expect(screen.queryByText("first@example.test")).toBeNull();
  expect(screen.getByLabelText("Search by email")).toHaveValue("");
  expect(screen.getByLabelText("Email address")).toHaveValue("");
});

it("does not retry admin verification failures and rejects mismatched session subjects", async () => {
  vi.mocked(adminApiClient.getAdminMe).mockRejectedValueOnce(
    new ApiError(503, "unavailable", "private"),
  );
  const view = render(<AdminApp />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Session unavailable");
  expect(adminApiClient.getAdminMe).toHaveBeenCalledTimes(1);

  clerk.auth.sessionId = "session_b";
  vi.mocked(adminApiClient.getAdminMe).mockResolvedValueOnce({
    userId: "user_other",
    role: "admin",
  });
  view.rerender(<AdminApp />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Admin access required");
  expect(adminApiClient.searchWaitlist).not.toHaveBeenCalled();
});

it("guards /accounts with safe return URL and navigates from Operations", async () => {
  history.replaceState(null, "", "/accounts?private=discard#frag");
  vi.mocked(adminApiClient.getAdminMe).mockRejectedValueOnce(
    new ApiError(401, "unauthorized", "Authentication required"),
  );
  const view = render(<AdminApp />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Session unavailable");
  expect(adminApiClient.searchAccounts).not.toHaveBeenCalled();
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    `https://accounts.example.test/sign-in?redirect_url=${encodeURIComponent(`${location.origin}/accounts`)}`,
  );

  history.replaceState(null, "", "/");
  clerk.auth.sessionId = "session_b";
  vi.mocked(adminApiClient.getAdminMe).mockResolvedValue({ userId: "user_admin", role: "admin" });
  view.rerender(<AdminApp />);
  fireEvent.click(await screen.findByRole("link", { name: "Manage accounts" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Accounts" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Accounts" })).toHaveAttribute("aria-current", "page");
  expect(adminApiClient.searchAccounts).toHaveBeenCalledTimes(1);
});

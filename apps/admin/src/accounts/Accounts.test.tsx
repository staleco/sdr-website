// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { ApiError } from "@staleco/sdr-api-client";
import type { AdminAccountPage, AdminAccountSummary } from "@staleco/sdr-api-client/accounts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { adminApiClient } from "../lib/api";
import { Accounts } from "./Accounts";

const firstAccount: AdminAccountSummary = {
  userId: "user_alpha",
  status: "active",
  tier: "free",
  limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
  updatedAt: "2026-12-24T12:00:00Z",
};

const secondAccount: AdminAccountSummary = {
  userId: "user_beta",
  status: "waitlisted",
  tier: "free",
  limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
  updatedAt: "2026-12-24T11:00:00Z",
};

const pageOne: AdminAccountPage = {
  accounts: [firstAccount],
  totals: { active: 1, waitlisted: 1, inactive: 0, suspended: 0 },
  nextAfter: 20,
  hasMore: true,
};

const pageTwo: AdminAccountPage = {
  accounts: [secondAccount],
  totals: { active: 1, waitlisted: 1, inactive: 0, suspended: 0 },
  nextAfter: null,
  hasMore: false,
};

function renderAccounts() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Accounts />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.example.test");
  vi.spyOn(adminApiClient, "searchAccounts").mockResolvedValue(pageOne);
  vi.spyOn(adminApiClient, "updateAccountStatus").mockResolvedValue({
    ...firstAccount,
    status: "suspended",
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("filters by status, validates bounded search, and paginates with cursors", async () => {
  vi.mocked(adminApiClient.searchAccounts)
    .mockResolvedValueOnce(pageOne)
    .mockResolvedValueOnce(pageTwo)
    .mockResolvedValueOnce(pageOne)
    .mockResolvedValueOnce({ ...pageTwo, accounts: [] });

  renderAccounts();
  expect(await screen.findByText("user_alpha")).toBeVisible();
  expect(screen.getByText("Page 1")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("user_beta")).toBeVisible();
  expect(adminApiClient.searchAccounts).toHaveBeenNthCalledWith(
    2,
    { status: "all", search: "", after: 20 },
    expect.any(AbortSignal),
  );
  expect(screen.getByText("Page 2")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(await screen.findByText("user_alpha")).toBeVisible();
  expect(adminApiClient.searchAccounts).toHaveBeenNthCalledWith(
    3,
    { status: "all", search: "", after: 0 },
    expect.any(AbortSignal),
  );

  // Client-side search validation rejects whitespace before requesting the BFF.
  fireEvent.change(screen.getByLabelText("Search by user ID"), {
    target: { value: "invalid query" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(
    await screen.findByText("Check the search query for spaces or unsupported characters."),
  ).toBeVisible();
  expect(adminApiClient.searchAccounts).toHaveBeenCalledTimes(3);

  fireEvent.click(screen.getByRole("radio", { name: "Suspended" }));
  expect(await screen.findByText("No accounts match these filters.")).toBeVisible();
  expect(adminApiClient.searchAccounts).toHaveBeenNthCalledWith(
    4,
    { status: "suspended", search: "", after: 0 },
    expect.any(AbortSignal),
  );
});

it("requires explicit confirmation before changing status and supports Escape cancel", async () => {
  renderAccounts();
  expect(await screen.findByText("user_alpha")).toBeVisible();

  const updateButton = screen.getByRole("button", { name: "Update status for user_alpha" });
  expect(updateButton).toBeDisabled();

  fireEvent.change(screen.getByLabelText("Next status for user_alpha"), {
    target: { value: "suspended" },
  });
  expect(updateButton).toBeEnabled();

  fireEvent.click(updateButton);
  expect(await screen.findByText("Change user_alpha from Active to Suspended?")).toBeVisible();
  expect(screen.getByText("Waitlist membership is not changed automatically.")).toBeVisible();
  expect(adminApiClient.updateAccountStatus).not.toHaveBeenCalled();

  // Escape cancels and restores focus to the update button.
  fireEvent.keyDown(screen.getByRole("button", { name: "Cancel" }), { key: "Escape" });
  expect(screen.queryByText("Change user_alpha from Active to Suspended?")).toBeNull();
  expect(screen.getByRole("button", { name: "Update status for user_alpha" })).toHaveFocus();

  // Confirming executes the mutation and invalidates the accounts query.
  fireEvent.click(screen.getByRole("button", { name: "Update status for user_alpha" }));
  fireEvent.click(await screen.findByRole("button", { name: "Confirm change" }));

  expect(await screen.findByText("Account user_alpha is now Suspended.")).toBeVisible();
  expect(adminApiClient.updateAccountStatus).toHaveBeenCalledWith({
    userId: "user_alpha",
    status: "suspended",
  });
  await waitFor(() => expect(adminApiClient.searchAccounts).toHaveBeenCalledTimes(2));
});

it("shows a graceful unavailable notice on 503 and recovers on refresh", async () => {
  vi.mocked(adminApiClient.searchAccounts)
    .mockRejectedValueOnce(new ApiError(503, "unavailable", "Accounts service unavailable"))
    .mockResolvedValueOnce(pageOne);

  renderAccounts();
  expect(
    await screen.findByText(
      "Account controls are unavailable because the SDR backend is not connected.",
    ),
  ).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("user_alpha")).toBeVisible();
});

it("reports mutation errors and offers sign-in recovery on 401/403", async () => {
  vi.mocked(adminApiClient.updateAccountStatus).mockRejectedValueOnce(
    new ApiError(409, "conflict", "Account status conflict"),
  );
  renderAccounts();
  expect(await screen.findByText("user_alpha")).toBeVisible();

  fireEvent.change(screen.getByLabelText("Next status for user_alpha"), {
    target: { value: "inactive" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Update status for user_alpha" }));
  fireEvent.click(await screen.findByRole("button", { name: "Confirm change" }));
  expect(
    await screen.findByText("Account status changed elsewhere. Refresh before retrying."),
  ).toBeVisible();

  vi.mocked(adminApiClient.searchAccounts).mockRejectedValueOnce(
    new ApiError(403, "forbidden", "Admin access required"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  const signInLink = await screen.findByRole("link", { name: "Sign in again" });
  expect(signInLink).toHaveAttribute(
    "href",
    `https://accounts.example.test/sign-in?redirect_url=${encodeURIComponent(`${location.origin}/accounts`)}`,
  );
});

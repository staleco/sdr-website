// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { ApiError } from "@staleco/sdr-api-client";
import type { WaitlistPage } from "@staleco/sdr-api-client/waitlist";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { adminApiClient } from "../lib/api";
import { requireAdmin } from "../lib/session";
import { Waitlist } from "./Waitlist";

const email = "reader@example.test";
const page: WaitlistPage = {
  totals: { pending: 1, confirmed: 0 },
  entries: [
    { email, id: 9, status: "pending", invitation: "sent", canResend: true, date: "2026-12-22" },
  ],
  hasMore: false,
};

function setup() {
  const search = vi.spyOn(adminApiClient, "searchWaitlist").mockResolvedValue(page);
  const change = vi.spyOn(adminApiClient, "changeWaitlist").mockResolvedValue({ ok: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Waitlist />
    </QueryClientProvider>,
  );
  return { change, search };
}

afterEach(cleanup);

it("denies mismatched identities and only redirects to a known admin path", async () => {
  const queryClient = new QueryClient();
  const me = vi
    .spyOn(adminApiClient, "getAdminMe")
    .mockResolvedValue({ userId: "other", role: "admin" });
  await expect(
    requireAdmin({ queryClient, userId: null }, "//other.example"),
  ).rejects.toMatchObject({
    options: {
      href: expect.stringContaining(`redirect_url=${encodeURIComponent(`${location.origin}/`)}`),
    },
  });
  expect(me).not.toHaveBeenCalled();
  await expect(
    requireAdmin({ queryClient, userId: "user_admin" }, "/waitlist"),
  ).rejects.toMatchObject({ status: 403 });
});

it("sends the chosen message, resends and requires explicit removal confirmation", async () => {
  const { change } = setup();
  await screen.findByText(email);
  fireEvent.click(screen.getByRole("radio", { name: "Invite to waitlist" }));
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "new@example.test" },
  });
  fireEvent.click(screen.getByText("Send invitation"));
  await screen.findByText("Email queued for delivery.");
  expect(screen.getByLabelText("Email address")).toHaveValue("");
  expect(change.mock.calls[0]?.[0]).toEqual({ action: "invite", email: "new@example.test" });
  fireEvent.click(screen.getByText("Resend invitation"));
  await waitFor(() => expect(change.mock.calls[1]?.[0]).toEqual({ action: "resend", id: 9 }));
  await waitFor(() => expect(screen.getByText("Remove")).toBeEnabled());
  fireEvent.click(screen.getByText("Remove"));
  fireEvent.click(screen.getByText("Cancel"));
  expect(change).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("Remove"));
  fireEvent.click(screen.getByText("Confirm removal"));
  await screen.findByText("Address removed.");
  expect(change.mock.calls[2]?.[0]).toEqual({ action: "remove", id: 9 });
});

it("keeps searches in memory, resets pagination and hides results on loss of access", async () => {
  const { search, change } = setup();
  await screen.findByText(email);
  search.mockResolvedValueOnce({ ...page, hasMore: true });
  fireEvent.change(screen.getByLabelText("Search by email"), { target: { value: email } });
  fireEvent.click(screen.getByText("Search"));
  await waitFor(() => expect(screen.getByText("Next")).toBeEnabled());
  fireEvent.click(screen.getByText("Next"));
  await screen.findByText("Page 2");
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ search: email, after: 9 });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "sent" } });
  await screen.findByText("Page 1");
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ invitation: "sent", after: 0 });
  expect(location.href).not.toContain("reader");
  expect(localStorage.length + sessionStorage.length).toBe(0);
  change.mockRejectedValueOnce(new ApiError(403, "forbidden", "private"));
  fireEvent.click(await screen.findByText("Resend invitation"));
  await screen.findByText(/Admin access required/);
  expect(screen.queryByText(email)).not.toBeInTheDocument();
});

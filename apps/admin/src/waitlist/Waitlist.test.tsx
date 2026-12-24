// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { ApiError } from "@staleco/sdr-api-client";
import { type WaitlistEntry, type WaitlistPage, pageSize } from "@staleco/sdr-api-client/waitlist";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { adminApiClient } from "../lib/api";
import { requireAdmin } from "../lib/session";
import { Waitlist } from "./Waitlist";

const email = "reader@example.test";
const entry: WaitlistEntry = {
  email,
  id: 9,
  status: "pending",
  invitation: "sent",
  canResend: true,
  date: "2026-12-22 17:00:00",
};
const page: WaitlistPage = {
  totals: { pending: 1, confirmed: 0 },
  entries: [entry],
  hasMore: false,
};

function setup(initial = page) {
  const search = vi.spyOn(adminApiClient, "searchWaitlist").mockResolvedValue(initial);
  const change = vi.spyOn(adminApiClient, "changeWaitlist").mockResolvedValue({ ok: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Waitlist />
    </QueryClientProvider>,
  );
  return { change, search };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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
  expect(screen.getByRole("cell", { name: /invalidate its links/ })).toHaveAttribute(
    "colspan",
    "5",
  );
  expect(screen.getByText("Cancel")).toHaveFocus();
  fireEvent.click(screen.getByText("Cancel"));
  expect(screen.getByText("Remove")).toHaveFocus();
  expect(change).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("Remove"));
  fireEvent.click(screen.getByText("Confirm removal"));
  const message = await screen.findByText("Address removed.");
  expect(message.parentElement).toHaveFocus();
  expect(change.mock.calls[2]?.[0]).toEqual({ action: "remove", id: 9 });
});

it("keeps searches in memory, resets pagination and hides results on loss of access", async () => {
  const { search, change } = setup();
  await screen.findByText(email);
  const entries = Array.from({ length: pageSize }, (_, i) => ({
    ...entry,
    email: `reader${i}@example.test`,
    id: 10 + i * 2,
  }));
  const firstPage = { totals: { pending: 21, confirmed: 0 }, entries, hasMore: true };
  search.mockResolvedValueOnce(firstPage);
  fireEvent.change(screen.getByLabelText("Search by email"), { target: { value: "reader" } });
  fireEvent.click(screen.getByText("Search"));
  await waitFor(() => expect(screen.getByText("Next")).toBeEnabled());
  fireEvent.click(screen.getByText("Next"));
  await screen.findByText("Page 2");
  const directory = screen.getByRole("region", { name: "Waitlist addresses" });
  expect(directory).toHaveFocus();
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ search: "reader", after: 48 });
  search.mockResolvedValueOnce(firstPage);
  fireEvent.click(screen.getByText("Previous"));
  await waitFor(() => expect(screen.getByText("Next")).toBeEnabled());
  expect(directory).toHaveFocus();
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ search: "reader", after: 0 });
  fireEvent.click(screen.getByText("Next"));
  await screen.findByText("Page 2");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "sent" } });
  await screen.findByText("Page 1");
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ invitation: "sent", after: 0 });
  expect(location.href).not.toContain("reader");
  expect(localStorage.length + sessionStorage.length).toBe(0);
  change.mockRejectedValueOnce(new ApiError(403, "forbidden", "private"));
  fireEvent.click(await screen.findByText("Resend invitation"));
  await screen.findByText(/Admin access required/);
  expect(screen.queryByText(email)).not.toBeInTheDocument();
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.getByRole("link", { name: "Sign in again" })).toHaveAttribute(
    "href",
    expect.stringContaining(`redirect_url=${encodeURIComponent(`${location.origin}/waitlist`)}`),
  );
});

it("stacks UTC details, respects resend eligibility and restores the right trigger on Escape", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const member = "member@example.test";
  const { change } = setup({
    ...page,
    totals: { pending: 1, confirmed: 1 },
    entries: [
      { ...entry, invitation: "none" },
      {
        ...entry,
        id: 12,
        email: member,
        status: "confirmed",
        invitation: "accepted",
        canResend: false,
      },
    ],
  });
  const rows = await screen.findAllByRole("listitem");
  expect(rows[0]).toHaveTextContent(`Requested · ${entry.date} UTC`);
  expect(rows[1]).toHaveTextContent(`Joined · ${entry.date} UTC`);
  expect(rows[1]).toHaveTextContent("Invitation: Accepted");
  expect(screen.getAllByRole("button", { name: /Resend/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: `Remove ${member}` }));
  expect(screen.getByText("Cancel")).toHaveFocus();
  fireEvent.keyDown(screen.getByText("Cancel"), { key: "Escape" });
  expect(screen.getByRole("button", { name: `Remove ${member}` })).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Resend verification"));
  await screen.findByText("Email queued for delivery.");
  expect(change.mock.calls[0]?.[0]).toEqual({ action: "resend", id: 9 });
});

it("rejects invalid inputs and keeps global totals when a membership filter has no matches", async () => {
  const { search, change } = setup();
  await screen.findByText(email);
  const recipient = screen.getByLabelText("Email address");
  const send = screen.getByRole("button", { name: "Send verification" });
  fireEvent.change(recipient, { target: { value: "no@domain" } });
  fireEvent.click(send);
  expect(recipient).toBeInvalid();
  expect(recipient).toHaveFocus();
  expect(recipient).toHaveAccessibleDescription("Check the email address and try again.");
  send.focus();
  fireEvent.click(send);
  expect(recipient).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(recipient, { target: { value: "valid@example.test" } });
  expect(recipient).toBeValid();
  expect(screen.queryByRole("alert")).toBeNull();
  const box = screen.getByRole("searchbox");
  fireEvent.change(box, { target: { value: "invalid search" } });
  fireEvent.click(screen.getByText("Search"));
  expect(box).toBeInvalid();
  expect(search).toHaveBeenCalledTimes(1);
  fireEvent.change(box, { target: { value: "" } });
  search.mockResolvedValueOnce({ ...page, entries: [] });
  fireEvent.click(screen.getByRole("radio", { name: "Confirmed" }));
  await screen.findByText("No addresses match these filters.");
  expect(search.mock.calls.at(-1)?.[0]).toMatchObject({ status: "confirmed", after: 0 });
  expect(screen.getByText("1")).toBeVisible();
  expect(screen.getByText("Next")).toBeDisabled();
});

it("clears stale rows on refresh failure, recovers, and hides all waitlist data on 401", async () => {
  const { search } = setup();
  expect(screen.getByText("Loading waitlist…")).toBeVisible();
  await screen.findByText(email);
  search.mockRejectedValueOnce(new ApiError(503, "unavailable", "private"));
  fireEvent.click(screen.getByText("Refresh"));
  await screen.findByText(/Waitlist unavailable/);
  expect(screen.queryByText(email)).toBeNull();
  expect(screen.queryByText("Open requests")).toBeNull();
  fireEvent.click(screen.getByText("Refresh"));
  await screen.findByText(email);
  fireEvent.click(screen.getByText("Remove"));
  search.mockRejectedValueOnce(new ApiError(401, "unauthorized", "private"));
  fireEvent.click(screen.getByText("Refresh"));
  await screen.findByText(/Admin access required/);
  expect(screen.queryByText(/reader@example/)).toBeNull();
  expect(screen.queryByRole("form")).toBeNull();
  expect(screen.queryByText("Open requests")).toBeNull();
});

it.each([
  [400, /Check the email address/],
  [409, /already listed or changed/],
  [429, /Wait at least a minute/],
  [503, /Change unconfirmed/],
] as const)("refreshes without replaying a %i write", async (status, message) => {
  const { search, change } = setup();
  await screen.findByText(email);
  change.mockRejectedValueOnce(new ApiError(status, "error", "private"));
  const input = screen.getByLabelText("Email address");
  fireEvent.change(input, { target: { value: "new@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Send verification" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  if (status === 400) {
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription(message);
  }
  expect(screen.queryByText(/private/)).toBeNull();
  expect(input).toHaveValue("new@example.test");
  expect(change).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledTimes(2);
});

function pendingPage() {
  let finish: (value: WaitlistPage) => void;
  const request = new Promise<WaitlistPage>((resolve) => {
    finish = resolve;
  });
  return { request, complete: () => finish(page) };
}

it("locks changes until both the verification write and its refresh settle", async () => {
  const { search, change } = setup();
  await screen.findByText(email);
  const refresh = pendingPage();
  search.mockReturnValueOnce(refresh.request);
  const form = screen.getByRole("form", { name: "Send email" });
  fireEvent.change(within(form).getByLabelText("Email address"), {
    target: { value: "new@example.test" },
  });
  fireEvent.click(within(form).getByRole("button", { name: "Send verification" }));
  expect(await screen.findByRole("button", { name: "Sending…" })).toBeDisabled();
  expect(screen.getByText("Remove")).toBeDisabled();
  expect(screen.getByRole("searchbox")).toBeDisabled();
  fireEvent.submit(form);
  expect(change.mock.calls[0]?.[0]).toEqual({ action: "add", email: "new@example.test" });
  refresh.complete();
  await screen.findByText("Email queued for delivery.");
  expect(change).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Email address")).toHaveValue("");
});

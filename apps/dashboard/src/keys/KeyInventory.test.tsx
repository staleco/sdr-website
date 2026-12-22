// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TestRouter } from "../test/TestRouter";
import { inventory } from "../test/key-fixtures";
import { KeyInventory } from "./KeyInventory";

afterEach(cleanup);

it("counts expiring keys as active and intersects status, scope, and masked prefix filters", () => {
  render(<KeyInventory snapshot={inventory} />, { wrapper: TestRouter });
  const table = within(screen.getByRole("table"));
  expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "3");
  expect(screen.getByText("2 slots available")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Active (3)" }));
  expect(table.getAllByRole("rowheader")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "api:read" }));
  expect(table.getAllByRole("rowheader")).toHaveLength(2);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "  SDR_TEST_····4F9 " } });
  expect(table.getByRole("rowheader")).toHaveTextContent("macbook-go-cli");
  fireEvent.change(search, { target: { value: "CLAUDE" } });
  expect(table.getByText(/No keys match/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "api:read" }));
  fireEvent.click(screen.getByRole("radio", { name: "Expiring (1)" }));
  expect(table.getByRole("rowheader")).toHaveTextContent("claude-code-mcp");
  fireEvent.change(search, { target: { value: "" } });
  fireEvent.click(screen.getByRole("radio", { name: "Revoked / Expired (2)" }));
  expect(table.getAllByRole("rowheader")).toHaveLength(2);
  expect(table.queryByRole("button")).toBeNull();
});

it("distinguishes an empty inventory from an unavailable inventory", () => {
  const view = render(<KeyInventory snapshot={{ ...inventory, rows: [] }} />, {
    wrapper: TestRouter,
  });
  expect(screen.getByText(/No keys yet/)).toBeVisible();
  view.rerender(<KeyInventory snapshot={null} />);
  expect(screen.queryByRole("meter")).toBeNull();
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("unavailable");
});

it("confirms revocation only for active keys and keeps failures recoverable", async ({
  onTestFinished,
}) => {
  // jsdom does not implement modal dialog methods.
  const modal = HTMLDialogElement.prototype;
  const original = { showModal: modal.showModal, close: modal.close };
  onTestFinished(() => {
    Object.assign(modal, original);
  });
  const open = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  Object.assign(modal, { showModal: open, close: vi.fn() });
  const revoke = vi
    .fn()
    .mockRejectedValueOnce(new Error("private detail"))
    .mockResolvedValueOnce(undefined);
  render(<KeyInventory snapshot={inventory} onRevoke={revoke} />, { wrapper: TestRouter });
  const action = screen.getByRole("button", { name: "Revoke claude-code-mcp" });
  fireEvent.click(action);
  expect(screen.getByRole("dialog")).toHaveTextContent("sdr_test_····9c2e");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(revoke).not.toHaveBeenCalled();
  fireEvent.click(action);
  fireEvent.click(screen.getByRole("button", { name: "Revoke key" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not revoke");
  expect(screen.queryByText(/private detail/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Revoke key" }));
  expect(revoke).toHaveBeenLastCalledWith("b");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

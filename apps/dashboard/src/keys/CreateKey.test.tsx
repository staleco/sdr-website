// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TestRouter } from "../test/TestRouter";
import { inventory, sampleKey } from "../test/key-fixtures";
import { CreateKey } from "./CreateKey";
import type { CreatedKey, KeyDraft } from "./model";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function configure() {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Agent  " } });
  fireEvent.click(screen.getByRole("checkbox", { name: /cli:read/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /mcp:connect/ }));
  fireEvent.click(screen.getByRole("radio", { name: "90 days" }));
  fireEvent.click(screen.getByRole("button", { name: "Mint API Key" }));
}

const draft = { name: "Agent", scopes: ["cli:read", "mcp:connect"], expiration: "90d" };
const created = sampleKey(draft);
const mint = async (input: KeyDraft) => sampleKey(input);

it("requires a name, scopes and available capacity", () => {
  const submit = vi.fn();
  const view = render(<CreateKey snapshot={inventory} onMint={submit} />, { wrapper: TestRouter });
  const button = screen.getByRole("button", { name: "Mint API Key" });
  expect(screen.getByRole("radio", { name: "30 days" })).toBeChecked();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
  fireEvent.click(button);
  expect(screen.getByText("Enter a key name.")).toBeVisible();
  expect(screen.getByText("Select at least one scope.")).toBeVisible();
  view.rerender(<CreateKey snapshot={{ ...inventory, limit: 3 }} onMint={submit} />);
  expect(screen.getByText(/Key limit reached/)).toBeVisible();
  expect(button).toBeDisabled();
  expect(submit).not.toHaveBeenCalled();
});

it("reveals once, copies only by request and keeps connection templates free of secrets", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const submit = vi.fn(mint);
  render(<CreateKey snapshot={inventory} onMint={submit} />, { wrapper: TestRouter });
  configure();
  expect(submit).toHaveBeenCalledWith(draft, expect.any(AbortSignal));
  expect(await screen.findByText(created.secret)).toBeVisible();
  expect(screen.getByRole("heading", { name: "Key Created" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Mint API Key" })).toBeDisabled();
  expect(writeText).not.toHaveBeenCalled();
  for (const button of screen.getAllByRole("button", { name: "Copy" })) {
    fireEvent.click(button);
  }
  expect(writeText).toHaveBeenCalledWith(inventory.connect.command);
  expect(writeText).toHaveBeenCalledWith(inventory.connect.configuration);
  expect(writeText).not.toHaveBeenCalledWith(created.secret);
  fireEvent.click(screen.getByRole("button", { name: "Copy secret" }));
  expect(writeText).toHaveBeenLastCalledWith(created.secret);
  expect(
    JSON.stringify([localStorage, sessionStorage, document.cookie, location.href]),
  ).not.toContain(created.secret);
  fireEvent.click(screen.getByRole("button", { name: /saved this key/i }));
  expect(screen.queryByText(created.secret)).toBeNull();
  expect(screen.queryByRole("button", { name: "Copy secret" })).toBeNull();
});

it("discards pending results on session replacement and clears a reveal on page hide", async () => {
  let resolve: (result: CreatedKey) => void = () => {};
  const pending = new Promise<CreatedKey>((done) => {
    resolve = done;
  });
  const submit = vi.fn((_draft: KeyDraft, _signal: AbortSignal) => pending);
  const view = render(<CreateKey key="a" snapshot={inventory} onMint={submit} />, {
    wrapper: TestRouter,
  });
  configure();
  expect(screen.getByRole("button", { name: "Minting…" })).toBeDisabled();
  view.rerender(<CreateKey key="b" snapshot={inventory} onMint={mint} />);
  expect(submit.mock.calls[0]?.[1].aborted).toBe(true);
  await act(async () => resolve(created));
  expect(screen.queryByText(created.secret)).toBeNull();
  configure();
  await screen.findByText(created.secret);
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByText(created.secret)).toBeNull();
  expect(screen.getByText("Secret cleared from view.")).toBeVisible();
});

it("never restores the secret when navigating back to the creation screen", async () => {
  const root = createRootRoute();
  const form = createRoute({
    getParentRoute: () => root,
    path: "/keys/new",
    component: () => <CreateKey snapshot={inventory} onMint={mint} />,
  });
  const list = createRoute({
    getParentRoute: () => root,
    path: "/keys",
    component: () => <p>Inventory</p>,
  });
  const history = createMemoryHistory({ initialEntries: ["/keys/new"] });
  const router = createRouter({ routeTree: root.addChildren([form, list]), history });
  vi.stubGlobal("scrollTo", vi.fn());
  render(<RouterProvider router={router} />);
  await screen.findByRole("textbox");
  configure();
  await screen.findByText(created.secret);
  fireEvent.click(screen.getByRole("link", { name: "Back to keys" }));
  await screen.findByText("Inventory");
  act(() => history.back());
  expect(await screen.findByRole("textbox")).toHaveValue("");
  expect(screen.queryByText(created.secret)).toBeNull();
});

it("does not expose a failed response or automatically repeat a mint", async () => {
  const submit = vi.fn().mockRejectedValue(new Error(created.secret));
  render(<CreateKey snapshot={inventory} onMint={submit} />, { wrapper: TestRouter });
  configure();
  expect(await screen.findByRole("alert")).toHaveTextContent(/Check your inventory/);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(created.secret)).toBeNull();
});

// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardShell } from "../components/DashboardShell";
import { TestRouter } from "../test/TestRouter";
import { active, empty } from "../test/overview-fixtures";
import { Overview } from "./Overview";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
  localStorage.clear();
});

it("distinguishes a confirmed new workspace from unavailable data", () => {
  const view = render(<Overview snapshot={empty} />, { wrapper: TestRouter });
  expect(screen.getByRole("heading", { name: /Mint your first/i })).toBeVisible();
  expect(screen.getByRole("meter", { name: "Active Keys" })).toHaveAttribute("aria-valuenow", "0");
  expect(screen.getByText(/Traffic appears/)).toBeVisible();
  expect(screen.getByText(/Awaiting first request/)).toBeVisible();
  view.rerender(<Overview snapshot={null} />);
  expect(screen.queryByText(/Traffic appears/)).toBeNull();
  expect(screen.queryByText(/Mint your first/i)).toBeNull();
  expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
});

it("shows masked inventory, changes request ranges and copies the literal CLI template", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<Overview snapshot={active} />, { wrapper: TestRouter });
  const keys = within(screen.getByRole("table", { name: "Active API keys" }));
  expect(keys.getAllByRole("rowheader")).toHaveLength(3);
  expect(keys.getByText("sdr_test_····4f9a")).toBeVisible();
  expect(screen.getByRole("img", { name: "Quota used: 420 / 1,000 (42%)" })).toBeVisible();
  expect(screen.getByText("Peak 790")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "24H" }));
  expect(screen.getByText("Peak 420")).toBeVisible();
  const [copy] = screen.getAllByRole("button", { name: "Copy" });
  if (!copy) throw new Error("Missing CLI copy control");
  fireEvent.click(copy);
  expect(await screen.findByText("Copied to clipboard")).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith(active.connect.command);
});

it("exposes account controls on mobile, saves theme and closes after navigation", () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <DashboardShell name="Test Developer" detail="test@example.com" onSignOut={vi.fn()}>
      <Overview snapshot={null} />
    </DashboardShell>,
    { wrapper: TestRouter },
  );
  const trigger = screen.getByRole("button", { name: "Toggle Dashboard" });
  fireEvent.click(trigger);
  const menu = within(screen.getByRole("navigation"));
  expect(menu.getByText("Test Developer")).toBeVisible();
  fireEvent.click(menu.getByRole("button", { name: "Switch to Paper" }));
  expect(localStorage.getItem("sdr-theme")).toBe("light");
  const link = menu.getByRole("link", { name: "API Keys" });
  expect(link).toHaveAttribute("href", "/keys");
  fireEvent.click(link);
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

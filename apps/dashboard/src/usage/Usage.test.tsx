// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TestRouter } from "../test/TestRouter";
import { dayZero, usage } from "../test/usage-fixtures";
import { Usage } from "./Usage";

afterEach(cleanup);

function choose(name: string) {
  fireEvent.click(screen.getByRole("radio", { name }));
}

it("updates metrics, surface shares and masked key history together while preserving today's quota", () => {
  render(<Usage snapshot={usage} />, { wrapper: TestRouter });
  const metrics = within(screen.getByRole("region", { name: "Usage metrics" }));
  expect(metrics.getByText("14,820")).toBeVisible();
  expect(metrics.getByText("99.98%")).toBeVisible();
  const table = within(screen.getByRole("table", { name: /30D/ }));
  expect(table.getByText("sdr_test_····4f9a")).toBeVisible();
  expect(table.getByText("Revoked Dec 10")).toBeVisible();
  expect(table.getByRole("meter", { name: "macbook-go-cli share" })).toHaveAttribute(
    "aria-valuenow",
    "60",
  );
  choose("7d");
  expect(metrics.getByText("3,740")).toBeVisible();
  expect(screen.getByRole("table", { name: /7D/ })).toHaveTextContent("2,200");
  expect(screen.queryByText("Revoked Dec 10")).toBeNull();
  choose("24h");
  expect(metrics.getByText("568")).toBeVisible();
  expect(metrics.getByText("3ms")).toBeVisible();
  expect(metrics.getByText("100%")).toBeVisible();
  expect(screen.getByRole("table", { name: /24H/ })).toHaveTextContent("360");
  expect(screen.getByRole("list", { name: /Requests by surface · 24H/ })).toHaveTextContent(
    "309 req · 54%",
  );
  expect(screen.getByRole("img", { name: "Daily quota used: 420 / 1,000 (42%)" })).toBeVisible();
});

it("filters only the plot and retains the chosen surface across windows", () => {
  render(<Usage snapshot={usage} />, { wrapper: TestRouter });
  expect(screen.getByText("Peak 790")).toBeVisible();
  choose("CLI");
  expect(screen.getByText("Peak 427")).toBeVisible();
  expect(screen.getByRole("img", { name: "Dec 12: 427. CLI: 427" })).toBeVisible();
  expect(screen.getByText("14,820")).toBeVisible();
  expect(screen.getByRole("meter", { name: "Remote MCP share" })).toHaveAttribute(
    "aria-valuenow",
    "38",
  );
  choose("7d");
  expect(screen.getByRole("figure", { name: /CLI · 7D/ })).toHaveTextContent("Peak 373");
  choose("MCP");
  expect(screen.getByText("Peak 262")).toBeVisible();
  choose("HTTP");
  expect(screen.getByText("Peak 55")).toBeVisible();
  choose("All");
  expect(screen.getByText("Peak 690")).toBeVisible();
});

it("reserves onboarding for confirmed first-key accounts, not a quiet window", () => {
  const view = render(<Usage snapshot={dayZero} />, { wrapper: TestRouter });
  expect(screen.getByRole("link", { name: "Mint First Key" })).toHaveAttribute("href", "/keys/new");
  expect(screen.getByRole("meter", { name: "SDR CLI share" })).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  expect(screen.getByText(/Traffic appears/)).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  choose("24h");
  view.rerender(<Usage snapshot={{ ...dayZero, firstKey: false }} />);
  expect(screen.getByText("No key activity in this window.")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Mint First Key" })).toBeNull();
  expect(screen.queryByText(/first request|Peak |NaN/)).toBeNull();
});

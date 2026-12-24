import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  NavigationItem,
  NumberedRow,
  RangeSelector,
  ThemeSelector,
  TopBar,
  useTheme,
} from "../index";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
  localStorage.clear();
});

it("restores compact navigation focus on Escape and same-page link activation", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <TopBar label="Primary">
      <NumberedRow index={1} active href="/">
        Home
      </NumberedRow>
    </TopBar>,
  );
  const trigger = screen.getByRole("button", { name: "Toggle Primary" });
  expect(screen.queryByRole("navigation")).toBeNull();
  fireEvent.click(trigger);
  const link = screen.getByRole("link", { name: /Home/ });
  expect(link).toHaveAttribute("aria-current", "page");
  link.focus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  link.focus();
  link.addEventListener("click", (event) => event.preventDefault(), { once: true });
  fireEvent.click(link);
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole("navigation")).toBeNull();
});

it("removes the destination and handler from limited-access navigation", () => {
  const navigate = vi.fn();
  render(
    <NavigationItem href="/example" disabled onClick={navigate}>
      Example
    </NavigationItem>,
  );
  const link = screen.getByRole("link");
  expect(link).not.toHaveAttribute("href");
  fireEvent.click(link);
  expect(navigate).not.toHaveBeenCalled();
});

function Preferences() {
  const { theme, setTheme } = useTheme();
  return (
    <ThemeSelector value={theme} onChange={(next) => setTheme(next === "system" ? "dark" : next)} />
  );
}

it("applies a selected theme through the existing theme contract", () => {
  render(<Preferences />);
  fireEvent.click(screen.getByRole("radio", { name: "Paper" }));
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  expect(localStorage.getItem("sdr-theme")).toEqual("light");
  expect(screen.getByRole("radio", { name: "Paper" })).toBeChecked();
});

it("keeps independent filter groups separate and exposes unavailable ranges", () => {
  const change = vi.fn();
  const options = [
    { label: "Day", value: "d" },
    { label: "Week", value: "w" },
    { label: "Year", value: "y", disabled: true },
  ];
  render(
    <>
      <RangeSelector label="Current" options={options} value="d" onChange={change} />
      <RangeSelector label="Previous" options={options} value="w" onChange={change} />
    </>,
  );
  const group = within(screen.getByRole("group", { name: "Current" }));
  expect(group.getByRole("radio", { name: "Day" })).toBeChecked();
  expect(group.getByRole("radio", { name: "Year" })).toBeDisabled();
  fireEvent.click(group.getByRole("radio", { name: "Week" }));
  expect(change).toHaveBeenCalledWith("w");
});

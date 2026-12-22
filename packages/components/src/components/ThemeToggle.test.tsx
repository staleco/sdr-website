import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeSelector } from "../controls/Selection";
import { useTheme } from "../use-theme";
import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-theme-preference");
  });
  beforeEach(() => {
    document.documentElement.removeAttribute("data-theme");
    window.localStorage.clear();
  });

  it("remembers System, follows OS changes and lets an explicit toggle opt out", () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal("matchMedia", () => media);
    function Controls() {
      const { preference, setPreference } = useTheme();
      return (
        <>
          <ThemeSelector value={preference} onChange={setPreference} />
          <ThemeToggle />
        </>
      );
    }
    const first = render(<Controls />);
    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    first.unmount();
    document.documentElement.removeAttribute("data-theme-preference");
    render(<Controls />);
    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
    media.matches = false;
    act(() => {
      media.dispatchEvent(new Event("change"));
    });
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: /Switch to Obsidian/ }));
    expect(screen.getByRole("radio", { name: "Obsidian" })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("starts in Obsidian dark mode and toggles to Archival Paper light mode", () => {
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /switch to archival paper light theme/i });
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);

    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(screen.getByRole("button", { name: /switch to obsidian dark theme/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

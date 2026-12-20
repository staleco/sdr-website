import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute("data-theme");
    window.localStorage.clear();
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

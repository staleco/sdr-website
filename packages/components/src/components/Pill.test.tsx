import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Pill } from "./Pill";

describe("Pill", () => {
  it("renders with the requested semantic tone", () => {
    render(<Pill tone="pink">ALGORITHM</Pill>);

    const pill = screen.getByText("ALGORITHM");
    expect(pill).toHaveAttribute("data-tone", "pink");
  });
});

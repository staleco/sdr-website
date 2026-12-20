import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";

describe("Card", () => {
  it("applies semantic top bevel attribute and renders children", () => {
    render(<Card bevel="mint">Data Structures</Card>);

    const card = screen.getByText("Data Structures");
    expect(card).toHaveAttribute("data-bevel", "mint");
  });

  it("defaults to bevel none", () => {
    render(<Card>Default Surface</Card>);

    expect(screen.getByText("Default Surface")).toHaveAttribute("data-bevel", "none");
  });
});

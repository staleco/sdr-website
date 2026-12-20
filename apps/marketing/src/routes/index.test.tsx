import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingHomePage } from "./index";

describe("MarketingHomePage", () => {
  it("renders the SDR marketing heading and highlights", () => {
    render(<MarketingHomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /decision-oriented reference for engineers and ai agents/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get an SDR Account" })).toBeInTheDocument();
  });
});

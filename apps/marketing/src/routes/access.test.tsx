import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccessPage } from "./access";

describe("AccessPage", () => {
  it("explains account-gated onboarding, security guarantees, and links to accounts portal", () => {
    render(<AccessPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /account-gated access built for clean key hygiene/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/one-time secret reveal/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to accounts/i })).toHaveAttribute(
      "href",
      "http://localhost:5174/sign-in",
    );
  });
});

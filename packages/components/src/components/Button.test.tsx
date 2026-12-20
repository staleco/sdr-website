import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("renders a semantic button with default button type", () => {
    render(<Button>Create API key</Button>);

    const button = screen.getByRole("button", { name: "Create API key" });
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute("type", "button");
  });

  it("forwards disabled and submit attributes", () => {
    render(
      <Button type="submit" variant="secondary" disabled>
        Revoke
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Revoke" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("type", "submit");
  });
});
